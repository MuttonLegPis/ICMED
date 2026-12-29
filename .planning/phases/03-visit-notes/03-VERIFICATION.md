---
phase: 03-visit-notes
verified: 2026-12-29T21:10:30Z
status: human_needed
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
covered_digest: "v5:sha256:b33e2e7db291c358a7e1682b08ba7c7bbb29d4e19531f9af612b8e55c0dbb1c3"
behavior_unverified: 2
overrides_applied: 0
behavior_unverified_items:
  - truth: "After the real app is force-closed mid-note, everything typed up to the last 1-2 seconds is still there"
    test: "Allow one run of npm run app:build && node scripts/app-smoke.mjs. It deletes the development data folder com.icmed.clinic.dev."
    expected: "The step 'force-close the app in the middle of a note' passes: no word typed more than 2 s before the stop is lost."
    why_human: "Only the smoke test force-closes the real app. It has not been run since the last code changes."
  - truth: "Closing the real window mid-note saves first, and the window closes by itself on screens where nothing is being written"
    test: "The same smoke run, or close the development build with the X button mid-note and again on Home."
    expected: "The process ends within 10 s both times, and the last word typed is there after reopening."
    why_human: "Unit tests mock the Tauri close event and permission. Only a real window proves them."
human_verification:
  - test: "Allow one run of npm run app:build && node scripts/app-smoke.mjs. It deletes the development data folder com.icmed.clinic.dev."
    expected: "The last line is 'app smoke passed', including force-close mid-note, close mid-note and close on Home."
    why_human: "Running it needs your consent, because it deletes data."
  - test: "Run `npm run dev`, open http://localhost:1420/?locked in Edge and log in with preview-only (this preview holds only what you type). Register a patient, write a visit with a line of 200 letters without a space and a footnote of several lines, press Done, then New visit and Add second visit. Look at the page at 1024x640, then at 125% and 150% zoom, and scroll through a long note."
    expected: "Long text wraps, buttons and the \"From\" date are never cut off, there is no sideways scrolling, the toolbar row stays just under the patient bar, and the caret never hides behind it."
    why_human: "The plan's check. The verifier saw no overflow or clipping in headless Edge at those sizes; the look and the scrolling still need a person."
  - test: "In the same preview use only the keyboard: write a visit with a bullet list and bold text, change its date, press Done, open an older visit and edit it."
    expected: "Every control can be reached and shows a focus ring, focus always lands somewhere sensible, and \"Saving…\", \"Saved\" and the messages read well to the doctor."
    why_human: "Whether writing feels quick and the wording is clear is a judgment."
  - test: "Follow section 11 of docs/windows-checklist.md in the development build it describes, with an invented patient. Do not use the installed app: a test patient there would later be sent to the real records."
    expected: "Each line shows its expected result, above all the paste from Word, Ctrl+U, and the note that is still there after ending the app in Task Manager."
    why_human: "Real Word clipboard content, WebView2's own shortcuts and an input method cannot be driven by the test script."
  - test: "Prohibition 1: confirm that the app never shows Saved while typed text is not yet written."
    expected: "Accept or reject. Verifier's non-authoritative judgment: holds for the note boxes (typed/kept counters). A new date in the date field is not applied until the field loses focus, so the status still reads Saved until then."
    why_human: "Judgment-tier prohibition (unverified-prohibition, human review recommended)."
  - test: "Prohibition 2: confirm that the app never cuts, corrects or drops typed text without saying so."
    expected: "Accept or reject. Verifier's non-authoritative judgment: holds (spellcheck off, nothing truncated, over-limit and failed saves keep the text and say so)."
    why_human: "Judgment-tier prohibition (unverified-prohibition, human review recommended)."
  - test: "Prohibition 3: confirm that an earlier treatment enters a visit only by the button, and its source date is always shown."
    expected: "Accept or reject. Verifier's non-authoritative judgment: holds except one edge. If the visit date is moved back after Repeat, the 'From' date is picked again (or disappears) while the box keeps the treatment taken from the first source."
    why_human: "Judgment-tier prohibition with one edge case to accept or fix."
  - test: "Prohibition 4: confirm that an earlier footnote is never shown without its date or cut short."
    expected: "Accept or reject. Verifier's non-authoritative judgment: holds (dated title, no height limit, seen in headless Edge)."
    why_human: "Judgment-tier prohibition (unverified-prohibition, human review recommended)."
