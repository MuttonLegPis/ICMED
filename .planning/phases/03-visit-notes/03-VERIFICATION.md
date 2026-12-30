---
phase: 03-visit-notes
verified: 2026-12-30T12:48:05Z
status: passed
score: 18/18 must-haves verified
covered_files:
  - ".planning/phases/03-visit-notes/03-01-PLAN.md"
  - ".planning/phases/03-visit-notes/03-01-SUMMARY.md"
  - ".planning/phases/03-visit-notes/03-02-PLAN.md"
  - ".planning/phases/03-visit-notes/03-02-SUMMARY.md"
  - ".planning/phases/03-visit-notes/03-03-PLAN.md"
  - ".planning/phases/03-visit-notes/03-03-SUMMARY.md"
  - ".planning/phases/03-visit-notes/03-04-PLAN.md"
  - ".planning/phases/03-visit-notes/03-04-SUMMARY.md"
  - ".planning/phases/03-visit-notes/03-05-PLAN.md"
  - ".planning/phases/03-visit-notes/03-05-SUMMARY.md"
  - "crates/core/src/lib.rs"
  - "crates/core/src/time.rs"
  - "crates/core/src/visits.rs"
  - "docs/windows-checklist.md"
  - "scripts/app-smoke.mjs"
  - "src-tauri/capabilities/default.json"
  - "src-tauri/src/commands.rs"
  - "src-tauri/src/lib.rs"
  - "src/App.test.ts"
  - "src/App.vue"
  - "src/adapters/DataAdapter.ts"
  - "src/adapters/desktop.test.ts"
  - "src/adapters/desktop.ts"
  - "src/adapters/memory.ts"
  - "src/before-close.ts"
  - "src/components/AppDialog.vue"
  - "src/components/VisitCard.vue"
  - "src/components/VisitEditor.test.ts"
  - "src/components/VisitEditor.vue"
  - "src/components/VisitList.test.ts"
  - "src/components/VisitList.vue"
  - "src/messages.ts"
  - "src/rich-text.test.ts"
  - "src/rich-text.ts"
  - "src/styles/base.css"
  - "src/styles/tokens.css"
  - "src/test-setup.ts"
  - "src/views/CaseFileView.test.ts"
  - "src/views/CaseFileView.vue"
covered_digest: "v5:sha256:722011925b933caf0d5f83afdc2b7e815964c66e246e56edd631844324ea4dfa"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: gaps_found
  previous_score: 16/18
  gaps_closed:
    - "While the doctor types, the note is saved within 1 second, and typed text is never dropped without saying so"
    - "After the app is force-closed mid-note, everything typed up to the last 1-2 seconds is still there (roadmap SC3)"
  gaps_remaining: []
  regressions: []
---

# Phase 3: Visit Notes Verification Report

**Phase Goal:** The doctor can write visit notes during the consultation and trust that they are saved
**Verified:** 2026-12-30T12:48:05Z
**Status:** passed
**Re-verification:** Yes, after the gap fix in af8b2ca

The gap is closed. After "Close without saving" and then "Keep open", the card saves again, and Done no longer removes a card whose text is not stored.

## The fix

`VisitEditor.vue` no longer has the `givenUp` flag. `write()` has no path that skips a save and reports success, and `answer()` only answers the question. No trace of the flag remains in `src/`.

The path was reproduced through `App.vue` (window X, failed save, "Close without saving", second dialog, "Keep open") in a temporary scratch copy, since removed. The same tests were run against the old `VisitEditor.vue`.

| After "Keep open" | Fixed code | Old code |
|-------------------|-----------|----------|
| Saving works again, type more, Done | stored, card stays | nothing stored |
| Saving works again, Done without typing | stored | nothing stored |
| Saving still fails, Done | card and text stay, "Not saved"; leaving asks again | card gone |
| Box over 100,000 characters, Done, then shortened | card stays, short text saved | card gone |

The committed test "after closing without saving, a window that stays open still saves the note on Done" passes on the fixed code and fails on the old one (`expected [] to deeply equal ['text']`).

## Goal Achievement

### Observable Truths

