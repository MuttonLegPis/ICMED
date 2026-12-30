---
phase: 05-finding-and-navigating
plan: 05
subsystem: ui
tags: [todays-visits, india-day, home-tabs, midnight-renewal, app-smoke]

requires:
  - phase: 05-finding-and-navigating
    provides: "05-02: visit index and search; 05-04: Home frame, one loader, homeState, backToList in app-smoke.mjs"
provides:
  - list_todays_visits from the core, one row per patient, filtered by each visit's unit
  - Home opening on Today's visits, renewed at India's midnight and on window focus
  - formatIstTime, homeState.tab, today's columns in PatientTable
  - both Home tabs and criterion 3 seen in real windows of both units
affects: [05-06, 05-07]

actuals:
  tokens: 91000
  basis: touched
  tasks: 3
  commits: 5
commits: 5
plan_head_before: f40505f529e5bddc8b1eff09d2d4ab21b77ea3da
plan_head_after: 987214c610162276eeaa51ac838fe60989813226

tech-stack:
  added: []
  patterns:
    - "A day's list keeps the India day it was asked for; a later day drops the rows before reading again"
    - "app-smoke.mjs waits for the caption of the tab, as an empty list has no table"

key-files:
  created: []
  modified:
    - crates/core/src/visits.rs
    - crates/core/src/patients.rs
    - src-tauri/src/commands.rs
    - src/adapters/memory.ts
    - src/views/HomeView.vue
    - src/views/HomeView.test.ts
    - src/components/PatientTable.vue
    - src/ist-date.ts
    - src/home-state.ts
    - scripts/app-smoke.mjs

key-decisions:
  - "When India's day changes, yesterday's rows are removed before the new read, so a failed read shows the error with no rows"
  - "An answer for Today that arrives after midnight is discarded and asked for again"
  - "The core reads visits without joining patients and skips a row whose patient is trashed or not arrived"

requirements-completed: [REQ-home-todays-visits, REQ-case-file-browser]

coverage:
  - id: D1
    description: "Today's visits from the core: India's day, one row per patient, newest first, filtered by the visit's unit"
    requirement: "REQ-home-todays-visits"
    verification:
      - kind: unit
        ref: "cargo test -p icmed-core --lib visits::"
        status: pass
    human_judgment: false
  - id: D2
    description: "Home opens on Today's visits with tabs, shared unit filter, columns, empty and failure states, and Back to the same tab and row"
    requirement: "REQ-home-todays-visits"
    verification:
      - kind: unit
        ref: "npm test -- HomeView"
        status: pass
      - kind: e2e
        ref: "node scripts/app-smoke.mjs"
        status: pass
    human_judgment: false
  - id: D3
    description: "The list renews at midnight and after sleep, and never shows yesterday's list as today's"
    requirement: "REQ-home-todays-visits"
    verification:
      - kind: unit
        ref: "src/views/HomeView.test.ts#at midnight in India the date and the list are read again, every night"
        status: pass
    human_judgment: true
    rationale: "The plan marks the prohibition as judgment; midnight and sleep were tested with fake timers only, not in WebView2"
  - id: D4
    description: "Markup in a note from either unit is not run or rendered in the Treatment cell"
    requirement: "REQ-home-todays-visits"
    verification:
      - kind: unit
        ref: "src/views/HomeView.test.ts#the treatment %s is shown as one line of text"
        status: pass
    human_judgment: true
    rationale: "The plan marks this prohibition as judgment"
  - id: D5
    description: "Today's table fits with the unit column at 1024x640, 125% and 150% scaling"
    verification:
      - kind: manual_procedural
        ref: "one-off screenshot in the smoke run, window emulated at 1024x640 CSS px, scale 1: scrollWidth equals clientWidth"
        status: pass
    human_judgment: true
    rationale: "The plan marks this as backstop; real Windows scaling of 125% and 150% was not tried"
  - id: D6
    description: "Both lists and criterion 3 in real windows of both units"
    requirement: "REQ-case-file-browser"
    verification:
      - kind: e2e
        ref: "node scripts/app-smoke.mjs"
        status: pass
    human_judgment: false

