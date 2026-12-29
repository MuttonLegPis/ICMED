# Phase 4: Cross-Unit Sync - Pattern Map

**Mapped:** 2026-12-30
**Files analyzed:** 22 source files and their tests
**Analogs found:** all but two behaviours (see "No Analog Found")

All analog paths are git-tracked source. Line numbers are as of commit 341f6d7.

## File Classification

New file names marked (suggested) are not fixed by CONTEXT, RESEARCH or UI-SPEC.

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `crates/core/src/server.rs` (`push`, `Refused`) | service | request-response | same file, `pull` | exact |
| `crates/core/src/sync.rs` (`sync_once`, `sync_status`) | service | batch | same file `apply_page`; `auth/service.rs` `download` | exact |
| `crates/core/src/model.rs` | model | transform | same file, `Change`/`PullPage` | exact |
| `crates/core/src/auth/service.rs` | service | request-response | same file, `obtain_token` | exact |
| `crates/core/src/visits.rs`, `patients.rs` | model | CRUD | same files, `SAVE` / `update_patient` | exact |
| `crates/core/src/auth/service_tests.rs` (fake `push`, two PCs) | test | request-response | same file, `Fake` | exact |
| `crates/core/tests/worker_integration.rs`, `scripts/core-integration.mjs` | test | request-response | same files | exact |
| `src-tauri/src/lib.rs` (sync thread) | config | event-driven | `commands.rs` `fetch_token` | role-match |
| `src-tauri/src/commands.rs` (`sync_now`, `get_sync_status`) | route | request-response | same file | exact |
| `src/adapters/DataAdapter.ts`, `desktop.ts`, `memory.ts` | service | request-response | same files | exact |
| `src/components/AppHeader.vue` | component | request-response (polling) | same file | partial (no polling exists) |
| `src/components/SyncStatus.vue` (suggested) | component | request-response | `AppHeader.vue`, `NoticeBanner.vue` | partial |
| `src/components/PasswordDialog.vue` (suggested) | component | request-response | `ResetDialog.vue`, `LoginView.vue` | exact |
| `src/components/VisitList.vue` | component | CRUD | same file, `load`/`close`/`edit` | exact |
| `src/views/HomeView.vue`, `CaseFileView.vue` | component | CRUD | same files | exact |
| `src/views/PatientFormView.vue` | component | CRUD | same file, `save` | exact |
| `src/App.vue` (close question) | component | event-driven | `VisitEditor.vue` `mayLeave` | role-match |
| `src/messages.ts` | utility | transform | same file | exact |
| `src/styles/tokens.css`, `base.css` | config | - | same files | exact |
| `docs/windows-checklist.md` | docs | - | same file | exact |

No change: `worker/**`, `crates/core/migrations/**`, `Cargo.toml` version.

## Pattern Assignments

### `crates/core/src/server.rs` (service, request-response)

**Analog:** `pull` (lines 120-132), `send` (135-146).

```rust
fn pull(&self, token: &str, since: i64) -> Result<PullPage, ServerError> {
    let request = self
        .client
        .get(format!("{}/sync/pull?since={since}", self.base_url))
        .bearer_auth(token)
        .timeout(PULL_TIMEOUT);
    let (status, body) = send(request)?;
    match status {
        200 => parse(&body),
        401 => Err(ServerError::Unauthorized),
        _ => Err(ServerError::Failed),
    }
}
```

`push` copies this with `.post(..).json(..)`. A 4xx counts only when the body is the Worker's own, as `login` does with `is_error` (lines 112-117, 152-154):

```rust
401 if is_error(&body, "invalid_credentials") => Err(ServerError::InvalidCredentials),
429 if is_error(&body, "locked") => Err(ServerError::LockedOut),
```

Refused bodies, from `worker/src/sync.ts` lines 27-45: `too_large` (413), `invalid_request` (400), `constraint_violation` (409).

Offline fix: the `transport` closure (lines 136-142) maps only timeout/connect to `Unreachable`; every `request.send()` error must.

A new `ServerError` variant needs an arm in `begin_setup`'s `map_err` (`auth/service.rs` ends ~line 232).

**Tests:** same file, `mod tests`: `stub` / `answer` (one-request TCP server) and `a_200_pull_parses_and_sends_the_cursor_and_token`.

---

### `crates/core/src/sync.rs` (service, batch)

**Apply server rows** (lines 10-66): `apply_page` opens a transaction, matches `Change`, calls `upsert`, sets the cursor. Rejected push rows go through the same `match`, but must not move `PULL_CURSOR` (line 63). Factor the match out of `apply_page`; do not write a second apply path.

