---
phase: 04-cross-unit-sync
reviewed: 2026-12-30T12:59:09Z
depth: standard
files_reviewed: 41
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
  - scripts/account.mjs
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
  - src/components/AppDialog.vue
  - src/components/AppHeader.test.ts
  - src/components/AppHeader.vue
  - src/components/PasswordDialog.vue
  - src/components/RefreshNotice.vue
  - src/components/VisitEditor.vue
  - src/components/VisitList.test.ts
  - src/components/VisitList.vue
  - src/components/shell-components.test.ts
  - src/messages.ts
  - src/styles/base.css
  - src/styles/tokens.css
  - src/sync-status.ts
  - src/views/CaseFileView.test.ts
  - src/views/CaseFileView.vue
  - src/views/HomeView.test.ts
  - src/views/HomeView.vue
  - src/views/PatientFormView.test.ts
  - src/views/PatientFormView.vue
findings:
  critical: 0
  warning: 4
  info: 6
  total: 10
  necessity: 0
status: issues_found
---

# Phase 04: Code Review Report

**Reviewed:** 2026-12-30T12:59:09Z
**Depth:** standard
**Files Reviewed:** 41
**Status:** issues_found

## Summary

The core sync rules hold up: push then pull, the guarded "mark synced" update, page and cursor saved together, lock order, and D-09 on unchanged saves. No security hole or crash was found in the listed files. Four warnings concern records being wrongly blamed, two ways a newer edit can be silently replaced, and a misleading password message.

WR-03 (patient form) and WR-04 (password message) follow the phase's own UI contract and are already noted as open. They are listed because the effect on the doctor is real; changing them is a product decision.

This was a static review. No tests were run. The Worker sources were read only to check the client against them.

## Warnings

### WR-01: A server that starts failing mid-pass gets healthy records blamed and named

**File:** `crates/core/src/sync.rs:223-278`
**Issue:** `through` stays true once any push in the pass succeeded. If the server then starts failing (outage, or the daily write quota runs out after a few batches), the next batch is split, three single rows fail, `faults` reaches `FAULTS_END_A_PASS`, and the loop ends. Line 272 checks only `ended` and `through`, so those three rows go into `refused`. The header names their patients as "Not synced", and the rows are held back for 10 minutes. The constant's own comment (line 22) says three faults in a row mean the server is failing, not the rows. While the failure lasts, each retry keeps them named (line 256). `a_server_that_fails_every_push_blames_no_record` covers only a server that fails from the first push.
**Fix:** When the pass ends because `faults == FAULTS_END_A_PASS`, do not blame rows failing for the first time; put them in `aside`. Blame only rows that were already in `aside` when the pass began. A plain `&& faults < FAULTS_END_A_PASS` on line 272 is not enough: it would stop `rows_that_keep_failing_do_not_hold_back_later_ones` from ever naming its bad rows. Add a test where the fault starts after the first batch.

### WR-02: After a future-stamped row, the edit saved fewer times loses, even if it is newer

**File:** `crates/core/src/time.rs:12-24` (used at `visits.rs:65` and `patients.rs:303`; compared at `sync.rs:507` and `worker/src/sync.ts:16`)
**Issue:** When the stored stamp is ahead of the local clock (written by a PC with a fast clock), every save becomes `stored + 1 ms`. Stamps then count saves, not time. Example: both units hold a visit stamped F. Vasna types for ten seconds (autosave each second, F+10 ms). Later Vadodara makes one correction (F+1 ms). Vadodara's newer text loses and is replaced, with no message (D-06). Two PCs that each save once get the identical stamp F+1 ms, and the one that reaches the server second is dropped. This lasts until real time passes F. `a_save_here_beats_a_pulled_row_stamped_an_hour_ahead` covers only one PC editing.
**Fix:** A full fix needs a server-corrected time or a revision counter in the sync protocol, which is a design change (D-07 says times are not corrected). At the least, record the limit with a `shortcut:` comment on `newer_stamp!`, so that the accepted rule "newest words are kept despite a wrong clock" states this exception.

### WR-03: Saving the edit form writes back stale values over the other unit's change

