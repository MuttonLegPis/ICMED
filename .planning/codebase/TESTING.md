---
last_mapped_commit: 5276ddb3812a606782b4d314853015d66ec4b809
last_mapped_at: 2027-01-01
---
# Testing Patterns

**Analysis Date:** 2027-01-01

## Test Framework

**Runners:**
- Vitest 5.1.2 for the frontend (`src/**/*.test.ts`). Config: `vitest.config.ts`, environment `jsdom`, setup file `src/test-setup.ts`.
- Vitest (via `@cloudflare/vitest-plugin`) for the Worker (`worker/test/*.test.ts`). Config: `worker/vitest.config.ts`, which runs inside Miniflare with D1 migrations from `worker/migrations/`.
- Node's built-in `node:test` runner for the operational scripts (`scripts/account.test.mjs`, `scripts/smoke.test.mjs`, `scripts/clinic-day.test.mjs`).
- Rust's built-in `#[test]` harness for `crates/core` and `src-tauri`.

**Assertion Libraries:**
- Vitest `expect` for TypeScript.
- `node:assert/strict` for the `.mjs` script tests (`scripts/smoke.test.mjs`).
- Rust `assert!`, `assert_eq!`, and `.unwrap()` for Rust.

**Test utilities:**
- `@vue/test-utils` 2.6.0: `mount`, `flushPromises`, `enableAutoUnmount`.
- `@tauri-apps/api/mocks`: `mockIPC`, `mockWindows`, `clearMocks` for testing the desktop adapter.
- `jsdom` 31.3.0 as the DOM.

**Run Commands:**
```bash
npm test                                   # Frontend unit tests (vitest run)
npm run build                              # Type check (vue-tsc --noEmit) and Vite build
node --test scripts/account.test.mjs scripts/smoke.test.mjs scripts/clinic-day.test.mjs
npm --prefix worker test                   # Worker tests (vitest in Miniflare)
npm --prefix worker run typecheck          # Worker type check
cargo test --workspace                     # Rust tests (core and src-tauri)
cargo clippy --workspace -- -D warnings    # Rust lint, warnings are errors
npm run verify:web                         # build + node tests + frontend tests + worker typecheck + worker tests
npm run verify                             # verify:web + cargo test + clippy
```
The full gate is `npm run verify` (script in `package.json`). Watch mode is the default for `vitest` when run without `run`. `npm test` uses `vitest run`, which is single-pass. No coverage script is defined.

## Test File Organization

**Location:**
- Frontend: co-located with source. `src/components/VisitEditor.test.ts` next to `src/components/VisitEditor.vue`. View tests are in `src/views/` (for example `src/views/HomeView.test.ts`). Adapter tests are in `src/adapters/`.
- Rust unit tests: inline `#[cfg(test)] mod tests` at the end of the module. Separate files exist for larger suites: `crates/core/src/auth/service_tests.rs`, `crates/core/src/sync_tests.rs`.
- Rust integration tests: `crates/core/tests/worker_integration.rs`.
- Worker: `worker/test/` with one file per subject (`app.test.ts`, `auth.test.ts`, `sync.test.ts`, `paging.test.ts`, `schema.test.ts`), plus shared helpers in `worker/test/helpers.ts` and `worker/test/apply-migrations.ts`.
- Scripts: `scripts/*.test.mjs` next to the script under test (`scripts/smoke.mjs` with `scripts/smoke.test.mjs`).

**Naming:**
- Frontend: `<Subject>.test.ts`. Shared cross-component tests use descriptive names: `form-components.test.ts`, `shell-components.test.ts`, `adapters.test.ts`.
- Rust: `service_tests.rs`, `sync_tests.rs` for external test modules; otherwise `mod tests`.
- Worker: `<subject>.test.ts`.

**Structure (frontend):**
```
src/
├── components/
│   ├── SearchDialog.vue
│   └── SearchDialog.test.ts
├── views/
│   ├── HomeView.vue
│   └── HomeView.test.ts
├── adapters/
│   ├── memory.ts           # In-memory adapter used by tests
│   ├── desktop.ts
│   ├── desktop.test.ts
│   └── adapters.test.ts
├── test-setup.ts           # jsdom stubs, loaded by vitest.config.ts
└── ist-date.test.ts
```

## Test Structure

**Frontend suite organization (`src/components/SearchDialog.test.ts`):**
```typescript
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, test, vi } from 'vitest'
import { AdapterError, adapterKey, type CaseFileRow, type SearchResults } from '../adapters/DataAdapter'
import { MemoryAdapter } from '../adapters/memory'
import SearchDialog from './SearchDialog.vue'

const NO_RESULT = 'No patient found. Check the spelling or the number.'

enableAutoUnmount(afterEach)
afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

const row = (id: string, fields: Partial<CaseFileRow> = {}): CaseFileRow => ({ /* full record */ ...fields })

function open(adapter = new MemoryAdapter()) {
  const view = mount(SearchDialog, {
    props: { clinicId: 'vasna' },
    attachTo: document.body,
    global: { provide: { [adapterKey as symbol]: adapter } },
  })
  // return a small handle: type(), key(), rows(), status(), opened()
}
```

