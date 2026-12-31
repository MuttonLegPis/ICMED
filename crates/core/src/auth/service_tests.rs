use std::{
    cell::RefCell,
    fs,
    path::PathBuf,
    sync::{
        Arc, Barrier, Mutex,
        atomic::{AtomicBool, AtomicUsize, Ordering},
    },
    thread,
    time::{Duration, Instant},
};

use chrono::{SecondsFormat, TimeDelta, Utc};
use rusqlite::Connection;
use serde_json::json;
use uuid::{Uuid, Version};

use super::*;
use crate::{
    LoginOk, Secret, ServerError, ServerUser,
    model::{Change, PullPage, PushResult},
    time::now_utc,
};

pub(crate) const PASSWORD: &str = "cloud-pass";

/// A Worker with one account and three rows in two pages.
pub(crate) struct Fake {
    password: Mutex<String>,
    pub(crate) clinic_id: Mutex<&'static str>,
    login_error: Mutex<Option<ServerError>>,
    failing_pull: Mutex<Option<i64>>,
    stuck_cursor: AtomicBool,
    logins: AtomicUsize,
    hold: Mutex<Option<Arc<Barrier>>>,
    online: AtomicBool,
}

impl Fake {
    pub(crate) fn new() -> Arc<Self> {
        Arc::new(Self {
            password: Mutex::new(PASSWORD.into()),
            clinic_id: Mutex::new("vasna"),
            login_error: Mutex::new(None),
            failing_pull: Mutex::new(None),
            stuck_cursor: AtomicBool::new(false),
            logins: AtomicUsize::new(0),
            hold: Mutex::new(None),
            online: AtomicBool::new(false),
        })
    }

    fn logins(&self) -> usize {
        self.logins.load(Ordering::SeqCst)
    }

    fn fail_logins(&self, error: Option<ServerError>) {
        *self.login_error.lock().unwrap() = error;
    }
}

fn instant(hours_ahead: i64) -> String {
    let at = Utc::now() + TimeDelta::hours(hours_ahead);
    at.to_rfc3339_opts(SecondsFormat::Millis, true)
}

impl ServerApi for Fake {
    fn login(&self, username: &str, password: &str) -> Result<LoginOk, ServerError> {
        let number = self.logins.fetch_add(1, Ordering::SeqCst) + 1;
        let hold = self.hold.lock().unwrap().take();
        if let Some(hold) = hold {
            hold.wait();
            hold.wait();
        }
        if let Some(error) = *self.login_error.lock().unwrap() {
            return Err(error);
        }
        if username != "vasna" || password != *self.password.lock().unwrap() {
            return Err(ServerError::InvalidCredentials);
        }
        Ok(LoginOk {
            token: Secret::new(format!("token-{number}")),
            expires_at: instant(12),
            server_time: instant(0),
            user: ServerUser {
                id: "u1".into(),
                username: "vasna".into(),
                clinic_id: (*self.clinic_id.lock().unwrap()).into(),
                updated_at: "2026-12-27T10:00:00.000Z".into(),
            },
        })
    }

    fn pull(&self, _token: &str, since: i64) -> Result<PullPage, ServerError> {
        if *self.failing_pull.lock().unwrap() == Some(since) {
            return Err(ServerError::Failed);
        }
        let row = |table: &str, id: &str, extra: serde_json::Value| {
            let mut row = json!({"id": id, "clinic_id": "vasna", "updated_at": "2026-12-27T10:00:00.000Z",
                "deleted_at": null, "trash_group_id": null});
            row.as_object_mut()
                .unwrap()
                .extend(extra.as_object().unwrap().clone());
            json!({"table": table, "seq": 1, "row": row})
        };
        let (changes, cursor, has_more) = if since == 0 {
            let patient = json!({"patient_code": "VS-001", "full_name": "A", "phone": null, "age": null,
                "age_recorded_on": null, "gender": "f", "address": null});
            let case_file = json!({"patient_id": "p", "opened_date": null});
            let changes = vec![
                row("patients", "p", patient),
                row("case_files", "c", case_file),
            ];
            (changes, 2, true)
        } else {
            let visit = json!({"case_file_id": "c", "visit_date": "2026-12-27T10:00:00.000Z",
                "complain": null, "treatment": null, "footnote": null});
            (vec![row("visits", "v", visit)], 3, false)
        };
        let (cursor, has_more) = if self.stuck_cursor.load(Ordering::SeqCst) {
            (since, true)
        } else {
            (cursor, has_more)
        };
        let page =
            json!({"changes": changes, "cursor": cursor, "has_more": has_more, "server_time": "t"});
        Ok(serde_json::from_value(page).unwrap())
    }

    fn push(&self, _token: &str, _changes: &[Change]) -> Result<PushResult, ServerError> {
        Err(ServerError::Failed)
    }

    fn internet_works(&self) -> bool {
        self.online.load(Ordering::SeqCst)
    }
}

/// A temporary data folder. Declare it first, so the database closes before it is removed.
pub(crate) struct Folder(PathBuf);

impl Folder {
    pub(crate) fn new() -> Self {
        Self(std::env::temp_dir().join(format!("icmed-auth-{}", Uuid::new_v4())))
    }

    pub(crate) fn db(&self) -> PathBuf {
        self.0.join("clinic.db")
    }
}

impl Drop for Folder {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

pub(crate) fn start(folder: &Folder, server: &Arc<Fake>) -> ClinicCore {
    ClinicCore::new(folder.db(), server.clone()).unwrap()
}

fn set_up() -> (Folder, Arc<Fake>, ClinicCore, String) {
    let (folder, server) = (Folder::new(), Fake::new());
    let core = start(&folder, &server);
    let started = core.begin_setup("vasna", PASSWORD, &|_| {}).unwrap();
    core.finish_setup().unwrap();
    (folder, server, core, started.recovery_code)
}

pub(crate) fn code<T>(result: Result<T, CoreError>) -> &'static str {
    result.err().expect("an error").code()
}

fn scalar<T: rusqlite::types::FromSql>(path: &std::path::Path, sql: &str) -> T {
    let db = Connection::open(path).unwrap();
    db.query_row(sql, [], |row| row.get(0)).unwrap()
}

fn row_counts(path: &std::path::Path) -> String {
    scalar(
        path,
        "SELECT (SELECT count(*) FROM patients) || ' ' || (SELECT count(*) FROM case_files) \
         || ' ' || (SELECT count(*) FROM visits)",
    )
}

fn unlocked(notice: Option<crate::Notice>) -> SessionState {
    SessionState::Unlocked {
        clinic_id: "vasna".into(),
        notice,
    }
}

fn locked() -> SessionState {
    SessionState::Locked {
        clinic_id: "vasna".into(),
    }
}

#[test]
fn setup_downloads_every_page_and_returns_the_unit_and_a_code() {
    let (folder, server) = (Folder::new(), Fake::new());
    let core = start(&folder, &server);
    let progress = RefCell::new(Vec::new());
    let started = core
        .begin_setup("  vasna ", PASSWORD, &|rows| {
            progress.borrow_mut().push(rows)
        })
        .unwrap();
    assert_eq!(*progress.borrow(), [0, 2, 3]);
    assert_eq!(started.clinic_id, "vasna");
    assert!(crate::auth::credentials::normalize_recovery_code(&started.recovery_code).is_some());
    assert_eq!(row_counts(&folder.db()), "1 1 1");
    let json = serde_json::to_value(&started).unwrap();
    assert_eq!(json["clinicId"], "vasna");
    assert_eq!(json["recoveryCode"], started.recovery_code.as_str());
}

#[test]
fn setup_counts_only_once_it_is_finished() {
    let (folder, server) = (Folder::new(), Fake::new());
    let core = start(&folder, &server);
    core.begin_setup("vasna", PASSWORD, &|_| {}).unwrap();
    assert_eq!(core.session_state(), SessionState::SetupRequired);
    drop(core);
    let core = start(&folder, &server);
    assert_eq!(core.session_state(), SessionState::SetupRequired);
    assert_eq!(code(core.finish_setup()), "internal");

    core.begin_setup("vasna", PASSWORD, &|_| {}).unwrap();
    core.finish_setup().unwrap();
    drop(core);
    assert_eq!(start(&folder, &server).session_state(), locked());
}

