---
phase: quick-270101-vuz
plan: 01
subsystem: ui
tags: [header, navigation]
status: complete
key-files:
  modified:
    - src/components/AppHeader.vue
    - src/components/AppHeader.test.ts
    - src/views/SettingsView.test.ts
key-decisions:
  - "Home uses router.push, so the existing onBeforeRouteLeave guards ask before typed text is discarded"
commits: 2
plan_head_before: ed9d01a00fe82ffc18a2aadcafab49d56bd1af08
plan_head_after: 4612d98eaa1cd4103be7e38b9856ec65005fcc66
completed: 2027-01-01
---

# Quick 270101-vuz: Missing Home button Summary

The header now has a Home button, first in the button group, that opens Home with one press from any unlocked screen.

## What changed

- `AppHeader.vue`: secondary button, disabled while `saving`, `aria-current="page"` on Home. The "press on its own page does nothing" comment moved above it.
- `AppHeader.test.ts`: button order, disabled state, navigation and current-page mark.
- `SettingsView.test.ts`: a `Home` row in `WAYS`, so Home is proven to ask before discarding typed settings.

## Commits

- `e95d338` test(quick-270101-vuz): Home is the first header button and asks before discarding
- `4612d98` feat(quick-270101-vuz): a Home button in the header opens Home with one press

## Verification

- RED before the change: 6 failed, 80 passed in the two files.
- After: the two files 86/86; `npm test` 858/858 in 22 files; `npm run typecheck` clean.
- Not done: no visual check in the running app (1024 px window).
- The discard question is tested from Settings only. The patient form and visit editor use the same kind of route-leave guard, but have no Home-specific test.

## Deviations from Plan

None - plan executed as written.

## Self-Check: PASSED

Both commits are on HEAD and the three files are in the diff.
