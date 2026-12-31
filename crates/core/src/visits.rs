//! Visit notes. The unit and the case file are decided here, never by the page.

use std::collections::HashMap;

use rusqlite::{OptionalExtension, Row, params};
use serde::{Deserialize, Serialize};
use uuid::{Uuid, Variant};

use crate::{
    ClinicCore, CoreError, PatientRecord,
    patients::patient_by_id,
    time::{ist_day_range, ist_today, newer_stamp, now_utc, on_ist_date},
};

// The Worker's limit (worker/src/schema.ts), in UTF-16 units: a longer box could never sync.
const BOX_LIMIT: usize = 100_000;
const FIRST_DATE: &str = "1900-01-01";

/// What the writing card sends. No Debug, because it holds patient details.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VisitInput {
    /// Made by the page, and kept for every later save.
    pub id: String,
    pub patient_id: String,
    /// YYYY-MM-DD in India.
    pub date: String,
    /// HTML, empty means none. The same for the two below.
    pub complain: String,
    pub treatment: String,
    pub footnote: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VisitRecord {
    pub id: String,
    pub clinic_id: String,
    pub visit_date: String,
    pub complain: String,
    pub treatment: String,
    pub footnote: String,
}

/// One patient's visits of today.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TodayRow {
    #[serde(flatten)]
    pub patient: PatientRecord,
    /// UTC instant of the newest of them.
    pub visit_date: String,
    /// HTML of the newest of them, empty means none.
    pub treatment: String,
    pub visit_count: usize,
    /// The units that wrote them.
    pub units: Vec<String>,
}

// The columns of a VisitRecord. Only visits has these names, so no table prefix is needed
// except on the two that case_files also has.
macro_rules! text_columns {
    () => {
        "visit_date, coalesce(complain, '') AS complain, \
         coalesce(treatment, '') AS treatment, coalesce(footnote, '') AS footnote"
    };
}

const LIST: &str = concat!(
    "SELECT v.id, v.clinic_id, ",
    text_columns!(),
    " FROM visits v JOIN case_files c ON c.id = v.case_file_id \
     WHERE c.patient_id = ?1 AND v.deleted_at IS NULL ORDER BY v.visit_date DESC, v.id DESC"
);

// Each visit of a time range with its own unit, so the unit filter never goes by the patient's.
const TODAY: &str = "\
    SELECT c.patient_id, v.clinic_id, v.visit_date, coalesce(v.treatment, '') AS treatment \
    FROM visits v JOIN case_files c ON c.id = v.case_file_id \
    WHERE v.visit_date >= ?1 AND v.visit_date < ?2 AND v.deleted_at IS NULL \
      AND (?3 IS NULL OR v.clinic_id = ?3) \
    ORDER BY v.visit_date DESC, v.id DESC";

// One statement, so an interrupted save changes nothing. It never changes the unit or the case file.
// A trashed visit takes the text too and stays trashed: a card open when the delete arrived saves.
// A save that changes no value writes nothing, so it can never beat the other unit's edit.
// What a save that wrote nothing answers with: the visit, if it is this patient's.
const STORED: &str = concat!(
    "SELECT v.id, v.clinic_id, ",
    text_columns!(),
    " FROM visits v JOIN case_files c ON c.id = v.case_file_id WHERE v.id = ?1 AND c.patient_id = ?2"
);

const SAVE: &str = concat!(
    "INSERT INTO visits (id, clinic_id, updated_at, case_file_id, visit_date, complain, treatment, footnote) \
     SELECT ?1, ?2, ?3, c.id, ?5, nullif(?6, ''), nullif(?7, ''), nullif(?8, '') \
     FROM case_files c WHERE c.patient_id = ?4 \
     ON CONFLICT(id) DO UPDATE SET visit_date = excluded.visit_date, complain = excluded.complain, \
     treatment = excluded.treatment, footnote = excluded.footnote, updated_at = ",
    newer_stamp!("excluded.updated_at", "visits.updated_at"),
    ", sync_status = 'pending' \
     WHERE visits.case_file_id = excluded.case_file_id \
       AND (visits.visit_date IS NOT excluded.visit_date OR visits.complain IS NOT excluded.complain \
            OR visits.treatment IS NOT excluded.treatment OR visits.footnote IS NOT excluded.footnote) \
     RETURNING id, clinic_id, ",
    text_columns!()
);

