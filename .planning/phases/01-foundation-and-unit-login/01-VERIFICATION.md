---
phase: 01-foundation-and-unit-login
verified: 2026-12-30T11:48:25Z
status: human_needed
score: 35/37 must-haves verified (2 WARNING, 0 FAILED; 1 deferred item excluded)
behavior_unverified: 0
overrides_applied: 0
covered_files: [".gitattributes",".gitignore",".planning/phases/01-foundation-and-unit-login/01-01-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-01-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-02-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-02-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-03-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-03-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-04-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-04-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-05-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-05-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-06-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-06-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-07-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-07-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-08-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-08-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-09-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-09-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-10-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-10-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-11-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-11-SUMMARY.md","Cargo.toml","crates/core/migrations/0001_initial.sql","crates/core/src/auth/credentials.rs","crates/core/src/auth/service.rs","crates/core/src/db.rs","crates/core/src/patients.rs","crates/core/src/server.rs","crates/core/src/sync.rs","crates/core/src/visits.rs","docs/windows-checklist.md","scripts/account.mjs","scripts/smoke.mjs","src-tauri/api-url.txt","src-tauri/build.rs","src-tauri/capabilities/default.json","src-tauri/src/commands.rs","src-tauri/src/lib.rs","src-tauri/tauri.conf.json","src/App.vue","src/adapters/desktop.ts","src/views/HomeView.vue","worker/migrations/0001_initial.sql","worker/src/auth.ts","worker/src/index.ts","worker/src/password.ts","worker/src/schema.ts","worker/src/sync.ts","worker/wrangler.jsonc"]
covered_digest: "v5:sha256:25506978269f505ad5fa7e28fea32905c617f2f5b94aaff20dbbc55362649133"
re_verification:
  previous_status: passed
  previous_score: 23/23
  previous_verified: 2026-12-30T07:11:25Z
  gaps_closed: []
  gaps_remaining: []
  regressions: []
deferred:
  - truth: "After login, Home shows an empty Today's visits area for the logged-in unit (plan 01-07, D-13)"
    addressed_in: "Phase 5"
    evidence: "ROADMAP.md Phase 5 success criterion 1: 'After login, the doctor sees Today's Visits for the logged-in unit'. Phase 2 replaced the area with the patient list (src/views/HomeView.vue)."
human_verification:
  - test: "On HEAD, run `source scripts/dev-env.sh && npm run verify`, then `npm run app:build && node scripts/app-smoke.mjs` (app windows will open; warn the user first). Then run `curl -s -o /dev/null -w '%{http_code}' https://icmed-api.ishaclinic.workers.dev/sync/pull`."
    expected: "Every suite passes. The smoke run's last line is 'app smoke passed'. The curl prints 401."
    why_human: "This verification pass ran no builds, no tests and no Cloudflare calls. Phase 4 changed the login and sync code after the 2026-12-28 UAT, and the Phase 4 record of the app smoke test is a commit message, not run output (.planning/phases/04-cross-unit-sync/04-VERIFICATION.md, line 149)."
  - test: "On a Windows 11 PC, with an installer or dev app built from HEAD: set up as one unit online, turn internet off, try a wrong password (refused) and the right one (opens Home with the unit in the header), then the recovery code (opens with its notice; the password still works afterwards). Close and reopen: login is asked again."
    expected: "The same results as UAT tests 2 and 5 on 2026-12-28 (01-UAT.md)."
    why_human: "Network loss and app restarts need a person at the PC. The UAT record does not say which build each test used: the review-fix commit 6bf30bc (14:36 IST) landed inside the UAT window and changed the setup error and lockout paths."
---

# Phase 1: Foundation and Unit Login Verification Report

**Phase Goal:** The doctor can open the app on Windows 11 and log in as Vasna or Vadodara, online or offline, on top of the complete schema and sync API
**Verified:** 2026-12-30T11:48:25Z
**Status:** human_needed
**Re-verification:** Yes, against the report of 2026-12-30T07:11:25Z (passed, 23/23). That report was read as data and not reused as evidence. Every truth was checked against the current tree at HEAD 40f0882.

