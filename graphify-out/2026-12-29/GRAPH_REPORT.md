# Graph Report - ICMED  (2026-12-29)

## Corpus Check
- 188 files · ~153,081 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .ico 1, .example 1)

## Summary
- 1557 nodes · 3149 edges · 80 communities (68 shown, 12 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 186 edges (avg confidence: 0.84)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `dc6c56ae`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Ops scripts and smoke tests
- Phase 2 patient plans
- Auth service tests
- server.rs
- PatientFormView.test.ts
- service.rs
- worker/package.json
- Frontend package config
- Adapter and sync contracts
- commands.rs
- sync.rs
- Requirements and roadmap
- Core errors
- ClinicCore sessions
- Phase 1 brief and ingest
- Info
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
- ref_vitest
- MemoryAdapter
- Phase 1 decisions
- core/migrations/0001_initial.sql
- Phase 2 Plan 06: Edit Patient Summary
- ResetDialog.test.ts
- SetupView.vue
- auth.ts
- Worker TS config
- SetupView.test.ts
- Patient
- Root TS config
- worker/migrations/0001_initial.sql
- Phase 2 Plan 02: Complete the New patient form Summary
- CaseFileView.test.ts
- Ingest resolutions
- HomeView.test.ts
- Sync counter decisions
- Recovery and printing
- DesktopSqliteAdapter
- 02-REVIEW-DISPOSITION.md
- default.json
- Fixed stub: opened database always answe
- ICMED project instructions
- icmed
- dev-env.sh
- Phase 1 Review Disposition
- PasswordField.vue
- ResetDialog.vue
- src-tauri/src/lib.rs
- LoginView.test.ts
- DataAdapter
- TokenOutcome
- Phase 2 Plan 04: Home as the patient list Summary
- db.rs
- Observer
- deferred-items.md
- Goal Achievement
- Phase 3 — UI Design Contract
- Phase 2 Plan 05: Possible Existing Patient Warning Summary
- TextField.vue
- DataAdapter.ts
- Tests
- LoginView.vue
- Phase 3: Visit Notes - Context
- Phase 02 — Security
- AppDialog.vue
- worker_integration.rs
- ist-date.ts
- scripts
- Phase 3: Visit Notes - Discussion Log

## God Nodes (most connected - your core abstractions)
1. `CoreError` - 69 edges
2. `pc()` - 42 edges
3. `MemoryAdapter` - 34 edges
4. `ClinicCore` - 34 edges
5. `DataAdapter` - 22 edges
6. `AdapterError` - 21 edges
7. `input()` - 21 edges
8. `vue` - 21 edges
9. `DesktopSqliteAdapter` - 20 edges
10. `ServerError` - 20 edges

## Surprising Connections (you probably didn't know these)
- `Deviations from Plan` --references--> `istToday()`  [INFERRED]
  .planning/phases/02-patients-and-case-files/02-06-SUMMARY.md → src/ist-date.ts
- `2. Collapsed and expanded cards (D-08)` --references--> `formatIstDate()`  [INFERRED]
  .planning/phases/03-visit-notes/03-UI-SPEC.md → src/ist-date.ts
- `Observable Truths` --references--> `ageText()`  [INFERRED]
  .planning/phases/02-patients-and-case-files/02-VERIFICATION.md → src/patient.ts
- `Tasks` --references--> `retry()`  [INFERRED]
  .planning/quick/261229-1hh-fix-the-three-ui-review-warnings-for-pha/261229-1hh-SUMMARY.md → src/views/HomeView.vue
- `Carried Over From the Previous Review` --references--> `msUntilIstMidnight()`  [INFERRED]
  .planning/phases/02-patients-and-case-files/02-REVIEW.md → src/ist-date.ts

## Import Cycles
- 2-file cycle: `crates/core/src/db.rs -> crates/core/src/lib.rs -> crates/core/src/db.rs`
- 2-file cycle: `crates/core/src/lib.rs -> crates/core/src/server.rs -> crates/core/src/lib.rs`
- 3-file cycle: `crates/core/src/lib.rs -> crates/core/src/patients.rs -> crates/core/src/time.rs -> crates/core/src/lib.rs`
- 3-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/server.rs -> crates/core/src/lib.rs -> crates/core/src/auth/service.rs`
- 3-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/sync.rs -> crates/core/src/lib.rs -> crates/core/src/auth/service.rs`
- 3-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/db.rs -> crates/core/src/lib.rs -> crates/core/src/auth/service.rs`
- 3-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/time.rs -> crates/core/src/lib.rs -> crates/core/src/auth/service.rs`
- 4-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/server.rs -> crates/core/src/lib.rs -> crates/core/src/patients.rs -> crates/core/src/auth/service.rs`
- 4-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/sync.rs -> crates/core/src/lib.rs -> crates/core/src/patients.rs -> crates/core/src/auth/service.rs`
- 4-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/db.rs -> crates/core/src/lib.rs -> crates/core/src/patients.rs -> crates/core/src/auth/service.rs`
- 4-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/time.rs -> crates/core/src/lib.rs -> crates/core/src/patients.rs -> crates/core/src/auth/service.rs`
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

## Communities (80 total, 12 thin omitted)

### Community 0 - "Ops scripts and smoke tests"
Cohesion: 0.06
Nodes (46): askHidden(), buildAccountSql(), checkPassword(), checkPasswords(), checkUnit(), main(), parseArgs(), seedLocalLogin() (+38 more)

### Community 1 - "Phase 2 patient plans"
Cohesion: 0.07
Nodes (45): account.mjs unit account and password reset, Cloudflare Worker icmed-api with D1, Cloudflare Setup Steps, Windows 11 Installer Checklist, Database fault reported as network failure (WR-02), Phase 1 Code Review Report, Records folder deletable by uninstaller (IN-05), Script tests missing from verify (WR-04) (+37 more)

### Community 2 - "Auth service tests"
Cohesion: 0.08
Nodes (48): a_cursor_that_does_not_move_ends_the_download(), a_download_that_fails_can_be_run_again(), a_local_database_fault_is_not_reported_as_a_download_failure(), a_network_fault_while_fetching_a_token_invalidates_nothing(), a_new_cloud_password_replaces_the_old_one(), a_password_the_server_refuses_stops_working_at_the_next_start(), a_reset_never_replaces_an_earlier_kept_file(), a_reset_that_cannot_rename_the_file_changes_nothing() (+40 more)

### Community 3 - "server.rs"
Cohesion: 0.07
Nodes (25): a_200_login_parses_and_sends_the_credentials(), a_200_pull_parses_and_sends_the_cursor_and_token(), a_closed_port_and_a_silent_server_are_unreachable(), a_pull_answered_with_401_is_unauthorized(), answer(), HttpServerApi, is_error(), LOGIN_BODY (+17 more)

### Community 4 - "PatientFormView.test.ts"
Cohesion: 0.11
Nodes (18): back(), button(), caseFile, field(), fillAll(), fillRequired(), mounted, patient() (+10 more)

### Community 5 - "service.rs"
Cohesion: 0.10
Nodes (9): PendingSetup, rename_patiently(), RowMeta, Token, TOKEN_MARGIN, LoginOk, Secret, ServerApi (+1 more)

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
Cohesion: 0.22
Nodes (20): SetupStarted, begin_setup(), blocking(), close_app(), CommandError, core(), fetch_token(), find_patient_by_code() (+12 more)

### Community 10 - "sync.rs"
Cohesion: 0.10
Nodes (34): CaseFile, Change, CaseFiles, Patients, Visits, Patient, PullPage, Visit (+26 more)

### Community 11 - "Requirements and roadmap"
Cohesion: 0.14
Nodes (24): REQ-auto-save, REQ-case-file-page, REQ-cross-unit-sync, REQ-duplicate-patient-warning, REQ-home-todays-visits, REQ-instant-search, REQ-keyboard-shortcuts, REQ-offline-operation (+16 more)

### Community 12 - "Core errors"
Cohesion: 0.08
Nodes (22): CoreError, Database, DataFolder, DownloadFailed, Hashing, Internal, InvalidCredentials, InvalidDate (+14 more)

### Community 13 - "ClinicCore sessions"
Cohesion: 0.26
Nodes (5): ClinicCore, Open, Session, write_user(), meta_delete()

### Community 14 - "Phase 1 brief and ingest"
Cohesion: 0.17
Nodes (18): Ingest Conflict Detection Report, CON-data-adapter, CON-sync-loop, CON-sync-metadata, Intel Constraints, Intel Context, Intel Decisions, Intel Requirements (+10 more)

### Community 15 - "Info"
Cohesion: 0.17
Nodes (11): CR-01: Mobile normalization silently discards or invents what was typed, Critical Issues, IN-01: Gender labels are defined twice and the list shows unknown values differently, IN-02: Case file and form views read the route id only on mount, IN-03: Scroll reset also runs when navigation is cancelled, IN-04: `msUntilIstMidnight` has no caller left outside its test, Info, Phase 2: Code Review Report (+3 more)

### Community 16 - "Phase 1 plans"
Cohesion: 0.16
Nodes (16): Warning: Offline login versus server-side password check, Plan 01-01: npm workspace, Summary 01-01, scripts/account.mjs unit account script, POST /auth/login and requireToken middleware, Plan 01-02: D1 schema, login, account script, Summary 01-02, Argon2id hashing and recovery codes (+8 more)

### Community 17 - "Credential hashing"
Cohesion: 0.14
Nodes (11): a_malformed_stored_hash_is_just_wrong(), ALPHABET, generate_recovery_code(), hash_secret(), normalize_recovery_code(), only_the_right_secret_verifies(), recovery_codes_are_four_groups_of_four_and_never_repeat(), typing_variations_normalize_to_the_same_code() (+3 more)

### Community 18 - "Tauri app config"
Cohesion: 0.10
Nodes (19): app, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl, frontendDist (+11 more)

### Community 19 - "Worker sync schema"
Cohesion: 0.14
Nodes (16): columns(), common, date, id, PULL_MAX_ROWS, PUSH_MAX_BYTES, pushSchema, richText (+8 more)

### Community 20 - "SetupView.vue"
Cohesion: 0.07
Nodes (27): EMPTY_NAME, EMPTY_PASSWORD, EMPTY_UNIT_ID, INVALID_AGE, MESSAGES, NO_GENDER, PATIENT_NOT_SAVED, adapter (+19 more)

### Community 21 - "Phase 2 Plan 01: Register a patient and open the case file Summary"
Cohesion: 0.15
Nodes (12): Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Next Phase Readiness, Performance, Phase 2 Plan 01: Register a patient and open the case file Summary (+4 more)

### Community 22 - "HomeView.vue"
Cohesion: 0.05
Nodes (36): useAdapter(), ReturnPoint, setReturnPoint(), takeReturnPoint(), session, useSession(), Notice, UNIT_NAMES (+28 more)

### Community 23 - "paging.test.ts"
Cohesion: 0.13
Nodes (19): PUSH_MAX_ROWS, AT, caseFile(), Change, patient(), pull(), push(), pushBody() (+11 more)

### Community 24 - "Phase 2 Plan 03: Document-style case file Summary"
Cohesion: 0.14
Nodes (13): Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Next Phase Readiness, Performance, Phase 2 Plan 03: Document-style case file Summary (+5 more)

### Community 25 - "patients.rs"
Cohesion: 0.08
Nodes (72): a_changed_age_is_dated_today_and_a_cleared_one_clears_both(), a_code_finds_the_patients_that_have_it_and_are_not_trashed(), a_failed_case_file_leaves_no_patient(), a_gender_outside_the_three_values_is_refused(), a_kept_age_keeps_its_date_whatever_the_input_holds(), a_locked_app_reads_and_writes_no_patient(), a_mobile_finds_every_patient_with_that_number_at_both_units(), a_name_and_a_gender_make_one_pending_patient_and_one_case_file() (+64 more)

### Community 26 - "ref_vitest"
Cohesion: 0.11
Nodes (14): app, Cloudflare, Env, failTimes(), LoginBody, HASH, login(), PASSWORD (+6 more)

### Community 27 - "MemoryAdapter"
Cohesion: 0.15
Nodes (6): setUp(), AdapterError, codeNumber(), MemoryAdapter, newestFirst(), normalize()

### Community 28 - "Phase 1 decisions"
Cohesion: 0.14
Nodes (6): Plan 01-11: Desktop Tracer, Summary 01-11: Desktop Tracer, Phase 1 Context and Decisions, Phase 1 Discussion Log, D1 500 MB capacity warning, Phase 1 Research

### Community 29 - "core/migrations/0001_initial.sql"
Cohesion: 0.18
Nodes (17): app_meta, case_files, case_files_pending, case_files_updated_at, clinic_settings, patients, patients_full_name, patients_patient_code (+9 more)

### Community 30 - "Phase 2 Plan 06: Edit Patient Summary"
Cohesion: 0.14
Nodes (13): Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Next Phase Readiness, Not Checked, Performance (+5 more)

### Community 31 - "ResetDialog.test.ts"
Cohesion: 0.24
Nodes (11): button(), confirm(), dialog(), disabled(), fill(), inputs(), locked, mounted (+3 more)

### Community 32 - "SetupView.vue"
Cohesion: 0.11
Nodes (16): adapter, busy, code, error, heading, password, passwordError, passwordField (+8 more)

### Community 33 - "auth.ts"
Cohesion: 0.23
Nodes (11): hono, hono@4.13.28, AuthEnv, authRoutes, credentials, requireToken, signingKey(), fromHex() (+3 more)

### Community 34 - "Worker TS config"
Cohesion: 0.15
Nodes (12): compilerOptions, isolatedModules, lib, module, moduleResolution, noEmit, skipLibCheck, strict (+4 more)

### Community 35 - "SetupView.test.ts"
Cohesion: 0.16
Nodes (7): deferred(), mounted, password(), { session, setSession }, signIn(), unitId(), View

### Community 36 - "Patient"
Cohesion: 0.13
Nodes (20): dependencies, @tauri-apps/api@2.13.0, vue@3.5.48, vue-router@5.7.7, vue, Patient, adapter, count (+12 more)

### Community 37 - "Root TS config"
Cohesion: 0.17
Nodes (11): compilerOptions, isolatedModules, lib, module, moduleResolution, noEmit, skipLibCheck, strict (+3 more)

### Community 38 - "worker/migrations/0001_initial.sql"
Cohesion: 0.26
Nodes (11): case_files, case_files_seq, case_files_updated_at, patients, patients_seq, patients_updated_at, sync_counter, users (+3 more)

### Community 39 - "Phase 2 Plan 02: Complete the New patient form Summary"
Cohesion: 0.15
Nodes (12): Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Next Phase Readiness, Performance, Phase 2 Plan 02: Complete the New patient form Summary (+4 more)

### Community 40 - "CaseFileView.test.ts"
Cohesion: 0.06
Nodes (22): @vue/test-utils@2.6.0, vue-router, @vue/test-utils, adapterKey, adapter, route, router, screen (+14 more)

### Community 41 - "Ingest resolutions"
Cohesion: 0.22
Nodes (7): Warning: Append-only visits versus editable visits, Warning: Ambiguous meaning of unit, User Resolutions, PROJECT: icmed, Success metric: full clinic day at both units, offline, all visits synced, REQ-case-file-browser, Case file and visit design

### Community 42 - "HomeView.test.ts"
Cohesion: 0.11
Nodes (18): button(), click(), described(), FakeObserver, lookUp(), lookupField(), many(), mounted (+10 more)

### Community 43 - "Sync counter decisions"
Cohesion: 0.28
Nodes (6): Warning: Blood group and allergies missing from form, Warning: Timestamp pull cursor can skip rows, Transactional apply_page with pull_cursor, Local SQLite open_db with WAL and migrations, REQ-patient-registration, Core schema draft: patients, case_files, visits, users

### Community 44 - "Recovery and printing"
Cohesion: 0.22
Nodes (7): Warning: Clinic header settings have no storage, Warning: Delete and restore rules undefined, REQ-a4-print, REQ-clinic-settings, REQ-local-backups, REQ-trash-restore, Roadmap Phase 6: Recovery, Printing and Clinic-Day Check

### Community 45 - "DesktopSqliteAdapter"
Cohesion: 0.20
Nodes (3): call(), DesktopSqliteAdapter, toAdapterError()

### Community 47 - "default.json"
Cohesion: 0.33
Nodes (5): description, identifier, permissions, $schema, windows

### Community 55 - "PasswordField.vue"
Cohesion: 0.29
Nodes (5): capsLock, field, model, props, shown

### Community 56 - "ResetDialog.vue"
Cohesion: 0.16
Nodes (13): adapter, busy, close(), confirmation, emit, error, reset(), secret (+5 more)

### Community 57 - "src-tauri/src/lib.rs"
Cohesion: 0.29
Nodes (3): Ready, open_core(), run()

### Community 58 - "LoginView.test.ts"
Cohesion: 0.22
Nodes (8): MemoryOptions, field(), locked, mounted, { session, setSession }, start(), submit(), View

### Community 60 - "TokenOutcome"
Cohesion: 0.40
Nodes (5): TokenOutcome, NotApplicable, PasswordRejected, Ready, RetryLater

### Community 61 - "Phase 2 Plan 04: Home as the patient list Summary"
Cohesion: 0.15
Nodes (12): Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Next Phase Readiness, Performance, Phase 2 Plan 04: Home as the patient list Summary (+4 more)

### Community 62 - "db.rs"
Cohesion: 0.15
Nodes (20): CLINIC_ID, count_pending(), counts_pending_rows_in_the_three_record_tables(), creates_every_table_and_index_without_foreign_keys(), meta_get(), meta_set(), meta_values_can_be_replaced_and_deleted(), MIGRATIONS (+12 more)

### Community 65 - "Goal Achievement"
Cohesion: 0.04
Nodes (43): Carried Over From the Previous Review, Narrative Findings (AI reviewer), Phase 2: Code Review Report, Summary, 1. Copywriting (4/4), 2. Visuals (3/4), 3. Color (3/4), 4. Typography (3/4) (+35 more)

### Community 67 - "Phase 3 — UI Design Contract"
Cohesion: 0.08
Nodes (23): 1. Case file, "Visits" section, 3. Writing card (new visit, or after Edit), 4. Saving (D-01, D-03), 5. Failed save (D-04), 6. Today's-visit question (D-05), 7. Footnote and Repeat last treatment (D-09, D-10), 8. Visit date (D-14), 9. Editor (D-12, D-13) (+15 more)

### Community 68 - "Phase 2 Plan 05: Possible Existing Patient Warning Summary"
Cohesion: 0.15
Nodes (12): Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Next Phase Readiness, Performance, Phase 2 Plan 05: Possible Existing Patient Warning Summary (+4 more)

### Community 69 - "TextField.vue"
Cohesion: 0.29
Nodes (5): describedBy, id, input, model, props

### Community 71 - "DataAdapter.ts"
Cohesion: 0.19
Nodes (11): @tauri-apps/api, sources, ADAPTER_ERROR_CODES, AdapterErrorCode, CodeLookup, PatientInput, PatientMatches, adapter (+3 more)

### Community 72 - "Tests"
Cohesion: 0.14
Nodes (13): 1. Run `npm run dev`, open http://localhost:1420/?locked in Edge and log in with preview-only (this preview holds only what you type). Register a few patients, one with a very long name and an address of about 30 lines. Look at Home, New patient, Edit and the case file at a page size of 1024x640, then at 125% and 150% zoom., 2. In the same preview use only the keyboard: register a patient with all fields, open it from the list, edit it, and go back., 3. When port 8787 is free, run `npm run app:build && node scripts/app-smoke.mjs` (it deletes the development data folder only)., 4. Judge the registration serialization item in behavior_unverified_items., 5. unverified-prohibition: 'MUST NOT show a calculated age as if it were exact'. Open Edit on a patient whose age was typed more than a year ago., 6. unverified-prohibition: 'MUST NOT merge, change or hide an existing patient because a new one looks like a duplicate'. Register a duplicate on purpose., 7. unverified-prohibition: 'MUST NOT word a match as certainly the same person'. Read the match panel., 8. Decide CR-01. Register with Mobile '9876543210 (son)' and '12345 / 67890'. (+5 more)

### Community 73 - "LoginView.vue"
Cohesion: 0.13
Nodes (10): adapter, busy, code, error, field, mode, password, resetting (+2 more)

### Community 74 - "Phase 3: Visit Notes - Context"
Cohesion: 0.12
Nodes (15): Canonical References, Claude's Discretion, Deferred Ideas, Editor and date, Established Patterns, Existing Code Insights, History layout, Implementation Decisions (+7 more)

### Community 75 - "Phase 02 — Security"
Cohesion: 0.29
Nodes (6): Accepted Risks Log, Phase 02 — Security, Security Audit Trail, Sign-Off, Threat Register, Trust Boundaries

### Community 77 - "AppDialog.vue"
Cohesion: 0.38
Nodes (6): dialog, emit, focusable(), onKeydown(), opener, titleId

### Community 78 - "worker_integration.rs"
Cohesion: 0.31
Nodes (4): setup_downloads_what_the_worker_holds(), var(), main(), set_api_url()

### Community 81 - "ist-date.ts"
Cohesion: 0.36
Nodes (6): 2. Collapsed and expanded cards (D-08), formatIstDate(), istToday(), msUntilIstMidnight(), parts, signIn()

### Community 82 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, dev, test, typecheck, types, wrangler

### Community 83 - "Phase 3: Visit Notes - Discussion Log"
Cohesion: 0.50
Nodes (3): Claude's Discretion, Deferred Ideas, Phase 3: Visit Notes - Discussion Log

## Knowledge Gaps
- **71 isolated node(s):** `CaseFiles`, `Patients`, `Visits`, `PasswordChanged`, `RecoverySession` (+66 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 647 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `CoreError` connect `Core errors` to `Auth service tests`, `server.rs`, `service.rs`, `commands.rs`, `sync.rs`, `ClinicCore sessions`, `Credential hashing`, `patients.rs`, `src-tauri/src/lib.rs`, `db.rs`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `ClinicCore` (e.g. with `next_start()` and `restart()`) actually correct?**
  _`ClinicCore` has 4 INFERRED edges - model-reasoned connections that need verification._
- **What connects `CaseFiles`, `Patients`, `Visits` to the rest of the system?**
  _71 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Ops scripts and smoke tests` be split into smaller, more focused modules?**
  _Cohesion score 0.05627545353572751 - nodes in this community are weakly interconnected._
- **Why does `msUntilIstMidnight()` connect `ist-date.ts` to `Info`, `Goal Achievement`?**
  _High betweenness centrality (0.018) - this node is a cross-community bridge._
- **Should `Phase 2 patient plans` be split into smaller, more focused modules?**
  _Cohesion score 0.06538461538461539 - nodes in this community are weakly interconnected._
- **Why does `MemoryAdapter` connect `MemoryAdapter` to `PatientFormView.test.ts`, `ResetDialog.test.ts`, `SetupView.test.ts`, `CaseFileView.test.ts`, `HomeView.test.ts`, `LoginView.test.ts`, `DataAdapter`, `DataAdapter.ts`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._