---
phase: 01-foundation-and-unit-login
verified: 2026-12-30T12:41:18Z
status: passed
score: 46/46 must-haves verified (0 FAILED, 0 UNCERTAIN; 1 deferred item excluded)
behavior_unverified: 0
overrides_applied: 0
covered_files: [".gitattributes",".gitignore",".planning/phases/01-foundation-and-unit-login/01-01-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-01-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-02-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-02-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-03-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-03-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-04-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-04-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-05-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-05-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-06-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-06-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-07-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-07-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-08-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-08-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-09-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-09-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-10-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-10-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-11-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-11-SUMMARY.md","Cargo.toml","crates/core/migrations/0001_initial.sql","crates/core/src/auth/credentials.rs","crates/core/src/auth/service.rs","crates/core/src/db.rs","crates/core/src/patients.rs","crates/core/src/server.rs","crates/core/src/sync.rs","crates/core/src/visits.rs","docs/windows-checklist.md","scripts/account.mjs","scripts/smoke.mjs","src-tauri/api-url.txt","src-tauri/build.rs","src-tauri/capabilities/default.json","src-tauri/src/commands.rs","src-tauri/src/lib.rs","src-tauri/tauri.conf.json","src/App.vue","src/adapters/desktop.ts","src/views/HomeView.vue","worker/migrations/0001_initial.sql","worker/src/auth.ts","worker/src/index.ts","worker/src/password.ts","worker/src/schema.ts","worker/src/sync.ts","worker/test/sync.test.ts","worker/wrangler.jsonc"]
covered_digest: "v5:sha256:dd6c75ea40f92f17d39e609e3aa30459964078b52ca3a6f9faf8cbcd67ae8cf0"
re_verification:
  previous_status: passed
  previous_score: 37/37
  previous_verified: 2026-12-30T12:10:09Z
  gaps_closed: []
  gaps_remaining: []
  regressions: []
deferred:
  - truth: "After login, Home shows an empty Today's visits area for the logged-in unit (plan 01-07, D-13)"
    addressed_in: "Phase 5"
    evidence: "ROADMAP.md Phase 5 success criterion 1: 'After login, the doctor sees Today's Visits for the logged-in unit'. Phase 2 replaced the area with the patient list (src/views/HomeView.vue)."
---

# Phase 1: Foundation and Unit Login Verification Report

**Phase Goal:** The doctor can open the app on Windows 11 and log in as Vasna or Vadodara, online or offline, on top of the complete schema and sync API
**Verified:** 2026-12-30T12:41:18Z
**Status:** passed
**Re-verification:** Yes. The report of 2026-12-30T12:10:09Z was stale because `docs/windows-checklist.md` changed. It had no `gaps:` section, so this pass is a full check of the must-haves, not a gap-closure pass.

## Bottom Line

The phase goal is still achieved. Since the previous report, the only non-planning changes are one line of `docs/windows-checklist.md` (long patient names now wrap, Phase 4 section) and the matching Phase 2 change in `src/views/CaseFileView.vue` and its test. No Phase 1 login, schema, sync or shell code changed. The checklist wording matches the code (`h1.name` uses `white-space: normal`). No ellipsis override is carried.

## Evidence Run in This Pass

| Check | Result |
|-------|--------|
| `npm test` | 499 passed, 17 files |
| `npm --prefix worker test` | 83 passed, 5 files |
| `node --test scripts/account.test.mjs scripts/smoke.test.mjs` | 7 passed |
| `cargo test --workspace` | 166 passed, 0 failed, 2 ignored (need a running Worker) |
| `npm run typecheck`, `npm --prefix worker run typecheck` | clean |
| `verify.artifacts` and `verify.key-links` on all 11 plans | all passed |

Not run: the full build, clippy, `scripts/core-integration.mjs`, the app smoke test, and any Cloudflare or production call. Real-window and production behavior rests on the user-recorded UAT (`01-UAT.md`, 9 of 9 passed; tests 8 and 9 are H1 and H2), used as recorded.

## Goal Achievement

