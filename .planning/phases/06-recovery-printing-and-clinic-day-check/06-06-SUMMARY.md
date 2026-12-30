---
phase: 06-recovery-printing-and-clinic-day-check
plan: 06
subsystem: ui
tags: [printing, a4, pdf, keyboard-shortcut, vue, tauri, webview2]

requires:
  - phase: 06-recovery-printing-and-clinic-day-check
    provides: "06-03: getClinicHeader and the Settings page; 06-04: the trashed property on VisitList, VisitCard and VisitEditor"
provides:
  - "PrintSheet.vue: the printed page and its questions, with print(patient, visits, whole) and fail()"
  - "Print on an open card and in the writing card, Print case file above the visits, and Ctrl+P"
  - "print.css: A4, 15mm, empty @page margin boxes; on paper only .print-sheet"
  - "AppDialog gives the caret in a note back after any dialog"
  - "browserAcceleratorKeys false in tauri.conf.json"
affects: [06-07, 06-08]

actuals:
  tokens: 50000
  basis: touched
  tasks: 2
  commits: 4
plan_head_before: cddd294ad64a459bb2751e799cb6bd28b1c98a26
plan_head_after: 75885cc556bd1fd32a1602ba9b4dac193e3e5a96

tech-stack:
  added: []
  patterns:
    - "Anything on paper is a .print-sheet on body; everything else is hidden in print always"
    - "A dialog that asks once per app run keeps that in the component module, exported for tests to reset"

key-files:
  created:
    - src/components/PrintSheet.vue
    - src/components/PrintSheet.test.ts
  modified:
    - src/components/VisitList.vue
    - src/components/VisitCard.vue
    - src/components/VisitEditor.vue
    - src/components/AppDialog.vue
    - src/components/SearchDialog.vue
    - src/styles/print.css
    - src/shortcuts.ts
    - src/App.vue
    - src/views/CaseFileView.vue
    - src-tauri/tauri.conf.json

key-decisions:
  - "The sheet is a block, not a flex column, so a long table breaks over pages; the recovery code keeps its line gaps through margins"
  - "Every Print button and Ctrl+P go through one function in VisitList: save, read again, then the sheet"

patterns-established:
  - "A screen registers print with useShortcut, as it does new and save"

requirements-completed: [REQ-a4-print, REQ-clinic-settings]

coverage:
  - id: D1
    description: "The page holds the clinic header of the logged-in unit, patient name, visit date and Treatment only, for one visit or the whole file from the oldest"
    requirement: REQ-a4-print
    verification:
      - kind: unit
        ref: "src/components/PrintSheet.test.ts#what is on the page"
        status: pass
    human_judgment: false
  - id: D2
    description: "Print buttons, save and re-read before printing, the three messages, the header question once per run, one print at a time"
    requirement: REQ-a4-print
    verification:
      - kind: unit
        ref: "src/components/PrintSheet.test.ts, src/components/shell-components.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Ctrl+P prints the visit in the writing card, otherwise the case file, and is prevented on every screen"
    requirement: REQ-a4-print
    verification:
      - kind: unit
        ref: "src/shortcuts.test.ts#Ctrl+P"
        status: pass
    human_judgment: false
  - id: D4
    description: "On A4 the patient name is on every page, nothing is clipped, no page ends on a date, and no browser date, title, address or page number prints"
    requirement: REQ-a4-print
    verification:
      - kind: manual_procedural
        ref: "headless Edge Page.printToPDF with displayHeaderFooter, against npm run dev with invented data"
        status: pass
    human_judgment: true
    rationale: "Checked as PDF from headless Edge, not from the app window or on a printer; 06-07 checks the paper form"
  - id: D5
    description: "A real Ctrl+P in the app window opens one print dialog with Save as PDF"
    requirement: REQ-a4-print
    verification: []
    human_judgment: true
    rationale: "No test can press a real key in WebView2 or see its dialog; 06-08 checks it"

