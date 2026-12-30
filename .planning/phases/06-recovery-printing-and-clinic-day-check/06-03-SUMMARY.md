---
phase: 06-recovery-printing-and-clinic-day-check
plan: 03
subsystem: ui
tags: [settings, clinic-header, sqlite, tauri, vue, sticky-header]

requires:
  - phase: 06-recovery-printing-and-clinic-day-check
    provides: "06-01: the header's .buttons group and UNLOCKED_ROUTES with trash"
  - phase: 01-foundation-and-unit-login
    provides: "the empty clinic_settings table"
provides:
  - "core clinic_header and save_clinic_header, with ClinicHeader { name, address, phone }"
  - "DataAdapter getClinicHeader and saveClinicHeader, in the desktop and memory adapters"
  - "Settings page, route settings and the header button"
  - "DiscardDialog.vue, shared by the patient form and Settings"
  - "--header-height as the header's measured height, --header-min-height for one line"
affects: [06-06, 06-07]

actuals:
  tokens: 46500
  basis: touched
  tasks: 2
  commits: 4
plan_head_before: 6d6c1f1b0f938ada08d3d65f14f96031aaaa434a
plan_head_after: 4af13e36b54c8ab7fe4f8677bf5c9ec0ba858fa9

tech-stack:
  added: []
  patterns:
    - "Whatever sticks below the header reads --header-height, which AppHeader writes from a ResizeObserver"
    - "MemoryAdapter keeps the clinic header in data.header, so saved carries it across a restart"

key-files:
  created:
    - crates/core/src/settings.rs
    - src/components/DiscardDialog.vue
    - src/views/SettingsView.vue
    - src/views/SettingsView.test.ts
  modified:
    - src/components/AppHeader.vue
    - src/styles/tokens.css
    - src/adapters/memory.ts
    - src/views/PatientFormView.vue

key-decisions:
  - "The clinic header is three rows in clinic_settings (clinic_name, address, phone); a missing row reads as ''"
  - "The limits are checked only in Rust and by maxlength; MemoryAdapter only trims"
  - "A long refused patient name is still cut with an ellipsis, as built in Phase 4; the sentence around it shows whole"

patterns-established:
  - "A page that asks before discarding drops an earlier waiting question (answers it 'stay') before asking again"

requirements-completed: [REQ-clinic-settings]

coverage:
  - id: D1
    description: "The clinic header is stored trimmed in one transaction, within its UTF-16 limits, survives a restart, is never pending and is closed to a locked app"
    requirement: REQ-clinic-settings
    verification:
      - kind: unit
        ref: "cargo test -p icmed-core --lib settings::"
        status: pass
    human_judgment: false
  - id: D2
    description: "Settings page from a header button: load, save by button, Ctrl+S and Enter, failures, and the discard question on Back, header buttons, a search result and the window X"
    requirement: REQ-clinic-settings
    verification:
      - kind: unit
        ref: "src/views/SettingsView.test.ts"
        status: pass
      - kind: unit
        ref: "src/shortcuts.test.ts#on Settings"
        status: pass
    human_judgment: false
  - id: D3
    description: "The header wraps onto a second line and the patient bar and tool row follow its real height"
    requirement: REQ-clinic-settings
    verification:
      - kind: unit
        ref: "src/components/AppHeader.test.ts#the measured height goes into --header-height, and the next header takes over"
        status: pass
      - kind: manual_procedural
        ref: "headless Edge against npm run dev, at 1024px and 900px wide"
        status: pass
    human_judgment: true
    rationale: "Checked in headless Edge, not in the app window at 150% on the clinic PC; a long refused name is cut with an ellipsis, which the user may or may not accept"
  - id: D4
    description: "Settings saved in the real app are still there after it is closed and opened again"
    requirement: REQ-clinic-settings
    verification: []
    human_judgment: true
    rationale: "The new Tauri commands compile and the core is tested, but the app was not built or opened for this plan"

duration: 6min
completed: 2026-12-31
status: complete
---

# Phase 6 Plan 03: Clinic Header Settings Summary

**Each PC stores its own print header (name, address, phone) on a new Settings page, and the app header wraps to a second line instead of cutting off.**

## Performance

- **Duration:** at most 6 min (from 06-02's last commit at 19:42Z to the last task commit at 19:48Z)
- **Completed:** 2026-12-30T19:48Z (31 December, India)
- **Tasks:** 2
- **Files modified:** 20

## Accomplishments

- `settings.rs`: the header is stored trimmed, all three fields together, and is in no sync statement
- Settings page with Back, one header button next to Trash, and no form when the load fails
- Typed settings are asked about before they are left, with the patient form's dialog, now `DiscardDialog.vue`
- The header's height is measured, so the patient bar, the writing card's tool row and the scroll padding follow it

## Task Commits

1. **Task 1: The Settings page, from the button to the database** - `9e8ee0f` (test), `a11c5ab` (feat)
2. **Task 2: A header that wraps instead of cutting off** - `4b8bacc` (test), `4af13e3` (feat)

## TDD and Verification

- RED: Task 1, 29 web tests failed and the Rust tests did not compile. Task 2, the height test failed; the header order test already passed, as Task 1 had placed the button.
- GREEN: `source scripts/dev-env.sh && npm run verify` exit 0 (747 web tests, 116 Worker tests, 7 script tests, 213 Rust tests with 1 ignored plus 9 ignored elsewhere, clippy clean).
- `git diff --exit-code 6d6c1f1 HEAD -- crates/core/migrations crates/core/src/sync.rs worker package.json package-lock.json Cargo.lock` printed nothing.
- `scripts/app-smoke.mjs` was not run.

## What the browser check showed

`npm run dev` in headless Edge, with a two-name refused list (first name 52 characters) and state "Not syncing" set in the memory adapter for the moment, then undone.

- At 1024px and 900px: the header is two lines and 94px high. Unit, Search, Trash and Settings are on the first; the message, the state and Sync Now are on the second, at the right.
- No sideways scrolling on Settings or a case file.
- The patient bar starts at 94px and the tool row right under the bar, also when scrolled. Nothing is covered.
- The long name is cut with an ellipsis at both widths. The rest of the sentence shows whole.
- Without the temporary change the header is one line, 48px high, at both widths.

## Decisions Made

See key-decisions above. Back uses `router.back()`, as the Trash page does. After a save, focus returns to the control it was on.

## Deviations from Plan

None - plan executed as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required. Each PC needs its own header typed in on Settings.

## Next Phase Readiness

- 06-06 can print from `getClinicHeader`; all three fields blank means no header was set.
- Ctrl+P is not in the app's key listener yet, so on Settings it does nothing in the app but the webview's own print is not prevented. The printing plans add it.

## Self-Check: PASSED

- The four created files and commits `9e8ee0f`, `a11c5ab`, `4b8bacc`, `4af13e3` exist.
