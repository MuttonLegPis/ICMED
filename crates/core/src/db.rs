use std::{fs, path::Path};

use rusqlite::{Connection, OptionalExtension};
use rusqlite_migration::{M, Migrations};

use crate::CoreError;

const STEPS: &[M] = &[
    M::up(include_str!("../migrations/0001_initial.sql")),
    M::up(include_str!("../migrations/0002_last_visit.sql")),
];
const MIGRATIONS: Migrations = Migrations::from_slice(STEPS);

/// Keys of the `app_meta` table.
pub mod meta_key {
    pub const CLINIC_ID: &str = "clinic_id";
    pub const USERNAME: &str = "username";
    pub const RECOVERY_HASH: &str = "recovery_hash";
    pub const SETUP_COMPLETE: &str = "setup_complete";
    pub const PULL_CURSOR: &str = "pull_cursor";
    pub const PASSWORD_INVALIDATED: &str = "password_invalidated";
    pub const BACKUP_FAILED: &str = "backup_failed";
}

pub fn open_db(path: &Path) -> Result<Connection, CoreError> {
    if let Some(folder) = path.parent() {
        fs::create_dir_all(folder).map_err(CoreError::DataFolder)?;
    }
    let mut conn = Connection::open(path)?;
    let mode: String = conn.query_row("PRAGMA journal_mode=WAL", [], |row| row.get(0))?;
    if mode != "wal" {
        return Err(CoreError::NotWal);
    }
    // FULL, not NORMAL: a saved visit must survive a power cut.
    conn.execute_batch("PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;")?;
    // Up to 64 MB of pages, taken only as they are read. With SQLite's 2 MB a sorted case file
    // list takes over 600 ms at 100,000 patients.
    conn.execute_batch("PRAGMA cache_size=-65536;")?;
    MIGRATIONS.to_latest(&mut conn)?;
    Ok(conn)
}

pub fn meta_get(c: &Connection, key: &str) -> Result<Option<String>, CoreError> {
    let sql = "SELECT value FROM app_meta WHERE key = ?1";
    Ok(c.query_row(sql, [key], |row| row.get(0)).optional()?)
}

pub fn meta_set(c: &Connection, key: &str, value: &str) -> Result<(), CoreError> {
    c.execute(
        "INSERT INTO app_meta (key, value) VALUES (?1, ?2) \
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        [key, value],
    )?;
    Ok(())
}

pub fn meta_delete(c: &Connection, key: &str) -> Result<(), CoreError> {
    c.execute("DELETE FROM app_meta WHERE key = ?1", [key])?;
    Ok(())
}

