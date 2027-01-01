# Clinic Management System — Delivery Roadmap & Future Plans

> **Companion to:** [ICMED Masterplan.md](ICMED%20Masterplan.md)
> **Status (2027-01-01):** **Phase 1 is implemented and released as `v1.0.0-beta.1`** (initial tag `v1.0.0-beta`). `v1.0.1-beta` (Quick Fixes) released 2027-01-01. **Next focus:** `v1.1.0-beta` (UI Upgrade).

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

- **`v1.0.1-beta` (Released 2027-01-01) — Quick Fixes (`gsd-quick`):**
  1. **Default Unit Reset in Today's Visit:** Always reverts to Vasna instead of keeping the active/default unit's files open.
  2. **Missing Sync Loader:** No loading indicator during sync.
  3. **Missing Home Button:** No direct Home button; requires pressing Back repeatedly.
  4. **Sync Status Colors:** Change the offline syncing indicator color from red to orange; reserve red exclusively for failed syncs.
  5. **Search Button Placement:** Move the Search button below the New Patient button, aligned to the far right of the Vasna / Vadodara / All filter row.
  6. **Repeat Last Treatment Button UI:** Replace with an icon and hover tooltip.
  7. **Repeat Last Treatment One-Shot Bug:** Only works once when pressed after the treatment is modified.

- **`v1.1.0-beta` — UI Upgrade (Visual Design, Theme & Polish):**
  - *Color Palette & Theme System:*
    - **Base Palette:** Space Indigo (`#2B2D42`), Light Sea Green (`#00A6A6`, with accessible darker twin `#007A7A` for buttons/links), Porcelain (`#FFFFFC`), and Amethyst Smoke (`#947EB0`).
    - **Light Mode:** Canvas `#F2F4F7` · Cards/dialogs `#FFFFFC` · Primary text `#2B2D42` · Primary accent (buttons/links) `#007A7A` · Decorative accent/icons `#00A6A6` · Secondary unit badge (Vadodara) `#F2EEF7` bg / `#5A4673` text.
    - **Dark Mode / Soft-Contrast Theme:** Theme toggle for dim rooms and long clinic hours — Canvas `#1F2131` · Cards/dialogs `#2B2D42` · Primary text `#F4F5F7` · Primary accent & icons `#00A6A6` · Secondary unit badge (Vadodara) `#947EB0` tint / `#E5DCF0` text.
    - **Text Size Toggle:** Normal / Large option stored per PC in Settings.
  - *Color, Depth & Surfaces:*
    - **Soft Tinted App Canvas & Elevated Porcelain Cards:** Use a soft cool-gray canvas (`#F2F4F7`) with crisp Porcelain cards (`#FFFFFC`), `1px` borders, and subtle shadows.
    - **Elevation & Backdrop Polish:** Subtle shadow beneath sticky `AppHeader` / `patient-bar`, plus soft drop shadow and light backdrop blur on `AppDialog`.
    - **Complete Button States:** Add hover, active, and subtle press feedback for `.secondary`, `.destructive`, and `.link` in `AppButton.vue`.
    - **Severity-Styled `NoticeBanner`:** Distinct Warning (amber), Error (red), and Info (teal) variants with left accent stripe and matching icon.
  - *Typography & Visual Hierarchy:*
    - **Distinct Heading Scale & Reduced Text Density:** Fix dense text / missing hierarchy with clear separation between `h1` (`24–26px`), `h2` (`16–18px`), `h3` (`14–15px`), and muted field labels (`12px`).
    - **Patient Code Pill Badge:** Compact tinted pill badge with `tabular-nums` for `PatientCode` (`VAS-0012`).
    - **Tabular Numbers:** Apply `font-variant-numeric: tabular-nums` to table times, dates, ages, and summary counts.
  - *Icons, Chrome & Brand Identity:*
    - **SVG Icons & Cleaner Header Spacing:** Replace text-only controls and formatting buttons (Sync Now, Settings, Trash, Bold, Underline, Italics, Search, Print, Edit) with crisp minimal SVG icons in `AppHeader`, `VisitCard`, and `VisitEditor`.
    - **Brand Mark & Unit Pill in `AppHeader`:** Minimal `icmed` mark alongside a pill-styled unit indicator.
    - **Modern Pill-Style `SegmentedControl` & Tabs:** Soft inset track with white elevated active pill for `Vasna / Vadodara / All`, and bolder Home tabs with a rounded bottom underline.
    - **Custom Scrollbar & Soft Focus Ring:** Slim WebView2 scrollbars matched to `--color-border`, plus a soft outer focus glow on inputs and note boxes.
    - **Polished Login & Setup Screens (`AuthCard.vue`):** Elevated centered card, subtle background tint/gradient, `icmed` mark, and cleaner vertical spacing.
  - *Tables, Cards & Motion:*
    - **Sticky Table Header & Row Polish:** Keep column headers stuck below `AppHeader`, add comfortable row padding, and give the unit column a soft pill badge in `PatientTable.vue`.
    - **Cleaner, More Scannable Visit Cards:** Subtle color-coded unit badge (Vasna in teal `#007A7A`/`#00A6A6` vs. Vadodara in amethyst `#F2EEF7` bg / `#5A4673` text) and clearer visual separation between Complain, Treatment, and Footnote.
    - **Active / Editing Card Highlight:** Highlight the expanded/edited `VisitCard` / `VisitEditor` with an elevated shadow, soft tinted header band, and subtle full-card ring/outline (no left border stripe).
    - **Editor Toolbar Active States:** Soft teal fill and border for active Bold/Italic/Underline/List buttons, plus a divider before list/clear buttons.
    - **Redesigned `EmptyState`:** Minimal line icon, tighter typography, and optional primary action button.
    - **UI Transitions, Micro-Interactions & Skeleton Loaders:** Add missing view/control transitions, row skeletons during loads, and smoother card expand/collapse animations.

