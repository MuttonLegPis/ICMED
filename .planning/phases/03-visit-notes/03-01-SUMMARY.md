---
phase: 03-visit-notes
plan: 01
subsystem: ui
tags: [tauri, vue, sqlite, contenteditable, sanitizer, auto-save]

requires:
  - phase: 02-patients-and-case-files
    provides: case file page, patients and case_files rows, adapter pattern, app smoke test
provides:
  - list_visits and save_visit (core, Tauri commands, desktop and memory adapters)
  - sanitize, plainText and BOX_LIMIT in src/rich-text.ts
  - VisitList, VisitEditor (flush, focus, saved, done) and VisitCard on the case file
  - time::on_ist_date
affects: [03-02, 03-03, 03-04, 03-05, phase-4-sync, phase-6-print]

actuals:
  tokens: 61108
  basis: touched
  tasks: 3
  commits: 5

tech-stack:
  added: []
  patterns:
    - "Save queue: draft object filled on input, one write at a time, 1 s maximum wait"
    - "Every v-html value is sanitize(...), guarded by a test over the sources"

key-files:
  created:
    - crates/core/src/visits.rs
    - src/rich-text.ts
    - src/rich-text.test.ts
    - src/components/VisitList.vue
    - src/components/VisitList.test.ts
    - src/components/VisitEditor.vue
    - src/components/VisitCard.vue
  modified:
    - crates/core/src/time.rs
    - crates/core/src/lib.rs
    - src-tauri/src/commands.rs
    - src-tauri/src/lib.rs
    - src/adapters/DataAdapter.ts
    - src/adapters/desktop.ts
    - src/adapters/desktop.test.ts
    - src/adapters/memory.ts
    - src/views/CaseFileView.vue
    - src/views/CaseFileView.test.ts
    - src/messages.ts
    - src/styles/tokens.css
    - src/styles/base.css
    - scripts/app-smoke.mjs

key-decisions:
  - "A box with no text is stored as empty (NULL), so formatting around nothing never reaches the database"
  - "All block elements in pasted HTML become div and hr becomes br, beyond the list in UI-SPEC section 9, so words of neighbouring blocks never join"
  - "New visit while a writing card is open saves and closes it first; an untouched one is replaced"
  - "newestVisitFirst in DataAdapter.ts is the one page-side copy of the list order"

patterns-established:
  - "Note text carries the class rich-text, styled globally in base.css"

requirements-completed: [REQ-visit-entry, REQ-visit-history, REQ-auto-save, REQ-rich-text]

coverage:
  - id: D1
    description: "A note typed in the real app window saves itself and is in the case file after a forced stop"
    requirement: REQ-auto-save
    verification:
      - kind: e2e
        ref: "node scripts/app-smoke.mjs"
        status: pass
    human_judgment: false
  - id: D2
    description: "New visit opens three labelled boxes, stores nothing until a box has text, and takes today's India date and the session unit"
    requirement: REQ-visit-entry
    verification:
      - kind: unit
        ref: "src/components/VisitList.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Core listing and saving with every stored-data rule: ids, lengths, dates, other rows untouched, locked app refused"
    requirement: REQ-visit-history
    verification:
      - kind: unit
        ref: "cargo test -p icmed-core --lib visits::"
        status: pass
    human_judgment: false
  - id: D4
    description: "Sanitizer lets only the seven allowed tags without attributes through, for pasted and hostile input"
    requirement: REQ-rich-text
    verification:
      - kind: unit
        ref: "src/rich-text.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "Look and feel of the Visits section and the writing card"
    requirement: REQ-visit-entry
    verification: []
    human_judgment: true
    rationale: "Layout and ease of writing are not asserted by any test; the toolbar and collapsed cards arrive in later plans"

duration: 8min
completed: 2026-12-30
status: complete
---

# Phase 3 Plan 01: Visit notes end to end Summary

**A visit note written in the real app window saves itself to SQLite within a second and survives a forced stop, with the stored-data rules in the core and one allowlist sanitizer for all note HTML.**

## Performance

- **Duration:** 8 min
- **Started:** 2026-12-29T19:55:08Z
- **Completed:** 2026-12-29T20:03:32Z
- **Tasks:** 3
- **Files modified:** 21

## Accomplishments

- Write, auto-save and re-read a note through every layer: box, save queue, adapter, command, core, SQLite.
- The core refuses ids, lengths and dates that could never sync, and never changes a visit's unit or case file.
- The sanitizer is tested against Word lists, table pastes and hostile HTML.

## Task Commits

1. **Task 1: Write a note, have it save itself, read it after a force-close** - `43dd619` (feat)
2. **Task 2: Stored-data rules in the core** - `cc68bc3` (test), `6dc1ae6` (feat)
3. **Task 3: Sanitizer tests** - `66d6348` (test), `b6f4ba0` (fix)

**Plan metadata:** the commit that adds this file.

## TDD record

- Task 2 RED: 4 of 14 `visits::` tests failed on the refusal assertion (`an error`, the save succeeded). The other 10 passed, because the tracer had already built that behaviour. `tdd_mode` is off, and `tdd-red-evidence` has no cargo adapter, so it was judged by reading the output.
- Task 3 RED: 5 of 61 tests failed on assertions (blockquote and dl, header, hr, `BOX_LIMIT`). The other 56 passed against the Task 1 sanitizer.

## Verification

- `npm run verify` exited 0: 269 web tests, 82 Worker tests, 110 core tests (1 ignored test elsewhere in the workspace), clippy clean.
- After the last commit, `npm run app:build && node scripts/app-smoke.mjs` ended with `app smoke passed`. The script deletes the development data folder (`com.icmed.clinic.dev`), not the installed app's.
- Tracer gate: the Task 1 verify was re-run after its commit and passed before Task 2.

## Decisions Made

See `key-decisions` above.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Block elements outside the recipe's list joined words**
- **Found during:** Task 3
- **Issue:** `section`, `blockquote`, `dl`, `header`, `figure`, `hr` and similar were dropped to their text, so neighbouring words ran together.
- **Fix:** They now start a new line.
- **Files modified:** src/rich-text.ts
- **Verification:** src/rich-text.test.ts
- **Committed in:** `b6f4ba0`

**2. [Rule 2 - Missing critical] Boxes without text stored as markup**
- **Found during:** Task 1
- **Issue:** A cleared box can hold `<br>` or `<div><br></div>`, which would be stored instead of empty.
- **Fix:** `write()` stores such a box as `''`.
- **Files modified:** src/components/VisitEditor.vue
- **Verification:** src/components/VisitList.test.ts
- **Committed in:** `43dd619`

**Total deviations:** 2 auto-fixed (both missing critical). No scope change.

## Issues Encountered

None.

## User Setup Required

None.

## Next Phase Readiness

Left to later plans, as written there:
- Paste is not handled yet (03-02). Until then the browser's own paste puts foreign markup in the box; it is sanitized before it is saved or shown again.
- A read-only card of an emptied visit shows only its date and unit; "No notes written", collapsing, Edit and load retry are 03-03. Done puts focus on "New visit" until the card has a header button.
- No save on blur or window close, no "Try again", no leave dialog and no over-limit message (03-04). Closing the window within 1 second of typing can lose that last second.

## Self-Check: PASSED

The seven created files and five task commits exist; the coverage block parses.
