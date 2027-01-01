---
phase: 06-recovery-printing-and-clinic-day-check
verified: 2027-01-01T17:05:02Z
status: human_needed
score: 4/5 must-haves verified   # the fifth (clinic day) is deferred by override and is NOT verified
covered_files:
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-01-PLAN.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-01-SUMMARY.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-02-PLAN.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-02-SUMMARY.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-03-PLAN.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-03-SUMMARY.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-04-PLAN.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-04-SUMMARY.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-05-PLAN.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-05-SUMMARY.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-06-PLAN.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-06-SUMMARY.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-07-PLAN.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-07-SUMMARY.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-08-PLAN.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-08-SUMMARY.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-09-PLAN.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-09-SUMMARY.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-10-PLAN.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-10-SUMMARY.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-11-PLAN.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-11-SUMMARY.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-12-PLAN.md"
  - ".planning/phases/06-recovery-printing-and-clinic-day-check/06-12-SUMMARY.md"
  - "Cargo.lock"
  - "Cargo.toml"
  - "crates/core/Cargo.toml"
  - "crates/core/src/auth/service.rs"
  - "crates/core/src/auth/service_tests.rs"
  - "crates/core/src/backup.rs"
  - "crates/core/src/db.rs"
  - "crates/core/src/error.rs"
  - "crates/core/src/lib.rs"
  - "crates/core/src/patients.rs"
  - "crates/core/src/settings.rs"
  - "crates/core/src/sync.rs"
  - "crates/core/src/sync_tests.rs"
  - "crates/core/src/time.rs"
  - "crates/core/src/trash.rs"
  - "crates/core/src/visits.rs"
  - "crates/core/tests/worker_integration.rs"
  - "docs/recheck.md"
  - "docs/restore-backup.md"
  - "docs/windows-checklist-history.md"
  - "docs/windows-checklist.md"
  - "package.json"
  - "scripts/account.mjs"
  - "scripts/account.test.mjs"
  - "scripts/app-smoke.mjs"
  - "scripts/aside.mjs"
  - "scripts/clinic-day.mjs"
  - "scripts/clinic-day.test.mjs"
  - "scripts/smoke.mjs"
  - "scripts/smoke.test.mjs"
  - "src-tauri/build.rs"
  - "src-tauri/src/commands.rs"
  - "src-tauri/src/lib.rs"
  - "src-tauri/tauri.conf.json"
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
  - "src/components/DeleteDialog.vue"
  - "src/components/DiscardDialog.vue"
  - "src/components/ListSpinner.vue"
  - "src/components/NotePreview.vue"
  - "src/components/PasswordDialog.vue"
  - "src/components/PatientCode.vue"
  - "src/components/PatientDetails.vue"
  - "src/components/PatientTable.vue"
  - "src/components/PrintSheet.test.ts"
  - "src/components/PrintSheet.vue"
  - "src/components/ResetDialog.test.ts"
  - "src/components/SearchDialog.vue"
  - "src/components/VisitCard.vue"
  - "src/components/VisitEditor.test.ts"
  - "src/components/VisitEditor.vue"
  - "src/components/VisitList.test.ts"
  - "src/components/VisitList.vue"
  - "src/components/shell-components.test.ts"
  - "src/messages.ts"
  - "src/patient.ts"
  - "src/router.ts"
  - "src/shortcuts.test.ts"
  - "src/shortcuts.ts"
  - "src/styles/print.css"
  - "src/styles/tokens.css"
  - "src/views/CaseFileView.test.ts"
  - "src/views/CaseFileView.vue"
  - "src/views/HomeView.test.ts"
  - "src/views/HomeView.vue"
  - "src/views/PatientFormView.test.ts"
  - "src/views/PatientFormView.vue"
  - "src/views/SettingsView.test.ts"
  - "src/views/SettingsView.vue"
  - "src/views/TrashView.test.ts"
  - "src/views/TrashView.vue"
  - "worker/src/sync.ts"
  - "worker/test/sync.test.ts"
covered_digest: "v5:sha256:cfd983b4ca792c917639a4c1285211ccd1da75b2052e683b8327997d6f68f787"
behavior_unverified: 0
overrides_applied: 1
overrides:
  - must_have: "Both units complete a full working day on the app, including a period offline, and every visit is saved and present on both PCs"
    reason: "User decision of 2027-01-01: \"The Real day clinic test will be shifted after an entirely new milestone so complete this phase and hence the milestone\". Covers ROADMAP criterion 5, the \"run a full clinic day at both units\" part of the goal, and plan 06-09 Tasks 2 and 3. Not run, not achieved."
    accepted_by: "Yash Shah"
    accepted_at: "2027-01-01T17:00:22Z"
deferred:
  - truth: "Both units complete a full working day on the app, including a period offline, and every visit is saved and present on both PCs (plan 06-09 Tasks 2 and 3)"
    addressed_in: "After the next milestone (user decision, 2027-01-01)"
    evidence: "ROADMAP criterion 5 note; .planning/todos/pending/2027-01-01-run-the-clinic-day.md; 06-09-SUMMARY.md"
