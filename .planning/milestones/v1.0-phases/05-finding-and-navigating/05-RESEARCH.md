# Phase 5: Finding and Navigating - Research

**Researched:** 2026-12-30
**Domain:** SQLite list and search queries in `crates/core`, Vue 3 navigation state, app-wide keyboard shortcuts in WebView2
**Confidence:** HIGH for code structure and query speed on the development PC; MEDIUM for real-keyboard behaviour in WebView2 and speed on the clinic PCs (not measured there)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Search
- **D-01:** One search pop-up, opened by Ctrl+K or a Search button at the top of every screen, including inside a case file. It replaces the code-only lookup on home.
- **D-02:** Name search matches any word start, in any order, and also similar spellings (Shah/Sha, Bhavna/Bhavana), reusing the duplicate-warning matching.
- **D-03:** Digits match codes and mobile numbers. `12` finds the logged-in unit's `VAS-0012` first; 4 or more digits also match any part of a mobile number.
- **D-04:** A result shows name, code and last visit date. Arrow keys and Enter open a file.

#### Today's Visits
- **D-05:** One row per patient; a count shows when the patient has more than one visit today.
- **D-06:** Newest first.
- **D-07:** A row shows name, code, age, gender, time and the start of Treatment, plus the unit when both units are shown.
- **D-08:** The Recent patients list is removed. Home shows Today's Visits; All Case Files and search cover patients with no visit yet.

#### All Case Files
- **D-09:** Default order is last visit date, newest first. A patient with no visit sorts by registration date among them. Column headers re-sort.
- **D-10:** The unit filter starts on the logged-in unit.
- **D-11:** After opening a file and pressing Back, the tab, unit filter, sort, scroll place and highlighted row are kept until the app closes.

#### Shortcuts
- **D-12:** Ctrl+N inside a case file starts a new visit for that patient; anywhere else it opens New patient.
- **D-13:** Ctrl+S in a visit saves at once, shows "Saved", and keeps the box open for typing.
- **D-14:** Ctrl+S on the patient form presses Save.

### Claude's Discretion
- What Ctrl+N, Ctrl+K and Ctrl+S do while a dialog or the search pop-up is open, on the patient form, and on the login and setup screens. They must never lose typed text.
- How results are ranked, how many show, and what 1 to 3 digits match beyond the code.
- Which time a Today row shows (the schema and Phase 3 D-14 decide what is available).
- How Today's Visits and All Case Files are laid out as tabs, and how long lists load.
- Wording of empty states.

### Deferred Ideas (OUT OF SCOPE)
None - discussion stayed within phase scope.

(Also from CONTEXT.md, Phase Boundary: "Trash, backups, print and settings are Phase 6.")
</user_constraints>

`05-UI-SPEC.md` (approved; its DEFAULT choices were confirmed by the user) already settles most discretion items: the shortcut table, ranking, the 6-result limit, columns, sorting, copy and focus. Plan from it. This document covers only how to build it.

<phase_requirements>
## Phase Requirements

| ID | Description (REQUIREMENTS.md) | Research Support |
|----|-------------------------------|------------------|
| REQ-home-todays-visits | Today's Visits, logged-in unit by default, filter other/both, visit's own unit (R5), Search and New Patient at top | Today query (3 ms measured), one list loader, header Search button, midnight reload |
| REQ-case-file-browser | Sortable, filterable table: name, code, last visit, unit (registering, R5); one-click tabs | Sort query with fixed `ORDER BY` list, new partial index (required), return-state module |
| REQ-instant-search | Find by phone, name or code | Rust scan reusing `words`/`word_key`, digit and code paths, one-request-in-flight on the page |
| REQ-keyboard-shortcuts | `Ctrl+K` search, `Ctrl+N` new case or visit, `Ctrl+S` save | One `window` keydown listener, per-screen handler registry, keyed router view and update guards |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- The app version is written only in `[workspace.package]` in the root `Cargo.toml`. Do not add a `version` to `tauri.conf.json` or `package.json`. Change it only when releasing. This phase is not a release, so leave it alone.
- GSD milestone names (`v1.0`) are planning labels, not app versions.
- Release tags are the version with a `v` prefix.
- No project skills exist (`.claude/skills/` and `.agents/skills/` are absent).

