---
phase: 02-patients-and-case-files
reviewed: 2026-12-28T21:08:07Z
depth: standard
files_reviewed: 5
files_reviewed_list:
  - src/components/MatchPanel.vue
  - src/views/HomeView.test.ts
  - src/views/HomeView.vue
  - src/views/PatientFormView.test.ts
  - src/views/PatientFormView.vue
findings:
  critical: 0
  warning: 0
  info: 0
  total: 0
  necessity: 0
status: clean
---

# Phase 2: Code Review Report

**Reviewed:** 2026-12-28T21:08:07Z
**Depth:** standard
**Files Reviewed:** 5
**Status:** clean (no new findings; earlier findings listed below are still open or accepted)

## Summary

Incremental re-review of the files changed since `1b99abb`: focus after "Try again" on Home, the match count repeated above Save when the match panel has wrapped, and clearing a field's error when the field changes. No tests or builds were run.

`status: clean` and the zero counts cover this change only. They do not close the findings carried over from the previous review.

## Narrative Findings (AI reviewer)

No new defects found in the reviewed changes. Checked:

- `retry()` in `HomeView.vue`: failed first load, failed later page, retry that fails again, retry that returns no more rows, and leaving the screen while the retry is loading (the template refs are then empty, so nothing is focused).
- The exposed `count` in `MatchPanel.vue`: it unwraps to a string through the template ref, is empty for a failed check and for blank name and mobile, and is absent on the edit form.
- The 744px container query: it matches `--card-width` + `--space-lg` + `--panel-min-width` (400 + 24 + 320).
- The error-clearing watchers: they run before a later submit event, so they do not remove errors that `save()` has just set.
- The new and changed tests assert the behaviour they name.

**Manual check note:** jsdom does not evaluate container queries, so no test covers when the copied count is visible. At the window's minimum width (1024px) the columns are 912px wide and never wrap. Wrapping needs a viewport narrower than 792 CSS px, for example a 1366px screen at 175% scaling.

## Carried Over From the Previous Review

Source: `02-REVIEW.pass-1.md`. None of these were changed by this diff.

| Finding | Where | State |
|---|---|---|
| CR-01: mobile normalization can rewrite what was typed | `crates/core/src/patients.rs:91-102` | Still in the code; accepted by user override at UAT |
| WR-01: "Save changes" with no change still bumps `updated_at` and marks the row pending | `src/views/PatientFormView.vue:103-142`, `crates/core/src/patients.rs` (`update_patient`) | Open |
| IN-01: gender labels defined twice; unknown values shown differently | `src/views/PatientFormView.vue:16`, `src/components/PatientTable.vue:37` | Open |
| IN-02: route id read only once per view instance | `src/views/PatientFormView.vue:24`, `src/views/CaseFileView.vue` | Open |
| IN-03: scroll reset also runs on a cancelled navigation | `src/router.ts:27` | Open |
| IN-04: `msUntilIstMidnight` used only by its test | `src/ist-date.ts:19` | Open |

---

_Reviewed: 2026-12-28T21:08:07Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
