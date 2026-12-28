---
phase: 01-foundation-and-unit-login
verified: 2026-12-28T08:45:00Z
status: human_needed
score: 18/21 must-haves verified
covered_files: [".gitattributes",".gitignore",".planning/phases/01-foundation-and-unit-login/01-01-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-01-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-02-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-02-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-03-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-03-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-04-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-04-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-05-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-05-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-06-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-06-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-07-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-07-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-08-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-08-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-09-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-09-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-10-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-10-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-11-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-11-SUMMARY.md","Cargo.lock","Cargo.toml","crates/core/Cargo.toml","crates/core/migrations/0001_initial.sql","crates/core/src/auth/credentials.rs","crates/core/src/auth/mod.rs","crates/core/src/auth/service.rs","crates/core/src/auth/service_tests.rs","crates/core/src/db.rs","crates/core/src/error.rs","crates/core/src/lib.rs","crates/core/src/model.rs","crates/core/src/server.rs","crates/core/src/session.rs","crates/core/src/sync.rs","crates/core/src/time.rs","crates/core/tests/worker_integration.rs","docs/cloudflare-setup.md","docs/windows-checklist.md","index.html","package-lock.json","package.json","scripts/account.mjs","scripts/account.test.mjs","scripts/app-smoke.mjs","scripts/core-integration.mjs","scripts/dev-env.sh","scripts/smoke.mjs","scripts/smoke.test.mjs","scripts/wrangler.mjs","src-tauri/Cargo.toml","src-tauri/api-url.txt","src-tauri/app-icon.svg","src-tauri/build.rs","src-tauri/capabilities/default.json","src-tauri/icons/128x128.png","src-tauri/icons/128x128@2x.png","src-tauri/icons/32x32.png","src-tauri/icons/icon.ico","src-tauri/src/commands.rs","src-tauri/src/lib.rs","src-tauri/src/main.rs","src-tauri/tauri.conf.json","src/App.test.ts","src/App.vue","src/adapters/DataAdapter.ts","src/adapters/adapters.test.ts","src/adapters/desktop.test.ts","src/adapters/desktop.ts","src/adapters/index.ts","src/adapters/memory.ts","src/components/AppButton.vue","src/components/AppDialog.vue","src/components/AppHeader.vue","src/components/AuthCard.vue","src/components/EmptyState.vue","src/components/NoticeBanner.vue","src/components/PasswordField.vue","src/components/ResetDialog.test.ts","src/components/ResetDialog.vue","src/components/TextField.vue","src/components/form-components.test.ts","src/components/shell-components.test.ts","src/ist-date.test.ts","src/ist-date.ts","src/main.ts","src/messages.ts","src/router.ts","src/session.ts","src/styles/base.css","src/styles/print.css","src/styles/tokens.css","src/types/session.ts","src/views/HomeView.vue","src/views/LoginView.test.ts","src/views/LoginView.vue","src/views/SetupView.test.ts","src/views/SetupView.vue","src/views/StartupErrorView.vue","src/vite-env.d.ts","tsconfig.json","vite.config.ts","vitest.config.ts","worker/.dev.vars.example","worker/migrations/0001_initial.sql","worker/package-lock.json","worker/package.json","worker/src/auth.ts","worker/src/index.ts","worker/src/password.ts","worker/src/schema.ts","worker/src/sync.ts","worker/test/app.test.ts","worker/test/apply-migrations.ts","worker/test/auth.test.ts","worker/test/helpers.ts","worker/test/paging.test.ts","worker/test/schema.test.ts","worker/test/sync.test.ts","worker/tsconfig.json","worker/vitest.config.ts","worker/worker-configuration.d.ts","worker/wrangler.jsonc"]
covered_digest: "v5:sha256:2a6abad49138644e4c03eaceb12097c46af227778f7cf8d28f149f931a243224"
behavior_unverified: 0
overrides_applied: 0
deferred:
  - truth: "Every new visit gets the logged-in unit's clinic_id with no manual selection (REQ-unit-login, 4th bullet). Phase 1 has the mechanism (ClinicCore::new_row_meta, tested) but nothing creates visits yet."
    addressed_in: "Phase 3"
    evidence: "Phase 3 success criterion 1: 'Clicking New Visit creates a visit with the date and unit filled in'"
