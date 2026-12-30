# Phase 5: Finding and Navigating - Pattern Map

**Mapped:** 2026-12-30
**Analogs:** every new file has one except `src/shortcuts.ts` (partial). SQL, matching rule and shortcut code are in 05-RESEARCH.md and are not repeated here.

## File Classification

| File (new/changed) | Role | Data flow | Analog | Match |
|---|---|---|---|---|
| `crates/core/migrations/0002_*.sql` (new) | migration | batch | `crates/core/migrations/0001_initial.sql:56-59` | exact |
| `crates/core/src/db.rs` | config | batch | itself, `:8`, test `:96-160` | exact |
| `crates/core/src/patients.rs` (`list_case_files`, `search_patients`) | service | CRUD read | `find_patient_matches`, same file | exact |
| `crates/core/src/visits.rs` (`list_todays_visits`) | service | CRUD read | `list_visits` `:98-106` | exact |
| `crates/core/src/lib.rs` | config | - | existing `CodeLookup` export (replace) | exact |
| speed test, `#[ignore]` in `crates/core` | test | batch | `patients.rs` `mod tests` `:442+` | role |
| `src-tauri/src/commands.rs`, `lib.rs:56-72` | route | request-response | `commands.rs:143-161` | exact |
| `src/adapters/{DataAdapter,desktop,memory}.ts` | service | request-response | `listRecentPatients` in each | exact |
| `src/App.vue` | component | event-driven | itself, `:119-130` | exact |
| `src/shortcuts.ts` (new) | utility | event-driven | `src/before-close.ts` (register/unregister), `AppDialog.vue:25-45` (listener) | partial |
| `src/components/SearchDialog.vue` (new) | component | request-response | `AppDialog.vue` use in `VisitList.vue:226`; late answers `HomeView.vue:122-142` | role |
| `src/components/SegmentedControl.vue` (new) | component | event-driven | `PatientFormView.vue:186-195`, CSS `:317-371` | exact (extract) |
| `src/components/{PatientTable,AppHeader,AppDialog}.vue` | component | - | themselves | exact |
| `src/views/HomeView.vue` | component | CRUD read | itself, `:32-107` | exact |
| `src/views/{CaseFileView,PatientFormView}.vue`, `components/{VisitList,VisitEditor}.vue` | component | event-driven | themselves | exact |
| `src/home-state.ts` | store | - | itself; `src/sync-status.ts` / `session.ts` for module state | exact |
| `src/ist-date.ts` | utility | transform | `formatIstDate` `:1-13` | exact |
| `SearchDialog.test.ts`, `shortcuts.test.ts` (new) | test | - | `src/views/HomeView.test.ts`, `src/App.test.ts:17-33` | role |
| `HomeView.test.ts` (rewrite), `App.test.ts`, `AppHeader.test.ts`, `desktop.test.ts`, `scripts/app-smoke.mjs`, `docs/windows-checklist.md` | test/docs | - | themselves | exact |

## Pattern Assignments

### Rust core methods (`patients.rs`, `visits.rs`)

Session check, lock, prepare, collect (`visits.rs:99-106`):
```rust
self.new_row_meta()?;   // locked app answers nothing; .clinic_id is the logged-in unit
let db = self.db();
let mut query = db.prepare(LIST)?;
let rows = query.query_map([patient_id], record)?;
Ok(rows.collect::<Result<_, _>>()?)
```
Scan, rank, hydrate the top N (`patients.rs`, `find_patient_matches`, just above `:434`):
```rust
ranked.sort();
let more_similar = ranked.len().saturating_sub(5);
let sql = format!("{SELECT_PATIENT} AND p.id = ?1");
for (_, _, id) in ranked.into_iter().take(5) {
    similar_name.extend(self.patients(&sql, [id])?);   // patients() locks self.db()
}
```
The scan's `db` guard is scoped in an inner block so it is dropped before `patients()` runs. Keep that, or deadlock.

Types: `#[derive(Serialize)] #[serde(rename_all = "camelCase")]` as `PatientRecord` (`patients.rs:31-46`); map by column name as `record()` `:70-84`.

Tests (`patients.rs:447-500`): reuse `pc(unit)`, `sql`, `insert`, `input`, `register`, with `Fake`/`Folder` from `crate::auth::service::tests`.

### Tauri commands

```rust
#[tauri::command]
pub async fn find_patient_by_code(text: String, state: State<'_, AppState>)
    -> Result<CodeLookup, CommandError> {
    blocking(core(&state)?, move |core| core.find_patient_by_code(&text)).await
}
```
Register in the handler list in `src-tauri/src/lib.rs:56-72`.

### Adapters

`desktop.ts`: one line per command; command and argument names must match Rust.
```ts
findPatientByCode = (text: string) => call<CodeLookup>('find_patient_by_code', { text })
```
`memory.ts`: each method starts `this.check('<name>')` (drives the `errors` option in tests) and returns copies (`.map((p) => ({ ...p }))`). The `words` and `mobile` helpers are local to `findPatientMatches`; hoist them for search instead of copying. `DataAdapter.ts`: doc comment above each method.

### `HomeView.vue` (loader, notice, return)

