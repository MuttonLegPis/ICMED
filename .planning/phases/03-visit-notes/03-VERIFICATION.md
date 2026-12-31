---
phase: 03-visit-notes
verified: 2026-12-31T06:16:48Z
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
covered_digest: "v5:sha256:f7faa10b4cdd7bb1949d8abe94a581a111759dc0b95007ba5af8abf3b128908c"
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
**Verified:** 2026-12-31T06:16:48Z
**Status:** passed
**Re-verification:** Yes. The previous report was stale because Phases 4 to 6, then commits faf6b01 to 4bcc265, changed covered files.

The goal still holds on the current code. No regression found.

## What later phases changed (deliberate, not regressions)

| Change | Effect on Phase 3 |
|--------|-------------------|
| Trash (Phase 6) | A save now goes into a visit or case file that is in Trash, and it stays in Trash. Before, the save was refused. The open card stays, says it was moved, and keeps the typed text. |
| Delete and Print | New buttons on cards and the writing card. Typed text is saved before the delete question or the print. |
| Ctrl+S, Ctrl+N, Ctrl+P (Phase 5 and 6) | Ctrl+S says "Saved" only after `flush()` succeeds, and never with a bad date on screen. |
| Search (Phase 5) | Going from one patient to another is guarded by `onBeforeRouteUpdate`, so the card saves or asks first. |
| Collapsed card | The preview moved to `NotePreview.vue`, with the same rules. |
| Closing (Phase 4) | Unsent changes are now asked about after the note is saved. |
| Unchanged save (d4f100c) | A save that changes no value writes nothing and answers with the stored visit, so it cannot beat the other unit's edit. Another patient's id is still refused. Test `saving_the_same_text_again_writes_nothing`. |
| Leave question (d0e151b) | If the window X asks while the question is open, its button changes to "Close without saving". Test in `App.test.ts`. |
| Case file (cecdf6f) | Choosing from search a case file that failed to open reads it again. Test in `App.test.ts`. |
| Checklist | `docs/windows-checklist.md` was rewritten for this round. Section 11 (visit notes) is now in `docs/windows-checklist-history.md`, its note checks ticked. |

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | SC1: New visit fills date and unit, three boxes grow, nothing stored before text | VERIFIED | `VisitList.vue` `add()`, `VisitEditor.vue` `write()`, `visits.rs` |
| 2 | SC2: bold, italics, underline, bullets survive close and reopen | VERIFIED | `rich-text.ts`; core storage tests; app smoke; user check A1 and K3 |
| 3 | SC3: force-close loses at most the last 1-2 s | VERIFIED | App smoke "force-close the app in the middle of a note" fails on any word older than 2 s; passed today |
| 4 | SC4: collapsed cards with date and preview, read-only until Edit, adding never changes an earlier one | VERIFIED | `VisitCard.vue`, `NotePreview.vue`, `VisitList.test.ts` |
| 5 | SC5: last footnote as a banner, one click copies last treatment | VERIFIED | `reminder`, `repeat()`; editor tests |
| 6 | Stored-data rules: ids, 100,000 limit, dates, ordering, idempotent save, one statement | VERIFIED | `visits.rs` `check`, `LIST`, `SAVE`; core tests |
| 7 | Sanitizer lets only the seven tags through, keeps Gujarati and emoji | VERIFIED | `rich-text.test.ts`; user check P7 |
| 8 | Toolbar and shortcuts act on the focused box, tool row stays in view | VERIFIED | Editor tests; app smoke; user check K3 |
| 9 | Paste keeps allowed formatting only, over-limit paste refused, drop does nothing | VERIFIED | `paste()`, `fits()`; editor tests; app smoke paste from Word |
| 10 | A second visit today at this unit is added only after a question | VERIFIED | `VisitList.vue` `newVisit`; tests; app smoke |
| 11 | Load states, one writing card at a time, Done, untouched visit disappears | VERIFIED | `VisitList.vue` `load`, `close`, `once` |
| 12 | One save at a time, batched within 1 s, typed text never dropped silently | VERIFIED | Editor tests "saved every second", "within one second make one save", "one save at a time"; `show()` keeps the written card |
| 13 | Saving/Saved/Not saved, Try again, text kept, over-limit names the box | VERIFIED | `write()`; editor tests, including the Ctrl+S failure cases |
| 14 | Leaving the case file saves first, and asks when the text cannot be saved | VERIFIED | `guard` on leave and update; `App.test.ts` "with a failing save, another patient asks first" |
| 15 | Closing the real window saves the note first | VERIFIED | `App.vue` `askToClose` calls `mayClose()` first; app smoke close mid-note; user check A7 |
| 16 | Visit date is today in India, can move to a past day, never the future | VERIFIED | `applyDate`; editor and core tests |
| 17 | Long unbroken text wraps, no sideways scroll (backstop) | VERIFIED | Observed by a person: 03-UAT 2, and K6/K7 with the writing card at 125% and 150% |
| 18 | Buttons and "From {date}" wrap without clipping (backstop) | VERIFIED | Same observations; K6/K7 were made with the added Print button |

**Score:** 18/18 truths verified (0 present, behavior-unverified)

### Advisory (New Scope, Unevidenced)

None.

### Required Artifacts and Key Links

`verify.key-links`: all 17 links pass. `verify.artifacts`: 15 of 16 pass. The one miss is `docs/windows-checklist.md`, which no longer contains "Visit notes" because the section moved to `docs/windows-checklist-history.md`. The content exists, so it is not a gap.

### Behavioral Spot-Checks

Not rerun here. These ran today on the final code (4bcc265), as reported by the caller.

| Check | Result | Status |
|-------|--------|--------|
| `npm run verify` | 849 web, 116 Worker, 236 Rust passed | PASS |
| core-integration | 11/11 | PASS |
| App smoke | passed | PASS |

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

### Test Quality Audit

No skipped tests on Phase 3 requirements. The ignored Rust tests are the Worker integration tests (run today through core-integration) and a large seeding test. The "Keep open" path after a failed save and "Close without saving" now has a test through `App.vue` (fc4ee7d): the card asks again, then saves on Done.

### Open Items (not blocking)

| Item | Finding |
|------|---------|
| Hand checks | The user's "all as expected" was on a build from commit 0590907. Later changes on Phase 3 screens are the compare after the first load, unused CSS removed, the three changes above and the unchanged save. Automated tests cover the behaviour, so no new hand check is raised. |
| Stray "l" ("two daysl") | No known cause |
| Redo after undoing Repeat | Does nothing |
| "From" date after moving the visit date | Accepted in UAT 8 |
| `03-VALIDATION.md` | Still reads `nyquist_compliant: false`, set during an earlier gap |

No `TBD`, `FIXME`, `XXX` or `TODO` markers in the source.

### Decision Coverage

15 of 15 CONTEXT.md decisions honored.

## Human Verification

None new.

---

_Verified: 2026-12-31T06:16:48Z_
_Verifier: Claude (gsd-verifier)_
