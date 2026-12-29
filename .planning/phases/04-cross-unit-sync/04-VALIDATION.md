---
phase: "4"
slug: "cross-unit-sync"
status: draft
nyquist_compliant: false
wave_0_complete: false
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

## Sampling Rate
- **Per task commit:** the quick command for the touched side.
- **Per wave merge:** `npm run verify`.
- **Phase gate:** `npm run verify` and `node scripts/core-integration.mjs` green before `/gsd-verify-work`.

## Wave 0 Gaps
- [ ] Fake server with `push` (keeps rows, newest wins, tie keeps stored, pull by seq) and a hook to hold or refuse a push; extend `service_tests::Fake`, which already has a `Barrier` hold.
- [ ] Helper that sets up two `ClinicCore`s for `vasna` and `vadodara` on that fake.
- [ ] `MemoryAdapter.getSyncStatus` / `syncNow` with a settable status.
- [ ] No framework install needed.

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all missing references
- [ ] No watch-mode flags
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