fn record(row: &Row) -> rusqlite::Result<VisitRecord> {
    Ok(VisitRecord {
        id: row.get("id")?,
        clinic_id: row.get("clinic_id")?,
        visit_date: row.get("visit_date")?,
        complain: row.get("complain")?,
        treatment: row.get("treatment")?,
        footnote: row.get("footnote")?,
    })
}

/// The id and the boxes as the Worker accepts them: anything else could never sync.
fn check(input: &VisitInput) -> Result<(), CoreError> {
    let id = Uuid::try_parse(&input.id).is_ok_and(|id| {
        id.get_version_num() == 4
            && id.get_variant() == Variant::RFC4122
            // Lowercase with hyphens, the one spelling that is stored.
            && id.to_string() == input.id
    });
    let fits = [&input.complain, &input.treatment, &input.footnote]
        .iter()
        .all(|text| text.encode_utf16().count() <= BOX_LIMIT);
    (id && fits).then_some(()).ok_or(CoreError::Internal)
}

impl ClinicCore {
    /// A patient's visits from both units, newest first.
    pub fn list_visits(&self, patient_id: &str) -> Result<Vec<VisitRecord>, CoreError> {
        // Only for the session check: a locked app answers nothing.
        self.new_row_meta()?;
        let db = self.db();
        let mut query = db.prepare(LIST)?;
        let rows = query.query_map([patient_id], record)?;
        Ok(rows.collect::<Result<_, _>>()?)
    }

    /// Who was seen today in India, one row per patient, newest first. The unit is the visit's.
    pub fn list_todays_visits(&self, unit: Option<&str>) -> Result<Vec<TodayRow>, CoreError> {
        // Only for the session check: a locked app answers nothing.
        self.new_row_meta()?;
        let (start, end) = ist_day_range(&ist_today())?;
        let db = self.db();
        let mut query = db.prepare(TODAY)?;
        let mut rows = query.query(params![start, end, unit])?;
        let mut today: Vec<TodayRow> = Vec::new();
        let mut seen: HashMap<String, usize> = HashMap::new();
        while let Some(row) = rows.next()? {
            let patient_id: String = row.get("patient_id")?;
            let unit: String = row.get("clinic_id")?;
            if let Some(&at) = seen.get(&patient_id) {
                let row = &mut today[at];
                row.visit_count += 1;
                if !row.units.contains(&unit) {
                    row.units.push(unit);
                }
                continue;
            }
            // Trashed, or not arrived from the other unit yet.
            let Some(patient) = patient_by_id(&db, &patient_id)? else {
                continue;
            };
            seen.insert(patient_id, today.len());
            today.push(TodayRow {
                patient,
                visit_date: row.get("visit_date")?,
                treatment: row.get("treatment")?,
                visit_count: 1,
                units: vec![unit],
            });
        }
        Ok(today)
    }

    /// Adds the visit, or changes the one with the same id.
    pub fn save_visit(&self, input: &VisitInput) -> Result<VisitRecord, CoreError> {
        // Its id is not used: the page's id makes a repeated save change the same row.
        let meta = self.new_row_meta()?;
        check(input)?;
        let db = self.db();
        let stored: Option<String> = db
            .query_row(
                "SELECT visit_date FROM visits WHERE id = ?1",
                [&input.id],
                |r| r.get(0),
            )
            .optional()?;
        let visit_date = on_ist_date(stored.as_deref().unwrap_or(&now_utc()), &input.date)?;
        // A date left as it was is not checked: a PC with a wrong clock may have written it.
        if stored.as_ref() != Some(&visit_date)
            && !(FIRST_DATE..=ist_today().as_str()).contains(&input.date.as_str())
        {
            return Err(CoreError::Internal);
        }
        let written = db
            .query_row(
                SAVE,
                params![
                    input.id,
                    meta.clinic_id,
                    meta.updated_at,
                    input.patient_id,
                    visit_date,
                    input.complain,
                    input.treatment,
                    input.footnote,
                ],
                record,
            )
            .optional()?;
        // No row written: nothing differs, or the id belongs to another patient's visit.
        match written {
            Some(visit) => Ok(visit),
            None => db
                .query_row(STORED, params![input.id, input.patient_id], record)
                .optional()?
                .ok_or(CoreError::Internal),
        }
    }
}

