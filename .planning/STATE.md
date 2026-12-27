---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: milestone
status: planning
stopped_at: Phase 1 UI-SPEC approved
last_updated: "2026-12-27T18:01:52.226Z"
last_activity: 2026-12-27 — Project initialized and roadmap created
progress:
  total_phases: 6
  completed_phases: 0
  total_plans: 0
  completed_plans: 0
  percent: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-27)

**Core value:** The doctor can write and find visit notes instantly at either unit, online or offline, and no saved visit is lost.
**Current focus:** Phase 1: Foundation and Unit Login

## Current Position

Phase: 1 of 6 (Foundation and Unit Login)
Plan: 0 of TBD in current phase
Status: Ready to plan
Last activity: 2026-12-27 — Project initialized and roadmap created

Progress: [░░░░░░░░░░] 0%

## Performance Metrics

**Velocity:**

- Total plans completed: 0
- Average duration: -
- Total execution time: 0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| - | - | - | - |

**Recent Trend:**

- Last 5 plans: none
- Trend: -

*Updated after each plan completion*

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table. The user's seven resolutions are locked; full text is in `.planning/intel/resolutions.md`.
Recent decisions affecting current work:

- [Phase 1]: Passwords are checked on the PC; the server token is obtained separately when online
- [Phase 1]: The pull cursor is a server-assigned sequence number, not a timestamp
- [Phase 1]: No `blood_group` or `allergies` columns
- [Phase 1]: One row per visit, edited in place

### Pending Todos

None yet.

### Blockers/Concerns

No blockers. Details for each item are in the ROADMAP.md planning notes.

- [Phase 1]: Choose the rich-text format and the time zone for "today" before fixing the schema
- [Phase 1]: Settle how unit accounts are created and whether `users` syncs normally
- [Phase 1]: Cloudflare free-tier limits are unverified
- [Phase 1]: Encryption of patient data on the PC is not covered by the brief
- [Phase 2]: Patient codes must work past 999; one unit's login used on two PCs could duplicate codes
- [Phase 4]: Edits made during a push must stay pending; equal edit times need a tie-break
- [Phase 4]: No indicator state exists for being online while sync fails
- [Phase 6]: Backups must be WAL-safe; crashes and long sessions produce none
- [Milestone]: The brief says nothing about importing existing records
- [All phases]: Development is on Linux; a Windows 11 machine is needed for verification, and two PCs for the final check

## Deferred Items

Items acknowledged and carried forward from previous milestone close:

| Category | Item | Status | Deferred At |
|----------|------|--------|-------------|
| *(none)* | | | |

## Session Continuity

Last session: 2026-12-27T18:01:52.170Z
Stopped at: Phase 1 UI-SPEC approved
Resume file: .planning/phases/01-foundation-and-unit-login/01-UI-SPEC.md
