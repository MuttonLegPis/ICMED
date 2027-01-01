---
last_mapped_commit: 5276ddb3812a606782b4d314853015d66ec4b809
last_mapped_at: 2027-01-01
---
# Coding Conventions

**Analysis Date:** 2027-01-01

## Naming Patterns

**Files:**
- Vue single-file components are PascalCase and live in `src/components/` or `src/views/`: `src/components/PatientTable.vue`, `src/views/SettingsView.vue`. Views end in `View.vue`.
- Plain TypeScript modules are kebab-case or lowercase: `src/ist-date.ts`, `src/before-close.ts`, `src/home-state.ts`, `src/adapters/desktop.ts`.
- Test files sit next to the code they cover and use the `.test.ts` suffix: `src/components/SearchDialog.test.ts`, `src/ist-date.test.ts`. Node script tests use `.test.mjs`: `scripts/smoke.test.mjs`.
- Rust modules are snake_case: `crates/core/src/patients.rs`, `crates/core/src/auth/service.rs`, `crates/core/src/sync_tests.rs`.
- Worker sources are lowercase: `worker/src/auth.ts`, `worker/src/sync.ts`.

**Functions:**
- TypeScript: camelCase. Exported helpers are named verbs or noun-verb pairs: `formatIstDate`, `istToday`, `msUntilIstMidnight` in `src/ist-date.ts`.
- Rust: snake_case. Methods that return a stable wire string use the name `code()`: `CoreError::code` in `crates/core/src/error.rs`.
- Tauri commands are snake_case in Rust (`get_session`, `begin_setup` in `src-tauri/src/commands.rs`) and camelCase on the TypeScript side (`getSession`, `beginSetup` in `src/adapters/desktop.ts`). Arguments cross the boundary in camelCase (`src/adapters/desktop.test.ts` asserts this).

**Variables:**
- TypeScript: camelCase. Module constants are UPPER_SNAKE_CASE: `ADAPTER_ERROR_CODES` and `DAY_MS` in `src/adapters/DataAdapter.ts` and `src/ist-date.ts`, `SETTINGS_NOT_LOADED` in `src/messages`. Top-level `Record` lookup tables are also UPPER_SNAKE_CASE: `COLUMNS` in `src/components/PatientTable.vue`.
- Rust: snake_case for fields and locals. Serde maps them to camelCase on the wire with `#[serde(rename_all = "camelCase")]`, as in `crates/core/src/patients.rs`.

**Types:**
- TypeScript interfaces and type aliases are PascalCase: `Patient`, `PatientInput`, `CaseFileRow` in `src/adapters/DataAdapter.ts`. Union types of literal strings use `as const` arrays plus a derived type: `ADAPTER_ERROR_CODES` and `AdapterErrorCode`.
- Rust structs and enums are PascalCase: `PatientRecord`, `CaseFileSort`, `CoreError` in `crates/core/src/`.
- Prefer `type` imports for types: `import type { ... }` or inline `type` modifiers, enforced by `verbatimModuleSyntax` in `tsconfig.json`.

## Code Style

**Formatting:**
- No Prettier, Biome, or EditorConfig file is present. Match the surrounding code.
- TypeScript and Vue: no semicolons, single quotes, two-space indent, trailing commas in multi-line literals. Seen in `src/components/PatientTable.vue`, `src/ist-date.ts`, and `src/views/SettingsView.vue`.
- Rust: rustfmt defaults with four-space indent. `edition = "2024"` and `rust-version = "1.89"` in `crates/core/Cargo.toml` and `src-tauri/Cargo.toml`. Long `use` groups are wrapped by rustfmt.
- Lines run long in some places (up to about 120 characters in Vue templates and `worker/test/helpers.ts`). Do not wrap just to hit a column count.

**TypeScript config (`tsconfig.json`):**
- `"strict": true`, `"noEmit": true`, `"isolatedModules": true`, `"verbatimModuleSyntax": true`, `"moduleResolution": "bundler"`, target `ES2022`.
- Type checking runs through `vue-tsc --noEmit` (script `typecheck` in `package.json`).