- **`v1.2.0-beta` — UX Upgrade & Sync Fixes (Workflows, Shortcuts & Performance):**
  - *Sync & Record Download Fixes:*
    - **Slow Record Downloads & Missing Progress Bar:** Optimize bulk record downloads and add a progress bar displaying records downloaded / total records.
    - **Download Progress Lost on Print Recovery Code Cancel/Close:** Persist downloaded records so cancelling print or closing the app on the print recovery code screen does not close/reset progress or restart the download from 0.
    - **Slow Change Syncing:** Speed up incremental change syncing.
  - *Editor & Note-Taking:*
    - **Medicine Name Templates & `Tab` Autocomplete:** Store a list of medicine names beforehand; prompt matching names while typing in `VisitEditor` and autocomplete on `Tab` (e.g. `para` + `Tab` → `paracetamol`).
    - **More Formatting & Editor Comfort:** Keyboard shortcut hints on toolbar buttons (`Ctrl+B`, `Ctrl+I`, `Ctrl+U`), numbered list option, and a Clear formatting button.
  - *Case File & Navigation:*
    - **Escape Key Shortcut for Back:** Bind `Esc` as the shortcut for all back actions across the application.
    - **Edit Patient Inline / Slide-Over:** Open Edit patient in a compact modal/drawer instead of navigating away from the case file.
    - **Shortcut Legend in Header:** Small `?` icon in `AppHeader` showing all shortcuts (`Ctrl+K`, `Ctrl+N`, `Ctrl+S`, `Ctrl+P`, `Esc`).
  - *Home Screen & Search:*
    - **Today's Summary Strip:** Slim count line above `Today's visits` (total visits, Vasna/Vadodara split, new patients).
    - **Date Switcher on Today's Visits:** Step back to Yesterday or pick any past date directly from Home.
    - **Home Keyboard Navigation & Create from Failed Search:** `↑`/`↓` + `Enter` to open rows in Home; pre-fill name/mobile in New patient when search finds no match.
    - **Search Dialog Enhancements:** Recent patients list when input is empty, plus age, gender, and mobile match preview on each result.
    - **Inline Search Filter on All Case Files:** Quick filter box directly above the table.
  - *Printing, Trash & Settings:*
    - **Live A4 Print Preview in Settings:** Scaled miniature clinic-header preview as you type, plus optional Complain printing and prescription font size.
    - **Search/Filter on Trash:** Search box (and "days remaining" indicator) in `TrashView`.
    - **Manual "Back up now" in Settings:** Show backup folder path, last backup timestamp, and an on-demand backup button.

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