#[cfg(test)]
mod tests {
    use chrono::{DateTime, SecondsFormat, TimeDelta};
    use rusqlite::types::Value;
    use uuid::Uuid;

    use super::*;
    use crate::{
        PatientInput,
        auth::service::tests::{Fake, Folder, PASSWORD, code, start},
        time::ist_today,
    };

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

    fn text(core: &ClinicCore, query: &str) -> String {
        core.db().query_row(query, [], |r| r.get(0)).unwrap()
    }

    fn patient(core: &ClinicCore) -> String {
        core.register_patient(&PatientInput {
            full_name: "Test Patient".into(),
            gender: "female".into(),
            age: None,
            phone: String::new(),
            address: String::new(),
        })
        .unwrap()
    }

    /// A new visit for today with one complaint.
    fn input(patient_id: &str) -> VisitInput {
        VisitInput {
            id: Uuid::new_v4().to_string(),
            patient_id: patient_id.into(),
            date: ist_today(),
            complain: "<b>cough</b>".into(),
            treatment: String::new(),
            footnote: String::new(),
        }
    }

    fn save(core: &ClinicCore, input: &VisitInput) -> VisitRecord {
        core.save_visit(input).unwrap()
    }

    /// Every column of every row, but for the row with the id `skip`.
    fn dump(core: &ClinicCore, table: &str, skip: &str) -> Vec<String> {
        let db = core.db();
        let mut query = db
            .prepare(&format!("SELECT * FROM {table} WHERE id <> ?1 ORDER BY id"))
            .unwrap();
        let columns = query.column_count();
        query
            .query_map([skip], |row| {
                (0..columns)
                    .map(|i| row.get::<_, Value>(i))
                    .collect::<Result<Vec<_>, _>>()
            })
            .unwrap()
            .map(|row| format!("{:?}", row.unwrap()))
            .collect()
    }

    fn refused(core: &ClinicCore, input: &VisitInput, label: &str) {
        let before = dump(core, "visits", "");
        assert_eq!(code(core.save_visit(input)), "internal", "{label}");
        assert_eq!(dump(core, "visits", ""), before, "{label}");
    }

    /// A row as another PC, or an earlier day, would have left it.
    fn insert(core: &ClinicCore, id: &str, patient_id: &str, unit: &str, visit_date: &str) {
        core.db()
            .execute(
                "INSERT INTO visits (id, clinic_id, updated_at, sync_status, case_file_id, \
                 visit_date, complain) SELECT ?1, ?3, '2000-01-01T00:00:00.000Z', 'synced', id, ?4, \
                 'old' FROM case_files WHERE patient_id = ?2",
                params![id, patient_id, unit, visit_date],
            )
            .unwrap();
    }

    const OLD: &str = "2020-03-10T05:12:09.123Z";

