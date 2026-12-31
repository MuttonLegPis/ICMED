//! Whole cycles: two PCs on one fake cloud that keeps what is pushed to it.

use std::{
    collections::BTreeMap,
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, AtomicUsize, Ordering::SeqCst},
        mpsc::{Receiver, Sender, channel},
    },
    thread,
    time::Duration,
};

use serde_json::{Value, json};

use crate::{
    ClinicCore, LoginOk, PatientInput, Secret, ServerApi, ServerError, ServerUser, SyncState,
    SyncStatus, TokenOutcome, VisitInput, VisitRecord,
    auth::service::tests::{Folder, PASSWORD, code},
    db::count_pending,
    db::{meta_get, meta_key, meta_set},
    model::{Change, PullPage, PushResult, RowRef},
    sync::clock_off,
    time::ist_today,
};

const PAGE: usize = 4;
const PATIENCE: Duration = Duration::from_secs(10);
const FORMATTED: &str = "<b>dry</b> <i>night</i> <u>cough</u><ul><li>rest</li></ul>";

/// A Worker that keeps one version of every row, numbered in the order stored.
#[derive(Default)]
pub(crate) struct Cloud {
    /// (table, id) to (seq, {"table", "row"}).
    rows: Mutex<BTreeMap<(String, String), (i64, Value)>>,
    seq: Mutex<i64>,
    logins: Mutex<usize>,
    /// The (table, id) of each row of each push.
    pushes: Mutex<Vec<Vec<(String, String)>>>,
    /// The cursor each pull asked from.
    sinces: Mutex<Vec<i64>>,
    /// The next push reports that it has arrived, and is stored once it is let go.
    hold: Mutex<Option<(Sender<()>, Receiver<()>)>>,
    /// The next push is stored, and its answer never arrives.
    lose_answer: AtomicBool,
    /// Nothing answers.
    silent: AtomicBool,
    /// The token is no longer good.
    revoked: AtomicBool,
    /// Every login is refused.
    refuse_logins: AtomicBool,
    /// Every pull says there is more, and its cursor stays.
    stuck_cursor: AtomicBool,
    internet: AtomicBool,
    /// A push that holds one of these ids fails like this.
    bad: Mutex<Vec<(String, ServerError)>>,
    /// Only this many more pushes are answered; every one after them gets a server fault.
    pushes_left: Mutex<Option<usize>>,
    /// The time a pull gives as the server's.
    server_time: Mutex<Option<String>>,
    /// How often the internet was asked for.
    asked: AtomicUsize,
    /// The named call ("login", "push" or "pull") fails like this.
    fault: Mutex<Option<(&'static str, ServerError)>>,
}

impl Cloud {
    /// Gives what says that the push arrived, and what lets it go. Both sides give up after
    /// `PATIENCE`, so a push that never comes fails the test instead of hanging it.
    fn hold_next_push(&self) -> (Receiver<()>, Sender<()>) {
        let (arrive, arrived) = channel();
        let (release, released) = channel();
        *self.hold.lock().unwrap() = Some((arrive, released));
        (arrived, release)
    }

    fn set_fault(&self, fault: Option<(&'static str, ServerError)>) {
        *self.fault.lock().unwrap() = fault;
    }

    fn fail(&self, call: &str) -> Result<(), ServerError> {
        match *self.fault.lock().unwrap() {
            Some((failing, error)) if failing == call => Err(error),
            _ => Ok(()),
        }
    }

    /// How a sync call with a token fails, if it does.
    fn check(&self, call: &str) -> Result<(), ServerError> {
        self.fail(call)?;
        if self.silent.load(SeqCst) {
            return Err(ServerError::Unreachable);
        }
        if self.revoked.load(SeqCst) {
            return Err(ServerError::Unauthorized);
        }
        Ok(())
    }

    fn push_sizes(&self) -> Vec<usize> {
        self.pushes.lock().unwrap().iter().map(Vec::len).collect()
    }

    /// The number of logins, pushes and pulls so far.
    fn calls(&self) -> (usize, usize, usize) {
        (
            *self.logins.lock().unwrap(),
            self.pushes.lock().unwrap().len(),
            self.sinces.lock().unwrap().len(),
        )
    }
}

impl ServerApi for Cloud {
    fn login(&self, username: &str, password: &str) -> Result<LoginOk, ServerError> {
        *self.logins.lock().unwrap() += 1;
        if self.silent.load(SeqCst) {
            return Err(ServerError::Unreachable);
        }
        self.fail("login")?;
        if password != PASSWORD || self.refuse_logins.load(SeqCst) {
            return Err(ServerError::InvalidCredentials);
        }
        Ok(LoginOk {
            token: Secret::new(format!("token-{username}")),
            expires_at: "2026-12-30T18:00:00.000Z".into(),
            server_time: "2026-12-30T06:00:00.000Z".into(),
            user: ServerUser {
                id: format!("user-{username}"),
                username: username.into(),
                clinic_id: username.into(),
                updated_at: "2026-12-27T10:00:00.000Z".into(),
            },
        })
    }

    fn push(&self, _token: &str, changes: &[Change]) -> Result<PushResult, ServerError> {
        let mut log = Vec::new();
        for change in changes {
            let value = serde_json::to_value(change).unwrap();
            let text = |v: &Value| v.as_str().unwrap().to_owned();
            log.push((text(&value["table"]), text(&value["row"]["id"])));
        }
        self.pushes.lock().unwrap().push(log);
        self.check("push")?;
        if let Some(left) = self.pushes_left.lock().unwrap().as_mut() {
            *left = left.checked_sub(1).ok_or(ServerError::Failed)?;
        }
        let bad = self.bad.lock().unwrap().clone();
        for change in changes {
            let value = serde_json::to_value(change).unwrap();
            if let Some((_, error)) = bad.iter().find(|(id, _)| value["row"]["id"] == id.as_str()) {
                return Err(*error);
            }
        }
        let hold = self.hold.lock().unwrap().take();
        if let Some((arrive, released)) = hold {
            arrive.send(()).unwrap();
            released.recv_timeout(PATIENCE).unwrap();
        }
        let mut rows = self.rows.lock().unwrap();
        let mut seq = self.seq.lock().unwrap();
        let (mut accepted, mut rejected) = (Vec::new(), Vec::new());
        for change in changes {
            let value = serde_json::to_value(change).unwrap();
            let table = value["table"].as_str().unwrap().to_owned();
            let id = value["row"]["id"].as_str().unwrap().to_owned();
            let key = (table.clone(), id.clone());
            let newer = rows.get(&key).is_none_or(|(_, stored)| {
                value["row"]["updated_at"].as_str() > stored["row"]["updated_at"].as_str()
            });
            if newer {
                *seq += 1;
                rows.insert(key, (*seq, value));
                accepted.push(RowRef { table, id });
            } else {
                rejected.push(serde_json::from_value(rows[&key].1.clone()).unwrap());
            }
        }
        if self.lose_answer.swap(false, SeqCst) {
            return Err(ServerError::Unreachable);
        }
        Ok(PushResult { accepted, rejected })
    }