**Upsert rule** (lines 71-91):

```rust
"INSERT INTO {table} ({}, sync_status) VALUES ({}, 'synced') \
 ON CONFLICT(id) DO UPDATE SET {}, sync_status = 'synced' \
 WHERE excluded.updated_at >= {table}.updated_at"
```

Table and column names are fixed literals; values are always bound. Never build SQL from a server-sent table name.

**Paging loop:** `auth/service.rs` lines 255-277. Factor it to take a start cursor and keep the raw `ServerError` (today it maps to `DownloadFailed`):

```rust
let page = self.server.pull(token, since).map_err(|_| CoreError::DownloadFailed)?;
apply_page(&mut self.db(), &page)?;
...
if !page.has_more { return Ok(()); }
// A cursor that does not move would loop for ever.
if page.cursor <= since { return Err(CoreError::DownloadFailed); }
since = page.cursor;
```

The stored cursor is `meta_get(&db, meta_key::PULL_CURSOR)`.

**Lock rule** (`auth/service.rs`, comment on `ClinicCore`): "Lock order: session, then db. Neither is held during a network call." `self.db()` is `pub(crate)`; `self.session()` is private to `service.rs`, so the token and password state need a `pub(crate)` accessor there.

**Pending count:** `count_pending` (`db.rs` line 56). Reuse, subtract refused rows.

**Mark accepted** (RESEARCH): `UPDATE {table} SET sync_status = 'synced' WHERE id = ?1 AND updated_at = ?2`, table taken from the batch sent.

**Tests:** same file, helpers `with_db`, `page`, `patient()`, `case_file()`, `visit()`, `stored`, `cursor`.

---

### `crates/core/src/model.rs` (model)

`Change` (the tagged enum, `#[serde(tag = "table", rename_all = "snake_case")]`) gets `#[serde(default, skip_serializing)] seq` on all three variants; the Worker's change object is strict. The push response struct follows `PullPage`: derive `Deserialize`, ignore unknown fields. Row structs already serialize exactly the synced columns (no `sync_status`).

---

### `crates/core/src/auth/service.rs` (token)

**Analog:** `obtain_token` (from line 373). Keep its generation check, which drops an answer belonging to an earlier session:

```rust
let answer = self.server.login(&account.username, password.expose());
let mut session = self.session();
if session.generation != generation {
    return TokenOutcome::NotApplicable;
}
```

Clearing the token on `Unauthorized` needs the same guard. Change `_ => TokenOutcome::RetryLater` to `RetryLater(ServerError)` (enum at line 46). Remove `#[allow(dead_code)]` on `Token.value`. D-02 needs no new method: `login_with_password` (line 314) already works while unlocked.

---

### `crates/core/src/visits.rs` and `patients.rs` (CRUD)

`visits.rs` `SAVE` (lines 59-69): replace `updated_at = excluded.updated_at` with

```sql
updated_at = max(excluded.updated_at,
    coalesce(strftime('%Y-%m-%dT%H:%M:%fZ', visits.updated_at, '+0.001 seconds'), ''))
```

`patients.rs` `update_patient` (lines 285-316): same expression on `?9`. For D-09 add the `IS NOT` comparisons to the `WHERE`; note line 312 turns `changed == 0` into `CoreError::Internal`, so "nothing changed" must be told apart from "not found". Compare `age`/`age_recorded_on` only when `keep_age` is false.

Both start with `self.new_row_meta()?` as the session check. Keep it.

**Tests:** `visits.rs` `mod tests`, helper `pc(unit)` (from line 159).

---

### `crates/core/src/auth/service_tests.rs` (fake server)

`Fake` (lines 24-54) has per-fault switches (`login_error`, `failing_pull`, `stuck_cursor`) and `hold: Mutex<Option<Arc<Barrier>>>`. Copy that for push hold and refusal:

```rust
let hold = self.hold.lock().unwrap().take();
if let Some(hold) = hold {
    hold.wait();
    hold.wait();
}
```

Reuse `Folder`, `start`, `code` (all `pub(crate)`, lines 126-158). `Fake` answers only username `vasna`; a `vadodara` PC is made by setting `clinic_id` (see `visits.rs` `pc`). `Fake::pull` returns three fixed rows and ignores writes, so the two-PC tests need it to keep pushed rows. `login`'s `server_time` is real time; `pull`'s is `"t"`, so skew parsing must tolerate that.

### `worker_integration.rs` / `core-integration.mjs`

