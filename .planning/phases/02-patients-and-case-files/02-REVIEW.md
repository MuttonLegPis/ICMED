---
phase: 02-patients-and-case-files
reviewed: 2026-12-28T18:38:46Z
depth: standard
files_reviewed: 40
files_reviewed_list:
  - crates/core/src/patients.rs
  - crates/core/src/lib.rs
  - crates/core/src/auth/service.rs
  - crates/core/src/auth/service_tests.rs
  - src-tauri/src/commands.rs
  - src-tauri/src/lib.rs
  - scripts/app-smoke.mjs
  - vitest.config.ts
  - docs/windows-checklist.md
  - src/App.vue
  - src/App.test.ts
  - src/router.ts
  - src/home-state.ts
  - src/ist-date.ts
  - src/ist-date.test.ts
  - src/patient.ts
  - src/patient.test.ts
  - src/messages.ts
  - src/test-setup.ts
  - src/adapters/DataAdapter.ts
  - src/adapters/adapters.test.ts
  - src/adapters/desktop.ts
  - src/adapters/desktop.test.ts
  - src/adapters/memory.ts
  - src/components/MatchPanel.vue
  - src/components/PatientCode.vue
  - src/components/PatientDetails.vue
  - src/components/PatientTable.vue
  - src/components/TextField.vue
  - src/components/form-components.test.ts
  - src/styles/base.css
  - src/styles/tokens.css
  - src/views/CaseFileView.vue
  - src/views/CaseFileView.test.ts
  - src/views/HomeView.vue
  - src/views/HomeView.test.ts
  - src/views/PatientFormView.vue
  - src/views/PatientFormView.test.ts
  - src/views/SetupView.vue
  - src/views/SetupView.test.ts
findings:
  critical: 1
  warning: 1
  info: 4
  total: 6
  necessity: 0
status: issues_found
---

# Phase 2: Code Review Report

**Reviewed:** 2026-12-28T18:38:46Z
**Depth:** standard
**Files Reviewed:** 40
**Status:** issues_found

## Summary

The patient core, the six commands, the adapters, the three patient screens and their tests were reviewed by reading the source. No tests or builds were run.

SQL values are bound, every patient command checks the session, the unit and code come from the core, and patient text is rendered through Vue escaping. Two problems affect stored data: the mobile normalizer can silently rewrite what was typed, and saving an unchanged edit marks the patient as newly changed.

## Critical Issues

### CR-01: Mobile normalization silently discards or invents what was typed

**File:** `crates/core/src/patients.rs:91-102` (used by register and update at lines 220, 252, 293)
**Issue:** `normalize_mobile` removes every non-digit, then keeps only the digits if 10 remain. It never checks that the text was just a phone number. The field has no format check, so:
- `9876543210 (son)` is stored as `9876543210`, and the note is lost.
- `12345 / 67890` is stored as `1234567890`, a number nobody typed.
- `+971 4 123456` is stored as `9714123456`, losing the country code marker.

Nothing tells the user, and the original text cannot be recovered. Editing an existing patient applies the same rewrite. This follows the literal wording of the UI spec ("remove non-digits..."), but the same sentence says anything that is not a 10-digit number is kept as typed, so the spec line should be tightened with the fix.
**Fix:** Normalize only text made of phone punctuation, and leave non-Indian `+` numbers alone.
```rust
fn normalize_mobile(text: &str) -> Option<String> {
    let digits: String = text.chars().filter(char::is_ascii_digit).collect();
    let plain = text
        .chars()
        .all(|c| c.is_ascii_digit() || c.is_whitespace() || "+-()".contains(c));
    let foreign = text.trim_start().starts_with('+')
        && !(digits.len() == 12 && digits.starts_with("91"));
    let number = match digits.len() {
        12 => digits.strip_prefix("91"),
        11 => digits.strip_prefix('0'),
        _ => Some(digits.as_str()),
    };
    match number.filter(|n| plain && !foreign && n.len() == 10) {
        Some(number) => Some(number.into()),
        None => optional(text).map(Into::into),
    }
}
```
Add the three inputs above to `a_ten_digit_mobile_is_stored_as_digits_and_anything_else_as_typed`.

## Warnings

### WR-01: "Save changes" with nothing changed still rewrites the patient and bumps `updated_at`

**File:** `src/views/PatientFormView.vue:85-132`, `crates/core/src/patients.rs:294-311`
**Issue:** An untouched edit form can be saved. `update_patient` then sets a new `updated_at` and `sync_status = 'pending'`. The newest `updated_at` wins at sync (`worker/src/sync.ts`, `excluded.updated_at > ...`). Once push is added, opening Edit on a stale copy and pressing Save would overwrite a newer edit made at the other unit, although the doctor changed nothing. These no-op rows are being marked pending now.
**Fix:** Skip the write when nothing differs from what the form opened with. The leave guard already computes this.
```ts
const changed = () => Object.entries(opened).some(([k, v]) => form[k as keyof typeof opened] !== v)
// in save(), after validation:
if (id && !changed()) return router.replace({ name: 'patient', params: { id } })
```
A stored gender outside the three values opens as `''`, so choosing one still counts as a change.

## Info

### IN-01: Gender labels are defined twice and the list shows unknown values differently

**File:** `src/views/PatientFormView.vue:16`, `src/components/PatientTable.vue:37`, `src/patient.ts:4`
**Issue:** `GENDERS` repeats `GENDER_LABELS`. For a synced row with another value (the Worker accepts any string up to 64 characters), `PatientDetails` shows the raw value but `PatientTable` shows an empty cell, or an inherited object member for a value such as `constructor`.
**Fix:** Export one `genderLabel(gender)` helper with the `Object.hasOwn` fallback and use `GENDER_LABELS` in the form.

### IN-02: Case file and form views read the route id only on mount

**File:** `src/views/CaseFileView.vue:25-32`, `src/views/PatientFormView.vue:24`, `src/App.vue:46`
**Issue:** Vue Router reuses a component between routes that render it, so going from `/patients/a` to `/patients/b` would keep showing patient a. No control does this today, but a later search or shortcut would.
**Fix:** `<RouterView v-slot="{ Component, route }"><component :is="Component" :key="route.path" /></RouterView>`.

### IN-03: Scroll reset also runs when navigation is cancelled

**File:** `src/router.ts:27`
**Issue:** `afterEach` is also called for failed navigations, such as choosing "Keep editing" in the discard dialog, so the page jumps to the top without changing screen. Today the trigger is the Back link at the top, so this is hard to notice.
**Fix:** `router.afterEach((_to, _from, failure) => { if (!failure) window.scrollTo(0, 0) })`.

### IN-04: `msUntilIstMidnight` has no caller left outside its test

**File:** `src/ist-date.ts:19-21`
**Issue:** Home no longer shows the date, so only `ist-date.test.ts` uses it.
**Fix:** Delete it with its assertions, or keep it on purpose for the Phase 5 "today's visits" screen.

---

_Reviewed: 2026-12-28T18:38:46Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
