---
phase: quick-270101-vuy
plan: 01
subsystem: ui
tags: [header, sync, spinner]
status: complete
key-files:
  modified:
    - src/components/AppHeader.vue
    - src/components/AppHeader.test.ts
key-decisions:
  - "The Syncing dot itself becomes the ring; ListSpinner is not mounted, so Syncing stays unannounced"
  - "With reduced motion the dot stays still and amber"
commits: 2
plan_head_before: 83c4cd4adbe571361aac295be6996e669fa3bbde
plan_head_after: d4ea2e31b3f4b3911d3e9ddf0f6ddf2031ace4c0
completed: 2027-01-01
---

# Quick 270101-vuy: Missing Sync Loader Summary

While the header says Syncing, its 8px amber dot is now a turning 16px ring, by CSS only (no script, adapter or core change).

## Tasks

| Task | Commit | Files |
| ---- | ------ | ----- |
| 1 (RED): expect a spinner only while syncing | d7921c8 | src/components/AppHeader.test.ts |
| 1 (GREEN): turn the Syncing dot into a spinner | d4ea2e3 | src/components/AppHeader.vue |

## Verification

- Before the change: `AppHeader.test.ts` 2 failed, 60 passed (the two extended tests).
- After: `AppHeader.test.ts` 62 passed; `npm run typecheck` passed; `npm test` 854 passed in 22 files.
- Not run: the plan's human check (`npm run dev`, press Sync Now, see the ring turn and the header height unchanged). jsdom does not apply the styles, so the look and the reduced-motion rule are untested.

## Deviations from Plan

None - plan executed as written.

## Known Stubs

None.

## Self-Check: PASSED

Both modified files are committed; d7921c8 and d4ea2e3 are ancestors of HEAD.
