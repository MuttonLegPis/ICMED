---
phase: quick-270101-vuy
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - src/components/AppHeader.vue
  - src/components/AppHeader.test.ts
autonomous: true
requirements: []

must_haves:
  truths:
    - "While the header says Syncing, a turning ring stands beside the words"
    - "Pressing Sync Now shows the ring at once, and it goes when the sync has ended"
    - "Synced, Offline and Not syncing show no ring that turns"
    - "With reduced motion set in Windows, Syncing keeps its words and its still amber dot"
  artifacts:
    - path: "src/components/AppHeader.vue"
      provides: "The spinner in the sync state of the header"
      contains: "spinner"
    - path: "src/components/AppHeader.test.ts"
      provides: "Tests that the spinner shows only while syncing"
      contains: "spinner"
  key_links:
    - from: "src/components/AppHeader.vue"
      to: "src/sync-status.ts"
      via: "the existing computed `state`, which is 'syncing' while Sync Now runs or the core reports it"
---

<objective>
Show a loading spinner in the header while a sync is in progress.

Purpose: today Syncing differs from Synced only by its words and the colour of an 8px dot, so a running sync is easy to miss.
Output: the dot of the Syncing state becomes a turning ring, with tests.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@src/components/AppHeader.vue
@src/components/AppHeader.test.ts
@src/components/ListSpinner.vue

- `state` in AppHeader.vue already combines Sync Now (`pressing`, at least one second) with the status polled every second. Use it. Do not change the script block, the adapters or the Rust core.
- ListSpinner.vue is the model for the ring, but do not mount it here. It has its own `role="status"`, and Syncing must stay unannounced (`announced` in AppHeader.vue, and the tests '%s is announced: %s'). It is also 20px high and repeats the label.
- Siblings 270101-vuz (Home button, in `.buttons`) and 270101-vv0 (colour of `.offline .dot`) edit the same two files in other places. Leave those places alone. No order between the items is needed.
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: Turn the Syncing dot into a spinner</name>
  <files>src/components/AppHeader.vue, src/components/AppHeader.test.ts</files>
  <behavior>
    - State syncing from the status: the header has one `.spinner`, and it is the state's `.dot` with aria-hidden "true"
    - States synced, offline and notSyncing: no `.spinner`
    - Sync Now pressed while offline: `.spinner` is there at once, and gone when the sync has ended
    - Syncing is still not announced: the live region stays empty (existing test, unchanged)
  </behavior>
  <action>
    Tests first, in AppHeader.test.ts, by extending two existing tests:
    1. In '%s has its text, its own dot class and a hidden dot', expect that the `.dot` in the state has the class `spinner` exactly when the state name is 'syncing'.
    2. In 'shows Syncing at once, for one second when the answer is immediate, and keeps focus', expect `.spinner` to exist right after the first press, and not to exist after the final wait, where the text is 'Synced · just now'.
    Run the file and see both fail.

    Then in AppHeader.vue:
    1. Template: in the state span that is not announced (the one after the live region), give the `.dot` span the class `spinner` when `state` is 'syncing', with a class binding. Keep `class="dot"` and aria-hidden. The two dots in the live region stay as they are, because Syncing never shows there.
    2. Style: keep the `.syncing .dot` rule as it is; it is the still form for reduced motion. After the last dot rule add a media query for `prefers-reduced-motion: no-preference` with a `.syncing .spinner` rule: width and height `--space-md`, border `--accent-line-width` solid `--color-border`, top border colour `--color-status-busy`, background none, and a `spin` animation of 1s, linear, infinite. Add the `spin` keyframes (to: rotate one turn) in this style block, because scoped keyframes of ListSpinner.vue do not reach this component. Use the tokens, not literal sizes or colours.
    3. Put a one-line comment over the media query: with reduced motion the dot stays still, since base.css would leave a ring that does not turn, which looks like Not syncing.

    Add no component, dependency, prop, token or text, and do not change the version (CLAUDE.md).
  </action>
  <verify>
    <automated>npx vitest run src/components/AppHeader.test.ts && npm run typecheck && npm test</automated>
    <human-check>Run `npm run dev`, go to Home and press Sync Now: an amber ring turns beside "Syncing…" for about a second, then the green dot is back and the header height has not changed.</human-check>
  </verify>
  <done>The two extended tests failed before the change and pass after it; the whole test suite and the type check pass; only the two listed files changed.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

None is added or changed: the spinner reads a state the header already shows.

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-vuy-01 | Information disclosure | src/components/AppHeader.vue | low | accept | The change is a class and CSS; no patient data is shown, logged or sent |
</threat_model>

<verification>
- `npx vitest run src/components/AppHeader.test.ts` passes, with the spinner expectations in it
- `npm run typecheck` and `npm test` pass
</verification>

<success_criteria>
- The ring shows in the header whenever the header says Syncing, and only then
- Nothing new is read out by a screen reader, and reduced motion is respected
</success_criteria>

<output>
Create `.planning/quick/270101-vuy-missing-sync-loader/270101-vuy-SUMMARY.md` when done
</output>
