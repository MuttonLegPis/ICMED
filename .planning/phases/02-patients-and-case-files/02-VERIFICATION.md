---
phase: 02-patients-and-case-files
verified: 2026-12-31T06:17:18Z
status: passed
score: 22/22 must-haves verified
covered_files:
  - ".planning/phases/02-patients-and-case-files/02-01-PLAN.md"
  - ".planning/phases/02-patients-and-case-files/02-01-SUMMARY.md"
  - ".planning/phases/02-patients-and-case-files/02-02-PLAN.md"
  - ".planning/phases/02-patients-and-case-files/02-02-SUMMARY.md"
  - ".planning/phases/02-patients-and-case-files/02-03-PLAN.md"
  - ".planning/phases/02-patients-and-case-files/02-03-SUMMARY.md"
  - ".planning/phases/02-patients-and-case-files/02-04-PLAN.md"
  - ".planning/phases/02-patients-and-case-files/02-04-SUMMARY.md"
  - ".planning/phases/02-patients-and-case-files/02-05-PLAN.md"
  - ".planning/phases/02-patients-and-case-files/02-05-SUMMARY.md"
  - ".planning/phases/02-patients-and-case-files/02-06-PLAN.md"
  - ".planning/phases/02-patients-and-case-files/02-06-SUMMARY.md"
  - "crates/core/src/auth/service.rs"
  - "crates/core/src/auth/service_tests.rs"
  - "crates/core/src/lib.rs"
  - "crates/core/src/patients.rs"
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
  - "src/before-close.ts"
  - "src/components/DiscardDialog.vue"
  - "src/components/MatchPanel.vue"
  - "src/components/PatientCode.vue"
  - "src/components/PatientDetails.vue"
  - "src/components/PatientTable.vue"
  - "src/components/SearchDialog.test.ts"
  - "src/components/SearchDialog.vue"
  - "src/components/SegmentedControl.vue"
  - "src/components/TextField.vue"
  - "src/components/form-components.test.ts"
  - "src/home-state.ts"
  - "src/ist-date.test.ts"
  - "src/ist-date.ts"
  - "src/messages.ts"
  - "src/patient.test.ts"
  - "src/patient.ts"
  - "src/router.ts"
  - "src/shortcuts.ts"
  - "src/styles/base.css"
  - "src/styles/tokens.css"
  - "src/test-setup.ts"
  - "src/views/CaseFileView.test.ts"
  - "src/views/CaseFileView.vue"
  - "src/views/HomeView.test.ts"
  - "src/views/HomeView.vue"
  - "src/views/PatientFormView.test.ts"
  - "src/views/PatientFormView.vue"
  - "src/views/SetupView.test.ts"
  - "src/views/SetupView.vue"
  - "vitest.config.ts"
covered_digest: "v5:sha256:9d8639717c47d5900f6cd537170ef6575f0aff682ebf1da067cfde22d3f5d7c5"
behavior_unverified: 0
overrides_applied: 0
overrides:
  - must_have: "CR-01 (code review): mobile normalization can change what was typed"
    reason: "Kept as is by the user's choice. It breaks no declared must-have, so it changes no score"
    accepted_by: "user (02-UAT.md test 8)"
    accepted_at: "2026-12-28T19:25:50Z"
re_verification:
  previous_status: passed
  previous_score: 22/22
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 2: Patients and Case Files Verification Report

**Phase Goal:** The doctor can register a patient in seconds and open that patient's case file
**Verified:** 2026-12-31T06:17:18Z
**Status:** passed
**Re-verification:** Yes. The report was `stale`: commits `faf6b01..4bcc265` changed 18 covered files.

The goal holds in the current code (HEAD `4bcc265`, no source file uncommitted). Phase 5 deliberately replaced the Home list and code lookup that this phase built; the needs they served are still met.

## Goal Achievement

### Observable Truths

Rows 1-5 are the roadmap success criteria. Rows 6-22 are the PLAN truths, deduplicated (plan numbers in brackets).

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Register with name and gender only; one case file; code from the logged-in unit | VERIFIED | `register_patient`: unit from `new_row_meta`, both inserts in one transaction; Rust tests |
| 2 | A matching name or mobile warns, with open that file or continue | VERIFIED | `find_patient_matches`, `MatchPanel.vue` in `PatientFormView.vue`; a match never blocks Save |
| 3 | Age typed once, later shown as approximate current age | VERIFIED | `age_recorded_on` stored; `currentAge` and `ageText` in `patient.ts`, tested |
| 4 | Find by code, open the full-screen case file, Back to the list | VERIFIED (evolved) | Ctrl+K search (`SearchDialog.vue`, `search_patients`) replaces the Home code box (05 D-01). Back returns to the same tab, order and row. App smoke covers it |
| 5 | Basic info in a slim sticky bar; Edit opens the full form | VERIFIED | Sticky `.patient-bar`, `patient-edit` route. Edit is hidden for a case file in Trash (Phase 6) |
| 6 | Codes per unit, 4+ digits, past 9999, never reused or edited [01, 06] | VERIFIED | Max query includes trashed rows; no non-test code deletes a patient row; an edit sets no code or unit. Numbers of 1,000,000,000 and above, which the app cannot write, are no longer counted (`a_code_too_long_to_be_a_number_is_not_counted`) |
| 7 | Same name and mobile make two patients; blanks NULL; UTF-16 limits [01] | VERIFIED | `clean`; Rust tests |
| 8 | A part-failed registration leaves nothing [01] | VERIFIED | Transaction; `a_failed_case_file_leaves_no_patient` |
| 9 | Registrations run one at a time [01] | VERIFIED (human) | Connection lock held from the max-code query to `commit`; UAT test 4. Only the query's filter changed since. No automated test runs two at once |
| 10 | Locked app reads and writes nothing; patient screens only when unlocked; a notice keeps the form open [01] | VERIFIED | `new_row_meta()` in every patient method; `a_locked_app_reads_and_writes_no_patient`; `App.test.ts` |
| 11 | Five fields, three gender buttons, every core refusal stopped at its field [02, 06] | VERIFIED | `PatientFormView.vue`, with `SegmentedControl.vue` and `GENDER_LABELS`; its tests |
| 12 | One save per submit; failed save keeps input; leaving asks only when changed [02, 06] | VERIFIED | `busy` guard, route guards and, since `faf6b01`, the window X through `setBeforeClose`; `DiscardDialog.vue`; tests in `App.test.ts` and `PatientFormView.test.ts` |
| 13 | Setup says one PC per unit login [02] | VERIFIED | `SetupView.vue`; `SetupView.test.ts` |
| 14 | Details line order and omissions, empty case file, duplicate-code tag [03] | VERIFIED | `PatientDetails.vue` (`genderLabel`), `PatientCode.vue`, `CaseFileView.test.ts` |
| 15 | Case file rereads on open; a late answer never shows on another [03] | VERIFIED | `shown` flag, component keyed by path; late-answer test. A failed read can now be retried by choosing the patient again (tested) |
| 16 | Home list and code lookup, their states, return to place [04] | VERIFIED (evolved) | See "Evolved by later phases". Order by code number, fixed tie order, 50 a page, failed and empty states, and return to place are tested |
| 17 | A shared code lists both patients to pick from [04] | VERIFIED (evolved) | Now in the search pop-up, each tagged Duplicate code, ordered by name; Rust and `SearchDialog` tests |
| 18 | Name spelling rules, tiers, cap of 5 with exact rest, mobile boundary [05] | VERIFIED | `tier`, `word_key`; Rust tests |
| 19 | Match check: 250 ms, late answers ignored, cancelled on leave, error and count states [05] | VERIFIED | `MatchPanel.vue`; screen tests |
| 20 | Edit keeps an unchanged age and date, marks pending, runs no duplicate check [06] | VERIFIED | `edit_patient` (`keep_age`, `Untouched`), `MatchPanel` only on New; Rust and Vue tests. A save with no changed value writes nothing |
| 21 | All of it works in the real window, edit and lookup offline [06] | VERIFIED | `app-smoke.mjs` registers, warns, opens, finds by code and edits offline; reported passed on this code |
| 22 | A long name wraps, also as one unbroken string, the bar grows, and content and focused controls do not hide behind it [03] | VERIFIED (human) | `h1` has `overflow-wrap: anywhere` and no `nowrap` rule applies; `scroll-padding-top` adds the measured `--bar-height`. Checklist K6 and K7, reported passed by the user. The bar styles did not change since |

**Score:** 22/22 truths verified (0 behavior-unverified)

### Evolved by Later Phases

Judged as deliberate changes, not regressions.

| Phase 2 behaviour | Now | Decided in |
|-------------------|-----|------------|
| Recent patients list on Home (02-04, D-07, D-09) | Today's visits and All case files tabs; newest last visit first, sortable by code | 05-CONTEXT D-08, D-09, D-10 |
| Find by patient code box on Home (D-08) | Search pop-up by name, code or mobile; bare digits match both units, this unit first | 05-CONTEXT D-01, D-03 |
| No spinner on the list | `ListSpinner.vue` | Phase 5 |
| New patient is first in the list after registering | Home starts at the top; Today's visits lists a patient only once a visit exists | 05-CONTEXT D-08 |
| `setReturnPoint` / `takeReturnPoint` | `homeState` object | Phase 5 |

Because of this, `verify.artifacts` reports 3 of 4 failures for 02-04 (`listRecentPatients`, the two return-point exports, `find_patient_by_code`), and `verify.key-links` 3 of 4 for 02-04. These are old names, not missing behaviour. The one 02-02 link it reports (`AppDialog`) is indirect: `DiscardDialog.vue` renders `AppDialog`.

