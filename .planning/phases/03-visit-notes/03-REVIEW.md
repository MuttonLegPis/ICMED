---
phase: 03-visit-notes
reviewed: 2026-12-30T00:00:00Z
depth: standard
files_reviewed: 29
files_reviewed_list:
  - crates/core/src/lib.rs
  - crates/core/src/time.rs
  - crates/core/src/visits.rs
  - docs/windows-checklist.md
  - scripts/app-smoke.mjs
  - src-tauri/capabilities/default.json
  - src-tauri/src/commands.rs
  - src-tauri/src/lib.rs
  - src/App.test.ts
  - src/App.vue
  - src/adapters/DataAdapter.ts
  - src/adapters/desktop.test.ts
  - src/adapters/desktop.ts
  - src/adapters/memory.ts
  - src/before-close.ts
  - src/components/AppDialog.vue
  - src/components/VisitCard.vue
  - src/components/VisitEditor.test.ts
  - src/components/VisitEditor.vue
  - src/components/VisitList.test.ts
  - src/components/VisitList.vue
  - src/messages.ts
  - src/rich-text.test.ts
  - src/rich-text.ts
  - src/styles/base.css
  - src/styles/tokens.css
  - src/test-setup.ts
  - src/views/CaseFileView.test.ts
  - src/views/CaseFileView.vue
findings:
  critical: 1
  warning: 4
  info: 1
  total: 6
  necessity: 0
status: issues_found
---

# Phase 3: Code Review Report

**Reviewed:** 2026-12-30
**Depth:** standard
**Files Reviewed:** 29 (diff `ac4808e..HEAD`)
**Status:** issues_found

## Summary

The save queue, the Rust storage rules and the sanitizer held up: I found no injection path and no way to lose typed text in normal use. The one blocker is the bullet button moving the caret to the wrong place in Gujarati or emoji text. Findings already in `03-UI-REVIEW.md` are not repeated.

How each finding was checked: CR-01 and WR-01 were reproduced in headless Edge with the functions from `src/rich-text.ts` copied into a test page (not in the app). WR-02 to WR-04 and IN-01 come from reading the code. I did not run the test suites, the app or `scripts/app-smoke.mjs`.

Known caveats:

- **Stray "l" ("two daysl"):** I found no path in the app or the script that could add it. The script sends no "l" to that box (lines 301, 312-325, 351), and the box only changes on a real input event or on a paste. An outside keypress into the focused test window is the likely cause. This is not proven.
- **Empty line and disabled button after Ctrl+Z:** cause found, see WR-01.

## Critical Issues

### CR-01: Bullet list moves the caret to the wrong place in Gujarati and emoji text

**File:** `src/rich-text.ts:69-83`
**Issue:** `at` is counted in UTF-16 units (`selection.toString().length`), but `modify('move', 'forward', 'character')` moves by whole visible characters. A Gujarati letter with its vowel sign, or an emoji, is several units but one move, so the caret overshoots. In headless Edge:

- `તાવ અને ઉધરસ` with the caret at the end: after bulleting, the caret was in the **next line** (`n|ext line`).
- `ગુજરાતી દવા` with the caret after the first word: the caret jumped to the end of the line.
- `😀😀😀 ok` with the caret after the emoji: the caret jumped to the end.

The doctor's next words go into the wrong place in the medical record. English text is not affected, which is why the tests and the smoke run pass.

**Fix:** Restore by measuring in the same unit it was counted in. This replaces the `for` loop at line 82. With it, all the cases above (and a conjunct, `પ્રશ્ન`) kept the caret in place in the same test page.
```ts
let seen = 0
while (seen < at) {
  selection.modify('extend', 'forward', 'character')
  const length = selection.toString().length
  if (length === seen) break // end of the text
  seen = length
}
selection.collapseToEnd()
```
The test at `src/rich-text.test.ts:154` lists the exact `modify` calls and needs updating. Add a Gujarati case to the smoke test next to the wrapped-line one, because jsdom cannot check it.

## Warnings

