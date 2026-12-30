---
phase: 02-patients-and-case-files
verified: 2026-12-30T12:31:17Z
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
  - "src/components/MatchPanel.vue"
  - "src/components/PatientCode.vue"
  - "src/components/PatientDetails.vue"
  - "src/components/PatientTable.vue"
  - "src/components/TextField.vue"
  - "src/components/form-components.test.ts"
  - "src/home-state.ts"
  - "src/ist-date.test.ts"
  - "src/ist-date.ts"
  - "src/messages.ts"
  - "src/patient.test.ts"
  - "src/patient.ts"
  - "src/router.ts"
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
covered_digest: "v5:sha256:4161b557d5fe55ad1ff52850b216b5ab38cc87485ee73dec86f081ba1fdc257b"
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
**Verified:** 2026-12-30T12:31:17Z
**Status:** passed
**Re-verification:** Yes. The report was `stale` because `docs/windows-checklist.md` changed.

The goal holds. All 22 truths pass without an override.

Since the previous report, commit 32af56d changed one line of `docs/windows-checklist.md` (a long patient name wraps, not ellipsis) and three Phase 4 documents. `git diff 7e72d46 -- src crates src-tauri scripts vitest.config.ts` is empty: no source or test changed.

## Goal Achievement

### Observable Truths

Rows 1-5 are the roadmap success criteria. Rows 6-22 are the PLAN truths, deduplicated (plan numbers in brackets).

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Register with name and gender only; one case file; code from the logged-in unit | VERIFIED | `register_patient`: unit from `new_row_meta`, both inserts in one transaction; Rust tests |
| 2 | A matching name or mobile warns, with open that file or continue | VERIFIED | `find_patient_matches`, `MatchPanel.vue` in `PatientFormView.vue`; a match never blocks Save |
| 3 | Age typed once, later shown as approximate current age | VERIFIED | `age_recorded_on` stored; `currentAge` and `ageText` in `patient.ts`, tested |
| 4 | Find by code, open the full-screen case file, Back to the list | VERIFIED | `find_patient_by_code`, `HomeView.vue`, `home-state.ts`; screen tests |
| 5 | Basic info in a slim sticky bar; Edit opens the full form | VERIFIED | Sticky `.patient-bar`, `patient-edit` route |
| 6 | Codes per unit, 4+ digits, past 9999, never reused or edited [01, 06] | VERIFIED | Max query includes trashed rows; `update_patient` sets no code or unit |
| 7 | Same name and mobile make two patients; blanks NULL; UTF-16 limits [01] | VERIFIED | `clean`; Rust tests |
| 8 | A part-failed registration leaves nothing [01] | VERIFIED | Transaction; Rust tests |
| 9 | Registrations run one at a time [01] | VERIFIED (human) | Connection lock held from the max-code query to `commit`; UAT test 4. `register_patient` has no commit since UAT. No automated test runs two at once |
| 10 | Locked app reads and writes nothing; patient screens only when unlocked; a notice keeps the form open [01] | VERIFIED | `new_row_meta()` in every patient method; Rust tests; `App.test.ts` |
| 11 | Five fields, three gender buttons, every core refusal stopped at its field [02, 06] | VERIFIED | `PatientFormView.vue` and its tests |
| 12 | One save per submit; failed save keeps input; leaving by Back asks only when changed [02, 06] | VERIFIED | `busy` guard and `onBeforeRouteLeave`; tests. Closing the window is not covered (WR-02) |
| 13 | Setup says one PC per unit login [02] | VERIFIED | `SetupView.vue`; `SetupView.test.ts` |
| 14 | Details line order and omissions, empty case file, duplicate-code tag [03] | VERIFIED | `PatientDetails.vue`, `PatientCode.vue`, `CaseFileView.test.ts` |
| 15 | Case file rereads on open; a late answer never shows on another [03] | VERIFIED | Late-answer test |
| 16 | Home list: this unit, highest code number first, 50 a page, its states, return to place; lookup states [04] | VERIFIED | `list_recent_patients`, `HomeView.vue`, `HomeView.test.ts` |
| 17 | A shared code lists both patients to pick from [04] | VERIFIED | Core and screen tests |
| 18 | Name spelling rules, tiers, cap of 5 with exact rest, mobile boundary [05] | VERIFIED | `tier`, `word_key`; Rust tests |
| 19 | Match check: 250 ms, late answers ignored, cancelled on leave, error and count states [05] | VERIFIED | `MatchPanel.vue`; screen tests |
| 20 | Edit keeps an unchanged age and date, marks pending, runs no duplicate check [06] | VERIFIED | `update_patient`; edit tests in Rust and Vue |
| 21 | All of it works in the real window, edit and lookup offline [06] | VERIFIED (human) | UAT test 3, and the later smoke pass recorded in 42ad572. The smoke test was not run here or since 7e72d46 (a CSS change to the bar) |
| 22 | A long name wraps, also as one unbroken string, the bar grows, and content and focused controls do not hide behind it [03] | VERIFIED | `h1.name` is `white-space: normal` with no ellipsis; `h1` has `overflow-wrap: anywhere`; `--bar-height` follows the bar's height. Measured in headless Edge by the previous pass (below) |

**Score:** 22/22 truths verified (0 behavior-unverified)

