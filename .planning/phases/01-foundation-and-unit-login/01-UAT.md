---
status: testing
phase: 01-foundation-and-unit-login
source: [01-VERIFICATION.md]
started: 2026-12-28T08:44:30.573Z
updated: 2026-12-28T08:44:30.573Z
---

## Current Test

number: 1
name: On Windows 11, do steps 2-4 of docs/windows-checklist.md: install, open, set up online as one unit, print the recovery code, and look in %LOCALAPPDATA%\com.icmed.clinic while the app is open
expected: |
  Installs without admin rights; setup refuses a wrong password and then finishes; the code prints on one page; clinic.db and clinic.db-wal are in the folder
awaiting: user response

## Tests

### 1. On Windows 11, do steps 2-4 of docs/windows-checklist.md: install, open, set up online as one unit, print the recovery code, and look in %LOCALAPPDATA%\com.icmed.clinic while the app is open
expected: Installs without admin rights; setup refuses a wrong password and then finishes; the code prints on one page; clinic.db and clinic.db-wal are in the folder
result: [pending]

### 2. Do steps 5-6: with internet off, open the app and try a wrong password, the right one, then the recovery code
expected: Wrong password refused; the right one opens Home with the unit in the header; login is asked at every opening; the recovery code opens the app with its notice, and the password still works afterwards
result: [pending]

### 3. Do step 7: reset one unit's password with the account script, then open the app twice with internet on
expected: The first opening accepts the old password and shows the "password has changed" notice; the next accepts only the new one. The notice also shows that the app reached the server in the background
result: [pending]

### 4. Do steps 8-10: open the app twice, try 125% and 150% scaling, reset the PC and set up again, then uninstall and reinstall
expected: The second copy focuses the first window; nothing is cut off; the old records file stays as clinic-reset-*; after reinstalling, the PC is still set up
result: [pending]

### 5. Set up once as vasna and once as vadodara against production (second PC, or Reset this PC in between)
expected: Both logins work and the header names the right unit
result: [pending]

### 6. In the project folder, run `npm run dev` and open http://localhost:1420 in Microsoft Edge on this PC. Go through setup, login, recovery and reset. The preview password is `preview-only`. Stop it with Ctrl+C afterwards.
expected: Screens match the UI contract: white cards, teal button, clear text, visible focus ring, no sideways scrolling at 125% and 150% zoom
result: [pending]

### 7. Decide on the free-plan CPU margin: accept the recorded staging run (push 25 rows at 10 of 10 ms, pull 500 made-up rows at 7-8 ms), or lower PULL_MAX_ROWS (WR-01) and measure with realistic note lengths before Phase 3 data accumulates
expected: A recorded decision
result: pass
note: user approved lowering PULL_MAX_ROWS to 100 (6bf30bc). Staging after redeploy, notes about 2 KB per visit: push max 7 ms, 100-row pull max 6 ms, login 9 ms (limit 10).

## Summary

total: 7
passed: 1
issues: 0
pending: 6
skipped: 0
blocked: 0

## Gaps
