---
schema_version: 1
open_count: 0
waived_count: 0
fixed_count: 5
total_count: 5
last_updated: 2026-12-30T08:38:44.863Z
---

# Broken Windows Ledger

> Cross-phase defect register. With `workflow.windows_enforce` enabled, `/gsd-ship` blocks while `open_count > 0`.
> Waive with `gsd-tools windows waive <id> "<reason>"` (reason required).
> Mark fixed with `gsd-tools windows fixed <id>`.

| id | phase | kind | file | line | description | status | reason | recorded_at | resolved_at |
|----|-------|------|------|------|-------------|--------|--------|-------------|-------------|
| 1 | 01 | stub | src-tauri/src/commands.rs |  | an opened database always answers setup_required (plan 01-06) | fixed |  | 2026-12-28T05:53:31.241Z | 2026-12-28T06:29:15.374Z |
| 2 | 2 | stub | src/views/PatientFormView.vue |  | Sends age: null, phone: '', address: ''; the three fields are not on the form yet (plan 02-02) | fixed |  | 2026-12-28T12:31:02.353Z | 2026-12-28T12:38:18.563Z |
| 3 | 2 | stub | src/views/HomeView.vue |  | Empty state still says adding patients is not available in this version (plan 02-03 replaces it) | fixed |  | 2026-12-28T12:31:02.683Z | 2026-12-28T12:52:45.151Z |
| 4 | 04 | unrun-verify | scripts/app-smoke.mjs |  | 04-07: app smoke test not run (off by user instruction); the close question is unproven in the real window | fixed |  | 2026-12-30T08:12:09.765Z | 2026-12-30T08:38:44.534Z |
| 5 | 04 | unrun-verify | scripts/app-smoke.mjs |  | 04-08: app smoke test with two windows not run (off by user instruction); steps 0 to 6 are unproven, roadmap criteria not seen in real windows | fixed |  | 2026-12-30T08:22:02.389Z | 2026-12-30T08:38:44.863Z |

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
  },
  {
    "id": 2,
    "kind": "stub",
    "phase": "2",
    "file": "src/views/PatientFormView.vue",
    "line": null,
    "description": "Sends age: null, phone: '', address: ''; the three fields are not on the form yet (plan 02-02)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-12-28T12:31:02.353Z",
    "resolved_at": "2026-12-28T12:38:18.563Z",
    "milestone": "v1.0"
  },
  {
    "id": 3,
    "kind": "stub",
    "phase": "2",
    "file": "src/views/HomeView.vue",
    "line": null,
    "description": "Empty state still says adding patients is not available in this version (plan 02-03 replaces it)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-12-28T12:31:02.683Z",
    "resolved_at": "2026-12-28T12:52:45.151Z",
    "milestone": "v1.0"
  },
  {
    "id": 4,
    "kind": "unrun-verify",
    "phase": "04",
    "file": "scripts/app-smoke.mjs",
    "line": null,
    "description": "04-07: app smoke test not run (off by user instruction); the close question is unproven in the real window",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-12-30T08:12:09.765Z",
    "resolved_at": "2026-12-30T08:38:44.534Z",
    "milestone": "v1.0"
  },
  {
    "id": 5,
    "kind": "unrun-verify",
    "phase": "04",
    "file": "scripts/app-smoke.mjs",
    "line": null,
    "description": "04-08: app smoke test with two windows not run (off by user instruction); steps 0 to 6 are unproven, roadmap criteria not seen in real windows",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-12-30T08:22:02.389Z",
    "resolved_at": "2026-12-30T08:38:44.863Z",
    "milestone": "v1.0"
  }
]
````
