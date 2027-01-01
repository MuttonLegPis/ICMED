---
phase: 05-finding-and-navigating
plan: 07
subsystem: testing
tags: [app-smoke, keyboard-shortcuts, windows-checklist, webview2]

requires:
  - phase: 05-finding-and-navigating
    provides: "05-05: both Home tabs in real windows; 05-06: the listener for Ctrl+K, Ctrl+N and Ctrl+S"
provides:
  - smoke steps 8 to 10, the three keys in the real window
  - windows-checklist.md section 13, finding patients and shortcuts
affects: [verify-work, release]

actuals:
  tokens: 30000
  basis: touched
  tasks: 1
  commits: 1
commits: 1
plan_head_before: c7172c77e7c37a057a72b9ead6ec2e08b1f10018
plan_head_after: 3d80777d11e22d61d024b93d32c035c681b19821

tech-stack:
  added: []
  patterns:
    - "app-smoke.mjs reads the debug port from ws.url to count the app's page targets"

key-files:
  created: []
  modified:
    - scripts/app-smoke.mjs
    - docs/windows-checklist.md

key-decisions:
  - "The key steps run after all others in app-smoke.mjs, so the visits they write change no earlier count"
  - "The speed check on the clinic PCs is a read-only checklist line for the installed app, apart from section 13, which stays on the development build"

requirements-completed: [REQ-keyboard-shortcuts, REQ-home-todays-visits, REQ-case-file-browser, REQ-instant-search]

coverage:
  - id: D1
    description: "In the real window the three keys do their job, the caret stays in the note after Escape, the last word stays with its patient, and there is one window"
    requirement: "REQ-keyboard-shortcuts"
    verification:
      - kind: e2e
        ref: "node scripts/app-smoke.mjs (steps 8 to 10)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Real presses of Ctrl+K, Ctrl+N and Ctrl+S open no new window, save page or browser search, also with a Gujarati keyboard"
    requirement: "REQ-keyboard-shortcuts"
    verification: []
    human_judgment: true
    rationale: "Not done: needs a real keyboard (section 13). Keys sent by script may skip what WebView2 does with a real press"
  - id: D3
    description: "Header, lists and pop-up at the smallest window and at Windows Scale 125% and 150%"
    requirement: "REQ-home-todays-visits"
    verification: []
    human_judgment: true
    rationale: "Not done: needs real Windows scaling and a person's judgment (section 13)"
  - id: D4
    description: "On the clinic PCs search results and both lists appear without noticeable delay"
    requirement: "REQ-instant-search"
    verification: []
    human_judgment: true
    rationale: "Not done: needs the clinic PCs. Only the timing test on the development PC was run"
  - id: D5
    description: "Section 13 of the checklist, with its unticked lines for the checks by hand"
    verification: []
    human_judgment: true
    rationale: "Whether the lines are clear enough to follow is for the person who follows them"

duration: 5min
completed: 2026-12-30
status: complete
---

# Phase 5 Plan 07: The whole phase in the real window Summary

**The smoke test now sends Ctrl+K, Ctrl+N and Ctrl+S to the real app window, and the checklist lists what still needs a real keyboard, real scaling and the clinic PCs**

## Performance

- **Duration:** about 5 min
- **Completed:** 2026-12-30T16:41:17Z
- **Tasks:** 1
- **Files modified:** 2

## Accomplishments
- Smoke steps 8 to 10 pass: New patient by Ctrl+N, "Enter the name." by Ctrl+S, typing on at the caret after Escape, "Saved", the last word stored under the first patient, one window
- Checklist section 13 added; section 3 has the "No visits today" line and section 12 says Search or Ctrl+K

## Task Commits

1. **Task 1: The whole phase in the real window, and the checklist for real keys** - `3d80777` (test)

## Verification
- `npm run verify`: exit 0 (7 script tests, 689 page tests, 83 Worker tests, 191 core tests with 1 ignored, 2 ignored in another target)
- Timing test in a release build, on the development PC: 1 passed; the slowest line was 146 ms (one letter)
- `npm run app:build`, then `node scripts/app-smoke.mjs`: exit 0, "app smoke passed". No icmed process and nothing listening on port 8787 afterwards
- No ticked checklist line was removed since `21e841b`; no change there to the Worker, dependencies, version, window settings or first migration; the checklist has no "recent patients" or "find by patient"
- `target/debug/icmed.exe` is built for the local Worker

## Not done: checks for a person

None of these was run. All are unticked in `docs/windows-checklist.md`.

- Real presses of the three keys in a note box, Visit date, Address and on Login (section 13)
- Typing on in place after Escape, and Ctrl+B, Ctrl+I, Ctrl+U, by hand
- The three keys and a name search with a Gujarati keyboard
- The smallest window and Windows Scale 125% and 150%, including whether the lists are clear at a glance
- Back from far down in All case files, and search by name, spelling variant and mobile digits, by hand
- Speed on the clinic PCs
- Section 3: "No visits today" after setup, from the next installer on

If a real key does open a window or page, the plan's fix is `"browserAcceleratorKeys": false` for the window in `src-tauri/tauri.conf.json`. It was not added.

## Decisions Made
See `key-decisions` above.

## Deviations from Plan

None in the code. The checklist has two lines beyond the plan's list, from the plan's own checks by hand: whether the lists are clear at a glance, and speed on the clinic PCs.

## Issues Encountered
None.

## Known Stubs
None.

## User Setup Required
None. The smoke run moved the development data folders to `.smoke-backup-<time>` folders in `%LOCALAPPDATA%`; the current ones hold test data with a password nobody knows, and section 11 says how to delete the first before a check by hand.

## Next Phase Readiness
- All plans of Phase 5 are done. The checks above are pending human verification at the end of the phase.

---
*Phase: 05-finding-and-navigating*
*Completed: 2026-12-30*

## Self-Check: PASSED

Commit `3d80777` is on `main`, the two modified files exist, and the coverage block parses (1 auto-pass, 4 for a human).
