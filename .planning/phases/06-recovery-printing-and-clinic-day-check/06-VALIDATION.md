---
phase: "6"
slug: "recovery-printing-and-clinic-day-check"
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-31"
---

# Phase 6 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Seeded from 06-RESEARCH.md "Validation Architecture"; brought in line with rulings D-16 to D-21 and filled per task on 2026-12-31, when the plans were written and revised.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | cargo test (core), Vitest + jsdom (Vue), Worker Vitest, `node --test` (scripts) |
| **Config file** | `vitest.config.ts`, `worker/vitest.config.ts` |
| **Quick run command** | `cargo test -p icmed-core --lib <module>` or `npx vitest run <file>` |
| **Full suite command** | `npm run verify` |
| **Two PCs and the real Worker** | `node scripts/core-integration.mjs` |
| **Real window** | `npm run app:build && node scripts/app-smoke.mjs` (minutes; opens windows) |
| **Estimated runtime** | not measured |

Every cargo command starts with `source scripts/dev-env.sh &&`.

---

## Sampling Rate

- **After every task commit:** the quick command for the touched module
- **After every plan wave:** `npm run verify`
- **Before `/gsd-verify-work`:** `npm run verify`, `node scripts/core-integration.mjs`, `node scripts/app-smoke.mjs`, then the Windows checklist
- **Max feedback latency:** not measured

---

## Phase Requirements to Test Map

| Requirement | Behavior | Test Type | Automated Command | File Exists | Status |
|-------------|----------|-----------|-------------------|-------------|--------|
| REQ-trash-restore | group delete and restore; earlier-trashed visit stays; list order; locked app refused | unit | `cargo test -p icmed-core --lib trash::` | ❌ W0 | ⬜ pending |
| REQ-trash-restore | D-16: a delete beats an unaware edit in both push orders, with the newest text kept inside, also text typed before the delete; a restore holds against typing into the trashed copy | Worker | `npm --prefix worker test` | ✅ extend `worker/test/sync.test.ts` | ⬜ pending |
| REQ-trash-restore | a pulled row undoes neither a pending delete nor a pending restore; saves of visit and patient go into a trashed record | unit | `cargo test -p icmed-core --lib` | ✅ extend `sync.rs`, `visits.rs`, `patients.rs` | ⬜ pending |
| REQ-trash-restore | the same between two PCs, ending with equal rows and nothing unsent; D-21 ends in Trash with its text | integration | `node scripts/core-integration.mjs` | ✅ extend `worker_integration.rs` | ⬜ pending |
| REQ-trash-restore | delete confirm, Trash page, restore, routes; the notices when the other unit deletes what is open | component | `npm test` | ❌ W0 | ⬜ pending |
| REQ-local-backups | backup has the latest note with the WAL not yet written back; replaces the day's file; removes those over 30 days but never the newest seven (D-20); skips when not set up; a failure leaves a mark | unit | `cargo test -p icmed-core --lib backup::` | ❌ W0 | ⬜ pending |
| REQ-local-backups | a restored older database gets everything newer by sync and revives nothing, with the merge rule that ships | integration | `node scripts/core-integration.mjs` | ✅ extend `worker_integration.rs` | ⬜ pending |
| REQ-local-backups | closing the built app writes today's file | smoke | `node scripts/app-smoke.mjs` | ✅ extend | ⬜ pending |
| REQ-a4-print | header, name, date, Treatment only; oldest first; visits without Treatment left out | component | `npx vitest run src/components/PrintSheet.test.ts` | ❌ W0 | ⬜ pending |
| REQ-a4-print | D-18: Ctrl+P prints the visit in the writing card, otherwise the full file; every cell of the shortcut table | component | `npx vitest run src/shortcuts.test.ts` | ✅ extend | ⬜ pending |
| REQ-a4-print | D-17, D-19: one call of `window.print()`; the empty-header question once per app run | component | `npx vitest run src/components/PrintSheet.test.ts` | ❌ W0 | ⬜ pending |
| REQ-a4-print | the printed form in the real window: name on every page, no browser text | smoke | `node scripts/app-smoke.mjs` | ✅ extend | ⬜ pending |
| REQ-clinic-settings | save, read, trim, limits; not pushed by sync; typed text never lost | unit + component | `cargo test -p icmed-core --lib settings::`, `npm test` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Per-Task Map

The exact commands and their failure signs are in each plan's `<verify>`.