#[test]
fn finishing_setup_unlocks_without_a_second_password() {
    let (folder, server, core, _) = set_up();
    assert_eq!(core.session_state(), unlocked(None));
    assert_eq!(server.logins(), 1);
    let user: String = scalar(
        &folder.db(),
        "SELECT id || ' ' || username || ' ' || clinic_id || ' ' || updated_at || ' ' || sync_status FROM users",
    );
    assert_eq!(user, "u1 vasna vasna 2026-12-27T10:00:00.000Z synced");
}

#[test]
fn a_download_that_fails_can_be_run_again() {
    let (folder, server) = (Folder::new(), Fake::new());
    let core = start(&folder, &server);
    let first = core.begin_setup("vasna", PASSWORD, &|_| {}).unwrap();
    *server.failing_pull.lock().unwrap() = Some(2);
    assert_eq!(
        code(core.begin_setup("vasna", PASSWORD, &|_| {})),
        "download_failed"
    );
    assert_eq!(core.session_state(), SessionState::SetupRequired);
    assert_eq!(
        code(core.finish_setup()),
        "internal",
        "the earlier attempt is dropped"
    );

    *server.failing_pull.lock().unwrap() = None;
    let second = core.begin_setup("vasna", PASSWORD, &|_| {}).unwrap();
    assert_ne!(first.recovery_code, second.recovery_code);
    assert_eq!(row_counts(&folder.db()), "1 1 1");
    assert_eq!(core.finish_setup().unwrap(), unlocked(None));
}

#[test]
fn a_local_database_fault_is_not_reported_as_a_download_failure() {
    let (folder, server) = (Folder::new(), Fake::new());
    let core = start(&folder, &server);
    rusqlite::Connection::open(folder.db())
        .unwrap()
        .execute_batch(
            "CREATE TRIGGER broken BEFORE INSERT ON patients BEGIN SELECT RAISE(ABORT, 'broken'); END",
        )
        .unwrap();
    assert_eq!(
        code(core.begin_setup("vasna", PASSWORD, &|_| {})),
        "database"
    );
}

#[test]
fn a_cursor_that_does_not_move_ends_the_download() {
    let (folder, server) = (Folder::new(), Fake::new());
    let core = start(&folder, &server);
    server.stuck_cursor.store(true, Ordering::SeqCst);
    assert_eq!(
        code(core.begin_setup("vasna", PASSWORD, &|_| {})),
        "download_failed"
    );
}

#[test]
fn setup_login_failures_keep_their_meaning() {
    let (folder, server) = (Folder::new(), Fake::new());
    let core = start(&folder, &server);
    assert_eq!(
        code(core.begin_setup("vasna", "wrong", &|_| {})),
        "invalid_credentials"
    );
    for (error, expected) in [
        (ServerError::LockedOut, "locked_out"),
        (ServerError::Unreachable, "server_unreachable"),
        (ServerError::Failed, "server_error"),
    ] {
        server.fail_logins(Some(error));
        assert_eq!(code(core.begin_setup("vasna", PASSWORD, &|_| {})), expected);
    }
}

#[test]
fn a_set_up_pc_refuses_another_setup() {
    let (_folder, server, core, _) = set_up();
    assert_eq!(
        code(core.begin_setup("vasna", PASSWORD, &|_| {})),
        "internal"
    );
    assert_eq!(server.logins(), 1);
}

