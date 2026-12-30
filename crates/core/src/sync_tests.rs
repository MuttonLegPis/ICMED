//! Whole cycles: two PCs on one fake cloud that keeps what is pushed to it.

use std::{
    collections::BTreeMap,
    sync::{
        Arc, Mutex,
        mpsc::{Receiver, Sender, channel},
    },
    thread,
    time::Duration,
};

use serde_json::{Value, json};

use crate::{
    ClinicCore, LoginOk, PatientInput, Secret, ServerApi, ServerError, ServerUser, TokenOutcome,
    VisitInput, VisitRecord,
    auth::service::tests::{Folder, PASSWORD, code},
    db::count_pending,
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
    /// The number of rows of each push.
    pushes: Mutex<Vec<usize>>,
    /// The cursor each pull asked from.
    sinces: Mutex<Vec<i64>>,
    /// The next push reports that it has arrived, and is stored once it is let go.
    hold: Mutex<Option<(Sender<()>, Receiver<()>)>>,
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
        if password != PASSWORD {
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
        self.pushes.lock().unwrap().push(changes.len());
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
        Ok(PushResult { accepted, rejected })
    }

    fn pull(&self, _token: &str, since: i64) -> Result<PullPage, ServerError> {
        self.sinces.lock().unwrap().push(since);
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