The script starts a local Worker, seeds a login, pushes four rows (lines 47-50) and passes `ICMED_TEST_URL`, `ICMED_TEST_PASSWORD`, `ICMED_TEST_ROWS` to the ignored test (lines 53-56). Add a push and rejection round trip in the Rust test.

---

### `src-tauri/src/commands.rs` and `lib.rs`

**Command pattern** (`commands.rs`):

```rust
#[tauri::command]
pub async fn list_visits(
    patient_id: String,
    state: State<'_, AppState>,
) -> Result<Vec<VisitRecord>, CommandError> {
    blocking(core(&state)?, move |core| core.list_visits(&patient_id)).await
}
```

Register each in `generate_handler!` in `lib.rs`. This file logs nothing.

**Thread:** replaces `fetch_token` (`commands.rs` from line 211). Keep its event:

```rust
TokenOutcome::PasswordRejected => {
    let _ = app.emit("session-changed", core.session_state());
}
```

Spawn in `lib.rs` `setup`, only when `open_core` returns `Ok` (the `match` that builds `AppState`). Use `std::thread`, never the async runtime (the client is blocking). Wake it from `login_with_password`, `finish_setup` and `sync_now`; `finish_setup` currently calls no token fetch and is a one-line `blocking` call.

---

### Adapters

`DataAdapter.ts`: add the `SyncStatus` type beside the other interfaces and `getSyncStatus()` / `syncNow()` with a doc comment in the `DataAdapter` interface.

`desktop.ts`:

```ts
listVisits = (patientId: string) => call<Visit[]>('list_visits', { patientId })
```

`memory.ts`: each method starts with `this.check('name')` (which throws from `errors`, line ~239). Add a settable status field, like `emit(state)` (line 65) for session pushes.

Tests: `desktop.test.ts`, `adapters.test.ts`.

---

### `AppHeader.vue` and the status component

Current header: `<header><span class="unit">…</span></header>`, flex, `height: var(--header-height)`, scoped CSS using tokens only. UI-SPEC adds sticky `z-index: 2`, a right-hand group, and banners under it through `NoticeBanner` (`<NoticeBanner>text</NoticeBanner>`, already `role="status"`). The banners must be outside `<header>` or they stick with it.

`AppHeader` is used by `HomeView.vue` (line 119), `CaseFileView.vue` (47) and `PatientFormView.vue` (161), so one change covers all three screens.

Polling has no analog. Follow the unmount guard used in views (`let shown = true`, cleared in `onUnmounted`) and `clearInterval` there; on a failed read keep the last status.

The header must tolerate a missing adapter or the test at `shell-components.test.ts:15` must provide one. Its `header > *` selector expects the unit name first.

Sticky offsets: `CaseFileView.vue` `.patient-bar { top: 0 }` becomes `top: var(--header-height)`; `base.css` line 8 `scroll-padding-top: calc(var(--bar-height) + var(--toolbar-height))` adds `var(--header-height)`; check the sticky `.tools` `top` in `VisitEditor.vue`. New tokens `--color-status-ok: #15803D` and `--color-status-busy: #B45309` go beside `--color-destructive` in `tokens.css`.

---

### Password dialog (D-02)

**Analog:** `ResetDialog.vue` for the shell, `LoginView.vue` `submit` (line 31) for behaviour.

```ts
busy.value = true
try {
  setSession(await adapter.loginWithPassword(password.value))
} catch (e) {
  password.value = ''
  error.value = errorMessage(e)
  busy.value = false
  // The field takes focus only once it is enabled again.
  await nextTick()
  field.value?.focus()
}
```

Use `EMPTY_PASSWORD` from `messages.ts` and a `<form novalidate @submit.prevent>` (ResetDialog deliberately has no form; this dialog needs Enter to submit). UI-SPEC: any credential or password error code shows "Wrong password. Try again.", so `errorMessage` alone is not enough (`password_changed_offline`, `wrong_password_offline`, `invalid_credentials` have other texts).

---

### `VisitList.vue` (D-04, D-05)

**Read:** `load` (line 31) with the `shown` guard. A refresh needs its own function: `load` sets `failed` and expands the first card.

**Close** (line 71), where D-05 re-reads the closed visit:

```ts
if (!(await editor!.finish())) return false
if (id === unstored) visits.value = visits.value!.filter((v) => v.id !== id)
else expanded.value.add(id)
visits.value!.sort(newestVisitFirst)
writing.value = added.value = unstored = undefined
```

