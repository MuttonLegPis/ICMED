---
last_mapped_commit: 5276ddb3812a606782b4d314853015d66ec4b809
last_mapped_at: 2027-01-01
---
# Codebase Structure

**Analysis Date:** 2027-01-01

## Directory Layout

```
ICMED/
├── Cargo.toml              # Workspace root; single app version in [workspace.package]
├── Cargo.lock
├── package.json            # Frontend + tooling scripts (verify, verify:web)
├── index.html              # Vite entry HTML
├── vite.config.ts          # Vite + Vue plugin, dev port 1420
├── vitest.config.ts        # Frontend test config
├── tsconfig.json
├── CLAUDE.md               # Project rules (versioning)
├── crates/
│   └── core/               # icmed-core: all domain logic, SQLite, sync, backup
├── src/                    # Vue 3 frontend (WebView)
│   ├── adapters/           # DataAdapter contract + desktop/memory implementations
│   ├── components/         # Reusable Vue components and dialogs
│   ├── styles/             # tokens.css, base.css, print.css
│   ├── types/              # Shared TS types (session.ts)
│   └── views/              # Routed screens
├── src-tauri/              # Tauri 2 desktop shell (Rust)
│   ├── src/                # lib.rs, commands.rs, main.rs
│   ├── capabilities/       # Tauri permission capabilities
│   ├── icons/              # App icons
│   ├── tauri.conf.json
│   └── api-url.txt         # Sync server URL input for ICMED_API_URL
├── worker/                 # Cloudflare Worker sync server (TypeScript)
│   ├── src/                # index.ts, auth.ts, sync.ts, password.ts, schema.ts
│   ├── migrations/         # D1 SQL migrations
│   ├── test/               # Worker vitest suites
│   └── wrangler.jsonc
├── scripts/                # Node tooling: smoke, account, clinic-day, wrangler, integration
├── docs/                   # Human docs: masterplan, Cloudflare setup, backup restore, checklists
├── .planning/              # GSD planning state (not app code)
├── graphify-out/           # Generated knowledge graph output (ignored for mapping)
└── dist/, target/, node_modules/   # Generated build output
```

## Directory Purposes

**`crates/core/src/`:**
- Purpose: Domain logic and persistence
- Contains: `auth/` (mod, credentials, service, service_tests), `patients.rs`, `visits.rs`, `trash.rs`, `settings.rs`, `sync.rs`, `sync_tests.rs`, `server.rs`, `backup.rs`, `db.rs`, `model.rs`, `session.rs`, `time.rs`, `error.rs`
- Key files: `crates/core/src/lib.rs` (public re-exports), `crates/core/src/auth/service.rs` (`ClinicCore`)

**`crates/core/migrations/`:**
- Purpose: Local SQLite schema migrations
- Contains: `0001_initial.sql`, `0002_last_visit.sql`
- Key files: loaded by `crates/core/src/db.rs`

**`crates/core/tests/`:**
- Purpose: Integration tests against a running Worker
- Contains: `worker_integration.rs`

**`src-tauri/src/`:**
- Purpose: Tauri process, IPC commands, sync thread
- Contains: `lib.rs`, `commands.rs`, `main.rs`
- Key files: `src-tauri/src/lib.rs` (`run`, `AppState`), `src-tauri/src/commands.rs` (all `#[tauri::command]` functions)

**`src/adapters/`:**
- Purpose: Boundary between UI and runtime
- Contains: `DataAdapter.ts` (interface, error codes), `desktop.ts`, `memory.ts`, `index.ts`, and tests `adapters.test.ts`, `desktop.test.ts`
- Key files: `src/adapters/DataAdapter.ts`

**`src/views/`:**
- Purpose: One file per route
- Contains: `HomeView.vue`, `CaseFileView.vue`, `PatientFormView.vue`, `LoginView.vue`, `SetupView.vue`, `SettingsView.vue`, `TrashView.vue`, `StartupErrorView.vue`; each has a sibling `*.test.ts` except `StartupErrorView.vue`
- Key files: route table lives in `src/router.ts`

