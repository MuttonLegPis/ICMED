---
phase: 02-patients-and-case-files
plan: 03
subsystem: patients
tags: [vue, vitest, jsdom, accessibility]

requires:
  - phase: 02-patients-and-case-files
    provides: getPatient, the patient route and a basic case file page (plan 02-01)
provides:
  - currentAge, ageText and GENDER_LABELS in src/patient.ts, istToday in src/ist-date.ts
  - PatientCode and PatientDetails components, each taking a patient prop
  - Case file page with a sticky patient bar, address, registration line and visits empty state
  - src/test-setup.ts with stubs for ResizeObserver, IntersectionObserver, scrollIntoView and scrollTo
affects: [02-04, 02-05, 02-06, visits]

actuals:
  tokens: 15562
  basis: touched
  tasks: 2
  commits: 5
plan_head_before: 278ff6e9a3097171b2f3b31ccc147648746249a8
plan_head_after: 7bd8c9ae16144c183fd638ae3d9a09173bd2ef06

tech-stack:
  added: []
  patterns:
    - "The age rule lives only in src/patient.ts"
    - "A sticky bar is a sibling of main, and sets the page's scroll padding to its own height while mounted"
    - "jsdom gaps are stubbed once in src/test-setup.ts; a test that needs a callback replaces the stub"

key-files:
  created:
    - src/patient.ts
    - src/patient.test.ts
    - src/components/PatientCode.vue
    - src/components/PatientDetails.vue
    - src/views/CaseFileView.test.ts
    - src/test-setup.ts
  modified:
    - src/views/CaseFileView.vue
    - src/ist-date.ts
    - src/ist-date.test.ts
    - vitest.config.ts
    - src/App.test.ts

key-decisions:
  - "The flaky Home timer test now runs the next second of timers before counting, because jsdom queues a 16 ms frame of its own"

patterns-established:
  - "Screen tests of a routed view mount RouterView with createAppRouter and push the route first"

requirements-completed: [REQ-patient-age, REQ-case-file-page, REQ-patient-codes]

coverage:
  - id: D1
    description: "The case file shows code, approximate age, gender and mobile on one line, leaving out what is missing"
    requirement: "REQ-patient-age"
    verification:
      - kind: unit
        ref: "src/patient.test.ts (age table, gender labels, details line)"
        status: pass
      - kind: unit
        ref: "src/ist-date.test.ts#India's date turns over at 18:30 UTC"
        status: pass
    human_judgment: false
  - id: D2
    description: "The case file is a page with the patient bar, address, registration line and visits, in every state: loading, loaded, missing details, duplicate code, failed and late answer"
    requirement: "REQ-case-file-page"
    verification:
      - kind: integration
        ref: "src/views/CaseFileView.test.ts (9 tests)"
        status: pass
      - kind: e2e
        ref: "node scripts/app-smoke.mjs (temporary copy on port 8797): case file opens in the real window, bar is sticky, scroll padding equals its height, the name has focus"
        status: pass
    human_judgment: false
  - id: D3
    description: "The bar stays visible while scrolling, long names and addresses wrap, and the layout holds at 1024x640, 125% and 150%"
    requirement: "REQ-case-file-page"
    verification: []
    human_judgment: true
    rationale: "jsdom applies no styles and the smoke run does not look at the page. The plan leaves this check to the end of the phase (plan 02-06)."

duration: 4 min
completed: 2026-12-28
status: complete
---

# Phase 2 Plan 03: Document-style case file Summary

**The case file is now a full page whose sticky bar keeps the patient's name and a "code · ~age · gender · mobile" line in view, with the address, registration line and an empty Visits section below.**

## Performance

- **Duration:** 4 min
- **Started:** 2026-12-28T12:40:00Z
- **Completed:** 2026-12-28T12:43:58Z
- **Tasks:** 2, plus the flaky test fix asked for with this plan
- **Files modified:** 11 source, test and config files

## Accomplishments

- Age shows as typed in the first year and with `~` after a full year in India time; no age shows nothing
- "Duplicate code" tag in the bar and a sentence below it when two patients share a code
- Sticky patient bar, address with its line breaks, "Registered at {Unit} on {date}", Visits with "No visits yet"
- A missing or failed case file says so, with Back to patients
- `npm test` no longer fails at random on the Home timer test

## Task Commits

1. **Flaky Home timer test** - `7ef5ec1` (test)
2. **Task 1: Age, gender and code on the details line** - `2b9c49a` (test), `74f0b65` (feat)
3. **Task 2: Case file page with a sticky bar** - `3e20207` (test), `7bd8c9a` (feat)

**RED evidence:** `RED_EVIDENCE_OK` for both tasks (Vitest JUnit reports).

- Task 1, `age 40 recorded on 2026-12-28 reads on 2027-12-28 as "~41 yrs"`: the stub returned an empty string. This is the planned assertion. The stubs were not committed.
- Task 2, `a loaded case file has its name in focus, then address, registration line and visits`: the old page had only the name and the details line. This is the planned assertion.

No refactor commit.

## The flaky test

`vi.getTimerCount()` counted a timer of jsdom's, not one of Home's. Removing the focused heading makes jsdom ask for a 16 ms frame through the faked `setTimeout`, unless an earlier frame is still pending in real time, so it depended on timing. Recording the stack of each timer showed this. The test now runs the next second of timers first; the midnight timer is hours away. With Home's `clearTimeout` removed it still fails. `src/App.test.ts` passed 10 times in a row.

## Verification

- `npm run verify`: exit 0 (7 script tests, 145 web tests, 82 Worker tests, 74 Rust tests with 1 ignored, clippy clean). Cargo had to be added to `PATH` in this shell.
- App smoke: passed on port 8797, because port 8787 is held by another project's process, which was left running. The app was rebuilt with the normal address afterwards, and the temporary copy of the script deleted.
- Manifests and lockfiles: unchanged
- `src/test-setup.ts` is named only in `vitest.config.ts`

## Decisions Made

None beyond the flaky test fix above; the plan was followed.

## Deviations from Plan

None in the two planned tasks. The flaky test fix was added by the task prompt and touched `src/App.test.ts` and `deferred-items.md`.

## Known Stubs

None added. Window 3 (the Home empty state still says adding patients is not available) stays open: its text names this plan, but `HomeView.vue` is replaced by plan 02-04.

## Issues Encountered

- `PatientFormView.vue` still has its own copy of the gender labels. It can use `GENDER_LABELS` when plan 02-06 turns it into the edit form too.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Ready for 02-04. Its recent list opens case files from a scrolled page, and the case file does not reset the window scroll, so a tall one could open part way down.

---
*Phase: 02-patients-and-case-files*
*Completed: 2026-12-28*

## Self-Check: PASSED

The six created files and the five commits exist. The coverage block parses with no errors.
