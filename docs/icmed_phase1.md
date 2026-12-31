# Clinic Management System — Phase 1 Brief (Case File System & Database)

**Scope:** This brief is the whole project for the current GSD milestone. Do not read `icmed_planning.md`.
**Out of scope:** billing, invoices, payments, thermal printing, the mobile web portal, photos, snippets, multi-user roles.

---

## 1. Project Overview
- **Goal:** Build a standalone, clean-UI, offline-capable **Windows 11 desktop clinic management application**.
- **Core Features:**
  - Patient records, disease/medical history, and visit dates
  - Patient-centric **case files** (document-style record with N visits; each visit has its own `Complain`, `Treatment`, and `Footnote`)
  - Simple login / unit-identity system (auto-tags each visit to `vasna` or `vadodara`)
  - File-system-style case file browser with sorting and filtering
- **Operating Model:** Local-first, distributed version-control-style architecture (similar to Git). Each clinic PC holds a full working copy of the database on local disk, operates instantaneously offline, and automatically syncs deltas with a central cloud master copy when internet is available.

---

## 2. Clinic Units & Scale
- **Vasna Unit (Large):** Peak ~250 patients/day (1 PC)
- **Vadodara Unit (Small):** Peak ~50 patients/day (1 PC)
- **PC Setup:** One PC per unit, now and for the foreseeable future.
- **Record Access:** Both units share one common pool of case files; each unit can access all records. `clinic_id` records where an entry was created and powers filtering; it does not restrict access.
- **Combined Peak:** ~300 patients/day
- **Schedule:** Operates 5 days/week (compulsory). Low likelihood of a full week of inactivity.
- **Budget Constraint:** **$0/month** during this working/prototype phase (not yet a realized client).

---

## 3. Finalized Tech Stack
- **Desktop Wrapper:** **Tauri v2** (**Windows 11 only**; uses WebView2; small installer ~10–15 MB, low RAM)
- **Frontend (UI):** **Vue 3** (reactive case-file timelines)
- **Backend (Local OS & Hardware):** **Rust** (Tauri core for local disk I/O, SQLite, background sync)
- **Local Database (DBMS):** **SQLite** (single `.db` file stored directly in the app/data folder on PC disk, e.g., `C:\ClinicData\clinic.db`, with WAL mode enabled)
- **Online Cloud Master & Sync:** **Cloudflare Workers + Cloudflare D1** (SQLite-compatible free tier)
  - *Why Cloudflare over Supabase Free:* No 7-day inactivity pause, includes 7-day Time Travel backups on the free tier, and easily fits 300 patients/day within free quotas.

---

## 5. Multi-Unit Sync Design (DIY Push/Pull on Cloudflare D1)
- **Do NOT** sync raw `.db` files via Google Drive/OneDrive (risks overwrites and corrupted copies).
- **Sync Metadata on Every Table:**
  - `id` — **UUIDv4** (never auto-increment integers, to prevent offline ID collisions between clinics)
  - `clinic_id` — `'vadodara'` or `'vasna'`
  - `updated_at` / `server_updated_at` — UTC timestamps: `updated_at` (when the edit was made) decides conflicts; `server_updated_at` is only the pull cursor
  - `deleted_at` — nullable timestamp (soft-delete **tombstone**; never hard-`DELETE` rows)
  - `sync_status` — `'pending'` or `'synced'` (local only)
- **Sync Loop:** Every 30–60 seconds when online (plus a manual **Sync Now** button):
  1. **Push:** Query local SQLite `WHERE sync_status = 'pending'`, `POST` batch to Cloudflare Worker → D1, mark `'synced'` on success.
  2. **Pull:** Request `GET /sync?since=<last_pulled_at>`, upsert rows into local SQLite using Last-Write-Wins.
- **Conflict Rule:** When the same record is edited twice, the edit with the newest `updated_at` replaces the older one, even if the older one uploads later. The Worker and the local pull both enforce this; when the Worker rejects an older push, it returns the winning row so that PC can replace its copy. No copy of the replaced text is kept. New visits are always added alongside earlier ones.
- **Header Sync Indicator:**
  - Green: *Synced · X mins ago*
  - Yellow: *Syncing N changes...*
  - Red: *Offline — Saving locally*

---

