---
phase: 01-foundation-and-unit-login
reviewed: 2026-12-28T08:39:00Z
depth: standard
files_reviewed: 95
files_reviewed_list:
  - .gitattributes
  - .gitignore
  - Cargo.toml
  - crates/core/Cargo.toml
  - crates/core/migrations/0001_initial.sql
  - crates/core/src/auth/credentials.rs
  - crates/core/src/auth/mod.rs
  - crates/core/src/auth/service.rs
  - crates/core/src/auth/service_tests.rs
  - crates/core/src/db.rs
  - crates/core/src/error.rs
  - crates/core/src/lib.rs
  - crates/core/src/model.rs
  - crates/core/src/server.rs
  - crates/core/src/session.rs
  - crates/core/src/sync.rs
  - crates/core/src/time.rs
  - crates/core/tests/worker_integration.rs
  - index.html
  - package.json
  - scripts/account.mjs
  - scripts/account.test.mjs
  - scripts/app-smoke.mjs
  - scripts/core-integration.mjs
  - scripts/dev-env.sh
  - scripts/smoke.mjs
  - scripts/smoke.test.mjs
  - scripts/wrangler.mjs
  - src-tauri/Cargo.toml
  - src-tauri/api-url.txt
  - src-tauri/app-icon.svg
  - src-tauri/build.rs
  - src-tauri/capabilities/default.json
  - src-tauri/src/commands.rs
  - src-tauri/src/lib.rs
  - src-tauri/src/main.rs
  - src-tauri/tauri.conf.json
  - src/App.test.ts
  - src/App.vue
  - src/adapters/DataAdapter.ts
  - src/adapters/adapters.test.ts
  - src/adapters/desktop.test.ts
  - src/adapters/desktop.ts
  - src/adapters/index.ts
  - src/adapters/memory.ts
  - src/components/AppButton.vue
  - src/components/AppDialog.vue
  - src/components/AppHeader.vue
  - src/components/AuthCard.vue
  - src/components/EmptyState.vue
  - src/components/NoticeBanner.vue
  - src/components/PasswordField.vue
  - src/components/ResetDialog.test.ts
  - src/components/ResetDialog.vue
  - src/components/TextField.vue
  - src/components/form-components.test.ts
  - src/components/shell-components.test.ts
  - src/ist-date.test.ts
  - src/ist-date.ts
  - src/main.ts
  - src/messages.ts
  - src/router.ts
  - src/session.ts
  - src/styles/base.css
  - src/styles/print.css
  - src/styles/tokens.css
  - src/types/session.ts
  - src/views/HomeView.vue
  - src/views/LoginView.test.ts
  - src/views/LoginView.vue
  - src/views/SetupView.test.ts
  - src/views/SetupView.vue
  - src/views/StartupErrorView.vue
  - src/vite-env.d.ts
  - tsconfig.json
  - vite.config.ts
  - vitest.config.ts
  - worker/.dev.vars.example
  - worker/migrations/0001_initial.sql
  - worker/package.json
  - worker/src/auth.ts
  - worker/src/index.ts
  - worker/src/password.ts
  - worker/src/schema.ts
  - worker/src/sync.ts
  - worker/test/app.test.ts
  - worker/test/apply-migrations.ts
  - worker/test/auth.test.ts
  - worker/test/helpers.ts
  - worker/test/paging.test.ts
  - worker/test/schema.test.ts
  - worker/test/sync.test.ts
  - worker/tsconfig.json
  - worker/vitest.config.ts
  - worker/wrangler.jsonc
findings:
  critical: 0
  warning: 4
  info: 6
  total: 10
  necessity: 0
status: issues_found
---

# Phase 1: Code Review Report

**Reviewed:** 2026-12-28T08:39:00Z
**Depth:** standard
**Files Reviewed:** 95
**Status:** issues_found

## Summary

No blocker was found. Session locking, lockout counting, push/pull sequencing, the transactional page apply and the reset rename path held up when traced. Four warnings: a free-plan CPU risk on pull that real data has not tested, a setup error that blames the internet for local database faults, a login message that tells the user to wait when waiting is not needed, and script tests that no verify command runs.

This was a read-only review. No tests or builds were run and Cloudflare was not contacted.

The removed password minimum (accepted risk R-09) and the items in 01-UI-REVIEW.md are not repeated.

## Warnings

### WR-01: A 500-row pull is unproven against the 10 ms CPU limit, and setup cannot ask for less

**File:** `worker/src/schema.ts:8`, `crates/core/src/auth/service.rs:256`, `scripts/smoke.mjs:63`
**Issue:** The only CPU figures for a 500-row pull (7-8 ms of 10, 01-09-SUMMARY) come from rows whose only note is `<p>made-up</p>`. Real Complain, Treatment and Footnote text makes each page far larger to read and serialise. The page size is fixed in the Worker, the client has no `limit` parameter, and `download` restarts at 0 on every attempt. If a full page of real notes exceeds the limit, a replaced PC (D-04) fails with `download_failed` every time. The 30 s pull timeout has the same all-or-nothing effect on a slow link. Nothing is lost on the server, and production holds no records yet, so this is latent. It is not measured either way.

