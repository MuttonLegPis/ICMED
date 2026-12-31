---
phase: 01-foundation-and-unit-login
verified: 2026-12-31T06:17:40Z
status: passed
score: 47/47 must-haves verified (0 FAILED, 0 UNCERTAIN)
behavior_unverified: 0
overrides_applied: 0
covered_files: [".gitattributes",".gitignore",".planning/phases/01-foundation-and-unit-login/01-01-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-01-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-02-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-02-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-03-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-03-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-04-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-04-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-05-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-05-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-06-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-06-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-07-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-07-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-08-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-08-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-09-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-09-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-10-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-10-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-11-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-11-SUMMARY.md","Cargo.toml","crates/core/Cargo.toml","crates/core/migrations/0001_initial.sql","crates/core/migrations/0002_last_visit.sql","crates/core/src/auth/credentials.rs","crates/core/src/auth/service.rs","crates/core/src/auth/service_tests.rs","crates/core/src/db.rs","crates/core/src/patients.rs","crates/core/src/server.rs","crates/core/src/sync.rs","crates/core/src/visits.rs","docs/cloudflare-setup.md","docs/windows-checklist-history.md","docs/windows-checklist.md","scripts/account.mjs","scripts/smoke.mjs","src-tauri/api-url.txt","src-tauri/build.rs","src-tauri/capabilities/default.json","src-tauri/src/commands.rs","src-tauri/src/lib.rs","src-tauri/tauri.conf.json","src/App.vue","src/adapters/desktop.ts","src/components/AppHeader.vue","src/components/ResetDialog.vue","src/views/HomeView.vue","src/views/LoginView.vue","src/views/SetupView.vue","worker/migrations/0001_initial.sql","worker/src/auth.ts","worker/src/index.ts","worker/src/password.ts","worker/src/schema.ts","worker/src/sync.ts","worker/test/sync.test.ts","worker/wrangler.jsonc"]
covered_digest: "v5:sha256:1967dcdc8cea4c673b3c9ff1fab9bcd0d9b489ce152b32cd6a0d3238303c4eae"
re_verification:
  previous_status: passed
  previous_score: 47/47
  previous_verified: 2026-12-31T06:01:17Z
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 1: Foundation and Unit Login Verification Report

**Phase Goal:** The doctor can open the app on Windows 11 and log in as Vasna or Vadodara, online or offline, on top of the complete schema and sync API
**Verified:** 2026-12-31T06:17:40Z (HEAD `4bcc265`)
**Status:** passed
**Re-verification:** Yes. The previous report was stale: commits `faf6b01..4bcc265` changed covered files. It had no `gaps:` section; this pass checked what those commits touch and regression-checked the rest.

## Bottom Line

The phase goal is still achieved. Later phases changed files this phase covers, but no Phase 1 behavior broke. Setup, recovery and reset behave as before. One login change: when the server faults while this PC is online, the password dialog (and the login screen once the old password is known dead) now says it is a server error, not that the PC is offline.

Deliberate changes by later phases (evolution, not regressions):

| Change | Effect on Phase 1 |
|--------|-------------------|
| Deletions no longer follow "newest edit wins" (`worker/src/sync.ts`, `crates/core/src/sync.rs`) | Text is still newest-wins. A delete or restore is taken whatever its stamp, so a trashed row is not revived by a stale edit. |
| Second local migration `0002_last_visit.sql` | One index. A test confirms a first-version file upgrades and keeps its rows. |
| Today's visits now lists real visits | The item deferred by the previous report (D-13) is now delivered and counted (row 47). |
| Backups, Trash, settings, search, shortcuts | Added around login. Shortcuts do nothing before login (`App.vue` returns when there is no unit). |
| Latest fixes: a reset PC starts with a fresh Home, the account script names the production environment (`--env=`), a release build prints its server address, the smoke script accepts only a `workers.dev` staging host, the unused `backup` feature of `rusqlite` is gone | All tighten Phase 1 behavior. Backups use `VACUUM INTO`, not that feature. |
| Checklist rewritten; earlier rounds moved to `windows-checklist-history.md` | The installer build recipe now lives only in the history file (see Notes). |

