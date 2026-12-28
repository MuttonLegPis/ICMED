---
phase: 01-foundation-and-unit-login
verified: 2026-12-28T21:02:19Z
status: passed
score: 23/23 must-haves verified
covered_files: [".gitattributes",".gitignore",".planning/phases/01-foundation-and-unit-login/01-01-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-01-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-02-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-02-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-03-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-03-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-04-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-04-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-05-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-05-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-06-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-06-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-07-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-07-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-08-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-08-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-09-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-09-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-10-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-10-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-11-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-11-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-UAT.md","CLAUDE.md","Cargo.lock","Cargo.toml","crates/core/Cargo.toml","crates/core/migrations/0001_initial.sql","crates/core/src/auth/credentials.rs","crates/core/src/auth/mod.rs","crates/core/src/auth/service.rs","crates/core/src/auth/service_tests.rs","crates/core/src/db.rs","crates/core/src/error.rs","crates/core/src/lib.rs","crates/core/src/model.rs","crates/core/src/patients.rs","crates/core/src/server.rs","crates/core/src/session.rs","crates/core/src/sync.rs","crates/core/src/time.rs","crates/core/tests/worker_integration.rs","docs/cloudflare-setup.md","docs/windows-checklist.md","index.html","package-lock.json","package.json","scripts/account.mjs","scripts/account.test.mjs","scripts/app-smoke.mjs","scripts/core-integration.mjs","scripts/dev-env.sh","scripts/smoke.mjs","scripts/smoke.test.mjs","scripts/wrangler.mjs","src-tauri/Cargo.toml","src-tauri/api-url.txt","src-tauri/app-icon.svg","src-tauri/build.rs","src-tauri/capabilities/default.json","src-tauri/icons/128x128.png","src-tauri/icons/128x128@2x.png","src-tauri/icons/32x32.png","src-tauri/icons/icon.ico","src-tauri/src/commands.rs","src-tauri/src/lib.rs","src-tauri/src/main.rs","src-tauri/tauri.conf.json","src/App.test.ts","src/App.vue","src/adapters/DataAdapter.ts","src/adapters/adapters.test.ts","src/adapters/desktop.test.ts","src/adapters/desktop.ts","src/adapters/index.ts","src/adapters/memory.ts","src/components/AppButton.vue","src/components/AppDialog.vue","src/components/AppHeader.vue","src/components/AuthCard.vue","src/components/EmptyState.vue","src/components/NoticeBanner.vue","src/components/PasswordField.vue","src/components/ResetDialog.test.ts","src/components/ResetDialog.vue","src/components/TextField.vue","src/components/form-components.test.ts","src/components/shell-components.test.ts","src/ist-date.test.ts","src/ist-date.ts","src/main.ts","src/messages.ts","src/router.ts","src/session.ts","src/styles/base.css","src/styles/print.css","src/styles/tokens.css","src/test-setup.ts","src/types/session.ts","src/views/HomeView.test.ts","src/views/HomeView.vue","src/views/LoginView.test.ts","src/views/LoginView.vue","src/views/SetupView.test.ts","src/views/SetupView.vue","src/views/StartupErrorView.vue","src/vite-env.d.ts","tsconfig.json","vite.config.ts","vitest.config.ts","worker/.dev.vars.example","worker/migrations/0001_initial.sql","worker/package-lock.json","worker/package.json","worker/src/auth.ts","worker/src/index.ts","worker/src/password.ts","worker/src/schema.ts","worker/src/sync.ts","worker/test/app.test.ts","worker/test/apply-migrations.ts","worker/test/auth.test.ts","worker/test/helpers.ts","worker/test/paging.test.ts","worker/test/schema.test.ts","worker/test/sync.test.ts","worker/tsconfig.json","worker/vitest.config.ts","worker/worker-configuration.d.ts","worker/wrangler.jsonc"]
covered_digest: "v5:sha256:eaefb2a88822327f9ae44c024f7e9feb896c6cc75c7341d0cee6edd5400b1536"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: passed
  previous_score: 19/21
  gaps_closed:
    - "Truth 1: app installs and opens (01-UAT.md tests 1 and 4)"
    - "Truth 20: both unit accounts work in production (01-UAT.md test 5)"
  gaps_remaining: []
  regressions: []
deferred:
  - truth: "Every new visit gets the logged-in unit's clinic_id with no manual selection (REQ-unit-login, 4th bullet). The mechanism (ClinicCore::new_row_meta) is tested and tags patients and case files since Phase 2; nothing creates visits yet."
    addressed_in: "Phase 3"
    evidence: "Phase 3 success criterion 1: 'Clicking New Visit creates a visit with the date and unit filled in'"
  - truth: "Home shows an empty Today's visits area (plan 01-07, D-13). Phase 2 replaced it with the Patients list until Phase 5 (02-UI-SPEC.md, Home, item 1)."
    addressed_in: "Phase 5"
    evidence: "Phase 5 success criterion 1: 'After login, the doctor sees Today's Visits for the logged-in unit'"
---

# Phase 1: Foundation and Unit Login Verification Report

