//! Login on this PC: setup, sessions and row tags.

use std::{
    path::PathBuf,
    sync::{Arc, Mutex, MutexGuard, PoisonError},
    time::{Duration, Instant},
};

use chrono::DateTime;
use rusqlite::{Connection, params};
use serde::Serialize;
use uuid::Uuid;

use crate::{
    CoreError, LoginOk, Notice, Secret, ServerApi, ServerError, ServerUser, SessionState,
    auth::credentials::{generate_recovery_code, hash_secret, normalize_recovery_code},
    db::{meta_delete, meta_get, meta_key, meta_set, open_db},
    sync::apply_page,
    time::now_utc,
};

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

/// Every method blocks. Call them off the UI thread and outside an async runtime.
pub struct ClinicCore {
    db_path: PathBuf,
    server: Arc<dyn ServerApi>,
    // Lock order: session, then db. Neither is held during a network call or an Argon2 hash.
    db: Mutex<Connection>,
    session: Mutex<Session>,
}

/// Lives in memory only, so it ends when the app closes (D-10).
#[derive(Default)]
struct Session {
    open: Option<Open>,
    pending_setup: Option<PendingSetup>,
    /// Rises with each new session, so a slow token answer cannot land in a later one.
    generation: u64,
}

struct Open {
    clinic_id: String,
    notice: Option<Notice>,
    /// None for a recovery code session, and after the server refused it.
    password: Option<Secret>,
    token: Option<Token>,
}

struct Token {
    #[allow(dead_code)] // Phase 4 sends it.
    value: Secret,
    expires: Instant,
}

/// A downloaded setup waiting for the user to confirm the recovery code.
struct PendingSetup {
    user: ServerUser,
    token: Token,
    password: Secret,
    password_hash: String,
    recovery_hash: String,
}

impl Token {
    fn new(login: &LoginOk) -> Self {
        // Both times are the server's, so a wrong PC clock cannot stretch the token's life.
        let at = |time: &str| DateTime::parse_from_rfc3339(time).ok();
        let life = at(&login.expires_at)
            .zip(at(&login.server_time))
            .and_then(|(end, now)| (end - now).to_std().ok())
            .unwrap_or_default();
        Self {
            value: login.token.clone(),
            expires: Instant::now() + life.min(Duration::from_secs(86_400)),
        }
    }
}

impl Open {
    fn state(&self) -> SessionState {
        SessionState::Unlocked {
            clinic_id: self.clinic_id.clone(),
            notice: self.notice,
        }
    }
}

impl Session {
    fn start(&mut self, open: Open) -> SessionState {
        self.generation += 1;
        self.pending_setup = None;
        let state = open.state();
        self.open = Some(open);
        state
    }
}

/// Replaces the one local account row.
fn write_user(c: &Connection, user: &ServerUser, password_hash: &str) -> Result<(), CoreError> {
    c.execute("DELETE FROM users", [])?;
    c.execute(
        "INSERT INTO users (id, username, password_hash, clinic_id, updated_at, sync_status) \
         VALUES (?1, ?2, ?3, ?4, ?5, 'synced')",
        params![
            user.id,
            user.username,
            password_hash,
            user.clinic_id,
            user.updated_at
        ],
    )?;
    Ok(())
}

impl ClinicCore {
    pub fn new(db_path: PathBuf, server: Arc<dyn ServerApi>) -> Result<Self, CoreError> {
        Ok(Self {
            db: Mutex::new(open_db(&db_path)?),
            db_path,
            server,
            session: Mutex::default(),
        })
    }

    fn db(&self) -> MutexGuard<'_, Connection> {
        // A panic rolls its transaction back, so the connection stays usable.
        self.db.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn session(&self) -> MutexGuard<'_, Session> {
        self.session.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// The unit this PC is set up for, if it is set up.
    fn stored_clinic(&self) -> Result<Option<String>, CoreError> {
        let db = self.db();
        if meta_get(&db, meta_key::SETUP_COMPLETE)?.is_none() {
            return Ok(None);
        }
        meta_get(&db, meta_key::CLINIC_ID)
    }

    pub fn session_state(&self) -> SessionState {
        if let Some(open) = &self.session().open {
            return open.state();
        }
        match self.stored_clinic() {
            Ok(Some(clinic_id)) => SessionState::Locked { clinic_id },
            Ok(None) => SessionState::SetupRequired,
            Err(error) => SessionState::StartupError {
                path: self.db_path.display().to_string(),
                code: error.code().into(),
            },
        }
    }

