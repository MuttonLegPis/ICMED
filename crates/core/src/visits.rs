//! Visit notes. The unit and the case file are decided here, never by the page.

use rusqlite::{OptionalExtension, Row, params};
use serde::{Deserialize, Serialize};

use crate::{
    ClinicCore, CoreError,
    time::{now_utc, on_ist_date},
};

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

// One statement, so an interrupted save changes nothing. It never changes the unit or the case file.
const SAVE: &str = concat!(
    "INSERT INTO visits (id, clinic_id, updated_at, case_file_id, visit_date, complain, treatment, footnote) \
     SELECT ?1, ?2, ?3, c.id, ?5, nullif(?6, ''), nullif(?7, ''), nullif(?8, '') \
     FROM case_files c WHERE c.patient_id = ?4 \
     ON CONFLICT(id) DO UPDATE SET visit_date = excluded.visit_date, complain = excluded.complain, \
     treatment = excluded.treatment, footnote = excluded.footnote, updated_at = excluded.updated_at, \
     sync_status = 'pending' \
     WHERE visits.deleted_at IS NULL AND visits.case_file_id = excluded.case_file_id \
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

    /// Adds the visit, or changes the one with the same id.
    pub fn save_visit(&self, input: &VisitInput) -> Result<VisitRecord, CoreError> {
        // Its id is not used: the page's id makes a repeated save change the same row.
        let meta = self.new_row_meta()?;
        let db = self.db();
        let stored: Option<String> = db
            .query_row(
                "SELECT visit_date FROM visits WHERE id = ?1",
                [&input.id],
                |r| r.get(0),
            )
            .optional()?;
        let visit_date = on_ist_date(&stored.unwrap_or_else(now_utc), &input.date)?;
        db.query_row(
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
        .optional()?
        .ok_or(CoreError::Internal)
    }
}
