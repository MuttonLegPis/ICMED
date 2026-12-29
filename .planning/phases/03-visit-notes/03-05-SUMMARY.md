---
phase: 03-visit-notes
plan: 05
subsystem: ui
tags: [vue, visit-date, footnote-banner, repeat-treatment, execCommand, app-smoke, checklist]

requires:
  - phase: 03-visit-notes
    provides: VisitEditor save queue (01), sanitizer, paste limit and toolbar (02), visit cards (03), flush on leave and close (04)
provides:
  - Visit date field that accepts a past day and never a future one
  - Footnote banner and Repeat last treatment on a new visit
  - append() in src/rich-text.ts
  - Real-window smoke steps for the above and section 11 of the Windows checklist
affects: [phase-4-sync, phase-6-print]

actuals:
  tokens: 49000
  basis: touched
  tasks: 3
  commits: 5
plan_head_before: ee790704413cf813bad097e7d03edf4684020ec3
plan_head_after: 66fa41d4299ef2aaaa2a7f969d6e0ac9b48c2bf5

tech-stack:
  added: []
  patterns:
    - "flush() is for leaving and closing; finish() also holds the card while its date is bad"
    - "Earlier notes are picked in the page from the patient's own list and pass sanitize before display or insert"

key-files:
  created: []
  modified:
    - src/components/VisitEditor.vue
    - src/components/VisitEditor.test.ts
    - src/components/VisitList.vue
    - src/components/VisitList.test.ts
    - src/rich-text.ts
    - src/rich-text.test.ts
    - src/messages.ts
    - scripts/app-smoke.mjs
    - docs/windows-checklist.md

key-decisions:
  - "A visit date must be exactly 10 characters as well as in range, because a six-digit year passes the string comparison"
  - "The date field reuses TextField, and its latest-day limit is refreshed when the field gets focus, so the date picker offers the new day after midnight"

patterns-established:
  - "Checklist steps that write visits use the development build and a local Worker, never the installed app"

requirements-completed: [REQ-repeat-last-treatment, REQ-pinned-footnote, REQ-visit-entry]

coverage:
  - id: D1
    description: "A visit can be dated to a past day, never a future one, and takes its place by date on Done"
    requirement: REQ-visit-entry
    verification:
      - kind: unit
        ref: "src/components/VisitEditor.test.ts"
        status: pass
      - kind: unit
        ref: "src/components/VisitList.test.ts"
        status: pass
      - kind: e2e
        ref: "node scripts/app-smoke.mjs"
        status: pass
    human_judgment: false
  - id: D2
    description: "A new visit shows the newest earlier footnote in full, with its date"
    requirement: REQ-pinned-footnote
    verification:
      - kind: unit
        ref: "src/components/VisitEditor.test.ts"
        status: pass
      - kind: e2e
        ref: "node scripts/app-smoke.mjs"
        status: pass
    human_judgment: false
  - id: D3
    description: "Repeat last treatment adds the newest earlier treatment below what is there, once, and one Ctrl+Z takes it out"
    requirement: REQ-repeat-last-treatment
    verification:
      - kind: unit
        ref: "src/components/VisitEditor.test.ts"
        status: pass
      - kind: unit
        ref: "src/rich-text.test.ts"
        status: pass
      - kind: e2e
        ref: "node scripts/app-smoke.mjs"
        status: pass
    human_judgment: false
  - id: D4
    description: "Long text, buttons and the From date wrap at 1024x640 and 125% and 150% scaling, and the keyboard reaches everything"
    requirement: REQ-visit-entry
    verification: []
    human_judgment: true
    rationale: "jsdom has no layout, and the plan's two preview checks have not been run"
  - id: D5
    description: "Section 11 of the Windows checklist: real Word and web paste, shortcuts, date picker, minimise, close, Task Manager, scaling, Gujarati"
    requirement: REQ-visit-entry
    verification: []
    human_judgment: true
    rationale: "Real clipboard content, WebView2 shortcuts and an input method cannot be driven by the test script"

duration: 8min
completed: 2026-12-30
status: complete
---

# Phase 3 Plan 05: Last footnote, last treatment and visit date Summary

**A returning patient's last footnote shows above a new visit and the last treatment is added with one button, both dated; a visit can be dated to a past day.**

## Performance

- **Duration:** about 8 min from the first commit's setup (reading before it is not counted)
- **Started:** 2026-12-29T20:29:25Z
- **Completed:** 2026-12-29T20:37:05Z
- **Tasks:** 3
- **Files modified:** 9

## Accomplishments

- A "Visit date" field on the writing card; a bad date keeps the previous one, says so, and holds Done.
- The footnote banner and "Repeat last treatment", picked from either unit and following the open visit's date.
- Both checked in the real window, with Ctrl+Z after Repeat and the saved rows afterwards.
- Checklist section 11 for the checks that need a person.

## Task Commits

1. **Task 1: A visit date that can move to a past day** - `bb3452d` (test), `ecbc534` (feat)
2. **Task 2: Last footnote as a banner, last treatment in one click** - `7914db4` (test), `0224297` (feat)
3. **Task 3: The whole phase in the real window, and the checklist** - `66fa41d` (test)

**Plan metadata:** the commit that adds this file.

## TDD record

- Task 1 RED: 15 tests failed, 72 passed.
- Task 2 RED: 12 tests failed, 113 passed (the banner-and-Repeat tests that expect nothing to show passed already).

## Verification

- `npm run verify` exited 0: 366 web tests, 82 Worker tests, 110 core tests, clippy clean.
- `npm run app:build && node scripts/app-smoke.mjs` ended with `app smoke passed` twice in a row on the final script. No app process or listener on port 8787 was left. The script deletes the development data folder (`com.icmed.clinic.dev`), not the installed app's.
- `git diff 788aa9b` over the package, Cargo and migration files printed nothing: no dependency, version or schema change in this phase.
- The checklist commands were run in PowerShell, except `account.mjs`, which needs a person's terminal, and `npm ci`. The app was started but not set up.

## Decisions Made

See `key-decisions` above.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The smoke test failed when the page had no body yet**
- **Found during:** Task 3
- **Issue:** After a restart, one run stopped with `Runtime.evaluate failed` because `document.body` was still null.
- **Fix:** `waitFor` reads `document.body?.innerText`.
- **Files modified:** scripts/app-smoke.mjs
- **Verification:** the two passing runs
- **Committed in:** `66fa41d`

**Total deviations:** 1 (test harness). No scope change.

## Issues Encountered

- The first smoke run failed because the script pressed "New visit" while "Done" was still saving, and a second action is ignored then (plan 03-03). The script now waits for the read-only card.
- Plan 04's stray `l` ("two daysl") did not appear in the two runs that reached the database check. Its cause is still not known.

## Known limits

- The card being written no longer has a heading: the date field took its place, as the plan asked.
- After Ctrl+Z undoes a Repeat, an empty line remains and the button stays disabled until the card is closed.
- Repeat's length check does not count the empty line it adds. A box within a few characters of the limit is then refused at save time, with the text still on screen.
- Not tried in the real window: the leave question, "Try again", saving on window blur or minimise, the date picker by mouse, and a Windows shutdown or sign-out.

## User Setup Required

None.

## Next Phase Readiness

Phase 3's plans are done. Three checks by a person remain for the end of the phase: the two preview checks in the plan (layout at 1024x640 and zoom; keyboard only) and section 11 of `docs/windows-checklist.md`.

## Self-Check: PASSED

The nine modified files and the five task commits exist; the coverage block parses.
