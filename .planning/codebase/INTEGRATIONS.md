---
last_mapped_commit: 5276ddb3812a606782b4d314853015d66ec4b809
last_mapped_at: 2027-01-01
---
# External Integrations

**Analysis Date:** 2027-01-01

## APIs & External Services

**ICMED sync server (the only application API):**
- Cloudflare Worker `icmed-api` at `https://icmed-api.ishaclinic.workers.dev` (live). Staging copy: `icmed-api-staging` (`https://icmed-api-staging.ishaclinic.workers.dev`).
  - Client: `reqwest` blocking client in `crates/core/src/server.rs` (`HttpServerApi`)
  - Base URL: baked in at build time from `src-tauri/api-url.txt` or `ICMED_API_URL` (`src-tauri/build.rs`). Debug builds use `http://127.0.0.1:8787`.
  - Auth: bearer token from `POST /auth/login`, sent on sync requests
  - Timeouts: login 5 s, sync 30 s, connectivity check 3 s (`crates/core/src/server.rs`)
  - Redirects disabled (`Policy::none()`) in the client

**Connectivity probe:**
- `http://www.msftconnecttest.com/connecttest.txt` - Used by the online check in `crates/core/src/server.rs` (`CHECK_URL`, 3 s timeout). Plain HTTP, Microsoft's public connectivity-test endpoint.

**No other third-party APIs detected:** no payment, email, SMS, analytics, or AI SDK usage was found in `src/`, `src-tauri/src/`, `crates/core/src/`, or `worker/src/`.

## Data Storage

**Server database (authoritative cloud master):**
- Cloudflare D1 (SQLite), bound as `DB` in `worker/wrangler.jsonc`
  - Live: database `icmed` (id in `worker/wrangler.jsonc`)
  - Staging: database `icmed-staging`, used with `--env staging`
  - Schema: `worker/migrations/0001_initial.sql`, with `worker/src/schema.ts`
  - Access: `worker/src/sync.ts` (`/sync/pull`, `/sync/push`)
  - Free plan limit: 500 MB per database (`docs/cloudflare-setup.md`)

**Local database (per PC, offline-capable):**
- SQLite via `rusqlite` (bundled), file `clinic.db` under the Tauri app local data directory
  - Client code: `crates/core/src/db.rs`, with migrations in `crates/core/migrations/`
  - Sync state in `app_meta` keys (e.g. `pull_cursor`, `password_invalidated`) defined in `crates/core/src/db.rs`

**Local backups:**
- Daily copies written to a `backups` folder beside `clinic.db` (`crates/core/src/backup.rs`). Not a remote service.
- Restore procedure: `docs/restore-backup.md`

**File Storage:**
- Local filesystem only. No object storage (S3, R2 or similar) detected.

**Caching:**
- None at the service level. The local SQLite page cache (64 MB) is the only cache.

## Authentication & Identity

**Server auth (custom, no third-party provider):**
- Worker issues HS256 JWTs with `jose` (`worker/src/auth.ts`). Claims required: `sub`, `tv` (token version), `exp`. Validated by `requireToken` middleware on `/sync/*`.
  - Signing key: Worker secret `JWT_SECRET` (never stored in the repo)
  - Token lifetime: `TOKEN_SECONDS` in `worker/src/auth.ts`
  - Revocation: `token_version` in the user row. Password reset bumps it, which signs out issued tokens (`docs/cloudflare-setup.md`).
  - Login lockout after wrong tries, with an expiry (`worker/src/auth.ts`)
- Password check on the server: salted SHA-256 (`worker/src/password.ts`), compared in constant time via `crypto.subtle.timingSafeEqual`. Salted but not a memory-hard KDF.
- Operator account creation and reset: `scripts/account.mjs` (run with `node --env-file=...`, prompts for password)

**Client auth (per unit, offline-capable):**
- One login per unit. Password and recovery code are hashed with Argon2id (`argon2` 0.6.0 default params) and stored locally: `crates/core/src/auth/credentials.rs`, `crates/core/src/auth/service.rs`
- Recovery code login: `commands::login_with_recovery_code` in `src-tauri/src/commands.rs`
- Session handling: `crates/core/src/session.rs`

**Tauri capabilities:**
- Permissions declared in `src-tauri/capabilities/default.json`. CSP in `src-tauri/tauri.conf.json` restricts the webview to `self` and `ipc:`.

## Monitoring & Observability

**Error Tracking:**
- None (no Sentry or similar detected)

**Server logs:**
- Cloudflare Workers observability enabled (`worker/wrangler.jsonc`, `"observability": { "enabled": true }`)
- Worker logs error name and method/path only, never bodies or messages, to avoid leaking patient data (`worker/src/index.ts`)

**Client logs:**
- Rust `eprintln!`-style and `CoreError` codes (`crates/core/src/error.rs`). No log file or remote logging detected.

## CI/CD & Deployment

**Hosting:**
- Server: Cloudflare Workers + D1, deployed manually with Wrangler (`npm --prefix worker run wrangler -- deploy`)
- Desktop: Windows NSIS installer built by `npm run app:build` / `tauri build`. Not published through a store or updater.

**CI Pipeline:**
- None detected. No `.github/` directory in the repo. Verification is local: `npm run verify` (`package.json`) runs build, Node tests, Vitest, Worker typecheck and tests, `cargo test --workspace`, and `cargo clippy -- -D warnings`.

**Auto-update:**
- Not detected. No Tauri updater plugin in `src-tauri/Cargo.toml`.

## Environment Configuration

**Required at build time:**
- `ICMED_API_URL` or `src-tauri/api-url.txt` (release builds must use `https://`)

**Required for server operations (names only):**
- `JWT_SECRET` - Worker secret
- `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` - Wrangler deploy credentials

**Optional:**
- `ICMED_DEV_COPY` - Development second-copy switch

**Secrets location:**
- Cloudflare credentials: `~/.config/icmed/cloudflare.env` in the developer's Windows user folder, outside the project. Load with `source` in Git Bash. Never commit.
- `JWT_SECRET`: stored only as a Cloudflare Worker secret. Never shown or saved locally.
- Local `.env` and `.dev.vars` files are not part of the repo. `worker/.dev.vars.example` is a template only.
- Clinic user passwords: set by the doctor at each unit through `scripts/account.mjs`, never stored in plain text.

## Webhooks & Callbacks

**Incoming:**
- None. The Worker exposes only `/auth/*` and `/sync/*` routes called by the desktop app (`worker/src/index.ts`, `worker/src/sync.ts` with `/pull` and `/push`). Unknown paths return `404 not_found`.

**Outgoing:**
- None. The app only calls the ICMED API and the connectivity probe above.

## Integration Notes for Planning

- Any change to `/auth` or `/sync` routes must change both `worker/src/` and `crates/core/src/server.rs` together. Sync contract tests live in `crates/core/tests/worker_integration.rs` and `worker/test/sync.test.ts`.
- A new outbound host must be added to the CSP in `src-tauri/tauri.conf.json` only if the webview calls it. The Rust HTTP client is not restricted by the CSP.

---

*Integration audit: 2027-01-01*
