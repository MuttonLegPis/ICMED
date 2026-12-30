//! Delete and restore. Nothing is ever removed: a deleted row keeps everything it had and gets
//! `deleted_at` and a group id, and a restore brings the whole group back.

use rusqlite::{Row, params};
use serde::Serialize;

use crate::{ClinicCore, CoreError, time::newer_stamp};

// A delete or restore is stamped 1 ms after the stored value, not with the present time: the stamp
// keeps saying how new the text is, so text typed at the other PC before the delete is not lost.
// Only live rows: a second delete changes nothing, and what was trashed earlier keeps its group.
macro_rules! delete {
    ($table:literal, $which:literal) => {
        concat!(
            "UPDATE ",
            $table,
            " SET deleted_at = ?2, trash_group_id = ?3, sync_status = 'pending', updated_at = ",
            newer_stamp!("updated_at", "updated_at"),
            " WHERE ",
            $which,
            " AND deleted_at IS NULL"
        )
    };
}
const DELETE_VISIT: &str = delete!("visits", "id = ?1");
const DELETE_PATIENT: &str = delete!("patients", "id = ?1");
/// The rest of a case file, after its patient.
const DELETE_CASE_FILE: [&str; 2] = [
    delete!("case_files", "patient_id = ?1"),
    delete!(
        "visits",
        "case_file_id IN (SELECT id FROM case_files WHERE patient_id = ?1)"
    ),
];

// The group id stays: it is how a restore is told apart from an edit that did not know of the delete.
// shortcut: a record restored, deleted and restored again before any sync ends in Trash once more,
// where Restore brings it back (accepted by the user, D-21).
macro_rules! restore {
    ($table:literal) => {
        concat!(
            "UPDATE ",
            $table,
            " SET deleted_at = NULL, sync_status = 'pending', updated_at = ",
            newer_stamp!("updated_at", "updated_at"),
            " WHERE trash_group_id = ?1 AND deleted_at IS NOT NULL"
        )
    };
}
const RESTORE: [&str; 3] = [
    restore!("patients"),
    restore!("case_files"),
    restore!("visits"),
];

// A visit of a patient who is trashed, or has not arrived from the other unit, is left out: a
// trashed patient is one row for the whole case file. It shows the newest visit a restore brings
// back (its group, and any still live), else one trashed earlier, so "no visits" is never untrue.
// shortcut: reads every visit and patient; an index on deleted_at needs a migration, so add one
// only if the page is slow.
const LIST: &str = "\
    SELECT v.id AS id, v.trash_group_id, p.full_name, p.patient_code, \
      EXISTS (SELECT 1 FROM patients o WHERE o.patient_code = p.patient_code \
              AND o.id <> p.id AND o.deleted_at IS NULL) AS duplicate_code, \
      v.visit_date, v.deleted_at AS deleted_at, 1 AS has_note, coalesce(v.complain, '') AS complain, \
      coalesce(v.treatment, '') AS treatment, coalesce(v.footnote, '') AS footnote \
    FROM visits v JOIN case_files c ON c.id = v.case_file_id \
      JOIN patients p ON p.id = c.patient_id \
    WHERE v.deleted_at IS NOT NULL AND p.deleted_at IS NULL \
    UNION ALL \
    SELECT p.id, p.trash_group_id, p.full_name, p.patient_code, \
      EXISTS (SELECT 1 FROM patients o WHERE o.patient_code = p.patient_code \
              AND o.id <> p.id AND o.deleted_at IS NULL), \
      NULL, p.deleted_at, n.id IS NOT NULL, coalesce(n.complain, ''), \
      coalesce(n.treatment, ''), coalesce(n.footnote, '') \
    FROM patients p LEFT JOIN visits n ON n.id = \
      (SELECT v.id FROM visits v JOIN case_files c ON c.id = v.case_file_id \
       WHERE c.patient_id = p.id \
       ORDER BY (v.deleted_at IS NULL OR v.trash_group_id = p.trash_group_id) DESC, \
         v.visit_date DESC, v.id DESC LIMIT 1) \
    WHERE p.deleted_at IS NOT NULL AND p.trash_group_id IS NOT NULL \
    ORDER BY deleted_at DESC, id";