## Evidence

Run today on the current code by the coordinator, reported to this verifier and not rerun:

| Check | Result |
|-------|--------|
| `npm run verify` | 849 web, 116 Worker, 236 Rust passed |
| Core integration (Rust client against a local Worker) | 11/11 |
| App smoke test (real window) | passed |

Run by this verifier:

| Check | Result |
|-------|--------|
| `verify.artifacts` and `verify.key-links` on all 11 plans | all passed |
| `wrangler d1 execute DB --env= --local` on a scratch database | accepted, exit 0 (the `--remote` form was not run) |
| Decision coverage | 21 of 21 honored |
| Installer SHA-256 in Downloads | `bb6df06d...`, equal to the recorded value |
| `icmed-staging.exe` in the working tree | rebuilt from `4bcc265` (`2bb4ed56...`, as in `docs/recheck.md`), not committed |
| Debt markers (`TBD`, `FIXME`, `XXX`) and skipped JS tests in source | none |

Not done: no Cloudflare or production call, and the installed app's data folder was not touched.

Evidence from people: `01-UAT.md` 9/9 (2026-12-28), and the two-PC checks in `docs/windows-checklist.md`, reported "all as expected" on 2026-12-31 on a build from `0590907`. Later source changes include the login error message above; the automated suites cover them. `docs/recheck.md` (R1 to R4) asks a person to recheck the latest build and is not yet ticked. R4 is the only one near login, and its behavior is tested automatically.

## Goal Achievement

### Observable Truths

