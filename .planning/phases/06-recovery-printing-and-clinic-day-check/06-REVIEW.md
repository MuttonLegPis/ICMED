---
phase: 06-recovery-printing-and-clinic-day-check
reviewed: 2026-12-31T00:00:00Z
depth: standard
files_reviewed: 45
files_reviewed_list:
  - crates/core/src/auth/service.rs
  - crates/core/src/backup.rs
  - crates/core/src/db.rs
  - crates/core/src/error.rs
  - crates/core/src/lib.rs
  - crates/core/src/patients.rs
  - crates/core/src/settings.rs
  - crates/core/src/sync.rs
  - crates/core/src/trash.rs
  - crates/core/src/visits.rs
  - docs/restore-backup.md
  - docs/windows-checklist.md
  - package.json
  - scripts/app-smoke.mjs
  - scripts/clinic-day.mjs
  - src-tauri/src/commands.rs
  - src-tauri/src/lib.rs
  - src-tauri/tauri.conf.json
  - src/App.vue
  - src/adapters/DataAdapter.ts
  - src/adapters/desktop.ts
  - src/adapters/memory.ts
  - src/components/AppDialog.vue
  - src/components/AppHeader.vue
  - src/components/DeleteDialog.vue
  - src/components/DiscardDialog.vue
  - src/components/ListSpinner.vue
  - src/components/NotePreview.vue
  - src/components/PatientCode.vue
  - src/components/PrintSheet.vue
  - src/components/SearchDialog.vue
  - src/components/VisitCard.vue
  - src/components/VisitEditor.vue
  - src/components/VisitList.vue
  - src/messages.ts
  - src/router.ts
  - src/shortcuts.ts
  - src/styles/print.css
  - src/styles/tokens.css
  - src/views/CaseFileView.vue
  - src/views/HomeView.vue
  - src/views/PatientFormView.vue
  - src/views/SettingsView.vue
  - src/views/TrashView.vue
  - worker/src/sync.ts
findings:
  critical: 1
  warning: 4
  info: 4
  total: 9
  necessity: 0
status: issues_found
---

# Phase 6: Code Review Report

**Reviewed:** 2026-12-31
**Depth:** standard
**Files Reviewed:** 45
**Status:** issues_found

## Summary

Reviewed `git diff 0dad5bb HEAD` without `.planning`. One blocker: a printed case file can silently leave out a visit that is on screen. It was reproduced with a temporary test run in a scratch copy of the project (the repository was not changed).

In the delete and restore rules (`worker/src/sync.ts`, the hold in `sync.rs`, `trash.rs`) I traced delete, restore and unaware-edit orderings and found no new way to lose text or to destroy a row. The problems near them are about what is shown (WR-04). The backup is written safely as far as the file goes (the bundled SQLite syncs the `VACUUM INTO` output at `synchronous=FULL`), but it carries a wrong flag (WR-01) and a failed one is not cleaned up (WR-02).

Not done: no Rust, Worker or app run; test files were not reviewed line by line, and `scripts/app-smoke.mjs` only for data-folder safety and in part.

Deploy order, already noted in 06-02 and 06-12 and not a code defect: the Worker must be deployed before the new app is installed.

## Critical Issues

### CR-01: A visit deleted and then restored at the other unit is missing from the printout

**File:** `src/components/VisitList.vue:79-92`, `:105-112`, `:190-193`

**Issue:** `gone` holds the id of the written visit that the other unit deleted, and `printVisits` filters that id out. `close()` does not clear it. After the card closes, `reading()` takes `id` from `writing.value`, which is `undefined`, so no later read clears it either. Sequence:

1. A writing card is open on visit B.
2. The other unit deletes B.
3. The doctor presses Done.
4. The other unit restores B.

B is on screen again (also after Refresh), but "Print case file" prints without it and says nothing, and Print on B's own card prints nothing and moves focus to "New visit". The wrong state lasts until another card is opened or the page is left. Confirmed by test: two cards on screen, sheet held only the other visit.

**Fix:** clear it when the card closes. This is safe: `printVisits` reads the case file again first, so a visit that really is deleted is still left out.

```js
writing.value = added.value = unstored = gone.value = undefined
```

Add a `VisitList` test for delete, Done, restore, Print case file.

## Warnings

### WR-01: Every backup file says that the backup failed

**File:** `crates/core/src/backup.rs:80-96`

**Issue:** `write_backup` commits `backup_failed = 1` to `app_meta` and only then runs `VACUUM INTO`, so the flag is copied into every backup. The mark is removed from the live database, never from the copy. After a restore by `docs/restore-backup.md`, the first start sees a "failed" backup and `backup_if_due` writes at once, before login, replacing today's file (normally the one written when the app was closed in step 2) with the restored older data. If that write fails, the doctor gets a "Backup failed" banner that belongs to the old copy.

**Fix:** remove the mark from the temporary file before renaming it, and assert it in `the_copy_is_one_file_with_the_last_save_and_the_sync_state`.

```rust
let copy = Connection::open(&temporary)?;
meta_delete(&copy, meta_key::BACKUP_FAILED)?;
drop(copy);
```

### WR-02: A failed backup leaves `backup.tmp` behind

**File:** `crates/core/src/backup.rs:85-93`

**Issue:** when `VACUUM INTO` or the rename fails, `?` returns and the temporary file stays until the next attempt (the next close or the next day). With a full disk, the usual cause, the partial copy can keep holding the free space that saving visits needs. After a failed rename it is a complete, unencrypted copy of the records that pruning never matches. Also, if the disk is so full that `meta_set` at line 82 fails, nothing is marked and no banner shows.

**Fix:** remove the temporary file on any error.

```rust
let written = /* VACUUM INTO, then rename */;
if written.is_err() {
    let _ = fs::remove_file(&temporary);
}
written?;
```

### WR-03: The last print stays in the page and can be printed again after it is out of date

**File:** `src/components/PrintSheet.vue:22-23`, `:78-80`

**Issue:** `page` is never cleared after printing, and `print.css` shows the sheet for any print. Nothing disables the WebView2 context menu (only accelerator keys are off), and its Print entry then prints the old sheet: Treatment from before a later edit, or a visit deleted since. On paper it looks current.

**Fix:** clear it when printing ends (`window.addEventListener('afterprint', () => (page.value = undefined))`, removed on unmount), so another route prints a blank page. Check in the real window that `afterprint` fires only after the dialog closes. The smoke steps that read the sheet with a mocked `window.print` are not affected.

### WR-04: Trash says "No visits" for case files that have visits, and some visits are shown nowhere

**File:** `crates/core/src/trash.rs:60-80`, `src/views/TrashView.vue:169-172`

**Issue:** the case-file row takes its note only from deleted visits of the same group, and visit rows of a trashed patient are left out of the list. So:

- A visit deleted before the case file disappears from Trash, and if it was the only one the row says "No visits".
- A visit written at the other unit, which did not know of the delete, stays live under a trashed patient. It leaves Today's visits and the case file at both units, and the Trash row does not show it. The doctor who wrote it sees it vanish and may read "No visits" as nothing worth restoring.
- Pressing Restore on a visit row whose case file has just been deleted at the other unit reports "Restored", and the visit is still not visible.

No data is lost: restoring the case file brings these back.

**Fix:** let the note subquery also take live visits (`AND (v.trash_group_id = p.trash_group_id OR v.deleted_at IS NULL)`), and replace "No visits" with text that stays true, such as "No visits deleted with it".

## Info

### IN-01: The clinic-day proof passes when both files come from one PC

**File:** `scripts/clinic-day.mjs:7-26`, `:31-35`

**Issue:** nothing checks that the two files are from different units, so the same PC's backup given twice gives "same records" and "Result: pass". Visits in Trash also count towards "this unit has visits".

**Fix:** read `clinic_id` from `app_meta` of each file and fail unless they differ; count only live visits for the pass rule.

### IN-02: The restore steps do not say what to do if the setup screen appears

**File:** `docs/restore-backup.md:44-55`

**Issue:** if the copy is not named exactly `clinic.db` (for example `clinic.db.db`), icmed creates an empty database and shows setup. The reader may set up again and never learn that the backup was not used.

**Fix:** add to step 5: "If icmed asks to be set up, close it: the copy is not in place. Check the file name."

### IN-03: The proof step leaves patient records recoverable on the USB stick

**File:** `docs/windows-checklist.md`, section 15, "Proof"

**Issue:** two unencrypted databases are carried on a USB stick and removed with Shift+Delete, which does not erase flash storage.

**Fix:** require an encrypted stick (BitLocker To Go), or a direct transfer between the PCs.

### IN-04: A backup dated in the future is never removed

**File:** `crates/core/src/backup.rs:56-57`, `:129-136`

**Issue:** after the PC's clock was once ahead, that file stays among the newest seven for good, the banner can name it as "Last good backup", and it looks like "the newest one" to someone restoring.

**Fix:** ignore files dated after today in `backup_state`, and mention odd dates in `docs/restore-backup.md`.

---

_Reviewed: 2026-12-31_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
