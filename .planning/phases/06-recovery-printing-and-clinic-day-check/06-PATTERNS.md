# Phase 6: Recovery, Printing and Clinic-Day Check - Pattern Map

**Mapped:** 2026-12-31
**Analogs found:** every new source file has one; 2 items have only a partial analog (see end)

CONTEXT.md rulings D-16..D-19 win over RESEARCH.md. `06-UI-SPEC.md` governs wording and layout. All analog paths below are git-tracked.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `crates/core/src/trash.rs` (new) | service | CRUD | `crates/core/src/visits.rs`, `patients.rs` | exact |
| `crates/core/src/settings.rs` (new) | service | CRUD | `db.rs` `meta_get`/`meta_set` | exact |
| `crates/core/src/backup.rs` (new) | service | file-I/O | `auth/service.rs` `replace_database` | role-match |
| `crates/core/src/lib.rs` | config | - | itself | exact |
| `crates/core/src/sync.rs` | service | pub-sub, CRUD | itself (`upsert`, `SyncStatus`) | exact |
| `crates/core/src/visits.rs` | service | CRUD | itself (`SAVE`) | exact |
| `worker/src/sync.ts`, `worker/test/sync.test.ts` | route, test | CRUD | itself | exact |
| `src-tauri/src/commands.rs`, `lib.rs` | controller, config | request-response, event-driven | itself | exact |
| `src-tauri/tauri.conf.json` | config | - | itself | exact |
| `src/adapters/DataAdapter.ts`, `desktop.ts`, `memory.ts` | provider | request-response | itself | exact |
| `src/views/TrashView.vue` (new) | component (view) | CRUD | `views/CaseFileView.vue`, `components/VisitCard.vue` | role-match |
| `src/views/SettingsView.vue` (new) | component (view) | CRUD | `views/PatientFormView.vue` | exact |
| `src/components/PrintSheet.vue` (new) | component | transform | `views/SetupView.vue` print sheet | role-match |
| `src/styles/print.css` | config | - | itself | exact |
| `src/views/CaseFileView.vue`, `components/VisitList.vue`, `VisitCard.vue`, `VisitEditor.vue` | component | CRUD, event-driven | themselves | exact |
| `src/components/AppHeader.vue` | component | request-response | itself | exact |
| `src/App.vue`, `src/router.ts`, `src/shortcuts.ts`, `src/messages.ts` | config/utility | event-driven | themselves | exact |
| `TrashView.test.ts`, `SettingsView.test.ts`, `PrintSheet.test.ts` (new) | test | - | `views/CaseFileView.test.ts`, `components/AppHeader.test.ts` | exact |
| `scripts/app-smoke.mjs`, `docs/windows-checklist.md` | test, doc | - | themselves | exact |

## Pattern Assignments

### `crates/core/src/trash.rs` (service, CRUD)

**Analog:** `crates/core/src/visits.rs`

Module shape: `//!` header stating what the page may not decide, then `impl ClinicCore` in its own file.

**Imports** (lines 1-13):
```rust
use rusqlite::{OptionalExtension, Row, params};
use serde::{Deserialize, Serialize};
use uuid::{Uuid, Variant};

use crate::{
    ClinicCore, CoreError, PatientRecord,
    patients::patient_by_id,
    time::{ist_day_range, ist_today, newer_stamp, now_utc, on_ist_date},
};
```

**Session guard + query** (`list_visits`):
```rust
pub fn list_visits(&self, patient_id: &str) -> Result<Vec<VisitRecord>, CoreError> {
    // Only for the session check: a locked app answers nothing.
    self.new_row_meta()?;
    let db = self.db();
    let mut query = db.prepare(LIST)?;
    let rows = query.query_map([patient_id], record)?;
    Ok(rows.collect::<Result<_, _>>()?)
}
```
Writes use `let meta = self.new_row_meta()?;` and take `meta.updated_at` from it.

**Stamp** (`time.rs` 14-26, used in `visits.rs` `SAVE`): `newer_stamp!("?N", "visits.updated_at")` expands to `max(new, stored + 1 ms)`. Every delete and restore must use it, with `sync_status = 'pending'`.

**Row mapping:** `fn record(row: &Row)` with `row.get("name")?`; structs derive `Serialize` with `#[serde(rename_all = "camelCase")]`; SQL lives in `const` strings.

**Transaction:** case-file delete/restore spans three tables. `self.db()` returns a `MutexGuard<Connection>`; bind it `let mut db` and use one transaction (`auth/service.rs` ~line 325-335 does this for setup, with `meta_set(&tx, ...)`). Group id is `Uuid::new_v4().to_string()`.

**Name lookup for the Trash list:** `patient_by_id` filters `deleted_at IS NULL` (`SELECT_PATIENT`, `patients.rs`), so it cannot be reused for trashed rows; write the Trash query with its own join.

