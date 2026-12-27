# Requirements

Source for all entries: `/home/shahyash5982/icmed/icmed_phase1.md`; each entry names its sections.

The brief has no formal acceptance criteria. The criteria below restate its behaviour statements; nothing has been added to fill gaps. "Open" lines point to unresolved items in `/home/shahyash5982/icmed/.planning/INGEST-CONFLICTS.md`.

## Foundation

### REQ-project-scaffold
- source: /home/shahyash5982/icmed/icmed_phase1.md (sections 3, 9, 10)
- description: Scaffold the Tauri v2 (Windows 11) + Vue 3 + SQLite project with a Vue data-adapter layer.
- acceptance:
  - App runs on Windows 11 as a Tauri v2 desktop app with a Vue 3 UI and Rust-managed SQLite.
  - Vue components do not call Tauri `invoke(...)` directly; database operations go through the adapter interface.
- scope: project structure

### REQ-schema-and-sync-api
- source: /home/shahyash5982/icmed/icmed_phase1.md (sections 5, 6, 8, 10)
- description: Write the complete SQLite / D1 schema (with indexes and tombstones) and the Worker push/pull sync API.
- acceptance:
  - `patients`, `case_files`, `visits` and `users` exist locally and in D1 with the sync metadata in CON-sync-metadata.
  - `updated_at` / `server_updated_at` are indexed on every synced table.
  - Worker accepts pushed batches and serves pulls.
- scope: data layer, cloud API
- open: pull cursor can skip rows; delete/restore rules; fields missing from the form

### REQ-offline-operation
- source: /home/shahyash5982/icmed/icmed_phase1.md (sections 1, 5)
- description: Each clinic PC holds a full working copy of the database and works instantly offline.
- acceptance:
  - Records can be read and written with no internet connection.
  - Changes made offline sync automatically once internet is available.
- scope: local data
- open: login while offline

### REQ-unit-login
- source: /home/shahyash5982/icmed/icmed_phase1.md (sections 1, 7C, 7F, 9, 10)
- description: A single ID + password login per unit (one for Vasna, one for Vadodara) that sets the unit identity.
- acceptance:
  - Login is asked each time the app opens and lasts until it closes.
  - Every new visit gets the logged-in unit's `clinic_id` with no manual selection.
- scope: auth, unit identity
- open: login while offline

## Patients and case files

### REQ-patient-registration
- source: /home/shahyash5982/icmed/icmed_phase1.md (sections 7A, 7F)
- description: Structured Basic Info form: Name, Age, Gender, Address, Mobile No.; unit assigned automatically via login.
- acceptance:
  - Only name and gender are required.
  - Each patient has exactly one case file.
- scope: patients
- open: `blood_group` and `allergies` are in the schema but not on the form

### REQ-duplicate-patient-warning
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7F)
- description: Warn about possible duplicates when adding a patient.
- acceptance:
  - A warning appears when the name or mobile number matches an existing patient.
  - The warning offers to open that file or continue.
- scope: patients

### REQ-patient-age
- source: /home/shahyash5982/icmed/icmed_phase1.md (sections 7F, 8)
- description: Age is typed once and kept approximately current.
- acceptance:
  - The date the age was entered is stored (`age_recorded_on`).
  - The app shows the approximate current age.
- scope: patients

### REQ-patient-codes
- source: /home/shahyash5982/icmed/icmed_phase1.md (sections 6, 7E, 8)
- description: Human-readable patient codes prefixed by unit.
- acceptance:
  - Codes follow `VAD-001` (Vadodara) and `VAS-001` (Vasna).
  - Patients can be found by code.
- scope: patients

### REQ-case-file-page
- source: /home/shahyash5982/icmed/icmed_phase1.md (sections 7A, 7F, 10)
- description: Document-style case file page for one patient.
- acceptance:
  - Opening a patient goes straight to the case file as a full-screen page, with a clear Back action to the list.
  - Basic info is a slim bar that stays visible while scrolling, with an Edit button for the full form.
- scope: case files

## Visits

### REQ-visit-entry
- source: /home/shahyash5982/icmed/icmed_phase1.md (sections 7A, 7C, 7F)
- description: Each new visit creates a fresh Complain, Treatment and Footnote set.
- acceptance:
  - Nothing is created until New Visit is clicked.
  - Visit date and unit are added automatically.
  - The three boxes are stacked full width and grow as you type.
- scope: visits

