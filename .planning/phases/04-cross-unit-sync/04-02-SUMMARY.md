---
phase: 04-cross-unit-sync
plan: 02
subsystem: sync
tags: [rust, tauri, sync-status, adapter]

requires:
  - phase: 04-cross-unit-sync
    provides: "sync_once, TokenOutcome::RetryLater(ServerError), ServerApi::internet_works, the Cloud fake (04-01)"
provides:
  - "ClinicCore::sync_status: Synced, Syncing, Offline or Not syncing, with counts, seconds since the last sync and a revision"
  - "Tauri commands get_sync_status and sync_now"
  - "DataAdapter.getSyncStatus and syncNow, on desktop and in memory (MemoryAdapter.syncStatus is settable)"
affects: [04-03, 04-04, 04-05, 04-06, 04-07, header status, Refresh notice, close question]

actuals:
  tokens: 44000
  basis: touched
  tasks: 2
  commits: 5

tech-stack:
  added: []
  patterns:
    - "Lock order cycle, session, db, sync; only cycle is held during a network call"
    - "The state of sync is worked out only in sync_status; the page never derives it"

key-files:
  created: []
  modified:
    - crates/core/src/sync.rs
    - crates/core/src/sync_tests.rs
    - crates/core/src/auth/service.rs
    - crates/core/src/lib.rs
    - src-tauri/src/commands.rs
    - src-tauri/src/lib.rs
    - src/adapters/DataAdapter.ts
    - src/adapters/desktop.ts
    - src/adapters/memory.ts
    - src/adapters/desktop.test.ts
    - src/adapters/adapters.test.ts

key-decisions:
  - "revision rises for every pulled page with rows (the echo of this PC's own push too) and for every push with a rejected row; views compare the data before saying anything changed"
  - "A cycle that ends with a refused password records nothing: the session check already gives Not syncing, and a new password must not show a stale failure"
  - "Setup's download does not raise revision; only cycles do"

plan_head_before: 9b3b70a96c45e3bd73765122cdbbf37f5ec909d2
plan_head_after: e8f03b3789dd351e047c74c36ec05bfdb855a3b7
commits: 5

requirements-completed: [REQ-sync-status, REQ-offline-operation]

coverage:
  - id: D1
    description: "The core tells Synced, Syncing, Offline and Not syncing apart for every way a cycle can end (D-01, D-10)"
    requirement: REQ-sync-status
    verification:
      - kind: integration
        ref: "cargo test -p icmed-core --lib sync_status"
        status: pass
    human_judgment: false
  - id: D2
    description: "The second internet address is asked only after the sync server was silent, once per cycle"
    requirement: REQ-offline-operation
    verification:
      - kind: integration
        ref: "crates/core/src/sync_tests.rs#sync_status_asks_for_the_internet_only_after_no_answer_and_only_once"
        status: pass
    human_judgment: false
  - id: D3
    description: "The time since the last sync comes from the app's monotonic clock and a failed cycle does not reset it"
    requirement: REQ-sync-status
    verification:
      - kind: integration
        ref: "crates/core/src/sync_tests.rs#sync_status_counts_the_seconds_since_the_last_good_cycle"
        status: pass
    human_judgment: false
  - id: D4
    description: "getSyncStatus and syncNow call their commands and map failures; the memory adapter answers with a settable status"
    requirement: REQ-sync-status
    verification:
      - kind: unit
        ref: "src/adapters/desktop.test.ts, src/adapters/adapters.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "Sync Now runs a cycle at once and answers when that cycle has ended, in the real app"
    requirement: REQ-sync-status
    verification: []
    human_judgment: true
    rationale: "Cycles taking turns is tested in the core, but no test calls the Tauri command and no screen presses it yet (04-04)."
  - id: D6
    description: "The status never says Synced while a record on this PC is still on its way to the server"
    requirement: REQ-offline-operation
    verification:
      - kind: integration
        ref: "crates/core/src/sync_tests.rs#sync_status_is_syncing_until_a_cycle_has_ended_and_no_row_waits"
        status: pass
    human_judgment: true
    rationale: "Judgment prohibition in the plan. 04-03 takes refused rows off the waiting count, so its wording on screen needs a person's check."

duration: 8min
completed: 2026-12-30
status: complete
---

# Phase 4 Plan 02: How sync stands, and Sync Now Summary

**The core says Synced, Syncing, Offline or Not syncing in one place, and the page can read it and start a cycle through the adapter.**