#[test]
fn new_rows_are_tagged_with_the_sessions_unit() {
    let (folder, server, core, _) = set_up();
    let before = now_utc();
    let meta = core.new_row_meta().unwrap();
    assert_eq!(meta.clinic_id, "vasna");
    assert!(
        before <= meta.updated_at && meta.updated_at <= now_utc(),
        "{}",
        meta.updated_at
    );
    let id = Uuid::parse_str(&meta.id).unwrap();
    assert_eq!(id.get_version(), Some(Version::Random));
    assert_eq!(meta.id, id.to_string(), "lowercase with hyphens");
    assert_ne!(meta.id, core.new_row_meta().unwrap().id);

    drop(core);
    let core = start(&folder, &server);
    assert_eq!(code(core.new_row_meta()), "internal");
}

#[test]
fn the_recovery_code_and_password_are_not_stored_as_text() {
    let (folder, _server, _core, recovery) = set_up();
    let mut bytes = Vec::new();
    for entry in fs::read_dir(&folder.0).unwrap() {
        bytes.extend(fs::read(entry.unwrap().path()).unwrap());
    }
    let found = |text: &str| bytes.windows(text.len()).any(|w| w == text.as_bytes());
    assert!(found("$argon2id$"), "the search reads the stored rows");
    for secret in [recovery.clone(), recovery.replace('-', ""), PASSWORD.into()] {
        assert!(!found(&secret));
    }
}

/// A set-up PC that was closed and opened again, with the login count back at 0.
fn next_start() -> (Folder, Arc<Fake>, ClinicCore, String) {
    let (folder, server, core, recovery) = set_up();
    drop(core);
    server.logins.store(0, Ordering::SeqCst);
    let core = start(&folder, &server);
    (folder, server, core, recovery)
}

fn restart(folder: &Folder, server: &Arc<Fake>, core: ClinicCore) -> ClinicCore {
    drop(core);
    start(folder, server)
}

fn change_cloud_password(server: &Fake, password: &str) {
    *server.password.lock().unwrap() = password.into();
}

fn stored_secrets(folder: &Folder) -> String {
    scalar(
        &folder.db(),
        "SELECT password_hash || (SELECT group_concat(key || '=' || value, ' ') FROM app_meta \
         WHERE key IN ('recovery_hash', 'password_invalidated')) FROM users",
    )
}

fn kept_files(folder: &Folder) -> Vec<PathBuf> {
    fs::read_dir(&folder.0)
        .unwrap()
        .map(|entry| entry.unwrap().path())
        .filter(|path| {
            let name = path.file_name().unwrap().to_string_lossy();
            name.starts_with("clinic-reset-") && name.ends_with(".db")
        })
        .collect()
}

fn run(folder: &Folder, sql: &str) {
    Connection::open(folder.db())
        .unwrap()
        .execute_batch(sql)
        .unwrap();
}

#[test]
fn the_right_password_opens_at_once_even_offline() {
    let (_folder, server, core, _) = next_start();
    server.fail_logins(Some(ServerError::Unreachable));
    assert_eq!(core.session_state(), locked());
    assert_eq!(core.login_with_password(PASSWORD).unwrap(), unlocked(None));
    assert_eq!(core.session_state(), unlocked(None));
    assert_eq!(server.logins(), 0);
}

#[test]
fn a_wrong_password_reports_what_the_server_said() {
    let (_folder, server, core, _) = next_start();
    for (error, expected) in [
        (Some(ServerError::Unreachable), "wrong_password_offline"),
        (Some(ServerError::Failed), "wrong_password_offline"),
        (Some(ServerError::LockedOut), "wrong_password"),
        (None, "wrong_password"),
    ] {
        server.fail_logins(error);
        assert_eq!(code(core.login_with_password("guess")), expected);
        assert_eq!(core.session_state(), locked());
    }
}

// A server fault on a PC that is online must not send the doctor after the internet connection.
#[test]
fn a_server_fault_with_the_internet_up_is_not_reported_as_offline() {
    let (folder, server, core, recovery) = next_start();
    server.online.store(true, Ordering::SeqCst);

    // The password dialog, over a session opened with the recovery code.
    core.login_with_recovery_code(&recovery).unwrap();
    for error in [ServerError::Failed, ServerError::Unreachable] {
        server.fail_logins(Some(error));
        assert_eq!(code(core.login_with_password("new-pass")), "server_error");
    }

    // Once the old password is known to be dead, at the login screen too.
    run(
        &folder,
        "INSERT INTO app_meta (key, value) VALUES ('password_invalidated', '1')",
    );
    let core = restart(&folder, &server, core);
    assert_eq!(code(core.login_with_password("new-pass")), "server_error");
    server.online.store(false, Ordering::SeqCst);
    assert_eq!(
        code(core.login_with_password("new-pass")),
        "password_changed_offline"
    );
}

