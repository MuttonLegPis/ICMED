# Phase 3: Visit Notes - Research

**Researched:** 2026-12-30
**Domain:** Native `contenteditable` editing in WebView2, auto-save to SQLite, Tauri v2 window close
**Confidence:** MEDIUM-HIGH. Editing behaviour was run in headless Edge 159, not in the app window.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Writing and saving
- **D-01:** New Visit opens the boxes, but the visit is stored only on the first typed character. A visit left untouched is never saved.
- **D-02:** A visit becomes a read-only card on a Done button or on leaving the case file. There is no Save or Cancel button.
- **D-03:** Save state shows as small "Saving…" / "Saved" text beside the visit.
- **D-04:** A failed save shows a clear warning and keeps the typed text on screen.
- **D-05:** If the patient already has a visit dated today at this unit, New Visit asks: edit today's visit, or add a second one.

#### History layout
- **D-06:** Visits are listed newest first. New Visit is at the top and the new visit opens right under it.
- **D-07:** When the case file opens, the latest visit is expanded and older ones are collapsed.
- **D-08:** A collapsed card shows the date and one line each of Complain and Treatment.

#### Repeat treatment and footnote
- **D-09:** Repeat Last Treatment and the footnote banner use the newest earlier visit whose box is not empty, from either unit, and show its date.
- **D-10:** Repeat Last Treatment on a Treatment box that already has text appends below it. Nothing is overwritten.
- **D-11:** The footnote banner shows only while writing a new visit, above the boxes.

#### Editor and date
- **D-12:** One small toolbar per visit (bold, italics, underline, bullet list) acts on the focused box, plus Ctrl+B / Ctrl+I / Ctrl+U.
- **D-13:** Paste keeps bold, italics, underline and bullet lists, and drops fonts, colours, tables and images.
- **D-14:** The visit date is filled in automatically and can be changed to a past day. Visits sort by that date.

### Claude's Discretion
- Where the date is changed (date control on the open visit is the obvious place), and what time of day a changed date keeps. No future dates.
- Whether "today" in D-05 and "newest" in D-09 need a tie-break between visits on the same date.
- What happens when all text is removed from an already saved visit. Rows are never hard-deleted, and trash is Phase 6.
- Editor library and how HTML is sanitized (on save, on paste and on display).

### Deferred Ideas (OUT OF SCOPE)
None - discussion stayed within phase scope.

**Also out of scope (CONTEXT domain):** sync is Phase 4; Today's Visits and Ctrl+N / Ctrl+S are Phase 5; trash and print are Phase 6.

The approved `03-UI-SPEC.md` is binding too: no editor or sanitizer library, no new npm packages, and the exact behaviour in its sections 1-9. It is not repeated here; the planner must read it.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| REQ-visit-entry | New visit with Complain, Treatment, Footnote; nothing created before the click; date and unit automatic; boxes stacked and growing | `save_visit` upsert (unit from session, date from page as IST calendar date); `contenteditable` grows natively |
| REQ-visit-history | Any number of visits, collapsed cards, read-only until Edit, one row each | `list_visits`; upsert keyed by visit id touches one row only |
| REQ-rich-text | Bold, italics, underline, bullets; formatting survives save and sync | Native `execCommand` output is already `b`/`i`/`u`/`ul`/`li`/`div`/`br` (probed); sanitizer below |
| REQ-auto-save | Save every 1-2 s; accidental closes and power cuts lose nothing saved | 1 s max-wait timer, serialized writes, `synchronous=FULL` already set, close-request handling |
| REQ-repeat-last-treatment | One click copies previous Treatment, editable | Append recipe (Pattern 3) that keeps undo |
| REQ-pinned-footnote | Last Footnote as banner for returning patient | Computed in the page from the listed visits |
</phase_requirements>

## Summary

No schema change and no new packages. The `visits` table already has every column [VERIFIED: crates/core/migrations/0001_initial.sql:43-55]. The work is: two core operations (`list_visits`, `save_visit`), two Tauri commands, three adapter methods (those two plus close-request), a small rich-text module, the visit components, and window-close wiring. D-05, D-09, sorting and previews need no extra Rust: the page has all of the patient's visits.