human_verification:
  - test: "On Windows 11, do steps 2-4 of docs/windows-checklist.md: install, open, set up online as one unit, print the recovery code, and look in %LOCALAPPDATA%\\com.icmed.clinic while the app is open"
    expected: "Installs without admin rights; setup refuses a wrong password and then finishes; the code prints on one page; clinic.db and clinic.db-wal are in the folder"
    why_human: "Installer prompts, printing and the installed app's folder need a person at the PC"
  - test: "Do steps 5-6: with internet off, open the app and try a wrong password, the right one, then the recovery code"
    expected: "Wrong password refused; the right one opens Home with the unit in the header; login is asked at every opening; the recovery code opens the app with its notice, and the password still works afterwards"
    why_human: "Real network loss and app restarts with the installed app"
  - test: "Do step 7: reset one unit's password with the account script, then open the app twice with internet on"
    expected: "The first opening accepts the old password and shows the \"password has changed\" notice; the next accepts only the new one. The notice also shows that the app reached the server in the background"
    why_human: "Needs the live server, and only the user may type the passwords"
  - test: "Do steps 8-10: open the app twice, try 125% and 150% scaling, reset the PC and set up again, then uninstall and reinstall"
    expected: "The second copy focuses the first window; nothing is cut off; the old records file stays as clinic-reset-*; after reinstalling, the PC is still set up"
    why_human: "Windows shell, scaling and uninstaller behaviour"
  - test: "Set up once as vasna and once as vadodara against production (second PC, or Reset this PC in between)"
    expected: "Both logins work and the header names the right unit"
    why_human: "The two production accounts were not checked here: it needs the unit passwords or the Cloudflare credentials. The checklist only asks for one unit"
  - test: "In the project folder, run `npm run dev` and open http://localhost:1420 in Microsoft Edge on this PC. Go through setup, login, recovery and reset. The preview password is `preview-only`. Stop it with Ctrl+C afterwards."
    expected: "Screens match the UI contract: white cards, teal button, clear text, visible focus ring, no sideways scrolling at 125% and 150% zoom"
    why_human: "Visual quality cannot be judged by a test"
  - test: "Decide on the free-plan CPU margin: accept the recorded staging run (push 25 rows at 10 of 10 ms, pull 500 made-up rows at 7-8 ms), or lower PULL_MAX_ROWS (WR-01) and measure with realistic note lengths before Phase 3 data accumulates"
    expected: "A recorded decision"
    why_human: "The deployed run was not repeated here (it writes to Cloudflare), and the margin is a risk choice"
---

# Phase 1: Foundation and Unit Login Verification Report

**Phase Goal:** The doctor can open the app on Windows 11 and log in as Vasna or Vadodara, online or offline, on top of the complete schema and sync API
**Verified:** 2026-12-28T08:45:00Z at commit `c751678`
**Status:** human_needed
**Re-verification:** No, initial verification

No code gap was found. What is left needs a person: the installed app, the live accounts, visual checks and one risk decision.

## Goal Achievement

### Observable Truths