---

# Phase 3: Visit Notes Verification Report

**Phase Goal:** The doctor can write visit notes during the consultation and trust that they are saved
**Verified:** 2026-12-29T21:10:30Z
**Status:** human_needed
**Re-verification:** No, initial verification

The product code for all five roadmap criteria is present, wired and passes its tests. No product defect that blocks the goal was found. Two real-window behaviours are not proven at HEAD, because the smoke test has not been run since the last code changes.

## Goal Achievement

### Observable Truths

Roadmap success criteria are rows 1 to 5. Plan truths that restate them are merged into them.

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | SC1: New visit fills date and unit, three boxes grow, nothing stored before text | VERIFIED | `VisitList.vue:90-96`, `VisitEditor.vue:101`, unit taken from the session in `visits.rs:110`; tests "New visit shows three labelled boxes ... stores nothing", "a new visit with %s is never stored"; min-height only, no maximum |
| 2 | SC2: bold, italics, underline, bullets survive close and reopen | VERIFIED | `sanitize` keeps the seven tags, core test `text_is_stored_exactly`, `rich-text.test.ts`, SQLite persistence |
| 3 | SC3: force-close loses at most the last 1-2 s | PRESENT_BEHAVIOR_UNVERIFIED | 1 s maximum wait (`VisitEditor.vue:129`) tested with fake timers, `synchronous=FULL` (`db.rs:31`); no test run here force-closes the app |
| 4 | SC4: collapsed cards with date and preview, read-only until Edit, adding never changes an earlier one | VERIFIED | `VisitCard.vue`, `VisitList.test.ts` (ordering, previews, Edit, "editing one visit sends only its id"), core `a_save_leaves_every_other_row_as_it_was` |
| 5 | SC5: last footnote as a banner, one click copies last treatment | VERIFIED | `VisitEditor.vue:62-69, 214-221, 330-333`, `rich-text.ts:98-110`; editor tests; seen working in headless Edge. After an undo the button can be pressed again (WR-01), so a double click still cannot add twice |
| 6 | Stored-data rules: ids, 100,000 limit, dates, ordering, idempotent save, one statement, empty text keeps the row | VERIFIED | `visits.rs`, all `visits::` tests pass, `on_ist_date` test |
| 7 | Sanitizer lets only the seven tags through, keeps word boundaries and Gujarati/emoji | VERIFIED | `rich-text.ts`, `rich-text.test.ts`, including the guard that every `v-html` is sanitized |
| 8 | Toolbar and shortcuts act on the focused box, bullet keeps the caret, tool row stays in view | VERIFIED | Editor tests; Gujarati and emoji bullet checked in headless Edge at HEAD |
| 9 | Paste keeps allowed formatting only, over-limit paste refused, drop does nothing | VERIFIED | `VisitEditor.vue:189-210, 395-396`; paste and drop tests |
| 10 | A second visit today at this unit is added only after a question | VERIFIED | `VisitList.vue:106-130`; tests for both units and the India day edge |
| 11 | Load states, one writing card at a time, Done, untouched visit disappears | VERIFIED | `VisitList.vue:31-86`; tests |
| 12 | One save at a time, batched within 1 s, unchanged content writes nothing | VERIFIED | `VisitEditor.vue:84-130`; tests "one save at a time", "three changes ... one save", "nothing changed writes nothing" |
| 13 | Saving/Saved/Not saved, Try again, text kept, over-limit names the box | VERIFIED | `VisitEditor.vue:93-98, 112-115, 369-373`; tests |
| 14 | Leaving the case file saves first, and asks when the text cannot be saved | VERIFIED | `VisitEditor.vue:167-182, 316, 400-407`; route tests |
| 15 | Closing the real window saves first and closes by itself | PRESENT_BEHAVIOR_UNVERIFIED | `App.vue:51-59`, `before-close.ts`, `desktop.ts`, `core:window:allow-destroy` all wired; tests use mocked IPC |
| 16 | Visit date is today in India, can move to a past day, never the future | VERIFIED | `VisitEditor.vue:133-142, 319-323`, `visits.rs:122`; date tests in core and web |
| 17 | Long unbroken text wraps, no sideways scroll at 1024x640 and 150% (backstop) | VERIFIED | Observed in headless Edge preview at 1024x640, 819x512 and 683x427: sideways overflow 0 |
| 18 | Buttons and "From {date}" wrap without clipping (backstop) | VERIFIED | Same run: no clipped button or "From" text; screenshots looked at |