    #[test]
    fn a_new_visit_gets_the_sent_id_the_session_unit_and_the_case_file() {
        let (_folder, core) = pc("vadodara");
        let patient = patient(&core);
        let sent = input(&patient);
        let saved = save(&core, &sent);
        assert_eq!(
            (saved.id.as_str(), saved.clinic_id.as_str()),
            (sent.id.as_str(), "vadodara")
        );
        assert_eq!(
            (
                saved.complain.as_str(),
                saved.treatment.as_str(),
                saved.footnote.as_str()
            ),
            ("<b>cough</b>", "", "")
        );
        assert_eq!(
            text(
                &core,
                "SELECT count(*) || ' ' || v.sync_status || ' ' || (v.case_file_id = c.id) || ' ' \
                 || (v.treatment IS NULL) || (v.footnote IS NULL) || (v.deleted_at IS NULL) \
                 FROM visits v, case_files c"
            ),
            "1 pending 1 111"
        );
        let shape: String = saved
            .visit_date
            .chars()
            .map(|c| if c.is_ascii_digit() { '0' } else { c })
            .collect();
        assert_eq!(shape, "0000-00-00T00:00:00.000Z");
        let (from, to) = ist_day_range(&sent.date).unwrap();
        assert!(from <= saved.visit_date && saved.visit_date < to);
    }

    #[test]
    fn saving_again_changes_the_one_row_and_keeps_its_unit_and_case_file() {
        let (_folder, core) = pc("vasna");
        let patient = patient(&core);
        let id = Uuid::new_v4().to_string();
        insert(&core, &id, &patient, "vadodara", OLD);
        let case_file = text(&core, "SELECT case_file_id FROM visits");
        let again = VisitInput {
            id,
            date: "2020-03-10".into(),
            complain: "new".into(),
            ..input(&patient)
        };
        save(&core, &again);
        let saved = save(&core, &again);
        assert_eq!(saved.clinic_id, "vadodara");
        assert_eq!(saved.complain, "new");
        assert_eq!(
            text(
                &core,
                "SELECT count(*) || ' ' || clinic_id || ' ' || sync_status || ' ' || \
                 (updated_at > '2000-01-01T00:00:00.000Z') FROM visits"
            ),
            "1 vadodara pending 1"
        );
        assert_eq!(text(&core, "SELECT case_file_id FROM visits"), case_file);
    }

    #[test]
    fn the_time_of_day_stays_whether_the_date_stays_or_changes() {
        let (_folder, core) = pc("vasna");
        let patient = patient(&core);
        let id = Uuid::new_v4().to_string();
        insert(&core, &id, &patient, "vasna", OLD);
        for (date, stored) in [
            ("2020-03-10", OLD),
            ("2020-02-29", "2020-02-29T05:12:09.123Z"),
        ] {
            let sent = VisitInput {
                id: id.clone(),
                date: date.into(),
                ..input(&patient)
            };
            assert_eq!(save(&core, &sent).visit_date, stored, "{date}");
        }
    }

    // An unchanged save must not beat the other unit's edit at sync.
    #[test]
    fn saving_the_same_text_again_writes_nothing() {
        let (_folder, core) = pc("vasna");
        let patient = patient(&core);
        let sent = input(&patient);
        save(&core, &sent);
        sql(
            &core,
            "UPDATE visits SET updated_at = '2020-01-01T00:00:00.000Z', sync_status = 'synced'",
        );
        let before = dump(&core, "visits", "");
        assert_eq!(save(&core, &sent).complain, "<b>cough</b>");
        assert_eq!(dump(&core, "visits", ""), before);
        // Another patient's id is still refused, changed or not.
        let other = VisitInput {
            patient_id: self::patient(&core),
            ..sent
        };
        refused(&core, &other, "another patient");
    }

    #[test]
    fn a_save_leaves_every_other_row_as_it_was() {
        let (_folder, core) = pc("vasna");
        let (first, second) = (patient(&core), patient(&core));
        let id = Uuid::new_v4().to_string();
        insert(&core, &id, &first, "vasna", OLD);
        insert(&core, &Uuid::new_v4().to_string(), &first, "vasna", OLD);
        insert(&core, &Uuid::new_v4().to_string(), &second, "vadodara", OLD);
        let others = || {
            (
                dump(&core, "visits", &id),
                dump(&core, "patients", ""),
                dump(&core, "case_files", ""),
            )
        };
        let before = others();
        save(
            &core,
            &VisitInput {
                id: id.clone(),
                ..input(&first)
            },
        );
        assert_eq!(others(), before);
    }

