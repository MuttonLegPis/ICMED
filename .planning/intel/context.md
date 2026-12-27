# Context

No documents of type DOC were ingested. These notes hold background, scope boundaries and deferred items from the PRD.

Source for all entries: `/home/shahyash5982/icmed/icmed_phase1.md`; each topic names its section.

## Scope statement
- source: /home/shahyash5982/icmed/icmed_phase1.md (header)

> **Scope:** This brief is the whole project for the current GSD milestone. Do not read `icmed_planning.md`.

`icmed_planning.md` was not read during synthesis. Downstream agents must not read it either.

## Out of scope
- source: /home/shahyash5982/icmed/icmed_phase1.md (header)

> **Out of scope:** billing, invoices, payments, thermal printing, the mobile web portal, photos, snippets, multi-user roles.

- source: /home/shahyash5982/icmed/icmed_phase1.md (section 7F)

> **Not included:** Follow-up dates (handled verbally) and open/closed case status.

## Deferred items
- Quick Snippets / Templates: "Reusable text presets for common prescriptions or complaints", marked "Future Update — Deferred".
  - source: /home/shahyash5982/icmed/icmed_phase1.md (section 7E)
- Multi-user accounts and roles: "deferred for later scaling".
  - source: /home/shahyash5982/icmed/icmed_phase1.md (sections 7C, 9)
- Mobile-accessible website on the same database: "Confirmed future plan". Only the design-in safeguards apply now (CON-data-adapter, CON-worker-api-extensible, CON-web-safe-auth, CON-future-web-reuse).
  - source: /home/shahyash5982/icmed/icmed_phase1.md (section 9)

## Project goal
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 1)

> Build a standalone, clean-UI, offline-capable **Windows 11 desktop clinic management application**.

## Operating model
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 1)

> Local-first, distributed version-control-style architecture (similar to Git). Each clinic PC holds a full working copy of the database on local disk, operates instantaneously offline, and automatically syncs deltas with a central cloud master copy when internet is available.

## Clinic units and schedule
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 2)

> - **Vasna Unit (Large):** Peak ~250 patients/day (1 PC)
> - **Vadodara Unit (Small):** Peak ~50 patients/day (1 PC)
> - **Schedule:** Operates 5 days/week (compulsory). Low likelihood of a full week of inactivity.
> - **Budget Constraint:** **$0/month** during this working/prototype phase (not yet a realized client).

## Phase 1 deliverables as listed
- source: /home/shahyash5982/icmed/icmed_phase1.md (section 10)

> - Scaffold the Tauri v2 (Windows 11) + Vue 3 + SQLite project structure (with Vue data-adapter layer for future web reuse)
> - Write the complete SQLite / Cloudflare D1 schema (with indexes and tombstones) and Worker push/pull sync API
> - Implement the single ID + password login per unit (`vasna` / `vadodara`) for automatic visit tagging
> - Build the document-style Case File UI (Basic Info form + rich-text `Complain`, `Treatment`, `Footnote` with bold/italics/underline/bullets) and N-visit history
> - Build the file-system-style Case File browser with sorting and filtering

This list is shorter than the features described in sections 5-7; see INGEST-CONFLICTS.md.
