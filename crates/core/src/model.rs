//! Records as the Worker sends them. Unknown fields are ignored, so the Worker can add columns first.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Patient {
    pub id: String,
    pub clinic_id: String,
    pub updated_at: String,
    pub deleted_at: Option<String>,
    pub trash_group_id: Option<String>,
    pub patient_code: Option<String>,
    pub full_name: String,
    pub phone: Option<String>,
    pub age: Option<i64>,
    pub age_recorded_on: Option<String>,
    pub gender: String,
    pub address: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CaseFile {
    pub id: String,
    pub clinic_id: String,
    pub updated_at: String,
    pub deleted_at: Option<String>,
    pub trash_group_id: Option<String>,
    pub patient_id: String,
    pub opened_date: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Visit {
    pub id: String,
    pub clinic_id: String,
    pub updated_at: String,
    pub deleted_at: Option<String>,
    pub trash_group_id: Option<String>,
    pub case_file_id: String,
    pub visit_date: String,
    pub complain: Option<String>,
    pub treatment: Option<String>,
    pub footnote: Option<String>,
}

/// One row on the wire. Only a pulled one has a `seq`, and none is sent: the Worker refuses extra
/// fields. An unknown `table` fails to parse.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "table", rename_all = "snake_case")]
pub enum Change {
    Patients {
        #[serde(default, skip_serializing)]
        seq: i64,
        row: Patient,
    },
    CaseFiles {
        #[serde(default, skip_serializing)]
        seq: i64,
        row: CaseFile,
    },
    Visits {
        #[serde(default, skip_serializing)]
        seq: i64,
        row: Visit,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PullPage {
    pub changes: Vec<Change>,
    pub cursor: i64,
    pub has_more: bool,
    pub server_time: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct RowRef {
    pub table: String,
    pub id: String,
}

/// What a push did: the rows the server stored, and its own copy of each row it kept instead.
#[derive(Debug, Clone, Deserialize)]
pub struct PushResult {
    pub accepted: Vec<RowRef>,
    pub rejected: Vec<Change>,
}
