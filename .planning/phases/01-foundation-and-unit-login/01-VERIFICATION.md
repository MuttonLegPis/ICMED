---
phase: 01-foundation-and-unit-login
verified: 2026-12-30T12:10:09Z
status: passed
score: 37/37 must-haves verified (0 FAILED, 0 WARNING; 1 deferred item excluded)
behavior_unverified: 0
overrides_applied: 0
covered_files: [".gitattributes",".gitignore",".planning/phases/01-foundation-and-unit-login/01-01-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-01-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-02-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-02-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-03-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-03-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-04-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-04-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-05-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-05-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-06-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-06-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-07-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-07-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-08-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-08-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-09-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-09-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-10-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-10-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-11-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-11-SUMMARY.md","Cargo.toml","crates/core/migrations/0001_initial.sql","crates/core/src/auth/credentials.rs","crates/core/src/auth/service.rs","crates/core/src/db.rs","crates/core/src/patients.rs","crates/core/src/server.rs","crates/core/src/sync.rs","crates/core/src/visits.rs","docs/windows-checklist.md","scripts/account.mjs","scripts/smoke.mjs","src-tauri/api-url.txt","src-tauri/build.rs","src-tauri/capabilities/default.json","src-tauri/src/commands.rs","src-tauri/src/lib.rs","src-tauri/tauri.conf.json","src/App.vue","src/adapters/desktop.ts","src/views/HomeView.vue","worker/migrations/0001_initial.sql","worker/src/auth.ts","worker/src/index.ts","worker/src/password.ts","worker/src/schema.ts","worker/src/sync.ts","worker/test/sync.test.ts","worker/wrangler.jsonc"]
covered_digest: "v5:sha256:54626791087f0ab33c4070f1e78a802d49b486d15db40b919fac41f76cbeabd7"
re_verification:
  previous_status: human_needed
  previous_score: 36/37
  previous_verified: 2026-12-30T12:06:39Z
  gaps_closed:
    - "Truth 22: ids are UUIDv4. Decided as option (b): REQUIREMENTS.md line 18 now requires a UUID id, with the PCs generating v4. The server accepts UUID versions 1 to 8; this is accepted as the current behavior and scored VERIFIED against the amended requirement."
    - "Human item (decision): how ids are checked. Closed by the decision above."
    - "Human item H1: automated suites, app smoke test and production 401 check on HEAD (01-UAT.md test 8, passed)"
    - "Human item H2: offline login on a Windows 11 build from HEAD (01-UAT.md test 9, passed)"
  gaps_remaining: []
  regressions: []
deferred:
  - truth: "After login, Home shows an empty Today's visits area for the logged-in unit (plan 01-07, D-13)"
    addressed_in: "Phase 5"
    evidence: "ROADMAP.md Phase 5 success criterion 1: 'After login, the doctor sees Today's Visits for the logged-in unit'. Phase 2 replaced the area with the patient list (src/views/HomeView.vue)."
---

# Phase 1: Foundation and Unit Login Verification Report

**Phase Goal:** The doctor can open the app on Windows 11 and log in as Vasna or Vadodara, online or offline, on top of the complete schema and sync API
**Verified:** 2026-12-30T12:10:09Z
**Status:** passed
**Re-verification:** Yes, against the report of 2026-12-30T12:06:39Z (human_needed, 36/37). That report was read as data and not reused as evidence. The implementation files were checked against the covered-input fingerprint: its digest equals the prior run's digest, so no covered implementation file has changed since that pass.

**Mode note:** Step 0 selects initial mode, because the prior report has no `gaps:` section. The re-verification evidence gate therefore does not apply, and the Advisory section is empty.

**Limits of this pass:** No builds, no test runs, no Cloudflare calls, and no source edits, as instructed. Runtime behavior rests on the user-recorded UAT (9 of 9 passed, including test 8 for H1 and test 9 for H2) and on code reading. The test totals from earlier runs were not re-run. The requirement amendment was checked in the file text (REQUIREMENTS.md line 18). Commit e51404e is taken from the session's recent-commit list; git was not queried in this pass.

## Bottom Line

