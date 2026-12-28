mod commands;

use std::sync::Mutex;

use icmed_core::{Connection, open_db};
use tauri::Manager;

enum AppState {
    // Nothing queries the connection until plan 01-08.
    Ready(#[allow(dead_code)] Mutex<Connection>),
    Failed { path: String, code: String },
}

pub fn run() {
    let mut context = tauri::generate_context!();
    // Development runs get their own data folder, WebView2 folder and single-instance lock,
    // so they can never touch the installed app's records.
    if cfg!(debug_assertions) || tauri::is_dev() {
        context.config_mut().identifier = "com.icmed.clinic.dev".into();
    }
    tauri::Builder::default()
        .setup(|app| {
            let path = app.path().app_local_data_dir()?.join("clinic.db");
            // A failure still opens the window, so the page can show it.
            app.manage(match open_db(&path) {
                Ok(conn) => AppState::Ready(Mutex::new(conn)),
                Err(error) => AppState::Failed {
                    path: path.display().to_string(),
                    code: error.code().into(),
                },
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![commands::get_session])
        .run(context)
        .expect("error while running icmed");
}
