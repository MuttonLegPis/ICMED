# Constraints

SPEC-style content extracted from a document classified as PRD, so it carries PRD precedence.

Source for all entries: `/home/shahyash5982/icmed/icmed_phase1.md`; each entry names its section.

## Schema

### CON-sync-metadata
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 5)
- type: schema
- content: On every table:
  - `id`: UUIDv4, never auto-increment integers
  - `clinic_id`: `'vadodara'` or `'vasna'`
  - `updated_at`: UTC, when the edit was made; decides conflicts
  - `server_updated_at`: UTC; only the pull cursor
  - `deleted_at`: nullable timestamp, soft-delete tombstone; never hard-`DELETE` rows
  - `sync_status`: `'pending'` or `'synced'`, local only

### CON-core-schema
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 8, labelled "Draft")
- type: schema
- content:
  - `patients`: `id (UUID)`, `patient_code` (`VAD-001` / `VAS-001`), `full_name`, `phone`, `age`, `age_recorded_on`, `gender`, `address`, `blood_group`, `allergies`, `clinic_id`, `updated_at`, `server_updated_at`, `deleted_at`
  - `case_files`: `id (UUID)`, `patient_id` (unique; one case file per patient), `opened_date`, `clinic_id`, `updated_at`, `server_updated_at`, `deleted_at`
  - `visits`: `id (UUID)`, `case_file_id`, `visit_date` (auto-added), `complain` (rich text), `treatment` (rich text), `footnote` (rich text), `clinic_id` (auto-tagged from login), `updated_at`, `server_updated_at`, `deleted_at`
  - `users` (1 login per unit for now; scale later): `id (UUID)`, `username`, `password_hash`, `clinic_id` (`vasna` / `vadodara`), `updated_at`, `server_updated_at`, `deleted_at`

### CON-visits-append-only
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 6, item 2)
- type: schema
- content: Keep `visits` (clinical notes/prescriptions) append-only (new row with UUID per entry) rather than overwriting single summary fields on `case_files`.
- open: tension with editable past visits, see INGEST-CONFLICTS.md

### CON-patient-code-format
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 6, item 4)
- type: schema
- content: Prefix patient codes by unit (`VAD-001`, `VAS-001`).

### CON-rich-text-storage
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7B)
- type: schema
- content: Store rich text as lightweight sanitized HTML (or TipTap/ProseMirror JSON/HTML) in SQLite/D1 so formatting syncs cleanly as text.

## Protocol

### CON-sync-loop
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 5)
- type: protocol
- content: Every 30-60 seconds when online, plus manual Sync Now:
  1. Push: query local SQLite `WHERE sync_status = 'pending'`, `POST` the batch to the Worker, which writes to D1; mark `'synced'` on success.
  2. Pull: `GET /sync?since=<last_pulled_at>`, upsert rows into local SQLite using Last-Write-Wins.

### CON-sync-conflict-rule
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 5)
- type: protocol
- content: When the same record is edited twice, the edit with the newest `updated_at` replaces the older one, even if the older one uploads later. The Worker and the local pull both enforce this; when the Worker rejects an older push, it returns the winning row so that PC can replace its copy. No copy of the replaced text is kept. New visits are always added alongside earlier ones.

### CON-clock-handling
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 6, item 3)
- type: protocol
- content: Last-Write-Wins compares client edit times, so both PCs must keep Windows automatic time sync on. The Worker stamps `server_updated_at` on incoming pushes; it is used only as the pull cursor.

### CON-web-safe-auth
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 9)
- type: protocol
- content: Even with a single ID + password per unit, verify the hashed password server-side and issue a signed session/JWT token over HTTPS. Multi-user accounts and roles can be added later without reworking auth.
- open: tension with offline login, see INGEST-CONFLICTS.md

## API contract

### CON-data-adapter
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 9)
- type: api-contract
- content: Do not call Tauri `invoke(...)` directly inside Vue components. Route all database operations through a thin service/adapter interface:
  - Desktop: `DesktopSqliteAdapter`, local SQLite via Rust (`invoke`) plus background sync. Phase 1.
  - Mobile web: `WebApiAdapter`, Worker HTTP API (`fetch`). Future; the mobile web portal is out of scope.

### CON-worker-api-extensible
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 9)
- type: api-contract
- content: Alongside `/sync`, design the Worker so standard REST/CRUD endpoints (`/patients`, `/case-files`, `/visits`, etc.) can be added cleanly over the same indexed D1 tables. The endpoints themselves are not a Phase 1 deliverable.

## Non-functional

### CON-indexed-sync-queries
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 6, item 1)
- type: nfr
- content: Always index `updated_at` / `server_updated_at` on every synced table and query with `WHERE server_updated_at > ? ORDER BY server_updated_at ASC LIMIT 500`, to avoid full table scans burning the 5M daily read limit.
- open: this cursor can skip rows, see INGEST-CONFLICTS.md

### CON-offline-first
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 1)
- type: nfr
- content: Local-first. Each clinic PC holds a full working copy on local disk, operates instantaneously offline, and syncs deltas automatically when internet is available.

### CON-local-db-storage
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 3)
- type: nfr
- content: Single `.db` file on the PC disk with WAL mode enabled (e.g. `C:\ClinicData\clinic.db`).

### CON-local-backup-policy
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 6, item 5)
- type: nfr
- content: Auto-copy `clinic.db` to a local `backups/` folder on app close, retaining the last 30 days.

### CON-platform
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 3)
- type: nfr
- content: Windows 11 only, WebView2, small installer (~10-15 MB), low RAM.

### CON-budget
- source: /home/shahyash5982/icmed/icmed_phase1.md (sections 2, 3)
- type: nfr
- content: $0/month during the working/prototype phase; must stay within Cloudflare free quotas.

### CON-scale
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 2)
- type: nfr
- content: Vasna peak ~250 patients/day (1 PC); Vadodara peak ~50 patients/day (1 PC); combined peak ~300/day; 5 days/week.

### CON-future-web-reuse
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 9)
- type: nfr
- content: Keep components, forms, rich-text editors and types reusable by a future responsive Vue 3 web app / PWA on Cloudflare Pages. Design-in note only; the web app is out of scope.
