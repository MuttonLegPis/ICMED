// No console window in the installed app.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    icmed::run()
}