#[test]
fn a_new_cloud_password_replaces_the_old_one() {
    let (folder, server, core, _) = next_start();
    change_cloud_password(&server, "new-pass");
    assert_eq!(
        core.login_with_password("new-pass").unwrap(),
        unlocked(None)
    );
    assert_eq!(core.obtain_token(), TokenOutcome::Ready);
    assert_eq!(server.logins(), 1, "the login's own token is kept");

    let core = restart(&folder, &server, core);
    server.fail_logins(Some(ServerError::Unreachable));
    assert_eq!(
        code(core.login_with_password(PASSWORD)),
        "wrong_password_offline"
    );
    assert_eq!(
        core.login_with_password("new-pass").unwrap(),
        unlocked(None)
    );
}

#[test]
fn an_account_of_the_other_unit_is_refused() {
    let (_folder, server, core, _) = next_start();
    change_cloud_password(&server, "new-pass");
    *server.clinic_id.lock().unwrap() = "vadodara";
    assert_eq!(code(core.login_with_password("new-pass")), "server_error");
    assert_eq!(core.session_state(), locked());
    assert_eq!(core.login_with_password(PASSWORD).unwrap(), unlocked(None));
}

#[test]
fn the_token_is_fetched_once_and_kept_until_it_nearly_expires() {
    let (_folder, server, core, _) = next_start();
    core.login_with_password(PASSWORD).unwrap();
    assert_eq!(server.logins(), 0);
    assert_eq!(core.obtain_token(), TokenOutcome::Ready);
    assert_eq!(server.logins(), 1);
    assert_eq!(core.obtain_token(), TokenOutcome::Ready);
    assert_eq!(server.logins(), 1);
    let held = |core: &ClinicCore| {
        let session = core.session();
        let token = session.open.as_ref().unwrap().token.as_ref().unwrap();
        token.value.expose().to_owned()
    };
    assert_eq!(held(&core), "token-1");

    let soon = Instant::now() + Duration::from_secs(4 * 60);
    core.session()
        .open
        .as_mut()
        .unwrap()
        .token
        .as_mut()
        .unwrap()
        .expires = soon;
    assert_eq!(core.obtain_token(), TokenOutcome::Ready);
    assert_eq!(held(&core), "token-2");
}

#[test]
fn a_password_the_server_refuses_stops_working_at_the_next_start() {
    let (folder, server, core, recovery) = next_start();
    core.login_with_password(PASSWORD).unwrap();
    change_cloud_password(&server, "new-pass");
    assert_eq!(core.obtain_token(), TokenOutcome::PasswordRejected);
    assert_eq!(
        core.session_state(),
        unlocked(Some(crate::Notice::PasswordChanged))
    );
    assert_eq!(core.obtain_token(), TokenOutcome::NotApplicable);
    assert_eq!(server.logins(), 1);

    let core = restart(&folder, &server, core);
    server.fail_logins(Some(ServerError::Unreachable));
    assert_eq!(
        code(core.login_with_password(PASSWORD)),
        "password_changed_offline"
    );
    assert_eq!(code(core.reset_pc(PASSWORD, "RESET")), "wrong_secret");
    core.login_with_recovery_code(&recovery).unwrap();

    let core = restart(&folder, &server, core);
    server.fail_logins(None);
    assert_eq!(code(core.login_with_password(PASSWORD)), "wrong_password");
    assert_eq!(
        core.login_with_password("new-pass").unwrap(),
        unlocked(None)
    );
    let core = restart(&folder, &server, core);
    server.fail_logins(Some(ServerError::Unreachable));
    assert_eq!(
        core.login_with_password("new-pass").unwrap(),
        unlocked(None)
    );
}