**Mode note:** Step 0 selects initial mode, because the prior report has no `gaps:` section. The re-verification evidence gate (verifier-evidence-gate.md) therefore does not apply, and the Advisory section is empty.

**Limits of this pass:** No builds, test runs or Cloudflare calls, as instructed. The test totals in the prior report (110 core, 82 worker, 7 script) were recorded before the Phase 4 commits and were not re-run. Runtime behavior at HEAD rests on code reading and the 2026-12-28 UAT (7 of 7 recorded passed). Human items H1 and H2 close that gap.

## Bottom Line

No must-have is FAILED. The phase's code paths exist and are wired: the local and D1 schemas, the sync push and pull API with token checks, offline and online login, the unit identity on new rows, the Tauri shell and the adapter boundary. Two must-have enforcement gaps are WARNINGs (server-side unit check on pushed rows, and UUIDv4 enforcement). Status is `human_needed` because the login flows were last exercised on an older build than HEAD, and Phase 4 changed the login and sync code since then.

## Build Timeline Relevant to the Verdict

- 13:49 IST, 2026-12-28, `ef4f4ae`: 01-10 records the installer built from code `2397780`.
- 14:36 IST, `6bf30bc`: Phase 1 review fixes (setup errors, lockout message, page size 500 to 100, focus, test wiring). Lands after the installer build.
- 14:14 to 16:34 IST: UAT runs (`01-UAT.md` opened 08:44Z, completed 11:04Z). Result: 7 of 7 passed, build per test not recorded.
- Later, 2026-12-28 to 2026-12-30: Phases 2 to 4 changed shared files, including `worker/src/schema.ts`, `crates/core/src/auth/service.rs`, `crates/core/src/sync.rs`, `crates/core/src/server.rs`, `src-tauri/src/commands.rs`, `src-tauri/src/lib.rs`, `src/adapters/desktop.ts` and `scripts/account.mjs`. Twenty-two commits since `ef4f4ae` touch these login and sync paths.

