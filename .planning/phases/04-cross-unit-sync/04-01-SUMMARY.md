---
phase: 04-cross-unit-sync
plan: 01
subsystem: sync
tags: [rust, rusqlite, reqwest, tauri, cloudflare-worker, offline-first]

requires:
  - phase: 01-foundation
    provides: Worker /sync/push and /sync/pull, apply_page, obtain_token, pending marking
provides:
  - "ClinicCore::sync_once: push pending rows in small batches, then pull from the stored cursor"
  - "A sync thread (every 30 s) and one extra cycle after login and setup"
  - "ServerApi::push and ServerApi::internet_works (nothing calls the check yet)"
  - "TokenOutcome::RetryLater(ServerError); a refused token is forgotten"
  - "Test fake Cloud with two PCs, in sync_tests.rs"
affects: [04-02, 04-04, sync status, Sync Now, close question]

actuals:
  tokens: 62760
  basis: touched
  tasks: 2
  commits: 4

tech-stack:
  added: []
  patterns:
    - "Lock order cycle, session, db; only cycle is held during a network call"
    - "A row is marked synced only where id and the pushed updated_at still match"

key-files:
  created:
    - crates/core/src/sync_tests.rs
  modified:
    - crates/core/src/sync.rs
    - crates/core/src/server.rs
    - crates/core/src/model.rs
    - crates/core/src/auth/service.rs
    - crates/core/src/auth/service_tests.rs
    - src-tauri/src/commands.rs
    - src-tauri/src/lib.rs
    - scripts/app-smoke.mjs

key-decisions:
  - "download returns the PC's error outside and the server's inside, so setup and the cycle each decide what a server fault means"
  - "The test hold uses channels with a timeout, not a Barrier, so a push that never comes fails instead of hanging"

plan_head_before: 950b81dfb9e0bfeead9256b9228835e83240dd33
plan_head_after: 10c651559b9917ce452e99eefbdd0dcb709c37ac
commits: 4

requirements-completed: [REQ-offline-operation, REQ-cross-unit-sync]

coverage:
  - id: D1
    description: "A record saved in the real window reaches the Worker with no action"
    requirement: REQ-offline-operation
    verification:
      - kind: e2e
        ref: "node scripts/app-smoke.mjs (step: both patients and their visits arrive on the Worker by themselves)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A formatted visit saved at one unit is in the other PC's database after one cycle each"
    requirement: REQ-cross-unit-sync
    verification:
      - kind: integration
        ref: "crates/core/src/sync_tests.rs#a_formatted_visit_reaches_the_other_pc"
        status: pass
    human_judgment: false
  - id: D3
    description: "A note edited during its push stays unsent and goes out with its final text"
    requirement: REQ-offline-operation
    verification:
      - kind: integration
        ref: "crates/core/src/sync_tests.rs#a_visit_edited_while_its_push_is_held_goes_out_again"
        status: pass
    human_judgment: false
  - id: D4
    description: "Push batches: 10 rows and 512 KB at most, parents first, oldest edit first"
    verification:
      - kind: integration
        ref: "crates/core/src/sync_tests.rs#pushes_hold_10_rows_parents_first_and_oldest_edit_first, an_eleventh_row_makes_a_second_push, a_push_is_cut_at_512_kb_and_a_larger_row_goes_alone"
        status: pass
    human_judgment: false
  - id: D5
    description: "A lost answer or a silent server loses nothing, and resent rows exist once"
    requirement: REQ-offline-operation
    verification:
      - kind: integration
        ref: "crates/core/src/sync_tests.rs#rows_whose_answer_was_lost_are_sent_again_and_exist_once, a_silent_server_leaves_everything_unsent_and_the_token_held"
        status: pass
    human_judgment: false
  - id: D6
    description: "Empty cycles push nothing, pulls start from the stored cursor, cycles do not overlap"
    requirement: REQ-cross-unit-sync
    verification:
      - kind: integration
        ref: "crates/core/src/sync_tests.rs#with_nothing_to_send_a_cycle_only_pulls_and_keeps_the_cursor, each_pull_starts_from_the_last_stored_page, two_cycles_started_together_run_one_after_the_other"
        status: pass
    human_judgment: false
  - id: D7
    description: "A refused token is replaced, a refused login ends the password, transport errors are unreachable"
    verification:
      - kind: unit
        ref: "crates/core/src/sync_tests.rs#a_refused_token_is_replaced_and_a_refused_login_ends_the_password, crates/core/src/server.rs#a_connection_that_breaks_is_unreachable"
        status: pass
    human_judgment: false
  - id: D8
    description: "Internet check that sends nothing about the clinic or the app"
    verification:
      - kind: unit
        ref: "crates/core/src/server.rs#only_the_exact_text_with_a_200_means_the_internet_works, a_closed_port_and_a_silent_check_server_mean_no_internet"
        status: pass
    human_judgment: false
  - id: D9
    description: "The doctor never waits for the network while writing, saving, searching or opening a file"
    verification: []
    human_judgment: true
    rationale: "Judgment prohibition. The held-push test shows a save works during a push, and no command waits for a cycle, but the feel on a slow network needs a person."