duration: 6min
completed: 2026-12-31
status: complete
---

# Phase 6 Plan 06: A4 Printing Summary

**One press or Ctrl+P prints an A4 page with the clinic header, patient name, visit date and Treatment, for one visit or the whole case file.**

## Performance

- **Duration:** about 6 min
- **Started:** 2026-12-30T20:07Z
- **Completed:** 2026-12-30T20:13Z (31 December, India)
- **Tasks:** 2
- **Files modified:** 17

## Accomplishments

- `PrintSheet.vue`: the page, "Nothing to print", "Could not print" and "No clinic header yet"
- What is typed is saved and the case file read again before the sheet is filled; a failed or bad save prints nothing
- Ctrl+P joins the one key listener in `App.vue`
- On paper only the sheet shows, so the webview's own print gives no app screen

## Task Commits

1. **Task 1: Print one visit or the whole case file** - `589b994` (test), `69f0dad` (feat)
2. **Task 2: Ctrl+P** - `9ce99b6` (test), `75885cc` (feat)

## TDD and Verification

- RED: Task 1, `PrintSheet.test.ts` did not load and the new caret test failed. Task 2, 25 tests in `shortcuts.test.ts` failed.
- GREEN: `source scripts/dev-env.sh && npm run verify` exit 0 (825 web tests, 116 Worker tests, 7 script tests, Rust tests with 225 in the core and 10 ignored in all, clippy clean).
- The existing caret tests of `SearchDialog.test.ts` pass unchanged.
- `git grep -n "body:has" -- src/styles/print.css` prints nothing.
- The built CSS keeps the page rules. Command: `node -e "const fs=require('fs');const f=fs.readdirSync('dist/assets').find(n=>n.endsWith('.css'));const c=fs.readFileSync('dist/assets/'+f,'utf8');const i=c.indexOf('@page');console.log(c.slice(i,i+260))"`. Output:

```
@page{size:A4;margin:15mm;@top-left{content:""}@top-center{content:""}@top-right{content:""}@bottom-left{content:""}@bottom-center{content:""}@bottom-right{content:""}}.print-sheet{display:none}@media print{body>:not(.print-sheet){display:none}.print-sheet{dis
```

- `scripts/app-smoke.mjs` was not run. No package file changed.

## What the paper check showed

`npm run dev` in headless Edge, invented data: 40 visits, Gujarati and emoji, one unbroken text of 400 letters. PDFs made with the browser's header and footer turned on.

- Full case file: 6 pages. Patient name on all 6, clinic header on the first only.
- No browser date, title, address or page number.
- No page ended on a date. A long visit goes on to the next page under the patient name, without its date.
- The unbroken text wrapped. The recovery code page printed with its lines and spacing.

## Decisions Made

See key-decisions above.

## Deviations from Plan

None in the behavior. Smaller differences:

- `SetupView.vue` and its test needed no change: the recovery code's spacing is in `print.css`.
- The new screen tests are in `PrintSheet.test.ts`, not in `VisitList.test.ts` and `VisitEditor.test.ts`.
- Three existing expectations changed for the new buttons (writing card tab order, open card actions, disabled buttons in Trash).

## Issues Encountered

- A Print button does not take the focus on a mouse press, so if nothing had the focus before it, closing a print dialog leaves it on the page body.

## User Setup Required

None. Nothing was deployed, and the installed app and its data were not touched.

## Next Phase Readiness

- 06-07 builds the app: `browserAcceleratorKeys: false` takes effect there (it also turns off F5, Ctrl+F and Ctrl+Plus zoom).
- 06-08 presses Ctrl+P with a real keyboard. If the page no longer gets the key, take the setting out and rely on `preventDefault`.

## Self-Check: PASSED

- `PrintSheet.vue`, `PrintSheet.test.ts` and commits `589b994`, `69f0dad`, `9ce99b6`, `75885cc` exist.