Rows 1 to 5 are the ROADMAP success criteria; the rest come from the requirements and PLAN `must_haves`.

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | SC1: app installs, opens and creates a WAL SQLite file | VERIFIED | `db.rs` `open_db` requires WAL; app smoke checks `journal_mode`; UAT 1, 9. |
| 2 | SC2: offline login after online setup; wrong password refused; login asked at each opening | VERIFIED | `login_with_password` checks the local hash first; session is in memory. Test `the_right_password_opens_at_once_even_offline`; app smoke offline steps; UAT 2, 9. Server faults: `a_server_fault_with_the_internet_up_is_not_reported_as_offline`. |
| 3 | SC3: the unit is shown; online login also obtains a signed token | VERIFIED | `AppHeader.vue` `.unit`; `obtain_token`; `auth.ts`. Checklist S2. |
| 4 | SC4: a valid token pushes and pulls in seq order; no token is refused | VERIFIED | `sync.ts` behind `requireToken`; Worker tests ("a valid token passes", "a push without a token is a 401"); UAT 8. |
| 5 | SC5: more than 500 rows come back once each, none skipped | VERIFIED | `PULL_MAX_ROWS` 100; 1,200-row Worker test. |
| 6 | Tauri v2 on Windows 11, Vue 3, Rust SQLite, adapter layer | VERIFIED | Workspace with `crates/core`, `src-tauri`, `src/adapters/`. |
| 7 | No Vue component calls Tauri `invoke` | VERIFIED | Only files in `src/adapters/` mention `@tauri-apps/`; boundary test passes. |
| 8 | One `.db` file in WAL mode, plain SQLite (D-09) | VERIFIED | `db.rs`. Backups are separate copies added by Phase 6. |
| 9 | LF endings; secrets, databases and build output ignored | VERIFIED | `.gitattributes`, `.gitignore`. One executable is tracked on purpose (see Notes). |
| 10 | Release build needs https; debug build never reads `api-url.txt` | VERIFIED | `build.rs`, unchanged. |
| 11 | Development runs use their own data folder | VERIFIED | `lib.rs`; checklist confirms `com.icmed.clinic.dev`. |
| 12 | Installer built and available to the user | VERIFIED | 1.0.0-beta installer in Downloads, hash matched. It predates Phases 2 to 6. |
| 13 | Full local and D1 schemas with `id`, `clinic_id`, `updated_at`, `deleted_at`; local `sync_status` | VERIFIED | `0001_initial.sql` files unchanged; schema tests. |
| 14 | No `blood_group` or `allergies`; no foreign keys | VERIFIED | Grep over migrations. |
| 15 | Each accepted change gets an increasing seq, the pull cursor | VERIFIED | `upsertSql` sets `seq = excluded.seq`; counter bumped in the same batch. |
| 16 | `seq` and `updated_at` indexed on every synced D1 table | VERIFIED | Worker test per record table. |
| 17 | Each pull returns at most 500 rows | VERIFIED | 100 per page. |
| 18 | Worker accepts pushes, serves pulls, rejects requests without a valid token | VERIFIED | `sync.ts`, `auth.ts`; tests. |
| 19 | `users` is never synced | VERIFIED | Push and pull use only `TABLES`. |
| 20 | Newest edit wins; a rejected edit returns the winning row | VERIFIED | `rejected` carries the stored row. Deletions are the deliberate exception above, with their own Worker tests. |
| 21 | A pushed new row must carry the caller's `clinic_id` | VERIFIED | `sync.ts` check unchanged; test "users rejects another clinic". |
| 22 | Ids are UUIDs; the PCs generate v4 | VERIFIED | `new_row_meta`. |
| 23 | Login lasts until the app closes; no timeout | VERIFIED | `session_state` over an in-memory session. |
| 24 | Offline login makes no server call | VERIFIED | Returns before `server.login` when the hash matches. |
| 25 | Online login verifies on the server and receives a token | VERIFIED | `service.rs`, `server.rs`, `auth.ts`; core integration 11/11. |
| 26 | New rows take `clinic_id` from the session, never from the UI | VERIFIED | Test `new_rows_are_tagged_with_the_sessions_unit`. |
| 27 | Vasna and Vadodara accounts exist in production | VERIFIED (recorded) | UAT 5. Not re-queried. |
| 28 | A changed cloud password works at the next online login; the old one then stops | VERIFIED | Tests `a_new_cloud_password_replaces_the_old_one`, `a_password_the_server_refuses_stops_working_at_the_next_start`; checklist A9. |
| 29 | Recovery code opens one offline session and changes nothing | VERIFIED | Test `the_recovery_code_opens_offline_and_changes_nothing`; checklist A10. |
| 30 | No idle timeout (D-10) | VERIFIED | As row 23. |
| 31 | Reset needs a secret and RESET, refuses unsent changes, keeps the old file | VERIFIED | `reset_pc`, `replace_database`; five reset tests in `service_tests.rs`, including a new file that does not open; UAT 4. |
| 32 | Setup downloads every page and is complete only when finished | VERIFIED | `begin_setup`, `finish_setup`; tests. |
| 33 | A pulled page and its cursor are saved together or not at all | VERIFIED | Test `a_failing_row_keeps_nothing_from_the_page_and_the_old_cursor`. |
| 34 | A visit that arrives before its case file is stored | VERIFIED | Test `applies_a_visit_before_its_case_file_and_patient`. |
| 35 | Argon2id hashes on the PC; salted SHA-256 on the Worker (D-18) | VERIFIED | `credentials.rs`, `password.ts`; fixed-value tests. |
| 36 | The account script never takes a password argument | VERIFIED | Script tests in `npm run verify`. |
| 37 | A second start focuses the first window | VERIFIED | Single-instance plugin; UAT 4. |
| 38 | Accounts come only from the developer script; re-running it resets and revokes tokens (D-01, D-06) | VERIFIED | `auth.ts` (login only); `token_version`; production target test in `account.test.mjs`. |
| 39 | The header shows the unit in the same teal for both units (D-12) | VERIFIED | `.unit` uses `--color-accent`. |
| 40 | Form controls work by keyboard, with visible labels and text errors | VERIFIED | Component tests; UAT 6. |
| 41 | No wrong-screen flash; setup asks unit ID and password; daily login asks password only (D-05, D-11) | VERIFIED | `App.vue` renders only when route matches session; view tests. |
| 42 | Setup shows the recovery code once, can print it, needs confirmation (D-07) | VERIFIED | `SetupView.vue`; checklist S1. |
| 43 | Login never freezes the window; server contact is in the background | VERIFIED | `spawn_blocking`; background sync thread. |
| 44 | The real client completes setup against the real Worker | VERIFIED | Core integration 11/11; app smoke. |
| 45 | Local build recipe, Windows checklist and setup guide with commands exist (D-15, D-16, D-19) | VERIFIED | `windows-checklist-history.md` section 1, `windows-checklist.md`, `cloudflare-setup.md`. |
| 46 | Rust with MSVC; core crate does not depend on Tauri | VERIFIED | Workspace built and tested today; key links passed. |
| 47 | After login, Home opens on the logged-in unit's Today's visits (D-13) | VERIFIED | `home-state.ts` default tab `today`; `HomeView.vue` calls `listTodaysVisits`; checklist S2. |