## Summary

No new dependency is needed. Everything is built from what exists: rusqlite in `crates/core`, the adapter interface, `AppDialog`, `TextField`, `PatientTable`, `RefreshNotice`, `ist_day_range`, `msUntilIstMidnight`, `words`, `word_key`, `parse_code`, `normalize_mobile`.

The one finding that changes the plan: **with the current indexes, any query that needs "last visit" takes 1.2 to 1.4 s** at the UI-SPEC sizing (100,000 patients, 300,000 visits), measured. A partial index `visits (case_file_id, visit_date) WHERE deleted_at IS NULL` (migration `0002`) plus the query shapes below brings list pages to 25-190 ms and search to 60-100 ms on the development PC. No FTS, no cache, no stored name-key column.

The second risk is in the router: `CaseFileView` and `PatientFormView` are reused when only the id changes, so opening another patient from search would leave the previous patient on screen and skip the unsaved-note and discard guards. Key the router view by path **and** add `onBeforeRouteUpdate` guards; both are needed.

**Primary recommendation:** Add three core methods (`list_todays_visits`, `list_case_files`, `search_patients`) and one migration, give Home one list loader that ignores late answers, mount one search dialog and one keydown listener in `App.vue`, and delete `list_recent_patients` and `find_patient_by_code` with their tests and smoke-script steps.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|--------------|----------------|-----------|
| Today filter, IST day, grouping per patient | Rust core | Page (caption, time text) | "Today" and units are decided in Rust, as for visits |
| Sorting and paging all case files | Rust core (SQL) | Page (state) | Sort must cover all rows, not the loaded ones |
| Name, code and mobile matching and ranking | Rust core | Page (highlight, keys) | Reuses `word_key`; the data is there |
| Treatment preview | Page | - | `plainText(sanitize(html))` already exists; Rust returns HTML |
| Tabs, filter, sort, scroll, highlighted row (D-11) | Page (memory only) | - | Ids and view settings only, never patient details |
| Shortcuts | Page | WebView2 | DOM keydown; no Tauri global shortcut or plugin |

## Standard Stack

### Core (all already installed)

| Library | Version | Purpose |
|---------|---------|---------|
| rusqlite (bundled SQLite) | 0.43.0 (`Cargo.lock`); SQLite 3.54.1 in the benchmark build | Queries |
| rusqlite_migration | =2.9.0 | Migration `0002` |
| vue / vue-router | 3.5.48 / 5.7.7 | Screens, `onBeforeRouteUpdate`, `<RouterView v-slot>` |
| vitest / @vue/test-utils | 5.1.2 / 2.6.0 | Screen tests |

The database is plain SQLite, **not encrypted**: `0001_initial.sql:7` reads `-- The file is plain SQLite, not encrypted (D-09).` [VERIFIED: crates/core/migrations/0001_initial.sql:7]. It opens with WAL, `synchronous=FULL`, `busy_timeout=5000` and the default page cache [VERIFIED: crates/core/src/db.rs:21-34].

### Alternatives Considered

| Instead of | Could Use | Why not |
|------------|-----------|---------|
| Rust scan per search | FTS5 or a stored key column | Spelling keys would need maintaining on every write and every pulled row. The scan is fast enough |
| Rust scan per search | In-memory patient cache | Needs invalidation after saves and sync. Not needed at the measured speed |
| DOM keydown | `tauri-plugin-global-shortcut` | New dependency, and it takes keys system-wide |

**Installation:** none.

## Package Legitimacy Audit

No external package is installed in this phase. Removed: none. Suspicious: none.

## Architecture Patterns

### System Architecture Diagram

```
keydown Ctrl+K/N/S ──> App.vue listener ──(dialog open? locked? busy?)──> nothing
                              │
        K ──> searchOpen ──> SearchDialog ──> adapter.searchPatients(text)
        N/S ──> handler the current screen registered     │
                                                           v
Home (tab, unit, sort) ──> one loader ──> adapter.listTodaysVisits | listCaseFiles
                                                           │
                          Tauri command (spawn_blocking) ──> ClinicCore ──> Mutex<Connection>
                                                           │
open row / result ──> router.push ──> onBeforeRouteLeave | onBeforeRouteUpdate
                                        (save note / ask discard) ──> keyed view mounts fresh
```

