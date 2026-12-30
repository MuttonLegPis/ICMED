---
status: complete
phase: 05-finding-and-navigating
source: [05-VERIFICATION.md]
started: 2026-12-30T17:12:18.851Z
updated: 2026-12-30T17:49:09.485Z
---

## Current Test

[testing complete]

## Tests

### 1. Real presses of the three keys
expected: Ctrl+K, Ctrl+N and Ctrl+S in a note box, Visit date, Address and on Login open no window, save page or browser search.
result: pass

### 2. Typing on after search
expected: After Ctrl+K then Escape, typing continues at the same place; Ctrl+B, Ctrl+I and Ctrl+U still format.
result: pass

### 3. Gujarati keyboard
expected: The three keys and a name search work with a Gujarati layout.
result: pass

### 4. Small window and Windows scaling
expected: Header, both lists and the pop-up fit at the smallest window and at 125% and 150%.
result: pass

### 5. Back to the same place
expected: Back from far down in All case files returns to the same row.
result: pass

### 6. Search by name and mobile
expected: Part of a name, a spelling variant and four mobile digits each find the patient.
result: pass

### 7. Speed on the clinic PCs
expected: Search and both lists appear without noticeable delay.
result: pass

### 8. Midnight renewal
expected: Home left open over midnight, also with the PC asleep, shows the new day.
result: skipped
reason: "Deferred follow-up: skip this test, will test it after deployment"

### 9. Judgment prohibitions
expected: The 8 judgment-tier prohibitions listed in 05-VERIFICATION.md are accepted.
result: pass

## Summary

total: 9
passed: 8
issues: 0
pending: 0
skipped: 1
blocked: 0

## Gaps

## Deferred Follow-Ups

- test: 8
  idea: "skip this test, will test it after deployment"
  deferred_at: 2026-12-30
