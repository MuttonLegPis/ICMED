---
phase: 04-cross-unit-sync
plan: 07
subsystem: ui
tags: [vue, rust, rusqlite, dialog, close-request, offline-first]

requires:
  - phase: 04-cross-unit-sync
    provides: "SyncStatus, getSyncStatus and syncNow (04-02), changes(n) (04-04), session.notice and the sticky header (04-05), newer_stamp! (04-03)"
provides:
  - "An unchanged patient save writes nothing, in the form and in update_patient"
  - "Closing with unsent changes sends first and asks when something stays behind"
  - "AppDialog: only the top dialog handles keys"
affects: [04-08, two-PC check, Windows checklist, Phase 6 close backup]

actuals:
  tokens: 67000
  basis: touched
  tasks: 2
  commits: 5

tech-stack:
  added: []
  patterns:
    - "App.vue wraps mayClose: one pending promise answers every press on X"
    - "Dialogs keep a module-level stack; only the last one handles keys and gives focus back"

key-files:
  created: []
  modified:
    - crates/core/src/patients.rs
    - crates/core/src/sync_tests.rs
    - src/views/PatientFormView.vue
    - src/views/PatientFormView.test.ts
    - src/App.vue
    - src/App.test.ts
    - src/components/AppDialog.vue
    - src/components/shell-components.test.ts
    - src/messages.ts
    - scripts/app-smoke.mjs

key-decisions:
  - "When the second status read of an open question fails, the old count stays on screen; only a failed first read closes the window"

plan_head_before: c33faf7315c6d337770317c2e9c428798ff54faa
plan_head_after: 552c972b66b39def6dc8b87d9835420aaa2f94bd
commits: 5

requirements-completed: [REQ-offline-operation, REQ-cross-unit-sync]

coverage:
  - id: D1
    description: "A save that changes no value leaves updated_at and sync_status as they were (Phase 2 WR-01)"
    requirement: REQ-cross-unit-sync
    verification:
      - kind: unit
        ref: "crates/core/src/patients.rs#an_edit_without_a_change_leaves_the_row_and_keeps_it_synced, an_age_that_keeps_its_value_and_date_is_no_change, one_changed_or_cleared_value_marks_the_patient_to_be_sent, an_unknown_or_trashed_patient_cannot_be_edited"
        status: pass
    human_judgment: false
  - id: D2
    description: "An unchanged edit form overwrites nothing, also when it is older than the other unit's edit"
    requirement: REQ-cross-unit-sync
    verification:
      - kind: unit
        ref: "src/views/PatientFormView.test.ts#an unchanged form opened before the other unit’s edit arrived overwrites nothing"
        status: pass
    human_judgment: false
  - id: D3
    description: "Closing saves the note, sends, and asks when changes stay behind (D-08, D-11)"
    requirement: REQ-offline-operation
    verification:
      - kind: unit
        ref: "src/App.test.ts (close tests: nothing unsent to the open note is saved before anything is counted)"
        status: pass
    human_judgment: true
    rationale: "Tested against the memory adapter only. The close question has not been seen in the real window, and the wording prohibition (nothing sounds lost) is a judgment."
  - id: D4
    description: "Two open dialogs: only the upper one gets Escape and Tab"
    verification:
      - kind: unit
        ref: "src/components/shell-components.test.ts#only the upper of two dialogs gets Escape and Tab, and when the lower dialog goes first"
        status: pass
    human_judgment: false
  - id: D5
    description: "The app smoke test answers the close question, with Keep open once and Close anyway twice"
    verification: []
    human_judgment: true
    rationale: "Only its syntax was checked (node --check). It was not run."
  - id: D6
    description: "The title and body of the close question wrap inside the dialog at 1024x640 and 150% scaling"
    verification: []
    human_judgment: true
    rationale: "Backstop truth. Not looked at."

duration: 7min
completed: 2026-12-30
status: complete
---

# Phase 4 Plan 07: Closing sends first, and an unchanged save changes nothing Summary