The native editor works, but Chromium has three quirks that will break the contract if planned naively. All were reproduced in headless Edge 159 (WebView2 on this PC is the same 159.0.4402.78): (1) turning a typed line into a bullet moves the caret to the start of the line; (2) `insertHTML` at the end of a line merges the first pasted block into that line, so Repeat cannot just insert; (3) removing a focused box fires `focusout`, so a save that reads the DOM can write an empty visit over a good one.

Window close needs one new permission and one app-level listener. Tauri blocks the close whenever a JavaScript close listener is registered, then the JS side calls `destroy()`, which `core:default` does not allow.

**Primary recommendation:** Keep the draft in a plain JS object updated on `input`, never read the DOM at save time, save through one promise chain with a 1 s non-restarting timer, and register the close listener once in `App.vue`.

## Project Constraints (from CLAUDE.md)

- SemVer; the version lives only in `[workspace.package]` of the root `Cargo.toml`. Do not add `version` to `tauri.conf.json` or `package.json`. This phase changes no version.
- GSD milestone names are not app versions.

Repository conventions (from code and CONTEXT, not CLAUDE.md): Vue never calls `invoke`; only `src/adapters/desktop.ts` imports Tauri packages [VERIFIED: src/adapters/desktop.ts:1 "The only source file that may import from the Tauri packages."]; components use tokens, not literals; commands log nothing; no `Debug` on structs holding patient data. No `.claude/skills/` or `.agents/skills/` directory exists in the project.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Unit, timestamps, `updated_at`, `sync_status`, case file lookup | Rust core | - | Same rule as patients: the page never decides the unit |
| Visit id | Webview (`crypto.randomUUID()`) | Rust validates | Stable Vue key before the first save; retrying a save is harmless |
| Visit date to timestamp, keeping time of day | Rust core | - | IST logic is already there (`time.rs`) |
| Sanitizing (paste, save, display) | Webview | - | Display is the trust boundary; Rust checks length only |
| Sort order | SQLite query | Webview re-sorts on Done | |
| Today's-visit check, footnote and repeat source, previews | Webview | - | All visits are already loaded |
| Save timing and failure state | Webview | - | |
| Close request | Tauri window | Webview decides | |
| Durability | SQLite (WAL, `synchronous=FULL`) | - | [VERIFIED: crates/core/src/db.rs:30-31 "FULL, not NORMAL: a saved visit must survive a power cut."] |

## Standard Stack

| Library | Version | Purpose |
|---------|---------|---------|
| vue | 3.5.48 | Components [VERIFIED: npm ls] |
| vue-router | 5.7.7 | `onBeforeRouteLeave` for flush-on-leave [VERIFIED: npm ls] |
| @tauri-apps/api | 2.13.0 | `getCurrentWindow().onCloseRequested` [VERIFIED: npm ls] |
| tauri (crate) | =2.13.1 | [VERIFIED: src-tauri/Cargo.toml] |
| rusqlite | 0.43 | Upsert with `RETURNING` [VERIFIED: crates/core/Cargo.toml] |
| vitest / @vue/test-utils / jsdom | 5.1.2 / 2.6.0 / 31.3.0 | Tests [VERIFIED: npm ls] |

**Installation:** none.

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Native `contenteditable` | TipTap/ProseMirror | Would handle quirks 1 and 2 and Word lists for you, but adds a large dependency and its own HTML rules. Ruled out by the approved UI-SPEC; the workarounds below are a few lines each |
| Own sanitizer | DOMPurify | An allowlist filter only; the renaming (`strong` to `b`, styles to tags, Word lists to `li`) would still be hand-written |

`execCommand` is deprecated, but it is the only way to change a `contenteditable` and keep the undo history: "unlike direct DOM manipulation, modifications performed by `execCommand()` preserve the undo buffer" [CITED: developer.mozilla.org/en-US/docs/Web/API/Document/execCommand].

## Package Legitimacy Audit

Not applicable: this phase installs no packages.

## Architecture Patterns

### System Architecture Diagram

