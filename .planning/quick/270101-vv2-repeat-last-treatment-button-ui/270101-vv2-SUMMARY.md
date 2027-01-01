---
phase: quick-270101-vv2
plan: 01
status: complete
completed: 2027-01-01
commits: 2
plan_head_before: d4ea2e31b3f4b3911d3e9ddf0f6ddf2031ace4c0
plan_head_after: ed9d01a00fe82ffc18a2aadcafab49d56bd1af08
key-files:
  modified:
    - src/components/VisitEditor.vue
    - src/components/VisitEditor.test.ts
    - src/components/VisitList.test.ts
    - scripts/app-smoke.mjs
---

# Quick 270101-vv2: Repeat last treatment is an icon button

The text button is now an inline two-arrow repeat icon with the native tooltip and accessible name "Repeat last treatment". Its behaviour, disabled binding and the "From {date}" text are unchanged.

## Commits

- `7b26af5` test: find the button by its accessible name, plus one test for the icon, tooltip and label (8 tests failed before the change)
- `ed9d01a` feat: icon button, `.repeat svg` rule, and both lookups in `scripts/app-smoke.mjs` by `aria-label`

## Verification

- `npx vitest run` on VisitEditor, VisitList and PrintSheet tests: 179 passed
- `npm test`: 855 passed (22 files)
- `npm run typecheck`: passed
- `node --check scripts/app-smoke.mjs`: passed; no lookup by the old button text remains
- Not run: `scripts/app-smoke.mjs` against a built app
- Not run: the plan's human check (icon centred beside "From {date}", tooltip on hover, press adds the old treatment)

## Deviations from Plan

None.

## Self-Check: PASSED

Both commits are on HEAD and the four files are in the diff.
