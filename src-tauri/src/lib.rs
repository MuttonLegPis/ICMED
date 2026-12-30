mod commands;

use std::{path::Path, sync::Arc};

use icmed_core::{ClinicCore, CoreError, HttpServerApi};
use tauri::Manager;

enum AppState {
    Ready(Arc<ClinicCore>),
    Failed { path: String, code: String },
}

/// Called from `setup`, not from a command: the HTTP client must not be built on an async thread.
fn open_core(path: &Path) -> Result<ClinicCore, CoreError> {
    let server = HttpServerApi::new(env!("ICMED_API_URL"))?;
    ClinicCore::new(path.to_path_buf(), Arc::new(server))
}

pub fn run() {
    let mut context = tauri::generate_context!();
    // Development runs get their own data folder, WebView2 folder and single-instance lock,
    // so they can never touch the installed app's records.
    if cfg!(debug_assertions) || tauri::is_dev() {
        // ICMED_DEV_COPY=2 starts a second copy with its own records, as on another PC.
        let dev = match std::env::var("ICMED_DEV_COPY").as_deref() {
            Ok("2") => "com.icmed.clinic.dev2",
            _ => "com.icmed.clinic.dev",
        };
        context.config_mut().identifier = dev.into();
    }
    tauri::Builder::default()
        // First, so a second start does nothing else.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .setup(|app| {
            let path = app.path().app_local_data_dir()?.join("clinic.db");
            // A failure still opens the window, so the page can show it.
            app.manage(match open_core(&path) {
                Ok(core) => {
                    let core = Arc::new(core);
                    commands::start_sync(app.handle().clone(), core.clone());
                    AppState::Ready(core)
                }
                Err(error) => AppState::Failed {
                    path: path.display().to_string(),
                    code: error.code().into(),
                },
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_session,
            commands::begin_setup,
            commands::finish_setup,
            commands::login_with_password,
            commands::login_with_recovery_code,
            commands::reset_pc,
            commands::register_patient,
            commands::get_patient,
            commands::search_patients,
            commands::list_case_files,
            commands::find_patient_matches,
            commands::update_patient,
            commands::list_visits,
            commands::list_todays_visits,
            commands::save_visit,
            commands::delete_visit,
            commands::delete_case_file,
            commands::restore,
            commands::list_trash,
            commands::get_clinic_header,
            commands::save_clinic_header,
            commands::get_sync_status,
            commands::sync_now,
            commands::close_app
        ])
        .build(context)
        .expect("error while running icmed")
        // However the app is closed, after the page's last save and send.
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event
                && let Some(AppState::Ready(core)) = app.try_state::<AppState>().as_deref()
            {
                core.backup();
            }
        });
}