| #  | Truth | Status | Evidence |
|----|-------|--------|----------|
| 1  | SC1: the app installs and opens on Windows 11 and creates its SQLite file in WAL mode | ? UNCERTAIN | Open and WAL verified with a debug build in a real window (`app-smoke.mjs` passed on this Windows 11 PC). The installer was not run; its SHA-256 matches the checklist. |
| 2  | SC2: after online setup, offline login works, a wrong password is refused, login is asked at each opening | VERIFIED | `app-smoke.mjs`: setup, app and Worker stopped, reopened, wrong password refused, right one opens Home. Debug build and local Worker, "offline" meaning the Worker is stopped. |
| 3  | SC3: the app shows the unit, and online login obtains a signed token | VERIFIED | Header "Vasna Unit" in the real window; `commands.rs` calls `fetch_token` after password login; `the_token_is_fetched_once_and_kept...` and Worker auth tests pass; `core-integration.mjs` passed. |
| 4  | SC4: push and pull in seq order with a token; refused without | VERIFIED | Worker tests (82 passed); `smoke.mjs --local`; production `GET /sync/pull` without a token returned 401. |
| 5  | SC5: more than 500 rows, including rows pushed together, come back exactly once | VERIFIED | `paging.test.ts` (1,200 rows with one `updated_at`, 500/501 edges, push between pages); local smoke found 1200 of 1200. |
| 6  | Full schema in local SQLite and D1, sequence number and indexes, no blood_group or allergies | VERIFIED | Both `0001_initial.sql` files read; schema tests pass. |
| 7  | Missing, bad, expired or revoked tokens get 401 | VERIFIED | `requireToken` checks signature, expiry, `token_version`, `deleted_at`; auth tests pass. |
| 8  | Accounts come only from the developer script; no sign-up route; passwords never in arguments or repo | VERIFIED | Only `/auth/login` under `/auth` (tested); `account.test.mjs` passes. |
| 9  | Newest edit wins; seq assigned in the write's transaction; `users` not reachable through sync | VERIFIED | `sync.ts` `db.batch`; `TABLES` excludes `users`; sync tests pass. |
| 10 | A pulled page and its cursor are saved together or not at all; child before parent is stored | VERIFIED | `sync.rs` `apply_page`; rollback and ordering tests pass. |
| 11 | PC stores Argon2id hashes only; the recovery code opens one session and changes nothing | VERIFIED | `credentials.rs`, `service.rs`; Rust tests (55 passed). |
| 12 | A new cloud password works at the next online login, and the old one then stops | VERIFIED | `a_new_cloud_password_replaces_the_old_one`, `a_password_the_server_refuses_stops_working_at_the_next_start`. |
| 13 | Setup downloads all records; reset needs a secret and RESET and keeps the old file | VERIFIED | `begin_setup`/`download`/`reset_pc` and their tests. |
| 14 | Session is in memory only; new rows take the unit from the session | VERIFIED | `Session` struct; `new_row_meta`; test passes. No production caller until Phase 3. |
| 15 | Vue reaches data only through `DataAdapter`; only `desktop.ts` imports Tauri | VERIFIED | Grep and `adapters.test.ts`. |
| 16 | Setup, Login, Home, Reset screens follow the session; teal unit header | VERIFIED | `App.vue` routing by session kind; 81 UI tests pass. Looks and printing need a person. |
| 17 | A second start does not open a second copy | VERIFIED | `app-smoke.mjs`: second process exits, first keeps running. Window focus needs a person. |
| 18 | Release build carries the production address; dev builds never do | VERIFIED | `build.rs` asserts https; `target/release/icmed.exe` holds the production URL and not the dev one, debug exe the reverse. |
| 19 | Production Worker is live over HTTPS and refuses requests without a token | VERIFIED | Unauthenticated GET returned `{"error":"unauthorized"}` 401. Remote migration state not re-read. |
| 20 | Vasna and Vadodara accounts exist in the cloud | ? UNCERTAIN | Only the 01-09 SUMMARY says so; not checkable without credentials or passwords. |
| 21 | Deployed staging passes login, 1,200-row push and pull within the CPU limit | ? UNCERTAIN | Recorded run only, not repeated (it writes). Highest captured push equals the 10 ms limit; `wrangler tail` dropped events. |

**Score:** 18/21 truths verified (0 present, behavior-unverified)

### Deferred Items

| # | Item | Addressed In | Evidence |
|---|------|-------------|----------|
| 1 | New visits get the unit's `clinic_id` automatically (no visit creation yet) | Phase 3 | Success criterion 1: "creates a visit with the date and unit filled in" |

### Required Artifacts and Key Links

`verify.artifacts` and `verify.key-links` exit 0 for all 11 plans. The main paths were also read by hand.

