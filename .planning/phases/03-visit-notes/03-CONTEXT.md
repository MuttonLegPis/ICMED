# Phase 3: Visit Notes - Context

**Gathered:** 2026-12-29
**Status:** Ready for planning

<domain>
## Phase Boundary

Write, auto-save and review rich-text visit notes (Complain, Treatment, Footnote) inside the case file, with Repeat Last Treatment and the last-footnote reminder.
Requirements: REQ-visit-entry, REQ-visit-history, REQ-rich-text, REQ-auto-save, REQ-repeat-last-treatment, REQ-pinned-footnote.
Sync is Phase 4, Today's Visits and shortcuts such as Ctrl+N / Ctrl+S are Phase 5, trash and print are Phase 6.

</domain>

<decisions>
## Implementation Decisions

### Writing and saving
- **D-01:** New Visit opens the boxes, but the visit is stored only on the first typed character. A visit left untouched is never saved.
- **D-02:** A visit becomes a read-only card on a Done button or on leaving the case file. There is no Save or Cancel button.
- **D-03:** Save state shows as small "Saving…" / "Saved" text beside the visit.
- **D-04:** A failed save shows a clear warning and keeps the typed text on screen.
- **D-05:** If the patient already has a visit dated today at this unit, New Visit asks: edit today's visit, or add a second one.

### History layout
- **D-06:** Visits are listed newest first. New Visit is at the top and the new visit opens right under it.
- **D-07:** When the case file opens, the latest visit is expanded and older ones are collapsed.
- **D-08:** A collapsed card shows the date and one line each of Complain and Treatment.

### Repeat treatment and footnote
- **D-09:** Repeat Last Treatment and the footnote banner use the newest earlier visit whose box is not empty, from either unit, and show its date.
- **D-10:** Repeat Last Treatment on a Treatment box that already has text appends below it. Nothing is overwritten.
- **D-11:** The footnote banner shows only while writing a new visit, above the boxes.

### Editor and date
- **D-12:** One small toolbar per visit (bold, italics, underline, bullet list) acts on the focused box, plus Ctrl+B / Ctrl+I / Ctrl+U.
- **D-13:** Paste keeps bold, italics, underline and bullet lists, and drops fonts, colours, tables and images.
- **D-14:** The visit date is filled in automatically and can be changed to a past day. Visits sort by that date.
- **D-15:** Dragging content into a note box does nothing (decided during planning). Paste is the only way in from outside.

### Claude's Discretion
- Where the date is changed (date control on the open visit is the obvious place), and what time of day a changed date keeps. No future dates.
- Whether "today" in D-05 and "newest" in D-09 need a tie-break between visits on the same date.
- What happens when all text is removed from an already saved visit. Rows are never hard-deleted, and trash is Phase 6.
- Editor library and how HTML is sanitized (on save, on paste and on display).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

- `.planning/intel/resolutions.md` - overrides the brief wherever they differ (R2: one row per visit, edited in place)
- `.planning/REQUIREMENTS.md` - acceptance criteria
- `.planning/ROADMAP.md` - Phase 3 success criteria and planning notes
- `.planning/phases/01-foundation-and-unit-login/01-CONTEXT.md` - rich text is sanitized HTML, "today" is IST, timestamps are UTC
- `.planning/phases/01-foundation-and-unit-login/01-UI-SPEC.md` - established look and components
- `.planning/phases/02-patients-and-case-files/02-CONTEXT.md` - case file page and patient flow
- `icmed_phase1.md` - the brief

Do not read `icmed_planning.md`.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `crates/core/migrations/0001_initial.sql`: `visits` table already has `case_file_id`, `visit_date`, `complain`, `treatment`, `footnote` and the sync columns.
- `crates/core/src/model.rs`: `Visit` type.
- `src/views/CaseFileView.vue`: has a "Visits" section with a "No visits yet" placeholder to replace.
- `src/components/`: AppButton, AppDialog (D-05), NoticeBanner (D-04, D-11), EmptyState.
- `src/ist-date.ts`: India-time date formatting.

### Established Patterns
- Vue never calls `invoke` directly: add operations to `src/adapters/DataAdapter.ts`, then both `desktop.ts` and `memory.ts`.
- Writes set `sync_status = 'pending'` for Phase 4 to push.

### Integration Points
- New visit operations in `crates/core`, exposed through `src-tauri/src/commands.rs`.
- The case file has a sticky patient bar; scroll and focus must not land behind it.
- Unsaved text must be flushed on leaving the page, on "Back to patients" and on app close.

</code_context>

<specifics>
## Specific Ideas

No specific references; open to standard approaches.

</specifics>

<deferred>
## Deferred Ideas

None - discussion stayed within phase scope.

</deferred>

---

*Phase: 03-visit-notes*
*Context gathered: 2026-12-29*
