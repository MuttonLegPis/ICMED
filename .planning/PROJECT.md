# icmed (Clinic Management System)

## What This Is

A standalone, clean-UI, offline-capable Windows 11 desktop app for managing clinic case files. The doctor uses it at two units, Vasna and Vadodara, to register patients and write visit notes (Complain, Treatment, Footnote) during the visit. Each unit's PC holds a full working copy of the database and syncs changes through a cloud master when internet is available.

## Core Value

The doctor can write and find visit notes instantly at either unit, online or offline, and no saved visit is lost.

## Current State

v1.0 MVP shipped on 2027-01-01 as app version 1.0.0-beta.1. The server is live; the installer has not yet been installed at the clinics.

## Next Milestone Goals

Not yet defined (`/gsd-new-milestone`). The clinic day follows the next milestone.

## Success Metric

Both units can run a full working day on the app, including offline, with every visit saved and synced to the other PC.

*Chosen by the user on 2026-12-27. The brief states no success metric.* Not yet proven: the user deferred the clinic day on 2027-01-01.

## Terminology: Two Uses of "Phase"

- **The brief's "Phase 1"** (`icmed_phase1.md`) is this entire milestone.
- **Roadmap Phases 1 to 6** (`.planning/ROADMAP.md`) are the steps that deliver it.

In `.planning/` files, "Phase N" means a roadmap phase unless it says "the brief's Phase 1".

## Requirements

### Validated

- ✓ Tauri v2 + Vue 3 + SQLite project with a data-adapter layer — Phase 1
- ✓ Full local and D1 schema, with a Worker push/pull sync API — Phase 1
- ✓ One login per unit, usable offline — Phase 1 (tagging new visits with the unit is completed in Phase 3)
- ✓ Patient registration with duplicate warning, approximate current age and unit-prefixed codes — Phase 2
- ✓ Document-style case file page, one per patient — Phase 2 (visits are added in Phase 3)
- ✓ Visit notes with rich-text Complain, Treatment and Footnote, auto-save, visit history, tagged with the unit — Phase 3 (formatting across sync is Phase 4)
- ✓ Repeat Last Treatment and pinned previous Footnote — Phase 3
- ✓ Today's Visits home screen, case file browser, instant search and keyboard shortcuts — Phase 5 (midnight rollover still to be checked after deployment)

- ✓ Automatic cross-unit sync, with a status indicator and Sync Now — v1.0
- ✓ Trash and restore, and automatic local backups — v1.0
- ✓ A4 print or PDF of Treatment under the clinic header, with a settings screen — v1.0

### Active

- [ ] The full clinic day at both units (`.planning/todos/pending/2027-01-01-run-the-clinic-day.md`)

### Out of Scope

Excluded by the brief:

- Billing, invoices and payments: outside this milestone
- Thermal printing: outside this milestone; output is A4 or PDF only
- Mobile web portal: confirmed future plan; only its design-in safeguards apply now
- Photos: outside this milestone
- Snippets and templates: deferred to a future update
- Multi-user accounts and roles: deferred for later scaling; there is one login per unit
- Follow-up dates: handled verbally
- Open/closed case status: not wanted

Excluded by the user's resolutions:

- Blood group and allergies: dropped from the schema and absent from the form
- History of old visit text: visits are edited in place
- Syncing clinic settings: they are stored on each PC

## Context

**Sources**
- `icmed_phase1.md` (the brief) is the only source document. It is a PRD; no ADRs exist.
- `.planning/intel/resolutions.md` holds the user's resolutions. They override the brief and the other intel files wherever they differ.
- Do not read `icmed_planning.md`; the brief excludes it.

**Units and scale**
- Vasna: peak about 250 patients/day, 1 PC. Vadodara: peak about 50 patients/day, 1 PC. Combined peak: about 300/day, 5 days/week.
- One PC per unit, now and for the foreseeable future.
- Both units share one pool of case files. `clinic_id` records where an entry was created and powers filtering; it does not restrict access.

**User**
- The doctor alone, writing notes during the visit. Favour fast note-taking and few clicks.

**Future web app**
- A mobile-accessible website on the same database is planned. Keep components, forms, rich-text editors and types reusable by a Vue 3 web app on Cloudflare Pages.

**Development environment**
- Development happens on Windows 11 (Phase 1, D-19); the target is Windows 11 only. Installer, WebView2 behaviour, printing, file paths and on-close backups need checking on a Windows 11 machine.

## Constraints

- **Platform**: Windows 11 only, Tauri v2 with WebView2, small installer (about 10-15 MB), low RAM. Chosen in the brief.
- **Budget**: $0/month during the prototype phase. The app must stay within Cloudflare free quotas; the limits quoted in the brief have not been verified.
- **Offline-first**: Records are read and written locally with no internet. Internet is needed only for first-time setup and for syncing.
- **Local storage**: One SQLite `.db` file on the PC disk (e.g. `C:\ClinicData\clinic.db`) with WAL mode enabled.
- **Data adapter**: Vue components never call Tauri `invoke(...)` directly. Database operations go through an adapter interface (`DesktopSqliteAdapter` now, `WebApiAdapter` later).
- **Worker API**: REST endpoints (`/patients`, `/case-files`, `/visits`) must be easy to add later over the same indexed tables. They are not built in this milestone.
- **Sync metadata**: Synced rows carry a UUIDv4 `id`, `clinic_id`, `updated_at` (UTC), a server-assigned sequence number and `deleted_at`. `sync_status` is local only.
- **Sync queries**: The pull cursor column is indexed and pulls are limited to 500 rows (lowered to 100 in Phase 1 for the CPU limit), to avoid full table scans on the D1 free tier.
- **No hard deletes**: Deletion sets `deleted_at`; rows are never removed.
- **Clocks**: Conflicts are decided by client edit time, so both PCs must keep Windows automatic time sync on.
- **Security**: The server also verifies the hashed password and issues a signed token over HTTPS, so the future website does not need new auth.

