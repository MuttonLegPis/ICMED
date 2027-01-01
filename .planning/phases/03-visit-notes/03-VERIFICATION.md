---
phase: 03-visit-notes
verified: 2027-01-01T17:12:22Z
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
  - "docs/windows-checklist-history.md"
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
  - "src/components/NotePreview.vue"
  - "src/components/VisitCard.vue"
  - "src/components/VisitEditor.test.ts"
  - "src/components/VisitEditor.vue"
  - "src/components/VisitList.test.ts"
  - "src/components/VisitList.vue"
  - "src/messages.ts"
  - "src/rich-text.test.ts"
  - "src/rich-text.ts"
  - "src/shortcuts.ts"
  - "src/styles/base.css"
  - "src/styles/tokens.css"
  - "src/test-setup.ts"
  - "src/views/CaseFileView.test.ts"
  - "src/views/CaseFileView.vue"
covered_digest: "v5:sha256:4cd4f9a65421602ea33d4ae1ca7361ebd65297f860d352b502307761c4f98dff"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: passed
  previous_score: 18/18
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 3: Visit Notes Verification Report

**Phase Goal:** The doctor can write visit notes during the consultation and trust that they are saved
**Verified:** 2027-01-01T17:12:22Z (HEAD 535e2bb)
**Status:** passed
**Re-verification:** Yes. The previous report was stale because `docs/windows-checklist.md`, a covered file, changed.

The goal still holds. No regression found.

## What changed since the previous report

`git diff 4bcc265..HEAD -- src src-tauri crates scripts` shows one line, a date in `crates/core/src/sync_tests.rs` (not a Phase 3 file). The other changes after 44a0c07 are the version 1.0.0-beta.1, `.gitignore`, the clinic day section of `docs/windows-checklist.md`, `docs/recheck.md`, planning files and a deleted test build. No Phase 3 product code changed.

## "Repeat last treatment works only once" (New plans.txt)

**It does not contradict any Phase 3 must-have. It is the specified behaviour.**

| Source | Text |
|--------|------|
| 03-05 must-have | "Repeat works once per opened card, so a double click cannot add the treatment twice" |
| 03-UI-SPEC section 7 | "The button is then disabled until the card is closed, so a double click cannot add it twice (DEFAULT)" |
| SC5 and REQ-repeat-last-treatment | One click copies the last Treatment into the new visit, where it can be edited. Met. |

What the code does (`VisitEditor.vue` `repeat()`, `input()`):

- After one press the button is disabled. Editing or deleting the added text by hand does not bring it back.
- Only undo (Ctrl+Z) back to the earlier text enables it again.
- Each new visit card starts with it enabled (`VisitList.vue` keys each card by visit id).
- After Done, the visit opens with Edit, which has no Repeat button at all (UI-SPEC section 6, tested).

If the doctor wants to press it again, that is a change request for the next milestone, not a Phase 3 gap. The rule was a planning default, not one of the CONTEXT.md decisions. The other lines in that note (icons, tooltip, less text) are change requests too.

