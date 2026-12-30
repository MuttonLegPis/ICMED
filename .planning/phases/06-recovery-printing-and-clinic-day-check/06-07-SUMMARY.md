---
phase: 06-recovery-printing-and-clinic-day-check
plan: 07
subsystem: testing
tags: [smoke-test, webview2, cdp, printtopdf, pdftotext, node-sqlite, checklist]

requires:
  - phase: 06-recovery-printing-and-clinic-day-check
    provides: "06-05: daily backups; 06-06: the print sheet and Ctrl+P; 06-12: the backup banner and docs/restore-backup.md"
provides:
  - "scripts/app-smoke.mjs steps 12 to 17: Trash across units, settings and printing in two real windows"
  - "scripts/clinic-day.mjs FILE FILE YYYY-MM-DD: same records or not, from two backups, in counts only"
  - "docs/windows-checklist.md sections 14 (by hand, on staging) and 15 (clinic day)"
affects: [06-08, 06-09]

actuals:
  tokens: 41000
  basis: touched
  tasks: 2
  commits: 2
plan_head_before: 0904a37d0d16e8721bc602a7a6943488277b315d
plan_head_after: e26f25b29435fde64b63926ca9870f9aa9f78438

tech-stack:
  added: []
  patterns:
    - "Offline in the smoke test is a stopped Worker; to fix which unit syncs first, the other app is closed meanwhile"
    - "Printed pages are checked from Page.printToPDF of the app window, read with the pdftotext of Git for Windows"

key-files:
  created:
    - scripts/clinic-day.mjs
    - scripts/clinic-day.test.mjs
  modified:
    - scripts/app-smoke.mjs
    - docs/windows-checklist.md
    - package.json

key-decisions:
  - "clinic-day.mjs passes only when the records are the same, nothing is unsent and each file has a visit of both units that day; it also prints Result: pass or fail"
  - "Section 15 copies the two real backups to the dev PC on a USB stick the developer keeps, as the one exception to the restore guide, and deletes them afterwards"

requirements-completed: [REQ-trash-restore, REQ-local-backups, REQ-a4-print, REQ-clinic-settings]

coverage:
  - id: D1
    description: "A case file deleted at one unit while the other edits it is in Trash at both with the new text, and Restore brings it back at both without the visit deleted earlier, in both sync orders"
    requirement: REQ-trash-restore
    verification:
      - kind: e2e
        ref: "scripts/app-smoke.mjs#steps 12 and 13"
        status: pass
    human_judgment: false
  - id: D2
    description: "A clinic header saved on one PC is not on the other, and nothing waits to be sent"
    requirement: REQ-clinic-settings
    verification:
      - kind: e2e
        ref: "scripts/app-smoke.mjs#step 14"
        status: pass
    human_judgment: false
  - id: D3
    description: "The PDF of a four-page case file from the app window has the header once, the patient name on every page, every Treatment in date order, and no complaint, footnote or browser text"
    requirement: REQ-a4-print
    verification:
      - kind: e2e
        ref: "scripts/app-smoke.mjs#step 15"
        status: pass
    human_judgment: true
    rationale: "This is the DevTools PDF of the page, not the print dialog's output or paper; checklist section 14 covers those"
  - id: D4
    description: "One Ctrl+P sent to the window asks for one print of the visit being written, and none on Home"
    requirement: REQ-a4-print
    verification:
      - kind: e2e
        ref: "scripts/app-smoke.mjs#step 16"
        status: pass
    human_judgment: true
    rationale: "The key is sent over the debug port and window.print is replaced by a counter; a real key and the dialog are in section 14"
  - id: D5
    description: "A script says from two backups whether both PCs hold the same records, without printing patient data"
    verification:
      - kind: unit
        ref: "scripts/clinic-day.test.mjs"
        status: pass
      - kind: e2e
        ref: "scripts/app-smoke.mjs#step 17"
        status: pass
    human_judgment: false
  - id: D6
    description: "Checklist sections 14 and 15 write down what is left to check by hand and on the clinic day"
    verification: []
    human_judgment: true
    rationale: "Whether the lines can be followed shows only when the user follows them (06-08, 06-09)"

duration: 11min
completed: 2026-12-31
status: complete
---

# Phase 6 Plan 07: Real-Window Checks and Clinic-Day Proof Summary

