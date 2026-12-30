---
phase: 06-recovery-printing-and-clinic-day-check
fixed_at: 2026-12-31T00:00:00Z
review_path: .planning/phases/06-recovery-printing-and-clinic-day-check/06-REVIEW.md
iteration: 1
findings_in_scope: 5
fixed: 5
skipped: 0
status: partial
---

# Phase 6: Code Review Fix Report

**Source review:** 06-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 5 (CR-01, WR-01 to WR-04)
- Fixed: 5, of which WR-04 in part (one case needs new wording, see below)
- Info findings IN-01 to IN-04: out of scope, still open

## Fixed Issues

### CR-01: A visit deleted and then restored at the other unit is missing from the printout

**Files modified:** `src/components/VisitList.vue`, `src/components/PrintSheet.test.ts`
**Commit:** 7182fc7
**Applied fix:** `close()` clears `gone`. The test (in `PrintSheet.test.ts`, which has the print helpers) fails without it.

### WR-01: Every backup file says that the backup failed

**Files modified:** `crates/core/src/backup.rs`
**Commit:** f73ab28
**Applied fix:** the mark is removed from the temporary copy before it is renamed. The test fails without it.

### WR-02: A failed backup leaves `backup.tmp` behind

**Files modified:** `crates/core/src/backup.rs`, `crates/core/src/auth/service.rs`
**Commit:** 5f68597
**Applied fix:** `backup.tmp` is removed on any error. For the second point in the finding (a disk too full to write the mark), the failure is also kept in memory, so the banner still shows while the app runs. Both tests fail without the fix.

### WR-03: The last print stays in the page and can be printed again after it is out of date

**Files modified:** `src/components/PrintSheet.vue`, `src/components/PrintSheet.test.ts`
**Commit:** dafa3b2
**Applied fix:** not the suggested `afterprint`. The sheet is cleared on `contextmenu`, the only other way to reach Print (accelerator keys are off), so it does not depend on when WebView2 fires `afterprint`; an early one would print a blank page. The test fails without it. Not checked by hand in the real window.

### WR-04: Trash says "No visits" for case files that have visits, and some visits are shown nowhere

**Files modified:** `crates/core/src/trash.rs`, `src/adapters/memory.ts`, `src/adapters/adapters.test.ts`
**Commit:** b279ce7
**Applied fix:** a case-file row shows the newest visit that Restore brings back (its group, and any still live, such as one written at the other unit). If there is none, it shows the newest visit trashed earlier. "No visits" now appears only when there are none, so the UI-SPEC wording is unchanged. Both new tests fail without the fix.

**Not fixed:**
- Restore on a visit row whose case file was just deleted at the other unit still says "Restored the visit of ...". The reloaded list then has the "Case file" row. Saying more needs new wording, or restoring the case file too; both are product decisions.
- A visit trashed before its case file is still not listed on its own while the case file is in Trash. The UI-SPEC (screen 5) decides this.

## Verification

Run in the main checkout `D:\Codespace\ICMED`, after the last code commit.

| Command | Result |
|---------|--------|
| `npm run verify` | passed: 12 script tests, 831 app tests, 116 Worker tests, 228 Rust core tests (1 ignored in that run, the Worker ones separate), clippy clean |
| `node scripts/core-integration.mjs` | passed: 11 tests |
| `npm run app:build && node scripts/app-smoke.mjs` | passed (debug build, development data folders, local Worker) |

Nothing was deployed or pushed.

---

_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
