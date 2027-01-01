---
phase: 01-foundation-and-unit-login
plan: 11
subsystem: desktop
tags: [rust, tauri, rusqlite, sqlite, wal, webview2, windows, smoke-test]

requires:
  - phase: 01-01
    provides: "Vue package, getSession() in src/adapters/desktop.ts and the approved crate list"
provides:
  - "Cargo workspace: icmed-core (crates/core, no Tauri) and the icmed shell (src-tauri)"
  - "open_db (WAL, synchronous FULL), CoreError with stable codes, SessionState"
  - "Tauri command get_session, and development runs on identifier com.icmed.clinic.dev"
  - "scripts/dev-env.sh and scripts/app-smoke.mjs"
affects: [01-03, 01-06, 01-08]

actuals:
  tokens: 8600
  basis: touched  # chars/4; Cargo.lock and the icon binaries are left out
  tasks: 3
  commits: 2
commits: 2
plan_head_before: b577ce3b89b77ca9cf5e840a01ffd19e64f951ab
plan_head_after: ad49d821739a08c5e0d3ea504527d22a3a9f64d0

tech-stack:
  added: [rustup 1.29.3, rustc 1.101.0 (x86_64-pc-windows-msvc), tauri 2.13.1, tauri-build 2.8.1, tauri-plugin-single-instance 2.5.5, rusqlite 0.43.0 (bundled SQLite), rusqlite_migration 2.9.0, argon2 0.6.0, reqwest 0.13.5 (native-tls)]
  patterns:
    - "Every cargo command starts with `source scripts/dev-env.sh &&`"
    - "The shell takes database types from icmed-core (icmed_core::Connection), not from rusqlite"
    - "Window checks drive the real app over the WebView2 debugging port"

key-files:
  created: [Cargo.toml, Cargo.lock, crates/core/Cargo.toml, crates/core/src/lib.rs, crates/core/src/error.rs, crates/core/src/db.rs, crates/core/src/session.rs, src-tauri/Cargo.toml, src-tauri/tauri.conf.json, src-tauri/capabilities/default.json, src-tauri/src/lib.rs, src-tauri/src/commands.rs, scripts/dev-env.sh, scripts/app-smoke.mjs]
  modified: []

key-decisions:
  - "Direct crates with a full approved version are pinned with =; the rest follow the approved minor or major and are held by Cargo.lock"
  - "Development runs are chosen in code (debug_assertions or tauri::is_dev), so no launch method can reach the installed app's data"

requirements-completed: [REQ-project-scaffold]

coverage:
  - id: D1
    description: "Rust 1.101.0 with the MSVC toolchain, clippy and rustfmt, installed after the user's approval"
    requirement: REQ-project-scaffold
    verification:
      - kind: other
        ref: "rustc -vV (host x86_64-pc-windows-msvc, release 1.101.0)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The workspace compiles, is clippy clean, and the core crate does not depend on Tauri"
    requirement: REQ-project-scaffold
    verification:
      - kind: unit
        ref: "npm run verify; crates/core unit tests (4)"
        status: pass
      - kind: other
        ref: "cargo tree -p icmed-core (no tauri package)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The real app window shows the state read through Rust from a clinic.db in WAL mode"
    requirement: REQ-project-scaffold
    verification:
      - kind: e2e
        ref: "npm run app:build && node scripts/app-smoke.mjs"
        status: pass
    human_judgment: false
  - id: D4
    description: "A development run uses com.icmed.clinic.dev and leaves com.icmed.clinic alone"
    requirement: REQ-project-scaffold
    verification:
      - kind: other
        ref: "%LOCALAPPDATA%\\com.icmed.clinic absent before and after the smoke run"
        status: pass
    human_judgment: false
  - id: D5
    description: "A damaged clinic.db is left unchanged and the window still opens with the startup error"
    requirement: REQ-project-scaffold
    verification:
      - kind: unit
        ref: "crates/core/src/db.rs#rejects_a_text_file_and_leaves_it_alone"
        status: pass
      - kind: manual_procedural
        ref: "one-off variant of app-smoke.mjs with a text file as clinic.db (not committed)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Window size, white background and the teal icon look right"
    verification: []
    human_judgment: true
    rationale: "The window was read as text over the debugging port; nobody looked at it or at the icon"

duration: 14min
completed: 2026-12-28
status: complete
---

# Phase 1 Plan 11: Desktop Tracer Summary

**Rust workspace with a Tauri-free core and a Tauri shell; a real Windows window shows the session state that Rust read from a WAL-mode clinic.db**

## Performance

- **Duration:** about 14 min (tasks 2 and 3, this continuation run)
- **Started:** about 2026-12-28T05:40Z
- **Completed:** 2026-12-28T05:54Z
- **Tasks:** 3 of 3
- **Files:** 21 created

## Install Approval (Task 1)

On 2026-12-28 the user replied "approved" to `winget install --id Rustlang.Rustup`. vswhere reports the C++ tools at `C:\Program Files (x86)\Microsoft Visual Studio\18\BuildTools`. Task 1 changed no files, so it has no commit.

The approval covered that install only. winget verified the installer hash, and nothing else was installed or needed administrator rights. rustup came with the stable MSVC toolchain, clippy and rustfmt already in place.

## Accomplishments

- Rust installed and the two-crate workspace created
- Database opening, the `get_session` command and the page connected end to end
- A smoke check that drives the real window

## Task Commits

1. **Task 1: User approves installing Rust on this PC** - no commit (no files)
2. **Task 2: Workspace, core crate and Tauri shell** - `343ac91` (feat)
3. **Task 3: The window shows the session state from clinic.db** - `ad49d82` (feat)

## Verification

- `npm run verify`: exit 0 (35 UI tests, 40 script and Worker tests, 4 core tests, clippy with `-D warnings`)
- `npm run app:build && node scripts/app-smoke.mjs`: last line `app smoke passed`; no `icmed.exe` left running
- `⚡` Tracer: automated check only, per `human_verify_mode: end-of-phase`
- `link: extra operand` never appeared, so `dev-env.sh` sets no linker variable
- Not built: the NSIS installer, so the release identifier `com.icmed.clinic` has not been run

## Decisions Made

See `key-decisions` above.

## Deviations from Plan

None that change scope. Small additions:

- A serialization test for `SessionState`, and a test that nested data folders are created
- `icmed_core` re-exports `Connection`, so the shell needs no rusqlite dependency
- The Tauri CLI added `features = []` to two lines of `src-tauri/Cargo.toml` on build; kept so builds leave the tree clean

## Issues Encountered

- Cargo 1.101 warns about declared but unused crates. The plan declares them now for later plans, so the warnings stay until those plans use them.

## Known Stubs

| File | Stub | Resolved by |
|------|------|-------------|
| `src-tauri/src/commands.rs` | an opened database always answers `setup_required` | plan 01-06 (planned) |
| `src-tauri/src/lib.rs` | the connection is held but not queried; the single-instance plugin is declared but not registered | plan 01-08 (planned) |

## User Setup Required

None.

## Next Phase Readiness

- Plan 01-08 registers the single-instance plugin. From then on a development app left open will make `app-smoke.mjs` fail.
- A plain `cargo build` or `cargo run` loads the Vite dev server. Use `npm run app:build` for a build that runs on its own.
- Open terminals need restarting before `cargo` is on their PATH.

## Self-Check: PASSED

Key files exist, commits `343ac91` and `ad49d82` are on HEAD, and the coverage block classifies with no errors.