```
keys / toolbar ----> contenteditable box --input--> draft {date, complain, treatment, footnote}
paste (text/html) -> sanitize() -> insertHTML -^                |
Repeat ------------> append() -----------------^                |
                                                   first change starts a 1 s timer
        focusout / window blur / Done / leave / close ----> save() now
                                                                |
                                          promise chain (one write at a time)
                                                                |
                               sanitize + empty check + 100,000 check + "changed?"
                                  | over limit / unchanged          | changed
                                  v                                 v
                             status only             adapter.saveVisit -> command -> save_visit
                                                                            |
                                                   session check, id/date/length checks, upsert
                                                                            v
                                                      clinic.db (sync_status = 'pending')

case file opens -> adapter.listVisits -> cards (v-html of sanitize(stored))
window X -> Tauri holds the close -> App.vue listener -> beforeClose() -> flush ok? destroy : dialog
```

### Recommended Project Structure

```
crates/core/src/visits.rs          # new: VisitInput, VisitRecord, list_visits, save_visit, tests
crates/core/src/time.rs            # + on_ist_date
crates/core/src/lib.rs             # mod + exports
src-tauri/src/commands.rs, lib.rs  # + list_visits, save_visit
src-tauri/capabilities/default.json# + core:window:allow-destroy
src/adapters/{DataAdapter,desktop,memory}.ts
src/rich-text.ts (+ .test.ts)      # sanitize, plainText, append, bullet
src/before-close.ts                # the one hook App.vue asks before closing
src/components/VisitList.vue       # load, order, one writing card, New visit, today dialog
src/components/VisitCard.vue       # collapsed / read-only
src/components/VisitEditor.vue     # writing card: banner, date, toolbar, boxes, saving
src/views/CaseFileView.vue         # use VisitList; bar height as a CSS variable
src/App.vue, messages.ts, styles/{tokens,base}.css, test-setup.ts
scripts/app-smoke.mjs, docs/windows-checklist.md
```

### Pattern 1: Core operations

```rust
// list: join through the case file; both units; not trashed
"SELECT v.id, v.clinic_id, v.visit_date, coalesce(v.complain,'') AS complain, \
        coalesce(v.treatment,'') AS treatment, coalesce(v.footnote,'') AS footnote \
 FROM visits v JOIN case_files c ON c.id = v.case_file_id \
 WHERE c.patient_id = ?1 AND v.deleted_at IS NULL ORDER BY v.visit_date DESC, v.id DESC"

// save: one statement; clinic_id and case_file_id are never updated
"INSERT INTO visits (id, clinic_id, updated_at, case_file_id, visit_date, complain, treatment, footnote) \
 SELECT ?1, ?2, ?3, c.id, ?5, nullif(?6,''), nullif(?7,''), nullif(?8,'') FROM case_files c WHERE c.patient_id = ?4 \
 ON CONFLICT(id) DO UPDATE SET visit_date = excluded.visit_date, complain = excluded.complain, \
   treatment = excluded.treatment, footnote = excluded.footnote, updated_at = excluded.updated_at, \
   sync_status = 'pending' \
 WHERE visits.deleted_at IS NULL AND visits.case_file_id = excluded.case_file_id \
 RETURNING id, clinic_id, visit_date, ..."   // no row returned => CoreError::Internal
```

Rules for `save_visit`, mirroring `patients.rs`:
- `new_row_meta()?` first (session check, unit, `updated_at`) [VERIFIED: crates/core/src/auth/service.rs:486 "The unit comes from the session, never from the UI."]. Ignore its `id`; use the page's.
- The id must be a canonical v4 UUID. The Worker declares `const id = z.uuid()` [VERIFIED: worker/src/schema.ts:10], so a bad id could never sync.
- Each box: `encode_utf16().count() <= 100_000`. Worker: `const richText = text(100_000).nullable()` [VERIFIED: worker/src/schema.ts:16].
- `visit_date` is a timestamp, not a date: `const timestamp = z.iso.datetime({ precision: 3 })` and `visit_date: timestamp` [VERIFIED: worker/src/schema.ts:12,45]. Do not store `YYYY-MM-DD`.
- The page sends the IST date. Read the stored `visit_date` (if any) under the same db guard, then `visit_date = on_ist_date(stored.unwrap_or(now_utc()), date)`: unchanged date gives the identical string, a new visit gets the current time of day.
- Validate `1900-01-01 <= date <= ist_today()` only when the date differs from the stored one, so a row from a PC with a wrong clock can still be edited.

