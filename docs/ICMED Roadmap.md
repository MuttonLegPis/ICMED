# Clinic Management System — Delivery Roadmap & Future Plans

> **Companion to:** [ICMED Masterplan.md](ICMED%20Masterplan.md)
> **Status (2027-01-01):** **Phase 1 is implemented and released as `v1.0.0-beta.1`** (initial tag `v1.0.0-beta`). **Next focus:** `v1.0.1-beta` (Quick Fixes).

---

## 1. Delivery Roadmap & Next Steps

- **Phase 1 (Released — `v1.0.0-beta.1`, 2027-01-01) — Case File System & Database:**
  - [x] Scaffolded Tauri v2 (Windows 11) + Vue 3 + Rust + SQLite project with a data-adapter layer
  - [x] Implemented full SQLite / Cloudflare D1 schema (indexes, tombstones, `server_seq` cursor) and live Worker push/pull sync API (25-row push / 100-row pull limits)
  - [x] Implemented single ID + password login per unit (`vasna` / `vadodara`) with offline local verification, server token refresh, and automatic visit tagging
  - [x] Built patient registration (duplicate warning, approximate current age, unit-prefixed codes), document-style Case File UI, rich-text `Complain`, `Treatment`, `Footnote` with auto-save, Repeat Last Treatment, and pinned previous Footnote
  - [x] Built Today's Visits home screen, sortable Case File browser, instant search, and shortcuts (`Ctrl+K`, `Ctrl+N`, `Ctrl+S`, `Ctrl+P`)
  - [x] Built cross-unit sync with header status indicator, Sync Now, and refused-record handling
  - [x] Built Trash / Restore (grouped case-file delete/restore), WAL-safe daily local backups (`backups/`, 30-day retention keeping newest 7), A4/PDF Treatment printing, and local per-PC clinic header settings
  - *Deferred follow-ups:*
    - [ ] Full two-PC clinic-day check (`docs/windows-checklist.md` C1–C11) — deferred by user on 2027-01-01 to after the next milestone
    - [ ] Home midnight-rollover check (including after PC sleep) after deployment

- **`v1.0.1-beta` (Next Focus) — Quick Fixes (`gsd-quick`):**
  1. **Default Unit Reset in Today's Visit:** Always reverts to Vasna instead of keeping the active/default unit's files open.
  2. **Missing Sync Loader:** No loading indicator during sync.
  3. **Missing Home Button:** No direct Home button; requires pressing Back repeatedly.
  4. **Sync Status Colors:** Change the offline syncing indicator color from red to orange; reserve red exclusively for failed syncs.
  5. **Search Button Placement:** Move the Search button below the New Patient button, aligned to the far right of the Vasna / Vadodara / All filter row.
  6. **Repeat Last Treatment Button UI:** Replace with an icon and hover tooltip.
  7. **Repeat Last Treatment One-Shot Bug:** Only works once when pressed after the treatment is modified.

- **`v1.1.0-beta` — UI/UX Upgrade & Sync Fixes:**
  - *ICMED Bug Log & Issues:*
    1. **Text-Only Icons:** Controls and formatting buttons (Sync Now, Settings, Trash, Bold, Underline, Italics) display text instead of icons.
    2. **Escape Key Shortcut for Back:** Bind `Esc` as the shortcut for all back actions across the application.
    3. **Slow Record Downloads & Missing Progress Bar:** Downloading records takes too long; add a progress bar displaying records downloaded / total records.
    4. **Download Progress Lost on Print Recovery Code Cancel/Close:** After downloading records, closing the app on the print recovery code screen or cancelling print closes the app and restarts the entire record download from 0.
    5. **Slow Change Syncing:** Syncing changes takes too long.
    6. **Lack of Animations:** Missing UI transitions and animations across views/controls.
    7. **Dense Text / Missing Hierarchy:** Too much text; needs clearer visual hierarchy.

- **`v1.3.0-beta` (Phase 2.1) — Billing:**
  - Invoices, payments, payment methods (`cash`, `upi`, `card`, `bank_transfer`), payment status and unit-prefixed invoice numbers (`VAD-2026-001` / `VAS-2026-001`)

- **`v1.4.0-beta` (Phase 2.2) — Thermal Printer Integration:**
  - Implement raw ESC/POS printing in Rust for the **58mm thermal printer** *(exact model TBD)*
  - Hook up receipt printing to billing *(HTML-to-printer layout optional later if custom logos/styling are needed)*

- **Phase 3 — Mobile Web Portal (Mobile Web Compatibility):**
  - Build and deploy the responsive Vue 3 web app / PWA on **Cloudflare Pages** (free tier) against the same Cloudflare Worker + D1 API—no major tech stack change needed
  - **Same Stack, Reusable UI:** Reuse Vue components, forms, rich-text editors, and types directly from the Windows app
  - **Data-Adapter Layer in Vue:** Never call Tauri `invoke(...)` directly inside Vue components; route all database operations through a thin adapter interface:
    - *Desktop (Tauri):* `DesktopSqliteAdapter` → local SQLite via Rust (`invoke`) + background sync
    - *Mobile Web:* `WebApiAdapter` → Cloudflare Worker HTTP API (`fetch`)
    - Gate desktop-only hardware features (e.g., raw ESC/POS thermal printing) behind a platform check
  - **Worker API Design:** Alongside `/sync` (push/pull delta sync), design the Cloudflare Worker so standard REST/CRUD endpoints (`/patients`, `/case-files`, `/visits`, `/invoices`, etc.) can be added cleanly over the same indexed D1 tables
  - **Web-Safe Auth from Day 1:** Verify hashed passwords server-side and issue signed session/JWT tokens over HTTPS (even with 1 login per unit) so the mobile website stays secure and multi-user accounts/roles can be added later without reworking auth
  - **Case File Photos *(Later Phase)*:** Store photos directly in Cloudflare (R2) so both the Windows app and mobile website access them without local disk syncing

- **Later / Deferred Enhancements:**
  - Quick snippets / text templates for common prescriptions & complaints
  - Case file photo attachments stored directly in Cloudflare (R2)
  - Multi-user accounts & roles (if needed beyond 1 login per unit)