/// Record rows not yet accepted by the server.
pub fn count_pending(c: &Connection) -> Result<u64, CoreError> {
    let sql = "SELECT (SELECT count(*) FROM patients WHERE sync_status = 'pending') \
                    + (SELECT count(*) FROM case_files WHERE sync_status = 'pending') \
                    + (SELECT count(*) FROM visits WHERE sync_status = 'pending')";
    let count: i64 = c.query_row(sql, [], |row| row.get(0))?;
    Ok(count.unsigned_abs())
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use super::*;

    fn temp_folder() -> PathBuf {
        std::env::temp_dir().join(format!("icmed-db-{}", uuid::Uuid::new_v4()))
    }

    fn strings(c: &Connection, sql: &str) -> Vec<String> {
        let mut statement = c.prepare(sql).unwrap();
        let rows = statement.query_map([], |r| r.get(0)).unwrap();
        rows.map(Result::unwrap).collect()
    }

    #[test]
    fn opens_a_new_file_in_wal_mode_with_full_sync() {
        let folder = temp_folder();
        let conn = open_db(&folder.join("nested").join("clinic.db")).unwrap();
        let mode: String = conn
            .query_row("PRAGMA journal_mode", [], |r| r.get(0))
            .unwrap();
        let sync: i64 = conn
            .query_row("PRAGMA synchronous", [], |r| r.get(0))
            .unwrap();
        assert_eq!((mode.as_str(), sync), ("wal", 2));
        drop(conn);
        fs::remove_dir_all(folder).unwrap();
    }

    #[test]
    fn creates_every_table_and_index_without_foreign_keys() {
        const SYNCED: &str = "id clinic_id updated_at deleted_at trash_group_id sync_status";
        let tables = [
            ("app_meta", "key value".to_string()),
            ("case_files", format!("{SYNCED} patient_id opened_date")),
            ("clinic_settings", "key value".to_string()),
            (
                "patients",
                format!("{SYNCED} patient_code full_name phone age age_recorded_on gender address"),
            ),
            (
                "users",
                "id username password_hash clinic_id updated_at deleted_at sync_status".to_string(),
            ),
            (
                "visits",
                format!("{SYNCED} case_file_id visit_date complain treatment footnote"),
            ),
        ];
        let folder = temp_folder();
        let conn = open_db(&folder.join("clinic.db")).unwrap();

        let names = strings(
            &conn,
            "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name",
        );
        assert_eq!(names, tables.each_ref().map(|t| t.0));
        for (table, columns) in &tables {
            let actual = strings(
                &conn,
                &format!("SELECT name FROM pragma_table_info('{table}')"),
            );
            assert_eq!(actual.join(" "), *columns, "{table}");
            let keys = strings(
                &conn,
                &format!("SELECT \"from\" FROM pragma_foreign_key_list('{table}')"),
            );
            assert!(keys.is_empty(), "{table} has a foreign key on {keys:?}");
        }

        let indexes = strings(
            &conn,
            "SELECT tbl_name || '(' || (SELECT group_concat(name) FROM pragma_index_info(m.name)) || ')' \
                 || iif(sql LIKE '%WHERE sync_status = ''pending''', ' pending', '') \
             FROM sqlite_master m WHERE type='index' AND sql IS NOT NULL ORDER BY 1",
        );
        assert_eq!(
            indexes,
            [
                "case_files(sync_status) pending",
                "case_files(updated_at)",
                "patients(full_name)",
                "patients(patient_code)",
                "patients(phone)",
                "patients(sync_status) pending",
                "patients(updated_at)",
                "visits(case_file_id)",
                "visits(case_file_id,visit_date)",
                "visits(sync_status) pending",
                "visits(updated_at)",
                "visits(visit_date)",
            ]
        );
        drop(conn);
        fs::remove_dir_all(folder).unwrap();
    }

    #[test]
    fn reopening_keeps_data() {
        let folder = temp_folder();
        let path = folder.join("clinic.db");
        let conn = open_db(&path).unwrap();
        meta_set(&conn, meta_key::USERNAME, "vasna").unwrap();
        drop(conn);
        // A second run of the migration would fail on CREATE TABLE.
        let conn = open_db(&path).unwrap();
        assert_eq!(
            meta_get(&conn, meta_key::USERNAME).unwrap().as_deref(),
            Some("vasna")
        );
        drop(conn);
        fs::remove_dir_all(folder).unwrap();
    }

    #[test]
    fn a_file_made_by_the_first_step_gets_the_later_ones_and_keeps_its_rows() {
        let folder = temp_folder();
        fs::create_dir_all(&folder).unwrap();
        let path = folder.join("clinic.db");
        let mut conn = Connection::open(&path).unwrap();
        Migrations::from_slice(&STEPS[..1])
            .to_latest(&mut conn)
            .unwrap();
        meta_set(&conn, meta_key::USERNAME, "vasna").unwrap();
        drop(conn);
        let conn = open_db(&path).unwrap();
        let version: i64 = conn
            .query_row("PRAGMA user_version", [], |r| r.get(0))
            .unwrap();
        assert_eq!(version, 2);
        assert_eq!(
            meta_get(&conn, meta_key::USERNAME).unwrap().as_deref(),
            Some("vasna")
        );
        drop(conn);
        fs::remove_dir_all(folder).unwrap();
    }

    #[test]
    fn meta_values_can_be_replaced_and_deleted() {
        let folder = temp_folder();
        let conn = open_db(&folder.join("clinic.db")).unwrap();
        assert_eq!(meta_get(&conn, meta_key::PULL_CURSOR).unwrap(), None);
        meta_set(&conn, meta_key::PULL_CURSOR, "1").unwrap();
        meta_set(&conn, meta_key::PULL_CURSOR, "2").unwrap();
        assert_eq!(
            meta_get(&conn, meta_key::PULL_CURSOR).unwrap().as_deref(),
            Some("2")
        );
        meta_delete(&conn, meta_key::PULL_CURSOR).unwrap();
        assert_eq!(meta_get(&conn, meta_key::PULL_CURSOR).unwrap(), None);
        drop(conn);
        fs::remove_dir_all(folder).unwrap();
    }

    #[test]
    fn counts_pending_rows_in_the_three_record_tables() {
        let folder = temp_folder();
        let conn = open_db(&folder.join("clinic.db")).unwrap();
        let count = count_pending(&conn).unwrap();
        assert_eq!(count, 0);
        let inserted = conn.execute_batch(
            "INSERT INTO patients (id, clinic_id, updated_at, full_name, gender) VALUES ('p', 'vasna', 't', 'n', 'f');
             INSERT INTO case_files (id, clinic_id, updated_at, patient_id) VALUES ('c', 'vasna', 't', 'p');
             INSERT INTO visits (id, clinic_id, updated_at, case_file_id, visit_date) VALUES ('v', 'vasna', 't', 'c', 't');
             INSERT INTO visits (id, clinic_id, updated_at, case_file_id, visit_date, sync_status)
                 VALUES ('s', 'vasna', 't', 'c', 't', 'synced');",
        );
        assert!(inserted.is_ok(), "{inserted:?}");
        assert_eq!(count_pending(&conn).unwrap(), 3);
        drop(conn);
        fs::remove_dir_all(folder).unwrap();
    }

    #[test]
    fn rejects_a_text_file_and_leaves_it_alone() {
        let folder = temp_folder();
        fs::create_dir_all(&folder).unwrap();
        let path = folder.join("clinic.db");
        let text = "not a database\n".repeat(20);
        fs::write(&path, &text).unwrap();
        assert_eq!(open_db(&path).unwrap_err().code(), "database");
        assert_eq!(fs::read_to_string(&path).unwrap(), text);
        fs::remove_dir_all(folder).unwrap();
    }
}
