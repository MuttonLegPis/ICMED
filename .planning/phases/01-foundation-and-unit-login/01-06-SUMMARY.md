---
phase: 01-foundation-and-unit-login
plan: 06
subsystem: auth
tags: [rust, reqwest, argon2, rusqlite, offline-login, recovery-code, session, reset]

requires:
  - phase: 01-03
    provides: "open_db, app_meta, count_pending, hash_secret, recovery codes, apply_page"
  - phase: 01-05
    provides: "POST /auth/login and GET /sync/pull contracts"
provides:
  - "ClinicCore: setup, offline login, password change pickup, recovery code, token, reset and row tags"
  - "ServerApi trait and HttpServerApi"
  - "SessionState kinds locked and unlocked with Notice"
affects: [01-08, 01-10, phase-2, phase-3, phase-4]

actuals:
  tokens: 31000
  basis: touched  # chars/4 over the diff, the files read for the tasks and the test output
  tasks: 3
  commits: 6
commits: 6
plan_head_before: 3b88564beddcd5216581c2f388c9ce87aa10c7b7
plan_head_after: 3bf296c421d505a3a57f2af556bf0d066bc68dee

tech-stack:
  added: []
  patterns:
    - "Lock order in ClinicCore is session then database; neither is held during a network call or an Argon2 hash"
    - "Core behaviour is tested against a fake ServerApi; the HTTPS client against a loopback stub"

key-files:
  created: [crates/core/src/server.rs, crates/core/src/auth/service.rs, crates/core/src/auth/service_tests.rs]
  modified: [crates/core/src/error.rs, crates/core/src/session.rs, crates/core/src/lib.rs, crates/core/src/auth/mod.rs]

key-decisions:
  - "Only the Worker's own JSON body counts as a wrong password (401) or a lockout (429); anything else is a server fault"
  - "Token lifetime is expires_at minus server_time, measured with the monotonic clock, so a wrong PC clock cannot stretch it"
  - "An account that comes back with the other unit is refused as server_error and changes nothing"
  - "A reset refuses to run if its target file name already exists, because a Windows rename would replace it"

requirements-completed: [REQ-unit-login, REQ-schema-and-sync-api]

coverage:
  - id: D1
    description: "HTTPS client that tells wrong password, lockout, no connection and server fault apart, and hides the token from Debug"
    requirement: REQ-schema-and-sync-api
    verification:
      - kind: unit
        ref: "cargo test -p icmed-core --lib server::"
        status: pass
    human_judgment: false
  - id: D2
    description: "First-time setup downloads every page and is marked complete only when finished"
    requirement: REQ-unit-login
    verification:
      - kind: unit
        ref: "cargo test -p icmed-core --lib auth::service"
        status: pass
    human_judgment: false
  - id: D3
    description: "Offline login, password change pickup, recovery code and server token"
    requirement: REQ-unit-login
    verification:
      - kind: unit
        ref: "cargo test -p icmed-core --lib auth::service"
        status: pass
    human_judgment: false
  - id: D4
    description: "Reset renames the records file aside, refuses unsent changes and changes nothing if the rename fails"
    requirement: REQ-unit-login
    verification:
      - kind: unit
        ref: "cargo test -p icmed-core --lib auth::service"
        status: pass
    human_judgment: false
  - id: D5
    description: "The client works against a real Worker over the network"
    requirement: REQ-schema-and-sync-api
    verification: []
    human_judgment: true
    rationale: "Tests use a loopback stub over plain http. Plan 01-08 runs setup against wrangler dev; TLS is first exercised against the deployed Worker"

duration: 9min
completed: 2026-12-28
status: complete
---

# Phase 1 Plan 06: PC Login Service Summary

**`ClinicCore`, a UI-free login service: online setup, offline Argon2 login, password change pickup, recovery code, server token and a reset that never deletes records**

## Performance

- **Duration:** about 9 min
- **Completed:** 2026-12-28T06:21:05Z
- **Tasks:** 3 of 3
- **Files:** 3 created, 4 modified

