---
phase: 06-recovery-printing-and-clinic-day-check
plan: 10
subsystem: ui
tags: [trash, restore, soft-delete, sqlite, tauri, vue]

requires:
  - phase: 06-recovery-printing-and-clinic-day-check
    provides: "06-01: restore for all three tables, the 1 ms stamp, the Trash page and DeleteDialog.vue"
provides:
  - "core delete_case_file: patient, case file and every live visit as one Trash group"
  - "list_trash has one row for a trashed case file, with the note of its newest visit of the group"
  - "CoreError::InTrash, code in_trash, from get_patient"
  - "DataAdapter deleteCaseFile, in the desktop and memory adapters"
  - "Delete case file button, and the page of a case file that is in Trash"
affects: [06-02, 06-11]

actuals:
  tokens: 43500
  basis: touched
  tasks: 1
  commits: 2
plan_head_before: c64351df1d90a7c79fa4ed152b367b8c848d9cde
plan_head_after: 1fc6ef05eb3fe86d441b8d26b49f90c520e40c00

tech-stack:
  added: []
  patterns:
    - "A whole case file is deleted patient first; if no patient row moved, the transaction is dropped"
    - "MemoryAdapter keys a trashed patient as patient:<id> in data.trash, apart from visit ids"

key-files:
  created: []
  modified:
    - crates/core/src/trash.rs
    - crates/core/src/patients.rs
    - crates/core/src/error.rs
    - src/adapters/memory.ts
    - src/views/CaseFileView.vue
    - src/components/VisitList.vue

key-decisions:
  - "The Trash list leaves out a trashed patient with no group id, which Restore could not bring back"
  - "Home focuses the active tab after a case file delete because homeState.openedId is cleared first"

patterns-established:
  - "A page that asks before a delete calls VisitList.save() first and opens no dialog if it returns false"

requirements-completed: [REQ-trash-restore]

coverage:
  - id: D1
    description: "Core deletes a case file as one group, lists it as one row and restores exactly that group; a locked app and an interrupted write change nothing"
    requirement: REQ-trash-restore
    verification:
      - kind: unit
        ref: "cargo test -p icmed-core --lib trash::"
        status: pass
    human_judgment: false
  - id: D2
    description: "Reading a trashed patient fails with in_trash, an unknown one with internal"
    requirement: REQ-trash-restore
    verification:
      - kind: unit
        ref: "crates/core/src/patients.rs#an_unknown_or_trashed_patient_cannot_be_read"
        status: pass
    human_judgment: false
  - id: D3
    description: "Delete case file button, its question, the return to Home, and the page of a case file in Trash"
    requirement: REQ-trash-restore
    verification:
      - kind: unit
        ref: "src/views/CaseFileView.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Look and place of the button, the dialog and the in-Trash patient bar in the real window"
    requirement: REQ-trash-restore
    verification: []
    human_judgment: true
    rationale: "No test looks at layout; the app was not built or opened for this plan"

duration: 5min
completed: 2026-12-31
status: complete
---

# Phase 6 Plan 10: Delete and Restore a Case File Summary

**A case file is deleted by one button and comes back whole: patient, case file and visits move together as one Trash group.**

## Performance

- **Duration:** about 5 min
- **Started:** 2026-12-30T19:31Z
- **Completed:** 2026-12-30T19:36Z (31 December, India)
- **Tasks:** 1
- **Files modified:** 14

## Accomplishments

- `delete_case_file` marks the patient, the case file and every live visit of both units in one transaction; a visit trashed earlier keeps its own group and shows again as its own row after the restore
- The Trash list has one row for the case file
- "Delete case file" below the visits saves typed text, asks by name and code, then puts Home in place of the page
- Opening a case file that is in Trash says so and offers "Open Trash"

## Task Commits

1. **Task 1: Delete and restore a whole case file** - `f06020e` (test), `1fc6ef0` (feat)

## TDD and Verification

- RED: 12 web tests failed and the Rust tests did not compile (no `delete_case_file`).
- GREEN: `source scripts/dev-env.sh && npm run verify` exit 0 (719 web tests, 83 Worker tests, 7 script tests, 205 Rust tests with 1 ignored plus 2 ignored elsewhere).
- The one changed expectation in the existing core tests is the code for reading a trashed patient.
- `git diff --exit-code HEAD~2 HEAD -- crates/core/migrations worker package.json package-lock.json Cargo.lock` printed nothing.
- `scripts/app-smoke.mjs` was not run.

## Decisions Made

See key-decisions above.

## Deviations from Plan

None - plan executed as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- A case file that is open while the other unit deletes it still shows "Could not refresh. Try again." (UI spec screen 7 is not in this plan), and `update_patient` still fails on a trashed patient.
- Until 06-02, an edit made at the other PC without knowing of a delete can bring a record back.

## Self-Check: PASSED
