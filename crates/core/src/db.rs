use std::{fs, path::Path};

use rusqlite::Connection;

use crate::CoreError;

pub fn open_db(path: &Path) -> Result<Connection, CoreError> {
    if let Some(folder) = path.parent() {
        fs::create_dir_all(folder).map_err(CoreError::DataFolder)?;
    }
    let conn = Connection::open(path)?;
    let mode: String = conn.query_row("PRAGMA journal_mode=WAL", [], |row| row.get(0))?;
    if mode != "wal" {
        return Err(CoreError::NotWal);
    }
    // FULL, not NORMAL: a saved visit must survive a power cut.
    conn.execute_batch("PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;")?;
    Ok(conn)
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use super::*;

    fn temp_folder() -> PathBuf {
        std::env::temp_dir().join(format!("icmed-db-{}", uuid::Uuid::new_v4()))
    }

    #[test]
    fn opens_a_new_file_in_wal_mode_with_full_sync() {
        let folder = temp_folder();
        let conn = open_db(&folder.join("nested").join("clinic.db")).unwrap();
        let mode: String = conn.query_row("PRAGMA journal_mode", [], |r| r.get(0)).unwrap();
        let sync: i64 = conn.query_row("PRAGMA synchronous", [], |r| r.get(0)).unwrap();
        assert_eq!((mode.as_str(), sync), ("wal", 2));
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
