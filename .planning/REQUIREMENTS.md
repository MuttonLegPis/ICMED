# Requirements: icmed (Clinic Management System)

**Defined:** 2026-12-27
**Core Value:** The doctor can write and find visit notes instantly at either unit, online or offline, and no saved visit is lost.

**Sources:** `icmed_phase1.md` (the brief) and `.planning/intel/resolutions.md`, which overrides the brief. Criteria marked (R1) to (R7) come from the resolution with that number. IDs match `.planning/intel/requirements.md`.

## v1 Requirements

These 25 requirements cover the brief's whole "Phase 1", which is this milestone.

### Foundation

- [x] **REQ-project-scaffold**: The app runs as a Tauri v2 desktop app on Windows 11, with a Vue 3 UI, Rust-managed SQLite and a data-adapter layer
  - Vue components do not call Tauri `invoke(...)` directly; database operations go through the adapter interface
  - The local database is a single `.db` file with WAL mode enabled
- [x] **REQ-schema-and-sync-api**: The full schema exists in local SQLite and D1, and the Worker provides the push/pull sync API
  - `patients`, `case_files`, `visits` and `users` have a UUID `id` (the PCs generate v4), `clinic_id`, `updated_at` and `deleted_at`; local tables also have `sync_status`
  - `patients` has no `blood_group` or `allergies` column (R7)
  - The Worker gives each accepted change a server-assigned, always-increasing sequence number, which is the pull cursor (R3)
  - The sequence number and `updated_at` are indexed on every synced table, and each pull returns at most 500 rows (R3)
  - The Worker accepts pushed batches and serves pulls, and rejects requests without a valid token
- [x] **REQ-offline-operation**: Each clinic PC holds a full working copy of the database and works instantly offline
  - Records can be read and written with no internet connection
  - Changes made offline sync automatically once internet is available
  - Internet is needed only for first-time setup (R1)
- [x] **REQ-unit-login**: Each unit has one ID and password login (Vasna, Vadodara) that sets the unit identity
  - Login is asked each time the app opens and lasts until it closes
  - The password is checked on the PC against a locally stored hash, so login works offline (R1)
  - When online, the server verifies the password separately and issues a signed token (R1)
  - Every new visit gets the logged-in unit's `clinic_id` with no manual selection

### Patients and Case Files

- [x] **REQ-patient-registration**: The doctor can register a patient with Name, Age, Gender, Address and Mobile No.
  - Only name and gender are required
  - The registering unit is assigned from the login
  - Each patient has exactly one case file
  - Blood group and allergies do not appear on the form (R7)
- [x] **REQ-duplicate-patient-warning**: The doctor is warned about possible duplicates when adding a patient
  - A warning appears when the name or mobile number matches an existing patient
  - The warning offers to open that file or continue
- [x] **REQ-patient-age**: Age is typed once and shown as an approximate current age
  - The date the age was entered is stored (`age_recorded_on`)
- [x] **REQ-patient-codes**: Each patient gets a readable code prefixed by unit
  - Codes follow `VAD-0001` (Vadodara) and `VAS-0001` (Vasna), with at least 4 digits
  - Patients can be found by code
- [x] **REQ-case-file-page**: Opening a patient goes straight to a document-style, full-screen case file page
  - A clear Back action returns to the list
  - Basic info is a slim bar that stays visible while scrolling, with an Edit button for the full form

### Visits

- [x] **REQ-visit-entry**: The doctor can start a new visit with its own Complain, Treatment and Footnote
  - Nothing is created until New Visit is clicked
  - Visit date and unit are added automatically
  - The three boxes are stacked full width and grow as you type
- [x] **REQ-visit-history**: A patient can have any number of visits, all kept in the case file
  - Visits show as collapsed cards with the date and a short preview; click to expand
  - Past visits are read-only until Edit is clicked
  - Each visit is one row, edited in place, with no history of old text; a new visit never overwrites an earlier one (R2)
- [x] **REQ-rich-text**: Complain, Treatment and Footnote are lightweight rich-text boxes
  - Bold, italics, underline, bullet lists and free text are supported
  - Formatting survives saving and syncing
- [x] **REQ-auto-save**: Notes save automatically while typing
  - Notes are saved every 1-2 s while typing
  - Accidental closes and power cuts do not lose saved notes
- [x] **REQ-repeat-last-treatment**: One click copies the previous visit's Treatment into the new visit, where it can be edited
- [x] **REQ-pinned-footnote**: When creating a visit for a returning patient, the last visit's Footnote shows prominently at the top as a reminder banner

### Navigation

- [x] **REQ-home-todays-visits**: The home screen shows Today's Visits
  - It shows the logged-in unit by default, with a filter for the other unit or both
  - The filter uses each visit's own unit (R5)
  - Search and New Patient are at the top
