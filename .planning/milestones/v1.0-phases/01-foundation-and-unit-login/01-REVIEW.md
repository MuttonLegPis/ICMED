---
phase: 01-foundation-and-unit-login
reviewed: 2026-12-30T11:41:08Z
depth: standard
files_reviewed: 58
files_reviewed_list:
  - crates/core/src/auth/service.rs
  - crates/core/src/auth/service_tests.rs
  - crates/core/src/lib.rs
  - crates/core/src/model.rs
  - crates/core/src/patients.rs
  - crates/core/src/server.rs
  - crates/core/src/sync.rs
  - crates/core/src/sync_tests.rs
  - crates/core/src/time.rs
  - crates/core/src/visits.rs
  - crates/core/tests/worker_integration.rs
  - src-tauri/src/commands.rs
  - src-tauri/src/lib.rs
  - src-tauri/capabilities/default.json
  - src-tauri/tauri.conf.json
  - src/adapters/DataAdapter.ts
  - src/adapters/desktop.ts
  - src/adapters/memory.ts
  - src/adapters/adapters.test.ts
  - src/adapters/desktop.test.ts
  - src/App.vue
  - src/App.test.ts
  - src/before-close.ts
  - src/components/AppDialog.vue
  - src/components/AppHeader.vue
  - src/components/MatchPanel.vue
  - src/components/PasswordDialog.vue
  - src/components/PasswordField.vue
  - src/components/PatientCode.vue
  - src/components/PatientDetails.vue
  - src/components/PatientTable.vue
  - src/components/RefreshNotice.vue
  - src/components/TextField.vue
  - src/components/VisitCard.vue
  - src/components/VisitEditor.vue
  - src/components/VisitList.vue
  - src/home-state.ts
  - src/messages.ts
  - src/patient.ts
  - src/rich-text.ts
  - src/router.ts
  - src/sync-status.ts
  - src/ist-date.ts
  - src/views/CaseFileView.vue
  - src/views/HomeView.vue
  - src/views/PatientFormView.vue
  - src/views/SetupView.vue
  - src/styles/base.css
  - src/styles/tokens.css
  - worker/src/schema.ts
  - worker/test/paging.test.ts
  - scripts/account.mjs
  - scripts/app-smoke.mjs
  - scripts/smoke.mjs
  - docs/windows-checklist.md
  - CLAUDE.md
  - vitest.config.ts
  - .gitattributes
findings:
  critical: 0
  warning: 2
  info: 4
  total: 6
  necessity: 0
status: issues_found
---

# Phase 1: Code Review Report

**Reviewed:** 2026-12-30T11:41:08Z
**Depth:** standard
**Files Reviewed:** 58
**Status:** issues_found

## Summary

No blocker was found. Two warnings and four info items are new against the current code. The worker and the Rust core were traced across module boundaries: the sync pass (push settle, pull upsert, cursor and page transaction), the session lock order, the login lockout statement, the reset rename path, the stamp macro and the account script SQL all held up. The rich-text sanitizer holds: every `v-html` and every `insertHTML` call takes its input through `sanitize`, which builds new elements with no attributes.

Status of the prior pass (01-REVIEW.pass-1.md) against the current code:
- WR-01 (page size) is fixed: `PULL_MAX_ROWS` is 100 (`worker/src/schema.ts:8`).
- WR-02 (setup reports a local fault as a network fault) is fixed: `begin_setup` propagates local errors with `?` (`crates/core/src/auth/service.rs:273-277`).
- WR-03 (wrong-password lockout message) is fixed: a locked server with an intact local hash reports `WrongPassword` (`service.rs:376-380`).
- WR-04 (script tests outside verify) is fixed: `verify:web` runs `scripts/account.test.mjs` and `scripts/smoke.test.mjs` (`package.json:12`).
- IN-01 through IN-06 are still present and are not repeated here.

Deliberately not flagged: the fast salted SHA-256 for passwords (accepted risk R-10), the 15-minute lockout that a third party can trigger (R-01), the removed password minimum (R-09), and cross-unit visibility of records (D-03 and plan 01-05 make this intentional, so the local database holding both units is expected).

Coverage: standard depth, but not every listed file was read line by line. The components AppDialog, AppHeader, MatchPanel, PasswordDialog, PasswordField, PatientDetails, PatientTable, RefreshNotice, TextField and VisitCard were searched, not read. VisitEditor and VisitList were read in part, and patients.rs and visits.rs were read only up to their test modules. CaseFileView, messages.ts, the test suites, the styles, app-smoke.mjs, smoke.mjs and the Windows checklist were not read in full. The configuration header says 76 files, but the required-reading block lists 56 paths; those 56 plus `vitest.config.ts` and `.gitattributes` make up the list above. Manifests and lockfiles were used as context only.

The necessity reference was read and no finding meets its evidence rule, so `necessity` is 0.

No tests or builds were run and Cloudflare was not contacted.

## Warnings

### WR-05: The Worker takes `clinic_id` from the pushed row and never checks it against the token