**Tests** (`visits.rs` from line 211): `pc("vasna")`, `sql()`, `text()`, `patient()`, `input()` helpers on top of `auth::service::tests::{Fake, Folder, PASSWORD, code, start}`:
```rust
fn pc(unit: &'static str) -> (Folder, ClinicCore) {
    let (folder, server) = (Folder::new(), Fake::new());
    *server.clinic_id.lock().unwrap() = unit;
    let core = start(&folder, &server);
    core.begin_setup("vasna", PASSWORD, &|_| {}).unwrap();
    core.finish_setup().unwrap();
    sql(&core, "DELETE FROM patients; DELETE FROM case_files; DELETE FROM visits");
    (folder, core)
}
```

### `crates/core/src/settings.rs` (service, CRUD)

**Analog:** `crates/core/src/db.rs` 42-55, same shape as table `clinic_settings(key, value)` (`0001_initial.sql` 76-80):
```rust
pub fn meta_get(c: &Connection, key: &str) -> Result<Option<String>, CoreError> {
    let sql = "SELECT value FROM app_meta WHERE key = ?1";
    Ok(c.query_row(sql, [key], |row| row.get(0)).optional()?)
}

pub fn meta_set(c: &Connection, key: &str, value: &str) -> Result<(), CoreError> {
    c.execute(
        "INSERT INTO app_meta (key, value) VALUES (?1, ?2) \
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        [key, value],
    )?;
    Ok(())
}
```
Input struct: follow `PatientInput` (`patients.rs`, `Deserialize`, camelCase, no `Debug`). Trim with the `optional(text)` idiom. Length limits are rejected with `CoreError::Internal` as `visits.rs::check` does. Never touch `sync.rs` for this table.

### `crates/core/src/backup.rs` (service, file-I/O)

**Analog:** `auth/service.rs` `replace_database` (~lines 492-533): file beside the database via `self.db_path.with_file_name(..)`, timestamped name, never overwrite blindly, `rusqlite` errors via `?`, IO errors mapped to `CoreError::Internal`:
```rust
let name = format!("clinic-reset-{}.db", Utc::now().format("%Y%m%dT%H%M%SZ"));
let kept = self.db_path.with_file_name(name);
...
if rename_patiently(&self.db_path, &kept).is_err() {
    *db = open_db(&self.db_path)?;
    return Err(CoreError::Internal);
}
```
`rename_patiently` (same file) is worth reusing for the temp-to-day-file rename. `db_path` is a field of `ClinicCore` in `auth/service.rs`; a sibling module needs it `pub(crate)`.

- Setup check: `meta_get(&db, meta_key::SETUP_COMPLETE)?.is_none()` (`stored_clinic`).
- Failure flag: new key in `meta_key` (`db.rs` ~line 19) with `meta_set` / `meta_delete`.
- Date: `ist_today()` (`time.rs` 33).
- Core SQL: RESEARCH Pattern 3 (`VACUUM INTO ?1`). No existing `VACUUM INTO` use.

### `crates/core/src/sync.rs` (modified)

**Upsert guard** goes into the `WHERE` of `upsert` (~lines 489-514):
```rust
"INSERT INTO {table} ({}, sync_status) VALUES ({}, 'synced') \
 ON CONFLICT(id) DO UPDATE SET {}, sync_status = 'synced' \
 WHERE excluded.updated_at >= {table}.updated_at",
```

**Banner fields:** add to `SyncStatus` (lines 35-52, `#[derive(Serialize)]`, camelCase) and fill in `sync_status()` (lines 95-120) while `db` is still held (it is dropped before `memory` is read further). The clock flag for skipping prune is `self.sync_memory().clock_wrong`; the field is private to `sync.rs`, so add a `pub(crate)` getter or make it `pub(crate)`.

**Tests:** `sync_tests.rs` (e.g. `sync_status_tells_of_a_wrong_clock_and_sync_goes_on`, line 1267) and `mod tests` in `sync.rs` (`applying_a_page_twice_changes_nothing`, line 695).

### `crates/core/src/visits.rs` (modified)

`SAVE` ends `WHERE visits.deleted_at IS NULL AND visits.case_file_id = excluded.case_file_id`; drop the first condition. Update `a_visit_needs_its_own_patient_with_a_case_file_and_is_not_trashed` (line 537; remove `refused(&core, &trashed, "trashed")`). The UI-SPEC shows a "Moved to Trash at the other unit" line in the writing card, so the page must be able to learn that the row is trashed (e.g. from `list_visits` omitting it).

### `worker/src/sync.ts` (modified)

`upsertSql` (lines 7-16) is the single place; new SQL is RESEARCH Pattern 2.
```ts
function upsertSql(table: Table) {
  const names = columns(table)
  const updates = names.filter((name) => name !== 'id' && name !== 'clinic_id')
```
Keep the `clinic_id` exclusion and `RETURNING id` (the accepted/rejected split depends on it).

