---
phase: quick-270101-vux
plan: 01
subsystem: ui
tags: [home, unit-filter]
key-files:
  modified:
    - src/views/HomeView.vue
    - src/views/HomeView.test.ts
    - src/App.test.ts
key-decisions:
  - "Home stores the unit filter only when it differs from the logged-in unit; nothing new is stored on disk (D-10, D-11)"
completed: 2027-01-01
status: complete
commits: 2
plan_head_before: 359ff1843cbc10af1aa6c07ac8241a7742a73589
plan_head_after: 83c4cd4adbe571361aac295be6996e669fa3bbde
---

# Quick 270101-vux: Default unit reset in Today's visits Summary

**Home no longer stores the logged-in unit as a chosen one after a tab or column header press, so the next login's unit wins.**

## Commits

- `29a5957` test(quick-270101-vux): the logged-in unit wins, and a chosen unit survives Back
- `83c4cd4` fix(quick-270101-vux): Home stores the unit only when it is not the logged-in one

## What changed

- `src/views/HomeView.vue`: one line, in the watcher that writes `homeState`.
- `src/App.test.ts`: new test for a Vadodara login after a tab press at Vasna; the reset test now chooses `all` in the filter, so it still depends on `resetHomeState()`.
- `src/views/HomeView.test.ts`: four cases holding the chosen unit across Back from a case file, New patient, Settings and Trash. They hold behavior that already worked.

## Verification

- RED: before the fix, only the new App test failed (`vasna` instead of `vadodara`); 207 others in the three files passed.
- GREEN: `npm test` 854/854 in 22 files; `npm run typecheck` passed.
- Not checked in the running app.

## Limits

- The fixed path (a Vadodara login after a Vasna one in the same run) was reproduced only with session changes sent by a test. Planning found no way to reach it in the released app: changing a PC's unit goes through setup, which already forgets the filter. If the reported reset to Vasna was seen in the released app, its cause has not been found.
- Back already kept the chosen unit before this change.
- After the app is closed and opened, the filter starts on the logged-in unit, as D-10 and D-11 require.

## Deviations from Plan

None. The one task was committed as two commits (test, then fix), following the TDD flow.

## Self-Check: PASSED

Both commits are on `main`, and the three files are committed.
