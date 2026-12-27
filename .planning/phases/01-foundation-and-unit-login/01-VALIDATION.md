---
phase: 1
slug: foundation-and-unit-login
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-27
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.
> Source: "Validation Architecture" in 01-RESEARCH.md.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `cargo test` (core crate); Vitest (UI, jsdom, `mockIPC`); Vitest + `@cloudflare/vitest-plugin` (Worker, D1) |
| **Config file** | none — Wave 0 installs |
| **Quick run command** | `cargo test -p icmed-core` or `npx vitest run` in the area touched |
| **Full suite command** | `cargo test --workspace && npx vitest run && npx vue-tsc --noEmit && (cd worker && npx vitest run)` |
| **Estimated runtime** | not yet measured (no code) |

---

## Sampling Rate

- **After every task commit:** quick run for the area touched
- **After every plan wave:** full suite
- **Before `/gsd:verify-work`:** full suite green, deployed smoke test and Windows 11 checklist done
- **Max feedback latency:** to be set once runtime is measured

---

## Per-Task Verification Map

Task IDs (plan and task), waves and threat refs from the Phase 1 plans.

| Task | Wave | Threat Ref | Requirement | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|------|------|------------|-------------|-----------------|-----------|-------------------|-------------|--------|
| 01-03 T1 | 2 | T-01-12 | REQ-project-scaffold | DB file created, WAL, all tables and indexes | unit | `cargo test -p icmed-core db::` | ❌ W0 | ⬜ pending |
| 01-04 T1 | 2 | T-01-13 | REQ-project-scaffold | Only the desktop adapter imports Tauri | unit | `npx vitest run adapters` | ❌ W0 | ⬜ pending |
| 01-02 T2 | 2 | T-01-04 | REQ-schema-and-sync-api | No token, bad or expired token refused | integration | `(cd worker && npx vitest run auth)` | ❌ W0 | ⬜ pending |
| 01-05 T1, T2 | 3 | T-01-16, T-01-17 | REQ-schema-and-sync-api | Push then pull returns rows in `seq` order; `users` rejected | integration | `(cd worker && npx vitest run sync)` | ❌ W0 | ⬜ pending |
| 01-05 T2 | 3 | - | REQ-schema-and-sync-api | 1,200+ rows, identical `updated_at`, mixed tables: every id exactly once | integration | `(cd worker && npx vitest run paging)` | ❌ W0 | ⬜ pending |
| 01-05 T1 | 3 | - | REQ-schema-and-sync-api | Older and tied pushes rejected, winner returned | integration | `(cd worker && npx vitest run sync)` | ❌ W0 | ⬜ pending |
| 01-03 T3 | 2 | T-01-11 | REQ-schema-and-sync-api | Child-before-parent page applies | unit | `cargo test -p icmed-core sync::` | ❌ W0 | ⬜ pending |
| 01-06 T2, T3 | 3 | T-01-23 | REQ-unit-login | Offline correct/wrong password; locked on reopen; `clinic_id` from session | unit | `cargo test -p icmed-core auth::` | ❌ W0 | ⬜ pending |
| 01-06 T3 | 3 | T-01-10 | REQ-unit-login | Recovery code opens one session, stays valid, password unchanged | unit | `cargo test -p icmed-core auth::` | ❌ W0 | ⬜ pending |
| 01-06 T3 | 3 | T-01-21 | REQ-unit-login | Reset password accepted online, old invalidated; timeout does not invalidate | unit (mock server) | `cargo test -p icmed-core auth::` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `scripts/dev-setup.sh` (apt packages, Rust toolchain, target dir)
- [ ] Cargo workspace with `crates/core` test modules
- [ ] `vitest.config.ts` (UI) and `worker/vitest.config.ts` with D1 migrations and test secrets
- [ ] Windows 11 manual checklist

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Installer, WebView2 launch, database path | REQ-project-scaffold | Needs Windows 11 | Windows 11 checklist |
| Offline login with network off; header shows unit | REQ-unit-login | Needs Windows 11 | Windows 11 checklist |
| Login and 100-row push under CPU limit | REQ-unit-login, REQ-schema-and-sync-api | Needs deployed Worker | `wrangler tail` during smoke test |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency within the limit set above
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
