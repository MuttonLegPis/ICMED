# Phase 4 — UI Review

**Audited:** 2026-12-30
**Baseline:** 04-UI-SPEC.md, with its ellipsis wording for the patient bar superseded by the user's decision that a long name wraps (commit 32af56d)
**Screenshots:** captured from the browser preview (Vite on 1420, in-memory adapter, headless Edge) at 1024x640 and 1440x900. Not the real Tauri window, and not real Windows display scaling. No 375 or 768 captures: the window's minimum width is 1024. Port 8080 serves an unrelated app and was not captured. Files in `.planning/ui-reviews/04-preview/`.
**Interaction captures:** off (`workflow.ui_interaction_capture` is false). States in the screenshots were set by script; focus and keyboard findings come from code.

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 3/4 | Contract strings match, but a correct new password typed offline is reported as "Wrong password" |
| 2. Visuals | 3/4 | Header and banners get crowded and low in hierarchy in the failure states |
| 3. Color | 4/4 | Status colors and accent used only as declared |
| 4. Typography | 4/4 | Only the two sizes and two weights, from tokens |
| 5. Spacing | 4/4 | Tokens only; header stays 48px on one line at 1024 |
| 6. Experience Design | 2/4 | The Refresh notice pushes the case file down, which the contract forbids |

**Overall: 20/24**

No BLOCKER found.

---

## Top 3 Priority Fixes

1. **WARNING: the Refresh notice moves the page.** With a long name at 1024x640, the notice narrows the name from 674px to 394px, the name wraps, and the patient bar grows from 69px to 97px. Everything below jumps 28px with no press. Fix: in `CaseFileView.vue`, always reserve the notice's width (render a wrapper with `visibility: hidden` when there is no notice, sized for the longer text), so the name wraps the same way with and without it.
2. **WARNING: offline password entry says the password is wrong.** After the other unit changes the password, typing the correct new one with no connection gives "Wrong password. Try again.", so the doctor may retry or think the password is lost. Fix: in `PasswordDialog.vue`, remove `password_changed_offline` and `wrong_password_offline` from `WRONG` so `messages.ts` gives its connect-to-the-internet texts, and update the UI-SPEC copy table.
3. **WARNING: the Refresh notice may never be announced.** `RefreshNotice.vue` is mounted by `v-if` together with its `role="status"`, and a live region inserted already filled is often not read. Fix: keep the `role="status"` wrapper mounted and toggle only its contents (this fits fix 1).

---

## Detailed Findings

### Pillar 1: Copywriting (3/4)
- The header states, three banners, record message, dialog title, body and buttons, and close question match the contract (`AppHeader.vue`, `PasswordDialog.vue`, `App.vue`, `messages.ts`).
- WARNING: `PasswordDialog.vue:11` maps `password_changed_offline` and `wrong_password_offline` to "Wrong password. Try again.". `crates/core/src/auth/service.rs:382-383` returns these when the server could not be used, so the message can be false. The code follows the contract; the contract wording is the fault (also listed as a known limit in 04-05-SUMMARY).
- Minor: in a no-password session "Not syncing" appears twice at once, in the header and at the start of the banner (`case-banners.png`).

### Pillar 2: Visuals (3/4)
- WARNING: with a refused record and a failed state, the header holds two long red phrases side by side in the same weight, read as one block (`home-refused-notsyncing.png`). The name is cut to 158px of 229px.
- Minor: the banners are plain secondary-grey strips with body-weight text and no marker. The password banner, which needs an action, looks the same as ordinary information, and two stacked banners push the patient bar down about 74px (`case-banners.png`).
- Minor: no focal point is declared (the checker's flag in UI-SPEC). The muted "Changes from the other unit" text is easy to miss; the Refresh button carries it.
- Good: Offline (solid dot) and Not syncing (ring) differ in shape and words, and no control is icon-only.

### Pillar 3: Color (4/4)
- `--color-status-ok` and `--color-status-busy` are used only for the Synced and Syncing dots. Destructive is used for Offline dot, Not syncing, record message and errors, as declared.
- Accent: unit name, header line, focus ring and primary buttons. Sync Now, Enter password, Refresh, Not now and Keep open are secondary.
- No color literals in the audited components. Every dot has text. The one observation is that banners and dialogs rely on text alone for urgency (counted under Visuals).

### Pillar 4: Typography (4/4)
- The new components set no font size; only `--label-weight` (`AppHeader.vue:163,238`). Body 14px and heading 20px come from `base.css`.
- Offline is body weight and Not syncing and the record message are label weight, as declared. No deviation found.

### Pillar 5: Spacing (4/4)
- Gaps and padding in `AppHeader`, `PasswordDialog`, `RefreshNotice`, `NoticeBanner` and `AppDialog` are all `--space-*` tokens. No pixel literals.
- Measured at 1024: header 48px, one line in all six states tried, buttons within the right padding, no horizontal scroll.
- Minor: dialog action buttons are 8px apart (`--space-sm`), consistent with the existing dialogs; the spec's "dialog gaps 16px" is met between dialog blocks.

### Pillar 6: Experience Design (2/4)
- WARNING: layout shift (fix 1). This breaks UI-SPEC screen 5 ("nothing moves down while the doctor writes") and the 04-06 prohibition against moving what the doctor reads without a press. Measured with the page at the top; the effect while scrolled with a writing card open was not measured.
- WARNING: live region on `RefreshNotice` (fix 3). `NoticeBanner` under `v-for` has the same pattern. Not checked with a screen reader.
- Minor: the close dialog title changes from "Sending" to "not sent" without an announcement (`App.vue`, noted in 04-07-SUMMARY).
- Minor: if the difference goes away at a later revision while Refresh has focus, the button is removed and no code moves focus (`CaseFileView.vue` `compare`, `HomeView.vue` `compare`).
- Minor: a successful `refresh` on Home does not clear `failed`, so "Could not load patients." from a failed later page stays under refreshed rows (`HomeView.vue`).
- Covered in code: password dialog empty, checking and error states; disabled controls while checking; Sync Now minimum 1 second; failed re-read opens no card; only the top dialog takes keys; "Keep open" focused first.
- Not verified here: two-PC behaviour, sleep, clock change (skipped in 04-UAT).

---

## Registry Safety
Not applicable: no `components.json`, no third-party blocks.

## Files Audited
`src/components/AppHeader.vue`, `PasswordDialog.vue`, `RefreshNotice.vue`, `NoticeBanner.vue`, `AppDialog.vue`, `AppButton.vue`, `PasswordField.vue`, `TextField.vue`, `VisitList.vue`, `src/App.vue`, `src/views/CaseFileView.vue`, `HomeView.vue`, `LoginView.vue`, `src/messages.ts`, `sync-status.ts`, `before-close.ts`, `src/styles/tokens.css`, `base.css`, `src/adapters/memory.ts`, `crates/core/src/auth/service.rs` (login path)
