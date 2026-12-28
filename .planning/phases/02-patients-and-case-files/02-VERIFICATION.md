---
phase: 02-patients-and-case-files
verified: 2026-12-28T21:10:12Z
status: passed
score: 21/21 must-haves verified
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
covered_digest: "v5:sha256:57f3aee0ea9102bee48b3fcc27643c68f63d14ff875c484419efd8375e219930"
behavior_unverified: 0
overrides_applied: 0
overrides:
  - must_have: "CR-01 (code review): mobile normalization can change what was typed"
    reason: "Kept as is by the user's choice. It breaks no declared must-have, so it changes no score"
    accepted_by: "user (02-UAT.md test 8)"
    accepted_at: "2026-12-28T19:25:50Z"
re_verification:
  previous_status: passed
  previous_score: 19/21
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 2: Patients and Case Files Verification Report

**Phase Goal:** The doctor can register a patient in seconds and open that patient's case file
**Verified:** 2026-12-28T21:10:12Z
**Status:** passed
**Re-verification:** Yes. The previous report went stale because quick task 261229-1hh changed 5 UI files. It had no code gaps.

The goal holds. The quick task caused no regression. The human checks of the previous report are answered in `02-UAT.md` (9 of 9 passed).

## Goal Achievement

### Observable Truths

Rows 1-5 are the roadmap success criteria. Rows 6-21 are the PLAN truths, deduplicated (plan numbers in brackets). Since the previous report the only code changes are in `HomeView.vue`, `PatientFormView.vue`, `MatchPanel.vue` and two test files (`git diff --stat 7cf009d HEAD`). Rows on those files were re-read; the others got a regression check.

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Register with name and gender only; one case file; code from the logged-in unit | VERIFIED | `register_patient` in `patients.rs`, one transaction; Rust tests |
| 2 | A matching name or mobile warns, with open that file or continue | VERIFIED | `find_patient_matches`, `MatchPanel.vue` mounted in `PatientFormView.vue`; Save never blocked |
| 3 | Age typed once, later shown as approximate current age | VERIFIED | `age_recorded_on` stored; `ageText` and its table test |
| 4 | Find by code, open the full-screen case file, Back to the list | VERIFIED | `find_patient_by_code`, `HomeView.vue`, `home-state.ts`; screen tests |
| 5 | Basic info in a slim sticky bar; Edit opens the full form | VERIFIED | `CaseFileView.vue` sticky bar and `patient-edit` route; layout passed at UAT test 1 |
| 6 | Codes per unit, 4+ digits, past 9999, never reused or edited [01, 06] | VERIFIED | Max query includes trashed rows; `update_patient` names no code or unit |
| 7 | Same name and mobile make two patients; blanks NULL; UTF-16 limits [01] | VERIFIED | Rust tests |
| 8 | A part-failed registration leaves nothing [01] | VERIFIED | `a_failed_case_file_leaves_no_patient` |
| 9 | Registrations run one at a time [01] | VERIFIED (human) | The connection lock is held from the max-code query to `commit`; the user passed UAT test 4. No automated test runs two at once |
| 10 | Locked app reads and writes nothing; patient screens only when unlocked [01] | VERIFIED | `new_row_meta()` before `db()`; `a_locked_app_reads_and_writes_no_patient`; `App.test.ts` |
| 11 | Five fields, three gender buttons, every core refusal stopped at its field [02, 06] | VERIFIED | `PatientFormView.test.ts`. A field's error now clears when the field changes; `save()` still checks all three |
| 12 | One save per submit; failed save keeps input; discard asks only when changed [02, 06] | VERIFIED | Double-submit, failure and leave-guard tests |
| 13 | Setup says one PC per unit login [02] | VERIFIED | `SetupView.vue` and its test |
| 14 | Details line order and omissions, empty case file, duplicate-code tag [03] | VERIFIED | `PatientDetails.vue`, `CaseFileView.test.ts` |
| 15 | Case file rereads on open; a late answer never shows on another [03] | VERIFIED | Late-answer test |
| 16 | Home list: this unit, highest code number first, 50 a page, its states, return to place; lookup states [04] | VERIFIED | `HomeView.test.ts`, including the new focus-after-retry cases |
| 17 | A shared code lists both patients to pick from [04] | VERIFIED | Core and screen tests |
| 18 | Name spelling rules, tiers, cap of 5 with exact rest, mobile boundary [05] | VERIFIED | Pair tables in Rust |
| 19 | Match check: 250 ms, late answers ignored, cancelled on leave, error and count states [05] | VERIFIED | Match panel tests; the count moved into a computed with the same text |
| 20 | Edit keeps an unchanged age and date, marks pending, runs no duplicate check [06] | VERIFIED | `update_patient`; edit tests in Rust and Vue |
| 21 | All of it works in the real window, edit and lookup offline [06] | VERIFIED (human) | The user passed UAT test 3 (`app smoke passed`). That run predates the quick task, which changes no command or adapter |