## Performance

- **Duration:** about 8 min (2026-12-30, 07:38Z to 07:46Z, plus initial reading)
- **Tasks:** 2
- **Files modified:** 11

## Accomplishments

- `sync_status` works out four states: a session without a password, an unsuccessful answer or a local database fault give Not syncing; a silent server gives Offline only when the second address is silent too.
- The status carries the waiting and unsent counts, the seconds since the last good cycle (monotonic clock) and a revision that rises when rows from the server were stored.
- `get_sync_status` and `sync_now` are registered; `getSyncStatus` and `syncNow` exist in the desktop and memory adapters.

## Task Commits

1. **Task 1: Four states, told apart in the core (TDD)**
   - `e37b7a3` test: failing tests for the state of sync
   - `4cd2503` feat: tell Synced, Syncing, Offline and Not syncing apart in the core
2. **Task 2: The page can read the status and start a sync (TDD)**
   - `72eb391` test: failing tests for reading the status and starting a sync
   - `25e67b1` feat: let the page read the sync status and start a sync
3. **Cleanup:** `e8f03b3` refactor: work out the state from the waiting rows, as the contract says

## TDD Gate Compliance

Both tasks have a RED `test` commit followed by a GREEN `feat` commit.

- RED task 1: `RED_EVIDENCE_OK` (JUnit) for `sync_status_no_answer_and_no_internet_is_offline`: expected Offline, the stub gave Syncing. All 10 new tests failed on their assertions.
- RED task 2: `RED_EVIDENCE_OK` (Vitest JUnit) for `the sync calls take no arguments and give the answer unchanged`: the stubs gave null. 4 new tests failed. The classifier rejected Vitest's `tap-flat` output as malformed, so JUnit was used.

## Verification

| Check | Result |
|-------|--------|
| `npm run verify` (at `25e67b1`) | exit 0: 374 web tests, 82 Worker tests, 141 core tests; 1 Worker integration test ignored by design |
| `cargo test -p icmed-core --lib` (at `e8f03b3`) | 141 passed |
| `cargo clippy --workspace -- -D warnings` (at `e8f03b3`) | no issues |
| `node scripts/app-smoke.mjs` | not run: the plan does not require it |

No package was added or upgraded, and the version is unchanged.

## Files Created/Modified

- `crates/core/src/sync.rs` - `SyncState`, `SyncStatus`, `sync_status`, and what is remembered between cycles
- `crates/core/src/auth/service.rs` - the `sync` mutex and the password check of the open session
- `src-tauri/src/commands.rs`, `src-tauri/src/lib.rs` - the two commands
- `src/adapters/*` - the type, the two methods and their tests

## Decisions Made

See `key-decisions` in the frontmatter.

## Deviations from Plan

**1. [Rule 3 - Blocking] The worktree was forked from a stale base**
- **Found during:** before Task 1
- **Issue:** HEAD was `c663ade`, with no source code.
- **Fix:** `git merge --ff-only main` to `9b3b70a`. The branch had no commits of its own.

**2. [Rule 3 - Blocking] Two files outside `files_modified`**
- `crates/core/src/lib.rs` exports `SyncState` and `SyncStatus`, which the Tauri crate needs.
- `src/adapters/adapters.test.ts` holds the memory adapter tests; its import rule test is unchanged.

**Total deviations:** 2. **Impact:** none on the product.

## Known Stubs

Both are planned by this plan's interface and filled by 04-03. They are not in `.planning/WINDOWS.md`.

- `crates/core/src/sync.rs`, `sync_status`: `refused` is always empty, so `waiting` equals `unsent`.
- `crates/core/src/sync.rs`, `sync_status`: `clock_wrong` is always false.

## Issues Encountered

None.

## Known limits

- `reset_pc` does not clear what is remembered between cycles, so after a reset and a new setup the status shows the old values until the first cycle, which starts at once.

## Requirements

`REQUIREMENTS.md` is not marked: `requirements.ready-ids` reports both IDs as blocked, because sibling plans also declare them. `requirements-completed` above copies the plan's field as the template requires.

## User Setup Required

None.

## Next Phase Readiness

Ready for 04-03. It takes the refused rows off `waiting` in `sync_status`; the state already follows `waiting`.

---
*Phase: 04-cross-unit-sync*
*Completed: 2026-12-30*

## Self-Check: PASSED
