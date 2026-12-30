---
phase: 02-patients-and-case-files
reviewed: 2026-12-30T12:18:19Z
depth: standard
files_reviewed: 39
files_reviewed_list:
  - crates/core/src/auth/service.rs
  - crates/core/src/auth/service_tests.rs
  - crates/core/src/lib.rs
  - crates/core/src/patients.rs
  - scripts/app-smoke.mjs
  - src-tauri/src/commands.rs
  - src-tauri/src/lib.rs
  - src/App.test.ts
  - src/App.vue
  - src/adapters/DataAdapter.ts
  - src/adapters/adapters.test.ts
  - src/adapters/desktop.test.ts
  - src/adapters/desktop.ts
  - src/adapters/memory.ts
  - src/components/MatchPanel.vue
  - src/components/PatientCode.vue
  - src/components/PatientDetails.vue
  - src/components/PatientTable.vue
  - src/components/TextField.vue
  - src/components/form-components.test.ts
  - src/home-state.ts
  - src/ist-date.test.ts
  - src/ist-date.ts
  - src/messages.ts
  - src/patient.test.ts
  - src/patient.ts
  - src/router.ts
  - src/styles/base.css
  - src/styles/tokens.css
  - src/test-setup.ts
  - src/views/CaseFileView.test.ts
  - src/views/CaseFileView.vue
  - src/views/HomeView.test.ts
  - src/views/HomeView.vue
  - src/views/PatientFormView.test.ts
  - src/views/PatientFormView.vue
  - src/views/SetupView.test.ts
  - src/views/SetupView.vue
  - vitest.config.ts
findings:
  critical: 0
  warning: 2
  info: 3
  total: 5
  necessity: 0
status: issues_found
---

# Phase 2: Code Review Report

**Reviewed:** 2026-12-30T12:18:19Z
**Depth:** standard
**Files Reviewed:** 39
**Status:** issues_found

## Summary

All 39 listed files were read, including the sync and window-close changes that Phase 4 made to them. No tests or builds were run.

No new critical defect was found. SQL values are bound, patient commands check the session, the unit and code come from the core, and patient text is escaped by Vue. The two warnings are both about losing what the doctor or the other unit typed: closing the window discards a filled-in patient form without asking, and saving an edit form that was opened before a sync writes the old values back over the other unit's changes.

The earlier "unchanged save bumps `updated_at`" warning (WR-01) is fixed. The counts above cover new findings only; earlier ones are listed at the end.

## Narrative Findings (AI reviewer)

## Warnings

### WR-02: Closing the window discards a typed patient form without asking

**File:** `src/views/PatientFormView.vue:56-60`, `src/App.vue:57-70`, `src/before-close.ts:9-11`
**Issue:** The discard question is only an `onBeforeRouteLeave` guard, and closing the window is not a route change. `App.askToClose` asks `mayClose()`, whose only hook is set by `VisitEditor`. On New patient or Edit patient there is no hook, so with nothing unsent the window closes at once and everything typed is lost. With unsent rows, the dialog asks only about those changes and says they are saved on this PC, not that the form will be lost.
**Fix:** Register the same question as the close hook, sharing one pending promise so that Back and X cannot overwrite each other's answer.
```ts
import { setBeforeClose } from '../before-close'

let asking: Promise<boolean> | undefined
function mayLeave(): Promise<boolean> {
  if (!changed() || done || session.value?.kind !== 'unlocked') return Promise.resolve(true)
  return (asking ??= new Promise<boolean>((resolve) => (answer.value = resolve)).finally(() => (asking = undefined)))
}
onBeforeRouteLeave(mayLeave)
onMounted(() => setBeforeClose(mayLeave))
onBeforeUnmount(() => setBeforeClose(undefined))
```
Add an `App.test.ts` case: a typed New patient form plus the close request shows "Discard what you typed?".

### WR-03: Saving an edit writes stale values over the other unit's newer ones

