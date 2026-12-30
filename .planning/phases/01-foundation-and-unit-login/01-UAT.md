---
status: complete
phase: 01-foundation-and-unit-login
source: [01-VERIFICATION.md]
started: 2026-12-28T08:44:30.573Z
updated: 2026-12-28T11:04:50.313Z
---

## Current Test

[testing complete]

## Tests

### 1. On Windows 11, do steps 2-4 of docs/windows-checklist.md: install, open, set up online as one unit, print the recovery code, and look in %LOCALAPPDATA%\com.icmed.clinic while the app is open
expected: Installs without admin rights; setup refuses a wrong password and then finishes; the code prints on one page; clinic.db and clinic.db-wal are in the folder
result: pass
note: recovery code was not written down; a new one comes from Reset this PC and setting up again

### 2. Do steps 5-6: with internet off, open the app and try a wrong password, the right one, then the recovery code
expected: Wrong password refused; the right one opens Home with the unit in the header; login is asked at every opening; the recovery code opens the app with its notice, and the password still works afterwards
result: pass

### 3. Do step 7: reset one unit's password with the account script, then open the app twice with internet on
expected: The first opening accepts the old password and shows the "password has changed" notice; the next accepts only the new one. The notice also shows that the app reached the server in the background
result: pass

### 4. Do steps 8-10: open the app twice, try 125% and 150% scaling, reset the PC and set up again, then uninstall and reinstall
expected: The second copy focuses the first window; nothing is cut off; the old records file stays as clinic-reset-*; after reinstalling, the PC is still set up
result: pass

### 5. Set up once as vasna and once as vadodara against production (second PC, or Reset this PC in between)
expected: Both logins work and the header names the right unit
result: pass

### 6. In the project folder, run `npm run dev` and open http://localhost:1420 in Microsoft Edge on this PC. Go through setup, login, recovery and reset. The preview password is `preview-only`. Stop it with Ctrl+C afterwards.
expected: Screens match the UI contract: white cards, teal button, clear text, visible focus ring, no sideways scrolling at 125% and 150% zoom
result: pass

### 7. Decide on the free-plan CPU margin: accept the recorded staging run (push 25 rows at 10 of 10 ms, pull 500 made-up rows at 7-8 ms), or lower PULL_MAX_ROWS (WR-01) and measure with realistic note lengths before Phase 3 data accumulates
expected: A recorded decision
result: pass
note: user approved lowering PULL_MAX_ROWS to 100 (6bf30bc). Staging after redeploy, notes about 2 KB per visit: push max 7 ms, 100-row pull max 6 ms, login 9 ms (limit 10).

### 8. On HEAD, run `source scripts/dev-env.sh && npm run verify`, then `npm run app:build && node scripts/app-smoke.mjs` (app windows will open; warn the user first). Then run `curl -s -o /dev/null -w '%{http_code}' https://icmed-api.ishaclinic.workers.dev/sync/pull`
expected: Every suite passes. The smoke run's last line is 'app smoke passed'. The curl prints 401.
result: pass
note: reported passed by the user on HEAD, after the WR-05 worker fix (5f5bcb7) was deployed to live. Live /sync/pull returned 401 on deploy.

### 9. On a Windows 11 build from HEAD, check offline login: wrong password refused, right password opens Home with the unit in the header, recovery code opens with its notice and the password still works afterwards, and login is asked again on reopen
expected: The same results as UAT 2 and 5
result: pass
note: reported passed by the user on a Windows 11 build from HEAD.

## Summary

total: 9
passed: 9
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps
