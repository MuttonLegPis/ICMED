//! Patients and their case files. The unit and the code are decided here, never by the page.

use rusqlite::{OptionalExtension, Row, params};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::{ClinicCore, CoreError, time::ist_today};

/// What the form sends. No Debug, because it holds patient details.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PatientInput {
    pub full_name: String,
    pub gender: String,
    pub age: Option<i64>,
    /// Empty means none.
    pub phone: String,
    /// Empty means none.
    pub address: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PatientRecord {
    pub id: String,
    pub clinic_id: String,
    pub patient_code: Option<String>,
    pub full_name: String,
    pub gender: String,
    pub age: Option<i64>,
    pub age_recorded_on: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub opened_date: Option<String>,
    /// Another patient that is not trashed has the same code.
    pub duplicate_code: bool,
}

// A pulled patient can arrive before its case file, hence the LEFT JOIN.
const SELECT_PATIENT: &str = "\
    SELECT p.id, p.clinic_id, p.patient_code, p.full_name, p.gender, p.age, p.age_recorded_on, \
           p.phone, p.address, c.opened_date, \
           EXISTS (SELECT 1 FROM patients o WHERE o.patient_code = p.patient_code \
                   AND o.id <> p.id AND o.deleted_at IS NULL) AS duplicate_code \
    FROM patients p LEFT JOIN case_files c ON c.patient_id = p.id \
    WHERE p.deleted_at IS NULL";

fn record(row: &Row) -> rusqlite::Result<PatientRecord> {
    Ok(PatientRecord {
        id: row.get("id")?,
        clinic_id: row.get("clinic_id")?,
        patient_code: row.get("patient_code")?,
        full_name: row.get("full_name")?,
        gender: row.get("gender")?,
        age: row.get("age")?,
        age_recorded_on: row.get("age_recorded_on")?,
        phone: row.get("phone")?,
        address: row.get("address")?,
        opened_date: row.get("opened_date")?,
        duplicate_code: row.get("duplicate_code")?,
    })
}

fn optional(text: &str) -> Option<&str> {
    Some(text.trim()).filter(|t| !t.is_empty())
}

impl ClinicCore {
    /// Adds a patient and their one case file, and returns the patient's id.
    pub fn register_patient(&self, input: &PatientInput) -> Result<String, CoreError> {
        let meta = self.new_row_meta()?;
        let prefix = match meta.clinic_id.as_str() {
            "vasna" => "VAS",
            "vadodara" => "VAD",
            _ => return Err(CoreError::Internal),
        };
        let name = input
            .full_name
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ");
        if name.is_empty() || !matches!(input.gender.as_str(), "male" | "female" | "other") {
            return Err(CoreError::Internal);
        }
        let today = ist_today();

        let mut db = self.db();
        let tx = db.transaction()?;
        // Trashed patients count too, so a number is never given out again (D-16).
        let last: i64 = tx.query_row(
            "SELECT coalesce(max(CAST(substr(patient_code, 5) AS INTEGER)), 0) \
             FROM patients WHERE patient_code GLOB ?1",
            [format!("{prefix}-[0-9]*")],
            |r| r.get(0),
        )?;
        // 4 is a minimum width, so 9999 is followed by 10000.
        let code = format!("{prefix}-{:04}", last + 1);
        tx.execute(
            "INSERT INTO patients (id, clinic_id, updated_at, patient_code, full_name, phone, age, \
             age_recorded_on, gender, address) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
            params![
                meta.id,
                meta.clinic_id,
                meta.updated_at,
                code,
                name,
                optional(&input.phone),
                input.age,
                input.age.map(|_| &today),
                input.gender,
                optional(&input.address),
            ],
        )?;
        tx.execute(
            "INSERT INTO case_files (id, clinic_id, updated_at, patient_id, opened_date) \
             VALUES (?1, ?2, ?3, ?4, ?5)",
            params![
                Uuid::new_v4().to_string(),
                meta.clinic_id,
                meta.updated_at,
                meta.id,
                today,
            ],
        )?;
        tx.commit()?;
        Ok(meta.id)
    }

    /// One patient that is not trashed.
    pub fn get_patient(&self, id: &str) -> Result<PatientRecord, CoreError> {
        // Only for the session check: a locked app answers nothing.
        self.new_row_meta()?;
        let sql = format!("{SELECT_PATIENT} AND p.id = ?1");
        self.db()
            .query_row(&sql, [id], record)
            .optional()?
            .ok_or(CoreError::Internal)
    }
}
