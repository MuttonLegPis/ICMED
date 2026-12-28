---
phase: 01-foundation-and-unit-login
plan: 08
subsystem: desktop
tags: [tauri, commands, ipc, vue, rust, wrangler, smoke-test, windows, nsis]

requires:
  - phase: 01-05
    provides: "startLocalWorker and the /auth/login, /sync/pull and /sync/push endpoints"
  - phase: 01-06
    provides: "ClinicCore and HttpServerApi"
  - phase: 01-07
    provides: "Setup, Login, Home, Reset and start-up error screens"
  - phase: 01-11
    provides: "Tauri shell, development identifier and app-smoke.mjs"
provides:
  - "Seven Tauri commands over ClinicCore and the session-changed event"
  - "DesktopSqliteAdapter"
  - "Build variable ICMED_API_URL"
  - "scripts/core-integration.mjs and an app smoke test that sets up and logs in through the window"
  - "docs/windows-checklist.md"
affects: [01-09, 01-10, phase-2, phase-4]

actuals:
  tokens: 32000
  basis: touched  # chars/4 over the diff, the files read for the tasks and the check output
  tasks: 3
  commits: 4
commits: 4
plan_head_before: adfd54f2ce8db7714bc7b8abdbb01e468db47834
plan_head_after: 80170e190c7a3207f12e4b37c4b1c954cfd6cb6b

tech-stack:
  added: []
  patterns:
    - "Commands that touch the core are async and use spawn_blocking; errors carry code and count only"
    - "seedLocalLogin in scripts/account.mjs gives a local test database its login"

key-files:
  created: [crates/core/tests/worker_integration.rs, scripts/core-integration.mjs, src/adapters/desktop.test.ts, docs/windows-checklist.md]
  modified: [src-tauri/build.rs, src-tauri/src/lib.rs, src-tauri/src/commands.rs, src/adapters/desktop.ts, src/adapters/DataAdapter.ts, src/adapters/adapters.test.ts, scripts/app-smoke.mjs, scripts/account.mjs]

key-decisions:
  - "A release build takes the server address from ICMED_API_URL or src-tauri/api-url.txt and needs https; a debug build uses http://127.0.0.1:8787 unless ICMED_API_URL is set"
  - "The desktop adapter drops progress messages that arrive after the setup answer, so the recovery code screen cannot be replaced"
  - "The background token thread starts only after a password login and retries every 60 s"

requirements-completed: [REQ-project-scaffold, REQ-unit-login]

coverage:
  - id: D1
    description: "Rust setup downloads exactly what the real Worker holds, including nulls and a tombstone"
    requirement: REQ-unit-login
    verification:
      - kind: integration
        ref: "node scripts/core-integration.mjs"
        status: pass
    human_judgment: false
  - id: D2
    description: "Desktop adapter command names, arguments, progress, errors and session events"
    requirement: REQ-project-scaffold
    verification:
      - kind: unit
        ref: "npm test -- adapters"
        status: pass
    human_judgment: false
  - id: D3
    description: "In the real window: setup, a second start exits, then offline login with a wrong and a right password"
    requirement: REQ-unit-login
    verification:
      - kind: e2e
        ref: "npm run app:build && node scripts/app-smoke.mjs"
        status: pass
    human_judgment: false
  - id: D4
    description: "A release build without an https server address fails"
    requirement: REQ-project-scaffold
    verification:
      - kind: other
        ref: "cargo check -p icmed --release, with no address and with ICMED_API_URL=http://example.com"
        status: pass
    human_judgment: false
  - id: D5
    description: "A second start brings the first window to the front"
    verification: []
    human_judgment: true
    rationale: "The smoke test checks that the second process exits, not window focus. Checklist step 8"
  - id: D6
    description: "Background token fetch, its retry and the password-changed notice in the running app"
    requirement: REQ-unit-login
    verification: []
    human_judgment: true
    rationale: "obtain_token is unit tested in the core; the thread and event in commands.rs have no test. Checklist step 7"
  - id: D7
    description: "Windows installer recipe and Windows 11 checklist"
    requirement: REQ-project-scaffold
    verification:
      - kind: other
        ref: "grep -c '^- \\[ \\]' docs/windows-checklist.md (28)"
        status: pass
    human_judgment: true
    rationale: "No installer was built; plan 01-10 follows the document on Windows 11"