    #[test]
    fn a_visit_with_all_its_text_removed_keeps_its_row() {
        let (_folder, core) = pc("vasna");
        let mut sent = input(&patient(&core));
        save(&core, &sent);
        sent.complain = String::new();
        let saved = save(&core, &sent);
        assert_eq!(saved.complain + &saved.treatment + &saved.footnote, "");
        assert_eq!(
            text(
                &core,
                "SELECT count(*) || ' ' || (deleted_at IS NULL) || (complain IS NULL) || \
                 (treatment IS NULL) || (footnote IS NULL) FROM visits"
            ),
            "1 1111"
        );
    }

    #[test]
    fn a_date_can_be_any_day_from_1900_to_today_and_nothing_else() {
        let (_folder, core) = pc("vasna");
        let patient = patient(&core);
        let dated = |date: &str| VisitInput {
            date: date.into(),
            ..input(&patient)
        };
        for date in ["1900-01-01", &ist_today()] {
            save(&core, &dated(date));
        }
        let tomorrow = (chrono::NaiveDate::parse_from_str(&ist_today(), "%Y-%m-%d").unwrap()
            + chrono::TimeDelta::days(1))
        .to_string();
        for date in ["1899-12-31", &tomorrow] {
            refused(&core, &dated(date), date);
        }
        // Text that is not a date keeps its own code.
        for date in ["", "2026-1-05", "today"] {
            assert_eq!(
                code(core.save_visit(&dated(date))),
                "invalid_date",
                "{date}"
            );
        }
        assert_eq!(text(&core, "SELECT '' || count(*) FROM visits"), "2");
    }

    #[test]
    fn a_future_date_from_a_wrong_clock_can_be_saved_but_not_moved_to_another() {
        let (_folder, core) = pc("vasna");
        let patient = patient(&core);
        let id = Uuid::new_v4().to_string();
        insert(&core, &id, &patient, "vasna", "2999-05-05T05:00:00.000Z");
        let dated = |date: &str| VisitInput {
            id: id.clone(),
            date: date.into(),
            ..input(&patient)
        };
        assert_eq!(
            save(&core, &dated("2999-05-05")).visit_date,
            "2999-05-05T05:00:00.000Z"
        );
        refused(&core, &dated("2999-05-06"), "another future date");
    }

    #[test]
    fn each_box_holds_100_000_utf16_units() {
        let (_folder, core) = pc("vasna");
        let patient = patient(&core);
        // An emoji is two units.
        let full = "a".repeat(99_998) + "😀";
        let over = full.clone() + "a";
        for name in ["complain", "treatment", "footnote"] {
            let with = |value: &str| {
                let mut sent = input(&patient);
                *match name {
                    "complain" => &mut sent.complain,
                    "treatment" => &mut sent.treatment,
                    _ => &mut sent.footnote,
                } = value.into();
                sent
            };
            save(&core, &with(&full));
            refused(&core, &with(&over), name);
        }
    }

    #[test]
    fn only_a_lowercase_version_4_uuid_is_an_id() {
        let (_folder, core) = pc("vasna");
        let patient = patient(&core);
        let good = "0b9c1f3e-8a2d-4c6b-9f10-2a3b4c5d6e7f";
        for id in [
            "",
            "visit-1",
            &good.to_uppercase(),
            &good.replace('-', ""),
            &format!("{{{good}}}"),
            // Version 1, and a variant the version 4 form does not have.
            "0b9c1f3e-8a2d-1c6b-9f10-2a3b4c5d6e7f",
            "0b9c1f3e-8a2d-4c6b-1f10-2a3b4c5d6e7f",
        ] {
            let sent = VisitInput {
                id: id.into(),
                ..input(&patient)
            };
            refused(&core, &sent, id);
        }
        save(
            &core,
            &VisitInput {
                id: good.into(),
                ..input(&patient)
            },
        );
    }

