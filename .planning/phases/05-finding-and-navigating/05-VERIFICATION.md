---
phase: 05-finding-and-navigating
verified: 2027-01-01T17:11:42Z
status: passed
score: 74/74 must-haves verified
covered_files:
  - ".planning/phases/05-finding-and-navigating/05-01-PLAN.md"
  - ".planning/phases/05-finding-and-navigating/05-01-SUMMARY.md"
  - ".planning/phases/05-finding-and-navigating/05-02-PLAN.md"
  - ".planning/phases/05-finding-and-navigating/05-02-SUMMARY.md"
  - ".planning/phases/05-finding-and-navigating/05-03-PLAN.md"
  - ".planning/phases/05-finding-and-navigating/05-03-SUMMARY.md"
  - ".planning/phases/05-finding-and-navigating/05-04-PLAN.md"
  - ".planning/phases/05-finding-and-navigating/05-04-SUMMARY.md"
  - ".planning/phases/05-finding-and-navigating/05-05-PLAN.md"
  - ".planning/phases/05-finding-and-navigating/05-05-SUMMARY.md"
  - ".planning/phases/05-finding-and-navigating/05-06-PLAN.md"
  - ".planning/phases/05-finding-and-navigating/05-06-SUMMARY.md"
  - ".planning/phases/05-finding-and-navigating/05-07-PLAN.md"
  - ".planning/phases/05-finding-and-navigating/05-07-SUMMARY.md"
  - "crates/core/migrations/0002_last_visit.sql"
  - "crates/core/src/db.rs"
  - "crates/core/src/lib.rs"
  - "crates/core/src/patients.rs"
  - "crates/core/src/visits.rs"
  - "docs/windows-checklist-history.md"
  - "docs/windows-checklist.md"
  - "scripts/app-smoke.mjs"
  - "src-tauri/src/commands.rs"
  - "src-tauri/src/lib.rs"
  - "src/App.test.ts"
  - "src/App.vue"
  - "src/adapters/DataAdapter.ts"
  - "src/adapters/adapters.test.ts"
  - "src/adapters/desktop.test.ts"
  - "src/adapters/desktop.ts"
  - "src/adapters/memory.ts"
  - "src/components/AppDialog.vue"
  - "src/components/AppHeader.test.ts"
  - "src/components/AppHeader.vue"
  - "src/components/ListSpinner.vue"
  - "src/components/MatchPanel.vue"
  - "src/components/PatientTable.vue"
  - "src/components/SearchDialog.test.ts"
  - "src/components/SearchDialog.vue"
  - "src/components/SegmentedControl.vue"
  - "src/components/TextField.vue"
  - "src/components/VisitEditor.test.ts"
  - "src/components/VisitEditor.vue"
  - "src/components/VisitList.vue"
  - "src/components/shell-components.test.ts"
  - "src/home-state.ts"
  - "src/ist-date.test.ts"
  - "src/ist-date.ts"
  - "src/patient.ts"
  - "src/router.ts"
  - "src/shortcuts.test.ts"
  - "src/shortcuts.ts"
  - "src/styles/base.css"
  - "src/views/CaseFileView.vue"
  - "src/views/HomeView.test.ts"
  - "src/views/HomeView.vue"
  - "src/views/PatientFormView.vue"
covered_digest: "v5:sha256:5c8ceae1331f665245ecbfb491cc3e2c52a5052b832955dbf9fac1f8ebe39235"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: passed
  previous_score: 74/74
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 5: Finding and Navigating Verification Report

**Phase Goal:** The doctor can reach any patient or today's work in a few clicks or keystrokes
**Verified:** 2027-01-01T17:11:42Z (HEAD `535e2bb`)
**Status:** passed
**Re-verification:** Yes. The previous report went stale through changes after `44a0c07`.

No gap and no regression. Since the previous report the only change under `src`, `src-tauri`, `crates` and `scripts`
is one date in `crates/core/src/sync_tests.rs` (a Phase 6 test). The other changes are the version 1.0.0-beta.1
(`Cargo.toml`, `Cargo.lock`), the "Clinic day" installer table in `docs/windows-checklist.md` (the ticks K1 to K8 are
unchanged), `docs/recheck.md`, `.gitignore`, removal of a test build, and planning files. No hand check is asked again.

## Goal Achievement

### Observable Truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | After login: Today's Visits for the logged-in unit, switch to other or both, Search and New Patient at top | VERIFIED | `HomeView.vue` tabs, unit control, New patient; `AppHeader.vue` Search, beside Trash and Settings |
| 2 | One-click switch between Today and All Case Files; sort by name, code, last visit, unit | VERIFIED | `HomeView.vue` `sortBy`, `PatientTable.vue`; list SQL unchanged |
| 3 | Vasna patient seen today at Vadodara: Vasna in All, Vadodara in Today | VERIFIED | `TODAY` query unchanged; `list_case_files` filters the registering unit |
| 4 | Phone, name or code finds the patient without noticeable delay | VERIFIED | Search code unchanged since the release speed test passed; K4 and UAT 7 by the user |
| 5 | Ctrl+K search, Ctrl+N new case or visit, Ctrl+S saves | VERIFIED | One listener in `App.vue`; `useShortcut` unchanged; K1, K2 by the user |

