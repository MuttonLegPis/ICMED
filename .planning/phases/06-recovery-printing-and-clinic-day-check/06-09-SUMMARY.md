---
phase: 06-recovery-printing-and-clinic-day-check
plan: 09
subsystem: release
tags: [release, installer, deferred]
requires:
  - phase: 06-recovery-printing-and-clinic-day-check
    provides: "06-08: the hand checks and the decision to release"
provides:
  - "Live server with the deletion rule, and the 1.0.0-beta.1 installer (tag v1.0.0-beta.1)"
affects: [next-milestone]
key-files:
  modified: [Cargo.toml, Cargo.lock, docs/windows-checklist.md]
key-decisions:
  - "2027-01-01: the user moved the clinic day to after a new milestone, and closed Phase 6 without it"
requirements-completed: [REQ-trash-restore, REQ-local-backups, REQ-a4-print, REQ-clinic-settings]
---

# Phase 06 Plan 09: Release, clinic day deferred

**1.0.0-beta.1 is released. The clinic day was not run.**

- Task 1 done: live Worker deployed (a pull without a token answers 401), installer built, commit `574da84` tagged.
- Task 2 deferred by the user: no installation at the clinics and no full working day. Lines C1 to C11 of `docs/windows-checklist.md` stay unticked.
- Task 3 deferred with it: there is no day to prove.

Roadmap success criterion 5 of Phase 6, and the project's success metric, are therefore not shown.

## Self-Check: PASSED