**Score:** 16/18 truths verified (2 present, behavior-unverified)

Rows 17 and 18 were seen in the Chromium preview, not in the WebView2 window with Windows display scaling.

### Deferred Items

| # | Item | Addressed In | Evidence |
|---|------|--------------|----------|
| 1 | Formatting survives syncing (second half of REQ-rich-text) | Phase 4 | Success criterion 2: "appears at the other, formatting intact" |

### Required Artifacts and Key Links

`verify.artifacts` and `verify.key-links` passed for all five plans (17 of 17 links). The main files were also read.

| Artifact | Status | Details |
|----------|--------|---------|
| `crates/core/src/visits.rs` | VERIFIED | Real SQL, bound values, registered through `commands.rs` and `generate_handler!` |
| `src/rich-text.ts` | VERIFIED | Used by card, editor and list |
| `src/components/VisitList.vue`, `VisitEditor.vue`, `VisitCard.vue` | VERIFIED | Rendered from `CaseFileView.vue` |
| `src/before-close.ts` | VERIFIED | Set by the editor, read by `App.vue` |
| `src-tauri/capabilities/default.json` | VERIFIED | Exactly `core:default` and `core:window:allow-destroy` |
| `docs/windows-checklist.md` | VERIFIED | Section 11 present |
| `scripts/app-smoke.mjs` | VERIFIED (not run) | Ctrl+Z assertion updated in `2348a39`; syntax check passes |

### Data-Flow Trace

| Artifact | Data | Source | Real data | Status |
|----------|------|--------|-----------|--------|
| `VisitList.vue` / `VisitCard.vue` | `visits` | `listVisits` to `list_visits` to `SELECT ... FROM visits JOIN case_files` | Yes | FLOWING |
| `VisitEditor.vue` banner and Repeat | `others` | the same list, without the open visit | Yes | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Full suite | `npm run verify` | exit 0: build, 7 script tests, 370 web, 82 Worker, Rust tests, clippy | PASS |
| Visit flow in a real Chromium engine | verifier's script: Vite preview (in-memory adapter) in headless Edge | Repeat, undo, Gujarati and emoji bullet, layouts as described above | PASS |
| Real app window | `node scripts/app-smoke.mjs` | not run: it deletes the development data folder | SKIP (not run) |

### Probe Execution

No probes are declared or present for this phase.

### Requirements Coverage

The six IDs in REQUIREMENTS.md for Phase 3 are exactly those claimed by the plans. None is orphaned.

| Requirement | Plans | Status | Evidence |
|-------------|-------|--------|----------|
| REQ-visit-entry | 01, 03, 05 | SATISFIED | rows 1, 10, 11, 16 |
| REQ-visit-history | 01, 03 | SATISFIED | rows 4, 6 |
| REQ-rich-text | 01, 02, 04 | SATISFIED (sync half is Phase 4) | rows 2, 7, 8, 9 |
| REQ-auto-save | 01, 04 | NEEDS HUMAN | rows 12-14 verified; rows 3 and 15 not proven in the real window |
| REQ-repeat-last-treatment | 05 | SATISFIED | row 5 |
| REQ-pinned-footnote | 05 | SATISFIED | row 5 |

