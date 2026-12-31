---
status: complete
phase: 04-cross-unit-sync
source: 04-01-SUMMARY.md, 04-02-SUMMARY.md, 04-03-SUMMARY.md, 04-04-SUMMARY.md, 04-05-SUMMARY.md, 04-06-SUMMARY.md, 04-07-SUMMARY.md, 04-08-SUMMARY.md
started: 2026-12-30T11:07:50Z
updated: 2026-12-31T12:00:00.000Z
---

## Current Test

[testing complete]

## Tests

### 1. Server stopped while logged in
expected: Stop the server with the app logged in. The header reads "Not syncing — saved on this PC", within about a minute.
result: pass
source: 04-VERIFICATION.md (docs/windows-checklist.md section 11, line 143)

### 2. Network switched off as well
expected: With the server stopped and the network off, the header reads "Offline — Saving locally".
result: pass
source: 04-VERIFICATION.md (docs/windows-checklist.md section 11, line 144)

### 3. Network on, server restarted
expected: With the network back on and the server restarted, the header reads "Synced" within about a minute.
result: pass
source: 04-VERIFICATION.md (docs/windows-checklist.md section 11, line 145)

### 4. Formatted visit reaches the second PC
expected: Save a formatted visit on PC A and press nothing. PC B opens it by code within about a minute, formatting intact.
result: pass
source: docs/windows-checklist.md A1, two PCs, reported "all as expected" by the user on 2026-12-31 (build from commit 0590907)

### 5. Offline write on PC B syncs on reconnect
expected: Register a patient and write a visit on PC B while offline, then reconnect. PC B shows Offline, then Synced. PC A has both records without a button press.
result: pass
source: docs/windows-checklist.md A2, two PCs, reported "all as expected" by the user on 2026-12-31 (build from commit 0590907)

### 6. Older offline edit loses to newer edit
expected: Both PCs go offline and edit the same visit. When the older edit uploads last, both PCs show PC B's newer text.
result: pass
source: docs/windows-checklist.md A3, two PCs, reported "all as expected" by the user on 2026-12-31 (build from commit 0590907)

### 7. Edit from other unit does not move text on open screen
expected: Edit a visit of a case file on PC A while PC B has that case file open. PC B shows nothing new until Refresh is pressed.
result: pass
source: docs/windows-checklist.md A4, two PCs, reported "all as expected" by the user on 2026-12-31 (build from commit 0590907)

### 8. Password change on the other unit
expected: Change the vadodara password while PC B is open. A banner appears, Enter password is requested, and then the header reads Synced with the page unchanged.
result: pass
source: docs/windows-checklist.md A9, two PCs, reported "all as expected" by the user on 2026-12-31 (build from commit 0590907)

### 9. PC clock set 5 minutes off
expected: Set PC B's clock 5 minutes off. A clock banner appears, sync continues, and the banner clears once automatic time is turned on.
result: pass
source: docs/windows-checklist.md A5, two PCs, reported "all as expected" by the user on 2026-12-31 (build from commit 0590907)

### 10. Window closes after a write
expected: Write a visit and close the window at once. The window closes by itself.
result: pass
source: 04-VERIFICATION.md (docs/windows-checklist.md section 12, line 201)

### 11. Close while offline with an unsent visit
expected: Write a visit while offline and close. The app shows "1 change not sent. Close anyway?". The login screen closes without a question.
result: pass
source: 04-VERIFICATION.md (docs/windows-checklist.md section 12, line 202)

### 12. Sleep and wake
expected: Let PC B sleep, then wake it. PC B syncs again by itself.
result: pass
source: docs/windows-checklist.md A6, two PCs, reported "all as expected" by the user on 2026-12-31 (build from commit 0590907)

### 13. Windows display scale 125% and 150%
expected: At 125% and 150% scale there is no sideways scrolling, the header takes one line or a second, and a long patient name wraps onto more lines.
result: pass
source: docs/windows-checklist.md K6/K7 (a long patient name wrapping is the expected result), two PCs, reported "all as expected" by the user on 2026-12-31 (build from commit 0590907)

### 14. Header states, banners, dialogs and close question read clearly
expected: Every header state, banner, dialog and the close question is clear at a glance. Text wraps and is never cut.
result: pass
source: 04-VERIFICATION.md (docs/windows-checklist.md section 12, line 205)

### 15. Judgment rules accepted by a person
expected: Saving and searching on a slow network (04-01), wording around Synced with refused records (04-02), and newest words kept despite a wrong clock (04-03) are each accepted by a person.
result: pass
source: 04-VERIFICATION.md (judgment-tier must-not rules, unverified-prohibition)

## Summary

total: 15
passed: 15
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps

- gap_id: G-04-13
  truth: "A long patient name wraps onto more lines at 125% and 150% scale and never pushes Refresh or Edit patient away"
  status: resolved
  reason: "User reported: all works but the patients name wraps if it is long. Resolved: the name is now meant to wrap (commit 7e72d46); the ellipsis rule was rejected by the user."
  severity: minor
  test: 13
  artifacts: []
  missing: []