    #[test]
    fn a_visit_needs_its_own_patient_with_a_case_file() {
        let (_folder, core) = pc("vasna");
        let (first, second, bare) = (patient(&core), patient(&core), patient(&core));
        core.db()
            .execute("DELETE FROM case_files WHERE patient_id = ?1", [&bare])
            .unwrap();
        let theirs = input(&first);
        save(&core, &theirs);
        refused(&core, &input("no such patient"), "unknown patient");
        refused(&core, &input(&bare), "no case file");
        let moved = VisitInput {
            patient_id: second,
            ..theirs
        };
        refused(&core, &moved, "another patient's visit");
    }

    #[test]
    fn a_save_goes_into_a_trashed_visit_and_a_trashed_case_file() {
        let (_folder, core) = pc("vasna");
        let patient = patient(&core);
        let sent = input(&patient);
        save(&core, &sent);
        core.delete_visit(&sent.id).unwrap();
        sql(&core, "UPDATE visits SET sync_status = 'synced'");
        const DELETION: &str = "SELECT deleted_at || trash_group_id FROM visits";
        let deletion = text(&core, DELETION);
        let typed = VisitInput {
            complain: "typed on".into(),
            ..sent
        };
        assert_eq!(save(&core, &typed).complain, "typed on");
        assert_eq!(text(&core, DELETION), deletion);
        assert_eq!(
            text(&core, "SELECT complain || ' ' || sync_status FROM visits"),
            "typed on pending"
        );
        assert!(core.list_visits(&patient).unwrap().is_empty());

        // A visit not stored yet, in a case file that went to Trash meanwhile.
        core.delete_case_file(&patient).unwrap();
        let first = input(&patient);
        save(&core, &first);
        assert_eq!(
            text(
                &core,
                &format!(
                    "SELECT sync_status || (deleted_at IS NULL) FROM visits WHERE id = '{}'",
                    first.id
                )
            ),
            "pending1"
        );
    }

    #[test]
    fn the_list_has_both_units_of_one_patient_newest_first_without_trashed_visits() {
        let (_folder, core) = pc("vasna");
        let (first, second) = (patient(&core), patient(&core));
        let ids = |patient: &str| -> Vec<String> {
            let list = core.list_visits(patient).unwrap();
            list.into_iter().map(|v| v.id).collect()
        };
        assert!(ids(&first).is_empty());
        insert(&core, "b", &first, "vasna", OLD);
        insert(&core, "a", &first, "vadodara", OLD);
        insert(&core, "c", &first, "vadodara", OLD);
        insert(
            &core,
            "newer",
            &first,
            "vadodara",
            "2021-01-01T00:00:00.000Z",
        );
        insert(&core, "older", &first, "vasna", "2019-01-01T00:00:00.000Z");
        insert(&core, "trashed", &first, "vasna", OLD);
        insert(&core, "other", &second, "vasna", OLD);
        sql(
            &core,
            "UPDATE visits SET deleted_at = 't' WHERE id = 'trashed'",
        );
        for _ in 0..3 {
            assert_eq!(ids(&first), ["newer", "c", "b", "a", "older"]);
        }
    }

    #[test]
    fn text_is_stored_exactly() {
        let (_folder, core) = pc("vasna");
        let patient = patient(&core);
        let typed = "<div>'quoted' \"twice\"; -- ગુજરાતી 😀 &lt;b&gt;</div>";
        let sent = VisitInput {
            footnote: typed.into(),
            ..input(&patient)
        };
        save(&core, &sent);
        assert_eq!(core.list_visits(&patient).unwrap()[0].footnote, typed);
    }

    /// The instant this many milliseconds after today began in India.
    fn at(ms: i64) -> String {
        let start = DateTime::parse_from_rfc3339(&ist_day_range(&ist_today()).unwrap().0).unwrap();
        (start.to_utc() + TimeDelta::milliseconds(ms)).to_rfc3339_opts(SecondsFormat::Millis, true)
    }

    const DAY: i64 = 86_400_000;