### Observable Truths

Rows 1 to 5 are the ROADMAP success criteria; the rest come from the requirements and PLAN `must_haves`.

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | SC1: app installs, opens and creates a WAL SQLite file | VERIFIED | `crates/core/src/db.rs` `open_db` sets WAL and errors otherwise; `src-tauri/src/lib.rs` opens `app_local_data_dir()/clinic.db`. UAT 1, 9. |
| 2 | SC2: offline login after online setup; wrong password refused; login asked at each opening | VERIFIED | `service.rs` `login_with_password` checks the local hash first; `session_state` starts `Locked`. Test `the_right_password_opens_at_once_even_offline` passed. UAT 2, 9. |
| 3 | SC3: the unit is shown; online login also obtains a signed token | VERIFIED | `AppHeader.vue` shows the unit; `obtain_token`; `worker/src/auth.ts` signs with a 12 h lifetime. UAT 3. |
| 4 | SC4: a valid token pushes and pulls in seq order; no token is refused | VERIFIED | `worker/src/sync.ts`, `requireToken`, mounted on `/sync/*`. Worker tests passed. UAT 8 (production 401). |
| 5 | SC5: more than 500 rows come back once each, none skipped | VERIFIED | `PULL_MAX_ROWS` 100; `worker/test/paging.test.ts` 1,200-row test passed. |
| 6 | Tauri v2 on Windows 11, Vue 3, Rust SQLite, adapter layer | VERIFIED | `tauri.conf.json`, workspace with Tauri-free `crates/core`, `src/adapters/`. |
| 7 | No Vue component calls Tauri `invoke` | VERIFIED | Only `src/adapters/desktop.ts` imports `@tauri-apps/`; a boundary test in `adapters.test.ts` passed. |
| 8 | One `.db` file in WAL mode, plain SQLite (D-09) | VERIFIED | `db.rs`. |
| 9 | LF endings; secrets, databases and build output ignored | VERIFIED | `.gitattributes`, `.gitignore`; no such file is tracked (only `.dev.vars.example`). |
| 10 | Release build needs https; debug build never reads `api-url.txt` | VERIFIED | `src-tauri/build.rs`; `api-url.txt` holds the https production address. |
| 11 | Development runs use their own data folder | VERIFIED | `lib.rs` switches to `com.icmed.clinic.dev` (or `.dev2`). |
| 12 | Installer built and available to the user | VERIFIED | `Downloads\icmed_1.0.0-beta_x64-setup.exe` hashed in this pass: SHA-256 `bb6df06d...`, equal to the checklist. |
| 13 | Full local and D1 schemas with `id`, `clinic_id`, `updated_at`, `deleted_at`; local `sync_status` | VERIFIED | Both `0001_initial.sql` files; schema tests passed. |
| 14 | No `blood_group` or `allergies`; no foreign keys | VERIFIED | Grep over migrations and sources finds none. |
| 15 | Each accepted change gets an increasing seq, the pull cursor | VERIFIED | `sync.ts` bumps `sync_counter` in the same batch as the upsert. |
| 16 | `seq` and `updated_at` indexed on every synced D1 table | VERIFIED | `worker/migrations/0001_initial.sql`. |
| 17 | Each pull returns at most 500 rows | VERIFIED | 100 per page. |
| 18 | Worker accepts pushes, serves pulls, rejects requests without a valid token | VERIFIED | `sync.ts`, `auth.ts`; tests passed. |
| 19 | `users` is never synced | VERIFIED | Push and pull use only the `TABLES` allowlist. |
| 20 | Newest edit wins; a rejected edit returns the winning row | VERIFIED | `upsertSql` `WHERE excluded.updated_at > ...`; rejected rows read back; tests passed. |
| 21 | A pushed new row must carry the caller's `clinic_id` | VERIFIED | `sync.ts` returns 403 `forbidden_clinic` before the batch write; tests passed. |
| 22 | Ids are UUIDs; the PCs generate v4 (REQUIREMENTS.md, amended) | VERIFIED | `Uuid::new_v4()` in `new_row_meta`. The Worker's `z.uuid()` also accepts other versions, as accepted earlier. |
| 23 | Login lasts until the app closes; no timeout | VERIFIED | Session in memory; grep finds no idle or auto-lock code. UAT 2. |
| 24 | Offline login makes no server call | VERIFIED | `login_with_password` returns before `server.login` when the hash matches. Test passed. |
| 25 | Online login verifies on the server and receives a token | VERIFIED | `server.rs`, `service.rs`, `auth.ts`. UAT 3. |
| 26 | New rows take `clinic_id` from the session, never from the UI | VERIFIED | `new_row_meta`; test `new_rows_are_tagged_with_the_sessions_unit` passed. |
| 27 | Vasna and Vadodara accounts exist in production | VERIFIED (recorded) | UAT 5. Not re-queried. |
| 28 | A changed cloud password works at the next online login; the old one then stops | VERIFIED | Tests `a_new_cloud_password_replaces_the_old_one` and `a_password_the_server_refuses_stops_working_at_the_next_start` passed. UAT 3. |
| 29 | Recovery code opens one offline session and changes nothing | VERIFIED | Test `the_recovery_code_opens_offline_and_changes_nothing` passed. UAT 2, 9. |
| 30 | No idle timeout (D-10) | VERIFIED | As row 23. |
| 31 | Reset needs a secret and RESET, refuses unsent changes, keeps the old file | VERIFIED | `reset_pc`, `ResetDialog.vue`; the four reset tests passed. UAT 4. |
| 32 | Setup downloads every page and is complete only when finished | VERIFIED | `begin_setup` downloads from cursor 0; `finish_setup`; tests passed. |
| 33 | A pulled page and its cursor are saved together or not at all | VERIFIED | `sync.rs` `apply_page`, one transaction; tests passed. |
| 34 | A visit that arrives before its case file is stored | VERIFIED | No foreign keys; test in `sync.rs` passed. |
| 35 | Argon2id hashes on the PC; salted SHA-256 on the Worker (D-18) | VERIFIED | `credentials.rs`, `password.ts`; tests passed. |
| 36 | The account script never takes a password argument | VERIFIED | Script tests passed. |
| 37 | A second start focuses the first window | VERIFIED | Single-instance plugin registered first. UAT 4. |
| 38 | Accounts come only from the developer script; re-running it resets and revokes tokens (D-01, D-06) | VERIFIED | `authRoutes` has one POST (login); `account.mjs` increments `token_version`; `requireToken` checks it. |
| 39 | The header shows the unit in the same teal for both units (D-12) | VERIFIED | `AppHeader.vue` `.unit` uses `--color-accent`. |
| 40 | Form controls work by keyboard, with visible labels and text errors | VERIFIED | Component tests passed; UAT 6. |
| 41 | No wrong-screen flash; setup asks unit ID and password; daily login asks password only (D-05, D-11) | VERIFIED | `App.vue` renders only when route matches session; `SetupView.vue`, `LoginView.vue`; view tests passed. |
| 42 | Setup shows the recovery code once, can print it, needs confirmation (D-07) | VERIFIED | `SetupView.vue` print button and checkbox. UAT 1. |
| 43 | Login never freezes the window; server contact is in the background | VERIFIED | `commands.rs` uses `spawn_blocking`; `sync_soon` and `start_sync` run on their own threads. UAT 3. |
| 44 | The real client completes setup against the real Worker | VERIFIED | UAT 3 and 5 (production). The two gated Rust tests were not run (see Test Quality). |
| 45 | Local build recipe, Windows checklist and setup guide with commands exist (D-15, D-16, D-19) | VERIFIED | `docs/windows-checklist.md`, `docs/cloudflare-setup.md`. |
| 46 | Rust 1.89 or later with MSVC; core crate does not depend on Tauri | VERIFIED | `rustc -vV`: 1.101.0, `x86_64-pc-windows-msvc`; `crates/core/Cargo.toml` has no Tauri dependency; workspace tests compiled. |

