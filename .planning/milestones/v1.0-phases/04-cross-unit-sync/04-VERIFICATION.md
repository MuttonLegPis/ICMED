---
phase: 04-cross-unit-sync
verified: 2027-01-01T17:11:45Z
status: passed
score: 5/5 must-haves verified
covered_files: [".planning/phases/04-cross-unit-sync/04-01-PLAN.md", ".planning/phases/04-cross-unit-sync/04-01-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-02-PLAN.md", ".planning/phases/04-cross-unit-sync/04-02-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-03-PLAN.md", ".planning/phases/04-cross-unit-sync/04-03-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-04-PLAN.md", ".planning/phases/04-cross-unit-sync/04-04-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-05-PLAN.md", ".planning/phases/04-cross-unit-sync/04-05-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-06-PLAN.md", ".planning/phases/04-cross-unit-sync/04-06-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-07-PLAN.md", ".planning/phases/04-cross-unit-sync/04-07-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-08-PLAN.md", ".planning/phases/04-cross-unit-sync/04-08-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-UAT.md", "crates/core/src/auth/service.rs", "crates/core/src/auth/service_tests.rs", "crates/core/src/lib.rs", "crates/core/src/model.rs", "crates/core/src/patients.rs", "crates/core/src/server.rs", "crates/core/src/sync.rs", "crates/core/src/sync_tests.rs", "crates/core/src/time.rs", "crates/core/src/visits.rs", "crates/core/tests/worker_integration.rs", "docs/windows-checklist.md", "scripts/account.mjs", "scripts/app-smoke.mjs", "scripts/aside.mjs", "scripts/smoke.mjs", "src-tauri/src/commands.rs", "src-tauri/src/lib.rs", "src/App.vue", "src/adapters/DataAdapter.ts", "src/adapters/desktop.ts", "src/adapters/memory.ts", "src/components/AppDialog.vue", "src/components/AppHeader.vue", "src/components/PasswordDialog.vue", "src/components/RefreshNotice.vue", "src/components/VisitEditor.vue", "src/components/VisitList.vue", "src/messages.ts", "src/styles/base.css", "src/styles/tokens.css", "src/sync-status.ts", "src/views/CaseFileView.vue", "src/views/HomeView.vue", "src/views/PatientFormView.vue", "worker/src/sync.ts"]
covered_digest: "v5:sha256:b5ee62a7ac774ebf7c9c36398525f4df7a365724afa7c0b25e2e40fe35c030b9"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: passed
  previous_score: 5/5
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 4: Cross-Unit Sync Verification Report

**Phase Goal:** Each clinic works fully offline, and every record reaches the other clinic automatically
**Verified:** 2027-01-01T17:11:45Z, against HEAD `535e2bb`
**Status:** passed
**Re-verification:** Yes. The previous report (passed) was stale.

## What changed since the previous report

`git diff 44a0c07..HEAD` (without `graphify-out`) shows no change to any product source. The changes that touch this phase:

| Change | Effect on Phase 4 |
|---|---|
| `Cargo.toml`, `Cargo.lock`: `1.0.0-beta` to `1.0.0-beta.1` | None. No code under `crates`, `src`, `src-tauri/src` or `worker/src` reads the version |
| `sync_tests.rs`: decoy backup folder date `2027-01-01` to `2026-12-31` (`d65bf01`) | Test only. On 1 January 2027 the old name clashed with the real backup of the day. The decoy is still newer than `2026-12-30`, so it still proves that only files count |
| `docs/windows-checklist.md` (clinic day and installer), `docs/recheck.md` (R1-R4 passed by the user) | Documentation |
| `.gitignore`, removal of `icmed-staging.exe`, Phase 6 planning records | None |

No source file has uncommitted changes. The two-PC checks and the user's acceptances stand, and nothing has to be redone by hand.

## Goal Achievement