| Task | Wave | Covers | Threat Ref | Automated check | Status |
|------|------|--------|------------|-----------------|--------|
| 06-01 T1 | 1 | delete and restore one visit (D-01 to D-04) | T-06-02 to T-06-04 | `trash::`, page tests, app smoke test | ⬜ pending |
| 06-10 T1 | 2 | whole case file (D-01, D-02, criterion 1) | T-06-27, T-06-28 | core tests, CaseFileView tests | ⬜ pending |
| 06-02 T1 | 3 | merge rule (D-16) | T-06-05, T-06-07, T-06-08 | Worker tests, local smoke script | ⬜ pending |
| 06-02 T2 | 3 | this PC's part, two PCs (D-16, D-21) | T-06-05, T-06-06 | core tests, integration script | ⬜ pending |
| 06-03 T1 | 3 | Settings (D-13, D-15, criterion 4) | T-06-09 to T-06-11 | `settings::`, SettingsView tests | ⬜ pending |
| 06-03 T2 | 3 | header on two lines | - | AppHeader tests | ⬜ pending |
| 06-11 T1 | 3 | Trash page (D-04) | T-06-01 | TrashView tests | ⬜ pending |
| 06-04 T1 | 4 | case file deleted while open (D-16) | T-06-12, T-06-13 | CaseFileView and VisitEditor tests | ⬜ pending |
| 06-04 T2 | 4 | visit deleted while open (D-16) | T-06-12 | VisitList and CaseFileView tests | ⬜ pending |
| 06-05 T1 | 4 | backups (D-05, D-07, D-20, criterion 2) | T-06-14 to T-06-16 | `backup::`, app smoke test | ⬜ pending |
| 06-06 T1 | 5 | printing (D-08, D-10 to D-12, D-14, D-17, D-19, criteria 3 and 4) | T-06-18, T-06-19 | PrintSheet and VisitList tests | ⬜ pending |
| 06-06 T2 | 5 | Ctrl+P (D-09, D-18) | T-06-18 | shortcut tests | ⬜ pending |
| 06-12 T1 | 5 | banner and restore guide (D-06, D-07) | T-06-17, T-06-29 | core tests, integration script, AppHeader tests | ⬜ pending |
| 06-07 T1 | 6 | criteria 1 to 4 in real windows | T-06-20 | app smoke test, integration script | ⬜ pending |
| 06-07 T2 | 6 | checklist, proof script | T-06-21 | script tests, full suite | ⬜ pending |
| 06-08 T1 | 7 | staging server and staging build | T-06-22, T-06-23, T-06-30 | staging smoke script, address inside the build | ⬜ pending |
| 06-08 T2 | 7 | checks by hand | - | no open line in sections 12 and 14 | ⬜ pending |
| 06-08 T3 | 7 | decision on the release | - | the user decides | ⬜ pending |
| 06-09 T1 | 8 | live server, installer | T-06-24, T-06-26 | live answer, installer file, version, tag | ⬜ pending |
| 06-09 T2 | 8 | clinic day (criterion 5) | - | the user reports | ⬜ pending |
| 06-09 T3 | 8 | result (criterion 5) | T-06-25 | `scripts/clinic-day.mjs`, recorded result | ⬜ pending |

06-10, 06-11, 06-04, 06-06 and 06-12 change the window without running the smoke test; 06-07 covers them.

---

## Wave 0 Requirements

Each is made by the task that needs it, tests first:

- [ ] `crates/core/src/trash.rs` (06-01 T1), `settings.rs` (06-03 T1), `backup.rs` (06-05 T1) with test modules, using `Fake`, `Folder`, `PASSWORD` and `start` from `auth::service::tests`
- [ ] `src/views/TrashView.test.ts` (06-01 T1), `src/views/SettingsView.test.ts` (06-03 T1), `src/components/PrintSheet.test.ts` (06-06 T1)
- [ ] `scripts/clinic-day.test.mjs` (06-07 T2)

No framework install.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| A4 paper, no browser header or footer, "Save as PDF", a real Ctrl+P | REQ-a4-print | OS dialog, paper, real keys | `docs/windows-checklist.md`, section 14 |
| Header at the smallest window and at 125% and 150% | REQ-clinic-settings, REQ-trash-restore | needs a real screen | section 14 |
| Delete, typing and restore between two PCs on real networks | REQ-trash-restore | needs a second PC | sections 12 and 14 |
| The restore guide followed by a person | REQ-local-backups | done by hand in Explorer (D-06) | section 14, `docs/restore-backup.md` |
| Full working day at both units, with a period offline | ROADMAP criterion 5 | needs both clinics | section 15; numbers only, never patient data |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies; the two tasks without one, 06-08 T3 and 06-09 T2, are checkpoints for the user
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
