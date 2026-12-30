---
phase: 04-cross-unit-sync
plan: 06
subsystem: ui
tags: [vue, sync, refresh-notice, case-file, visit-notes]

requires:
  - phase: 04-cross-unit-sync
    provides: "SyncStatus.revision and MemoryAdapter.syncStatus (04-02), the shared useSyncStatus the header polls (04-04), sticky patient bar (04-05)"
provides:
  - "RefreshNotice: 'Changes from the other unit' or 'Could not refresh. Try again.', with Refresh"
  - "Case file and Home compare what they show with what is stored when revision rises"
  - "VisitList reads the stored records before a card opens and the closed visit after it closes"
affects: [04-07, 04-08, two-window check of the notice]

actuals:
  tokens: 50291
  basis: touched
  tasks: 2
  commits: 4

tech-stack:
  added: []
  patterns:
    - "A view watches status.revision (0 while there is no status), rereads, and compares as JSON; it changes only on a press"

key-files:
  created:
    - src/components/RefreshNotice.vue
  modified:
    - src/components/VisitList.vue
    - src/views/CaseFileView.vue
    - src/views/HomeView.vue
    - src/components/VisitList.test.ts
    - src/views/CaseFileView.test.ts
    - src/views/HomeView.test.ts

key-decisions:
  - "The writing card closes before its visit is read again, so nothing can be typed into a card that is about to go"
  - "Add second visit reads again too, because the question before it can stay open for a long time"
  - "Refresh on Home is ignored while a next page is loading, so old pages are not added to new rows"

plan_head_before: c33faf7315c6d337770317c2e9c428798ff54faa
plan_head_after: 9940776b790b3097c46438648a249408bc6375a3
commits: 4

requirements-completed: [REQ-cross-unit-sync]

coverage:
  - id: D1
    description: "The case file offers Refresh when the stored patient or visits differ, and changes only on the press"
    requirement: REQ-cross-unit-sync
    verification:
      - kind: unit
        ref: "src/views/CaseFileView.test.ts (notice, Refresh, failed read, late answer, No visits yet)"
        status: pass
    human_judgment: true
    rationale: "Judgment prohibition: nothing may move under the doctor. Tested in jsdom with the memory adapter; scrolling in the real window has not been seen."
  - id: D2
    description: "No writing card starts from text older than the database, and a closed card shows the stored text"
    requirement: REQ-cross-unit-sync
    verification:
      - kind: unit
        ref: "src/components/VisitList.test.ts (Edit, Edit today's visit, New visit, Add second visit, Done)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Home offers Refresh for the listed patients and keeps the rows until the press"
    requirement: REQ-cross-unit-sync
    verification:
      - kind: unit
        ref: "src/views/HomeView.test.ts (notice by the heading through late answer)"
        status: pass
    human_judgment: false
  - id: D4
    description: "In the patient bar a long name is cut with an ellipsis, the notice and Edit patient stay whole, at 1024x640 and 150% scaling"
    verification:
      - kind: unit
        ref: "src/views/CaseFileView.test.ts#a long name is cut to one line, with the whole name in the title"
        status: pass
    human_judgment: true
    rationale: "The test only checks the class and the title. The layout was not looked at; 04-08 checks it in real windows."

duration: 6min
completed: 2026-12-30
status: complete
---

# Phase 4 Plan 06: Refresh for changes from the other unit Summary

**The case file and Home keep still when the other unit's records arrive, offer Refresh, and read the stored visits before any card opens.**

## Performance

- **Duration:** about 6 min (ended 2026-12-30T08:09Z), plus initial reading
- **Tasks:** 2
- **Files changed:** 7 (1 created)

## Accomplishments

- The notice sits left of "Edit patient" and on the "Recent patients" row; this PC's own uploads show nothing.
- Refresh keeps open cards, the writing card and an unstored new card, and moves focus to the name or heading without scrolling.
- "New visit" and "Edit" read the stored records first; a failed read opens no card.
- A card closed without typing shows the newer text.
- A long patient name is one line with an ellipsis and a `title`.

## Task Commits

1. **Task 1: Refresh on the case file, and no card from old text (TDD)**
   - `96dfbdc` test: failing tests
   - `15cedd0` feat: Refresh on the case file
2. **Task 2: Refresh on Home (TDD)**
   - `cdd2687` test: failing tests
   - `9940776` feat: Refresh on Home

## TDD Gate Compliance

Both tasks have a RED `test` commit followed by a GREEN `feat` commit. `check tdd-red-evidence` (Vitest JUnit) gave `RED_EVIDENCE_OK` for both.

- RED task 1: `Edit on a card that is out of date opens with the stored text` expected the stored text and got the old one. 22 of 75 failed. Assessment: intended, nothing read the records again.
- RED task 2: `a name changed at the other unit shows the notice by the heading` found no notice. 11 of 41 failed. Assessment: intended.
- One Task 1 test was renamed in the `feat` commit; its body is unchanged.

## Verification

| Check | Result |
|-------|--------|
| `npm test -- VisitList`, `CaseFileView` | 75 passed |
| `npm test -- VisitEditor` | 60 passed |
| `npm test -- HomeView` | 41 passed |
| `npm test` (at `9940776`) | 468 passed |
| `npm run build` (at `9940776`) | exit 0 |
| `VisitEditor.vue` unchanged | yes |
| App smoke test, desktop app | NOT RUN (not allowed in this run) |
| `npm run verify` (worker, cargo, clippy) | NOT RUN; no file under `worker/`, `crates/` or `src-tauri/` changed |

No package was added or upgraded, and the version is unchanged.

## Deviations from Plan

**1. [Rule 3 - Blocking] The worktree was forked from a stale base**
- **Found during:** before Task 1
- **Fix:** `git merge --ff-only main` to `c33faf7`. The branch had no commits of its own.

**2. [Rule 1 - Bug] The closed card could lose keystrokes**
- **Found during:** Task 1
- **Issue:** with the read placed before the card closes, text typed during the read would be dropped, as the card saves nothing when it goes.
- **Fix:** the card closes first, then its visit is read and replaced.
- **Committed in:** `15cedd0`

**3. [Rule 2 - Missing critical] Add second visit reads again**
- **Found during:** Task 1
- **Issue:** the footnote banner and Repeat could be older than the database after the question had been open a while.
- **Committed in:** `15cedd0`

**Total deviations:** 3. **Impact:** none on scope.

## Issues Encountered

None.

## Known limits

- The notice is mounted together with its `role="status"`, so a screen reader may not announce it. Not checked with one.
- A revision that rises while a view is still loading for the first time starts no comparison; the next one does.

## Requirements

`REQUIREMENTS.md` is not marked: `requirements.ready-ids` reports `REQ-cross-unit-sync` as blocked, because sibling plans also declare it. `requirements-completed` above copies the plan's field as the template requires.

## User Setup Required

None.

## Next Phase Readiness

04-08 checks the notice and the patient bar in two real windows, including 150% scaling.

---
*Phase: 04-cross-unit-sync*
*Completed: 2026-12-30*

## Self-Check: PASSED