```rust
/// `instant` moved to the India date `date`, keeping its India time of day.
pub fn on_ist_date(instant: &str, date: &str) -> Result<String, CoreError>
// DateTime::parse_from_rfc3339(instant).with_timezone(&IST).time(), then
// day.and_time(time).and_local_timezone(IST).unwrap().to_utc(), formatted by the existing `format`
```

`VisitRecord` needs `#[serde(rename_all = "camelCase")]`; `model::Visit` is the snake_case sync row and must stay as is. Add a key-set test like `the_record_has_exactly_the_keys_the_page_reads`.

### Pattern 2: Serialized save with a max wait

```ts
let timer: ReturnType<typeof setTimeout> | undefined
let queue: Promise<boolean> = Promise.resolve(true)

function changed() {
  status.value = 'saving'
  timer ??= setTimeout(save, 1000) // never restarted: a max wait, not a debounce
}
function save(): Promise<boolean> {
  clearTimeout(timer)
  timer = undefined
  return (queue = queue.then(write)) // write() catches everything, so the chain never breaks
}
```

`write()` reads the `draft` object (not the DOM) when it starts, so it always carries the newest text. It compares against the last written value, with the loaded value as the first baseline **after passing it through `sanitize`**, so opening and closing Edit writes nothing. "Empty" is `plainText(html) === ''`; a new visit is written only once some box is not empty (D-01).

`input` fires for typing and for every `execCommand` that changes content, including undo [VERIFIED: headless Edge 159 probe, `formatBold`, `formatItalic`, `formatUnderline`, `insertUnorderedList`, `historyUndo`].

### Pattern 3: Editing helpers (all probed in headless Edge 159)

```ts
// Bullet list: Chromium moves the caret to the line start and replaces the text node,
// so restore by distance from the line start.
function bullet() {
  const s = getSelection()!
  let n: number | null = null
  if (s.isCollapsed) {
    const r = s.getRangeAt(0).cloneRange()
    s.modify('extend', 'backward', 'lineboundary')
    n = s.toString().length
    s.removeAllRanges()
    s.addRange(r)
  }
  document.execCommand('insertUnorderedList')
  if (n !== null) {
    s.modify('move', 'backward', 'lineboundary')
    for (let i = 0; i < n; i++) s.modify('move', 'forward', 'character')
  }
}

// Repeat: give the old text its own empty line first, then insert, so nothing merges.
function append(box: HTMLElement, old: string) {
  let line = box.lastChild as HTMLElement | null
  if (box.textContent!.trim()) {
    if (!(line?.nodeName === 'DIV' && line.innerHTML === '<br>')) {
      line = document.createElement('div')
      line.append(document.createElement('br'))
      box.append(line)
    }
    getSelection()!.collapse(line, 0)
  } else {
    getSelection()!.selectAllChildren(box)
  }
  document.execCommand('insertHTML', false, old) // old = sanitize(source.treatment)
}
```

Call `box.focus()` before `append`. One Ctrl+Z removes the appended text and leaves one empty line behind. A non-collapsed selection survives the bullet command on its own.

Other probed facts:
- `styleWithCSS` is off by default, so bold/italic/underline produce `<b>`, `<i>`, `<u>`. Ctrl+B/I/U work with no code.
- A second line typed with Enter becomes `<div>`; Enter on an empty bullet ends the list; Tab leaves the box.
- `queryCommandState('bold')` is true inside `<b>` at weight 600.
- Plain-text `insertText` turns newlines (LF or CRLF) into `div`s and escapes `<`.

Toolbar: `@mousedown.prevent` on each `AppButton` (listeners fall through to the `<button>`). For keyboard use, remember the box's range on `focusout`; if the box is not focused, focus it and restore the range before the command. `aria-pressed` comes from `queryCommandState` on `selectionchange`.

### Pattern 4: Sanitizer (run in headless Edge 159 and jsdom 31.3.0, same results)