The note is in the committed `New plans.txt`. The working copy is empty at the time of this check.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | SC1: New visit fills date and unit, three boxes grow, nothing stored before text | VERIFIED | `VisitList.vue` `add()`, `VisitEditor.vue` `write()`, `visits.rs` |
| 2 | SC2: bold, italics, underline, bullets survive close and reopen | VERIFIED | `rich-text.ts`; core storage tests; app smoke; user check A1 and K3 |
| 3 | SC3: force-close loses at most the last 1-2 s | VERIFIED | App smoke "force-close the app in the middle of a note"; last passed on 4bcc265, app code unchanged since |
| 4 | SC4: collapsed cards with date and preview, read-only until Edit, adding never changes an earlier one | VERIFIED | `VisitCard.vue`, `NotePreview.vue`, `VisitList.test.ts` |
| 5 | SC5: last footnote as a banner, one click copies last treatment | VERIFIED | `reminder`, `repeat()`; editor tests |
| 6 | Stored-data rules: ids, 100,000 limit, dates, ordering, idempotent save, one statement | VERIFIED | `visits.rs`; core tests |
| 7 | Sanitizer lets only the seven tags through, keeps Gujarati and emoji | VERIFIED | `rich-text.test.ts`; user check P7 |
| 8 | Toolbar and shortcuts act on the focused box, tool row stays in view | VERIFIED | Editor tests; app smoke; user check K3 |
| 9 | Paste keeps allowed formatting only, over-limit paste refused, drop does nothing | VERIFIED | `paste()`, `fits()`; editor tests; app smoke |
| 10 | A second visit today at this unit is added only after a question | VERIFIED | `VisitList.vue` `newVisit`; tests; app smoke |
| 11 | Load states, one writing card at a time, Done, untouched visit disappears | VERIFIED | `VisitList.vue` `load`, `close`, `once` |
| 12 | One save at a time, batched within 1 s, typed text never dropped silently | VERIFIED | `save()` queue and timer; editor tests; `show()` keeps the written card |
| 13 | Saving/Saved/Not saved, Try again, text kept, over-limit names the box | VERIFIED | `write()`; editor tests, including the Ctrl+S failure cases |
| 14 | Leaving the case file saves first, and asks when the text cannot be saved | VERIFIED | `mayLeave()` on route leave and update; `App.test.ts` |
| 15 | Closing the real window saves the note first | VERIFIED | `setBeforeClose` and `App.vue`; app smoke close mid-note; user check A7 |
| 16 | Visit date is today in India, can move to a past day, never the future | VERIFIED | `applyDate()`; editor and core tests |
| 17 | Long unbroken text wraps, no sideways scroll (backstop) | VERIFIED | Observed by a person: 03-UAT 2, and K6/K7 at 125% and 150% |
| 18 | Buttons and "From {date}" wrap without clipping (backstop) | VERIFIED | Same observations |

**Score:** 18/18 truths verified (0 present, behavior-unverified)

The D-09, D-10, D-11, D-14, double-click and over-limit Repeat truths in 03-05-PLAN are covered by rows 5 and 16 and by the tests at `VisitEditor.test.ts` "The footnote banner and Repeat last treatment". The prohibition (no earlier treatment without a press, its date always shown) holds: `repeat()` runs only from the button, and "From {date}" sits beside it.

### Advisory (New Scope, Unevidenced)

None.

### Required Artifacts and Key Links

Rerun now. `verify.key-links`: all 17 links pass. `verify.artifacts`: 15 of 16 pass. The one miss is `docs/windows-checklist.md`, which no longer contains "Visit notes" because the section moved to `docs/windows-checklist-history.md`. The content exists, so it is not a gap.

### Behavioral Spot-Checks

Not rerun by this verifier.

| Check | Result | Status |
|-------|--------|--------|
| `npm run verify` on 535e2bb (reported by the caller) | 849 app, 116 Worker, 236 core, 17 script tests, clippy passed | PASS |
| App smoke and core-integration (previous report, on 4bcc265) | passed, 11/11 | PASS |

No probes are declared for this phase.

### Requirements Coverage

| Requirement | Plans | Status | Evidence |
|-------------|-------|--------|----------|
| REQ-visit-entry | 01, 03, 05 | SATISFIED | rows 1, 10, 11, 16 |
| REQ-visit-history | 01, 03 | SATISFIED | rows 4, 6 |
| REQ-rich-text | 01, 02, 04 | SATISFIED | rows 2, 7, 8, 9 |
| REQ-auto-save | 01, 04 | SATISFIED | rows 3, 12, 13, 14, 15 |
| REQ-repeat-last-treatment | 05 | SATISFIED | row 5 |
| REQ-pinned-footnote | 05 | SATISFIED | row 5 |

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX` or `TODO` markers in the source, scripts or checklists.

### Open Items (not blocking)

| Item | Finding |
|------|---------|
| Repeat once per card | Wanted change in `New plans.txt`, see above |
| Redo after undoing Repeat | Does nothing |
| Stray "l" ("two daysl") | No known cause |
| "From" date after moving the visit date | Accepted in UAT 8 |
| `03-VALIDATION.md` | Still reads `nyquist_compliant: false`, set during an earlier gap |
| `docs/windows-checklist.md` | Still covered here, so recording clinic day results in it will mark this report stale again |

### Decision Coverage

15 of 15 CONTEXT.md decisions honored.

## Human Verification

None new. Earlier user acceptances stand: no Phase 3 code changed since.

---

_Verified: 2027-01-01T17:12:22Z_
_Verifier: Claude (gsd-verifier)_
