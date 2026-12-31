# Graph Report - ICMED  (2026-12-30)

## Corpus Check
- 285 files · ~326,522 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .ico 1, .example 1)

## Summary
- 3314 nodes · 6541 edges · 168 communities (150 shown, 18 thin omitted)
- Extraction: 92% EXTRACTED · 8% INFERRED · 0% AMBIGUOUS · INFERRED: 550 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `01954e15`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- app-smoke.mjs
- Phase 2 patient plans
- Auth service tests
- server.rs
- service.rs
- model.rs
- worker/package.json
- package.json
- DataAdapter contract
- commands.rs
- VisitList.test.ts
- Requirements and roadmap
- CoreError
- App.vue
- Ingest Conflict Detection Report
- Phase 4 Plan 02: How sync stands, and Sync Now Summary
- Phase 1 plans
- MemoryAdapter
- Tauri app config
- Worker sync schema
- PatientFormView.vue
- Phase 2 Plan 01: Register a patient and open the case file Summary
- PatientTable.vue
- patients.rs
- Phase 2 Plan 03: Document-style case file Summary
- Phase 5 Plan 04: All case files on Home Summary
- visits.rs
- Goal Achievement
- Phase 1 decisions
- core/migrations/0001_initial.sql
- resetHomeState
- deepInTheList
- Info
- auth.ts
- Worker TS config
- HomeView.vue
- Phase 4: Cross-Unit Sync - Research
- Root TS config
- worker/migrations/0001_initial.sql
- Phase 2 Plan 02: Complete the New patient form Summary
- Phase 3 Plan 04: Saving the doctor can trust Summary
- Ingest resolutions
- Phase 5 — UI Design Contract
- Sync counter decisions
- Recovery and printing
- VisitEditor.vue
- 02-REVIEW-DISPOSITION.md
- default.json
- Fixed stub: opened database always answe
- ICMED project instructions
- icmed
- dev-env.sh
- Phase 1 Review Disposition
- VisitList.vue
- Phase 3 Plan 01: Visit notes end to end Summary
- Phase 4 Plan 05: The reason sync stopped, and the password in place Summary
- account.mjs
- Phase 3: Visit Notes - Research
- Phase 2 Plan 04: Home as the patient list Summary
- db.rs
- Observer
- deferred-items.md
- Goal Achievement
- Phase 3 — UI Design Contract
- Phase 2 Plan 05: Possible Existing Patient Warning Summary
- Phase 3 Plan 02: Toolbar and paste rules Summary
- CaseFileView.vue
- Phase 4 Plan 04: Sync status in the header Summary
- Tests
- paging.test.ts
- Phase 3: Visit Notes - Context
- Phase 02 — Security
- sync_tests.rs
- Phase 5 Plan 03: Matching and the case file list in the core Summary
- Phase 4 Plan 08: Two windows and two PCs Summary
- Phase 3 — Validation Strategy
- Goal Achievement
- Common Pitfalls
- Clinic Management System — Architecture & Context Summary
- Phase 3: Visit Notes - Discussion Log
- Phase 4 Plan 01: A saved record travels by itself Summary
- flush
- Info
- Phase 5: Finding and Navigating - Research
- HomeView.test.ts
- Phase 2: Code Review Report
- Tests
- Phase 4 — UI Design Contract
- Detailed Findings
- Phase 4 Plan 06: Refresh for changes from the other unit Summary
- sync.rs
- DesktopSqliteAdapter
- VisitEditor.test.ts
- Detailed Findings
- Phase 4 Plan 03: Conflicts, refused records and wrong clocks Summary
- Phase 3 Plan 03: Visit history cards Summary
- DataAdapter
- Tests
- Pattern Assignments
- Phase 3 Plan 05: Last footnote, last treatment and visit date Summary
- Phase 2 Plan 06: Edit Patient Summary
- Implementation Decisions
- Tests
- SetupView.test.ts
- Detailed Findings
- Phase 5 Plan 01: Open a patient by code from any screen Summary
- Info
- Phase 4 Plan 07: Closing sends first, and an unchanged save changes nothing Summary
- Quick Task 261229-1hh: Three UI-REVIEW warnings for phase 02 Summary
- 03-REVIEW-DISPOSITION.md
- ref_vitest
- Roadmap (6 phases)
- Fixed Issues
- open
- PatientFormView.test.ts
- Goal Achievement
- 261229-1hh-PLAN.md
- Phase 4 — Validation Strategy
- shortcuts.test.ts
- Phase 3: Code Review Report
- Phase 4: Cross-Unit Sync - Discussion Log
- Phase 5: Finding and Navigating - Context
- SetupView.vue
- Phase 5 — Validation Strategy
- SyncState
- Phase 5 Plan 07: The whole phase in the real window Summary
- 03-04-PLAN.md
- DataAdapter.ts
- sync.test.ts
- Phase 5 Plan 06: Keyboard shortcuts Summary
- 7. Case File & Visit Design (Core UX)
- visits_case_file_date
- Phase 5 Plan 02: Finish the search pop-up Summary
- Pattern Assignments
- Phase 5: Finding and Navigating - Discussion Log
- resetHomeState
- Clinic Management System — Phase 1 Brief (Case File System & Database)
- CaseFileView.test.ts
- Screens and Behaviour
- 7. Case File & Visit Design (Core UX)
- istToday
- Phase 03 — Security
- rich-text.ts
- Architecture Patterns
- FakeObserver
- many
- load
- Phase 5 Plan 05: Today's visits on Home Summary
- SearchDialog.vue
- 04-07-PLAN.md
- 04-03-PLAN.md
- header
- msUntilIstMidnight
- Phase 3: Visit Notes - Pattern Map
- Architecture Patterns
- twoPatients
- smoke.mjs
- button
- Locked Decisions
- auth.test.ts
- Fixed Issues
- Validation Architecture
- Sources
- Standard Stack

## God Nodes (most connected - your core abstractions)
1. `CoreError` - 87 edges
2. `ClinicCore` - 72 edges
3. `MemoryAdapter` - 66 edges
4. `pc()` - 62 edges
5. `ServerError` - 39 edges
6. `cycle()` - 39 edges
7. `AdapterError` - 35 edges
8. `vue` - 32 edges
9. `istToday()` - 30 edges
10. `DataAdapter` - 29 edges

## Surprising Connections (you probably didn't know these)
- `Prohibitions (judgment tier, unverified, human review recommended)` --references--> `flush()`  [INFERRED]
  .planning/phases/05-finding-and-navigating/05-VERIFICATION.md → src/components/VisitEditor.vue
- `Shared Patterns` --references--> `AdapterError`  [INFERRED]
  .planning/phases/04-cross-unit-sync/04-PATTERNS.md → src/adapters/DataAdapter.ts
- ``src/App.vue`` --references--> `MemoryAdapter`  [INFERRED]
  .planning/phases/03-visit-notes/03-PATTERNS.md → src/adapters/memory.ts
- `Reusable Assets` --references--> `Visit`  [INFERRED]
  .planning/phases/03-visit-notes/03-CONTEXT.md → src/adapters/DataAdapter.ts
