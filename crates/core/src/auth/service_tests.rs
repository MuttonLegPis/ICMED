use std::{
    cell::RefCell,
    fs,
    path::PathBuf,
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, AtomicUsize, Ordering},
    },
};

use chrono::{SecondsFormat, TimeDelta, Utc};
use rusqlite::Connection;
use serde_json::json;
use uuid::{Uuid, Version};

use super::*;
use crate::{LoginOk, Secret, ServerError, ServerUser, model::PullPage, time::now_utc};

const PASSWORD: &str = "cloud-pass";

/// A Worker with one account and three rows in two pages.
struct Fake {
    password: Mutex<String>,
    clinic_id: Mutex<&'static str>,
    login_error: Mutex<Option<ServerError>>,
    failing_pull: Mutex<Option<i64>>,
    stuck_cursor: AtomicBool,
    logins: AtomicUsize,
}

impl Fake {
    fn new() -> Arc<Self> {
        Arc::new(Self {
            password: Mutex::new(PASSWORD.into()),
            clinic_id: Mutex::new("vasna"),
            login_error: Mutex::new(None),
            failing_pull: Mutex::new(None),
            stuck_cursor: AtomicBool::new(false),
            logins: AtomicUsize::new(0),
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
}

/// A temporary data folder. Declare it first, so the database closes before it is removed.
struct Folder(PathBuf);

impl Folder {
    fn new() -> Self {
        Self(std::env::temp_dir().join(format!("icmed-auth-{}", Uuid::new_v4())))
    }

    fn db(&self) -> PathBuf {
        self.0.join("clinic.db")
    }
}

impl Drop for Folder {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

fn start(folder: &Folder, server: &Arc<Fake>) -> ClinicCore {
    ClinicCore::new(folder.db(), server.clone()).unwrap()
}

fn set_up() -> (Folder, Arc<Fake>, ClinicCore, String) {
    let (folder, server) = (Folder::new(), Fake::new());
    let core = start(&folder, &server);
    let started = core.begin_setup("vasna", PASSWORD, &|_| {}).unwrap();
    core.finish_setup().unwrap();
    (folder, server, core, started.recovery_code)
}

fn code<T>(result: Result<T, CoreError>) -> &'static str {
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