/// The text of a trashed visit. HTML, "" means none. No Debug: it holds patient details.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TrashNote {
    pub complain: String,
    pub treatment: String,
    pub footnote: String,
}

/// One entry of the Trash page. No Debug, because it holds patient details.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TrashRow {
    /// The visit's, or the patient's for a whole case file.
    pub id: String,
    pub group_id: String,
    pub full_name: String,
    pub patient_code: Option<String>,
    pub duplicate_code: bool,
    /// None: a whole case file.
    pub visit_date: Option<String>,
    pub deleted_at: String,
    /// Of the visit, or of the newest one of the case file (see `LIST`). None: no visits.
    pub note: Option<TrashNote>,
}

fn entry(row: &Row) -> rusqlite::Result<TrashRow> {
    Ok(TrashRow {
        id: row.get("id")?,
        group_id: row.get("trash_group_id")?,
        full_name: row.get("full_name")?,
        patient_code: row.get("patient_code")?,
        duplicate_code: row.get("duplicate_code")?,
        visit_date: row.get("visit_date")?,
        deleted_at: row.get("deleted_at")?,
        note: if row.get("has_note")? {
            Some(TrashNote {
                complain: row.get("complain")?,
                treatment: row.get("treatment")?,
                footnote: row.get("footnote")?,
            })
        } else {
            None
        },
    })
}

impl ClinicCore {
    /// Moves one visit to Trash. An unknown or already trashed one changes nothing.
    pub fn delete_visit(&self, id: &str) -> Result<(), CoreError> {
        // The session check; its new id is the group and its time is the time of deletion.
        let meta = self.new_row_meta()?;
        self.db()
            .execute(DELETE_VISIT, params![id, meta.updated_at, meta.id])?;
        Ok(())
    }

    /// Moves a patient, the case file and every live visit of both units to Trash as one group.
    /// An unknown or already trashed patient changes nothing.
    pub fn delete_case_file(&self, patient_id: &str) -> Result<(), CoreError> {
        let meta = self.new_row_meta()?;
        let group = params![patient_id, meta.updated_at, meta.id];
        let mut db = self.db();
        let tx = db.transaction()?;
        // No patient moved: dropping the transaction leaves the rest as it is.
        if tx.execute(DELETE_PATIENT, group)? == 0 {
            return Ok(());
        }
        for sql in DELETE_CASE_FILE {
            tx.execute(sql, group)?;
        }
        tx.commit()?;
        Ok(())
    }

    /// Brings back everything that was trashed together. A live or unknown group changes nothing.
    pub fn restore(&self, group_id: &str) -> Result<(), CoreError> {
        // Only for the session check: a locked app changes nothing.
        self.new_row_meta()?;
        let mut db = self.db();
        let tx = db.transaction()?;
        for sql in RESTORE {
            tx.execute(sql, [group_id])?;
        }
        tx.commit()?;
        Ok(())
    }

    /// What is in Trash from both units, newest deletion first.
    pub fn list_trash(&self) -> Result<Vec<TrashRow>, CoreError> {
        // Only for the session check: a locked app answers nothing.
        self.new_row_meta()?;
        let db = self.db();
        let mut query = db.prepare(LIST)?;
        let rows = query.query_map([], entry)?;
        Ok(rows.collect::<Result<_, _>>()?)
    }
}

#[cfg(test)]
mod tests {
    use rusqlite::types::Value;
    use uuid::Uuid;

    use super::*;
    use crate::{
        CaseFileQuery, CaseFileSort, PatientInput, VisitInput, VisitRecord,
        auth::service::tests::{Fake, Folder, PASSWORD, code, start},
        time::ist_today,
    };

    const TABLES: [&str; 3] = ["patients", "case_files", "visits"];
    const OLD: &str = "2020-03-10T05:12:09.999Z";
    const NEXT: &str = "2020-03-10T05:12:10.000Z";

