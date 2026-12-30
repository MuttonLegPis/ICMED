---
phase: 01-foundation-and-unit-login
verified: 2026-12-30T12:06:39Z
status: human_needed
score: 36/37 must-haves verified (1 WARNING with a human decision requested, 0 FAILED; 1 deferred item excluded)
behavior_unverified: 0
overrides_applied: 0
covered_files: [".gitattributes",".gitignore",".planning/phases/01-foundation-and-unit-login/01-01-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-01-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-02-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-02-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-03-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-03-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-04-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-04-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-05-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-05-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-06-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-06-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-07-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-07-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-08-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-08-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-09-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-09-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-10-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-10-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-11-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-11-SUMMARY.md","Cargo.toml","crates/core/migrations/0001_initial.sql","crates/core/src/auth/credentials.rs","crates/core/src/auth/service.rs","crates/core/src/db.rs","crates/core/src/patients.rs","crates/core/src/server.rs","crates/core/src/sync.rs","crates/core/src/visits.rs","docs/windows-checklist.md","scripts/account.mjs","scripts/smoke.mjs","src-tauri/api-url.txt","src-tauri/build.rs","src-tauri/capabilities/default.json","src-tauri/src/commands.rs","src-tauri/src/lib.rs","src-tauri/tauri.conf.json","src/App.vue","src/adapters/desktop.ts","src/views/HomeView.vue","worker/migrations/0001_initial.sql","worker/src/auth.ts","worker/src/index.ts","worker/src/password.ts","worker/src/schema.ts","worker/src/sync.ts","worker/test/sync.test.ts","worker/wrangler.jsonc"]
covered_digest: "v5:sha256:54626791087f0ab33c4070f1e78a802d49b486d15db40b919fac41f76cbeabd7"
re_verification:
  previous_status: human_needed
  previous_score: 35/37
  previous_verified: 2026-12-30T11:48:25Z
  gaps_closed:
    - "Truth 21: the Worker refuses a push that creates a row naming another unit (WR-05, commit 5f5bcb7, worker/src/sync.ts:34-46)"
    - "Human item H1: automated suites, app smoke test and production 401 check on HEAD (01-UAT.md test 8, passed)"
    - "Human item H2: offline login on a Windows 11 build from HEAD (01-UAT.md test 9, passed)"
  gaps_remaining:
    - "Truth 22: ids are not enforced as UUIDv4 on the server (decision pending, see human_verification)"
  regressions: []
deferred:
  - truth: "After login, Home shows an empty Today's visits area for the logged-in unit (plan 01-07, D-13)"
    addressed_in: "Phase 5"
    evidence: "ROADMAP.md Phase 5 success criterion 1: 'After login, the doctor sees Today's Visits for the logged-in unit'. Phase 2 replaced the area with the patient list (src/views/HomeView.vue)."
human_verification:
  - test: "Decide how ids are checked. REQUIREMENTS.md line 18 requires UUIDv4 ids, but worker/src/schema.ts:10 uses z.uuid(), which accepts UUID versions 1 to 8 (zod/v4/core/regexes.js:27). Either (a) add a version-4-only check to the Worker schema and a test in worker/test/schema.test.ts, or (b) amend REQUIREMENTS.md line 18 to say UUID and record that the PC generates v4 ids (crates/core/src/auth/service.rs:541)."
    expected: "A recorded choice. Option (a) needs a Worker change and its test. Option (b) needs only the requirement text changed. Alternatively, add an override entry for 'Ids are UUIDv4' in this frontmatter with accepted_by and accepted_at set by the person who accepts the current behavior."
    why_human: "Whether the requirement means enforcement or only the PC's generation rule is a product and wording decision. Code reading cannot settle it."
---

# Phase 1: Foundation and Unit Login Verification Report

**Phase Goal:** The doctor can open the app on Windows 11 and log in as Vasna or Vadodara, online or offline, on top of the complete schema and sync API
**Verified:** 2026-12-30T12:06:39Z
**Status:** human_needed
**Re-verification:** Yes, against the report of 2026-12-30T11:48:25Z (human_needed, 35/37). That report was read as data and not reused as evidence. Every truth was checked against the current tree at HEAD 90bf0a6.

**Mode note:** Step 0 selects initial mode, because the prior report has no `gaps:` section. The re-verification evidence gate therefore does not apply, and the Advisory section is empty.

