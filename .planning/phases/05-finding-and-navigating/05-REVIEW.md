---
phase: 05-finding-and-navigating
reviewed: 2026-12-30
depth: standard
files_reviewed: 29
files_reviewed_list:
  - crates/core/migrations/0002_last_visit.sql
  - crates/core/src/db.rs
  - crates/core/src/lib.rs
  - crates/core/src/patients.rs
  - crates/core/src/visits.rs
  - src-tauri/src/commands.rs
  - src-tauri/src/lib.rs
  - src/App.vue
  - src/shortcuts.ts
  - src/home-state.ts
  - src/ist-date.ts
  - src/styles/base.css
  - src/adapters/DataAdapter.ts
  - src/adapters/desktop.ts
  - src/adapters/memory.ts
  - src/components/AppDialog.vue
  - src/components/AppHeader.vue
  - src/components/MatchPanel.vue
  - src/components/PatientTable.vue
  - src/components/SearchDialog.vue
  - src/components/SegmentedControl.vue
  - src/components/TextField.vue
  - src/components/VisitEditor.vue
  - src/components/VisitList.vue
  - src/views/CaseFileView.vue
  - src/views/HomeView.vue
  - src/views/PatientFormView.vue
  - scripts/app-smoke.mjs
  - docs/windows-checklist.md
findings:
  critical: 0
  warning: 3
  info: 3
  total: 6
  necessity: 0
status: issues_found
---

# Phase 5: Code Review Report

**Reviewed:** 2026-12-30
**Depth:** standard
**Files Reviewed:** 29
**Status:** issues_found

## Summary

Reviewed the changes from `af60758` to `HEAD`. No Critical issue found. Three Warnings, all timing or
rare-state bugs, and three Info items.

Checked and found sound:

- SQL: typed values are bound parameters; the sort order is built only from fixed text.
- Markup: names and search results are text nodes, the Today Treatment cell is text only, and `v-html` goes through `sanitize`.
- Leaving a screen: views are keyed by path, and the note and form guards cover both leave and id change.
- Search: Enter opens only a result that belongs to the text in the field, and late answers are dropped.

Not done: no tests or app run. The `*.test.ts` files and Rust test modules were not read in full
(a search for `only(` / `skip(` in `src` found none), so this report makes no claim about their coverage.

## Warnings

### WR-01: A late `focus()` takes the keyboard out of the open search pop-up

**File:** `src/components/VisitList.vue:112-117`, `src/views/HomeView.vue:280-286`, `src/views/CaseFileView.vue:93-94`

**Issue:** These three call `focus()` after an `await` without checking whether the search pop-up
opened meanwhile. `AppDialog` traps only Tab and Escape, so the focus really leaves the pop-up.

- New visit, then Ctrl+K before `refresh()` answers: `write()` moves the caret into the Complain box
  behind the pop-up. What is typed next, meant for the search, is saved into the open patient's note.
- Home still loading on the way back, then Ctrl+K: `table.focus(openedId)` focuses the last opened
  row, and Enter opens that patient instead of the searched one.
- In the same window a dialog that mounts after the pop-up (for example "There is already a visit
  today") is painted under it, because the pop-up comes later in the DOM with the same z-index, yet it
  is top of the dialog stack and gets the keys.

The window is only as long as the database answer, so it is unlikely, but it is wider while sync or a
large list holds the database.

**Fix:** Skip the late focus while the pop-up is open (`searchOpen` from `src/shortcuts.ts`):

```ts
// VisitList.write
await nextTick()
if (!searchOpen.value) editor?.focus()
```

Do the same before `table.value?.focus(...)` in `HomeView` and `heading.value?.focus()` in
`CaseFileView`. For the hidden dialog, set `searchOpen.value = false` where the "already a visit today"
question is raised.

### WR-02: Refresh throws after a failed midnight reload

**File:** `src/views/HomeView.vue:125-132` and `168-172`

**Issue:** `renew()` sets `list` to `undefined` but leaves `notice` as it was. If "Changes from the
other unit" was showing at midnight and the reload fails, the Refresh button stays on screen with no
list. Pressing it runs `const { query } = list.value!`, which throws a `TypeError` before anything
else happens. The button does nothing; only "Try again" works.

**Fix:**

```ts
// in renew()
list.value = undefined
notice.value = undefined // it was about the rows that are gone
load()
```

### WR-03: An older comparison can overwrite a newer one on Home

**File:** `src/views/HomeView.vue:145-163`

**Issue:** `compare()` checks that the rows were not replaced, but not that a later `compare()` has
started. With two revisions close together, if the older read answers last it sets `notice` from older
data (possibly clearing "Changes from the other unit") and moves `checked` backwards. Nothing
compares again until the revision changes once more, so the list can stay stale with no Refresh
offered. `CaseFileView.compare` already guards this with `reads`.

**Fix:**

```ts
let comparisons = 0
// in compare(), before the read
const mine = ++comparisons
// after the await, in both the try and the catch
if (mine !== comparisons) return
```

## Info

### IN-01: The unit filter can be stored when nobody chose it

**File:** `src/views/HomeView.vue:209-212`, `src/home-state.ts:7`

**Issue:** Changing the tab or the sort also writes `homeState.unit`, although its comment says it is
empty until another unit than the logged-in one is chosen. `homeState` is not cleared on Reset PC, so
setting the PC up as the other unit without restarting starts the filter on the old unit (D-10).

**Fix:** Call `resetHomeState()` when the session becomes `setup_required`.

### IN-02: Search ties between patients without a code are ordered by id, not name

**File:** `crates/core/src/patients.rs:271-284`

**Issue:** The UI-SPEC says code ties fall back to the name. `list_case_files` does; `ranked` sorts by
`(rank, day, code, id)`, so two same-day patients with no code come in random-looking order.

**Fix:** Add the lowercased name to the tuple before `id` (`CANDIDATES` already selects `full_name`).

### IN-03: Choosing a case file that failed to load does not retry it

**File:** `src/App.vue:44`

**Issue:** If the screen shows "This case file could not be opened.", picking that same patient in
search only closes the pop-up, because the route already has that id. The way out is "Back to
patients" and opening it again.

**Fix:** Acceptable as it is. If wanted, have `CaseFileView` offer "Try again".

---

_Reviewed: 2026-12-30_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
