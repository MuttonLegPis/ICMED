---
phase: 01-foundation-and-unit-login
plan: 07
subsystem: ui
tags: [vue, vue-router, vitest, accessibility, print-css, login, recovery-code]

requires:
  - phase: 01-04
    provides: "DataAdapter, MemoryAdapter, design tokens and shared components"
provides:
  - "Setup, Login, Home, Reset and start-up error screens with their error copy"
  - "useSession(), createAppRouter(), errorMessage() and the IST date line"
affects: [01-08]

actuals:
  tokens: 23000
  basis: touched
  tasks: 3
  commits: 6
commits: 6
plan_head_before: 761b4b542011053bbce4dac30440ce902972ead9
plan_head_after: cbae95429942de99eb0af92999f8357660c59f92

tech-stack:
  added: []
  patterns:
    - "Screens follow the session: views call setSession() with what an adapter call returns, and App.vue moves the route"
    - "Error text comes from errorMessage() in src/messages.ts"

key-files:
  created: [src/router.ts, src/session.ts, src/messages.ts, src/ist-date.ts, src/ist-date.test.ts, src/views/HomeView.vue, src/views/StartupErrorView.vue, src/views/SetupView.vue, src/views/SetupView.test.ts, src/views/LoginView.vue, src/views/LoginView.test.ts, src/components/ResetDialog.vue, src/components/ResetDialog.test.ts, src/styles/print.css]
  modified: [src/App.vue, src/App.test.ts, src/main.ts, src/adapters/index.ts, src/adapters/adapters.test.ts]

key-decisions:
  - "A wrong recovery code stays in the field so it can be checked; passwords and the reset secret are cleared after a failure"
  - "App.vue renders a view only when the route matches the session kind, so no screen shows for the wrong session"
  - "The recovery print sheet is teleported to body; print.css hides everything else only while it exists"
  - "The browser preview opens on Login with ?locked (dev build only)"

requirements-completed: [REQ-unit-login]

coverage:
  - id: D1
    description: "Session routing, Home with the IST date and notices, and the start-up error screen"
    requirement: REQ-unit-login
    verification:
      - kind: unit
        ref: "src/App.test.ts; src/ist-date.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Setup: sign-in, download progress and the recovery code, with every error state"
    requirement: REQ-unit-login
    verification:
      - kind: unit
        ref: "src/views/SetupView.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Password login, recovery code login and Reset this PC"
    requirement: REQ-unit-login
    verification:
      - kind: unit
        ref: "src/views/LoginView.test.ts; src/components/ResetDialog.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "The screens look as the UI contract describes, including focus rings and 125% and 150% zoom"
    requirement: REQ-unit-login
    verification: []
    human_judgment: true
    rationale: "Only the first Setup and Login screens were looked at (headless Edge, 1280x800, 100%)"
  - id: D5
    description: "Print code prints only the recovery sheet"
    requirement: REQ-unit-login
    verification: []
    human_judgment: true
    rationale: "jsdom applies no print CSS; the tests cover the sheet's content and the window.print call only"

duration: 5min
completed: 2026-12-28
status: complete
---

# Phase 1 Plan 07: Setup, Login, Home and Reset Screens Summary

**The Phase 1 screens on the shared components, routed by session state and working against MemoryAdapter, with the UI contract's copy**

## Performance

- **Duration:** about 5 min
- **Started:** 2026-12-28T06:07:26Z
- **Completed:** 2026-12-28T06:12:12Z
- **Tasks:** 3 of 3
- **Files:** 14 created, 5 modified

## Accomplishments

- The app opens on Setup, Login, Home or the start-up error according to the session
- Setup runs from sign-in to Home, showing the recovery code once with a printable sheet
- Login, recovery code login and Reset this PC, each with its error messages

## Task Commits

1. **Task 1: Session routing, Home and start-up error** - `06fbca2` (test), `75358de` (feat)
2. **Task 2: Setup screen with recovery code** - `9945b4b` (test), `a826c46` (feat)
3. **Task 3: Login, recovery login and Reset this PC** - `96d64b7` (test), `cbae954` (feat)

## Verification

- `npm test`: exit 0, 74 tests in 8 files
- `npm run build` (includes `vue-tsc --noEmit`): exit 0
- `grep -rl preview-only dist`: exit 1
- The storage and console grep over `src`: exit 1
- Headless Edge on the dev server: `/` shows Setup and `/?locked` shows Login as described

## Decisions Made

See `key-decisions` above.

## Deviations from Plan

**1. [Rule 3 - Blocking] `?locked` in the browser preview** - MemoryAdapter forgets everything on reload and there is no logout, so the plan's human check could not reach Login, recovery or reset. `createAdapter()` now starts it set up when the URL has `?locked`. Files: `src/adapters/index.ts`, `src/adapters/adapters.test.ts`. Committed in `cbae954`.

**Total deviations:** 1 auto-fixed. **Impact:** dev build only; not in the production bundle.

## Issues Encountered

None. The failing-test commits fail mainly because the modules and screens do not exist yet.

## Human Check (end of phase)

Run `npm run dev` and open in Microsoft Edge:

- `http://localhost:1420` - setup: unit ID `vasna`, password `preview-only`; then Print code and Home
- `http://localhost:1420/?locked` - login, recovery code `ABCD-EFGH-JKMN-PQRS`, and reset

Expected: white cards, teal button, clear text, visible focus ring, no sideways scrolling at 125% and 150% zoom. Stop with Ctrl+C.

## Known Stubs

| File | Stub | Effect | Resolved by |
|------|------|--------|-------------|
| `src/adapters/desktop.ts` (from 01-04) | every method except `getSession` rejects with `internal` | In the desktop app, Setup, Login and Reset show "The app had a problem", and Close app does nothing | plan 01-08 |

## User Setup Required

None.

## Next Phase Readiness

For 01-08:

- Setup switches to "Downloading records" at the first `onProgress` call, so call `onProgress(0)` as soon as the server accepts the password.
- `resetPc` must refuse with `AdapterError('pending_changes', count)`; the screen shows the count.
- `onSessionChanged` must deliver `password_changed`; Home already shows the notice.

## Self-Check: PASSED

The 14 created files exist, the six commits are on HEAD, and the coverage block classifies with no errors.