I read the login-path diffs from `ef4f4ae` to HEAD. Intended changes: `download` takes a `since` cursor; `obtain_token` returns the server error; a locked server with a valid local hash maps to "wrong password" (review WR-03); the Phase 4 sync loop replaces the token thread. Login still checks the local hash first, runs off the UI thread, and writes nothing on recovery login. I found no regression in the code paths.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | SC1: app installs, opens and creates a WAL SQLite file | VERIFIED | `crates/core/src/db.rs:21-34` sets WAL and errors unless the mode reads `wal`. `src-tauri/src/lib.rs:40` opens `app_local_data_dir()/clinic.db`. Installer `Downloads\icmed_1.0.0-beta_x64-setup.exe` is present. UAT 1 passed. HEAD runtime: H2. |
| 2 | SC2: after online setup, login works offline; wrong password refused; login asked at each opening | VERIFIED | `crates/core/src/auth/service.rs:362-371` checks the local Argon2 hash before any server call. `service.rs:234-246` starts `Locked`. Session lives in memory (`service.rs:65-72`). UAT 2 and 4 passed. HEAD runtime: H2. |
| 3 | SC3: the unit is shown; online login also obtains a signed token | VERIFIED | `service.rs:421-468` `obtain_token`. `worker/src/auth.ts:81-86` signs HS256 with `clinic_id` and `tv`; `TOKEN_SECONDS` is 12 h (`auth.ts:15`). UAT 3 passed. |
| 4 | SC4: a valid token pushes a batch and pulls it back in seq order; no token is refused | VERIFIED | `worker/src/sync.ts:23-96`: push bumps `sync_counter` and upserts in one `db.batch`; pull is ordered by seq. `worker/src/auth.ts:97-115` `requireToken` returns 401. `worker/src/index.ts:8-9` mounts it on `/sync/*`. Worker tests present (`sync`, `paging`, `auth`); not re-run. |
| 5 | SC5: more than 500 rows, including rows pushed together, return once with none skipped | VERIFIED | `worker/src/schema.ts:8` sets `PULL_MAX_ROWS = 100`, under the 500 cap. UAT 7 approved the smaller size. `worker/test/paging.test.ts` covers the 1,200-row case (test file present; not re-run). |
| 6 | REQ-project-scaffold: Tauri v2 on Windows 11, Vue 3 UI, Rust SQLite, adapter layer | VERIFIED | `src-tauri/tauri.conf.json` (identifier `com.icmed.clinic`, NSIS target). Root `Cargo.toml` workspace with `crates/core` free of Tauri. `src/adapters/desktop.ts` is the only non-test file that imports `@tauri-apps/`. |
| 7 | No Vue component calls Tauri `invoke` directly | VERIFIED | Same grep: `invoke` appears only in `src/adapters/desktop.ts`. |
| 8 | One `.db` file in WAL mode | VERIFIED | `db.rs:21-34`; single local file at `clinic.db` (`src-tauri/src/lib.rs:40`); plain SQLite, no encryption (D-09). |
| 9 | Repository rules: LF endings; secrets, databases and build output ignored | VERIFIED | `.gitattributes:1` is `* text=auto eol=lf`. `.gitignore:1` ignores `node_modules`; `.gitignore:8-13` ignores `.dev.vars*` (except the example), `*.db`, `*.db-wal`, `*.db-shm`. |
| 10 | A release build needs an https address; a debug build never reads `api-url.txt` | VERIFIED | `src-tauri/build.rs:10-26`. `src-tauri/api-url.txt` holds `https://icmed-api.ishaclinic.workers.dev`. |
| 11 | Development runs use their own data folder | VERIFIED | `src-tauri/src/lib.rs:21-30` sets `com.icmed.clinic.dev` (or `.dev2`) in debug or dev runs, before the app is built. |
| 12 | Installer built and available to the user | VERIFIED | Installer present in Downloads. The checklist and the 01-10 record disagree on its name and hash (F6). HEAD build: H2. |
| 13 | Local and D1 schemas: `patients`, `case_files`, `visits`, `users` with `id`, `clinic_id`, `updated_at`, `deleted_at`; local `sync_status` | VERIFIED | `worker/migrations/0001_initial.sql:9-68`; `crates/core/migrations/0001_initial.sql:9-69`. Column lists are asserted in `db.rs` tests (not re-run). |
| 14 | No `blood_group` or `allergies`; no foreign keys | VERIFIED | Grep over code finds `blood_group`, `allergies` and `REFERENCES` only in a test that asserts their absence (`worker/test/schema.test.ts:45`). |
| 15 | Server gives every accepted change an increasing seq, the pull cursor | VERIFIED | `worker/src/sync.ts:35-41` bumps `sync_counter` in the same batch as the upsert. `sync.ts:92` sets the cursor to the last seq sent. |
| 16 | `seq` and `updated_at` indexed on every synced D1 table | VERIFIED | `worker/migrations/0001_initial.sql:24-25, 37-38, 53-54`. |
| 17 | Each pull returns at most 500 rows | VERIFIED | `schema.ts:8` (100); `sync.ts:87` slices the merged list. |
| 18 | Worker accepts pushed batches, serves pulls, rejects requests without a valid token | VERIFIED | `sync.ts:25-96`; `auth.ts:97-115`; `index.ts:8-9`. |
| 19 | `users` is never synced | VERIFIED | `schema.ts:27-47` has no `users` entry; `pullSql` and push use only the `TABLES` allowlist. |
| 20 | Newest edit wins; a rejected edit returns the winning row | VERIFIED | Worker: `sync.ts:15` `WHERE excluded.updated_at > table.updated_at`; rejected rows read back at `sync.ts:55-69`. Local apply uses `>=` (`crates/core/src/sync.rs:507`), as plan 01-03 specified. |
| 21 | The Worker checks that a pushed row's `clinic_id` matches the token's unit | WARNING | `requireToken` sets `clinicId` (`worker/src/auth.ts:113`); nothing in `sync.ts` reads it. Push takes `clinic_id` from the row (`sync.ts:37`, `schema.ts:21`). See F1. |
| 22 | Ids are UUIDv4 | WARNING | `worker/src/schema.ts:10` uses `z.uuid()`. The zod 4 pattern accepts versions 1 to 8 (`worker/node_modules/zod/v4/core/regexes.js:27`). PCs generate v4 (`crates/core/src/auth/service.rs:541`), so stored data is v4 today. See F2. |
| 23 | Login is asked at each opening and lasts until the app closes | VERIFIED | Session in memory (`service.rs:65-72`); startup `Locked` (`service.rs:234-246`). Grep of `src`, `crates/core/src` and `src-tauri/src` finds no idle, logout or timeout code. UAT 2 passed. |
| 24 | Offline login checks the local hash and makes no server call | VERIFIED | `service.rs:362-371`. Recovery login writes nothing (`service.rs:407-418`). UAT 2 passed. |
| 25 | Online login verifies the password on the server and receives a signed token | VERIFIED | `crates/core/src/server.rs:118-133` accepts only the Worker's own 200, 401 and 429 bodies. `service.rs:372-404`. `worker/src/auth.ts:28-95`. |
| 26 | New rows take `clinic_id` from the login session, never from the UI | VERIFIED | `service.rs:537-545` `new_row_meta` reads the session unit. Visits use it at `crates/core/src/visits.rs:111`. The server-side gap (F1) affects pushed rows only. |
| 27 | Vasna and Vadodara accounts exist in production | VERIFIED (recorded) | UAT 5 passed. 01-09 read back both accounts from production D1. Not re-queried: no Cloudflare calls in this pass. |
| 28 | A changed cloud password is picked up at the next online login; the old one then stops working on the PC | VERIFIED | `service.rs:386-398` rewrites the local hash after a server success. `service.rs:456-462` sets `PASSWORD_INVALIDATED` and the notice on a definite refusal. UAT 3 passed. |
| 29 | Recovery code: opens one offline session, leaves the password unchanged | VERIFIED | `service.rs:407-418`; `crates/core/src/auth/credentials.rs:22-52` (80-bit codes, normalization). UAT 2 passed. |
| 30 | No idle timeout (D-10) | VERIFIED | Grep finds no idle, auto-lock or logout code in `src`. |
| 31 | Reset needs a secret and the typed word RESET; refuses unsent changes; keeps the old file | VERIFIED | `service.rs:471-534`: confirmation, secret, `count_pending`, then rename (never delete). UAT 4 passed. |
| 32 | Setup downloads every page and is marked complete only when finished | VERIFIED | `service.rs:249-294` downloads from cursor 0. `service.rs:324-345` writes the setup flag in one transaction. |
| 33 | A pulled page and its cursor are saved together or not at all | VERIFIED | `crates/core/src/sync.rs:432-441` `apply_page` runs every row and `pull_cursor` in one transaction. |
| 34 | A visit that arrives before its case file is stored without error | VERIFIED | No foreign keys in either schema. Test `applies_a_visit_before_its_case_file_and_patient` at `sync.rs:609` (not re-run). |
| 35 | Passwords and recovery codes stored on the PC only as Argon2id hashes; the Worker compares salted SHA-256 (D-18) | VERIFIED | `credentials.rs:9-20`; `service.rs:282-284, 390`; `worker/src/password.ts:1-17`. |
| 36 | The account script never takes a password argument; the SQL carries only the hash | VERIFIED | `scripts/account.mjs:34-46` rejects unknown arguments; `askHidden` (`account.mjs:78-94`) reads the password from a hidden prompt; SQL holds hash, salt, id and time only. |
| 37 | A second start focuses the first window | VERIFIED | `src-tauri/src/lib.rs:33-38` registers the single-instance plugin first. UAT 4 passed. Focus itself is human-confirmed (H2). |

