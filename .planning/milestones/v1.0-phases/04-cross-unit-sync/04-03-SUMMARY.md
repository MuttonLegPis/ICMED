---
phase: 04-cross-unit-sync
plan: 03
subsystem: sync
tags: [rust, rusqlite, sqlite, conflict-resolution, cloudflare-worker, offline-first]

requires:
  - phase: 04-cross-unit-sync
    provides: "sync_once, the Cloud fake (04-01), sync_status and sync_now (04-02)"
provides:
  - "newer_stamp!: an edit is stamped at least 1 ms after the version it replaces"
  - "ServerError::Refused for the Worker's own 400, 409 and 413"
  - "Refused rows set aside and named by patient; ClinicCore::retry_refused"
  - "SyncStatus.refused and SyncStatus.clock_wrong carry values"
  - "A two-PC round trip against the real Worker"
affects: [04-04, 04-05, 04-06, 04-07, header status, Sync Now]

actuals:
  tokens: 59800
  basis: touched
  tasks: 3
  commits: 5

tech-stack:
  added: []
  patterns:
    - "Every edit of a synced row stamps updated_at with newer_stamp!"
    - "A batch that fails is resent row by row; only a row the server will not take is blamed"

key-files:
  created: []
  modified:
    - crates/core/src/sync.rs
    - crates/core/src/sync_tests.rs
    - crates/core/src/server.rs
    - crates/core/src/time.rs
    - crates/core/src/visits.rs
    - crates/core/src/patients.rs
    - crates/core/src/auth/service.rs
    - src-tauri/src/commands.rs
    - crates/core/tests/worker_integration.rs

key-decisions:
  - "A row already named stays named when it gets a server fault again; its 10 minutes start over"
  - "A row kept aside that fails again goes to the back of the queue, so three bad rows cannot hide a good one behind them"
  - "A Refused answer ends a run of server faults: the server is working"

plan_head_before: 159400f6ab60b5d3bcb917345c9a0f51a1eb1138
plan_head_after: c48194cbae338265f76f207305b58eeb7a64a36c
commits: 5

requirements-completed: [REQ-offline-operation, REQ-cross-unit-sync, REQ-sync-status]

coverage:
  - id: D1
    description: "Both PCs end with the newest edit, in both upload orders, on a tie and after a stamp one hour ahead"
    requirement: REQ-cross-unit-sync
    verification:
      - kind: integration
        ref: "crates/core/src/sync_tests.rs#the_newer_edit_wins_when_the_older_one_uploads_later, the_newer_edit_wins_when_it_uploads_last, edits_with_the_same_time_end_as_the_one_that_reached_the_server_first, a_save_here_beats_a_pulled_row_stamped_an_hour_ahead"
        status: pass
      - kind: unit
        ref: "crates/core/src/time.rs#an_edit_in_the_same_millisecond_is_stamped_one_later; sync_tests.rs#the_stamp_keeps_its_form_across_a_second_and_a_year, a_stored_time_that_cannot_be_read_counts_as_none"
        status: pass
    human_judgment: false
  - id: D2
    description: "A day written offline goes up in the first cycle after the server answers"
    requirement: REQ-offline-operation
    verification:
      - kind: integration
        ref: "crates/core/src/sync_tests.rs#a_day_written_offline_goes_up_in_the_first_cycle"
        status: pass
    human_judgment: false
  - id: D3
    description: "A refused record is set aside and named by patient while every other change syncs (D-03)"
    requirement: REQ-sync-status
    verification:
      - kind: integration
        ref: "cargo test -p icmed-core --lib sync:: (refused, aside and fault tests)"
        status: pass
      - kind: e2e
        ref: "node scripts/core-integration.mjs#two_pcs_sync_through_the_worker"
        status: pass
    human_judgment: false
  - id: D4
    description: "A PC clock more than 2 minutes off is reported, and no time is corrected (D-07)"
    requirement: REQ-sync-status
    verification:
      - kind: integration
        ref: "crates/core/src/sync_tests.rs#the_clock_is_wrong_only_beyond_two_minutes, sync_status_tells_of_a_wrong_clock_and_sync_goes_on"
        status: pass
    human_judgment: false
  - id: D5
    description: "Push, rejection and refusal work with the real Worker"
    requirement: REQ-cross-unit-sync
    verification:
      - kind: e2e
        ref: "node scripts/core-integration.mjs (2 passed, local Worker)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Sync Now tries refused records again in the real app"
    requirement: REQ-sync-status
    verification: []
    human_judgment: true
    rationale: "retry_refused is tested in the core; no test calls the Tauri command and no screen presses it yet (04-04)."
  - id: D7
    description: "A wrong clock at either unit does not replace the doctor's newest words with older text"
    requirement: REQ-cross-unit-sync
    verification:
      - kind: integration
        ref: "crates/core/src/sync_tests.rs#a_save_here_beats_a_pulled_row_stamped_an_hour_ahead"
        status: pass
    human_judgment: true
    rationale: "Judgment prohibition. Two edits made without seeing each other are still decided by the PC clocks (D-07, threat T-04-12, accepted)."