| From | To | Via | Status |
|------|----|-----|--------|
| `src/adapters/desktop.ts` | `src-tauri/src/commands.rs` | invoke names and arguments | WIRED |
| `src-tauri/src/lib.rs` | `ClinicCore` on `clinic.db` | managed state | WIRED |
| `service.rs` | `server.rs`, then Worker `/auth/login`, `/sync/pull` | HTTP | WIRED (integration passed) |
| `worker/src/index.ts` | `requireToken`, `syncRoutes` | mounted on `/sync` | WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Status |
|----------|------|--------|--------|
| `AppHeader` / `LoginView` | unit name | server `clinic_id` stored in `app_meta`, returned by `get_session` | FLOWING |
| `SetupView` | records count, recovery code | `begin_setup` progress and result | FLOWING |
| `HomeView` visit list | fixed empty state | intended for Phase 1 (D-13) | not dynamic yet |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| UI tests, type check | `npm test`, `npm run typecheck` | 81 passed | PASS |
| Worker tests, type check | `npm --prefix worker test` | 82 passed | PASS |
| Script tests | `node --test scripts/*.test.mjs` | 7 passed | PASS |
| Rust tests, clippy | `cargo test --workspace`, `cargo clippy` | 55 passed, 1 ignored (run below), clean | PASS |
| Rust setup against a local Worker | `node scripts/core-integration.mjs` | 1 passed | PASS |
| Real window flow | `npm run app:build && node scripts/app-smoke.mjs` | passed | PASS |
| 1,200 rows through a running local Worker | `node scripts/smoke.mjs --local` | 1200 of 1200 | PASS |

### Probe Execution

No `probe-*.sh` files are declared or present.

### Requirements Coverage

All three IDs named by the plans are the three REQUIREMENTS.md maps to Phase 1. None is orphaned.

| Requirement | Source Plans | Status | Evidence |
|-------------|--------------|--------|----------|
| REQ-project-scaffold | 01, 03, 04, 08, 10, 11 | NEEDS HUMAN | Code and dev build verified; installed app not run |
| REQ-schema-and-sync-api | 02, 03, 05, 06, 09 | SATISFIED | Truths 4-10; deployed CPU margin is truth 21 |
| REQ-unit-login | 02, 03, 04, 06, 07, 08, 09, 10 | NEEDS HUMAN | Verified locally; installed app and live accounts pending; visit tagging completes in Phase 3 |

### Test Quality Audit

One ignored test (`worker_integration.rs`), run through `core-integration.mjs`, passed. No circular fixtures seen. `commands.rs` and `lib.rs` (startup failure, token retry loop) have no unit tests.

### Decision Coverage

All trackable CONTEXT.md decisions are honored by shipped artifacts (21/21).

### Anti-Patterns Found

No TBD, FIXME, XXX, TODO or skipped-test markers in code. Review warnings, weighed against the goal:

| Finding | Severity | Impact on Phase 1 goal |
|---------|----------|------------------------|
| WR-01: 500-row pull unproven with real notes against 10 ms CPU | Warning | None today (production holds no records). Could later stop a replaced PC from completing setup. Settle before real visits accumulate. |
| WR-02: local database fault in setup reported as a network fault (`service.rs:235`) | Warning | Misleading message on a failure path only |
| WR-03: "Wait 15 minutes" shown when the right password would open at once (`service.rs:330`) | Warning | Login works; the message can delay the doctor |
| WR-04: script tests not in `npm run verify` | Warning | They pass when run |
| UI review 1: "Show" stays on after a failed attempt (`PasswordField.vue`) | Warning | Next password typed in clear text |

The removed password minimum is the accepted risk R-09 and is not counted.

### Human Verification Required

The seven items are listed in the frontmatter. The installer is `C:\Users\Yash Shah\Downloads\icmed_0.1.0_x64-setup.exe`. It talks to production, and 10 wrong passwords lock a unit for 15 minutes.

### Gaps Summary

None. Phase 1 waits on the human checks above.

---

_Verified: 2026-12-28T08:45:00Z_
_Verifier: Claude (gsd-verifier)_
