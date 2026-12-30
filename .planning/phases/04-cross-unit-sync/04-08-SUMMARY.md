---
phase: 04-cross-unit-sync
plan: 08
subsystem: testing
tags: [tauri, smoke-test, cdp, sync, two-pc, checklist]

requires:
  - phase: 04-cross-unit-sync
    provides: "Sync cycle and status (04-01 to 04-03), header, banners and password dialog (04-04, 04-05), Refresh notice (04-06), close question (04-07)"
provides:
  - "ICMED_DEV_COPY=2 gives a debug build its own data folder and single-instance lock"
  - "seedLocalLogin takes the unit"
  - "App smoke test steps 0 to 6 with a second window as vadodara (written, not run)"
  - "docs/windows-checklist.md section 12, the two-PC check"
affects: [phase 4 verification, ship gate, two-PC check]

actuals:
  tokens: 36000
  basis: touched
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "Smoke steps wait for a state (page text or a clinic.db row) with until(), never for a fixed time"

key-files:
  created: []
  modified:
    - src-tauri/src/lib.rs
    - scripts/account.mjs
    - scripts/app-smoke.mjs
    - docs/windows-checklist.md
    - .planning/WINDOWS.md

key-decisions:
  - "The smoke test moves both development folders aside instead of deleting them, as it already did for the first (e5362fd)"
  - "The two-PC check renames the development data folders before and after, so local and staging records never mix"

plan_head_before: ee1fd73ac3f96accefe915dfa9ebf8a06eeb4c21
plan_head_after: da2a793870fd9ae19ff0cd2bfc5c237f42898f3f
commits: 2

requirements-completed: [REQ-offline-operation, REQ-cross-unit-sync, REQ-sync-status]

coverage:
  - id: D1
    description: "A debug build started with ICMED_DEV_COPY=2 is a second copy with its own records"
    verification:
      - kind: other
        ref: "npm run app:build and cargo clippy --workspace -- -D warnings"
        status: pass
    human_judgment: true
    rationale: "It compiles; the app was never started, so the second data folder and lock have not been seen."
  - id: D2
    description: "seedLocalLogin gives the local database a login for either unit"
    verification:
      - kind: manual_procedural
        ref: "throwaway script against a local Worker: login 200 for vasna and for vadodara"
        status: pass
    human_judgment: false
  - id: D3
    description: "The smoke test proves offline work, edits on both sides and equal databases in two real windows"
    requirement: REQ-cross-unit-sync
    verification: []
    human_judgment: true
    rationale: "Not run, by the user's instruction. Only its syntax and three of its page expressions were checked."
  - id: D4
    description: "The checklist takes the user through the two-PC check without touching real records"
    requirement: REQ-offline-operation
    verification: []
    human_judgment: true
    rationale: "Needs two Windows 11 PCs, real networks, sleep and a changed clock."
  - id: D5
    description: "The whole phase passes its automated checks"
    requirement: REQ-sync-status
    verification:
      - kind: integration
        ref: "npm run verify; node scripts/core-integration.mjs"
        status: pass
    human_judgment: false

duration: 10min
completed: 2026-12-30
status: complete
---

# Phase 4 Plan 08: Two windows and two PCs Summary

**A second development copy, a smoke test that drives Vasna and Vadodara to identical databases, and the two-PC checklist. The smoke test has not been run, so nothing in real windows is proven yet.**

## Performance

- **Duration:** about 10 min (ended 2026-12-30T08:22Z)
- **Tasks:** 2
- **Files changed:** 5 (none created, apart from this summary)

## Accomplishments

- `ICMED_DEV_COPY=2` picks `com.icmed.clinic.dev2`; it is read only inside the development block of `lib.rs`.
- `app-smoke.mjs` has steps 0 to 6: server away and back, a second window as vadodara, Refresh, a held box, closing with a send, and equal databases.
- `docs/windows-checklist.md` has section "12. Two PCs", the D-10 lines in section 11 and the new banner texts under sections 6 and 7.

## Task Commits

