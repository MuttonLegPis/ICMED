# Phase 2: UI Review

**Audited:** 2026-12-29
**Baseline:** 02-UI-SPEC.md (approved)
**Screenshots:** captured, `.planning/ui-reviews/02-20261229-005757/` (25 images)
**Interaction captures:** off (`workflow.ui_interaction_capture` is false)

**How captured:** the Playwright CLI is not installed, so headless Edge was driven by a script over CDP against the dev server already running on port 1420. States were reached with scripted input, seeded test patients and forced adapter errors.

**Limits:** this is the browser preview with the in-memory adapter, not the Tauri window or the Rust core. 683x427 stands in for 150% scaling of a 1024x640 window. No screen reader was run. No console log was collected.

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 4/4 | Strings match the contract; only a small redundancy under the lookup field |
| 2. Visuals | 3/4 | Match warning drops out of view when it wraps; old field errors stay on filled fields |
| 3. Color | 3/4 | Two error messages are not in the destructive colour |
| 4. Typography | 3/4 | Link buttons are weight 400; the contract gives buttons 600 |
| 5. Spacing | 4/4 | Token-based throughout; no defect seen |
| 6. Experience Design | 3/4 | Focus falls to `body` after "Try again"; warnings and errors can be off screen |

**Overall: 20/24**

No BLOCKER found. All findings below are WARNING unless marked as a note.

---

## Top 3 Priority Fixes

1. **The duplicate warning is not visible when the panel wraps.** At 683px wide the panel sits below "Save patient" (`06-new-match-683.png`), so the doctor can register a duplicate without seeing it. The contract asks for this wrap, so this is a gap in the contract as well. Fix: show a short visible line near the Name field or the Save button ("2 possible matches") when the panel has wrapped. The count already exists in `MatchPanel.vue`, visually hidden.
2. **Focus is lost after "Try again".** With the button focused, Enter removes it and focus goes to `body`, which the contract forbids ("never leaving it on `body`"). Fix: in `HomeView.vue`, after `load()` from the button, focus the lookup field on a first-load retry, or the first new row on a later-page retry.
3. **Field errors stay after the field is corrected.** After an empty Save, typing a name leaves "Enter the name." and the red border on a filled field (`04-new-match.png`). Fix: in `PatientFormView.vue`, clear each error when its value changes. Plan 02-02 specified clearing on the next submit, so this changes that decision.

---

## Detailed Findings

### 1. Copywriting (4/4)

- Checked against the Copywriting Contract: CTAs, both empty states, lookup errors, list load error, match error, save error, case-file error and the discard dialog match.
- Note: with a lookup error, two lines both give "VAS-12 or 12" examples, the error and then the helper (`12-lookup-error.png`). Both strings are contract copy.

### 2. Visuals (3/4)

- WARNING: wrapped match panel is below the fold (fix 1).
- WARNING: stale field errors (fix 3).
- WARNING: the shared-code lookup table (`13-lookup-duplicate.png`) has no heading or caption. It sits directly above "Recent patients" with the same headers, and its column widths differ from the table below. Add an accessible caption such as "Patients with this code".
- Good: one clear primary button per screen, a text label on every control, and the gender selection shows by border and background (`17-edit.png`). Long names wrap with no sideways scrolling at 1280, 1024 and 683.

### 3. Color (3/4)

- WARNING: the contract gives error text the destructive colour. "Could not load patients." (`HomeView.vue`, `.failed p`) and "Could not check for existing patients. You can still save." (`MatchPanel.vue`) render in body text colour (`21-home-failed.png`, `22-match-failed.png`). The second is advisory, so plain text is defensible there. The first is a failure and should be red.
- Accent use stays on the reserved list: primary button, focus ring, unit name, header line, selected gender.
- No colour literals in components; all come from `tokens.css`.

### 4. Typography (3/4)

- WARNING: `AppButton.vue` `.link` sets `font-weight: var(--body-weight)`. This affects "Back to patients" and "Back to case file". The contract's Label role (600) includes buttons. Either use 600 or record the exception in the contract.
- Sizes seen: 14 and 20. Weights: 400 and 600. The 28px display size appears only on the Phase 1 recovery code.

### 5. Spacing (4/4)

- Gaps and padding use the spacing tokens. Control height, content width, form width and panel minimum width match the contract.
- No arbitrary pixel values in the Phase 2 components. The lookup button offset is a `calc` of tokens.
- Note: the "Address" label has no gap before its text (`CaseFileView.vue`). The contract does not specify one for this pair.

### 6. Experience Design (3/4)

- WARNING: focus falls to `body` after "Try again" (fix 2). Reproduced on the first-load retry; the later-page retry uses the same button, by code reading only.
- WARNING: after a failed save, focus moves to Name, as the contract says, while the error sits above the Save button about 430px lower. At 1024x600 both were visible (`25-save-failed-1024x600.png`). In a 427px-high viewport (150% scaling) they cannot both fit, so a sighted user may see only the form re-enable. Scroll the alert into view after focusing, if both cannot be shown.
- Note: a long name makes the sticky bar 125px at 1280 and 153px at 683x427, about a third of that viewport (`16-case-683.png`). The contract allows the bar to grow.
- Note: repeating the same wrong code does not re-announce the error (already recorded in 02-06-SUMMARY.md). Code reading only.

Verified working in the preview:
- Initial focus on the lookup field, Name and the case-file heading.
- Discard dialog with focus on "Keep editing".
- List loads 50 more on scroll.
- Back restores 100 rows, the scroll position (2841 to 2841) and the focused row.
- Error states for list, save, match check and missing case file.

Not exercised: saving-in-progress state, double submit, Escape on the dialog, history Back, screen reader output.

Registry audit: skipped, no `components.json` (shadcn not used).

---

## Files Audited

- `src/views/HomeView.vue`, `PatientFormView.vue`, `CaseFileView.vue`, `SetupView.vue`
- `src/components/MatchPanel.vue`, `PatientTable.vue`, `PatientDetails.vue`, `PatientCode.vue`, `TextField.vue`, `AppButton.vue`, `AppDialog.vue`, `EmptyState.vue`, `AppHeader.vue`, `NoticeBanner.vue`
- `src/App.vue`, `router.ts`, `home-state.ts`, `patient.ts`, `messages.ts`, `ist-date.ts`
- `src/styles/tokens.css`, `base.css`, `print.css`
- `src/adapters/index.ts`, `memory.ts`
- `src-tauri/tauri.conf.json` (minimum window 1024x640)

The 375px capture is below the app's minimum window width and was not scored.
