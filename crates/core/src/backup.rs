//! A daily copy of the records, in `backups/` beside clinic.db (D-05, D-07, D-20).

use std::{
    fmt::Display,
    fs,
    path::{Path, PathBuf},
    sync::{PoisonError, atomic::Ordering},
};

use chrono::{NaiveDate, TimeDelta};
use rusqlite::Connection;

use crate::{
    ClinicCore, CoreError,
    auth::service::rename_patiently,
    db::{meta_delete, meta_get, meta_key, meta_set},
    time::ist_today,
};

const KEPT_DAYS: i64 = 30;
const KEPT_ALWAYS: usize = 7;

// The database lock is held for a whole attempt, so that Reset this PC cannot move the file.
// shortcut: a save waits while the copy runs; give the copy a connection of its own if it ever
// takes seconds.
impl ClinicCore {
    /// Writes today's backup now. For closing. Never panics; a failure is only marked.
    pub fn backup(&self) {
        self.back_up(&self.db(), &ist_today());
    }

    /// The same, when today has none or the last one failed: tried once per day and app run.
    pub fn backup_if_due(&self) {
        self.backup_if_due_on(&ist_today());
    }

    fn backup_if_due_on(&self, today: &str) {
        let db = self.db();
        if *self.backup_day() == today {
            return;
        }
        let missing = !self.backups().join(file_name(today)).is_file();
        if missing || matches!(meta_get(&db, meta_key::BACKUP_FAILED), Ok(Some(_))) {
            self.back_up(&db, today);
        }
    }

    /// Whether the last attempt failed, and then the date of the newest backup up to today.
    pub(crate) fn backup_state(
        &self,
        db: &Connection,
    ) -> Result<(bool, Option<String>), CoreError> {
        if meta_get(db, meta_key::BACKUP_FAILED)?.is_none()
            && !self.backup_failed.load(Ordering::Relaxed)
        {
            return Ok((false, None));
        }
        let newest = up_to(&self.backups(), &ist_today())
            .map(|(day, _)| day)
            .max();
        Ok((true, newest.map(|day| day.to_string())))
    }

    fn backups(&self) -> PathBuf {
        self.db_path.with_file_name("backups")
    }

    fn backup_day(&self) -> std::sync::MutexGuard<'_, String> {
        self.backup_day
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
    }

    fn back_up(&self, db: &Connection, today: &str) {
        // An empty database must never replace a good copy.
        if !matches!(meta_get(db, meta_key::SETUP_COMPLETE), Ok(Some(_))) {
            return;
        }
        *self.backup_day() = today.into();
        // Also kept here: a disk too full for the mark would otherwise show nothing.
        let failed = self.write_backup(db, today).is_err();
        self.backup_failed.store(failed, Ordering::Relaxed);
    }

    fn write_backup(&self, db: &Connection, today: &str) -> Result<(), CoreError> {
        // Set first and cleared last, so a kill or power cut in the middle also shows.
        meta_set(db, meta_key::BACKUP_FAILED, "1")?;
        let folder = self.backups();
        fs::create_dir_all(&folder).map_err(CoreError::DataFolder)?;
        // Written beside the day's file, so a cut-off copy never replaces a good one.
        let temporary = folder.join("backup.tmp");
        let _ = fs::remove_file(&temporary);
        let written = copy_to(db, &temporary, &folder.join(file_name(today)));
        if written.is_err() {
            // Left behind, it would hold the space that saving needs, as one more copy of the records.
            let _ = fs::remove_file(&temporary);
        }
        written?;
        meta_delete(db, meta_key::BACKUP_FAILED)?;
        prune(&folder, today);
        Ok(())
    }
}

fn copy_to(db: &Connection, temporary: &Path, file: &Path) -> Result<(), CoreError> {
    db.execute(
        "VACUUM INTO ?1",
        [temporary.to_str().ok_or(CoreError::Internal)?],
    )?;
    // The copy took the mark with it, and a restore from it must not report a failure.
    meta_delete(&Connection::open(temporary)?, meta_key::BACKUP_FAILED)?;
    rename_patiently(temporary, file).map_err(CoreError::DataFolder)
}

fn file_name(day: impl Display) -> String {
    format!("clinic-{day}.db")
}

/// The date of a file named exactly as a backup is.
fn day_of(name: &str) -> Option<NaiveDate> {
    let day: NaiveDate = name
        .strip_prefix("clinic-")?
        .strip_suffix(".db")?
        .parse()
        .ok()?;
    (name == file_name(day)).then_some(day)
}

