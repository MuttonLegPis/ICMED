pub mod auth;
mod backup;
pub mod db;
pub mod error;
pub mod model;
pub mod patients;
pub mod server;
pub mod session;
pub mod settings;
pub mod sync;
pub mod time;
pub mod trash;
pub mod visits;

pub use auth::service::{ClinicCore, RowMeta, SetupStarted, TokenOutcome};
pub use db::open_db;
pub use error::CoreError;
pub use patients::{
    CaseFileQuery, CaseFileRow, CaseFileSort, PatientInput, PatientMatches, PatientRecord,
    SearchResults, Untouched,
};
pub use rusqlite::Connection;
pub use server::{HttpServerApi, LoginOk, Secret, ServerApi, ServerError, ServerUser};
pub use session::{Notice, SessionState};
pub use settings::ClinicHeader;
pub use sync::{SyncState, SyncStatus};
pub use trash::{TrashNote, TrashRow};
pub use visits::{TodayRow, VisitInput, VisitRecord};

#[cfg(test)]
mod tests {
    // SQLite before 3.51.3 has a WAL-reset corruption bug.
    #[test]
    fn bundled_sqlite_is_3_53_or_later() {
        assert!(
            rusqlite::version_number() >= 3_053_000,
            "{}",
            rusqlite::version()
        );
    }
}
