---
phase: 02-patients-and-case-files
plan: 02
subsystem: patients
tags: [vue, vue-router, forms, accessibility]

requires:
  - phase: 02-patients-and-case-files
    provides: registerPatient, the patient-new route and the name and gender form (plan 02-01)
provides:
  - Complete New patient form with validation, saving states and discard confirmation
  - TextField multiline option
  - One-PC sentence on the setup sign-in step
affects: [02-05, 02-06]

actuals:
  tokens: 30448
  basis: touched
  tasks: 3
  commits: 6
plan_head_before: 2456527cb3cd2cb1e397e18514dd25d85bba50f0
plan_head_after: c2d34cfd96746bb8de75a5c80b03f02b2651c6b6

tech-stack:
  added: []
  patterns:
    - "Field checks in the view set every error, then focus the first invalid field; the core checks again"
    - "Discard guard: compare the form with a copy of what it opened with, in onBeforeRouteLeave"

key-files:
  created:
    - src/views/PatientFormView.test.ts
  modified:
    - src/views/PatientFormView.vue
    - src/components/TextField.vue
    - src/components/form-components.test.ts
    - src/styles/base.css
    - src/messages.ts
    - src/views/SetupView.vue
    - src/views/SetupView.test.ts

key-decisions:
  - "Enter is handled once on the patient form for every input, so it can be tested and never submits twice; Address and input method composing are left alone"
  - "The route change after a save is outside the try block, so a saved patient is never reported as not saved"

patterns-established:
  - "Screen tests of a view with a leave guard mount RouterView and reach the view from Home"

requirements-completed: []

coverage:
  - id: D1
    description: "The New patient form has the five fields in order, with their rules and messages, and sends exactly those values"
    requirement: "REQ-patient-registration"
    verification:
      - kind: integration
        ref: "src/views/PatientFormView.test.ts (field order, empty and blank-name submits, maxlength, age cases, Enter, sent values)"
        status: pass
      - kind: unit
        ref: "src/components/form-components.test.ts#multiline is a 3-row textarea with the same label, error, helper, attributes and focus"
        status: pass
    human_judgment: false
  - id: D2
    description: "One save makes one patient, a failed save keeps the input, and a changed form asks before it is discarded"
    requirement: "REQ-patient-registration"
    verification:
      - kind: integration
        ref: "src/views/PatientFormView.test.ts (saving, double submit, failed save, Back and discard dialog)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The setup sign-in step says to use this unit's login on one PC only"
    verification:
      - kind: integration
        ref: "src/views/SetupView.test.ts#the sign-in step, and only it, says to use the login on one PC"
        status: pass
    human_judgment: false
  - id: D4
    description: "Gender buttons and the form layout look right and work by keyboard in the real window"
    requirement: "REQ-patient-registration"
    verification: []
    human_judgment: true
    rationale: "jsdom applies no styles and no native key behaviour. Only the gender buttons were looked at, in a static headless Edge page; the app window was not run."

duration: 6 min
completed: 2026-12-28
status: complete
---

# Phase 2 Plan 02: Complete the New patient form Summary

**The New patient form takes name, gender, age, mobile and address, explains wrong input at its field, saves once, and asks before discarding typed details; setup says to use each unit's login on one PC only.**

## Performance

- **Duration:** 6 min
- **Started:** 2026-12-28T12:32:52Z
- **Completed:** 2026-12-28T12:38:00Z
- **Tasks:** 3
- **Files modified:** 8 source and test files

## Accomplishments

- Age (0 to 120, 0 for a baby), mobile and address on the form; gender as three joined radio buttons
- Errors at each field, with focus on the first invalid one; over-long text cannot be typed
- One busy flag against double saves, "Saving…", and a save failure that keeps everything typed
- "Discard what you typed?" on leaving a changed form
- The one-PC sentence on the setup sign-in step (D-17)

## Task Commits

1. **Task 1: All five fields, with their rules** - `aaa51bc` (test), `d4bccc5` (feat)
2. **Task 2: Saving once, and asking before discarding** - `5fa5340` (test), `a7093ee` (feat)
3. **Task 3: One-PC sentence on the setup screen** - `1119f6d` (feat)
4. **Follow-up: gender button label weight** - `c2d34cf` (fix)

**RED evidence:** `RED_EVIDENCE_OK` (Vitest JUnit reports).

- Task 1, `an empty form shows both errors and focuses Name; with a name, focus goes to Gender`: the old form saved an empty patient, so "Enter the name." never appeared. This is the planned assertion.
- Task 2, `a failed save says so, keeps everything typed and can be repeated`: the alert held the generic message instead of "The patient was not saved. Try again.". This is the planned assertion.

Task 3 is not a TDD task; its test failed without the sentence and passed with it. No refactor commit.

## Verification

- `npm run typecheck` and `npm run build`: exit 0
- `npm test`: 114 of 115 pass in the last full run. The failure is an older flaky Home test, not part of this plan (see Issues Encountered)
- `npm test -- PatientFormView`: 28 passed; `SetupView`: 12 passed; `PasswordField` tests unchanged and passing
- `grep -c "on one PC only" src/views/SetupView.vue`: 1
- Manifests and lockfiles: unchanged
- App smoke and Rust tests: not run (no Rust or command change)

## Decisions Made

See `key-decisions` above.

## Deviations from Plan

**1. Enter handled on the form, not only on the gender fieldset**

- **Found during:** Task 1
- **Issue:** jsdom has no implicit submission, so "Enter in Name, Age or Mobile submits once" could not be tested.
- **Fix:** One prevented keydown handler on the form covers every `input`, radios included. It skips Address, buttons and the Enter that ends input method composing.
- **Files modified:** `src/views/PatientFormView.vue`
- **Commit:** `d4bccc5`

**2. [Rule 1 - Bug] History Back test started from Home**

- **Found during:** Task 2
- **Issue:** The test opened the form as the first history entry, so `router.back()` had nowhere to go and did nothing.
- **Fix:** The test goes through Home first, as the app does.
- **Commit:** `a7093ee`

**3. Label weight on the gender buttons** - the UI contract gives buttons weight 600; fixed in `c2d34cf`.

**Total deviations:** 3 minor. No scope change.

## Known Stubs

None added. Window 2 (age, mobile and address missing from the form) is marked fixed. The match panel is plan 02-05, as planned.

## Issues Encountered

- `src/App.test.ts` "Home rechecks the date when the window becomes visible, and stops its timer" fails in most runs, also on the tree before this plan. Logged in `deferred-items.md`.
- The layout at 1024x640 and at 125% and 150% scaling was not looked at in the app.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

The form's second column is free for the match panel (02-05). The discard guard must let "Open file" from that panel leave without asking (D-05).

---
*Phase: 02-patients-and-case-files*
*Completed: 2026-12-28*

## Self-Check: PASSED

The created test file and the six task commits exist. The coverage block parses with no errors.
