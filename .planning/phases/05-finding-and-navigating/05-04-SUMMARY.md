---
phase: 05-finding-and-navigating
plan: 04
subsystem: ui
tags: [case-file-list, sorting, paging, kept-view-state, vue-router, intersection-observer]

requires:
  - phase: 05-finding-and-navigating
    provides: "05-01: CaseFileRow, formatShortDate, .visually-hidden; 05-03: listCaseFiles on both adapters"
provides:
  - All case files on Home, with sorting headers, the unit filter and paging
  - SegmentedControl, shared by Gender and the unit filter
  - "home-state.ts: homeState, homeAtTop, resetHomeState, so Back returns to the same place"
  - a tab row in Home with one button, ready for Today's visits
affects: [05-05, 05-06, 05-07]

actuals:
  tokens: 67000
  basis: touched
  tasks: 2
  commits: 4
plan_head_before: 784cc05a8b02cb5e503fffee0b6a1e7c55c74fd9
plan_head_after: 6f44fdf2f05c932e736de4aff853d2a95c8a64fd

tech-stack:
  added: []
  patterns:
    - "A list keeps each good answer with the query it was for; caption, arrow and empty text come from that"
    - "A request counter drops the answer to an earlier choice; only the paging signal waits for a running load"
    - "View state is saved in onBeforeRouteLeave, because the router scrolls to the top before unmount"

key-files:
  created:
    - src/components/SegmentedControl.vue
  modified:
    - src/views/HomeView.vue
    - src/views/HomeView.test.ts
    - src/components/PatientTable.vue
    - src/views/PatientFormView.vue
    - src/home-state.ts
    - src/adapters/DataAdapter.ts
    - src/adapters/desktop.ts
    - src/adapters/memory.ts
    - crates/core/src/patients.rs
    - src-tauri/src/commands.rs
    - scripts/app-smoke.mjs
    - docs/windows-checklist.md

key-decisions:
  - "The next page starts after the rows read, not the rows kept, so a page that repeats rows added by sync is never asked for again"
  - "homeState also holds openedInView: the opened row is scrolled into view only if it was on the screen when Home was left"
  - "A failed new sort or filter scrolls its message into view, so it cannot pass for a list that found nobody"

patterns-established:
  - "A sync revision that arrives during a load is compared after it"

requirements-completed: [REQ-case-file-browser]

coverage:
  - id: D1
    description: "All case files with Name, Code, Last visit and Unit, every header sorting, and the unit filter starting on the logged-in unit"
    requirement: "REQ-case-file-browser"
    verification:
      - kind: unit
        ref: "npm test -- HomeView"
        status: pass
    human_judgment: false
  - id: D2
    description: "Paging, spinner, empty texts, failed loads and the Refresh notice never make a patient seem missing"
    requirement: "REQ-case-file-browser"
    verification:
      - kind: unit
        ref: "npm test -- HomeView"
        status: pass
    human_judgment: true
    rationale: "The plan marks this prohibition as verified by judgment; the spinner was not looked at in the real window"
  - id: D3
    description: "Back returns to the same filter, sort, rows, scroll place and highlighted row"
    requirement: "REQ-case-file-browser"
    verification:
      - kind: integration
        ref: "src/views/HomeView.test.ts#Back returns to the same filter, sort, rows, scroll place and row"
        status: pass
    human_judgment: true
    rationale: "jsdom has no layout: real scrolling and scrollIntoView under the sticky header were not tried in WebView2"
  - id: D4
    description: "The recent list and the code lookup are gone from core, commands and adapters"
    verification:
      - kind: other
        ref: "git grep of the plan's acceptance pattern: no match; npm run verify"
        status: pass
    human_judgment: false
  - id: D5
    description: "Long names wrap and nothing scrolls sideways at 1024x640, 125% and 150% scaling"
    requirement: "REQ-case-file-browser"
    verification: []
    human_judgment: true
    rationale: "The plan marks this as backstop; the real window was not looked at"
  - id: D6
    description: "The app smoke script waits for the new list"
    verification:
      - kind: other
        ref: "node --check scripts/app-smoke.mjs"
        status: pass
    human_judgment: true
    rationale: "The script was not run, as the plan says; 05-05 runs it"

