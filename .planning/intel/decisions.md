# Decisions

No ADRs were ingested, so nothing here is ADR-locked. Every entry comes from one PRD.

Source for all entries: `/home/shahyash5982/icmed/icmed_phase1.md`; each entry names its section.

Status values:
- `finalized-in-brief`: under the heading "Finalized Tech Stack" (section 3). Not ADR-locked.
- `confirmed-in-brief`: under the heading "UI Decisions (Confirmed)" (section 7F). Not ADR-locked.
- `stated-in-brief`: stated as a design choice without either label. Not ADR-locked.

## Technology

### DEC-01: Desktop wrapper
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 3)
- status: finalized-in-brief
- decision: Tauri v2, Windows 11 only, using WebView2.
- rationale in brief: small installer (~10-15 MB), low RAM.
- scope: desktop shell

### DEC-02: Frontend
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 3)
- status: finalized-in-brief
- decision: Vue 3.
- scope: UI

### DEC-03: Local backend
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 3)
- status: finalized-in-brief
- decision: Rust (Tauri core) for local disk I/O, SQLite and background sync.
- scope: local OS and hardware layer

### DEC-04: Local database
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 3)
- status: finalized-in-brief
- decision: SQLite, a single `.db` file in the app/data folder on the PC disk (e.g. `C:\ClinicData\clinic.db`), with WAL mode enabled.
- scope: local storage

### DEC-05: Cloud master and sync host
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 3)
- status: finalized-in-brief
- decision: Cloudflare Workers + Cloudflare D1, free tier.
- rationale in brief: chosen over Supabase Free because there is no 7-day inactivity pause, 7-day Time Travel backups are included on the free tier, and 300 patients/day fits the free quotas.
- scope: cloud database, sync API

### DEC-06: Sync approach
- source: /home/shahyash5982/icmed/icmed_phase1.md (sections 1, 5)
- status: stated-in-brief
- decision: DIY push/pull of row deltas between local SQLite and D1. Do NOT sync raw `.db` files via Google Drive/OneDrive.
- scope: multi-unit sync

### DEC-07: Conflict rule
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 5)
- status: stated-in-brief
- decision: Last-Write-Wins on client `updated_at`, enforced by both the Worker and the local pull. No copy of the replaced text is kept.
- scope: multi-unit sync
- see: CON-sync-conflict-rule

### DEC-08: Shared record pool, one PC per unit
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 2)
- status: stated-in-brief
- decision: Both units share one pool of case files and each can access all records. `clinic_id` records where an entry was created and powers filtering; it does not restrict access. One PC per unit, now and for the foreseeable future.
- scope: access model, deployment

## UI

All entries in this group:
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7F)
- status: confirmed-in-brief

### DEC-09: Main user
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7F)
- decision: The doctor alone, writing notes during the visit. Favour fast note-taking and few clicks.

### DEC-10: Look
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7F)
- decision: Clean and clinical: white background, teal accent, light borders, medium (standard Windows) text size. Menus and notes in English.

### DEC-11: Layout
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7F)
- decision: Full-screen pages. Opening a case file replaces the list; a clear Back action returns to it.

### DEC-12: Login behaviour
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7F)
- decision: Asked each time the app opens; stays logged in until it closes.
- open issue: offline verification, see INGEST-CONFLICTS.md

### DEC-13: Home screen
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7F)
- decision: Today's Visits, showing the logged-in unit by default, with a filter for the other unit or both. Search and New Patient at the top.

### DEC-14: Case file browser
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7F)
- decision: Sortable table with patient name, patient code, last visit date and unit. Mobile number is searchable but not a column.
- open issue: meaning of "unit" for patients seen at both units, see INGEST-CONFLICTS.md

### DEC-15: Case file page
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7F)
- decision: One case file per patient, so opening a patient goes straight to it. Basic info is a slim bar that stays visible while scrolling, with an Edit button for the full form.

### DEC-16: Visit history
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7F)
- decision: Collapsed cards showing the date and a short preview; click to expand. Nothing is created until New Visit is clicked.

### DEC-17: Visit entry
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7F)
- decision: Complain, Treatment and Footnote stacked full width; boxes grow as you type.

### DEC-18: Past visits
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7F)
- decision: Read-only until Edit is clicked.
- open issue: tension with append-only visits (section 6), see INGEST-CONFLICTS.md

### DEC-19: New patient
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7F)
- decision: Only name and gender are required. Warn when the name or mobile number matches an existing patient, and offer to open that file or continue.

### DEC-20: Age
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7F)
- decision: Typed once; the app stores the date it was entered and shows the approximate current age.

### DEC-21: A4 print
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7F)
- decision: Clinic header and Treatment only (no Complain or Footnote), plus patient name and visit date for identification. Each unit sets its own clinic name, address and phone on a settings screen.
- open issue: storage and choice of header, see INGEST-CONFLICTS.md

### DEC-22: Not included
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7F)
- decision: No follow-up dates (handled verbally) and no open/closed case status.