### Recommended Structure (new and changed files)

```
crates/core/migrations/0002_*.sql      one index
crates/core/src/db.rs                  second migration step; index-list test
crates/core/src/patients.rs            list_case_files, search_patients (remove recent list, code lookup)
crates/core/src/visits.rs              list_todays_visits
src-tauri/src/{commands,lib}.rs        swap commands
src/adapters/{DataAdapter,desktop,memory}.ts
src/App.vue                            keyed RouterView, SearchDialog, key listener
src/shortcuts.ts                       new: handler registry, searchOpen
src/components/SearchDialog.vue        new
src/components/SegmentedControl.vue    new: extracted from the Gender buttons (UI-SPEC: share, do not copy)
src/components/{PatientTable,AppHeader,AppDialog}.vue
src/views/{HomeView,CaseFileView,PatientFormView}.vue
src/components/{VisitList,VisitEditor}.vue
src/home-state.ts                      return point becomes kept view state
src/ist-date.ts                        short date and time formatters
scripts/app-smoke.mjs, docs/windows-checklist.md
```

### Pattern 1: Migration 0002

```sql
CREATE INDEX visits_case_file_date ON visits (case_file_id, visit_date) WHERE deleted_at IS NULL;
```

Append `M::up(include_str!(...))` to `STEPS` [VERIFIED: crates/core/src/db.rs:8 - `const STEPS: &[M] = &[M::up(include_str!("../migrations/0001_initial.sql"))];`]. The index name and file name are proposals. Keep `visits_case_file_id`. Building it took 418 ms on 300,000 visits; on the real database it is instant.

Update the exact index list in `db.rs` test `creates_every_table_and_index_without_foreign_keys`; the new entry is `"visits(case_file_id,visit_date)"`.

The existing indexes it sits beside [VERIFIED: crates/core/migrations/0001_initial.sql:56-59]:
```
CREATE INDEX visits_updated_at ON visits (updated_at);
CREATE INDEX visits_pending ON visits (sync_status) WHERE sync_status = 'pending';
CREATE INDEX visits_case_file_id ON visits (case_file_id);
CREATE INDEX visits_visit_date ON visits (visit_date);
```

### Pattern 2: Sort ids first, then hydrate with `SELECT_PATIENT`

`SELECT_PATIENT` ends in `WHERE p.deleted_at IS NULL` and `record()` reads it [VERIFIED: crates/core/src/patients.rs:62-84]. Do not edit its column list. Select the ordered ids (with `last`), then run `SELECT_PATIENT AND p.id = ?1` per returned row, as `find_patient_matches` already does. 50 rows per page, 6 search results, about 300 Today rows: all cheap.

Row types: flatten `PatientRecord` and add fields, so `PatientCode` and `ageText` work unchanged:
`CaseFileRow` = patient + `last_visit: Option<String>`; `TodayRow` = patient + `visit_date`, `treatment`, `visit_count`, `units`.

### Pattern 3: All Case Files query

```sql
SELECT p.id, (SELECT max(v.visit_date) FROM visits v
              WHERE v.case_file_id = c.id AND v.deleted_at IS NULL) AS last
FROM patients p LEFT JOIN case_files c ON c.patient_id = p.id
WHERE p.deleted_at IS NULL AND (?1 IS NULL OR p.clinic_id = ?1)
ORDER BY <fixed text>  LIMIT ?2 OFFSET ?3
```

Keep the subquery correlated. With a `LEFT JOIN (... GROUP BY case_file_id)` every sort pays the full aggregate (115-190 ms against 25 ms for name and code).

`<fixed text>` is chosen by a `match` on a serde enum (proposed: `name`, `code`, `last_visit`, `unit`) and a `descending` bool. Never build it from page text. With `CODE` = `substr(p.patient_code,1,3), CAST(substr(p.patient_code,5) AS INTEGER), p.full_name COLLATE NOCASE, p.id`:

