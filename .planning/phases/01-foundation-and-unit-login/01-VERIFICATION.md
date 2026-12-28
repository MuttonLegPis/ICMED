---
phase: 01-foundation-and-unit-login
verified: 2026-12-28T09:11:42Z
status: human_needed
score: 19/21 must-haves verified
covered_files: [".gitattributes",".gitignore",".planning/phases/01-foundation-and-unit-login/01-01-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-01-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-02-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-02-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-03-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-03-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-04-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-04-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-05-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-05-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-06-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-06-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-07-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-07-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-08-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-08-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-09-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-09-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-10-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-10-SUMMARY.md",".planning/phases/01-foundation-and-unit-login/01-11-PLAN.md",".planning/phases/01-foundation-and-unit-login/01-11-SUMMARY.md","Cargo.lock","Cargo.toml","crates/core/Cargo.toml","crates/core/migrations/0001_initial.sql","crates/core/src/auth/credentials.rs","crates/core/src/auth/mod.rs","crates/core/src/auth/service.rs","crates/core/src/auth/service_tests.rs","crates/core/src/db.rs","crates/core/src/error.rs","crates/core/src/lib.rs","crates/core/src/model.rs","crates/core/src/server.rs","crates/core/src/session.rs","crates/core/src/sync.rs","crates/core/src/time.rs","crates/core/tests/worker_integration.rs","docs/cloudflare-setup.md","docs/windows-checklist.md","index.html","package-lock.json","package.json","scripts/account.mjs","scripts/account.test.mjs","scripts/app-smoke.mjs","scripts/core-integration.mjs","scripts/dev-env.sh","scripts/smoke.mjs","scripts/smoke.test.mjs","scripts/wrangler.mjs","src-tauri/Cargo.toml","src-tauri/api-url.txt","src-tauri/app-icon.svg","src-tauri/build.rs","src-tauri/capabilities/default.json","src-tauri/icons/128x128.png","src-tauri/icons/128x128@2x.png","src-tauri/icons/32x32.png","src-tauri/icons/icon.ico","src-tauri/src/commands.rs","src-tauri/src/lib.rs","src-tauri/src/main.rs","src-tauri/tauri.conf.json","src/App.test.ts","src/App.vue","src/adapters/DataAdapter.ts","src/adapters/adapters.test.ts","src/adapters/desktop.test.ts","src/adapters/desktop.ts","src/adapters/index.ts","src/adapters/memory.ts","src/components/AppButton.vue","src/components/AppDialog.vue","src/components/AppHeader.vue","src/components/AuthCard.vue","src/components/EmptyState.vue","src/components/NoticeBanner.vue","src/components/PasswordField.vue","src/components/ResetDialog.test.ts","src/components/ResetDialog.vue","src/components/TextField.vue","src/components/form-components.test.ts","src/components/shell-components.test.ts","src/ist-date.test.ts","src/ist-date.ts","src/main.ts","src/messages.ts","src/router.ts","src/session.ts","src/styles/base.css","src/styles/print.css","src/styles/tokens.css","src/types/session.ts","src/views/HomeView.vue","src/views/LoginView.test.ts","src/views/LoginView.vue","src/views/SetupView.test.ts","src/views/SetupView.vue","src/views/StartupErrorView.vue","src/vite-env.d.ts","tsconfig.json","vite.config.ts","vitest.config.ts","worker/.dev.vars.example","worker/migrations/0001_initial.sql","worker/package-lock.json","worker/package.json","worker/src/auth.ts","worker/src/index.ts","worker/src/password.ts","worker/src/schema.ts","worker/src/sync.ts","worker/test/app.test.ts","worker/test/apply-migrations.ts","worker/test/auth.test.ts","worker/test/helpers.ts","worker/test/paging.test.ts","worker/test/schema.test.ts","worker/test/sync.test.ts","worker/tsconfig.json","worker/vitest.config.ts","worker/worker-configuration.d.ts","worker/wrangler.jsonc"]
covered_digest: "v5:sha256:348898693c1ecc7a2d40470ed761fb62f6209658147e6f3562db90a63c8ae152"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: human_needed
  previous_score: 18/21
  gaps_closed:
    - "Truth 21: deployed CPU margin (user decision recorded in 01-UAT.md test 7)"
  gaps_remaining: []
  regressions: []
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
---

# Phase 1: Foundation and Unit Login Verification Report