**Score:** 46/46 (0 present, behavior-unverified).

Process statements in the plans (package list and Rust install approved before installing, work committed locally) are history that code cannot show. 01-01-SUMMARY and 01-11-SUMMARY record the approvals. They are not counted in the score.

### Deferred Items

| # | Item | Addressed In | Evidence |
|---|------|-------------|----------|
| 1 | Home shows an empty Today's visits area after login (D-13) | Phase 5 | `ROADMAP.md` Phase 5 success criterion 1. Phase 2 put the patient list there. |

### Required Artifacts, Key Links and Data Flow

Every artifact and key link declared in the 11 plans passed the automated check: nothing is MISSING, STUB or NOT_WIRED. The unit name flows from `app_meta` through `session_state`, `get_session` and `desktop.ts` to the header and login screen (FLOWING, by reading).

### Behavioral Spot-Checks and Probes

See "Evidence Run in This Pass". No probe is declared or present for this phase.

### Requirements Coverage

All 11 PLAN `requirements:` lists contain only these three IDs. Each is defined in `.planning/REQUIREMENTS.md` and mapped to Phase 1 in its traceability table. No ID is orphaned.

| Requirement | Source Plans | Status | Evidence |
|-------------|-------------|--------|----------|
| REQ-project-scaffold | 01-01, 01-03, 01-04, 01-08, 01-10, 01-11 | SATISFIED | Rows 1, 6 to 12, 46. |
| REQ-schema-and-sync-api | 01-02, 01-03, 01-05, 01-06, 01-09 | SATISFIED | Rows 13 to 22. |
| REQ-unit-login | 01-02, 01-03, 01-04, 01-06, 01-07, 01-08, 01-09, 01-10 | SATISFIED | Rows 2, 3, 23 to 44. |