duration: 9min
completed: 2026-12-30
status: complete
---

# Phase 4 Plan 03: Conflicts, refused records and wrong clocks Summary

**The newest edit wins on both PCs even with a wrong clock, a record the server will not take is set aside and named while the rest syncs, and this is proven between two PCs through the real Worker.**

## Performance

- **Duration:** about 9 min (2026-12-30, 07:45Z to 07:54Z, plus initial reading)
- **Tasks:** 3
- **Files modified:** 9

## Accomplishments

- `newer_stamp!` writes `max(now, stored + 1 ms)` in both update statements.
- `ServerError::Refused` only for the Worker's own JSON, so a proxy page blames no record.
- A failed batch is resent row by row; three server faults in a row end the pass; the pull still runs.
- `sync_status` names each refused record's patient once and reports a clock more than 2 minutes off.
- `sync_now` makes refused rows due before its cycle.

## Task Commits

1. **Task 1 (TDD):** `ddc7b2c` test, `677e81a` feat
2. **Task 2 (TDD):** `6ce70ce` test, `978fc66` feat
3. **Task 3:** `c48194c` test (two PCs against the real Worker; no Rust fix was needed)

## TDD Gate Compliance

Both TDD tasks have a RED `test` commit followed by a GREEN `feat` commit. `gsd_run check tdd-red-evidence` (JUnit from the libtest binary with `RUSTC_BOOTSTRAP=1`) gave `RED_EVIDENCE_OK` for both.

- Task 1: `a_save_here_beats_a_pulled_row_stamped_an_hour_ahead` failed on "the new stamp is greater than the pulled one"; the save stamped the earlier PC time. Semantic assessment: the planned assertion, the intended reason. The other conflict tests passed at once, as the winner rule already existed.
- Task 2: `one_refused_row_does_not_stop_the_others` failed because the refused row stopped the push. Semantic assessment: intended. 13 new tests failed on their assertions; `a_single_row_that_gets_a_500_is_sent_once` passed against the stubs.
- The same-millisecond test in `time.rs` names the macro, so it came with the GREEN commit and was not seen failing.

## Verification

| Check | Result |
|-------|--------|
| `cargo test --workspace` (at `c48194c`) | 163 core tests passed; 2 Worker tests ignored by design |
| `node scripts/core-integration.mjs` | 2 passed; it stopped its own Worker |
| `cargo clippy --workspace --all-targets -- -D warnings` | no issues |
| `cargo fmt --check` | clean |
| `git diff --exit-code 341f6d7 -- worker crates/core/migrations` | prints nothing |
| `npm run verify`, `node scripts/app-smoke.mjs` | not run: no file under `src/` or `worker/` changed, and 04-05 runs the smoke test |

No package was added or upgraded, no migration was added, and the version is unchanged.

## Files Created/Modified

- `crates/core/src/sync.rs` - the push pass, what is remembered of refused rows, names, clock check
- `crates/core/src/sync_tests.rs` - conflict, refusal and clock cases
- `crates/core/src/server.rs` - `ServerError::Refused`
- `crates/core/src/time.rs`, `visits.rs`, `patients.rs` - the stamp
- `crates/core/src/auth/service.rs` - clock check on each pulled page, the new error arm
- `src-tauri/src/commands.rs` - `sync_now` calls `retry_refused`
- `crates/core/tests/worker_integration.rs` - the two-PC round trip

## Decisions Made

See `key-decisions`. The plan did not say what happens to a named row that gets a server fault when tried again. Removing its name would show Not syncing and resend it every 30 s, so it stays named.

## Deviations from Plan

**1. [Rule 3 - Blocking] The worktree was forked from a stale base**
- **Found during:** before Task 1
- **Issue:** HEAD was `c663ade`, with no source code.
- **Fix:** `git merge --ff-only main` to `159400f`. The branch had no commits of its own.

**Total deviations:** 1. **Impact:** none on the product.

## Known limits

- A refused patient does not hold back its case file and visits: the server has no foreign keys, so the other unit holds them without a patient, and does not show them, until the patient goes through.
- A row that always gets a 500, with nothing else to send, shows Not syncing until another row gets through (the plan's rule: the server is not yet known to work).
- Refused rows are remembered in memory only, so a restart tries them again.

## Issues Encountered

None.

## Requirements

`REQUIREMENTS.md` is not marked: `requirements.ready-ids` reports all three IDs as blocked, because sibling plans also declare them. `requirements-completed` above copies the plan's field as the template requires.

## User Setup Required

None.

## Next Phase Readiness

04-04 can show `refused` and `clock_wrong`. 04-07 adds the unchanged-patient guard to the `update_patient` statement, which is now a `concat!` with `newer_stamp!`.

---
*Phase: 04-cross-unit-sync*
*Completed: 2026-12-30*

## Self-Check: PASSED