**Patterns:**
- Tests are top-level `test(...)` calls. `describe` is used only where a group needs a shared name (`src/adapters/desktop.test.ts` uses `afterEach` at top level without `describe`). Vitest globals are not enabled; import `test`, `expect`, `vi` from `vitest`.
- Each test file declares its own fixture builders (`row`, `found`, `asha`) instead of a shared factory module.
- A local `open()` or `start()` helper mounts the component and returns a handle with typed actions (`type`, `key`, `rows`, `status`). Follow that shape for new component tests.
- Teardown: `enableAutoUnmount(afterEach)` from `@vue/test-utils`, `document.body.innerHTML = ''` when a test attaches to `document.body`, and `vi.restoreAllMocks()`.
- Setup: `src/test-setup.ts` stubs browser APIs jsdom lacks (`ResizeObserver`, `IntersectionObserver`, `scrollIntoView`, `execCommand`, `Selection.modify`). Add a stub there, not in each test.

**Rust test structure (`crates/core/src/patients.rs`):**
```rust
#[cfg(test)]
mod tests {
    use super::*;
    use crate::auth::service::tests::{Fake, Folder, PASSWORD, code, start};

    /// A PC set up for one unit, with none of the fake server's records.
    fn pc(unit: &'static str) -> (Folder, ClinicCore) { /* ... */ }

    fn sql(core: &ClinicCore, batch: &str) { core.db().execute_batch(batch).unwrap(); }

    fn text(core: &ClinicCore, query: &str) -> String { /* query_row(...).unwrap() */ }
}
```
- Helpers at the top of the module are named for the behavior they set up.
- `///` doc comments on helpers describe the state the test starts in.

## Mocking

**Frontend framework:** Vitest `vi` (`vi.fn`, `vi.spyOn`, `vi.restoreAllMocks`, `vi.useFakeTimers` where time matters).

**Preferred approach: use the in-memory adapter, not module mocks.**
- `MemoryAdapter` (`src/adapters/memory.ts`) implements the full `DataAdapter` interface. It is "for screen tests and the browser preview. Never part of a release build." Inject it with `global: { provide: { [adapterKey]: adapter } }`.
- Override one method to simulate a failure with `vi.spyOn`:
  ```typescript
  vi.spyOn(adapter, 'getSession').mockResolvedValue({ kind: 'unlocked', clinicId: 'vasna', notice: null })
  ```
- Or seed failures through the constructor: `new MemoryAdapter({ errors: { searchPatients: new AdapterError('server_unreachable') } })`. The `errors` option is typed as `Partial<Record<keyof DataAdapter, AdapterError>>`.

**Tauri IPC mocking (desktop adapter):**
```typescript
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks'

afterEach(() => {
  clearMocks()
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__')
})

mockIPC((cmd, args) => {
  calls.push([cmd, { ...(args as object) }])
  return null
})
```
- Channels are driven with a helper that calls `window.__TAURI_INTERNALS__.runCallback(channel.id, { index, message })`. See `send()` in `src/adapters/desktop.test.ts`.

**Worker:** Tests run inside Miniflare with real D1. Use `env` and `exports` from `cloudflare:workers`. Reset state in `beforeEach` with `resetDb()` and seed with `seedUser()`, `patient()`, `caseFile()`, `visit()` from `worker/test/helpers.ts`. Do not mock D1.

**Rust mocking:**
- No mocking crate is used. The fake server is a real struct: `Fake` in `crates/core/src/auth/service_tests.rs` holds `Mutex` and `AtomicBool` fields that tests flip to inject failures (`fail_logins`, `failing_pull`, `stuck_cursor`, `online`).
- Filesystem tests use a `Folder` helper that creates a temp directory.
- Concurrency tests use `Barrier` and `Arc` to hold a call open (`hold` field on `Fake`).

**What to Mock:**
- Network to the sync server: use `Fake` (Rust) or the in-memory adapter (TypeScript).
- Tauri IPC: `mockIPC` for desktop-adapter tests.
- Browser APIs jsdom lacks: add a stub in `src/test-setup.ts`.

**What NOT to Mock:**
- D1 in Worker tests. Miniflare's D1 is real.
- SQLite in Rust tests. Tests open a real `rusqlite` connection in a temp folder. `sql()` and `text()` query the live database.
- `Intl` and time zones. `src/ist-date.test.ts` checks exact IST output, so formatting tests need the real `Intl`.
- Domain logic inside components. Test real components with `MemoryAdapter`.

## Fixtures and Factories

**Frontend test data:**
- Inline builders per file, typed with the real interface:
  ```typescript
  const row = (id: string, fields: Partial<CaseFileRow> = {}): CaseFileRow => ({
    id, clinicId: 'vasna', patientCode: `VAS-000${id}`, fullName: `Patient ${id}`,
    gender: 'female', age: null, ageRecordedOn: null, phone: null, address: null,
    openedDate: null, duplicateCode: false, lastVisit: null, ...fields,
  })
  ```
