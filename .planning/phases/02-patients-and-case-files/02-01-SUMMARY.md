---
phase: 02-patients-and-case-files
plan: 01
subsystem: patients
tags: [rust, rusqlite, tauri, vue, vue-router]

requires:
  - phase: 01-foundation-and-unit-login
    provides: patients and case_files tables, session with the unit (new_row_meta), adapter layer, app smoke test
provides:
  - ClinicCore register_patient and get_patient, with unit codes, validation and mobile normalization
  - register_patient and get_patient commands, DataAdapter registerPatient and getPatient
  - routes patient-new and patient, New patient form (name and gender) and a basic case file page
affects: [02-02, 02-03, 02-04, 02-05, 02-06, sync]

actuals:
  tokens: 43110
  basis: touched
  tasks: 2
  commits: 3

tech-stack:
  added: []
  patterns:
    - "Each core patient method calls new_row_meta() before db(), so a locked app answers nothing"
    - "One clean() function holds every rule for typed patient details"
    - "UNLOCKED_ROUTES in App.vue lists the screens an unlocked session may show"

key-files:
  created:
    - crates/core/src/patients.rs
    - src/views/PatientFormView.vue
    - src/views/CaseFileView.vue
  modified:
    - crates/core/src/auth/service.rs
    - crates/core/src/auth/service_tests.rs
    - crates/core/src/lib.rs
    - src-tauri/src/commands.rs
    - src-tauri/src/lib.rs
    - src/adapters/DataAdapter.ts
    - src/adapters/desktop.ts
    - src/adapters/desktop.test.ts
    - src/adapters/memory.ts
    - src/router.ts
    - src/App.vue
    - src/App.test.ts
    - src/views/HomeView.vue
    - scripts/app-smoke.mjs

key-decisions:
  - "No new error code: refused patient input and a missing patient both return internal"
  - "Length limits apply to the cleaned value, so a long mobile entry that normalizes to 10 digits is accepted"

patterns-established:
  - "Patient SQL reads through the one SELECT_PATIENT constant, which later queries extend"

requirements-completed: [REQ-patient-registration, REQ-patient-codes, REQ-case-file-page]

coverage:
  - id: D1
    description: "New patient from Home with a name and a gender creates one patient and one case file and opens it with its code"
    requirement: "REQ-case-file-page"
    verification:
      - kind: e2e
        ref: "node scripts/app-smoke.mjs (run on port 8797): register a patient and open the case file; check clinic.db"
        status: pass
      - kind: integration
        ref: "src/App.test.ts#New patient, a name and a gender open the new case file with its code"
        status: pass
    human_judgment: false
  - id: D2
    description: "Codes count per unit, grow past 9999 and are never reused"
    requirement: "REQ-patient-codes"
    verification:
      - kind: unit
        ref: "crates/core/src/patients.rs#each_unit_counts_its_own_codes, codes_grow_past_9999, a_trashed_patients_number_is_not_given_out_again"
        status: pass
    human_judgment: false
  - id: D3
    description: "Patient details are checked and cleaned in the core; refused input writes nothing"
    requirement: "REQ-patient-registration"
    verification:
      - kind: unit
        ref: "cargo test -p icmed-core --lib patients:: (18 tests)"
        status: pass
    human_judgment: false
  - id: D4
    description: "No patient is read, written or shown while the app is locked, and a notice does not close an open form"
    verification:
      - kind: unit
        ref: "crates/core/src/patients.rs#a_locked_app_reads_and_writes_no_patient"
        status: pass
      - kind: integration
        ref: "src/App.test.ts#a patient route shows nothing while the session is locked; a notice that arrives leaves the open form and its typed name alone"
        status: pass
    human_judgment: false

duration: 9 min
completed: 2026-12-28
status: complete
---

# Phase 2 Plan 01: Register a patient and open the case file Summary

**A patient registered with a name and a gender in the real window opens as a case file with VAS-0001; the core numbers codes per unit, validates input and refuses a locked app.**

