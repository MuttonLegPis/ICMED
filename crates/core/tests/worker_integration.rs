//! The Rust client against the real Worker. `node scripts/core-integration.mjs` starts one,
//! pushes rows to it and runs this.

use std::{env, fs, sync::Arc};

use icmed_core::{ClinicCore, HttpServerApi, db, open_db};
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