**File:** `worker/src/sync.ts:35-38`, `worker/src/auth.ts:113`
**Issue:** `requireToken` sets `clinicId` from the user row, and nothing reads it (`grep clinicId worker/src` finds only the two set lines). `/sync/push` binds every column of each change, `clinic_id` included, and the insert keeps it. A PC signed in as Vasna can therefore create a patient or visit labelled `vadodara`. That row then appears in Vadodara's recent list, because `list_recent_patients` filters on `clinic_id` (`crates/core/src/patients.rs:355`), and it is pulled to every Vadodara PC, while carrying a `VAS-` code. Editing an existing row of the other unit must keep working (plan 01-05), so the check belongs only on rows the server does not have yet. Severity is WARNING because the effect is the unit label of new rows; the server already lets any token holder edit any row.
**Fix:** Before the batch, read which `(table, id)` pairs already exist, using the same `json_each` lookup the rejected-row path uses. Then reject a batch that creates a row naming another unit:
```ts
const clinicId = c.get('clinicId')
// An existing row keeps its unit (the upsert never sets clinic_id), so only a new row must name the caller's unit.
const foreign = changes.some(
  ({ table, row }) => row.clinic_id !== clinicId && !existing.has(`${table} ${row.id}`),
)
if (foreign) return c.json({ error: 'invalid_request' }, 400)
```
This adds one read per push, which matters on the 10 ms CPU plan that `worker/src/schema.ts:4` describes; measure it on staging.

### WR-06: Offset paging on Home repeats rows when another PC registers a patient

**File:** `src/views/HomeView.vue:37-39`, `src/views/HomeView.vue:65`, `crates/core/src/patients.rs:355-356`, `src/components/PatientTable.vue:31`
**Issue:** `load()` asks for the next page with `OFFSET` equal to the number of rows already shown. `list_recent_patients` sorts by the code number, newest first. When another PC of the same unit registers a patient, its code sorts above the page boundary, so every later offset is one row too small and the last row already shown comes back. The pages are concatenated as `[...prev, ...page]` without de-duplication, and `PatientTable` keys its rows by `patient.id` (`PatientTable.vue:31`), so Vue receives two rows with the same key until the next Refresh.
**Fix:** Use keyset paging on the last row shown, which keeps the same order and needs no offset:
```rust
"{SELECT_PATIENT} AND p.clinic_id = ?1 \
 AND (CAST(substr(p.patient_code, 5) AS INTEGER), p.id) < (?2, ?3) \
 ORDER BY CAST(substr(p.patient_code, 5) AS INTEGER) DESC, p.id DESC LIMIT ?4"
```
Pass the last row's code number and id from `HomeView.vue`. Note that `patient_code` is nullable in the schema (`worker/src/schema.ts:30`). A NULL code makes the row comparison unknown, so such a row would drop out of every page after the first; coalesce the key to a sentinel, or keep `OFFSET` for that case.

## Info

### IN-07: `core:window:allow-destroy` is granted but nothing uses it

**File:** `src-tauri/capabilities/default.json:6`
**Issue:** No code in `src/` or `src-tauri/src/` calls the window's destroy method. The close path goes through `onCloseRequested` (`src/adapters/desktop.ts:62-66`), and `close_app` calls `app.exit`. The permission would let the page destroy the window without passing through the unsent-changes check, which is more than the app needs.
**Fix:** Change the permissions to `["core:default"]`, then confirm in the installed build that closing with unsent changes still asks the question (see `docs/windows-checklist.md`).

### IN-08: The page infers whether a session can sync from `notice === null`

**File:** `src/App.vue:62`
**Issue:** The close prompt decides whether a session can sync with `session.value.notice === null`. The core decides with `has_password()` (`crates/core/src/auth/service.rs:215`). The two agree today: a session has a password exactly when it has no notice (`service.rs:339-344`, `398-403`, and the refused-token path at `service.rs:456-462` clears the password while setting a notice). A new notice value would change the close prompt without any test failing.
**Fix:** Send the fact instead of inferring it. Add `canSync: bool` to the `unlocked` variant in `crates/core/src/session.rs` (set from `password.is_some()`) and in `src/types/session.ts`, then read `session.value.canSync` in `App.vue`. Update the serialization test in `session.rs`.

### IN-09: Invalid input and missing rows are reported as `internal`

**File:** `crates/core/src/patients.rs:230`, `crates/core/src/visits.rs:94`, `crates/core/src/visits.rs:126`, `crates/core/src/patients.rs:330`
**Issue:** `clean`, `check`, the visit date range and the update of a missing or trashed patient all return `CoreError::Internal`. The page maps that to the generic `internal` code (`src/adapters/desktop.ts:14-18`). The page validates most fields first, so users rarely see it, but when a bad value slips past the page it is reported as a fault, and a bug report cannot tell bad input from a broken install.
**Fix:** Add `CoreError::InvalidInput` (code `invalid_input`) for the three validation sites and `CoreError::NotFound` (code `not_found`) for the missing-row case. Add both codes to `ADAPTER_ERROR_CODES` in `src/adapters/DataAdapter.ts`.

### IN-10: `save_visit` writes even when nothing changed, unlike `update_patient`

**File:** `crates/core/src/visits.rs:58-70`
**Issue:** `update_patient` writes nothing when no value changed, and says why: "so it can never beat the other unit's edit" (`crates/core/src/patients.rs:283-285`). The `SAVE` statement has no such guard. Every call sets `updated_at` to now and `sync_status = 'pending'`, so a save of unchanged text from a PC that has not pulled yet overrides the other PC's newer edit under last-edit-wins. The editor avoids this today (`src/components/VisitEditor.vue:99` compares with the last written copy), so no current path triggers it, but the core does not enforce the rule it documents for patients.
**Fix:** Add the same guard to the upsert's `WHERE` clause, and return the stored row when nothing changed instead of failing, as `update_patient` does with its `EXISTS` check:
```sql
... WHERE visits.deleted_at IS NULL AND visits.case_file_id = excluded.case_file_id
  AND (visits.visit_date IS NOT excluded.visit_date OR visits.complain IS NOT excluded.complain
       OR visits.treatment IS NOT excluded.treatment OR visits.footnote IS NOT excluded.footnote)
```
The guard applies only to the conflict branch, so a new visit still inserts.

---

_Reviewed: 2026-12-30T11:41:08Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