/// The backups in the folder, in no order; none if it cannot be read.
fn files(folder: &Path) -> impl Iterator<Item = (NaiveDate, PathBuf)> {
    fs::read_dir(folder)
        .into_iter()
        .flatten()
        .flatten()
        .filter(|entry| entry.file_type().is_ok_and(|kind| kind.is_file()))
        .filter_map(|entry| Some((day_of(entry.file_name().to_str()?)?, entry.path())))
}

/// The backups dated `today` or before. A later date was written while the clock was ahead, and
/// says nothing about how new the file is.
fn up_to(folder: &Path, today: &str) -> impl Iterator<Item = (NaiveDate, PathBuf)> {
    let today = today.parse::<NaiveDate>().ok();
    files(folder).filter(move |(day, _)| today.is_some_and(|today| *day <= today))
}

/// Removes backups older than 30 days, but never the newest seven (D-20). One dated after today
/// is left alone and is none of the seven: the clock may be the one that is wrong.
fn prune(folder: &Path, today: &str) {
    let mut files: Vec<(NaiveDate, PathBuf)> = up_to(folder, today).collect();
    let Ok(today) = today.parse::<NaiveDate>() else {
        return;
    };
    files.sort_unstable_by(|a, b| b.cmp(a));
    for (day, path) in files.into_iter().skip(KEPT_ALWAYS) {
        if today - day > TimeDelta::days(KEPT_DAYS) {
            // One that stays is tried again after the next backup.
            let _ = fs::remove_file(path);
        }
    }
}

#[cfg(test)]
mod tests {
    use std::{collections::BTreeSet, fs, path::PathBuf};

    use chrono::{NaiveDate, TimeDelta};
    use rusqlite::{Connection, OpenFlags};

    use super::*;
    use crate::{
        auth::service::tests::{Fake, Folder, PASSWORD, start},
        db::{count_pending, meta_get, meta_key, meta_set},
        time::ist_today,
    };

    fn set_up() -> (Folder, ClinicCore, String) {
        let folder = Folder::new();
        let core = start(&folder, &Fake::new());
        let started = core.begin_setup("vasna", PASSWORD, &|_| {}).unwrap();
        core.finish_setup().unwrap();
        (folder, core, started.recovery_code)
    }

    /// A save that has not been sent, still in the log file.
    fn save(core: &ClinicCore, name: &str) {
        let sql = "INSERT INTO patients (id, clinic_id, updated_at, full_name, gender) \
                   VALUES (?1, 'vasna', 't', ?1, 'f')";
        core.db().execute(sql, [name]).unwrap();
    }

    fn backups(folder: &Folder) -> PathBuf {
        folder.db().with_file_name("backups")
    }

    fn day_file(folder: &Folder, day: &str) -> PathBuf {
        backups(folder).join(format!("clinic-{day}.db"))
    }

    fn names(folder: &Path) -> BTreeSet<String> {
        let Ok(entries) = fs::read_dir(folder) else {
            return BTreeSet::new();
        };
        let name = |e: std::io::Result<fs::DirEntry>| e.unwrap().file_name().into_string().unwrap();
        entries.map(name).collect()
    }

    fn value<T: rusqlite::types::FromSql>(file: &Path, sql: &str) -> T {
        let db = Connection::open_with_flags(file, OpenFlags::SQLITE_OPEN_READ_ONLY).unwrap();
        db.query_row(sql, [], |row| row.get(0)).unwrap()
    }

    fn patients(file: &Path) -> String {
        let sql = "SELECT group_concat(full_name, ',' ORDER BY full_name) FROM patients";
        value(file, sql)
    }

    fn marked(core: &ClinicCore) -> bool {
        meta_get(&core.db(), meta_key::BACKUP_FAILED)
            .unwrap()
            .is_some()
    }

    #[test]
    fn the_copy_is_one_file_with_the_last_save_and_the_sync_state() {
        let (folder, core, _) = set_up();
        save(&core, "Last");
        core.backup();
        let file = day_file(&folder, &ist_today());
        assert_eq!(
            names(&backups(&folder)),
            [format!("clinic-{}.db", ist_today())].into()
        );
        assert_eq!(value::<String>(&file, "PRAGMA integrity_check"), "ok");
        assert_eq!(value::<i64>(&file, "PRAGMA user_version"), 2);
        assert_eq!(patients(&file), "A,Last");
        let cursor = "SELECT value FROM app_meta WHERE key = 'pull_cursor'";
        assert_eq!(value::<String>(&file, cursor), "3");
        let db = Connection::open_with_flags(&file, OpenFlags::SQLITE_OPEN_READ_ONLY).unwrap();
        assert_eq!(count_pending(&db).unwrap(), 1);
        assert_eq!(meta_get(&db, meta_key::BACKUP_FAILED).unwrap(), None);
        assert!(!marked(&core));
    }