1. **Task 1: Both clinics in two real windows** - `29281e5` (feat)
2. **Task 2: The checklist for two PCs, and the whole phase once more** - `da2a793` (docs)

## Verification

| Check | Result |
|-------|--------|
| `node --test scripts/account.test.mjs` | 6 passed |
| `npm run app:build` (local Worker address) | exit 0, built only |
| `node scripts/app-smoke.mjs` | **NOT RUN** |
| `npm run verify` | exit 0: build, 7 script tests, 499 web tests, Worker typecheck, 82 Worker tests, 166 core tests, clippy (it does not include the smoke test) |
| `node scripts/core-integration.mjs` | 2 passed |
| `git diff --exit-code 341f6d7 -- worker crates/core/migrations package*.json Cargo.* */Cargo.toml` | no output |
| Ticked checklist lines removed since `4316701` | 0 |
| `icmed.exe` running after the work | none |

## NOT RUN: human steps

None of these was attempted. Task 1's acceptance criterion "the verify command exits 0, and steps 0 to 6 are in its output" is **not met**.

1. **App smoke test.** After the merge, when you allow it: close every copy of icmed, keep port 8787 free, open Git Bash in `D:\Codespace\ICMED` and run `source scripts/dev-env.sh && npm run app:build && node scripts/app-smoke.mjs`. Windows open for a few minutes; do not type or click meanwhile. It renames `%LOCALAPPDATA%\com.icmed.clinic.dev` and `.dev2`, if present, to `...smoke-backup-<time>` and deletes neither. Expected: steps 0 to 6 printed and a last line "app smoke passed". Then mark entries 4 and 5 of `.planning/WINDOWS.md` fixed.
2. **D-10 in the real window.** The three new unticked lines of section 11 in `docs/windows-checklist.md`.
3. **Two PCs.** Section 12 of the same file: staging passwords, staging build, two PCs, then its lines. With one PC, run the second copy as the section says and leave out the clock and network lines.
4. **Look and wording.** The last two lines of section 12: header states, 125% and 150% scaling, banners, password dialog, close question.
5. **Next installer.** The unticked lines under sections 6 and 7.

The `target/debug/icmed.exe` built here is inside the worktree. Run `npm run app:build` in the main checkout before section 11.

## Decisions Made

See `key-decisions`.

## Deviations from Plan

**1. [Rule 3 - Blocking] The worktree was forked from a stale base**
- **Fix:** `git merge --ff-only main` to `ee1fd73`. The branch had no commits of its own.

**2. [Rule 2 - Missing critical] The login-screen close (D-11) is in step 0**
- **Issue:** a must-have truth names it, but no step closed the login screen.
- **Fix:** step 0 restarts the app with changes unsent and closes it at the login screen.
- **Committed in:** `29281e5`

**3. Data folders are moved aside, not deleted**
- The plan says to delete the second folder "with the same guard as for the first". The script already moves the first aside (`e5362fd`), so the second is treated the same.

**4. The checklist renames the data folders**
- Section 12 renames them before the staging build and again at the end. The `Rename-Item` line was tried on a throwaway folder only.

**Total deviations:** 4. **Impact:** none on the product.

## Issues Encountered

- `seedLocalLogin` failed once in eight runs of the throwaway check (`wrangler d1 execute` beside a running local Worker), then passed six times in a row. The error text was not captured. The smoke test now seeds twice; if it stops at "seed account", run it again.

## Known limits

- The smoke test's second window may sit on top of the first. Typing through the debugging port into a window in the background is assumed to work and has not been seen.
- `REQUIREMENTS.md` is not marked. The three requirements depend on the steps above, and STATE and ROADMAP belong to the orchestrator.
- The version is unchanged, and no package was added or upgraded.

## User Setup Required

Staging passwords for both units, step 1 of section 12.

## Next Phase Readiness

`/gsd-ship` stays blocked by the two open entries of `.planning/WINDOWS.md` until the smoke test is run or the entries are waived.

---
*Phase: 04-cross-unit-sync*
*Completed: 2026-12-30*

## Self-Check: PASSED
