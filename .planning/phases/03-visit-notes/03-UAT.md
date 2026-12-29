---
status: complete
phase: 03-visit-notes
source: [03-01-SUMMARY.md, 03-02-SUMMARY.md, 03-03-SUMMARY.md, 03-04-SUMMARY.md, 03-05-SUMMARY.md, 03-VERIFICATION.md]
started: 2026-12-29T21:24:47Z
updated: 2026-12-29T21:51:31.124Z
---

## Current Test

[testing complete]

## Tests

### 1. Real-window smoke test
expected: Reply "yes" to let me run npm run app:build and node scripts/app-smoke.mjs. It deletes the development data folder com.icmed.clinic.dev (not the installed app). The last line should be "app smoke passed", including force-close mid-note, close mid-note and close on Home. It has not been run since the last code changes.
result: pass
note: "app smoke passed (run with user consent); force-close mid-note lost the last 8 of 40 typed words, within the test limit"

### 2. Layout and zoom in the preview
expected: Run npm run dev, open http://localhost:1420/?locked in Edge, log in with preview-only. Register a patient, write a visit with a line of 200 letters without a space and a footnote of several lines, press Done, then New visit and Add second visit. At 1024x640, 125% and 150% zoom: long text wraps, buttons and the From date are never cut off, no sideways scrolling, the toolbar stays under the patient bar and never hides the caret.
result: pass

### 3. Keyboard only
expected: In the same preview, using only the keyboard: write a visit with a bullet list and bold text, change its date, press Done, open an older visit and edit it. Every control is reachable with a focus ring, focus lands somewhere sensible, and "Saving…", "Saved" and the messages read well.
result: pass

### 4. Look and feel
expected: In the same preview, the writing card, pressed toolbar buttons, collapsed cards with one-line previews, the second-visit dialog and the save status look right, and writing feels quick. (The save-failure message and leave question cannot be triggered by hand; only tests cover them.)
result: pass

### 5. Windows checklist section 11
expected: Follow section 11 of docs/windows-checklist.md in the development build, with an invented patient (never the installed app). Each line shows its expected result, above all the paste from Word, Ctrl+U, and the note surviving End task in Task Manager.
result: pass

### 6. Never shows Saved while text is unwritten
expected: Accept or reject: it holds for the three note boxes. A new date in Visit date is applied only when the field loses focus, so the status still reads "Saved" until then.
result: pass

### 7. Never cuts or drops typed text silently
expected: Accept or reject: spellcheck is off, nothing is truncated, and over-limit or failed saves keep the text and say so.
result: pass

### 8. Earlier treatment only by button, with its date
expected: Accept or reject: holds except one edge. If you move the visit date back after Repeat last treatment, the "From" date is picked again (or disappears) while the box keeps the text taken from the first source.
result: pass

### 9. Earlier footnote never undated or cut short
expected: Accept or reject: the earlier footnote has a dated title and no height limit.
result: pass

### 10. A note typed in the real app window saves itself and is in the case file after a forced stop
expected: A note typed in the real app window saves itself and is in the case file after a forced stop
result: pass
source: automated
coverage_id: 03-01-D1

### 11. New visit opens three labelled boxes, stores nothing until a box has text, and takes today's India date and the session unit
expected: New visit opens three labelled boxes, stores nothing until a box has text, and takes today's India date and the session unit
result: pass
source: automated
coverage_id: 03-01-D2

### 12. Core listing and saving with every stored-data rule: ids, lengths, dates, other rows untouched, locked app refused
expected: Core listing and saving with every stored-data rule: ids, lengths, dates, other rows untouched, locked app refused
result: pass
source: automated
coverage_id: 03-01-D3

### 13. Sanitizer lets only the seven allowed tags without attributes through, for pasted and hostile input
expected: Sanitizer lets only the seven allowed tags without attributes through, for pasted and hostile input
result: pass
source: automated
coverage_id: 03-01-D4