#[test]
fn a_network_fault_while_fetching_a_token_invalidates_nothing() {
    let (folder, server, core, _) = next_start();
    core.login_with_password(PASSWORD).unwrap();
    for error in [
        ServerError::Unreachable,
        ServerError::Failed,
        ServerError::LockedOut,
    ] {
        server.fail_logins(Some(error));
        assert_eq!(core.obtain_token(), TokenOutcome::RetryLater(error));
        assert_eq!(core.session_state(), unlocked(None));
    }
    // The other unit's account gives this PC no token.
    server.fail_logins(None);
    *server.clinic_id.lock().unwrap() = "vadodara";
    assert_eq!(
        core.obtain_token(),
        TokenOutcome::RetryLater(ServerError::Failed)
    );
    let core = restart(&folder, &server, core);
    assert_eq!(core.login_with_password(PASSWORD).unwrap(), unlocked(None));
}

#[test]
fn a_token_answer_for_an_earlier_session_is_dropped() {
    let (folder, server, core, _) = next_start();
    core.login_with_password(PASSWORD).unwrap();
    let hold = Arc::new(Barrier::new(2));
    *server.hold.lock().unwrap() = Some(hold.clone());
    thread::scope(|scope| {
        let token = scope.spawn(|| core.obtain_token());
        hold.wait();
        // No lock is held during the call, so the session can change.
        core.login_with_password(PASSWORD).unwrap();
        change_cloud_password(&server, "new-pass");
        hold.wait();
        assert_eq!(token.join().unwrap(), TokenOutcome::NotApplicable);
    });
    assert_eq!(core.session_state(), unlocked(None));
    let core = restart(&folder, &server, core);
    assert_eq!(core.login_with_password(PASSWORD).unwrap(), unlocked(None));
}

#[test]
fn only_the_refused_token_is_forgotten() {
    let (_folder, _server, core, _) = next_start();
    core.login_with_password(PASSWORD).unwrap();
    assert_eq!(core.obtain_token(), TokenOutcome::Ready);
    let held = |core: &ClinicCore| core.token().map(|token| token.expose().to_owned());
    core.forget_token(&Secret::new("an earlier token"));
    assert_eq!(held(&core).as_deref(), Some("token-1"));
    core.forget_token(&Secret::new("token-1"));
    assert_eq!(held(&core), None);
}

#[test]
fn the_recovery_code_opens_offline_and_changes_nothing() {
    let (folder, server, core, recovery) = next_start();
    server.fail_logins(Some(ServerError::Unreachable));
    let before = stored_secrets(&folder);
    for wrong in ["", "not a code", "0000-0000-0000-0000"] {
        assert_eq!(
            code(core.login_with_recovery_code(wrong)),
            "wrong_recovery_code",
            "{wrong}"
        );
    }
    let opened = unlocked(Some(crate::Notice::RecoverySession));
    assert_eq!(
        core.login_with_recovery_code(&recovery.to_lowercase())
            .unwrap(),
        opened
    );
    assert_eq!(core.obtain_token(), TokenOutcome::NotApplicable);
    assert_eq!(core.new_row_meta().unwrap().clinic_id, "vasna");

    let core = restart(&folder, &server, core);
    assert_eq!(core.login_with_recovery_code(&recovery).unwrap(), opened);
    let core = restart(&folder, &server, core);
    assert_eq!(core.login_with_password(PASSWORD).unwrap(), unlocked(None));
    assert_eq!(server.logins(), 0);
    assert_eq!(stored_secrets(&folder), before);
}

