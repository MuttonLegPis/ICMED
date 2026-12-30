---
phase: 01-foundation-and-unit-login
verified: 2026-12-30T07:11:25Z
status: passed
score: 23/23 must-haves verified
behavior_unverified: 0
overrides_applied: 0
covered_files: [".gitattributes",".gitignore",".planning/phases/01-foundation-and-unit-login/01-01-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-01-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-02-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-02-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-03-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-03-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-04-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-04-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-05-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-05-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-06-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-06-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-07-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-07-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-08-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-08-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-09-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-09-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-10-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-10-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-11-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-11-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-VALIDATION.md","Cargo.lock","Cargo.toml","crates/core/Cargo.toml","crates/core/migrations/0001_initial.sql","crates/core/src/auth/credentials.rs","crates/core/src/auth/mod.rs","crates/core/src/auth/service.rs","crates/core/src/auth/service_tests.rs","crates/core/src/db.rs","crates/core/src/error.rs","crates/core/src/lib.rs","crates/core/src/model.rs","crates/core/src/server.rs","crates/core/src/session.rs","crates/core/src/sync.rs","crates/core/src/time.rs","crates/core/tests/worker_integration.rs","docs/cloudflare-setup.md","docs/windows-checklist.md","index.html","package-lock.json","package.json","scripts/account.mjs","scripts/account.test.mjs","scripts/app-smoke.mjs","scripts/core-integration.mjs","scripts/dev-env.sh","scripts/smoke.mjs","scripts/wrangler.mjs","src-tauri/Cargo.toml","src-tauri/api-url.txt","src-tauri/app-icon.svg","src-tauri/build.rs","src-tauri/capabilities/default.json","src-tauri/icons/128x128.png","src-tauri/icons/128x128@2x.png","src-tauri/icons/32x32.png","src-tauri/icons/icon.ico","src-tauri/src/commands.rs","src-tauri/src/lib.rs","src-tauri/src/main.rs","src-tauri/tauri.conf.json","src/App.test.ts","src/App.vue","src/adapters/DataAdapter.ts","src/adapters/adapters.test.ts","src/adapters/desktop.test.ts","src/adapters/desktop.ts","src/adapters/index.ts","src/adapters/memory.ts","src/components/AppButton.vue","src/components/AppDialog.vue","src/components/AppHeader.vue","src/components/AuthCard.vue","src/components/EmptyState.vue","src/components/NoticeBanner.vue","src/components/PasswordField.vue","src/components/ResetDialog.test.ts","src/components/ResetDialog.vue","src/components/TextField.vue","src/components/form-components.test.ts","src/components/shell-components.test.ts","src/ist-date.test.ts","src/ist-date.ts","src/main.ts","src/messages.ts","src/router.ts","src/session.ts","src/styles/base.css","src/styles/print.css","src/styles/tokens.css","src/types/session.ts","src/views/HomeView.vue","src/views/LoginView.test.ts","src/views/LoginView.vue","src/views/SetupView.test.ts","src/views/SetupView.vue","src/views/StartupErrorView.vue","src/vite-env.d.ts","tsconfig.json","vite.config.ts","vitest.config.ts","worker/.dev.vars.example","worker/migrations/0001_initial.sql","worker/package-lock.json","worker/package.json","worker/src/auth.ts","worker/src/index.ts","worker/src/password.ts","worker/src/schema.ts","worker/src/sync.ts","worker/test/app.test.ts","worker/test/apply-migrations.ts","worker/test/auth.test.ts","worker/test/helpers.ts","worker/test/paging.test.ts","worker/test/schema.test.ts","worker/test/sync.test.ts","worker/tsconfig.json","worker/vitest.config.ts","worker/worker-configuration.d.ts","worker/wrangler.jsonc"]
covered_digest: "v5:sha256:22d75b22128f3a777ae61c341726817f67d28587def999f5183a1e7c7e5f2c8b"
re_verification:
  previous_status: passed
  previous_score: 23/23
  gaps_closed: []
  gaps_remaining: []
  regressions: []
deferred:
  - truth: "Home shows an empty Today's visits area after login (plan 01-07, D-13). Phase 2 replaced it with the patient list; Today's visits returns in Phase 5."
    addressed_in: "Phase 5"
    evidence: "ROADMAP Phase 5 success criterion 1: 'After login, the doctor sees Today's Visits for the logged-in unit'"
---

