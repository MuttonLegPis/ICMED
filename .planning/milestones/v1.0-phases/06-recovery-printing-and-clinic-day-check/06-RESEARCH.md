# Phase 6: Recovery, Printing and Clinic-Day Check - Research

**Researched:** 2026-12-30
**Domain:** Soft delete under last-edit-wins sync, SQLite backup/restore, WebView2 printing (Tauri 2.13.1, Vue 3, Rust, Cloudflare Worker + D1)
**Confidence:** HIGH for sync, trash and backup; MEDIUM for printing (the dialog itself was not exercised in WebView2)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Delete and Trash
- **D-01:** Delete lives only inside the case file: one action on each visit card and one for the whole case file. Lists have no delete.
- **D-02:** A simple confirm dialog names the patient or visit date, with Delete and Cancel. No type-to-confirm, no undo toast.
- **D-03:** Trash is a full-screen page with Back, opened from a header button.
- **D-04:** Trash is one list for both units, newest deletion first, showing name, code, date deleted and the start of the note, with restore.

#### Backups
- **D-05:** Back up on close, at app start when today has no backup, and once a day while the app stays open.
- **D-06:** No restore screen. Restoring is a short written procedure (close the app, copy the backup over `clinic.db`).
- **D-07:** A failed backup does not block closing. The next start shows a banner with the date of the last good backup, until a backup succeeds.

#### Printing
- **D-08:** A print action on each visit card prints that visit; one at the top of the case file prints the full file.
- **D-09:** Ctrl+P prints the open visit, otherwise the full case file.
- **D-10:** Printing opens the Windows print dialog. PDF is made there with "Save as PDF"; there is no in-app preview page.
- **D-11:** A full case file prints oldest first, continuously (date, then Treatment). Visits with no Treatment are left out.
- **D-12:** The page holds only the clinic header, patient name, visit date and Treatment. No patient code, no signature space.

#### Clinic header
- **D-13:** Settings is a full-screen page opened from a header button next to Trash.
- **D-14:** Printing with an empty header asks once: open Settings, or print with the unit name only.
- **D-15:** The header fields are clinic name, address (may be several lines) and phone. No doctor line, no logo.

### Claude's Discretion
- How the clinic-day check is run and recorded (checklist steps, pass criteria), meeting Success Criterion 5.
- Backup file names, how the 30 days are counted, and pruning. Pruning should not remove the last good backup.
- Wording of dialogs, banners, empty Trash and the restore procedure.
- How the header buttons look and fit beside the sync status.

### Deferred Ideas (OUT OF SCOPE)
None raised in this discussion.

Not discussed: `New plans.txt` (untracked, repo root) lists UI changes: icons for the formatting toolbar, an icon with tooltip for Repeat last treatment, Repeat working only once, less text and clearer hierarchy. These are outside Phase 6.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| REQ-trash-restore | Deleted visits and case files appear in Trash and can be restored; `deleted_at` only, no hard delete; case file deleted and restored as a group, without visits trashed separately earlier | Pattern 1 (delete/restore SQL), Pattern 2 (sync merge rule), Trash list query |
| REQ-local-backups | `clinic.db` backed up to `backups/` on close; last 30 days kept | Pattern 3 (`VACUUM INTO`, triggers, pruning, banner), Pattern 4 (restore procedure) |
| REQ-a4-print | Print or PDF of Treatment, one visit or full file, A4, clinic header, patient name, visit date; no Complain or Footnote; logged-in unit's header | Pattern 5 (print sheet, `@page`, Ctrl+P) |
| REQ-clinic-settings | Each unit sets name, address, phone; stored per PC, not synced | Pattern 6 (existing `clinic_settings` table) |
</phase_requirements>

## Summary

No new packages and no database migration are needed: `deleted_at`, `trash_group_id` and `clinic_settings` already exist, `VACUUM INTO` is in the bundled SQLite, and `window.print()` with a `.print-sheet` element already works in the installed app (checklist section 3, "Print code", ticked).