**The app smoke test now proves Trash, settings and the printed pages in two real windows, and `clinic-day.mjs` decides the clinic day from the two backups.**

## Performance

- **Duration:** about 11 min
- **Started:** 2026-12-30T20:22Z (31 December, India)
- **Completed:** 2026-12-30T20:34Z
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments

- A case file deleted offline at Vasna and edited offline at Vadodara ends in Trash at both with the edit, in both sync orders, and Restore brings it back (steps 12 and 13)
- The header saved at Vasna stays there (step 14)
- The app window's PDF of a long case file: 4 pages, patient name on all 4, clinic name on page 1, 150 of 150 lines (step 15)
- One Ctrl+P, one print (step 16)
- `scripts/clinic-day.mjs` said "same records" and "Result: pass" on the smoke test's own two backups (step 17)
- Checklist sections 14 and 15; every ticked line is unchanged

## Task Commits

1. **Task 1: Trash, settings and printing in the real windows** - `3cca107` (test)
2. **Task 2: The checklist and the proof for the clinic day** - `e26f25b` (feat)

## Verification

- `npm run verify` exit 0: 828 web tests, 116 Worker tests, 12 script tests (5 new), 226 Rust unit tests with 1 ignored (11 integration tests ignored there), clippy clean.
- `node scripts/core-integration.mjs`: 11 passed.
- `npm run app:build && node scripts/app-smoke.mjs`: "app smoke passed". Every `step(` line of 44273ba is still in the script.
- `git diff 44273ba -- docs/windows-checklist.md` removes no line starting `- [x]`; two section headings 14 and 15.

No app code changed: the new steps found no fault in the app.

## What the scripted run covered of the earlier gaps

| Left unchecked earlier | Scripted run | By hand |
|---|---|---|
| Real Ctrl+P and print dialog | Key sent over the debug port, one `window.print` call counted. No real key, no dialog | Section 14 |
| Paper output | PDF of the app window's page only. No dialog, no printer | Section 14 |
| Header at 1024px and 150% | Not covered | Section 14 |
| Trash page columns | Column names and row texts. Not widths or wrapping | Section 14 |
| Deleted-at-the-other-unit notices | Patient bar text, Open Trash, New visit, Print case file and Delete case file disabled, the writing card's line. Not the card buttons or the layout | Section 14 |
| Backup banner in the built app | Not covered | Section 14 |
| Backup after "Close anyway" | Covered, at both copies | Section 14 |
| Backup on Windows shutdown or sign-out | Not covered | Section 14 |
| Following `docs/restore-backup.md` by hand | Not covered | Section 14 |

## Decisions Made

See key-decisions above.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The smoke test pressed "Sync Now" before the button was there**
- **Found during:** Task 1
- **Issue:** The button appears with the first sync status, so a press right after login failed.
- **Fix:** `syncNow` waits for the button.
- **Files modified:** scripts/app-smoke.mjs
- **Committed in:** `3cca107`

### Added beyond the plan's list

- Smoke test: the backup after "Close anyway", the moved-to-Trash notices, the Trash column names, and step 17 running `clinic-day.mjs`.
- Checklist: lines for the Trash columns, the open case file deleted at the other unit, the backup after "Close anyway" and after sign-out or shut down; in section 12 the clean-up now waits for section 14; section 15 orders the last "Sync Now" presses so that both backups hold the other unit's last visits.
- Section 14 names the data folder of the staging build (`com.icmed.clinic.dev`), so that the restore guide is not followed on the folder with real records.

**Total deviations:** 1 auto-fixed (test code). **Impact on plan:** none on the app.

## Issues Encountered

- Section 15's proof takes unencrypted copies of real records off both clinic PCs, which `docs/restore-backup.md` forbids in general. The section states it as the one exception. The user should agree to this before the clinic day.

## User Setup Required

None. Nothing was deployed, and the installed app and its data were not touched.

## Next Phase Readiness

- 06-08 has to deploy this version's Worker to staging before section 14.
- The smoke test now takes over 3 minutes and needs Git for Windows for `pdftotext`.

## Self-Check: PASSED

- `scripts/clinic-day.mjs` and its test exist; commits `3cca107` and `e26f25b` are ancestors of HEAD.
