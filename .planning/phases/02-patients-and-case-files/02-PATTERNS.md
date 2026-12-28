# Phase 02: Patients and Case Files - Pattern Map

**Mapped:** 2026-12-28
**Files analyzed:** 30 new/modified
**Analogs found:** 29 / 30 (some only partial)

All analog paths are git-tracked. No `.claude/skills` or `.agents/skills` exist. No new packages or migrations.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `crates/core/src/patients.rs` (new, with tests) | service/model | CRUD, transform | `crates/core/src/auth/service.rs`, `sync.rs`, `time.rs` | role-match |
| `crates/core/src/lib.rs` | config | - | itself | exact |
| `crates/core/src/auth/service.rs` (`db()` to `pub(crate)`) | service | - | itself | exact |
| `crates/core/src/error.rs` (if new codes, see Gaps) | model | - | itself | exact |
| `src-tauri/src/commands.rs` (+6) | controller | request-response | itself | exact |
| `src-tauri/src/lib.rs` | config | - | itself | exact |
| `src/adapters/DataAdapter.ts`, `desktop.ts`, `memory.ts` | service | request-response / CRUD | themselves | exact |
| `src/adapters/desktop.test.ts`, `adapters.test.ts` | test | request-response | themselves | exact |
| `src/messages.ts` (if new codes/copy) | utility | transform | itself | exact |
| `src/patient.ts` (new) | utility | transform | `src/ist-date.ts` | role-match |
| `src/patient.test.ts` (new) | test | transform | `src/ist-date.test.ts` | role-match |
| `src/ist-date.ts` (+ IST today `YYYY-MM-DD`) | utility | transform | itself | exact |
| `src/router.ts` | route | - | itself | exact |
| `src/App.vue` | component | event-driven | itself | exact |
| `src/App.test.ts` | test | - | itself | exact |
| `src/views/HomeView.vue` | component | CRUD (read, paged) | itself (shell) | partial |
| `src/views/PatientFormView.vue` (new) | component | CRUD | `src/views/SetupView.vue` | role-match |
| `src/views/CaseFileView.vue` (new) | component | request-response | `src/views/HomeView.vue` | role-match |
| `src/views/HomeView.test.ts`, `PatientFormView.test.ts`, `CaseFileView.test.ts` (new) | test | - | `src/views/SetupView.test.ts`, `src/App.test.ts` | role-match |
| `src/components/PatientTable.vue` (new) | component | transform | none (no table exists) | none |
| `src/components/` match panel, gender buttons, duplicate tag (new, names open) | component | event-driven | `NoticeBanner.vue`, `TextField.vue` | partial |
| `src/components/TextField.vue` (`multiline`) | component | - | itself | exact |
| `src/styles/base.css` | config | - | itself | exact |
| Restore-Home record (module state, e.g. `src/home-state.ts`) | store | - | `src/session.ts` | exact |
| `src/views/SetupView.vue` (+ one-PC sentence) / `SetupView.test.ts` | component/test | - | themselves | exact |
| `scripts/app-smoke.mjs` | test | - | itself | exact |

## Pattern Assignments

### `crates/core/src/patients.rs` (service, CRUD)

Its own `impl ClinicCore` block. Declare `pub mod patients;` in `lib.rs` (lines 1-8).

**Imports** (`auth/service.rs` lines 11-24, same style):
```rust
use rusqlite::{Connection, params};
use serde::Serialize;
use uuid::Uuid;
use crate::{CoreError, /* ... */ time::now_utc};
```

**Connection access** (`service.rs` ~line 181; change to `pub(crate) fn db`):
```rust
fn db(&self) -> MutexGuard<'_, Connection> {
    // A panic rolls its transaction back, so the connection stays usable.
    self.db.lock().unwrap_or_else(PoisonError::into_inner)
}
```

**Session guard** (`service.rs`, end of the impl). Call in every patient method, reads included, and before `db()` (lock order: session, then db):
```rust
pub fn new_row_meta(&self) -> Result<RowMeta, CoreError> {
    let session = self.session();
    let open = session.open.as_ref().ok_or(CoreError::Internal)?;
    Ok(RowMeta { id: Uuid::new_v4().to_string(), clinic_id: open.clinic_id.clone(), updated_at: now_utc() })
}
```
Registration inserts two rows: `case_files.id` needs its own UUID (second `new_row_meta()` or `Uuid::new_v4()`).

**Transaction** (`service.rs`, password login):
```rust
let mut db = self.db();
let tx = db.transaction()?;
write_user(&tx, &login.user, &password_hash)?;
meta_delete(&tx, meta_key::PASSWORD_INVALIDATED)?;
tx.commit()?;
```

**Returned structs** (`service.rs` SetupStarted). `model::Patient` is the sync shape (snake_case, no `opened_date` or duplicate flag), so define a separate UI struct:
```rust
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SetupStarted { pub clinic_id: String, pub recovery_code: String }
```

**Dates:** `time::ist_today()` for `age_recorded_on` and `opened_date`; `now_utc()` for `updated_at`.

**Schema** (`migrations/0001_initial.sql`): `patients(id, clinic_id, updated_at, deleted_at, trash_group_id, sync_status DEFAULT 'pending', patient_code, full_name NOT NULL, phone, age, age_recorded_on, gender NOT NULL, address)`; `case_files(..., patient_id UNIQUE, opened_date)`.

**Sync interplay** (`sync.rs` lines 71-87): the upsert sets `sync_status = 'synced'`. Edits must set `'pending'` and a new `updated_at` explicitly.

**SQL for numbering, shared SELECT, matching keys, code parsing:** RESEARCH.md Patterns 1-4 (no codebase analog).

**Tests.** `patients.rs` is not under `auth`, so it cannot see the helpers in `auth/service_tests.rs`. Copy them (lines 124-171), or make them shared. The `Fake` server (lines 24-123) is needed to open a session:
```rust
struct Folder(PathBuf);   // temp dir, removed on Drop; declare first

fn set_up() -> (Folder, Arc<Fake>, ClinicCore, String) {
    let (folder, server) = (Folder::new(), Fake::new());
    let core = start(&folder, &server);
    let started = core.begin_setup("vasna", PASSWORD, &|_| {}).unwrap();
    core.finish_setup().unwrap();
    (folder, server, core, started.recovery_code)
}
fn code<T>(result: Result<T, CoreError>) -> &'static str { result.err().expect("an error").code() }
```
Locked-app refusal: drop the core, `start` again, expect `"internal"` (lines 329-331). Test names are sentences. Small pure tests use `#[cfg(test)] mod tests` with a table loop (`time.rs`, `rejects_text_that_is_not_a_date`).

### `src-tauri/src/commands.rs` + `lib.rs` (controller, request-response)

```rust
#[tauri::command]
pub async fn login_with_recovery_code(
    code: String,
    state: State<'_, AppState>,
) -> Result<SessionState, CommandError> {
    blocking(core(&state)?, move |core| core.login_with_recovery_code(&code)).await
}
```
`CommandError` already converts from `CoreError`. The file header says log nothing. Register each command in `lib.rs` `tauri::generate_handler![ commands::get_session, ... ]`.

### Adapters

`DataAdapter.ts`: add methods to `interface DataAdapter`; `AdapterError(code, count?)` with codes listed in `ADAPTER_ERROR_CODES`.

`desktop.ts`, one line per command:
```ts
loginWithRecoveryCode = (code: string) => call<SessionState>('login_with_recovery_code', { code })
resetPc = (secret: string, confirmation: string) => call<SessionState>('reset_pc', { secret, confirmation })
```
`call` maps any unknown Rust code to `internal`.

`memory.ts`, each method starts with `this.check(...)` so tests can inject errors through `errors`:
```ts
async loginWithPassword(password: string) {
  this.check('loginWithPassword')
  if (password !== this.data.password) throw new AdapterError('wrong_password')
  return this.unlock(null)
}
```
Do not require the adapter's own session in patient methods (`App.test.ts` fakes unlocked via `getSession`). No spelling rules here.

`desktop.test.ts` extends the `'each method calls its command with camelCase arguments'` table:
```ts
mockIPC((cmd, args) => { calls.push([cmd, { ...(args as object) }]); return null })
await adapter.loginWithPassword('pw')
expect(calls).toEqual([['login_with_password', { password: 'pw' }]])
```

### `src/router.ts`, `src/App.vue`

```ts
routes: [ ..., { path: '/home', name: 'home', component: HomeView }, ... ]   // createMemoryHistory
```
`App.vue`, to be widened per RESEARCH.md Pattern 5:
```ts
const screen = computed(() => session.value && SCREENS[session.value.kind])
watch(screen, (name) => name && router.replace({ name }))   // keep as is
```
```html
<RouterView v-if="screen && route.name === screen" />
```

### `src/views/HomeView.vue`, `CaseFileView.vue`

Page shell (HomeView):
```ts
const { session } = useSession()
const home = computed(() => (session.value?.kind === 'unlocked' ? session.value : null))
const heading = ref<HTMLElement>()
onMounted(() => heading.value?.focus())
```
```html
<template v-if="home">
  <AppHeader :clinic-id="home.clinicId" />
  <NoticeBanner v-if="home.notice">...</NoticeBanner>   <!-- Home only -->
  <main>
    <h1 ref="heading" tabindex="-1">...</h1>
    <EmptyState heading="..." :body="`...`" />
  </main>
</template>
```
```css
main { max-width: var(--content-max-width); margin: 0 auto; padding: var(--space-xl) var(--space-lg); }
```
HomeView's `today`/`refresh`/`visibilitychange`/`msUntilIstMidnight` code goes with the old heading (keep the function in `ist-date.ts`). Check UI-SPEC for whether the date stays.

### `src/views/PatientFormView.vue`