## Performance

- **Duration:** 9 min
- **Started:** 2026-12-28T12:22:40Z
- **Completed:** 2026-12-28T12:30:33Z
- **Tasks:** 2
- **Files modified:** 17

## Accomplishments

- One path through every layer: New patient, save, case file with its code, one row each in `patients` and `case_files`
- Codes per unit (`VAS-`, `VAD-`), at least 4 digits, counting trashed patients
- Name, gender, age and length rules, and 10-digit mobile normalization, in one function
- Patient reads and writes need an open session

## Task Commits

1. **Task 1: Register a patient from Home and open the case file** - `ffe5b79` (feat)
2. **Task 2: Registration and numbering rules in the core** - `a95de0f` (test), `18c3079` (feat)

**RED evidence (Task 2):** `RED_EVIDENCE_OK` for `patients::tests#an_age_from_0_to_120_is_dated_today_and_others_are_refused` (libtest JUnit output through `RUSTC_BOOTSTRAP=1 ... -- -Z unstable-options --format junit`). It failed on the planned assertion: age -1 was accepted. The mobile and length-limit tests failed on their own assertions in the same run. The other 15 tests passed at once, because the tracer in Task 1 had already built that behaviour. No refactor commit.

## Verification

- `npm run verify`: exit 0 (85 web tests, 82 Worker tests, 74 Rust tests, clippy clean)
- `cargo test -p icmed-core --lib patients::` 18 passed, `auth::` 28 passed
- App smoke: passed, on port 8797 (see Deviations)
- `git diff 3aa4b16` on every manifest and lockfile: empty
- Command names in `desktop.ts` match `generate_handler!`; neither new command takes a unit, code or path

## Decisions Made

- The length limits are measured on the cleaned value, as the plan says to.
- Otherwise followed the plan.

## Deviations from Plan

**1. [Rule 3 - Blocking] App smoke run on port 8797, not 8787**

- **Found during:** Task 1
- **Issue:** Port 8787 was held by another project's `workerd` (`D:\Codespace\nut-cracker`). It was not started by this run, so it was left running.
- **Fix:** Built the debug app with `ICMED_API_URL=http://127.0.0.1:8797` and ran a temporary copy of `app-smoke.mjs` with that port. The copy was deleted and the app rebuilt with the normal address. No committed file changed. The plan's verify command was therefore not run exactly as written.

**2. Small additions and omissions**

- `src/adapters/desktop.test.ts` now covers the two new command names and argument names.
- `set_up` in `service_tests.rs` stays private: the new helper has to set the unit before setup, so it does not call it.

**Total deviations:** 1 blocking issue worked around, 2 minor. No scope change.

## Known Stubs

| File | Stub | Resolved by |
|------|------|-------------|
| `src/views/PatientFormView.vue` | Sends `age: null`, `phone: ''`, `address: ''`; the three fields are not on the form yet | 02-02 |
| `src/views/HomeView.vue` | The empty state still says adding patients is not available in this version (the plan said to leave the rest of Home) | 02-03, which replaces this area |

## Issues Encountered

- Until 02-02 adds the form checks, saving with no name or gender shows the generic "The app had a problem" message.
- Layout at 1024x640 and at 125% and 150% scaling was not looked at by a person.
- `jq` is not installed, so the ROADMAP gate's shell check reported failure although the update returned `updated: true` with no decline reason. The change was confirmed in `git diff` before the STATE updates.
- `state.update-progress` skipped: STATE.md names milestone `v1.0`, but ROADMAP.md has no milestone headings. STATE.md's Progress bar is unchanged.
- No requirement was marked complete: all three are shared with later plans of this phase.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Ready for 02-02.

---
*Phase: 02-patients-and-case-files*
*Completed: 2026-12-28*

## Self-Check: PASSED

The three created source files and the three task commits exist. The coverage block parses with no errors.
