# Phase 3: Visit Notes - Pattern Map

**Mapped:** 2026-12-30
**Files analyzed:** 25 new/modified
**Analogs found:** 23 / 25 (`src/rich-text.ts` and its test have none)

All analog paths are git-tracked. Line numbers are as of commit `788aa9b`. Also binding: `03-UI-SPEC.md` (copy, behaviour) and `03-RESEARCH.md` Patterns 1-5 (the code for the new logic).

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `crates/core/src/visits.rs` (new) | service + tests | CRUD | `crates/core/src/patients.rs` | exact |
| `crates/core/src/time.rs` | utility | transform | itself, `ist_day_range` | exact |
| `crates/core/src/lib.rs` | config | - | itself | exact |
| `src-tauri/src/commands.rs` | controller | request-response | itself, patient commands | exact |
| `src-tauri/src/lib.rs` | config | - | itself | exact |
| `src-tauri/capabilities/default.json` | config | - | itself | exact |
| `src/adapters/DataAdapter.ts` | model/interface | request-response | itself | exact |
| `src/adapters/desktop.ts` | service | request-response, event | itself (`call`, `onSessionChanged`) | exact |
| `src/adapters/memory.ts` | store (fake) | CRUD | itself | exact |
| `src/adapters/desktop.test.ts` | test | - | itself | exact |
| `src/rich-text.ts` (+ `.test.ts`) (new) | utility | transform | none (test layout: `src/patient.test.ts`) | none |
| `src/before-close.ts` (new) | hook | event-driven | `src/home-state.ts` (module-level variable with set/take functions, lines 8-19) | partial |
| `src/components/VisitList.vue` (+ test) (new) | component | CRUD | `src/views/HomeView.vue` (+ `CaseFileView.test.ts`) | role-match |
| `src/components/VisitCard.vue` (new) | component | transform | `src/components/MatchPanel.vue` (list rows) | partial |
| `src/components/VisitEditor.vue` (+ test) (new) | component | event-driven | `PatientFormView.vue` (save, leave guard), `MatchPanel.vue` (timer) | role-match |
| `src/views/CaseFileView.vue` (+ test) | view | request-response | itself | exact |
| `src/App.vue` (+ `App.test.ts`) | provider | event-driven | itself (subscribe/stop) | exact |
| `src/messages.ts` | config | - | itself | exact |
| `src/styles/tokens.css`, `base.css` | config | - | themselves | exact |
| `src/test-setup.ts` | test config | - | itself | exact |
| `scripts/app-smoke.mjs` | test | file-I/O | itself | exact |
| `docs/windows-checklist.md` | docs | - | itself | exact |

## Pattern Assignments

### `crates/core/src/visits.rs` (service, CRUD)
**Analog:** `crates/core/src/patients.rs`

- Module doc line 1; imports lines 3-12 (`rusqlite::{OptionalExtension, Row, params}`, `crate::{ClinicCore, CoreError, time::{..}}`).
- Input struct, lines 14-25: `#[derive(Deserialize)]`, `#[serde(rename_all = "camelCase")]`, **no Debug** (patient data). Record struct, lines 27-29: `Serialize` + camelCase.
- `const SELECT_...` plus a `fn record(row: &Row)` reading columns by name, lines 62-84.
- UTF-16 length check, line 223:
```rust
let fits = |text: Option<&str>, limit| text.is_none_or(|t| t.encode_utf16().count() <= limit);
```
- Write method, lines 285-316: session check first, `params!`, `sync_status = 'pending'`, zero rows means `CoreError::Internal`.
```rust
// Only for the session check: a locked app changes nothing.
self.new_row_meta()?;
...
if changed == 0 {
    return Err(CoreError::Internal);
}
```
`save_visit` needs `meta.clinic_id` and `meta.updated_at` (`auth/service.rs` 487-495).
- List query: the private helper at lines 417-422 (`prepare`, `query_map`, `collect::<Result<_, _>>()?`).
- `self.db()` is a guard: hold one guard for read-stored-date then upsert (lines 241-242 show `let mut db = self.db();`). Do not call `self.db()` twice while it is held.
- Do not change `model::Visit` (`model.rs` 32-44); it is the snake_case sync row.

**Tests** (lines 425-471): `mod tests` imports `crate::auth::service::tests::{Fake, Folder, PASSWORD, code, start}`; `pc(unit)` builds a set-up PC and clears the tables; `sql`, `text` helpers read raw rows. `pc`, `sql`, `text` are private to `patients::tests`, so copy them. `code(result)` gives the error code string.

### `crates/core/src/time.rs`
Add `on_ist_date` beside `ist_day_range` (lines 22-35). Reuse `IST`, `format`, and the date parse with the 10-character guard:
```rust
let day = NaiveDate::parse_from_str(date, "%Y-%m-%d")
    .ok()
    .filter(|_| date.len() == 10)
    .ok_or(CoreError::InvalidDate)?;
```
Tests go in the existing `mod tests` (lines 37-77). `lib.rs`: add `pub mod visits;` (lines 1-9) and `pub use visits::{..};` (line 14).

