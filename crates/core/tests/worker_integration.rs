//! The Rust client against the real Worker. `node scripts/core-integration.mjs` starts one,
//! pushes rows to it and runs this.

use std::{
    env, fs,
    path::{Path, PathBuf},
    sync::Arc,
    thread,
    time::Duration,
};

use icmed_core::{
    ClinicCore, HttpServerApi, PatientInput, SyncState, TokenOutcome, VisitInput, db, open_db,
    time::ist_today,
};
use rusqlite::types::Value as Sql;
use serde_json::Value;

fn var(name: &str) -> String {
    env::var(name)
        .unwrap_or_else(|_| panic!("{name} is not set; run node scripts/core-integration.mjs"))
}

#[test]
#[ignore = "needs a Worker: node scripts/core-integration.mjs"]
fn setup_downloads_what_the_worker_holds() {
    let server = HttpServerApi::new(&var("ICMED_TEST_URL")).unwrap();
    let folder = env::temp_dir().join(format!("icmed-worker-{}", uuid::Uuid::new_v4()));
    let path = folder.join("clinic.db");
    let core = ClinicCore::new(path.clone(), Arc::new(server)).unwrap();
    let started = core
        .begin_setup("vasna", &var("ICMED_TEST_PASSWORD"), &|_| {})
        .unwrap();
    assert_eq!(started.clinic_id, "vasna");
    drop(core);

    let conn = open_db(&path).unwrap();
    let pushed: Vec<Value> = serde_json::from_str(&var("ICMED_TEST_ROWS")).unwrap();
    assert_eq!(pushed.len(), 4);
    for change in &pushed {
        let table = change["table"].as_str().unwrap();
        let row = change["row"].as_object().unwrap();
        let id = row["id"].as_str().unwrap();
        // The Worker refuses a row without every synced column, so these are all of them.
        for (column, expected) in row
            .iter()
            .chain([(&"sync_status".into(), &"synced".into())])
        {
            let sql = format!("SELECT {column} FROM {table} WHERE id = ?1");
            let actual = match conn.query_row(&sql, [id], |r| r.get::<_, Sql>(0)).unwrap() {
                Sql::Null => Value::Null,
                Sql::Integer(number) => number.into(),
                Sql::Text(text) => text.into(),
                other => panic!("{table}.{column} holds {other:?}"),
            };
            assert_eq!(&actual, expected, "{table}.{column}");
        }
    }
    let cursor = db::meta_get(&conn, db::meta_key::PULL_CURSOR).unwrap();
    assert!(cursor.unwrap().parse::<i64>().unwrap() > 0);
    drop(conn);
    fs::remove_dir_all(folder).unwrap();
}