| # | Truth (ROADMAP success criterion) | Status | Evidence |
|---|---|---|---|
| 1 | Offline registration and writing; syncs without action on reconnect | VERIFIED | UAT 5 (two PCs), UAT 12 (sleep); `a_day_written_offline_goes_up_in_the_first_cycle`; 30 s thread `start_sync` (`commands.rs:284`) called from `src-tauri/src/lib.rs:45` |
| 2 | A patient or visit appears at the other unit, formatting intact | VERIFIED | UAT 4 (two PCs); `a_formatted_visit_reaches_the_other_pc` |
| 3 | Concurrent edits end as the newest edit on both | VERIFIED (correct clocks; see limit below) | UAT 6; `the_newer_edit_wins_when_the_older_one_uploads_later` |
| 4 | A note edited while its sync is in progress arrives with its final text | VERIFIED | `a_visit_edited_while_its_push_is_held_goes_out_again` |
| 5 | Header shows Synced, Syncing N, Offline; Sync Now syncs at once | VERIFIED | UAT 1-3; `sync_status_*` tests; `AppHeader.test.ts` |

**Score:** 5/5 truths verified (0 present, behavior-unverified)

## Required Artifacts and Key Links

`verify.artifacts` and `verify.key-links` re-run over the eight plans: 20 of 21 artifacts and 21 of 21 key links pass. The one literal miss is unchanged: 04-08 wants `docs/windows-checklist.md` to contain "Two PCs", and the section is now headed "Sync between the two PCs" (line 41). The content is there, so it is not a gap.

Data flow is unchanged from the previous report (header state from `sync_status` in the core; views re-read the local database when `revision` rises), as no source on those paths changed.

## Behavioral Checks

| Check | Result | Status |
|---|---|---|
| `npm run verify` at `535e2bb` (run by the caller today, not repeated) | 849 web, 116 Worker, 236 Rust, 17 script tests and clippy passed | PASS |
| core-integration (11 ignored tests in `worker_integration.rs`) | Not run now. 11/11 at `4bcc265`; no product source changed since | PASS (carried) |
| App smoke | Not run now. Passed at `4bcc265`; no product source changed since | PASS (carried) |
| Header with a refused record at 640, 800, 1024 px | Carried from the previous report; the CSS is unchanged | PASS (carried) |
| Probes | none declared | n/a |

## Judgment Rules and Held-Out Checks

| Item | Evidence |
|---|---|
| 04-01, 04-02, 04-03 must-nots | Accepted by the user, UAT 15 |
| 04-06 must-not (nothing moves without a press) | UAT 7 |
| 04-07 must-not (close question) | UAT 10, 11, 14 |
| 04-05, 04-06, 04-07 layout at 125% and 150% | UAT 13, 14; checklist K6-K8 |
| 04-08 two real PCs | UAT 4-12; recheck R1-R4 on the `4bcc265` build |

Two plan lines stay superseded by the decision that long names wrap: 04-04 "cuts only a long name" and 04-05 "the header stays on one line". `04-UI-SPEC.md` records it, and checklist K6 accepts a second header line.

## Requirements Coverage

| Requirement | Status |
|---|---|
| REQ-offline-operation | SATISFIED |
| REQ-cross-unit-sync | SATISFIED |
| REQ-sync-status | SATISFIED |

No orphaned requirements. `REQUIREMENTS.md` marks all three Complete.

## Known Limits (not blocking)

| Limit | Where recorded |
|---|---|
| With a PC whose clock is fast, a newer edit can later lose to an older one (WR-02). This is an exception to the 04-03 rule "newest words are kept despite a wrong clock" | `shortcut:` comment in `time.rs`; accepted risk AR-04-01 in `04-SECURITY.md`, resting on D-07 |
| A server that fails only on the last one or two rows of a pass still names them as not synced | `shortcut:` comment in `sync.rs` |
| A clock wrong enough to break HTTPS shows no clock banner (IN-01, skipped) | `04-REVIEW.md` |

## Anti-Patterns and Advisory

No `TBD`, `FIXME` or `XXX` debt markers in source. No skipped web or Worker tests. The Rust `#[ignore]` tests are the Worker integration tests above and one Phase 5 load test.

Advisory (new scope, unevidenced): none.

### Decision Coverage

All trackable CONTEXT.md decisions are honored by shipped artifacts (11/11).

## Human Verification Required

None.

## Gaps Summary

None.

---

_Verifier: Claude (gsd-verifier)_