- Keep `compare`/`refresh` (`:58-99`): `shown` flag, `JSON.stringify` comparison, `watch(() => status.value?.revision ?? 0, compare)`, focus the heading after Refresh.
- Keep `watchEnd` + `IntersectionObserver` (`:47-51`, `:144-148`) and the failed block with `retry` focus (`:101-110`).
- Replace `if (loading) return` (`:33`) with a request counter. The counter analog is `CaseFileView.vue:32-52` (`reads` / `mine !== reads`).
- Return restore (`:149-156`): load `back.count` rows, `await nextTick()`, `window.scrollTo`, `table.focus(id)`.

### `PatientTable.vue`

Keep the row-only click and `<button :data-id>` in the name cell (`:29-34`): `focus(id)` (`:11-16`) depends on it. Sortable headers are `<button>`s inside `th`; `focus()` queries all `button`s but filters by `data-id`, so it stays correct. Name cell alone takes `width: 100%` and wraps.

### `SearchDialog.vue`

`<AppDialog title="..." @close="...">` with `TextField` (`autofocus`, `autocomplete="off"`, `announce` for errors). `AppDialog` reads `opener` at setup (`:16`) and focuses it on unmount (`:47-51`), so restore the contenteditable caret after that. Late answers: compare the asked text with the current one, as `find()` does (`HomeView.vue:129-132`). `z-index: 3` backdrop already covers the header and patient bar.

### `SegmentedControl.vue`

Move `fieldset` > `.genders` radios and CSS `:317-371` as they are; take `v-model`, options, legend, `disabled`, error id. `PatientFormView` focuses `genderGroup.value?.querySelector('input')` (`:110`), so keep that reachable.

### `AppHeader.vue`

Button goes in `.sync` as `<AppButton variant="secondary" @mousedown.prevent>`; `.state, .sync > button { flex-shrink: 0 }` already covers it. `AppHeader.test.ts` assumes the sync button is the only one.

### `App.vue`

Only `<RouterView v-if="screen && shown" />` (`:121`), then the close question `AppDialog`. The search dialog goes between them. Add the `window` listener in `onMounted`/`onUnmounted` (`:34-48` shape). `before-close.ts` is the existing "a screen registers one function" module to shape `shortcuts.ts` on.

### `VisitList.vue` / `VisitEditor.vue` / `PatientFormView.vue` / `CaseFileView.vue`

- **Trap:** `VisitList.vue:111` `defineExpose({ differs, show })` sits above `const newVisit` (`:138`). Adding `newVisit` there throws (temporal dead zone); move the `defineExpose` below it.
- `newVisit` already ignores double presses through `once()` (`:73-82`) but reads `visits.value!`; add the `!visits.value` guard.
- `CaseFileView` reaches it through `list.value` (`:30`).
- `VisitEditor`: window listeners are added in `onMounted` and removed in `onBeforeUnmount` (`:295-310`); register Ctrl+S there. `flush()` `:144-149`, `status` `:82-112`.
- Guards: `onBeforeRouteLeave(() => mayLeave('Leave without saving'))` (`VisitEditor:311`), `PatientFormView:56-60`. Give each a named function and also pass it to `onBeforeRouteUpdate` (no existing use).
- `PatientFormView.save()` (`:95`) already returns while `busy`.
- Dialog convention: safe button first (it gets focus), `.actions` right-aligned.

### `ist-date.ts`

Module-level `Intl.DateTimeFormat` with `timeZone: 'Asia/Kolkata'`, `formatToParts`, template string (`:1-13`). Tests in `ist-date.test.ts`.

### Screen tests

`HomeView.test.ts:1-60`: `mounted[]` unmounted in `afterEach`; `setSession` / `setStatus(null)` / reset return state in `beforeEach`; `FakeObserver` for `IntersectionObserver`; `MemoryAdapter` provided via `adapterKey`. `App.test.ts:17-25` mounts with `attachTo: document.body` (needed for focus and `window` keydown).

## Shared Patterns

| Concern | Source | Apply to |
|---|---|---|
| Locked app answers nothing | `self.new_row_meta()?` first, `visits.rs:101` | all three new core methods |
| Adapter only, no `invoke` in Vue | `desktop.ts` `call()`; errors keep only code and count | all page code |
| Late answer after leaving | `let shown = true` + `onUnmounted` (`CaseFileView.vue:24,93`) | Home, SearchDialog |
| Load failure | `<p role="alert">Could not load ...</p>` + secondary "Try again" with focus handling (`VisitList.vue:45-50,197-200`) | lists, search |
| Empty state | `EmptyState` `heading` + `body` | both tabs |
| Note HTML as text | `plainText(sanitize(html))` from `../rich-text` | Treatment preview |
| Styling | scoped CSS with tokens from `styles/tokens.css`; muted and destructive classes | all components |

## No Analog Found

| File / part | Reason |
|---|---|
| Keydown registry and listbox keys (`shortcuts.ts`, search results) | no app-wide keys or listbox exist; use RESEARCH Patterns 6, 7, 9 |
| Sortable headers, tabs | none exist; follow 05-UI-SPEC |
| Seeded timing test | no timing test exists; only the `mod tests` helpers carry over |
