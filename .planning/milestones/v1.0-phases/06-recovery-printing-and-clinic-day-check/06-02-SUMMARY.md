---
phase: 06-recovery-printing-and-clinic-day-check
plan: 02
subsystem: api
tags: [sync, trash, restore, soft-delete, cloudflare-d1, sqlite]

requires:
  - phase: 06-recovery-printing-and-clinic-day-check
    provides: "06-01 and 06-10: delete_visit, delete_case_file, restore, list_trash, the group id and the 1 ms stamp"
provides:
  - "Worker upsert: a deletion changes only by a delete the row does not know, or a restore of that delete"
  - "Client upsert: a pulled row leaves an unsent delete or restore as it is"
  - "save_visit and update_patient store into trashed records"
  - "Seven two-PC trash cases against the real Worker"
affects: [06-08, 06-09, 06-11]

actuals:
  tokens: 31500
  basis: touched
  tasks: 2
  commits: 4
plan_head_before: 4a0b41218fc6d44b0561c2bab04cce3ce49d9d29
plan_head_after: 2c0a0fd6b1e7a56c56eab6937b17175d054a16a0

tech-stack:
  added: []
  patterns:
    - "Deletion state is merged apart from text: text goes by the newest stamp, deleted_at and trash_group_id by the moved rule"
    - "The moved rule is written twice, in worker/src/sync.ts and crates/core/src/sync.rs (local row as the pushed one)"
    - "Each Worker upsert statement is built once, at module load"

key-files:
  created: []
  modified:
    - worker/src/sync.ts
    - worker/test/sync.test.ts
    - crates/core/src/sync.rs
    - crates/core/src/visits.rs
    - crates/core/src/patients.rs
    - crates/core/tests/worker_integration.rs

key-decisions:
  - "The plan's rule was used as written; the D-21 case is tested and has no code of its own"
  - "Two-PC trash cases run only against the real Worker; the fake cloud in sync_tests.rs keeps its simpler rule"

patterns-established:
  - "A two-PC test compares only its own patient's rows, because the cases share one Worker and run in parallel"

requirements-completed: [REQ-trash-restore]

coverage:
  - id: D1
    description: "The Worker keeps a deletion and the newest text apart, for visits, patients and case files"
    requirement: REQ-trash-restore
    verification:
      - kind: integration
        ref: "worker/test/sync.test.ts#deletions of visits|patients|case_files"
        status: pass
    human_judgment: false
  - id: D2
    description: "A pulled row does not undo an unsent delete or restore"
    requirement: REQ-trash-restore
    verification:
      - kind: unit
        ref: "crates/core/src/sync.rs#a_pulled_row_does_not_undo_an_unsent_delete_or_restore"
        status: pass
    human_judgment: false
  - id: D3
    description: "A visit or patient edit that is open when the delete arrives is stored inside the trashed record"
    requirement: REQ-trash-restore
    verification:
      - kind: unit
        ref: "crates/core/src/visits.rs#a_save_goes_into_a_trashed_visit_and_a_trashed_case_file"
        status: pass
      - kind: unit
        ref: "crates/core/src/patients.rs#an_edit_goes_into_a_trashed_patient"
        status: pass
    human_judgment: false
  - id: D4
    description: "Two PCs that delete, type and restore end with equal rows, nothing unsent and no text lost"
    requirement: REQ-trash-restore
    verification:
      - kind: integration
        ref: "node scripts/core-integration.mjs"
        status: pass
    human_judgment: false

duration: 5min
completed: 2026-12-31
status: complete
---

# Phase 6 Plan 02: Deletes and Restores Hold at Both Clinics Summary

**A delete now beats an edit made without knowing of it, a restore holds, and the newest typed text stays inside the record; proven with two PCs and the real Worker.**

## Performance

- **Duration:** about 5 min
- **Started:** 2026-12-30T19:37Z
- **Completed:** 2026-12-30T19:42Z (31 December, India)
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments

- The Worker takes `deleted_at` and `trash_group_id` by their own rule; every other column still follows the newer stamp
- The client leaves an unsent delete or restore alone when a pulled row does not know it
- A card or patient form that is open when the delete arrives still saves, into the trashed record

## Task Commits

1. **Task 1: The Worker's rule for deletions** - `b49524f` (test), `b253f41` (feat)
2. **Task 2: This PC keeps its part** - `8f42e72` (test), `2c0a0fd` (feat)

## TDD and Verification

- RED: 21 Worker tests failed under the old rule; 3 Rust unit tests failed before the client change.
- GREEN: `npm run verify` exit 0 (719 web tests, 116 Worker tests, 7 script tests, 208 Rust unit tests with 1 ignored, clippy clean). `node scripts/core-integration.mjs` passed 9 of 9. `node scripts/smoke.mjs --local` ended with "smoke test passed".
- No test line in `worker/test/sync.test.ts` was removed. Migrations, `package.json` and lock files are unchanged.
- `scripts/app-smoke.mjs` was not run.

### What catches what

With the old `worker/src/sync.ts` put back for one run, all seven new two-PC cases failed:

- `a_delete_beats_a_later_unaware_edit_sent_after_it`
- `a_delete_beats_a_later_unaware_edit_sent_before_it`
- `a_delete_keeps_text_typed_before_it_and_sent_after_it`
- `a_restore_holds_when_text_typed_into_the_trashed_visit_is_sent_first`
- `a_restore_holds_when_text_typed_into_the_trashed_visit_is_sent_second`
- `a_deleted_case_file_comes_back_with_the_visit_added_meanwhile`
- `restored_deleted_and_restored_again_before_a_sync_ends_in_trash` (D-21)

With the old client guard put back, all two-PC cases still passed: each sync sends before it pulls, so a row is only unsent during a pull when its push failed or the change was made mid-cycle. Only the unit test `a_pulled_row_does_not_undo_an_unsent_delete_or_restore` catches the guard.

## Decisions Made

See key-decisions above.

## Deviations from Plan

None in the code. Restore at the PC that did not delete has no test of its own: the three delete-and-edit cases and the case file case restore there.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required. Nothing was deployed.

## Next Phase Readiness

- 06-09 must deploy the Worker before the new app is installed. Against the old Worker, an unsent delete that is older than the other PC's edit would be refused and sent again on every sync (T-06-06).
- D-21 stands as accepted: restore, delete and restore of one record before any sync ends in Trash, and Restore brings it back.

## Self-Check: PASSED
