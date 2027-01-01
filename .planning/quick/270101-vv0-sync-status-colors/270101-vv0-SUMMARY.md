---
phase: quick-270101-vv0
plan: 01
subsystem: ui
tags: [header, sync-status, colour]
key-files:
  created: []
  modified:
    - src/styles/tokens.css
    - src/components/AppHeader.vue
    - src/components/AppHeader.test.ts
key-decisions:
  - "Offline has its own token, --color-status-offline (#EA580C, 3.56:1 on white); red stays for Not syncing and refused records"
commits: 2
plan_head_before: f3e622dea973fbffb7196ac83b8b69b2fbbfb05e
plan_head_after: 9651ca3925b514f5dd123a44694bb9fbfa025c11
completed: 2027-01-01
status: complete
---

# Quick 270101-vv0: Sync status colours Summary

The offline dot in the header is now orange (`--color-status-offline: #EA580C`), so red in the sync status appears only for "Not syncing" and refused records.

## Commits

- `ca1ee6a` test(quick-270101-vv0): the offline dot is orange, and red stays for failed syncs
- `9651ca3` fix(quick-270101-vv0): the offline sync dot is orange, not red

## Verification

- New test failed on the offline colour before the change (63 passed, 1 failed)
- `npx vitest run src/components/AppHeader.test.ts`: 64 passed
- Token line found in `src/styles/tokens.css`
- `npm run typecheck`: passed
- `npm test`: 22 files, 860 tests passed
- Not run: the human check in the app (turn the network off, press Sync Now; open a recovery-code session)

## Deviations from Plan

The test and the change are two commits (test, then fix), as the earlier batch items did.

## Self-Check: PASSED

Both commits are on `main`; the three listed files are the only source files changed.