## Key Decisions

### Locked: user resolutions (2026-12-27)

Full text: `.planning/intel/resolutions.md`.

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Password is checked on the PC against a locally stored hash; the server token is obtained separately when online; internet is needed only for first-time setup | Login must work during an outage | — Pending |
| One row per visit, edited in place, with no history of old text; "append-only" means a new visit never overwrites an earlier one | Settles the brief's append-only wording against editable, auto-saved visits | — Pending |
| Pull cursor is a server-assigned, always-increasing sequence number, indexed, 500-row limit; the next cursor comes from the rows received, never the PC's clock | A timestamp cursor can skip rows | — Pending |
| Deleting a case file trashes its patient, case file and visits as a group; restoring brings back that group but not visits trashed separately earlier | The brief left this undefined, and each patient has exactly one case file | — Pending |
| All Case Files uses the registering unit for its column and filter; Today's Visits uses each visit's own unit | "Unit" was ambiguous for patients seen at both units | — Pending |
| Prints use the logged-in unit's header, even for visits made at the other unit; clinic settings are stored on each PC and do not sync | The brief had no storage for settings and did not say which header applies | — Pending |
| Blood group and allergies are dropped from the schema and the form | They were in the schema draft but never on the form | — Pending |

### Decided in the brief

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Tauri v2, Windows 11 only (section 3, "Finalized") | Small installer, low RAM | — Pending |
| Vue 3 frontend (section 3, "Finalized") | Reactive case-file timelines; reusable for the future website | — Pending |
| Rust for disk I/O, SQLite and background sync (section 3, "Finalized") | Tauri core | — Pending |
| SQLite with WAL, single file on disk (section 3, "Finalized") | Local-first operation | — Pending |
| Cloudflare Workers + D1 free tier (section 3, "Finalized") | Brief: no inactivity pause, 7-day Time Travel backups, fits the free quotas | — Pending |
| Own push/pull sync of row changes; never sync raw `.db` files (section 5) | Raw file sync risks overwrites and corruption | — Pending |
| Last-Write-Wins on `updated_at`, enforced by the Worker and the local pull; no copy of replaced text (section 5) | Simple rule for the rare case of one record edited twice | — Pending |
| Shared record pool, one PC per unit (section 2) | Either unit can open any patient | — Pending |
| Clean clinical look: white background, teal accent, light borders, medium text, English (section 7F, "Confirmed") | User's choice | — Pending |
| Full-screen pages with a clear Back action (section 7F, "Confirmed") | User's choice | — Pending |
| Login asked each time the app opens, lasting until it closes (section 7F, "Confirmed") | User's choice | — Pending |
| Home is Today's Visits, with Search and New Patient at the top (section 7F, "Confirmed") | User's choice | — Pending |
| Browser columns are name, code, last visit date and unit; mobile number is searchable but not a column (section 7F, "Confirmed") | User's choice; takes priority over the section 7D examples | — Pending |
| One case file per patient, with a slim Basic Info bar that stays visible (section 7F, "Confirmed") | Fewer clicks | — Pending |
| Visits are collapsed cards, read-only until Edit; nothing is created until New Visit (section 7F, "Confirmed") | Prevents accidental changes and empty visits | — Pending |
| Complain, Treatment and Footnote stacked full width, growing as you type (section 7F, "Confirmed") | Fast note-taking | — Pending |
| Only name and gender are required; warn on a matching name or mobile number (section 7F, "Confirmed") | Fast registration | — Pending |
| Age is typed once and shown as an approximate current age (section 7F, "Confirmed") | User's choice | — Pending |
| Prints contain the clinic header, Treatment, patient name and visit date only (section 7F, "Confirmed") | Complain and Footnote are not printed | — Pending |

### Added in Phase 1

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| No minimum password length; the 10-try, 15-minute lockout stays | User's choice (accepted risk R-09) | Shipped |
| No database or backup encryption (D-09) | Anyone who can copy the files can read patient records; accepted | Shipped |
| Push limited to 25 rows and pull to 100 | Free-plan 10 ms CPU limit; the Phase 4 client must send at most 25 | Verified on staging |

### Added in Phase 2

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Keep mobile normalization as is (review finding CR-01) | User accepted it at UAT on 2026-12-29: text such as a note after 10 digits is dropped | Shipped |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? Move to Out of Scope with reason
2. Requirements validated? Move to Validated with phase reference
3. New requirements emerged? Add to Active
4. Decisions to log? Add to Key Decisions
5. "What This Is" still accurate? Update if drifted

**After each milestone** (via `/gsd:complete-milestone`):
1. Full review of all sections
2. Core Value check: still the right priority?
3. Audit Out of Scope: reasons still valid?
4. Update Context with current state

---
*Last updated: 2027-01-01 after the v1.0 milestone*