    fn pull(&self, _token: &str, since: i64) -> Result<PullPage, ServerError> {
        self.sinces.lock().unwrap().push(since);
        self.check("pull")?;
        if self.stuck_cursor.load(SeqCst) {
            let page =
                json!({"changes": [], "cursor": since, "has_more": true, "server_time": "t"});
            return Ok(serde_json::from_value(page).unwrap());
        }
        let mut newer: Vec<(i64, Value)> = self.rows.lock().unwrap().values().cloned().collect();
        newer.retain(|(seq, _)| *seq > since);
        newer.sort_by_key(|(seq, _)| *seq);
        let has_more = newer.len() > PAGE;
        newer.truncate(PAGE);
        let cursor = newer.last().map_or(since, |(seq, _)| *seq);
        let changes: Vec<Value> = newer
            .into_iter()
            .map(|(seq, mut change)| {
                change["seq"] = seq.into();
                change
            })
            .collect();
        let server_time = self.server_time.lock().unwrap().clone();
        let page = json!({"changes": changes, "cursor": cursor, "has_more": has_more,
            "server_time": server_time.unwrap_or_else(|| "t".into())});
        Ok(serde_json::from_value(page).unwrap())
    }

    fn internet_works(&self) -> bool {
        self.asked.fetch_add(1, SeqCst);
        self.internet.load(SeqCst)
    }
}

/// A PC that has finished setup for one unit.
fn pc(cloud: &Arc<Cloud>, unit: &str) -> (Folder, ClinicCore) {
    let folder = Folder::new();
    let core = ClinicCore::new(folder.db(), cloud.clone()).unwrap();
    core.begin_setup(unit, PASSWORD, &|_| {}).unwrap();
    core.finish_setup().unwrap();
    (folder, core)
}

fn two_pcs() -> (Arc<Cloud>, (Folder, ClinicCore), (Folder, ClinicCore)) {
    let cloud = Arc::new(Cloud::default());
    let vasna = pc(&cloud, "vasna");
    let vadodara = pc(&cloud, "vadodara");
    (cloud, vasna, vadodara)
}

fn cycle(core: &ClinicCore) {
    assert_eq!(core.sync_once(), TokenOutcome::Ready);
}

fn register(core: &ClinicCore, name: &str) -> String {
    core.register_patient(&PatientInput {
        full_name: name.into(),
        gender: "female".into(),
        age: None,
        phone: String::new(),
        address: String::new(),
    })
    .unwrap()
}

/// Saves the visit with this id, so a second call edits it.
fn save(core: &ClinicCore, patient_id: &str, id: &str, complain: &str) {
    // Two edits of one row in the same millisecond would look like one.
    thread::sleep(Duration::from_millis(2));
    core.save_visit(&VisitInput {
        id: id.into(),
        patient_id: patient_id.into(),
        date: ist_today(),
        complain: complain.into(),
        treatment: String::new(),
        footnote: String::new(),
    })
    .unwrap();
}

/// A patient with one visit, saved on this PC.
fn written(core: &ClinicCore, complain: &str) -> (String, String) {
    let patient = register(core, "Test Patient");
    let visit = uuid::Uuid::new_v4().to_string();
    save(core, &patient, &visit, complain);
    (patient, visit)
}

fn visit(core: &ClinicCore, patient_id: &str) -> VisitRecord {
    let mut visits = core.list_visits(patient_id).unwrap();
    assert_eq!(visits.len(), 1);
    visits.remove(0)
}

fn pending(core: &ClinicCore) -> u64 {
    count_pending(&core.db()).unwrap()
}

#[test]
fn a_formatted_visit_reaches_the_other_pc() {
    let (_cloud, (_a, vasna), (_b, vadodara)) = two_pcs();
    let (patient, _) = written(&vasna, FORMATTED);
    assert_eq!(pending(&vasna), 3);
    cycle(&vasna);
    cycle(&vadodara);
    let there = visit(&vadodara, &patient);
    assert_eq!(there.complain, FORMATTED);
    assert_eq!(there.clinic_id, "vasna");
    assert_eq!((pending(&vasna), pending(&vadodara)), (0, 0));
}

#[test]
fn a_visit_edited_while_its_push_is_held_goes_out_again() {
    let (cloud, (_a, vasna), (_b, vadodara)) = two_pcs();
    let (patient, id) = written(&vasna, "first text");
    let (arrived, release) = cloud.hold_next_push();
    thread::scope(|scope| {
        let running = scope.spawn(|| vasna.sync_once());
        arrived.recv_timeout(PATIENCE).expect("a push");
        // Also shows that the database is free while a push is under way.
        save(&vasna, &patient, &id, "final text");
        release.send(()).unwrap();
        assert_eq!(running.join().unwrap(), TokenOutcome::Ready);
    });
    assert_eq!(pending(&vasna), 1, "only the edited visit is unsent");
    assert_eq!(visit(&vasna, &patient).complain, "final text");
    cycle(&vasna);
    assert_eq!(pending(&vasna), 0);
    cycle(&vadodara);
    assert_eq!(visit(&vadodara, &patient).complain, "final text");
}

#[test]
fn a_push_that_loses_at_the_server_takes_the_servers_row() {
    let (_cloud, (_a, vasna), (_b, vadodara)) = two_pcs();
    let (patient, id) = written(&vasna, "start");
    cycle(&vasna);
    cycle(&vadodara);
    save(&vasna, &patient, &id, "older edit");
    save(&vadodara, &patient, &id, "newer edit");
    cycle(&vadodara);
    // Past everything, so only the rejection can bring the server's row.
    vasna
        .db()
        .execute(
            "UPDATE app_meta SET value = '1000' WHERE key = 'pull_cursor'",
            [],
        )
        .unwrap();
    cycle(&vasna);
    assert_eq!(visit(&vasna, &patient).complain, "newer edit");
    assert_eq!(pending(&vasna), 0);
}

#[test]
fn a_locked_app_contacts_nobody() {
    let cloud = Arc::new(Cloud::default());
    let (folder, core) = pc(&cloud, "vasna");
    register(&core, "Test Patient");
    drop(core);
    let core = ClinicCore::new(folder.db(), cloud.clone()).unwrap();
    let before = cloud.calls();
    assert_eq!(core.sync_once(), TokenOutcome::NotApplicable);
    assert_eq!(cloud.calls(), before);
    assert_eq!(code(core.new_row_meta()), "internal");
    assert_eq!(pending(&core), 2);
}

fn stored_cursor(core: &ClinicCore) -> i64 {
    let cursor = meta_get(&core.db(), meta_key::PULL_CURSOR).unwrap();
    cursor.expect("a cursor").parse().unwrap()
}

fn new_id() -> String {
    uuid::Uuid::new_v4().to_string()
}

#[test]
fn pushes_hold_10_rows_parents_first_and_oldest_edit_first() {
    let cloud = Arc::new(Cloud::default());
    let (_folder, core) = pc(&cloud, "vasna");
    let patients: Vec<String> = (0..8)
        .map(|i| register(&core, &format!("Patient {i}")))
        .collect();
    let visits: Vec<String> = (0..9).map(|_| new_id()).collect();
    for id in &visits {
        save(&core, &patients[0], id, "note");
    }
    // Edited again, so it is now the newest.
    save(&core, &patients[0], &visits[0], "note, edited");
    cycle(&core);
    assert_eq!(cloud.push_sizes(), [10, 10, 5]);
    let sent: Vec<(String, String)> = cloud.pushes.lock().unwrap().concat();
    let tables: Vec<&str> = sent.iter().map(|(table, _)| table.as_str()).collect();
    assert_eq!(
        tables,
        [
            ["patients"; 8].as_slice(),
            &["case_files"; 8],
            &["visits"; 9]
        ]
        .concat()
    );
    let mut wanted = visits[1..].to_vec();
    wanted.push(visits[0].clone());
    let last: Vec<String> = sent[16..].iter().map(|(_, id)| id.clone()).collect();
    assert_eq!(last, wanted);
    assert_eq!(pending(&core), 0);
}

#[test]
fn an_eleventh_row_makes_a_second_push() {
    let cloud = Arc::new(Cloud::default());
    let (_folder, core) = pc(&cloud, "vasna");
    let patient = register(&core, "Test Patient");
    for i in 0..4 {
        register(&core, &format!("Patient {i}"));
    }
    save(&core, &patient, &new_id(), "note");
    cycle(&core);
    assert_eq!(cloud.push_sizes(), [10, 1]);
}

#[test]
fn a_push_is_cut_at_512_kb_and_a_larger_row_goes_alone() {
    let cloud = Arc::new(Cloud::default());
    let (_folder, core) = pc(&cloud, "vasna");
    let patient = register(&core, "Test Patient");
    // Three full boxes: 300 KB of plain letters, or 600 KB of two-byte ones.
    let large = |letter: &str| {
        let text = letter.repeat(100_000);
        core.save_visit(&VisitInput {
            id: new_id(),
            patient_id: patient.clone(),
            date: ist_today(),
            complain: text.clone(),
            treatment: text.clone(),
            footnote: text,
        })
        .unwrap();
        thread::sleep(Duration::from_millis(2));
    };
    for _ in 0..3 {
        large("a");
    }
    cycle(&core);
    assert_eq!(cloud.push_sizes(), [3, 1, 1]);

    cloud.pushes.lock().unwrap().clear();
    large("é");
    register(&core, "Another");
    cycle(&core);
    assert_eq!(cloud.push_sizes(), [2, 1]);
    assert_eq!(pending(&core), 0);
}

#[test]
fn rows_whose_answer_was_lost_are_sent_again_and_exist_once() {
    let (cloud, (_a, vasna), (_b, vadodara)) = two_pcs();
    let (patient, _) = written(&vasna, FORMATTED);
    cloud.lose_answer.store(true, SeqCst);
    cycle(&vasna);
    assert_eq!(pending(&vasna), 3);
    assert_eq!(cloud.rows.lock().unwrap().len(), 3);
    cycle(&vasna);
    assert_eq!(cloud.push_sizes(), [3, 3]);
    assert_eq!(pending(&vasna), 0);
    assert_eq!(cloud.rows.lock().unwrap().len(), 3);
    cycle(&vadodara);
    assert_eq!(visit(&vadodara, &patient).complain, FORMATTED);
}

#[test]
fn a_silent_server_leaves_everything_unsent_and_the_token_held() {
    let cloud = Arc::new(Cloud::default());
    let (_folder, core) = pc(&cloud, "vasna");
    written(&core, "note");
    cloud.silent.store(true, SeqCst);
    cycle(&core);
    assert_eq!(pending(&core), 3);
    cloud.silent.store(false, SeqCst);
    let logins = cloud.calls().0;
    cycle(&core);
    assert_eq!(cloud.calls().0, logins);
    assert_eq!(pending(&core), 0);
}

#[test]
fn with_nothing_to_send_a_cycle_only_pulls_and_keeps_the_cursor() {
    let cloud = Arc::new(Cloud::default());
    let (_folder, core) = pc(&cloud, "vasna");
    written(&core, "note");
    cycle(&core);
    let cursor = stored_cursor(&core);
    let (logins, pushes, pulls) = cloud.calls();
    cycle(&core);
    assert_eq!(cloud.calls(), (logins, pushes, pulls + 1));
    assert_eq!(stored_cursor(&core), cursor);
}

#[test]
fn each_pull_starts_from_the_last_stored_page() {
    let cloud = Arc::new(Cloud::default());
    let (_a, vasna) = pc(&cloud, "vasna");
    written(&vasna, "note");
    cycle(&vasna);
    let (_b, vadodara) = pc(&cloud, "vadodara");
    let at_setup = stored_cursor(&vadodara);
    assert_eq!(at_setup, 3);
    for i in 0..3 {
        register(&vasna, &format!("Patient {i}"));
    }
    cycle(&vasna);
    cloud.sinces.lock().unwrap().clear();
    cycle(&vadodara);
    cycle(&vadodara);
    // Six new rows in pages of 4, and then nothing.
    assert_eq!(*cloud.sinces.lock().unwrap(), [at_setup, 7, 9]);

    cloud.sinces.lock().unwrap().clear();
    cloud.stuck_cursor.store(true, SeqCst);
    cycle(&vadodara);
    assert_eq!(*cloud.sinces.lock().unwrap(), [9]);
    assert_eq!(stored_cursor(&vadodara), 9);
}

#[test]
fn two_cycles_started_together_run_one_after_the_other() {
    let cloud = Arc::new(Cloud::default());
    let (_folder, core) = pc(&cloud, "vasna");
    written(&core, "note");
    cloud.sinces.lock().unwrap().clear();
    let (arrived, release) = cloud.hold_next_push();
    thread::scope(|scope| {
        let first = scope.spawn(|| cycle(&core));
        arrived.recv_timeout(PATIENCE).expect("a push");
        let calls = cloud.calls();
        let second = scope.spawn(|| cycle(&core));
        thread::sleep(Duration::from_millis(300));
        assert!(!second.is_finished());
        assert_eq!(cloud.calls(), calls, "the second waits for the first");
        release.send(()).unwrap();
        first.join().unwrap();
        second.join().unwrap();
    });
    assert_eq!(cloud.push_sizes(), [3]);
    assert_eq!(*cloud.sinces.lock().unwrap(), [0, 3]);
}

#[test]
fn a_refused_token_is_replaced_and_a_refused_login_ends_the_password() {
    // A 401 on the push, then one on the pull.
    for unsent in [true, false] {
        let cloud = Arc::new(Cloud::default());
        let (_folder, core) = pc(&cloud, "vasna");
        if unsent {
            register(&core, "Test Patient");
        }
        cloud.revoked.store(true, SeqCst);
        let logins = cloud.calls().0;
        cycle(&core);
        assert_eq!(cloud.calls().0, logins, "unsent: {unsent}");
        cycle(&core);
        assert_eq!(cloud.calls().0, logins + 1, "unsent: {unsent}");
        cloud.refuse_logins.store(true, SeqCst);
        assert_eq!(core.sync_once(), TokenOutcome::PasswordRejected);
        assert_eq!(core.sync_once(), TokenOutcome::NotApplicable);
    }
}

fn status(core: &ClinicCore) -> SyncStatus {
    core.sync_status().expect("a status")
}

fn state(core: &ClinicCore) -> SyncState {
    status(core).state
}

/// A new session on a PC that is set up, so the next cycle has to log in.
fn log_in_again(core: &ClinicCore) {
    core.login_with_password(PASSWORD).unwrap();
}

/// A PC whose next cycle makes this call, after a good cycle.
fn about_to(call: &str) -> (Arc<Cloud>, Folder, ClinicCore) {
    let cloud = Arc::new(Cloud::default());
    let (folder, core) = pc(&cloud, "vasna");
    cycle(&core);
    match call {
        "login" => log_in_again(&core),
        "push" => {
            register(&core, "Test Patient");
        }
        _ => {}
    }
    (cloud, folder, core)
}

#[test]
fn sync_status_without_a_password_is_not_syncing() {
    let cloud = Arc::new(Cloud::default());
    let folder = Folder::new();
    let core = ClinicCore::new(folder.db(), cloud.clone()).unwrap();
    let recovery = core.begin_setup("vasna", PASSWORD, &|_| {}).unwrap();
    core.finish_setup().unwrap();
    // Whether the last cycle was good or found no internet.
    for silent in [false, true] {
        log_in_again(&core);
        cloud.silent.store(silent, SeqCst);
        core.sync_once();
        core.login_with_recovery_code(&recovery.recovery_code)
            .unwrap();
        assert_eq!(state(&core), SyncState::NotSyncing, "silent: {silent}");
        assert_eq!(core.sync_once(), TokenOutcome::NotApplicable);
        assert_eq!(state(&core), SyncState::NotSyncing, "silent: {silent}");
    }
    cloud.silent.store(false, SeqCst);
    log_in_again(&core);
    cloud.refuse_logins.store(true, SeqCst);
    assert_eq!(core.sync_once(), TokenOutcome::PasswordRejected);
    assert_eq!(state(&core), SyncState::NotSyncing);
}

#[test]
fn sync_status_no_answer_and_no_internet_is_offline() {
    for call in ["login", "push", "pull"] {
        let (cloud, _folder, core) = about_to(call);
        cloud.set_fault(Some((call, ServerError::Unreachable)));
        core.sync_once();
        assert_eq!(state(&core), SyncState::Offline, "{call}");
    }
}

#[test]
fn sync_status_no_answer_while_the_internet_works_is_not_syncing() {
    for call in ["login", "push", "pull"] {
        let (cloud, _folder, core) = about_to(call);
        cloud.internet.store(true, SeqCst);
        cloud.set_fault(Some((call, ServerError::Unreachable)));
        core.sync_once();
        assert_eq!(state(&core), SyncState::NotSyncing, "{call}");
    }
}

#[test]
fn sync_status_a_bad_answer_is_not_syncing() {
    for (call, error) in [
        ("login", ServerError::Failed),
        ("login", ServerError::LockedOut),
        ("push", ServerError::Failed),
        ("push", ServerError::Unauthorized),
        // Also a page that cannot be read.
        ("pull", ServerError::Failed),
        ("pull", ServerError::Unauthorized),
    ] {
        let (cloud, _folder, core) = about_to(call);
        cloud.set_fault(Some((call, error)));
        core.sync_once();
        assert_eq!(state(&core), SyncState::NotSyncing, "{call}: {error:?}");
    }

    let (cloud, _folder, core) = about_to("pull");
    cloud.stuck_cursor.store(true, SeqCst);
    cycle(&core);
    assert_eq!(state(&core), SyncState::NotSyncing, "a cursor that stays");

    // A unit the database does not know.
    let (cloud, _folder, core) = about_to("pull");
    let row = json!({"table": "patients", "row": {"id": "p", "clinic_id": "surat",
        "updated_at": "2026-12-27T10:00:00.000Z", "deleted_at": null, "trash_group_id": null,
        "patient_code": null, "full_name": "A", "phone": null, "age": null,
        "age_recorded_on": null, "gender": "female", "address": null}});
    cloud
        .rows
        .lock()
        .unwrap()
        .insert(("patients".into(), "p".into()), (1, row));
    cycle(&core);
    assert_eq!(
        state(&core),
        SyncState::NotSyncing,
        "a row that cannot be stored"
    );
}

#[test]
fn sync_status_is_syncing_until_a_cycle_has_ended_and_no_row_waits() {
    let cloud = Arc::new(Cloud::default());
    let (_folder, core) = pc(&cloud, "vasna");
    assert_eq!(state(&core), SyncState::Syncing, "no cycle yet");
    cycle(&core);
    assert_eq!(state(&core), SyncState::Synced);
    register(&core, "Test Patient");
    let now = status(&core);
    assert_eq!(
        (now.state, now.waiting, now.unsent),
        (SyncState::Syncing, 2, 2)
    );
    cycle(&core);
    let now = status(&core);
    assert_eq!(
        (now.state, now.waiting, now.unsent),
        (SyncState::Synced, 0, 0)
    );
}

#[test]
fn sync_status_asks_for_the_internet_only_after_no_answer_and_only_once() {
    let cloud = Arc::new(Cloud::default());
    let (_folder, core) = pc(&cloud, "vasna");
    register(&core, "Test Patient");
    cycle(&core);
    cloud.set_fault(Some(("pull", ServerError::Failed)));
    cycle(&core);
    status(&core);
    assert_eq!(cloud.asked.load(SeqCst), 0);
    cloud.set_fault(None);
    cloud.silent.store(true, SeqCst);
    cycle(&core);
    status(&core);
    status(&core);
    assert_eq!(cloud.asked.load(SeqCst), 1);
}

#[test]
fn sync_status_counts_the_seconds_since_the_last_good_cycle() {
    let cloud = Arc::new(Cloud::default());
    let (_folder, core) = pc(&cloud, "vasna");
    assert_eq!(status(&core).seconds_since_sync, None);
    cloud.silent.store(true, SeqCst);
    cycle(&core);
    assert_eq!(status(&core).seconds_since_sync, None);
    cloud.silent.store(false, SeqCst);
    cycle(&core);
    assert_eq!(status(&core).seconds_since_sync, Some(0));
    thread::sleep(Duration::from_millis(1100));
    cloud.silent.store(true, SeqCst);
    cycle(&core);
    assert!(status(&core).seconds_since_sync >= Some(1));
}

#[test]
fn sync_status_a_good_cycle_clears_a_bad_one() {
    for internet in [false, true] {
        let cloud = Arc::new(Cloud::default());
        let (_folder, core) = pc(&cloud, "vasna");
        cloud.internet.store(internet, SeqCst);
        cloud.silent.store(true, SeqCst);
        cycle(&core);
        assert_ne!(state(&core), SyncState::Synced);
        cloud.silent.store(false, SeqCst);
        cycle(&core);
        assert_eq!(state(&core), SyncState::Synced, "internet: {internet}");
    }
}

#[test]
fn sync_status_revision_rises_when_rows_from_the_server_are_stored() {
    let (_cloud, (_a, vasna), (_b, vadodara)) = two_pcs();
    assert_eq!(status(&vasna).revision, 0);
    cycle(&vasna);
    assert_eq!(status(&vasna).revision, 0, "an empty page");
    let (patient, id) = written(&vadodara, "start");
    cycle(&vadodara);
    cycle(&vasna);
    assert_eq!(status(&vasna).revision, 1, "a page with rows");
    cycle(&vasna);
    assert_eq!(status(&vasna).revision, 1, "an empty page");

    save(&vasna, &patient, &id, "older edit");
    save(&vadodara, &patient, &id, "newer edit");
    cycle(&vadodara);
    // Past everything, so only the rejection can bring the server's row.
    vasna
        .db()
        .execute(
            "UPDATE app_meta SET value = '1000' WHERE key = 'pull_cursor'",
            [],
        )
        .unwrap();
    cycle(&vasna);
    assert_eq!(status(&vasna).revision, 2, "a rejected row");
}

#[test]
fn sync_status_of_a_locked_app_is_an_error() {
    let cloud = Arc::new(Cloud::default());
    let (folder, core) = pc(&cloud, "vasna");
    drop(core);
    let core = ClinicCore::new(folder.db(), cloud.clone()).unwrap();
    assert_eq!(code(core.sync_status()), "internal");
}

/// Every column of one stored row, `sync_status` among them.
fn row(core: &ClinicCore, table: &str, id: &str) -> Vec<(String, rusqlite::types::Value)> {
    let db = core.db();
    let mut query = db
        .prepare(&format!("SELECT * FROM {table} WHERE id = ?1"))
        .unwrap();
    let names: Vec<String> = query.column_names().map(String::from).collect();
    query
        .query_row([id], |r| {
            names
                .iter()
                .enumerate()
                .map(|(i, name)| Ok((name.clone(), r.get(i)?)))
                .collect()
        })
        .unwrap()
}

/// The row is the same on both PCs, and neither has anything left to send of it.
fn assert_same(a: &ClinicCore, b: &ClinicCore, table: &str, id: &str) {
    let here = row(a, table, id);
    assert_eq!(here, row(b, table, id), "{table}");
    let synced = ("sync_status".into(), "synced".to_owned().into());
    assert!(here.contains(&synced), "{here:?}");
}

fn stamp(core: &ClinicCore, table: &str, id: &str) -> String {
    let sql = format!("SELECT updated_at FROM {table} WHERE id = ?1");
    core.db().query_row(&sql, [id], |r| r.get(0)).unwrap()
}

fn set_stamp(core: &ClinicCore, table: &str, id: &str, at: &str) {
    let sql = format!("UPDATE {table} SET updated_at = ?2 WHERE id = ?1");
    core.db().execute(&sql, [id, at]).unwrap();
}

fn an_hour_ahead() -> String {
    (chrono::Utc::now() + chrono::TimeDelta::hours(1))
        .to_rfc3339_opts(chrono::SecondsFormat::Millis, true)
}

fn rename(core: &ClinicCore, patient_id: &str, name: &str) {
    let details = PatientInput {
        full_name: name.into(),
        gender: "female".into(),
        age: None,
        phone: String::new(),
        address: String::new(),
    };
    core.update_patient(patient_id, &details, true).unwrap();
}

/// Two PCs that both hold one patient with one visit.
#[allow(clippy::type_complexity)]
fn shared_visit() -> ((Folder, ClinicCore), (Folder, ClinicCore), String, String) {
    let (_cloud, vasna, vadodara) = two_pcs();
    let (patient, id) = written(&vasna.1, "start");
    cycle(&vasna.1);
    cycle(&vadodara.1);
    (vasna, vadodara, patient, id)
}

#[test]
fn the_newer_edit_wins_when_the_older_one_uploads_later() {
    let ((_a, vasna), (_b, vadodara), patient, id) = shared_visit();
    save(&vasna, &patient, &id, "older edit");
    save(&vadodara, &patient, &id, "newer edit");
    cycle(&vadodara);
    let before = status(&vasna).revision;
    // Losing is not an error (D-06).
    cycle(&vasna);
    assert!(status(&vasna).revision > before);
    assert_eq!(state(&vasna), SyncState::Synced);
    assert_eq!(visit(&vasna, &patient).complain, "newer edit");
    assert_same(&vasna, &vadodara, "visits", &id);
}

#[test]
fn the_newer_edit_wins_when_it_uploads_last() {
    let ((_a, vasna), (_b, vadodara), patient, id) = shared_visit();
    save(&vadodara, &patient, &id, "older edit");
    save(&vasna, &patient, &id, "newer edit");
    cycle(&vadodara);
    cycle(&vasna);
    cycle(&vadodara);
    assert_eq!(visit(&vadodara, &patient).complain, "newer edit");
    assert_same(&vasna, &vadodara, "visits", &id);
}

#[test]
fn edits_with_the_same_time_end_as_the_one_that_reached_the_server_first() {
    let ((_a, vasna), (_b, vadodara), patient, id) = shared_visit();
    save(&vasna, &patient, &id, "second to arrive");
    save(&vadodara, &patient, &id, "first to arrive");
    let at = an_hour_ahead();
    set_stamp(&vasna, "visits", &id, &at);
    set_stamp(&vadodara, "visits", &id, &at);
    cycle(&vadodara);
    cycle(&vasna);
    cycle(&vadodara);
    assert_eq!(visit(&vasna, &patient).complain, "first to arrive");
    assert_same(&vasna, &vadodara, "visits", &id);
}

#[test]
fn a_save_here_beats_a_pulled_row_stamped_an_hour_ahead() {
    let ((_a, vasna), (_b, vadodara), patient, id) = shared_visit();
    // As a PC whose clock is an hour fast writes them.
    save(&vasna, &patient, &id, "from the fast clock");
    rename(&vasna, &patient, "Fast Clock");
    let ahead = an_hour_ahead();
    set_stamp(&vasna, "visits", &id, &ahead);
    set_stamp(&vasna, "patients", &patient, &ahead);
    cycle(&vasna);
    cycle(&vadodara);
    assert_eq!(stamp(&vadodara, "visits", &id), ahead);

    save(&vadodara, &patient, &id, "saved here");
    rename(&vadodara, &patient, "Saved Here");
    assert!(stamp(&vadodara, "visits", &id) > ahead);
    assert!(stamp(&vadodara, "patients", &patient) > ahead);
    cycle(&vadodara);
    cycle(&vasna);
    assert_eq!(visit(&vasna, &patient).complain, "saved here");
    assert_eq!(vasna.get_patient(&patient).unwrap().full_name, "Saved Here");
    assert_same(&vasna, &vadodara, "visits", &id);
    assert_same(&vasna, &vadodara, "patients", &patient);
}

#[test]
fn a_stored_time_that_cannot_be_read_counts_as_none() {
    let cloud = Arc::new(Cloud::default());
    let (_folder, core) = pc(&cloud, "vasna");
    let (patient, id) = written(&core, "note");
    set_stamp(&core, "visits", &id, "t");
    set_stamp(&core, "patients", &patient, "t");
    let before = crate::time::now_utc();
    save(&core, &patient, &id, "edited");
    rename(&core, &patient, "Edited");
    let after = crate::time::now_utc();
    for at in [
        stamp(&core, "visits", &id),
        stamp(&core, "patients", &patient),
    ] {
        assert!(before <= at && at <= after, "{before} {at} {after}");
    }
}

#[test]
fn the_stamp_keeps_its_form_across_a_second_and_a_year() {
    let cloud = Arc::new(Cloud::default());
    let (_folder, core) = pc(&cloud, "vasna");
    let (patient, id) = written(&core, "note");
    for (stored, next) in [
        ("2099-03-05T10:00:00.000Z", "2099-03-05T10:00:00.001Z"),
        ("2099-03-05T10:00:00.999Z", "2099-03-05T10:00:01.000Z"),
        ("2099-12-31T23:59:59.999Z", "2100-01-01T00:00:00.000Z"),
    ] {
        set_stamp(&core, "visits", &id, stored);
        set_stamp(&core, "patients", &patient, stored);
        // A new text and name each time: saving the same one writes nothing.
        save(&core, &patient, &id, next);
        rename(&core, &patient, next);
        assert_eq!(stamp(&core, "visits", &id), next);
        assert_eq!(stamp(&core, "patients", &patient), next);
    }
}

#[test]
fn a_day_written_offline_goes_up_in_the_first_cycle() {
    let (cloud, (_a, vasna), (_b, vadodara)) = two_pcs();
    cloud.silent.store(true, SeqCst);
    let patients: Vec<String> = (0..3)
        .map(|i| register(&vasna, &format!("Patient {i}")))
        .collect();
    let visits: Vec<(usize, String)> = [0, 1, 2, 0].map(|who| (who, new_id())).into();
    for (who, id) in &visits {
        save(&vasna, &patients[*who], id, "offline note");
    }
    cycle(&vasna);
    assert_eq!(state(&vasna), SyncState::Offline);
    assert_eq!(pending(&vasna), 10);

    cloud.silent.store(false, SeqCst);
    cycle(&vasna);
    assert_eq!(pending(&vasna), 0);
    cycle(&vadodara);
    for id in &patients {
        assert_same(&vasna, &vadodara, "patients", id);
    }
    for (_, id) in &visits {
        assert_same(&vasna, &vadodara, "visits", id);
    }
}

fn refuse(cloud: &Cloud, ids: &[&str], error: ServerError) {
    *cloud.bad.lock().unwrap() = ids.iter().map(|id| (id.to_string(), error)).collect();
}

fn case_file(core: &ClinicCore, patient_id: &str) -> String {
    let sql = "SELECT id FROM case_files WHERE patient_id = ?1";
    core.db()
        .query_row(sql, [patient_id], |r| r.get(0))
        .unwrap()
}

/// The names in the status.
fn named(core: &ClinicCore) -> Vec<String> {
    let mut names = status(core).refused;
    names.sort();
    names
}

/// The ids of each push since the last call.
fn sent(cloud: &Cloud) -> Vec<Vec<String>> {
    let pushes = std::mem::take(&mut *cloud.pushes.lock().unwrap());
    let ids = |push: Vec<(String, String)>| push.into_iter().map(|(_, id)| id).collect();
    pushes.into_iter().map(ids).collect()
}

fn one_pc() -> (Arc<Cloud>, Folder, ClinicCore) {
    let cloud = Arc::new(Cloud::default());
    let (folder, core) = pc(&cloud, "vasna");
    (cloud, folder, core)
}

#[test]
fn one_refused_row_does_not_stop_the_others() {
    let (cloud, _folder, core) = one_pc();
    let patient = register(&core, "Test Patient");
    let visits: Vec<String> = (0..4).map(|_| new_id()).collect();
    for id in &visits {
        save(&core, &patient, id, "note");
    }
    let before = row(&core, "visits", &visits[1]);
    refuse(&cloud, &[&visits[1]], ServerError::Refused);
    cycle(&core);
    assert_eq!(pending(&core), 1);
    assert_eq!(cloud.rows.lock().unwrap().len(), 5);
    assert_eq!(row(&core, "visits", &visits[1]), before);
    let now = status(&core);
    assert_eq!(
        (now.state, now.waiting, now.unsent),
        (SyncState::Synced, 0, 1)
    );
    assert_eq!(now.refused, ["Test Patient"]);
}

#[test]
fn a_refused_row_is_named_by_its_patient_once() {
    for table in ["patients", "case_files", "visits"] {
        let (cloud, _folder, core) = one_pc();
        let (patient, visit) = written(&core, "note");
        let id = match table {
            "patients" => patient.clone(),
            "case_files" => case_file(&core, &patient),
            _ => visit,
        };
        refuse(&cloud, &[&id], ServerError::Refused);
        cycle(&core);
        assert_eq!(named(&core), ["Test Patient"], "{table}");
    }

    let (cloud, _folder, core) = one_pc();
    let (first, visit) = written(&core, "note");
    let second = register(&core, "Test Patient");
    let ids = [
        first.clone(),
        case_file(&core, &first),
        visit,
        case_file(&core, &second),
    ];
    refuse(
        &cloud,
        &ids.iter().map(String::as_str).collect::<Vec<_>>(),
        ServerError::Refused,
    );
    cycle(&core);
    assert_eq!(status(&core).unsent, 4);
    assert_eq!(named(&core), ["Test Patient", "Test Patient"]);
}

#[test]
fn a_refused_row_is_tried_again_alone_when_edited_asked_or_due() {
    let (cloud, _folder, core) = one_pc();
    let (patient, id) = written(&core, "note");
    refuse(&cloud, &[&id], ServerError::Refused);
    cycle(&core);
    sent(&cloud);
    cycle(&core);
    assert!(sent(&cloud).is_empty(), "not sent while nothing changed");

    // Edited, beside a new row: it goes alone, after the batch.
    save(&core, &patient, &id, "edited");
    let other = register(&core, "Other Patient");
    cycle(&core);
    let file = case_file(&core, &other);
    assert_eq!(sent(&cloud), [vec![other, file], vec![id.clone()]]);

    core.retry_refused();
    cycle(&core);
    assert_eq!(sent(&cloud), [[id.clone()]]);
    cycle(&core);
    assert!(sent(&cloud).is_empty(), "once");

    let mut memory = core.sync_memory();
    let refused = memory.refused.values_mut().next().expect("a refused row");
    let wait = refused.again.duration_since(std::time::Instant::now());
    assert!(
        wait > Duration::from_secs(590) && wait <= Duration::from_secs(600),
        "{wait:?}"
    );
    refused.again = std::time::Instant::now();
    drop(memory);
    cycle(&core);
    assert_eq!(sent(&cloud), [[id]]);
}

#[test]
fn an_accepted_row_is_no_longer_named() {
    let (cloud, _folder, core) = one_pc();
    let (_, id) = written(&core, "note");
    refuse(&cloud, &[&id], ServerError::Refused);
    cycle(&core);
    assert_eq!(named(&core), ["Test Patient"]);
    refuse(&cloud, &[], ServerError::Refused);
    core.retry_refused();
    cycle(&core);
    assert!(named(&core).is_empty());
    assert_eq!(status(&core).unsent, 0);
}

#[test]
fn a_newer_version_from_the_other_unit_ends_the_refusal() {
    let (cloud, (_a, vasna), (_b, vadodara)) = two_pcs();
    let (patient, id) = written(&vasna, "start");
    cycle(&vasna);
    cycle(&vadodara);
    save(&vasna, &patient, &id, "refused edit");
    refuse(&cloud, &[&id], ServerError::Refused);
    cycle(&vasna);
    assert_eq!(named(&vasna), ["Test Patient"]);
    refuse(&cloud, &[], ServerError::Refused);
    save(&vadodara, &patient, &id, "newer edit");
    cycle(&vadodara);
    cycle(&vasna);
    assert!(named(&vasna).is_empty());
    assert_eq!(status(&vasna).unsent, 0);
    assert_eq!(visit(&vasna, &patient).complain, "newer edit");
}

#[test]
fn a_row_that_gets_a_500_while_others_get_through_is_set_aside_like_a_refused_one() {
    let (cloud, _folder, core) = one_pc();
    let (_, id) = written(&core, "note");
    refuse(&cloud, &[&id], ServerError::Failed);
    cycle(&core);
    let now = status(&core);
    assert_eq!(
        (now.state, now.waiting, now.unsent),
        (SyncState::Synced, 0, 1)
    );
    assert_eq!(now.refused, ["Test Patient"]);
    sent(&cloud);
    cycle(&core);
    assert!(sent(&cloud).is_empty());
    // Tried again with nothing else to send, it stays named.
    core.retry_refused();
    cycle(&core);
    assert_eq!(sent(&cloud), [[id]]);
    assert_eq!(named(&core), ["Test Patient"]);
    assert_eq!(state(&core), SyncState::Synced);
}

#[test]
fn a_server_that_fails_every_push_blames_no_record() {
    let (cloud, (_a, vasna), (_b, vadodara)) = two_pcs();
    let theirs = register(&vadodara, "Their Patient");
    cycle(&vadodara);
    for i in 0..3 {
        register(&vasna, &format!("Patient {i}"));
    }
    cloud.set_fault(Some(("push", ServerError::Failed)));
    sent(&cloud);
    cycle(&vasna);
    assert_eq!(sent(&cloud).len(), 4, "the batch and three single rows");
    assert!(named(&vasna).is_empty());
    assert_eq!(state(&vasna), SyncState::NotSyncing);
    assert_eq!(pending(&vasna), 6);
    assert_eq!(
        vasna.get_patient(&theirs).unwrap().full_name,
        "Their Patient"
    );
}

#[test]
fn a_server_that_starts_failing_mid_pass_blames_no_record() {
    let (cloud, _folder, core) = one_pc();
    for i in 0..10 {
        register(&core, &format!("Patient {i}"));
    }
    // The first batch of 10 gets through, and nothing after it.
    *cloud.pushes_left.lock().unwrap() = Some(1);
    sent(&cloud);
    cycle(&core);
    assert_eq!(sent(&cloud).len(), 5, "two batches and three single rows");
    assert!(named(&core).is_empty());
    assert_eq!(pending(&core), 10);
    cycle(&core);
    assert!(named(&core).is_empty(), "still failing");
    *cloud.pushes_left.lock().unwrap() = None;
    cycle(&core);
    assert_eq!(pending(&core), 0);
}

#[test]
fn rows_that_keep_failing_do_not_hold_back_later_ones() {
    for bad in [3, 4] {
        let (cloud, _folder, core) = one_pc();
        let patients: Vec<String> = (0..bad)
            .map(|i| register(&core, &format!("Patient {i}")))
            .collect();
        // With the case files, 20 good rows.
        for _ in 0..20 - bad {
            save(&core, &patients[0], &new_id(), "note");
        }
        // The patients are the oldest rows, and go first.
        let ids: Vec<&str> = patients.iter().map(String::as_str).collect();
        refuse(&cloud, &ids, ServerError::Failed);
        cycle(&core);
        assert!(named(&core).is_empty(), "{bad}: nothing got through yet");
        assert_eq!(state(&core), SyncState::NotSyncing, "{bad}");
        cycle(&core);
        assert_eq!(pending(&core), bad, "{bad}");
        assert_eq!(named(&core).len() as u64, bad);
        assert_eq!(state(&core), SyncState::Synced, "{bad}");
    }
}

#[test]
fn rows_left_after_an_outage_get_their_turn() {
    let (cloud, _folder, core) = one_pc();
    let patients: Vec<String> = (0..3)
        .map(|i| register(&core, &format!("Patient {i}")))
        .collect();
    cloud.set_fault(Some(("push", ServerError::Failed)));
    cycle(&core);
    cycle(&core);
    cloud.set_fault(None);
    let ids: Vec<&str> = patients.iter().map(String::as_str).collect();
    refuse(&cloud, &ids, ServerError::Failed);
    // Nothing new is written, so only rows that were set aside are left to try.
    cycle(&core);
    cycle(&core);
    assert_eq!(pending(&core), 3, "the case files went");
    assert_eq!(named(&core).len(), 3);
}

#[test]
fn no_answer_or_a_401_in_the_middle_of_a_pass_ends_the_cycle() {
    for error in [ServerError::Unreachable, ServerError::Unauthorized] {
        let (cloud, _folder, core) = one_pc();
        let patients: Vec<String> = (0..4)
            .map(|i| register(&core, &format!("Patient {i}")))
            .collect();
        *cloud.bad.lock().unwrap() = vec![
            (patients[1].clone(), ServerError::Failed),
            (patients[2].clone(), error),
        ];
        let pulls = cloud.calls().2;
        cycle(&core);
        let pushes = sent(&cloud);
        assert_eq!(pushes.len(), 4, "{error}: the batch and three rows");
        assert_eq!(cloud.calls().2, pulls, "{error}: no pull");
        assert!(named(&core).is_empty(), "{error}");
        assert_eq!(pending(&core), 7, "{error}");
    }
}

#[test]
fn a_single_row_that_gets_a_500_is_sent_once() {
    let (cloud, _folder, core) = one_pc();
    let patient = register(&core, "Test Patient");
    cycle(&core);
    let id = new_id();
    save(&core, &patient, &id, "note");
    refuse(&cloud, &[&id], ServerError::Failed);
    sent(&cloud);
    cycle(&core);
    assert_eq!(sent(&cloud), [[id]]);
    assert_eq!(state(&core), SyncState::NotSyncing);
    assert!(named(&core).is_empty());
}

#[test]
fn the_clock_is_wrong_only_beyond_two_minutes() {
    let at = |time: &str| chrono::DateTime::parse_from_rfc3339(time).unwrap().to_utc();
    // The middle of the request is 10:00:00.000.
    let (sent, received) = (
        at("2026-12-30T09:59:58.000Z"),
        at("2026-12-30T10:00:02.000Z"),
    );
    for (server, off) in [
        ("2026-12-30T10:02:00.000Z", false),
        ("2026-12-30T10:02:00.001Z", true),
        ("2026-12-30T09:58:00.000Z", false),
        ("2026-12-30T09:57:59.999Z", true),
    ] {
        assert_eq!(clock_off(sent, received, server), Some(off), "{server}");
    }
    assert_eq!(clock_off(sent, received, "t"), None);
}

#[test]
fn sync_status_tells_of_a_wrong_clock_and_sync_goes_on() {
    let (cloud, (_a, vasna), (_b, vadodara)) = two_pcs();
    let says = |offset: chrono::TimeDelta| {
        let time = (chrono::Utc::now() + offset).to_rfc3339();
        *cloud.server_time.lock().unwrap() = Some(time);
    };
    let (patient, id) = written(&vadodara, "note");
    cycle(&vadodara);
    assert!(!status(&vasna).clock_wrong);
    says(chrono::TimeDelta::hours(1));
    written(&vasna, "from here");
    let stamps = stamp(&vadodara, "visits", &id);
    cycle(&vasna);
    assert!(status(&vasna).clock_wrong);
    assert_eq!(pending(&vasna), 0);
    assert_eq!(visit(&vasna, &patient).complain, "note");
    assert_eq!(stamp(&vasna, "visits", &id), stamps);

    // A time that cannot be read changes nothing.
    *cloud.server_time.lock().unwrap() = None;
    cycle(&vasna);
    assert!(status(&vasna).clock_wrong);
    says(chrono::TimeDelta::zero());
    cycle(&vasna);
    assert!(!status(&vasna).clock_wrong);
}

#[test]
fn sync_status_tells_of_a_failed_backup_and_the_date_of_the_last_good_one() {
    let (_cloud, folder, core) = about_to("pull");
    let backups = folder.db().with_file_name("backups");
    let said = || {
        let status = status(&core);
        (status.backup_failed, status.last_backup)
    };
    core.backup();
    // While the last attempt succeeded, the folder is not read.
    assert_eq!(said(), (false, None));

    std::fs::remove_dir_all(&backups).unwrap();
    std::fs::write(&backups, "in the way").unwrap();
    core.backup();
    assert_eq!(said(), (true, None));

    std::fs::remove_file(&backups).unwrap();
    std::fs::create_dir(&backups).unwrap();
    for name in ["clinic-2026-12-30.db", "clinic-2026-12-27.db", "notes.txt"] {
        std::fs::write(backups.join(name), "").unwrap();
    }
    // Only a file named as a backup counts.
    std::fs::create_dir(backups.join("clinic-2027-01-01.db")).unwrap();
    meta_set(&core.db(), meta_key::BACKUP_FAILED, "1").unwrap();
    assert_eq!(said(), (true, Some("2026-12-30".into())));

    core.backup();
    assert_eq!(said(), (false, None));
}