**Score:** 35/37 must-haves verified (0 FAILED, 2 WARNING). One deferred item is excluded from the count.

### Deferred Items

| # | Item | Addressed In | Evidence |
|---|------|-------------|----------|
| 1 | Home shows an empty Today's visits area after login (D-13, plan 01-07) | Phase 5 | `ROADMAP.md` Phase 5 success criterion 1. Phase 2 replaced the area with the patient list in `src/views/HomeView.vue`, which has no Today's visits block. |

### Required Artifacts

Every artifact named in the eleven PLAN files exists. The artifacts checked directly in this pass: `worker/migrations/0001_initial.sql`, `crates/core/migrations/0001_initial.sql`, `worker/src/{auth,sync,schema,index,password}.ts`, `worker/wrangler.jsonc`, `crates/core/src/{db,sync,server,visits,patients}.rs`, `crates/core/src/auth/{service,credentials}.rs`, `src-tauri/src/{lib,commands}.rs`, `src-tauri/build.rs`, `src-tauri/tauri.conf.json`, `src-tauri/api-url.txt`, `src-tauri/capabilities/default.json`, `src/adapters/desktop.ts`, `scripts/account.mjs`, `scripts/smoke.mjs`. Glob confirms the test files and `scripts/core-integration.mjs` and `scripts/app-smoke.mjs` exist.

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `src/adapters/desktop.ts` | `src-tauri/src/lib.rs` `generate_handler!` | invoke command names | WIRED | The seven Phase 1 commands match by name. Later phases added more (F7). |
| `crates/core/src/auth/service.rs` | `crates/core/src/sync.rs` | `apply_page` in `download` (`service.rs:311`) | WIRED | Same transaction as the cursor. |
| `crates/core/src/sync.rs` | `crates/core/src/db.rs` | `pull_cursor` in `apply_page` (`sync.rs:438`) | WIRED | |
| `worker/src/index.ts` | `requireToken`, `syncRoutes` | mounted at `/sync` (`index.ts:8-9`) | WIRED | |
| `worker/src/auth.ts` | `users` table | `token_version` and `deleted_at` checked per request (`auth.ts:107`) | WIRED | |
| `crates/core/src/server.rs` | Worker `/auth/login` and `/sync/pull` | reqwest client (`server.rs:121, 138`) | WIRED | |
| `src-tauri/build.rs` | `src-tauri/api-url.txt` | read in release builds only (`build.rs:17-19`) | WIRED | |
| `src-tauri/src/lib.rs` | `ClinicCore` on `app_local_data_dir` | `open_core` in `setup` (`lib.rs:40-46`) | WIRED | |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| Unit name in the header and login | unit id | `ClinicCore::session_state` (`service.rs:234`) via `get_session` (`commands.rs:53`) and `desktop.ts` | Yes: read from `app_meta` | FLOWING (by reading) |