- ``crates/core/src/visits.rs` (service, CRUD)` --references--> `Visit`  [INFERRED]
  .planning/phases/03-visit-notes/03-PATTERNS.md → src/adapters/DataAdapter.ts

## Import Cycles
- 1-file cycle: `crates/core/src/time.rs -> crates/core/src/time.rs`
- 2-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/sync.rs -> crates/core/src/auth/service.rs`
- 2-file cycle: `crates/core/src/db.rs -> crates/core/src/lib.rs -> crates/core/src/db.rs`
- 2-file cycle: `crates/core/src/lib.rs -> crates/core/src/server.rs -> crates/core/src/lib.rs`
- 2-file cycle: `crates/core/src/lib.rs -> crates/core/src/sync.rs -> crates/core/src/lib.rs`
- 2-file cycle: `crates/core/src/lib.rs -> crates/core/src/patients.rs -> crates/core/src/lib.rs`
- 2-file cycle: `crates/core/src/lib.rs -> crates/core/src/visits.rs -> crates/core/src/lib.rs`
- 3-file cycle: `crates/core/src/lib.rs -> crates/core/src/visits.rs -> crates/core/src/patients.rs -> crates/core/src/lib.rs`
- 3-file cycle: `crates/core/src/lib.rs -> crates/core/src/visits.rs -> crates/core/src/time.rs -> crates/core/src/lib.rs`
- 3-file cycle: `crates/core/src/lib.rs -> crates/core/src/patients.rs -> crates/core/src/time.rs -> crates/core/src/lib.rs`
- 3-file cycle: `crates/core/src/db.rs -> crates/core/src/lib.rs -> crates/core/src/sync.rs -> crates/core/src/db.rs`
- 3-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/db.rs -> crates/core/src/lib.rs -> crates/core/src/auth/service.rs`
- 3-file cycle: `crates/core/src/lib.rs -> crates/core/src/sync.rs -> crates/core/src/server.rs -> crates/core/src/lib.rs`
- 3-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/server.rs -> crates/core/src/lib.rs -> crates/core/src/auth/service.rs`
- 3-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/sync.rs -> crates/core/src/lib.rs -> crates/core/src/auth/service.rs`
- 3-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/time.rs -> crates/core/src/lib.rs -> crates/core/src/auth/service.rs`
- 4-file cycle: `crates/core/src/auth/service_tests.rs -> crates/core/src/server.rs -> crates/core/src/lib.rs -> crates/core/src/visits.rs -> crates/core/src/auth/service_tests.rs`
- 4-file cycle: `crates/core/src/auth/service_tests.rs -> crates/core/src/time.rs -> crates/core/src/lib.rs -> crates/core/src/visits.rs -> crates/core/src/auth/service_tests.rs`
- 4-file cycle: `crates/core/src/lib.rs -> crates/core/src/visits.rs -> crates/core/src/patients.rs -> crates/core/src/time.rs -> crates/core/src/lib.rs`
- 4-file cycle: `crates/core/src/auth/service.rs -> crates/core/src/server.rs -> crates/core/src/lib.rs -> crates/core/src/visits.rs -> crates/core/src/auth/service.rs`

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

## Communities (168 total, 18 thin omitted)

### Community 0 - "app-smoke.mjs"
Cohesion: 0.08
Nodes (53): `scripts/app-smoke.mjs`, Next Phase Readiness, Next Phase Readiness, askToClose(), back(), backToList(), boxOf(), CAPTIONS (+45 more)

### Community 1 - "Phase 2 patient plans"
Cohesion: 0.07
Nodes (45): account.mjs unit account and password reset, Cloudflare Worker icmed-api with D1, Cloudflare Setup Steps, Windows 11 Installer Checklist, Database fault reported as network failure (WR-02), Phase 1 Code Review Report, Records folder deletable by uninstaller (IN-05), Script tests missing from verify (WR-04) (+37 more)

### Community 2 - "Auth service tests"
Cohesion: 0.10
Nodes (41): a_cursor_that_does_not_move_ends_the_download(), a_download_that_fails_can_be_run_again(), a_local_database_fault_is_not_reported_as_a_download_failure(), a_network_fault_while_fetching_a_token_invalidates_nothing(), a_new_cloud_password_replaces_the_old_one(), a_password_the_server_refuses_stops_working_at_the_next_start(), a_reset_never_replaces_an_earlier_kept_file(), a_reset_that_cannot_rename_the_file_changes_nothing() (+33 more)

### Community 3 - "server.rs"
Cohesion: 0.05
Nodes (41): PullPage, a_200_login_parses_and_sends_the_credentials(), a_200_pull_parses_and_sends_the_cursor_and_token(), a_closed_port_and_a_silent_check_server_mean_no_internet(), a_closed_port_and_a_silent_server_are_unreachable(), a_connection_that_breaks_is_unreachable(), a_pull_answered_with_401_is_unauthorized(), a_push_answer_names_what_was_accepted_and_gives_back_what_was_not() (+33 more)

### Community 4 - "service.rs"
Cohesion: 0.09
Nodes (16): a_malformed_stored_hash_is_just_wrong(), verify_secret(), Account, Open, PendingSetup, rename_patiently(), Session, Token (+8 more)

### Community 5 - "model.rs"
Cohesion: 0.12
Nodes (17): CaseFile, Change, CaseFiles, Patients, Visits, Patient, PushResult, RowRef (+9 more)

### Community 6 - "worker/package.json"
Cohesion: 0.11
Nodes (22): jose, wrangler, zod, dependencies, jose@6.3.1, zod@4.6.7, devDependencies, @cloudflare/vitest-plugin@1.13.2 (+14 more)

### Community 7 - "package.json"
Cohesion: 0.08
Nodes (28): devDependencies, jsdom@31.3.0, @tauri-apps/cli@2.13.1, typescript@~6.0.3, vite@8.4.6, @vitejs/plugin-vue@6.1.2, vitest@5.1.2, @vue/test-utils@2.6.0 (+20 more)

### Community 8 - "DataAdapter contract"
Cohesion: 0.06
Nodes (26): DataAdapter contract, Plan 01-04: Data Contract and Shared Components, Design tokens and eight shared components, Summary 01-04: Data Contract and Components, Plan 01-05: Sync Push/Pull and Smoke Script, Worker smoke script (1,200 rows), Sync push/pull contract, Summary 01-05: Sync API and Smoke Test (+18 more)

### Community 9 - "commands.rs"
Cohesion: 0.11
Nodes (32): RowMeta, SetupStarted, VisitRecord, begin_setup(), blocking(), close_app(), CommandError, core() (+24 more)

### Community 10 - "VisitList.test.ts"
Cohesion: 0.10
Nodes (20): boxes(), button(), editOn(), expandedStates(), headers(), inComplain(), mounted, newVisit() (+12 more)

### Community 11 - "Requirements and roadmap"
Cohesion: 0.27
Nodes (13): REQ-auto-save, REQ-case-file-page, REQ-duplicate-patient-warning, REQ-patient-age, REQ-patient-codes, REQ-pinned-footnote, REQ-repeat-last-treatment, REQ-rich-text (+5 more)

### Community 12 - "CoreError"
Cohesion: 0.06
Nodes (30): ALPHABET, generate_recovery_code(), hash_secret(), normalize_recovery_code(), only_the_right_secret_verifies(), recovery_codes_are_four_groups_of_four_and_never_repeat(), typing_variations_normalize_to_the_same_code(), wrong_length_or_letter_u_is_not_a_code() (+22 more)

### Community 13 - "App.vue"
Cohesion: 0.04
Nodes (52): WR-02: Closing the window discards a typed patient form without asking, Artifacts this phase produces, adapter, answer, askToClose(), requestClose(), route, router (+44 more)

### Community 14 - "Ingest Conflict Detection Report"
Cohesion: 0.31
Nodes (9): Ingest Conflict Detection Report, CON-data-adapter, CON-sync-loop, CON-sync-metadata, Intel Constraints, Intel Context, Intel Decisions, Intel Requirements (+1 more)

### Community 15 - "Phase 4 Plan 02: How sync stands, and Sync Now Summary"
Cohesion: 0.12
Nodes (16): Accomplishments, Decisions Made, Deviations from Plan, Files Created/Modified, Issues Encountered, Known limits, Known Stubs, Next Phase Readiness (+8 more)

### Community 16 - "Phase 1 plans"
Cohesion: 0.17
Nodes (15): Warning: Offline login versus server-side password check, Plan 01-01: npm workspace, Summary 01-01, scripts/account.mjs unit account script, POST /auth/login and requireToken middleware, Plan 01-02: D1 schema, login, account script, Summary 01-02, Argon2id hashing and recovery codes (+7 more)

### Community 17 - "MemoryAdapter"
Cohesion: 0.06
Nodes (22): STRIDE Threat Register, Trust Boundaries, Artifacts this phase produces, STRIDE Threat Register, Trust Boundaries, Adapters, setUp(), AdapterError (+14 more)

### Community 18 - "Tauri app config"
Cohesion: 0.10
Nodes (19): app, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl, frontendDist (+11 more)

### Community 19 - "Worker sync schema"
Cohesion: 0.15
Nodes (16): columns(), common, date, id, PULL_MAX_ROWS, PUSH_MAX_BYTES, pushSchema, richText (+8 more)

### Community 20 - "PatientFormView.vue"
Cohesion: 0.05
Nodes (40): Pattern 6: The D-decisions on screen, Artifacts this phase produces, STRIDE Threat Register, Trust Boundaries, `VisitList.vue` / `VisitEditor.vue` / `PatientFormView.vue` / `CaseFileView.vue`, homeAtTop(), BAD_VISIT_DATE, EMPTY_NAME (+32 more)

### Community 21 - "Phase 2 Plan 01: Register a patient and open the case file Summary"
Cohesion: 0.15
Nodes (12): Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Next Phase Readiness, Performance, Phase 2 Plan 01: Register a patient and open the case file Summary (+4 more)

### Community 22 - "PatientTable.vue"
Cohesion: 0.09
Nodes (25): Observable Truths, Artifacts this phase produces, STRIDE Threat Register, Trust Boundaries, Artifacts this phase produces, STRIDE Threat Register, Trust Boundaries, Verification (+17 more)

### Community 23 - "patients.rs"
Cohesion: 0.05
Nodes (121): a_changed_age_is_dated_today_and_a_cleared_one_clears_both(), a_failed_case_file_leaves_no_patient(), a_gender_outside_the_three_values_is_refused(), a_kept_age_keeps_its_date_whatever_the_input_holds(), a_locked_app_reads_and_writes_no_patient(), a_mobile_finds_every_patient_with_that_number_at_both_units(), a_name_and_a_gender_make_one_pending_patient_and_one_case_file(), a_name_matches_in_any_order_and_as_a_part_of_a_longer_one() (+113 more)

### Community 24 - "Phase 2 Plan 03: Document-style case file Summary"
Cohesion: 0.14
Nodes (13): Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Next Phase Readiness, Performance, Phase 2 Plan 03: Document-style case file Summary (+5 more)

### Community 25 - "Phase 5 Plan 04: All case files on Home Summary"
Cohesion: 0.14
Nodes (13): Accomplishments, Auto-fixed Issues, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Other notes, Performance (+5 more)

### Community 26 - "visits.rs"
Cohesion: 0.08
Nodes (61): format(), india_day_starts_at_18_30_utc_the_day_before(), IST, ist_day_range(), ist_today(), newer_stamp!, moving_an_instant_keeps_its_time_of_day_in_india(), now_falls_inside_today_in_india() (+53 more)

### Community 27 - "Goal Achievement"
Cohesion: 0.15
Nodes (12): Backstop truths (abstained, `insufficient_spec`), Behavioral Spot-Checks, Data-Flow Trace, Decision Coverage, Goal Achievement, Human Verification Required, Phase 5: Finding and Navigating Verification Report, Probe Execution (+4 more)

### Community 28 - "Phase 1 decisions"
Cohesion: 0.14
Nodes (6): Plan 01-11: Desktop Tracer, Summary 01-11: Desktop Tracer, Phase 1 Context and Decisions, Phase 1 Discussion Log, D1 500 MB capacity warning, Phase 1 Research

### Community 29 - "core/migrations/0001_initial.sql"
Cohesion: 0.18
Nodes (17): app_meta, case_files, case_files_pending, case_files_updated_at, clinic_settings, patients, patients_full_name, patients_patient_code (+9 more)

### Community 30 - "resetHomeState"
Cohesion: 0.29
Nodes (6): Phase 5: Code Review Report, Summary, Warnings, WR-01: A late `focus()` takes the keyboard out of the open search pop-up, WR-02: Refresh throws after a failed midnight reload, WR-03: An older comparison can overwrite a newer one on Home

### Community 31 - "deepInTheList"
Cohesion: 0.24
Nodes (11): cells(), choose(), deepInTheList(), nameIn(), names(), openRow(), radio(), rows() (+3 more)

### Community 32 - "Info"
Cohesion: 0.13
Nodes (14): IN-01: The account script does not pin the production environment, IN-02: A leftover `ICMED_API_URL` silently changes the server built into the installer, IN-03: Scripts do nothing, with exit code 0, on Node older than 24.2, IN-04: The staging guard accepts any domain whose first label matches, IN-05: The records and their kept copies sit in the folder the uninstaller can delete, IN-06: Values set or enabled but never used, Info, Phase 1: Code Review Report (+6 more)

### Community 33 - "auth.ts"
Cohesion: 0.20
Nodes (12): hono, hono@4.13.28, AuthEnv, authRoutes, credentials, requireToken, signingKey(), app (+4 more)

### Community 34 - "Worker TS config"
Cohesion: 0.15
Nodes (12): compilerOptions, isolatedModules, lib, module, moduleResolution, noEmit, skipLibCheck, strict (+4 more)

### Community 35 - "HomeView.vue"
Cohesion: 0.08
Nodes (25): adapter, choose(), chosen, descending, emptyBody, end, failed, failedBlock (+17 more)

### Community 36 - "Phase 4: Cross-Unit Sync - Research"
Cohesion: 0.05
Nodes (37): Accepted rows, Architectural Responsibility Map, Assumptions Log, Carried over from the Phase 2 review (not discussed), Changes arriving from the other unit, Claude's Discretion, Closing with unsent changes, Cloudflare Quota Check (roadmap planning note) (+29 more)

### Community 37 - "Root TS config"
Cohesion: 0.17
Nodes (11): compilerOptions, isolatedModules, lib, module, moduleResolution, noEmit, skipLibCheck, strict (+3 more)

### Community 38 - "worker/migrations/0001_initial.sql"
Cohesion: 0.26
Nodes (11): case_files, case_files_seq, case_files_updated_at, patients, patients_seq, patients_updated_at, sync_counter, users (+3 more)

### Community 39 - "Phase 2 Plan 02: Complete the New patient form Summary"
Cohesion: 0.15
Nodes (12): Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Next Phase Readiness, Performance, Phase 2 Plan 02: Complete the New patient form Summary (+4 more)

### Community 40 - "Phase 3 Plan 04: Saving the doctor can trust Summary"
Cohesion: 0.13
Nodes (14): Accomplishments, Auto-fixed Issues, Decisions Made, Deviations from Plan, Issues Encountered, Known limits, Next Phase Readiness, Performance (+6 more)

### Community 41 - "Ingest resolutions"
Cohesion: 0.25
Nodes (6): Warning: Append-only visits versus editable visits, Warning: Ambiguous meaning of unit, User Resolutions, PROJECT: icmed, Success metric: full clinic day at both units, offline, all visits synced, REQ-case-file-browser

### Community 42 - "Phase 5 — UI Design Contract"
Cohesion: 0.17
Nodes (11): Checker Sign-Off, Color, Component Inventory, Copywriting Contract, Design System, Interaction and Accessibility, Phase 5 — UI Design Contract, Registry Safety (+3 more)

### Community 43 - "Sync counter decisions"
Cohesion: 0.29
Nodes (5): Warning: Blood group and allergies missing from form, Warning: Timestamp pull cursor can skip rows, Transactional apply_page with pull_cursor, Local SQLite open_db with WAL and migrations, REQ-patient-registration

### Community 44 - "Recovery and printing"
Cohesion: 0.22
Nodes (7): Warning: Clinic header settings have no storage, Warning: Delete and restore rules undefined, REQ-a4-print, REQ-clinic-settings, REQ-local-backups, REQ-trash-restore, Roadmap Phase 6: Recovery, Printing and Clinic-Day Check

### Community 45 - "VisitEditor.vue"
Cohesion: 0.06
Nodes (44): `VisitList.vue` (D-04, D-05), adapter, answer(), asking, badDate, Box, BOXES, card (+36 more)

### Community 47 - "default.json"
Cohesion: 0.33
Nodes (5): description, identifier, permissions, $schema, windows

### Community 55 - "VisitList.vue"
Cohesion: 0.06
Nodes (44): Artifacts this phase produces, Cautions found while mapping, Artifacts this phase produces, STRIDE Threat Register, Trust Boundaries, newestVisitFirst(), dialog, emit (+36 more)

### Community 56 - "Phase 3 Plan 01: Visit notes end to end Summary"
Cohesion: 0.14
Nodes (13): Accomplishments, Auto-fixed Issues, Decisions Made, Deviations from Plan, Issues Encountered, Next Phase Readiness, Performance, Phase 3 Plan 01: Visit notes end to end Summary (+5 more)

### Community 58 - "Phase 4 Plan 05: The reason sync stopped, and the password in place Summary"
Cohesion: 0.13
Nodes (14): Accomplishments, Development data, Deviations from Plan, Issues Encountered, Known limits, Next Phase Readiness, Performance, Phase 4 Plan 05: The reason sync stopped, and the password in place Summary (+6 more)

### Community 59 - "account.mjs"
Cohesion: 0.11
Nodes (14): @cloudflare/vitest-plugin, askHidden(), buildAccountSql(), checkPassword(), checkPasswords(), checkUnit(), main(), parseArgs() (+6 more)

### Community 60 - "Phase 3: Visit Notes - Research"
Cohesion: 0.05
Nodes (42): Alternatives Considered, Anti-Patterns to Avoid, Applicable ASVS Categories, Architectural Responsibility Map, Architecture Patterns, Assumptions Log, Claude's Discretion, Code Examples (+34 more)

### Community 61 - "Phase 2 Plan 04: Home as the patient list Summary"
Cohesion: 0.15
Nodes (12): Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Next Phase Readiness, Performance, Phase 2 Plan 04: Home as the patient list Summary (+4 more)

### Community 62 - "db.rs"
Cohesion: 0.10
Nodes (32): a_file_made_by_the_first_step_gets_the_later_ones_and_keeps_its_rows(), CLINIC_ID, count_pending(), counts_pending_rows_in_the_three_record_tables(), creates_every_table_and_index_without_foreign_keys(), meta_delete(), meta_get(), meta_set() (+24 more)

### Community 65 - "Goal Achievement"
Cohesion: 0.12
Nodes (16): Advisory (New Scope, Unevidenced), Anti-Patterns Found, Behavioral Spot-Checks, Data-Flow Trace (Level 4), Decision Coverage, Gaps Summary, Goal Achievement, Human Verification Required (+8 more)

### Community 67 - "Phase 3 — UI Design Contract"
Cohesion: 0.08
Nodes (24): 1. Case file, "Visits" section, 2. Collapsed and expanded cards (D-08), 3. Writing card (new visit, or after Edit), 4. Saving (D-01, D-03), 5. Failed save (D-04), 6. Today's-visit question (D-05), 7. Footnote and Repeat last treatment (D-09, D-10), 8. Visit date (D-14) (+16 more)

### Community 68 - "Phase 2 Plan 05: Possible Existing Patient Warning Summary"
Cohesion: 0.15
Nodes (12): Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Next Phase Readiness, Performance, Phase 2 Plan 05: Possible Existing Patient Warning Summary (+4 more)

### Community 69 - "Phase 3 Plan 02: Toolbar and paste rules Summary"
Cohesion: 0.13
Nodes (14): Accomplishments, Auto-fixed Issues, Decisions Made, Deviations from Plan, Issues Encountered, Known limits, Next Phase Readiness, Performance (+6 more)

### Community 70 - "CaseFileView.vue"
Cohesion: 0.03
Nodes (74): dependencies, vue@3.5.48, vue-router@5.7.7, vue, vue-router, @vue/test-utils, useAdapter(), adapter (+66 more)

### Community 71 - "Phase 4 Plan 04: Sync status in the header Summary"
Cohesion: 0.13
Nodes (14): Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Known limits, Next Phase Readiness, Performance, Phase 4 Plan 04: Sync status in the header Summary (+6 more)

### Community 72 - "Tests"
Cohesion: 0.14
Nodes (13): 1. Run `npm run dev`, open http://localhost:1420/?locked in Edge and log in with preview-only (this preview holds only what you type). Register a few patients, one with a very long name and an address of about 30 lines. Look at Home, New patient, Edit and the case file at a page size of 1024x640, then at 125% and 150% zoom., 2. In the same preview use only the keyboard: register a patient with all fields, open it from the list, edit it, and go back., 3. When port 8787 is free, run `npm run app:build && node scripts/app-smoke.mjs` (it deletes the development data folder only)., 4. Judge the registration serialization item in behavior_unverified_items., 5. unverified-prohibition: 'MUST NOT show a calculated age as if it were exact'. Open Edit on a patient whose age was typed more than a year ago., 6. unverified-prohibition: 'MUST NOT merge, change or hide an existing patient because a new one looks like a duplicate'. Register a duplicate on purpose., 7. unverified-prohibition: 'MUST NOT word a match as certainly the same person'. Read the match panel., 8. Decide CR-01. Register with Mobile '9876543210 (son)' and '12345 / 67890'. (+5 more)

### Community 73 - "paging.test.ts"
Cohesion: 0.31
Nodes (8): pull(), visit(), key(), keys(), Page, page(), pullAll(), visits()

### Community 74 - "Phase 3: Visit Notes - Context"
Cohesion: 0.12
Nodes (15): Canonical References, Claude's Discretion, Deferred Ideas, Editor and date, Established Patterns, Existing Code Insights, History layout, Implementation Decisions (+7 more)

### Community 75 - "Phase 02 — Security"
Cohesion: 0.29
Nodes (6): Accepted Risks Log, Phase 02 — Security, Security Audit Trail, Sign-Off, Threat Register, Trust Boundaries

### Community 76 - "sync_tests.rs"
Cohesion: 0.09
Nodes (74): ClinicCore, ServerApi, a_day_written_offline_goes_up_in_the_first_cycle(), a_formatted_visit_reaches_the_other_pc(), a_locked_app_contacts_nobody(), a_newer_version_from_the_other_unit_ends_the_refusal(), a_push_is_cut_at_512_kb_and_a_larger_row_goes_alone(), a_push_that_loses_at_the_server_takes_the_servers_row() (+66 more)

### Community 77 - "Phase 5 Plan 03: Matching and the case file list in the core Summary"
Cohesion: 0.12
Nodes (15): Accomplishments, Auto-fixed Issues, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Next Phase Readiness, Other notes (+7 more)

### Community 78 - "Phase 4 Plan 08: Two windows and two PCs Summary"
Cohesion: 0.11
Nodes (17): Artifacts this phase produces, STRIDE Threat Register, Trust Boundaries, Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Known limits (+9 more)

### Community 79 - "Phase 3 — Validation Strategy"
Cohesion: 0.25
Nodes (7): Manual-Only (end of phase), Phase 3 — Validation Strategy, Sampling Rate, Test Infrastructure, Validation Audit 2026-12-29, Validation Sign-Off, Verification Map, Wave 0 and Manual-Only

### Community 80 - "Goal Achievement"
Cohesion: 0.17
Nodes (11): Advisory (New Scope, Unevidenced), Behavioral Spot-Checks, Decision Coverage, Goal Achievement, Human Verification, Open Items (not blocking), Phase 3: Visit Notes Verification Report, Required Artifacts and Key Links (+3 more)

### Community 81 - "Common Pitfalls"
Cohesion: 0.13
Nodes (15): Artifacts this phase produces, STRIDE Threat Register, Trust Boundaries, Common Pitfalls, Pitfall 10: Release-only CSP effect, Pitfall 1: A save during unmount blanks the visit, Pitfall 2: Bullet list jumps the caret, Pitfall 3: Repeat merges into the last line or nests inside a list (+7 more)

### Community 82 - "Clinic Management System — Architecture & Context Summary"
Cohesion: 0.18
Nodes (10): 10. Delivery Roadmap & Next Steps, 1. Project Overview, 2. Clinic Units & Scale, 3. Finalized Tech Stack, 4. Cloudflare D1 Free Tier Limits & Peak Usage Estimates, 5. Multi-Unit Sync Design (DIY Push/Pull on Cloudflare D1), 6. Key Pitfalls & Safeguards to Implement, 8. Core Database Schema Draft (+2 more)

### Community 83 - "Phase 3: Visit Notes - Discussion Log"
Cohesion: 0.50
Nodes (3): Claude's Discretion, Deferred Ideas, Phase 3: Visit Notes - Discussion Log

### Community 84 - "Phase 4 Plan 01: A saved record travels by itself Summary"
Cohesion: 0.14
Nodes (13): Accomplishments, Deviations from Plan, Issues Encountered, Known limits until later plans, Next Phase Readiness, Performance, Phase 4 Plan 01: A saved record travels by itself Summary, Requirements (+5 more)

### Community 85 - "flush"
Cohesion: 0.15
Nodes (18): Warnings, WR-02: A visit with a future date cannot be closed with Done, even when the date was not touched, WR-03: After "Leave without saving", a second `flush()` loops forever, WR-04: Pasting preformatted text joins its lines, Threat Register, Observable Truths, Artifacts this phase produces, STRIDE Threat Register (+10 more)

### Community 86 - "Info"
Cohesion: 0.13
Nodes (14): IN-01: The clock banner cannot appear when the clock is far enough off to break HTTPS, IN-02: A change arriving during the first load of a screen is dropped, IN-03: The reset message gives advice that cannot work for a refused record, IN-04: The account script does nothing, with exit code 0, on an older Node, IN-05: The smoke test moves the development data folders aside and never puts them back, IN-06: Dead CSS left from the ellipsis rule, Info, Phase 04: Code Review Report (+6 more)

### Community 87 - "Phase 5: Finding and Navigating - Research"
Cohesion: 0.12
Nodes (15): Applicable ASVS Categories, Architectural Responsibility Map, Assumptions Log, Code Examples, Environment Availability, Known Threat Patterns, Measurements, Metadata (+7 more)

### Community 88 - "HomeView.test.ts"
Cohesion: 0.09
Nodes (9): homeState, mounted, query(), reversed(), { setSession }, { setStatus }, startsAtTopOnTheTab(), tab() (+1 more)

### Community 89 - "Phase 2: Code Review Report"
Cohesion: 0.18
Nodes (10): Carried Over From Earlier Reviews, IN-05: A successful Refresh leaves the paging error on Home and paging stopped, IN-06: A malformed synced code can break code numbering, IN-07: The smoke test leaves the development data moved aside, Info, Narrative Findings (AI reviewer), Phase 2: Code Review Report, Summary (+2 more)

### Community 90 - "Tests"
Cohesion: 0.06
Nodes (33): 10. A note typed in the real app window saves itself and is in the case file after a forced stop, 11. New visit opens three labelled boxes, stores nothing until a box has text, and takes today's India date and the session unit, 12. Core listing and saving with every stored-data rule: ids, lengths, dates, other rows untouched, locked app refused, 13. Sanitizer lets only the seven allowed tags without attributes through, for pasted and hostile input, 14. Toolbar and Ctrl+B, Ctrl+I, Ctrl+U format the box being written, and a bullet keeps the caret, also on a wrapped line, 15. Paste keeps bold, italics, underline and bullet lists only, is refused over 100,000 characters, and drops are prevented, 16. Formatting is still there after the app is stopped and opened again, and stored note text holds only allowed tags without attributes, 17. The tool row stays under the patient bar and never covers the caret (+25 more)

### Community 91 - "Phase 4 — UI Design Contract"
Cohesion: 0.09
Nodes (21): 1. Header sync status, 2. Sync banners, 3. Password dialog (D-02), 4. Pulled changes while writing (D-05, D-06), 5. Refresh notice (D-04), 6. Closing with unsent changes (D-08), 7. Unchanged patient save (D-09), Checker Sign-Off (+13 more)

### Community 92 - "Detailed Findings"
Cohesion: 0.17
Nodes (11): Detailed Findings, Files Audited, Phase 3 — UI Review, Pillar 1: Copywriting (3/4), Pillar 2: Visuals (2/4), Pillar 3: Color (3/4), Pillar 4: Typography (4/4), Pillar 5: Spacing (3/4) (+3 more)

### Community 93 - "Phase 4 Plan 06: Refresh for changes from the other unit Summary"
Cohesion: 0.14
Nodes (13): Accomplishments, Deviations from Plan, Issues Encountered, Known limits, Next Phase Readiness, Performance, Phase 4 Plan 06: Refresh for changes from the other unit Summary, Requirements (+5 more)

### Community 94 - "sync.rs"
Cohesion: 0.13
Nodes (32): a_failing_row_keeps_nothing_from_the_page_and_the_old_cursor(), a_newer_or_equal_row_replaces_every_column(), an_older_row_leaves_the_local_one_and_its_sync_status(), an_unknown_table_is_an_error_and_unknown_fields_are_not(), applies_a_visit_before_its_case_file_and_patient(), apply_page(), apply_row(), applying_a_page_twice_changes_nothing() (+24 more)

### Community 96 - "VisitEditor.test.ts"
Cohesion: 0.07
Nodes (19): banner(), bannerOf(), both(), choose(), ctrlS(), dateOf(), dialogOf(), editing() (+11 more)

### Community 97 - "Detailed Findings"
Cohesion: 0.15
Nodes (12): Detailed Findings, Files Audited, Phase 4 — UI Review, Pillar 1: Copywriting (3/4), Pillar 2: Visuals (3/4), Pillar 3: Color (4/4), Pillar 4: Typography (4/4), Pillar 5: Spacing (4/4) (+4 more)

### Community 98 - "Phase 4 Plan 03: Conflicts, refused records and wrong clocks Summary"
Cohesion: 0.12
Nodes (15): Accomplishments, Decisions Made, Deviations from Plan, Files Created/Modified, Issues Encountered, Known limits, Next Phase Readiness, Performance (+7 more)

### Community 99 - "Phase 3 Plan 03: Visit history cards Summary"
Cohesion: 0.15
Nodes (12): Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Next Phase Readiness, Performance, Phase 3 Plan 03: Visit history cards Summary, Self-Check: PASSED (+4 more)

### Community 100 - "DataAdapter"
Cohesion: 0.12
Nodes (3): Artifacts this phase produces, DataAdapter, SessionState

### Community 101 - "Tests"
Cohesion: 0.10
Nodes (19): 10. Window closes after a write, 11. Close while offline with an unsent visit, 12. Sleep and wake, 13. Windows display scale 125% and 150%, 14. Header states, banners, dialogs and close question read clearly, 15. Judgment rules accepted by a person, 1. Server stopped while logged in, 2. Network switched off as well (+11 more)

### Community 102 - "Pattern Assignments"
Cohesion: 0.09
Nodes (22): Adapters, `App.vue` close question (D-08), `AppHeader.vue` and the status component, `crates/core/src/auth/service.rs` (token), `crates/core/src/auth/service_tests.rs` (fake server), `crates/core/src/model.rs` (model), `crates/core/src/server.rs` (service, request-response), `crates/core/src/sync.rs` (service, batch) (+14 more)

### Community 103 - "Phase 3 Plan 05: Last footnote, last treatment and visit date Summary"
Cohesion: 0.13
Nodes (14): Accomplishments, Auto-fixed Issues, Decisions Made, Deviations from Plan, Issues Encountered, Known limits, Next Phase Readiness, Performance (+6 more)

### Community 104 - "Phase 2 Plan 06: Edit Patient Summary"
Cohesion: 0.15
Nodes (12): Accomplishments, Decisions Made, Issues Encountered, Known Stubs, Next Phase Readiness, Not Checked, Performance, Phase 2 Plan 06: Edit Patient Summary (+4 more)

### Community 105 - "Implementation Decisions"
Cohesion: 0.11
Nodes (17): Canonical References, Carried over from the Phase 2 review (not discussed), Changes arriving from the other unit, Claude's Discretion, Closing with unsent changes, Decided during plan review, Deferred Ideas, Established Patterns (+9 more)

### Community 106 - "Tests"
Cohesion: 0.13
Nodes (14): 1. Real presses of the three keys, 2. Typing on after search, 3. Gujarati keyboard, 4. Small window and Windows scaling, 5. Back to the same place, 6. Search by name and mobile, 7. Speed on the clinic PCs, 8. Midnight renewal (+6 more)

### Community 107 - "SetupView.test.ts"
Cohesion: 0.16
Nodes (7): deferred(), mounted, password(), { session, setSession }, signIn(), unitId(), View

### Community 108 - "Detailed Findings"
Cohesion: 0.17
Nodes (11): 1. Copywriting (4/4), 2. Visuals (3/4), 3. Color (3/4), 4. Typography (3/4), 5. Spacing (4/4), 6. Experience Design (3/4), Detailed Findings, Files Audited (+3 more)

### Community 109 - "Phase 5 Plan 01: Open a patient by code from any screen Summary"
Cohesion: 0.13
Nodes (14): Accomplishments, Auto-fixed Issues, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Next Phase Readiness, Other notes (+6 more)

### Community 110 - "Info"
Cohesion: 0.17
Nodes (11): CR-01: Mobile normalization silently discards or invents what was typed, Critical Issues, IN-01: Gender labels are defined twice and the list shows unknown values differently, IN-02: Case file and form views read the route id only on mount, IN-03: Scroll reset also runs when navigation is cancelled, IN-04: `msUntilIstMidnight` has no caller left outside its test, Info, Phase 2: Code Review Report (+3 more)

### Community 111 - "Phase 4 Plan 07: Closing sends first, and an unchanged save changes nothing Summary"
Cohesion: 0.13
Nodes (14): Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Known limits, Next Phase Readiness, Performance, Phase 4 Plan 07: Closing sends first, and an unchanged save changes nothing Summary (+6 more)

### Community 112 - "Quick Task 261229-1hh: Three UI-REVIEW warnings for phase 02 Summary"
Cohesion: 0.29
Nodes (6): Deviations from Plan, Known Stubs, Quick Task 261229-1hh: Three UI-REVIEW warnings for phase 02 Summary, Self-Check: PASSED, Tasks, Verification

### Community 114 - "ref_vitest"
Cohesion: 0.12
Nodes (19): MemoryOptions, button(), confirm(), dialog(), disabled(), fill(), inputs(), locked (+11 more)

### Community 115 - "Roadmap (6 phases)"
Cohesion: 0.20
Nodes (11): REQ-cross-unit-sync, REQ-home-todays-visits, REQ-instant-search, REQ-keyboard-shortcuts, REQ-offline-operation, REQ-sync-status, Roadmap Phase 4: Cross-Unit Sync, Roadmap Phase 5: Finding and Navigating (+3 more)

### Community 116 - "Fixed Issues"
Cohesion: 0.25
Nodes (7): CR-01: Bullet list moves the caret to the wrong place in Gujarati and emoji text, Fixed Issues, Phase 3: Code Review Fix Report, WR-01: Undoing Repeat leaves an empty line, which is saved, and the button stays disabled, WR-02: A visit with a future date cannot be closed with Done, even when the date was not touched, WR-03: After "Leave without saving", a second `flush()` loops forever, WR-04: Pasting preformatted text joins its lines

### Community 118 - "PatientFormView.test.ts"
Cohesion: 0.11
Nodes (19): back(), button(), caseFile, field(), fillAll(), fillRequired(), mounted, patient() (+11 more)

### Community 119 - "Goal Achievement"
Cohesion: 0.14
Nodes (13): Anti-patterns, Changes since the previous report, Checks run here, Decision Coverage, Gaps Summary, Goal Achievement, Human Verification Required, Missing gate (+5 more)

### Community 121 - "Phase 4 — Validation Strategy"
Cohesion: 0.20
Nodes (9): Manual-Only Verifications, Per-Task Map, Phase 4 — Validation Strategy, Phase Requirements -> Test Map, Sampling Rate, Test Framework, Validation Audit 2026-12-30, Validation Sign-Off (+1 more)

### Community 122 - "shortcuts.test.ts"
Cohesion: 0.10
Nodes (17): after(), filled(), KEYS, mounted, note(), nothing(), Page, patients (+9 more)

### Community 123 - "Phase 3: Code Review Report"
Cohesion: 0.29
Nodes (6): CR-01: Bullet list moves the caret to the wrong place in Gujarati and emoji text, Critical Issues, IN-01: The window's close button reuses an open "Leave without saving" dialog, Info, Phase 3: Code Review Report, Summary

### Community 124 - "Phase 4: Cross-Unit Sync - Discussion Log"
Cohesion: 0.50
Nodes (3): Claude's Discretion, Deferred Ideas, Phase 4: Cross-Unit Sync - Discussion Log

### Community 125 - "Phase 5: Finding and Navigating - Context"
Cohesion: 0.12
Nodes (15): All Case Files, Canonical References, Claude's Discretion, Deferred Ideas, Established Patterns, Existing Code Insights, Implementation Decisions, Integration Points (+7 more)

### Community 126 - "SetupView.vue"
Cohesion: 0.06
Nodes (36): Artifacts this phase produces, STRIDE Threat Register, Trust Boundaries, Password dialog (D-02), adapter, busy, close(), emit (+28 more)

### Community 127 - "Phase 5 — Validation Strategy"
Cohesion: 0.20
Nodes (9): Manual-Only Verifications, Per-Task Map, Phase 5 — Validation Strategy, Phase Requirements -> Test Map, Sampling Rate, Test Framework, Validation Audit 2026-12-30, Validation Sign-Off (+1 more)

### Community 128 - "SyncState"
Cohesion: 0.11
Nodes (10): Secret, ClinicCore, clock_off(), SyncState, NotSyncing, Offline, Synced, Syncing (+2 more)

### Community 129 - "Phase 5 Plan 07: The whole phase in the real window Summary"
Cohesion: 0.14
Nodes (13): Accomplishments, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Next Phase Readiness, Not done: checks for a person, Performance (+5 more)

### Community 130 - "03-04-PLAN.md"
Cohesion: 0.33
Nodes (5): Artifacts this phase produces, STRIDE Threat Register, Trust Boundaries, setBeforeClose(), boxTooLong()

### Community 131 - "DataAdapter.ts"
Cohesion: 0.08
Nodes (31): @tauri-apps/api@2.13.0, Artifacts this phase produces, STRIDE Threat Register, Trust Boundaries, Pattern 2: Sort ids first, then hydrate with `SELECT_PATIENT`, @tauri-apps/api, sources, ADAPTER_ERROR_CODES (+23 more)

### Community 132 - "sync.test.ts"
Cohesion: 0.17
Nodes (10): Artifacts this phase produces, STRIDE Threat Register, Trust Boundaries, PUSH_MAX_ROWS, AT, push(), pushBody(), pushAll() (+2 more)

### Community 133 - "Phase 5 Plan 06: Keyboard shortcuts Summary"
Cohesion: 0.11
Nodes (17): Accomplishments, Auto-fixed Issues, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Next Phase Readiness, Performance (+9 more)

### Community 134 - "7. Case File & Visit Design (Core UX)"
Cohesion: 0.29
Nodes (7): 7. Case File & Visit Design (Core UX), A. Case File Sections, B. Rich Text Formatting, C. Visits & Auto-Branching by Login, D. Case File Browser (Navigation, Sorting & Filtering), E. Quality-of-Life Features (Phase 1), F. UI Decisions (Confirmed)

### Community 136 - "Phase 5 Plan 02: Finish the search pop-up Summary"
Cohesion: 0.13
Nodes (14): Accomplishments, Auto-fixed Issues, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Next Phase Readiness, Other notes (+6 more)

### Community 137 - "Pattern Assignments"
Cohesion: 0.13
Nodes (14): `App.vue`, `AppHeader.vue`, File Classification, `HomeView.vue` (loader, notice, return), `ist-date.ts`, No Analog Found, `PatientTable.vue`, Pattern Assignments (+6 more)

### Community 138 - "Phase 5: Finding and Navigating - Discussion Log"
Cohesion: 0.50
Nodes (3): Claude's Discretion, Deferred Ideas, Phase 5: Finding and Navigating - Discussion Log

### Community 139 - "resetHomeState"
Cohesion: 0.29
Nodes (7): IN-01: The unit filter can be stored when nobody chose it, IN-02: Search ties between patients without a code are ordered by id, not name, IN-03: Choosing a case file that failed to load does not retry it, Info, initial(), resetHomeState(), openToday()

### Community 140 - "Clinic Management System — Phase 1 Brief (Case File System & Database)"
Cohesion: 0.20
Nodes (9): 10. Phase 1 Deliverables, 1. Project Overview, 2. Clinic Units & Scale, 3. Finalized Tech Stack, 5. Multi-Unit Sync Design (DIY Push/Pull on Cloudflare D1), 6. Key Pitfalls & Safeguards to Implement, 8. Core Database Schema Draft, 9. Future Mobile Web Compatibility (Design-In Notes) (+1 more)

### Community 141 - "CaseFileView.test.ts"
Cohesion: 0.06
Nodes (25): `crates/core/src/time.rs`, `crates/core/src/visits.rs` (service, CRUD), `messages.ts`, styles, test setup, Pattern Assignments, `src/adapters/` (DataAdapter, desktop, memory), `src/App.vue`, `src/components/VisitCard.vue` (component), `src/components/VisitEditor.vue` (component, event-driven) (+17 more)

### Community 142 - "Screens and Behaviour"
Cohesion: 0.29
Nodes (7): 1. Home (REQ, D-08), 2. Today's visits (D-05, D-06, D-07), 3. All case files (D-09, D-10, REQ), 4. Search pop-up (D-01 to D-04), 5. Opening a file and coming back (D-11), 6. Keyboard shortcuts (D-12, D-13, D-14), Screens and Behaviour

### Community 143 - "7. Case File & Visit Design (Core UX)"
Cohesion: 0.29
Nodes (7): 7. Case File & Visit Design (Core UX), A. Case File Sections, B. Rich Text Formatting, C. Visits & Auto-Branching by Login, D. Case File Browser (Navigation, Sorting & Filtering), E. Quality-of-Life Features (Phase 1), F. UI Decisions (Confirmed)

### Community 144 - "istToday"
Cohesion: 0.40
Nodes (6): Deviations from Plan, Don't Hand-Roll, date, formatIstDate(), istToday(), caption

### Community 145 - "Phase 03 — Security"
Cohesion: 0.33
Nodes (5): Accepted Risks Log, Phase 03 — Security, Security Audit Trail, Sign-Off, Trust Boundaries

### Community 146 - "rich-text.ts"
Cohesion: 0.10
Nodes (27): Artifacts this phase produces, STRIDE Threat Register, Trust Boundaries, STRIDE Threat Register, Trust Boundaries, Artifacts this phase produces, STRIDE Threat Register, Trust Boundaries (+19 more)

### Community 147 - "Architecture Patterns"
Cohesion: 0.15
Nodes (13): Anti-Patterns to Avoid, Architecture Patterns, Pattern 10: Home loader and kept state, Pattern 1: Migration 0002, Pattern 3: All Case Files query, Pattern 4: Today query, Pattern 5: Search, Pattern 6: One request in flight from the page (+5 more)

### Community 149 - "many"
Cohesion: 0.40
Nodes (5): many(), newcomer(), patient(), seenToday(), visit()

### Community 150 - "load"
Cohesion: 0.29
Nodes (13): Anti-Patterns Found, Observable Truths (PLAN must_haves), compare(), focusTab(), isLast(), load(), read(), refresh() (+5 more)

### Community 151 - "Phase 5 Plan 05: Today's visits on Home Summary"
Cohesion: 0.15
Nodes (12): Accomplishments, Auto-fixed Issues, Decisions Made, Deviations from Plan, Issues Encountered, Known Stubs, Other notes, Performance (+4 more)

### Community 152 - "SearchDialog.vue"
Cohesion: 0.09
Nodes (25): Accepted Risks Log, Phase 05 — Security, Security Audit Trail, Sign-Off, Threat Register, Trust Boundaries, onShortcut(), adapter (+17 more)

### Community 153 - "04-07-PLAN.md"
Cohesion: 0.50
Nodes (3): Artifacts this phase produces, STRIDE Threat Register, Trust Boundaries

### Community 154 - "04-03-PLAN.md"
Cohesion: 0.50
Nodes (3): Artifacts this phase produces, STRIDE Threat Register, Trust Boundaries

### Community 155 - "header"
Cohesion: 0.50
Nodes (4): Existing Tests This Phase Breaks, Common Pitfalls, header(), press()

### Community 156 - "msUntilIstMidnight"
Cohesion: 0.22
Nodes (8): Carried Over From the Previous Review, Narrative Findings (AI reviewer), Phase 2: Code Review Report, Summary, Don't Hand-Roll, Summary, msUntilIstMidnight(), awaitMidnight()

### Community 157 - "Phase 3: Visit Notes - Pattern Map"
Cohesion: 0.29
Nodes (6): File Classification, Metadata, No Analog Found, Phase 3: Visit Notes - Pattern Map, Shared Patterns, toAdapterError()

### Community 158 - "Architecture Patterns"
Cohesion: 0.25
Nodes (8): Anti-Patterns to Avoid, Architecture Patterns, Pattern 1: One sync thread, Pattern 3: `updated_at` never goes backwards on a row, Pattern 4: Refused rows (D-03), Pattern 5: Status object, System Architecture Diagram, Where the code goes

### Community 159 - "twoPatients"
Cohesion: 0.08
Nodes (27): STRIDE Threat Register, Trust Boundaries, Accepted Risks Log, Open notes (not blocking this gate), Phase 04 — Security, Security Audit Trail, Sign-Off, Threat Register (+19 more)

### Community 160 - "smoke.mjs"
Cohesion: 0.14
Nodes (14): check(), checkTarget(), key(), main(), makeRows(), request(), seed(), staging() (+6 more)

### Community 161 - "button"
Cohesion: 0.50
Nodes (4): back(), button(), click(), tryAgain()

### Community 162 - "Locked Decisions"
Cohesion: 0.25
Nodes (8): All Case Files, Claude's Discretion, Deferred Ideas (OUT OF SCOPE), Locked Decisions, Search, Shortcuts, Today's Visits, User Constraints (from CONTEXT.md)

### Community 163 - "auth.test.ts"
Cohesion: 0.11
Nodes (16): Cloudflare, Env, failTimes(), LoginBody, caseFile(), HASH, login(), PASSWORD (+8 more)

### Community 167 - "Fixed Issues"
Cohesion: 0.25
Nodes (7): Fixed Issues, Follow-up: WR-01 reworked, Phase 5: Code Review Fix Report, Verification, WR-01: A late `focus()` takes the keyboard out of the open search pop-up, WR-02: Refresh throws after a failed midnight reload, WR-03: An older comparison can overwrite a newer one on Home

### Community 168 - "Validation Architecture"
Cohesion: 0.40
Nodes (5): Phase Requirements to Test Map, Sampling Rate, Test Framework, Validation Architecture, Wave 0 Gaps

### Community 170 - "Sources"
Cohesion: 0.50
Nodes (4): Primary (HIGH confidence), Secondary (MEDIUM confidence), Sources, Tertiary (LOW confidence)

### Community 171 - "Standard Stack"
Cohesion: 0.67
Nodes (3): Alternatives Considered, Core (all already installed), Standard Stack

## Knowledge Gaps
- **81 isolated node(s):** `Database`, `DataFolder`, `DownloadFailed`, `Hashing`, `Internal` (+76 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1632 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **18 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `istToday()` connect `istToday` to `VisitList.test.ts`, `MemoryAdapter`, `PatientFormView.vue`, `PatientTable.vue`, `HomeView.vue`, `VisitEditor.vue`, `VisitList.vue`, `flush`, `VisitEditor.test.ts`, `PatientFormView.test.ts`, `DataAdapter.ts`, `rich-text.ts`, `load`?**
  _High betweenness centrality (0.021) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `ClinicCore` (e.g. with `next_start()` and `restart()`) actually correct?**
  _`ClinicCore` has 4 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Database`, `DataFolder`, `DownloadFailed` to the rest of the system?**
  _81 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `app-smoke.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.07922077922077922 - nodes in this community are weakly interconnected._
- **Why does `mayClose()` connect `App.vue` to `PatientFormView.vue`, `Goal Achievement`, `flush`, `VisitEditor.test.ts`, `Pattern Assignments`, `03-04-PLAN.md`, `04-07-PLAN.md`, `Architecture Patterns`?**
  _High betweenness centrality (0.020) - this node is a cross-community bridge._
- **Are the 6 inferred relationships involving `MemoryAdapter` (e.g. with ``src/App.vue`` and ``src/views/CaseFileView.vue``) actually correct?**
  _`MemoryAdapter` has 6 INFERRED edges - model-reasoned connections that need verification._
- **Should `Phase 2 patient plans` be split into smaller, more focused modules?**
  _Cohesion score 0.06538461538461539 - nodes in this community are weakly interconnected._