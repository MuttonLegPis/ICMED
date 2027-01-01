---
last_mapped_commit: 5276ddb3812a606782b4d314853015d66ec4b809
last_mapped_at: 2027-01-01
---
# Technology Stack

**Analysis Date:** 2027-01-01

## Languages

**Primary:**
- Rust (edition 2024, rust-version 1.89) - Desktop core and Tauri shell: `crates/core/src/`, `src-tauri/src/`
- TypeScript (~6.0.3) - Vue frontend and Cloudflare Worker API: `src/`, `worker/src/`
- Vue SFC templates (Vue 3.5.48) - UI components: `src/App.vue`, `src/components/*.vue`

**Secondary:**
- SQL - SQLite migrations (local) and D1 migrations (server): `crates/core/migrations/`, `worker/migrations/`
- JavaScript (ESM `.mjs`) - Operator and verification scripts: `scripts/*.mjs`
- Bash - Developer environment helper: `scripts/dev-env.sh`

## Runtime

**Environment:**
- Desktop: Tauri v2 (`tauri =2.13.1`, `tauri-build =2.8.1`) on Windows 11 (WebView2, NSIS installer). Config: `src-tauri/tauri.conf.json`
- Server: Cloudflare Workers (`compatibility_date` 2026-12-17), config in `worker/wrangler.jsonc`
- Node.js is used for the frontend build, tests and scripts. No version pin file (`.nvmrc`, `.node-version`) was found.

**Package Managers:**
- npm for the root app: `package.json`, lockfile `package-lock.json` (present)
- npm for the worker: `worker/package.json`, lockfile `worker/package-lock.json` (present)
- Cargo for Rust: workspace `Cargo.toml`, lockfile `Cargo.lock` (present)
- Cargo workspace members: `crates/core`, `src-tauri`

## Frameworks

**Core:**
- Tauri 2.13.1 - Desktop shell, IPC commands, single-instance plugin (`tauri-plugin-single-instance =2.5.5`). Command registration: `src-tauri/src/lib.rs`
- Vue 3.5.48 - Frontend UI; `vue-router` 5.7.7 for routing
- Hono 4.13.28 - HTTP router for the Worker: `worker/src/index.ts`, `worker/src/auth.ts`, `worker/src/sync.ts`
- Cloudflare Workers runtime with D1 binding (`DB`)

**Testing:**
- Vitest 5.1.2 - Frontend unit tests (`vitest.config.ts`, `src/**/*.test.ts`) and Worker tests (`worker/vitest.config.ts`, `worker/test/`)
- `@vue/test-utils` 2.6.0 with `jsdom` 31.3.0 - Component tests
- `@cloudflare/vitest-plugin` 1.13.2 - Worker tests against the Workers runtime
- Node built-in test runner (`node --test`) - `scripts/*.test.mjs`
- Rust built-in `cargo test` - `crates/core/src/*_tests.rs`, `crates/core/tests/worker_integration.rs`

**Build/Dev:**
- Vite 8.4.6 - Frontend bundler and dev server on port 1420 (`vite.config.ts`)
- `@vitejs/plugin-vue` 6.1.2 - Vue SFC support
- vue-tsc 3.4.5 - Type checking (`npm run typecheck`)
- `@tauri-apps/cli` 2.13.1 - `npm run tauri`, `npm run app:build`
- Wrangler 4.177.0 - Worker dev, deploy, D1 migrations (`worker/package.json`)
- `tauri-build` - Build script at `src-tauri/build.rs`, which bakes the API URL in

## Key Dependencies

**Critical (Rust, desktop core, `crates/core/Cargo.toml`):**
- `rusqlite` 0.43 (feature `bundled`) - Local SQLite database, bundled so no system SQLite is needed
- `rusqlite_migration` =2.9.0 - Schema migrations, two steps in `crates/core/src/db.rs`
- `reqwest` =0.13.5 (`native-tls`, `json`, `blocking`, no default features) - HTTP client to the Worker. Uses SChannel on Windows, so no OpenSSL
- `argon2` =0.6.0 - Password and recovery-code hashing: `crates/core/src/auth/credentials.rs`
- `chrono` 0.4 - Timestamps and backup day naming
- `rand` 0.10 - Random salts and secrets
- `uuid` 1 (`v4`) - Record IDs
- `serde` / `serde_json` 1 - Sync payloads and IPC
- `thiserror` 2 - Error types

