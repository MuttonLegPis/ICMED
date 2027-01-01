---
phase: 06-recovery-printing-and-clinic-day-check
plan: 08
subsystem: testing
tags: [staging, manual-checks, release-decision]
requires:
  - phase: 06-recovery-printing-and-clinic-day-check
    provides: "06-07: the checklist and the two-window smoke test"
provides:
  - "Staging server and staging build tested by hand on two PCs and on paper"
  - "Decision: release 1.0.0-beta.1"
affects: [06-09]
key-files:
  modified: [docs/windows-checklist.md, docs/recheck.md, crates/core/src/sync_tests.rs]
key-decisions:
  - "The user chose release on 2027-01-01, which also approves updating the live server"
requirements-completed: [REQ-trash-restore, REQ-local-backups, REQ-a4-print, REQ-clinic-settings]
---

# Phase 06 Plan 08: Hand checks and release decision

**Both rounds of hand checks passed and the user chose to release 1.0.0-beta.1.**

- The checks S, A, T, P, B and K were reported "all as expected" on 2026-12-31 (`docs/windows-checklist.md`).
- The recheck R1 to R4 on the build from `4bcc265` was reported "all as expected" on 2027-01-01 (`docs/recheck.md`).
- Fix found before release: a backup status test used 2027-01-01 as a future date and failed on that day (`d65bf01`).

## Self-Check: PASSED