The one hard problem is sync. The Worker's upsert keeps the row with the newest `updated_at` as a whole, so two things break Success Criterion 1: an edit made at the other PC without knowing about a delete brings the row back (a patient can return with no visits), and a delete that is older than such an edit is silently thrown away. Screen-side filtering cannot fix the second case. The fix belongs in the one place that sees every write, the Worker upsert: once a row is trashed, only a restore of that same deletion (same `trash_group_id`, with `deleted_at` cleared) brings it back. This needs every deletion, including a single visit, to get a fresh group id, restore to keep the group id on the row, and the Worker to be deployed before the new app is installed.

Two more findings change the plan. `browserAcceleratorKeys: false` is a supported window setting in `tauri.conf.json`, which stops WebView2 from printing the whole screen on Ctrl+P. And the default browser header and footer (date, title, URL, page number) do appear on printed pages unless CSS suppresses them; empty `@page` margin boxes do so while keeping margins (tested in headless Edge 159).

**Primary recommendation:** Build trash (core + Worker merge rule) first, then backups in Rust (`VACUUM INTO`, on `RunEvent::Exit` and from the existing 30 s thread), then settings and printing with the existing print-sheet pattern.

## Project Constraints (from CLAUDE.md)

- SemVer 2.0.0; current `1.0.0-beta`. The version is written only in `[workspace.package]` of the root `Cargo.toml`. Do not add `version` to `tauri.conf.json` or `package.json`.
- Change the version only when releasing, never reuse a released version; `Cargo.lock` goes in the same commit. Next pre-release is `1.0.0-beta.1`. Tags are `v` + version.
- GSD milestone names are not app versions.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Delete / restore as a group | Rust core (SQLite) | - | One transaction; unit and time come from the session, never the page |
| "Delete survives unaware edits" | Cloudflare Worker | Rust core (one guard on pulled rows) | Only the server sees every PC's writes |
| Trash list | Rust core | Vue page | Query and ordering in SQL; preview text made in TS like `VisitCard` |
| Backup, pruning, failure flag | Rust core | Tauri shell (exit hook, 30 s thread) | File work; must not depend on the page being alive |
| Restore from backup | Written procedure | - | D-06 |
| Print layout and dialog | Webview (Vue + CSS) | Tauri window config | `window.print()` needs no command |
| Clinic header storage | Rust core (`clinic_settings`) | Vue page | Local only (R6) |

## Standard Stack

### Core
| Library | Version | Purpose | Why |
|---------|---------|---------|-----|
| SQLite (bundled by `rusqlite` 0.43) | 3.53+ (guarded by test `bundled_sqlite_is_3_53_or_later`) | `VACUUM INTO` for backups | One statement, consistent snapshot including WAL [CITED: sqlite.org/lang_vacuum.html] |
| Tauri | 2.13.1 | `RunEvent::Exit`, window setting `browserAcceleratorKeys` | Already installed |
| WebView2 `window.print()` | evergreen (Edge 159 on the dev PC) | Print dialog and PDF | Already used by `SetupView.vue` |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `VACUUM INTO` | rusqlite `backup` API (feature already enabled) | Page-by-page copy, more code; only worth it for progress reporting |
| `window.print()` | `ICoreWebView2_16::ShowPrintUI(System)` through `webview2-com` | Classic system dialog, but no "Save as PDF" entry (uses "Microsoft Print to PDF"), and adds `unsafe` Windows code and a direct dependency |
| Page `preventDefault` only for Ctrl+P | `browserAcceleratorKeys: false` | Config line removes the risk; see Pitfall 4 |

**Installation:** none.

## Package Legitimacy Audit

This phase installs no external packages.

## Architecture Patterns

### System Architecture Diagram

