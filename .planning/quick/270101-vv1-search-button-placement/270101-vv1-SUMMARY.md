---
phase: quick-270101-vv1
plan: 01
status: complete
completed: 2027-01-01
commits: 2
plan_head_before: 9651ca3
plan_head_after: d214c61
key-files:
  modified:
    - src/views/HomeView.vue
    - src/components/AppHeader.vue
    - src/App.test.ts
---

# Quick 270101-vv1: Search button placement Summary

On Home, Search is now the last item of the Vasna / Vadodara / All row, below New patient; the header keeps Search on every other unlocked screen.

## Commits

- `0501b0f` test: Search on Home is last in the unit filter row (only the `home` row failed)
- `d214c61` feat: Search on Home is at the right of the unit filter row

## Verification

- `npm run typecheck`: passed
- `npm test`: 22 files, 860 tests passed
- `npm run verify:web`: exit 0 (build; 17 script tests; 860 app tests; worker typecheck; 116 worker tests)
- Not done: the browser check of the layout (right edge in line with New patient, also at 1024px). jsdom applies no CSS, so this is still for a person to look at.
- Not run: `cargo test` and `cargo clippy` (no Rust file changed)

## Deviations from Plan

None - plan executed as written. `AppHeader.test.ts` needed no change: it mounts the header on no route, so its button order still includes Search.

## Self-Check: PASSED

Both commits are on `main` and the three files are committed.
