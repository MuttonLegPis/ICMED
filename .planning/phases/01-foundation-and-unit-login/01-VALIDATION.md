---
phase: 1
slug: foundation-and-unit-login
status: validated
nyquist_compliant: true
wave_0_complete: true
created: 2026-12-27
updated: 2026-12-28
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.
> Source: "Validation Architecture" in 01-RESEARCH.md, changed for development on Windows 11 (D-19).

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `cargo test` (core crate); Vitest (UI, jsdom, `mockIPC`); Vitest + `@cloudflare/vitest-plugin` (Worker, D1); `scripts/app-smoke.mjs` (real app window through the WebView2 debugging port) |
| **Config file** | none — Wave 0 installs |
| **Shell** | Git Bash on the Windows PC, from the project root. Cargo commands start with `source scripts/dev-env.sh &&` |
| **Quick run command** | `source scripts/dev-env.sh && cargo test -p icmed-core --lib`, `npm test` or `npm --prefix worker test`, for the area touched |
| **Full suite command** | `npm run verify:web` before plan 01-11 is done; `source scripts/dev-env.sh && npm run verify` afterwards |
| **Estimated runtime** | not yet measured (no code). The first Tauri compile takes several minutes |

---

## Sampling Rate

- **After every task commit:** quick run for the area touched
- **After every plan wave:** full suite
- **Before `/gsd-verify-work`:** full suite green, deployed smoke test and Windows 11 checklist done
- **Max feedback latency:** to be set once runtime is measured

---

## Per-Task Verification Map

Task IDs (plan and task), waves and threat refs from the Phase 1 plans. The plans hold the exact commands and what counts as a failure; where this table shortens a command, the plan decides.

