---
phase: 05-finding-and-navigating
plan: 02
subsystem: ui
tags: [search, combobox, keyboard, focus, caret, vue]

requires:
  - phase: 05-finding-and-navigating
    provides: "05-01: SearchDialog, one request in flight, search_patients in both adapters"
provides:
  - Down, Up and Enter on the search field, with combobox and listbox roles
  - Enter opens only a result of the text in the field
  - AppDialog prop `top`; the search pop-up starts 32px from the top of the window
  - the caret or selection of a note box is back after the pop-up closes
affects: [05-05, 05-06, 05-07]

actuals:
  tokens: 22000
  basis: touched
  tasks: 2
  commits: 4
plan_head_before: d6d2e0b09a124747006c03ade80566a22f2b692a
plan_head_after: 1c9d85cc527d7214213d1c9fce9063a6a7619afd

tech-stack:
  added: []
  patterns:
    - "A dialog that must give back a caret copies the range at setup and restores it on unmount, after AppDialog has returned focus"

key-files:
  created:
    - src/components/SearchDialog.test.ts
  modified:
    - src/components/SearchDialog.vue
    - src/components/AppDialog.vue
    - src/components/shell-components.test.ts

key-decisions:
  - "An ignored answer does not count as answered, so Enter compares the field with the text of the results on screen"
  - "Moving the highlight scrolls the row into view, so Enter never opens a row that is out of sight"

patterns-established:
  - "Late answers are tested with promises the test resolves itself"

requirements-completed: [REQ-instant-search]

coverage:
  - id: D1
    description: "Down, Up, Enter and a click choose a result; Home, End, Left, Right and input method composing are left alone"
    requirement: "REQ-instant-search"
    verification:
      - kind: unit
        ref: "src/components/SearchDialog.test.ts#Down and Up move the highlight and stop at the ends, and Enter opens that patient"
        status: pass
      - kind: unit
        ref: "src/components/SearchDialog.test.ts#a click opens the clicked patient and leaves the focus in the field"
        status: pass
    human_judgment: false
  - id: D2
    description: "Enter opens only a result of the text now in the field; an answer for older text is neither shown nor opened"
    requirement: "REQ-instant-search"
    verification:
      - kind: unit
        ref: "src/components/SearchDialog.test.ts#Enter opens nothing of an older text after an answer in between was ignored"
        status: pass
      - kind: unit
        ref: "src/components/SearchDialog.test.ts#a waiting Enter is dropped when the text changes, until the next Enter"
        status: pass
    human_judgment: true
    rationale: "The plan marks the prohibition (never open a patient the doctor did not choose) as verified by judgment"
  - id: D3
    description: "Results, messages, the count announcement and the combobox roles as in UI-SPEC screen 4"
    requirement: "REQ-instant-search"
    verification:
      - kind: unit
        ref: "npm test -- SearchDialog"
        status: pass
    human_judgment: true
    rationale: "No screen reader was run; the listbox name and the announcements are asserted as attributes and text only"
  - id: D4
    description: "Escape or Close gives focus and caret or selection back, also in the middle of a note"
    requirement: "REQ-instant-search"
    verification:
      - kind: unit
        ref: "src/components/SearchDialog.test.ts#%s gives a note box its focus and the selection %i to %i back"
        status: pass
    human_judgment: true
    rationale: "jsdom does not move the selection on focus as WebView2 does; the test removes it by hand. Typing on in the real window was not tried"
  - id: D5
    description: "The pop-up starts 32px from the top of the window, so the field does not move as results change"
    requirement: "REQ-instant-search"
    verification:
      - kind: unit
        ref: "src/components/shell-components.test.ts#top aligns it at the top, and without it nothing changes"
        status: pass
    human_judgment: true
    rationale: "jsdom has no layout; only the class is asserted"

duration: 1min
completed: 2026-12-30
status: complete
---

# Phase 5 Plan 02: Finish the search pop-up Summary

**The search pop-up works by keyboard, Enter opens only a result of the text in the field, and closing it puts the caret back in the middle of the note**

## Performance

- **Duration:** 1 min between the first command and the last commit. The reading before it and the writing of the first test file are not in that figure.
- **Started:** 2026-12-30T14:32:00Z
- **Completed:** 2026-12-30T14:33:10Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments
- Down, Up, Enter and click choose a result; the field is a combobox over a listbox
- A late answer can no longer make Enter open a patient of an older text
- The pop-up sits at the top of the window and gives back focus and caret

## Task Commits

1. **Task 1: Choose a result by keyboard** - `38d3422` (test, red), `a9b5db3` (feat)
2. **Task 2: The pop-up opens at the top and gives the place back** - `1ed2cf4` (test, red), `1c9d85c` (feat)

Red runs: task 1 had 8 failed and 23 passed; task 2 had 6 failed and 44 passed. The tests that passed at once cover what 05-01 already did and, in task 2, the input, button and removed-box cases.

## Verification
- Task 1: `npm test -- SearchDialog App` 151 passed, `npm run typecheck` clean
- Task 2: `npm test -- SearchDialog` 39 passed, `npm test -- shell-components` 11 passed, `npm test` 567 passed in 18 files, `npm run build` succeeded
- Only `SearchDialog.vue` passes `top` to `AppDialog`
- No cargo and no smoke test, as the plan says; 05-05 runs them

## Decisions Made
See `key-decisions` above.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Enter could open a patient of an older text**
- **Found during:** Task 1
- **Issue:** The loop from 05-01 recorded a text as answered even when it ignored that answer. Typing back to that text before the newest answer arrived, then Enter, opened the first result of a still older text.
- **Fix:** A text counts as answered only when its results or failure are shown
- **Files modified:** `src/components/SearchDialog.vue`
- **Verification:** "Enter opens nothing of an older text after an answer in between was ignored" failed before and passes after
- **Committed in:** `a9b5db3`

**2. [Rule 2 - Missing critical] The highlighted row could be out of sight**
- **Found during:** Task 1
- **Issue:** `aria-activedescendant` does not scroll; in a short window Down could highlight a row below the fold
- **Fix:** `scrollIntoView({ block: 'nearest' })` on the highlighted row
- **Committed in:** `a9b5db3`

### Other notes
- The listbox is named "Patients" (`aria-label`); the UI-SPEC gives no name for it.
- Added the UI-SPEC's 4px between a result's name and its detail line.
- A failed text is asked again on the next keystroke even when the doctor types back to it.

---

**Total deviations:** 2 auto-fixed (1 bug, 1 missing critical)
**Impact on plan:** None on scope.

## Issues Encountered
None.

## Known Stubs
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- 05-05 and 05-07 should check in the real window: the field stays put while results change, typing goes on in a note after Escape, and Down keeps the highlighted row in view at 150% scaling.
- 05-06 adds Ctrl+K. With the pop-up open it selects the search text.
- REQ-instant-search stays open until the other plans that declare it are done.

---
*Phase: 05-finding-and-navigating*
*Completed: 2026-12-30*

## Self-Check: PASSED

`SearchDialog.test.ts` exists, commits `38d3422`, `a9b5db3`, `1ed2cf4`, `1c9d85c` are on `main`, and the coverage check reports no errors.
