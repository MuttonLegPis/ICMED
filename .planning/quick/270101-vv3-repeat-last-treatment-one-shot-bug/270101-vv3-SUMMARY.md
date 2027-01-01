---
phase: quick-270101-vv3
plan: 01
subsystem: ui
tags: [visit-editor, repeat-last-treatment, undo]
status: complete
completed: 2027-01-01
key-files:
  modified:
    - src/components/VisitEditor.vue
    - src/components/VisitEditor.test.ts
    - scripts/app-smoke.mjs
commits: 2
plan_head_before: 4612d98eaa1cd4103be7e38b9856ec65005fcc66
plan_head_after: f3e622dea973fbffb7196ac83b8b69b2fbbfb05e
---

# Quick 270101-vv3: Repeat last treatment one-shot bug Summary

Repeat last treatment now adds the earlier treatment on every press; a double click adds it once, and undo removes each addition without leaving an empty line.

## Cause and fix

The component locked the button (`repeated` ref bound to `disabled`) after one press, until an undo restored the exact earlier text. The lock is gone. `repeat()` ignores clicks with `detail` above 1, and keeps one entry per press so `input()` can remove the empty line after any undo. `append()` is unchanged.

## Commits

- 4a05991: test(quick-270101-vv3): Repeat last treatment works on every press
- f3e622d: fix(quick-270101-vv3): Repeat last treatment adds the treatment on every press

## Verification

- Before the fix, the three new or changed tests failed (76 others in the file passed).
- `npm test`: 22 files, 859 tests passed.
- `npm run typecheck`: passed. `node --check scripts/app-smoke.mjs`: passed.
- Headless Edge, a scratchpad page running `append()` from `rich-text.ts` with the same undo rule: three presses then three `execCommand('undo')` restored each earlier state, starting from an empty box, from text, and from text ending in an empty line.

## Not run

- `scripts/app-smoke.mjs` against the built app, and the plan's manual check in the app (timed presses and Ctrl+Z).

## Deviations from Plan

None. One expected string in the new test was corrected after the fix: the jsdom editor mock keeps the empty line's `<br>`, which real Edge drops.

## Self-Check: PASSED
