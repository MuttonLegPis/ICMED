//! Login on this PC: setup, sessions and row tags.

use std::{
    fs, io,
    path::{Path, PathBuf},
    sync::{Arc, Mutex, MutexGuard, PoisonError, atomic::AtomicBool},
    thread,
    time::{Duration, Instant},
};

use chrono::{DateTime, Utc};
use rusqlite::{Connection, params};
use serde::Serialize;
use uuid::Uuid;

use crate::{
    CoreError, LoginOk, Notice, Secret, ServerApi, ServerError, ServerUser, SessionState,
    auth::credentials::{
        generate_recovery_code, hash_secret, normalize_recovery_code, verify_secret,
    },
    db::{count_pending, meta_delete, meta_get, meta_key, meta_set, open_db},
    sync::{SyncMemory, apply_page},
    time::now_utc,
};

/// A token with less than this left is fetched again.
const TOKEN_MARGIN: Duration = Duration::from_secs(5 * 60);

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
    RetryLater(ServerError),
    NotApplicable,
}

/// Every method blocks. Call them off the UI thread and outside an async runtime.
pub struct ClinicCore {
    pub(crate) db_path: PathBuf,
    pub(crate) server: Arc<dyn ServerApi>,
    // Lock order: cycle, then session, then db, then sync. Only cycle is held during a network
    // call, and neither session nor db during an Argon2 hash.
    cycle: Mutex<()>,
    db: Mutex<Connection>,
    session: Mutex<Session>,
    sync: Mutex<SyncMemory>,
    /// India's date of the last backup attempt of this run.
    pub(crate) backup_day: Mutex<String>,
    /// Whether that attempt failed.
    pub(crate) backup_failed: AtomicBool,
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

/// What this PC stored at setup.
struct Account {
    clinic_id: String,
    username: String,
    password_hash: String,
    recovery_hash: String,
    password_invalidated: bool,
}

impl Account {
    fn opens_with_code(&self, typed: &str) -> bool {
        normalize_recovery_code(typed).is_some_and(|code| verify_secret(&code, &self.recovery_hash))
    }
}

/// Antivirus software may hold a file for a moment.
pub(crate) fn rename_patiently(from: &Path, to: &Path) -> io::Result<()> {
    let deadline = Instant::now() + Duration::from_secs(2);
    loop {
        match fs::rename(from, to) {
            Err(_) if Instant::now() < deadline => thread::sleep(Duration::from_millis(100)),
            result => return result,
        }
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
            cycle: Mutex::default(),
            session: Mutex::default(),
            sync: Mutex::default(),
            backup_day: Mutex::default(),
            backup_failed: AtomicBool::default(),
        })
    }

    pub(crate) fn db(&self) -> MutexGuard<'_, Connection> {
        // A panic rolls its transaction back, so the connection stays usable.
        self.db.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// Held for a whole sync cycle, so only one runs at a time.
    pub(crate) fn lock_cycle(&self) -> MutexGuard<'_, ()> {
        self.cycle.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// The server token of the open session, if it has one.
    pub(crate) fn token(&self) -> Option<Secret> {
        let session = self.session();
        let token = session.open.as_ref()?.token.as_ref()?;
        Some(token.value.clone())
    }

    /// Drops the token the server refused, but not a newer one fetched meanwhile.
    pub(crate) fn forget_token(&self, refused: &Secret) {
        if let Some(open) = &mut self.session().open {
            open.token
                .take_if(|token| token.value.expose() == refused.expose());
        }
    }

    pub(crate) fn sync_memory(&self) -> MutexGuard<'_, SyncMemory> {
        self.sync.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// Whether the open session can sync. Fails on a locked app.
    pub(crate) fn has_password(&self) -> Result<bool, CoreError> {
        let session = self.session();
        let open = session.open.as_ref().ok_or(CoreError::Internal)?;
        Ok(open.password.is_some())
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
                ServerError::Unauthorized | ServerError::Failed | ServerError::Refused => {
                    CoreError::ServerFailed
                }
            })?;
        let token = Token::new(&login);
        on_progress(0);
        let mut total = 0;
        self.download(login.token.expose(), 0, |rows| {
            total += rows;
            on_progress(total);
        })?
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

    /// Stores every page after `since` and reports the rows of each. The outer error is this
    /// PC's, the inner one the server's. Applying a page twice changes nothing.
    pub(crate) fn download(
        &self,
        token: &str,
        mut since: i64,
        mut on_page: impl FnMut(u64),
    ) -> Result<Result<(), ServerError>, CoreError> {
        loop {
            let sent = Utc::now();
            let page = match self.server.pull(token, since) {
                Ok(page) => page,
                Err(error) => return Ok(Err(error)),
            };
            self.note_clock(sent, &page.server_time);
            apply_page(&mut self.db(), &page)?;
            on_page(page.changes.len() as u64);
            if !page.has_more {
                return Ok(Ok(()));
            }
            // A cursor that does not move would loop for ever.
            if page.cursor <= since {
                return Ok(Err(ServerError::Failed));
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

    fn account(&self) -> Result<Account, CoreError> {
        let clinic_id = self.stored_clinic()?.ok_or(CoreError::Internal)?;
        let db = self.db();
        let meta = |key| meta_get(&db, key)?.ok_or(CoreError::Internal);
        Ok(Account {
            clinic_id,
            username: meta(meta_key::USERNAME)?,
            password_hash: db.query_row("SELECT password_hash FROM users", [], |r| r.get(0))?,
            recovery_hash: meta(meta_key::RECOVERY_HASH)?,
            password_invalidated: meta_get(&db, meta_key::PASSWORD_INVALIDATED)?.is_some(),
        })
    }

    /// Checks this PC's own hash first, so the right password never waits for the server. The
    /// server is asked only when that fails, which is how a changed password arrives (D-06).
    pub fn login_with_password(&self, password: &str) -> Result<SessionState, CoreError> {
        let account = self.account()?;
        if !account.password_invalidated && verify_secret(password, &account.password_hash) {
            return Ok(self.session().start(Open {
                clinic_id: account.clinic_id,
                notice: None,
                password: Some(Secret::new(password)),
                token: None,
            }));
        }
        // A session is open behind the password dialog, not behind the login screen.
        let dialog = self.session().open.is_some();
        let login =
            self.server
                .login(&account.username, password)
                .map_err(|error| match error {
                    ServerError::InvalidCredentials => CoreError::WrongPassword,
                    // The lock does not stop the local check, so waiting is not needed.
                    ServerError::LockedOut if !account.password_invalidated => {
                        CoreError::WrongPassword
                    }
                    ServerError::LockedOut => CoreError::LockedOut,
                    // The server's fault, not this PC's connection (D-10). At the login screen
                    // with a good local hash, retyping the password opens without the server.
                    _ if (dialog || account.password_invalidated)
                        && self.server.internet_works() =>
                    {
                        CoreError::ServerFailed
                    }
                    _ if account.password_invalidated => CoreError::PasswordChangedOffline,
                    _ => CoreError::WrongPasswordOffline,
                })?;
        // D-03: this PC stays on its unit.
        if login.user.clinic_id != account.clinic_id {
            return Err(CoreError::ServerFailed);
        }
        let token = Token::new(&login);
        let password_hash = hash_secret(password)?;
        {
            let mut db = self.db();
            let tx = db.transaction()?;
            write_user(&tx, &login.user, &password_hash)?;
            meta_delete(&tx, meta_key::PASSWORD_INVALIDATED)?;
            tx.commit()?;
        }
        Ok(self.session().start(Open {
            clinic_id: account.clinic_id,
            notice: None,
            password: Some(Secret::new(password)),
            token: Some(token),
        }))
    }

    /// Opens one session without the password, and changes nothing that is stored (D-08).
    pub fn login_with_recovery_code(&self, code: &str) -> Result<SessionState, CoreError> {
        let account = self.account()?;
        if !account.opens_with_code(code) {
            return Err(CoreError::WrongRecoveryCode);
        }
        Ok(self.session().start(Open {
            clinic_id: account.clinic_id,
            notice: Some(Notice::RecoverySession),
            password: None,
            token: None,
        }))
    }

    /// Makes sure the session holds a server token. Login never waits for this.
    pub fn obtain_token(&self) -> TokenOutcome {
        let (generation, password) = {
            let session = self.session();
            let Some(open) = &session.open else {
                return TokenOutcome::NotApplicable;
            };
            let fresh = |token: &Token| {
                token.expires.saturating_duration_since(Instant::now()) > TOKEN_MARGIN
            };
            if open.token.as_ref().is_some_and(fresh) {
                return TokenOutcome::Ready;
            }
            let Some(password) = open.password.clone() else {
                return TokenOutcome::NotApplicable;
            };
            (session.generation, password)
        };
        let Ok(account) = self.account() else {
            return TokenOutcome::RetryLater(ServerError::Failed);
        };
        let answer = self.server.login(&account.username, password.expose());

        let mut session = self.session();
        if session.generation != generation {
            return TokenOutcome::NotApplicable;
        }
        let Some(open) = &mut session.open else {
            return TokenOutcome::NotApplicable;
        };
        match answer {
            Ok(login) if login.user.clinic_id == open.clinic_id => {
                open.token = Some(Token::new(&login));
                TokenOutcome::Ready
            }
            // Only a definite refusal. A timeout or a server fault invalidates nothing.
            Err(ServerError::InvalidCredentials) => {
                // If this write fails, the next start's token attempt is refused and writes it.
                let _ = meta_set(&self.db(), meta_key::PASSWORD_INVALIDATED, "1");
                open.notice = Some(Notice::PasswordChanged);
                open.password = None;
                open.token = None;
                TokenOutcome::PasswordRejected
            }
            // The other unit's account.
            Ok(_) => TokenOutcome::RetryLater(ServerError::Failed),
            Err(error) => TokenOutcome::RetryLater(error),
        }
    }

    /// Returns the PC to first-time setup (D-03). Never contacts the server.
    pub fn reset_pc(&self, secret: &str, confirmation: &str) -> Result<SessionState, CoreError> {
        if confirmation != "RESET" {
            return Err(CoreError::WrongConfirmation);
        }
        let account = self.account()?;
        let by_password =
            !account.password_invalidated && verify_secret(secret, &account.password_hash);
        if !by_password && !account.opens_with_code(secret) {
            return Err(CoreError::WrongSecret);
        }
        {
            let mut db = self.db();
            let pending = count_pending(&db)?;
            if pending > 0 {
                return Err(CoreError::PendingChanges(pending));
            }
            self.replace_database(&mut db, open_db)?;
        }
        let mut session = self.session();
        *session = Session {
            generation: session.generation + 1,
            ..Session::default()
        };
        Ok(SessionState::SetupRequired)
    }

    /// Renames the records file aside, never deleting it, and opens an empty one. On failure
    /// the old file stays in use.
    fn replace_database(
        &self,
        db: &mut Connection,
        // `open_db`, but for the test of a new file that does not open.
        open_new: impl FnOnce(&Path) -> Result<Connection, CoreError>,
    ) -> Result<(), CoreError> {
        let name = format!("clinic-reset-{}.db", Utc::now().format("%Y%m%dT%H%M%SZ"));
        let kept = self.db_path.with_file_name(name);
        // A rename would replace an existing file.
        if kept.exists() {
            return Err(CoreError::Internal);
        }
        // Everything must be in the one file that is renamed.
        let busy: i64 = db.query_row("PRAGMA wal_checkpoint(TRUNCATE)", [], |r| r.get(0))?;
        if busy != 0 {
            return Err(CoreError::Internal);
        }
        // Windows cannot rename an open file.
        let open = std::mem::replace(db, Connection::open_in_memory()?);
        if let Err((open, error)) = open.close() {
            *db = open;
            return Err(error.into());
        }
        if rename_patiently(&self.db_path, &kept).is_err() {
            *db = open_db(&self.db_path)?;
            return Err(CoreError::Internal);
        }
        match open_new(&self.db_path) {
            Ok(new) => {
                *db = new;
                Ok(())
            }
            Err(error) => {
                // A log left by the failed new file must not be applied to the old one.
                let _ = fs::remove_file(self.db_path.with_extension("db-wal"));
                fs::rename(&kept, &self.db_path).map_err(|_| CoreError::Internal)?;
                *db = open_db(&self.db_path)?;
                Err(error)
            }
        }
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
pub(crate) mod tests;
