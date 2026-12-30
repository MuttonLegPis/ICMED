use std::{collections::HashMap, time::Instant};

use chrono::{DateTime, Utc};

use rusqlite::{Connection, ToSql, params, params_from_iter, types::ValueRef};
use serde::Serialize;
use serde_json::{Map, Value, json};

use crate::{
    ClinicCore, CoreError, Secret, ServerError, TokenOutcome,
    db::{count_pending, meta_get, meta_key, meta_set},
    model::{Change, PullPage, PushResult},
};

// The Worker takes 25 rows and 1 MB. Full pushes of 25 reached its CPU limit, so stay below.
const BATCH_ROWS: usize = 10;
const BATCH_BYTES: usize = 512 * 1024;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum SyncState {
    Synced,
    Syncing,
    Offline,
    NotSyncing,
}

/// How sync stands. No Debug: it will hold patient names.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncStatus {
    pub state: SyncState,
    /// Unsent rows without the refused ones.
    pub waiting: u64,
    /// Every row the server has not accepted.
    pub unsent: u64,
    /// Since the last good cycle, by the monotonic clock: the PC's clock may be wrong.
    pub seconds_since_sync: Option<u64>,
    /// Names of patients with a record the server refused.
    pub refused: Vec<String>,
    pub clock_wrong: bool,
    /// Rises when rows from the server were stored.
    pub revision: u64,
}

/// What is remembered between cycles, in memory only.
#[derive(Default)]
pub(crate) struct SyncMemory {
    /// How the last cycle that tried ended: never `Syncing`.
    last: Option<SyncState>,
    synced_at: Option<Instant>,
    revision: u64,
    /// Rows the server will not take, blamed and named (D-03).
    refused: HashMap<RowKey, Refused>,
}

/// A row's table and id.
type RowKey = (&'static str, String);

/// The version the server refused, and when to try it again.
struct Refused {
    updated_at: String,
    again: Instant,
}

/// Whether the PC's clock is wrong. None if the server's time cannot be read.
fn clock_off(_sent: DateTime<Utc>, _received: DateTime<Utc>, _server: &str) -> Option<bool> {
    None
}

impl ClinicCore {
    /// Fails on a locked app: the status will hold patient names.
    pub fn sync_status(&self) -> Result<SyncStatus, CoreError> {
        let can_sync = self.has_password()?;
        let unsent = count_pending(&self.db())?;
        // Every unsent row, until there are refused rows to take off.
        let waiting = unsent;
        let memory = self.sync_memory();
        let state = match memory.last {
            _ if !can_sync => SyncState::NotSyncing,
            // Never Synced while a row is still on its way: the doctor stops looking.
            Some(SyncState::Synced) if waiting == 0 => SyncState::Synced,
            Some(SyncState::Synced) | None => SyncState::Syncing,
            Some(bad) => bad,
        };
        Ok(SyncStatus {
            state,
            waiting,
            unsent,
            seconds_since_sync: memory.synced_at.map(|at| at.elapsed().as_secs()),
            refused: Vec::new(),
            clock_wrong: false,
            revision: memory.revision,
        })
    }

    /// Every refused row is due again.
    pub fn retry_refused(&self) {}

    /// One cycle: sends the rows that are pending now, then pulls what is new. A cycle that
    /// is already running is waited for. Gives what the token step gave.
    pub fn sync_once(&self) -> TokenOutcome {
        let _cycle = self.lock_cycle();
        let outcome = self.obtain_token();
        let fault = match outcome {
            TokenOutcome::Ready => {
                let Some(token) = self.token() else {
                    return outcome;
                };
                // Whatever is not marked or stored is sent or asked for again by the next cycle,
                // which logs in again for a refused token: that is how a reset password is found.
                match self.exchange(&token) {
                    Ok(Ok(())) => None,
                    Ok(Err(error)) => {
                        if error == ServerError::Unauthorized {
                            self.forget_token(&token);
                        }
                        Some(error)
                    }
                    // This PC's own database.
                    Err(_) => Some(ServerError::Failed),
                }
            }
            TokenOutcome::RetryLater(error) => Some(error),
            // No password or no open session: nothing was tried.
            TokenOutcome::PasswordRejected | TokenOutcome::NotApplicable => return outcome,
        };
        self.record(fault);
        outcome
    }

    /// Remembers how a cycle ended. Only the cycle lock is held while the internet is asked.
    fn record(&self, fault: Option<ServerError>) {
        let last = match fault {
            None => SyncState::Synced,
            // D-10: a silent server means Offline only if the rest of the internet is silent too.
            Some(ServerError::Unreachable) if !self.server.internet_works() => SyncState::Offline,
            Some(_) => SyncState::NotSyncing,
        };
        let mut memory = self.sync_memory();
        if last == SyncState::Synced {
            memory.synced_at = Some(Instant::now());
        }
        memory.last = Some(last);
    }

    /// The outer error is this PC's, the inner one the server's.
    fn exchange(&self, token: &Secret) -> Result<Result<(), ServerError>, CoreError> {
        let pending = read_pending(&self.db())?;
        let mut rows = pending.as_slice();
        while !rows.is_empty() {
            let (batch, rest) = rows.split_at(batch_len(rows));
            match self.server.push(token.expose(), batch) {
                Ok(result) => {
                    settle(&mut self.db(), batch, &result)?;
                    if !result.rejected.is_empty() {
                        self.sync_memory().revision += 1;
                    }
                }
                Err(error) => return Ok(Err(error)),
            }
            rows = rest;
        }
        let cursor = meta_get(&self.db(), meta_key::PULL_CURSOR)?;
        let since = cursor.and_then(|c| c.parse().ok()).unwrap_or(0);
        // Our own pushed rows come back too: a view compares before it says anything changed.
        self.download(token.expose(), since, |rows| {
            if rows > 0 {
                self.sync_memory().revision += 1;
            }
        })
    }
}

/// Every unsent row, parents first, oldest edit first.
fn read_pending(c: &Connection) -> Result<Vec<Change>, CoreError> {
    let mut changes = Vec::new();
    for table in ["patients", "case_files", "visits"] {
        let mut query = c.prepare(&format!(
            "SELECT * FROM {table} WHERE sync_status = 'pending' ORDER BY updated_at"
        ))?;
        let names: Vec<String> = query.column_names().map(String::from).collect();
        let mut rows = query.query([])?;
        while let Some(row) = rows.next()? {
            let mut object = Map::new();
            for (i, name) in names.iter().enumerate() {
                let value = match row.get_ref(i)? {
                    ValueRef::Null => Value::Null,
                    ValueRef::Integer(number) => number.into(),
                    ValueRef::Text(text) => String::from_utf8_lossy(text).into(),
                    ValueRef::Real(_) | ValueRef::Blob(_) => return Err(CoreError::Internal),
                };
                object.insert(name.clone(), value);
            }
            let change = json!({"table": table, "row": object});
            changes.push(serde_json::from_value(change).map_err(|_| CoreError::Internal)?);
        }
    }
    Ok(changes)
}

/// How many of these rows go in one push: always at least one.
fn batch_len(rows: &[Change]) -> usize {
    let mut bytes = 0;
    let fits = rows.iter().take(BATCH_ROWS).take_while(|row| {
        bytes += serde_json::to_vec(row).map_or(0, |json| json.len());
        bytes <= BATCH_BYTES
    });
    fits.count().max(1)
}

/// Marks what the server accepted, unless it was edited again meanwhile, and takes the server's
/// row for what it rejected. A row in neither list stays pending.
fn settle(c: &mut Connection, batch: &[Change], result: &PushResult) -> Result<(), CoreError> {
    let tx = c.transaction()?;
    // The names that go into SQL are the batch's own, never the server's.
    for change in batch {
        let (table, id, updated_at) = match change {
            Change::Patients { row, .. } => ("patients", &row.id, &row.updated_at),
            Change::CaseFiles { row, .. } => ("case_files", &row.id, &row.updated_at),
            Change::Visits { row, .. } => ("visits", &row.id, &row.updated_at),
        };
        if result
            .accepted
            .iter()
            .any(|a| a.table == table && a.id == *id)
        {
            let sql = format!(
                "UPDATE {table} SET sync_status = 'synced' WHERE id = ?1 AND updated_at = ?2"
            );
            tx.execute(&sql, params![id, updated_at])?;
        }
    }
    for change in &result.rejected {
        apply_row(&tx, change)?;
    }
    tx.commit()?;
    Ok(())
}

/// Saves a pulled page and its cursor together, or neither.
pub fn apply_page(c: &mut Connection, page: &PullPage) -> Result<(), CoreError> {
    // Dropping the transaction on any error rolls the whole page back.
    let tx = c.transaction()?;
    for change in &page.changes {
        apply_row(&tx, change)?;
    }
    meta_set(&tx, meta_key::PULL_CURSOR, &page.cursor.to_string())?;
    tx.commit()?;
    Ok(())
}

/// Stores one row from the server, unless the local one is newer.
fn apply_row(c: &Connection, change: &Change) -> rusqlite::Result<()> {
    match change {
        Change::Patients { row: r, .. } => upsert(
            c,
            "patients",
            &[
                ("id", &r.id),
                ("clinic_id", &r.clinic_id),
                ("updated_at", &r.updated_at),
                ("deleted_at", &r.deleted_at),
                ("trash_group_id", &r.trash_group_id),
                ("patient_code", &r.patient_code),
                ("full_name", &r.full_name),
                ("phone", &r.phone),
                ("age", &r.age),
                ("age_recorded_on", &r.age_recorded_on),
                ("gender", &r.gender),
                ("address", &r.address),
            ],
        ),
        Change::CaseFiles { row: r, .. } => upsert(
            c,
            "case_files",
            &[
                ("id", &r.id),
                ("clinic_id", &r.clinic_id),
                ("updated_at", &r.updated_at),
                ("deleted_at", &r.deleted_at),
                ("trash_group_id", &r.trash_group_id),
                ("patient_id", &r.patient_id),
                ("opened_date", &r.opened_date),
            ],
        ),
        Change::Visits { row: r, .. } => upsert(
            c,
            "visits",
            &[
                ("id", &r.id),
                ("clinic_id", &r.clinic_id),
                ("updated_at", &r.updated_at),
                ("deleted_at", &r.deleted_at),
                ("trash_group_id", &r.trash_group_id),
                ("case_file_id", &r.case_file_id),
                ("visit_date", &r.visit_date),
                ("complain", &r.complain),
                ("treatment", &r.treatment),
                ("footnote", &r.footnote),
            ],
        ),
    }
}

/// Inserts a server row, or replaces the local one unless that one is newer.
/// `table` and the column names are the fixed literals above; values are always bound.
fn upsert(c: &Connection, table: &str, columns: &[(&str, &dyn ToSql)]) -> rusqlite::Result<()> {
    let names: Vec<&str> = columns.iter().map(|(name, _)| *name).collect();
    let updates: Vec<String> = names
        .iter()
        .map(|n| format!("{n} = excluded.{n}"))
        .collect();
    let sql = format!(
        "INSERT INTO {table} ({}, sync_status) VALUES ({}, 'synced') \
         ON CONFLICT(id) DO UPDATE SET {}, sync_status = 'synced' \
         WHERE excluded.updated_at >= {table}.updated_at",
        names.join(", "),
        vec!["?"; names.len()].join(", "),
        updates.join(", "),
    );
    let values = params_from_iter(columns.iter().map(|(_, value)| value));
    c.prepare_cached(&sql)?.execute(values)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use rusqlite::{OptionalExtension, types::ValueRef};
    use serde_json::{Map, Value, json};

    use super::*;
    use crate::{
        db::{meta_get, meta_key},
        open_db,
    };

    fn with_db(test: impl FnOnce(&mut Connection)) {
        let folder = std::env::temp_dir().join(format!("icmed-sync-{}", uuid::Uuid::new_v4()));
        let mut conn = open_db(&folder.join("clinic.db")).unwrap();
        test(&mut conn);
        drop(conn);
        std::fs::remove_dir_all(folder).unwrap();
    }

    fn page(cursor: i64, changes: &[(&str, &Value)]) -> PullPage {
        let changes: Vec<Value> = changes
            .iter()
            .map(|(table, row)| json!({"table": table, "seq": cursor, "row": row}))
            .collect();
        let body =
            json!({"changes": changes, "cursor": cursor, "has_more": false, "server_time": "t"});
        serde_json::from_value(body).unwrap()
    }

    fn patient() -> Value {
        json!({"id": "p", "clinic_id": "vasna", "updated_at": "2026-12-27T10:00:00.000Z",
            "deleted_at": null, "trash_group_id": null, "patient_code": "VS-001", "full_name": "A",
            "phone": "1", "age": 40, "age_recorded_on": "2026-12-27", "gender": "f", "address": "x"})
    }

    fn case_file() -> Value {
        json!({"id": "c", "clinic_id": "vasna", "updated_at": "2026-12-27T10:00:00.000Z",
            "deleted_at": null, "trash_group_id": null, "patient_id": "p", "opened_date": "2026-12-27"})
    }

    fn visit() -> Value {
        json!({"id": "v", "clinic_id": "vasna", "updated_at": "2026-12-27T10:00:00.000Z",
            "deleted_at": null, "trash_group_id": null, "case_file_id": "c",
            "visit_date": "2026-12-27T10:00:00.000Z", "complain": "a", "treatment": "b", "footnote": "c"})
    }

    /// The row with every field changed except its id.
    fn edited(mut row: Value) -> Value {
        for (name, value) in row.as_object_mut().unwrap() {
            *value = match name.as_str() {
                "id" => continue,
                "clinic_id" => json!("vadodara"),
                "updated_at" => json!("2026-12-28T10:00:00.000Z"),
                "age" => json!(41),
                _ => json!(format!("new {name}")),
            };
        }
        row
    }

    fn synced(mut row: Value) -> Value {
        row["sync_status"] = json!("synced");
        row
    }

    /// Every column of a stored row, or null if there is no such row.
    fn stored(c: &Connection, table: &str, id: &str) -> Value {
        let mut statement = c
            .prepare(&format!("SELECT * FROM {table} WHERE id = ?1"))
            .unwrap();
        let names: Vec<String> = statement.column_names().map(String::from).collect();
        let row = statement.query_row([id], |row| {
            let mut object = Map::new();
            for (i, name) in names.iter().enumerate() {
                let value = match row.get_ref(i)? {
                    ValueRef::Null => Value::Null,
                    ValueRef::Integer(n) => n.into(),
                    ValueRef::Text(t) => String::from_utf8_lossy(t).into(),
                    other => panic!("unexpected {other:?}"),
                };
                object.insert(name.clone(), value);
            }
            Ok(Value::Object(object))
        });
        row.optional().unwrap().unwrap_or(Value::Null)
    }

    fn cursor(c: &Connection) -> Option<String> {
        meta_get(c, meta_key::PULL_CURSOR).unwrap()
    }

    #[test]
    fn applies_a_visit_before_its_case_file_and_patient() {
        with_db(|c| {
            let rows = page(
                7,
                &[
                    ("visits", &visit()),
                    ("case_files", &case_file()),
                    ("patients", &patient()),
                ],
            );
            apply_page(c, &rows).unwrap();
            assert_eq!(stored(c, "visits", "v"), synced(visit()));
            assert_eq!(stored(c, "case_files", "c"), synced(case_file()));
            assert_eq!(stored(c, "patients", "p"), synced(patient()));
            assert_eq!(cursor(c).as_deref(), Some("7"));
        });
    }

    #[test]
    fn a_newer_or_equal_row_replaces_every_column() {
        with_db(|c| {
            for (table, row) in [
                ("patients", patient()),
                ("case_files", case_file()),
                ("visits", visit()),
            ] {
                let id = row["id"].as_str().unwrap().to_owned();
                apply_page(c, &page(1, &[(table, &row)])).unwrap();
                let newer = edited(row);
                apply_page(c, &page(2, &[(table, &newer)])).unwrap();
                assert_eq!(
                    stored(c, table, &id),
                    synced(newer.clone()),
                    "newer {table}"
                );

                let mut tie = newer;
                tie["clinic_id"] = json!("vasna");
                apply_page(c, &page(3, &[(table, &tie)])).unwrap();
                assert_eq!(stored(c, table, &id), synced(tie), "equal {table}");
            }
        });
    }

    #[test]
    fn an_older_row_leaves_the_local_one_and_its_sync_status() {
        with_db(|c| {
            let local = edited(visit());
            apply_page(c, &page(1, &[("visits", &local)])).unwrap();
            c.execute("UPDATE visits SET sync_status = 'pending'", [])
                .unwrap();
            apply_page(c, &page(2, &[("visits", &visit())])).unwrap();
            let mut expected = local;
            expected["sync_status"] = json!("pending");
            assert_eq!(stored(c, "visits", "v"), expected);
            assert_eq!(cursor(c).as_deref(), Some("2"));
        });
    }

    #[test]
    fn stores_tombstones_and_their_trash_group() {
        with_db(|c| {
            apply_page(c, &page(1, &[("visits", &visit())])).unwrap();
            let mut trashed = visit();
            trashed["updated_at"] = json!("2026-12-28T10:00:00.000Z");
            trashed["deleted_at"] = json!("2026-12-28T10:00:00.000Z");
            trashed["trash_group_id"] = json!("group");
            apply_page(c, &page(2, &[("visits", &trashed)])).unwrap();
            assert_eq!(stored(c, "visits", "v"), synced(trashed));
        });
    }

    #[test]
    fn a_failing_row_keeps_nothing_from_the_page_and_the_old_cursor() {
        with_db(|c| {
            apply_page(c, &page(5, &[])).unwrap();
            let mut bad = visit();
            bad["clinic_id"] = json!("surat");
            let result = apply_page(c, &page(9, &[("patients", &patient()), ("visits", &bad)]));
            assert_eq!(result.err().map(|e| e.code()), Some("database"));
            assert_eq!(stored(c, "patients", "p"), Value::Null);
            assert_eq!(cursor(c).as_deref(), Some("5"));
        });
    }

    #[test]
    fn applying_a_page_twice_changes_nothing() {
        with_db(|c| {
            let rows = page(7, &[("patients", &patient()), ("visits", &visit())]);
            apply_page(c, &rows).unwrap();
            apply_page(c, &rows).unwrap();
            let visits: i64 = c
                .query_row("SELECT count(*) FROM visits", [], |r| r.get(0))
                .unwrap();
            assert_eq!(visits, 1);
            assert_eq!(stored(c, "patients", "p"), synced(patient()));
            assert_eq!(cursor(c).as_deref(), Some("7"));
        });
    }

    #[test]
    fn an_unknown_table_is_an_error_and_unknown_fields_are_not() {
        let body = |table: &str| {
            let mut row = visit();
            row["added_later"] = json!(1);
            json!({"changes": [{"table": table, "seq": 1, "row": row}], "cursor": 1,
                "has_more": false, "server_time": "t", "added_later": 1})
        };
        assert!(serde_json::from_value::<PullPage>(body("visits")).is_ok());
        assert!(serde_json::from_value::<PullPage>(body("users")).is_err());
    }
}

#[cfg(test)]
#[path = "sync_tests.rs"]
mod cycle_tests;