**Phase Goal:** The doctor can open the app on Windows 11 and log in as Vasna or Vadodara, online or offline, on top of the complete schema and sync API
**Verified:** 2026-12-28T09:11:42Z at commit `41f93c8`
**Status:** human_needed
**Re-verification:** Yes, after the review fixes (`6bf30bc`). The earlier report had no gaps, so all must-haves were checked, with attention on `git diff 8ae3915 HEAD`.

No code gap was found. What is left needs a person: the installed app, the live accounts and the visual check.

## Goal Achievement

### Observable Truths

| #  | Truth | Status | Evidence |
|----|-------|--------|----------|
| 1  | SC1: the app installs and opens on Windows 11 and creates its SQLite file in WAL mode | ? UNCERTAIN | `app-smoke.mjs` passed here with a debug build in a real window, including WAL. The rebuilt installer was not run; its SHA-256 matches the checklist. |
| 2  | SC2: after online setup, offline login works, a wrong password is refused, login is asked at each opening | VERIFIED | `app-smoke.mjs` passed. "Offline" means the local Worker is stopped. |
| 3  | SC3: the app shows the unit, and online login obtains a signed token | VERIFIED | Unit header checked by the app tests; token fetch and Worker auth tests pass; `core-integration.mjs` passed. |
| 4  | SC4: push and pull in seq order with a token; refused without | VERIFIED | Worker tests (82); `smoke.mjs --local`; production `GET /sync/pull` without a token returned 401. |
| 5  | SC5: more than 500 rows, including rows pushed together, come back exactly once | VERIFIED | Pages are now 100 rows. `paging.test.ts` (1,200 rows, 100/101 edges); local smoke found 1200 of 1200 in 12 pages with about 2.4 KB of notes per visit. |
| 6  | Full schema in local SQLite and D1, sequence number and indexes, no blood_group or allergies | VERIFIED | Schema unchanged since the earlier check; schema tests pass. |
| 7  | Missing, bad, expired or revoked tokens get 401 | VERIFIED | `requireToken` read; auth tests pass. |
| 8  | Accounts come only from the developer script; no sign-up route; passwords never in arguments or repo | VERIFIED | `account.mjs` read; script tests pass and are now part of `npm run verify`. |
| 9  | Newest edit wins; seq assigned in the write's transaction; `users` not reachable through sync | VERIFIED | `sync.ts` unchanged; sync tests pass. |
| 10 | A pulled page and its cursor are saved together or not at all; child before parent is stored | VERIFIED | `sync.rs` unchanged; Rust tests pass. |
| 11 | PC stores Argon2id hashes only; the recovery code opens one session and changes nothing | VERIFIED | `service.rs` read; Rust tests (56 passed). |
| 12 | A new cloud password works at the next online login, and the old one then stops | VERIFIED | `a_new_cloud_password_replaces_the_old_one` passes. |
| 13 | Setup downloads all records; reset needs a secret and RESET and keeps the old file | VERIFIED | `download` and `reset_pc` tests pass. A local database fault now returns `database`, shown as the app-fault message, not as a network fault. |
| 14 | Session is in memory only; new rows take the unit from the session | VERIFIED | `Session`, `new_row_meta`, test passes. No production caller until Phase 3. |
| 15 | Vue reaches data only through `DataAdapter`; only `desktop.ts` imports Tauri | VERIFIED | `adapters.test.ts` passes. Unknown Rust codes such as `database` map to `internal` (`desktop.ts`). |
| 16 | Setup, Login, Home, Reset screens follow the session; teal unit header | VERIFIED | 82 UI tests pass. Looks and printing need a person. |
| 17 | A second start does not open a second copy | VERIFIED | `app-smoke.mjs`. Window focus needs a person. |
| 18 | Release build carries the production address; dev builds never do | VERIFIED | `target/release/icmed.exe`, built after `6bf30bc`, holds the production URL; `build.rs` unchanged. |
| 19 | Production Worker is live over HTTPS and refuses requests without a token | VERIFIED | Unauthenticated GET returned 401. Which page size production runs was not checked (needs a token). |
| 20 | Vasna and Vadodara accounts exist in the cloud | ? UNCERTAIN | Not checkable without credentials or passwords (human item 5). |
| 21 | Deployed staging passes login, 1,200-row push and pull within the CPU limit | VERIFIED | Not repeated here (it writes to Cloudflare). Rests on the recorded run and the user's decision in 01-UAT.md test 7: push 7 ms, 100-row pull 6 ms, login 9 ms, limit 10. |

