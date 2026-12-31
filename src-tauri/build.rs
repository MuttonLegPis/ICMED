use std::{env, fs};

fn main() {
    set_api_url();
    tauri_build::build()
}

/// The server address is built into the app (D-05). A debug build never reads api-url.txt, so a
/// development run cannot reach patient records by accident.
fn set_api_url() {
    println!("cargo:rerun-if-env-changed=ICMED_API_URL");
    let release = env::var("PROFILE").is_ok_and(|profile| profile == "release");
    let url = env::var("ICMED_API_URL").unwrap_or_else(|_| {
        if !release {
            return "http://127.0.0.1:8787".into();
        }
        println!("cargo:rerun-if-changed=api-url.txt");
        fs::read_to_string("api-url.txt").unwrap_or_default()
    });
    let url = url.trim();
    assert!(
        !release || url.starts_with("https://"),
        "A release build needs an https server address in ICMED_API_URL or src-tauri/api-url.txt."
    );
    // So an ICMED_API_URL left in the shell cannot change an installer's server unseen.
    if release {
        println!("cargo:warning=this release build talks to {url}");
    }
    println!("cargo:rustc-env=ICMED_API_URL={url}");
}
