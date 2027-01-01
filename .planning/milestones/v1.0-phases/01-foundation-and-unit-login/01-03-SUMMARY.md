---
phase: 01-foundation-and-unit-login
plan: 03
subsystem: database
tags: [rust, rusqlite, rusqlite_migration, sqlite, wal, argon2, recovery-code, sync, chrono]

requires:
  - phase: 01-11
    provides: "icmed-core crate, open_db with WAL and synchronous FULL, CoreError"
provides:
  - "Local schema (patients, case_files, visits, users, app_meta, clinic_settings), migrated by open_db"
  - "meta_get, meta_set, meta_delete, meta_key constants, count_pending"
  - "now_utc, ist_today, ist_day_range"
  - "hash_secret, verify_secret, generate_recovery_code, normalize_recovery_code"
  - "Patient, CaseFile, Visit, Change, PullPage and apply_page"
affects: [01-05, 01-06, 01-08]

actuals:
  tokens: 24600
  basis: touched  # chars/4 over the diff, the files read for the tasks and the test output
  tasks: 3
  commits: 7
commits: 7
plan_head_before: eb9b2bfe7972f31b14833a963ed51d7f67ec77b9
plan_head_after: 1849fd515fe669d5faa83a8c53aff42863a3e83a

tech-stack:
  added: []
  patterns:
    - "Database tests open a UUID-named folder under the temp dir and close the connection before removing it"
    - "RED evidence for Rust tests: run the test binary with RUSTC_BOOTSTRAP=1 -Z unstable-options --format junit"

key-files:
  created: [crates/core/migrations/0001_initial.sql, crates/core/src/time.rs, crates/core/src/model.rs, crates/core/src/sync.rs, crates/core/src/auth/mod.rs, crates/core/src/auth/credentials.rs]
  modified: [crates/core/src/db.rs, crates/core/src/error.rs, crates/core/src/lib.rs]

key-decisions:
  - "An unknown table in a pull response fails when PullPage is parsed, so apply_page has no error variant for it"
  - "ist_day_range accepts only 10-character dates, so its bounds always compare correctly as strings"

requirements-completed: [REQ-project-scaffold, REQ-schema-and-sync-api, REQ-unit-login]

coverage:
  - id: D1
    description: "open_db creates the local schema in WAL mode with no foreign keys, keeps data on reopen and leaves a non-database file alone"
    requirement: REQ-schema-and-sync-api
    verification:
      - kind: unit
        ref: "cargo test -p icmed-core --lib db::"
        status: pass
    human_judgment: false
  - id: D2
    description: "UTC timestamps in one fixed format and India day ranges"
    requirement: REQ-schema-and-sync-api
    verification:
      - kind: unit
        ref: "cargo test -p icmed-core --lib time::"
        status: pass
    human_judgment: false
  - id: D3
    description: "Argon2id hashing and 16-character recovery codes that ignore case, spaces and hyphens"
    requirement: REQ-unit-login
    verification:
      - kind: unit
        ref: "cargo test -p icmed-core --lib auth::"
        status: pass
    human_judgment: false
  - id: D4
    description: "A pulled page and its cursor are saved together or not at all, in any parent and child order"
    requirement: REQ-schema-and-sync-api
    verification:
      - kind: unit
        ref: "cargo test -p icmed-core --lib sync::"
        status: pass
    human_judgment: false

duration: 5min
completed: 2026-12-28
status: complete
---

# Phase 1 Plan 03: Local Core Foundations Summary

**Migrated local SQLite schema, Argon2id secrets with Crockford recovery codes, and pulled pages applied with their cursor in one transaction, all in the Tauri-free core**

## Performance

- **Duration:** about 5 min
- **Started:** 2026-12-28T05:55:45Z
- **Completed:** 2026-12-28T05:59:20Z
- **Tasks:** 3 of 3
- **Files:** 6 created, 3 modified

## Accomplishments

- `open_db` now creates and migrates the full local schema
- Fixed time formats for UTC storage and the India "today"
- Passwords and recovery codes hashed with Argon2id (19 MiB, t=2, p=1)
- `apply_page` upserts pulled rows and the cursor atomically

## Task Commits

1. **Task 1: Local database, migration and time rules** - `7592179` (test), `1559963` (feat)
2. **Task 2: Secret hashing and recovery codes** - `ea68f7d` (test), `3d31f14` (feat)
3. **Task 3: Record types and applying pulled pages** - `17af8d9` (test), `a267e30` (feat)

`1849fd5` (style) applies rustfmt to the new modules.

## RED Evidence

Each record was classified `RED_EVIDENCE_OK` by `check tdd-red-evidence` from a libtest JUnit report (exit 101). The records are in `.gsd/tdd-evidence/01-03/`, which git ignores.

| Task | Target test | Expected | Actual | semanticAssessment |
|------|-------------|----------|--------|--------------------|
| 1 | `creates_every_table_and_index_without_foreign_keys` | six tables and their indexes | no tables | failed on the table-list assertion |
| 2 | `only_the_right_secret_verifies` | an Argon2id PHC string | empty string from the stub | failed on the prefix assertion |
| 3 | `applies_a_visit_before_its_case_file_and_patient` | three synced rows and cursor 7 | nothing stored | failed on the first stored-row assertion |

The `time::` tests (4) also failed before their implementation, seen in the plain test output.

## Verification

- `cargo test -p icmed-core`: 24 passed
- `cargo clippy -p icmed-core -- -D warnings`, and again with `--all-targets`: exit 0
- `npm run verify`: exit 0 (35 UI tests, 40 script and Worker tests, 24 core tests, workspace clippy)
- No `println!`, `dbg!` or `eprintln!` in `crates/core/src/auth`
- Not run: `app-smoke.mjs`, so the migrating `open_db` has not been tried in the real window

## Decisions Made

See `key-decisions` above.

## Deviations from Plan

None - plan executed as written. `session.rs` was left unformatted because this plan does not own it.

## Issues Encountered

- Stable libtest has no report format the RED check reads. `RUSTC_BOOTSTRAP=1`, set only when running the built test binary, enables its JUnit reporter.
- Cargo still warns that `reqwest` and `uuid` are unused outside tests until plan 01-06 uses them.

## Known Stubs

None from this plan. The `setup_required` stub from 01-11 is still open in `.planning/WINDOWS.md` until plan 01-06.

## User Setup Required

None.

## Next Phase Readiness

For plan 01-06:

- Pass `normalize_recovery_code` output, not the typed text, to `hash_secret` and `verify_secret`.
- Argon2 is slow by design, so call it off the Tauri main thread.
- `apply_page` replaces a `pending` local row when the server copy is as new or newer.
- `case_files.patient_id` and `users.username` are UNIQUE. A second case file for one patient would make its page fail on every retry; this stays safe only while patient and case file are created together on one PC.

## Self-Check: PASSED

The created files exist, the seven commits are on HEAD, and the coverage block classifies with no errors.
