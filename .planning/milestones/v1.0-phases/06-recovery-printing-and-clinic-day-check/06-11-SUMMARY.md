---
phase: 06-recovery-printing-and-clinic-day-check
plan: 11
subsystem: ui
tags: [trash, restore, vue, sync]

requires:
  - phase: 06-recovery-printing-and-clinic-day-check
    provides: "06-01 and 06-10: the Trash page, listTrash with TrashNote, restore of a visit or a case file"
provides:
  - "Trash page with the note column and its loading, empty, failed and changed states"
  - "NotePreview.vue: the note lines of a collapsed card, used by VisitCard and Trash"
  - "ListSpinner.vue: the list spinner with its words as a property, used by Home and Trash"
affects: [06-12]

actuals:
  tokens: 23098
  basis: touched
  tasks: 1
  commits: 2
plan_head_before: 47b8da85a8f0b213ffe78a47aa22321019e277e2
plan_head_after: e4b17c5b0a6fb8e290381c749db822701149ac9a

tech-stack:
  added: []
  patterns:
    - "A page that reads on load and on sync counts loads and comparisons apart, so a comparison never discards a load"

key-files:
  created:
    - src/components/NotePreview.vue
    - src/components/ListSpinner.vue
  modified:
    - src/views/TrashView.vue
    - src/views/TrashView.test.ts
    - src/components/VisitCard.vue
    - src/views/HomeView.vue

key-decisions:
  - "If the read after a restore fails, Trash shows 'Could not load Trash.' with 'Try again' instead of the old rows, so it can never claim to be empty"
  - "The Trash spinner reads 'Loading Trash'; the UI spec gives no words for it"

patterns-established:
  - "The note of a record is previewed only through NotePreview, which passes it through sanitize and plainText"

requirements-completed: [REQ-trash-restore]

coverage:
  - id: D1
    description: "Each Trash row shows the start of its note, or that of the newest visit of a case file; hostile markup shows as text"
    requirement: REQ-trash-restore
    verification:
      - kind: unit
        ref: "src/views/TrashView.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Loading, empty, load-failure, restoring, restore-failure and Refresh notice states of the Trash page"
    requirement: REQ-trash-restore
    verification:
      - kind: unit
        ref: "src/views/TrashView.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Home's spinner and the collapsed visit cards read as before after moving into shared components"
    verification:
      - kind: unit
        ref: "src/views/HomeView.test.ts, src/components/VisitList.test.ts (unchanged)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Look of the Trash table with the note column, the spinner and the collapsed cards in the real window"
    requirement: REQ-trash-restore
    verification: []
    human_judgment: true
    rationale: "No test looks at layout; the column widths and the ellipsis were not seen at 1024px or 150%"

duration: 3min
completed: 2026-12-31
status: complete
---

# Phase 6 Plan 11: The Trash Page Complete Summary

**Each Trash row now shows the start of its note, and the page says when it is loading, empty, unreadable, restoring or behind the other unit.**

## Performance

- **Duration:** about 3 min of editing and testing
- **Started:** 2026-12-30T19:50Z
- **Completed:** 2026-12-30T19:53Z (31 December, India)
- **Tasks:** 1
- **Files modified:** 6

## Accomplishments

- A Note column, built from the same component as a collapsed visit card
- Spinner, "Trash is empty" and "Could not load Trash." with "Try again"
- The list is read again after each restore, so a visit trashed before its case file shows up
- Rows that arrive by sync are offered by the Refresh notice and do not move the list

## Task Commits

1. **Task 1: The Trash page complete** - `2a333bc` (test), `e4b17c5` (feat)

## TDD and Verification

- RED: 14 of the 21 Trash tests failed.
- GREEN: `source scripts/dev-env.sh && npm run verify` exit 0 (764 web tests, the script tests, 116 Worker tests, 213 Rust tests with 10 ignored, clippy clean). `npm run build` exit 0.
- `HomeView` and `VisitList` tests pass without a change. No package file changed.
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

- The Trash page and the note column have not been looked at in the real window.

## Self-Check: PASSED