    #[test]
    fn a_second_backup_replaces_the_days_file_and_leaves_nothing_else() {
        let (folder, core, _) = set_up();
        core.backup();
        fs::write(backups(&folder).join("backup.tmp"), "cut off half way").unwrap();
        save(&core, "Later");
        core.backup();
        assert_eq!(
            names(&backups(&folder)),
            [format!("clinic-{}.db", ist_today())].into()
        );
        assert_eq!(patients(&day_file(&folder, &ist_today())), "A,Later");
    }

    #[test]
    fn a_pc_that_is_not_set_up_writes_nothing_also_after_a_reset() {
        let folder = Folder::new();
        let core = start(&folder, &Fake::new());
        core.backup();
        core.backup_if_due();
        assert!(!backups(&folder).exists());

        let started = core.begin_setup("vasna", PASSWORD, &|_| {}).unwrap();
        core.backup_if_due();
        assert!(!backups(&folder).exists(), "setup is not finished");
        core.finish_setup().unwrap();
        // The attempts above must not count as today's.
        core.backup_if_due();
        let file = day_file(&folder, &ist_today());
        let good = fs::read(&file).unwrap();

        core.reset_pc(&started.recovery_code, "RESET").unwrap();
        core.backup();
        core.backup_if_due_on("2099-01-01");
        assert_eq!(fs::read(&file).unwrap(), good);
        assert_eq!(names(&backups(&folder)).len(), 1);
        assert!(!marked(&core));
    }

    #[test]
    fn a_folder_that_cannot_be_made_marks_the_failure_until_one_succeeds() {
        let (folder, core, _) = set_up();
        fs::write(backups(&folder), "in the way").unwrap();
        core.backup();
        assert!(marked(&core));
        save(&core, "Still working");
        fs::remove_file(backups(&folder)).unwrap();
        core.backup();
        assert!(!marked(&core));
        assert!(day_file(&folder, &ist_today()).is_file());
    }

    #[cfg(windows)]
    #[test]
    fn a_file_that_cannot_be_replaced_stays_as_it_was_and_marks_the_failure() {
        use std::os::windows::fs::OpenOptionsExt;

        let (folder, core, _) = set_up();
        core.backup();
        let file = day_file(&folder, &ist_today());
        let good = fs::read(&file).unwrap();
        save(&core, "Newer");
        // Shared with nobody, so it cannot be renamed over.
        let held = fs::OpenOptions::new()
            .read(true)
            .share_mode(0)
            .open(&file)
            .unwrap();
        core.backup();
        drop(held);
        assert!(marked(&core));
        assert_eq!(names(&backups(&folder)).len(), 1, "no temporary file left");
        assert_eq!(fs::read(&file).unwrap(), good);
        core.backup();
        assert!(!marked(&core));
        assert_eq!(patients(&file), "A,Newer");
    }

    #[test]
    fn a_failure_that_cannot_be_marked_still_shows() {
        let (_folder, core, _) = set_up();
        let full = "CREATE TRIGGER full BEFORE INSERT ON app_meta \
                    BEGIN SELECT RAISE(ABORT, 'full'); END";
        core.db().execute_batch(full).unwrap();
        core.backup();
        assert!(core.backup_state(&core.db()).unwrap().0);
        core.db().execute_batch("DROP TRIGGER full").unwrap();
        core.backup();
        assert!(!core.backup_state(&core.db()).unwrap().0);
    }

    #[test]
    fn a_backup_is_due_once_a_day_when_today_has_none() {
        let (folder, core, _) = set_up();
        let file = day_file(&folder, "2026-03-01");
        core.backup_if_due_on("2026-03-01");
        assert!(file.is_file());
        fs::remove_file(&file).unwrap();
        core.backup_if_due_on("2026-03-01");
        assert!(!file.exists(), "tried once today");
        core.backup_if_due_on("2026-03-02");
        assert!(day_file(&folder, "2026-03-02").is_file());
    }

