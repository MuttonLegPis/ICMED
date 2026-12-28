---
phase: quick-261229-1hh
plan: 01
status: complete
subsystem: frontend
tags: [ui-review, accessibility, vue]
key-files:
  modified:
    - src/components/MatchPanel.vue
    - src/views/PatientFormView.vue
    - src/views/PatientFormView.test.ts
    - src/views/HomeView.vue
    - src/views/HomeView.test.ts
    - .planning/phases/02-patients-and-case-files/02-UI-SPEC.md
key-decisions:
  - "A field's error is removed as soon as the field changes; replaces plan 02-02's 'removed on the next submit'."
commits: 3
plan_head_before: 500735f975af7493a816ffa396c10ffbcd460ed2
plan_head_after: e7bf68be4b400bb974ae389fc1157fd867699df4
actuals:
  tokens: 21000
  basis: touched
  tasks: 3
  commits: 3
completed: 2026-12-29
---

# Quick Task 261229-1hh: Three UI-REVIEW warnings for phase 02 Summary

The new patient form now shows the possible-match count above Save when the panel has wrapped, Home keeps keyboard focus after "Try again", and a field's error clears when that field changes.

## Tasks

| Task | Change | Commit |
|------|--------|--------|
| 1 | `MatchPanel` exposes `count`; the form shows it above Save under `@container (width < 744px)`, `aria-hidden`; UI-SPEC bullet added | c865aba |
| 2 | `retry()` on Home moves focus to the lookup field, the first new row (or last row), or the new "Try again" button | 28a1a3f |
| 3 | A watch per field clears its error on change; old "next submit" test replaced; UI-SPEC sentence added | e7bf68b |

## Verification

- Tests were written first and failed before each change (2, 5 and 1 failures).
- `npm run build` passed (includes the type check); `npm test` passed, 199 of 199.
- `grep -cE '^@container \(width < 744px\)'` on `PatientFormView.vue` gives 1.
- Browser check of Task 1 in headless Edge:

| Window width | Panel wrapped | Count line |
|--------------|---------------|------------|
| 680, 790, 792 | yes | "1 possible match", 16px above Save patient |
| 810, 1000 | no | hidden |

## Deviations from Plan

No code deviations. The browser check was run by a script, not by hand, against the dev server that was already running on port 1420 (Vite refuses a second one for the same project). That server was left running; only the headless Edge started for the check was stopped.

## Known Stubs

None.

## Self-Check: PASSED

All six modified files and the three commits were found.