## Accomplishments

- `HttpServerApi` calls the Worker and treats only the Worker's own answer as a wrong password
- Setup downloads every page and leaves the PC not set up unless it is finished
- The right password opens the app with no server call; a changed password is picked up online
- A recovery code opens one session offline and changes nothing stored
- Reset renames `clinic.db` to `clinic-reset-<UTC time>.db` and returns to setup

## Task Commits

1. **Task 1: Server client** - `cf47e9f` (test), `bc29970` (feat)
2. **Task 2: First-time setup and session state** - `6f1d16c` (test), `6969b42` (feat)
3. **Task 3: Daily login, recovery code, token and reset** - `35d671d` (test), `3bf296c` (feat)

## RED Evidence

Each record was classified `RED_EVIDENCE_OK` by `check tdd-red-evidence` from a libtest JUnit report (exit 101). The records are in `.gsd/tdd-evidence/01-06/`, which git ignores.

| Task | Target test | Expected | Actual | semanticAssessment |
|------|-------------|----------|--------|--------------------|
| 1 | `a_200_login_parses_and_sends_the_credentials` | a parsed login | the stub answers Failed | failed on unwrapping the login |
| 2 | `finishing_setup_unlocks_without_a_second_password` | an unlocked session | the stub refuses setup | failed in the setup helper |
| 3 | `the_right_password_opens_at_once_even_offline` | unlocked, no server call | the stub refuses the login | failed on unwrapping the login |

## Verification

- `cargo test -p icmed-core`: 55 passed
- `cargo clippy -p icmed-core -- -D warnings`, and again with `--all-targets`: exit 0
- `npm run verify`: exit 0. Cargo warns that `tauri-plugin-single-instance` is unused; plan 01-08 uses it
- `grep -nE 'println!|dbg!|eprintln!' -r crates/core/src`: exit 1, nothing found
- No method of `ClinicCore` takes a `clinic_id`

## Decisions Made

See `key-decisions` above.

## Deviations from Plan

**1. [Rule 2 - Missing critical] A reset could replace an earlier kept file**
- **Found during:** Task 3
- **Issue:** `std::fs::rename` on Windows replaces an existing file, so two resets in one second would destroy the first records file.
- **Fix:** refuse if the target exists. **Test:** `a_reset_never_replaces_an_earlier_kept_file`. **Commit:** `3bf296c`

**2. [Rule 2 - Missing critical] A server that repeats a cursor would loop setup for ever**
- **Found during:** Task 2
- **Fix:** `download_failed` when `has_more` is true and the cursor does not advance. **Commit:** `6969b42`

**3. [Rule 2 - Missing critical] A proxy's 429 would have shown the lockout message**
- **Found during:** Task 1
- **Fix:** 429 is a lockout only with the Worker's `locked` body (the UI-SPEC shows that message only for a Worker lockout). A loopback address also bypasses any proxy. **Commit:** `bc29970`

**Total deviations:** 3 auto-fixed, all missing safeguards. No new dependency. `CoreError` also gained `invalid_server_url` for a refused address.

## Issues Encountered

None.

## Known Stubs

No new stubs. The `setup_required` stub in `src-tauri/src/commands.rs` stays open in `.planning/WINDOWS.md`: this plan builds the answer, but the running app does not call `ClinicCore` until plan 01-08.

## User Setup Required

None.

## Next Phase Readiness

For plan 01-08:

- Every `ClinicCore` method blocks, and reqwest's blocking client panics if created or dropped on an async runtime thread. Build it in Tauri's `setup` and call methods through `spawn_blocking`.
- The pending count is in `CoreError::PendingChanges(n)`.
- `session_state` returns `startup_error` if the database cannot be read.
- Call `obtain_token` after a password login; `finish_setup` and a server-checked login already hold a token, so it returns `Ready` at once.

For Phase 4: the token is in the private `Token.value`, which is marked `#[allow(dead_code)]` until sync sends it.

## Self-Check: PASSED

The created files exist, the six task commits are on HEAD, and the coverage block classifies with no errors.