| Sort | ORDER BY |
|------|----------|
| name | `p.full_name COLLATE NOCASE <dir>, CODE` |
| code | `substr(p.patient_code,1,3) <dir>, CAST(substr(p.patient_code,5) AS INTEGER) <dir>, p.full_name COLLATE NOCASE, p.id` |
| last_visit | `coalesce(date(last, '+330 minutes'), c.opened_date) <dir>, CODE` |
| unit | `p.clinic_id <dir>, coalesce(date(last, '+330 minutes'), c.opened_date) DESC, CODE` |

- `date(last, '+330 minutes')` is required: `visit_date` is a UTC instant and `opened_date` an India date. It also makes patients seen the same day tie by code, as the UI-SPEC says.
- Reversing a header reverses the first key only; tie-breaks stay (recommendation, the UI-SPEC does not say).
- `'vadodara' < 'vasna'` as text, so ascending unit gives Vadodara first.
- `NOCASE` folds ASCII only. That is enough: Gujarati has no case.
- `unit` from the page is bound as a parameter, never interpolated.

### Pattern 4: Today query

Use `ist_day_range(&ist_today())` (`crates/core/src/time.rs`), which returns UTC `[start, end)` and uses `visits_visit_date`:

```sql
SELECT p.id, v.clinic_id, v.visit_date, coalesce(v.treatment,'')
FROM visits v JOIN case_files c ON c.id = v.case_file_id JOIN patients p ON p.id = c.patient_id
WHERE v.visit_date >= ?1 AND v.visit_date < ?2 AND v.deleted_at IS NULL AND p.deleted_at IS NULL
  AND (?3 IS NULL OR v.clinic_id = ?3)
ORDER BY v.visit_date DESC, v.id DESC
```

Group in Rust: the first row of a patient gives time and treatment, later rows raise the count and add the unit. Filtering in SQL means count, time, treatment and unit cell use only the shown visits. A visit whose case file or patient has not been pulled yet does not appear, as in `list_visits`.

### Pattern 5: Search

Branch on `compact` = the text without whitespace, `-` and `+`:

1. Empty: nothing.
2. All ASCII digits: `VAS-`/`VAD-` + number formatted `{:04}`, own unit first (skip if it does not fit `u32`). If 4 or more digits, also mobiles containing them; `normalize_mobile(&compact)` already strips a leading `91`/`0` from a full number [VERIFIED: crates/core/src/patients.rs:91-102].
3. `VAS`/`VAD` followed only by digits: that code only (`parse_code`).
4. Otherwise names.

Mobile match: `instr(replace(replace(replace(phone,' ',''),'-',''),'+',''), ?1) > 0` (31 ms). A plain `LIKE` is 14 ms but misses numbers stored as typed with spaces. Order by newest last visit.

Names: scan `SELECT p.id, p.full_name, p.patient_code, c.id` over all non-trashed patients, and only for matches run the prepared `SELECT max(visit_date) FROM visits WHERE case_file_id = ?1 AND deleted_at IS NULL`. Cache `word_key` per distinct word in a `HashMap` for the duration of the call: measured 100-180 ms without, 75-100 ms with.

Matching rule, built on `words` and `word_key` (do not change `tier`, the duplicate warning uses it):

```rust
// class: 0 whole word, 1 word start, 2 similar spelling (typed word of 3+ chars, equal word_key)
// fits(max_class): every typed word takes a DIFFERENT name word of class <= max_class
if typed.len() > stored.len() || !fits(2) { None }
else if fits(0) { Some(0) } else if fits(1) { Some(1) } else { Some(2) }
```

`fits` must backtrack: a greedy pass fails on typed `sh shah` against `Shah Shilpa`. Names have few words, and the length guard bounds it. Put `maxlength="200"` on the field (the name limit). Similar spelling is whole-word key equality, the existing rule; a half-typed variant (`Bhavan` for `Bhavna`) matches only once complete.

Sort by `(tier, Reverse(last visit date or opened date), code, id)`, return the first 6 and `more = total - 6`. A `VAS`-only or `VAS-` text falls through to names.