duration: 9min
completed: 2026-12-28
status: complete
---

# Phase 1 Plan 08: Desktop Wiring Summary

**The desktop screens now run on the Rust core and clinic.db through seven Tauri commands; setup and offline login pass in the real window against a local Worker**

## Performance

- **Duration:** about 9 min
- **Completed:** 2026-12-28T06:28:40Z
- **Tasks:** 3 of 3
- **Files:** 4 created, 8 modified

## Accomplishments

- Commands for session, setup, both logins, reset and close, with core work off the main thread
- The Rust client agrees with the real Worker code on every synced column
- `DesktopSqliteAdapter` is complete, and the smoke test drives setup and offline login in the window
- A second start exits; the server address is built in and a release build refuses a missing or plain-http one
- Installer recipe and checklist for Windows 11

## Task Commits

1. **Task 1: Tauri commands and the Worker integration test** - `9b17698` (feat)
2. **Task 2: DesktopSqliteAdapter, proven in the window** - `8bacc80` (test), `44ccacb` (feat)
3. **Task 3: Windows recipe and checklist** - `80170e1` (docs)

## RED Evidence (Task 2)

| Target test | Expected | Actual | semanticAssessment |
|-------------|----------|--------|--------------------|
| `each method calls its command with camelCase arguments` | the seven commands invoked with their arguments | `AdapterError internal` | the target ran and failed because the stubbed methods reject instead of calling their commands |

`RED_EVIDENCE_OK`, record in `.gsd/tdd-evidence/01-08/`. The first record, from a run of the whole file, was rejected as malformed TAP (multi-line diffs). The test commit `8bacc80` was made before the accepted record; no production code was edited before it.

## Verification

- `npm run verify`: exit 0 (81 UI tests, 82 Worker tests, 55 core tests, clippy with `-D warnings`)
- `node scripts/core-integration.mjs`: 1 passed; its port refuses connections afterwards and its temporary folder is gone
- `npm run app:build && node scripts/app-smoke.mjs`: last line `app smoke passed`; no `icmed.exe` or Worker left running
- `grep -rl preview-only dist`: exit 1
- Command names in `desktop.ts` and `generate_handler!` are the same seven
- `%LOCALAPPDATA%\com.icmed.clinic` did not exist before or after

## Decisions Made

See `key-decisions` above.

## Deviations from Plan

**1. [Rule 1 - Bug] A late progress message could hide the recovery code**
- **Found during:** Task 2
- **Issue:** channel messages can arrive after the command's answer, and `SetupView` returns to "Downloading records" on each one.
- **Fix:** the adapter ignores messages after the answer. **Test:** `desktop.test.ts`. **Commit:** `44ccacb`

**2. Small changes outside the file list**
- `ADAPTER_ERROR_CODES` in `DataAdapter.ts`, so an unknown code becomes `internal`
- `seedLocalLogin` in `scripts/account.mjs`, shared by the two scripts
- A stale `closeApp` rejection removed from `adapters.test.ts`
- `src-tauri/src/main.rs` and the capability file needed no change

**Total deviations:** 1 auto-fixed bug. No new dependency.

## Issues Encountered

None open.

## Known Stubs

None. The `setup_required` stub is gone and its `.planning/WINDOWS.md` entry is closed.

## User Setup Required

None.

## Next Phase Readiness

- Plan 01-09 must write `src-tauri/api-url.txt`; until then a release build fails on purpose. No address was invented.
- The checklist's password reset command is the PowerShell one from plan 01-09; `docs/cloudflare-setup.md` does not contain it yet.
- Not built: the NSIS installer and a full release build (plan 01-10).
- `tauri dev --release`, or a `cargo run --release` without the Tauri CLI, is a release build for the address but a development run for the data folder. Once `api-url.txt` exists it would talk to production. Keep development runs on the debug profile.

## Self-Check: PASSED

The four created files exist, the four task commits are on HEAD, and the coverage block classifies with no errors.
