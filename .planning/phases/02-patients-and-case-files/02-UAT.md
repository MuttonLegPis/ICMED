---
status: testing
phase: 02-patients-and-case-files
source: [02-VERIFICATION.md]
started: 2026-12-28T18:42:43.798Z
updated: 2026-12-28T18:42:43.798Z
---

## Current Test

number: 1
name: Run `npm run dev`, open http://localhost:1420/?locked in Edge and log in with preview-only (this preview holds only what you type). Register a few patients, one with a very long name and an address of about 30 lines. Look at Home, New patient, Edit and the case file at a page size of 1024x640, then at 125% and 150% zoom.
expected: |
  The bar with the name stays at the top while the case file scrolls and nothing hides behind it; long names and addresses wrap; the match panel moves below the form when there is no room beside it; there is never sideways scrolling.
awaiting: user response

## Tests

### 1. Run `npm run dev`, open http://localhost:1420/?locked in Edge and log in with preview-only (this preview holds only what you type). Register a few patients, one with a very long name and an address of about 30 lines. Look at Home, New patient, Edit and the case file at a page size of 1024x640, then at 125% and 150% zoom.
expected: The bar with the name stays at the top while the case file scrolls and nothing hides behind it; long names and addresses wrap; the match panel moves below the form when there is no room beside it; there is never sideways scrolling.
result: [pending]

### 2. In the same preview use only the keyboard: register a patient with all fields, open it from the list, edit it, and go back.
expected: Every control can be reached and shows a focus ring, the selected gender is clear without colour, and the ages, labels and messages read well to the doctor.
result: [pending]

### 3. When port 8787 is free, run `npm run app:build && node scripts/app-smoke.mjs` (it deletes the development data folder only).
expected: The last line is 'app smoke passed': register, warn, list, look up, open and edit work in the real window, the last four with no server.
result: [pending]

### 4. Judge the registration serialization item in behavior_unverified_items.
expected: Concurrent registrations get different codes.
result: [pending]

### 5. unverified-prohibition: 'MUST NOT show a calculated age as if it were exact'. Open Edit on a patient whose age was typed more than a year ago.
expected: You accept or reject that the Age box holds the bare calculated number (42, no ~). Also confirm that years count from the date the age was typed, not from a birthday.
result: [pending]

### 6. unverified-prohibition: 'MUST NOT merge, change or hide an existing patient because a new one looks like a duplicate'. Register a duplicate on purpose.
expected: Both patients remain, unchanged, with separate codes and case files.
result: [pending]

### 7. unverified-prohibition: 'MUST NOT word a match as certainly the same person'. Read the match panel.
expected: It says 'Possible existing patient' and nothing claims it is the same person.
result: [pending]

### 8. Decide CR-01. Register with Mobile '9876543210 (son)' and '12345 / 67890'.
expected: Either fix before real patient data is entered, or accept it with an override. Today the first loses the note and the second is stored as 1234567890.
result: [pending]

### 9. With a screen reader, search for an unused code on Home and force a failed match check.
expected: Both error messages are read out.
result: [pending]

## Summary

total: 9
passed: 0
issues: 0
pending: 9
skipped: 0
blocked: 0

## Gaps