duration: 11min
completed: 2026-12-30
status: complete
---

# Phase 5 Plan 04: All case files on Home Summary

**Home now lists every case file by last visit, sortable and filtered by registering unit, returns to the same row after Back, and the recent list and code lookup are deleted**

## Performance

- **Duration:** about 11 min
- **Started:** 2026-12-30T14:55:00Z
- **Completed:** 2026-12-30T15:06:00Z
- **Tasks:** 2
- **Files modified:** 18

## Accomplishments
- All case files with sorting headers, the unit filter, 50 rows a page, spinner, empty and failure states, and the Refresh notice
- Filter, sort, scroll place, loaded rows and the highlighted row are kept until the app closes; a registration goes back to the top
- `list_recent_patients` and `find_patient_by_code` removed with their commands, adapter calls, type and tests

## Task Commits

1. **Task 1: Home shows All case files** - `1e132ee` (test, red: 41 of 47 failed), `7814cef` (feat)
2. **Task 2: Back returns to the same place** - `e047086` (test, red: 11 of 58 failed), `6f44fdf` (feat)

The red commit of Task 2 holds a stub `homeState`, so the tests run and fail on their assertions.

## Verification
- `npm test -- HomeView`: 58 passed
- `npm test -- PatientFormView`: 57 passed, the test file unchanged
- `npm run verify`: exit 0 (7 script tests, 585 page tests, 83 Worker tests, 183 core tests with 1 ignored, 2 ignored in another target, clippy)
- `node --check scripts/app-smoke.mjs`: exit 0. The smoke test itself was not run
- `git grep` of the acceptance pattern: no match
- RED evidence: `check tdd-red-evidence` answered `RED_EVIDENCE_OK` for one target test of each task

## Decisions Made
See `key-decisions` above.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] A failed new sort or filter was off the screen**
- **Found during:** Task 1
- **Issue:** The change scrolls to the top and the message is below 50 rows, so the old rows stood under the new filter button with no visible error
- **Fix:** The message is scrolled into view
- **Verification:** "a failed re-sort keeps the rows, brings the message into view..."
- **Committed in:** `7814cef`

**2. [Rule 1 - Bug] The plan's state could not tell a moved row from a place the doctor scrolled to**
- **Found during:** Task 2
- **Issue:** Scrolling the highlighted row into view on every return would lose the saved place after a cancelled form
- **Fix:** `homeState.openedInView`, a field the interface block does not have
- **Verification:** "a place that the doctor scrolled to, away from the opened row, is kept"
- **Committed in:** `6f44fdf`

### Other notes
- `docs/windows-checklist.md` named "Recent patients" and "Find by patient code"; corrected.
- The buttons of `SegmentedControl` got side padding, so the filter is not squeezed to its text. The widths on the patient form stay equal.
- "Try again" after a failed new sort shows the spinner below the rows, where the button was.

**Total deviations:** 2 auto-fixed (1 missing critical, 1 bug)
**Impact on plan:** One extra field in the kept state; no scope added.

## Issues Encountered
- The RED classifier rejects Vitest TAP output with multi-line values as malformed, so it was run on a test whose first failure fits one line.

## Known Stubs
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- 05-05 adds "Today's visits" as the first tab. `homeState` has no tab field yet, and the loader and `compare` in `HomeView.vue` are the place for the second query.
- 05-05 runs `scripts/app-smoke.mjs`; its new `backToList` helper has not run.

---
*Phase: 05-finding-and-navigating*
*Completed: 2026-12-30*

## Self-Check: PASSED

`SegmentedControl.vue` and `home-state.ts` exist, commits `1e132ee`, `7814cef`, `e047086` and `6f44fdf` are on `main`, and the coverage block parses.