### 14. Toolbar and Ctrl+B, Ctrl+I, Ctrl+U format the box being written, and a bullet keeps the caret, also on a wrapped line
expected: Toolbar and Ctrl+B, Ctrl+I, Ctrl+U format the box being written, and a bullet keeps the caret, also on a wrapped line
result: pass
source: automated
coverage_id: 03-02-D1

### 15. Paste keeps bold, italics, underline and bullet lists only, is refused over 100,000 characters, and drops are prevented
expected: Paste keeps bold, italics, underline and bullet lists only, is refused over 100,000 characters, and drops are prevented
result: pass
source: automated
coverage_id: 03-02-D2

### 16. Formatting is still there after the app is stopped and opened again, and stored note text holds only allowed tags without attributes
expected: Formatting is still there after the app is stopped and opened again, and stored note text holds only allowed tags without attributes
result: pass
source: automated
coverage_id: 03-02-D3

### 17. The tool row stays under the patient bar and never covers the caret
expected: The tool row stays under the patient bar and never covers the caret
result: pass
source: automated
coverage_id: 03-02-D4

### 18. Visits are listed newest first as cards that open and close, with the newest open and one-line previews on the rest
expected: Visits are listed newest first as cards that open and close, with the newest open and one-line previews on the rest
result: pass
source: automated
coverage_id: 03-03-D1

### 19. Nothing but the heading before the answer, and a failed load can be tried again with focus kept
expected: Nothing but the heading before the answer, and a failed load can be tried again with focus kept
result: pass
source: automated
coverage_id: 03-03-D2

### 20. Stored markup with scripts, handlers or styles shows as allowed formatting only, in previews and sections
expected: Stored markup with scripts, handlers or styles shows as allowed formatting only, in previews and sections
result: pass
source: automated
coverage_id: 03-03-D3

### 21. Edit changes one visit at a time: the open card is saved and closed first, and an unchanged edit writes nothing
expected: Edit changes one visit at a time: the open card is saved and closed first, and an unchanged edit writes nothing
result: pass
source: automated
coverage_id: 03-03-D4

### 22. New visit asks whether to edit today's visit or add a second one, by the India date and this unit
expected: New visit asks whether to edit today's visit or add a second one, by the India date and this unit
result: pass
source: automated
coverage_id: 03-03-D5

### 23. Typing is saved at most 1 second after the first unsaved change, one save at a time, and at once on leaving a box or the window
expected: Typing is saved at most 1 second after the first unsaved change, one save at a time, and at once on leaving a box or the window
result: pass
source: automated
coverage_id: 03-04-D1

### 24. A failed save and a box over 100,000 characters show a message, keep the text and keep the card open
expected: A failed save and a box over 100,000 characters show a message, keep the text and keep the card open
result: pass
source: automated
coverage_id: 03-04-D2

### 25. Leaving the page or closing the window saves first, and asks when the text cannot be saved
expected: Leaving the page or closing the window saves first, and asks when the text cannot be saved
result: pass
source: automated
coverage_id: 03-04-D3

### 26. In the real window a forced stop loses only the last 2 seconds at most, and closing mid-note or on Home ends the process with nothing lost
expected: In the real window a forced stop loses only the last 2 seconds at most, and closing mid-note or on Home ends the process with nothing lost
result: pass
source: automated
coverage_id: 03-04-D4

### 27. A visit can be dated to a past day, never a future one, and takes its place by date on Done
expected: A visit can be dated to a past day, never a future one, and takes its place by date on Done
result: pass
source: automated
coverage_id: 03-05-D1

### 28. A new visit shows the newest earlier footnote in full, with its date
expected: A new visit shows the newest earlier footnote in full, with its date
result: pass
source: automated
coverage_id: 03-05-D2

### 29. Repeat last treatment adds the newest earlier treatment below what is there, once, and one Ctrl+Z takes it out
expected: Repeat last treatment adds the newest earlier treatment below what is there, once, and one Ctrl+Z takes it out
result: pass
source: automated
coverage_id: 03-05-D3

## Summary

total: 29
passed: 29
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps

[none yet]