**Serialising actions:** wrap Refresh, New visit and Edit in `once(...)`, as `edit` (line 98) and `newVisit` (line 106) are. Re-read before `write(id)` so the editor mounts with fresh text (`VisitEditor` copies `props.visit` into `draft` once, at setup).

`VisitEditor.write()` saves only when the draft differs from `written`; leave it as is.

### `HomeView.vue`, `CaseFileView.vue`

Delete `NOTICES` (line 15) and the `NoticeBanner` (line 120); the header owns these now. Home's heading row for Refresh is the "Recent patients" `div`; `.title` (flex, space-between) is the layout to copy. Re-read with `listRecentPatients(0, patients.value.length)`, not `load()`, which appends.

Case file: the notice goes in `.column` before the "Edit patient" button; `.column > button { flex-shrink: 0 }` already protects buttons. `patient` is owned here and visits by `VisitList`, so the two need one shared notice (emit or `defineExpose`). The `h1` currently wraps (`overflow-wrap: anywhere`); UI-SPEC wants an ellipsis and `title`.

Failure block to copy (`VisitList.vue` template): `<p role="alert">` plus secondary `AppButton`.

### `PatientFormView.vue` (D-09)

`opened` (line 48) and the leave guard already compare the form:

```ts
const changed = Object.entries(opened).some(([key, value]) => form[key as keyof typeof opened] !== value)
```

In `save` (line 94), when editing and unchanged, set `done = true` and go to the case file without calling `updatePatient` (line 125).

---

### `App.vue` close question (D-08)

Current registration: `unlisten = await adapter.onCloseRequested(mayClose)`. `App.test.ts` asserts it is called with exactly `mayClose`, so either wrap inside `before-close.ts` or update that test.

**Analog** (`VisitEditor.vue` lines 164-183), one pending promise for repeated clicks on X:

```ts
const asking = ref<{ leave: string; answer: (leave: boolean) => void }>()
let pending: Promise<boolean> | undefined

async function mayLeave(leave: string) {
  if (session.value?.kind !== 'unlocked') return true
  if (!pending && (await flush())) return true
  return (pending ??= new Promise<boolean>((answer) => (asking.value = { leave, answer })))
}
```

Here the dialog opens before the send finishes, so create `pending` first and then send. Order: `await mayClose()` (editor flush), then the unsent check.

Stacked dialogs: `AppDialog.vue` adds one `document` keydown listener per instance, so with another dialog open, Escape and Tab reach both. UI-SPEC requires the close question on top; handle this in `AppDialog`.

## Shared Patterns

| Concern | Source | Apply to |
|---|---|---|
| Vue never calls `invoke`; `call<T>` maps errors to `AdapterError` | `src/adapters/desktop.ts` | all UI work |
| Server calls block, off UI and async threads | `commands.rs` `blocking` | commands, sync thread |
| No patient fields or secrets in errors or logs | `crates/core/src/error.rs` (header comment) | refused names go only into the status |
| Poisoned locks are recovered | `self.db()` in `auth/service.rs` | status and refused-set mutexes |
| Late answers ignored after unmount | `let shown = true` in `VisitList.vue`, `HomeView.vue` | polling, refresh |
| Focus never left on `body` | `retry` in `HomeView.vue`, `VisitList.vue` | Refresh, dialogs |
| Tokens only, no literals in CSS | `src/styles/tokens.css` | all components |
| UI copy constants | `src/messages.ts` | new messages |

## Existing Tests This Phase Breaks

- `src/App.test.ts:77` and `src/views/CaseFileView.test.ts:60`: assert `header` text equals `'Vasna Unit'`; status text and a button will be added (not listed in RESEARCH).
- `src/App.test.ts`: the two notice tests assert the old notice texts and a single `[role="status"]`.
- `src/views/HomeView.test.ts`: check for the same notice texts.
- `src/components/shell-components.test.ts:15`: mounts `AppHeader` with no adapter.
- `src/views/PatientFormView.test.ts:566`: expects `update` for an unchanged form.
- `crates/core/src/auth/service_tests.rs:517` onward: asserts `TokenOutcome::RetryLater`; `Fake` needs `push`.

## No Analog Found

| Behaviour | Reason | Use |
|---|---|---|
| Periodic wake-able thread (`recv_timeout`) | Only a retry-and-sleep loop exists | RESEARCH Pattern 1 |
| Status polling from the page | The UI only reads on mount or on events | RESEARCH Pattern 5, UI-SPEC screen 1 |

## Metadata

**Search scope:** `crates/core`, `src-tauri/src`, `src`, `scripts`, `worker/src`
**Pattern extraction date:** 2026-12-30
