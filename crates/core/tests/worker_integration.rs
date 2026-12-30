//! The Rust client against the real Worker. `node scripts/core-integration.mjs` starts one,
//! pushes rows to it and runs this.

use std::{env, fs, path::PathBuf, sync::Arc, thread, time::Duration};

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