    /// A PC set up for one unit, with none of the fake server's records.
    fn pc(unit: &'static str) -> (Folder, ClinicCore) {
        let (folder, server) = (Folder::new(), Fake::new());
        *server.clinic_id.lock().unwrap() = unit;
        let core = start(&folder, &server);
        core.begin_setup("vasna", PASSWORD, &|_| {}).unwrap();
        core.finish_setup().unwrap();
        sql(
            &core,
            "DELETE FROM patients; DELETE FROM case_files; DELETE FROM visits",
        );
        (folder, core)
    }

    fn sql(core: &ClinicCore, batch: &str) {
        core.db().execute_batch(batch).unwrap();
    }

    fn patient(core: &ClinicCore, name: &str) -> String {
        core.register_patient(&PatientInput {
            full_name: name.into(),
            gender: "female".into(),
            age: None,
            phone: String::new(),
            address: String::new(),
        })
        .unwrap()
    }

    fn visit(core: &ClinicCore, patient_id: &str) -> VisitRecord {
        core.save_visit(&VisitInput {
            id: Uuid::new_v4().to_string(),
            patient_id: patient_id.into(),
            date: ist_today(),
            complain: "<b>cough</b>".into(),
            treatment: "rest".into(),
            footnote: String::new(),
        })
        .unwrap()
    }

    /// As if everything had been sent long ago.
    fn sent(core: &ClinicCore) {
        for table in TABLES {
            sql(
                core,
                &format!("UPDATE {table} SET updated_at = '{OLD}', sync_status = 'synced'"),
            );
        }
    }

    /// Every column of every row of the three tables, but for the column names in `skip`.
    fn dump(core: &ClinicCore, skip: &[&str]) -> Vec<String> {
        let db = core.db();
        let mut all = Vec::new();
        for table in TABLES {
            let mut query = db
                .prepare(&format!("SELECT * FROM {table} ORDER BY id"))
                .unwrap();
            let names: Vec<String> = query.column_names().map(String::from).collect();
            let mut rows = query.query([]).unwrap();
            while let Some(row) = rows.next().unwrap() {
                let kept: Vec<(&String, Value)> = names
                    .iter()
                    .enumerate()
                    .filter(|(_, name)| !skip.contains(&name.as_str()))
                    .map(|(i, name)| (name, row.get(i).unwrap()))
                    .collect();
                all.push(format!("{table} {kept:?}"));
            }
        }
        all
    }

    /// The columns a delete or restore writes.
    const WRITTEN: [&str; 4] = ["deleted_at", "trash_group_id", "updated_at", "sync_status"];

    type State = (Option<String>, Option<String>, String, String);

