---
phase: "6"
slug: "recovery-printing-and-clinic-day-check"
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-31"
---

# Phase 6 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Source: 06-RESEARCH.md "Validation Architecture".

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | cargo test (core), Vitest + jsdom (Vue), Worker Vitest |
| **Config file** | `vitest.config.ts`, `worker/vitest.config.ts` |
| **Quick run command** | `cargo test -p icmed-core <module>` or `npx vitest run <file>` |
| **Full suite command** | `npm run verify` |
| **Estimated runtime** | not measured |

---

## Sampling Rate

- **After every task commit:** the quick command for the touched module
- **After every plan wave:** `npm run verify`
- **Before `/gsd-verify-work`:** `npm run verify`, `node scripts/app-smoke.mjs`, then the Windows checklist
- **Max feedback latency:** not measured

---

## Per-Task Verification Map

Task IDs are assigned when the plans are written.

| Requirement | Behavior | Test Type | Automated Command | File Exists | Status |
|-------------|----------|-----------|-------------------|-------------|--------|
| REQ-trash-restore | group delete/restore; earlier-trashed visit stays; list order; locked app refused | unit | `cargo test -p icmed-core trash` | ❌ W0 | ⬜ pending |
| REQ-trash-restore | merge rule in both push orders | Worker | `npm --prefix worker test` | ✅ extend `worker/test/sync.test.ts` | ⬜ pending |
| REQ-trash-restore | pulled live row does not undo a pending delete; save on a pulled-deleted visit keeps text | unit | `cargo test -p icmed-core` | ✅ extend `sync.rs`, `visits.rs` | ⬜ pending |
| REQ-trash-restore | delete confirm, Trash page, restore, routes | component | `npm test` | ❌ W0 | ⬜ pending |
| REQ-local-backups | backup has latest note with WAL uncheckpointed; replaces day file; prunes >30 days only; skips when not set up; failure sets flag | unit | `cargo test -p icmed-core backup` | ❌ W0 | ⬜ pending |
| REQ-local-backups | closing the built app writes today's file | smoke | `node scripts/app-smoke.mjs` | ✅ extend | ⬜ pending |
| REQ-a4-print | header, name, date, Treatment only; oldest first; empty visits left out; Ctrl+P choice; empty-header question | component | `npm test` | ❌ W0 | ⬜ pending |
| REQ-clinic-settings | save/read/trim/limits; not pushed by sync | unit + component | `cargo test -p icmed-core settings`, `npm test` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `crates/core/src/trash.rs`, `backup.rs`, `settings.rs` with test modules (reuse `Fake`, `Folder`, `PASSWORD`, `start` from `auth::service::tests`)
- [ ] `src/views/TrashView.test.ts`, `src/views/SettingsView.test.ts`, `src/components/PrintSheet.test.ts`

No framework install.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| A4 pages, no browser header/footer, Save as PDF, real Ctrl+P | REQ-a4-print | OS dialog | New section in `docs/windows-checklist.md` |
| Full working day at both units, including offline | ROADMAP criterion 5 | needs both clinic PCs | 06-RESEARCH.md "Clinic-day check"; record counts only, never patient data |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
