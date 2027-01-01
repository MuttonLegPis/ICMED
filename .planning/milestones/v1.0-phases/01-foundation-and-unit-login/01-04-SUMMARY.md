---
phase: 01-foundation-and-unit-login
plan: 04
subsystem: ui
tags: [vue, vitest, typescript, data-adapter, design-tokens, accessibility, tauri-api]

requires:
  - phase: 01-01
    provides: "Vue package, Vitest setup and src/adapters/desktop.ts with getSession()"
provides:
  - "DataAdapter interface, AdapterError, adapterKey and useAdapter()"
  - "MemoryAdapter for screen tests and browser preview; createAdapter()"
  - "Design tokens, base styles and eight shared components"
  - "A test that keeps the Tauri imports inside src/adapters/desktop.ts"
affects: [01-07, 01-08]

actuals:
  tokens: 16000
  basis: touched
  tasks: 3
  commits: 6
commits: 6
plan_head_before: e66a34a0c7b4f6d65d64c4440c5cf7511aece197
plan_head_after: ddbbe4668d438f97fa467a70b4dbfb54b437f7eb

tech-stack:
  added: []
  patterns:
    - "Views get data through useAdapter(); main.ts provides createAdapter()"
    - "Components style themselves with the custom properties in src/styles/tokens.css, never literal colours"

key-files:
  created: [src/types/session.ts, src/adapters/DataAdapter.ts, src/adapters/memory.ts, src/adapters/index.ts, src/adapters/adapters.test.ts, src/styles/tokens.css, src/styles/base.css, src/components/AppButton.vue, src/components/TextField.vue, src/components/PasswordField.vue, src/components/AuthCard.vue, src/components/AppDialog.vue, src/components/NoticeBanner.vue, src/components/AppHeader.vue, src/components/EmptyState.vue, src/components/form-components.test.ts, src/components/shell-components.test.ts]
  modified: [src/adapters/desktop.ts, src/main.ts]

key-decisions:
  - "MemoryAdapter normalizes recovery codes the way Rust will, because screens send the input as typed"
  - "MemoryAdapter has saved (restart) and emit() (startup_error, password_changed) so tests reach every state"
  - "AppDialog listens for Esc and Tab on the document, so they still work after a focused control is disabled"

requirements-completed: [REQ-project-scaffold, REQ-unit-login]

coverage:
  - id: D1
    description: "DataAdapter contract, MemoryAdapter and createAdapter(); DesktopSqliteAdapter answers getSession and rejects the rest until plan 01-08"
    requirement: REQ-unit-login
    verification:
      - kind: unit
        ref: "src/adapters/adapters.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Only desktop.ts imports the Tauri API, and MemoryAdapter is not in the production bundle"
    requirement: REQ-project-scaffold
    verification:
      - kind: unit
        ref: "src/adapters/adapters.test.ts#import rule"
        status: pass
      - kind: other
        ref: "npm run build && grep -rl preview-only dist (exit 1)"
        status: pass
    human_judgment: false
  - id: D3
    description: "AppButton, TextField, PasswordField, AuthCard, AppDialog, NoticeBanner, AppHeader and EmptyState behave as the UI contract says"
    requirement: REQ-unit-login
    verification:
      - kind: unit
        ref: "src/components/form-components.test.ts; src/components/shell-components.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Tokens and component styles look as the UI contract describes"
    verification: []
    human_judgment: true
    rationale: "No screen uses the components yet and jsdom does not lay out CSS, so nothing was looked at"

duration: 3min
completed: 2026-12-28
status: complete
---

# Phase 1 Plan 04: Data Contract and Shared Components Summary

**DataAdapter interface with an in-memory implementation, design tokens from the UI contract, and eight hand-written Vue components with keyboard and label tests**

## Performance

- **Duration:** about 3 min from the first failing test to the last commit
- **Started:** 2026-12-28T05:36:57Z
- **Completed:** 2026-12-28T05:39:35Z
- **Tasks:** 3 of 3
- **Files:** 17 created, 2 modified

## Accomplishments

- DataAdapter contract, MemoryAdapter, createAdapter() and the Tauri import rule
- Design tokens, base styles and the form components
- Dialog with a hand-made focus trap, header, notice banner and empty state

## Task Commits

1. **Task 1: DataAdapter contract, MemoryAdapter and import rule** - `97fb2c5` (test), `1f76fc1` (feat)
2. **Task 2: Design tokens and form components** - `6a20f83` (test), `523858a` (feat)
3. **Task 3: Dialog, header, notice and empty state** - `b7985da` (test), `ddbbe46` (feat)

## Verification

- `npm test`: exit 0, 35 tests in 4 files
- `npm run build` (includes `vue-tsc --noEmit`): exit 0
- `grep -rl "preview-only" dist`: exit 1
- `grep -nE '#[0-9A-Fa-f]{3,8}' src/components/*.vue`: exit 1
- `tokens.css` contains all nine colours in the plan

## Decisions Made

See `key-decisions` above. `AppButton` defaults to the primary variant, so screens must set `variant` on every other button.

## Deviations from Plan

**1. [Rule 2] `saved` and `emit()` on MemoryAdapter** - the listed constructor options cannot produce a restart, `startup_error` or the `password_changed` notice. Committed in `1f76fc1`.

**2. [Rule 1] WebView2's own password reveal button is hidden** (`base.css`) - it would sit on top of Show/Hide. Not tried in WebView2. Committed in `523858a`.

PasswordField also shows "Caps Lock is on" together with an error, not instead of it.

**Total deviations:** 2 auto-fixed. **Impact:** no new scope.

## Issues Encountered

The three failing-test commits fail because the module under test does not exist yet, not on an assertion.

## Known Stubs

| File | Stub | Resolved by |
|------|------|-------------|
| `src/adapters/desktop.ts` | every method except `getSession` rejects with `internal`; `onSessionChanged` does nothing | plan 01-08 (planned) |

## User Setup Required

None.

## Next Phase Readiness

- 01-07: pass `errors: { method: new AdapterError(code, count) }` to MemoryAdapter; provide it in tests with `global: { provide: { [adapterKey as symbol]: adapter } }`
- 01-07: show AppDialog with `v-if` and handle `@close` (ignore it while a request runs). TextField and PasswordField pass extra attributes to the input
- `App.vue` still calls `getSession()` directly; 01-07 replaces it

## Self-Check: PASSED

The 19 files exist, the six commits are on HEAD, and the coverage block classifies with no errors.