```ts
const DROP = 'script,style,img,svg,iframe,object,embed,video,audio,template,noscript,meta,link,title'
const TAGS = { DIV: 'div', P: 'div', H1: 'div', H2: 'div', H3: 'div', H4: 'div', H5: 'div', H6: 'div', TR: 'div', UL: 'ul', OL: 'ul', LI: 'li' }

function marks(el) {
  const css = el.style
  const weight = css.fontWeight
  const found = []
  if (weight ? weight === 'bold' || weight === 'bolder' || Number(weight) >= 600 : el.matches('b,strong')) found.push('b')
  if (css.fontStyle ? css.fontStyle === 'italic' : el.matches('i,em')) found.push('i')
  if (el.matches('u') || (css.textDecorationLine || css.textDecoration).includes('underline')) found.push('u')
  return found
}

// The list a stray item belongs to: the one just before it, or a new one.
function listIn(parent) {
  let last = parent.lastChild
  while (last?.nodeType === 3 && !last.data.trim()) last = last.previousSibling
  return last?.nodeName === 'UL' ? last : parent.appendChild(parent.ownerDocument.createElement('ul'))
}

function copy(from, to) {
  const doc = to.ownerDocument
  for (const node of from.childNodes) {
    if (node.nodeType === 3) to.append(doc.createTextNode(node.data))
    if (node.nodeType !== 1 || node.matches(DROP)) continue
    const style = node.getAttribute('style') ?? ''
    // Word sends a list as paragraphs, with the bullet glyph typed into an ignored span.
    if (/mso-list:\s*ignore/i.test(style)) continue
    if (node.tagName === 'BR') { to.append(doc.createElement('br')); continue }
    const tag = /mso-list:/i.test(style) ? 'li' : TAGS[node.tagName]
    let target = to
    if (tag) {
      if (tag === 'li' && target.nodeName !== 'UL') target = listIn(target)
      target = target.appendChild(doc.createElement(tag))
    }
    for (const mark of marks(node)) target = target.appendChild(doc.createElement(mark))
    copy(node, target)
    if (node.matches('td,th')) target.append(' ')
  }
}

export function sanitize(html) {
  const parsed = new DOMParser().parseFromString(html, 'text/html') // inert: nothing runs or loads
  const out = parsed.createElement('div')
  copy(parsed.body, out)
  return out.innerHTML
}
```

Output never carries an attribute, because every element is newly created. It is idempotent. For previews and the empty check (input must be sanitized first), add a space at each block edge, or `textContent` joins words:

```ts
export const plainText = (html: string) =>
  new DOMParser().parseFromString(html.replace(/<\/?(div|ul|li)>|<br>/g, ' '), 'text/html')
    .body.textContent!.replace(/\s+/g, ' ').trim()
```

Paste handler: **always** `preventDefault()`. With `text/html`, `insertHTML(sanitize(html))`; else with `text/plain`, `insertText`; else nothing (an image-only clipboard would otherwise be inserted by the browser [ASSUMED]). Check the 100,000 limit before inserting. A synthetic `ClipboardEvent` with a `DataTransfer` drives this handler, so it can be checked in the real window [VERIFIED: headless Edge 159 probe].

### Pattern 5: Close and leave

```ts
// desktop.ts
onCloseRequested = (mayClose: () => Promise<boolean>) =>
  getCurrentWindow().onCloseRequested(async (event) => {
    if (!(await mayClose())) event.preventDefault()
  })
```

- Rust holds the close whenever a JS listener exists: `if window.has_js_listener(WINDOW_CLOSE_REQUESTED_EVENT) { api.prevent_close(); }` [VERIFIED: tauri-2.13.1/src/manager/window.rs:177-182].
- The JS wrapper then does `await handler(evt); if (!evt.isPreventDefault()) { await this.destroy(); }` [VERIFIED: node_modules/@tauri-apps/api/window.js].
- `destroy` needs `core:window:allow-destroy`, which is not in the default window set [VERIFIED: tauri-2.13.1 permissions/window/autogenerated/reference.md]. Capability today: `"permissions": ["core:default"]` [VERIFIED: src-tauri/capabilities/default.json:6].
- Register once in `App.vue`, not in the case file. JS listeners are dropped only when the webview is destroyed [VERIFIED: tauri-2.13.1/src/manager/mod.rs:688,702]; after an F5 reload a per-screen listener would likely stay registered with nobody answering, and the window could not close [ASSUMED]. An app-level listener re-registers on reload and also avoids the unmount-before-registered race.
- `App.vue` asks `beforeClose?.() ?? true`; the case file sets and clears `beforeClose`. A second close request while the dialog is open must return the same pending promise.
- Route leave: `onBeforeRouteLeave` in the visit component: flush; on success continue; on failure show the dialog and wait. Copy the `answer` pattern and the `session.value?.kind !== 'unlocked'` escape from `PatientFormView.vue`.
- Save also on box `focusout`, window `blur` and `visibilitychange`. The 1 s timer is the guarantee; these only shorten the gap.