### WR-01: Undoing Repeat leaves an empty line, which is saved, and the button stays disabled

**File:** `src/rich-text.ts:89-93`, `src/components/VisitEditor.vue:208-220`
**Issue:** `append()` adds the spacer line with `box.appendChild`, which is not on the browser's undo stack. Ctrl+Z removes only the `insertHTML`, so `<div><br></div>` remains (confirmed in headless Edge: `new line` became `new line<div><br></div>`). `clean()` keeps it because the box has other text, so it is stored. `repeated` is never reset, so the treatment cannot be added again until the card is closed.

**Fix:** Remember the box before Repeat, and finish the undo in `input()` (pass `$event` from the template). Not tested in a browser.
```ts
let beforeRepeat: string | undefined // set in repeat(), before append()

function input(key: Box, event: Event) {
  const box = boxes[key]!
  if (key === 'treatment' && (event as InputEvent).inputType === 'historyUndo') {
    if (box.innerHTML === `${beforeRepeat}<div><br></div>`) box.lastChild!.remove()
    if (box.innerHTML === beforeRepeat) repeated.value = false
  }
  // ...as now
}
```

### WR-02: A visit with a future date cannot be closed with Done, even when the date was not touched

**File:** `src/components/VisitEditor.vue:130-138`, `305-310`
**Issue:** `flush()` always calls `applyDate()`, which checks the field even when it was not changed. A visit saved while the PC clock was ahead (then corrected) has a date after today. Editing it and pressing Done, New visit or Edit on another card is refused with "Choose a date that is not after today." The only way forward on the card is to change the recorded date. The core allows exactly this case on purpose (`crates/core/src/visits.rs:121`, and its test at line 402), so the screen contradicts it.

**Fix:** An unchanged date is never bad.
```ts
badDate.value = value !== date.value && !(value.length === 10 && value >= '1900-01-01' && value <= today.value)
```
Add an editor test that edits a visit dated `2999-05-05` and presses Done.

### WR-03: After "Leave without saving", a second `flush()` loops forever

**File:** `src/components/VisitEditor.vue:85`, `146-151`
**Issue:** When `givenUp` is true, `write()` returns `true` without updating `kept`. The dialog only appears when a write failed, so `kept !== typed`, and `while (ok && kept !== typed)` then spins on resolved promises and freezes the window. Normally the card is gone before anything calls `flush()` again. It can still happen if the window's `destroy` call fails after "Close without saving", or if a second close request arrives before it finishes.

**Fix:**
```ts
if (givenUp) {
  kept = typed
  return true
}
```

### WR-04: Pasting preformatted text joins its lines

**File:** `src/rich-text.ts:34-56`
**Issue:** Text nodes are copied as they are, and the note boxes use normal white-space. Line breaks that only exist as newline characters inside `<pre>` or a `white-space: pre-wrap` element (common when copying from web pages and web apps) therefore show as spaces. A list of medicines on separate lines can paste as one run-on line. D-13 asks to keep formatting, and line structure is part of it.

**Fix:** In `copy()`, when the text is inside a preformatted element, split it on newlines and append a `br` between the parts. Pass a `pre` flag down the recursion:
```ts
const keep = pre || node.tagName === 'PRE' || node.style.whiteSpace.startsWith('pre')
// text nodes, when `pre` is true:
child.textContent!.split(/\r?\n/).forEach((part, i) => {
  if (i) to.append(doc.createElement('br'))
  to.append(part)
})
```
Add a `<pre>a\nb</pre>` case to `src/rich-text.test.ts`.

## Info

### IN-01: The window's close button reuses an open "Leave without saving" dialog

**File:** `src/components/VisitEditor.vue:163-168`
**Issue:** `pending` is shared between leaving the page and closing the window. If the leave question is open and the user presses the window's X, the same dialog answers both, so "Leave without saving" also closes the app.
**Fix:** Acceptable as it is. If not, update `asking.value.leave` to the newest request's label.

---

_Reviewed: 2026-12-30_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