No must-have is FAILED and none is open as a WARNING. The phase goal is achieved in the code and in the recorded runtime evidence: the schemas, the push and pull API with token checks, offline and online login, the unit identity on new rows, the Tauri shell and the adapter boundary.

The last open item, truth 22 (ids), is closed by the decision to amend the requirement. REQUIREMENTS.md line 18 now says the ids are UUIDs and that the PCs generate v4. The server's `z.uuid()` check accepts UUID versions 1 to 8, which is accepted as the current behavior. The WR-05 cross-unit gap from the prior report is closed (commit 5f5bcb7). H1 and H2 are closed by UAT tests 8 and 9, recorded as pass.

## Changes Since the Last Verification

- **Truth 22 decided and scored VERIFIED.** The requirement was amended to match the implemented behavior (option b). REQUIREMENTS.md line 18 reads: "`patients`, `case_files`, `visits` and `users` have a UUID `id` (the PCs generate v4), `clinic_id`, `updated_at` and `deleted_at`; local tables also have `sync_status`". No code change was made, and no override entry was added, because the requirement itself now says what is built.
- **REQ-schema-and-sync-api judged against the amended wording.** The UUID clause is now met: the Worker's `z.uuid()` accepts the v4 ids the PCs generate (`crates/core/src/auth/service.rs:541`, `patients.rs:272`, `visits.rs:195`). Every other clause was already met.
- **Human evidence.** UAT tests 8 (H1) and 9 (H2) are recorded as pass in `01-UAT.md`. They are used as recorded; the Windows app was not re-run.
- **WR-05.** The fix in `worker/src/sync.ts:34-46` (commit 5f5bcb7) and its tests in `worker/test/sync.test.ts` are unchanged since the prior pass (digest match).

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | SC1: app installs, opens and creates a WAL SQLite file | VERIFIED | `crates/core/src/db.rs:21-34` sets WAL and errors unless the mode reads `wal`. `src-tauri/src/lib.rs:40` opens `app_local_data_dir()/clinic.db`. UAT 1 passed. HEAD runtime: UAT 9 (H2). |
| 2 | SC2: after online setup, login works offline; wrong password refused; login asked at each opening | VERIFIED | `crates/core/src/auth/service.rs:362-371` checks the local Argon2 hash before any server call. `service.rs:234-246` starts `Locked`. Session lives in memory (`service.rs:65-72`). UAT 2 and 4 passed. HEAD runtime: UAT 9 (H2). |
| 3 | SC3: the unit is shown; online login also obtains a signed token | VERIFIED | `service.rs:421-468` `obtain_token`. `worker/src/auth.ts:81-86` signs HS256 with `clinic_id` and `tv`; `TOKEN_SECONDS` is 12 h (`auth.ts:15`). UAT 3 passed. |
| 4 | SC4: a valid token pushes a batch and pulls it back in seq order; no token is refused | VERIFIED | `worker/src/sync.ts:25-110`: push bumps `sync_counter` and upserts in one `db.batch`; pull is ordered by seq. `worker/src/auth.ts:97-115` `requireToken` returns 401. `worker/src/index.ts:8-9` mounts it on `/sync/*`. UAT 8 (H1): all suites pass on HEAD; the production `/sync/pull` check returns 401. |
| 5 | SC5: more than 500 rows, including rows pushed together, return once with none skipped | VERIFIED | `worker/src/schema.ts:8` sets `PULL_MAX_ROWS = 100`, under the 500 cap. UAT 7 approved the smaller size. `worker/test/paging.test.ts` covers the 1,200-row case. Covered by UAT 8 (H1). |
| 6 | REQ-project-scaffold: Tauri v2 on Windows 11, Vue 3 UI, Rust SQLite, adapter layer | VERIFIED | `src-tauri/tauri.conf.json` (identifier `com.icmed.clinic`, NSIS target). Root `Cargo.toml` workspace with `crates/core` free of Tauri. `src/adapters/desktop.ts` is the only non-test file that imports `@tauri-apps/`. |
| 7 | No Vue component calls Tauri `invoke` directly | VERIFIED | `invoke` appears only in `src/adapters/desktop.ts`. |
| 8 | One `.db` file in WAL mode | VERIFIED | `db.rs:21-34`; single local file at `clinic.db` (`src-tauri/src/lib.rs:40`); plain SQLite, no encryption (D-09). |
| 9 | Repository rules: LF endings; secrets, databases and build output ignored | VERIFIED | `.gitattributes:1` is `* text=auto eol=lf`. `.gitignore:1` ignores `node_modules`; `.gitignore:8-13` ignores `.dev.vars*` (except the example), `*.db`, `*.db-wal`, `*.db-shm`. |
| 10 | A release build needs an https address; a debug build never reads `api-url.txt` | VERIFIED | `src-tauri/build.rs:10-26`. `src-tauri/api-url.txt` holds `https://icmed-api.ishaclinic.workers.dev`. |
| 11 | Development runs use their own data folder | VERIFIED | `src-tauri/src/lib.rs:21-30` sets `com.icmed.clinic.dev` (or `.dev2`) in debug or dev runs, before the app is built. |
| 12 | Installer built and available to the user | VERIFIED | The user ran a Windows 11 build from HEAD (UAT 9, H2). The installer record disagrees across documents (F6); the file was not hashed in this pass. |
| 13 | Local and D1 schemas: `patients`, `case_files`, `visits`, `users` with `id`, `clinic_id`, `updated_at`, `deleted_at`; local `sync_status` | VERIFIED | `worker/migrations/0001_initial.sql:9-68` (`users` at lines 57-68 carries `id`, `clinic_id`, `updated_at`, `deleted_at`); `crates/core/migrations/0001_initial.sql:9-69`. Column lists are asserted in `db.rs` tests (not re-run). |
| 14 | No `blood_group` or `allergies`; no foreign keys | VERIFIED | Grep over code finds `blood_group`, `allergies` and `REFERENCES` only in a test that asserts their absence (`worker/test/schema.test.ts:45`). |
| 15 | Server gives every accepted change an increasing seq, the pull cursor | VERIFIED | `worker/src/sync.ts:48-52` bumps `sync_counter` in the same batch as the upsert. The cursor is set to the last seq sent (`sync.ts:106`). |
| 16 | `seq` and `updated_at` indexed on every synced D1 table | VERIFIED | `worker/migrations/0001_initial.sql:24-25, 37-38, 53-54`. |
| 17 | Each pull returns at most 500 rows | VERIFIED | `schema.ts:8` (100); `sync.ts:101` slices the merged list. |
| 18 | Worker accepts pushed batches, serves pulls, rejects requests without a valid token | VERIFIED | `sync.ts:25-110`; `auth.ts:97-115`; `index.ts:8-9`. `worker/test/sync.test.ts:157-164` asserts the 401. |
| 19 | `users` is never synced | VERIFIED | `schema.ts:27-47` has no `users` entry; `pullSql` and push use only the `TABLES` allowlist. |
| 20 | Newest edit wins; a rejected edit returns the winning row | VERIFIED | Worker: `sync.ts:15` `WHERE excluded.updated_at > table.updated_at`; rejected rows read back in `sync.ts:68-79`. Tests at `sync.test.ts:56-74`. Local apply uses `>=` (`crates/core/src/sync.rs:507`), as plan 01-03 specified. |
| 21 | The Worker checks that a pushed row's `clinic_id` matches the token's unit | VERIFIED | Prior WARNING (F1), fixed by 5f5bcb7. `requireToken` sets `clinicId` (`worker/src/auth.ts:113`). `sync.ts:34-46` refuses the whole push with 403 `forbidden_clinic` when a row names another unit and is not already on the server. The check runs before the batch write (`sync.ts:48-52`). Tests: `worker/test/sync.test.ts:84-91` (refused, nothing written); `sync.test.ts:76-82` (an edit by the other unit keeps the original `clinic_id`). Suites reported passing on HEAD (UAT 8, H1); not re-run in this pass. |
| 22 | Ids are UUID (the PCs generate v4), as amended in REQUIREMENTS.md line 18 | VERIFIED (amended requirement) | Decision (option b): the requirement now says a UUID `id`, with the PCs generating v4. The PCs generate v4 (`crates/core/src/auth/service.rs:541`, `patients.rs:272`, `visits.rs:195`). The Worker's `z.uuid()` (`worker/src/schema.ts:10`) accepts UUID versions 1 to 8, which is accepted as the current behavior. No override entry is used, because the requirement text itself matches the build. |
| 23 | Login is asked at each opening and lasts until the app closes | VERIFIED | Session in memory (`service.rs:65-72`); startup `Locked` (`service.rs:234-246`). No idle, logout or timeout code in `src`, `crates/core/src`, `src-tauri/src`. UAT 2 passed; UAT 9 (H2) on HEAD. |
| 24 | Offline login checks the local hash and makes no server call | VERIFIED | `service.rs:362-371`. Recovery login writes nothing (`service.rs:407-418`). Named test `the_right_password_opens_at_once_even_offline` (`crates/core/src/auth/service_tests.rs:405`). UAT 2 passed; UAT 9 (H2) on HEAD. |
| 25 | Online login verifies the password on the server and receives a signed token | VERIFIED | `crates/core/src/server.rs:118-133` accepts only the Worker's own 200, 401 and 429 bodies. `service.rs:372-404`. `worker/src/auth.ts:28-95`. UAT 3 passed. |
| 26 | New rows take `clinic_id` from the login session, never from the UI | VERIFIED | `service.rs:537-545` `new_row_meta` reads the session unit. Visits use it at `crates/core/src/visits.rs:111`. Named test `new_rows_are_tagged_with_the_sessions_unit` (`service_tests.rs:326`). The server refuses a pushed new row naming another unit (truth 21). |
| 27 | Vasna and Vadodara accounts exist in production | VERIFIED (recorded) | UAT 5 passed. 01-09 read back both accounts from production D1. Not re-queried: no Cloudflare calls in this pass. |
| 28 | A changed cloud password is picked up at the next online login; the old one then stops working on the PC | VERIFIED | `service.rs:386-398` rewrites the local hash after a server success. `service.rs:456-462` sets `PASSWORD_INVALIDATED` and the notice on a definite refusal. Named tests `a_new_cloud_password_replaces_the_old_one` (`service_tests.rs:430`) and `a_password_the_server_refuses_stops_working_at_the_next_start` (`service_tests.rs:492`). UAT 3 passed. |
| 29 | Recovery code: opens one offline session, leaves the password unchanged | VERIFIED | `service.rs:407-418`; `crates/core/src/auth/credentials.rs:22-52` (80-bit codes, normalization). Named test `the_recovery_code_opens_offline_and_changes_nothing` (`service_tests.rs:585`). UAT 2 passed; UAT 9 (H2) on HEAD. |
| 30 | No idle timeout (D-10) | VERIFIED | Grep finds no idle, auto-lock or logout code in `src`. |
| 31 | Reset needs a secret and the typed word RESET; refuses unsent changes; keeps the old file | VERIFIED | `service.rs:471-534`: confirmation, secret, `count_pending`, then rename (never delete). Named tests `reset_refuses_a_wrong_confirmation_secret_or_unsent_changes` (`service_tests.rs:614`) and `reset_keeps_the_old_records_and_returns_to_setup` (`service_tests.rs:634`). UAT 4 passed. |
| 32 | Setup downloads every page and is marked complete only when finished | VERIFIED | `service.rs:249-294` downloads from cursor 0. `service.rs:324-345` writes the setup flag in one transaction. Named test `setup_downloads_every_page_and_returns_the_unit_and_a_code` (`service_tests.rs:199`). |
| 33 | A pulled page and its cursor are saved together or not at all | VERIFIED | `crates/core/src/sync.rs:432-441` `apply_page` runs every row and `pull_cursor` in one transaction. |
| 34 | A visit that arrives before its case file is stored without error | VERIFIED | No foreign keys in either schema. Test `applies_a_visit_before_its_case_file_and_patient` at `sync.rs:609` (not re-run). |
| 35 | Passwords and recovery codes stored on the PC only as Argon2id hashes; the Worker compares salted SHA-256 (D-18) | VERIFIED | `credentials.rs:9-20`; `service.rs:282-284, 390`; `worker/src/password.ts:1-17`. |
| 36 | The account script never takes a password argument; the SQL carries only the hash | VERIFIED | `scripts/account.mjs:34-46` rejects unknown arguments; `askHidden` (`account.mjs:78-94`) reads the password from a hidden prompt; SQL holds hash, salt, id and time only. |
| 37 | A second start focuses the first window | VERIFIED | `src-tauri/src/lib.rs:33-38` registers the single-instance plugin first. UAT 4 passed. HEAD runtime: UAT 9 (H2). |