### `src-tauri/src/commands.rs`, `lib.rs`, `capabilities/default.json`
Commands, lines 144-187:
```rust
#[tauri::command]
pub async fn update_patient(
    id: String,
    input: PatientInput,
    keep_age: bool,
    state: State<'_, AppState>,
) -> Result<(), CommandError> {
    blocking(core(&state)?, move |core| {
        core.update_patient(&id, &input, keep_age)
    })
    .await
}
```
Errors map through `From<CoreError>` (lines 29-39). Log nothing. Register in `generate_handler!` (`lib.rs` 46-60). Capability line 6: `["core:default", "core:window:allow-destroy"]`.

### `src/adapters/` (DataAdapter, desktop, memory)
- Interface (`DataAdapter.ts` 25-83): camelCase types, `clinicId: ClinicId`, one doc comment per method.
- `desktop.ts` lines 24-28 and 63-64; this stays the only file importing `@tauri-apps/*`:
```ts
updatePatient = (id: string, input: PatientInput, keepAge: boolean) =>
  call<void>('update_patient', { id, input, keepAge })
```
- Close listener: same shape as `onSessionChanged` (lines 33-34), returning the unlisten promise.
- `memory.ts`: add `visits` to `MemoryData` (13-19) and its default in the constructor (39-46). Every method starts with `this.check('name')` (198-201), so `errors: { saveVisit: ... }` works in tests. Return copies (lines 159-173). `saved` (54-56) is a shallow copy.
- `desktop.test.ts` 19-54: append calls and `[command, args]` rows to the list. Lines 95-104 show `mockIPC(..., { shouldMockEvents: true })`. The close test also needs a mock for `@tauri-apps/api/window`.

### `src/components/VisitList.vue` (component, CRUD)
**Analog:** `src/views/HomeView.vue`. Imports follow lines 2-13 (vue, router, adapter type, sibling components, `../ist-date`, `../types/session`).

Load, fail and retry with focus placement (lines 29-64, 157-160):
```ts
const patients = ref<Patient[]>() // undefined until the first answer
const failed = ref(false)
```
```html
<div v-if="failed" ref="failedBlock" class="failed">
  <p role="alert">Could not load patients.</p>
  <AppButton variant="secondary" @click="retry">Try again</AppButton>
</div>
```
Late-answer guard: `let shown = true` / `onUnmounted` (lines 79, 111-114). Title row: lines 122-125 and `.title` style 178-182. Empty state (lines 150-154): `<EmptyState heading="No visits yet" body="Select New visit to write the first one." />`. Note `EmptyState` renders its heading as `h2`, which sits under the "Visits" `h2`.

### `src/components/VisitCard.vue` (component)
No card component exists. Take the surface style from `EmptyState.vue` 13-22 (border, `--radius-card`) with `--color-dominant`; the `h3` label style from `MatchPanel.vue` 110-114; the per-item accessible name from `MatchPanel.vue` line 75:
```html
:aria-label="`Open file for ${[patient.fullName, patient.patientCode].filter(Boolean).join(', ')}`"
```
Unit word: `UNIT_NAMES` from `../types/session`. Date: `formatIstDate(new Date(visit.visitDate))`.

### `src/components/VisitEditor.vue` (component, event-driven)
**Timer** (`MatchPanel.vue` 13-37): module-local `let timer: ReturnType<typeof setTimeout> | undefined`, `clearTimeout` in `onUnmounted`. Do **not** copy its restart-on-change debounce; use RESEARCH Pattern 2 (max wait).

**Leave guard** (`PatientFormView.vue` 51-59, 88-91):
```ts
const answer = ref<(leave: boolean) => void>()
onBeforeRouteLeave(() => {
  // A locked app must not be held on this screen.
  if (!changed || done || session.value?.kind !== 'unlocked') return true
  return new Promise<boolean>((resolve) => (answer.value = resolve))
})
function leave(yes: boolean) {
  answer.value?.(yes)
  answer.value = undefined
}
```
**Dialog** (lines 241-247, style 383-387). The safe button comes first, so the dialog focuses it:
```html
<AppDialog v-if="answer" title="Discard what you typed?" @close="leave(false)">
  <div class="actions">
    <AppButton variant="secondary" @click="leave(false)">Keep editing</AppButton>
    <AppButton @click="leave(true)">Discard</AppButton>
  </div>
</AppDialog>
```
Here the second button is `variant="destructive"` (`ResetDialog.vue` 59-64).

**Failed save** (lines 122-137): catch, set a message constant, keep the input, `await nextTick()` before focusing. Show with `<p class="error" role="alert">` and `color: var(--color-destructive)`.

