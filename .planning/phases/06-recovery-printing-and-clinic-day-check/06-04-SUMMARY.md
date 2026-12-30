---
phase: 06-recovery-printing-and-clinic-day-check
plan: 04
subsystem: ui
tags: [trash, sync, soft-delete, vue]

requires:
  - phase: 06-recovery-printing-and-clinic-day-check
    provides: "06-10: in_trash from get_patient and the in-Trash page; 06-02: saves and patient edits go into trashed records"
provides:
  - "Case file page: notice and Open Trash when the other unit deletes it, actions off until it is restored"
  - "Writing card: the Trash line, for a deleted case file or a deleted visit, while saving goes on"
  - "VisitList reading(): each re-read says whether the written visit was in it"
  - "A trashed property on VisitList, VisitCard and VisitEditor for 06-06's Print buttons"
affects: [06-06, 06-12]

actuals:
  tokens: 53000
  basis: touched
  tasks: 2
  commits: 4
plan_head_before: f37ebd5f62f11a98b9d543117f6c59cbebf9f3ff
plan_head_after: 25ab9e904a7c3213bc04bd08013c3bf9290badaa

tech-stack:
  added: []
  patterns:
    - "In Trash is a page state of its own, never the failed notice; only a good read clears it"
    - "What a re-read says about the written visit counts only if the visit was stored before the read began"

key-files:
  created: []
  modified:
    - src/views/CaseFileView.vue
    - src/views/CaseFileView.test.ts
    - src/components/VisitList.vue
    - src/components/VisitList.test.ts
    - src/components/VisitCard.vue
    - src/components/VisitEditor.vue
    - src/components/VisitEditor.test.ts

key-decisions:
  - "A failed read while the case file is in Trash keeps the Trash notice and the actions stay off"
  - "Refresh pressed as the delete arrives puts focus on the patient name, as a successful Refresh does"

patterns-established:
  - "A button that starts something on a case file takes the trashed property as its disabled state"

requirements-completed: [REQ-trash-restore]

coverage:
  - id: D1
    description: "A case file deleted at the other unit: notice and Open Trash in the bar, actions off, Ctrl+N does nothing, all back after a restore"
    requirement: REQ-trash-restore
    verification:
      - kind: unit
        ref: "src/views/CaseFileView.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "The writing card shows the Trash line and every change is still stored, for a deleted case file or visit"
    requirement: REQ-trash-restore
    verification:
      - kind: unit
        ref: "src/components/VisitEditor.test.ts, src/components/VisitList.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "One deleted visit: Done keeps the card until Refresh, Edit removes it, an unstored new visit is not taken for a deleted one"
    requirement: REQ-trash-restore
    verification:
      - kind: unit
        ref: "src/components/VisitList.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Look and place of the bar notice and of the line in the writing card in the real window"
    requirement: REQ-trash-restore
    verification: []
    human_judgment: true
    rationale: "No test looks at layout; the app was not built as a window or opened for this plan"

duration: 4min
completed: 2026-12-31
status: complete
---

# Phase 6 Plan 04: The Other Unit Deletes What Is Open Summary

**The case file page now says in words that the other unit moved the open case file or visit to Trash, takes nothing off the screen, and goes on saving what is typed.**

## Performance

- **Duration:** about 4 min
- **Started:** 2026-12-30T19:55Z
- **Completed:** 2026-12-30T19:58Z (31 December, India)
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments

- A deleted case file shows "Moved to Trash at the other unit" and "Open Trash" in place of Refresh and Edit patient; New visit, Edit, Delete and Delete case file are disabled and Ctrl+N does nothing
- The open writing card says that typing is still saved, keeps its text and caret, and goes on saving
- A single deleted visit is told apart from one not stored yet; Done keeps its card until Refresh, and Edit on it removes it

## Task Commits

1. **Task 1: The whole case file was deleted** - `1c3529e` (test), `fd479f8` (feat)
2. **Task 2: One visit was deleted** - `0adb4e7` (test), `25ab9e9` (feat)

## TDD and Verification

- RED: 9 tests failed for Task 1. For Task 2, 6 failed: 5 for the missing behavior, 1 because the test itself did not expand the card it pressed, fixed before the commit.
- GREEN: `source scripts/dev-env.sh && npm run verify` exit 0 (785 web tests, 7 script tests, 116 Worker tests, 213 Rust unit tests with 10 ignored in all, clippy clean), run with the Task 2 code in place.
- The existing Refresh notice tests pass unchanged. No package file, core file or `app-smoke.mjs` changed. `scripts/app-smoke.mjs` was not run.

## The note from 06-10

Both parts are closed:

- "Could not refresh. Try again." on a case file deleted while open: closed by this plan.
- Saving patient details on a trashed patient: the core was already changed by 06-02. This plan adds a screen test: the edit form saves after the delete and the page then says the case file is in Trash.

## Decisions Made

See key-decisions above.

## Deviations from Plan

None in the behavior. Task 2 needed no change to `VisitEditor.vue`: the property added in Task 1 carries both cases.

## Issues Encountered

- A button that has focus when the delete arrives (Edit patient, or one that becomes disabled) is removed or disabled, so focus drops off it. The UI spec asks for the replacement; focus in a box is not touched.
- The memory adapter (preview and tests only) lists a visit written into a trashed case file under Today's Visits. The Rust core leaves it out. Not changed.

## User Setup Required

None - no external service configuration required. Nothing was deployed.

## Next Phase Readiness

- 06-06 gives its Print buttons the same `trashed` state, and Ctrl+P does nothing then.
- The notice and the line have not been looked at in the real window.

## Self-Check: PASSED