    /// Signs in online and downloads every record. Nothing is marked as set up yet.
    pub fn begin_setup(
        &self,
        username: &str,
        password: &str,
        on_progress: &dyn Fn(u64),
    ) -> Result<SetupStarted, CoreError> {
        if self.stored_clinic()?.is_some() {
            return Err(CoreError::Internal);
        }
        self.session().pending_setup = None;
        let login = self
            .server
            .login(username.trim(), password)
            .map_err(|error| match error {
                ServerError::InvalidCredentials => CoreError::InvalidCredentials,
                ServerError::LockedOut => CoreError::LockedOut,
                ServerError::Unreachable => CoreError::ServerUnreachable,
                ServerError::Unauthorized | ServerError::Failed => CoreError::ServerFailed,
            })?;
        let token = Token::new(&login);
        on_progress(0);
        self.download(login.token.expose(), on_progress)
            .map_err(|_| CoreError::DownloadFailed)?;

        let recovery_code = generate_recovery_code()?;
        let normalized = normalize_recovery_code(&recovery_code).ok_or(CoreError::Internal)?;
        let pending = PendingSetup {
            recovery_hash: hash_secret(&normalized)?,
            password_hash: hash_secret(password)?,
            password: Secret::new(password),
            user: login.user,
            token,
        };
        let clinic_id = pending.user.clinic_id.clone();
        self.session().pending_setup = Some(pending);
        Ok(SetupStarted {
            clinic_id,
            recovery_code,
        })
    }

    /// Every run starts at 0: applying a page twice changes nothing.
    fn download(&self, token: &str, on_progress: &dyn Fn(u64)) -> Result<(), CoreError> {
        let (mut since, mut total) = (0, 0);
        loop {
            let page = self
                .server
                .pull(token, since)
                .map_err(|_| CoreError::DownloadFailed)?;
            apply_page(&mut self.db(), &page)?;
            total += page.changes.len() as u64;
            on_progress(total);
            if !page.has_more {
                return Ok(());
            }
            // A cursor that does not move would loop for ever.
            if page.cursor <= since {
                return Err(CoreError::DownloadFailed);
            }
            since = page.cursor;
        }
    }

    pub fn finish_setup(&self) -> Result<SessionState, CoreError> {
        let mut session = self.session();
        let pending = session.pending_setup.as_ref().ok_or(CoreError::Internal)?;
        {
            let mut db = self.db();
            let tx = db.transaction()?;
            write_user(&tx, &pending.user, &pending.password_hash)?;
            meta_set(&tx, meta_key::CLINIC_ID, &pending.user.clinic_id)?;
            meta_set(&tx, meta_key::USERNAME, &pending.user.username)?;
            meta_set(&tx, meta_key::RECOVERY_HASH, &pending.recovery_hash)?;
            meta_set(&tx, meta_key::SETUP_COMPLETE, "1")?;
            meta_delete(&tx, meta_key::PASSWORD_INVALIDATED)?;
            tx.commit()?;
        }
        let pending = session.pending_setup.take().ok_or(CoreError::Internal)?;
        Ok(session.start(Open {
            clinic_id: pending.user.clinic_id,
            notice: None,
            password: Some(pending.password),
            token: Some(pending.token),
        }))
    }

    pub fn login_with_password(&self, _password: &str) -> Result<SessionState, CoreError> {
        Err(CoreError::Internal)
    }

    pub fn login_with_recovery_code(&self, _code: &str) -> Result<SessionState, CoreError> {
        Err(CoreError::Internal)
    }

    pub fn reset_pc(&self, _secret: &str, _confirmation: &str) -> Result<SessionState, CoreError> {
        Err(CoreError::Internal)
    }

    pub fn obtain_token(&self) -> TokenOutcome {
        TokenOutcome::RetryLater
    }

    /// The id, unit and time of a new row. The unit comes from the session, never from the UI.
    pub fn new_row_meta(&self) -> Result<RowMeta, CoreError> {
        let session = self.session();
        let open = session.open.as_ref().ok_or(CoreError::Internal)?;
        Ok(RowMeta {
            id: Uuid::new_v4().to_string(),
            clinic_id: open.clinic_id.clone(),
            updated_at: now_utc(),
        })
    }
}

#[cfg(test)]
#[path = "service_tests.rs"]
mod tests;