Rows 3 and 12 had the full check. The others had a regression check: tests pass, and the only Phase 3 source change since the last report is in the editor's script (no template or style change).

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | SC1: New visit fills date and unit, three boxes grow, nothing stored before text | VERIFIED | `VisitList.vue` `add()`, `visits.rs`; tests pass |
| 2 | SC2: bold, italics, underline, bullets survive close and reopen | VERIFIED | `rich-text.ts` sanitizer, core storage tests |
| 3 | SC3: force-close loses at most the last 1-2 s | VERIFIED | Timer saves within 1 s (editor tests); normal save path is unchanged since the recorded real-window pass (UAT 1); the failed path above now saves |
| 4 | SC4: collapsed cards with date and preview, read-only until Edit, adding never changes an earlier one | VERIFIED | `VisitCard.vue`, `VisitList.test.ts` |
| 5 | SC5: last footnote as a banner, one click copies last treatment | VERIFIED | `VisitEditor.vue` `reminder`, `repeat()`; tests pass |
| 6 | Stored-data rules: ids, 100,000 limit, dates, ordering, idempotent save, one statement | VERIFIED | `visits.rs`; 14 core visit tests pass |
| 7 | Sanitizer lets only the seven tags through, keeps Gujarati and emoji | VERIFIED | `rich-text.test.ts` |
| 8 | Toolbar and shortcuts act on the focused box, tool row stays in view | VERIFIED | Editor tests; template and styles unchanged |
| 9 | Paste keeps allowed formatting only, over-limit paste refused, drop does nothing | VERIFIED | Editor tests |
| 10 | A second visit today at this unit is added only after a question | VERIFIED | `VisitList.vue` `newVisit`; tests pass |
| 11 | Load states, one writing card at a time, Done, untouched visit disappears | VERIFIED | `VisitList.vue`; tests pass |
| 12 | One save at a time, batched within 1 s, typed text never dropped silently | VERIFIED | `write()`, `save()`, `flush()`; reproduction above; editor tests |
| 13 | Saving/Saved/Not saved, Try again, text kept, over-limit names the box | VERIFIED | Editor tests |
| 14 | Leaving the case file saves first, and asks when the text cannot be saved | VERIFIED | `mayLeave`; "Leave without saving" still writes nothing afterwards (test passes) |
| 15 | Closing the real window saves the note first | VERIFIED | `App.vue` `askToClose` calls `mayClose()` first; `App.test.ts` |
| 16 | Visit date is today in India, can move to a past day, never the future | VERIFIED | `applyDate`, `visits.rs`; tests pass |
| 17 | Long unbroken text wraps, no sideways scroll (backstop) | VERIFIED | Observed in headless Edge in the previous check (sideways overflow 0 at three sizes); editor layout unchanged |
| 18 | Buttons and "From {date}" wrap without clipping (backstop) | VERIFIED | Same observation |

**Score:** 18/18 truths verified (0 present, behavior-unverified)

Plan 03-04 says closing "asks nothing" where nothing is being written. Phase 4 now asks when changes are unsent. That is a later, planned change and is not counted as a gap.

### Advisory (New Scope, Unevidenced)

None.

### Required Artifacts and Key Links

`verify.artifacts` and `verify.key-links` return valid for all five plans.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Editor tests | `npx vitest run src/components/VisitEditor.test.ts` | 61 passed | PASS |
| Web tests | `npm test` | 500 passed | PASS |
| Core visit tests | `cargo test -p icmed-core visits` | 14 passed | PASS |
| Close, keep open, then Done | temporary vitest file in a scratch copy | 4 passed (4 failed on the old editor) | PASS |

No probes are declared for this phase.

The real-window smoke script (`scripts/app-smoke.mjs`) was not part of this check, because it needs a full build. Its last recorded pass (42ad572, UAT 1) predates this fix. The fix only removes a branch taken after "Close without saving", so no human item is raised for it.

### Requirements Coverage

| Requirement | Plans | Status | Evidence |
|-------------|-------|--------|----------|
| REQ-visit-entry | 01, 03, 05 | SATISFIED | rows 1, 10, 11, 16 |
| REQ-visit-history | 01, 03 | SATISFIED | rows 4, 6 |
| REQ-rich-text | 01, 02, 04 | SATISFIED | rows 2, 7, 8, 9 |
| REQ-auto-save | 01, 04 | SATISFIED | rows 3, 12, 13, 14, 15 |
| REQ-repeat-last-treatment | 05 | SATISFIED | row 5 |
| REQ-pinned-footnote | 05 | SATISFIED | row 5 |

No Phase 3 requirement is orphaned.

### Test Quality Audit

No skipped tests or circular expected values on Phase 3 requirements. One limit: the committed test calls `mayClose()` directly. No committed test goes through `App.vue`'s "Keep open" dialog; that path was covered here only by the temporary tests.

### Open Items (not blocking)

| Item | Finding |
|------|---------|
| Review IN-01 | Information only. The window X reuses an open leave dialog, so "Leave without saving" also closes the app |
| Stray "l" ("two daysl") | No known cause |
| Redo after undoing Repeat | Does nothing (carried from the previous report) |
| "From" date after moving the visit date | Accepted in UAT 8 |
| `03-VALIDATION.md` | Still reads `nyquist_compliant: false`, set while the gap was open |

No `TBD`, `FIXME`, `XXX` or `TODO` markers in the two files the fix changed.

### Decision Coverage

15 of 15 CONTEXT.md decisions honored.

## Human Verification

None new. UAT passed 29 of 29 before Phase 4 changed the close flow. Its acceptance of "never drops typed text without saying so" (UAT 7) holds again.

---

_Verified: 2026-12-30T12:48:05Z_
_Verifier: Claude (gsd-verifier)_