### Changes Since the Previous Pass

| Change | Checked |
|--------|---------|
| `faf6b01` (WR-02): the window X asks before it drops a filled-in patient form | `setBeforeClose` is set on mount and cleared before unmount; an open question is answered when the form leaves, so X cannot hang. Five cases in `App.test.ts`. The app smoke does not press X on a patient form |
| `e23d57e` (WR-03): untouched edit fields stay as stored, also for a patient in Trash | The page sends an `Untouched` set; `edit_patient` keeps those columns in one `UPDATE`. Parameter order matches the SQL, and `update_patient` passes the argument through `commands.rs` and `desktop.ts`. Rust and Vue tests. This replaces the reread in the page and its `shortcut:` |
| `578b7e2`, `4b9fcdd`, `6f6e114` (IN-06, IN-01, IN-03) | Truths 6 and 14; a refused leave keeps its scroll place |
| `87efc7f`, `cecdf6f`, `7557047` (Phase 5 items) | Search ties by name; reread of a failed case file; Home resets its unit after a PC reset |

The two-PC checks reported "all as expected" used a build from commit `0590907`. `docs/recheck.md` asks for R1 (the edit merge) and R2 (window X on a patient form) on a build from `4bcc265`; neither is ticked.

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Status |
|----------|------|--------|--------|
| `HomeView.vue` table | rows | `list_case_files` / `list_todays_visits` on the local database | FLOWING |
| `SearchDialog.vue` | `results` | `search_patients` | FLOWING |
| `CaseFileView.vue` | `patient` | `get_patient` | FLOWING |
| `PatientFormView.vue` (edit) | `form` | `get_patient` | FLOWING |
| `MatchPanel.vue` | `results` | `find_patient_matches` | FLOWING |

The patient commands are registered in `src-tauri/src/lib.rs` and called in `src/adapters/desktop.ts`.

### Behavioral Spot-Checks

Not rerun in this pass, on the caller's instruction. These results were reported for the final code and were not observed by the verifier.

| Check | Reported result |
|-------|-----------------|
| `npm run verify` | 849 web, 116 Worker, 236 Rust passed |
| Core integration | 11/11 |
| App smoke | passed |

### Probe Execution

None declared.

### Requirements Coverage

| Requirement | Source Plans | Status | Evidence |
|-------------|--------------|--------|----------|
| REQ-patient-registration | 01, 02, 04 | SATISFIED (CR-01 accepted) | Truths 1, 7, 11 |
| REQ-duplicate-patient-warning | 05, 06 | SATISFIED | Truths 2, 18, 19 |
| REQ-patient-age | 02, 03, 06 | SATISFIED | Truths 3, 20 |
| REQ-patient-codes | 01, 02, 03, 04 | SATISFIED | Truths 4, 6, 17 |
| REQ-case-file-page | 01, 03, 04, 06 | SATISFIED | Truths 4, 5, 14, 15, 22 |

No orphaned requirements. All five are marked Complete in REQUIREMENTS.md.

### Test Quality Audit

| Test File | Linked Req | Finding | Verdict |
|-----------|-----------|---------|---------|
| `CaseFileView.test.ts`, "a long name wraps in the bar" | REQ-case-file-page | Asserts only the `name` class and `title`; does not prove wrapping | WARNING (truth 22 rests on the CSS and the hand check) |

No skipped tests for Phase 2 requirements (the one ignored test in `patients.rs` is Phase 5's speed test) and no circular expected values.

### Anti-Patterns Found

No `TBD`, `FIXME` or `XXX` markers in source, and the new commits add no `shortcut:` or skipped test.

| File | Finding | Severity | Impact |
|------|---------|----------|--------|
| `patients.rs` | CR-01: `"9876543210 (son)"` stores `9876543210` | Accepted (user override) | Silent change to a typed mobile |
| `patients.rs` | `shortcut:` the match check scans every name | INFO | Slow only past about 50k patients |

`02-REVIEW-DISPOSITION.md` lists every other finding as fixed.

### Advisory (New Scope, Unevidenced)

None.

### Prohibitions (judgment tier)

Resolved by the user at UAT: calculated age not shown as exact, including the bare number in the Edit form's Age box (test 5); no record merged, changed or hidden on a match (test 6); no match worded as certain (test 7). `find_patient_matches`, `MatchPanel.vue`'s wording and `ageText` are unchanged.

### Decision Coverage

18/18 trackable CONTEXT.md decisions honored (previous pass; no decision or plan changed since).

### Human Verification Required

None open for this phase's must-haves.

### Gaps Summary

No Phase 2 gaps.

`docs/windows-checklist.md` is a covered file, because plan 02-04 changed it. Any later edit, including ticking its Clinic day boxes, makes this report `stale`.

---

_Verified: 2026-12-31T06:17:18Z_
_Verifier: Claude (gsd-verifier)_