### Test Quality Audit

| Item | Finding |
|------|---------|
| Disabled tests | 2 `#[ignore]` tests in `crates/core/tests/worker_integration.rs` ("needs a Worker"). WARNING only: other active tests and UAT 3 and 5 cover the requirement. |
| Gap in the recorded H1 run | `npm run verify` does not call `scripts/core-integration.mjs`, so "every suite passed" did not include those two tests. |
| Untested error path | No test found for the reset rollback where the new database fails to open after the rename (`service.rs` `replace_database`). The rename-failure and existing-file paths are tested. |
| Circular tests / weak assertions | None seen in the files read. |

### Decision Coverage

All trackable CONTEXT.md decisions are honored by shipped artifacts (21 of 21).

## Anti-Patterns and Notes

No `TBD`, `FIXME`, `XXX`, `todo!` or skipped JavaScript test was found. No blocker.

| Severity | Note |
|----------|------|
| Correction | The previous report's F3 said `core:window:allow-destroy` was unused and suggested removing it. That is wrong: the close handler in `src/adapters/desktop.ts` destroys the window, and `desktop.test.ts` asserts the `plugin:window|destroy` call. Keep the permission; removing it would break closing the window. The plans' "core:default only" wording is out of date. |
| Warning (Phase 2 scope) | The patient list still pages with `OFFSET` (`patients.rs`, review WR-06), so a patient added elsewhere can repeat a row. No Phase 1 must-have covers it. |
| Info | The checklist "Build under test" table still names `icmed_0.1.0_x64-setup.exe`; the file on disk was renamed to `icmed_1.0.0-beta_x64-setup.exe` (same hash). Windows still shows 0.1.0 for it, as the table says. |
| Info | The password minimum was removed by the user's decision (1 to 256 characters; lockout unchanged). |

## Human Verification Required

None. The `<human-check>` blocks in plans 01-07 and 01-10 are recorded as pass in UAT tests 1 to 4 and 6; H1 and H2 are UAT tests 8 and 9. UAT 9 was run on a build before the `CaseFileView.vue` style change, which does not touch login.

## Gaps Summary

None.

---

_Verified: 2026-12-30T12:41:18Z_
_Verifier: Claude (gsd-verifier)_