# Phase 1: Foundation and Unit Login Verification Report

**Phase Goal:** The doctor can open the app on Windows 11 and log in as Vasna or Vadodara, online or offline, on top of the complete schema and sync API
**Verified:** 2026-12-30T07:11:25Z
**Status:** passed
**Re-verification:** Yes, against an earlier report (2026-12-28T21:02:19Z, commit e1e9a6d, status passed, 23/23). That report was not reused as evidence. Every truth below was checked again against the current tree (HEAD e9a3b19). Phases 2 and 3 have changed shared files since then.

## Goal Achievement

### Observable Truths

| #  | Truth | Status | Evidence |
|----|-------|--------|----------|
| 1  | SC1: the app installs and opens on Windows 11 and creates its SQLite file in WAL mode | VERIFIED | UAT test 1 passed on the installed build (install without admin rights, `clinic.db` and `clinic.db-wal` present). `open_db` sets WAL and returns an error if the mode is not `wal` (`crates/core/src/db.rs:21-34`); a test asserts WAL and synchronous FULL. Installer `icmed_1.0.0-beta_x64-setup.exe` is in Downloads; its SHA-256 matches `docs/windows-checklist.md`. |
| 2  | SC2: after online setup, the doctor logs in offline; a wrong password is refused; login is asked at each opening | VERIFIED | `login_with_password` checks the local Argon2id hash first and asks the server only when that fails (`crates/core/src/auth/service.rs:314-356`). A new session starts `Locked` (`service.rs:199-211`). `cargo test -p icmed-core --lib`: 110 passed. UAT tests 2 and 4 passed. |
| 3  | SC3: the app shows the logged-in unit, and online login also obtains a signed token | VERIFIED | Header uses `UNIT_NAMES` (`src/types/session.ts`). After a password login, `fetch_token` starts one background thread that calls `obtain_token` (`src-tauri/src/commands.rs:211-226`, `service.rs:373-418`). The Worker signs HS256 tokens valid for 12 hours (`worker/src/auth.ts`). UAT test 3 passed. The thread has no automated test (see Warnings and Info). |
| 4  | SC4: a client with a valid token can push a batch and pull it back in seq order; requests without a token are refused | VERIFIED | `npm --prefix worker test`: 82 of 82 passed in this pass. Push assigns `seq` from `sync_counter` in the same `db.batch()` as each write (`worker/src/sync.ts`). `requireToken` returns 401 for missing, forged, expired, revoked or deleted-user tokens (`worker/src/auth.ts`). Live: `GET https://icmed-api.ishaclinic.workers.dev/sync/pull` with no token returned 401. |
| 5  | SC5: more than 500 rows, including rows pushed together, come back exactly once with none skipped | VERIFIED | `worker/test/paging.test.ts` pushes 400 groups of three rows (1,200 rows, one `updated_at`) in batches of 25 and checks each id comes back once in rising seq. Pages hold `PULL_MAX_ROWS = 100` (`worker/src/schema.ts`), below the requirement's 500 cap; UAT test 7 approved the lower size. |
| 6  | REQ-project-scaffold: Tauri v2 desktop app on Windows 11 with Vue 3 UI, Rust-managed SQLite and a data-adapter layer; one `.db` file in WAL mode | VERIFIED | `src-tauri/Cargo.toml` and `tauri.conf.json` (identifier `com.icmed.clinic`, NSIS target). No file outside `src/adapters/desktop.ts` imports `@tauri-apps/` (grep, non-test files). `desktop.ts` invokes the same command names as `generate_handler!` in `src-tauri/src/lib.rs:46-62`. Release installer built and tested (UAT 1). |
| 7  | REQ-schema: `patients`, `case_files`, `visits` and `users` have `id`, `clinic_id`, `updated_at`, `deleted_at`; local tables also have `sync_status`; no `blood_group` or `allergies` | VERIFIED | `worker/migrations/0001_initial.sql` (D1) and `crates/core/migrations/0001_initial.sql` (local, asserted column by column in `db.rs` tests). Neither schema contains `blood_group`, `allergies` or any foreign key. |
| 8  | REQ-schema: the Worker gives each accepted change a server-assigned, always-increasing seq, which is the pull cursor; seq and updated_at are indexed on every synced table | VERIFIED | `sync.ts` bumps `sync_counter` in the same batch as the upsert. Indexes `*_seq` and `*_updated_at` on `patients`, `case_files`, `visits` (`0001_initial.sql` lines 24-25, 37-38, 53-54). Cursor is the seq of the last row returned (`sync.ts` GET `/pull`). |
| 9  | REQ-schema: each pull returns at most 500 rows; the Worker accepts pushed batches and serves pulls; `users` is never synced | VERIFIED | `PULL_MAX_ROWS = 100` (at most 500). `pullSql` and `upsertSql` take table and column names only from the `rowSchemas` allowlist. `users` is absent from `rowSchemas` (`worker/src/schema.ts`). |
| 10 | Newest edit wins; an older or equal edit is rejected and the winning row is returned | VERIFIED | Upsert applies only `WHERE excluded.updated_at > table.updated_at`; rejected rows get their winning row back (`worker/src/sync.ts`). `worker/test/sync.test.ts` passed. |
| 11 | A pulled page and its cursor are saved together or not at all; a visit arriving before its case file is stored | VERIFIED | `apply_page` runs every row and the `pull_cursor` write in one transaction (`crates/core/src/sync.rs:10-67`). Tests `a_failing_row_keeps_nothing_from_the_page_and_the_old_cursor` and `applies_a_visit_before_its_case_file_and_patient` are in the 110 passing core tests. |
| 12 | Passwords and recovery codes are stored on the PC only as Argon2id hashes | VERIFIED | `crates/core/src/auth/credentials.rs` uses `Argon2::default()` (PHC string, `$argon2id$v=19$m=19456,t=2,p=1$`). The PC stores no plaintext password or recovery code (service test in the 110 passing core tests). |
| 13 | Unit accounts are created only by the developer script; the Worker has no sign-up route; passwords are never in arguments, output or the repo | VERIFIED | `authRoutes` registers only `POST /login` (`worker/src/auth.ts`); `index.ts` mounts it at `/auth`. `scripts/account.mjs` reads the password from a hidden prompt. `node --test scripts/account.test.mjs scripts/smoke.test.mjs`: 7 passed. The only `console.` call in `worker/src` logs method, path and error name (`worker/src/index.ts:15`). |
| 14 | Offline login works against the local hash; the recovery code opens one session offline and changes no stored secret | VERIFIED | `login_with_password` needs no network when the local check passes. `login_with_recovery_code` (`service.rs:359-370`) writes nothing. UAT test 2 passed. |
| 15 | Online login verifies the password on the server and issues a signed token; tokens expire and are revoked per request | VERIFIED | `obtain_token` logs in again with the password held in memory (`service.rs:373-418`). Worker: 12-hour HS256 token, `token_version` and `deleted_at` checked on every `/sync` request (`worker/src/auth.ts`). |
| 16 | A password changed in the cloud is picked up at the next online login, and the old password then stops working on the PC | VERIFIED | `login_with_password` rewrites the local hash after a server success (`service.rs:338-349`). A definite refusal from `obtain_token` sets `password_invalidated` and the password-changed notice (`service.rs:407-415`). UAT test 3 passed. |
| 17 | Setup downloads every record, is marked complete only when finished, and can be run again safely | VERIFIED | `begin_setup` pulls from cursor 0 and applies each page (`service.rs:214-274`); `finish_setup` writes the setup flag in one transaction (`service.rs:276-297`). `node scripts/core-integration.mjs` run in this pass: `setup_downloads_what_the_worker_holds ... ok`, 1 passed, against the real Worker code on a local `wrangler dev`. |
| 18 | Reset this PC needs the password or recovery code and a typed RESET; it refuses unsent changes and keeps the old file | VERIFIED | `reset_pc` checks confirmation, secret, then `count_pending` (`service.rs:421-445`). `replace_database` renames `clinic.db` to `clinic-reset-<UTC>.db` and never deletes it (`service.rs:449-484`). UAT test 4 passed. |
| 19 | Login is asked each time the app opens and lasts until the app closes; no idle timeout, lock or logout | VERIFIED | Session lives in memory only; startup state is `Locked` (`service.rs:199-211`). A search of `src-tauri/src`, `crates/core/src` and `src` for idle, logout and session-timeout code found nothing. UAT test 2 passed. |
| 20 | New rows take `clinic_id` from the login session, never from the UI | VERIFIED | `new_row_meta` (`service.rs:487-495`) supplies the unit; patients use it (`crates/core/src/patients.rs:236` onward). Visits use it too (`crates/core/src/visits.rs:100-131`), which closes the item the earlier report deferred to Phase 3. |
| 21 | The Vasna and Vadodara accounts exist in production and each logs in with its own unit | VERIFIED | UAT test 5 passed (both units set up against production; header names the right unit). Scripted accounts from `scripts/account.mjs` (plan 01-09). Not re-queried in this pass (see Behavioral Spot-Checks). |
| 22 | The release build carries the production HTTPS address; a debug build never reads `api-url.txt`; a release build without an https address fails | VERIFIED | `src-tauri/build.rs` asserts `https://` for release and uses `http://127.0.0.1:8787` for debug. `src-tauri/api-url.txt` holds `https://icmed-api.ishaclinic.workers.dev`. `server.rs` refuses plain http except loopback. |
| 23 | Repository rules: LF line endings in every checkout; secrets, databases and build output ignored; development runs use their own data folder | VERIFIED | `git check-attr eol` gives `eol: lf` for `scripts/dev-env.sh` and `worker/src/index.ts`. `git check-ignore` lists `node_modules`, `dist`, `target`, `clinic.db`, `worker/.dev.vars`; `worker/.dev.vars.example` is not ignored. `src-tauri/src/lib.rs:23-25` sets `com.icmed.clinic.dev` in debug builds. |

