---
phase: 02-patients-and-case-files
plan: 04
subsystem: patients
tags: [rust, rusqlite, tauri, vue, vue-router, accessibility]

requires:
  - phase: 02-patients-and-case-files
    provides: SELECT_PATIENT, register and get (02-01); PatientCode, ageText, GENDER_LABELS and the case file page (02-03)
provides:
  - ClinicCore list_recent_patients and find_patient_by_code, with their commands and adapter methods
  - PatientTable component
  - Home as the patient list, with lookup by code and a return to the same place after Back
  - Every screen starts scrolled to the top
affects: [02-05, 02-06, visits, patient-browser]

actuals:
  tokens: 36769
  basis: touched
  tasks: 3
  commits: 6
plan_head_before: 774ca2f664b4fab174f0a1701e57f82acf2f222c
plan_head_after: 3c6f2b72c0eec6e72b2781a11d2981a80bcbc4c5

tech-stack:
  added: []
  patterns:
    - "Lists of patients are read through one helper over SELECT_PATIENT"
    - "A typed code is read by one Rust function, parse_code"
    - "The router scrolls to the top on every screen change; a screen that restores a position does so itself afterwards"

key-files:
  created:
    - src/components/PatientTable.vue
    - src/home-state.ts
    - src/views/HomeView.test.ts
  modified:
    - crates/core/src/patients.rs
    - crates/core/src/lib.rs
    - src-tauri/src/commands.rs
    - src-tauri/src/lib.rs
    - src/adapters/DataAdapter.ts
    - src/adapters/desktop.ts
    - src/adapters/desktop.test.ts
    - src/adapters/memory.ts
    - src/views/HomeView.vue
    - src/router.ts
    - src/App.test.ts
    - scripts/app-smoke.mjs
    - docs/windows-checklist.md

key-decisions:
  - "The window scroll is reset in router.afterEach for every screen, so a case file opened from a scrolled list starts at the top"
  - "A mobile number is refused as a code because it is too large for a u32; no separate length rule"

patterns-established:
  - "A screen that uses IntersectionObserver is tested with a fake that reports once after each observe, as the real one does"

requirements-completed: [REQ-patient-codes, REQ-patient-registration]

coverage:
  - id: D1
    description: "Home lists this unit's patients newest first by code number, 50 at a time, and a click opens the case file"
    requirement: "REQ-case-file-page"
    verification:
      - kind: unit
        ref: "crates/core/src/patients.rs#the_recent_list_is_this_units_patients_by_code_number, patients_with_one_number_keep_one_order_by_id, two_pages_of_50_over_60_patients_miss_and_repeat_none"
        status: pass
      - kind: integration
        ref: "src/views/HomeView.test.ts (table, empty, loading, paging, failures)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A typed code finds its patient; other input explains itself; two patients with one code are both listed"
    requirement: "REQ-patient-codes"
    verification:
      - kind: unit
        ref: "crates/core/src/patients.rs#a_typed_code_is_read_in_any_case_with_or_without_prefix_spaces_and_zeros, a_code_finds_the_patients_that_have_it_and_are_not_trashed"
        status: pass
      - kind: integration
        ref: "src/views/HomeView.test.ts (lookup tests); src/adapters/desktop.test.ts"
        status: pass
      - kind: e2e
        ref: "node scripts/app-smoke.mjs (temporary copy on port 8797): find by code with the button and with Enter, offline"
        status: pass
    human_judgment: false
  - id: D3
    description: "Back from a case file opened from the list returns the same rows, scroll position and focused patient"
    requirement: "REQ-case-file-page"
    verification:
      - kind: integration
        ref: "src/views/HomeView.test.ts#Back returns to the same rows, scroll position and patient, and the five tests after it"
        status: pass
      - kind: e2e
        ref: "node scripts/app-smoke.mjs (port 8797): Back leaves focus on the patient's name (one patient, so no scrolling)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Home looks as the UI contract says, and a long list scrolls and returns correctly in the real window"
    requirement: "REQ-case-file-page"
    verification: []
    human_judgment: true
    rationale: "jsdom applies no styles and does no scrolling, and the smoke run has one patient and does not look at the page. Layout at 1024x640, 125% and 150% is left to plan 02-06."

