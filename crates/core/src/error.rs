/// Messages must never include secrets or patient fields.
#[derive(Debug, thiserror::Error)]
pub enum CoreError {
    #[error("could not create the data folder")]
    DataFolder(#[source] std::io::Error),
    #[error("database error")]
    Database(#[from] rusqlite::Error),
    #[error("the database is not in WAL mode")]
    NotWal,
}

impl CoreError {
    /// Stable string the UI can match on.
    pub fn code(&self) -> &'static str {
        match self {
            Self::DataFolder(_) => "data_folder",
            Self::Database(_) => "database",
            Self::NotWal => "not_wal",
        }
    }
}
