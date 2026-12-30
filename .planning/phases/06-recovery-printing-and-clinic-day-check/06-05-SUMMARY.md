---
phase: 06-recovery-printing-and-clinic-day-check
plan: 05
subsystem: database
tags: [sqlite, backup, vacuum-into, tauri, run-event-exit, smoke-test]

requires:
  - phase: 06-recovery-printing-and-clinic-day-check
    provides: "06-03: the core, commands and app lib as they stood (no API of it is used here)"
  - phase: 01-foundation-and-unit-login
    provides: "ClinicCore, app_meta, rename_patiently and Reset this PC"
provides:
  - "core backup() and backup_if_due()"
  - "one file per India day, backups/clinic-YYYY-MM-DD.db, beside clinic.db"
  - "app_meta key backup_failed, present from the start of an attempt until one succeeds"
affects: [06-12]

actuals:
  tokens: 30000
  basis: touched
  tasks: 1
  commits: 2
plan_head_before: 495f660cdca4e7608f797fe5de39dcba55f2a0e4
plan_head_after: f0aace4d14e9c2d962060a9b99cb36a4bfed8772

tech-stack:
  added: []
  patterns:
    - "A backup is written to backups/backup.tmp and renamed over the day's file, under the database lock"

key-files:
  created:
    - crates/core/src/backup.rs
  modified:
    - crates/core/src/auth/service.rs
    - crates/core/src/db.rs
    - crates/core/src/lib.rs
    - src-tauri/src/commands.rs
    - src-tauri/src/lib.rs
    - scripts/app-smoke.mjs

key-decisions:
  - "The newest seven backups count today's file, so after a backup six older ones stay however old"
  - "The copy is taken while the failure mark is set, so a backup file carries backup_failed; a restored database clears it at its first backup"

requirements-completed: [REQ-local-backups]

coverage:
  - id: D1
    description: "The day's backup is one file with the last save, the sync cursor and unsent rows; a failed or cut-off attempt leaves the older file and sets the mark until one succeeds"
    requirement: REQ-local-backups
    verification:
      - kind: unit
        ref: "cargo test -p icmed-core --lib backup::"
        status: pass
    human_judgment: false
  - id: D2
    description: "Backups older than 30 days are removed, never the newest seven, and no other file or folder"
    requirement: REQ-local-backups
    verification:
      - kind: unit
        ref: "crates/core/src/backup.rs#files_older_than_30_days_go_and_other_names_stay, the_newest_seven_stay_however_old, a_clock_years_ahead_removes_only_what_is_older_than_the_newest_seven"
        status: pass
    human_judgment: false
  - id: D3
    description: "A backup is written at app start and once a day while open, tried once per day and run; none while the PC is not set up, also after Reset this PC"
    requirement: REQ-local-backups
    verification:
      - kind: unit
        ref: "crates/core/src/backup.rs#a_backup_is_due_once_a_day_when_today_has_none, a_failed_attempt_is_not_repeated_the_same_day, a_pc_that_is_not_set_up_writes_nothing_also_after_a_reset"
        status: pass
      - kind: e2e
        ref: "scripts/app-smoke.mjs#a backup written at the start"
        status: pass
    human_judgment: false
  - id: D4
    description: "Closing the real app leaves today's backup with the last word typed in it"
    requirement: REQ-local-backups
    verification:
      - kind: e2e
        ref: "scripts/app-smoke.mjs#step 5"
        status: pass
    human_judgment: false

duration: 7min
completed: 2026-12-31
status: complete
---

# Phase 6 Plan 05: Daily Local Backups Summary

**The app now keeps one SQLite copy of the records per day in `backups/`, written on close, at start and daily, and marks a failed attempt until one succeeds.**

## Performance

- **Duration:** about 7 min
- **Started:** 2026-12-30T20:00Z (31 December, India)
- **Completed:** 2026-12-30T20:06Z
- **Tasks:** 1
- **Files modified:** 7

## Accomplishments

- `backup.rs`: the copy goes to a temporary name and is renamed over the day's file; the failure mark is set first and cleared last
- Files older than 30 days are removed after a success, never the newest seven
- The 30 s thread writes a due backup without a login; `RunEvent::Exit` writes one however the app closes
- The smoke test checks today's file after a close and at the next start after a forced stop

## Task Commits

1. **Task 1: A backup on close, at start and every day, checked in the real app** - `9f41d38` (test), `f0aace4` (feat)

## TDD and Verification

- RED: on the build before this plan the smoke test failed with "no a backup written at the start after 30 s". With empty stubs, 11 of the 12 core tests failed; the one that keeps seven old files passed, as the stub removed nothing.
- GREEN: `cargo test -p icmed-core --lib backup::` 12 passed. `npm run verify` exit 0 (785 web tests, 116 Worker tests, 225 Rust tests with 1 ignored plus 9 ignored elsewhere, clippy clean). `npm run app:build && node scripts/app-smoke.mjs` ended with "app smoke passed".
- `git grep -n "VACUUM INTO" -- crates` shows one line, the bound form.

## Decisions Made

See key-decisions above. "Seven files of last year all stay" is tested on the clean-up alone, because a backup adds today's file as one of the seven.

## Deviations from Plan

None - plan executed as written.

## Issues Encountered

- The second smoke copy had no `backups` folder at the end. It was force-stopped about 25 s after its start, before the first 30 s tick after its setup. A normal close would have written one.

## Not checked

- A Windows shutdown or sign-out may skip the exit event. The start and daily backups cover it.
- The smoke test does not look at the backup after "Close anyway" (`app.exit`), only after a normal close.
- "Cut off half way" is tested with a leftover temporary file and a file that cannot be replaced, not by cutting a running copy.

## User Setup Required

None.

## Next Phase Readiness

For 06-12:

- The page cannot see the mark yet: no command or `SyncStatus` field reads `backup_failed`. The date of the last good backup is the newest file name in `backups/`.
- Closing the app writes over today's backup with whatever `clinic.db` holds. The restore procedure should copy the chosen file out of `backups/`, not move it, and should not promise that today's file stays as it was.

## Self-Check: PASSED

- `crates/core/src/backup.rs` exists; commits `9f41d38` and `f0aace4` are ancestors of HEAD.