### REQ-visit-history
- source: /home/shahyash5982/icmed/icmed_phase1.md (sections 7C, 7F, 10)
- description: Every patient can have N visits, with full history preserved.
- acceptance:
  - Visits show as collapsed cards with the date and a short preview; click to expand.
  - Past visits are read-only until Edit is clicked.
- scope: visits
- open: append-only wording versus editable past visits

### REQ-rich-text
- source: /home/shahyash5982/icmed/icmed_phase1.md (sections 7A, 7B, 10)
- description: Lightweight rich-text boxes for Complain, Treatment and Footnote.
- acceptance:
  - Italics, underline, bold, bullet lists and free text are supported.
  - Formatting survives saving and syncing.
- scope: visits

### REQ-auto-save
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7E)
- description: Debounced auto-save while typing.
- acceptance:
  - Notes are saved every 1-2 s while typing.
  - Accidental closes or power cuts do not lose notes.
- scope: visits

### REQ-repeat-last-treatment
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7E)
- description: One-click "Repeat Last Treatment".
- acceptance:
  - One click copies the previous visit's Treatment into the new visit, where it can be edited.
- scope: visits

### REQ-pinned-footnote
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7E)
- description: Show the last visit's Footnote when creating a new visit.
- acceptance:
  - For a returning patient, the last visit's Footnote is shown prominently at the top as a reminder banner.
- scope: visits

## Navigation

### REQ-home-todays-visits
- source: /home/shahyash5982/icmed/icmed_phase1.md (sections 7D, 7F)
- description: Home screen showing Today's Visits.
- acceptance:
  - Shows the logged-in unit by default, with a filter for the other unit or both.
  - Search and New Patient are at the top.
- scope: home

### REQ-case-file-browser
- source: /home/shahyash5982/icmed/icmed_phase1.md (sections 1, 7D, 7F, 10)
- description: File-system-style case file browser with sorting and filtering.
- acceptance:
  - Sortable table with patient name, patient code, last visit date and unit.
  - One-click tabs for Today's Visits and All Case Files, and a unit filter (Vasna / Vadodara / All).
  - Mobile number is searchable but not a column.
- scope: browser
- open: meaning of "unit" for patients seen at both units

### REQ-instant-search
- source: /home/shahyash5982/icmed/icmed_phase1.md (sections 7E, 7F)
- description: Fast patient search.
- acceptance:
  - Search works by phone number, patient name or patient code.
- scope: search

### REQ-keyboard-shortcuts
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7E)
- description: Keyboard shortcuts for common actions.
- acceptance:
  - `Ctrl+K` opens search, `Ctrl+N` starts a new case/visit, `Ctrl+S` saves.
- scope: UI

## Recovery and output

### REQ-trash-restore
- source: /home/shahyash5982/icmed/icmed_phase1.md (sections 5, 7E)
- description: Trash view for soft-deleted records.
- acceptance:
  - Deleted visits and case files appear in Trash and can be restored.
  - Deletion sets `deleted_at`; rows are never hard-deleted.
- scope: data recovery
- open: delete/restore rules across patient, case file and visits

### REQ-local-backups
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 6)
- description: Automatic local database backups.
- acceptance:
  - `clinic.db` is copied to a local `backups/` folder on app close.
  - The last 30 days are retained.
- scope: data recovery

### REQ-a4-print
- source: /home/shahyash5982/icmed/icmed_phase1.md (sections 7E, 7F)
- description: Clean A4 print or PDF export of the Treatment from a visit or the full case file.
- acceptance:
  - Output has the clinic header, Treatment, patient name and visit date.
  - Output has no Complain or Footnote.
- scope: print/export
- open: which unit's header is used

### REQ-clinic-settings
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7F)
- description: Settings screen for the print header.
- acceptance:
  - Each unit can set its own clinic name, address and phone.
- scope: settings
- open: no table in the schema draft holds these values

## Sync

### REQ-cross-unit-sync
- source: /home/shahyash5982/icmed/icmed_phase1.md (sections 1, 2, 5)
- description: Automatic delta sync between each PC and the cloud master.
- acceptance:
  - Sync runs every 30-60 seconds when online.
  - Records created at one unit become available at the other.
  - The edit with the newest `updated_at` wins, even if the older one uploads later.
- scope: sync
- open: pull cursor can skip rows

### REQ-sync-status
- source: /home/shahyash5982/icmed/icmed_phase1.md (sections 5, 7E)
- description: Header sync indicator and manual trigger.
- acceptance:
  - Green: "Synced · X mins ago". Yellow: "Syncing N changes...". Red: "Offline — Saving locally".
  - A Sync Now button starts a sync on demand.
- scope: sync UI