REQUIREMENTS.md already marks all six Complete; REQ-auto-save is not yet fully proven.

### Test Quality Audit

| Item | Result |
|------|--------|
| Skipped tests on phase requirements | None. The one `#[ignore]` (`worker_integration.rs`) is not a Phase 3 test |
| Circular expected values | None found |
| Out-of-date assertions | None found. `app-smoke.mjs:433` was corrected in `2348a39` |

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO` or stub markers in the source. One documented `shortcut:` comment (`VisitEditor.vue:205`, paste over a selection in a nearly full box).

| Item | Severity | Impact |
|------|----------|--------|
| Review IN-01: the window's X reuses an open "Leave without saving" dialog | Info | Still open; the choice then also closes the app |
| Redo (Ctrl+Y) after undoing Repeat does nothing | Info | The button is enabled again, so it can be pressed |
| "From" date changes if the visit date is moved after Repeat | Info | See prohibition 3 |

### Decision Coverage

All trackable CONTEXT.md decisions are honored by shipped artifacts (15 of 15).

### Human Verification Required

### 1. Run the smoke test

**Test:** Allow one run of `npm run app:build && node scripts/app-smoke.mjs`. It deletes the development data folder com.icmed.clinic.dev.
**Expected:** The last line is "app smoke passed", including force-close mid-note, close mid-note and close on Home. This settles truths 3 and 15.
**Why human:** Running it needs your consent, because it deletes data.

### 2. Layout and zoom in the preview

**Test:** Run `npm run dev`, open http://localhost:1420/?locked in Edge and log in with preview-only (this preview holds only what you type). Register a patient, write a visit with a line of 200 letters without a space and a footnote of several lines, press Done, then New visit and Add second visit. Look at the page at 1024x640, then at 125% and 150% zoom, and scroll through a long note.
**Expected:** Long text wraps, buttons and the "From" date are never cut off, there is no sideways scrolling, the toolbar row stays just under the patient bar, and the caret never hides behind it.
**Why human:** The plan's check. No overflow or clipping was seen headless; the look and the scrolling still need a person.

### 3. Keyboard only

**Test:** In the same preview use only the keyboard: write a visit with a bullet list and bold text, change its date, press Done, open an older visit and edit it.
**Expected:** Every control can be reached and shows a focus ring, focus always lands somewhere sensible, and "Saving…", "Saved" and the messages read well to the doctor.
**Why human:** Whether writing feels quick and the wording is clear is a judgment.

### 4. Windows checklist, section 11

**Test:** Follow section 11 of `docs/windows-checklist.md` in the development build it describes, with an invented patient. Do not use the installed app: a test patient there would later be sent to the real records.
**Expected:** Each line shows its expected result, above all the paste from Word, Ctrl+U, and the note that is still there after ending the app in Task Manager.
**Why human:** Real Word clipboard content, WebView2's own shortcuts and an input method cannot be driven by the test script.

### 5-8. Prohibitions (accept or reject each)

The judgments below are mine and are not authoritative.

| # | Must not | Judgment |
|---|----------|----------|
| 5 | Show "Saved" while typed text is unwritten | Holds for the boxes. A new date is applied only when the date field loses focus, so "Saved" stays until then |
| 6 | Cut, correct or drop typed text silently | Holds |
| 7 | Add an earlier treatment without the button, or without showing its date | Holds, except: moving the visit date after Repeat re-picks or removes the "From" date while the old text stays |
| 8 | Show an earlier footnote undated or cut short | Holds |

### Gaps Summary

No gaps that need a gap-closure plan. Before user testing, run the smoke test, then do the other checks above.

---

_Verified: 2026-12-29T21:10:30Z_
_Verifier: Claude (gsd-verifier)_
