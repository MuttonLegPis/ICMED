# Synthesis Summary

Entry point for `gsd-roadmapper`. Mode: new. Precedence: ADR > SPEC > PRD > DOC.

## Documents
- Total: 1 (PRD: 1, ADR: 0, SPEC: 0, DOC: 0)
- source: `/home/shahyash5982/icmed/icmed_phase1.md` (PRD, medium confidence, not locked)
- Cross-reference cycles: none (no cross-references)
- `icmed_planning.md` is excluded by the brief. It was not read and must not be used.

## Decisions
- ADR-locked: 0
- Recorded: 22 (DEC-01 to DEC-22): 5 "Finalized" stack choices, 14 "Confirmed" UI choices, 3 otherwise stated
- Treat the "Finalized" and "Confirmed" choices as the user's stated choices, even though they are not ADR-locked.

## Requirements: 25
- Foundation: REQ-project-scaffold, REQ-schema-and-sync-api, REQ-offline-operation, REQ-unit-login
- Patients and case files: REQ-patient-registration, REQ-duplicate-patient-warning, REQ-patient-age, REQ-patient-codes, REQ-case-file-page
- Visits: REQ-visit-entry, REQ-visit-history, REQ-rich-text, REQ-auto-save, REQ-repeat-last-treatment, REQ-pinned-footnote
- Navigation: REQ-home-todays-visits, REQ-case-file-browser, REQ-instant-search, REQ-keyboard-shortcuts
- Recovery and output: REQ-trash-restore, REQ-local-backups, REQ-a4-print, REQ-clinic-settings
- Sync: REQ-cross-unit-sync, REQ-sync-status

## Constraints: 19
- schema: 5
- protocol: 4
- api-contract: 2
- nfr: 8

## Context topics: 7
Scope statement, out of scope, deferred items, project goal, operating model, clinic units and schedule, Phase 1 deliverables as listed.

## Scope boundaries
- Out of scope: billing, invoices, payments, thermal printing, the mobile web portal, photos, snippets, multi-user roles.
- Not included: follow-up dates, open/closed case status.
- Deferred: snippets/templates, multi-user accounts and roles, mobile website. Only the section 9 design-in safeguards apply now.

## Conflicts
- Blockers: 0
- Warnings: 7, all contradictions or gaps within the brief that need a user decision; none are competing variants between PRDs
- Info: 11

The warnings are not resolved in the intel files. Affected entries carry an "open" line. Topics: offline login, append-only versus editable visits, pull cursor, delete/restore rules, meaning of "unit", clinic header settings, blood group and allergies.

The brief states no success metric.

## Files
- Conflicts: `/home/shahyash5982/icmed/.planning/INGEST-CONFLICTS.md`
- Decisions: `/home/shahyash5982/icmed/.planning/intel/decisions.md`
- Requirements: `/home/shahyash5982/icmed/.planning/intel/requirements.md`
- Constraints: `/home/shahyash5982/icmed/.planning/intel/constraints.md`
- Context: `/home/shahyash5982/icmed/.planning/intel/context.md`
