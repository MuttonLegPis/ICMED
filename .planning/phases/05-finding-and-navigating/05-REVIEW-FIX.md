---
phase: 05-finding-and-navigating
fixed_at: 2026-12-30T17:02:00Z
review_path: .planning/phases/05-finding-and-navigating/05-REVIEW.md
iteration: 1
findings_in_scope: 3
fixed: 3
skipped: 0
status: all_fixed
---

# Phase 5: Code Review Fix Report

**Fixed at:** 2026-12-30
**Source review:** .planning/phases/05-finding-and-navigating/05-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 3 (the Warnings; the 3 Info items were not in scope and stay open)
- Fixed: 3
- Skipped: 0

## Fixed Issues

### WR-01: A late `focus()` takes the keyboard out of the open search pop-up

**Files modified:** `src/App.vue`, `src/components/VisitList.vue`, `src/shortcuts.test.ts`
**Commit:** 56cd5cb
**Applied fix:** Not the per-caller check the review suggested. The screen behind the pop-up is now `inert`
while search is open, which covers every late caller at once: the note box, Done, Try again, the Home rows,
the case-file name and the edit form's autofocus. The "already a visit today" question closes the pop-up
before it shows, as the review suggested.

Behaviour to know: a focus that arrives while the pop-up is open is dropped, not delayed. After Escape the
focus goes back to where it was when the pop-up opened, so a new note card may need a click. When the
question about a second visit closes the pop-up, the search text typed so far is gone.

jsdom does not enforce `inert`, so the test checks that the screen is marked inert. That Chromium then blocks
both `focus()` and a script-set selection was checked once in headless Edge, not in the app window.

### WR-02: Refresh throws after a failed midnight reload

**Files modified:** `src/views/HomeView.vue`, `src/views/HomeView.test.ts`
**Commit:** 3e1a822
**Applied fix:** `renew()` clears the notice together with the rows.

### WR-03: An older comparison can overwrite a newer one on Home

**Files modified:** `src/views/HomeView.vue`, `src/views/HomeView.test.ts`
**Commit:** 7353de3
**Applied fix:** `compare()` counts its reads and ignores an answer, or a failure, that a later one has overtaken.

## Verification

Each new test failed before its fix. In the main checkout at 7353de3: `npm test` 694 passed, `npm run build`
passed. `scripts/app-smoke.mjs` was not run.

---

_Fixed: 2026-12-30_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_

## Follow-up: WR-01 reworked

The real-window smoke test (step 9) failed with `56cd5cb`: `inert` loses the caret in a note, so typing after Escape went to the start of the box. The wrapper is removed. `AppDialog.vue` now takes focus back when something outside the top dialog takes it. 694 page tests and the smoke test pass.