**Linting:**
- No ESLint or Biome config is present. Static checking is `vue-tsc` for TypeScript and `cargo clippy --workspace -- -D warnings` for Rust (the `verify` script in `package.json`).
- New Rust code must pass clippy with warnings denied.

## Import Organization

**Order (observed in `src/views/SettingsView.vue` and `src/components/PatientTable.vue`):**
1. Vue and third-party packages: `vue`, `vue-router`, `@tauri-apps/api/...`
2. Project modules that use aliases or relative paths to `../adapters/`, `../components/`, `../ist-date`
3. Project types, with `import type` on a separate line or inline `type` modifiers

**Path Aliases:**
- None. `tsconfig.json` defines no `paths`. Use relative imports.

**Rust:**
- Group `std` first, then external crates, then `crate::` items, separated by blank lines. See `crates/core/src/patients.rs` and `src-tauri/src/commands.rs`.
- Use nested braces for several items from one path: `use rusqlite::{Connection, OptionalExtension, Params, Row, params};`.
- Re-export the public API from `crates/core/src/lib.rs` so that `src-tauri` imports `icmed_core::{ClinicCore, CoreError, ...}`.

## Error Handling

**Core (Rust):**
- All domain errors are variants of `CoreError` in `crates/core/src/error.rs`, derived with `thiserror`. Each variant has a short user-facing `#[error("...")]` message.
- Messages must never include secrets or patient fields. This rule is stated on the enum itself.
- `CoreError::code()` returns a stable snake_case string that the UI matches on (for example `"in_trash"`, `"wrong_password"`). Add a new variant, its message, and its `code()` arm together.
- Use `#[from]` for wrapped library errors (`rusqlite::Error`, `rusqlite_migration::Error`) and `#[source]` to keep the underlying `io::Error` on `DataFolder`.
- Blocking core calls run through `blocking()` in `src-tauri/src/commands.rs`, which maps `CoreError` into `CommandError { code, count }` so the page never sees a raw message.
- Tauri commands return `Result<T, CommandError>`. Do not return `String` errors.
- Never log in command handlers: `src-tauri/src/commands.rs` begins with a note that arguments are passwords and codes.

**Secrets (Rust):**
- Wrap passwords and tokens in `Secret` (`crates/core/src/server.rs`). Its `Debug` impl prints `Secret(..)`. Read the value only through `expose()`.
- Structs that hold patient details omit `Debug`. See the doc comment on `PatientInput` in `crates/core/src/patients.rs`.

**Frontend (TypeScript):**
- The adapter layer wraps every failure in `AdapterError` (`src/adapters/DataAdapter.ts`). It carries a `code` from `ADAPTER_ERROR_CODES` and an optional `count`.
- Pages catch and show a fixed message from `src/messages`, not the raw error. Example pattern from `src/views/SettingsView.vue`:
  ```ts
  try {
    const header = await adapter.getClinicHeader()
    if (!shown) return
    Object.assign(form, header)
    loaded.value = true
  } catch {
    failed.value = true
  }
  ```
- Check `shown` after every `await` in pages that can be left while a call is pending.

**Worker (TypeScript):**
- Errors from `worker/src/` map to HTTP responses in `worker/src/index.ts`. Do not echo internal messages to clients.

## Logging

**Framework:** None in the app. No logger library is present.

**Patterns:**
- Rust core and commands must not log arguments. Log nothing that carries passwords, codes, or patient fields.
- The frontend does not use `console.*` in shipped code paths. Tests do not assert on logs.

## Comments

**When to Comment:**
- Comment the *why*: a reason a choice looks odd, or a constraint. Examples: `src/ist-date.ts` explains that the date is built from parts "because the locale's punctuation varies". `src/components/PatientTable.vue` explains that the click is on the row only.
- Short single-line `//` comments above declarations are the norm. Multi-line `//` blocks are used for rationale (`crates/core/src/server.rs`, `CHECK_URL`).
- Avoid restating what the code says.