- [x] **REQ-case-file-browser**: The doctor can browse all case files in a sortable, filterable table
  - Columns are patient name, patient code, last visit date and unit; mobile number is searchable but not a column
  - One-click tabs show Today's Visits and All Case Files, with a unit filter (Vasna / Vadodara / All)
  - In All Case Files, the unit column and filter use the registering unit (R5)
- [x] **REQ-instant-search**: The doctor can quickly find a patient by phone number, name or patient code
- [x] **REQ-keyboard-shortcuts**: `Ctrl+K` opens search, `Ctrl+N` starts a new case or visit, and `Ctrl+S` saves

### Recovery and Output

- [x] **REQ-trash-restore**: Deleted visits and case files appear in Trash and can be restored
  - Deletion sets `deleted_at`; rows are never hard-deleted
  - Deleting a case file trashes its patient, case file and visits as a group (R4)
  - Restoring a case file brings back that group, but not visits trashed separately earlier (R4)
- [x] **REQ-local-backups**: The local database is backed up automatically
  - A backup of `clinic.db` is written to a local `backups/` folder on app close
  - The last 30 days are kept
- [x] **REQ-a4-print**: The doctor can print, or export to PDF, the Treatment from one visit or the full case file on A4
  - Output has the clinic header, Treatment, patient name and visit date
  - Output has no Complain or Footnote
  - The header is the logged-in unit's, including for visits made at the other unit (R6)
- [x] **REQ-clinic-settings**: Each unit can set its own clinic name, address and phone on a settings screen
  - Settings are stored on each PC and do not sync (R6)

### Sync

- [x] **REQ-cross-unit-sync**: Each PC exchanges changes with the cloud master automatically
  - Sync runs every 30-60 seconds when online
  - Records created at one unit become available at the other
  - The edit with the newest `updated_at` wins, even if the older one uploads later
  - The next pull starts from the highest sequence number received, never from the PC's clock (R3)
- [x] **REQ-sync-status**: The header shows sync status and offers a manual trigger
  - Green: "Synced · X mins ago". Yellow: "Syncing N changes...". Red: "Offline — Saving locally"
  - A Sync Now button starts a sync on demand

## v2 Requirements

Deferred by the brief. Not in the current roadmap.

- **Quick snippets and templates**: Reusable text presets for common prescriptions or complaints
- **Multi-user accounts and roles**: More than one login per unit
- **Mobile website**: A mobile-accessible site on the same database, with the Worker's REST endpoints

## Out of Scope

| Feature | Reason |
|---------|--------|
| Billing, invoices, payments | Excluded by the brief |
| Thermal printing | Excluded by the brief; output is A4 or PDF |
| Mobile web portal | Excluded by the brief; future plan, design-in safeguards only |
| Photos | Excluded by the brief |
| Snippets | Excluded by the brief; deferred |
| Multi-user roles | Excluded by the brief; deferred |
| Follow-up dates | Handled verbally |
| Open/closed case status | Listed as "Not included" in the brief |
| Blood group and allergies | Dropped by the user (R7) |
| History of old visit text | Visits are edited in place (R2) |
| Syncing clinic settings | Stored on each PC (R6) |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| REQ-project-scaffold | Phase 1 | Complete |
| REQ-schema-and-sync-api | Phase 1 | Complete |
| REQ-unit-login | Phase 1 | Complete |
| REQ-patient-registration | Phase 2 | Complete |
| REQ-duplicate-patient-warning | Phase 2 | Complete |
| REQ-patient-age | Phase 2 | Complete |
| REQ-patient-codes | Phase 2 | Complete |
| REQ-case-file-page | Phase 2 | Complete |
| REQ-visit-entry | Phase 3 | Complete |
| REQ-visit-history | Phase 3 | Complete |
| REQ-rich-text | Phase 3 | Complete |
| REQ-auto-save | Phase 3 | Complete |
| REQ-repeat-last-treatment | Phase 3 | Complete |
| REQ-pinned-footnote | Phase 3 | Complete |
| REQ-offline-operation | Phase 4 | Complete |
| REQ-cross-unit-sync | Phase 4 | Complete |
| REQ-sync-status | Phase 4 | Complete |
| REQ-home-todays-visits | Phase 5 | Complete |
| REQ-case-file-browser | Phase 5 | Complete |
| REQ-instant-search | Phase 5 | Complete |
| REQ-keyboard-shortcuts | Phase 5 | Complete |
| REQ-trash-restore | Phase 6 | Complete |
| REQ-local-backups | Phase 6 | Complete |
| REQ-a4-print | Phase 6 | Complete |
| REQ-clinic-settings | Phase 6 | Complete |

**Coverage:**
- v1 requirements: 25 total
- Mapped to phases: 25
- Unmapped: 0

---
*Requirements defined: 2026-12-27*
*Last updated: 2026-12-27 after roadmap creation*