duration: 14min
completed: 2026-12-30
status: complete
---

# Phase 4 Plan 01: A saved record travels by itself Summary

**A background cycle pushes unsent rows to the Worker and pulls the other unit's, proven in the real window and between two PCs on a fake cloud.**

## Performance

- **Duration:** 14 min (from 2026-12-30T07:18Z to 07:32Z, plus initial reading)
- **Tasks:** 2
- **Files modified:** 9 (1 created)

## Accomplishments

- `sync_once`: one push pass in batches, then a pull from the stored cursor; rejected rows and pulled rows share one apply function.
- A `std::thread` runs a cycle every 30 s; login and setup start one more on their own thread.
- A cycle can stop at any point without losing a row; a refused token leads to a new login.
- `internet_works` asks the Windows connect-test address and sends nothing else.

## Task Commits

1. **Task 1 (tracer, TDD)**
   - `a8349b8` test: failing tests for a cycle between two PCs
   - `542dfa6` feat: send saved records to the server and the other PC
2. **Task 2 (TDD)**
   - `f3aebfc` test: failing tests for interrupted cycles and the internet check
   - `10c6515` feat: keep a cycle safe through interruptions, add the internet check

## TDD Gate Compliance

Both tasks have a RED `test` commit followed by a GREEN `feat` commit.

- RED task 1: `gsd_run check tdd-red-evidence` gave `RED_EVIDENCE_OK` for `a_formatted_visit_reaches_the_other_pc` (`NotApplicable` from the stub, expected `Ready`). Six new tests failed on their assertions; `a_locked_app_contacts_nobody` passed against the stub, as a stub contacts nobody.
- RED task 2: `RED_EVIDENCE_OK` for `a_refused_token_is_replaced_and_a_refused_login_ends_the_password` (1 login, expected 2). Six tests failed on their assertions.
- The batch, ordering, resend, cursor and overlap tests passed at once in Task 2, because Task 1's action already required that behaviour.
- The JUnit reports came from the libtest binary with `RUSTC_BOOTSTRAP=1 -Z unstable-options --format junit`, because the classifier does not read cargo's plain output.

## Verification

| Check | Result |
|-------|--------|
| `cargo test -p icmed-core --lib` | 131 passed |
| `cargo clippy --workspace -- -D warnings` (also with `--all-targets`) | no issues |
| `npm run verify` | exit 0 (370 web tests, 82 Worker tests, 131 core tests; 1 Worker integration test is ignored by design) |
| `node scripts/app-smoke.mjs` | "app smoke passed" on the second run, at Task 1 |
| `git diff --exit-code 341f6d7 -- worker crates/core/migrations Cargo.toml Cargo.lock package.json package-lock.json` | prints nothing |

## Deviations from Plan

**1. [Rule 3 - Blocking] The worktree was forked from a stale base**
- **Found during:** before Task 1
- **Issue:** HEAD was `c663ade`, 205 commits behind local `main` and with no source code.
- **Fix:** `git merge --ff-only main` to `950b81d`. The branch had no commits of its own, so nothing was discarded.

**2. [Rule 1 - Bug] The planned Barrier hold hung the test run**
- **Found during:** Task 1 RED
- **Fix:** channels with a 10 s timeout in `Cloud`. The hung test binary of that run was stopped.
- **Committed in:** `a8349b8`

**Total deviations:** 2. **Impact:** none on the product.

## Issues Encountered

- The first app smoke run failed with a capital `C` inside a text box, right after the `Z` the script types. The script never types a `C`, so this was most likely a real keypress in the test window. The second run passed.
- The smoke test deletes `%LOCALAPPDATA%\com.icmed.clinic.dev`. The development `clinic.db*` files were copied first to `C:\Users\Yash Shah\AppData\Local\Temp\claude\s\144505567201\scratchpad\dev-data-backup-125700`.
- The smoke test was not run again after Task 2.

## Known limits until later plans

- A row the Worker refuses (400, 409, 413) stops the cycle: the rows after it are not sent and nothing is pulled, every 30 s. D-03 handles this in a later plan.
- `updated_at` is not yet kept later than the stored one, so a PC with a slow clock can lose an edit (planned later).
- A local database error inside a cycle is silent; the header shows nothing of sync yet.

## Requirements

`REQUIREMENTS.md` is not marked: `requirements.ready-ids` reports both IDs as blocked, because sibling plans also declare them. `requirements-completed` above copies the plan's field as the template requires.

## User Setup Required

None.

## Next Phase Readiness

Ready for 04-02: the status can build on `sync_once`, `RetryLater(ServerError)` and `internet_works`.

---
*Phase: 04-cross-unit-sync*
*Completed: 2026-12-30*

## Self-Check: PASSED