**Limits of this pass:** No builds, no test runs, no Cloudflare calls, and no source edits, as instructed. Runtime behavior at HEAD rests on the user-recorded UAT (9 of 9 passed, including tests 8 and 9 added for H1 and H2) and on code reading. The test totals from earlier runs were not re-run.

## Bottom Line

No must-have is FAILED. The phase goal is achieved in the code and in the recorded runtime evidence: the schemas, the push and pull API with token checks, offline and online login, the unit identity on new rows, the Tauri shell and the adapter boundary. The WR-05 cross-unit gap from the prior report is closed. H1 and H2 are closed by the user's recorded passes.

Status is `human_needed` for one reason only. Truth 22 (ids are UUIDv4) is a WARNING: the server accepts UUID versions 1 to 8, and REQUIREMENTS.md line 18 says UUIDv4. Whether to enforce the version or amend the wording is a decision for a person. Nothing else is open against a must-have.

## Changes Since the Last Verification

- HEAD moved from 40f0882 to 90bf0a6. Between 40f0882 and HEAD, the only Phase 1 code changes are `worker/src/sync.ts` (+16 / -1) and `worker/test/sync.test.ts` (+9), both from commit 5f5bcb7 (WR-05). The other changed files in the phase directory are the UAT record and this report. A diff over `worker`, `crates`, `src`, `src-tauri`, `scripts`, `docs` and the phase directory confirmed this. The evidence for the other truths therefore still holds at code level.
- UAT tests 8 (H1) and 9 (H2) are recorded as pass. The user reported test 8 as passing on HEAD after 5f5bcb7 was deployed to live. Test 9 was reported on a Windows 11 build from HEAD. Both are used as human evidence. The Windows app was not re-run.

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
| 7 | No Vue component calls Tauri `invoke` directly | VERIFIED | Same grep: `invoke` appears only in `src/adapters/desktop.ts`. |
| 8 | One `.db` file in WAL mode | VERIFIED | `db.rs:21-34`; single local file at `clinic.db` (`src-tauri/src/lib.rs:40`); plain SQLite, no encryption (D-09). |
| 9 | Repository rules: LF endings; secrets, databases and build output ignored | VERIFIED | `.gitattributes:1` is `* text=auto eol=lf`. `.gitignore:1` ignores `node_modules`; `.gitignore:8-13` ignores `.dev.vars*` (except the example), `*.db`, `*.db-wal`, `*.db-shm`. |
| 10 | A release build needs an https address; a debug build never reads `api-url.txt` | VERIFIED | `src-tauri/build.rs:10-26`. `src-tauri/api-url.txt` holds `https://icmed-api.ishaclinic.workers.dev`. |
| 11 | Development runs use their own data folder | VERIFIED | `src-tauri/src/lib.rs:21-30` sets `com.icmed.clinic.dev` (or `.dev2`) in debug or dev runs, before the app is built. |
| 12 | Installer built and available to the user | VERIFIED | The user ran a Windows 11 build from HEAD (UAT 9, H2). The installer record in `docs/windows-checklist.md` disagrees with the 01-10 record on name and hash (F6). Not re-hashed in this pass. |
| 13 | Local and D1 schemas: `patients`, `case_files`, `visits`, `users` with `id`, `clinic_id`, `updated_at`, `deleted_at`; local `sync_status` | VERIFIED | `worker/migrations/0001_initial.sql:9-68`; `crates/core/migrations/0001_initial.sql:9-69`. Column lists are asserted in `db.rs` tests (not re-run). |
| 14 | No `blood_group` or `allergies`; no foreign keys | VERIFIED | Grep over code finds `blood_group`, `allergies` and `REFERENCES` only in a test that asserts their absence (`worker/test/schema.test.ts:45`). |
| 15 | Server gives every accepted change an increasing seq, the pull cursor | VERIFIED | `worker/src/sync.ts:35-41` (now 47-53) bumps `sync_counter` in the same batch as the upsert. The cursor is set to the last seq sent (`sync.ts:106`). |
| 16 | `seq` and `updated_at` indexed on every synced D1 table | VERIFIED | `worker/migrations/0001_initial.sql:24-25, 37-38, 53-54`. |
| 17 | Each pull returns at most 500 rows | VERIFIED | `schema.ts:8` (100); `sync.ts:101` slices the merged list. |
| 18 | Worker accepts pushed batches, serves pulls, rejects requests without a valid token | VERIFIED | `sync.ts:25-110`; `auth.ts:97-115`; `index.ts:8-9`. `worker/test/sync.test.ts:157-164` asserts the 401. |
| 19 | `users` is never synced | VERIFIED | `schema.ts:27-47` has no `users` entry; `pullSql` and push use only the `TABLES` allowlist. |
| 20 | Newest edit wins; a rejected edit returns the winning row | VERIFIED | Worker: `sync.ts:15` `WHERE excluded.updated_at > table.updated_at`; rejected rows read back in `sync.ts:68-79`. Tests at `sync.test.ts:56-74`. Local apply uses `>=` (`crates/core/src/sync.rs:507`), as plan 01-03 specified. |
| 21 | The Worker checks that a pushed row's `clinic_id` matches the token's unit | VERIFIED | Prior WARNING (F1), now fixed by 5f5bcb7. `requireToken` sets `clinicId` (`worker/src/auth.ts:113`). `sync.ts:34-46` refuses the whole push with 403 `forbidden_clinic` when a row names another unit and is not already on the server. The check runs before the batch write (`sync.ts:48-61`). Same-unit pushes add no read. Tests: `worker/test/sync.test.ts:84-91` (refused, nothing written); `sync.test.ts:76-82` (an edit by the other unit keeps the original `clinic_id`). Suites pass on HEAD (UAT 8, H1); the tests were not re-run in this pass. |
| 22 | Ids are UUIDv4 | WARNING (UNCERTAIN, decision requested) | `worker/src/schema.ts:10` uses `z.uuid()`. The zod 4 pattern accepts versions 1 to 8 (`worker/node_modules/zod/v4/core/regexes.js:27`). PCs generate v4 ids (`crates/core/src/auth/service.rs:541`), so stored data is v4 today. REQUIREMENTS.md line 18 states UUIDv4. See the human item. |
| 23 | Login is asked at each opening and lasts until the app closes | VERIFIED | Session in memory (`service.rs:65-72`); startup `Locked` (`service.rs:234-246`). No idle, logout or timeout code in `src`, `crates/core/src`, `src-tauri/src`. UAT 2 passed; UAT 9 (H2) on HEAD. |
| 24 | Offline login checks the local hash and makes no server call | VERIFIED | `service.rs:362-371`. Recovery login writes nothing (`service.rs:407-418`). UAT 2 passed; UAT 9 (H2) on HEAD. |
| 25 | Online login verifies the password on the server and receives a signed token | VERIFIED | `crates/core/src/server.rs:118-133` accepts only the Worker's own 200, 401 and 429 bodies. `service.rs:372-404`. `worker/src/auth.ts:28-95`. UAT 3 passed. |
| 26 | New rows take `clinic_id` from the login session, never from the UI | VERIFIED | `service.rs:537-545` `new_row_meta` reads the session unit. Visits use it at `crates/core/src/visits.rs:111`. The server now refuses a pushed new row naming another unit (truth 21). |
| 27 | Vasna and Vadodara accounts exist in production | VERIFIED (recorded) | UAT 5 passed. 01-09 read back both accounts from production D1. Not re-queried: no Cloudflare calls in this pass. |
| 28 | A changed cloud password is picked up at the next online login; the old one then stops working on the PC | VERIFIED | `service.rs:386-398` rewrites the local hash after a server success. `service.rs:456-462` sets `PASSWORD_INVALIDATED` and the notice on a definite refusal. UAT 3 passed. |
| 29 | Recovery code: opens one offline session, leaves the password unchanged | VERIFIED | `service.rs:407-418`; `crates/core/src/auth/credentials.rs:22-52` (80-bit codes, normalization). UAT 2 passed; UAT 9 (H2) on HEAD. |
| 30 | No idle timeout (D-10) | VERIFIED | Grep finds no idle, auto-lock or logout code in `src`. |
| 31 | Reset needs a secret and the typed word RESET; refuses unsent changes; keeps the old file | VERIFIED | `service.rs:471-534`: confirmation, secret, `count_pending`, then rename (never delete). UAT 4 passed. |
| 32 | Setup downloads every page and is marked complete only when finished | VERIFIED | `service.rs:249-294` downloads from cursor 0. `service.rs:324-345` writes the setup flag in one transaction. |
| 33 | A pulled page and its cursor are saved together or not at all | VERIFIED | `crates/core/src/sync.rs:432-441` `apply_page` runs every row and `pull_cursor` in one transaction. |
| 34 | A visit that arrives before its case file is stored without error | VERIFIED | No foreign keys in either schema. Test `applies_a_visit_before_its_case_file_and_patient` at `sync.rs:609` (not re-run). |
| 35 | Passwords and recovery codes stored on the PC only as Argon2id hashes; the Worker compares salted SHA-256 (D-18) | VERIFIED | `credentials.rs:9-20`; `service.rs:282-284, 390`; `worker/src/password.ts:1-17`. |
| 36 | The account script never takes a password argument; the SQL carries only the hash | VERIFIED | `scripts/account.mjs:34-46` rejects unknown arguments; `askHidden` (`account.mjs:78-94`) reads the password from a hidden prompt; SQL holds hash, salt, id and time only. |
| 37 | A second start focuses the first window | VERIFIED | `src-tauri/src/lib.rs:33-38` registers the single-instance plugin first. UAT 4 passed. HEAD runtime: UAT 9 (H2). |

**Score:** 36/37 must-haves verified (0 FAILED, 1 WARNING awaiting a human decision). One deferred item is excluded from the count.

### Deferred Items

| # | Item | Addressed In | Evidence |
|---|------|-------------|----------|
| 1 | Home shows an empty Today's visits area after login (D-13, plan 01-07) | Phase 5 | `ROADMAP.md` Phase 5 success criterion 1. Phase 2 replaced the area with the patient list in `src/views/HomeView.vue`, which has no Today's visits block. |

### Required Artifacts

Every artifact named in the eleven PLAN files exists and is substantive. The artifacts checked directly in this pass were the same set as before, with `worker/src/sync.ts` and `worker/test/sync.test.ts` re-read at HEAD. Glob confirms the test files, `scripts/core-integration.mjs` and `scripts/app-smoke.mjs` exist.

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `src/adapters/desktop.ts` | `src-tauri/src/lib.rs` `generate_handler!` | invoke command names | WIRED | The seven Phase 1 commands match by name. Later phases added more (F7). |
| `crates/core/src/auth/service.rs` | `crates/core/src/sync.rs` | `apply_page` in `download` (`service.rs:311`) | WIRED | Same transaction as the cursor. |
| `crates/core/src/sync.rs` | `crates/core/src/db.rs` | `pull_cursor` in `apply_page` (`sync.rs:438`) | WIRED | |
| `worker/src/index.ts` | `requireToken`, `syncRoutes` | mounted at `/sync` (`index.ts:8-9`) | WIRED | |
| `worker/src/auth.ts` | `users` table | `token_version` and `deleted_at` checked per request (`auth.ts:107`) | WIRED | |
| `worker/src/auth.ts` | `worker/src/sync.ts` | `clinicId` set by `requireToken` (`auth.ts:113`) read by the push check (`sync.ts:35`) | WIRED | New at HEAD (WR-05). |
| `crates/core/src/server.rs` | Worker `/auth/login` and `/sync/pull` | reqwest client (`server.rs:121, 138`) | WIRED | |
| `src-tauri/build.rs` | `src-tauri/api-url.txt` | read in release builds only (`build.rs:17-19`) | WIRED | |
| `src-tauri/src/lib.rs` | `ClinicCore` on `app_local_data_dir` | `open_core` in `setup` (`lib.rs:40-46`) | WIRED | |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| Unit name in the header and login | unit id | `ClinicCore::session_state` (`service.rs:234`) via `get_session` (`commands.rs:53`) and `desktop.ts` | Yes: read from `app_meta` | FLOWING (by reading) |

