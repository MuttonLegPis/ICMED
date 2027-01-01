# Phase 2: Patients and Case Files - Context

**Gathered:** 2026-12-28
**Status:** Ready for planning

<domain>
## Phase Boundary

Register a patient in seconds, get one case file and a unit-prefixed code, and open that case file.
Includes the duplicate warning, approximate age, a basic patient list with code lookup, the slim info bar and Edit.
Requirements: REQ-patient-registration, REQ-duplicate-patient-warning, REQ-patient-age, REQ-patient-codes, REQ-case-file-page.
Visit notes are Phase 3; full browser and search are Phase 5.

</domain>

<decisions>
## Implementation Decisions

### Duplicate warning
- **D-01:** Name matching ignores capitals, extra spaces and word order, allows a part-name ("Patel Ramesh" and "Ramesh Bhai Patel" match "Ramesh Patel"), and also catches similar spellings (Shah/Sha, Bhavna/Bhavana).
- **D-02:** Matches appear on the form while typing. The warning never blocks Save and there is no Save-time dialog.
- **D-03:** A mobile match lists every patient with that number, with name, age, gender and code. Registering another family member stays one click.
- **D-04:** Name matches start once a second word is typed. The 5 closest show, with a count of the rest.
- **D-05:** Choosing a match opens that case file and discards what was typed on the form.
- **D-06:** The warning is for new patients only, not on Edit.

### Patient list and flow
- **D-07:** The basic list lives on the home screen, filling the empty Today's Visits area: New Patient, a lookup box and recent patients.
- **D-08:** The lookup box finds by code only. `VAS-12`, or `12` for the logged-in unit, finds `VAS-0012`. A full code of the other unit works too.
- **D-09:** The recent list shows patients registered at the logged-in unit only, newest first, with code, name, age and gender; more load on scroll.
- **D-10:** Saving a new patient opens their case file.

### Age and gender
- **D-11:** Age reads as the typed age plus full years passed, marked `~` only once a year has passed (`40 yrs`, later `~42 yrs`).
- **D-12:** Age is in whole years only; a baby is entered as 0. No months field and no schema change.
- **D-13:** A patient with no age shows nothing in the bar and lists.
- **D-14:** Gender choices are Male, Female, Other, as three buttons.

### Patient codes
- **D-15:** Codes have at least 4 digits, starting at `VAS-0001` / `VAD-0001`, and grow past 9999 (`VAS-10000`). This overrides `VAS-001` in the brief.
- **D-16:** A code is never editable, and a trashed patient's number is not reused. Gaps are fine.
- **D-17:** Setup tells the user to use each unit's login on one PC only. Nothing blocks a second PC.
- **D-18:** If two patients share a code, both still show and are flagged.

### Claude's Discretion
- How similar spellings are matched, and how matches are ranked.
- Whether a one-word name that equals an existing one-word name warns despite D-04 (suggested: yes).
- Mobile number normalization (spaces, `+91`, leading 0).
- Contents of the slim bar, layout of the full form, and where Back returns the list's scroll position.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

- `.planning/intel/resolutions.md` - overrides the brief wherever they differ
- `.planning/REQUIREMENTS.md` - acceptance criteria
- `.planning/ROADMAP.md` - Phase 2 success criteria and planning notes
- `.planning/phases/01-foundation-and-unit-login/01-CONTEXT.md` - PC locked to one unit (D-03), IST "today"
- `.planning/phases/01-foundation-and-unit-login/01-UI-SPEC.md` - established look and components
- `icmed_phase1.md` - the brief (its `VAS-001` format is overridden by D-15)

Do not read `icmed_planning.md`.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `crates/core/migrations/0001_initial.sql`: `patients` and `case_files` tables already hold every needed column; `case_files.patient_id` is UNIQUE.
- `crates/core/src/model.rs`: `Patient` and `CaseFile` types.
- `src/components/`: AppButton, TextField, AppHeader, AppDialog, EmptyState, NoticeBanner.
- `src/ist-date.ts`: India-time date formatting.

### Established Patterns
- Vue never calls `invoke` directly: add operations to `src/adapters/DataAdapter.ts`, then both `desktop.ts` and `memory.ts`.
- No UNIQUE on `patient_code` in either database, on purpose, so D-18 has to be handled on screen.

### Integration Points
- `src/views/HomeView.vue` receives the list (D-07).
- `src/router.ts`: add case-file and patient-form routes (memory history).
- `src/views/SetupView.vue`: add the one-PC sentence (D-17).
- New rows are written with `sync_status = 'pending'` for Phase 4 to push.

</code_context>

<specifics>
## Specific Ideas

No specific references; open to standard approaches.

</specifics>

<deferred>
## Deferred Ideas

- Import the current client data into the database later. No old patient numbers need to be kept, so imported patients get new codes in the same sequence. Not in any roadmap phase yet.

</deferred>

---

*Phase: 02-patients-and-case-files*
*Context gathered: 2026-12-28*
