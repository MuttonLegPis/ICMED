//! The page's calls into `ClinicCore`. Log nothing here: arguments are passwords and codes.

use std::{sync::Arc, thread, time::Duration};

use icmed_core::{
    CaseFileQuery, CaseFileRow, ClinicCore, ClinicHeader, CoreError, PatientInput, PatientMatches,
    PatientRecord, SearchResults, SessionState, SetupStarted, SyncStatus, TodayRow, TokenOutcome,
    TrashRow, Untouched, VisitInput, VisitRecord,
};
use serde::Serialize;
use tauri::{AppHandle, Emitter, State, async_runtime::spawn_blocking, ipc::Channel};

use crate::AppState;

/// All the page learns about a failure.
#[derive(Debug, Serialize)]
pub struct CommandError {
    code: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    count: Option<u64>,
}

impl From<CoreError> for CommandError {
    fn from(error: CoreError) -> Self {
        Self {
            code: error.code(),
            count: match error {
                CoreError::PendingChanges(count) => Some(count),
                _ => None,
            },
        }
    }
}

fn core(state: &AppState) -> Result<Arc<ClinicCore>, CommandError> {
    match state {
        AppState::Ready(core) => Ok(core.clone()),
        AppState::Failed { .. } => Err(CoreError::Internal.into()),
    }
}

/// Core calls hash and use the network, so they never run on the main thread.
async fn blocking<T: Send + 'static>(
    core: Arc<ClinicCore>,
    job: impl FnOnce(&ClinicCore) -> Result<T, CoreError> + Send + 'static,
) -> Result<T, CommandError> {
    spawn_blocking(move || job(&core))
        .await
        .map_err(|_| CoreError::Internal)?
        .map_err(Into::into)
}

#[tauri::command]
pub async fn get_session(state: State<'_, AppState>) -> Result<SessionState, CommandError> {
    match state.inner() {
        AppState::Ready(core) => blocking(core.clone(), |core| Ok(core.session_state())).await,
        AppState::Failed { path, code } => Ok(SessionState::StartupError {
            path: path.clone(),
            code: code.clone(),
        }),
    }
}

#[tauri::command]
pub async fn begin_setup(
    username: String,
    password: String,
    on_progress: Channel<u64>,
    state: State<'_, AppState>,
) -> Result<SetupStarted, CommandError> {
    blocking(core(&state)?, move |core| {
        core.begin_setup(&username, &password, &|rows| {
            let _ = on_progress.send(rows);
        })
    })
    .await
}