**File:** `src/views/PatientFormView.vue:125-127`
**Issue:** The form is filled once, on mount. A background pull can change the patient while it is open. If the doctor changes only the address, `updatePatient` sends every field as it was at mount, stamped as the newest edit, so a phone number or name corrected at the other unit is reverted on both PCs. There is no notice (UI-SPEC line 197) and no message. The D-09 guard covers only a form with no changes at all. 04-VERIFICATION.md lists this as open by design.
**Fix:** Before saving, read the patient again and use the fresh value for every field the doctor did not touch:
```ts
if (changed()) {
  const fresh = await adapter.getPatient(id)
  if (form.name === opened.name) input.fullName = fresh.fullName
  if (form.gender === opened.gender) input.gender = fresh.gender
  if (form.phone === opened.phone) input.phone = fresh.phone ?? ''
  if (form.address === opened.address) input.address = fresh.address ?? ''
  await adapter.updatePatient(id, input, keepAge) // keepAge already keeps an untouched age
}
```

### WR-04: A correct new password typed offline is reported as wrong

**File:** `src/components/PasswordDialog.vue:11,42-43`
**Issue:** `password_changed_offline` and `wrong_password_offline` mean the server could not be used (`auth/service.rs:382-383`). The dialog turns both into "Wrong password. Try again." After the password is changed at the other unit, the correct new one typed with no connection is called wrong, so the doctor may retry or believe it is lost. This follows the UI-SPEC copy table and is already in 04-UI-REVIEW.md.
**Fix:** Set `const WRONG = ['invalid_credentials']` so `messages.ts` gives its connect-to-the-internet texts, and update the UI-SPEC table and the two rows in `AppHeader.test.ts:379-380`.

## Info

### IN-01: The clock banner cannot appear when the clock is far enough off to break HTTPS

**File:** `crates/core/src/sync.rs:131-135`, `crates/core/src/auth/service.rs:310`
**Issue:** `clock_wrong` is set only from a successful pull. A clock wrong by months or years would be expected to fail certificate validation, which gives `Unreachable` and "Not syncing" with no hint about the clock. Not tested.
**Fix:** Also compare the `Date` header of the internet check (plain HTTP) with the PC clock, or add this case to the Windows checklist.

### IN-02: A change arriving during the first load of a screen is dropped

**File:** `src/views/CaseFileView.vue:41`, `src/components/VisitList.vue:99`
**Issue:** `compare` returns when `patient` is not loaded, and `differs` returns false while `visits` is undefined. A revision rise in that short window can leave old data on screen with no Refresh notice until the next revision.
**Fix:** Run `compare` once more after the first load if the revision moved during it.

### IN-03: The reset message gives advice that cannot work for a refused record

**File:** `src/messages.ts:33-34`, `crates/core/src/auth/service.rs:483-486`
**Issue:** A record the server refuses stays pending, so `reset_pc` refuses for as long as it exists. The message says to connect and log in, which will not clear it.
**Fix:** Extend the text to say what to do if the count does not drop (contact the developer).

### IN-04: The account script does nothing, with exit code 0, on an older Node

**File:** `scripts/account.mjs:128`
**Issue:** Where `import.meta.main` is undefined, `main()` is skipped silently. `package.json` has no `engines` field. Raised in the Phase 1 review and still present.
**Fix:** Add `engines`, or exit with an error when `import.meta.main === undefined`.

### IN-05: The smoke test moves the development data folders aside and never puts them back

**File:** `scripts/app-smoke.mjs:370`
**Issue:** After a run, the dev app holds the test's records under a random password, and each run leaves another `.smoke-backup-*` folder.
**Fix:** In the `finally` block, remove the test folders and rename the backups back.

### IN-06: Dead CSS left from the ellipsis rule

**File:** `src/views/CaseFileView.vue:185-188`
**Issue:** `h1.name { white-space: normal }` sets the default value, and nothing above it sets `nowrap`. The long name wraps as decided without it.
**Fix:** Delete the rule and its comment.

---

_Reviewed: 2026-12-30T12:59:09Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