Hold the connection once for the whole call. `ClinicCore::patients()` locks `self.db()` itself, and calling it while holding the guard deadlocks (std `Mutex` is not reentrant). Add a helper that takes `&Connection`.

Every new method starts with `self.new_row_meta()?`, the existing locked-app check.

### Pattern 6: One request in flight from the page

Each command runs on `spawn_blocking` but all share one `Mutex<Connection>`. One request per keystroke queues up: 10 keys x 100 ms delays the last answer by up to a second, and autosave waits behind it.

```ts
let running = false
async function search() {
  if (running) return // the loop below picks up the newer text
  running = true
  while (answered !== text.value) {
    const asked = text.value
    const answer = asked.trim() ? await adapter.searchPatients(asked).catch(() => null) : EMPTY
    answered = asked
    if (asked === text.value) show(answer) // late answers are ignored
  }
  running = false
}
```

Enter while `answered !== text.value` sets a flag; `show` then opens the first result.

### Pattern 7: Shortcuts

```ts
function onShortcut(event: KeyboardEvent) {
  if (!event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
  if (!['KeyK', 'KeyN', 'KeyS'].includes(event.code)) return
  event.preventDefault() // every screen, also login and setup, also key repeat
  if (event.repeat || session.value?.kind !== 'unlocked' || busy()) return
  // search open: K selects its text, N and S do nothing
  // else any [role="dialog"] in the document: nothing (only AppDialog renders that role)
  // else K opens search; N and S call what the screen registered, if anything
}
window.addEventListener('keydown', onShortcut)
```

