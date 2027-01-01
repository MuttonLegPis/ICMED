---
last_mapped_commit: 5276ddb3812a606782b4d314853015d66ec4b809
last_mapped_at: 2027-01-01
---
<!-- refreshed: 2027-01-01 -->
# Architecture

**Analysis Date:** 2027-01-01

## System Overview

```text
┌──────────────────────────────────────────────────────────────────────┐
│                 Vue 3 page (WebView, `src/`)                          │
│  views `src/views/*.vue`  components `src/components/*.vue`           │
│  router `src/router.ts` (memory history)                              │
├──────────────────────────────────────────────────────────────────────┤
│        DataAdapter interface `src/adapters/DataAdapter.ts`            │
│   ┌────────────────────────────┐   ┌───────────────────────────────┐ │
│   │ DesktopSqliteAdapter       │   │ MemoryAdapter (DEV only)      │ │
│   │ `src/adapters/desktop.ts`  │   │ `src/adapters/memory.ts`      │ │
│   └─────────────┬──────────────┘   └───────────────────────────────┘ │
└─────────────────┼────────────────────────────────────────────────────┘
                  │ Tauri invoke() + Channel events
┌─────────────────▼────────────────────────────────────────────────────┐
│        Tauri shell `src-tauri/src/` (AppState, commands, sync loop)   │
│        `src-tauri/src/lib.rs`  `src-tauri/src/commands.rs`            │
└─────────────────┬────────────────────────────────────────────────────┘
                  │ Rust calls, spawn_blocking
┌─────────────────▼────────────────────────────────────────────────────┐
│        `icmed-core` crate `crates/core/src/` (ClinicCore)             │
│  auth/service  patients  visits  trash  settings  sync  backup        │
│                 │                       │                             │
│        SQLite `clinic.db` (rusqlite)    │ ServerApi trait             │
│        `crates/core/src/db.rs`          │ `crates/core/src/server.rs` │
└─────────────────────────────────────────┼────────────────────────────┘
                                          │ HTTPS (reqwest, blocking)
                          ┌───────────────▼──────────────────┐
                          │ Cloudflare Worker `worker/src/`   │
                          │ auth, password, sync, D1 schema   │
                          └──────────────────────────────────┘
```

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| Vue bootstrap | Creates app, picks adapter, installs router, loads styles | `src/main.ts` |
| Root component | Shell, header, global dialogs, sync status, close guard | `src/App.vue` |
| Router | Screen routes and memory history | `src/router.ts` |
| DataAdapter contract | Single typed API the UI calls; error codes enumerated | `src/adapters/DataAdapter.ts` |
| Desktop adapter | Only file importing `@tauri-apps/*`; maps `invoke` to commands | `src/adapters/desktop.ts` |
| Memory adapter | In-memory fake for screen tests and browser preview | `src/adapters/memory.ts` |
| Tauri entry | Plugin setup, opens core at app data dir, registers commands, backup on exit | `src-tauri/src/lib.rs` |
| Tauri commands | Thin IPC wrappers; map `CoreError` to `{code, count}` | `src-tauri/src/commands.rs` |
| ClinicCore | Owns DB connection, session, sync memory, backup state; all business calls | `crates/core/src/auth/service.rs` |
| Auth & session | Setup, password/recovery login, tokens, reset | `crates/core/src/auth/service.rs`, `crates/core/src/auth/credentials.rs`, `crates/core/src/session.rs` |
| Patients | Registration, unit and code decisions, case file queries, matches | `crates/core/src/patients.rs` |
| Visits | Visit notes; unit and case file decided in core | `crates/core/src/visits.rs` |
| Trash | Soft delete with group id; restore whole group | `crates/core/src/trash.rs` |
| Sync | Outbox push, pull apply, clock check, refusal handling | `crates/core/src/sync.rs` |
| Server client | Blocking HTTP client and `ServerApi` trait | `crates/core/src/server.rs` |
| Backup | Daily copy of DB into `backups/` beside `clinic.db` | `crates/core/src/backup.rs` |
| DB & migrations | Opens SQLite, runs `rusqlite_migration` migrations | `crates/core/src/db.rs`, `crates/core/migrations/` |
| Worker | Server-side auth, sync endpoints, D1 schema | `worker/src/index.ts`, `worker/src/sync.ts`, `worker/src/auth.ts` |

## Pattern Overview

**Overall:** Layered local-first desktop app. A Vue page talks through one typed adapter to a Tauri shell, which delegates all domain logic to a Rust core crate that owns a local SQLite database and syncs to a Cloudflare Worker.

**Key Characteristics:**
- The page never decides domain rules. Unit, case file and code decisions live in `crates/core/src/patients.rs` and `crates/core/src/visits.rs` (see module headers).
- Only one frontend file may import Tauri packages: `src/adapters/desktop.ts` (comment at line 1). Tests and browser preview use `MemoryAdapter`.
- Blocking core, async shell: every core call runs through `blocking()` in `src-tauri/src/commands.rs` using `spawn_blocking`, because core hashes passwords (Argon2) and does network I/O.
- Nothing is hard-deleted: `crates/core/src/trash.rs` sets `deleted_at` and a group id.
- Errors are codes, not messages. `CoreError::code()` feeds `CommandError`, and `toAdapterError` in `src/adapters/desktop.ts` keeps only the code and count so no argument text reaches the UI.
- Session lives in memory only (`crates/core/src/auth/service.rs`, `Session` struct, comment "ends when the app closes").

## Layers

**Presentation (Vue):**
- Purpose: Screens, dialogs, print sheet, keyboard shortcuts
- Location: `src/views/`, `src/components/`, `src/styles/`, `src/shortcuts.ts`
- Contains: `.vue` SFCs, pure helpers such as `src/home-state.ts`, `src/patient.ts`, `src/rich-text.ts`, `src/ist-date.ts`
- Depends on: `DataAdapter` via `useAdapter()` (`src/adapters/DataAdapter.ts`), router
- Used by: End user only

**Adapter boundary (TypeScript):**
- Purpose: Stable typed contract and runtime selection
- Location: `src/adapters/`
- Contains: `DataAdapter.ts` (interfaces, `AdapterError`, `ADAPTER_ERROR_CODES`, injection key), `index.ts` (`createAdapter`), `desktop.ts`, `memory.ts`
- Depends on: `@tauri-apps/api` (desktop only)
- Used by: `src/main.ts` provides it; views inject it

**Tauri shell (Rust):**
- Purpose: Process lifecycle, IPC, background threads
- Location: `src-tauri/src/`
- Contains: `lib.rs` (`AppState::{Ready, Failed}`, `open_core`, `run`), `commands.rs` (command functions, `start_sync`, `sync_soon`, `cycle`), `main.rs`
- Depends on: `icmed-core`, `tauri`
- Used by: WebView via IPC

**Core domain (Rust):**
- Purpose: Business rules, persistence, sync, backup
- Location: `crates/core/src/`
- Contains: modules listed in the table above
- Depends on: `rusqlite`, `argon2`-style hashing through `auth/credentials.rs`, `reqwest` (blocking), `chrono`, `uuid`, `serde`
- Used by: `src-tauri` and integration test `crates/core/tests/worker_integration.rs`

**Server (TypeScript, Cloudflare Worker):**
- Purpose: Cross-PC sync and login for the clinic
- Location: `worker/src/`
- Contains: `index.ts` (routes), `auth.ts`, `password.ts`, `sync.ts`, `schema.ts`
- Depends on: D1 migrations in `worker/migrations/`
- Used by: `HttpServerApi` in `crates/core/src/server.rs`

## Data Flow

### Primary Request Path (save or read a record)

1. Vue view calls an adapter method, e.g. `adapter.saveVisit(...)` (`src/adapters/DataAdapter.ts`)
2. `DesktopSqliteAdapter` calls `invoke('save_visit', ...)` and maps errors through `toAdapterError` (`src/adapters/desktop.ts`)
3. Tauri dispatches to the command in `src-tauri/src/commands.rs`, which wraps the core call in `blocking(core(&state)?, ...)`
4. `ClinicCore` method in `crates/core/src/visits.rs` validates, writes SQLite via `db.rs` connection, and tags the row with `RowMeta` (`crates/core/src/auth/service.rs`)
5. Result returns as serde JSON; failure returns `CommandError { code, count }`

### Sync Cycle (background)

1. `start_sync` spawns a thread in `src-tauri/src/commands.rs` that runs `core.backup_if_due()` then `cycle()` every 30 s
2. `ClinicCore::sync_once` in `crates/core/src/sync.rs` reads pending outbox rows (`read_pending`), checks clock (`clock_off`), pushes in batches (`batch_len`) via `ServerApi::push`
3. Pull pages are applied with `apply_page` / `apply_row` (`crates/core/src/sync.rs`) into local tables
4. Status is exposed via the `get_sync_status` command; the page reads it through the adapter (`src/sync-status.ts`, `src/App.vue`)

### Login and Setup

1. `src/views/SetupView.vue` or `src/views/LoginView.vue` calls `begin_setup` / `login_with_password`
2. `ClinicCore` hashes and verifies through `auth/credentials.rs`, obtains a token via `ServerApi::login`
3. On success `sync_soon` triggers an immediate sync cycle (`src-tauri/src/commands.rs`)

**State Management:**
- Page state: Vue refs and module singletons in `src/home-state.ts` (reset by `resetHomeState`)
- Core state: `ClinicCore` fields guarded by `Mutex`es; lock order documented in `crates/core/src/auth/service.rs` (cycle, session, db, sync)
- Durable state: `clinic.db` in the Tauri app local data folder, plus `backups/`

## Key Abstractions

**DataAdapter:**
- Purpose: Decouples UI from transport; one implementation per runtime
- Examples: `src/adapters/DataAdapter.ts`, `src/adapters/desktop.ts`, `src/adapters/memory.ts`
- Pattern: Injected via `adapterKey` (`src/main.ts` provides, `useAdapter()` injects)

**ServerApi:**
- Purpose: Lets core tests run without a network
- Examples: `crates/core/src/server.rs` (trait and `HttpServerApi`); fakes in `crates/core/src/sync_tests.rs`, `crates/core/src/auth/service_tests.rs`
- Pattern: `Arc<dyn ServerApi>` injected in `ClinicCore::new`

**CoreError:**
- Purpose: Single error type with stable `code()` strings
- Examples: `crates/core/src/error.rs`
- Pattern: Messages must never contain secrets or patient fields (file header comment)

**Secret:**
- Purpose: Wraps passwords and tokens; `Debug` prints nothing
- Examples: `crates/core/src/server.rs`
- Pattern: Access only via `expose()`

**RowMeta / Change / PullPage:**
- Purpose: Sync record envelope
- Examples: `crates/core/src/auth/service.rs`, `crates/core/src/model.rs`
- Pattern: Unknown fields ignored so the Worker can add columns first (`model.rs` header)

## Entry Points

**Desktop app process:**
- Location: `src-tauri/src/main.rs` calls `icmed::run()` from `src-tauri/src/lib.rs`
- Triggers: OS launch; single-instance plugin blocks second starts
- Responsibilities: Opens core in `setup`, starts sync thread, registers commands, runs `core.backup()` on `RunEvent::Exit`

**Web page bootstrap:**
- Location: `src/main.ts` (entry referenced by `index.html`)
- Triggers: WebView load
- Responsibilities: `createAdapter()`, then mount `App.vue` with router

**Worker HTTP entry:**
- Location: `worker/src/index.ts`
- Triggers: HTTPS requests from `HttpServerApi`
- Responsibilities: Auth, sync push and pull

**Core integration tests:**
- Location: `crates/core/tests/worker_integration.rs` (run via `scripts/core-integration.mjs`)
- Triggers: `cargo test`

## Architectural Constraints

- **Threading:** Core methods block and must not run on the async runtime or UI thread (`crates/core/src/auth/service.rs` doc comment; `src-tauri/src/commands.rs` `blocking`). Sync and backup run on a dedicated `std::thread` from `start_sync`.
- **Global state:** `ClinicCore` is shared as `Arc<ClinicCore>` inside `AppState::Ready` (`src-tauri/src/lib.rs`). Frontend module singletons: `src/home-state.ts`, `src/before-close.ts`.
- **Circular imports:** None observed among the Rust crates (`icmed-core` does not depend on `src-tauri`). Frontend import cycles were not traced exhaustively.
- **Timezone:** India date logic is centralized in `crates/core/src/time.rs` (fixed IST offset) and `src/ist-date.ts`. Keep new date logic there.
- **Versioning:** Single source of version is `[workspace.package]` in root `Cargo.toml` (per `CLAUDE.md`).
- **Sync server URL:** Compile-time `ICMED_API_URL` read in `src-tauri/src/lib.rs`; only https, or loopback http in development (`crates/core/src/server.rs`).

## Anti-Patterns

### Page-side domain decisions

**What happens:** Logic that picks a unit or case file could be written in a Vue view.
**Why it's wrong:** The core header comments (`crates/core/src/patients.rs`, `crates/core/src/visits.rs`) say those decisions belong in core, and the memory adapter would then diverge from the real one.
**Do this instead:** Add the rule in the matching core module, expose it through a command in `src-tauri/src/commands.rs`, add the method to `DataAdapter.ts`, and implement it in both `desktop.ts` and `memory.ts`.

### Importing Tauri outside the desktop adapter

**What happens:** A component imports `@tauri-apps/api` directly.
**Why it's wrong:** Breaks the memory adapter and browser preview; `src/adapters/desktop.ts` header states it is the only allowed importer.
**Do this instead:** Extend `DataAdapter` and call it through `useAdapter()`.

### Blocking core calls on the async runtime

**What happens:** A command calls `ClinicCore` directly instead of through `blocking()`.
**Why it's wrong:** Argon2 hashing and HTTP calls would stall the runtime (`src-tauri/src/lib.rs` comment on `open_core`).
**Do this instead:** Use `blocking(core.clone(), |core| ...)` as in `src-tauri/src/commands.rs`.

## Error Handling

**Strategy:** Typed errors in core, stable string codes across IPC, and a fixed code list on the TypeScript side.

**Patterns:**
- `CoreError` variants with `code()` in `crates/core/src/error.rs`; `ServerError` in `crates/core/src/server.rs`
- `CommandError` in `src-tauri/src/commands.rs` serializes only `code` and optional `count`
- `AdapterError` with `ADAPTER_ERROR_CODES` in `src/adapters/DataAdapter.ts`; unknown codes map to `internal`
- Startup failure is not fatal: `AppState::Failed` lets `get_session` return `startup_error` so the page can show it (`src/views/StartupErrorView.vue`)

## Cross-Cutting Concerns

**Logging:** Not detected as a framework. Commands and core avoid logging arguments (`src-tauri/src/commands.rs` header comment).
**Validation:** Core validates domain input (`crates/core/src/patients.rs`, `crates/core/src/visits.rs`); UI validates form state in views and `src/patient.ts`.
**Authentication:** Password and recovery code hashed in `crates/core/src/auth/credentials.rs`; bearer token from the Worker held in memory only (`crates/core/src/auth/service.rs`).

---

*Architecture analysis: 2027-01-01*