### Truth 22 Layout Measurement

Carried from the 2026-12-30T12:26:25Z pass, not repeated: the source has not changed since. The page was a static copy of the bar markup with the real `tokens.css`, `base.css`, `CaseFileView.vue` and `RefreshNotice.vue` styles (not the mounted app), in headless Edge at 1000x548.

| Name | Refresh notice | Name width / height (px) | Bar height (px) | Clipped | Sideways scroll | Control hidden behind bar |
|------|----------------|--------------------------|-----------------|---------|-----------------|---------------------------|
| 55 characters | no | 639 / 28 | 69 | no | no | no |
| 80 characters, unbroken | no | 639 / 56 | 97 | no | no | no |
| 200 characters | no | 639 / 84 | 125 | no | no | no |
| 55 characters | yes | 358 / 56 | 97 | no | no | no |
| 80 characters, unbroken | yes | 358 / 112 | 153 | no | no | no |
| 200 characters | yes | 358 / 168 | 209 | no | no | no |

At about 660 CSS px (below the app's minimum window) with the notice showing, the name column shrinks to 42px and the bar grows taller than the window. INFO, not a must-have failure.

### Advisory (New Scope, Unevidenced)

None.

### Required Artifacts and Key Links

`verify.artifacts`: all 20 pass across the six plans. `verify.key-links`: 21/21 verified.

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Status |
|----------|------|--------|--------|
| `HomeView.vue` table | `patients`, `matches` | `SELECT_PATIENT` on the local database | FLOWING |
| `CaseFileView.vue` | `patient` | `get_patient` | FLOWING |
| `PatientFormView.vue` (edit) | `form` | `get_patient` | FLOWING |
| `MatchPanel.vue` and the count above Save | `results` | `find_patient_matches` | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Phase 2 web tests, including the case file | `npx vitest run` on the CaseFile, Home, PatientForm, Setup, App, patient, ist-date, adapters and form-components tests | 10 files, 237 passed | PASS |
| Patient core tests | `cargo test -p icmed-core patients` | 42 passed | PASS |

The full build and the app smoke test were not run.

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

### Phase 1 Regression Check

The Phase 1 report says `passed` (37/37) and all Phase 1 plan artifacts still pass `verify.artifacts`. Its status now reads `stale`, again because `docs/windows-checklist.md` changed. The Phase 1 test suites were not re-run.

### Test Quality Audit

| Test File | Linked Req | Finding | Verdict |
|-----------|-----------|---------|---------|
| `CaseFileView.test.ts`, "a long name wraps in the bar" | REQ-case-file-page | Asserts only the `name` class and `title`, which also held while the CSS cut the name with an ellipsis. It does not prove wrapping | WARNING (insufficient assertion; truth 22 rests on the CSS and the Edge measurement) |

No skipped tests for Phase 2 requirements and no circular expected values. Also unproven by tests: the bar stays sticky (no layout in jsdom), and two registrations at once.

### Anti-Patterns Found

No `TBD`, `FIXME` or `XXX` markers in the Phase 2 views, components or `patients.rs`. One Phase 2 `shortcut:` comment (`patients.rs:400`, name scan limit).

| File | Finding | Severity | Impact |
|------|---------|----------|--------|
| `PatientFormView.vue`, `App.vue` | WR-02: closing the window drops a filled-in New or Edit patient form without asking | WARNING | Typed details are lost. No Phase 2 must-have covers window close |
| `PatientFormView.vue`, `patients.rs` | WR-03: saving an edit form opened before a sync writes all four fields, old values included, over the other unit's change | WARNING | Possible silent loss of the other unit's correction. Breaks no Phase 2 must-have |
| `patients.rs` | CR-01: `"9876543210 (son)"` stores `9876543210` | Accepted (user override) | Silent change to a typed mobile |
| `HomeView.vue` | IN-05: a successful Refresh does not clear the paging error | INFO | Paging stays stopped until Try again |
| `patients.rs`, `app-smoke.mjs` | IN-06, IN-07 (from the review, not reproduced) | INFO | Not goal-affecting |
| `04-06-PLAN.md:129` | Still says the bar `h1` gets one line with an ellipsis; commit 32af56d fixed line 122 but not this sentence | INFO | Stale plan text, outside this phase and this report's covered files |

`02-REVIEW-DISPOSITION.md` is out of date: it lists WR-01 as open (it is fixed) and has no entry for WR-02, WR-03 or IN-05 to IN-07.

### Prohibitions (judgment tier)

Resolved by the user at UAT: calculated age not shown as exact, including the bare number in the Edit form's Age box (test 5); no record merged, changed or hidden on a match (test 6); no match worded as certain (test 7). No source has changed since the previous pass.

### Decision Coverage

18/18 trackable CONTEXT.md decisions honored.

### Human Verification Required

None open. The two `<human-check>` blocks in 02-06-PLAN.md (layout and zoom; keyboard-only use) passed as 02-UAT.md tests 1 and 2 and are not reopened.

### Gaps Summary

No Phase 2 gaps.

`docs/windows-checklist.md` is in the covered files of this report and of Phase 1's, so any later edit to it, including ticking its boxes, makes them `stale`.

---

_Verified: 2026-12-30T12:31:17Z_
_Verifier: Claude (gsd-verifier)_