**`src/components/`:**
- Purpose: Reusable UI pieces and dialogs
- Contains: `App*` primitives (`AppButton.vue`, `AppDialog.vue`, `AppHeader.vue`), form fields (`TextField.vue`, `PasswordField.vue`), dialogs (`DeleteDialog.vue`, `DiscardDialog.vue`, `ResetDialog.vue`, `SearchDialog.vue`, `PasswordDialog.vue`), patient and visit widgets (`PatientTable.vue`, `PatientDetails.vue`, `VisitEditor.vue`, `VisitList.vue`, `VisitCard.vue`), `PrintSheet.vue`
- Tests: co-located `*.test.ts` for `AppHeader`, `PrintSheet`, `ResetDialog`, `SearchDialog`, `VisitEditor`, `VisitList`

**`src/` top-level modules:**
- Purpose: Small pure helpers and app-wide singletons
- Contains: `App.vue`, `main.ts`, `router.ts`, `messages.ts`, `patient.ts`, `home-state.ts`, `rich-text.ts`, `ist-date.ts`, `shortcuts.ts`, `session.ts`, `sync-status.ts`, `before-close.ts`, `test-setup.ts`, `vite-env.d.ts`
- Tests: `App.test.ts`, `ist-date.test.ts`, `patient.test.ts`, `rich-text.test.ts`, `shortcuts.test.ts`

**`src/styles/`:**
- Purpose: Global CSS and design tokens
- Contains: `tokens.css`, `base.css`, `print.css`

**`worker/src/`:**
- Purpose: Server endpoints and auth for sync
- Contains: `index.ts` (router), `auth.ts`, `password.ts`, `sync.ts`, `schema.ts`
- Key files: `worker/wrangler.jsonc`, `worker/migrations/0001_initial.sql`

**`scripts/`:**
- Purpose: Node automation and smoke tests
- Contains: `account.mjs` (+ test), `clinic-day.mjs` (+ test), `smoke.mjs` (+ test), `app-smoke.mjs`, `core-integration.mjs`, `wrangler.mjs`, `aside.mjs`, `dev-env.sh`
- Run via: `package.json` scripts

**`docs/`:**
- Purpose: Operator and planning documents
- Contains: `ICMED Masterplan.md`, `cloudflare-setup.md`, `restore-backup.md`, `windows-checklist.md`, `windows-checklist-history.md`, `recheck.md`, `icmed_phase1.md`

**`.planning/`:**
- Purpose: GSD workflow state (roadmap, milestones, phase plans). Not compiled.
- Contains: `PROJECT.md`, `ROADMAP.md`, `STATE.md`, `milestones/`, `quick/`, `todos/`, `intel/`

## Key File Locations

**Entry Points:**
- `src-tauri/src/main.rs`: Desktop binary entry, calls `icmed::run()`
- `src-tauri/src/lib.rs`: Tauri builder, plugins, setup, invoke handler
- `src/main.ts`: Vue bootstrap
- `worker/src/index.ts`: Worker HTTP entry

**Configuration:**
- `Cargo.toml`: Workspace members (`crates/core`, `src-tauri`), version, argon2 dev optimization
- `src-tauri/tauri.conf.json`: Window, CSP, NSIS bundle target, identifier
- `vite.config.ts`: Vite dev server
- `worker/wrangler.jsonc`: Worker bindings
- `.gitignore`: Excludes `*.db`, `.env*`, `.dev.vars*`, `target`, `dist`

**Core Logic:**
- `crates/core/src/auth/service.rs`: `ClinicCore` and session lifecycle
- `crates/core/src/patients.rs`: Patient and case file rules (2424 lines, largest module)
- `crates/core/src/visits.rs`: Visit notes
- `crates/core/src/sync.rs`: Sync engine
- `src/adapters/desktop.ts`: IPC mapping

**Testing:**
- `crates/core/src/sync_tests.rs`, `crates/core/src/auth/service_tests.rs`: Core unit tests (in-crate)
- `src/**/*.test.ts`, `src/adapters/*.test.ts`: Frontend unit tests
- `worker/test/`: Worker tests
- `scripts/*.test.mjs`: Node tests

