---
phase: 04-cross-unit-sync
verified: 2026-12-30T13:02:16Z
status: human_needed
score: 3/5 must-haves verified
covered_files: [".planning/phases/04-cross-unit-sync/04-01-PLAN.md", ".planning/phases/04-cross-unit-sync/04-01-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-02-PLAN.md", ".planning/phases/04-cross-unit-sync/04-02-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-03-PLAN.md", ".planning/phases/04-cross-unit-sync/04-03-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-04-PLAN.md", ".planning/phases/04-cross-unit-sync/04-04-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-05-PLAN.md", ".planning/phases/04-cross-unit-sync/04-05-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-06-PLAN.md", ".planning/phases/04-cross-unit-sync/04-06-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-07-PLAN.md", ".planning/phases/04-cross-unit-sync/04-07-SUMMARY.md", ".planning/phases/04-cross-unit-sync/04-08-PLAN.md", ".planning/phases/04-cross-unit-sync/04-08-SUMMARY.md", "crates/core/src/auth/service.rs", "crates/core/src/auth/service_tests.rs", "crates/core/src/lib.rs", "crates/core/src/model.rs", "crates/core/src/patients.rs", "crates/core/src/server.rs", "crates/core/src/sync.rs", "crates/core/src/sync_tests.rs", "crates/core/src/time.rs", "crates/core/src/visits.rs", "crates/core/tests/worker_integration.rs", "docs/windows-checklist.md", "scripts/account.mjs", "scripts/app-smoke.mjs", "src-tauri/src/commands.rs", "src-tauri/src/lib.rs", "src/App.vue", "src/adapters/DataAdapter.ts", "src/adapters/desktop.ts", "src/adapters/memory.ts", "src/components/AppDialog.vue", "src/components/AppHeader.vue", "src/components/PasswordDialog.vue", "src/components/RefreshNotice.vue", "src/components/VisitEditor.vue", "src/components/VisitList.vue", "src/messages.ts", "src/styles/base.css", "src/styles/tokens.css", "src/sync-status.ts", "src/views/CaseFileView.vue", "src/views/HomeView.vue", "src/views/PatientFormView.vue", "worker/src/sync.ts"]
covered_digest: "v5:sha256:406e378b1c93f2a405c8217bbb8671106bcf21224df02f31aef680daecc28e7d"
behavior_unverified: 2
overrides_applied: 0
re_verification:
  previous_status: human_needed
  previous_score: 2/5
  gaps_closed: []
  gaps_remaining: []
  regressions: []
behavior_unverified_items:
  - truth: "SC1: changes made offline sync without any action when the internet returns"
    test: "UAT test 5: switch PC B offline, register a patient and write a visit, reconnect, press nothing"
    expected: "Header reads Offline then Synced, and PC A has both records"
    why_human: "No automated test runs the 30 s timer thread (src-tauri/src/commands.rs:236-243). UAT tests 1-3 saw the header return to Synced on one PC, but not with an offline record reaching the other PC."
  - truth: "SC2: a record saved at one unit appears at the other after each PC's 30-60 s cycle"
    test: "UAT test 4: save a formatted visit on PC A, press nothing, open it on PC B by code"
    expected: "Present within about a minute, formatting intact"
    why_human: "The transfer is tested against a fake server; the timing and two real PCs are not."
