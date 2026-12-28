//! Login on this PC: setup, sessions and row tags.

use std::{path::PathBuf, sync::Arc};

use serde::Serialize;

use crate::{CoreError, ServerApi, SessionState};

/// The recovery code is shown once, so this has no Debug that could print it.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SetupStarted {
    pub clinic_id: String,
    pub recovery_code: String,
}

/// What a new row is tagged with.
#[derive(Debug, Clone, Serialize)]
pub struct RowMeta {
    pub id: String,
    pub clinic_id: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TokenOutcome {
    Ready,
    PasswordRejected,
    RetryLater,
    NotApplicable,
}

pub struct ClinicCore;

impl ClinicCore {
    pub fn new(_db_path: PathBuf, _server: Arc<dyn ServerApi>) -> Result<Self, CoreError> {
        Ok(Self)
    }

    pub fn session_state(&self) -> SessionState {
        SessionState::SetupRequired
    }

    pub fn begin_setup(
        &self,
        _username: &str,
        _password: &str,
        _on_progress: &dyn Fn(u64),
    ) -> Result<SetupStarted, CoreError> {
        Err(CoreError::Internal)
    }

    pub fn finish_setup(&self) -> Result<SessionState, CoreError> {
        Err(CoreError::Internal)
    }

    pub fn new_row_meta(&self) -> Result<RowMeta, CoreError> {
        Err(CoreError::Internal)
    }
}

#[cfg(test)]
#[path = "service_tests.rs"]
mod tests;