## Naming Conventions

**Files:**
- Rust modules: `snake_case.rs` (`sync_tests.rs`, `service_tests.rs`); test modules suffixed `_tests.rs` and declared in their parent
- Vue components and views: `PascalCase.vue`, views suffixed `View.vue`, dialogs suffixed `Dialog.vue`
- TypeScript modules: `kebab-case.ts` (`home-state.ts`, `sync-status.ts`, `rich-text.ts`)
- Tests: `<name>.test.ts` beside source for frontend; `<name>.test.mjs` under `scripts/` for Node
- SQL migrations: `NNNN_snake_description.sql` (`0002_last_visit.sql`)

**Directories:**
- Rust crates: short names (`crates/core`), Tauri shell: `src-tauri`
- Frontend: lowercase plural for groups (`views`, `components`, `adapters`, `styles`, `types`)

**Identifiers:**
- Rust functions and types follow standard Rust naming; Tauri commands are `snake_case` and match `DataAdapter` method names in camelCase (`save_visit` to `saveVisit`)

## Where to Add New Code

**New domain rule (patients, visits, trash, settings):**
- Primary code: `crates/core/src/<module>.rs`
- Errors: add variant in `crates/core/src/error.rs` with a `code()` string
- Tests: `crates/core/src/sync_tests.rs` or a new `*_tests.rs`; keep unit tests next to the module where the file pattern already does

**New IPC command:**
- Command function: `src-tauri/src/commands.rs`
- Register: add to `generate_handler!` in `src-tauri/src/lib.rs`
- Frontend: add method to `DataAdapter` in `src/adapters/DataAdapter.ts`, implement in `src/adapters/desktop.ts` and `src/adapters/memory.ts`
- Tests: `src/adapters/adapters.test.ts`, `src/adapters/desktop.test.ts`

**New screen:**
- View: `src/views/<Name>View.vue` with `<Name>View.test.ts`
- Route: add to `src/router.ts`

**New reusable component:**
- Implementation: `src/components/<Name>.vue`
- Test: `src/components/<Name>.test.ts` when it has logic

**Pure frontend helper:**
- Implementation: `src/<name>.ts` (kebab-case), test `src/<name>.test.ts`

**New database column or table:**
- Migration: `crates/core/migrations/0003_<description>.sql`
- Sync shape: mirror on the Worker in `worker/migrations/` and `worker/src/schema.ts`; Rust model in `crates/core/src/model.rs`

**New sync endpoint or server behavior:**
- Worker: `worker/src/index.ts` and `worker/src/sync.ts`
- Client: `crates/core/src/server.rs` (`ServerApi` trait and `HttpServerApi`)

**Utilities:**
- Rust shared helpers: `crates/core/src/time.rs` (dates), `crates/core/src/db.rs` (DB helpers)
- Frontend shared helpers: `src/ist-date.ts`, `src/messages.ts`, `src/patient.ts`

## Special Directories

**`target/`:**
- Purpose: Cargo build output
- Generated: Yes
- Committed: No (`.gitignore`)

**`dist/`:**
- Purpose: Vite build output, also Tauri `frontendDist`
- Generated: Yes
- Committed: No

**`node_modules/`:**
- Purpose: npm dependencies (root and `worker/`)
- Generated: Yes
- Committed: No

**`src-tauri/gen/`:**
- Purpose: Tauri generated schemas
- Generated: Yes
- Committed: No (`.gitignore`)

**`graphify-out/`:**
- Purpose: Knowledge graph artifacts
- Generated: Yes
- Committed: Yes (tracked, but excluded from this map)

**`.planning/ui-reviews/`:**
- Purpose: Generated UI review output
- Generated: Yes
- Committed: Only `.gitignore` in it

**`backups/` (runtime, beside `clinic.db`):**
- Purpose: Daily DB copies created by `crates/core/src/backup.rs`; lives in the Tauri app data folder, not the repo
- Generated: Yes
- Committed: No

---

*Structure analysis: 2027-01-01*