**Critical (Rust, shell, `src-tauri/Cargo.toml`):**
- `tauri` =2.13.1 and `tauri-plugin-single-instance` =2.5.5
- `icmed-core` (path dependency on `crates/core`)

**Critical (Worker, `worker/package.json`):**
- `jose` 6.3.1 - JWT signing and verification (HS256) in `worker/src/auth.ts`
- `zod` 4.6.7 - Request validation
- `hono` 4.13.28 - Routing and `bodyLimit` middleware

**Critical (frontend, `package.json`):**
- `@tauri-apps/api` 2.13.0 - Tauri IPC from the Vue app. Adapter: `src/adapters/desktop.ts`
- `vue` 3.5.48, `vue-router` 5.7.7

**Infrastructure:**
- `vue-tsc`, `typescript`, `vite` - Build pipeline (`npm run build` = `vue-tsc --noEmit && vite build`)
- `jsdom` - Test DOM

## Versioning

- Single source: `[workspace.package] version` in root `Cargo.toml` (currently `1.0.0-beta.1`). Both crates inherit it. Per `CLAUDE.md`, do not add `version` to `tauri.conf.json` or `package.json`.

## Configuration

**Environment (build time):**
- `ICMED_API_URL` - Server address baked into the app by `src-tauri/build.rs`. Release builds require `https://`. Falls back to `src-tauri/api-url.txt`. Debug builds default to `http://127.0.0.1:8787`.
- `ICMED_DEV_COPY` - Runtime env var. Value `2` starts a second dev copy with its own data folder (`src-tauri/src/lib.rs`).

**Environment (server and operations, values never recorded here):**
- `JWT_SECRET` - Worker secret set with `wrangler secret put`. Read via `worker/src/auth.ts` (`Bindings`).
- `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` - Loaded from a file outside the project (`~/.config/icmed/cloudflare.env`) by the deploy steps in `docs/cloudflare-setup.md`.
- `worker/.dev.vars.example` - Template for local Worker variables (lists `JWT_SECRET`). Copy to a local `.dev.vars` file, which must not be committed.

**Build and runtime config files:**
- `tsconfig.json`, `vite.config.ts`, `vitest.config.ts` - Frontend
- `worker/tsconfig.json`, `worker/vitest.config.ts`, `worker/wrangler.jsonc` - Worker. D1 bindings: `icmed` (live) and `icmed-staging`; env `staging` gives worker `icmed-api-staging`.
- `src-tauri/tauri.conf.json` - Window (1280x800, min 1024x640), CSP (`default-src 'self'`, `connect-src ipc: http://ipc.localhost`), NSIS bundle with `installMode: currentUser`, identifier `com.icmed.clinic`
- `src-tauri/capabilities/default.json` - Tauri capability permissions
- `src-tauri/build.rs` - API URL embedding
- `Cargo.toml` `[profile.dev.package.argon2] opt-level = 3` - Argon2 speed in debug builds

**Local data storage:**
- SQLite file `clinic.db` in the Tauri app local data directory (`app_local_data_dir`). Opened in WAL mode with `synchronous=FULL` and a 64 MB page cache (`crates/core/src/db.rs`).
- Automatic daily backups in a `backups` folder next to the database (`crates/core/src/backup.rs`).

## Platform Requirements

**Development:**
- Windows 11 (the project is written and tested on Windows; `docs/windows-checklist.md`)
- Rust toolchain 1.89 or newer (edition 2024)
- Node.js with npm, and Git Bash for the Cloudflare deploy commands
- Tauri prerequisites: WebView2 runtime, MSVC build tools
- Debug runs use a separate data folder (`com.icmed.clinic.dev`), so they never touch installed-app records

**Production:**
- Desktop: Windows 11 installer built by `tauri build` (NSIS, per-user install). Installed on the clinic PCs at Vasna and Vadodara.
- Server: Cloudflare Workers with D1 (`icmed-api.ishaclinic.workers.dev`), APAC location. Free plan, 500 MB per database limit (`docs/cloudflare-setup.md`).

---

*Stack analysis: 2027-01-01*
