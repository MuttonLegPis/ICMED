---
schema_version: 1
open_count: 0
waived_count: 0
fixed_count: 1
total_count: 1
last_updated: 2026-12-28T06:29:15.374Z
---

# Broken Windows Ledger

> Cross-phase defect register. With `workflow.windows_enforce` enabled, `/gsd-ship` blocks while `open_count > 0`.
> Waive with `gsd-tools windows waive <id> "<reason>"` (reason required).
> Mark fixed with `gsd-tools windows fixed <id>`.

| id | phase | kind | file | line | description | status | reason | recorded_at | resolved_at |
|----|-------|------|------|------|-------------|--------|--------|-------------|-------------|
| 1 | 01 | stub | src-tauri/src/commands.rs |  | an opened database always answers setup_required (plan 01-06) | fixed |  | 2026-12-28T05:53:31.241Z | 2026-12-28T06:29:15.374Z |

````json
[
  {
    "id": 1,
    "kind": "stub",
    "phase": "01",
    "file": "src-tauri/src/commands.rs",
    "line": null,
    "description": "an opened database always answers setup_required (plan 01-06)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-12-28T05:53:31.241Z",
    "resolved_at": "2026-12-28T06:29:15.374Z",
    "milestone": "v1.0"
  }
]
````