**Banner:** `<NoticeBanner class="footnote">`. The class falls through to `.notice`, which already has `role="status"`; restyle from the parent's scoped CSS.

**Buttons:** `AppButton` variants `primary | secondary | destructive | link`; `@mousedown.prevent` and `aria-pressed` fall through to the `<button>`. Height and disabled styles are already there.

### `src/views/CaseFileView.vue`
Replace lines 80-83 with `<VisitList :patient="patient" />`, drop the `EmptyState` import (line 7). The observer (lines 25-31) owns the bar height; extend it to set `--bar-height`, and clear it in `onUnmounted` (39-42). `scrollPaddingTop` is set here, so the toolbar height must be added here or through a CSS `calc`. `main` styles 132-137; bottom padding becomes `--space-3xl`. The patient bar must stay a sibling of `main`.

**Test** (`CaseFileView.test.ts`): mount harness lines 9-46 (`setSession` unlocked, `MemoryAdapter`, `createAppRouter`, mount `RouterView` with `attachTo: document.body`, provide `adapterKey`, unmount all in `afterEach`). Reuse it for `VisitList.test.ts` and `VisitEditor.test.ts`. Update line 76 (placeholder text), line 74 (`h2`), and lines 151-181 (scroll padding).

### `src/App.vue`
Subscribe in `onMounted`, stop in `onUnmounted` (lines 29-40):
```ts
let stop: (() => void) | undefined
onMounted(async () => {
  try {
    stop = await adapter.onSessionChanged(setSession)
  ...
onUnmounted(() => stop?.())
```
Register the close listener the same way. A failure there must not fall into the `startup_error` catch unless that is intended. `MemoryAdapter` needs the method too, or `App.test.ts` fails.

### `messages.ts`, styles, test setup
- `messages.ts` lines 4-9: `export const NAME = 'exact UI-SPEC copy'`.
- `tokens.css`: add `--box-min-height: 80px;` with the other sizes (lines 10-27 of the file).
- `base.css`: add global `.rich-text` rules (tokens only). Line 22-27 gives `font: inherit` to controls; `input type="date"` is covered. Lines 41-44 already give the focus ring.
- `test-setup.ts`: same assignment style as lines 10-13 (`Element.prototype.scrollIntoView = () => {}`).

### `scripts/app-smoke.mjs`
Reuse `step`, `run`, `send` (CDP), `waitFor`, `press`, `typeInto`, `pressEnter`, `open`, `stop` (lines 25-125). `typeInto` calls `.select()`, which a `contenteditable` does not have: add a small helper that focuses the box and sends `Input.insertText`. `stop` already force-kills (`/F`). Database assertions: lines 231-245 (`DatabaseSync`, `readOnly: true`). Line 178 waits for "No visits yet", which stays.

`docs/windows-checklist.md`: add `- [ ] action. Expected: result.` lines under a numbered `##` section.

## Shared Patterns

| Concern | Source | Apply to |
|---|---|---|
| Session gate: `self.new_row_meta()?` | `patients.rs` 236, 291-292, 321 | `list_visits`, `save_visit` |
| Errors: page sees only a code; `toAdapterError` | `commands.rs` 29-39, `desktop.ts` 16-28 | new commands and adapter methods |
| Privacy: no `Debug` on patient data, no logging | `patients.rs` 14, `commands.rs` 1 | Rust types and commands |
| Unit from the session: `session.value?.kind === 'unlocked'` | `CaseFileView.vue` 16-17 | components needing the unit |
| Focus is named after every action, after `await nextTick()` | `HomeView.vue` 56-64, `PatientFormView.vue` 132-136 | all new components |
| Tokens only, no literals | `tokens.css` | all new styles |

## Cautions found while mapping

- **Dialog under the patient bar:** `.backdrop` in `AppDialog.vue` (lines 55-62) is `position: fixed` with no `z-index`, while `.patient-bar` in `CaseFileView.vue` (line 93) has `z-index: 1`. The bar, and a sticky toolbar with a `z-index`, would paint over the backdrop and stay clickable. Give `.backdrop` a higher `z-index`; this adds `AppDialog.vue` to the modified files.
- `AppDialog` refocuses its opener on unmount (line 40), and its `focusable()` list (lines 13-17) does not include `contenteditable`. Focus a box only after `await nextTick()`.

## No Analog Found

| File | Role | Data Flow | Use instead |
|---|---|---|---|
| `src/rich-text.ts` | utility | transform | RESEARCH Patterns 3 and 4 |
| `src/rich-text.test.ts` | test | transform | UI-SPEC section 9 table; `test.each` layout from `src/patient.test.ts` |

The `contenteditable` box, toolbar, serialized save queue and window-close handling also have no precedent: use RESEARCH Patterns 2, 3 and 5.

## Metadata

**Analog search scope:** `crates/core/src`, `src-tauri`, `src`, `scripts`, `docs` (from `git ls-files`)
**Pattern extraction date:** 2026-12-30