- Each builder takes an `id` and a `Partial<T>` override. Keep this shape.
- Fixed dates in tests: use literal ISO strings such as `'2026-12-27T18:29:59Z'` so IST results are deterministic.

**Worker fixtures (`worker/test/helpers.ts`):**
- `seedUser(overrides)` inserts a user with known password hash and salt. The constants for the check password are defined there, and `scripts/account.mjs` and the Rust client share the same check value. Do not change them without updating those files.
- `patient()`, `caseFile()`, `visit()` return `{ table, row }` change records with a shared `rowBase()` (id, clinic_id, updated_at, deleted_at, trash_group_id).
- Use `crypto.randomUUID()` for ids.

**Rust fixtures:**
- `Fake::new()` returns `Arc<Fake>` with one account and three rows in two pages.
- `pc(unit)` in `patients.rs` creates a set-up PC and then clears the fake server's rows with SQL.
- `insert(core, id, patient_code, trashed)` writes a row "as another PC, or an earlier day, would have left it".

**Location:**
- Frontend: inline in each test file, or in `src/adapters/memory.ts`.
- Worker: `worker/test/helpers.ts`.
- Rust: in the test module, or `service_tests.rs`.

## Coverage

**Requirements:** None enforced. No coverage threshold is configured in `vitest.config.ts`, `worker/vitest.config.ts`, or `Cargo.toml`.

**View Coverage:**
```bash
npx vitest run --coverage          # requires @vitest/coverage-v8, not in devDependencies
cargo llvm-cov --workspace         # requires cargo-llvm-cov, not installed by the project
```
No coverage tool is installed. Add one only if the team asks for a number.

## Test Types

**Unit Tests (frontend):**
- Pure helpers: `src/ist-date.test.ts`, `src/rich-text.test.ts`, `src/patient.test.ts`, `src/shortcuts.test.ts`.
- Components in isolation with `mount`: `src/components/*.test.ts`.

**Integration Tests:**
- Views with router and the memory adapter: `src/App.test.ts`, `src/views/*.test.ts`. These mount `App.vue` with `createAppRouter` from `src/router`.
- Desktop adapter against IPC mocks: `src/adapters/desktop.test.ts`.
- Rust core against a real SQLite file and a `Fake` server: `crates/core/src/auth/service_tests.rs`, `crates/core/src/sync_tests.rs`, `crates/core/tests/worker_integration.rs`.
- Worker against Miniflare with D1: `worker/test/*.test.ts`.

**Script Tests:**
- `node:test` for `scripts/smoke.mjs` target checks, `scripts/account.mjs`, and `scripts/clinic-day.mjs`. Use `node:assert/strict`. These run as part of `verify:web`.

**E2E Tests:**
- Not used in the repository. `scripts/app-smoke.mjs` and `scripts/core-integration.mjs` exercise the built app and core, but they are manual or release-time scripts, not part of `verify`.

## Common Patterns

**Async Testing (Vue):**
```typescript
const field = view.get('input')
await field.setValue('vas 12')
await flushPromises()
expect(view.findAll('li').length).toBe(2)
```
- After any state change or awaited call, call `await flushPromises()` before asserting.
- Dispatch keyboard events as real `KeyboardEvent`s with `bubbles: true` (see `key()` in `src/components/SearchDialog.test.ts`).

**Async Testing (Rust):**
- Core code is synchronous (`rusqlite` and `reqwest::blocking`). Tests call functions directly and do not use `#[tokio::test]`.
- Concurrency uses `std::thread` with `Barrier` to make ordering deterministic.

**Error Testing (Vue):**
```typescript
const adapter = new MemoryAdapter({
  errors: { searchPatients: new AdapterError('server_unreachable') },
})
// assert on the visible message, not the thrown error
expect(view.get('[role="status"]').text()).toBe(FAILED)
```
- Assert on the user-facing text and the `role="status"` region. The text constants are defined at the top of each test file (`NO_RESULT`, `FAILED`).

**Error Testing (Rust):**
```rust
assert!(matches!(result, Err(CoreError::WrongPassword)));
```
- Match on `CoreError` variants, not on message strings.

**Error Testing (Worker):**
- Assert on HTTP status and on the error `code` in the JSON body. Helpers in `worker/test/helpers.ts` build authenticated requests with `token()`.

## Adding a New Test

1. Frontend component: create `<Name>.test.ts` next to the `.vue` file. Build a `MemoryAdapter`, `mount` with the `adapterKey` provide, and assert on visible text.
2. Frontend helper: create `<module>.test.ts` next to the `.ts` file and use literal inputs.
3. Rust core logic: add a `#[cfg(test)] mod tests` at the bottom of the module, or a `*_tests.rs` file for a large suite. Use `Folder`, `Fake`, and `start` from `crate::auth::service::tests`.
4. Worker endpoint: add to `worker/test/app.test.ts` or a subject file. Call `resetDb()` in `beforeEach`.
5. Node script: add `scripts/<name>.test.mjs` with `node:test` and register it in the `verify:web` script in `package.json`.

---

*Testing analysis: 2027-01-01*
