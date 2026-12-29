# Phase 3 — UI Review

**Audited:** 2026-12-30
**Baseline:** 03-UI-SPEC.md (approved)
**Screenshots:** not captured (no dev server on 3000, 5173, 8080 or 1420). This is a code-only audit. One CSS stacking defect was reproduced in headless Edge with a small replica, not in the app.
**Interaction captures:** off

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 3/4 | Contract copy matches; the date message is wrong for an empty or too-old date |
| 2. Visuals | 2/4 | The disabled Repeat button paints over the sticky tool row |
| 3. Color | 3/4 | "Try again" after a load failure inherits destructive red |
| 4. Typography | 4/4 | Two sizes and two weights, as declared |
| 5. Spacing | 3/4 | Footnote banner keeps NoticeBanner padding (8/24px), not the card's |
| 6. Experience Design | 3/4 | State coverage is good; several small gaps, and layout and keyboard checks have not been run |

**Overall: 18/24**

No BLOCKER found. All findings are WARNING.

---

## Top 3 Priority Fixes

1. **Disabled "Repeat last treatment" shows through the tool row.** After Repeat, scrolling a long note draws the greyed button on top of Bold/Italic/Underline, and it takes the clicks there. Fix: add `z-index: 1` to `.tools` (`VisitEditor.vue:416`), raise `.patient-bar` to 2 (`CaseFileView.vue`), and raise `.backdrop` to 3 (`AppDialog.vue`). Adding `z-index` to `.tools` alone would let the tool row cover the patient bar.
2. **Red "Try again" button on load failure.** It reads as a destructive action. Fix: move `color: var(--color-destructive)` from `.failed` (`VisitList.vue:229`) to `.failed p`.
3. **Run the unrun layout and keyboard checks** (1024x640, 125% and 150%, keyboard only, section 11 of `docs/windows-checklist.md`). The two UI-SPEC backstop truths are still unverified (03-05-SUMMARY, D4 and D5).

---

## Detailed Findings

### Pillar 1: Copywriting (3/4)
- All strings in the copywriting contract match: "New visit", both empty-state strings, the today's-visit dialog, the unsaved dialog and both second-button labels, and the save, load, paste and over-limit messages.
- WARNING: `BAD_VISIT_DATE` ("Choose a date that is not after today.", `messages.ts`) is also shown for an empty, incomplete or pre-1900 date (`VisitEditor.vue:134`). A doctor who clears the field is told about a future date. The contract asks for this, so the contract needs the change too. Suggested: "Choose a date from 1900 up to today."
- Minor: "Could not load visits.", "No notes written" and the dialog bodies are inline in the components, while other error copy is in `messages.ts`.

### Pillar 2: Visuals (2/4)
- WARNING (highest): `button:disabled { opacity: .5 }` (`AppButton.vue`) creates a stacking context. `.tools` is sticky with no `z-index` (`VisitEditor.vue:415-422`), so the later Repeat button paints above it. In the replica, `elementFromPoint` inside the tool row returned the disabled button. The smoke test checks only the row's position and the caret (`scripts/app-smoke.mjs:182-191`), so it cannot see this.
- WARNING: on a new visit the card scrolls to its top with the full footnote banner first (`VisitEditor.vue:232`). A long footnote pushes Complain, the declared focal point while writing, below the fold at 640px height until the first keystroke. This follows the contract ("never cut"). This is derived from the code and was not seen.
- Minor: a writing card has no heading or title. Only the date field and the toolbar mark which visit is open (recorded as a known limit in 03-05-SUMMARY). Screen-reader heading navigation skips it.
- Good: there are no icon-only controls, and each rich-text box is named by its visible label.

### Pillar 3: Color (3/4)
- Accent appears only on the declared elements: primary buttons, focus ring, header unit and line, pressed toolbar border and footnote banner border. No color literals in the phase's components.
- WARNING: `base.css` sets `button { color: inherit }` and `.secondary` sets no color, so the "Try again" inside `.failed` (`VisitList.vue:163-166, 224-230`) is red text. The contract puts destructive color on the message only.

### Pillar 4: Typography (4/4)
- Sizes are 14px body and 20px headings. Weights are 400 and 600. `h3` is reset to body size (`VisitCard.vue:63-67`), and the header button overrides the inherited weight with the label weight. `.rich-text b` is 600.
- No violation found. Italic and underline appear only in note text.

### Pillar 5: Spacing (3/4)
- Spacing uses tokens throughout. Box minimum height 80px, padding 8px, label gap 4px, and 16px between cards and boxes all match.
- WARNING: the footnote banner overrides only border and radius (`VisitEditor.vue:410-413`), so it keeps `8px 24px` padding from `NoticeBanner.vue`. Its text starts 8px right of the box labels' inset rhythm; the contract's card padding is 16px. Fix: add `padding: var(--space-sm) var(--space-md)`.
- Minor: the 40px Repeat button makes the Treatment label row taller than the other two (`.head`, centred), so the three label-to-box rhythms differ.

### Pillar 6: Experience Design (3/4)
- Covered: load failure with retry and focus handling, empty state, save status, failed save with Try again, over-limit and refused-paste messages, leave and close dialog with the safe button focused, today's-visit question, disabled Repeat after use.
- WARNING: the refused-paste message sits under the box (`VisitEditor.vue:385`). A box near the limit is far taller than the window, so a paste at the top gives no visible response (`role="alert"` still announces it).
- WARNING: a second action during a pending save is dropped silently (`VisitList.vue:59-68`). The smoke test itself hit this ("pressed New visit while Done was still saving").
- Minor: after Ctrl+Z undoes a Repeat, an empty line stays and the button stays disabled until the card is closed (03-05-SUMMARY, known limits).
- Not tried in the real window: the leave question, "Try again", save on blur or minimise, the date picker by mouse, and Windows shutdown (03-05-SUMMARY).

Registry audit: skipped (shadcn not used).

---

## Files Audited
- `src/components/`: VisitEditor, VisitList, VisitCard, AppButton, AppDialog, NoticeBanner, EmptyState, TextField, AppHeader (.vue)
- `src/views/CaseFileView.vue`, `src/App.vue`
- `src/rich-text.ts`, `src/messages.ts`, `src/before-close.ts`, `src/ist-date.ts`
- `src/styles/`: tokens.css, base.css, print.css
- `scripts/app-smoke.mjs` (searched only, not run)
- Phase 03 UI-SPEC, CONTEXT, SUMMARY files. The PLAN files were only previewed, not read in full.