### Behavioral Spot-Checks

Not run. No builds, tests or Cloudflare calls were made in this pass. The runtime evidence is the user's recorded results: UAT 8 (H1) covers `npm run verify`, the app smoke test and the production 401 check on HEAD; UAT 9 (H2) covers the offline login checks on a Windows 11 build from HEAD. Probe execution: none declared in any of the 22 PLAN or SUMMARY files.

### Requirements Coverage

Cross-reference of PLAN frontmatter against REQUIREMENTS.md: the `requirements:` lists in all eleven PLAN files (01-01 to 01-11) contain only `REQ-project-scaffold`, `REQ-schema-and-sync-api` and `REQ-unit-login`. Each of these is defined in REQUIREMENTS.md (lines 14, 17 and 27) and mapped to Phase 1 in the traceability table (lines 139 to 141). No Phase 1 ID is unclaimed or orphaned.

| Requirement | Source Plans | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| REQ-project-scaffold | 01-01, 01-03, 01-04, 01-08, 01-10, 01-11 | Tauri v2 on Windows 11, Vue 3, Rust SQLite, adapter layer, one WAL `.db` | SATISFIED | Truths 6 to 12. HEAD runtime: UAT 9 (H2). |
| REQ-schema-and-sync-api | 01-02, 01-03, 01-05, 01-06, 01-09 | Full schema local and D1; push and pull API; token rejection; unit check on pushed rows | PARTIAL: every clause met except the UUIDv4 clause | Truths 13 to 21 SATISFIED; truth 22 WARNING. REQUIREMENTS.md marks this requirement complete, but its UUIDv4 wording is not enforced by the server. |
| REQ-unit-login | 01-02, 01-03, 01-04, 01-06, 01-07, 01-08, 01-09, 01-10 | Unit ID and password login, offline and online; unit identity from login | SATISFIED | Truths 23 to 37. HEAD runtime: UAT 9 (H2). |

