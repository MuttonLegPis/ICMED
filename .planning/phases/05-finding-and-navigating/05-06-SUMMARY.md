---
phase: 05-finding-and-navigating
plan: 06
subsystem: ui
tags: [keyboard-shortcuts, ctrl-k, ctrl-n, ctrl-s, app-keydown, vitest]

requires:
  - phase: 05-finding-and-navigating
    provides: "05-01: search pop-up and searchOpen; 05-05: Home with tabs"
provides:
  - one window keydown listener in App.vue for Ctrl+K, Ctrl+N and Ctrl+S
  - useShortcut, runShortcut and saving in src/shortcuts.ts
  - "Saved" on Ctrl+S in a visit, read out to screen readers
affects: [05-07]

actuals:
  tokens: 46000
  basis: touched
  tasks: 2
  commits: 4
commits: 4
plan_head_before: 07935b7d4313fc3e9229381ba3792a8e9f0408ea
plan_head_after: f2c10792ab8e5e0a3e943a002c0fc4eb908ac181

tech-stack:
  added: []
  patterns:
    - "A screen registers what a key does with useShortcut; it never listens for the key itself"

key-files:
  created:
    - src/shortcuts.test.ts
  modified:
    - src/shortcuts.ts
    - src/App.vue
    - src/components/VisitEditor.vue
    - src/components/VisitList.vue
    - src/views/PatientFormView.vue
    - src/views/CaseFileView.vue
    - src/views/HomeView.vue
    - src/components/AppHeader.vue
    - src/components/SearchDialog.vue
    - src/components/TextField.vue

key-decisions:
  - "Ctrl+S in a visit with a bad date clears the visible status, so an old Saved does not stand beside a date that is not stored"
  - "The Saved for screen readers comes 100 ms after the press, so a second press with nothing to write is read again"

requirements-completed: [REQ-keyboard-shortcuts]

coverage:
  - id: D1
    description: "Ctrl+K searches and Ctrl+N starts the next patient or visit, by the Ctrl+K and Ctrl+N columns of the UI-SPEC table"
    requirement: "REQ-keyboard-shortcuts"
    verification:
      - kind: unit
        ref: "npm test -- shortcuts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Ctrl+S in a visit writes at once, says Saved also when nothing had changed, and leaves card, focus and caret"
    requirement: "REQ-keyboard-shortcuts"
    verification:
      - kind: unit
        ref: "npm test -- VisitEditor"
        status: pass
    human_judgment: false
  - id: D3
    description: "Ctrl+S on a patient form does what its Save button does, from every field"
    requirement: "REQ-keyboard-shortcuts"
    verification:
      - kind: unit
        ref: "src/shortcuts.test.ts#Ctrl+S"
        status: pass
    human_judgment: false
  - id: D4
    description: "No key loses or replaces typed text, and Saved never shows for text that is not stored"
    verification:
      - kind: unit
        ref: "npm test"
        status: pass
    human_judgment: true
    rationale: "The plan marks both prohibitions as judgment"
  - id: D5
    description: "The three keys in the real window: real key presses, a Gujarati layout, no browser action, Saved read out by a screen reader"
    verification: []
    human_judgment: true
    rationale: "Only jsdom was used; 05-07 sends the keys to the real windows, and a screen reader and a Gujarati layout need a person"

duration: 9min
completed: 2026-12-30
status: complete
---

# Phase 5 Plan 06: Keyboard shortcuts Summary

**Ctrl+K searches, Ctrl+N starts the next patient or visit and Ctrl+S saves, from one listener that only does what the buttons do**

## Performance

- **Duration:** about 9 min from the first edit to the last code commit, plus reading before it
- **Completed:** 2026-12-30T16:35:52Z
- **Tasks:** 2
- **Files modified:** 13

## Accomplishments
- Ctrl+K and Ctrl+N work on every unlocked screen by the UI-SPEC table; nothing happens over a dialog, while a patient form saves, or on Setup, Login and the start-up error
- Ctrl+S stores the visit at once and says "Saved", also when nothing had changed
- Ctrl+S on a patient form is its Save button

## Task Commits

1. **Task 1: One listener, Ctrl+K and Ctrl+N** - `8aa1870` (test), `dd259e5` (feat)
2. **Task 2: Ctrl+S saves the visit or the patient** - `d144e5d` (test), `f2c1079` (feat)

## Verification
- `npm test`: 689 passed. Also run 18 times, three at a time, all passed
- `npm run build` (with `vue-tsc`): passed
- `App.vue` has the only listener for the three keys
- The existing save-timing tests in `VisitEditor.test.ts` pass unchanged
- RED first: 41 new tests failed before Task 1, 26 before Task 2 (inspected by hand; `check tdd-red-evidence` was not run)
- Not run: `scripts/app-smoke.mjs` and cargo, as the plan says; 05-07 runs the smoke test

## Decisions Made
See `key-decisions` above.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `TextField.vue` needed a `select`**
- **Found during:** Task 1
- **Issue:** The field exposed only `focus`, and the file was not in the plan's list
- **Fix:** Added `select()` beside it, used by `SearchDialog.vue`
- **Committed in:** `dd259e5`

**2. [Rule 2 - Missing Critical] "Saved" could stay beside a date that is not stored**
- **Found during:** Task 2
- **Issue:** A status from an earlier save would have stayed after Ctrl+S with a bad date
- **Fix:** Ctrl+S clears the status then; the announcement is also skipped if something was typed in its 100 ms
- **Committed in:** `f2c1079`

**Total deviations:** 2 auto-fixed (1 blocking, 1 missing critical)
**Impact on plan:** No scope added.

## Issues Encountered
- One new test failed now and then under load: jsdom drops focus from a disabled field at a time of its own. The test now focuses the heading first (`d144e5d`)
- Unchanged from Phase 3: the automatic save still shows "Saved" when text is typed beside a bad date. The text is stored, under the last good date, and the date message stays

## Known Stubs
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- 05-07 can drive the keys with `pressCtrl` in `app-smoke.mjs`, which sends `code` and Ctrl
- To try by hand: a real Gujarati layout, and a screen reader on a second Ctrl+S

---
*Phase: 05-finding-and-navigating*
*Completed: 2026-12-30*

## Self-Check: PASSED

The four task commits are on `main`, `src/shortcuts.test.ts` exists, and the coverage block parses (3 auto-pass, 2 for a human).