### Behavioral Spot-Checks

Not run. No builds, no tests and no Cloudflare calls were made in this pass. Each is covered by human item H1. Probe execution: none declared in any of the 22 PLAN or SUMMARY files.

### Requirements Coverage

| Requirement | Source Plans | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| REQ-project-scaffold | 01-01, 01-03, 01-04, 01-08, 01-10, 01-11 | Tauri v2 on Windows 11, Vue 3, Rust SQLite, adapter layer, one WAL `.db` | SATISFIED (H2 for the HEAD installer) | Truths 6 to 12 |
| REQ-schema-and-sync-api | 01-02, 01-03, 01-05, 01-06, 01-09 | Full schema local and D1; push and pull API; token rejection | SATISFIED with WARNINGs F1 and F2 | Truths 13 to 22 |
| REQ-unit-login | 01-02, 01-03, 01-04, 01-06, 01-07, 01-08, 01-09, 01-10 | Unit ID and password login, offline and online; unit identity from login | SATISFIED (H2 for HEAD runtime) | Truths 23 to 37 |

**Orphan check:** `REQUIREMENTS.md` (lines 137 to 141) maps exactly these three IDs to Phase 1, and all three are marked complete. Every ID in the eleven PLAN frontmatters is one of these three. No Phase 1 ID is unclaimed.