human_verification:
  - test: "Accept, or reject by number, the eight judgment prohibitions listed under \"Prohibitions\" below. One answer covers all eight; no new hand check is needed."
    expected: "\"accept\""
    why_human: "Plans 06-01, 02, 04, 05, 06, 07 and 12 mark them verification: judgment. The verifier's verdict (no breach found) does not count as resolution, and no user acceptance of them is recorded (Phase 5 got the same acceptance in its UAT 9)."
---

# Phase 6: Recovery, Printing and Clinic-Day Check Verification Report

**Phase Goal:** The doctor can undo deletions, rely on backups, print treatments, and run a full clinic day at both units
**Verified:** 2027-01-01T17:05:02Z
**Status:** human_needed
**Re-verification:** No, initial verification

The code for criteria 1 to 4 is achieved. The clinic day (criterion 5) is **not** achieved: the user deferred it. The only open item is the user's acceptance of the prohibitions.

## Goal Achievement

### Observable Truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Deleting a case file moves patient, case file and visits to Trash together; restoring brings them back on both PCs, except visits trashed separately earlier | VERIFIED | `trash.rs` `delete_case_file`/`restore` in one transaction, group id per delete; merge rule `moved` in `worker/src/sync.ts`. Tests `a_deleted_case_file_is_one_group_but_for_a_visit_trashed_earlier`, and 11/11 two-PC tests against a local Worker (run now). Hand checks T1 to T4, R3. |
| 2 | Closing the app writes a backup that opens with the latest notes; backups older than 30 days go, the newest 7 stay | VERIFIED | `RunEvent::Exit` calls `core.backup()` (`src-tauri/src/lib.rs:85-88`); `VACUUM INTO` then rename; `prune`. Tests `the_copy_is_one_file_with_the_last_save_and_the_sync_state`, `files_older_than_30_days_go_and_other_names_stay`, `the_newest_seven_stay_however_old`. Hand checks B1 to B7. |
| 3 | Print or PDF the Treatment of one visit or the full case file on A4, with name and date, no Complain or Footnote | VERIFIED | `PrintSheet.vue`, `print.css` (`@page size: A4`; only `.print-sheet` prints). `PrintSheet.test.ts` asserts the exact page parts. Hand checks P1 to P7 on paper and PDF. |
| 4 | Each unit sets its clinic name, address and phone; its prints use that header even for visits made at the other unit | VERIFIED | `settings.rs` (local `clinic_settings`, never synced), `SettingsView.vue`, header read at each print. Four settings tests, `PrintSheet.test.ts`. Hand check P1. |
| 5 | Both units complete a full working day, including a period offline, every visit on both PCs | DEFERRED, PASSED (override). **Not verified** | Not run. Deferred by Yash Shah on 2027-01-01. Lines C1 to C11 of `docs/windows-checklist.md` are unticked. Not a gap. |

**Score:** 4/5 truths verified, 1 deferred by override (0 behavior-unverified)

### Deferred Items

| # | Item | Addressed In | Evidence |
|---|------|--------------|----------|
| 1 | Criterion 5: the clinic day, including installing 1.0.0-beta.1 at both clinics and the proof from both backups (06-09 Tasks 2 and 3) | After the next milestone | User decision; todo `2027-01-01-run-the-clinic-day.md` |

Nothing else is deferred.

### Plan must_haves

| Plan | Subject | Status | Evidence beyond the tables above |
|------|---------|--------|----------------------------------|
| 06-01, 10, 11 | Visit and case-file delete, Trash page | VERIFIED | `trash.rs` tests, `TrashView.test.ts`, commands registered in `lib.rs` |
| 06-02 | Delete and restore hold at both PCs | VERIFIED | `worker/test/sync.test.ts`, `core-integration.mjs` 11/11 |
| 06-03 | Settings page, wrapping header | VERIFIED | The `backstop` truth (header with the full refused-record sentence) was observed now: headless Edge against the dev server at 1024px (scale 1 and 1.5) and 683px (1.5). Full sentence, nothing clipped, no sideways scroll, content starts below the header. Needed because the message CSS changed (`2e3bb68`) after hand checks K6/K7. Not seen in the WebView2 window. |
| 06-04 | Messages when the other unit deletes | VERIFIED | `CaseFileView.test.ts`, hand checks T2, T3 |
| 06-05, 12 | Daily backups, failure banner, restore guide | VERIFIED | `backup.rs` tests, `restore_of_a_backup_brings_back_everything_that_was_sent`, hand checks B5 to B7 |
| 06-06 | Printing and Ctrl+P | VERIFIED | Both `backstop` truths seen by hand: P3 (long file on A4), P2, P4, P5 (one dialog, Save as PDF, no browser text) |
| 06-07 | Real windows, checklist, proof script | VERIFIED | `app-smoke.mjs` and `clinic-day.mjs` present; script tests pass. `app-smoke` was **not** re-run (last recorded pass in 06-REVIEW-FIX, before later fixes). |
| 06-08 | Staging, hand checks, release decision | VERIFIED | Ticks in `windows-checklist.md` and `recheck.md` |
| 06-09 Task 1 | Live server first, then the installer | VERIFIED | Local wrangler log: `deploy` of `icmed-api` at 22:25:46 IST, version `87e6730a`; installer written 22:27:11. SHA-256 `65177ea0...c93385e5` matches the checklist; tag `v1.0.0-beta.1` is `574da84`; version only in `Cargo.toml`. |
| 06-09 Tasks 2, 3 | Clinic install, day, proof | DEFERRED | Override above |

