use icmed_core::SessionState;
use tauri::State;

use crate::AppState;

#[tauri::command]
pub fn get_session(state: State<'_, AppState>) -> SessionState {
    match state.inner() {
        // No account is stored yet; plan 01-06 adds the locked and unlocked answers.
        AppState::Ready(_) => SessionState::SetupRequired,
        AppState::Failed { path, code } => SessionState::StartupError {
            path: path.clone(),
            code: code.clone(),
        },
    }
}
