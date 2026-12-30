---
phase: 04-cross-unit-sync
plan: 04
subsystem: ui
tags: [vue, header, sync-status, accessibility]

requires:
  - phase: 04-cross-unit-sync
    provides: "SyncStatus, DataAdapter.getSyncStatus and syncNow, settable MemoryAdapter.syncStatus (04-02)"
provides:
  - "useSyncStatus: the one sync status every screen reads"
  - "Header status line in words and shape, Sync Now, and the record-not-synced message"
  - "changes(n) in messages.ts; --color-status-ok and --color-status-busy"
affects: [04-05, 04-06, 04-07, Enter password button, Refresh notice, close question]

actuals:
  tokens: 29000
  basis: touched
  tasks: 2
  commits: 4

tech-stack:
  added: []
  patterns:
    - "AppHeader polls every second and puts each answer in the shared status; other code watches useSyncStatus and does not poll"

key-files:
  created:
    - src/sync-status.ts
    - src/components/AppHeader.test.ts
  modified:
    - src/components/AppHeader.vue
    - src/messages.ts
    - src/styles/tokens.css
    - src/components/shell-components.test.ts
    - src/App.test.ts
    - src/views/CaseFileView.test.ts
    - src/views/PatientFormView.test.ts

key-decisions:
  - "A running press is remembered by the header that was pressed, not in the shared status"
  - "The state texts live in AppHeader.vue, the only place that shows them"

plan_head_before: 159400f6ab60b5d3bcb917345c9a0f51a1eb1138
plan_head_after: 383b9e5549464ceb4aacb87616403b756299e250
commits: 4

requirements-completed: [REQ-sync-status]

coverage:
  - id: D1
    description: "The header says Synced with the time, Syncing with the count, Offline or Not syncing, each with its own dot"
    requirement: REQ-sync-status
    verification:
      - kind: unit
        ref: "src/components/AppHeader.test.ts#the state in words and shape"
        status: pass
      - kind: manual_procedural
        ref: "Headless Edge screenshot at 1024 px of all four states: one line, solid dot for Offline, ring for Not syncing"
        status: pass
    human_judgment: false
  - id: D2
    description: "Sync Now is never disabled and shows Syncing for at least 1 second and until the cycle ends"
    requirement: REQ-sync-status
    verification:
      - kind: unit
        ref: "src/components/AppHeader.test.ts#Sync Now"
        status: pass
    human_judgment: true
    rationale: "Tested against the memory adapter only. Pressing it in the real app on Windows has not been done."
  - id: D3
    description: "The record-not-synced message names the patient, cuts only the name and hides Synced"
    requirement: REQ-sync-status
    verification:
      - kind: unit
        ref: "src/components/AppHeader.test.ts#a record that could not sync"
        status: pass
      - kind: manual_procedural
        ref: "Headless Edge screenshot at 1024 px with a 62 character name beside three states"
        status: pass
    human_judgment: false
  - id: D4
    description: "Offline, Not syncing and the record message are announced once; Synced and Syncing are not"
    requirement: REQ-sync-status
    verification:
      - kind: unit
        ref: "src/components/AppHeader.test.ts#is announced"
        status: pass
    human_judgment: true
    rationale: "The test checks what is inside the live region. What a screen reader says has not been heard."

duration: 4min
completed: 2026-12-30
status: complete
---

# Phase 4 Plan 04: Sync status in the header Summary

**Every screen with a header now says whether this PC's records are synced, syncing, offline or not syncing, has a Sync Now button, and names the patient whose record the server refused.**

## Performance

- **Duration:** about 4 min (2026-12-30, 07:46Z to 07:50Z), plus initial reading
- **Tasks:** 2
- **Files modified:** 9 (2 created)

## Accomplishments

- The header reads the status on mount and every second, and shows each state in the words of UI-SPEC screen 1 with a dot (ring for Not syncing).
- Sync Now shows Syncing at once, for at least 1 second and until the cycle ends.
- A refused record is named before the state; only the name is cut, and Synced is hidden while it shows.

## Task Commits

1. **Task 1: The state in words and shape (TDD)**
   - `bbe999a` test: failing tests for the sync status in the header
   - `ff77034` feat: show the state of sync in words and shape on every screen
2. **Task 2: Sync Now and the refused record (TDD)**
   - `bc5da46` test: failing tests for Sync Now and the record that could not sync
   - `383b9e5` feat: add Sync Now and name the patient whose record could not sync

## TDD Gate Compliance

Both tasks have a RED `test` commit followed by a GREEN `feat` commit. The first RED commit also holds `src/sync-status.ts`, which the tests import.

- RED task 1: `RED_EVIDENCE_OK` (Vitest JUnit) for `synced 60 seconds ago`: expected "Synced · 1 min ago", there was no state element. 19 of 19 failed.
- RED task 2: `RED_EVIDENCE_OK` for `is a secondary button after the state`: there was no button. The 12 new tests failed, the 19 earlier ones passed.
- Semantic assessment: both targets failed because the element under test did not exist yet, not on a load or fixture fault.

## Verification

| Check | Result |
|-------|--------|
| `npm test -- AppHeader` (at `383b9e5`) | 31 passed |
| `npm run verify:web` (at `383b9e5`) | exit 0: build, script tests, 405 web tests, 82 Worker tests, Worker typecheck |
| Headless Edge screenshot, 1024 px | one line in every state; long name cut with an ellipsis |
| `node scripts/app-smoke.mjs` | not run: 04-05 runs it |
| 125% and 150% scaling | not checked |

No package was added or upgraded, nothing under `crates/` or `src-tauri/` changed, and the version is unchanged.

## Decisions Made

See `key-decisions` in the frontmatter.

## Deviations from Plan

**1. [Rule 3 - Blocking] The worktree was forked from a stale base**
- **Found during:** before Task 1
- **Issue:** HEAD was `c663ade`, with no source code.
- **Fix:** `git merge --ff-only main` to `159400f`. The branch had no commits of its own.

**Total deviations:** 1. **Impact:** none on the product.

## Issues Encountered

None.

## Known limits

- Moving to another screen during the 1 second or longer of a press shows the polled state there, not "Syncing…", because each screen has its own header.
- When a press from Offline or Not syncing fails, the text returns to the live region, so it is announced again.
- The shared status is kept after a lock or reset, so the next header shows it until the first answer (within 1 second).

## Requirements

`REQUIREMENTS.md` is not marked: `requirements.ready-ids` reports `REQ-sync-status` as blocked, because sibling plans also declare it. `requirements-completed` above copies the plan's field as the template requires.

## User Setup Required

None.

## Next Phase Readiness

Ready for 04-05: it makes the header sticky, adds the banners and swaps the button for "Enter password". Its record message must then drop "Sync Now tries again." in the two no-password states.

---
*Phase: 04-cross-unit-sync*
*Completed: 2026-12-30*

## Self-Check: PASSED
