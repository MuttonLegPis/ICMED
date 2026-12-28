pub fn run() {
    let mut context = tauri::generate_context!();
    // Development runs get their own data folder, WebView2 folder and single-instance lock,
    // so they can never touch the installed app's records.
    if cfg!(debug_assertions) || tauri::is_dev() {
        context.config_mut().identifier = "com.icmed.clinic.dev".into();
    }
    tauri::Builder::default()
        .run(context)
        .expect("error while running icmed");
}