duration: 10min
completed: 2026-12-30
status: complete
---

# Phase 5 Plan 05: Today's visits on Home Summary

**Home now opens on who was seen today (time, code, name, age, gender, treatment, unit), renewed at India's midnight, with both tabs proven in real windows of both units**

## Performance

- **Duration:** about 10 min from the first edit, plus reading before it
- **Started:** 2026-12-30T16:18:53Z (first edit)
- **Completed:** 2026-12-30T16:30:00Z
- **Tasks:** 3
- **Files modified:** 17

## Accomplishments
- `list_todays_visits` from core to page, one row per patient, unit filter on each visit
- Home has two tabs on one loader; Today renews at midnight and on window focus
- The smoke test walks Today's visits, the tabs and criterion 3 in both units' windows

## Task Commits

1. **Task 1: Today's visits from the core** - `5853baf` (test), `5331fcf` (feat)
2. **Task 2: Home opens on Today's visits** - `fa00448` (test), `f8ca6c4` (feat)
3. **Task 3: Both lists in the real windows** - `987214c` (test)

## Verification
- `npm run verify`: exit 0 (7 script tests, 610 page tests, 83 Worker tests, 191 core tests with 1 ignored, 2 ignored in another target, clippy)
- `node scripts/app-smoke.mjs`: exit 0, "app smoke passed", including the three new steps. No icmed process and nothing on port 8787 afterwards
- The query uses `visits_visit_date` (checked with `EXPLAIN QUERY PLAN` on the migrations)
- `HomeView.vue` and `PatientTable.vue` have no `v-html`

**RED evidence:** Rust, 8 new tests failed against a stub returning an empty list (inspected by hand; the classifier has no cargo adapter). Page, 2 adapter tests and then 23 Home and date tests failed against stubs; `check tdd-red-evidence` was run on the `formatIstTime` test only and answered `RED_EVIDENCE_OK`.

## Decisions Made
See `key-decisions` above.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] Yesterday's rows could stay under Today's visits**
- **Found during:** Task 2
- **Issue:** A failed read at midnight, or an answer still on its way at midnight, would have left the old day's rows
- **Fix:** A day change removes the rows first (so here the old rows do not stay while loading); a late answer is asked for again
- **Files modified:** `src/views/HomeView.vue`
- **Committed in:** `f8ca6c4`

**2. [Rule 1 - Bug] The 05-04 `backToList` helper waited for a table head**
- **Found during:** Task 3
- **Issue:** An empty filtered list has no table, so the helper could not wait for it
- **Fix:** It waits for the tab's caption with no spinner
- **Files modified:** `scripts/app-smoke.mjs`
- **Committed in:** `987214c`

### Other notes
- The All case files tests select their tab through `homeState` in `beforeEach`, not by a press.
- `get_patient` and the today query share the new `patient_by_id`.
- `src/App.test.ts`, listed in the plan, needed no change.

**Total deviations:** 2 auto-fixed (1 missing critical, 1 bug)
**Impact on plan:** No scope added.

## Issues Encountered
- Vadodara does not ask "There is already a visit today" for a visit written at Vasna (the question counts the own unit only), so the new smoke step presses New visit alone. Found by reading `VisitList.vue` before the run.

## Known Stubs
None.

## User Setup Required
None. The smoke run moved the development data folders to `com.icmed.clinic.dev.smoke-backup-1798647868137` and `com.icmed.clinic.dev2.smoke-backup-1798647868138` in `%LOCALAPPDATA%`; the current folders hold test data.

## Next Phase Readiness
- 05-06 and 05-07 can build on the two tabs. `app-smoke.mjs` now has `back`, `backToList`, `showTab` and `rowOf`.

---
*Phase: 05-finding-and-navigating*
*Completed: 2026-12-30*

## Self-Check: PASSED

The five task commits are on `main`, the modified files exist, and the coverage block parses (3 auto-pass, 3 for a human).