human_verification:
  - test: "UAT 4 (windows-checklist line 195): formatted visit on PC A, press nothing"
    expected: "PC B opens it by code within about a minute, formatting intact"
    why_human: "Second PC"
  - test: "UAT 5 (line 196): register and write offline on PC B, reconnect"
    expected: "Offline, then Synced; PC A has both without a press"
    why_human: "Second PC and real network"
  - test: "UAT 6 (line 197): both offline, edit the same visit, older edit uploads last"
    expected: "Both show PC B's newer text"
    why_human: "Second PC and real clocks"
  - test: "UAT 7 (line 198): edit on PC A a visit of the case file open on PC B"
    expected: "Changes from the other unit; nothing moves until Refresh. Also covers the 04-06 must-not rule on moving text"
    why_human: "Second PC; judgment rule. unverified-prohibition: human review recommended"
  - test: "UAT 8 (line 199): change the vadodara password while PC B is open"
    expected: "Banner, Enter password, then Synced with the page unchanged"
    why_human: "Second PC, staging server"
  - test: "UAT 9 (line 200): set PC B's clock 5 minutes off"
    expected: "Clock banner, sync goes on, banner goes after automatic time is on"
    why_human: "Real Windows clock"
  - test: "UAT 12 (line 203): let PC B sleep, then wake it"
    expected: "PC B syncs again by itself"
    why_human: "Second PC. With UAT 4-9 this covers the 04-08 backstop truth (insufficient_spec until then)"
---

# Phase 4: Cross-Unit Sync Verification Report

**Phase Goal:** Each clinic works fully offline, and every record reaches the other clinic automatically
**Verified:** 2026-12-30T13:02:16Z at commit dcc6819
**Status:** human_needed
**Re-verification:** Yes, refresh after UAT, code review and later commits. The previous report had no gaps, so every item was checked again.

No gaps were found in the code. Seven two-PC checks are still pending: UAT recorded them as "skipped, deferred by user". They are not passes. Do not mark the phase complete on this report.

## Goal Achievement

### Success criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 1 | Register and write offline; syncs on return without any action | PRESENT_BEHAVIOR_UNVERIFIED | Offline login from the local hash (`auth/service.rs` `login_with_password`); rows stay pending (`sync.rs` `read_pending`); test `a_day_written_offline_goes_up_in_the_first_cycle`; timer thread `commands.rs:236-243` started in `lib.rs`. UAT 1-3 and 11 passed on one PC. UAT 5 (the full case) skipped. |
| 2 | Appears at the other unit, formatting intact, after both PCs' 30-60 s cycle | PRESENT_BEHAVIOR_UNVERIFIED | Push then pull from the stored cursor (`sync.rs` `exchange`); 30 s interval; test `a_formatted_visit_reaches_the_other_pc`. UAT 4 skipped. |
| 3 | Both end with the newest edit even if the older uploads later | VERIFIED | Server keeps the newer (`worker/src/sync.ts:15`); PC takes the server row unless its own is newer (`sync.rs` `upsert`); stamps never go backwards (`time.rs` `newer_stamp!`). Tests `the_newer_edit_wins_when_the_older_one_uploads_later` and three siblings. Limit: see WR-02 below. UAT 6 (real PCs) still pending. |
| 4 | A note edited during its sync arrives with final text | VERIFIED | A row is marked synced only if `updated_at` still matches (`sync.rs` `settle`); test `a_visit_edited_while_its_push_is_held_goes_out_again`. |
| 5 | Header shows Synced, Syncing N or Offline correctly; Sync Now starts at once | VERIFIED | States in `sync.rs` `sync_status`/`record`, text in `AppHeader.vue`; `sync_status_*` tests and `AppHeader.test.ts`; UAT 1, 2, 3, 14 passed on a real window. Sync Now: button to `desktop.ts:77` to `sync_now` (`commands.rs:210-221`) to `sync_once`, tested on each side. The Tauri command itself has no test, and UAT records no press on a real window. |

**Score:** 3/5 verified, 2 present but behavior-unverified, 0 gaps.

### Plan must-haves

