---
phase: 03
review: 03-REVIEW.md
titles: json
findings:
  - id: CR-01
    severity: critical
    disposition: open
    title: "Bullet list moves the caret to the wrong place in Gujarati and emoji text"
  - id: WR-01
    severity: warning
    disposition: open
    title: "Undoing Repeat leaves an empty line, which is saved, and the button stays disabled"
  - id: WR-02
    severity: warning
    disposition: open
    title: "A visit with a future date cannot be closed with Done, even when the date was not touched"
  - id: WR-03
    severity: warning
    disposition: open
    title: "After \"Leave without saving\", a second `flush()` loops forever"
  - id: WR-04
    severity: warning
    disposition: open
    title: "Pasting preformatted text joins its lines"
  - id: IN-01
    severity: info
    disposition: open
    title: "The window's close button reuses an open \"Leave without saving\" dialog"
open: 6
total: 6
recorded: 2026-12-29T20:54:26.389Z
---

# Phase 03: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| CR-01 | critical | open | - |
| WR-01 | warning | open | - |
| WR-02 | warning | open | - |
| WR-03 | warning | open | - |
| WR-04 | warning | open | - |
| IN-01 | info | open | - |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
