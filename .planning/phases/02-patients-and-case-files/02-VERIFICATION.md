---
phase: 02-patients-and-case-files
verified: 2026-12-28T18:41:44Z
status: human_needed
score: 19/21 must-haves verified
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
covered_digest: "v5:sha256:ed162f080cf83d1a106a208c584f038ab77df5f0aaf89cbfb777e2b59168b3ae"
behavior_unverified: 1
overrides_applied: 0
behavior_unverified_items:
  - truth: "Registrations run one at a time on the single database connection, so two registrations never get the same code (02-01)"
    test: "Start several register_patient calls at once against one ClinicCore, or confirm by reading patients.rs:241-279 that the connection lock is held from the max-code query to the commit"
    expected: "Every patient gets a different, consecutive code and each has one case file"
    why_human: "The code holds the Mutex guard across the transaction, but no test runs two registrations at once"
human_verification:
  - test: "Run `npm run dev`, open http://localhost:1420/?locked in Edge and log in with preview-only (this preview holds only what you type). Register a few patients, one with a very long name and an address of about 30 lines. Look at Home, New patient, Edit and the case file at a page size of 1024x640, then at 125% and 150% zoom."
    expected: "The bar with the name stays at the top while the case file scrolls and nothing hides behind it; long names and addresses wrap; the match panel moves below the form when there is no room beside it; there is never sideways scrolling."
    why_human: "The test browser (jsdom) has no layout, so position, wrapping and zoom cannot be checked automatically."
  - test: "In the same preview use only the keyboard: register a patient with all fields, open it from the list, edit it, and go back."
    expected: "Every control can be reached and shows a focus ring, the selected gender is clear without colour, and the ages, labels and messages read well to the doctor."
    why_human: "Whether the screens feel quick and clear is a judgment."
  - test: "When port 8787 is free, run `npm run app:build && node scripts/app-smoke.mjs` (it deletes the development data folder only)."
    expected: "The last line is 'app smoke passed': register, warn, list, look up, open and edit work in the real window, the last four with no server."
    why_human: "Not run by the verifier: another project owns port 8787. The only real-window evidence is the executor's run of a temporary copy on port 8797."
  - test: "Judge the registration serialization item in behavior_unverified_items."
    expected: "Concurrent registrations get different codes."
    why_human: "No test exercises the ordering invariant."
  - test: "unverified-prohibition: 'MUST NOT show a calculated age as if it were exact'. Open Edit on a patient whose age was typed more than a year ago."
    expected: "You accept or reject that the Age box holds the bare calculated number (42, no ~). Also confirm that years count from the date the age was typed, not from a birthday."
    why_human: "Judgment-tier. The list, case file and match panel show ~; the edit box does not, as the UI contract (section 5) specifies."
  - test: "unverified-prohibition: 'MUST NOT merge, change or hide an existing patient because a new one looks like a duplicate'. Register a duplicate on purpose."
    expected: "Both patients remain, unchanged, with separate codes and case files."
    why_human: "Judgment-tier. Non-authoritative verdict: holds (the match query only reads; registration only inserts)."
  - test: "unverified-prohibition: 'MUST NOT word a match as certainly the same person'. Read the match panel."
    expected: "It says 'Possible existing patient' and nothing claims it is the same person."
    why_human: "Judgment-tier. Non-authoritative verdict: holds."
  - test: "Decide CR-01. Register with Mobile '9876543210 (son)' and '12345 / 67890'."
    expected: "Either fix before real patient data is entered, or accept it with an override. Today the first loses the note and the second is stored as 1234567890."
    why_human: "It breaks no declared must-have, but it changes stored data silently. Whether to accept that is the user's call."
  - test: "With a screen reader, search for an unused code on Home and force a failed match check."
    expected: "Both error messages are read out."
    why_human: "Tests assert role=alert only."
---

# Phase 2: Patients and Case Files Verification Report

**Phase Goal:** The doctor can register a patient in seconds and open that patient's case file
**Verified:** 2026-12-28T18:41:44Z
**Status:** human_needed
**Re-verification:** No, initial verification

No gap blocks the goal in code. The phase is not `passed` because of the human checks, one untested concurrency invariant, and the open CR-01 decision.

## Goal Achievement