**Phase Goal:** The doctor can open the app on Windows 11 and log in as Vasna or Vadodara, online or offline, on top of the complete schema and sync API
**Verified:** 2026-12-28T21:02:19Z at commit `e1e9a6d`
**Status:** passed
**Re-verification:** Yes. The earlier report was stale: Phase 2 and quick task 261229-1hh changed covered files. The earlier report had no gaps, so all must-haves were checked, with attention on `git diff 41f93c8 HEAD`.

The goal holds on the current tree. There is one warning about Reset this PC, caused by Phase 2 data (see Anti-Patterns).

## Goal Achievement

### Observable Truths

| #  | Truth | Status | Evidence |
|----|-------|--------|----------|
| 1  | SC1: the app installs and opens on Windows 11 and creates its SQLite file in WAL mode | VERIFIED | 01-UAT.md tests 1 and 4 (installed build from `6bf30bc`). On the current tree the release installer builds (`icmed_1.0.0-beta_x64-setup.exe`, not installed) and `app-smoke.mjs` passed in a real window, including WAL. |
| 2  | SC2: after online setup, offline login works, a wrong password is refused, login is asked at each opening | VERIFIED | `app-smoke.mjs` passed (local Worker stopped before the second start); `the_right_password_opens_at_once_even_offline`; UAT test 2. |
| 3  | SC3: the app shows the unit, and online login obtains a signed token | VERIFIED | `app-smoke.mjs` reads "Vasna Unit"; `the_token_is_fetched_once_and_kept_until_it_nearly_expires`; Worker auth tests; UAT test 3 covers the background fetch. |
| 4  | SC4: push and pull in seq order with a token; refused without | VERIFIED | Worker tests (82); `smoke.mjs --local`; production `GET /sync/pull` without a token returned 401. |
| 5  | SC5: more than 500 rows, including rows pushed together, come back exactly once | VERIFIED | `smoke.mjs --local`: 1200 of 1200 found once; `paging.test.ts`. |
| 6  | Full schema in local SQLite and D1, sequence number and indexes, no blood_group or allergies | VERIFIED | Migrations unchanged; schema tests pass; no `blood_group` or `allergies` in either migration folder. |
| 7  | Missing, bad, expired or revoked tokens get 401 | VERIFIED | Worker unchanged; auth tests pass. |
| 8  | Accounts come only from the developer script; no sign-up route; passwords never in arguments or repo | VERIFIED | Script and Worker unchanged; 7 script tests pass. |
| 9  | Newest edit wins; seq assigned in the write's transaction; `users` not reachable through sync | VERIFIED | `sync.ts` unchanged; sync tests pass. |
| 10 | A pulled page and its cursor are saved together or not at all; child before parent is stored | VERIFIED | `a_failing_row_keeps_nothing_from_the_page_and_the_old_cursor`, `applies_a_visit_before_its_case_file_and_patient`. |
| 11 | PC stores Argon2id hashes only; the recovery code opens one session and changes nothing | VERIFIED | `the_recovery_code_and_password_are_not_stored_as_text`, `the_recovery_code_opens_offline_and_changes_nothing`. |
| 12 | A new cloud password works at the next online login, and the old one then stops | VERIFIED | `a_new_cloud_password_replaces_the_old_one`; UAT test 3. |
| 13 | Setup downloads all records; reset needs a secret and RESET and keeps the old file | VERIFIED | `setup_downloads_every_page_*`, `reset_keeps_the_old_records_and_returns_to_setup`, `reset_refuses_a_wrong_confirmation_secret_or_unsent_changes`; `core-integration.mjs` passed. |
| 14 | Session is in memory only; new rows take the unit from the session | VERIFIED | `new_rows_are_tagged_with_the_sessions_unit`; `patients.rs` now calls `new_row_meta`. |
| 15 | Vue reaches data only through `DataAdapter`; only `desktop.ts` imports Tauri | VERIFIED | `adapters.test.ts` import rule passes (199 UI tests). |
| 16 | Setup, Login, Home, Reset screens follow the session; teal unit header | VERIFIED | UI tests pass, including "a patient route shows nothing while the session is locked"; UAT test 6. |
| 17 | A second start does not open a second copy | VERIFIED | `app-smoke.mjs`; UAT test 4 for window focus. |
| 18 | Release build carries the production address; dev builds never do | VERIFIED | Fresh `target/release/icmed.exe` holds the production URL and not `127.0.0.1:8787`; the debug exe does not hold the production URL. |
| 19 | Production Worker is live over HTTPS and refuses requests without a token | VERIFIED | 401 returned in this run. |
| 20 | Vasna and Vadodara accounts exist in the cloud | VERIFIED | UAT test 5. |
| 21 | Deployed staging passes login, 1,200-row push and pull within the CPU limit | VERIFIED | Worker code unchanged since the decision in UAT test 7 (push 7 ms, 100-row pull 6 ms, login 9 ms, limit 10). Not repeated. |
| 22 | Repository keeps LF endings; secrets, database files and build output are ignored | VERIFIED | `git check-attr` and `git check-ignore` give the expected answers. |
| 23 | Core crate has no Tauri dependency; development runs use their own data folder | VERIFIED | `cargo tree -p icmed-core` has no Tauri; `lib.rs` sets `com.icmed.clinic.dev`; the installed app's folder was unchanged by the smoke run. |