    fn state(core: &ClinicCore, table: &str, id: &str) -> State {
        core.db()
            .query_row(
                &format!(
                    "SELECT deleted_at, trash_group_id, updated_at, sync_status \
                     FROM {table} WHERE id = ?1"
                ),
                [id],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)),
            )
            .unwrap()
    }

    fn visits(core: &ClinicCore, patient_id: &str) -> Vec<String> {
        core.list_visits(patient_id)
            .unwrap()
            .into_iter()
            .map(|v| v.id)
            .collect()
    }

    fn last_visit(core: &ClinicCore) -> Option<String> {
        let rows = core
            .list_case_files(&CaseFileQuery {
                unit: None,
                sort: CaseFileSort::Name,
                descending: false,
                offset: 0,
                limit: 10,
            })
            .unwrap();
        rows[0].last_visit.clone()
    }

    fn trashed(core: &ClinicCore) -> Vec<String> {
        core.list_trash()
            .unwrap()
            .into_iter()
            .map(|row| row.id)
            .collect()
    }

    #[test]
    fn a_deleted_visit_gets_a_group_and_a_stamp_1_ms_on_and_nothing_else_changes() {
        let (_folder, core) = pc("vasna");
        let id = patient(&core, "Asha");
        let (kept, gone) = (visit(&core, &id), visit(&core, &id));
        sent(&core);
        let before = dump(&core, &[]);

        core.delete_visit(&gone.id).unwrap();

        let (deleted_at, group, updated_at, sync) = state(&core, "visits", &gone.id);
        let deleted_at = deleted_at.unwrap();
        assert!(deleted_at.ends_with('Z') && deleted_at.len() == 24 && deleted_at.as_str() > NEXT);
        let group = Uuid::try_parse(&group.unwrap()).unwrap();
        assert_eq!(group.get_version_num(), 4);
        assert_eq!((updated_at.as_str(), sync.as_str()), (NEXT, "pending"));
        let after = dump(&core, &[]);
        let changed: Vec<_> = before.iter().filter(|row| !after.contains(row)).collect();
        assert_eq!(changed.len(), 1);
        assert!(changed[0].contains(&gone.id));
        assert!(
            dump(&core, &WRITTEN)
                .iter()
                .any(|row| row.contains(&gone.id) && row.contains("<b>cough</b>"))
        );

        assert_eq!(visits(&core, &id), [kept.id]);
        assert_eq!(core.list_todays_visits(None).unwrap()[0].visit_count, 1);
        assert_eq!(last_visit(&core).as_ref(), Some(&kept.visit_date));
        let row = core.list_trash().unwrap().remove(0);
        assert_eq!(
            (row.id.as_str(), row.group_id, row.full_name.as_str()),
            (gone.id.as_str(), group.to_string(), "Asha")
        );
        assert_eq!(row.patient_code.as_deref(), Some("VAS-0001"));
        assert!(!row.duplicate_code);
        assert_eq!(row.visit_date.as_ref(), Some(&gone.visit_date));
        assert_eq!(row.deleted_at, deleted_at);
        let note = row.note.unwrap();
        assert_eq!(
            (note.complain.as_str(), note.treatment.as_str()),
            ("<b>cough</b>", "rest")
        );
        assert_eq!(note.footnote, "");
    }

    #[test]
    fn the_only_visit_deleted_leaves_today_and_the_last_visit_date_empty() {
        let (_folder, core) = pc("vasna");
        let only = visit(&core, &patient(&core, "Asha"));
        core.delete_visit(&only.id).unwrap();
        assert!(core.list_todays_visits(None).unwrap().is_empty());
        assert_eq!(last_visit(&core), None);
    }

    #[test]
    fn restore_keeps_the_group_moves_the_stamp_on_and_brings_the_same_text_back() {
        let (_folder, core) = pc("vasna");
        let id = patient(&core, "Asha");
        let gone = visit(&core, &id);
        let text = dump(&core, &WRITTEN);
        core.delete_visit(&gone.id).unwrap();
        let group = state(&core, "visits", &gone.id).1;
        sql(
            &core,
            &format!("UPDATE visits SET updated_at = '{OLD}', sync_status = 'synced'"),
        );

        core.restore(group.as_deref().unwrap()).unwrap();

        assert_eq!(
            state(&core, "visits", &gone.id),
            (None, group, NEXT.into(), "pending".into())
        );
        assert_eq!(dump(&core, &WRITTEN), text);
        assert_eq!(visits(&core, &id), [gone.id]);
        assert!(trashed(&core).is_empty());
    }

    #[test]
    fn deleting_or_restoring_what_already_is_and_unknown_ids_change_nothing() {
        let (_folder, core) = pc("vasna");
        let id = patient(&core, "Asha");
        let (live, gone) = (visit(&core, &id), visit(&core, &id));
        core.delete_visit(&live.id).unwrap();
        let live_group = state(&core, "visits", &live.id).1.unwrap();
        core.restore(&live_group).unwrap();
        core.delete_visit(&gone.id).unwrap();
        let before = dump(&core, &[]);

        core.delete_visit(&gone.id).unwrap();
        core.restore(&live_group).unwrap();
        core.delete_visit("unknown").unwrap();
        core.restore("unknown").unwrap();

        assert_eq!(dump(&core, &[]), before);
    }

    #[test]
    fn a_locked_app_deletes_restores_and_lists_nothing() {
        let (folder, core) = pc("vasna");
        let id = patient(&core, "Asha");
        let (live, gone) = (visit(&core, &id), visit(&core, &id));
        core.delete_visit(&gone.id).unwrap();
        let group = state(&core, "visits", &gone.id).1.unwrap();
        let before = dump(&core, &[]);
        drop(core);
        let core = start(&folder, &Fake::new());

        assert_eq!(code(core.delete_visit(&live.id)), "internal");
        assert_eq!(code(core.delete_case_file(&id)), "internal");
        assert_eq!(code(core.restore(&group)), "internal");
        assert_eq!(code(core.list_trash().map(|_| ())), "internal");
        assert_eq!(dump(&core, &[]), before);
    }

    #[test]
    fn the_list_has_both_units_newest_deletion_first_then_by_id() {
        let (_folder, core) = pc("vasna");
        let id = patient(&core, "Asha");
        for (visit_id, unit, deleted_at) in [
            ("b", "vasna", "2026-12-30T05:00:00.000Z"),
            ("c", "vadodara", "2026-12-30T05:00:00.001Z"),
            ("a", "vadodara", "2026-12-30T05:00:00.000Z"),
        ] {
            core.db()
                .execute(
                    "INSERT INTO visits (id, clinic_id, updated_at, deleted_at, trash_group_id, \
                     case_file_id, visit_date) SELECT ?1, ?3, ?4, ?4, 'g' || ?1, id, ?4 \
                     FROM case_files WHERE patient_id = ?2",
                    params![visit_id, id, unit, deleted_at],
                )
                .unwrap();
        }
        assert_eq!(trashed(&core), ["c", "a", "b"]);
    }

    #[test]
    fn the_list_leaves_out_visits_of_a_trashed_or_missing_patient_and_marks_a_shared_code() {
        let (_folder, core) = pc("vasna");
        let (first, second) = (patient(&core, "Asha"), patient(&core, "Bina"));
        let (shown, hidden) = (visit(&core, &first), visit(&core, &second));
        core.delete_visit(&shown.id).unwrap();
        core.delete_visit(&hidden.id).unwrap();
        sql(&core, "UPDATE patients SET patient_code = 'VAS-0001'");
        assert!(core.list_trash().unwrap()[0].duplicate_code);

        sql(
            &core,
            &format!("UPDATE patients SET deleted_at = '{OLD}' WHERE id = '{second}'"),
        );
        assert_eq!(trashed(&core), [shown.id.as_str()]);
        assert!(!core.list_trash().unwrap()[0].duplicate_code);
        sql(&core, "DELETE FROM patients");
        assert!(trashed(&core).is_empty());
    }

    #[test]
    fn an_interrupted_delete_or_restore_changes_nothing() {
        let (_folder, core) = pc("vasna");
        let id = patient(&core, "Asha");
        let gone = visit(&core, &id);
        let fail = "CREATE TRIGGER fail BEFORE UPDATE ON visits \
                    BEGIN SELECT RAISE(ABORT, 'interrupted'); END";
        sql(&core, fail);
        let before = dump(&core, &[]);
        assert!(core.delete_visit(&gone.id).is_err());
        assert_eq!(dump(&core, &[]), before);

        // A whole case file in Trash: visits is written last, so the other two must roll back.
        sql(&core, "DROP TRIGGER fail");
        for table in TABLES {
            sql(
                &core,
                &format!("UPDATE {table} SET deleted_at = '{OLD}', trash_group_id = 'g'"),
            );
        }
        sql(&core, fail);
        let before = dump(&core, &[]);
        assert!(core.restore("g").is_err());
        assert_eq!(dump(&core, &[]), before);

        sql(&core, "DROP TRIGGER fail");
        core.restore("g").unwrap();
        assert!(
            dump(&core, &[])
                .iter()
                .all(|row| row.contains("(\"deleted_at\", Null)"))
        );
        assert_eq!(visits(&core, &id), [gone.id]);
    }

    fn set(core: &ClinicCore, visit_id: &str, assignments: &str) {
        sql(
            core,
            &format!("UPDATE visits SET {assignments} WHERE id = '{visit_id}'"),
        );
    }

    fn case_file_of(core: &ClinicCore, patient_id: &str) -> String {
        core.db()
            .query_row(
                "SELECT id FROM case_files WHERE patient_id = ?1",
                [patient_id],
                |r| r.get(0),
            )
            .unwrap()
    }

    #[test]
    fn a_deleted_case_file_is_one_group_but_for_a_visit_trashed_earlier() {
        let (_folder, core) = pc("vasna");
        let (id, other) = (patient(&core, "Asha"), patient(&core, "Bina"));
        let (earlier, here, there) = (visit(&core, &id), visit(&core, &id), visit(&core, &id));
        let others = visit(&core, &other);
        set(&core, &there.id, "clinic_id = 'vadodara'");
        core.delete_visit(&earlier.id).unwrap();
        sent(&core);
        let old = state(&core, "visits", &earlier.id);
        let text = dump(&core, &WRITTEN);

        core.delete_case_file(&id).unwrap();

        let case_file = case_file_of(&core, &id);
        let (deleted_at, group, updated_at, sync) = state(&core, "patients", &id);
        assert!(deleted_at.is_some() && group.is_some() && group != old.1);
        assert_eq!((updated_at.as_str(), sync.as_str()), (NEXT, "pending"));
        let whole = (deleted_at, group, updated_at, sync);
        assert_eq!(state(&core, "case_files", &case_file), whole);
        assert_eq!(state(&core, "visits", &here.id), whole);
        assert_eq!(state(&core, "visits", &there.id), whole);
        assert_eq!(state(&core, "visits", &earlier.id), old);
        assert_eq!(state(&core, "patients", &other).0, None);
        assert_eq!(state(&core, "visits", &others.id).0, None);
        assert_eq!(dump(&core, &WRITTEN), text);

        let before = dump(&core, &[]);
        core.delete_case_file(&id).unwrap();
        core.delete_case_file("unknown").unwrap();
        assert_eq!(dump(&core, &[]), before);

        core.restore(whole.1.as_deref().unwrap()).unwrap();
        assert_eq!(state(&core, "patients", &id).0, None);
        assert_eq!(state(&core, "case_files", &case_file).0, None);
        let mut back = visits(&core, &id);
        back.sort();
        let mut wanted = [here.id, there.id];
        wanted.sort();
        assert_eq!(back, wanted);
        assert_eq!(trashed(&core), [earlier.id.as_str()]);
        assert_eq!(state(&core, "visits", &earlier.id), old);
    }

    #[test]
    fn an_interrupted_delete_of_a_case_file_changes_nothing() {
        let (_folder, core) = pc("vasna");
        let id = patient(&core, "Asha");
        visit(&core, &id);
        sql(
            &core,
            "CREATE TRIGGER fail BEFORE UPDATE ON visits \
             BEGIN SELECT RAISE(ABORT, 'interrupted'); END",
        );
        let before = dump(&core, &[]);
        assert!(core.delete_case_file(&id).is_err());
        assert_eq!(dump(&core, &[]), before);
    }

    #[test]
    fn a_trashed_patient_leaves_every_read_and_the_code_is_not_used_again() {
        let (_folder, core) = pc("vasna");
        let id = patient(&core, "Asha");
        visit(&core, &id);

        core.delete_case_file(&id).unwrap();

        assert_eq!(code(core.get_patient(&id)), "in_trash");
        assert_eq!(code(core.get_patient("unknown")), "internal");
        assert!(core.search_patients("asha").unwrap().patients.is_empty());
        assert!(core.search_patients("1").unwrap().patients.is_empty());
        assert!(core.list_todays_visits(None).unwrap().is_empty());
        let query = CaseFileQuery {
            unit: None,
            sort: CaseFileSort::Name,
            descending: false,
            offset: 0,
            limit: 10,
        };
        assert!(core.list_case_files(&query).unwrap().is_empty());
        let matches = core.find_patient_matches("Asha", "").unwrap();
        assert!(matches.similar_name.is_empty() && matches.same_mobile.is_empty());
        let next = patient(&core, "Bina");
        assert_eq!(
            core.get_patient(&next).unwrap().patient_code.as_deref(),
            Some("VAS-0002")
        );
    }

    #[test]
    fn a_case_file_is_one_row_with_the_note_of_its_newest_visit_of_the_group() {
        let (_folder, core) = pc("vasna");
        let id = patient(&core, "Asha");
        let (older, newer, newest) = (visit(&core, &id), visit(&core, &id), visit(&core, &id));
        for (visit_id, day) in [(&older.id, "01"), (&newer.id, "02"), (&newest.id, "03")] {
            let assignments =
                format!("visit_date = '2026-12-{day}T05:00:00.000Z', complain = '{day}'");
            set(&core, visit_id, &assignments);
        }
        core.delete_visit(&newest.id).unwrap();

        core.delete_case_file(&id).unwrap();

        let mut rows = core.list_trash().unwrap();
        assert_eq!(rows.len(), 1);
        let row = rows.remove(0);
        let (deleted_at, group, ..) = state(&core, "patients", &id);
        assert_eq!((row.id.as_str(), Some(row.group_id)), (id.as_str(), group));
        assert_eq!(Some(row.deleted_at), deleted_at);
        assert_eq!(row.full_name, "Asha");
        assert_eq!(row.patient_code.as_deref(), Some("VAS-0001"));
        assert!(!row.duplicate_code);
        assert_eq!(row.visit_date, None);
        assert_eq!(row.note.unwrap().complain, "02");
    }

    #[test]
    fn a_case_file_row_has_a_note_whenever_the_case_file_has_a_visit() {
        let (_folder, core) = pc("vasna");
        let id = patient(&core, "Asha");
        let (earlier, unaware) = (visit(&core, &id), visit(&core, &id));
        core.delete_visit(&earlier.id).unwrap();
        core.delete_case_file(&id).unwrap();
        set(&core, &unaware.id, "complain = 'in the group'");
        let note = || {
            core.list_trash()
                .unwrap()
                .remove(0)
                .note
                .map(|n| n.complain)
        };
        assert_eq!(note().as_deref(), Some("in the group"));

        // As pulled from the other unit, which did not know of the delete: live, and older by date.
        let pulled = "deleted_at = NULL, trash_group_id = NULL, complain = 'unaware', \
                      visit_date = '2000-01-01T05:00:00.000Z'";
        set(&core, &unaware.id, pulled);
        assert_eq!(note().as_deref(), Some("unaware"));

        sql(
            &core,
            &format!("DELETE FROM visits WHERE id = '{}'", unaware.id),
        );
        assert_eq!(note().as_deref(), Some("<b>cough</b>"), "trashed earlier");
    }

    #[test]
    fn a_case_file_without_visits_is_deleted_listed_and_restored() {
        let (_folder, core) = pc("vasna");
        let id = patient(&core, "Asha");
        core.delete_case_file(&id).unwrap();
        let row = core.list_trash().unwrap().remove(0);
        assert_eq!(row.id, id);
        assert!(row.note.is_none());
        core.restore(&row.group_id).unwrap();
        assert!(trashed(&core).is_empty());
        assert_eq!(core.get_patient(&id).unwrap().full_name, "Asha");
    }

    #[test]
    fn a_row_is_sent_to_the_page_with_the_keys_it_reads() {
        let (_folder, core) = pc("vasna");
        let only = visit(&core, &patient(&core, "Asha"));
        core.delete_visit(&only.id).unwrap();
        let value = serde_json::to_value(core.list_trash().unwrap().remove(0)).unwrap();
        let keys = |value: &serde_json::Value| {
            let mut keys: Vec<String> = value.as_object().unwrap().keys().cloned().collect();
            keys.sort();
            keys
        };
        assert_eq!(
            keys(&value),
            [
                "deletedAt",
                "duplicateCode",
                "fullName",
                "groupId",
                "id",
                "note",
                "patientCode",
                "visitDate"
            ]
        );
        assert_eq!(keys(&value["note"]), ["complain", "footnote", "treatment"]);
    }
}