Analog `SetupView.vue`: `signIn()` for busy flag, field errors, adapter call and error.
```ts
async function signIn() {
  if (busy.value) return
  const username = unitId.value.trim()
  unitIdError.value = username ? '' : EMPTY_UNIT_ID
  error.value = ''
  if (!username || !password.value) return
  busy.value = true                       // before the first await
  try { await adapter.beginSetup(...) }
  catch (e) {
    error.value = errorMessage(e)
    busy.value = false
    await nextTick()                      // focus only once enabled again
    passwordField.value?.focus()
  }
}
```
```html
<form novalidate @submit.prevent="signIn">
  <TextField v-model="unitId" label="Unit ID" :error="unitIdError" :disabled="busy" autofocus autocomplete="off" />
  <p v-if="error" class="error" role="alert">{{ error }}</p>
  <AppButton type="submit" :disabled="busy">...</AppButton>
</form>
```
Field messages are exported constants in `messages.ts` (`EMPTY_UNIT_ID`).

**Discard dialog** (analog `ResetDialog.vue`):
```html
<AppDialog title="Reset this PC?" @close="close">
  <p>...</p>
  <div class="actions">   <!-- flex; justify-content: flex-end; gap: var(--space-sm) -->
    <AppButton variant="secondary" @click="close">Keep this PC</AppButton>   <!-- safe choice first -->
    <AppButton variant="destructive" @click="reset">Reset this PC</AppButton>
  </div>
</AppDialog>
```
`AppDialog` focuses the first focusable control, emits `close` on Esc and restores focus to the opener.

### `TextField.vue` multiline, `base.css`

Current control: `<input v-bind="$attrs" :id="id" ref="input" v-model="model" :disabled="disabled" :aria-invalid="error ? 'true' : undefined" :aria-describedby="describedBy" />`. Add a `v-else` textarea with the same attributes, share the `input` ref type, and extend the scoped `input` styles (fixed `height: var(--control-height)` must not apply to textarea). `base.css`: add `textarea` to `button, input { font: inherit; color: inherit; }`.

### `src/patient.ts`, `ist-date.ts`, restore state

`ist-date.ts`: small exported pure functions with a one-line doc comment; `IST_OFFSET_MS` is already there.

Module state (`session.ts`):
```ts
const session = shallowRef<SessionState | null>(null)
export function useSession() { return { session: readonly(session), setSession: (s) => { session.value = s } } }
```

### Screen tests

From `SetupView.test.ts`:
```ts
const mounted: { unmount(): void }[] = []
beforeEach(() => setSession({ kind: 'setup_required' }))
afterEach(() => { mounted.splice(0).forEach((w) => w.unmount()); vi.useRealTimers(); vi.restoreAllMocks() })

const view = mount(SetupView, { attachTo: document.body, global: { provide: { [adapterKey as symbol]: adapter } } })
```
Views that use the router: add `plugins: [createAppRouter()]` as in `App.test.ts` `start()`. Use `vi.spyOn(adapter, ...)`, `flushPromises`, `new MemoryAdapter({ errors: {...} })`; fake timers as in `App.test.ts` `atTime()`. Stub `IntersectionObserver`, `ResizeObserver`, `scrollIntoView`, `scrollTo`.

### Existing assertions that will break

- `src/App.test.ts`: `"Today's visits"` in the `test.each` and pushed-session test; the three Home tests (date, midnight, visibility), including zero controls on Home.
- `scripts/app-smoke.mjs` lines 141 and 169: `waitFor(ws, 'Vasna Unit', 'No visits today')`. Add the register step with the `type` (lines 106-110) and `press` (lines 112-113) helpers, and read `clinic.db` as at lines 171-175 (`new DatabaseSync(..., { readOnly: true })`).

## Shared Patterns

- **Auth:** every patient core method requires an open session; unit comes from the session, never arguments.
- **Errors:** Rust `CoreError` (`thiserror`, stable `code()`, messages never contain patient fields) -> `CommandError { code }` -> `AdapterError` -> `errorMessage(e)`. `MESSAGES` is a `Record<AdapterErrorCode, string>`, so a new code without copy fails the type check.
- **Vue never calls `invoke`:** `useAdapter()` only; `desktop.ts` is the only Tauri importer.
- **Styling:** scoped CSS with `tokens.css` variables; reuse `AppButton` variants (`primary`, `secondary`, `destructive`, `link`).
- **Errors on screen:** `<p class="error" role="alert">` with `color: var(--color-destructive)`.
- **SQL:** bound parameters only.

## No Analog Found

| File | Reason | Use instead |
|---|---|---|
| `src/components/PatientTable.vue` | No table in the app | UI-SPEC (real `<table>`) |

Also no analog for: name matching, code numbering and parsing, infinite scroll, debounce, `onBeforeRouteLeave`, sticky bar. Use RESEARCH.md Patterns 1-7.

## Gaps for the Planner

- `CoreError` has no variant for invalid patient input or a missing patient, and RESEARCH.md names none. Decide: reuse `Internal` (the UI already validates) or add codes in `error.rs`, `ADAPTER_ERROR_CODES` and `MESSAGES` together.

## Metadata

**Scope:** `crates/core`, `src-tauri/src`, `src`, `scripts` (tracked files)
**Date:** 2026-12-28
