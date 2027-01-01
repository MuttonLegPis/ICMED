---
phase: quick-270101-vux
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - src/views/HomeView.vue
  - src/views/HomeView.test.ts
  - src/App.test.ts
autonomous: true
requirements: []
must_haves:
  truths:
    - "Home opens on the unit that is logged in, also when another unit was logged in before in the same run of the app and only a tab or a column header was pressed on Home"
    - "A unit chosen in the filter on Today's visits is still chosen after Back from a case file, New patient, Settings and Trash, at Vasna and at Vadodara"
  artifacts:
    - path: "src/views/HomeView.vue"
      provides: "Home remembers the unit only when it is not the logged-in one"
      contains: "homeState"
    - path: "src/App.test.ts"
      provides: "The logged-in unit wins after another login, and a reset still forgets a chosen unit"
    - path: "src/views/HomeView.test.ts"
      provides: "The chosen unit survives every way back to Today's visits"
  key_links:
    - from: "src/views/HomeView.vue"
      to: "src/home-state.ts"
      via: "the watcher on tab, unit, sort and descending writes homeState.unit; setup reads it before the session's unit"
      pattern: "Object.assign\\(homeState"
---

<objective>
Home must follow the logged-in unit, and must keep a unit that the user picked in the filter.

Root cause, in `src/views/HomeView.vue`: the filter starts as `homeState.unit ?? home.value?.clinicId`, and `home-state.ts` says `unit` is "none until another than the logged-in unit was chosen". But the watcher on `[tab, unit, sort, descending]` writes `unit` on every change of any of the four. So one press on a tab at Vasna stores `vasna` as if it had been chosen, and from then on it wins over the unit that is logged in.

Checked while planning:
- After a tab press at Vasna and then a Vadodara login, the header says "Vadodara Unit" and the filter says Vasna. The fix below cures this. It was reproduced with session changes sent by a test. No way to reach it in the released app was found: changing a PC's unit goes through setup, which already forgets the filter. The SUMMARY must say so.
- Back from a case file, New patient, Settings and Trash already keeps the chosen unit: all four in jsdom for both units, and the last three in headless Edge for a Vasna login. That needs a test to hold it, not a code change.
- After the app is closed and opened, the filter starts on the logged-in unit. This is the locked behavior of D-10 and D-11 (Phase 5: "starts on the logged-in unit", "kept until the app closes"). Do not store the filter on disk.

Output: one changed expression in `HomeView.vue`, and tests.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@src/home-state.ts
@src/views/HomeView.vue
@src/App.vue
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: Home stores the unit only when it is not the logged-in one</name>
  <files>src/App.test.ts, src/views/HomeView.test.ts, src/views/HomeView.vue</files>
  <read_first>
    - src/App.test.ts: the test "after a reset, Home starts on the unit the PC is then set up as", and the helpers `start`, `answering`, `unlocked`
    - src/views/HomeView.test.ts: the helpers `openToday`, `choose`, `click`, `back`, `radio`, `caption`, `clock`, `seenToday`, and the test "Back from a file opened in %s restores that tab and row"
    - src/views/HomeView.vue: the setup of `unit`, and the watcher that assigns to `homeState`
  </read_first>
  <behavior>
    - App: unlocked at Vasna, "All case files" pressed, then the session becomes locked and unlocked at Vadodara (two `adapter.emit` calls, no setup between): the checked radio is `vadodara`. Fails before the fix with `vasna`.
    - App, existing reset test: `all` is chosen in the filter instead of a tab being pressed; after `setup_required` and a Vadodara unlock the checked radio is `vadodara`.
    - Home, on Today's visits, for each pair of login and choice (vasna, vadodara), (vasna, all), (vadodara, vasna), (vadodara, all): the filter starts on the login; after the choice, the checked radio and the caption stay the same after each of: a row opened and Back, New patient and Back, Settings and Back, Trash and Back.
  </behavior>
  <action>
Tests first.

In `src/App.test.ts`, add the first behavior as a new test next to the reset test. Then change the reset test to choose the `all` radio (`setValue()` on it) in place of the tab press, and update its comment. Reason: after the fix a tab press no longer stores a unit, so the old version would pass even without `resetHomeState()` in `App.vue`.

In `src/views/HomeView.test.ts`, add one `test.each` in the Today's visits part for the third behavior. Call `setSession` with the login before `openToday`. The list needs a row under every choice, so give `MemoryAdapter` one patient with a visit today at each unit (the `visit` helper writes only Vasna visits; override `clinicId`). In Settings and Trash the button is "Back"; on the form and the case file it is "Back to patients". These cases pass before the fix too: they hold what already works.

Run the tests and see that only the new App test fails.

Then the fix in `src/views/HomeView.vue`, in the watcher that assigns to `homeState`: store `unit` as undefined when it equals `home.value?.clinicId`, otherwise as it is. `tab`, `sort` and `descending` stay as they are. Change nothing in `home-state.ts`, whose comment already describes this, and nothing in `App.vue`.
  </action>
  <verify>
    <automated>npm test -- src/App.test.ts src/views/HomeView.test.ts src/views/CaseFileView.test.ts && npm run typecheck</automated>
  </verify>
  <done>The new App test failed before the change in HomeView.vue and passes after it. All tests in the three files and the type check pass. The only changed line of product code is in the watcher in HomeView.vue.</done>
</task>

</tasks>

<threat_model>
| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-vux-01 | Tampering | unit filter in HomeView.vue | low | accept | The filter only selects what is listed. The core takes the unit of a new record from the session (`new_row_meta`), never from the page. |
</threat_model>

<verification>
`npm test` and `npm run typecheck` pass.
</verification>

<success_criteria>
- Home shows the logged-in unit unless the user picked another one
- A picked unit survives every way back to Home until the app closes
- No new dependency, nothing new stored on disk
</success_criteria>

<output>
Create `.planning/quick/270101-vux-default-unit-reset-in-today-s-visit/270101-vux-SUMMARY.md` when done
</output>