**Score:** 37/37 must-haves verified (0 FAILED, 0 WARNING). One deferred item is excluded from the count.

### Deferred Items

| # | Item | Addressed In | Evidence |
|---|------|-------------|----------|
| 1 | Home shows an empty Today's visits area after login (D-13, plan 01-07) | Phase 5 | `ROADMAP.md` Phase 5 success criterion 1. Phase 2 replaced the area with the patient list in `src/views/HomeView.vue`, which has no Today's visits block. |

### Required Artifacts

Every artifact named in the eleven PLAN files exists and is substantive. The fingerprint digest matches the prior pass, so the artifact checks from that pass stand at code level. No artifact is MISSING or STUB.

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `src/adapters/desktop.ts` | `src-tauri/src/lib.rs` `generate_handler!` | invoke command names | WIRED | The seven Phase 1 commands match by name. Later phases added more (F7). |
| `crates/core/src/auth/service.rs` | `crates/core/src/sync.rs` | `apply_page` in `download` (`service.rs:311`) | WIRED | Same transaction as the cursor. |
| `crates/core/src/sync.rs` | `crates/core/src/db.rs` | `pull_cursor` in `apply_page` (`sync.rs:438`) | WIRED | |
| `worker/src/index.ts` | `requireToken`, `syncRoutes` | mounted at `/sync` (`index.ts:8-9`) | WIRED | |
| `worker/src/auth.ts` | `users` table | `token_version` and `deleted_at` checked per request (`auth.ts:107`) | WIRED | |
| `worker/src/auth.ts` | `worker/src/sync.ts` | `clinicId` set by `requireToken` (`auth.ts:113`) read by the push check (`sync.ts:35`) | WIRED | WR-05. |
| `crates/core/src/server.rs` | Worker `/auth/login` and `/sync/pull` | reqwest client (`server.rs:121, 138`) | WIRED | |
| `src-tauri/build.rs` | `src-tauri/api-url.txt` | read in release builds only (`build.rs:17-19`) | WIRED | |
| `src-tauri/src/lib.rs` | `ClinicCore` on `app_local_data_dir` | `open_core` in `setup` (`lib.rs:40-46`) | WIRED | |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| Unit name in the header and login | unit id | `ClinicCore::session_state` (`service.rs:234`) via `get_session` (`commands.rs:53`) and `desktop.ts` | Yes: read from `app_meta` | FLOWING (by reading) |