**Test pattern** (`worker/test/sync.test.ts` 1-75): `patient()`, `caseFile()`, `visit()` factories from `./helpers`, `accepted(changes)`, `stored(table, id)`:
```ts
const first = visit()
await accepted([first])
const body = await accepted([visit({ ...first.row, updated_at, complain: 'loser' })])
expect(body.rejected).toEqual([{ table: 'visits', id: first.row.id, row: first.row }])
```

### `src-tauri/src/commands.rs` and `lib.rs` (modified)

Command shape; log nothing:
```rust
#[tauri::command]
pub async fn list_visits(
    patient_id: String,
    state: State<'_, AppState>,
) -> Result<Vec<VisitRecord>, CommandError> {
    blocking(core(&state)?, move |core| core.list_visits(&patient_id)).await
}
```
Register each in `tauri::generate_handler![..]` in `lib.rs`; export new types from `crates/core/src/lib.rs`.

**Daily backup hook** (`start_sync`): call before `cycle` inside the loop.
```rust
thread::spawn(move || {
    loop {
        cycle(&app, &core);
        thread::sleep(Duration::from_secs(30));
    }
});
```
**Exit hook:** `lib.rs` ends `.run(context).expect("error while running icmed");`; change to `.build(context)...run(|app, event| ..)`, reading `app.try_state::<AppState>()` and matching `AppState::Ready(core)`. No existing exit hook.

**Window setting:** add `"browserAcceleratorKeys": false` to the window object in `tauri.conf.json`. No new capability is needed (`capabilities/default.json` covers app commands as today).

### `src/adapters/*` (modified)

- `DataAdapter.ts`: add method with a one-line `/** */` doc to the interface; types as `export interface`; extend `SyncStatus`.
- `desktop.ts`: `listVisits = (patientId: string) => call<Visit[]>('list_visits', { patientId })`. Command and argument names must match `commands.rs`.
- `memory.ts`: every method starts `this.check('methodName')`; state lives in `this.data` (add settings there so `saved` round-trips); extend the `syncStatus` literal with the new fields. Its `listVisits`, `getPatient`, `searchPatients`, `listCaseFiles`, `listTodaysVisits`, `lastVisit` must start skipping trashed records.
- New error codes, if any, go in `ADAPTER_ERROR_CODES`; `messages.ts` `MESSAGES` then fails type check until filled.

### `src/views/SettingsView.vue` (view, CRUD)

**Analog:** `src/views/PatientFormView.vue`. Copy:
- `AppHeader :clinic-id="unit"` + `<main>` + `AppButton variant="link"` Back + `<h1>`.
- `reactive` form, `opened = { ...form }`, `changed()`, discard guard:
```ts
function guard() {
  // A locked app must not be held on this screen.
  if (!changed() || done || session.value?.kind !== 'unlocked') return true
  return new Promise<boolean>((resolve) => (answer.value = resolve))
}
onBeforeRouteLeave(guard)
```
- `watch(busy, (value) => (saving.value = value), { flush: 'sync' })` and `onUnmounted(() => (saving.value = false))`.
- `TextField` with `maxlength`, `multiline` for Address; fields shown only once loaded.
- `useShortcut('save', ..)`; error `<p class="error" role="alert">`; message constant in `messages.ts`.
- Styles: `main { max-width: var(--content-max-width); margin: 0 auto; padding: var(--space-xl) var(--space-lg); }`, `form` width `var(--card-width)`.

### `src/views/TrashView.vue` (view, CRUD)

**Analog:** `src/views/CaseFileView.vue` for page frame, load/failed state, focus on heading, `shown` flag for late answers, and refresh on sync:
```ts
const { status } = useSyncStatus()
watch(() => status.value?.revision ?? 0, compare)
```
with `RefreshNotice` (`:failed`, `@refresh`). `VisitList.vue` supplies the "Try again" block and `EmptyState heading=".." body=".."`, and the `once()` guard against double clicks. Note preview as `VisitCard.vue`:
```ts
treatment: plainText(sanitize(props.visit.treatment)),
```
with the one-line ellipsis style `.line { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }`. Dates: `formatIstDate(new Date(..))`; unit: `UNIT_NAMES[..]`.

### `src/components/PrintSheet.vue` (component, transform)

**Analog:** `src/views/SetupView.vue` (lines 82, 138-147):
```vue
<!-- On body, so print.css can hide the rest of the page. -->
<Teleport to="body">
  <div class="print-sheet">
```
and `const print = () => window.print()`. Rich text: `<div class="rich-text" v-html="sanitize(visit.treatment)" />`.