**Score:** 23/23 truths verified (0 present, behavior-unverified)

### Changes Since the Last Report

| Change | Effect on Phase 1 |
|--------|-------------------|
| Home is now the patient list | The Today's visits area is deferred to Phase 5. Header, notices and session routing hold. |
| Six patient commands and routes added | Login commands are unchanged; unlocked-only routes are tested. |
| `TextField` gained a multiline form; Setup gained one sentence | Small; the tests pass. UAT items were not reopened. |
| Version moved to `[workspace.package]` as 1.0.0-beta | Release installer builds; the exe reports 1.0.0-beta. |
| `service.rs` visibility only | No behaviour change. |

### Deferred Items

| # | Item | Addressed In | Evidence |
|---|------|-------------|----------|
| 1 | New visits get the unit's `clinic_id` | Phase 3 | Success criterion 1 |
| 2 | Today's visits area on Home | Phase 5 | Success criterion 1 |

### Advisory (New Scope, Unevidenced)

None.

### Required Artifacts and Key Links

`verify.artifacts` and `verify.key-links` exit 0 for all 11 plans.

| From | To | Via | Status |
|------|----|-----|--------|
| `src/adapters/desktop.ts` | `src-tauri/src/commands.rs` | invoke names and arguments | WIRED |
| `src-tauri/src/lib.rs` | `ClinicCore` on `clinic.db` | managed state | WIRED |
| `service.rs` | Worker `/auth/login`, `/sync/pull` | HTTP | WIRED (integration passed) |
| `worker/src/index.ts` | `requireToken`, `syncRoutes` | mounted on `/sync` | WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Status |
|----------|------|--------|--------|
| `AppHeader` / `LoginView` | unit name | server `clinic_id` stored in `app_meta`, returned by `get_session` | FLOWING |
| `SetupView` | records count, recovery code | `begin_setup` progress and result | FLOWING |
| `HomeView` | patient list | `list_recent_patients` on `clinic.db` | FLOWING (Phase 2) |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Full suite | `npm run verify` | 7 script, 199 UI, 82 Worker, 95 Rust, clippy clean | PASS |
| Rust setup against a local Worker | `node scripts/core-integration.mjs` | 1 passed | PASS |
| 1,200 rows through a running local Worker | `node scripts/smoke.mjs --local` | 1200 of 1200 | PASS |
| Real window flow | `npm run app:build`, `node scripts/app-smoke.mjs` | app smoke passed | PASS |
| Release installer | `npm run tauri -- build` | 1 NSIS bundle | PASS |

### Probe Execution

No `probe-*.sh` files are declared or present.

### Requirements Coverage

The three IDs named by the plans are the three REQUIREMENTS.md maps to Phase 1. None is orphaned.

| Requirement | Source Plans | Status | Evidence |
|-------------|--------------|--------|----------|
| REQ-project-scaffold | 01, 03, 04, 08, 10, 11 | SATISFIED | Truths 1, 15, 22, 23 |
| REQ-schema-and-sync-api | 02, 03, 05, 06, 09 | SATISFIED | Truths 4-10, 21 |
| REQ-unit-login | 02, 03, 04, 06, 07, 08, 09, 10 | SATISFIED | Truths 2, 3, 11-14, 16, 20; visit tagging completes in Phase 3 |

### Test Quality Audit

One ignored test (`worker_integration.rs`), run through `core-integration.mjs`, passed. No other skipped or focused tests. No circular fixtures seen. The background token thread in `commands.rs` has no automated test (covered by UAT test 3).

### Decision Coverage

All trackable CONTEXT.md decisions are honored by shipped artifacts (21/21).

### Anti-Patterns Found

No TBD, FIXME, XXX or TODO markers in code.

| Finding | Severity | Impact |
|---------|----------|--------|
| Patients saved since Phase 2 are `pending` and nothing uploads them before Phase 4, so `reset_pc` refuses once one patient exists. The message (`src/messages.ts`, `pending_changes`) says to connect and log in first, which cannot help yet. | Warning | Refusing is the intended data protection. But a lost recovery code cannot be replaced by Reset this PC until Phase 4. |
| `msUntilIstMidnight` is now used only by its test | Info | Dead until Phase 5 |
| `docs/windows-checklist.md` names the Downloads installer `icmed_0.1.0_x64-setup.exe`; the file there is now named `icmed_1.0.0-beta_x64-setup.exe` (same SHA-256) | Info | The freshly built file in `target/release/bundle/nsis/` has that name too but is a different build |

### Human Verification Required

None open. All seven items in 01-UAT.md are recorded as passed, and no later change calls for repeating them.

### Gaps Summary

None.

---

_Verified: 2026-12-28T21:02:19Z_
_Verifier: Claude (gsd-verifier)_
