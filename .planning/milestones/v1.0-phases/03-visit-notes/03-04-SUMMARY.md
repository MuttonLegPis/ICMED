---
phase: 03-visit-notes
plan: 04
subsystem: ui
tags: [tauri, vue, auto-save, close-request, route-guard, app-smoke]

requires:
  - phase: 03-visit-notes
    provides: VisitEditor save queue from plan 01, toolbar and BOX_LIMIT paste rule from plan 02, visit cards from plan 03
provides:
  - Saves on leaving a box, window blur and hidden page, with a failure message and Try again
  - The typed-text limit of 100,000 characters per box
  - The "This visit is not saved" question on leaving the page or closing the window
  - DataAdapter.onCloseRequested, src/before-close.ts and core:window:allow-destroy
  - Real-window proof of force-close and close mid-note
affects: [03-05, phase-4-sync, phase-6-backups]

actuals:
  tokens: 41000
  basis: touched
  tasks: 3
  commits: 5
plan_head_before: 04f97ac6e72ee301ca56b6160fa36e8fba9c2e41
plan_head_after: 6a2988933029a16f10babef9f44db5428771c9e3

tech-stack:
  added: []
  patterns:
    - "Saved means a write has covered every typed change, counted, not inferred from the timer"
    - "One app-level close listener; the card being written answers it through before-close.ts"

key-files:
  created:
    - src/before-close.ts
  modified:
    - src/components/VisitEditor.vue
    - src/components/VisitEditor.test.ts
    - src/App.vue
    - src/App.test.ts
    - src/adapters/DataAdapter.ts
    - src/adapters/desktop.ts
    - src/adapters/desktop.test.ts
    - src/adapters/memory.ts
    - src/messages.ts
    - src-tauri/capabilities/default.json
    - scripts/app-smoke.mjs

key-decisions:
  - "Saved and leaving wait until a write has covered every typed change, because a save queued behind a slow one has no timer to show it"
  - "Focus moving from a box to Try again does not itself retry, so the button cannot vanish under the keyboard"

patterns-established:
  - "Leave and close share one question and one pending answer; only the second button's label differs"

requirements-completed: [REQ-auto-save, REQ-rich-text]

coverage:
  - id: D1
    description: "Typing is saved at most 1 second after the first unsaved change, one save at a time, and at once on leaving a box or the window"
    requirement: REQ-auto-save
    verification:
      - kind: unit
        ref: "src/components/VisitEditor.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "A failed save and a box over 100,000 characters show a message, keep the text and keep the card open"
    requirement: REQ-auto-save
    verification:
      - kind: unit
        ref: "src/components/VisitEditor.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Leaving the page or closing the window saves first, and asks when the text cannot be saved"
    requirement: REQ-auto-save
    verification:
      - kind: unit
        ref: "src/components/VisitEditor.test.ts"
        status: pass
      - kind: unit
        ref: "src/adapters/desktop.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "In the real window a forced stop loses only the last 2 seconds at most, and closing mid-note or on Home ends the process with nothing lost"
    requirement: REQ-auto-save
    verification:
      - kind: e2e
        ref: "node scripts/app-smoke.mjs"
        status: pass
    human_judgment: false
  - id: D5
    description: "Look of the status text, the failure message and the leave question in the real window"
    requirement: REQ-auto-save
    verification: []
    human_judgment: true
    rationale: "A save cannot be made to fail in the real window from the smoke test, so these were only checked in jsdom, which has no layout"

duration: 6min
completed: 2026-12-30
status: complete
---

# Phase 3 Plan 04: Saving the doctor can trust Summary

**A note is saved within a second of typing and before the page or window closes, says so when it cannot be saved, and a force-closed real app lost only its last 9 words (under a second of typing).**

## Performance

- **Duration:** about 6 min from the first commit's setup (reading before it is not counted)
- **Started:** 2026-12-29T20:21:40Z
- **Completed:** 2026-12-29T20:27:00Z
- **Tasks:** 3
- **Files modified:** 12

## Accomplishments

- "Saved" now appears only when every typed change is written, also when a save takes longer than a second.
- A failed save or an over-limit box is shown under the tool row, and the text stays on screen.
- Leaving the case file and closing the window wait for the save, or ask with "Stay on this page" focused.
- The real window was force-closed, closed mid-note and closed on Home, and the database checked afterwards.

## Task Commits

1. **Task 1: Save timing, failed saves and the length limit** - `053e237` (test), `097de49` (feat)
2. **Task 2: Leaving the page or closing the window** - `068ea97` (test), `638638d` (feat)
3. **Task 3: Force-close and close mid-note in the real window** - `6a29889` (test)

**Plan metadata:** the commit that adds this file.

## TDD record

- Task 1 RED: 4 tests failed on assertions, 24 passed.
- Task 2 RED: 8 tests failed, 64 passed. `onCloseRequested` did not exist yet; `src/before-close.ts` was on disk, uncommitted, so the test files could load.

## Verification

- `npm run verify` exited 0: 338 web tests, 82 Worker tests, 110 core tests, clippy clean.
- `npm run app:build && node scripts/app-smoke.mjs` ended with `app smoke passed`. No app process or listener on port 8787 was left. The script deletes the development data folder (`com.icmed.clinic.dev`), not the installed app's.
- Force-close: the last 9 of 40 words (one every 100 ms) were lost, in both passing runs.
- Close: `taskkill /PID` without `/F` reached the app (research A3), so `CloseMainWindow()` was not needed.
- Seen in temporary screenshots of the real window (closes the open item of 03-03): the cards, the one-line preview ellipsis and the question about today over the patient bar look right. The smoke test now also asserts the dialog covers the bar.

## Decisions Made

See `key-decisions` above.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] "Saved" showed, and leaving could proceed, with a write still queued**
- **Found during:** Task 1
- **Issue:** When a save took over a second, the timer had already queued the next write, so "no timer" did not mean "nothing unwritten". The status read "Saved", and `flush()` could return true before the queued write ran or failed.
- **Fix:** Count changes typed and changes covered by a successful write.
- **Files modified:** src/components/VisitEditor.vue
- **Verification:** the slow-save test in src/components/VisitEditor.test.ts
- **Committed in:** `097de49`

**2. [Rule 2 - Missing critical] Nothing checked the dialog over the patient bar in the real window**
- **Found during:** Task 3
- **Fix:** One expectation in the smoke test.
- **Committed in:** `6a29889`

**Total deviations:** 2 (1 bug, 1 missing check). No scope change.

## Issues Encountered

One smoke run failed its final database check: the first visit's text ended in an extra `l` ("two daysl"). The script types no such character into that box, and the runs before and after passed with the exact text. A real keypress reaching the test window is the likely cause; this was not proven.

## Known limits

- Not tried in the real window: the leave question, "Try again", saving on window blur or minimize, and a Windows shutdown or sign-out. The 1 second timer bounds the loss in the last two.
- If the page itself hangs, or a save never returns, the window can only be ended from Task Manager (accepted, T-03-16).

## User Setup Required

None.

## Next Phase Readiness

- 03-05: text added by Repeat goes through `input()`, so it is counted and saved like typing. A date change has to raise `typed` the same way, or "Saved" and leaving will not wait for it.

## Self-Check: PASSED

`src/before-close.ts` and the five task commits exist; the coverage block parses.