    #[test]
    fn a_new_start_backs_up_over_todays_file_only_after_a_failure() {
        let (folder, core, _) = set_up();
        let file = day_file(&folder, "2026-03-01");
        fs::create_dir_all(backups(&folder)).unwrap();
        fs::write(&file, "as it was").unwrap();
        core.backup_if_due_on("2026-03-01");
        assert_eq!(fs::read_to_string(&file).unwrap(), "as it was");

        meta_set(&core.db(), meta_key::BACKUP_FAILED, "1").unwrap();
        drop(core);
        let core = start(&folder, &Fake::new());
        core.backup_if_due_on("2026-03-01");
        assert_eq!(patients(&file), "A");
        assert!(!marked(&core));
    }

    #[test]
    fn a_failed_attempt_is_not_repeated_the_same_day() {
        let (folder, core, _) = set_up();
        fs::write(backups(&folder), "in the way").unwrap();
        core.backup_if_due_on("2026-03-01");
        assert!(marked(&core));
        fs::remove_file(backups(&folder)).unwrap();
        core.backup_if_due_on("2026-03-01");
        assert!(!backups(&folder).exists());
        core.backup_if_due_on("2026-03-02");
        assert!(day_file(&folder, "2026-03-02").is_file());
        assert!(!marked(&core));
    }

    /// An empty backup file for each day, `back` days before `today`.
    fn made(folder: &Folder, today: &str, back: impl IntoIterator<Item = i64>) -> Vec<String> {
        let today: NaiveDate = today.parse().unwrap();
        fs::create_dir_all(backups(folder)).unwrap();
        let make = |days| {
            let day = (today - TimeDelta::days(days)).to_string();
            fs::write(day_file(folder, &day), "").unwrap();
            format!("clinic-{day}.db")
        };
        back.into_iter().map(make).collect()
    }

    #[test]
    fn files_older_than_30_days_go_and_other_names_stay() {
        let (folder, core, _) = set_up();
        let old = made(&folder, "2026-06-30", 1..=40);
        let others = [
            "clinic-reset-20250101T000000Z.db",
            "clinic-2025-1-05.db",
            "clinic-2025-01-05.db.old",
            "notes.txt",
        ];
        for name in others {
            fs::write(backups(&folder).join(name), "").unwrap();
        }
        fs::create_dir(day_file(&folder, "2025-01-01")).unwrap();
        core.backup_if_due_on("2026-06-30");

        let mut kept: BTreeSet<String> = old[..30].iter().cloned().collect();
        assert!(kept.contains("clinic-2026-05-31.db"), "30 days back");
        kept.extend(others.map(String::from));
        kept.extend(["clinic-2026-06-30.db", "clinic-2025-01-01.db"].map(String::from));
        assert_eq!(names(&backups(&folder)), kept);
    }

    #[test]
    fn the_newest_seven_stay_however_old() {
        let folder = Folder::new();
        let last_year = made(&folder, "2025-02-01", 0..7);
        prune(&backups(&folder), "2026-06-30");
        assert_eq!(names(&backups(&folder)), last_year.into_iter().collect());
    }

    #[test]
    fn a_clock_years_ahead_removes_only_what_is_older_than_the_newest_seven() {
        let (folder, core, _) = set_up();
        let recent = made(&folder, "2026-06-30", 0..10);
        core.backup_if_due_on("2031-01-01");
        let mut kept: BTreeSet<String> = recent[..6].iter().cloned().collect();
        kept.insert("clinic-2031-01-01.db".into());
        assert_eq!(names(&backups(&folder)), kept);
    }

    #[test]
    fn a_file_dated_after_today_is_neither_the_last_good_one_nor_one_of_the_seven() {
        let (folder, core, _) = set_up();
        let mut all: BTreeSet<String> = made(&folder, "2025-02-01", 0..7).into_iter().collect();
        all.extend(made(&folder, "2099-01-01", [0]));
        prune(&backups(&folder), "2026-06-30");
        assert_eq!(names(&backups(&folder)), all);
        meta_set(&core.db(), meta_key::BACKUP_FAILED, "1").unwrap();
        let (_, last) = core.backup_state(&core.db()).unwrap();
        assert_eq!(last.as_deref(), Some("2025-02-01"));
    }

    #[test]
    fn nothing_is_removed_after_a_failed_backup() {
        let (folder, core, _) = set_up();
        let old = made(&folder, "2025-02-01", 0..10);
        fs::create_dir(backups(&folder).join("backup.tmp")).unwrap();
        core.backup_if_due_on("2026-06-30");
        assert!(marked(&core));
        assert_eq!(names(&backups(&folder)).len(), old.len() + 1);
    }
}