    fn seen(core: &ClinicCore, id: &str, patient_id: &str, unit: &str, ms: i64, treatment: &str) {
        insert(core, id, patient_id, unit, &at(ms));
        core.db()
            .execute(
                "UPDATE visits SET treatment = nullif(?2, '') WHERE id = ?1",
                params![id, treatment],
            )
            .unwrap();
    }

    fn todays(core: &ClinicCore, unit: Option<&str>) -> Vec<TodayRow> {
        core.list_todays_visits(unit).unwrap()
    }

    fn ids(rows: &[TodayRow]) -> Vec<&str> {
        rows.iter().map(|row| row.patient.id.as_str()).collect()
    }

    #[test]
    fn today_is_the_india_day_from_its_first_millisecond_to_its_last() {
        let (_folder, core) = pc("vasna");
        let [before, first, last, next] = [0; 4].map(|_| patient(&core));
        seen(&core, "1", &before, "vasna", -1, "");
        seen(&core, "2", &first, "vasna", 0, "");
        seen(&core, "3", &last, "vasna", DAY - 1, "");
        seen(&core, "4", &next, "vasna", DAY, "");
        assert_eq!(ids(&todays(&core, None)), [&last, &first]);
    }

    #[test]
    fn three_visits_are_one_row_with_the_newest_time_and_treatment() {
        let (_folder, core) = pc("vasna");
        let patient = patient(&core);
        seen(&core, "1", &patient, "vasna", 1000, "first");
        seen(&core, "2", &patient, "vasna", 3000, "third");
        seen(&core, "3", &patient, "vasna", 2000, "second");
        let rows = todays(&core, None);
        assert_eq!(rows.len(), 1);
        assert_eq!(
            (rows[0].visit_date.clone(), rows[0].treatment.as_str()),
            (at(3000), "third")
        );
        assert_eq!(rows[0].visit_count, 3);
        assert_eq!(rows[0].units, ["vasna"]);

        // An empty newest treatment is not filled from an earlier visit.
        seen(&core, "4", &patient, "vasna", 4000, "");
        assert_eq!(todays(&core, None)[0].treatment, "");
    }

    #[test]
    fn newest_first_and_equal_instants_by_visit_id() {
        let (_folder, core) = pc("vasna");
        let [a, b, c] = [0; 3].map(|_| patient(&core));
        seen(&core, "1", &a, "vasna", 5000, "");
        seen(&core, "3", &b, "vasna", 5000, "");
        seen(&core, "2", &c, "vasna", 9000, "");
        for _ in 0..3 {
            assert_eq!(ids(&todays(&core, None)), [&c, &b, &a]);
        }
    }

    #[test]
    fn the_unit_filter_goes_by_each_visit_and_not_by_the_patient() {
        let (_folder, core) = pc("vasna");
        let both = patient(&core);
        let other = patient(&core);
        seen(&core, "1", &both, "vadodara", 1000, "there");
        seen(&core, "2", &both, "vasna", 2000, "here");
        seen(&core, "3", &other, "vasna", 500, "");

        let rows = todays(&core, Some("vadodara"));
        assert_eq!(ids(&rows), [&both]);
        assert_eq!(rows[0].patient.clinic_id, "vasna");
        assert_eq!(
            (rows[0].visit_date.clone(), rows[0].treatment.as_str()),
            (at(1000), "there")
        );
        assert_eq!(rows[0].visit_count, 1);
        assert_eq!(rows[0].units, ["vadodara"]);

        let rows = todays(&core, None);
        assert_eq!(ids(&rows), [&both, &other]);
        assert_eq!(rows[0].visit_count, 2);
        let mut units = rows[0].units.clone();
        units.sort();
        assert_eq!(units, ["vadodara", "vasna"]);
    }