/// A PC set up for the one login the script seeds, in its own folder.
fn pc() -> (PathBuf, ClinicCore) {
    let server = HttpServerApi::new(&var("ICMED_TEST_URL")).unwrap();
    let folder = env::temp_dir().join(format!("icmed-worker-{}", uuid::Uuid::new_v4()));
    let core = ClinicCore::new(folder.join("clinic.db"), Arc::new(server)).unwrap();
    core.begin_setup("vasna", &var("ICMED_TEST_PASSWORD"), &|_| {})
        .unwrap();
    core.finish_setup().unwrap();
    (folder, core)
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

fn save(core: &ClinicCore, patient_id: &str, id: &str, complain: &str) {
    // A later edit needs a later time than the one before it.
    thread::sleep(Duration::from_millis(5));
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

fn text(core: &ClinicCore, patient_id: &str) -> String {
    let visits = core.list_visits(patient_id).unwrap();
    assert_eq!(visits.len(), 1);
    visits[0].complain.clone()
}

/// One cycle that the server accepted: any push or pull it cannot read shows as Not syncing.
fn sync(core: &ClinicCore) {
    assert_eq!(core.sync_once(), TokenOutcome::Ready);
    assert_eq!(core.sync_status().unwrap().state, SyncState::Synced);
}

#[test]
#[ignore = "needs a Worker: node scripts/core-integration.mjs"]
fn two_pcs_sync_through_the_worker() {
    const FORMATTED: &str = "<b>dry</b> <i>night</i> <u>cough</u><ul><li>rest</li></ul>";
    let (one_folder, one) = pc();
    let (two_folder, two) = pc();

    // The Worker accepts the body Rust writes.
    let patient = register(&one, "Invented Patient");
    let visit = uuid::Uuid::new_v4().to_string();
    save(&one, &patient, &visit, FORMATTED);
    sync(&one);
    assert_eq!(one.sync_status().unwrap().unsent, 0);

    sync(&two);
    assert_eq!(text(&two, &patient), FORMATTED);

    // Rust reads the Worker's rejection of the older edit.
    save(&one, &patient, &visit, "older edit");
    save(&two, &patient, &visit, "newer edit");
    sync(&two);
    sync(&one);
    for core in [&one, &two] {
        assert_eq!(text(core, &patient), "newer edit");
        assert_eq!(core.sync_status().unwrap().unsent, 0);
    }

    // And its refusal of a name over 200 characters.
    let fine = register(&one, "Invented Neighbour");
    let long = register(&one, "Invented Long Name");
    let name = "Long ".repeat(50);
    let conn = open_db(&one_folder.join("clinic.db")).unwrap();
    conn.execute(
        "UPDATE patients SET full_name = ?2 WHERE id = ?1",
        [&long, &name],
    )
    .unwrap();
    sync(&one);
    let marked = |id: &str| -> String {
        let sql = "SELECT sync_status FROM patients WHERE id = ?1";
        conn.query_row(sql, [id], |r| r.get(0)).unwrap()
    };
    assert_eq!(marked(&fine), "synced");
    assert_eq!(marked(&long), "pending");
    let status = one.sync_status().unwrap();
    assert_eq!((status.waiting, status.unsent), (0, 1));
    assert_eq!(status.refused, [name]);

    drop(conn);
    drop((one, two));
    fs::remove_dir_all(one_folder).unwrap();
    fs::remove_dir_all(two_folder).unwrap();
}

type Pc = (PathBuf, ClinicCore);

fn remove(pcs: [Pc; 2]) {
    for (folder, core) in pcs {
        drop(core);
        fs::remove_dir_all(folder).unwrap();
    }
}

/// Every column of every row of one patient, as this PC holds them.
fn rows(folder: &Path, patient_id: &str) -> Vec<String> {
    let conn = open_db(&folder.join("clinic.db")).unwrap();
    let mut all = Vec::new();
    for sql in [
        "SELECT * FROM patients WHERE id = ?1",
        "SELECT * FROM case_files WHERE patient_id = ?1",
        "SELECT v.* FROM visits v JOIN case_files c ON c.id = v.case_file_id \
         WHERE c.patient_id = ?1 ORDER BY v.id",
    ] {
        let mut query = conn.prepare(sql).unwrap();
        let columns = query.column_count();
        let mut rows = query.query([patient_id]).unwrap();
        while let Some(row) = rows.next().unwrap() {
            let values: Vec<Sql> = (0..columns).map(|i| row.get(i).unwrap()).collect();
            all.push(format!("{values:?}"));
        }
    }
    all
}

/// Both PCs hold the same rows of the patient, and neither has anything left to send.
fn assert_same(one: &Pc, two: &Pc, patient_id: &str) {
    for (_, core) in [one, two] {
        assert_eq!(core.sync_status().unwrap().unsent, 0);
    }
    assert_eq!(rows(&one.0, patient_id), rows(&two.0, patient_id));
}

/// The group and the text of a visit in Trash.
fn trashed(core: &ClinicCore, id: &str) -> Option<(String, String)> {
    let mut rows = core.list_trash().unwrap().into_iter();
    let row = rows.find(|row| row.id == id)?;
    Some((row.group_id, row.note.unwrap().complain))
}

/// The text of the patient's visits, newest first.
fn notes(core: &ClinicCore, patient_id: &str) -> Vec<String> {
    let visits = core.list_visits(patient_id).unwrap();
    visits.into_iter().map(|visit| visit.complain).collect()
}

/// Two PCs that both hold one patient with one visit, its text "first".
fn two_pcs_with_a_visit() -> (Pc, Pc, String, String) {
    let (one, two) = (pc(), pc());
    let patient = register(&one.1, "Invented Trash");
    let visit = uuid::Uuid::new_v4().to_string();
    save(&one.1, &patient, &visit, "first");
    sync(&one.1);
    sync(&two.1);
    (one, two, patient, visit)
}

/// The visit is in Trash at both with this text, and one Restore at `at` brings it back at both.
fn in_trash_at_both_until_restored(
    (at, other): (&Pc, &Pc),
    patient: &str,
    visit: &str,
    text: &str,
) {
    let mut group = String::new();
    for (_, core) in [at, other] {
        assert!(notes(core, patient).is_empty());
        let (found, note) = trashed(core, visit).unwrap();
        assert_eq!(note, text);
        group = found;
    }
    assert_same(at, other, patient);

    at.1.restore(&group).unwrap();
    sync(&at.1);
    sync(&other.1);
    for (_, core) in [at, other] {
        assert_eq!(notes(core, patient), [text]);
        assert_eq!(trashed(core, visit), None);
    }
    assert_same(at, other, patient);
}

/// One PC deletes a visit, the other types into it without knowing. Restore is at the other.
fn a_delete_and_an_unaware_edit(edit_first: bool, delete_sent_first: bool) {
    let (one, two, patient, visit) = two_pcs_with_a_visit();
    if edit_first {
        save(&two.1, &patient, &visit, "typed");
        one.1.delete_visit(&visit).unwrap();
    } else {
        one.1.delete_visit(&visit).unwrap();
        save(&two.1, &patient, &visit, "typed");
    }
    let (first, second) = if delete_sent_first {
        (&one.1, &two.1)
    } else {
        (&two.1, &one.1)
    };
    sync(first);
    sync(second);
    sync(first);
    in_trash_at_both_until_restored((&two, &one), &patient, &visit, "typed");
    remove([one, two]);
}

#[test]
#[ignore = "needs a Worker: node scripts/core-integration.mjs"]
fn a_delete_beats_a_later_unaware_edit_sent_after_it() {
    a_delete_and_an_unaware_edit(false, true);
}

#[test]
#[ignore = "needs a Worker: node scripts/core-integration.mjs"]
fn a_delete_beats_a_later_unaware_edit_sent_before_it() {
    a_delete_and_an_unaware_edit(false, false);
}

#[test]
#[ignore = "needs a Worker: node scripts/core-integration.mjs"]
fn a_delete_keeps_text_typed_before_it_and_sent_after_it() {
    a_delete_and_an_unaware_edit(true, true);
}

/// The delete of the other PC reaches an open card, which types on. The other PC restores.
fn typing_on_while_the_other_pc_restores(typing_sent_first: bool) {
    let (one, two, patient, visit) = two_pcs_with_a_visit();
    two.1.delete_visit(&visit).unwrap();
    sync(&two.1);
    sync(&one.1);
    save(&one.1, &patient, &visit, "typed on");
    let (group, _) = trashed(&two.1, &visit).unwrap();
    two.1.restore(&group).unwrap();
    let (first, second) = if typing_sent_first {
        (&one.1, &two.1)
    } else {
        (&two.1, &one.1)
    };
    sync(first);
    sync(second);
    sync(first);
    for core in [&one.1, &two.1] {
        assert_eq!(notes(core, &patient), ["typed on"]);
        assert_eq!(trashed(core, &visit), None);
    }
    assert_same(&one, &two, &patient);
    remove([one, two]);
}

#[test]
#[ignore = "needs a Worker: node scripts/core-integration.mjs"]
fn a_restore_holds_when_text_typed_into_the_trashed_visit_is_sent_first() {
    typing_on_while_the_other_pc_restores(true);
}

#[test]
#[ignore = "needs a Worker: node scripts/core-integration.mjs"]
fn a_restore_holds_when_text_typed_into_the_trashed_visit_is_sent_second() {
    typing_on_while_the_other_pc_restores(false);
}

#[test]
#[ignore = "needs a Worker: node scripts/core-integration.mjs"]
fn a_deleted_case_file_comes_back_with_the_visit_added_meanwhile() {
    let (one, two, patient, visit) = two_pcs_with_a_visit();
    let earlier = uuid::Uuid::new_v4().to_string();
    save(&one.1, &patient, &earlier, "trashed before");
    sync(&one.1);
    sync(&two.1);
    one.1.delete_visit(&earlier).unwrap();
    sync(&one.1);
    sync(&two.1);

    one.1.delete_case_file(&patient).unwrap();
    // The other PC does not know yet.
    save(&two.1, &patient, &visit, "typed later");
    let added = uuid::Uuid::new_v4().to_string();
    save(&two.1, &patient, &added, "added");
    let details = PatientInput {
        full_name: "Invented Trash".into(),
        gender: "female".into(),
        age: None,
        phone: String::new(),
        address: "Typed Street".into(),
    };
    two.1.update_patient(&patient, &details, true).unwrap();
    sync(&one.1);
    sync(&two.1);
    sync(&one.1);
    for core in [&one.1, &two.1] {
        let gone = core.get_patient(&patient).err().map(|error| error.code());
        assert_eq!(gone, Some("in_trash"));
        let today = core.list_todays_visits(None).unwrap();
        assert!(today.iter().all(|row| row.patient.id != patient));
    }
    assert_same(&one, &two, &patient);

    let entry = two.1.list_trash().unwrap();
    let entry = entry.iter().find(|row| row.id == patient).unwrap();
    two.1.restore(&entry.group_id).unwrap();
    sync(&two.1);
    sync(&one.1);
    for core in [&one.1, &two.1] {
        assert_eq!(notes(core, &patient), ["added", "typed later"]);
        let record = core.get_patient(&patient).unwrap();
        assert_eq!(record.address.as_deref(), Some("Typed Street"));
        assert_eq!(trashed(core, &earlier).unwrap().1, "trashed before");
    }
    assert_same(&one, &two, &patient);
    remove([one, two]);
}

/// The accepted limit D-21.
#[test]
#[ignore = "needs a Worker: node scripts/core-integration.mjs"]
fn restored_deleted_and_restored_again_before_a_sync_ends_in_trash() {
    let (one, two, patient, visit) = two_pcs_with_a_visit();
    one.1.delete_visit(&visit).unwrap();
    sync(&one.1);
    sync(&two.1);
    let (group, _) = trashed(&one.1, &visit).unwrap();

    one.1.restore(&group).unwrap();
    one.1.delete_visit(&visit).unwrap();
    let (again, _) = trashed(&one.1, &visit).unwrap();
    one.1.restore(&again).unwrap();
    sync(&one.1);
    sync(&two.1);
    in_trash_at_both_until_restored((&one, &two), &patient, &visit, "first");
    remove([one, two]);
}

/// A backup under an earlier day's name, as one written before today has.
const OLDER: &str = "clinic-2026-01-01.db";

fn older_backup((folder, core): &Pc) {
    core.backup();
    let backups = folder.join("backups");
    let today = backups.join(format!("clinic-{}.db", ist_today()));
    fs::rename(today, backups.join(OLDER)).unwrap();
}

/// docs/restore-backup.md, steps 2 to 5, in its order.
fn restore((folder, core): Pc) -> Pc {
    // 2. Close icmed. Closing writes today's backup from what clinic.db holds.
    core.backup();
    drop(core);
    // 3. Move the database and its two helper files, those that are there.
    let aside = folder.join("before-restore");
    fs::create_dir(&aside).unwrap();
    for name in ["clinic.db", "clinic.db-wal", "clinic.db-shm"] {
        if folder.join(name).exists() {
            fs::rename(folder.join(name), aside.join(name)).unwrap();
        }
    }
    // 4. Copy, not move, the chosen backup and name the copy clinic.db.
    fs::copy(folder.join("backups").join(OLDER), folder.join("clinic.db")).unwrap();
    // 5. Open icmed, which backs up at once when due, log in and let it sync.
    let server = HttpServerApi::new(&var("ICMED_TEST_URL")).unwrap();
    let core = ClinicCore::new(folder.join("clinic.db"), Arc::new(server)).unwrap();
    core.backup_if_due();
    core.login_with_password(&var("ICMED_TEST_PASSWORD"))
        .unwrap();
    sync(&core);
    (folder, core)
}

#[test]
#[ignore = "needs a Worker: node scripts/core-integration.mjs"]
fn restore_of_a_backup_brings_back_everything_that_was_sent() {
    let (one, two, patient, visit) = two_pcs_with_a_visit();
    let dropped = uuid::Uuid::new_v4().to_string();
    save(&one.1, &patient, &dropped, "deleted since");
    let gone = register(&one.1, "Invented Gone");
    save(
        &one.1,
        &gone,
        &uuid::Uuid::new_v4().to_string(),
        "case file deleted since",
    );
    sync(&one.1);
    sync(&two.1);

    // Unsent when the backup is written, sent afterwards, then changed at the other PC.
    let unsent = uuid::Uuid::new_v4().to_string();
    save(&one.1, &patient, &unsent, "unsent at the backup");
    older_backup(&one);
    sync(&one.1);
    sync(&two.1);
    save(&two.1, &patient, &unsent, "changed since");

    save(
        &one.1,
        &patient,
        &uuid::Uuid::new_v4().to_string(),
        "since at one",
    );
    sync(&one.1);
    save(
        &two.1,
        &patient,
        &uuid::Uuid::new_v4().to_string(),
        "since at two",
    );
    two.1.delete_visit(&dropped).unwrap();
    two.1.delete_case_file(&gone).unwrap();
    sync(&two.1);
    sync(&one.1);
    save(
        &one.1,
        &patient,
        &uuid::Uuid::new_v4().to_string(),
        "never sent",
    );

    let one = restore(one);
    let mut found = notes(&one.1, &patient);
    found.sort();
    assert_eq!(
        found,
        ["changed since", "first", "since at one", "since at two"]
    );
    assert_eq!(trashed(&one.1, &dropped).unwrap().1, "deleted since");
    let error = one.1.get_patient(&gone).err().map(|error| error.code());
    assert_eq!(error, Some("in_trash"));
    assert!(one.1.list_trash().unwrap().iter().any(|row| row.id == gone));
    let status = one.1.sync_status().unwrap();
    assert_eq!((status.unsent, status.backup_failed), (0, false));
    sync(&two.1);
    for id in [&patient, &gone] {
        assert_same(&one, &two, id);
    }

    // What was never sent is only in the database that was moved away.
    assert_eq!(trashed(&one.1, &visit), None);
    let moved = open_db(&one.0.join("before-restore").join("clinic.db")).unwrap();
    let sql = "SELECT count(*) FROM visits WHERE complain = 'never sent'";
    let kept: i64 = moved.query_row(sql, [], |row| row.get(0)).unwrap();
    assert_eq!(kept, 1);
    drop(moved);
    remove([one, two]);
}

#[test]
#[ignore = "needs a Worker: node scripts/core-integration.mjs"]
fn restore_of_an_unsent_edit_does_not_revive_a_visit_deleted_since() {
    let (one, two, patient, visit) = two_pcs_with_a_visit();
    save(&one.1, &patient, &visit, "typed, never sent");
    older_backup(&one);
    two.1.delete_visit(&visit).unwrap();
    sync(&two.1);

    let one = restore(one);
    sync(&two.1);
    for (_, core) in [&one, &two] {
        assert!(notes(core, &patient).is_empty());
        assert_eq!(trashed(core, &visit).unwrap().1, "typed, never sent");
    }
    assert_same(&one, &two, &patient);
    remove([one, two]);
}