### Behavioral Spot-Checks

Not run in this pass. The instructions forbade builds, test runs and Cloudflare calls. The behavioral evidence is the user's recorded UAT results, which the user has decided to accept as the human evidence:

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Automated suites, app smoke test, production `/sync/pull` refuses without a token | `npm run verify`, `node scripts/app-smoke.mjs`, `curl` on `/sync/pull` | UAT 8 (H1) recorded pass on HEAD: every suite passed, smoke ended "app smoke passed", curl printed 401 | Recorded pass (not re-run) |
| Offline login on a Windows 11 build from HEAD | Manual steps in `docs/windows-checklist.md` | UAT 9 (H2) recorded pass | Recorded pass (not re-run) |

Probe execution: none declared in any of the 22 PLAN or SUMMARY files.

### Requirements Coverage

The `requirements:` lists in all eleven PLAN files (01-01 to 01-11) contain only `REQ-project-scaffold`, `REQ-schema-and-sync-api` and `REQ-unit-login`. Each is defined in `.planning/REQUIREMENTS.md` (lines 14, 17 and 27) and mapped to Phase 1 in the traceability table (lines 139 to 141). No Phase 1 ID is unclaimed or orphaned. `REQ-offline-operation` (line 23) is unchecked and mapped to Phase 4; it is not a Phase 1 requirement, so it is not in scope here.