### Anti-Patterns to Avoid
- **`v-html` bound to the text being typed:** re-rendering resets the caret. Set the box's `innerHTML` once on mount.
- **Reading box `innerHTML` inside `write()`:** see Pitfall 1.
- **Keying cards by something that changes on first save:** remounts the editor. Use the page-made id from the start.
- **Debounce that restarts on each key:** forbidden by REQ-auto-save.
- **`white-space: pre-wrap` on rich text:** Word's source line breaks would show as real breaks.
- **`overflow: hidden` on the visit card:** kills the sticky toolbar.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead |
|---------|-------------|-------------|
| Bold, italic, underline, lists, undo | Range surgery, own undo stack | `execCommand` |
| HTML parsing | Regex on untrusted HTML | `DOMParser` |
| Growing boxes | JS auto-resize | `contenteditable` with `min-height` |
| Create vs update tracking | "has it been saved" state | `ON CONFLICT(id)` upsert |
| IST dates | New date math in TS | `istToday()`, `formatIstDate()`, Rust `time.rs` |
| Dialogs | New modal | `AppDialog` |

## Common Pitfalls

### Pitfall 1: A save during unmount blanks the visit
**What goes wrong:** removing a focused box fires `focusout` [VERIFIED: headless Edge 159 probe]; a save queued then runs after the refs are null and writes empty text.
**Avoid:** `draft` object filled on `input`; `write()` never touches the DOM. Test: unmount a focused editor, assert stored text is unchanged.

### Pitfall 2: Bullet list jumps the caret
Typing "item", clicking Bullet list and typing "Z" gave `<ul><li>Zitem</li></ul>` [VERIFIED: headless Edge 159 probe]. Use `bullet()` above.

### Pitfall 3: Repeat merges into the last line or nests inside a list
`insertHTML('<div>old one</div>...')` after "first line" gave `first lineold one...`; with a box ending in a list it landed inside the `li` [VERIFIED: headless Edge 159 probe]. Use `append()` above.

### Pitfall 4: AppDialog takes focus back
`AppDialog` refocuses its opener on unmount (`opener?.focus()`, `src/components/AppDialog.vue`). After "Edit today's visit" or "Add second visit", focus Complain only after `await nextTick()`.

### Pitfall 5: Scoped CSS misses rich text
Nodes from `v-html` or typing have no scope attribute. Put `.rich-text` rules (`b` weight, `ul` margin and `padding-left: var(--space-lg)`, `overflow-wrap: anywhere`) in `base.css`.

### Pitfall 6: Sticky stack
The bar height is dynamic. Set `--bar-height` from the existing `ResizeObserver`, stick the toolbar at `top: var(--bar-height)`, and make `scroll-padding-top` bar plus toolbar. Focus with `preventScroll: true`, then scroll the card. That Chromium's caret scrolling respects this padding is [ASSUMED].

### Pitfall 7: Drag and drop differs on Windows
Tauri's drag-drop handler is on by default; "Disabling it is required to use HTML5 drag and drop on the frontend on Windows" [VERIFIED: tauri-utils-2.11.1/src/config.rs:2333-2343]. So `drop` events do not reach the page. See Open Question 1.

### Pitfall 8: jsdom has no editor
`execCommand`, `queryCommandState`, `Selection.modify`, `isContentEditable` and `innerText` are all undefined in jsdom 31.3.0 [VERIFIED: ran it]. Stub the first three in `test-setup.ts`; drive component tests by setting `innerHTML` and triggering `input`. Editing behaviour can only be checked in a real window.

### Pitfall 9: Existing tests assert the placeholder
`CaseFileView.test.ts` expects "Writing visits is not available in this version yet." and only one `h2`; `desktop.test.ts` lists command names and needs a mock for `@tauri-apps/api/window`; `MemoryData` needs `visits`. `app-smoke.mjs` waits for "No visits yet", which stays.