**Score:** 23/23 truths verified (0 failed, 0 override, 0 behavior-unverified)

### Deferred Items

| # | Item | Addressed In | Evidence |
|---|------|-------------|----------|
| 1 | Home shows an empty Today's visits area after login (plan 01-07, D-13). Phase 2 replaced it with the patient list. | Phase 5 | ROADMAP Phase 5 success criterion 1 |

### Required Artifacts

Every artifact in the eleven PLAN files exists. The `verify.artifacts` checks were not re-run through the tool; the artifacts were read directly in this pass: the D1 and local migrations, `auth.ts`, `sync.ts`, `schema.ts`, `password.ts`, `index.ts`, `db.rs`, `sync.rs`, `server.rs`, `service.rs`, `lib.rs`, `build.rs`, `desktop.ts`, `api-url.txt`, `tauri.conf.json` and `worker/wrangler.jsonc`.

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `src/adapters/desktop.ts` | `src-tauri/src/commands.rs` | `invoke` command and argument names | WIRED | `get_session`, `begin_setup`, `finish_setup`, `login_with_password`, `login_with_recovery_code`, `reset_pc`, `close_app` all match their Rust handlers. |
| `src-tauri/src/lib.rs` | `ClinicCore` on `clinic.db` | `app.manage` in `setup` | WIRED | Opens `app_local_data_dir()/clinic.db`; a failure still opens the window with `startup_error`. |
| `crates/core/src/auth/service.rs` | Worker `/auth/login`, `/sync/pull` | `HttpServerApi` (reqwest blocking) | WIRED | `core-integration.mjs` passed against the real Worker code. |
| `crates/core/src/sync.rs` | `crates/core/src/db.rs` | `pull_cursor` in the same transaction as row upserts | WIRED | `sync.rs:64` writes the cursor inside the transaction opened at `sync.rs:12`. |
| `worker/src/index.ts` | `requireToken`, `syncRoutes` | mounted at `/sync` | WIRED | `app.use('/sync/*', requireToken)` then `app.route('/sync', syncRoutes)`. |
| `worker/wrangler.jsonc` | `worker/src/index.ts` | `main` entry | WIRED | Production and staging bindings present; `icmed-api-staging` in the staging environment. |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| `AppHeader` / `LoginView` | unit name | `clinic_id` in `app_meta`, returned by `get_session` | Yes | FLOWING |
| `SetupView` | records count, recovery code | `begin_setup` progress and result | Yes (Rust download loop) | FLOWING |
| `src-tauri` `get_session` | session state | `ClinicCore::session_state` reading `app_meta` | Yes | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Rust core library tests | `cargo test -p icmed-core --lib` (after `source scripts/dev-env.sh`) | 110 passed | PASS |
| Rust client against real Worker code | `node scripts/core-integration.mjs` | `setup_downloads_what_the_worker_holds ... ok`, 1 passed; Worker stopped; temp folder removed | PASS |
| Worker tests | `npm --prefix worker test` | 5 files, 82 passed | PASS |
| Script tests | `node --test scripts/account.test.mjs scripts/smoke.test.mjs` | 7 passed | PASS |
| Production refuses unauthenticated pull | `GET https://icmed-api.ishaclinic.workers.dev/sync/pull` (no token) | HTTP 401 | PASS |
| UI test suite | `npm test` | Not run: root `node_modules` is incomplete (see Warning W1). The last recorded run passed 199 tests. | Not re-run |
| Installed-app flows | UAT 1-7 in `01-UAT.md` (user-run, recorded passed) | 7 of 7 passed | Covered by UAT |
| Desktop dev window smoke | `node scripts/app-smoke.mjs` | Not re-run in this pass: it rebuilds the debug app and opens desktop windows. Recorded pass in the 01-11 and 01-08 summaries; installed-app flows are covered by UAT 1-4. | Covered by UAT |

Production was queried with one unauthenticated GET only. No login attempt was made, so no failed-attempt counter changed.

### Probe Execution

No `probe-*.sh` files are declared in any of the eleven PLAN files or eleven SUMMARY files read in this pass.

### Requirements Coverage

| Requirement | Source Plans | Description | Status | Evidence |
|-------------|--------------|-------------|--------|----------|
| REQ-project-scaffold | 01, 03, 04, 08, 10, 11 | Tauri v2 on Windows 11, Vue 3, Rust SQLite, adapter layer, one WAL `.db` file | SATISFIED | Truths 6, 22, 23 |
| REQ-schema-and-sync-api | 02, 03, 05, 06, 09 | Full schema in local SQLite and D1; Worker push/pull API; token rejection | SATISFIED (with a note on UUIDv4, Warning W2) | Truths 4, 5, 7-11, 17 |
| REQ-unit-login | 02, 03, 04, 06, 07, 08, 09, 10 | Unit ID and password login (Vasna, Vadodara), offline and online; unit identity from login | SATISFIED | Truths 2, 3, 12-16, 18-21 |

**Orphan check:** REQUIREMENTS.md maps exactly these three IDs to Phase 1, and all three are marked `[x]`. No Phase 1 ID is missing from the plan frontmatter, and no plan claims an ID outside this set. Requirements for Phases 2 to 6 are not orphans of this phase.