`event.code` is the physical key, so a Gujarati layout works; `!altKey` excludes AltGr. Each handler is registered by the component that owns the action, and unregistered only if it is still the registered one (a new screen can mount around the old one's unmount):

| Registrar | Ctrl+N | Ctrl+S |
|-----------|--------|--------|
| HomeView | push `patient-new` | - |
| CaseFileView | `list.value?.newVisit()` (expose it; add `if (!visits.value) return`) | - |
| VisitEditor | - | save now |
| PatientFormView, new | - | `save()` |
| PatientFormView, edit | push `patient-new` (discard guard asks) | `save()` only when `patient.value` is loaded |

The form also supplies `busy` (no key and no Search button while "Saving…"); pass it to `AppHeader` as a prop for the button.

**Ctrl+S in a visit** is not just `flush()`: `write()` sets `saved` only if `status` is already non-empty. After `await flush()` succeeds, if `stored` and no bad date, set `status = 'saved'` even when nothing changed, and fill a visually hidden `role="status"` (clear it first so a second press is announced again). Automatic saves must stay silent. There is no visually-hidden class yet; add one to `base.css` (the `h1` "Home", the filter legend and the spinner need it too).

### Pattern 8: Fresh screen per patient

```vue
<RouterView v-if="screen && shown" v-slot="{ Component, route }">
  <component :is="Component" :key="route.path" />
</RouterView>
```

Keying alone does not run the guards: `/patients/1` to `/patients/2` is the same route record [VERIFIED: src/router.ts:20 - `{ path: '/patients/:id', name: 'patient', component: CaseFileView },`], so vue-router calls `onBeforeRouteUpdate`, not `onBeforeRouteLeave` [CITED: router.vuejs.org/guide/advanced/navigation-guards]. Register the same function for both in `VisitEditor.vue` and `PatientFormView.vue`. Screen tests mount `RouterView` directly, so test this through `App.vue`.

### Pattern 9: Search dialog, focus and caret

- Mount it in `App.vue` after `RouterView` and **before** the close-app question, only while unlocked; reset `searchOpen` on lock.
- `AppDialog` needs a `top` option (32px from the top). It already restores focus to the opener, but not a caret in a contenteditable box. Before opening, clone `getSelection().getRangeAt(0)`; after the dialog has unmounted, restore it. Inputs keep their own selection.
- The header button needs `@mousedown.prevent` (as the formatting buttons do), or the box loses focus before the caret is saved.
- Opening a result: close, `await nextTick()`, then `router.push`. Focus is then back in the note, so "Stay on this page" returns there. If it is the case file already shown, only close.
- Results are `li role="option"`, not buttons, so Tab goes field to Close.

### Pattern 10: Home loader and kept state

- One loader for both tabs: Today is a fetch that ignores offset and is always "ended". Replace the `loading` flag's early return with a request counter for tab, filter and sort changes; with `if (loading) return` a filter change during a load is lost. Keep old rows until the new answer. Keep the existing `compare`/`refresh` behaviour for the notice.
- `home-state.ts` becomes a module object kept for the run: tab, unit, sort, direction, scrollY, row count, last opened id. Save `scrollY` in Home's `onBeforeRouteLeave`: `router.afterEach` scrolls to 0 before the view unmounts [VERIFIED: src/router.ts:27 - `router.afterEach(() => window.scrollTo(0, 0))`]. After registering a patient, clear scroll, count and highlight only. Clear everything when the session is no longer unlocked, and in test `beforeEach`.
- Midnight: `setTimeout(reload, msUntilIstMidnight())`, re-armed, plus a date check on window focus, because a sleeping PC delays timers.

### Anti-Patterns to Avoid

- Sorting or filtering loaded rows in the page.
- `v-html` for the Treatment preview. Use `plainText(sanitize(html))` as text.
- A shortcut listener in each view.
- Debouncing search by a fixed delay; it adds latency. Use Pattern 6.
- Logging search text or names, or putting them in errors.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead |
|---------|-------------|-------------|
| Similar spellings | New phonetic rules | `word_key` |
| Code and mobile parsing | New regexes in the page | `parse_code`, `normalize_mobile` |
| IST day bounds | Date maths in the page or SQL | `ist_day_range`, `ist_today` |
| Modal, Esc, Tab trap, focus return | A new overlay | `AppDialog` |
| Treatment to one line | New HTML stripping | `plainText(sanitize())` |
| Midnight timer maths | New code | `msUntilIstMidnight` (`src/ist-date.ts`) |

## Common Pitfalls

1. **Missing index.** Without migration `0002`, lists and search take over 1 s at sizing. Invisible with test data. Keep a timing test.
2. **Previous patient stays on screen** after search, and the unsaved guards are skipped. Pattern 8.
3. **`AppHeader.test.ts` breaks** with a new header button: it uses `header.get('button')` for the sync button, expects no button before the status answers, and expects `header` text to be exactly `Vasna Unit` (lines 102-136).
4. **Removing the old lookup reaches further than the views:** `commands.rs`, `lib.rs` handler list, `DataAdapter.ts`, `desktop.ts`, `memory.ts`, `desktop.test.ts`, `CodeLookup` and its export in `lib.rs`, the Rust tests for both methods (including `a_locked_app_reads_and_writes_no_patient`; keep the `parse_code` cases by testing the function directly), all of `HomeView.test.ts`, `App.test.ts` (expects `h1` "Patients"), `scripts/app-smoke.mjs` (`openIn` types into "Find by patient code"; several steps wait for "Recent patients"), and `docs/windows-checklist.md`.
5. **Short date shows "Sept".** `en-GB` with `month: 'short'` gives `5 Sept 2026` (checked in Node 24). Build "d MMM yyyy" from `en-US` parts. For the time, `hour: 'numeric', minute: '2-digit', hourCycle: 'h12'` in `en-GB` gives `10:42 am`, `12:00 pm`.
6. **Older builds cannot open the upgraded database.** `rusqlite_migration` refuses a database newer than its own steps [ASSUMED]. Fine before 1.0.0; do not test by switching back to an older build on the same data folder.
7. **Speed tests in a debug build mislead.** Run them with `--release`.
8. **Synthetic key events prove little about WebView2.** `app-smoke.mjs` sends keys over the debug protocol; it can test the app's handling, not what the browser does with a real key.

## Code Examples

See Patterns 1-10. `pressCtrl(ws, letter)` in `scripts/app-smoke.mjs` already sends `code: KeyX` with the Ctrl modifier, so the new listener can be driven from the smoke script as is.

## WebView2 and the three keys

- Microsoft lists **Ctrl+S** (Save Page), **Ctrl+K** (Focus Search) and **Ctrl+N** (New Window) under shortcuts "always turned off in WebView2, or ... effectively turned off" [CITED: learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/browser-features].
- `wry` marks a new-window request as handled when the app sets no handler, and this app sets none [VERIFIED: wry-0.58.2/src/webview2/mod.rs:823 - `if let Some(new_window_req_handler) = &new_window_req_handler {` with the `else` branch `args.SetHandled(true)?;`].
- So no configuration change is planned. `preventDefault()` covers the page side.
- A third-party report says Ctrl+N opened an empty window in another WebView2 host despite `preventDefault` [LOW: github.com/blackboardsh/electrobun/issues/569]. **Fallback if the real-window check shows that:** add `"browserAcceleratorKeys": false` to the window in `tauri.conf.json` (a documented Tauri v2 option in the installed CLI schema). It also turns off F5, Ctrl+R, Ctrl+F, Ctrl+P and the DevTools keys, and keeps text-editing keys [CITED: learn.microsoft.com .../corewebview2settings].

## Measurements

Throwaway program, release build, SQLite 3.54.1, this schema, 100,000 patients, 300,000 visits (database 242 MB), 300 visits "today", on an AMD Ryzen 7 9800X3D. Warm OS file cache. Excludes IPC and rendering. Source: `C:\Users\Yash Shah\AppData\Local\Temp\claude\s\934136352115\scratchpad\bench\src\main.rs` (database and build output deleted).

| Query | Current indexes | With the new index |
|-------|-----------------|--------------------|
| Today, all units | 3 ms | 3 ms |
| All files, sort by last visit, page 1 | 0.7-1.4 s | 70-120 ms |
| Same, offset 5,000 | 1.4 s | 160 ms |
| All files, sort by name or code, page 1 | 26-34 ms (correlated) | 25 ms |
| Search by name, last visit looked up per match, with key cache | not measured | 75-100 ms |
| Mobile contains | 14-31 ms | same |

Raising the page cache (`cache_size=-65536`, `mmap_size`) took search to 60-80 ms. Not recommended now; it is the first lever if a clinic PC is slow. The measured matcher was a single greedy pass, so the backtracking version above is **not measured**. A clinic PC is likely 2-3 times slower [ASSUMED]; 100,000 patients is several years away.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | A real Ctrl+N/K/S press in this app's WebView2 reaches the page and opens nothing | WebView2 | One-line fallback above; the real-window check is in the plan either way |
| A2 | Clinic PCs are at most 2-3 times slower than the development PC | Measurements | Search could exceed 200 ms at full sizing; add the cache pragma, then measure again |
| A3 | `rusqlite_migration` refuses a newer database | Pitfalls | None for this phase |

## Open Questions

None. The choices left open by the UI-SPEC are recommended above (reverse-sort ties, whole-word spelling match, no webview configuration change).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|-------------|-----------|---------|----------|
| Rust / cargo | core, app | yes | 1.101.0 | - |
| Node | tests, smoke | yes | 24.15.0 | - |
| Windows 11 with WebView2 | shortcut check | yes (this PC) | OS 10.0.26300 | - |
| Clinic PCs | real speed check | not checked | - | Timing test on this PC; check at the Phase 6 clinic day |

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | cargo test (core); Vitest 5.1.2 with jsdom (page) |
| Config file | `vitest.config.ts` (`src/**/*.test.ts`, setup `src/test-setup.ts`) |
| Quick run command | `cargo test -p icmed-core patients` / `npx vitest run src/views/HomeView.test.ts` |
| Full suite command | `npm run verify` |

### Phase Requirements to Test Map

New test names are proposals.

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|--------------|
| REQ-home-todays-visits | IST day edges (18:30 UTC), unit filter by visit, grouping, count, newest first, trashed excluded | unit | `cargo test -p icmed-core visits` | file yes, tests new |
| REQ-home-todays-visits | Columns, filter, captions, empty/error/spinner, midnight reload | screen | `npx vitest run src/views/HomeView.test.ts` | rewrite |
| REQ-case-file-browser | Each sort both ways, ties, no-visit by registration date, paging without gaps, registering unit; Vasna patient seen at Vadodara (criterion 3) | unit | `cargo test -p icmed-core patients` | file yes, tests new |
| REQ-case-file-browser | Tabs, `aria-sort`, return state (D-11), late answers ignored | screen | `npx vitest run src/views/HomeView.test.ts` | rewrite |
| REQ-instant-search | Every row of the UI-SPEC matching table, ranking, 6 + more, trashed excluded, locked app, Gujarati, backtracking case | unit | `cargo test -p icmed-core search` | tests new |
| REQ-instant-search | Keys, stale answers, Enter before the answer, combobox roles, focus and caret return | screen | `npx vitest run src/components/SearchDialog.test.ts` | Wave 0 |
| REQ-instant-search | Under 200 ms at 100k/300k | timing, `#[ignore]` | `cargo test --release -p icmed-core speed -- --ignored --nocapture` | Wave 0 |
| REQ-keyboard-shortcuts | Every cell of the UI-SPEC shortcut table; default prevented; repeat and AltGr ignored | screen | `npx vitest run src/shortcuts.test.ts` | Wave 0 |
| REQ-keyboard-shortcuts | Patient A to B saves the note, asks to discard, shows nothing of A | screen (through `App.vue`) | `npx vitest run src/App.test.ts` | file yes, tests new |
| all | Real window: search, open, Back; Ctrl+S in a note | smoke | `npm run app:build && node scripts/app-smoke.mjs` | update |

**Manual only (real keyboard, Windows 11):** Ctrl+K, Ctrl+N, Ctrl+S with focus in a note box, a date field, the Address box and on login: no new window, no save page, no browser search. Ctrl+B/I/U still work. With a Gujarati input layout. Header stays one line at 1024x640 and 150% scaling.

### Sampling Rate

- **Per task commit:** the quick command for the file touched; `npm run typecheck` for page changes.
- **Per wave merge:** `npm run verify`.
- **Phase gate:** `npm run verify`, the timing test and the smoke script green before `/gsd-verify-work`.

### Wave 0 Gaps

- [ ] `src/components/SearchDialog.test.ts` and `src/shortcuts.test.ts`
- [ ] A seeded timing test in `crates/core` (marked `#[ignore]`, run with `--release`)
- [ ] Memory adapter support for the three new calls (prefix matching only; spelling rules stay in Rust, as today)

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|------------------|
| V2 Authentication | no change | - |
| V3 Session Management | yes | Shortcuts and search do nothing while locked; dialog closes on lock |
| V4 Access Control | yes | `new_row_meta()?` first in every new core method |
| V5 Input Validation | yes | Bound parameters; sort as a serde enum mapped to fixed SQL; search field `maxlength` |
| V6 Cryptography | no | - |
| V7 Logging | yes | No names, search text or note text in logs or errors (UI-SPEC) |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| SQL injection through sort or unit | Tampering | Enum to fixed `ORDER BY`; `?1` for unit |
| Script in pulled note HTML shown in the preview | Elevation of privilege | `plainText(sanitize())`, text interpolation, existing CSP |
| Very long search text stalls the database lock | Denial of service | `maxlength`, word-count guard in matching |
| Previous patient's data shown for another | Information disclosure / tampering | Keyed view, update guards |

## Sources

### Primary (HIGH confidence)
- Repository: `crates/core` (patients, visits, db, time, service, sync, migration), `src` (App, router, views, components, adapters), `src-tauri`, `scripts/app-smoke.mjs`
- Installed crates: `wry-0.58.2`, `tauri-runtime-wry-2.14.0`, `tauri-utils-2.11.1`
- Measurements above

### Secondary (MEDIUM confidence)
- https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/browser-features
- https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/winrt/microsoft_web_webview2_core/corewebview2settings

### Tertiary (LOW confidence)
- https://github.com/blackboardsh/electrobun/issues/569 (different host, seen only in a search summary)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - nothing new
- Architecture: HIGH - read from the code; the guard and focus behaviour still needs tests
- Pitfalls: HIGH for code-derived ones; MEDIUM for WebView2

**Research date:** 2026-12-30
**Valid until:** 2027-01-29
