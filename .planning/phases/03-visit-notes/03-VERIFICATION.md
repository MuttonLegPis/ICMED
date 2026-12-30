---
phase: 03-visit-notes
verified: 2026-12-30T12:45:00Z
status: gaps_found
score: 16/18 must-haves verified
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
covered_digest: "v5:sha256:f3a05173b05ef32a72baaa1188b1ee4f93c6b0f87ce1b7b8245fd9e29d1e9dda"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: passed
  previous_score: 16/18
  gaps_closed: []
  gaps_remaining: []
  regressions:
    - "Typed text is silently lost after 'Close without saving' followed by 'Keep open' (introduced by 552c972, Phase 4 plan 07)"
gaps:
  - truth: "While the doctor types, the note is saved within 1 second, and typed text is never dropped without saying so"
    status: failed
    reason: "After 'Close without saving', the Phase 4 unsent-changes question can keep the window open. The editor stays mounted with givenUp = true, so every later write is skipped. The status stays 'Saving…', and Done closes the card and drops the text without a word."
    artifacts:
      - path: "src/components/VisitEditor.vue"
        issue: "givenUp is set in answer(true) and never cleared; write() then returns true without calling saveVisit"
      - path: "src/App.vue"
        issue: "askToClose() can return false after mayClose() has already returned true for 'Close without saving'"
    missing:
      - "Clear the give-up state when the window stays open (and on any new typing), so later text is saved"
      - "A test in App.test.ts: failed save, X, Close without saving, Keep open, type again, expect saveVisit"
  - truth: "After the app is force-closed mid-note, everything typed up to the last 1-2 seconds is still there (roadmap SC3)"
    status: failed
    reason: "Same root cause. Holds on the normal path; in the state above nothing typed after 'Keep open' is ever written, however long the app runs."
    artifacts:
      - path: "src/components/VisitEditor.vue"
        issue: "write() is a no-op while givenUp is true"
    missing:
      - "Fixed by the item above"
---

# Phase 3: Visit Notes Verification Report

**Phase Goal:** The doctor can write visit notes during the consultation and trust that they are saved
**Verified:** 2026-12-30T12:45:00Z
**Status:** gaps_found
**Re-verification:** Yes, because source files changed. The previous report had no gaps, so this was a full check.

One path now loses typed notes without telling the doctor. Phase 4 added a second question to closing the window, and Phase 3's editor does not expect the window to stay open after "Close without saving". Everything else still holds.

## The defect

Steps (reproduced with the in-memory adapter):

1. Write a note while saving fails (or a box holds more than 100,000 characters).
2. Press the window's X. Choose "Close without saving".
3. Because changes are unsent, a second dialog asks. Choose "Keep open" (or press Escape).
4. Saving works again. Type more text, wait, press Done.

Result:

| Check | Observed |
|-------|----------|
| `saveVisit` calls after step 3 | 0 |
| Status shown | "Saving…", for ever |
| After Done | card gone, stored visits `[]` |

The temporary test `typing after "Close without saving" then "Keep open" is still saved` failed with `expected 2 to be greater than 2`. It ran in a scratch copy; no source file was changed.

It needs a failed or over-limit save together with unsent changes that cannot be sent at once, so it should be rare. When it happens, all later text in that card is lost.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | SC1: New visit fills date and unit, three boxes grow, nothing stored before text | VERIFIED | `VisitList.vue` `add()`, unit from the session in `visits.rs`; tests pass |
| 2 | SC2: bold, italics, underline, bullets survive close and reopen | VERIFIED | `rich-text.ts` sanitizer, core storage tests, SQLite |
| 3 | SC3: force-close loses at most the last 1-2 s | FAILED | Normal path proven by the smoke run (UAT 1, later pass in 42ad572); fails in the state above |
| 4 | SC4: collapsed cards with date and preview, read-only until Edit, adding never changes an earlier one | VERIFIED | `VisitCard.vue`, `VisitList.test.ts`; Edit now re-reads the case file first |
| 5 | SC5: last footnote as a banner, one click copies last treatment | VERIFIED | `VisitEditor.vue` `reminder`, `repeat()`; tests pass |
| 6 | Stored-data rules: ids, 100,000 limit, dates, ordering, idempotent save, one statement | VERIFIED | `visits.rs`; 14 core visit tests pass. The new stamp rule only makes `updated_at` move forward |
| 7 | Sanitizer lets only the seven tags through, keeps Gujarati and emoji | VERIFIED | `rich-text.test.ts` |
| 8 | Toolbar and shortcuts act on the focused box, tool row stays in view | VERIFIED | Editor tests; headless Edge at HEAD shows the tool row under header and patient bar |
| 9 | Paste keeps allowed formatting only, over-limit paste refused, drop does nothing | VERIFIED | Editor tests; code unchanged |
| 10 | A second visit today at this unit is added only after a question | VERIFIED | `VisitList.vue` `newVisit`; tests pass |
| 11 | Load states, one writing card at a time, Done, untouched visit disappears | VERIFIED | `VisitList.vue`; tests pass |
| 12 | One save at a time, batched within 1 s, typed text never dropped silently | FAILED | See the defect |
| 13 | Saving/Saved/Not saved, Try again, text kept, over-limit names the box | VERIFIED | Editor tests |
| 14 | Leaving the case file saves first, and asks when the text cannot be saved | VERIFIED | `VisitEditor.vue` `mayLeave`; route tests. Navigation unmounts the editor, so the defect does not occur here |
| 15 | Closing the real window saves the note first | VERIFIED | `App.vue` calls `mayClose()` before counting; `App.test.ts`; smoke run in 42ad572 |
| 16 | Visit date is today in India, can move to a past day, never the future | VERIFIED | `applyDate`, `visits.rs`; tests pass |
| 17 | Long unbroken text wraps, no sideways scroll (backstop) | VERIFIED | Headless Edge at HEAD, 1024x640, 819x512, 683x427: sideways overflow 0 |
| 18 | Buttons and "From {date}" wrap without clipping (backstop) | VERIFIED | Same run: no clipped button or "From" text |

**Score:** 16/18 truths verified (rows 3 and 12 share one root cause)

Plan 03-04 also says closing "asks nothing" and the window closes at once where nothing is being written. Phase 4 now asks when changes are unsent. That is a later, planned change and is not counted as a gap.

### Required Artifacts and Key Links

`verify.artifacts` passed for all five plans (16 artifacts) and `verify.key-links` for all 17 links. Data reaches the cards, banner and Repeat button from real SQL through `list_visits`.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Web tests | `npm test` | 499 passed | PASS |
| Core visit tests | `cargo test -p icmed-core visits` | 14 passed | PASS |
| Close, keep open, type again | temporary vitest test in a scratch copy | no save | FAIL |
| Layout | headless Edge against the Vite preview | no overflow or clipping | PASS |
| Real app window | `node scripts/app-smoke.mjs` | not run (no full build allowed); last recorded pass is 42ad572, and only a bar CSS change in `src/` since (7e72d46) | SKIP (not run) |

No probes are declared for this phase.

### Requirements Coverage

The six IDs mapped to Phase 3 in REQUIREMENTS.md are exactly those claimed by the plans. None is orphaned.

| Requirement | Plans | Status | Evidence |
|-------------|-------|--------|----------|
| REQ-visit-entry | 01, 03, 05 | SATISFIED | rows 1, 10, 11, 16 |
| REQ-visit-history | 01, 03 | SATISFIED | rows 4, 6 |
| REQ-rich-text | 01, 02, 04 | SATISFIED | rows 2, 7, 8, 9 |
| REQ-auto-save | 01, 04 | BLOCKED | rows 3 and 12 |
| REQ-repeat-last-treatment | 05 | SATISFIED | row 5 |
| REQ-pinned-footnote | 05 | SATISFIED | row 5 |

REQUIREMENTS.md still marks REQ-auto-save Complete.

### Test Quality Audit

No skipped tests or circular expected values on Phase 3 requirements. Gap in coverage: the close tests in `App.test.ts` try a failed save only with "Stay on this page", never "Close without saving" followed by "Keep open".

### Open Items (not blocking)

| Item | Finding |
|------|---------|
| Review IN-01 | Still open. `mayLeave` hands the X the pending promise, so "Leave without saving" also closes the app |
| Stray "l" ("two daysl") | Cause still unknown. The editor has no key handler that inserts text, and the script types no "l" there. 04-01-SUMMARY records a similar stray "C" in one smoke run, also gone on rerun. A real keypress in the test window is likely but not proven |
| Redo after undoing Repeat | Does nothing; the button is enabled again |
| "From" date after moving the visit date | Accepted in UAT 8 |

No `TBD`, `FIXME`, `XXX` or `TODO` markers in the phase's source files. Decision coverage: 15 of 15 CONTEXT.md decisions honored.

## Human Verification

None new. UAT passed 29 of 29 before Phase 4 changed the close flow. Its acceptance of "never drops typed text without saying so" (UAT 7) no longer holds until the gap is fixed.

### Gaps Summary

One root cause: `givenUp` in `VisitEditor.vue` outlives a close that did not happen. The fix is small (clear it when the window stays open and when the doctor types again) and needs one test. No override is proposed or applied.

---

_Verified: 2026-12-30T12:45:00Z_
_Verifier: Claude (gsd-verifier)_
