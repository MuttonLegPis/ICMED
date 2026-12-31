---
phase: 04-cross-unit-sync
verified: 2026-12-31T06:17:16Z
status: passed
score: 5/5 must-haves verified
covered_files: [".planning/phases/04-cross-unit-sync/04-01-PLAN.md", ".planning/phases/04-cross-unit-sync/04-01-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-02-PLAN.md", ".planning/phases/04-cross-unit-sync/04-02-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-03-PLAN.md", ".planning/phases/04-cross-unit-sync/04-03-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-04-PLAN.md", ".planning/phases/04-cross-unit-sync/04-04-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-05-PLAN.md", ".planning/phases/04-cross-unit-sync/04-05-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-06-PLAN.md", ".planning/phases/04-cross-unit-sync/04-06-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-07-PLAN.md", ".planning/phases/04-cross-unit-sync/04-07-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-08-PLAN.md", ".planning/phases/04-cross-unit-sync/04-08-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-UAT.md", "crates/core/src/auth/service.rs", "crates/core/src/auth/service_tests.rs", "crates/core/src/lib.rs", "crates/core/src/model.rs", "crates/core/src/patients.rs", "crates/core/src/server.rs", "crates/core/src/sync.rs", "crates/core/src/sync_tests.rs", "crates/core/src/time.rs", "crates/core/src/visits.rs", "crates/core/tests/worker_integration.rs", "docs/windows-checklist.md", "scripts/account.mjs", "scripts/app-smoke.mjs", "scripts/aside.mjs", "scripts/smoke.mjs", "src-tauri/src/commands.rs", "src-tauri/src/lib.rs", "src/App.vue", "src/adapters/DataAdapter.ts", "src/adapters/desktop.ts", "src/adapters/memory.ts", "src/components/AppDialog.vue", "src/components/AppHeader.vue", "src/components/PasswordDialog.vue", "src/components/RefreshNotice.vue", "src/components/VisitEditor.vue", "src/components/VisitList.vue", "src/messages.ts", "src/styles/base.css", "src/styles/tokens.css", "src/sync-status.ts", "src/views/CaseFileView.vue", "src/views/HomeView.vue", "src/views/PatientFormView.vue", "worker/src/sync.ts"]
covered_digest: "v5:sha256:b65fed77eeee5d40beb3da674826fc08b0cb679150c3f62a56ed222e69f31df9"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: human_needed
  previous_score: 3/5
  gaps_closed:
    - "SC1: offline changes sync without any action (UAT 5)"
    - "SC2: a record saved at one unit appears at the other (UAT 4)"
  gaps_remaining: []
  regressions: []
---

# Phase 4: Cross-Unit Sync Verification Report

**Phase Goal:** Each clinic works fully offline, and every record reaches the other clinic automatically
**Verified:** 2026-12-31T06:17:16Z, against HEAD `4bcc265`
**Status:** passed
**Re-verification:** Yes. The previous report (human_needed) was stale.

## Goal Achievement

| # | Truth (ROADMAP success criterion) | Status | Evidence |
|---|---|---|---|
| 1 | Offline registration and writing; syncs without action on reconnect | VERIFIED | UAT 5 (two PCs), UAT 12 (sleep); `a_day_written_offline_goes_up_in_the_first_cycle`; 30 s thread `start_sync` wired from `src-tauri/src/lib.rs` |
| 2 | A patient or visit appears at the other unit, formatting intact | VERIFIED | UAT 4 (two PCs); `a_formatted_visit_reaches_the_other_pc` |
| 3 | Concurrent edits end as the newest edit on both | VERIFIED (correct clocks; see limit below) | UAT 6; `the_newer_edit_wins_when_the_older_one_uploads_later` |
| 4 | A note edited while its sync is in progress arrives with its final text | VERIFIED | `a_visit_edited_while_its_push_is_held_goes_out_again` |
| 5 | Header shows Synced, Syncing N, Offline; Sync Now syncs at once | VERIFIED | UAT 1-3; `sync_status_*` tests; `AppHeader.test.ts` |

**Score:** 5/5 truths verified (0 present, behavior-unverified)

## Do the two-PC checks still hold after today's fixes?

**Yes. Nothing has to be redone.** The user tested the build from `0590907`. Fixes up to `8eff4fc`:

| Fix | What it changes | UAT item it could touch | Verdict |
|---|---|---|---|
| WR-01 `4b3f572` | `push_pending`: only which rows are blamed after three server faults end a pass. A successful push is handled as before. | 4, 5, 6, 12 | Stands. Covered by `a_server_that_starts_failing_mid_pass_blames_no_record` |
| WR-02 `39888cd` | Comment only (`time.rs`) | 6, 15 | Stands |
| WR-03 `660fb03`, then `e23d57e` | Untouched patient fields are kept by the core, in one UPDATE | none of 4-12 (they edit visits or register) | Stands. Covered by `PatientFormView.test.ts` and `a_field_the_form_did_not_touch_keeps_what_is_stored_also_in_trash` |
| WR-04 `4f95d59` | Error text in the password dialog when the server cannot be used | 8 (the success path is unchanged) | Stands. Covered by `AppHeader.test.ts` |
| IN-02 `a422021` | One more compare after a case file first loads; it only raises the notice | 7 | Stands. Covered by `CaseFileView.test.ts` |
| IN-03 `59142a8` | One sentence added to the reset message | none | Stands |
| IN-06 `188cf04` | Dead CSS removed | 13 | Stands |
| `2e3bb68` | The header's "Not synced: a record for {name}" wraps instead of cutting the name | 13, 14 (this message needs a refused record, so the two-PC run is not expected to have shown it) | No redo: rendered here instead, see below |