| Item | Status | Evidence |
|------|--------|----------|
| Artifacts and key links, plans 01-08 | VERIFIED | `verify.artifacts` and `verify.key-links` pass for all eight |
| Backstop: banners, dialog errors and header at 125/150% (04-05); close question wraps (04-07) | VERIFIED | UAT 13, 14 |
| Backstop: long patient name wraps (04-06) | VERIFIED | UAT 13; G-04-13 resolved by the user's decision to wrap (7e72d46, 32af56d); `CaseFileView.vue` `h1.name { white-space: normal }`. The Refresh notice beside a long name needs two PCs (UAT 7). |
| Backstop: two PCs on real networks (04-08) | insufficient_spec | UAT 4-9, 12 |
| Judgment rules 04-01, 04-02, 04-03 | accepted by user | UAT 15 (see WR-02: accepted before that finding) |
| Judgment rule 04-07 (close question wording) | accepted by user | UAT 11, 14 |
| Judgment rule 04-06 (nothing moves without a press) | pending | UAT 7 |
| 04-08 two-window truths | recorded only | `scripts/app-smoke.mjs` not run here; WINDOWS.md entries 4 and 5 were marked fixed by commit 42ad572, which holds no output |

### Changes since the previous report

| Change | Result |
|--------|--------|
| `af8b2ca` `VisitEditor.vue` keeps saving after "leave without saving" | `npm test` passes |
| `5f5bcb7` Worker refuses new rows naming another unit | Worker tests pass. New rows carry this PC's unit and a PC stays on its unit (`auth/service.rs` D-03), so sync should not hit it. Not run against the Rust client since this change. |
| `7e72d46` long name wraps | matches the decision; checklist line 204, UI-SPEC and 04-06-PLAN updated |

### Checks run here

| Check | Result |
|-------|--------|
| `npm test` | 500 passed |
| `cargo test -p icmed-core sync` | 52 passed; the integration test is ignored by design |
| `npm --prefix worker test` | 83 passed |
| `node scripts/core-integration.mjs` | **not run**: no Worker was already running |
| `scripts/app-smoke.mjs`, full build, clippy | not run |
| Probes | none declared |

### Requirements coverage

| Requirement | Plans | Status | Note |
|-------------|-------|--------|------|
| REQ-offline-operation | 01, 02, 03, 07, 08 | NEEDS HUMAN | Code and tests present; UAT 5 pending |
| REQ-cross-unit-sync | 01, 03, 06, 07, 08 | NEEDS HUMAN | UAT 4, 6 pending; cursor is the server sequence |
| REQ-sync-status | 02, 03, 04, 05, 08 | SATISFIED | SC5 |

No orphaned requirements. REQUIREMENTS.md still shows all three as Pending; left untouched.

### Open review findings (04-REVIEW.md)

None blocks a success criterion under correct clocks.

| Finding | Severity | Note |
|---------|----------|------|
| WR-01 server starting to fail mid-pass names healthy records as not synced for 10 minutes | Warning | Confirmed by reading `push_pending`. No data loss. The test covers only a server failing from the first push. |
| WR-02 after a future-stamped row, stamps count saves, so the newer edit can lose | Warning | Confirmed by reading `newer_stamp!`. Needs a PC with a fast clock. It is an exception to the 04-03 rule accepted in UAT 15. |
| WR-03 patient edit form writes back stale values over the other unit's change | **Open product decision** | Silent revert of a phone or name |
| WR-04 new password typed offline is reported as wrong | **Open product decision** | Follows the UI-SPEC copy |
| IN-01 to IN-06 | Info | Unchanged |

### Anti-patterns

No `TBD`, `FIXME` or `XXX` markers in source. The only ignored tests are the two Worker integration tests. No blockers.

### Decision Coverage

All trackable CONTEXT.md decisions are honored by shipped artifacts (11/11).

### Missing gate

The Phase 4 security report (SECURITY.md) does not exist, and `security_enforcement` is on. Run the security gate before completing the phase.

## Human Verification Required

The seven items in the frontmatter (UAT 4-9 and 12), all needing a second PC or a changed real clock. Also unticked in `docs/windows-checklist.md`, lines 67 and 81: the new recovery-code and changed-password banners, waiting for the next installer (covered by `AppHeader.test.ts` meanwhile).

## Gaps Summary

None in the code. Pending: the two-PC checks, the two product decisions (WR-03, WR-04) and the security gate.

---

_Verifier: Claude (gsd-verifier)_
