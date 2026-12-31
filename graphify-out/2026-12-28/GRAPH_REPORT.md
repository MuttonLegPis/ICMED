# Graph Report - ICMED  (2026-12-28)

## Corpus Check
- 175 files · ~137,198 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .ico 1, .example 1)

## Summary
- 1381 nodes · 2906 edges · 71 communities (58 shown, 13 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 170 edges (avg confidence: 0.83)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a3ee0d50`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Ops scripts and smoke tests
- Phase 2 patient plans
- Auth service tests
- Server API client
- Sync pull and apply
- service.rs
- worker/package.json
- Frontend package config
- Adapter and sync contracts
- commands.rs
- Local database
- Requirements and roadmap
- Core errors
- ClinicCore sessions
- Phase 1 brief and ingest
- memory.ts
- Phase 1 plans
- Credential hashing
- Tauri app config
- Worker sync schema
- SetupView.vue
- Phase 2 Plan 01: Register a patient and open the case file Summary
- HomeView.vue
- paging.test.ts
- Phase 2 Plan 03: Document-style case file Summary
- patients.rs
- helpers.ts
- MemoryAdapter
- Phase 1 decisions
- core/migrations/0001_initial.sql
- vue
- ResetDialog.test.ts
- SetupView.vue
- auth.ts
- Worker TS config
- HomeView.test.ts
- CaseFileView.vue
- Root TS config
- worker/migrations/0001_initial.sql
- Phase 2 Plan 02: Complete the New patient form Summary
- PatientFormView.test.ts
- Ingest resolutions
- PatientFormView.test.ts
- Sync counter decisions
- Recovery and printing
- DataAdapter
- DesktopSqliteAdapter
- default.json
- Fixed stub: opened database always answe
- ICMED project instructions
- icmed
- dev-env.sh
- Phase 1 Review Disposition
- AppDialog.vue
- ResetDialog.vue
- fs
- DataAdapter.ts
- MatchPanel.vue
- LoginView.test.ts
- Phase 2 Plan 04: Home as the patient list Summary
- SessionState
- Observer
- deferred-items.md
- SetupView.test.ts
- .continue-here.md
- scripts
- LoginView.vue
- src-tauri/src/lib.rs

## God Nodes (most connected - your core abstractions)
1. `CoreError` - 68 edges
2. `pc()` - 36 edges
3. `ClinicCore` - 34 edges
4. `MemoryAdapter` - 33 edges
5. `DataAdapter` - 21 edges
6. `vue` - 21 edges
7. `AdapterError` - 20 edges
8. `ServerError` - 20 edges
9. `next_start()` - 20 edges
10. `DesktopSqliteAdapter` - 19 edges

## Surprising Connections (you probably didn't know these)
- `DataAdapter contract` --references--> `DataAdapter`  [EXTRACTED]
  .planning/phases/01-foundation-and-unit-login/01-04-PLAN.md → src/adapters/DataAdapter.ts
- `Vue data-adapter layer` --semantically_similar_to--> `CON-data-adapter`  [INFERRED] [semantically similar]
  icmed_phase1.md → .planning/intel/constraints.md
- `Plan 01-01: npm workspace` --implements--> `Vue data-adapter layer`  [INFERRED]
  .planning/phases/01-foundation-and-unit-login/01-01-PLAN.md → icmed_phase1.md
- `blocking()` --references--> `CoreError`  [EXTRACTED]
  src-tauri/src/commands.rs → crates/core/src/error.rs
- `CommandError` --references--> `CoreError`  [EXTRACTED]
  src-tauri/src/commands.rs → crates/core/src/error.rs

## Import Cycles
- 2-file cycle: `crates/core/src/db.rs -> crates/core/src/lib.rs -> crates/core/src/db.rs`
- 2-file cycle: `crates/core/src/lib.rs -> crates/core/src/patients.rs -> crates/core/src/lib.rs`
- 2-file cycle: `crates/core/src/lib.rs -> crates/core/src/server.rs -> crates/core/src/lib.rs`
- 3-file cycle: `crates/core/src/lib.rs -> crates/core/src/patients.rs -> crates/core/src/time.rs -> crates/core/src/lib.rs`
- 3-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/server.rs -> crates/core/src/lib.rs -> crates/core/src/auth/service.rs`
- 3-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/db.rs -> crates/core/src/lib.rs -> crates/core/src/auth/service.rs`
- 3-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/time.rs -> crates/core/src/lib.rs -> crates/core/src/auth/service.rs`
- 3-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/sync.rs -> crates/core/src/lib.rs -> crates/core/src/auth/service.rs`
- 4-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/server.rs -> crates/core/src/lib.rs -> crates/core/src/patients.rs -> crates/core/src/auth/service.rs`
- 4-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/db.rs -> crates/core/src/lib.rs -> crates/core/src/patients.rs -> crates/core/src/auth/service.rs`
- 4-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/time.rs -> crates/core/src/lib.rs -> crates/core/src/patients.rs -> crates/core/src/auth/service.rs`
- 4-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/sync.rs -> crates/core/src/lib.rs -> crates/core/src/patients.rs -> crates/core/src/auth/service.rs`
- 4-file cycle: `crates/core/src/auth/service_tests.rs -> crates/core/src/server.rs -> crates/core/src/lib.rs -> crates/core/src/patients.rs -> crates/core/src/auth/service_tests.rs`
- 4-file cycle: `crates/core/src/auth/service_tests.rs -> crates/core/src/time.rs -> crates/core/src/lib.rs -> crates/core/src/patients.rs -> crates/core/src/auth/service_tests.rs`
- 4-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/sync.rs -> crates/core/src/db.rs -> crates/core/src/lib.rs -> crates/core/src/auth/service.rs`
- 5-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/sync.rs -> crates/core/src/db.rs -> crates/core/src/lib.rs -> crates/core/src/patients.rs -> crates/core/src/auth/service.rs`

## Hyperedges (group relationships)
- **Lossless sync design** — planning_phases_01_foundation_and_unit_login_01_research_atomic_seq_push, planning_phases_01_foundation_and_unit_login_01_research_snapshot_pull, planning_phases_01_foundation_and_unit_login_01_research_no_foreign_keys, planning_phases_01_foundation_and_unit_login_01_05_plan_sync_contract [EXTRACTED 1.00]
- **Offline and online unit login flow** — planning_phases_01_foundation_and_unit_login_01_06_plan_clinic_core, planning_phases_01_foundation_and_unit_login_01_context_password_reset_pickup, planning_phases_01_foundation_and_unit_login_01_context_recovery_code, planning_phases_01_foundation_and_unit_login_01_06_plan_strict_401 [EXTRACTED 1.00]
- **Phase 1 foundation plans** — _planning_phases_01_foundation_and_unit_login_01_01_plan_plan, _planning_phases_01_foundation_and_unit_login_01_02_plan_plan, _planning_phases_01_foundation_and_unit_login_01_03_plan_plan [EXTRACTED 1.00]
- **Delta sync: schema, sequence cursor, page apply** — _planning_phases_01_foundation_and_unit_login_01_02_plan_d1_schema, _planning_intel_resolutions_r3, _planning_phases_01_foundation_and_unit_login_01_03_plan_apply_page, _planning_phases_01_foundation_and_unit_login_01_03_plan_local_database, _planning_requirements_req_cross_unit_sync [INFERRED 0.85]
- **Keeping development and test runs away from real records** — planning_phases_01_foundation_and_unit_login_01_11_plan_dev_identifier, planning_phases_01_foundation_and_unit_login_01_08_plan_build_address_guard, planning_phases_01_foundation_and_unit_login_01_09_plan_staging_production, planning_phases_01_foundation_and_unit_login_01_05_plan_smoke_script [INFERRED 0.85]
- **Patient code integrity** — planning_phases_02_patients_and_case_files_02_01_plan_unit_prefixed_patient_codes_vas_vad, planning_phases_02_patients_and_case_files_02_02_plan_one_pc_per_unit_login_d_17, planning_phases_02_patients_and_case_files_02_ui_spec_duplicate_code_tag_d_18, planning_phases_02_patients_and_case_files_02_04_plan_find_by_patient_code [INFERRED 0.85]
- **Offline and online unit login** — _planning_phases_01_foundation_and_unit_login_01_02_plan_auth_login, _planning_phases_01_foundation_and_unit_login_01_02_plan_password_rule, _planning_phases_01_foundation_and_unit_login_01_03_plan_credential_hashing, _planning_phases_01_foundation_and_unit_login_01_02_plan_account_script, _planning_intel_resolutions_r1, _planning_requirements_req_unit_login [INFERRED 0.85]
- **Phase 2 execution plans** — planning_phases_02_patients_and_case_files_02_01_plan_doc, planning_phases_02_patients_and_case_files_02_02_plan_doc, planning_phases_02_patients_and_case_files_02_03_plan_doc, planning_phases_02_patients_and_case_files_02_04_plan_doc, planning_phases_02_patients_and_case_files_02_05_plan_doc, planning_phases_02_patients_and_case_files_02_06_plan_doc [INFERRED 0.95]
- **Unit login, recovery and reset** — planning_phases_01_foundation_and_unit_login_01_verification_unit_login_req_unit_login, planning_phases_01_foundation_and_unit_login_01_verification_offline_login, planning_phases_01_foundation_and_unit_login_01_ui_spec_recovery_code, planning_phases_01_foundation_and_unit_login_01_ui_spec_reset_this_pc, planning_phases_01_foundation_and_unit_login_01_security_login_lockout_10_tries_15_minutes [INFERRED 0.95]

## Communities (71 total, 13 thin omitted)

### Community 0 - "Ops scripts and smoke tests"
Cohesion: 0.06
Nodes (46): askHidden(), buildAccountSql(), checkPassword(), checkPasswords(), checkUnit(), main(), parseArgs(), seedLocalLogin() (+38 more)

### Community 1 - "Phase 2 patient plans"
Cohesion: 0.07
Nodes (45): account.mjs unit account and password reset, Cloudflare Worker icmed-api with D1, Cloudflare Setup Steps, Windows 11 Installer Checklist, Database fault reported as network failure (WR-02), Phase 1 Code Review Report, Records folder deletable by uninstaller (IN-05), Script tests missing from verify (WR-04) (+37 more)

### Community 2 - "Auth service tests"
Cohesion: 0.08
Nodes (48): a_cursor_that_does_not_move_ends_the_download(), a_download_that_fails_can_be_run_again(), a_local_database_fault_is_not_reported_as_a_download_failure(), a_network_fault_while_fetching_a_token_invalidates_nothing(), a_new_cloud_password_replaces_the_old_one(), a_password_the_server_refuses_stops_working_at_the_next_start(), a_reset_never_replaces_an_earlier_kept_file(), a_reset_that_cannot_rename_the_file_changes_nothing() (+40 more)

### Community 3 - "Server API client"
Cohesion: 0.06
Nodes (33): CaseFile, Change, CaseFiles, Patients, Visits, Patient, PullPage, Visit (+25 more)

### Community 4 - "Sync pull and apply"
Cohesion: 0.21
Nodes (17): a_failing_row_keeps_nothing_from_the_page_and_the_old_cursor(), a_newer_or_equal_row_replaces_every_column(), an_older_row_leaves_the_local_one_and_its_sync_status(), an_unknown_table_is_an_error_and_unknown_fields_are_not(), applies_a_visit_before_its_case_file_and_patient(), apply_page(), applying_a_page_twice_changes_nothing(), case_file() (+9 more)

### Community 5 - "service.rs"
Cohesion: 0.09
Nodes (17): Open, PendingSetup, rename_patiently(), RowMeta, Session, Token, TOKEN_MARGIN, TokenOutcome (+9 more)

### Community 6 - "worker/package.json"
Cohesion: 0.15
Nodes (17): @cloudflare/vitest-plugin, jose, wrangler, zod, dependencies, jose@6.3.1, zod@4.6.7, devDependencies (+9 more)

### Community 7 - "Frontend package config"
Cohesion: 0.09
Nodes (27): devDependencies, jsdom@31.3.0, @tauri-apps/cli@2.13.1, typescript@~6.0.3, vite@8.4.6, @vitejs/plugin-vue@6.1.2, vitest@5.1.2, vue-tsc@3.4.5 (+19 more)

### Community 8 - "Adapter and sync contracts"
Cohesion: 0.06
Nodes (26): DataAdapter contract, Plan 01-04: Data Contract and Shared Components, Design tokens and eight shared components, Summary 01-04: Data Contract and Components, Plan 01-05: Sync Push/Pull and Smoke Script, Worker smoke script (1,200 rows), Sync push/pull contract, Summary 01-05: Sync API and Smoke Test (+18 more)

### Community 9 - "commands.rs"
Cohesion: 0.23
Nodes (19): SetupStarted, begin_setup(), blocking(), close_app(), CommandError, core(), fetch_token(), find_patient_by_code() (+11 more)

### Community 10 - "Local database"
Cohesion: 0.15
Nodes (22): CLINIC_ID, count_pending(), counts_pending_rows_in_the_three_record_tables(), creates_every_table_and_index_without_foreign_keys(), meta_delete(), meta_get(), meta_set(), meta_values_can_be_replaced_and_deleted() (+14 more)

### Community 11 - "Requirements and roadmap"
Cohesion: 0.14
Nodes (24): REQ-auto-save, REQ-case-file-page, REQ-cross-unit-sync, REQ-duplicate-patient-warning, REQ-home-todays-visits, REQ-instant-search, REQ-keyboard-shortcuts, REQ-offline-operation (+16 more)

### Community 12 - "Core errors"
Cohesion: 0.08
Nodes (22): CoreError, Database, DataFolder, DownloadFailed, Hashing, Internal, InvalidCredentials, InvalidDate (+14 more)

### Community 14 - "Phase 1 brief and ingest"
Cohesion: 0.17
Nodes (18): Ingest Conflict Detection Report, CON-data-adapter, CON-sync-loop, CON-sync-metadata, Intel Constraints, Intel Context, Intel Decisions, Intel Requirements (+10 more)

### Community 15 - "memory.ts"
Cohesion: 0.11
Nodes (13): @tauri-apps/api@2.13.0, @tauri-apps/api, sources, ADAPTER_ERROR_CODES, AdapterErrorCode, CodeLookup, PatientInput, PatientMatches (+5 more)

### Community 16 - "Phase 1 plans"
Cohesion: 0.16
Nodes (16): Warning: Offline login versus server-side password check, Plan 01-01: npm workspace, Summary 01-01, scripts/account.mjs unit account script, POST /auth/login and requireToken middleware, Plan 01-02: D1 schema, login, account script, Summary 01-02, Argon2id hashing and recovery codes (+8 more)

### Community 17 - "Credential hashing"
Cohesion: 0.15
Nodes (10): a_malformed_stored_hash_is_just_wrong(), ALPHABET, generate_recovery_code(), hash_secret(), normalize_recovery_code(), only_the_right_secret_verifies(), recovery_codes_are_four_groups_of_four_and_never_repeat(), typing_variations_normalize_to_the_same_code() (+2 more)

### Community 18 - "Tauri app config"
Cohesion: 0.10
Nodes (19): app, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl, frontendDist (+11 more)

### Community 19 - "Worker sync schema"
Cohesion: 0.14
Nodes (16): columns(), common, date, id, PULL_MAX_ROWS, PUSH_MAX_BYTES, pushSchema, richText (+8 more)

### Community 20 - "SetupView.vue"
Cohesion: 0.08
Nodes (24): EMPTY_NAME, EMPTY_PASSWORD, EMPTY_UNIT_ID, INVALID_AGE, MESSAGES, NO_GENDER, PATIENT_NOT_SAVED, adapter (+16 more)

### Community 21 - "Phase 2 Plan 01: Register a patient and open the case file Summary"
Cohesion: 0.15
Nodes (12): Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Next Phase Readiness, Performance, Phase 2 Plan 01: Register a patient and open the case file Summary (+4 more)

### Community 22 - "HomeView.vue"
Cohesion: 0.09
Nodes (18): setReturnPoint(), Notice, UNIT_NAMES, adapter, back, end, failed, home (+10 more)

### Community 23 - "paging.test.ts"
Cohesion: 0.11
Nodes (26): PUSH_MAX_ROWS, AT, caseFile(), Change, HASH, patient(), pull(), push() (+18 more)

### Community 24 - "Phase 2 Plan 03: Document-style case file Summary"
Cohesion: 0.14
Nodes (13): Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Next Phase Readiness, Performance, Phase 2 Plan 03: Document-style case file Summary (+5 more)

### Community 25 - "patients.rs"
Cohesion: 0.09
Nodes (64): a_code_finds_the_patients_that_have_it_and_are_not_trashed(), a_failed_case_file_leaves_no_patient(), a_gender_outside_the_three_values_is_refused(), a_locked_app_reads_and_writes_no_patient(), a_mobile_finds_every_patient_with_that_number_at_both_units(), a_name_and_a_gender_make_one_pending_patient_and_one_case_file(), a_name_matches_in_any_order_and_as_a_part_of_a_longer_one(), a_patient_found_by_mobile_is_not_listed_or_counted_again() (+56 more)

### Community 26 - "helpers.ts"
Cohesion: 0.14
Nodes (7): app, Cloudflare, Env, failTimes(), LoginBody, login(), PASSWORD

### Community 27 - "MemoryAdapter"
Cohesion: 0.20
Nodes (4): setUp(), AdapterError, MemoryAdapter, normalize()

### Community 28 - "Phase 1 decisions"
Cohesion: 0.14
Nodes (6): Plan 01-11: Desktop Tracer, Summary 01-11: Desktop Tracer, Phase 1 Context and Decisions, Phase 1 Discussion Log, D1 500 MB capacity warning, Phase 1 Research

### Community 29 - "core/migrations/0001_initial.sql"
Cohesion: 0.18
Nodes (17): app_meta, case_files, case_files_pending, case_files_updated_at, clinic_settings, patients, patients_full_name, patients_patient_code (+9 more)

### Community 30 - "vue"
Cohesion: 0.13
Nodes (15): dependencies, vue@3.5.48, vue-router@5.7.7, vue, vue-router, adapter, route, router (+7 more)

### Community 31 - "ResetDialog.test.ts"
Cohesion: 0.24
Nodes (11): button(), confirm(), dialog(), disabled(), fill(), inputs(), locked, mounted (+3 more)

### Community 32 - "SetupView.vue"
Cohesion: 0.09
Nodes (21): reset(), errorMessage(), submit(), adapter, busy, code, error, finish() (+13 more)

### Community 33 - "auth.ts"
Cohesion: 0.23
Nodes (11): hono, hono@4.13.28, AuthEnv, authRoutes, credentials, requireToken, signingKey(), fromHex() (+3 more)

### Community 34 - "Worker TS config"
Cohesion: 0.15
Nodes (12): compilerOptions, isolatedModules, lib, module, moduleResolution, noEmit, skipLibCheck, strict (+4 more)

### Community 35 - "HomeView.test.ts"
Cohesion: 0.10
Nodes (19): ReturnPoint, takeReturnPoint(), button(), click(), described(), FakeObserver, lookUp(), lookupField() (+11 more)

### Community 36 - "CaseFileView.vue"
Cohesion: 0.16
Nodes (13): formatIstDate(), istToday(), msUntilIstMidnight(), parts, adapter, bar, failed, heading (+5 more)

### Community 37 - "Root TS config"
Cohesion: 0.17
Nodes (11): compilerOptions, isolatedModules, lib, module, moduleResolution, noEmit, skipLibCheck, strict (+3 more)

### Community 38 - "worker/migrations/0001_initial.sql"
Cohesion: 0.26
Nodes (11): case_files, case_files_seq, case_files_updated_at, patients, patients_seq, patients_updated_at, sync_counter, users (+3 more)

### Community 39 - "Phase 2 Plan 02: Complete the New patient form Summary"
Cohesion: 0.15
Nodes (12): Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Next Phase Readiness, Performance, Phase 2 Plan 02: Complete the New patient form Summary (+4 more)

### Community 40 - "PatientFormView.test.ts"
Cohesion: 0.09
Nodes (12): @vue/test-utils@2.6.0, @vue/test-utils, adapterKey, mounted, unlocked, createAppRouter(), mounted, open() (+4 more)

### Community 41 - "Ingest resolutions"
Cohesion: 0.22
Nodes (7): Warning: Append-only visits versus editable visits, Warning: Ambiguous meaning of unit, User Resolutions, PROJECT: icmed, Success metric: full clinic day at both units, offline, all visits synced, REQ-case-file-browser, Case file and visit design

### Community 42 - "PatientFormView.test.ts"
Cohesion: 0.13
Nodes (15): back(), button(), field(), fillAll(), fillRequired(), mounted, press(), radio() (+7 more)

### Community 43 - "Sync counter decisions"
Cohesion: 0.28
Nodes (6): Warning: Blood group and allergies missing from form, Warning: Timestamp pull cursor can skip rows, Transactional apply_page with pull_cursor, Local SQLite open_db with WAL and migrations, REQ-patient-registration, Core schema draft: patients, case_files, visits, users

### Community 44 - "Recovery and printing"
Cohesion: 0.22
Nodes (7): Warning: Clinic header settings have no storage, Warning: Delete and restore rules undefined, REQ-a4-print, REQ-clinic-settings, REQ-local-backups, REQ-trash-restore, Roadmap Phase 6: Recovery, Printing and Clinic-Day Check

### Community 47 - "default.json"
Cohesion: 0.33
Nodes (5): description, identifier, permissions, $schema, windows

### Community 55 - "AppDialog.vue"
Cohesion: 0.38
Nodes (6): dialog, emit, focusable(), onKeydown(), opener, titleId

### Community 56 - "ResetDialog.vue"
Cohesion: 0.09
Nodes (19): capsLock, field, model, props, shown, adapter, busy, close() (+11 more)

### Community 57 - "fs"
Cohesion: 0.31
Nodes (4): setup_downloads_what_the_worker_holds(), var(), main(), set_api_url()

### Community 58 - "DataAdapter.ts"
Cohesion: 0.23
Nodes (10): Patient, MemoryData, props, rest, emit, table, ageText(), currentAge() (+2 more)

### Community 59 - "MatchPanel.vue"
Cohesion: 0.14
Nodes (10): useAdapter(), adapter, failed, groups, props, results, total, adapter (+2 more)

### Community 60 - "LoginView.test.ts"
Cohesion: 0.22
Nodes (8): MemoryOptions, field(), locked, mounted, { session, setSession }, start(), submit(), View

### Community 61 - "Phase 2 Plan 04: Home as the patient list Summary"
Cohesion: 0.15
Nodes (12): Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Next Phase Readiness, Performance, Phase 2 Plan 04: Home as the patient list Summary (+4 more)

### Community 62 - "SessionState"
Cohesion: 0.20
Nodes (8): Notice, PasswordChanged, RecoverySession, SessionState, Locked, SetupRequired, StartupError, Unlocked

### Community 65 - "SetupView.test.ts"
Cohesion: 0.16
Nodes (7): deferred(), mounted, password(), { session, setSession }, signIn(), unitId(), View

### Community 67 - ".continue-here.md"
Cohesion: 0.50
Nodes (3): Critical Anti-Patterns, Infrastructure State, Required Reading (in order)

### Community 68 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, dev, test, typecheck, types, wrangler

### Community 69 - "LoginView.vue"
Cohesion: 0.17
Nodes (10): adapter, busy, code, error, field, mode, password, resetting (+2 more)

### Community 70 - "src-tauri/src/lib.rs"
Cohesion: 0.33
Nodes (3): Ready, open_core(), run()

## Knowledge Gaps
- **71 isolated node(s):** `Database`, `DataFolder`, `DownloadFailed`, `Hashing`, `Internal` (+66 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 522 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `DataAdapter` connect `DataAdapter` to `Adapter and sync contracts`, `memory.ts`, `MemoryAdapter`, `DesktopSqliteAdapter`, `DataAdapter.ts`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `ClinicCore` (e.g. with `next_start()` and `restart()`) actually correct?**
  _`ClinicCore` has 4 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Database`, `DataFolder`, `DownloadFailed` to the rest of the system?**
  _71 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Ops scripts and smoke tests` be split into smaller, more focused modules?**
  _Cohesion score 0.05627545353572751 - nodes in this community are weakly interconnected._
- **Why does `CoreError` connect `Core errors` to `Auth service tests`, `Server API client`, `Sync pull and apply`, `service.rs`, `commands.rs`, `Local database`, `ClinicCore sessions`, `Credential hashing`, `patients.rs`, `src-tauri/src/lib.rs`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Should `Phase 2 patient plans` be split into smaller, more focused modules?**
  _Cohesion score 0.06538461538461539 - nodes in this community are weakly interconnected._
- **Why does `DataAdapter contract` connect `Adapter and sync contracts` to `DataAdapter`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._