### Test Quality Audit

| Test File | Linked Req | Active | Skipped | Circular | Assertion Level | Verdict |
|-----------|-----------|--------|---------|----------|-----------------|---------|
| `worker/test/auth.test.ts`, `worker/test/sync.test.ts`, `worker/test/paging.test.ts`, `worker/test/schema.test.ts` | REQ-schema, REQ-unit-login | 82 across the Worker suite | 0 | None | Value and behavioral (exact id sets, lockout counts, 401 bodies) | PASS |
| `crates/core/src/**` tests | REQ-schema, REQ-unit-login | 110 | 0 | None | Value (exact column lists, index lists, stored rows) | PASS |
| `crates/core/tests/worker_integration.rs` | REQ-unit-login | 1 | 0 (one `#[ignore = "needs a Worker"]` gate, run by `core-integration.mjs`) | None | Behavioral (every synced column against a real Worker) | PASS |
| `scripts/account.test.mjs`, `scripts/smoke.test.mjs` | REQ-unit-login, REQ-schema | 7 | 0 | None | Value (fixed check hash) | PASS |

Disabled-test scan over the Phase 1 test files found no `it.skip`, `describe.skip`, `xit`, `.todo` or `#[ignore]` without a reason. The fixed check hash in the tests is an independent hand-set value, not generated by the code under test.

### Decision Coverage

