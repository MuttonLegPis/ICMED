---
phase: 06-recovery-printing-and-clinic-day-check
plan: 12
subsystem: database
tags: [sqlite, backup, restore, sync, vue, banner, cloudflare-d1]

requires:
  - phase: 06-recovery-printing-and-clinic-day-check
    provides: "06-02: the Worker's rule for deletions; 06-05: daily backups and the backup_failed mark"
provides:
  - "SyncStatus.backupFailed and SyncStatus.lastBackup"
  - "Backup failure banner on every screen with the header"
  - "docs/restore-backup.md, followed step by step by two tests against the real Worker"
affects: [06-09]

actuals:
  tokens: 27000
  basis: touched
  tasks: 1
  commits: 2
plan_head_before: 6d7e6c57bba6b082442249c8b88b5c68100cc5b4
plan_head_after: 4377f9ea7822f6bf6e2c54c60b629c0983f35f2c

tech-stack:
  added: []
  patterns:
    - "A warning that must show on every screen travels in SyncStatus, which the header reads each second"

key-files:
  created:
    - docs/restore-backup.md
  modified:
    - crates/core/src/sync.rs
    - crates/core/src/backup.rs
    - crates/core/tests/worker_integration.rs
    - src/components/AppHeader.vue
    - src/adapters/DataAdapter.ts
    - src/adapters/memory.ts

key-decisions:
  - "The restore is done by hand: copy the chosen file, move clinic.db with its -wal and -shm to before-restore, wait for Synced"
  - "The guide tells to pick a file from before the problem, because closing icmed writes today's backup again"

requirements-completed: [REQ-local-backups]

coverage:
  - id: D1
    description: "A failed backup shows a banner with the date of the last good one, or that there is none, until one succeeds"
    requirement: REQ-local-backups
    verification:
      - kind: unit
        ref: "crates/core/src/sync_tests.rs#sync_status_tells_of_a_failed_backup_and_the_date_of_the_last_good_one"
        status: pass
      - kind: unit
        ref: "src/components/AppHeader.test.ts#the banners with the reason"
        status: pass
    human_judgment: false
  - id: D2
    description: "Following the guide's steps brings back everything that was sent, keeps deletions in Trash and leaves nothing unsent"
    requirement: REQ-local-backups
    verification:
      - kind: integration
        ref: "crates/core/tests/worker_integration.rs#restore_of_a_backup_brings_back_everything_that_was_sent"
        status: pass
    human_judgment: false
  - id: D3
    description: "An unsent edit held only by the backup does not revive a visit deleted since; its text is in Trash"
    requirement: REQ-local-backups
    verification:
      - kind: integration
        ref: "crates/core/tests/worker_integration.rs#restore_of_an_unsent_edit_does_not_revive_a_visit_deleted_since"
        status: pass
    human_judgment: false
  - id: D4
    description: "docs/restore-backup.md can be followed by the person at the clinic PC, and the banner is noticed in the real app"
    requirement: REQ-local-backups
    verification: []
    human_judgment: true
    rationale: "No test reads the guide or does its steps in Explorer and Task Manager; the banner was not seen in the built app"

duration: 4min
completed: 2026-12-31
status: complete
---

# Phase 6 Plan 12: Backup Banner and Restore Guide Summary

**A failed backup now shows a banner with the date of the last good one, and a one-page guide puts a backup back, proven with two PCs and the real Worker.**

## Performance

- **Duration:** about 4 min
- **Started:** 2026-12-30T20:15Z (31 December, India)
- **Completed:** 2026-12-30T20:19Z
- **Tasks:** 1
- **Files modified:** 11

## Accomplishments

- The status carries `backupFailed` and `lastBackup`; the backups folder is read only while the failure mark is set
- The header shows both texts of screen 8, below the password and clock banners, with no button
- `docs/restore-backup.md` gives the restore steps and what to expect afterwards
- Two tests do steps 2 to 5 of the guide in its order against the real Worker

## Task Commits

1. **Task 1: The banner, and putting a backup back** - `29af1f1` (test), `4377f9e` (feat)

## TDD and Verification

- RED: 4 web tests failed, and the core tests did not compile (no `backup_failed`, `last_backup`).
- GREEN: `npm run verify` exit 0 (828 web tests, 116 Worker tests, 7 script tests, 226 Rust unit tests with 1 ignored, clippy clean). `node scripts/core-integration.mjs` passed 11 of 11.
- With `upsertSql` in `worker/src/sync.ts` put back to its old form for one run, `restore_of_an_unsent_edit_does_not_revive_a_visit_deleted_since` failed (the visit was live again), as did seven two-PC cases of 06-02. The file was then restored from HEAD.
- `restore_of_a_backup_brings_back_everything_that_was_sent` passes with either form: it holds no stale unsent edit of a deleted record.

## Decisions Made

See key-decisions above.

## Deviations from Plan

None in what was built. The guide adds two things the plan did not list: a change already sent cannot be undone by a restore, and today's backup may hold the problem. `crates/core/src/backup.rs` has no new test of its own; `backup_state` is covered by the status test.

## Issues Encountered

None.

## Not checked

- The banner was not seen in the built app, and `scripts/app-smoke.mjs` was not run.
- The guide was not followed by hand on a PC. The installed app's data folder was not touched.
- A damaged `clinic.db` that icmed cannot open was not reproduced; the tests restore over a good one.

## User Setup Required

None. Nothing was deployed.

## Next Phase Readiness

- 06-09 still has to deploy the Worker before the new app is installed: the restore relies on its rule for deletions.

## Self-Check: PASSED

- `docs/restore-backup.md` exists; commits `29af1f1` and `4377f9e` are ancestors of HEAD.