### Observable Truths (PLAN must_haves)

| Plan | Truths | Status | Notes |
|------|--------|--------|-------|
| 05-01 | 6 of 6 | VERIFIED | Header may now take a second line (see Changed by later phases) |
| 05-02 | 10 of 10 | VERIFIED | Caret restore moved from `SearchDialog` into `AppDialog` |
| 05-03 | 12 of 12 | VERIFIED | Trashed rows are still left out of search and lists |
| 05-04 | 13 of 13 | VERIFIED | Spinner moved into `ListSpinner.vue` |
| 05-05 | 13 of 13 | VERIFIED | Midnight and sleep covered by `HomeView.test.ts` with fake timers |
| 05-06 | 9 of 9 | VERIFIED | Ctrl+P added beside the three keys; an unchanged visit save writes nothing and still shows Saved |
| 05-07 | 6 of 6 | VERIFIED | Checklist section 13 now lives in the history file |

**Score:** 74/74 truths verified (0 present but behavior-unverified)

### Former backstop truths (were `insufficient_spec`)

| Plan | Truth | Status | Explicit evidence |
|------|-------|--------|-------------------|
| 05-01 | Header at small window and 150%, buttons and status fully visible | VERIFIED (evolved) | UAT 4; K6, K7 |
| 05-04 | Long names wrap, nothing scrolls sideways | VERIFIED | UAT 4; K6, K7 |
| 05-05 | Today's table fits with the unit column | VERIFIED | UAT 4; K6 and K7 |
| 05-07 | Real key presses trigger no browser action | VERIFIED | UAT 1, 3; K1 |
| 05-07 | No noticeable delay on the clinic PCs | VERIFIED | UAT 7 (2026-12-30). Checklist C3 repeats it on the clinic day |

### Changed by later phases (evolution, not regression)

| Phase 5 wording | Now | Why it stands |
|-----------------|-----|---------------|
| Header stays one line | It wraps to a second line, and a long Not synced name wraps | Trash and Settings buttons were added; K6 expects "a second line is fine" |
| `windows-checklist.md` has a Finding patients section with all earlier ticks | Moved to `windows-checklist-history.md`; this round's steps are K1 to K8 | The checklist was rewritten for this round |
| A trashed patient cannot be read or edited | Reading gives `in_trash`; an open form or card still saves into the trashed row | Phase 6 Trash behaviour; search and lists still hide it |
| Three shortcuts | Ctrl+P added; Trash and Settings count as unlocked screens | Phase 6 printing and settings |
| Save on Edit patient writes the form | A field not touched takes what is stored now | Phase 4 fix; Ctrl+S still does what Save does |

### Required Artifacts and Key Links

`verify.key-links`: every link of all seven plans verified. `verify.artifacts`: all pass except one, the pattern
"Finding patients" in `docs/windows-checklist.md` (05-07), explained above.

### Data-Flow Trace

| Artifact | Source | Status |
|----------|--------|--------|
| SearchDialog results | `search_patients`, SQLite query | FLOWING |
| Home, All case files | `list_case_files`, SQLite query | FLOWING |
| Home, Today's visits | `list_todays_visits`, SQLite query | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Page, Worker, core and script tests, clippy | `npm run verify` | 849 app, 116 Worker, 236 core, 17 script passed | Reported by caller, run on `535e2bb` |
| Core integration, real window | core-integration, app smoke | Not run this time | Last passed on the same product code (previous report) |
| Search and list speed | `speed` test, ignored by default | Not run this time | Last passed on the same search code |
| Header with a very long refused name | Headless Edge page from the real CSS | Not run this time | `AppHeader.vue` and `base.css` unchanged |

### Probe Execution

No probes declared or present for this phase.

### Requirements Coverage

| Requirement | Plans | Status |
|-------------|-------|--------|
| REQ-home-todays-visits | 05-05, 05-07 | SATISFIED |
| REQ-case-file-browser | 05-03, 05-04, 05-05, 05-07 | SATISFIED |
| REQ-instant-search | 05-01, 05-02, 05-03, 05-07 | SATISFIED |
| REQ-keyboard-shortcuts | 05-06, 05-07 | SATISFIED |

No orphaned requirement.

### Prohibitions

The eight judgment-tier prohibitions of this phase were accepted by the user (UAT 9, 2026-12-30). The product code they
cover is unchanged since the previous report.

### Decision Coverage

All trackable CONTEXT.md decisions are honored by shipped artifacts (14/14).

### Test Quality Audit

No `skip`, `only` or `todo` tests in `src`. The one ignored test (speed) is covered above.

### Anti-Patterns Found

No `TBD`, `FIXME` or `XXX` in the source folders.

### Advisory (New Scope, Unevidenced)

None.

### Deferred by the user (not blocking)

| Check | Where | Note |
|-------|-------|------|
| Leave Home on Today's visits overnight, and once with the PC asleep over midnight. Expected: date and list renew by themselves | `05-UAT.md` test 8, skipped 2026-12-30 | "will test it after deployment". Covered by fake-timer tests. It is recorded only in `05-UAT.md`, not in the clinic-day checklist or its todo |

### Gaps Summary

None.

---

_Verified: 2027-01-01T17:11:42Z_
_Verifier: Claude (gsd-verifier)_