#[test]
fn reset_refuses_a_wrong_confirmation_secret_or_unsent_changes() {
    let (folder, _server, core, _) = next_start();
    assert_eq!(code(core.reset_pc(PASSWORD, "reset")), "wrong_confirmation");
    assert_eq!(code(core.reset_pc("guess", "RESET")), "wrong_secret");
    let pending = |core: &ClinicCore| match core.reset_pc(PASSWORD, "RESET") {
        Err(CoreError::PendingChanges(count)) => count,
        other => panic!("{other:?}"),
    };
    for (table, count) in [("patients", 1), ("case_files", 2), ("visits", 3)] {
        run(
            &folder,
            &format!("UPDATE {table} SET sync_status = 'pending'"),
        );
        assert_eq!(pending(&core), count, "{table}");
    }
    assert_eq!(core.session_state(), locked());
    assert!(kept_files(&folder).is_empty());
}

#[test]
fn reset_keeps_the_old_records_and_returns_to_setup() {
    for by_code in [false, true] {
        let (folder, server, core, recovery) = next_start();
        server.fail_logins(Some(ServerError::Unreachable));
        // The account row is never pushed, so it must not count as an unsent change.
        run(&folder, "UPDATE users SET sync_status = 'pending'");
        let secret = if by_code { recovery.as_str() } else { PASSWORD };
        assert_eq!(
            core.reset_pc(secret, "RESET").unwrap(),
            SessionState::SetupRequired
        );
        assert_eq!(core.session_state(), SessionState::SetupRequired);
        assert_eq!(row_counts(&folder.db()), "0 0 0");

        let kept = kept_files(&folder);
        assert_eq!(kept.len(), 1, "{kept:?}");
        let name = kept[0].file_name().unwrap().to_string_lossy().into_owned();
        assert_eq!(
            name.len(),
            "clinic-reset-20261228T061500Z.db".len(),
            "{name}"
        );
        let patient: String = scalar(&kept[0], "SELECT full_name FROM patients");
        assert_eq!(patient, "A");

        let core = restart(&folder, &server, core);
        assert_eq!(core.session_state(), SessionState::SetupRequired);
        server.fail_logins(None);
        core.begin_setup("vasna", PASSWORD, &|_| {}).unwrap();
        assert_eq!(core.finish_setup().unwrap(), unlocked(None));
    }
}

#[test]
fn a_reset_that_cannot_rename_the_file_changes_nothing() {
    let (folder, _server, core, _) = next_start();
    let other = Connection::open(folder.db()).unwrap();
    let _: i64 = other
        .query_row("SELECT count(*) FROM patients", [], |row| row.get(0))
        .unwrap();
    assert_eq!(code(core.reset_pc(PASSWORD, "RESET")), "internal");
    assert!(kept_files(&folder).is_empty());
    assert_eq!(core.session_state(), locked());
    assert_eq!(core.login_with_password(PASSWORD).unwrap(), unlocked(None));
    assert_eq!(row_counts(&folder.db()), "1 1 1");
}

#[test]
fn a_reset_whose_new_file_does_not_open_puts_the_old_records_back() {
    let (folder, _server, core, _) = next_start();
    let failed = core.replace_database(&mut core.db(), |path| {
        fs::write(path, "half made").unwrap();
        fs::write(path.with_extension("db-wal"), "its log").unwrap();
        Err(CoreError::Internal)
    });
    assert_eq!(code(failed), "internal");
    assert!(kept_files(&folder).is_empty());
    assert_eq!(core.login_with_password(PASSWORD).unwrap(), unlocked(None));
    assert_eq!(row_counts(&folder.db()), "1 1 1");
}

#[test]
fn a_reset_never_replaces_an_earlier_kept_file() {
    let (folder, _server, core, _) = next_start();
    for seconds in -1..30 {
        let at = Utc::now() + TimeDelta::seconds(seconds);
        let name = format!("clinic-reset-{}.db", at.format("%Y%m%dT%H%M%SZ"));
        fs::write(folder.0.join(name), "earlier records").unwrap();
    }
    assert_eq!(code(core.reset_pc(PASSWORD, "RESET")), "internal");
    for kept in kept_files(&folder) {
        assert_eq!(fs::read_to_string(kept).unwrap(), "earlier records");
    }
    assert_eq!(core.login_with_password(PASSWORD).unwrap(), unlocked(None));
}