### Observable Truths

Rows 1-5 are the roadmap success criteria. Rows 6-21 are the PLAN truths, deduplicated (plan numbers in brackets).

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Register with name and gender only; one case file; code from the logged-in unit | VERIFIED | `patients.rs:235-281`, one transaction; `a_name_and_a_gender_make_one_pending_patient_and_one_case_file` |
| 2 | A matching name or mobile warns, with open that file or continue | VERIFIED | `find_patient_matches`, `MatchPanel.vue`, mounted at `PatientFormView.vue`; Save never blocked; screen and Rust tests |
| 3 | Age typed once, later shown as approximate current age | VERIFIED | `age_recorded_on` stored; `patient.ts` `ageText`; age table in `patient.test.ts` |
| 4 | Find by code, open the full-screen case file, Back to the list | VERIFIED | `find_patient_by_code`, `HomeView.vue`, `home-state.ts`; lookup and return tests |
| 5 | Basic info in a slim sticky bar; Edit opens the full form | VERIFIED (layout needs human) | `CaseFileView.vue` `.patient-bar { position: sticky; top: 0 }`, sibling of `main`, no overflow ancestor; `patient-edit` route |
| 6 | Codes per unit, 4+ digits, past 9999, never reused or edited [01, 06] | VERIFIED | Max query includes trashed rows; `update_patient` names no code or unit; code tests |
| 7 | Same name and mobile make two patients; blanks NULL; UTF-16 limits [01] | VERIFIED | Rust tests pass |
| 8 | A part-failed registration leaves nothing [01] | VERIFIED | `a_failed_case_file_leaves_no_patient` |
| 9 | Registrations run one at a time [01] | PRESENT_BEHAVIOR_UNVERIFIED | Guard held across the transaction; no concurrent test |
| 10 | Locked app reads and writes nothing; patient screens only when unlocked [01] | VERIFIED | `new_row_meta()` first in all six methods; `a_locked_app_reads_and_writes_no_patient`; `App.test.ts` |
| 11 | Five fields, three gender buttons, every core refusal stopped at its field [02, 06] | VERIFIED | `PatientFormView.test.ts` |
| 12 | One save per submit; failed save keeps input; discard asks only when changed [02, 06] | VERIFIED | Double-submit, failure and leave-guard tests |
| 13 | Setup says one PC per unit login [02] | VERIFIED | `SetupView.vue` and its test |
| 14 | Details line order and omissions, empty case file, duplicate-code tag [03] | VERIFIED | `PatientDetails.vue`, `CaseFileView.test.ts` |
| 15 | Case file rereads on open; a late answer never shows on another [03] | VERIFIED | `a late answer for a closed page does not appear on another` |
| 16 | Home list: this unit, highest code number first, 50 a page, its states, return to place; lookup states [04] | VERIFIED | SQL `ORDER BY CAST(...) DESC, p.id`; `HomeView.test.ts` |
| 17 | A shared code lists both patients to pick from [04] | VERIFIED | Core and screen tests |
| 18 | Name spelling rules, tiers, cap of 5 with exact rest, mobile boundary [05] | VERIFIED | `tier`, `word_key`; pair tables in Rust |
| 19 | Match check: 250 ms, late answers ignored, cancelled on leave, error and count states [05] | VERIFIED | Match panel tests |
| 20 | Edit keeps an unchanged age and date, marks pending, runs no duplicate check [06] | VERIFIED | `update_patient` CASE; edit tests in Rust and Vue |
| 21 | All of it works in the real window, edit and lookup offline [06] | UNCERTAIN | Command and argument names match handlers; window not run by the verifier |

**Score:** 19/21 truths verified (1 present, behavior-unverified; 1 needs a person)

### Required Artifacts and Key Links