### Pitfall 10: Release-only CSP effect
Paste relies on reading `style` attributes of a parsed document. The CSP allows it (`style-src 'self' 'unsafe-inline'`), and Tauri adds a nonce only where the built HTML has a `<style>` element; `dist/index.html` has none. Adding an inline `<style>` later would disable `'unsafe-inline'` and silently lose bold-by-style on paste [ASSUMED for the CSP rule]. The smoke-test paste step covers it.

## Code Examples

See Patterns 1-5. Card preview: `plainText(sanitize(visit.complain))`. Read-only body: `v-html="sanitize(visit.complain)"`, the only `v-html` in the app, never without `sanitize`.

D-05: `visits.find(v => v.clinicId === unit && istToday(new Date(v.visitDate)) === istToday())` (list is newest first).
D-09: first visit in the list, other than the open one, with `istToday(new Date(v.visitDate)) <= openDate` and a non-empty box; footnote and treatment chosen separately.

## State of the Art

| Old Approach | Current Approach | Impact |
|--------------|------------------|--------|
| Tauri v1 close event in Rust, `appWindow.close()` | v2 `onCloseRequested` plus `destroy()` with an ACL permission | Without the permission the window never closes |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | WebView2 behaves like headless Edge for the probed commands, and does not take Ctrl+U for itself | Pattern 3 | Editor fix-ups need adjusting; caught by the Windows check |
| A2 | Real Word clipboard HTML marks lists with `mso-list` styles as in the hand-made sample. A vendor source confirms paragraphs plus `mso-list` [CITED: tiny.cloud/blog/rich-text-paste-problems-in-production]; no real Word paste was tested | Pattern 4 | Word bullets paste as plain lines |
| A3 | `taskkill /PID` without `/F` reaches Tauri as a close request | Validation | Close-path smoke step must be manual |
| A4 | Chromium caret scrolling respects `scroll-padding-top` | Pitfall 6 | Caret hides behind the toolbar |
| A5 | `crypto.randomUUID` is available in the release webview origin | Responsibility Map | New visit fails; smoke test would show it |
| A6 | F5 reload leaves a stale close listener | Pattern 5 | None: app-level registration is right either way |
| A7 | Without a handler, pasting an image inserts it | Pattern 4 | None: the handler always prevents default |

## Open Questions (RESOLVED)

1. **Should dragging text into a box do anything?** RESOLVED (user, planning): nothing happens; add `@drop.prevent`. UI-SPEC section 9 updated.
   - What we know: UI-SPEC section 9 says "Dragging content into a box is treated like paste". With Tauri's default, Windows delivers no drop to the page, so nothing happens.
   - What's unclear: whether "nothing happens" is acceptable.
   - Recommendation: accept it and add `@drop.prevent` so nothing unfiltered can enter in any environment. Meeting the sentence literally needs `dragDropEnabled: false` plus a drop handler that places the caret, and guarding against files dropped elsewhere on the page.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Windows 11 | Editor and force-close checks | yes | 10.0.26300 | - |