**Doc comments:**
- TypeScript uses `/** ... */` on exported helpers and on exported types' members, often one line: `/** "27 Dec 2026". From en-US parts, because en-GB writes "Sept". */` in `src/ist-date.ts`.
- Rust uses `///` on public items and fields, and `//!` at the top of each module to state its purpose: `//! Patients and their case files. The unit and the code are decided here, never by the page.` in `crates/core/src/patients.rs`.
- Comments describe current behavior. Do not write history.

## Function Design

**Size:** Keep functions small. Vue components split logic into composables or helpers such as `src/shortcuts.ts` and `src/session.ts`. Rust core functions live in one module per domain (`patients.rs`, `visits.rs`, `trash.rs`, `sync.rs`).

**Parameters:**
- Group form input in a named struct or interface (`PatientInput`, `VisitInput`) instead of many positional arguments.
- Use `Option<T>` in Rust and `T | null` in TypeScript for absent values. Empty strings mean "none" for text inputs: `phone: string // '' means none` in `src/adapters/DataAdapter.ts`.

**Return Values:**
- Rust returns `Result<T, CoreError>` from core functions. Return `Option` only for "may be missing" lookups.
- TypeScript adapter methods are `async` and return typed results or throw `AdapterError`.

## Module Design

**Exports:**
- Named exports only. No default exports for helpers. Vue components use `export default` implicitly through `<script setup>`.
- Vue components expose imperative methods with `defineExpose`, as `PatientTable.vue` does for `focus` and `row`.
- Props and emits are typed with generics: `defineProps<{...}>()` and `defineEmits<{ open: [patient: Patient] }>()`.

**Barrel Files:**
- `src/adapters/index.ts` is the single entry for the adapter layer. Import from `../adapters/DataAdapter` for types and `../adapters` for the factory, not from `desktop.ts` or `memory.ts` directly, except in tests.
- Rust re-exports through `crates/core/src/lib.rs`.

## Vue Component Pattern

- Use `<script setup lang="ts">` on every component.
- Order inside `<script setup>`: imports, module constants, props and emits, refs and reactive state, watchers, functions, `defineExpose`.
- Shared singletons are `ref`s at module scope in their own file (`saving` in `src/shortcuts.ts`, `session` from `src/session.ts`).
- Use `watch(..., { flush: 'sync' })` when the UI must update before the next keypress or a save overwrites it (see `src/views/SettingsView.vue`).
- Reusable form controls are in `src/components/`: `AppButton.vue`, `TextField.vue`, `PasswordField.vue`, `SegmentedControl.vue`. Prefer them over raw `<input>` or `<button>`.
- Dialogs: `AppDialog.vue` is the base. Specific dialogs such as `DeleteDialog.vue` and `DiscardDialog.vue` build on it.

## Rust Patterns

- Unit tests are inline `#[cfg(test)] mod tests` at the bottom of the module (`crates/core/src/patients.rs` line 771). Integration tests go in `crates/core/tests/` (`worker_integration.rs`).
- Shared test doubles live in `crates/core/src/auth/service_tests.rs` and are reached from other modules as `crate::auth::service::tests::{Fake, Folder, ...}`.
- Core functions take `&Connection` or `&ClinicCore`. Do not reach into globals.
- Avoid `unwrap()` and `expect()` in non-test code when a `CoreError` can express the failure. Test code uses `.unwrap()` freely.

## TypeScript Patterns

- Prefer `const` and immutable updates. Mutation of `reactive` state is normal inside components.
- Use `Object.fromEntries(parts.formatToParts(...))` for locale-independent formatting (`src/ist-date.ts`).
- Guard time-sensitive values with an explicit zone. India-date logic is `Asia/Kolkata` and `IST_OFFSET_MS` in `src/ist-date.ts`. Do not use the local zone for business dates.

---

*Convention analysis: 2027-01-01*