```
Case file page --Delete(confirm)--> delete_visit / delete_case_file --+
Trash page ----Restore-----------> restore_visit / restore_case_file -+--> SQLite (pending rows)
                                                                            |
30 s sync thread --> backup_if_due() --> VACUUM INTO backups/clinic-DATE.db |
                 --> sync_once() --push(10 rows)--> Worker upsert: newest wins,
                                                    but a trashed row stays trashed
                                                    unless restored (same group)
                                  <--pull (seq cursor)-- D1
                                  apply_row: skip if it would undo a pending delete

Window closed --> page saves note, sends changes --> RunEvent::Exit --> backup()
                                                                         | fail
                                                              app_meta flag --> banner

Print button / Ctrl+P --> save open note --> read settings + patient + visits
   --> header empty? ask once --> render .print-sheet on body --> window.print()
```

### Recommended Project Structure (new files only)
```
crates/core/src/trash.rs     # delete, restore, list
crates/core/src/backup.rs    # write, prune, failure flag
crates/core/src/settings.rs  # get/save clinic header
src/views/TrashView.vue
src/views/SettingsView.vue
src/components/PrintSheet.vue
```
New operations go through `DataAdapter`, implemented in both `DesktopSqliteAdapter` and `MemoryAdapter`, registered in `generate_handler!` in `src-tauri/src/lib.rs`.

### Pattern 1: Delete and restore as a group

Columns, verbatim from `crates/core/migrations/0001_initial.sql:13-15` (same on `case_files` lines 34-36 and `visits` lines 47-49) [VERIFIED: file read]:
```sql
  deleted_at TEXT,
  trash_group_id TEXT,
  sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced')),
```

Rules:
- Every deletion makes a new UUID v4 group id, **also for one visit**. A NULL group makes the merge rule blind (`NULL IS NOT NULL` is false).
- Set `deleted_at = now_utc()` (the Worker requires millisecond precision: `z.iso.datetime({ precision: 3 })` in `worker/src/schema.ts`), `updated_at = newer_stamp!(...)`, `sync_status = 'pending'`.
- Delete case file: one transaction over `patients`, `case_files`, `visits`, each with `AND deleted_at IS NULL`, so visits trashed earlier keep their own group.
- Restore: set `deleted_at = NULL` and **keep `trash_group_id`**. The kept id is how a restore is told apart from an unaware edit. Case file restore: all three tables `WHERE trash_group_id = ?G AND deleted_at IS NOT NULL`.
- All four operations start with `self.new_row_meta()?` (locked app does nothing).

Trash list (define entries by patient and visit only; nothing reads `case_files.deleted_at`):
- Case file entry: `patients.deleted_at IS NOT NULL`. Note = newest visit in the same group.
- Visit entry: `visits.deleted_at IS NOT NULL` **and** its patient is not trashed (join through `case_files`).
- `ORDER BY deleted_at DESC`. Return `complain` and `treatment` HTML; the page builds the preview with `plainText(sanitize(..))` as `VisitCard` does.
- shortcut: no index on `deleted_at`; add a partial index by migration only if the page is slow.

A visit added at the other PC to a case file that was being deleted stays live but is invisible, because every list filters trashed patients and the case file cannot be opened. Restoring the case file shows it again. No code needed.

### Pattern 2: Sync merge rule for trashed rows

Current Worker rule, `worker/src/sync.ts:7-16` [VERIFIED: file read]:
```ts
// The newer edit wins and a tie keeps the server copy, so a repeated push changes nothing.
...
    ON CONFLICT(id) DO UPDATE SET ${[...updates, 'seq'].map((name) => `${name} = excluded.${name}`).join(', ')}
    WHERE excluded.updated_at > ${table}.updated_at
```

New rule, run against SQLite in a scratch probe (`t` = table name):
```sql
-- keep := t.deleted_at IS NOT NULL
--         AND (excluded.deleted_at IS NOT NULL OR excluded.trash_group_id IS NOT t.trash_group_id)
ON CONFLICT(id) DO UPDATE SET
  <content col>  = CASE WHEN excluded.updated_at > t.updated_at THEN excluded.<col> ELSE t.<col> END,
  updated_at     = max(excluded.updated_at, t.updated_at),
  deleted_at     = CASE WHEN <keep> THEN t.deleted_at     ELSE excluded.deleted_at     END,
  trash_group_id = CASE WHEN <keep> THEN t.trash_group_id ELSE excluded.trash_group_id END,
  seq            = excluded.seq
WHERE excluded.updated_at > t.updated_at
   OR (excluded.deleted_at IS NOT NULL AND t.deleted_at IS NULL
       AND excluded.trash_group_id IS NOT t.trash_group_id)
RETURNING id
```
Probe results: delete then later unaware edit: stays trashed, edit text kept. Later edit first, older delete second: ends trashed, newer text kept. Restore: live. Old delete resent after restore: ignored. Delete again: new group applies. Same row pushed twice: second is a no-op.

Client side, `crates/core/src/sync.rs:506-507` [VERIFIED: file read]:
```rust
         ON CONFLICT(id) DO UPDATE SET {}, sync_status = 'synced' \
         WHERE excluded.updated_at >= {table}.updated_at",
```
The server stays the arbiter. Add only one guard, so a pull that runs before a delete was pushed cannot undo it:
```sql
AND NOT ({table}.sync_status = 'pending' AND {table}.deleted_at IS NOT NULL
         AND excluded.deleted_at IS NULL AND excluded.trash_group_id IS NOT {table}.trash_group_id)
```

Also change the visit `SAVE` statement in `visits.rs`: it now ends `WHERE visits.deleted_at IS NULL AND ...`, so if the other unit's delete is pulled while the note is open, every further save fails and the typed text cannot be stored. Drop `visits.deleted_at IS NULL`; the text is then saved inside the trashed row and comes back on restore. Update the "trashed" case of test `a_visit_needs_its_own_patient_with_a_case_file_and_is_not_trashed`. This rule depends on the user ruling in Open Question 1.

### Pattern 3: Backup

- Folder: `backups/` beside `clinic.db` (`%LOCALAPPDATA%\com.icmed.clinic\backups`). Name: `clinic-YYYY-MM-DD.db`, India date (`ist_today()`), one per day, later backups of the day replace it.
- Write to a temporary name, then rename over the day's file. `VACUUM INTO` fails if the target exists, and a power cut mid-way leaves an incomplete output [CITED: sqlite.org/lang_vacuum.html]; a completed one is fsynced when `synchronous` is FULL or NORMAL (this app uses FULL).
- Skip when `SETUP_COMPLETE` is absent. After "Reset this PC" the database is empty and would overwrite today's good backup.
- Hold the `db()` mutex while writing, so `reset_pc` cannot rename the file underneath. It blocks saves for the length of one copy, once a day.
- Triggers (D-05): in the thread in `commands.rs::start_sync`, before `cycle`, back up when today's file is missing (covers start and day rollover), or once per app run when the failure flag is set. On close: change `.run(context)` in `src-tauri/src/lib.rs` to `.build(context)?.run(|app, event| ...)` and back up on `tauri::RunEvent::Exit`. This covers every way of closing, after the last save and send, with no page code and no way to block closing. After a failed attempt, do not retry every 30 s.
- Prune only after a successful write: delete files that match `clinic-YYYY-MM-DD.db` exactly and are dated before today minus 30 days, never the file just written. Skip pruning while the clock warning is on (`SyncMemory.clock_wrong`), so a PC clock set far ahead cannot wipe the history.
- Banner (D-07): set an `app_meta` flag on failure, clear it on success. Add `backupFailed` and `lastBackup` (newest file name's date, or null) to `SyncStatus`; `AppHeader.vue` already polls it every second and renders banners. Update `MemoryAdapter` and test fixtures.

```rust
// Source: sqlite.org/lang_vacuum.html; path is bound, never formatted into SQL
let tmp = folder.join("backup.tmp");
let _ = fs::remove_file(&tmp);
self.db().execute("VACUUM INTO ?1", [tmp.to_str().ok_or(CoreError::Internal)?])?;
fs::rename(&tmp, folder.join(format!("clinic-{}.db", ist_today())))?; // replaces the day's file
```
The output is a single file in rollback-journal mode that keeps `user_version` (probed with SQLite 3.50.4); `open_db` switches it back to WAL.

### Pattern 4: Restore procedure (D-06)

"Copy over `clinic.db`" alone is unsafe: a `-wal` file left beside it belongs to the old database and applying it to another one corrupts it [CITED: sqlite.org/howtocorrupt.html, section 1.4]. The procedure must say:
1. Close icmed (check Task Manager).
2. In `%LOCALAPPDATA%\com.icmed.clinic`, make a folder `before-restore` and **move** `clinic.db`, `clinic.db-wal` and `clinic.db-shm` (those that exist) into it.
3. **Copy** the chosen file from `backups\` into the folder and rename the copy to `clinic.db`.
4. Open, log in, connect to the internet and wait for "Synced" before registering a patient or writing.

Why this is safe with sync: the pull cursor is stored in the same file and saved atomically with its rows, so an older file asks again for everything newer. Old pending rows are pushed again; the server rejects older ones and returns its own, and Pattern 2 stops them from reviving deleted rows. No cursor reset is needed. Why step 4: patient codes are `max + 1` of the local table, so registering before the pull can reuse a code. State also that the password, recovery code and clinic header go back to the backup's date, that changes never synced exist only in `before-restore`, and that a lost or replaced PC should simply be set up again.

### Pattern 5: Printing

- Reuse `.print-sheet`: a `PrintSheet` component teleported to `body`; set its content, `await nextTick()`, `window.print()`. Do not depend on `window.print()` blocking; leave the sheet mounted until the next print or until the page unmounts.
- Before printing: if a writing card is open, `await editor.flush()` (exposed by `VisitEditor`); abort if it returns false. Then read patient, visits and settings fresh.
- Full file: reverse the newest-first list, keep visits where `plainText(sanitize(v.treatment))` is not empty (D-11). Nothing left: show a message, do not print a header-only page. A card with no Treatment should not offer print.
- Render Treatment with `v-html="sanitize(..)"` inside `.rich-text` (global in `base.css`). Address with `white-space: pre-line` or `pre-wrap`. Date heading `break-after: avoid`.
- Ctrl+P: add `'print'` to `type Key = 'new' | 'save'` (`src/shortcuts.ts:9`), add `KeyP` to the listener at `src/App.vue:54-57`, and register `useShortcut('print', ..)` in `CaseFileView`. The existing guards (dialog open, search open, saving) then apply.
- Window setting, in the window object of `src-tauri/tauri.conf.json` (lines 13-21): `"browserAcceleratorKeys": false` [VERIFIED: tauri-utils 2.11.1 `WindowConfig.browser_accelerator_keys`, camelCase, default true]. It also turns off F5, Ctrl+R, Ctrl+F, Ctrl+Plus/Minus zoom and F12; text-editing keys stay [CITED: learn.microsoft.com ICoreWebView2Settings3].
- Print CSS:

```css
/* Empty margin boxes replace the browser's date, title, URL and page number. */
@page {
  size: A4;
  margin: 15mm;
  @top-left { content: ''; } @top-center { content: ''; } @top-right { content: ''; }
  @bottom-left { content: ''; } @bottom-center { content: ''; } @bottom-right { content: ''; }
}
@media print {
  body > :not(.print-sheet) { display: none; }  /* unconditional, see Pitfall 5 */
}
```
The project's `lightningcss` minifier keeps these rules [VERIFIED: run on this CSS]. Set the padding of `.print-sheet` to 0 so margins are not doubled; the recovery code page shares these rules, so recheck it.

### Pattern 6: Clinic settings

`clinic_settings(key, value)` exists and is empty. Keys `clinic_name`, `address`, `phone`; upsert like `meta_set`; trim; cap lengths (for example 200 / 1000 / 64). Never add it to sync. "Empty" for D-14 means all three blank; with a blank name the header's first line is the unit name (`UNIT_NAMES[session unit]`, never the visit's unit, R6). Register Ctrl+S with `useShortcut('save', ..)` and guard unsaved text on `onBeforeRouteLeave`, as other screens do.

### Anti-Patterns to Avoid
- Copying `clinic.db` as the backup: misses the WAL.
- Hiding resurrected rows with read filters only: does not recover a delete the server threw away.
- Clearing `trash_group_id` on restore: a restore then looks like an unaware edit and is refused.
- Hard delete, or reusing a trashed patient's code (D-16 of Phase 1).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead |
|---------|-------------|-------------|
| Consistent copy of a live database | file copy plus checkpoint logic | `VACUUM INTO` |
| PDF export | a PDF library or `PrintToPdf` with a save dialog | "Save as PDF" in the dialog (D-10) |
| Blocking Ctrl+P | a Win32 `AcceleratorKeyPressed` handler | `browserAcceleratorKeys: false` |
| Close-time backup | another step in the page's close question | `RunEvent::Exit` |
| Sanitizing printed or previewed HTML | new code | `sanitize` / `plainText` from `src/rich-text.ts` |

## Runtime State Inventory

Not a rename or migration phase. One runtime item matters: the deployed Worker (staging and production) holds the old upsert and must be redeployed.

## Common Pitfalls

### Pitfall 1: App updated before the Worker
The old Worker rejects an older delete and returns a live row; the new client guard refuses it, so the row stays pending and is resent every cycle. **Avoid:** deploy staging, test, deploy production, then install. Commands are in `docs/cloudflare-setup.md`; deploying is the user's approval step.

### Pitfall 2: New pages not in `UNLOCKED_ROUTES`
`src/App.vue:21` is `const UNLOCKED_ROUTES = ['home', 'patient-new', 'patient', 'patient-edit']`. A route missing from it renders a blank screen. Add `trash` and `settings`, and test through `App`.

### Pitfall 3: Deleting while a note is being written
Close (save) the writing card before deleting the case file, then navigate Home. When the other unit deletes an open case file, `getPatient` rejects and the page shows the "could not load" refresh notice; decide its wording in the UI-SPEC.

### Pitfall 4: Trusting `preventDefault` for browser keys
A WebView2 feedback thread reports page `preventDefault` not stopping a browser accelerator (Ctrl+G), and no source settles Ctrl+P [CITED: github.com/MicrosoftEdge/WebView2Feedback/issues/288]. CDP-dispatched keys in `app-smoke.mjs` cannot prove it. **Avoid:** set the window setting and press Ctrl+P with a real keyboard early in the phase.

### Pitfall 5: The right-click menu can still print
Disabling accelerator keys does not remove the WebView2 context menu, whose Print would print the screen, Complain and Footnote included [ASSUMED]. The unconditional `@media print` hide rule makes that a blank page. It also means a stale sheet could be printed, so remove the sheet when the case file unmounts.

### Pitfall 6: Exit backup does not always run
A crash, power cut, forced kill or possibly Windows shutdown skips it [ASSUMED for shutdown]. The start-of-day and daily backups cover this. While it runs the window is already gone and the single-instance lock is still held, so an immediate reopen does nothing for a second or two.

### Pitfall 7: Uninstalling with "delete application data" removes the backups
They sit on the same disk as the database. Say so in the procedure; the cloud copy is the off-PC safety.

### Pitfall 8: Header width
Two more header buttons beside Search, the status, Sync Now and a refused-record message must fit at the 1024 px minimum window. Recheck the scaling lines of the Windows checklist.

## Code Examples

See Patterns 2, 3 and 5; they are the load-bearing snippets.

## State of the Art

| Old Approach | Current Approach | Impact |
|--------------|------------------|--------|
| `@page { margin: 0 }` to hide browser headers | `@page` margin boxes (Chromium 131+) [CITED: developer.chrome.com/blog/print-margins] | Margins stay on every page of a multi-page print |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | With accelerator keys off, the page still receives Ctrl+P keydown | Pattern 5 | Ctrl+P does nothing; re-enable the keys and rely on `preventDefault`, or handle it in Rust. Early real-keyboard check |
| A2 | Margin boxes also suppress headers in WebView2's own print dialog (tested only with headless Edge 159 `--print-to-pdf`) | Pattern 5 | Date and URL on paper; fall back to `margin: 0` with a repeating table header/footer for spacing |
| A3 | `window.print()` in this app opens a dialog that offers "Save as PDF" | Standard Stack | D-10 not met (Open Question 2) |
| A4 | `RunEvent::Exit` fires when the window's X destroys the last window on Windows | Pattern 3 | No close backup; `app-smoke.mjs` check catches it |
| A5 | The context menu offers Print | Pitfall 5 | None; the hide rule is harmless |
| A6 | Windows shutdown can skip the exit event | Pitfall 6 | None; other triggers exist |

## Open Questions

1. **Should a delete beat a later edit made at the other PC without knowing about it?**
   - What we know: REQ-cross-unit-sync says the newest `updated_at` wins. Under that rule alone, Success Criterion 1 can fail (patient returns half, or the delete is lost).
   - What's unclear: this is a change to a locked sync rule.
   - Recommendation: yes. The deletion stays, the newer text is kept inside the trashed record, and only Restore brings it back.
   - RESOLVED (D-16): a delete beats an edit made without knowing about it; the newer text is kept inside, and only Restore brings the record back.
2. **Is the dialog that `window.print()` opens what D-10 means by "the Windows print dialog"?**
   - What we know: D-10 names "Save as PDF", which belongs to WebView2's print dialog; the classic Windows system dialog offers "Microsoft Print to PDF" instead and needs extra Windows code.
   - Recommendation: use `window.print()`.
   - RESOLVED (D-17): yes, the dialog of `window.print()`, with "Save as PDF".
3. **What is "the open visit" for Ctrl+P (D-09)?**
   - What we know: several cards can be expanded, and the newest is expanded by default, so "expanded" would almost never give the full file.
   - Recommendation: the visit in the writing card; otherwise the full case file. The UI-SPEC can record this.
   - RESOLVED (D-18): the visit in the writing card; otherwise the full case file.
4. **What does "asks once" mean in D-14?**
   - Recommendation: once per app run, remembered in memory; later prints use the unit name without asking.
   - RESOLVED (D-19): once per app run.
5. **Which version number does the clinic-day installer carry?**
   - What we know: CLAUDE.md forbids reusing a released version; the checklist build was made as 0.1.0 and renamed to 1.0.0-beta.
   - Settled by the project's `CLAUDE.md` (Versioning): a released version is never reused, and the pre-release after `1.0.0-beta` is `1.0.0-beta.1`.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | build, tests, scripts (`node:sqlite`) | yes | 24.15.0 | - |
| Cargo | core and app build | yes | 1.101.0 (`scripts/dev-env.sh` sets the build shell) | - |
| Edge / WebView2 | app, print probe | yes | 159 | - |
| Two Windows 11 PCs | criterion 5, two-PC trash check | not checked | - | `ICMED_DEV_COPY=2` for development checks only, not for criterion 5 |
| Cloudflare deploy token | Worker redeploy | not checked | - | none; blocks the sync part |

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `cargo test` (core), Vitest 5.1.2 + jsdom (Vue), Worker Vitest (`worker/vitest.config.ts`) |
| Config file | `vitest.config.ts`, `worker/vitest.config.ts` |
| Quick run command | `cargo test -p icmed-core <module>` or `npx vitest run <file>` |
| Full suite command | `npm run verify` |

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| REQ-trash-restore | group delete/restore; earlier-trashed visit stays; list order; locked app refused | unit | `cargo test -p icmed-core trash` | Wave 0 |
| REQ-trash-restore | merge rule: the probe cases of Pattern 2, in both push orders | Worker | `npm --prefix worker test` | add to `worker/test/sync.test.ts` |
| REQ-trash-restore | pulled live row does not undo a pending delete; save on a pulled-deleted visit keeps text | unit | `cargo test -p icmed-core` | extend `sync.rs`, `visits.rs` |
| REQ-trash-restore | delete confirm, Trash page, restore, routes render through `App` | component | `npm test` | Wave 0 |
| REQ-local-backups | backup opens with latest note while WAL is uncheckpointed; replaces day file; prunes >30 days only; skips when not set up; failure sets flag | unit | `cargo test -p icmed-core backup` | Wave 0 |
| REQ-local-backups | closing the built app writes today's file | smoke | `node scripts/app-smoke.mjs` | extend |
| REQ-a4-print | sheet holds header, name, date, Treatment only; oldest first; empty visits left out; Ctrl+P choice; empty-header question | component | `npm test` | Wave 0 |
| REQ-a4-print | A4 pages, no browser header/footer, Save as PDF, real Ctrl+P | manual (OS dialog) | `docs/windows-checklist.md` | add section |
| REQ-clinic-settings | save/read/trim/limits; not pushed by sync | unit + component | `cargo test -p icmed-core settings`, `npm test` | Wave 0 |

### Sampling Rate
- **Per task commit:** the quick command for the touched module
- **Per wave merge:** `npm run verify`
- **Phase gate:** `npm run verify`, `app-smoke.mjs`, then the Windows checklist

### Wave 0 Gaps
- [ ] `crates/core/src/trash.rs`, `backup.rs`, `settings.rs` with their test modules (reuse `Fake`, `Folder`, `PASSWORD`, `start` from `auth::service::tests`)
- [ ] `src/views/TrashView.test.ts`, `src/views/SettingsView.test.ts`, `src/components/PrintSheet.test.ts`
- No framework install.

### Clinic-day check (criterion 5, Claude's Discretion)

Write it as a new section of `docs/windows-checklist.md`; record counts only, never patient data.
1. Before: Worker deployed; same new installer on both clinic PCs; each shows "Synced"; header set and one test print done on paper.
2. During: a normal working day; on each PC at least one period with the network off, with visits written during it; delete and restore are tested on the development build and staging, not on real patients.
3. After: both PCs reconnected, both "Synced", no "Not synced" record warning; close both apps.
4. Proof: copy each PC's backup of the day to the dev PC and run a small script (`node:sqlite`) that prints, for that date, live visit count per unit and a hash of sorted `id` + `updated_at`. **Pass:** both files give the same counts and hash. Delete the copies afterwards.
Run this only after the two-PC checklist section 12 passes; its sync lines are still unticked, and REQ-cross-unit-sync is still "Pending".

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no change | - |
| V3 Session Management | yes | every new command goes through `new_row_meta()` or the session check |
| V4 Access Control | yes | Worker keeps `forbidden_clinic` for new rows; either unit may delete or restore existing rows (D-04) |
| V5 Input Validation | yes | ids bound as parameters; settings trimmed and capped; printed and previewed HTML through `sanitize` |
| V6 Cryptography | no | backups are unencrypted, as the database is (Phase 1 decision) |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Stored HTML from the other PC executed in print or Trash | Tampering / Elevation | `sanitize` before `v-html`; existing CSP |
| SQL injection through backup path or ids | Tampering | bound parameters; table names only from literals |
| Patient data in backup copies | Information disclosure | backups stay in the app data folder; delete the dev PC copies after the clinic-day check |
| Accidental permanent loss | Denial of service | soft delete only; prune never removes the newest backup |

## Sources

### Primary (HIGH confidence)
- Repository files (core, shell, Worker, Vue) read this session
- Installed crate sources: `tauri` 2.13.1, `tauri-utils` 2.11.1, `wry` 0.58.2
- Local probes: merge SQL, `VACUUM INTO`, Edge 159 headless print with and without margin boxes, `lightningcss` minify
- https://www.sqlite.org/lang_vacuum.html , https://www.sqlite.org/howtocorrupt.html
- https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2settings3

### Secondary (MEDIUM confidence)
- https://learn.microsoft.com/en-us/microsoft-edge/webview2/how-to/print
- https://developer.chrome.com/blog/print-margins

### Tertiary (LOW confidence)
- https://github.com/MicrosoftEdge/WebView2Feedback/issues/288 (user reports only)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - nothing new is installed
- Architecture: HIGH - merge rule and backup probed; WebView2 dialog not exercised
- Pitfalls: MEDIUM - keyboard, context menu and shutdown behavior need the Windows check

**Research date:** 2026-12-30
**Valid until:** 2027-01-29
