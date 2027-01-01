---
phase: 03-visit-notes
plan: 03
subsystem: ui
tags: [vue, visit-history, dialog, ist-date, sanitizer]

requires:
  - phase: 03-visit-notes
    provides: VisitList, VisitEditor (flush, focus, saved, done), VisitCard, sanitize and plainText from plan 01
provides:
  - Collapsing visit cards with Complain and Treatment previews and Edit
  - Load failure with Try again on the Visits section
  - One writing card at a time, saved and closed before another opens
  - The question before a second visit on one day at one unit
affects: [03-04, 03-05, phase-6-trash]

actuals:
  tokens: 28000
  basis: touched
  tasks: 2
  commits: 4
plan_head_before: 3f496c8d6c6f8aa87ccfb7739f3e612c7c8ebe73
plan_head_after: dd72c002d40a0502bfd307026822483705a14903

tech-stack:
  added: []
  patterns:
    - "Actions that wait on a save run through once() in VisitList, so a second click is ignored"
    - "Dialog backdrop has z-index 2, above the case file's patient bar"

key-files:
  created: []
  modified:
    - src/components/VisitCard.vue
    - src/components/VisitList.vue
    - src/components/VisitList.test.ts
    - src/components/AppDialog.vue

key-decisions:
  - "New visit on a not yet stored new card saves first, and keeps that card if it is still not stored, so typed text counts as today's visit and an untouched card is not replaced"
  - "Closing the writing card clears the new-visit mark, so Edit of a visit added earlier passes is-new as false and does not scroll it to the top"

patterns-established:
  - "Card previews are text interpolation of plainText(sanitize(...)); sections are v-html of sanitize(...)"

requirements-completed: [REQ-visit-history, REQ-visit-entry]

coverage:
  - id: D1
    description: "Visits are listed newest first as cards that open and close, with the newest open and one-line previews on the rest"
    requirement: REQ-visit-history
    verification:
      - kind: unit
        ref: "src/components/VisitList.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Nothing but the heading before the answer, and a failed load can be tried again with focus kept"
    requirement: REQ-visit-history
    verification:
      - kind: unit
        ref: "src/components/VisitList.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Stored markup with scripts, handlers or styles shows as allowed formatting only, in previews and sections"
    requirement: REQ-visit-history
    verification:
      - kind: unit
        ref: "src/components/VisitList.test.ts#hostile markup shows as text, without attributes, in the preview and in the section"
        status: pass
    human_judgment: false
  - id: D4
    description: "Edit changes one visit at a time: the open card is saved and closed first, and an unchanged edit writes nothing"
    requirement: REQ-visit-entry
    verification:
      - kind: unit
        ref: "src/components/VisitList.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "New visit asks whether to edit today's visit or add a second one, by the India date and this unit"
    requirement: REQ-visit-entry
    verification:
      - kind: unit
        ref: "src/components/VisitList.test.ts"
        status: pass
    human_judgment: false
  - id: D6
    description: "Look of the cards, the preview ellipsis and the dialog over the patient bar in the real window"
    requirement: REQ-visit-history
    verification: []
    human_judgment: true
    rationale: "jsdom has no layout or stacking; plan 03-04 checks these cards in the real window"

duration: 2min
completed: 2026-12-30
status: complete
---

# Phase 3 Plan 03: Visit history cards Summary

**A patient's visits are collapsing cards that can be scanned, opened and edited one at a time, and a second visit on one day is added only after the doctor chooses it.**

## Performance

- **Duration:** about 2 min from the first commit's setup (reading before it is not counted)
- **Started:** 2026-12-29T20:15:52Z
- **Completed:** 2026-12-29T20:17:39Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments

- The newest visit is open when the case file loads; older ones show their date, Complain and Treatment on one line each.
- A failed load can be tried again without leaving the page.
- Edit reopens any visit in place, after saving and closing the one being written.
- New visit asks first when this unit already has a visit dated today in India.

## Task Commits

1. **Task 1: Cards that collapse, with previews and load states** - `cd33202` (test), `ec3b96c` (feat)
2. **Task 2: Edit, one card at a time, and the question about today** - `f1d5e17` (test), `dd72c00` (feat)

**Plan metadata:** the commit that adds this file.

## TDD record

- Task 1 RED: 9 tests failed, 12 passed.
- Task 2 RED: 14 tests failed, 22 passed.

## Verification

- `npm test` passed: 311 tests in 16 files. `npm run build` (with `vue-tsc`) exited 0.
- Not run: `npm run app:build && node scripts/app-smoke.mjs`, and the Rust and Worker tests (no file of theirs changed). The real-window check is in plan 03-04.

## Decisions Made

See `key-decisions` above.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None.

## Next Phase Readiness

- 03-04: check the cards, the preview ellipsis and the dialog over the patient bar in the real window. The `z-index` has no automated test.
- 03-05: Edit passes `is-new` as false, so a visit opened with "Edit today's visit" gets no footnote banner or Repeat button, as the UI contract asks.

## Self-Check: PASSED

The four modified files and the four task commits exist; the coverage block parses with no errors.