**Score:** 21/21 truths verified (0 behavior-unverified)

### Quick Task 261229-1hh (changed after UAT)

| Behavior | Status | Evidence |
|----------|--------|----------|
| Match count shown above Save only when the panel has wrapped | VERIFIED | Screen tests for the text. CSS checked here in headless Edge with the component's own style block: hidden and unwrapped at 912 and 744px, shown and wrapped at 743, 600 and 400px. This was a static page, not the running app |
| Focus is kept after "Try again" on Home | VERIFIED | `HomeView.test.ts`, all four cases |
| Changing Name, Gender or Age removes only that field's error | VERIFIED | `PatientFormView.test.ts` |

### Required Artifacts and Key Links

`verify.artifacts`: 20/20 pass across the six plans. `verify.key-links`: 21/21 verified. The new links of the quick task are present: the `matchPanel` ref reads the exposed `count`, and `retry` calls `PatientTable.focus`.

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Status |
|----------|------|--------|--------|
| `HomeView.vue` table | `patients`, `matches` | `SELECT_PATIENT` on `clinic.db` | FLOWING |
| `CaseFileView.vue` | `patient` | `get_patient` | FLOWING |
| `PatientFormView.vue` (edit) | `form` | `get_patient` | FLOWING |
| `MatchPanel.vue` and the count above Save | `results` | `find_patient_matches` | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Web tests | `npx vitest run` | 13 files, 199 of 199 pass | PASS |
| Build, Rust tests, clippy | `npm run verify` | exit 0, run by the orchestrator just before this check; not repeated. No Rust file changed since the previous report | PASS (reported) |
| Wrap rule | headless Edge, `--dump-dom` | see the quick task table | PASS |
| Real window | `node scripts/app-smoke.mjs` | not run here; user's UAT test 3 | ? SKIP (not run) |

### Probe Execution

None declared.

### Requirements Coverage

| Requirement | Source Plans | Status | Evidence |
|-------------|--------------|--------|----------|
| REQ-patient-registration | 01, 02, 04 | SATISFIED (CR-01 accepted) | Truths 1, 7, 11 |
| REQ-duplicate-patient-warning | 05, 06 | SATISFIED | Truths 2, 18, 19. A field holding two numbers matches neither; a single word matches only a one-word name (D-04) |
| REQ-patient-age | 02, 03, 06 | SATISFIED | Truths 3, 20 |
| REQ-patient-codes | 01, 02, 03, 04 | SATISFIED | Truths 4, 6, 17 |
| REQ-case-file-page | 01, 03, 04, 06 | SATISFIED | Truths 4, 5, 14, 15 |

No orphaned requirements. All five are marked Complete in REQUIREMENTS.md.

### Test Quality Audit

No disabled tests on Phase 2 requirements and no circular expected values found. Weak spots, none blocking: no test would fail if `position: sticky` or the `@container` rule were removed, and no test runs two registrations at once.

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO` or skip markers in phase files. One `shortcut:` comment (`patients.rs:383`, name scan limit).

| File | Finding | Severity | Impact |
|------|---------|----------|--------|
| `crates/core/src/patients.rs` | CR-01: `"9876543210 (son)"` stores `9876543210`; `"12345 / 67890"` stores `1234567890` | Accepted (user override) | Silent change to a typed mobile, on register and edit |
| `PatientFormView.vue` / `patients.rs` | WR-01 (open): saving an unchanged edit bumps `updated_at` and marks pending | WARNING | Once Phase 4 pushes, a stale no-op save could overwrite a newer edit from the other unit. Fix before Phase 4 |
| 02-REVIEW.md | IN-01 to IN-04 open | INFO | Not goal-affecting |

### Advisory (New Scope, Unevidenced)

None.

### Prohibitions (judgment tier)

Resolved by the user at UAT: calculated age not shown as exact, including the bare number in the Edit form's Age box (test 5); no record merged, changed or hidden on a match (test 6); no match worded as certain (test 7). The quick task changes none of this.

### Decision Coverage

18/18 trackable CONTEXT.md decisions honored.

### Human Verification Required

None open. See `02-UAT.md`.

---

_Verified: 2026-12-28T21:10:12Z_
_Verifier: Claude (gsd-verifier)_
