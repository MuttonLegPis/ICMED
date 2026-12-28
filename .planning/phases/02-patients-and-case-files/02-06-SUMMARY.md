---
phase: 02-patients-and-case-files
plan: 06
subsystem: patients
tags: [rust, rusqlite, tauri, vue, edit, age, accessibility, smoke-test]

requires:
  - phase: 02-patients-and-case-files
    provides: PatientInput cleaning and the New patient form (02-02); the case file page and current age (02-03); the match panel (02-05)
provides:
  - ClinicCore update_patient with its command and adapter method
  - Edit patient screen at /patients/:id/edit, opened from the case file bar
  - App smoke that edits a patient with no server running
  - Code lookup and match check errors announced to screen readers
affects: [phase-03-visits, phase-04-sync]

actuals:
  tokens: 48900
  basis: touched
  tasks: 3
  commits: 6
plan_head_before: 8d5be076b41ec1573ad3e72d39d11f2c5399e57d
plan_head_after: b24857624e931475e5338245f96b4ceda0136855

tech-stack:
  added: []
  patterns:
    - "One form view serves New and Edit, decided by the route name; in edit mode the fields mount only after the patient has loaded"
    - "TextField announce prop: role=alert only for errors that can appear while focus is already on the field"

key-files:
  created: []
  modified:
    - crates/core/src/patients.rs
    - src-tauri/src/commands.rs
    - src-tauri/src/lib.rs
    - src/adapters/DataAdapter.ts
    - src/adapters/desktop.ts
    - src/adapters/desktop.test.ts
    - src/adapters/memory.ts
    - src/router.ts
    - src/App.vue
    - src/views/PatientFormView.vue
    - src/views/PatientFormView.test.ts
    - src/views/CaseFileView.vue
    - src/views/CaseFileView.test.ts
    - scripts/app-smoke.mjs
    - src/components/TextField.vue
    - src/components/MatchPanel.vue
    - src/views/HomeView.vue
    - src/views/HomeView.test.ts

key-decisions:
  - "An Age left as shown sends keepAge, so the stored age and its date stay and the age is not range checked"
  - "update_patient is one statement that names neither patient_code nor clinic_id; CASE keeps the two age columns when keepAge is set"

patterns-established:
  - "An edit sets sync_status to pending and a new updated_at with the change"

requirements-completed: [REQ-case-file-page, REQ-patient-age, REQ-duplicate-patient-warning]

coverage:
  - id: D1
    description: "The core changes a patient's details, never the code or unit, keeps an unchanged age and its date, and marks the row pending"
    requirement: "REQ-patient-age"
    verification:
      - kind: unit
        ref: "cargo test --workspace (patients:: edit tests)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Edit patient opens the filled-in form and Save changes returns to the case file; refusals, failed saves, discard and load errors behave as specified"
    requirement: "REQ-case-file-page"
    verification:
      - kind: integration
        ref: "src/views/PatientFormView.test.ts and src/views/CaseFileView.test.ts (edit tests)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Register, warn, list, look up, open and edit work in the real app window; the last four with no server running"
    requirement: "REQ-case-file-page"
    verification:
      - kind: e2e
        ref: "scripts/app-smoke.mjs, temporary copy on port 8797"
        status: pass
    human_judgment: false
  - id: D4
    description: "A screen reader announces the code lookup error and the match check error"
    requirement: "REQ-duplicate-patient-warning"
    verification:
      - kind: integration
        ref: "src/views/HomeView.test.ts and src/views/PatientFormView.test.ts (role=alert assertions)"
        status: pass
    human_judgment: true
    rationale: "The tests assert the role only; no screen reader was run"
  - id: D5
    description: "Layout at 1024x640 and 125%/150% zoom, and keyboard-only use with visible focus"
    requirement: "REQ-case-file-page"
    verification: []
    human_judgment: true
    rationale: "jsdom has no layout and both checks are a person's judgment; not checked in this plan"

duration: about 5min
completed: 2026-12-28
status: complete
---

# Phase 2 Plan 06: Edit Patient Summary

**The doctor corrects a patient from the case file; the code and unit never change, and an age left as shown keeps its date.**

## Performance

- **Duration:** about 5 min
- **Started:** 2026-12-28T18:29:53Z
- **Completed:** 2026-12-28T18:34:35Z
- **Tasks:** 3
- **Files:** 18

## Accomplishments

- `update_patient` from the Rust core to the adapter, refused on a locked app and on a missing or trashed patient
- Edit patient screen reusing the New patient form, with the code as text and no match panel
- App smoke now edits a patient offline and checks the database row
- Code lookup and match check errors have `role="alert"`; the status region stays count only

## Task Commits

1. **Task 1: Update a patient in the core** - `d5bb3b5` (test), `e6e626e` (feat)
2. **Task 2: Edit patient screen** - `e588b60` (test), `7e87ab5` (feat)
3. **Task 3: Whole phase in the real window** - `b248576` (test)
4. **Screen reader announcements (asked for in addition to the plan)** - `eb93542` (fix, with its tests)

## TDD Evidence

- **Task 1, Rust:** 7 tests failed against an `Ok(())` stub, on their assertions (for example the name stayed "Test Patient"). Not machine classified: the classifier has no adapter for cargo's output.
- **Task 1, adapter:** RED_EVIDENCE_OK for `desktop.test.ts > each method calls its command with camelCase arguments` (`adapter.updatePatient is not a function`).
- **Task 2:** RED_EVIDENCE_OK for `CaseFileView.test.ts > the bar offers Edit patient once the patient has loaded, and it opens the edit form` (no button). 16 of 17 new tests failed first; the other asserts that no button shows on a load error.
- **Announcements:** 5 tests failed on the missing role before the fix.

## Verification

- `npm run verify` exit 0: 196 web, 82 Worker, 95 Rust core tests (1 Rust test ignored), clippy clean
- App smoke passed on port 8797, from a temporary copy of the script and a build with `ICMED_API_URL` set to it. The copy was deleted and the app rebuilt normally. No `icmed.exe` and no listener on 8797 was left. At that time nothing was listening on 8787 either.
- `git diff 3aa4b16` over the package and Cargo manifests and lock files prints nothing: no dependency or version change in this phase

## Not Checked

These need a person, in `npm run dev` at http://localhost:1420/?locked (password `preview-only`):

- Layout of Home, New patient, Edit and the case file at 1024x640 and at 125% and 150% zoom, with a very long name and a long address
- Keyboard-only register, open, edit and back, with a visible focus ring and clear wording
- What a screen reader actually says for the two newly announced errors

## Decisions Made

See `key-decisions`.

## Deviations from Plan

**1. [Requested addition] Screen reader announcements** from 02-04 and 02-05: `TextField.vue`, `HomeView.vue`, `HomeView.test.ts`, `MatchPanel.vue`, one assertion in `PatientFormView.test.ts` (`eb93542`).

**2. [Minor]** The memory adapter now uses the existing `istToday()` for registration too.

No package was added.

## Issues Encountered

- Pressing "Open file" again with the same wrong code does not announce the error a second time, because the text does not change.

## Known Stubs

None.

## Next Phase Readiness

All six plans of Phase 2 are done. Still to run: the phase code review, the verifier and the human checks above.

## Self-Check: PASSED

The six task commits are on HEAD, and the coverage block classifies (D1 to D3 automated, D4 and D5 for a person).