#[tauri::command]
pub async fn finish_setup(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<SessionState, CommandError> {
    let core = core(&state)?;
    let session = blocking(core.clone(), ClinicCore::finish_setup).await?;
    sync_soon(app, core);
    Ok(session)
}

#[tauri::command]
pub async fn login_with_password(
    password: String,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<SessionState, CommandError> {
    let core = core(&state)?;
    let session = blocking(core.clone(), move |core| {
        core.login_with_password(&password)
    })
    .await?;
    sync_soon(app, core);
    Ok(session)
}

#[tauri::command]
pub async fn login_with_recovery_code(
    code: String,
    state: State<'_, AppState>,
) -> Result<SessionState, CommandError> {
    blocking(core(&state)?, move |core| {
        core.login_with_recovery_code(&code)
    })
    .await
}

#[tauri::command]
pub async fn reset_pc(
    secret: String,
    confirmation: String,
    state: State<'_, AppState>,
) -> Result<SessionState, CommandError> {
    blocking(core(&state)?, move |core| {
        core.reset_pc(&secret, &confirmation)
    })
    .await
}

#[tauri::command]
pub async fn register_patient(
    input: PatientInput,
    state: State<'_, AppState>,
) -> Result<String, CommandError> {
    blocking(core(&state)?, move |core| core.register_patient(&input)).await
}

#[tauri::command]
pub async fn get_patient(
    id: String,
    state: State<'_, AppState>,
) -> Result<PatientRecord, CommandError> {
    blocking(core(&state)?, move |core| core.get_patient(&id)).await
}

#[tauri::command]
pub async fn search_patients(
    text: String,
    state: State<'_, AppState>,
) -> Result<SearchResults, CommandError> {
    blocking(core(&state)?, move |core| core.search_patients(&text)).await
}

#[tauri::command]
pub async fn list_case_files(
    query: CaseFileQuery,
    state: State<'_, AppState>,
) -> Result<Vec<CaseFileRow>, CommandError> {
    blocking(core(&state)?, move |core| core.list_case_files(&query)).await
}

#[tauri::command]
pub async fn find_patient_matches(
    name: String,
    phone: String,
    state: State<'_, AppState>,
) -> Result<PatientMatches, CommandError> {
    blocking(core(&state)?, move |core| {
        core.find_patient_matches(&name, &phone)
    })
    .await
}

#[tauri::command]
pub async fn update_patient(
    id: String,
    input: PatientInput,
    keep_age: bool,
    untouched: Option<Untouched>,
    state: State<'_, AppState>,
) -> Result<(), CommandError> {
    blocking(core(&state)?, move |core| {
        core.edit_patient(&id, &input, keep_age, &untouched.unwrap_or_default())
    })
    .await
}

#[tauri::command]
pub async fn list_visits(
    patient_id: String,
    state: State<'_, AppState>,
) -> Result<Vec<VisitRecord>, CommandError> {
    blocking(core(&state)?, move |core| core.list_visits(&patient_id)).await
}

#[tauri::command]
pub async fn list_todays_visits(
    unit: Option<String>,
    state: State<'_, AppState>,
) -> Result<Vec<TodayRow>, CommandError> {
    blocking(core(&state)?, move |core| {
        core.list_todays_visits(unit.as_deref())
    })
    .await
}

#[tauri::command]
pub async fn save_visit(
    input: VisitInput,
    state: State<'_, AppState>,
) -> Result<VisitRecord, CommandError> {
    blocking(core(&state)?, move |core| core.save_visit(&input)).await
}

#[tauri::command]
pub async fn delete_visit(id: String, state: State<'_, AppState>) -> Result<(), CommandError> {
    blocking(core(&state)?, move |core| core.delete_visit(&id)).await
}

#[tauri::command]
pub async fn delete_case_file(
    patient_id: String,
    state: State<'_, AppState>,
) -> Result<(), CommandError> {
    blocking(core(&state)?, move |core| {
        core.delete_case_file(&patient_id)
    })
    .await
}

#[tauri::command]
pub async fn get_clinic_header(state: State<'_, AppState>) -> Result<ClinicHeader, CommandError> {
    blocking(core(&state)?, ClinicCore::clinic_header).await
}

#[tauri::command]
pub async fn save_clinic_header(
    header: ClinicHeader,
    state: State<'_, AppState>,
) -> Result<ClinicHeader, CommandError> {
    blocking(core(&state)?, move |core| core.save_clinic_header(&header)).await
}

#[tauri::command]
pub async fn restore(group_id: String, state: State<'_, AppState>) -> Result<(), CommandError> {
    blocking(core(&state)?, move |core| core.restore(&group_id)).await
}

#[tauri::command]
pub async fn list_trash(state: State<'_, AppState>) -> Result<Vec<TrashRow>, CommandError> {
    blocking(core(&state)?, ClinicCore::list_trash).await
}

#[tauri::command]
pub async fn get_sync_status(state: State<'_, AppState>) -> Result<SyncStatus, CommandError> {
    blocking(core(&state)?, ClinicCore::sync_status).await
}

/// Cycles take turns, so the answer comes after the cycle this call asked for.
#[tauri::command]
pub async fn sync_now(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<SyncStatus, CommandError> {
    blocking(core(&state)?, move |core| {
        core.retry_refused();
        cycle(&app, core);
        core.sync_status()
    })
    .await
}

#[tauri::command]
pub fn close_app(app: AppHandle) {
    app.exit(0);
}

/// Runs one sync cycle. A refused password changes the session, so the page is told.
fn cycle(app: &AppHandle, core: &ClinicCore) {
    if core.sync_once() == TokenOutcome::PasswordRejected {
        let _ = app.emit("session-changed", core.session_state());
    }
}

/// Backs up when due and syncs, every 30 s until the app ends. A locked app's cycle contacts nobody.
pub fn start_sync(app: AppHandle, core: Arc<ClinicCore>) {
    thread::spawn(move || {
        loop {
            // Needs no login. Writes only when today has no backup or the last one failed.
            core.backup_if_due();
            cycle(&app, &core);
            thread::sleep(Duration::from_secs(30));
        }
    });
}

/// One cycle now, on its own thread, so login and setup never wait for the network.
fn sync_soon(app: AppHandle, core: Arc<ClinicCore>) {
    thread::spawn(move || cycle(&app, &core));
}