## 6. Key Pitfalls & Safeguards to Implement
1. **Unindexed Sync Queries (#1 Free-Tier Killer):** Always index `updated_at` / `server_updated_at` on every synced table and query with `WHERE server_updated_at > ? ORDER BY server_updated_at ASC LIMIT 500` to avoid full table scans burning the 5M daily read limit.
2. **Cross-Unit Collisions (shared records):** Keep `visits` (clinical notes/prescriptions) **append-only** (new row with UUID per entry) rather than overwriting single summary fields on `case_files`.
3. **Windows Clock Skew:** Last-Write-Wins compares client edit times (`updated_at`), so both PCs must keep Windows automatic time sync on. Have the **Cloudflare Worker** stamp `server_updated_at` on incoming pushes and use that only as the pull cursor.
4. **Patient Codes:** Prefix by unit (`VAD-001`, `VAS-001`).
5. **Local Backups:** Auto-copy `clinic.db` to a local `backups/` folder on app close (retaining the last 30 days).

---

## 7. Case File & Visit Design (Core UX)
Each patient has a document-style **case file** stored in the database, with **N visits** attached to it.

### A. Case File Sections
- **Basic Info (Structured Form):**
  - Name
  - Age
  - Gender
  - Address
  - Mobile No.
  - Date of Visit *(auto-added per visit)*
  - Unit / Branch *(auto-assigned via login)*
- **Complain (Rich Text Box):** Free-text entry covering complaint description, past history, and known past medical cases/conditions.
- **Treatment (Rich Text Box):** Free-text entry for medications given, duration, and dosage/instructions.
- **Footnote (Rich Text Box):** Free-text entry for special notes and reminders to keep in mind for the next follow-up.

### B. Rich Text Formatting
- The three narrative sections (**Complain**, **Treatment**, **Footnote**) use lightweight editable rich-text boxes supporting:
  - *Italics*, <u>underline</u>, **bold**, and bullet lists (plus free-text editing).
- Stored as lightweight sanitized HTML (or TipTap/ProseMirror JSON/HTML) in SQLite/D1 so formatting syncs cleanly as text.

### C. Visits & Auto-Branching by Login
- Every patient can have **N visits** under their case file.
- Each new visit creates a fresh set of **Complain**, **Treatment**, and **Footnote** entries (preserving full visit history).
- **Simple Login / Unit Identity:** A minimal single ID + password login per unit (currently **1 login for Vasna** and **1 login for Vadodara**; multi-user accounts and roles deferred for later scaling). This automatically tags/branches every new visit with the right `clinic_id` without manual selection.

### D. Case File Browser (Navigation, Sorting & Filtering)
- A file-system-style browser to quickly navigate through patient case files and their visit histories.
- Includes **sorting and filtering** options (e.g., by patient name, mobile no., visit date, unit/branch).
- **Quick Filter Views:** One-click tabs for **Today's Visits**, **All Case Files**, and a **Unit filter** (`Vasna` / `Vadodara` / `All`).

### E. Quality-of-Life Features (Phase 1)
- **Instant Search & Keyboard Shortcuts:** Fast search by phone number, patient name, or patient code (`VAS-001`/`VAD-001`), plus shortcuts (`Ctrl+K` search, `Ctrl+N` new case/visit, `Ctrl+S` save).
- **Auto-Save:** Debounced auto-save as you type (every 1–2s) so accidental closes or power cuts never lose notes.
- **1-Click "Repeat Last Treatment":** Copy the previous visit's `Treatment` into a new follow-up visit and tweak only what changed.
- **Pinned Previous Footnote:** When creating a new visit for a returning patient, prominently display the **last visit's `Footnote`** at the top as a reminder banner.
- **Trash / Restore (Soft-Delete Recovery):** Simple Trash view powered by `deleted_at` tombstones to restore accidentally deleted visits or case files.
- **Export / Print Case Summary (A4/PDF):** Clean A4/PDF export or print of the Treatment from a visit or full case file, under the unit's clinic header, for patient prescription/referral copies.
- **Sync Status & Manual Trigger:** Header indicator (*Synced*, *Syncing N changes*, *Offline — saving locally*) with a manual **Sync Now** button.
- *(Future Update — Deferred)* **Quick Snippets / Templates:** Reusable text presets for common prescriptions or complaints.

### F. UI Decisions (Confirmed)
- **Main user:** The doctor alone, writing notes during the visit. Favour fast note-taking and few clicks.
- **Look:** Clean and clinical: white background, teal accent, light borders, medium (standard Windows) text size. Menus and notes in English.
- **Layout:** Full-screen pages. Opening a case file replaces the list; a clear Back action returns to it.
- **Login:** Asked each time the app opens; stays logged in until it closes.
- **Home screen:** Today's Visits, showing the logged-in unit by default, with a filter for the other unit or both. Search and New Patient at the top.
- **Case file browser:** Sortable table with patient name, patient code, last visit date and unit. Mobile number is searchable but not a column.
- **Case file page:** One case file per patient, so opening a patient goes straight to it. Basic info is a slim bar that stays visible while scrolling, with an Edit button for the full form.
- **Visit history:** Collapsed cards showing the date and a short preview; click to expand. Nothing is created until **New Visit** is clicked.
- **Visit entry:** Complain, Treatment and Footnote stacked full width; boxes grow as you type.
- **Past visits:** Read-only until **Edit** is clicked.
- **New patient:** Only name and gender are required. Warn when the name or mobile number matches an existing patient, and offer to open that file or continue.
- **Age:** Typed once; the app stores the date it was entered and shows the approximate current age.
- **A4 print:** Clinic header and Treatment only (no Complain or Footnote), plus patient name and visit date for identification. Each unit sets its own clinic name, address and phone on a settings screen.
- **Not included:** Follow-up dates (handled verbally) and open/closed case status.

---

## 8. Core Database Schema Draft
- **`patients`**: `id (UUID)`, `patient_code` (`VAD-001` / `VAS-001`), `full_name`, `phone`, `age`, `age_recorded_on`, `gender`, `address`, `blood_group`, `allergies`, `clinic_id`, `updated_at`, `server_updated_at`, `deleted_at`
- **`case_files`**: `id (UUID)`, `patient_id` (unique; one case file per patient), `opened_date`, `clinic_id`, `updated_at`, `server_updated_at`, `deleted_at`
- **`visits`**: `id (UUID)`, `case_file_id`, `visit_date` (auto-added), `complain` (rich text), `treatment` (rich text), `footnote` (rich text), `clinic_id` (auto-tagged from login), `updated_at`, `server_updated_at`, `deleted_at`
- **`users`** *(1 login per unit for now; scale later)*: `id (UUID)`, `username`, `password_hash`, `clinic_id` (`vasna` / `vadodara`), `updated_at`, `server_updated_at`, `deleted_at`

---

## 9. Future Mobile Web Compatibility (Design-In Notes)
*(Confirmed future plan: build a mobile-accessible website using the same database. No major tech stack change is needed—Vue 3 + Cloudflare Workers + D1 already supports both—as long as these safeguards are kept in mind from day 1.)*

- **Same Stack, Reusable UI:** Deploy the future responsive Vue 3 web app / PWA on **Cloudflare Pages** (free tier), reusing components, forms, rich-text editors, and types directly from the Windows app.
- **Data-Adapter Layer in Vue:** Do **not** call Tauri `invoke(...)` directly inside Vue components. Route all database operations through a thin service/adapter interface:
  - *Desktop (Tauri):* `DesktopSqliteAdapter` → local SQLite via Rust (`invoke`) + background sync.
  - *Mobile Web:* `WebApiAdapter` → Cloudflare Worker HTTP API (`fetch`).
- **Worker API Design:** Alongside `/sync` (push/pull delta sync), design the Cloudflare Worker so standard REST/CRUD endpoints (`/patients`, `/case-files`, `/visits`, etc.) can be added cleanly over the same indexed D1 tables.
- **Web-Safe Auth from Day 1:** Even with a single ID + password per unit, verify the hashed password server-side and issue a signed session/JWT token over HTTPS so the future mobile website stays secure. Multi-user accounts and roles can be added later without reworking auth.

---

## 10. Phase 1 Deliverables
- **Phase 1 (Current Focus) — Case File System & Database:**
  - Scaffold the Tauri v2 (Windows 11) + Vue 3 + SQLite project structure (with Vue data-adapter layer for future web reuse)
  - Write the complete SQLite / Cloudflare D1 schema (with indexes and tombstones) and Worker push/pull sync API
  - Implement the single ID + password login per unit (`vasna` / `vadodara`) for automatic visit tagging
  - Build the document-style Case File UI (Basic Info form + rich-text `Complain`, `Treatment`, `Footnote` with bold/italics/underline/bullets) and N-visit history
  - Build the file-system-style Case File browser with sorting and filtering