Later fixes, `faf6b01..4bcc265`:

| Fix | What it changes | UAT item it could touch | Verdict |
|---|---|---|---|
| `a7239b9` | Password dialog: with the internet up and the server failing, it reports a server problem, not a connection problem. Success path unchanged. | 8 | Stands. Covered in `service_tests.rs` |
| `d4f100c` | Saving a visit with unchanged text writes nothing, so it cannot beat the other unit's edit. A new or changed visit is saved as before. | 4, 5, 6 (all write new or changed text) | Stands. `saving_the_same_text_again_writes_nothing` |
| `faf6b01`, `d0e151b` | The window X asks before dropping a filled-in patient form; leave-button label | 10, 11 (they close from a visit, not a patient form) | Stands. Covered in `App.test.ts` |
| `cecdf6f` | Choosing an unreadable open case file in search reads it again; first load moved into `load()` | 7 (compare and Refresh unchanged) | Stands |
| `578b7e2`, `87efc7f` | Overlong codes ignored in numbering; search ties ordered by name | 4, 5 | Stands |
| `7557047`, `4b9fcdd`, `6f6e114`, `261471f`, others | Home reset after setup, gender label, scroll on a refused leave, `--production` argument, build and test details | none | Stands |

The transfer itself (`sync.rs`, `server.rs`, `worker/src`, the 30 s thread) behaves as in the tested build apart from WR-01, so the two-PC timing still applies.

## Required Artifacts and Key Links

`verify.artifacts` and `verify.key-links` over the eight plans: every artifact exists and is substantive, and every key link is wired. One literal miss: 04-08 wants `docs/windows-checklist.md` to contain "Two PCs". The rewrite (`92c422e`) renamed that section to "Sync between the two PCs" (A1-A10), so the intent holds. Not a gap.

Data flows from real sources: header state and names come from `sync_status` in the core, and the views re-read the local database when `revision` rises. No hardcoded or static values found on those paths.

## Behavioral Checks

| Check | Result | Status |
|---|---|---|
| `npm run verify` (run today at `4bcc265`, not repeated) | 849 web, 116 Worker, 236 Rust passed | PASS |
| core-integration (run today) | 11/11 | PASS |
| app smoke (run today) | passed | PASS |
| Header with a refused record: real CSS of `tokens.css`, `base.css`, `AppHeader.vue` in headless Edge at 640, 800, 1024 px; names of 10, 76 and 120 characters | Nothing clipped, no sideways scrolling, Sync Now stays inside; header grows from 94 to at most 168 px | PASS |
| Probes | none declared | n/a |

The header check used copied markup and plain buttons, not the running app. `--header-height` follows the measured header (`AppHeader.test.ts:532`), so the sticky patient bar moves with it.

## Judgment Rules and Held-Out Checks

| Item | Evidence |
|---|---|
| 04-01, 04-02, 04-03 must-nots | Accepted by a person, UAT 15 |
| 04-06 must-not (nothing moves without a press) | UAT 7 |
| 04-07 must-not (close question) | UAT 10, 11, 14 |
| 04-05, 04-06, 04-07 layout at 125% and 150% | UAT 13, 14; checklist K6-K8 |
| 04-08 two real PCs | UAT 4-12 |

Two plan lines are superseded by the decision that long names wrap: 04-04 "cuts only a long name" and 04-05 "the header stays on one line". `04-UI-SPEC.md` was updated in `2e3bb68`, and checklist K6 accepts a second header line.

## Requirements Coverage

| Requirement | Status |
|---|---|
| REQ-offline-operation | SATISFIED |
| REQ-cross-unit-sync | SATISFIED |
| REQ-sync-status | SATISFIED |

No orphaned requirements. `REQUIREMENTS.md` still shows all three as Pending; not edited here.

## Known Limits (not blocking)

| Limit | Where recorded |
|---|---|
| With a PC whose clock is fast, a newer edit can later lose to an older one (WR-02). This is an exception to the 04-03 rule "newest words are kept despite a wrong clock". | `shortcut:` comment in `time.rs`; accepted risk AR-04-01 in `04-SECURITY.md`, resting on D-07 |
| A server that fails only on the last one or two rows of a pass still names them as not synced | `shortcut:` comment in `sync.rs` |
| A clock wrong enough to break HTTPS shows no clock banner (IN-01, skipped) | `04-REVIEW.md` |

## Anti-Patterns and Advisory

No `TBD`, `FIXME` or `XXX` debt markers in source. Advisory (new scope, unevidenced): none.

### Decision Coverage

All trackable CONTEXT.md decisions are honored by shipped artifacts (11/11).

## Human Verification Required

None.

## Gaps Summary

None.

---

_Verifier: Claude (gsd-verifier)_