**Score:** 19/21 truths verified (0 present, behavior-unverified)

### Intentional Changes Since the Last Report

| Change | Effect on must-haves |
|--------|----------------------|
| Pull page 500 to 100 rows | Within "at most 500" (REQ-schema-and-sync-api). The client follows `has_more`, so it needs no change. |
| Server lockout at daily login reads "Wrong password" while the local password still works | Differs from the earlier UI-SPEC expectation; recorded in STATE.md. `locked_out` is kept for setup and for a PC whose password was invalidated. |
| Password minimum removed | Accepted risk R-09, not counted. |

### Deferred Items

| # | Item | Addressed In | Evidence |
|---|------|-------------|----------|
| 1 | New visits get the unit's `clinic_id` automatically (no visit creation yet) | Phase 3 | Success criterion 1: "creates a visit with the date and unit filled in" |

### Required Artifacts and Key Links

`verify.artifacts` and `verify.key-links` exit 0 for all 11 plans.

| From | To | Via | Status |
|------|----|-----|--------|
| `src/adapters/desktop.ts` | `src-tauri/src/commands.rs` | invoke names and arguments | WIRED |
| `src-tauri/src/lib.rs` | `ClinicCore` on `clinic.db` | managed state | WIRED |
| `service.rs` | Worker `/auth/login`, `/sync/pull` | HTTP | WIRED (integration passed) |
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
| Build, script tests, UI tests, Worker types and tests | `npm run verify:web` part of `npm run verify` | 7 script, 82 UI, 82 Worker | PASS |
| Rust tests and clippy | `cargo test --workspace`, `cargo clippy --workspace -- -D warnings` | 56 passed, 1 ignored (run below), clean | PASS |
| Rust setup against a local Worker | `node scripts/core-integration.mjs` | 1 passed | PASS |
| Real window flow | `npm run app:build`, `node scripts/app-smoke.mjs` | passed | PASS |
| 1,200 rows through a running local Worker | `node scripts/smoke.mjs --local` | 1200 of 1200 | PASS |

The first `npm run verify` call here stopped at the Rust step only because `cargo` was not on this shell's PATH. The Rust commands then passed after `source scripts/dev-env.sh`.

### Probe Execution

No `probe-*.sh` files are declared or present.

### Requirements Coverage

The three IDs named by the plans are the three REQUIREMENTS.md maps to Phase 1. None is orphaned.

| Requirement | Source Plans | Status | Evidence |
|-------------|--------------|--------|----------|
| REQ-project-scaffold | 01, 03, 04, 08, 10, 11 | NEEDS HUMAN | Code and dev build verified; installed app not run |
| REQ-schema-and-sync-api | 02, 03, 05, 06, 09 | SATISFIED | Truths 4-10 and 21 |
| REQ-unit-login | 02, 03, 04, 06, 07, 08, 09, 10 | NEEDS HUMAN | Verified locally; installed app and live accounts pending; visit tagging completes in Phase 3 |

### Test Quality Audit

One ignored test (`worker_integration.rs`), run through `core-integration.mjs`, passed. No circular fixtures seen. Untested paths, none of them a must-have:

- A lockout at daily login on a PC whose password was invalidated (still `locked_out`, `service.rs`).
- Focus moving to the heading in `SetupView` and `HomeView`.
- `commands.rs` and `lib.rs` (startup failure, token retry loop).

### Decision Coverage

All trackable CONTEXT.md decisions are honored by shipped artifacts (21/21).

### Anti-Patterns Found

No TBD, FIXME, XXX or TODO markers in code. The four review warnings and the "Show stays on" UI finding are fixed in `6bf30bc`; review items IN-01 to IN-06 stay open as information.

| Finding | Severity | Impact |
|---------|----------|--------|
| If a password is reset and the unit is then locked by 10 wrong tries before this PC has noticed the reset, the correct new password reads "Wrong password" for 15 minutes with no hint to wait (`service.rs`, lockout branch) | Info | Narrow case; it works once the lock ends |

### Human Verification Required

Six items, listed in the frontmatter; they match 01-UAT.md tests 1-6. Test 7 (CPU margin) is recorded as passed. The installer is `C:\Users\Yash Shah\Downloads\icmed_0.1.0_x64-setup.exe`. It talks to production, and 10 wrong passwords lock a unit for 15 minutes.

### Gaps Summary

None. Phase 1 waits on the human checks above.

---

_Verified: 2026-12-28T09:11:42Z_
_Verifier: Claude (gsd-verifier)_
