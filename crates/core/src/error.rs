/// Messages must never include secrets or patient fields.
#[derive(Debug, thiserror::Error)]
pub enum CoreError {
    #[error("could not create the data folder")]
    DataFolder(#[source] std::io::Error),
    #[error("database error")]
    Database(#[from] rusqlite::Error),
    #[error("the database is not in WAL mode")]
    NotWal,
    #[error("could not update the database layout")]
    Migration(#[from] rusqlite_migration::Error),
    #[error("the date is not in YYYY-MM-DD form")]
    InvalidDate,
    #[error("could not hash the secret")]
    Hashing,
    #[error("no secure random numbers available")]
    Random,
    #[error("the server address must use https")]
    InvalidServerUrl,
    #[error("the server refused the ID or password")]
    InvalidCredentials,
    #[error("the server cannot be reached")]
    ServerUnreachable,
    #[error("the server gave an unusable answer")]
    ServerFailed,
    #[error("the server locked the account for a while")]
    LockedOut,
    #[error("the records could not be downloaded")]
    DownloadFailed,
    #[error("something went wrong inside the app")]
    Internal,
}

impl CoreError {
    /// Stable string the UI can match on.
    pub fn code(&self) -> &'static str {
        match self {
            Self::DataFolder(_) => "data_folder",
            Self::Database(_) => "database",
            Self::NotWal => "not_wal",
            Self::Migration(_) => "migration",
            Self::InvalidDate => "invalid_date",
            Self::Hashing => "hashing",
            Self::Random => "random",
            Self::InvalidServerUrl => "invalid_server_url",
            Self::InvalidCredentials => "invalid_credentials",
            Self::ServerUnreachable => "server_unreachable",
            Self::ServerFailed => "server_error",
            Self::LockedOut => "locked_out",
            Self::DownloadFailed => "download_failed",
            Self::Internal => "internal",
        }
    }
}