**File:** `src/views/PatientFormView.vue:115-127`, `crates/core/src/patients.rs:297-320`
**Issue:** The form reads the patient once, on mount. Sync runs every 30 s and can replace the local row while the form is open. If the doctor then changes one field, `updatePatient` sends all of name, gender, mobile and address, and the core writes them with a stamp newer than the pulled row. Example: Vadodara corrects the mobile, Vasna (form already open) changes only the address, and the old mobile returns on both PCs with no notice and no history. The `changed()` check protects only a form with no change at all. This is rated a warning, like WR-01, because sync is record-level newest-wins by design and it needs both units to edit one patient close together; raise it if field loss is not acceptable.
**Fix:** At save, take every untouched field from a fresh read. This changes nothing on screen, so the UI contract ("the form keeps what it has") still holds. Age is already covered by `keepAge`.
```ts
if (changed()) {
  const now = await adapter.getPatient(id)
  const pick = (key: 'name' | 'gender' | 'phone' | 'address', stored: string) =>
    form[key] === opened[key] ? stored : form[key]
  await adapter.updatePatient(
    id,
    {
      ...input,
      fullName: pick('name', now.fullName),
      gender: pick('gender', now.gender),
      phone: pick('phone', now.phone ?? ''),
      address: pick('address', now.address ?? ''),
    },
    keepAge,
  )
}
```

## Info

### IN-05: A successful Refresh leaves the paging error on Home and paging stopped

**File:** `src/views/HomeView.vue:78-97`
**Issue:** `refresh()` never clears `failed`. After a later page fails to load, pressing Refresh replaces the rows, but "Could not load patients." stays and `watchEnd` keeps the observer off until "Try again" is pressed.
**Fix:** Set `failed.value = false` after `patients.value = rows`.

### IN-06: A malformed synced code can break code numbering

**File:** `crates/core/src/patients.rs:244-251`
**Issue:** `GLOB 'VAS-[0-9]*'` also accepts very long digit runs, and the Worker allows any 64-character `patient_code`. SQLite's `CAST` saturates at `i64::MAX`, so `last + 1` panics in a debug build and wraps to a negative code otherwise. Only a row written outside this app can cause it.
**Fix:** `let number = last.checked_add(1).ok_or(CoreError::Internal)?;`, or count only codes whose digit part is short and all digits.

### IN-07: The smoke test leaves the development data moved aside

**File:** `scripts/app-smoke.mjs:368-370`, `scripts/app-smoke.mjs:724-733`
**Issue:** Each run renames both development folders to `*.smoke-backup-<time>` and never restores or names them. The folders left behind hold an account whose random password is discarded with the process, so the next development start cannot be logged in to.
**Fix:** In `finally`, after both apps have stopped, remove the smoke folders and rename the backups back, or at least print the backup paths.

## Carried Over From Earlier Reviews

Rechecked against the current source. Not included in the counts.

| Finding | Where | State |
|---|---|---|
| CR-01: mobile normalization can rewrite what was typed | `crates/core/src/patients.rs:91-102` | Still in the code; accepted by user override at UAT |
| WR-01: unchanged save bumps `updated_at` | `src/views/PatientFormView.vue:127`, `crates/core/src/patients.rs:297-309` | Fixed (page skips the write; the core's `UPDATE` matches only changed values) |
| IN-01: gender labels defined twice; unknown values shown differently | `src/views/PatientFormView.vue:16`, `src/components/PatientTable.vue:37` | Open |
| IN-02: route id read only on mount | `src/views/PatientFormView.vue:24`, `src/views/CaseFileView.vue:86` | Open |
| IN-03: scroll reset also runs on a cancelled navigation | `src/router.ts:27` | Open |
| IN-04: `msUntilIstMidnight` used only by its test | `src/ist-date.ts:19` | Open |

---

_Reviewed: 2026-12-30T12:18:19Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
