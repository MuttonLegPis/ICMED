# Phase 5: Finding and Navigating - Context

**Gathered:** 2026-12-30
**Status:** Ready for planning

<domain>
## Phase Boundary

Reach any patient or today's work in a few clicks or keystrokes: Today's Visits home, All Case Files browser, instant search and keyboard shortcuts.
Requirements: REQ-home-todays-visits, REQ-case-file-browser, REQ-instant-search, REQ-keyboard-shortcuts.
Trash, backups, print and settings are Phase 6.

</domain>

<decisions>
## Implementation Decisions

### Search
- **D-01:** One search pop-up, opened by Ctrl+K or a Search button at the top of every screen, including inside a case file. It replaces the code-only lookup on home.
- **D-02:** Name search matches any word start, in any order, and also similar spellings (Shah/Sha, Bhavna/Bhavana), reusing the duplicate-warning matching.
- **D-03:** Digits match codes and mobile numbers. `12` finds the logged-in unit's `VAS-0012` first; 4 or more digits also match any part of a mobile number.
- **D-04:** A result shows name, code and last visit date. Arrow keys and Enter open a file.

### Today's Visits
- **D-05:** One row per patient; a count shows when the patient has more than one visit today.
- **D-06:** Newest first.
- **D-07:** A row shows name, code, age, gender, time and the start of Treatment, plus the unit when both units are shown.
- **D-08:** The Recent patients list is removed. Home shows Today's Visits; All Case Files and search cover patients with no visit yet.

### All Case Files
- **D-09:** Default order is last visit date, newest first. A patient with no visit sorts by registration date among them. Column headers re-sort.
- **D-10:** The unit filter starts on the logged-in unit.
- **D-11:** After opening a file and pressing Back, the tab, unit filter, sort, scroll place and highlighted row are kept until the app closes.

### Shortcuts
- **D-12:** Ctrl+N inside a case file starts a new visit for that patient; anywhere else it opens New patient.
- **D-13:** Ctrl+S in a visit saves at once, shows "Saved", and keeps the box open for typing.
- **D-14:** Ctrl+S on the patient form presses Save.

### Claude's Discretion
- What Ctrl+N, Ctrl+K and Ctrl+S do while a dialog or the search pop-up is open, on the patient form, and on the login and setup screens. They must never lose typed text.
- How results are ranked, how many show, and what 1 to 3 digits match beyond the code.
- Which time a Today row shows (the schema and Phase 3 D-14 decide what is available).
- How Today's Visits and All Case Files are laid out as tabs, and how long lists load.
- Wording of empty states.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

- `.planning/intel/resolutions.md` - overrides the brief (R5: Today uses each visit's unit, All Case Files uses the registering unit)
- `.planning/REQUIREMENTS.md` - acceptance criteria
- `.planning/ROADMAP.md` - Phase 5 success criteria and planning notes
- `.planning/phases/01-foundation-and-unit-login/01-UI-SPEC.md` - established look and components
- `.planning/phases/02-patients-and-case-files/02-CONTEXT.md` - codes, age, duplicate matching
- `.planning/phases/03-visit-notes/03-CONTEXT.md` - visit date, autosave, second-visit-today question (D-05 there)
- `.planning/phases/04-cross-unit-sync/04-CONTEXT.md` - open lists show a "Refresh" notice on pulled changes (D-04 there)
- `docs/icmed_phase1.md` - the brief

Do not read `icmed_planning.md`.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `crates/core/src/patients.rs`: `words`, `word_key`, `tier` (similar spellings), `parse_code`, `normalize_mobile`, `SELECT_PATIENT`. `tier` compares whole words, so D-02 word starts need new matching on top.
- `src/components/PatientTable.vue`: table with row click and focus restore; needs new columns and sortable headers.
- `src/components/AppDialog.vue`: Esc and focus handling for the search pop-up.
- `src/components/RefreshNotice.vue`: Phase 4 refresh behaviour for the new lists.
- `src/home-state.ts`: return point for Back; extend for D-11.

### Established Patterns
- Vue never calls `invoke` directly: add to `src/adapters/DataAdapter.ts`, then `desktop.ts` and `memory.ts`.
- No keyboard shortcuts exist app-wide yet.
- `visits.visit_date`, `patients.phone`, `full_name` and `patient_code` are already indexed.

### Integration Points
- `src/views/HomeView.vue`: recent list and code lookup are replaced (D-01, D-08), with their tests and adapter calls.
- `src/components/AppHeader.vue`: Search button.
- `src/views/CaseFileView.vue`: Ctrl+N and Ctrl+S.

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

*Phase: 05-finding-and-navigating*
*Context gathered: 2026-12-30*
