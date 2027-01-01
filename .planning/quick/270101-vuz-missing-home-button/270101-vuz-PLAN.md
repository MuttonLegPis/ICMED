---
phase: quick-270101-vuz
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - src/components/AppHeader.vue
  - src/components/AppHeader.test.ts
  - src/views/SettingsView.test.ts
autonomous: true
requirements: []
must_haves:
  truths:
    - "On every unlocked screen the header has a Home button, and one press opens Home"
    - "Pressing Home with typed, unsaved text asks the existing discard question first; Keep editing stays and keeps the text, Discard opens Home"
    - "On Home the button is marked as the current page and a press does nothing"
    - "The Home button is disabled while a patient form or the settings are being saved, like the other header buttons"
  artifacts:
    - path: "src/components/AppHeader.vue"
      provides: "The Home button, first in the .buttons group"
      contains: "router.push({ name: 'home' })"
    - path: "src/components/AppHeader.test.ts"
      provides: "Order, disabled state, navigation and current-page tests for Home"
    - path: "src/views/SettingsView.test.ts"
      provides: "Proof that Home goes through the unsaved-changes guard"
  key_links:
    - from: "src/components/AppHeader.vue"
      to: "src/router.ts"
      via: "router.push to the route named home, so each screen's onBeforeRouteLeave guard runs"
      pattern: "name: 'home'"
---

<objective>
Add a Home button to the shared header, so the doctor reaches Home with one press from any screen.

Purpose: today the only way back is pressing Back, sometimes several times.
Output: one button in AppHeader.vue and its tests.

The header is already on all five unlocked screens (Home, case file, patient form, Trash, Settings), so no view changes. The unsaved-changes guards are `onBeforeRouteLeave` hooks in VisitEditor.vue, PatientFormView.vue and SettingsView.vue. They run on every router navigation, so a normal push needs no guard code of its own.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@src/components/AppHeader.vue
@src/components/AppHeader.test.ts
@src/views/SettingsView.test.ts

Sibling items 270101-vuy (sync spinner), 270101-vv0 (offline colour) and possibly 270101-vv1 (Search button) also edit AppHeader.vue. If one landed first, keep its changes. Touch only the `.buttons` group, never the `.sync` group or the status colours.
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: Add the Home button to the header</name>
  <files>src/components/AppHeader.vue, src/components/AppHeader.test.ts, src/views/SettingsView.test.ts</files>
  <behavior>
    - The header buttons read Home, Search, Trash, Settings, then Sync Now, also before the first sync status answer
    - Home has the secondary look and is disabled while `saving` is true, and enabled again after
    - With the router on trash, a click on Home ends on the route named home; there the button has aria-current "page", and it had none on trash
    - Settings with typed text: Home asks "Discard what you typed?"; Keep editing stays on settings with the text; Discard ends on home
    - Settings with nothing changed: Home leaves at once with no dialog
  </behavior>
  <action>
    Tests first. In src/components/AppHeader.test.ts:
    - Add 'Home' as the first entry in the three existing button-order expectations: "the right side is empty before the first answer...", "Trash and Settings stand after Search...", and "the unit name and the three buttons come first...". Correct the last two test names, since there are now four buttons and Home comes first.
    - In the "Trash and Settings stand after Search" test, also add the Home button to the `others` list, so its look and disabled state are checked with the same loop.
    - Add one test for navigation and the current-page mark. The `show` helper creates its router inline, so read it from the mounted wrapper (`header.vm.$router`) instead of changing the helper. Push to the route named trash, check Home has no aria-current, click Home, flush, then check the current route name is home and Home has aria-current "page".
    In src/views/SettingsView.test.ts add one row to the `WAYS` table: label 'Home', click 'Home', destination 'home'. Both existing `test.each(WAYS)` blocks then cover the guard.
    Run the two files and see the new expectations fail.

    Then in src/components/AppHeader.vue add one AppButton as the first child of the `.buttons` div, before Search. Copy the Trash button's shape: class "home", variant secondary, disabled bound to `saving`, aria-current "page" when `route.name` is 'home' and otherwise undefined, a click that pushes the route named home, and the visible text Home. Move the existing template comment about a press on its own page doing nothing to just above Home, because Home is now the first button it describes.

    Use push, not replace and not back: push runs the leave guards, and the router ignores it when already on Home. Do not add any dialog, confirm step or guard in the header. Do not reset the Home state, so Home keeps its filter, sort and scroll place as it does after Back. No icon, no keyboard shortcut, no new CSS, no new dependency: the existing `.buttons` styles already cover the gap and the current-page look.
  </action>
  <verify>
    <automated>npx vitest run src/components/AppHeader.test.ts src/views/SettingsView.test.ts && npm run typecheck && npm test</automated>
  </verify>
  <done>Home is the first header button on all unlocked screens, opens Home with one press, goes through the existing discard question when text is unsaved, and the full test suite and typecheck pass.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

None new. The button is an in-app navigation to an existing route; no input, storage or network is touched, and App.vue still hides unlocked screens when the session is locked.

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-vuz-01 | Denial of service (loss of typed text) | Home button in src/components/AppHeader.vue | medium | mitigate | Navigate only with router.push so the onBeforeRouteLeave guards run; disabled while saving; proven by the Home row in SettingsView.test.ts WAYS |
</threat_model>

<verification>
- `npm test` and `npm run typecheck` pass.
- `git diff --name-only` for this item lists only the three files in files_modified.
- Optional look in the app at the smallest window (1024 px wide): all header buttons are reachable; a second header line is fine.
</verification>

<success_criteria>
- One press on Home from a case file, patient form, Trash or Settings opens Home.
- No unsaved text is lost without the existing question.
- No new dependency, and the version in Cargo.toml is unchanged.
</success_criteria>

<output>
Create `.planning/quick/270101-vuz-missing-home-button/270101-vuz-SUMMARY.md` when done
</output>
