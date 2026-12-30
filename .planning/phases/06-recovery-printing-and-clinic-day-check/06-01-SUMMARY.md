---
phase: 06-recovery-printing-and-clinic-day-check
plan: 01
subsystem: ui
tags: [trash, restore, soft-delete, sqlite, tauri, vue]

requires:
  - phase: 01-foundation-and-unit-login
    provides: deleted_at and trash_group_id columns, sync that carries them
  - phase: 05-finding-and-navigating
    provides: visit cards, AppDialog, AppHeader, app smoke test
provides:
  - "core delete_visit, restore (all three tables) and list_trash, with TrashRow and TrashNote"
  - "DataAdapter deleteVisit, restore and listTrash, in the desktop and memory adapters"
  - "DeleteDialog.vue: the one question before a delete"
  - "Trash page, route trash and the header button"
  - "app smoke step 11: delete at Vasna, restore at Vadodara, in two real windows"
affects: [06-02, 06-03, 06-10, 06-11]

actuals:
  tokens: 59810
  basis: touched
  tasks: 1
  commits: 2
plan_head_before: 0dad5bbf9f6a132b5cde92a822c1b620478afded
plan_head_after: 7421ef74fdf6d1a9a9fad937c3b8efd3f2e40027

tech-stack:
  added: []
  patterns:
    - "A delete or restore stamps updated_at with newer_stamp!(updated_at, updated_at), 1 ms on, never the present time"
    - "MemoryAdapter keeps Trash as data.trash[id] beside its records; reads go through liveVisits()"

key-files:
  created:
    - crates/core/src/trash.rs
    - src/components/DeleteDialog.vue
    - src/views/TrashView.vue
    - src/views/TrashView.test.ts
  modified:
    - src/adapters/memory.ts
    - src/components/AppHeader.vue
    - src/components/VisitCard.vue
    - src/components/VisitList.vue
    - scripts/app-smoke.mjs

key-decisions:
  - "A delete or restore stamps updated_at 1 ms after the stored value, so it still says how new the text is (keeps D-16 true)"
  - "Search and Trash sit in one .buttons group in the header, 8px apart; Settings (06-03) goes into the same group"
  - "The delete dialog writes the visit date in long form, as the card does; the Trash page writes it in short form, as its row does"

patterns-established:
  - "A destructive action saves the writing card first (editor.finish()) and opens no dialog if that fails"

requirements-completed: [REQ-trash-restore]

coverage:
  - id: D1
    description: "Core deletes a visit, restores a whole group and lists Trash; a locked app does nothing and an interrupted write changes nothing"
    requirement: REQ-trash-restore
    verification:
      - kind: unit
        ref: "cargo test -p icmed-core --lib trash::"
        status: pass
    human_judgment: false
  - id: D2
    description: "Delete on an open visit card, behind a confirm dialog that saves typed text first"
    requirement: REQ-trash-restore
    verification:
      - kind: unit
        ref: "src/components/VisitList.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Trash page from a header button, with Restore and Back"
    requirement: REQ-trash-restore
    verification:
      - kind: unit
        ref: "src/views/TrashView.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "A visit deleted at one unit is in Trash at the other and, restored there, is back at both"
    requirement: REQ-trash-restore
    verification:
      - kind: e2e
        ref: "scripts/app-smoke.mjs#step 11"
        status: pass
    human_judgment: false
  - id: D5
    description: "Look of the Delete button, dialog, header button and Trash table"
    requirement: REQ-trash-restore
    verification: []
    human_judgment: true
    rationale: "No test looks at layout or colour; the header was not checked at 1024px or 150%"

duration: 11min
completed: 2026-12-31
status: complete
---

# Phase 6 Plan 01: Delete a Visit and Bring It Back Summary

**A visit can be deleted from its card, found on a new Trash page at either unit and restored; rows are only marked, never removed.**

## Performance

- **Duration:** about 11 min
- **Started:** 2026-12-30T19:20Z
- **Completed:** 2026-12-30T19:31Z (31 December, India)
- **Tasks:** 1
- **Files modified:** 23

## Accomplishments

- `trash.rs`: `delete_visit`, `restore` of patients, case files and visits in one transaction, and `list_trash`, newest deletion first, then by id
- Delete on an expanded visit card, with a dialog that names the date and patient and has Cancel in focus
- Trash page from a header button, with Back and Restore
- Smoke step 11 passes in two real windows

## Task Commits

1. **Task 1: Delete one visit, see it in Trash at both units, restore it** - `aff694b` (test), `7421ef7` (feat)

## TDD and Verification

- RED: smoke steps 1 to 10 passed and step 11 failed at the missing Delete button; 15 web tests failed, one of them the old date test described below. The Rust tests are in the new `trash.rs`, so they had no separate failing run.
- GREEN: `npm run verify` exit 0 (707 web tests, 83 Worker tests, 7 script tests, 200 Rust tests with 1 ignored plus 2 ignored elsewhere, clippy clean). `npm run app:build && node scripts/app-smoke.mjs` ended with "app smoke passed".
- `git diff --exit-code 44273ba -- crates/core/migrations worker package.json package-lock.json Cargo.lock` printed nothing.
- Tracer gate: the verification above ran on the content of `7421ef7`; no expansion task follows in this plan.

## Decisions Made

See key-decisions above.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] A date test failed between 00:00 and 05:30 India time**
- **Found during:** Task 1, first test run
- **Issue:** `adapters.test.ts` compared the UTC date slice of a visit with an India date, which blocked the verify command
- **Fix:** compare with `istToday(...)`
- **Files modified:** src/adapters/adapters.test.ts
- **Committed in:** aff694b

**2. [Rule 3 - Blocking] Existing header tests needed the new structure and a router**
- **Found during:** Task 1
- **Issue:** `AppHeader` now uses the router, and Search moved into the `.buttons` group
- **Fix:** selectors and router plugin updated; `App.test.ts` and `shell-components.test.ts` are outside the plan's file list
- **Committed in:** 7421ef7

**3. [Rule 2 - Missing Critical] Restore handles failure and a double press already**
- **Found during:** Task 1
- **Issue:** the plan leaves the other states of the page to 06-11, but without this a failed restore would be silent
- **Fix:** "Restoring..." with all buttons disabled, and "Could not restore. Try again."
- **Committed in:** 7421ef7

**Total deviations:** 3 auto-fixed. **Impact:** no added scope beyond item 3, which 06-11 can test as it stands.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required. The smoke test ran twice and moved the development data folders aside each time, as `com.icmed.clinic.dev*.smoke-backup-*` in `%LOCALAPPDATA%`.

## Next Phase Readiness

- Until 06-02, an edit made at the other PC without knowing of a delete can bring the record back, and a note left open on a visit that the other unit deleted cannot be saved.
- 06-11: the Trash page has no note column, spinner, empty state or load-failure message yet.
- 06-03: the header has one more button and does not wrap yet.

## Self-Check: PASSED