Artifacts (`verify.artifacts`): all pass except one literal pattern in 06-08, the heading "14. Trash, backups, settings and printing". The checklist was rewritten on 2026-12-31; the Trash, Printing and Backups sections and their ticks are there, and older sections are in `windows-checklist-history.md`. Not a gap. Key links (`verify.key-links`): all verified.

### Hand checks against later code changes

Checks S to K ran on the build from `0590907`; R1 to R4 on `4bcc265`. Code changed after `0590907` (case-file loading, Trash restore message, edit form, header message, future-dated backups) is covered by unit tests, R1 to R4, or the header observation above. After `4bcc265` only a test file and the version number changed. No hand check needs repeating.

### Data-Flow Trace (Level 4)

| Artifact | Source | Status |
|----------|--------|--------|
| `TrashView.vue` | `list_trash` -> SQL `LIST` over `visits`/`patients` | FLOWING |
| `SettingsView.vue`, `PrintSheet.vue` header | `clinic_settings` table | FLOWING |
| `PrintSheet.vue` visits | visits read again before each print | FLOWING |
| `AppHeader.vue` backup banner | `backup_state` (mark and `backups/` folder) | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Full suite on HEAD | `npm run verify` | 17 script, 849 app, 116 Worker, 236 Rust core (1 performance test and the 11 Worker tests ignored there); clippy clean | PASS |
| Two PCs through a local Worker | `node scripts/core-integration.mjs` | 11/11 | PASS |
| Header with a long refused name | scratch script, headless Edge | see 06-03 | PASS |
| Decision coverage | `check.decision-coverage-verify` | 21/21 | PASS |

Probes: none declared.

### Requirements Coverage

| Requirement | Source Plans | Status | Evidence |
|-------------|--------------|--------|----------|
| REQ-trash-restore | 01, 02, 04, 07, 08, 09, 10, 11 | SATISFIED | Truth 1; soft delete only, no `DELETE` of records outside tests |
| REQ-local-backups | 05, 07, 08, 09, 12 | SATISFIED | Truth 2 |
| REQ-a4-print | 06, 07, 08, 09 | SATISFIED | Truth 3 |
| REQ-clinic-settings | 03, 06, 07, 08, 09 | SATISFIED | Truth 4 |

No orphaned requirements. `REQUIREMENTS.md` still shows these four as unchecked/Pending; update at phase completion.

### Prohibitions (judgment tier, awaiting the user)

Verifier verdicts are not authoritative.

| # | Must not | Plan | Verifier finding | Seen by hand |
|---|----------|------|------------------|--------------|
| 1 | Remove a record for good, empty Trash, or offer to | 06-01 | No breach found | not directly |
| 2 | Discard typed text because of a delete or restore elsewhere | 06-02 | No breach found; integration tests | T1, T2 |
| 3 | Show "Saved" for trashed-record text that is not stored | 06-04 | No breach found | T2 |
| 4 | Copy or send a backup outside the app folder | 06-05 | No breach found in `backup.rs` | no |
| 5 | Print Complain, Footnote or any app screen | 06-06 | No breach found | P2, P6 |
| 6 | Print one patient's Treatment under another name | 06-06 | No breach found | not directly |
| 7 | Write patient data into the clinic-day record | 06-07 | Script prints counts only | deferred with the day |
| 8 | Let backups fail without the doctor seeing it | 06-12 | No breach found | B5, B6 |

### Test Quality Audit

No disabled test is the only proof of a requirement (the Worker tests marked `#[ignore]` were run through their script). No circular expected values found in the sampled print, backup and Trash tests; their assertions are value or behavior level. No `TBD`/`FIXME`/`XXX`/`TODO` markers in changed code.

### Known limits (information, no gap)

- The released 1.0.0-beta.1 installer has never been installed and run; all hand checks used staging builds. It happens with the deferred line C1.
- The installer file is 9 seconds older than the release commit: built from the working tree, then committed.
- Backup on sign-out and shutdown has no automated test (hand checks B3, B4 only).
- A visit trashed before its case file is not listed on its own while the case file is in Trash (UI-SPEC decision). The "case file is still in Trash" restore message can miss a renamed patient whose code another patient shares (`shortcut:` in `TrashView.vue`).

### Human Verification Required

#### 1. Accept the eight prohibitions

**Test:** Read the table "Prohibitions" above.
**Expected:** "accept", or the numbers you reject.
**Why human:** Judgment-tier items need your resolution. This is not a new hand check.

### Gaps Summary

No gaps. Criteria 1 to 4 hold in the code. Criterion 5, the project's success measure, is deferred and unproven.

---

_Verified: 2027-01-01T17:05:02Z_
_Verifier: Claude (gsd-verifier)_