| WebView2 runtime | App window | yes | 159.0.4402.78 | - |
| Node / npm | Build, tests, smoke | yes | 24.15.0 / 11.12.1 | - |
| Rust / cargo | Core and shell | yes | 1.101.0 | - |
| Debug app build | `scripts/app-smoke.mjs` | yes (rebuild needed) | `target/debug/icmed.exe` | `npm run app:build` |
| Microsoft Word | Real paste check | not checked | - | Manual check by the user |

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest 5.1.2 (jsdom), `cargo test`, `scripts/app-smoke.mjs` (CDP in the real window) |
| Config file | `vitest.config.ts`, setup `src/test-setup.ts` |
| Quick run command | `npx vitest run src/<file>.test.ts` or `cargo test -p icmed-core visits` |
| Full suite command | `npm run verify`, then `npm run app:build && node scripts/app-smoke.mjs` |

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|--------------|
| REQ-visit-entry | Untouched visit not stored; unit and date set; future date refused | unit + screen | `cargo test -p icmed-core visits`; `npx vitest run src/components/VisitList.test.ts` | Wave 0 |
| REQ-visit-history | Order, expand, read-only; saving one leaves others byte-identical | unit + screen | same | Wave 0 |
| REQ-rich-text | Sanitizer table of UI-SPEC section 9, hostile HTML, idempotence | unit | `npx vitest run src/rich-text.test.ts` | Wave 0 |
| REQ-rich-text | Toolbar, shortcuts, bullet caret, paste, formatting after restart | smoke (real window) | `node scripts/app-smoke.mjs` | extend |
| REQ-auto-save | Max wait with fake timers while typing continues; one write at a time; failure keeps text; flush on leave and close; no write when unchanged | screen | `npx vitest run src/components/VisitEditor.test.ts` | Wave 0 |
| REQ-auto-save | Type, wait 2 s, `taskkill /T /F`, reopen, text is there | smoke | `node scripts/app-smoke.mjs` | extend (`stop()` already force-kills) |
| REQ-auto-save | Type, close the window at once, text is there and the process exits | smoke | same, `taskkill /PID` without `/F` (A3) | extend |
| REQ-repeat-last-treatment | Source choice, disabled after use | screen | `VisitEditor.test.ts` | Wave 0 |
| REQ-repeat-last-treatment | Appends on a new line, one Ctrl+Z removes it (incl. box ending in a list) | smoke | `app-smoke.mjs` | extend |
| REQ-pinned-footnote | Banner only on a new visit, newest non-empty footnote | screen | `VisitList.test.ts` | Wave 0 |

Manual only (add to `docs/windows-checklist.md`): paste from real Word and a browser, Ctrl+U, date input, 125%/150% layout, caret staying below the toolbar in a long note, minimise then close, Gujarati IME typing if the doctor uses it.

### Sampling Rate
- **Per task commit:** the quick command for the touched file
- **Per wave merge:** `npm run verify`
- **Phase gate:** `npm run verify` and the app smoke green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `src/rich-text.test.ts`
- [ ] `src/components/VisitList.test.ts`, `VisitEditor.test.ts`
- [ ] Rust tests inside `visits.rs` (reuse `auth::service::tests` helpers as `patients.rs` does)
- [ ] `test-setup.ts` stubs for `execCommand`, `queryCommandState`, `Selection.modify`

## Security Domain

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|------------------|
| V2 Authentication | no change | - |
| V3 Session Management | no change | - |
| V4 Access Control | yes | `new_row_meta()?` on both operations; only the one new capability permission |
| V5 Input Validation / output encoding | yes | Allowlist `sanitize` on paste, save and display; id, date and length checks in Rust; bound SQL parameters |
| V6 Cryptography | no | - |

### Known Threat Patterns
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Stored script in synced or pasted HTML, which could call Tauri commands | Elevation of privilege | `sanitize` before every `v-html` and editor load; existing CSP `script-src 'self'` as second layer |
| Remote images or trackers in pasted HTML | Information disclosure | Dropped by `sanitize`; CSP `img-src 'self' data:` |
| Note text in logs or errors | Information disclosure | Error code only; no `Debug` on `VisitInput` |
| SQL injection | Tampering | `params!` |
| Silent loss of a note | Denial of service | Serialized saves, close and leave guards, `synchronous=FULL` |

## Sources

### Primary (HIGH confidence)
- Repository files read this session: schema, `patients.rs`, `db.rs`, `time.rs`, `commands.rs`, `lib.rs`, adapters, `CaseFileView.vue` and its test, `worker/src/schema.ts`, `tauri.conf.json`, capabilities
- Installed Tauri 2.13.1 and `@tauri-apps/api` 2.13.0 sources
- Probes in headless Edge 159 (editing commands, events, sanitizer) and jsdom 31.3.0

### Secondary (MEDIUM confidence)
- https://developer.mozilla.org/en-US/docs/Web/API/Document/execCommand
- https://www.tiny.cloud/blog/rich-text-paste-problems-in-production/

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, nothing new
- Architecture: HIGH for core and close wiring (source read); the app itself was not run
- Pitfalls: MEDIUM-HIGH, probed in Edge rather than WebView2; Word paste untested

**Research date:** 2026-12-30
**Valid until:** 2027-01-29