`src/styles/print.css` today hides only when a sheet exists (`body:has(> .print-sheet) > :not(.print-sheet)`) and pads the sheet `var(--space-xl)`. RESEARCH Pattern 5 makes the hide unconditional, adds `@page`, and zeroes the padding; recheck the recovery-code print and the file's header comment.

### `VisitList.vue`, `VisitCard.vue`, `VisitEditor.vue`, `CaseFileView.vue` (modified)

- `VisitCard` only emits (`defineEmits<{ toggle: []; edit: [] }>()`); add `print` and `delete` emits handled in `VisitList`. Button: `<AppButton variant="secondary" :aria-label="`Edit visit of ${date}`">`.
- Before delete or print, save and close the writing card with the existing `close()` / `editor!.flush()` inside `once()`:
```ts
const edit = (id: string) =>
  once(async () => {
    if ((await close()) && (await props.refresh())) await write(id)
  })
```
- `CaseFileView` reaches `VisitList` through `defineExpose({ differs, show, newVisit })`; add print/Ctrl+P and pre-delete close there. Ctrl+P "open visit" = `writing` (D-18).
- Delete confirm: `AppDialog` with safe button first (it takes focus), then `variant="destructive"`:
```vue
<AppDialog v-if="asking" title="This visit is not saved" @close="answer(false)">
  <p>...</p>
  <div class="actions">
    <AppButton variant="secondary" @click="answer(false)">Stay on this page</AppButton>
    <AppButton variant="destructive" @click="answer(true)">{{ asking.leave }}</AppButton>
  </div>
</AppDialog>
```
`.actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--space-sm); }`
- Empty-header "once per app run" (D-19): a module-level `ref` as `searchOpen` in `shortcuts.ts`.

### `AppHeader.vue` (modified)

Buttons follow the Search button (`variant="secondary"`, `:disabled="saving"`, `flex-shrink: 0`). Banner joins the `banners` computed:
```ts
const banners = computed(() =>
  status.value
    ? [notice.value && NOTICES[notice.value], status.value.clockWrong && CLOCK_WRONG].filter(Boolean)
    : [],
)
```

### Routing and shortcuts

- `router.ts`: add `{ path: '/trash', name: 'trash', component: TrashView }` and `settings`.
- `App.vue` line 21: add both to `UNLOCKED_ROUTES`. Ctrl+N on `trash`/`settings` currently falls to `runShortcut('new')` (no action registered there); check the `onShortcut` branch at lines 65-68 against the UI-SPEC.
- `App.vue` lines 51-69: add `KeyP` to the code filter and branch `runShortcut('print')`; `preventDefault` and the dialog/saving guards already apply.
- `shortcuts.ts`: `type Key = 'new' | 'save'` gains `'print'`.

### Component tests (new)

`CaseFileView.test.ts` `open()` mounts `RouterView` with `createAppRouter()` and `provide: { [adapterKey as symbol]: adapter }`, `setSession(...)` / `setStatus(null)` in `beforeEach`, manual unmount in `afterEach`. Route-blank check must mount `App` (see `App.test.ts`). `AppHeader.test.ts` shows fake timers and `adapter.syncStatus` overrides for the banner. Stub `window.print` with `vi.stubGlobal` / `vi.spyOn`.

## Shared Patterns

| Concern | Source | Apply to |
|---|---|---|
| Session guard `self.new_row_meta()?` | `auth/service.rs` ~537 | every new core operation (trash, settings) |
| Errors: `CoreError` to `{code}` only | `commands.rs` `CommandError` | all new commands; log nothing |
| Bound parameters, table names from literals only | `sync.rs` `upsert` | all SQL |
| Components never call `invoke` | `adapters/DataAdapter.ts` | all Vue files |
| `sanitize` before `v-html`, `plainText` for previews | `src/rich-text.ts` | Trash, PrintSheet |
| Error copy constants | `src/messages.ts` | new failure lines |
| CSS tokens only, no literals (15mm `@page` excepted) | `src/styles/tokens.css` | all styles |
| Late-answer guard `shown` | `CaseFileView.vue` | Trash, Settings |

## Partial or No Analog

| Item | Reason | Use instead |
|---|---|---|
| `VACUUM INTO` write and pruning (`backup.rs`) | No file listing or deletion of dated files exists | RESEARCH Pattern 3 |
| `RunEvent::Exit` hook; `@page` rules | No existing exit hook or page rules | RESEARCH Patterns 3 and 5 |

The restore procedure (D-06) is a written document; `docs/windows-checklist.md` (numbered `##` sections, currently to 13) and `docs/cloudflare-setup.md` are the style references. Smoke check: extend `scripts/app-smoke.mjs` using its `open`, `askToClose`, `closeAnyway`, `until` helpers (lines 97-160).

## Metadata

**Search scope:** `crates/core`, `src-tauri`, `src`, `worker/src`, `worker/test`, `scripts`, `docs`
**Pattern extraction date:** 2026-12-31
