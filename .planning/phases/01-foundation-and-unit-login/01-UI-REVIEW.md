# Phase 1: UI Review

**Audited:** 2026-12-28
**Baseline:** 01-UI-SPEC.md (approved)
**Screenshots:** captured from the Vite preview (in-memory adapter) in headless Edge at 1280x800, 1024x640, 853x533 and 683x427 (the last two stand in for 150% zoom). Kept outside the repository. The 375px mobile capture hung and was dropped; the app is desktop only, minimum 1024x640.
**Interaction captures:** captured by script (focus, errors, busy, dialog, print media, notices, start-up error). Busy, downloading, pending-changes and start-up error states were forced through the preview adapter.

Not covered: the installed app, WebView2, the real print dialog, the real Rust error paths, and a true Windows 125% scaling run.

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 3/4 | Contract strings match; "1 changes" is ungrammatical |
| 2. Visuals | 3/4 | Clean and consistent; minor hierarchy and wrapping flaws |
| 3. Color | 3/4 | Ticked checkbox is the system blue, not the teal palette |
| 4. Typography | 4/4 | Exactly the three declared sizes and two weights |
| 5. Spacing | 3/4 | Token scale followed; narrow-window header padding not built |
| 6. Experience Design | 3/4 | Focus is lost on screen changes; "Show" stays on after a failed password |

**Overall: 19/24**

No BLOCKER was found. Every task in the preview could be completed. All findings below are WARNING.

---

## Top 3 Priority Fixes

1. **"Show" stays on after a failed attempt** (`src/components/PasswordField.vue:13`). After a wrong password with Show on, the next password is typed in clear text (confirmed). Staff or patients nearby can read it. Fix: set `shown` back to false when the model is cleared, e.g. `watch(model, v => { if (!v) shown.value = false })`.
2. **Focus drops to the page body when the screen changes** (`SetupView.vue` downloading and code steps, `HomeView.vue`, busy states). A keyboard or screen-reader user is not told the step changed. This matters most on the recovery code, which is shown once. Fix: focus the new step's heading (`tabindex="-1"`), and give the "{n} records received" line `role="status"`.
3. **Checkbox uses the default blue** (`SetupView.vue:147`, `base.css`). It is the only off-palette colour in the app. Fix: add `accent-color: var(--color-accent);` to `:root` in `base.css`.

---

## Detailed Findings

### Pillar 1: Copywriting (3/4)
- Every message in the contract's table is present word for word in `src/messages.ts:5-23`. Headings, buttons, notices and the empty state match.
- WARNING: `messages.ts:19` always says "changes", so one pending row reads "Cannot reset. 1 changes on this PC have not been uploaded yet." (confirmed). Use "1 change ... has not been uploaded".
- WARNING: submitting an empty recovery code shows "That code is not correct. Check each character and try again." (`LoginView.vue:39-43`). The password field has its own "Enter the password."; the code field should likewise ask for the code. The contract has no string for this.
- `internal` and `wrong_confirmation` have copy the contract does not define. It is reasonable.

### Pillar 2: Visuals (3/4)
- Each screen has a clear focal point, one primary button, and labelled controls. No icon-only buttons exist. No horizontal scrolling at any captured size.
- WARNING: on Home, the centred "No visits today" (20px/600) is as strong as the page heading "Today's visits" and draws the eye first (`EmptyState.vue:11`). This follows the contract's Heading role.
- WARNING (minor): the start-up error path breaks in the middle of the file name ("clini / c.db") because of `overflow-wrap: anywhere` (`StartupErrorView.vue:29`).
- WARNING (minor): the printed sheet has no heading weight; "icmed recovery code" is plain body text (`SetupView.vue:159`).

### Pillar 3: Color (3/4)
- All nine colours in `tokens.css` match the contract. No literal colours in components.
- Accent appears only on the primary button, focus ring, unit name (header and login) and header line, as reserved. White and pale grey dominate.
- WARNING: the ticked checkbox renders in the browser's default blue (computed `accent-color: auto`).
- WARNING (minor): secondary, destructive, link and Show buttons have no hover change (`AppButton.vue:36-59`, `PasswordField.vue:46-57`). The contract only requires hover on primary.

### Pillar 4: Typography (4/4)
- Sizes: 14, 20 and 28px only. Weights: 400 and 600 only. Line heights match. All come from tokens.
- The recovery code uses Consolas at 28px and is easy to copy.
- Note, not a defect: the checkbox label is 400 while field labels are 600.

### Pillar 5: Spacing (3/4)
- Padding, gaps and margins use the 4/8/16/24/32/48/64 tokens. Card 400px, dialog 448px, controls 40px, header 48px, content 960px all match.
- WARNING (minor): the contract gives 16px header side padding on narrow windows; `AppHeader.vue:21` always uses 24px.
- WARNING (minor): the 64px top and bottom card padding (`AuthCard.vue:14`) makes the recovery screen scroll at 683x427, with "Finish setup" partly below the fold. The page scrolls correctly, so it stays reachable.

### Pillar 6: Experience Design (3/4)
- Present: busy and disabled states, "Checking…", download progress, field and form errors, start-up error screen, typed RESET confirmation, dialog focus on open, Esc closing it, focus returning to the opener, visible focus ring, upper-cased recovery input, reduced-motion rule.
- WARNING: Show stays on after a failure (Priority fix 1).
- WARNING: focus lost on step and screen changes (Priority fix 2). No live region announces progress or "Checking…".
- WARNING (minor): on empty setup submit, focus is not moved to the first invalid field; submitting from Password with both empty leaves focus on Password (`SetupView.vue:40-44`).
- WARNING (minor, from code): "Caps Lock is on" is only updated on key events, so it can stay after leaving the field (`PasswordField.vue:18-21`).
- WARNING (minor): the two text links are about 20px tall (`AppButton.vue:51-59`), a small target for "Reset this PC".

Registry audit: skipped, shadcn not used and no third-party registries.

---

## Files Audited

`src/App.vue`, `src/main.ts`, `src/router.ts`, `src/session.ts`, `src/messages.ts`, `src/ist-date.ts`, `src/types/session.ts`, `src/adapters/{index,memory,desktop,DataAdapter}.ts`, `src/components/{AppButton,AppDialog,AppHeader,AuthCard,EmptyState,NoticeBanner,PasswordField,TextField,ResetDialog}.vue`, `src/views/{SetupView,LoginView,HomeView,StartupErrorView}.vue`, `src/styles/{tokens,base,print}.css`, `index.html`, window settings in `src-tauri/tauri.conf.json`.