    #[test]
    fn a_visit_counts_on_the_day_it_is_dated_now() {
        let (_folder, core) = pc("vasna");
        let [away, back] = [0; 2].map(|_| patient(&core));
        let mut sent = input(&away);
        save(&core, &sent);
        sent.date = "2020-03-10".into();
        save(&core, &sent);

        let id = Uuid::new_v4().to_string();
        insert(&core, &id, &back, "vasna", OLD);
        let mut moved = input(&back);
        moved.id = id;
        save(&core, &moved);
        // It keeps its time of day.
        let rows = todays(&core, None);
        assert_eq!(ids(&rows), [&back]);
        assert!(rows[0].visit_date.ends_with("T05:12:09.123Z"));
    }

    #[test]
    fn trashed_and_half_arrived_records_are_left_out() {
        let (_folder, core) = pc("vasna");
        let [kept, trashed_visit, trashed_patient, no_patient] = [0; 4].map(|_| patient(&core));
        for (id, patient) in [
            ("1", &kept),
            ("2", &trashed_visit),
            ("3", &trashed_patient),
            ("4", &no_patient),
        ] {
            seen(&core, id, patient, "vasna", 1000, "");
        }
        sql(
            &core,
            "UPDATE visits SET deleted_at = updated_at WHERE id = '2'",
        );
        for (statement, id) in [
            (
                "UPDATE patients SET deleted_at = updated_at WHERE id = ?1",
                &trashed_patient,
            ),
            ("DELETE FROM patients WHERE id = ?1", &no_patient),
        ] {
            core.db().execute(statement, [id]).unwrap();
        }
        // A visit whose case file has not arrived.
        sql(
            &core,
            "INSERT INTO visits (id, clinic_id, updated_at, sync_status, case_file_id, visit_date) \
             SELECT '5', clinic_id, updated_at, 'synced', 'not-here', visit_date FROM visits WHERE id = '1'",
        );
        let rows = todays(&core, None);
        assert_eq!(ids(&rows), [&kept]);
        assert_eq!(rows[0].visit_count, 1);
    }

    #[test]
    fn no_visits_today_is_an_empty_list_and_a_locked_app_is_an_error() {
        let (folder, core) = pc("vasna");
        let patient = patient(&core);
        assert!(todays(&core, None).is_empty());
        seen(&core, "1", &patient, "vasna", 1000, "");
        drop(core);
        let core = start(&folder, &Fake::new());
        assert_eq!(code(core.list_todays_visits(None)), "internal");
    }

    #[test]
    fn todays_row_has_the_keys_of_a_patient_and_four_more() {
        let (_folder, core) = pc("vasna");
        let id = patient(&core);
        save(&core, &input(&id));
        let keys = |value: serde_json::Value| {
            let mut keys: Vec<String> = value.as_object().unwrap().keys().cloned().collect();
            keys.sort();
            keys
        };
        let mut wanted = keys(serde_json::to_value(core.get_patient(&id).unwrap()).unwrap());
        wanted.extend(["visitDate", "treatment", "visitCount", "units"].map(String::from));
        wanted.sort();
        let row = todays(&core, None).remove(0);
        assert_eq!(keys(serde_json::to_value(row).unwrap()), wanted);
    }

    #[test]
    fn a_locked_app_lists_and_saves_nothing() {
        let (folder, core) = pc("vasna");
        let patient = patient(&core);
        let sent = input(&patient);
        save(&core, &sent);
        drop(core);
        let core = start(&folder, &Fake::new());
        assert_eq!(code(core.list_visits(&patient)), "internal");
        refused(&core, &sent, "locked");
        refused(&core, &input(&patient), "locked, new");
    }

    #[test]
    fn the_record_has_exactly_the_keys_the_page_reads() {
        let (_folder, core) = pc("vasna");
        let saved = save(&core, &input(&patient(&core)));
        let value = serde_json::to_value(saved).unwrap();
        let mut keys: Vec<_> = value.as_object().unwrap().keys().cloned().collect();
        keys.sort();
        assert_eq!(
            keys,
            [
                "clinicId",
                "complain",
                "footnote",
                "id",
                "treatment",
                "visitDate"
            ]
        );
    }
}
