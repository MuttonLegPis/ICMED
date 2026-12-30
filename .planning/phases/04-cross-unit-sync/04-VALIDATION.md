---
phase: "4"
slug: "cross-unit-sync"
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-30"
---

# Phase 4 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Seeded from 04-RESEARCH.md; the per-task map is filled once plans exist.

## Test Framework
| Property | Value |
|----------|-------|
| Framework | cargo test (core), Vitest 5.1.2 (web and Worker), `node --test` (scripts) |
| Config file | `vitest.config.ts`, `worker/vitest.config.ts` |
| Quick run command | `cargo test -p icmed-core sync` or `npx vitest run <file>` |
| Full suite command | `npm run verify` |

## Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|--------------|
| REQ-offline-operation | Saves succeed with the server unreachable; next cycle sends everything, pending 0 | unit | `cargo test -p icmed-core sync` | Wave 0 |
| REQ-cross-unit-sync | Two cores, one fake server: patient and formatted visit appear at the other | integration | same | Wave 0 |
| REQ-cross-unit-sync | Older edit uploaded later loses on both; equal stamps keep the server copy | integration | same | Wave 0 |
| REQ-cross-unit-sync | Row edited while the push is held stays pending and arrives with final text | integration | same | Wave 0 |
| REQ-cross-unit-sync | Edit after pulling a future-stamped row still wins | unit | same | Wave 0 |
| REQ-cross-unit-sync | One refused row: the rest sync, it stays pending and is named | unit | same | Wave 0 |
| REQ-cross-unit-sync | Real Worker accepts the Rust push body and returns a rejection Rust parses | integration | `node scripts/core-integration.mjs` | extend `crates/core/tests/worker_integration.rs` |
| REQ-sync-status | State precedence, each failure kind | unit | `cargo test -p icmed-core sync_status` | Wave 0 |
| REQ-sync-status | Header text per state, Sync Now calls the adapter | component | `npx vitest run src/components` | Wave 0 |
| D-04/D-05 | Refresh notice only on a real difference; open box untouched; Edit re-reads | component | `npx vitest run src/components/VisitList.test.ts` | extend |
| D-08 | Close asks only when rows stay unsent; repeated X asks once | component | `npx vitest run src/App.test.ts` | extend |
| D-09 | Unchanged save keeps `updated_at` and `synced` | unit + component | `cargo test -p icmed-core patients` | extend |
| Criteria 1, 2 | Real network off and on, two PCs | manual | checklist in `docs/windows-checklist.md` | add section |

## Per-Task Map
The exact commands and their failure signs are in each plan's `<verify>`.

| Task | Wave | Requirement | Threat Ref | Automated check |
|------|------|-------------|------------|-----------------|
| 04-01 T1 | 1 | offline, sync (criteria 1, 2, 4) | T-04-01 to T-04-06 | core tests with two PCs, app smoke test |
| 04-01 T2 | 1 | offline, sync (D-10 check) | T-04-06, T-04-26, T-04-27 | core tests: sync, server |
| 04-02 T1 | 2 | status (D-01, D-10) | T-04-28, T-04-29 | `cargo test sync_status` |
| 04-02 T2 | 2 | status | T-04-29 | adapter tests |
| 04-03 T1 | 3 | offline, sync (criterion 3) | T-04-07, T-04-12 | core tests: sync, visits, patients |
| 04-03 T2 | 3 | sync, status (D-03, D-07) | T-04-08 to T-04-11 | core tests: sync, server |
| 04-03 T3 | 3 | sync | T-04-08 | `node scripts/core-integration.mjs` |
| 04-04 T1 | 3 | status (criterion 5) | - | AppHeader tests |
| 04-04 T2 | 3 | status (criterion 5, D-03) | T-04-15, T-04-16 | AppHeader tests |
| 04-05 T1 | 4 | status (D-02, D-07) | - | AppHeader and App tests |
| 04-05 T2 | 4 | status (D-02) | T-04-13, T-04-14 | AppHeader tests, app smoke test |
| 04-06 T1 | 5 | sync (D-04 to D-06) | T-04-17 to T-04-19 | VisitList and CaseFileView tests |
| 04-06 T2 | 5 | sync (D-04) | T-04-19 | HomeView tests |
| 04-07 T1 | 5 | sync (D-09) | T-04-22 | `cargo test patients::`, PatientFormView tests |
| 04-07 T2 | 5 | offline (D-08, D-11) | T-04-20, T-04-21 | App and shell-components tests, app smoke test |
| 04-08 T1 | 6 | all, criteria 1 to 5 | T-04-23 to T-04-25 | app smoke test with two windows |
| 04-08 T2 | 6 | all | T-04-23 | full suite, core integration; two PCs by hand |

The app smoke test runs once in each wave that changes what the real window shows (1, 4, 5 and 6), always in the last task that needs it. Waves 2 and 3 change nothing that only a real window can show; wave 4 covers them.

## Sampling Rate
- **Per task commit:** the quick command for the touched side.
- **Per wave merge:** `npm run verify`.
- **Phase gate:** `npm run verify` and `node scripts/core-integration.mjs` green before `/gsd-verify-work`.

## Wave 0 Gaps
All three are made by 04-01 before anything uses them.
- [x] Fake server with `push` and a hold/refuse hook: `Cloud` in `crates/core/src/sync_tests.rs` (`cargo test -p icmed-core sync`: 52 passed, 1 ignored)
- [x] Helper that sets up two `ClinicCore`s for `vasna` and `vadodara` on that fake (exercised by the sync tests above)
- [x] `MemoryAdapter.getSyncStatus` / `syncNow` with a settable status (`npx vitest run`: 500 passed)
- [x] No framework install needed.

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Offline work syncs with no action once the network returns (criterion 1) | REQ-offline-operation | Needs the real network switched off and on, on a Windows PC | `docs/windows-checklist.md` |
| Patient and visit appear at the other unit after a 30-60 s sync cycle (criterion 2) | REQ-cross-unit-sync | Needs two PCs | `docs/windows-checklist.md` |
| Ignored Rust test: real Worker accepts the Rust push body | REQ-cross-unit-sync | Needs a running Worker (`node scripts/core-integration.mjs`) | run by hand |

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all missing references
- [ ] No watch-mode flags
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

## Validation Audit 2026-12-30

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |
