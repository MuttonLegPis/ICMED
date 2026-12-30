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
    db::{meta_get, meta_key},
    model::{Change, PullPage, PushResult, RowRef},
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
        let page =
            json!({"changes": changes, "cursor": cursor, "has_more": has_more, "server_time": "t"});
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
        save(&core, &patient, &id, "edited");
        rename(&core, &patient, "Edited");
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