| Task | Wave | Threat Ref | Requirement | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|------|------|------------|-------------|-----------------|-----------|-------------------|-------------|--------|
| 01-01 T2 | 1 | T-01-SC, T-01-01 | REQ-project-scaffold | UI builds and tests from a clean install; secret files ignored | build | `npm ci && npm run build && npm test` | ✅ | ✅ green |
| 01-01 T3 | 1 | T-01-SC | REQ-project-scaffold | Worker builds and tests from a clean install | build | `npm --prefix worker ci && npm run verify:web` | ✅ | ✅ green |
| 01-11 T2 | 2 | T-01-02, T-01-43 | REQ-project-scaffold | Workspace compiles with MSVC; bundled SQLite is 3.53 or later | unit | `source scripts/dev-env.sh && npm run build && cargo test --workspace` | ✅ | ✅ green |
| 01-11 T3 | 2 | T-01-44 | REQ-project-scaffold | Real window shows the state from clinic.db; WAL on; own data folder | smoke (window) | `source scripts/dev-env.sh && npm run app:build && node scripts/app-smoke.mjs` | ✅ | ✅ green |
| 01-02 T1 | 2 | - | REQ-schema-and-sync-api | D1 tables, indexes and limits | integration | `npm --prefix worker test -- schema` | ✅ | ✅ green |
| 01-02 T2 | 2 | T-01-04 | REQ-schema-and-sync-api | No token, bad or expired token refused | integration | `npm --prefix worker test -- auth` | ✅ | ✅ green |
| 01-02 T3 | 2 | T-01-05, T-01-06 | REQ-unit-login | Account create and reset; password never in the SQL | unit | `node --test scripts/account.test.mjs` | ✅ | ✅ green |
| 01-04 T1 | 2 | T-01-13, T-01-14 | REQ-project-scaffold | Only the desktop adapter imports Tauri | unit | `npm test -- adapters` | ✅ | ✅ green |
| 01-04 T2 | 2 | T-01-15 | REQ-unit-login | Labelled fields with text errors; password hidden by default | unit | `npm test -- form-components` | ✅ | ✅ green |
| 01-04 T3 | 2 | - | REQ-unit-login | Header unit name; dialog focus trap | unit | `npm test -- shell-components` | ✅ | ✅ green |
| 01-03 T1 | 3 | T-01-12 | REQ-project-scaffold | DB file created, WAL, all tables and indexes | unit | `source scripts/dev-env.sh && cargo test -p icmed-core --lib db::` | ✅ | ✅ green |
| 01-03 T2 | 3 | T-01-10 | REQ-unit-login | Secrets stored as Argon2id; recovery code format and input rules | unit | `source scripts/dev-env.sh && cargo test -p icmed-core --lib auth::` | ✅ | ✅ green |
| 01-03 T3 | 3 | T-01-11 | REQ-schema-and-sync-api | Child-before-parent page applies | unit | `source scripts/dev-env.sh && cargo test -p icmed-core --lib sync::` | ✅ | ✅ green |
| 01-05 T1, T2 | 3 | T-01-16, T-01-17 | REQ-schema-and-sync-api | Push then pull returns rows in `seq` order; `users` rejected | integration | `npm --prefix worker test -- sync` | ✅ | ✅ green |
| 01-05 T1 | 3 | - | REQ-schema-and-sync-api | Older and tied pushes rejected, winner returned | integration | `npm --prefix worker test -- sync` | ✅ | ✅ green |
| 01-05 T2 | 3 | - | REQ-schema-and-sync-api | 1,200+ rows, identical `updated_at`, mixed tables: every id exactly once | integration | `npm --prefix worker test -- paging` | ✅ | ✅ green |
| 01-05 T3 | 3 | T-01-20 | REQ-schema-and-sync-api | 1,200 rows through a running local Worker; production refused | smoke | `node scripts/smoke.mjs --local` | ✅ | ✅ green |
| 01-07 T1 | 3 | - | REQ-unit-login | Right screen per session; IST date; notices | unit | `npm test -- App ist-date` | ✅ | ✅ green |
| 01-07 T2 | 3 | T-01-26 | REQ-unit-login | Setup steps, errors and recovery code | unit | `npm test -- SetupView` | ✅ | ✅ green |
| 01-07 T3 | 3 | T-01-27, T-01-28 | REQ-unit-login | Login, recovery and reset screens | unit | `npm test -- LoginView ResetDialog` | ✅ | ✅ green |
| 01-06 T1 | 4 | T-01-21, T-01-22 | REQ-unit-login | Only the Worker's own 401 counts; http refused; token hidden | unit | `source scripts/dev-env.sh && cargo test -p icmed-core --lib server::` | ✅ | ✅ green |
| 01-06 T2, T3 | 4 | T-01-23 | REQ-unit-login | Offline correct/wrong password; locked on reopen; `clinic_id` from session | unit | `source scripts/dev-env.sh && cargo test -p icmed-core --lib auth::` | ✅ | ✅ green |
| 01-06 T3 | 4 | T-01-10 | REQ-unit-login | Recovery code opens one session, stays valid, password unchanged | unit | `source scripts/dev-env.sh && cargo test -p icmed-core --lib auth::` | ✅ | ✅ green |
| 01-06 T3 | 4 | T-01-21 | REQ-unit-login | Reset password accepted online, old invalidated; timeout does not invalidate | unit (mock server) | `source scripts/dev-env.sh && cargo test -p icmed-core --lib auth::` | ✅ | ✅ green |
| 01-06 T3 | 4 | T-01-22 | REQ-unit-login | Token fetched once after offline login, then reused | unit | `source scripts/dev-env.sh && cargo test -p icmed-core --lib auth::` | ✅ | ✅ green |
| 01-06 T3 | 4 | T-01-24 | REQ-unit-login | Reset refused with unsent changes or a locked file; old file kept | unit | `source scripts/dev-env.sh && cargo test -p icmed-core --lib auth::` | ✅ | ✅ green |
| 01-09 T2 | 4 | T-01-36, T-01-37 | REQ-schema-and-sync-api | Remote migrations applied; staging passes smoke; production refuses requests without a token | smoke (deployed) | see 01-09 Task 2 verify | ✅ | ✅ green |
| 01-09 T3 | 4 | - | REQ-unit-login | Both unit accounts exist | check (deployed) | see 01-09 Task 3 verify | ✅ | ✅ green |
| 01-08 T1 | 5 | T-01-11 | REQ-schema-and-sync-api, REQ-unit-login | Rust setup against the real local Worker, with nulls and a tombstone | integration | `source scripts/dev-env.sh && node scripts/core-integration.mjs` | ✅ | ✅ green |
| 01-08 T1 | 5 | T-01-30, T-01-32, T-01-46 | REQ-project-scaffold | Shell compiles with commands over the core; a debug build never uses the production address | build | `source scripts/dev-env.sh && cargo test --workspace && cargo clippy --workspace -- -D warnings` | ✅ | ✅ green |
| 01-08 T2 | 5 | T-01-31 | REQ-project-scaffold | Desktop adapter command names, arguments and errors | unit | `npm test -- adapters` | ✅ | ✅ green |
| 01-08 T2 | 5 | T-01-44, T-01-46 | REQ-project-scaffold, REQ-unit-login | In the real window: setup, offline login, wrong password refused, second copy exits | smoke (window) | `source scripts/dev-env.sh && npm run app:build && node scripts/app-smoke.mjs` | ✅ | ✅ green |
| 01-08 T3 | 5 | T-01-33 | REQ-project-scaffold | Windows build recipe and checklist exist | check | `test "$(grep -c '^- \[ \]' docs/windows-checklist.md)" -ge 10` | ✅ | ✅ green |
| 01-10 T1 | 6 | T-01-32, T-01-41 | REQ-project-scaffold | Installer built locally with the production address; hash recorded | build | see 01-10 Task 1 verify | ✅ | ✅ green |
| 01-10 T2 | 6 | T-01-42 | REQ-project-scaffold, REQ-unit-login | Full suite green on the commit under test | suite | `source scripts/dev-env.sh && npm run verify` | ✅ | ✅ green |

Not in the map: 01-01 T1, 01-11 T1 and 01-09 T1 are user checkpoints.

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

Every row was run on 2026-12-28 on the Windows PC, at commit `168a780` (app code `2397780`), and exited 0. The 01-09 T2 command reads production and runs the Worker tests locally; the deployed staging smoke test was not repeated.

---

## Wave 0 Requirements

No separate Wave 0 plan: each item is created by the plan named here, before anything uses it.

- [x] `vitest.config.ts` (UI) and `worker/vitest.config.ts` (01-01); D1 migrations and test secrets added in 01-02
- [x] `scripts/dev-env.sh` and the Rust toolchain (01-11, after user approval)
- [x] Cargo workspace with `crates/core` test modules (01-11)
- [x] `scripts/app-smoke.mjs`, the real-window check (01-11, extended in 01-08)
- [x] Windows 11 manual checklist (01-08)

---

## Manual-Only Verifications

The app smoke script checks a development build against a local Worker. The rows below are about the installed app and the live server. They stay pending until the user reports results.

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Installer, WebView2 launch, database path, printing | REQ-project-scaffold | Installer prompts and print dialog need a person at the PC | Windows 11 checklist, steps 2-4 and 8-10 |
| Offline login with network off; header shows unit | REQ-unit-login | Real network loss with the installed app | Windows 11 checklist, steps 5-7 |
| Login and 25-row push under CPU limit | REQ-unit-login, REQ-schema-and-sync-api | Needs deployed Worker | `wrangler tail` during smoke test |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [ ] Feedback latency within the limit set above
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-28 (feedback latency not measured; manual rows above still pending)

## Validation Audit 2026-12-28

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |
