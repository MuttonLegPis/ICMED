# Phase 6: Recovery, Printing and Clinic-Day Check - Context

**Gathered:** 2026-12-30
**Status:** Ready for planning

<domain>
## Phase Boundary

Trash and restore for visits and case files, automatic local backups, A4 print/PDF of Treatment, a per-PC clinic header settings screen, and a full clinic day passing at both units. Requirements: REQ-trash-restore, REQ-local-backups, REQ-a4-print, REQ-clinic-settings.

</domain>

<decisions>
## Implementation Decisions

### Delete and Trash
- **D-01:** Delete lives only inside the case file: one action on each visit card and one for the whole case file. Lists have no delete.
- **D-02:** A simple confirm dialog names the patient or visit date, with Delete and Cancel. No type-to-confirm, no undo toast.
- **D-03:** Trash is a full-screen page with Back, opened from a header button.
- **D-04:** Trash is one list for both units, newest deletion first, showing name, code, date deleted and the start of the note, with restore.

### Backups
- **D-05:** Back up on close, at app start when today has no backup, and once a day while the app stays open.
- **D-06:** No restore screen. Restoring is a short written procedure (close the app, copy the backup over `clinic.db`).
- **D-07:** A failed backup does not block closing. The next start shows a banner with the date of the last good backup, until a backup succeeds.

### Printing
- **D-08:** A print action on each visit card prints that visit; one at the top of the case file prints the full file.
- **D-09:** Ctrl+P prints the open visit, otherwise the full case file.
- **D-10:** Printing opens the Windows print dialog. PDF is made there with "Save as PDF"; there is no in-app preview page.
- **D-11:** A full case file prints oldest first, continuously (date, then Treatment). Visits with no Treatment are left out.
- **D-12:** The page holds only the clinic header, patient name, visit date and Treatment. No patient code, no signature space.

### Clinic header
- **D-13:** Settings is a full-screen page opened from a header button next to Trash.
- **D-14:** Printing with an empty header asks once: open Settings, or print with the unit name only.
- **D-15:** The header fields are clinic name, address (may be several lines) and phone. No doctor line, no logo.

### Rulings after research (2026-12-31)
- **D-16:** A delete beats an edit made at the other PC without knowing about it. The record stays in Trash, the newer text is kept inside it, and only Restore brings it back.
- **D-17:** The print dialog is the one `window.print()` opens in WebView2, with "Save as PDF" (clarifies D-10).
- **D-18:** For Ctrl+P, "the open visit" is the visit in the writing card; otherwise the full case file (clarifies D-09).
- **D-19:** The empty-header question (D-14) is asked once per app run.
- **D-20:** Backups older than 30 days are removed, but the newest 7 always stay, also when some of them are older (changes success criterion 2).
- **D-21:** Accepted limit: a record that one PC restores, deletes and restores again before any of that syncs goes back to Trash at the next sync. Nothing is lost, and Restore works again.

### Claude's Discretion
- How the clinic-day check is run and recorded (checklist steps, pass criteria), meeting Success Criterion 5.
- Backup file names and how the 30 days are counted. What is removed is settled by D-20.
- Wording of dialogs, banners, empty Trash and the restore procedure.
- How the header buttons look and fit beside the sync status.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Scope and requirements
- `.planning/ROADMAP.md` - Phase 6 goal, success criteria and planning notes (WAL-safe backup)
- `.planning/REQUIREMENTS.md` - the four Phase 6 requirements
- `.planning/intel/resolutions.md` - R4 (trash as a group), R6 (header per logged-in unit, not synced)
- `docs/icmed_phase1.md` - the brief (backups, trash, A4 print). Moved from the repo root; not yet committed

### Earlier decisions that bind this phase
- `.planning/phases/01-foundation-and-unit-login/01-CONTEXT.md` - no restore-from-backup screen, no backup encryption, trashed patient numbers not reused
- `.planning/phases/04-cross-unit-sync/04-CONTEXT.md` - refresh notice, newest edit wins, close flow with unsent changes
- `.planning/phases/05-finding-and-navigating/05-CONTEXT.md` - shortcuts must never lose typed text

### Manual checks
- `docs/windows-checklist.md` - where the print, backup and clinic-day checks belong

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `crates/core/migrations/0001_initial.sql` - `deleted_at`, `trash_group_id` and the `clinic_settings` table already exist
- `crates/core/src/sync.rs` - already pushes and pulls `deleted_at` and `trash_group_id`
- `src/components/AppDialog.vue` - confirm and empty-header dialogs
- `src/components/NoticeBanner.vue` - backup failure banner
- `src/components/AppHeader.vue` - Trash and Settings buttons
- `src/shortcuts.ts` (`useShortcut`) - register Ctrl+P
- `src/before-close.ts`, `src/adapters/desktop.ts` (`onCloseRequested`) - hook the close backup into the existing close flow

### Established Patterns
- Components never call `invoke`; new operations go through `DataAdapter`, with `DesktopSqliteAdapter` and `MemoryAdapter` both implementing them
- Reads already skip `deleted_at` rows (`patients.rs`, `visits.rs`)

### Integration Points
- `src/views/CaseFileView.vue`, `src/components/VisitCard.vue` - delete and print actions
- `src/router.ts` - Trash and Settings pages

### Risks for research and planning
- Sync is newest-edit-wins per whole row. An edit or a new visit made at the other unit, unaware of a delete, could bring a row back or add a live visit under a trashed case file. Success Criterion 1 must hold in these cases.
- A restored older database has older sync state (pull cursor, pending rows); the restore procedure must be safe with sync, including leftover `-wal`/`-shm` files.
- Ctrl+P in WebView2 may trigger its own print of the whole screen; it must be taken over.

</code_context>

<specifics>
## Specific Ideas

No specific requirements - open to standard approaches.

</specifics>

<deferred>
## Deferred Ideas

None raised in this discussion.

Not discussed: `New plans.txt` (untracked, repo root) lists UI changes: icons for the formatting toolbar, an icon with tooltip for Repeat last treatment, Repeat working only once, less text and clearer hierarchy. These are outside Phase 6.

</deferred>

---

*Phase: 6-Recovery, Printing and Clinic-Day Check*
*Context gathered: 2026-12-30*