### Test Quality Audit

| Test File | Linked Req | Active | Skipped | Circular | Assertion Level | Verdict |
|-----------|-----------|--------|---------|----------|-----------------|---------|
| `worker/test/sync.test.ts` (WR-05 tests added at HEAD) | REQ-schema-and-sync-api, REQ-unit-login | 13 test cases plus parameterized cases (file read; not re-run) | 0 | None | Behavioral: 403 status, body, and no row or seq written | PASS (static); suite reported passing on HEAD (UAT 8) |
| `worker/test/{auth,paging,schema}.test.ts` | REQ-schema, REQ-unit-login | per prior run: 82 across the worker suites | 0 | None | Value and behavioral (not re-run) | PASS (static) |
| `crates/core/src/**` tests | REQ-schema, REQ-unit-login | per prior run: 110 | 0 | None | Value (not re-run) | PASS (static) |
| `crates/core/tests/worker_integration.rs` | REQ-unit-login | 0 | 2 `#[ignore]`, each with reason "needs a Worker"; run by `scripts/core-integration.mjs` | None | Behavioral | PASS (gated, not disabled) |
| `scripts/account.test.mjs`, `scripts/smoke.test.mjs` | REQ-unit-login, REQ-schema | per prior run: 7 | 0 | None | Value | PASS (static) |

Disabled-test scan over `worker/test/sync.test.ts` (read in full): no `skip`, `todo` or `only` markers. The earlier scan result for the other Phase 1 test files stands; the only changed test file since then is `sync.test.ts`. Debt-marker scan over the changed files (`worker/src/sync.ts`, `worker/test/sync.test.ts`): no `TBD`, `FIXME`, `XXX` or `todo!`.

## Findings

Severity follows the report rules: BLOCKER means a must-have FAILED; WARNING means enforcement is incomplete or a decision is needed; INFO is informational. No finding is a BLOCKER. Code was not changed.

### F1. RESOLVED: the Worker did not check a pushed row's `clinic_id` against the token (review WR-05)

- **Fix:** commit 5f5bcb7. `worker/src/sync.ts:34-46` refuses a push with 403 `forbidden_clinic` when a row names another unit and that row is not already on the server. The refusal happens before the batch write, so nothing is written. Edits to rows that already exist are still accepted and keep their original `clinic_id`, as before.
- **Race check:** the existence check and the write are separate statements. A row created by the other unit between them still keeps its original `clinic_id`, because the upsert's update clause never sets `clinic_id` (`sync.ts:11`). So the race cannot create a foreign row.
- **Evidence:** tests at `worker/test/sync.test.ts:84-91` and `76-82`; suites passed on HEAD (UAT 8).

### F2. WARNING, decision requested: UUIDv4 is not enforced on ids (prior W2, still open)

- **Where:** `worker/src/schema.ts:10` uses `z.uuid()`; zod's pattern accepts RFC 4122 versions 1 to 8 (`worker/node_modules/zod/v4/core/regexes.js:27`).
- **Must-have:** REQUIREMENTS.md line 18 says `id` is UUIDv4 (truth 22).
- **Why WARNING, not BLOCKER:** PCs generate v4 ids (`service.rs:541`, `patients.rs`, `visits.rs`), so no stored row is affected today. The server does not enforce the stated wording.
- **Decision requested:** see the human verification item.