**Closing the window now sends unsent changes and asks "N changes not sent. Close anyway?" when some stay behind, and pressing Save on an unchanged patient can no longer overwrite the other unit's edit.**

## Performance

- **Duration:** about 7 min (2026-12-30, 08:05Z to 08:12Z, plus initial reading)
- **Tasks:** 2
- **Files changed:** 10 (none created)

## Accomplishments

- `update_patient` writes only when a cleaned value differs; the edit form does not call it when nothing changed.
- `App.vue` saves the open note, reads the status, sends, and asks. "Keep open" is first and focused.
- A dialog under another one gets no keys and takes no focus.
- The smoke test answers the close question.

## Task Commits

1. **Task 1: Saving an unchanged patient changes nothing (TDD)**
   - `6556761` test: failing tests for saving an unchanged patient
   - `8d7a944` feat: leave an unchanged patient untouched on save
2. **Task 2: Closing sends first, and asks when something stays behind (TDD)**
   - `f9bb20f` test: failing tests for the question when closing with unsent changes
   - `19f780e` test: give each rename in the stamp test a new name
   - `552c972` feat: send before closing, and ask when something stays behind

## TDD Gate Compliance

Both tasks have a RED `test` commit followed by a GREEN `feat` commit.

- RED task 1: 2 core tests failed because the row turned `pending`; 3 form tests failed because `updatePatient` was called.
- RED task 2: 21 tests failed on assertions or on the missing dialog, 30 passed.

## Verification

| Check | Result |
|-------|--------|
| `npm run verify` | exit 0: build, 7 script tests, 460 web tests, Worker typecheck, 82 Worker tests, 166 core tests (2 Worker integration tests ignored by design), clippy |
| `npm run app:build` | exit 0 (builds only, nothing was launched) |
| `node --check scripts/app-smoke.mjs` | exit 0 |
| `node scripts/app-smoke.mjs` | **NOT RUN**: the user's instruction, it moves the development data folder |
| `node scripts/core-integration.mjs` | not run: the plan does not require it |
| Close question texts against UI-SPEC screen 6 | identical |
| Layout at 1024x640 and 150% scaling | not checked |

No package was added or upgraded, nothing under `src-tauri/` or `worker/` changed, and the version is unchanged.

## Decisions Made

See `key-decisions`.

## Deviations from Plan

**1. [Rule 3 - Blocking] The worktree was forked from a stale base**
- **Found during:** before Task 1
- **Issue:** HEAD was `c663ade`, with no source code.
- **Fix:** `git merge --ff-only main` to `c33faf7`. The branch had no commits of its own.

**2. [Rule 1 - Bug] A stamp test relied on a save without a change**
- **Found during:** Task 2, full verify (the cause is Task 1)
- **Issue:** `the_stamp_keeps_its_form_across_a_second_and_a_year` renamed a patient to the same name three times and expected a new stamp each time. Task 1's filtered run (`patients::`) did not include it.
- **Fix:** each rename uses a new name. `crates/core/src/sync_tests.rs` is not in `files_modified`.
- **Committed in:** `19f780e`

**Total deviations:** 2. **Impact:** none on the product.

## Known limits

- The dialog title changing from "Sending" to "not sent" is not announced to a screen reader; UI-SPEC lists no announcement for it.
- A form in which something was changed still writes all its fields, so it replaces an edit the other unit made while it was open (newest edit wins per row).

## Issues Encountered

None.

## Requirements

`REQUIREMENTS.md` is not marked: `requirements.ready-ids` reports both IDs as blocked, because sibling plans also declare them. `requirements-completed` above copies the plan's field as the template requires.

## User Setup Required

None.

## Next Phase Readiness

The unrun smoke test is entry 4 in `.planning/WINDOWS.md`. It blocks `/gsd-ship` until the test is run or the entry waived. It should run once, after the user allows it, before the two-PC check.

---
*Phase: 04-cross-unit-sync*
*Completed: 2026-12-30*

## Self-Check: PASSED
