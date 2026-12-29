---
phase: 03-visit-notes
plan: 02
subsystem: ui
tags: [vue, contenteditable, execCommand, paste, sanitizer, sticky, webview2]

requires:
  - phase: 03-visit-notes
    provides: VisitEditor, sanitize, plainText and BOX_LIMIT from plan 01
provides:
  - Formatting toolbar (Bold, Italic, Underline, Bullet list) on the writing card
  - bullet() in src/rich-text.ts, which keeps the caret
  - Paste through the sanitizer with the box limit, drops prevented
  - TEXT_NOT_ADDED in src/messages.ts
  - --bar-height, --toolbar-height and the html scroll padding
affects: [03-03, 03-04, 03-05]

actuals:
  tokens: 41000
  basis: touched
  tasks: 3
  commits: 5
plan_head_before: 7c5aca08fa2a23508e9fa9741005ec039812a85e
plan_head_after: c39160458ac19b2fe144d7a4989722fc78a5101c

tech-stack:
  added: []
  patterns:
    - "Sticky elements read --bar-height and --toolbar-height; html scroll-padding-top is their sum"

key-files:
  created:
    - src/components/VisitEditor.test.ts
  modified:
    - src/components/VisitEditor.vue
    - src/rich-text.ts
    - src/rich-text.test.ts
    - src/messages.ts
    - src/test-setup.ts
    - src/styles/tokens.css
    - src/styles/base.css
    - src/views/CaseFileView.vue
    - src/views/CaseFileView.test.ts
    - scripts/app-smoke.mjs

key-decisions:
  - "bullet() counts the caret from the paragraph start, not the visual line start, because the bullet indent moves where long lines wrap"
  - "A paste is measured as it will be stored; plain text counts its escaped length and line breaks"
  - "A pasted HTML fragment with no text (a copied image) inserts nothing, without falling back to plain text"

patterns-established:
  - "Editing behaviour is checked in the real window by scripts/app-smoke.mjs; jsdom tests only check which command is called"

requirements-completed: [REQ-rich-text]

coverage:
  - id: D1
    description: "Toolbar and Ctrl+B, Ctrl+I, Ctrl+U format the box being written, and a bullet keeps the caret, also on a wrapped line"
    requirement: REQ-rich-text
    verification:
      - kind: unit
        ref: "src/components/VisitEditor.test.ts"
        status: pass
      - kind: e2e
        ref: "node scripts/app-smoke.mjs"
        status: pass
    human_judgment: false
  - id: D2
    description: "Paste keeps bold, italics, underline and bullet lists only, is refused over 100,000 characters, and drops are prevented"
    requirement: REQ-rich-text
    verification:
      - kind: unit
        ref: "src/components/VisitEditor.test.ts"
        status: pass
      - kind: e2e
        ref: "node scripts/app-smoke.mjs"
        status: pass
    human_judgment: false
  - id: D3
    description: "Formatting is still there after the app is stopped and opened again, and stored note text holds only allowed tags without attributes"
    requirement: REQ-rich-text
    verification:
      - kind: e2e
        ref: "node scripts/app-smoke.mjs"
        status: pass
    human_judgment: false
  - id: D4
    description: "The tool row stays under the patient bar and never covers the caret"
    requirement: REQ-rich-text
    verification:
      - kind: e2e
        ref: "node scripts/app-smoke.mjs"
        status: pass
    human_judgment: false
  - id: D5
    description: "Look of the toolbar and pressed state, and a paste from real Word and a browser"
    requirement: REQ-rich-text
    verification: []
    human_judgment: true
    rationale: "No test asserts appearance, and the Word paste in the smoke test is hand-made HTML, not Word's clipboard"

duration: 7min
completed: 2026-12-30
status: complete
---

# Phase 3 Plan 02: Toolbar and paste rules Summary

**The writing card has Bold, Italic, Underline and Bullet list in a sticky tool row, and everything pasted goes through the sanitizer, checked in the real window before and after a restart.**

## Performance

- **Duration:** 7 min
- **Started:** 2026-12-29T20:05:27Z
- **Completed:** 2026-12-29T20:12:44Z
- **Tasks:** 3
- **Files modified:** 11

## Accomplishments

- Toolbar and shortcuts act on the box that last had focus, keeping its selection.
- Paste keeps only the allowed formatting; an oversized paste is refused under its box.
- Formatting survives a forced stop and restart, and only allowed tags reach `clinic.db`.
- The tool row stays under the patient bar and clear of the caret.

## Task Commits

1. **Task 1: Toolbar, shortcuts and tool row** - `4aff985` (test), `e5f69bd` (feat)
2. **Task 2: Paste rules** - `e0269aa` (test), `e109895` (feat)
3. **Task 3: Real window check** - `c391604` (fix)

**Plan metadata:** the commit that adds this file.

## TDD record

- Task 1 RED: 9 tests failed (8 new editor tests and the changed bar-height test), 10 passed.
- Task 2 RED: the 6 new paste and drop tests failed, the 8 toolbar tests passed.

## Verification

- `npm run verify` exited 0: 284 web tests, 82 Worker tests, 110 core tests, clippy clean.
- `npm run app:build && node scripts/app-smoke.mjs` ended with `app smoke passed`. No app process or listener on port 8787 was left. The script deletes the development data folder (`com.icmed.clinic.dev`), not the installed app's.

## Decisions Made

See `key-decisions` above.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Bullet list moved the caret on a wrapped line**
- **Found during:** Task 3
- **Issue:** With the researched recipe (`lineboundary`), a caret 400 characters into a wrapped line came back near the start of the text. WebView2 puts the caret at the paragraph start.
- **Fix:** Count and restore from `paragraphboundary`.
- **Files modified:** src/rich-text.ts, src/rich-text.test.ts
- **Verification:** the wrapped-line expectation in the smoke test failed before and passes after.
- **Committed in:** `c391604`

**2. [Rule 2 - Missing critical] Nothing checked that the tool row leaves the caret visible**
- **Found during:** Task 3
- **Issue:** That scrolling respects the scroll padding was only an assumption (research A4).
- **Fix:** Added a smoke expectation for typing below the window and moving back up. No app change was needed.
- **Files modified:** scripts/app-smoke.mjs
- **Committed in:** `c391604`

**Total deviations:** 2 (1 bug, 1 missing check). No scope change.

## Issues Encountered

None.

## Known limits

- A paste over selected text in a nearly full box can be refused, because the replaced selection is counted (marked `shortcut:` in `VisitEditor.vue`).
- Edit does not exist yet, so the scroll for an edited card is not exercised (03-03).

## User Setup Required

None.

## Next Phase Readiness

- 03-04 adds the typed-text limit; 03-05 can use `TEXT_NOT_ADDED` for Repeat.
- For 03-03: `focus()` scrolls to the top when `isNew` is true, so Edit of a card added earlier in the same visit to the page must pass `is-new` as false.

## Self-Check: PASSED

The created test file and the five task commits exist; the coverage block parses.

---
*Phase: 03-visit-notes*
*Completed: 2026-12-30*
