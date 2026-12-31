---
phase: 03
review: 03-REVIEW.md
titles: json
findings:
  - id: CR-01
    severity: critical
    disposition: fixed
    title: "Bullet list moves the caret to the wrong place in Gujarati and emoji text"
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "Undoing Repeat leaves an empty line, which is saved, and the button stays disabled"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "A visit with a future date cannot be closed with Done, even when the date was not touched"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "After \"Leave without saving\", a second `flush()` loops forever"
  - id: WR-04
    severity: warning
    disposition: fixed
    title: "Pasting preformatted text joins its lines"
  - id: IN-01
    severity: info
    disposition: fixed
    title: "The window's close button reuses an open \"Leave without saving\" dialog"
open: 0
total: 6
recorded: 2026-12-29T21:05:06.431Z
---

# Phase 03: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| CR-01 | critical | fixed | 03-REVIEW-FIX.md |
| WR-01 | warning | fixed | 03-REVIEW-FIX.md |
| WR-02 | warning | fixed | 03-REVIEW-FIX.md |
| WR-03 | warning | fixed | 03-REVIEW-FIX.md |
| WR-04 | warning | fixed | 03-REVIEW-FIX.md |
| IN-01 | info | fixed | d0e151b |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