**Score:** 47/47 (0 present, behavior-unverified).

Process statements in the plans (approvals before installing, commit locally, no push) are history that code cannot show and are not counted. The user has since asked for a push.

### Required Artifacts, Key Links and Data Flow

Every artifact and key link declared in the 11 plans passed: nothing MISSING, STUB or NOT_WIRED. The unit flows from `app_meta` through `session_state`, `get_session` and `desktop.ts` to the header (FLOWING, by reading).

### Probe Execution

No probe is declared or present for this phase.

### Requirements Coverage

The PLAN `requirements:` lists contain only these three IDs, all mapped to Phase 1 in `REQUIREMENTS.md`. None is orphaned.

| Requirement | Status | Evidence |
|-------------|--------|----------|
| REQ-project-scaffold | SATISFIED | Rows 1, 6 to 12, 45, 46. |
| REQ-schema-and-sync-api | SATISFIED | Rows 13 to 22. |
| REQ-unit-login | SATISFIED | Rows 2, 3, 23 to 44, 47. |

### Test Quality Audit

| Item | Finding |
|------|---------|
| Ignored tests | 11 Worker tests in `worker_integration.rs` are ignored by `cargo test` and were run today through the integration script (11/11). One `patients.rs` test is a 100,000-patient timing test (not a Phase 1 requirement). |
| Reset rollback | Now tested (`a_reset_whose_new_file_does_not_open_puts_the_old_records_back`), closing the gap the previous report noted. |
| Circular tests or weak assertions | None seen in the files read. |

### Decision Coverage

All trackable CONTEXT.md decisions are honored by shipped artifacts (21 of 21).

## Notes (none blocks the phase)

| Severity | Note |
|----------|------|
| Warning | The release checklist says the new installer is "filled in at release" but has no build step. The recipe (`npm run tauri -- build`) is only in `windows-checklist-history.md`, which is headed "Nothing here needs doing". Whoever releases 1.0.0-beta.1 needs to know this. |
| Info | `icmed-staging.exe` (about 19.8 MB) is committed to the repository, at the user's request. It stays in git history even if deleted later. |
| Info | `Cargo.toml` still says 1.0.0-beta while the checklist is for 1.0.0-beta.1. Per `CLAUDE.md` the version must be raised at release, never reused. |

## Human Verification Required

None new. The `<human-check>` blocks in plans 01-07 and 01-10 are closed by `01-UAT.md` tests 1 to 4 and 6. The release and clinic-day steps (checklist C1 to C11) belong to later work, not to this phase.

## Gaps Summary

None.

---

_Verified: 2026-12-31T06:17:40Z_
_Verifier: Claude (gsd-verifier)_
