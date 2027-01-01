---
phase: 02-patients-and-case-files
plan: 05
subsystem: patients
tags: [rust, rusqlite, tauri, vue, matching, debounce, accessibility]

requires:
  - phase: 02-patients-and-case-files
    provides: mobile normalization and SELECT_PATIENT (02-01, 02-02); PatientDetails (02-03); the New patient form and patient list (02-02, 02-04)
provides:
  - ClinicCore find_patient_matches with its command and adapter method
  - MatchPanel component showing possible existing patients beside the New patient form
affects: [02-06, patient-registration]

actuals:
  tokens: 36900
  basis: touched
  tasks: 2
  commits: 5
plan_head_before: 8faf8c6e0ef0b2a0fa49c3523479e76081d9c095
plan_head_after: a3ee0d500d216769f889f7f5a0b4920a58ba650b

tech-stack:
  added: []
  patterns:
    - "A check that runs while typing owns its timer and a rising request number, so late answers are ignored"

key-files:
  created:
    - src/components/MatchPanel.vue
  modified:
    - crates/core/src/patients.rs
    - crates/core/src/lib.rs
    - src-tauri/src/commands.rs
    - src-tauri/src/lib.rs
    - src/adapters/DataAdapter.ts
    - src/adapters/desktop.ts
    - src/adapters/desktop.test.ts
    - src/adapters/adapters.test.ts
    - src/adapters/memory.ts
    - src/views/PatientFormView.vue
    - src/views/PatientFormView.test.ts
    - src/styles/tokens.css
    - scripts/app-smoke.mjs

key-decisions:
  - "Name matching happens in Rust by scanning names on each check, with no stored key column (marked with a shortcut comment)"
  - "The memory adapter matches only the same mobile and the same words; spelling rules exist only in Rust"
  - "The match count is read out from a visually hidden status region; the heading and rows show it on screen"

patterns-established:
  - "Debounced behaviour is tested with fake setTimeout and clearTimeout only, so flushPromises keeps working"

requirements-completed: [REQ-duplicate-patient-warning]

coverage:
  - id: D1
    description: "The core finds every patient with a mobile number and similar names in a fixed order, at most 5 with an exact count of the rest, without changing any record"
    requirement: "REQ-duplicate-patient-warning"
    verification:
      - kind: unit
        ref: "cargo test --workspace (patients:: tests, including spellings_of_one_name_get_one_key_and_other_names_do_not)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The panel checks 250 ms after typing stops, ignores late answers, lists matches, opens a case file without the discard question and never blocks Save"
    requirement: "REQ-duplicate-patient-warning"
    verification:
      - kind: integration
        ref: "src/views/PatientFormView.test.ts (match panel tests)"
        status: pass
      - kind: e2e
        ref: "scripts/app-smoke.mjs on port 8797: warned about the same name in the other order, and registered anyway"
        status: pass
    human_judgment: false
  - id: D3
    description: "The panel looks right beside the form, wraps below it in a narrow window, and its wording says possible, never certain"
    requirement: "REQ-duplicate-patient-warning"
    verification: []
    human_judgment: true
    rationale: "Layout, wrapping and wording need a person looking at the real window; no screenshot was taken in this plan"

duration: about 10min of work over two sessions
completed: 2026-12-28
status: complete
---

# Phase 2 Plan 05: Possible Existing Patient Warning Summary

**While a new patient is typed, patients with the same mobile or a similar name (spelling variants, any word order) appear beside the form; the doctor opens one or saves anyway.**

## Performance

- **Duration:** about 10 min of work, in two sessions (Task 1 before a pause, Task 2 after)
- **Started:** 2026-12-28T12:54:13Z
- **Completed:** 2026-12-28T18:28:21Z
- **Tasks:** 2
- **Files:** 14

## Accomplishments

- Rust matcher for mobile numbers and Indian spelling variants, read-only, searching both units
- Match panel beside the New patient form, after "Save patient" in tab order
- App smoke now registers a second patient past the warning

## Task Commits

1. **Task 1: Match by mobile and by name in the core** - `59de454` (test), `16bb4f9` (feat)
2. **Task 2: Match panel beside the New patient form** - `f3157ad` (test), `a3ee0d5` (feat)

`5a90671`, the pause note, is also inside the measured commit range.

## TDD Evidence

- **Task 1:** RED_EVIDENCE_OK for `patients::tests#spellings_of_one_name_get_one_key_and_other_names_do_not` (the Shah/Sha assertion, against temporary stubs; 9 failing). Both new adapter tests failed first.
- **Task 2:** RED_EVIDENCE_OK for `PatientFormView.test.ts > a failed check says so and Save still works`: it ran and failed on the missing match-error message, because no panel existed. 8 of the 10 new tests failed first. The other 2 passed before the panel existed, as they assert that nothing happens (no check after leaving, no question on Save).

## Verification

- `npm run verify` exit 0: 179 web, 82 Worker, 89 Rust core tests (1 Rust test ignored), 7 script tests, clippy clean
- App smoke passed on port 8797 (a temporary copy of the script and of the built address), because another project holds 8787. The copy was deleted and the app rebuilt normally.

## Decisions Made

See `key-decisions`.

## Deviations from Plan

**1. [Rule 3 - Blocking] Two files outside the plan's list:** `crates/core/src/lib.rs` (export) and `src/adapters/adapters.test.ts` (memory adapter test), both in `16bb4f9`.

**2. [Rule 1 - Bug] Test fixes during Task 1:** a Rust test inserted one patient id twice; a redundant mobile test line was removed.

No package was added.

## Issues Encountered

- A half-typed `+91 98765432` is searched as `9198765432`, because the existing mobile normalization keeps it as typed. Left unchanged.
- The match-check error message is visible but not announced to screen readers: the UI contract limits the status region to the count. 02-06 already has the same kind of fix for the code lookup error and could include this one.

## Known Stubs

None.

## Next Phase Readiness

02-06 (edit patient details, then check the phase in the real window) can start. The panel is on New patient only.

## Self-Check: PASSED

The component exists, the four task commits are on HEAD, and the coverage block classifies (D1 and D2 automated, D3 for a person). `REQ-duplicate-patient-warning` is not yet marked complete: 02-06 also lists it.