On writes: a push is one D1 batch, so a CPU kill leaves all its rows written or none. The push client (Phase 4) must keep rows `pending` until the server confirms them.

**Fix:** Lower the page size. The Rust client already follows `has_more`, so it needs no change; the expected page sizes in `worker/test/paging.test.ts` do.
```ts
export const PULL_MAX_ROWS = 100
```
Then measure on staging with notes of realistic length before visits accumulate.

### WR-02: A local database fault during setup is reported as a network failure

**File:** `crates/core/src/auth/service.rs:235-236`
**Issue:** `begin_setup` maps every error from `download` to `DownloadFailed`. `download` already maps pull errors to that (line 262), so the outer map only rewrites errors from `apply_page`: disk full, a locked file, a constraint violation. The user is told to check the internet connection and retry, which cannot fix it, and since nothing is logged the cause is lost.
**Fix:**
```rust
self.download(login.token.expose(), on_progress)?;
```

### WR-03: "Wait 15 minutes" is shown when the right password would open the app at once

**File:** `crates/core/src/auth/service.rs:330`, `src/messages.ts`
**Issue:** At the daily login, a mistyped password fails the local check and goes to the server. If the account is locked there (after ten typos, or by anyone on the public API, R-01), the screen says "Too many wrong attempts. Wait 15 minutes, then try again." The lock does not affect the local check, so retyping correctly works immediately. A doctor who believes the message waits with patients in front of them. The current test asserts this behaviour.
**Fix:** Report a lockout only when the server is the only way in, and update `a_wrong_password_reports_what_the_server_said`.
```rust
ServerError::LockedOut if account.password_invalidated => CoreError::LockedOut,
_ if account.password_invalidated => CoreError::PasswordChangedOffline,
_ => CoreError::WrongPasswordOffline,
```
The offline wording mentions the internet. A plain "Wrong password" code for the locked case would read better.

### WR-04: The script tests are not part of any verify command

**File:** `package.json:9-13`, `vitest.config.ts:6`
**Issue:** `npm test` includes only `src/**/*.test.ts`, and the worker suite runs only `worker/`. `scripts/account.test.mjs` and `scripts/smoke.test.mjs` never run under `npm run verify`. They guard the hash rule shared with the Worker and the check that keeps test rows out of production (T-01-20), so either can break while verify stays green.
**Fix:**
```json
"verify:web": "npm run build && node --test scripts/account.test.mjs scripts/smoke.test.mjs && npm test && npm --prefix worker run typecheck && npm --prefix worker test"
```

## Info

### IN-01: The account script does not pin the production environment

**File:** `scripts/account.mjs:15`
**Issue:** `docs/cloudflare-setup.md:70-75` uses `--env=""` for every live command; the script passes only `--remote`. A `CLOUDFLARE_ENV` variable left in the shell could redirect `--production` while the script still reports production. Wrangler's handling of that variable was not checked here.
**Fix:** `production: ['--env', '', '--remote']`

### IN-02: A leftover `ICMED_API_URL` silently changes the server built into the installer

**File:** `src-tauri/build.rs:13`
**Issue:** In a release build the variable overrides `api-url.txt`, and only `https://` is checked. An installer built with it set to staging would put patient records there.
**Fix:** Print `cargo:warning=server address: {url}` in release builds, or ignore the variable for release.

### IN-03: Scripts do nothing, with exit code 0, on Node older than 24.2

**File:** `scripts/account.mjs:128`, `scripts/smoke.mjs:158`
**Issue:** `import.meta.main` is undefined there, so `main()` is skipped. No `engines` field states the requirement. A password reset would appear to run.
**Fix:** Fail loudly when `import.meta.main === undefined`, and add `engines` to `package.json`.

### IN-04: The staging guard accepts any domain whose first label matches

**File:** `scripts/smoke.mjs:25`
**Issue:** `https://icmed-api-staging.anything.example` passes and receives the freshly seeded staging password.
**Fix:** Also require `target.hostname.endsWith('.workers.dev')`.

### IN-05: The records and their kept copies sit in the folder the uninstaller can delete

**File:** `src-tauri/src/lib.rs:35`
**Issue:** `clinic.db` and the `clinic-reset-*.db` copies are in the app's local data folder. `docs/windows-checklist.md:97` notes that uninstall offers to delete application data. Ticking it would remove unsynced records. Nothing writes visits in Phase 1.
**Fix:** Before visits can be written, move the database outside the identifier folder, or keep the planned backups elsewhere.

### IN-06: Values set or enabled but never used

**File:** `worker/src/auth.ts:10,112-113`, `crates/core/Cargo.toml:15`
**Issue:** `userId` and `clinicId` are set on the context and never read. The rusqlite `backup` feature has no caller. Both may be meant for later phases.
**Fix:** Remove them until a caller exists.

---

_Reviewed: 2026-12-28T08:39:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