`gsd-tools verify.artifacts`: 20/20 pass across the six plans. `verify.key-links`: 21/21 verified. All artifacts are imported and used; the six Tauri commands are in `generate_handler!` and `desktop.ts` calls them with matching arguments.

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Status |
|----------|------|--------|--------|
| `HomeView.vue` table | `patients`, `matches` | `SELECT_PATIENT` on `clinic.db` | FLOWING |
| `CaseFileView.vue` | `patient` | `get_patient` | FLOWING |
| `PatientFormView.vue` (edit) | `form` | `get_patient` | FLOWING |
| `MatchPanel.vue` | `results` | `find_patient_matches` | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Build, web, Worker, Rust tests, clippy | `source scripts/dev-env.sh && npm run verify` (once) | exit 0; 196 web, 82 Worker, 95 Rust core; 1 Rust integration test ignored | PASS |
| CR-01 inputs | `normalize_mobile` compiled alone with rustc | see Anti-Patterns | FAIL (defect reproduced) |
| Real window | `node scripts/app-smoke.mjs` | not run: port 8787 belongs to another project | ? SKIP (not run) |

### Probe Execution

None declared, and no `scripts/**/tests/probe-*.sh` is tracked.

### Requirements Coverage

| Requirement | Source Plans | Status | Evidence |
|-------------|--------------|--------|----------|
| REQ-patient-registration | 01, 02, 04 | SATISFIED (see CR-01) | Truths 1, 7, 11; no blood group or allergies field |
| REQ-duplicate-patient-warning | 05, 06 | SATISFIED | Truths 2, 18, 19. A field holding two numbers matches neither; a single word matches only a one-word name (D-04) |
| REQ-patient-age | 02, 03, 06 | SATISFIED | Truths 3, 20 |
| REQ-patient-codes | 01, 02, 03, 04 | SATISFIED | Truths 6, 4, 17 |
| REQ-case-file-page | 01, 03, 04, 06 | SATISFIED (layout needs human) | Truths 4, 5, 14, 15 |

No orphaned requirements. REQUIREMENTS.md already marked all five Complete before this verification.

### Test Quality Audit

| Item | Result |
|------|--------|
| Disabled tests on Phase 2 requirements | 0 (the one `#[ignore]` is the Phase 1 Worker integration test) |
| Circular expected values | None found |
| Assertion level | Value and behavior |
| Weak spot | No test would fail if `position: sticky` were removed; `the page keeps the bar height clear` only checks scroll padding with a stubbed `ResizeObserver` |

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO` or skip markers in phase files. One `shortcut:` comment (`patients.rs:383`, name scan limit).

| File | Line | Finding | Severity | Impact |
|------|------|---------|----------|--------|
| `crates/core/src/patients.rs` | 91-102 | **CR-01** (open): `"9876543210 (son)"` stores `9876543210`; `"12345 / 67890"` stores `1234567890`; `"+971 4 123456"` stores `9714123456` | WARNING | Silent, unrecoverable change to a typed mobile, on register and edit. See below |
| `PatientFormView.vue` / `patients.rs` | 285-316 | **WR-01** (open): saving an unchanged edit bumps `updated_at` and marks pending | WARNING | Once Phase 4 pushes, a stale no-op save could overwrite a newer edit from the other unit. Fix before Phase 4 |
| IN-01 to IN-04 (02-REVIEW.md) | | Open info findings | INFO | Not goal-affecting |

**CR-01 judgment: it breaks no must-have.** Name and gender registration, the case file, codes and the warning all work, and the PLAN's mobile truths and test table hold. The `+91`, leading-0 and 9-digit rules are as specified. It is still a real data defect: the UI contract says "anything else is kept as typed", and `12345 / 67890` is not a 10-digit number, yet digits nobody typed are stored. It can also raise a false "Same mobile number" match on `1234567890`. The fix in 02-REVIEW.md is small; recommended before real patient data is entered.

### Prohibitions (judgment tier, non-authoritative)

All three are flagged `unverified-prohibition, human review recommended`.

| Prohibition | Verdict |
|-------------|---------|
| Calculated age never shown as exact | Holds on list, case file and match panel; the Edit form's Age box shows the calculated number without `~` |
| Never merge, change or hide an existing record on a match | Holds |
| Never word a match as certain | Holds |

### Decision Coverage

18/18 trackable CONTEXT.md decisions honored (`check.decision-coverage-verify`).

### Human Verification Required

The nine items in the `human_verification` frontmatter: layout and zoom, keyboard use, real-window smoke, registration concurrency, the three prohibitions, the CR-01 decision, and screen reader announcements.

---

_Verified: 2026-12-28T18:41:44Z_
_Verifier: Claude (gsd-verifier)_