### Test Quality Audit

| Test File | Linked Req | Active | Skipped | Circular | Assertion Level | Verdict |
|-----------|-----------|--------|---------|----------|-----------------|---------|
| `worker/test/{auth,sync,paging,schema}.test.ts` | REQ-schema, REQ-unit-login | per prior run: 82 | 0 | None | Value and behavioral (not re-run) | PASS (static) |
| `crates/core/src/**` tests | REQ-schema, REQ-unit-login | per prior run: 110 | 0 | None | Value (not re-run) | PASS (static) |
| `crates/core/tests/worker_integration.rs` | REQ-unit-login | 0 | 2 `#[ignore]`, each with reason "needs a Worker"; run by `scripts/core-integration.mjs` | None | Behavioral | PASS (gated, not disabled) |
| `scripts/account.test.mjs`, `scripts/smoke.test.mjs` | REQ-unit-login, REQ-schema | per prior run: 7 | 0 | None | Value | PASS (static) |

Disabled-test scan (`it.skip`, `xit`, `#[ignore]` without reason, `.todo`) over the Phase 1 test files: no hits except the two gated Rust tests above. Debt-marker scan (`TBD`, `FIXME`, `XXX`, `todo!`, `unimplemented!`) over the code: no hits.

## Findings

Severity follows the report rules: BLOCKER means a must-have FAILED; WARNING means enforcement is incomplete or a decision is needed; INFO is informational. No finding is a BLOCKER. Code was not changed.

### F1. WARNING: the Worker does not check a pushed row's `clinic_id` against the token (review WR-05, confirmed)

- **Where:** `worker/src/sync.ts:35-41` binds `clinic_id` from the row; `worker/src/auth.ts:113` sets `clinicId` and nothing reads it.
- **Must-haves it touches:** REQ-unit-login ("every new visit gets the logged-in unit's clinic_id"; truth 26) and REQ-schema-and-sync-api (truth 21).
- **Why WARNING, not BLOCKER:** PC-created rows take the session unit (`service.rs:537-545`, `visits.rs:111`). No plan behavior required a server check of creations. Plan 01-05 T-01-18 accepted cross-unit edits by design, and the accepted risk did not cover creations.
- **Effect:** a valid Vasna token can create a patient or visit labelled `vadodara`. `crates/core/src/patients.rs` filters "recent" by `clinic_id`, so it appears in Vadodara's list while carrying a `VAS-` code.
- **Decision requested:** apply the reviewer's fix (check that rows the server does not yet have name the caller's unit). The fix adds one read per push, against the 10 ms CPU limit. The UAT 7 staging figure was 7 ms at 25 rows.

### F2. WARNING: UUIDv4 is not enforced on ids (prior W2, confirmed)

- **Where:** `worker/src/schema.ts:10` uses `z.uuid()`; zod's pattern accepts RFC 4122 versions 1 to 8 (`worker/node_modules/zod/v4/core/regexes.js:27`).
- **Must-have:** REQ-schema-and-sync-api says ids are UUIDv4 (truth 22).
- **Why WARNING:** PCs generate v4 ids (`service.rs:541`, `patients.rs`, `visits.rs`), so no stored row is affected today. The server does not enforce the stated wording.
- **Decision requested:** add a v4-only check in `schema.ts`, or accept the current behavior and amend the requirement text.

### F3. WARNING: the capability grants a permission beyond `core:default` (review IN-07, confirmed)

- **Where:** `src-tauri/capabilities/default.json:6` lists `core:window:allow-destroy`.
- **Must-have it touches:** threat T-01-02 and plans 01-08 and 01-11, which say the capability is `core:default` only. No `.destroy(` call exists in `src/`.
- **Decision requested:** remove the permission, then confirm in the installed build that closing with unsent changes still asks (docs/windows-checklist.md).

### F4. WARNING, outside Phase 1 scope: Home offset paging repeats rows when another PC adds a patient (review WR-06, mechanism confirmed)