duration: 6 min
completed: 2026-12-28
status: complete
---

# Phase 2 Plan 04: Home as the patient list Summary

**Home now lists this unit's patients newest first, opens any patient by a typed code (12 is enough), and returns to the same rows, scroll position and patient after Back.**

## Performance

- **Duration:** about 6 min
- **Started:** 2026-12-28T12:47:03Z
- **Completed:** 2026-12-28T12:53:00Z
- **Tasks:** 3
- **Files modified:** 16 source, test, script and doc files

## Accomplishments

- "Patients" home with New patient, Find by patient code and Recent patients replaces the Today's Visits area (D-07)
- 50 rows at a time, more on scroll; a failed page keeps the rows and offers Try again
- Lookup by code only (D-08), with a message under the field for each problem and a pick list for a shared code (D-18)
- Back restores the list; only a row count, scroll position and patient id are kept
- A case file no longer opens part way down

## Task Commits

1. **Task 1: Recent patients on Home** - `026d0e3` (test), `3406791` (feat)
2. **Task 2: Find by patient code** - `0e23547` (test), `583b920` (feat)
3. **Task 3: Return to the same place** - `7dbd3d8` (test), `3c6f2b7` (feat)

**RED evidence:** `RED_EVIDENCE_OK` for all three tasks (Vitest JUnit reports). The Rust tests of Tasks 1 and 2 were also run against empty stubs and failed on their assertions. No refactor commit.

- Task 1, `Home shows Patients, New patient and the recent table`: the heading read "Today's visits". A first run failed in the test helper (the adapter method did not exist) and was not counted; a temporary stub gave the valid run.
- Task 2, `the lookup field has focus when Home opens, and says what to type`: "a field labelled Find by patient code: expected undefined to be defined".
- Task 3, `Back returns to the same rows, scroll position and patient`: it failed on its first scroll assertion, that the case file starts at the top.

## Verification

- `npm run verify`: exit 0 (7 script tests, 168 web tests, 82 Worker tests, 79 Rust tests with 1 ignored, clippy clean)
- App smoke: passed, on port 8797 (see Deviations). The debug app was rebuilt with the normal address afterwards.
- `grep -c "No visits today"`: 0 in `docs/windows-checklist.md` and `scripts/app-smoke.mjs`
- Manifests and lockfiles: unchanged

## Decisions Made

See `key-decisions` above.

## Deviations from Plan

**1. [Rule 3 - Blocking] App smoke run on port 8797, not 8787**

- **Issue:** Port 8787 is held by another project's process, which was left running.
- **Fix:** Built with `ICMED_API_URL=http://127.0.0.1:8797` and ran a temporary copy of the script, since deleted. No committed file changed for this.

**2. Scroll reset in `src/router.ts`**

- **Found during:** Task 3 (noted by plan 02-03 and the task prompt)
- **Fix:** `router.afterEach` scrolls to the top. `router.ts` was not in the plan's file list.
- **Commit:** `3c6f2b7`

**3. Smoke test covers two things the plan did not ask for**

- Opening from the list and Back with focus on the name, and Enter in the lookup field.

**Total deviations:** 1 blocking issue worked around, 2 small additions.

## Known Stubs

None added. Window 3 (old Home empty state) is closed.

## Issues Encountered

- A lookup error is tied to the field with `aria-describedby` but is not announced as it appears. After Enter, with focus already in the field, a screen reader may stay silent. The patient form's `TextField` errors work the same way.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Ready for 02-05.

---
*Phase: 02-patients-and-case-files*
*Completed: 2026-12-28*

## Self-Check: PASSED

The three created files and the six task commits exist. The coverage block parses with no errors.