| Requirement | Source Plans | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| REQ-project-scaffold | 01-01, 01-03, 01-04, 01-08, 01-10, 01-11 | Tauri v2 on Windows 11, Vue 3, Rust SQLite, adapter layer, one WAL `.db` | SATISFIED | Truths 6 to 12. HEAD runtime: UAT 9 (H2). |
| REQ-schema-and-sync-api | 01-02, 01-03, 01-05, 01-06, 01-09 | Full schema local and D1 with UUID ids (PCs generate v4); push and pull API; token rejection; unit check on pushed rows | SATISFIED (against the amended wording) | Truths 13 to 22 VERIFIED. The UUID clause is met by the amended text and the v4 generation on the PCs. The Worker accepts UUID versions 1 to 8 as the current behavior. |
| REQ-unit-login | 01-02, 01-03, 01-04, 01-06, 01-07, 01-08, 01-09, 01-10 | Unit ID and password login, offline and online; unit identity from login | SATISFIED | Truths 23 to 37. HEAD runtime: UAT 9 (H2). |

### Test Quality Audit

Not re-run in this pass. The debt-marker scan over `worker/` (excluding `node_modules`) found no `TBD`, `FIXME`, `XXX` or `todo!`. The state-transition truths (24, 28, 29, 31) have named tests in `crates/core/src/auth/service_tests.rs`, listed under their truths above, so none is PRESENT_BEHAVIOR_UNVERIFIED.