### F3. WARNING, not a must-have: the capability grants a permission beyond `core:default` (review IN-07, still open)

- **Where:** `src-tauri/capabilities/default.json:6` lists `core:window:allow-destroy`.
- **Relates to:** threat T-01-02 and plans 01-08 and 01-11, which say the capability is `core:default` only. No `.destroy(` call exists in `src/`. No must-have truth covers it, so it does not change the status.
- **Decision requested:** remove the permission, then confirm in the installed build that closing with unsent changes still asks (`docs/windows-checklist.md`).

### F4. WARNING, outside Phase 1 scope: Home offset paging repeats rows when another PC adds a patient (review WR-06)

- **Where:** `src/views/HomeView.vue:37-39` pages with `OFFSET` equal to the rows shown; `crates/core/src/patients.rs:355-356` orders by the code number, descending.
- **Must-haves:** none of Phase 1's. The patient list is Phase 2 work.
- **Decision requested:** keep it tracked under Phase 2 with the keyset paging the reviewer proposed.

### F5. WARNING, decision already recorded: password minimum removed

- **Where:** `worker/src/auth.ts:19` accepts 1 to 256 characters; `scripts/account.mjs` checks the same range. The lockout (10 failures, 15 minutes, `auth.ts:13-14`) is unchanged.
- **Plan record:** plan 01-02 Task 3 says a password under 10 characters is refused. The user removed the minimum after Task 2 (commit `b2b19d3`, recorded in 01-09-SUMMARY). No must-have sets a length. No override is added here.

### F6. WARNING, record accuracy: the installer name and hash disagree across records

- **Where:** `docs/windows-checklist.md:12-13` names `icmed_0.1.0_x64-setup.exe` (SHA-256 `bb6df06d...`). Line 32 expects `icmed_1.0.0-beta_x64-setup.exe`. `01-10-SUMMARY.md` records `icmed_0.1.0_x64-setup.exe` with SHA-256 `a34e8bb1...`.
- **Not done:** the file was not hashed in this pass. The runtime evidence for truth 12 is UAT 9 (H2) on a HEAD build, not the hashed file.
- **Decision requested:** correct the checklist to the hash of the installer that was actually tested.

### F7. INFO

- `generate_handler!` lists 17 commands (`src-tauri/src/lib.rs:55-73`). Plan 01-08 said "exactly the seven commands". That was true when written; Phases 2 to 4 added commands. Not a Phase 1 finding.
- The background token thread (prior I1) was replaced by the Phase 4 sync loop (`commands.rs:236-243`, every 30 s). Prior I1 no longer applies.
- Review IN-08 confirmed: `src/App.vue:62` infers "can sync" from `notice === null`. No current mismatch.
- Review IN-09 confirmed: invalid input is reported as `internal` at `crates/core/src/visits.rs` lines 94, 126 and 143.
- Review IN-10 confirmed: the visit upsert (`visits.rs:63-68`) has no unchanged-row guard. A Phase 3 and Phase 4 concern.
- The Phase 4 UAT issue (long patient names wrapping at 125% and 150%, `04-UAT.md:84`) is cosmetic and not a login issue.

## Human Verification Required

One item drives `human_needed`. H1 and H2 from the prior report are closed by UAT tests 8 and 9 and are no longer listed.

- **Decision: how ids are checked (truth 22, F2).** REQUIREMENTS.md line 18 requires UUIDv4 ids. The Worker accepts UUID versions 1 to 8. Choose one: (a) add a version-4-only check to `worker/src/schema.ts` with a test in `worker/test/schema.test.ts`; (b) amend REQUIREMENTS.md line 18 to say UUID and note that PCs generate v4. Option (b) needs no code change. To accept the current behavior without a requirement edit, add an override entry for "Ids are UUIDv4" to this frontmatter, with `accepted_by` and `accepted_at` filled in by the person accepting it. Expected: a recorded choice. Re-running verification after that choice should give `passed`.

## Gaps Summary

None block the phase goal. No must-have is FAILED, no artifact is MISSING or STUB, and no key link is NOT_WIRED, so there is no `gaps:` section. The one open must-have is truth 22, a WARNING that needs a recorded decision. That decision keeps the status at `human_needed`. F3 to F6 are findings that do not change the status.

---

_Verified: 2026-12-30T12:06:39Z_
_Verifier: Claude (gsd-verifier)_