`check.decision-coverage-verify` against `01-CONTEXT.md`: 21 of 21 trackable decisions honored by shipped artifacts. Non-blocking; no effect on status.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src-tauri/src/commands.rs` | 212 | `static RUNNING` guard in `fetch_token` is never cleared when the thread ends | Info | See Info I1 |
| `worker/src/schema.ts` | 7 | `shortcut:` comment: pull pages limited by rows, not bytes | Info | Documented limit with an upgrade condition (long notes could make a pull too large). Not a gap. |
| `crates/core/src/auth/credentials.rs` | 22 | `XXXX-XXXX-XXXX-XXXX` in a doc comment | Info | A format example, not a debt marker. No TBD, FIXME or unreferenced XXX markers in Phase 1 code. |
| `src/adapters/memory.ts` | - | Literal `preview-only` password | Info | Imported only in the dev branch; `dist/` contains no `preview-only` string (grep exit 1). |

### Human Verification

None open. `01-UAT.md` (updated 2026-12-28T11:04:50Z) records 7 of 7 items as passed:

1. Install, open, set up online, print recovery code, check the database folder (pass)
2. Offline: wrong password refused, right password opens Home, recovery code works and the password still works after it (pass)
3. Password reset with the account script: old password once with the notice, then new only (pass)
4. Second start focuses the first window, 125% and 150% scaling, reset and setup again, uninstall and reinstall (pass)
5. Setup as vasna and as vadodara against production (pass)
6. Browser preview screens on the dev server (pass)
7. Staging CPU decision: lower the pull page to 100 rows, measured push 7 ms, login 9 ms (pass)

The decision tree in Step 9 was applied with these items counted as recorded results. No item is left open. Checks that were not re-run in this pass (the UI suite and the desktop smoke) are covered by UAT or flagged under Warnings.

### Warnings

**W1. Root `node_modules` is incomplete on this PC (decision requested).** `node_modules/.bin` is empty and `node_modules/vitest` is absent, although `package-lock.json` lists `vitest` 5.1.2. Because of this, `npm test`, `npm run build` (vite and vue-tsc), `npm run verify` and the installer build step (`npm run app:build` runs `npm run build` first) cannot run on this checkout right now. The Worker install is intact (its suite ran). I did not run `npm ci`, because it rewrites the local install. Decision: restore the root install with `npm ci` now, or leave it until the next build. The 199 UI tests were not re-run in this pass.

**W2. The Worker does not enforce UUIDv4 for ids (requirement wording).** REQ-schema-and-sync-api says ids are UUIDv4. The Worker checks ids with zod `z.uuid()`, whose regex in `worker/node_modules/zod` accepts RFC 4122 versions 1 to 8. PCs generate v4 ids (`Uuid::new_v4` in `service.rs:491`, `patients.rs:272`, `visits.rs:194`), so no stored data is affected today. To enforce the wording, use a v4-only validator in `worker/src/schema.ts`. Decision: whether to tighten it.

**W3. Password minimum removed (user decision, recorded in 01-09).** The login body accepts 1 to 256 characters (`worker/src/auth.ts`, `scripts/account.mjs`). The 10-character minimum in plan 01-02 (threat T-01-03) is superseded. The lockout remains: 10 failures lock an account for 15 minutes, about 960 guesses a day per account against a public endpoint. This is not a gap against the requirement, which sets no length. It is flagged so it stays visible.

**W4. Sync limits differ from the plans.** `PUSH_MAX_ROWS` is 25 (`worker/src/schema.ts`), not 100 as in the 01-05 summary, which is now stale. Pull pages hold 100 rows, not 500 (UAT 7; still within the requirement's cap of 500). The 01-09 run showed zero CPU margin at 25 rows (highest captured push 10 ms against the 10 ms limit); UAT 7 later measured push max 7 ms with about 2 KB notes. The Phase 4 push client must send at most 25 rows and 1 MiB per push.

**W5. Checklist names the wrong installer file.** `docs/windows-checklist.md` line 12 names `icmed_0.1.0_x64-setup.exe`, but the file in Downloads is `icmed_1.0.0-beta_x64-setup.exe` (3,170,444 bytes). Line 13 records SHA-256 `bb6df06d...`, which matches the file on disk. The 01-10 summary records a different hash (`a34e8bb1...`, 3,171,041 bytes) from an earlier build, so that summary is stale.

### Info

**I1.** `commands.rs:212`: the `RUNNING` flag in `fetch_token` is never reset when the thread ends. It is harmless today, because a password login opens the session once per process and reset returns through setup, not through a login. A future logout or relock would silently skip token fetching. Shortcut: clear the flag when the thread exits, once that path exists.

**I2.** The background `fetch_token` thread and the `session-changed` event have no automated test. UAT test 3 covers the behavior.

**I3.** The working-tree `.gitattributes` adds one unrelated line, `graphify-out/graph.json merge=graphify`. HEAD already carries `* text=auto eol=lf`, so the line-ending rule holds.

### Gaps Summary

None. Every must-have resolves to VERIFIED, with no FAILED items, no overrides and no behavior-unverified truths. The phase goal holds on the current tree. The Warnings above are decisions for the user, not gaps against the goal.

---

_Verified: 2026-12-30T07:11:25Z_
_Verifier: Claude (gsd-verifier)_