| Test File | Linked Req | Active | Skipped | Circular | Assertion Level | Verdict |
|-----------|-----------|--------|---------|----------|-----------------|---------|
| `worker/test/sync.test.ts` (WR-05 tests) | REQ-schema-and-sync-api, REQ-unit-login | 13 test cases plus parameterized cases (file read; not re-run) | 0 | None | Behavioral: 403 status, body, and no row or seq written | PASS (static); suite reported passing on HEAD (UAT 8) |
| `worker/test/{auth,paging,schema}.test.ts` | REQ-schema, REQ-unit-login | per prior run: 82 across the worker suites | 0 | None | Value and behavioral (not re-run) | PASS (static) |
| `crates/core/src/**` tests | REQ-schema, REQ-unit-login | per prior run: 110 | 0 | None | Value (not re-run) | PASS (static) |
| `crates/core/tests/worker_integration.rs` | REQ-unit-login | 0 | 2 `#[ignore]`, each with reason "needs a Worker"; run by `scripts/core-integration.mjs` | None | Behavioral | PASS (gated, not disabled) |
| `scripts/account.test.mjs`, `scripts/smoke.test.mjs` | REQ-unit-login, REQ-schema | per prior run: 7 | 0 | None | Value | PASS (static) |

**Disabled tests on requirements:** 0. **Circular patterns detected:** 0. **Insufficient assertions:** 0.

## Findings

Severity follows the report rules: BLOCKER means a must-have FAILED; WARNING means enforcement is incomplete or a record is inaccurate; INFO is informational. No finding is a BLOCKER. Code was not changed.

### F1. RESOLVED: the Worker did not check a pushed row's `clinic_id` against the token (review WR-05)

- **Fix:** commit 5f5bcb7. `worker/src/sync.ts:34-46` refuses a push with 403 `forbidden_clinic` when a row names another unit and that row is not already on the server. The refusal happens before the batch write, so nothing is written. Edits to rows that already exist are still accepted and keep their original `clinic_id`.
- **Race check:** the existence check and the write are separate statements. A row created by the other unit between them still keeps its original `clinic_id`, because the upsert's update clause never sets `clinic_id` (`sync.ts:11`). So the race cannot create a foreign row.
- **Evidence:** tests at `worker/test/sync.test.ts:84-91` and `76-82`; suites passed on HEAD (UAT 8).

### F2. RESOLVED: UUIDv4 wording against the server check (prior truth 22)

- **Decision:** option (b). REQUIREMENTS.md line 18 now requires a UUID `id` with the PCs generating v4. The server accepts UUID versions 1 to 8 (`worker/src/schema.ts:10`, `z.uuid()`), and that is accepted as the current behavior.
- **Effect:** truth 22 is VERIFIED against the amended requirement. No code change and no override entry were needed.

### F3. WARNING, not a must-have: the capability grants a permission beyond `core:default` (review IN-07, still open)

- **Where:** `src-tauri/capabilities/default.json:6` lists `core:window:allow-destroy`.
- **Relates to:** threat T-01-02 and plans 01-08 and 01-11, which say the capability is `core:default` only. No `.destroy(` call exists in `src/`. No must-have truth covers it, so it does not change the status.
- **Suggested action:** remove the permission, then confirm in the installed build that closing with unsent changes still asks (`docs/windows-checklist.md`).

### F4. WARNING, outside Phase 1 scope: Home offset paging repeats rows when another PC adds a patient (review WR-06)

- **Where:** `src/views/HomeView.vue:37-39` pages with `OFFSET` equal to the rows shown; `crates/core/src/patients.rs:355-356` orders by the code number, descending.
- **Must-haves:** none of Phase 1's. The patient list is Phase 2 work.
- **Suggested action:** keep it tracked under Phase 2 with the keyset paging the reviewer proposed.

### F5. WARNING, decision already recorded: password minimum removed

- **Where:** `worker/src/auth.ts:19` accepts 1 to 256 characters; `scripts/account.mjs` checks the same range. The lockout (10 failures, 15 minutes, `auth.ts:13-14`) is unchanged.
- **Plan record:** plan 01-02 Task 3 says a password under 10 characters is refused. The user removed the minimum after Task 2 (commit `b2b19d3`, recorded in 01-09-SUMMARY). No must-have sets a length.

### F6. WARNING, record accuracy: the installer name and hash disagree across records

- **Where:** `docs/windows-checklist.md:12-13` names `icmed_0.1.0_x64-setup.exe` (SHA-256 `bb6df06d...`). Line 32 expects `icmed_1.0.0-beta_x64-setup.exe`. `01-10-SUMMARY.md` records `icmed_0.1.0_x64-setup.exe` with SHA-256 `a34e8bb1...`.
- **Not done:** the file was not hashed in this pass. The runtime evidence for truth 12 is UAT 9 (H2) on a HEAD build.
- **Suggested action:** correct the checklist to the hash of the installer that was actually tested. The installer version string also has to match the project versioning rule (`1.0.0-beta`).

### F7. INFO

- `generate_handler!` lists 17 commands (`src-tauri/src/lib.rs:55-73`). Plan 01-08 said "exactly the seven commands". That was true when written; Phases 2 to 4 added commands. Not a Phase 1 finding.
- The background token thread (prior I1) was replaced by the Phase 4 sync loop (`commands.rs:236-243`, every 30 s). Prior I1 no longer applies.
- Review IN-08 confirmed: `src/App.vue:62` infers "can sync" from `notice === null`. No current mismatch.
- Review IN-09 confirmed: invalid input is reported as `internal` at `crates/core/src/visits.rs` lines 94, 126 and 143.
- Review IN-10 confirmed: the visit upsert (`visits.rs:63-68`) has no unchanged-row guard. A Phase 3 and Phase 4 concern.
- The Phase 4 UAT issue (long patient names wrapping at 125% and 150%, `04-UAT.md:84`) is cosmetic and not a login issue.
- **New in this pass:** a push may name the caller's own unit on an existing row that the other unit created. The Worker accepts it and keeps the original `clinic_id` (`sync.ts:11`), and the response lists the row as accepted without showing the stored owner. This follows from the cross-unit edit rule tested at `sync.test.ts:76-82`, and it has no status impact. The local copy corrects itself on the next pull.

## Human Verification Required

None. H1 and H2 from the prior report are closed by UAT tests 8 and 9 (recorded pass). The decision on truth 22 is closed by the amendment to REQUIREMENTS.md line 18. No truth is PRESENT_BEHAVIOR_UNVERIFIED, and no step produced a human item.

## Gaps Summary

None. No must-have is FAILED, no artifact is MISSING or STUB, no key link is NOT_WIRED, and no gap remains open, so there is no `gaps:` section. F3 to F7 are warnings and notes outside the Phase 1 must-haves; they do not change the status.

---

_Verified: 2026-12-30T12:10:09Z_
_Verifier: Claude (gsd-verifier)_
