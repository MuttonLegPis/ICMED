---
phase: 03-visit-notes
fixed_at: 2026-12-30
review_path: .planning/phases/03-visit-notes/03-REVIEW.md
iteration: 1
findings_in_scope: 5
fixed: 5
skipped: 0
status: all_fixed
---

# Phase 3: Code Review Fix Report

Fixed in `03fc98b`. `npm run verify` passed (370 web tests). CR-01 and the undo step of WR-01 were also checked in headless Edge with the functions from `src/rich-text.ts`, not in the app. IN-01 was not in scope.

## Fixed Issues

### CR-01: Bullet list moves the caret to the wrong place in Gujarati and emoji text

Fixed in `03fc98b`.

### WR-01: Undoing Repeat leaves an empty line, which is saved, and the button stays disabled

Fixed in `03fc98b`.

### WR-02: A visit with a future date cannot be closed with Done, even when the date was not touched

Fixed in `03fc98b`.

### WR-03: After "Leave without saving", a second `flush()` loops forever

Fixed in `03fc98b`.

### WR-04: Pasting preformatted text joins its lines

Fixed in `03fc98b`.