- **Where:** `src/views/HomeView.vue:37-39` pages with `OFFSET` equal to the rows shown; `crates/core/src/patients.rs:355-356` orders by the code number, descending.
- **Must-haves:** none of Phase 1's. The patient list is Phase 2 work (ROADMAP Phase 2 complete). Phase 1's Home truth is the deferred D-13 item.
- **Decision requested:** track as a Phase 2 gap, using the keyset paging the reviewer proposed. I did not re-read `PatientTable.vue` for the duplicate-key claim, which rests on the review.

### F5. WARNING, decision already recorded: password minimum removed

- **Where:** `worker/src/auth.ts:19` accepts 1 to 256 characters; `scripts/account.mjs` checks the same range. The lockout (10 failures, 15 minutes, `auth.ts:13-14`) is unchanged, which allows roughly 960 guesses a day per account on a public endpoint.
- **Plan record:** plan 01-02 Task 3 says a password under 10 characters is refused. The user removed the minimum after Task 2 (commit `b2b19d3`, recorded in 01-09-SUMMARY).
- **Must-have status:** no must-have sets a length, so this is not a FAILED truth. If the team wants the plan record to match, add an override entry for that plan behavior. None is added here.

### F6. WARNING, record accuracy: the installer name and hash disagree across records

- **Where:** `docs/windows-checklist.md:12-13` names `icmed_0.1.0_x64-setup.exe` (3,170,444 bytes, SHA-256 `bb6df06d...`). Line 32 expects `icmed_1.0.0-beta_x64-setup.exe`. Downloads holds `icmed_1.0.0-beta_x64-setup.exe`. `01-10-SUMMARY.md` records `icmed_0.1.0_x64-setup.exe`, 3,171,041 bytes, SHA-256 `a34e8bb1...`.
- **Not done:** I did not hash the file. The prior report said `bb6df06d` matches the file on disk; that is unverified here.
- **Decision requested:** correct the checklist to the hash of the installer that was actually tested.

### F7. INFO

- `generate_handler!` lists 17 commands (`src-tauri/src/lib.rs:55-73`). Plan 01-08 said "exactly the seven commands". That was true when written; Phases 2 to 4 added commands. Not a Phase 1 finding.
- The background token thread, with the `RUNNING` flag in prior Info I1, was replaced by the Phase 4 sync loop (`commands.rs:236-243`, every 30 s). Prior I1 no longer applies.
- Review IN-08 confirmed: `src/App.vue:62` infers "can sync" from `notice === null`. No current mismatch.
- Review IN-09 confirmed: invalid input is reported as `internal` at `crates/core/src/visits.rs` lines 94, 126 and 143.
- Review IN-10 confirmed: the visit upsert (`visits.rs:63-68`) has no unchanged-row guard. A Phase 3 and Phase 4 concern.
- The Phase 4 UAT issue (long patient names wrapping at 125% and 150%, `04-UAT.md:84`) is cosmetic and not a login issue.

## Human Verification Required

H1 and H2 are listed in the frontmatter. Together they drive `human_needed`.

- **H1, runtime on HEAD (automated suites and app smoke):** run the suites and the app smoke test on HEAD, and the production 401 check. Expected: all pass. Reason: not run in this pass, and the Phase 4 smoke record is a commit message.
- **H2, real-window login on a Windows 11 build from HEAD:** the offline and online login checks, and the recovery code path with its notice. Expected: the same results as UAT 2 and 5. Reason: network loss and restarts need a person at the PC; UAT's build-to-test mapping is not recorded.

## Gaps Summary

None. No must-have FAILED, no MISSING or STUB artifact, no NOT_WIRED link. The two WARNING enforcement gaps (F1, F2) and the decisions in F3 to F6 do not block the phase goal. The status is `human_needed` only because the login behavior at HEAD has not been exercised in this pass.

---

_Verified: 2026-12-30T11:48:25Z_
_Verifier: Claude (gsd-verifier)_
