# Phase 2: Patients and Case Files - Research

**Researched:** 2026-12-28
**Domain:** Rust/SQLite patient operations behind Tauri commands, plus four Vue 3 screens
**Confidence:** HIGH (codebase facts), MEDIUM (name-matching rules)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Duplicate warning**
- **D-01:** Name matching ignores capitals, extra spaces and word order, allows a part-name ("Patel Ramesh" and "Ramesh Bhai Patel" match "Ramesh Patel"), and also catches similar spellings (Shah/Sha, Bhavna/Bhavana).
- **D-02:** Matches appear on the form while typing. The warning never blocks Save and there is no Save-time dialog.
- **D-03:** A mobile match lists every patient with that number, with name, age, gender and code. Registering another family member stays one click.
- **D-04:** Name matches start once a second word is typed. The 5 closest show, with a count of the rest.
- **D-05:** Choosing a match opens that case file and discards what was typed on the form.
- **D-06:** The warning is for new patients only, not on Edit.

**Patient list and flow**
- **D-07:** The basic list lives on the home screen, filling the empty Today's Visits area: New Patient, a lookup box and recent patients.
- **D-08:** The lookup box finds by code only. `VAS-12`, or `12` for the logged-in unit, finds `VAS-0012`. A full code of the other unit works too.
- **D-09:** The recent list shows patients registered at the logged-in unit only, newest first, with code, name, age and gender; more load on scroll.
- **D-10:** Saving a new patient opens their case file.

**Age and gender**
- **D-11:** Age reads as the typed age plus full years passed, marked `~` only once a year has passed (`40 yrs`, later `~42 yrs`).
- **D-12:** Age is in whole years only; a baby is entered as 0. No months field and no schema change.
- **D-13:** A patient with no age shows nothing in the bar and lists.
- **D-14:** Gender choices are Male, Female, Other, as three buttons.

**Patient codes**
- **D-15:** Codes have at least 4 digits, starting at `VAS-0001` / `VAD-0001`, and grow past 9999 (`VAS-10000`). This overrides `VAS-001` in the brief.
- **D-16:** A code is never editable, and a trashed patient's number is not reused. Gaps are fine.
- **D-17:** Setup tells the user to use each unit's login on one PC only. Nothing blocks a second PC.
- **D-18:** If two patients share a code, both still show and are flagged.

### Claude's Discretion
- How similar spellings are matched, and how matches are ranked.
- Whether a one-word name that equals an existing one-word name warns despite D-04 (suggested: yes).
- Mobile number normalization (spaces, `+91`, leading 0).
- Contents of the slim bar, layout of the full form, and where Back returns the list's scroll position.

### Deferred Ideas (OUT OF SCOPE)
- Import the current client data into the database later. No old patient numbers need to be kept, so imported patients get new codes in the same sequence. Not in any roadmap phase yet.
</user_constraints>

The approved `02-UI-SPEC.md` already settles most discretion items (mobile normalization, one-word match, bar contents, scroll restore, ranking order). Follow it. It is not repeated here.

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| REQ-patient-registration | Name, Age, Gender, Address, Mobile; only name and gender required; unit from login; one case file | One transaction inserting `patients` + `case_files`; `new_row_meta()`; Rust validation |
| REQ-duplicate-patient-warning | Warn on matching name or mobile, offer open or continue | Spelling-key matcher in Rust, mobile equality, debounced panel |
| REQ-patient-age | Age typed once, shown as approximate current age; `age_recorded_on` stored | TS `currentAge`; `keep_age` flag on edit |
| REQ-patient-codes | `VAS-0001` / `VAD-0001`, at least 4 digits; find by code | Max-suffix-plus-one query; `parse_code` |
| REQ-case-file-page | Full-screen page, Back to list, sticky bar with Edit | Three routes, `App.vue` route guard change, restore state |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- SemVer. The version is written only in `[workspace.package]` of the root `Cargo.toml`. Do not add `version` to `tauri.conf.json` or `package.json`. Do not bump it in this phase (only when releasing; `Cargo.lock` goes in the same commit).
- No `.claude/skills/` or `.agents/skills/` directory exists in the repo.

## Summary

Nothing new has to be installed and no migration is needed. `patients` and `case_files` already hold every column, the session already supplies the unit (`new_row_meta()`), and `apply_page` already brings other-PC rows in. The work is: one new Rust module (`crates/core/src/patients.rs`), six Tauri commands, six adapter methods, three routes and the screens in the UI-SPEC.

Put every rule that protects data in Rust: validation, mobile normalization, code assignment, matching, code parsing. Put display formatting (age, detail line, gender labels) in TypeScript. `MemoryAdapter` should not reimplement the matcher; it needs only same-mobile and same-words matching for screen tests.

The four places most likely to go wrong: `App.vue` currently renders only one route per session kind; jsdom lacks `IntersectionObserver` and `ResizeObserver`; existing tests and `scripts/app-smoke.mjs` assert the old Home text; and edit must not re-date the age.

**Primary recommendation:** Build vertically: core register/get with tests, then command + adapter + form + case file, then list and lookup, then matching, then edit.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Code assignment | Rust core | SQLite | Must be atomic; unit comes from the session, never the UI |
| Validation, mobile normalization | Rust core | Vue (inline messages) | Rust is the trust boundary; limits mirror the Worker |
| Duplicate matching | Rust core | Vue (debounce, stale answers) | Avoids shipping every patient to the webview |
| Code lookup parsing | Rust core | Vue (messages) | One place that knows prefixes and padding |
| Current age, labels | Vue / TS | - | Display only |
| Routing, discard guard, scroll restore | Vue | - | UI state |

## Standard Stack

No new packages (the UI-SPEC says "No new npm packages"; no new crates are needed either).

| Already installed | Version | Use |
|---|---|---|
| vue | 3.5.48 | Screens [VERIFIED: package.json] |
| vue-router | 5.7.7 | `onBeforeRouteLeave` for the discard dialog; export present in `dist/vue-router.d.ts` |
| rusqlite | 0.43 (bundled) | Queries [VERIFIED: crates/core/Cargo.toml] |
| vitest / @vue/test-utils | 5.1.2 / 2.6.0 | Screen tests |

Not recommended: `strsim` or any edit-distance crate. Distance 1 also matches Ramesh/Rajesh and Mehta/Mehra, which would make the warning noisy. A small transliteration key (below) covers D-01 without it.

## Package Legitimacy Audit

Not applicable: this phase installs no external packages.

## Architecture Patterns

### Data flow

```
New patient form --(submit)--> adapter.registerPatient --> command --> core::register
      |                                                               validate, normalize
      |                                                               tx { next code, INSERT patient, INSERT case_file }
      |                                                               --> id --> router.replace(/patients/:id)
      +--(250 ms after typing)--> adapter.findPatientMatches --> scan non-deleted patients --> panel

Home --> listRecentPatients(offset, limit)     --> table --> click --> /patients/:id
     --> findPatientByCode(text) --> parse --> 0: error | 1: open | 2+: table
Case file --> getPatient(id) --> bar + address + "Registered at" + empty visits
```

### Project structure

```
crates/core/src/patients.rs      validation, numbering, queries, matching, tests
src-tauri/src/commands.rs        + 6 commands (register in lib.rs generate_handler!)
src/adapters/{DataAdapter,desktop,memory}.ts
src/patient.ts                   currentAge, age text, detail line, gender labels
src/views/{HomeView,PatientFormView,CaseFileView}.vue
src/components/PatientTable.vue  + small pieces (code with duplicate tag, gender buttons, match panel)
```

### Wiring facts

- `ClinicCore::db()` is private to `auth::service` [VERIFIED: crates/core/src/auth/service.rs:181: `fn db(&self) -> MutexGuard<'_, Connection> {`]. Make it `pub(crate)` so `patients.rs` can have its own `impl ClinicCore`.
- `new_row_meta()` returns the id, unit and time, and errors when no session is open [VERIFIED: crates/core/src/auth/service.rs:487-494: `pub fn new_row_meta(&self) -> Result<RowMeta, CoreError> {` ... `let open = session.open.as_ref().ok_or(CoreError::Internal)?;`]. Call it (or an equivalent unit getter) in **every** patient method, reads included, so a locked app answers nothing. Call it before taking the db lock (lock order is session, then db).
- Commands follow the existing `blocking(core(&state)?, move |core| ...)` helper. Tauri maps camelCase JS argument names to snake_case Rust; returned structs need `#[serde(rename_all = "camelCase")]`.
- Unit values: `CHECK (clinic_id IN ('vasna', 'vadodara'))` [VERIFIED: crates/core/migrations/0001_initial.sql:11]. Prefix map `vasna` to `VAS`, `vadodara` to `VAD`.
- Gender column is free text, `gender TEXT NOT NULL` [VERIFIED: migrations/0001_initial.sql:21]. Store lowercase `male` / `female` / `other`; label in TS.
- Sync limits [VERIFIED: worker/src/schema.ts:30-36]: `patient_code: short.nullable()`, `full_name: text(200)`, `phone: short.nullable()`, `gender: short`, `address: text(1000).nullable()`, with `const short = text(64)`. `age_recorded_on: date.nullable()` (`YYYY-MM-DD`), `updated_at` with millisecond precision (`now_utc()` already does this).
- New rows: leave `sync_status` to its default `'pending'`. Edit must set `sync_status = 'pending'` and a new `updated_at` explicitly.
- `case_files.clinic_id` = the registering unit; `opened_date` = `time::ist_today()`.

### Pattern 1: Code assignment

```rust
// Counts trashed patients too, so a number is never reused (D-16).
let last: i64 = tx.query_row(
    "SELECT coalesce(max(CAST(substr(patient_code, 5) AS INTEGER)), 0) \
     FROM patients WHERE patient_code GLOB ?1",
    [format!("{prefix}-[0-9]*")],
    |r| r.get(0),
)?;
let code = format!("{prefix}-{:04}", last + 1); // {:04} is a minimum width, so 10000 works
```

Run it inside the same transaction as both inserts. One connection behind a mutex plus the single-instance plugin serializes registrations. Filter by code prefix, not `clinic_id`.

### Pattern 2: One shared patient SELECT

```sql
SELECT p.id, p.clinic_id, p.patient_code, p.full_name, p.gender, p.age, p.age_recorded_on,
       p.phone, p.address, c.opened_date,
       EXISTS (SELECT 1 FROM patients o WHERE o.patient_code = p.patient_code
               AND o.id <> p.id AND o.deleted_at IS NULL) AS duplicate_code
FROM patients p LEFT JOIN case_files c ON c.patient_id = p.id
WHERE p.deleted_at IS NULL
```

`LEFT JOIN` because a pulled patient can arrive before its case file (no foreign keys, by design). Recent list: add `AND p.clinic_id = ?1 ORDER BY CAST(substr(p.patient_code, 5) AS INTEGER) DESC, p.id LIMIT ?2 OFFSET ?3`. Offset paging is stable here: only this PC adds rows for its unit, and never while Home is showing.

### Pattern 3: Name matching (discretion)

Word key, applied to typed and stored words alike:

1. lowercase
2. strip a joined `bhai` / `ben` suffix if at least 3 letters remain (Rameshbhai = Ramesh)
3. `w`->`v`, `ee`->`i`, `oo`->`u`, `ou`->`au`
4. after the first letter: drop `h`, `y`->`i`
5. collapse repeated letters
6. drop `a` from inside the word (not first, not last)

A prototype of steps 1-6 without `ou`->`au` was run this session: equal keys for Shah/Sha, Bhavna/Bhavana, Rameshbhai/Ramesh, Meena/Mina, Joshi/Joshy, Trivedi/Trivedy, Aswin/Ashvin, Kailashben/Kailash; different keys for Ramesh/Rajesh, Ramesh/Rakesh, Shah/Soni, Patel/Parmar, Mehta/Mehra, Amit/Mit, Jay/Jaya, Nita/Nitin. Put these pairs in a Rust table test.

Split names on whitespace and ASCII punctuation (not on "non-alphanumeric", which would cut Gujarati words at the virama).

| Tier | Rule (compare as sorted word lists) |
|---|---|
| 0 | same words |
| 1 | the shorter list is contained in the longer, and has 2 or more words |
| 2 | tier 0 or 1 using keys instead of words |
| one word typed | only an exact equal one-word stored name (D-04) |

Sort by tier, then code number descending. Remove same-mobile patients first, take 5, return the remaining count. Scan only `id, full_name, patient_code`, then load full rows for the winners.

`// shortcut: scans every name per check; add a stored key column if it is slow past ~50k patients.`

Return shape: `{ sameMobile, similarName, moreSimilar }`.

### Pattern 4: Code lookup

```rust
fn parse_code(input: &str, unit_prefix: &str) -> Option<String> {
    let s = input.chars().filter(|c| !c.is_whitespace() && *c != '-').collect::<String>().to_ascii_uppercase();
    let (prefix, digits) = ["VAS", "VAD"].iter()
        .find_map(|p| s.strip_prefix(p).map(|d| (*p, d)))
        .unwrap_or((unit_prefix, &s));
    if digits.is_empty() || !digits.bytes().all(|b| b.is_ascii_digit()) { return None; }
    Some(format!("{prefix}-{:04}", digits.parse::<u32>().ok()?))
}
```

Return `{ code: string | null, patients: [] }`: `null` means "not a code"; a code with an empty list means "no patient has the code {code}".

### Pattern 5: Session-to-route guard

`App.vue` shows a view only when `route.name === screen` [VERIFIED: src/App.vue:11 `unlocked: 'home',` and template `<RouterView v-if="screen && route.name === screen" />`].

```ts
const UNLOCKED_ROUTES = ['home', 'patient-new', 'patient', 'patient-edit']
const shown = computed(() => screen.value &&
  (screen.value === 'home' ? UNLOCKED_ROUTES.includes(route.name as string) : route.name === screen.value))
```

Keep the existing `watch(screen, ...)`: it fires only when the session kind changes, so a notice change does not throw the doctor off a form.

### Pattern 6: Discard guard

`onBeforeRouteLeave` returns `true` when clean, saved, opening a match (D-05), or the session is no longer unlocked; otherwise it opens `AppDialog` and returns a `Promise<boolean>` resolved by the two buttons. Put "Keep editing" first in the DOM: `AppDialog` focuses the first control, and its `close` event (Esc) means keep editing. All Back links `router.push` an explicit target; do not use `router.back()` (memory history).

### Pattern 7: Restore Home

Keep a tiny module-level record like `session.ts`: `{ count, scrollY, focusId }`, set when a row is opened, consumed on the next Home mount, cleared after registering. On return, reload `listRecentPatients(0, count)` (fresh, so edits show), `await nextTick()`, then `scrollTo` and focus. No patient data is cached, and `KeepAlive` is not needed. Tests must reset this module state.

### Pattern 8: Edit and age

Prefill Age with the current age. Send `keepAge: true` when the field text is unchanged; Rust then leaves `age` and `age_recorded_on` out of the `UPDATE` and skips age validation. Otherwise store the value with `ist_today()`, or `NULL` for both. Never update `patient_code` or `clinic_id`, and do not stamp the row with the session's unit.

```ts
// src/patient.ts
export function currentAge(age: number | null, recordedOn: string | null, today: string) {
  if (age === null) return null
  let passed = 0
  if (recordedOn) {
    passed = Number(today.slice(0, 4)) - Number(recordedOn.slice(0, 4))
    if (today.slice(5) < recordedOn.slice(5)) passed--
    passed = Math.max(passed, 0) // a PC clock set back
  }
  return { years: age + passed, approx: passed > 0 }
}
```

`today` is `new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10)` (add to `ist-date.ts`, which already has `IST_OFFSET_MS`). `formatIstDate(new Date(openedDate))` shows the right day, since UTC midnight is 05:30 IST.

### Anti-Patterns to Avoid
- Computing the next code with `count(*)`, or excluding deleted rows.
- Ordering by `patient_code` as text, or by `updated_at`.
- A UNIQUE index on `patient_code` (breaks sync; D-18 handles duplicates on screen).
- Duplicating the spelling rules in `MemoryAdapter`.
- `v-html` for address; use interpolation with `white-space: pre-wrap`.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead |
|---------|-------------|-------------|
| Modal and focus trap | New dialog | `AppDialog` |
| Infinite scroll | Scroll listeners and offsets | `IntersectionObserver` |
| Radio keyboard behaviour | Custom button group with key handlers | Native radios styled as buttons |
| Sticky bar | JS positioning | `position: sticky` |
| IDs, timestamps | New helpers | `new_row_meta()`, `time::ist_today()` |

## Runtime State Inventory

Omitted: not a rename or migration phase.

## Common Pitfalls

1. **Length limits counted differently.** Worker (JS) and `maxlength` count UTF-16 units. In Rust use `s.encode_utf16().count()`, not `len()` or `chars().count()`, or an over-long row could never sync.
2. **jsdom gaps.** `IntersectionObserver`, `ResizeObserver` and `scrollIntoView` are all `undefined` under the installed jsdom (probed this session), and `scrollTo` is not implemented. Stub them in the tests that need them.
3. **Observer fires only on change.** After each page, `unobserve` then `observe` the sentinel again; guard against concurrent loads; stop when fewer than 50 rows come back; after an error wait for "Try again".
4. **Enter and double save.** Set the busy flag before the first `await`. Add an explicit `@keydown.enter.prevent` on the gender fieldset rather than relying on implicit submission from a radio.
5. **Late match answers.** Keep a sequence number, ignore older replies, clear the 250 ms timer on unmount. Never show the "no patients" empty state before the first answer.
6. **`MemoryAdapter` session.** `App.test.ts` fakes an unlocked state by spying on `getSession`, so memory patient methods must not require the adapter's own session. Rust enforces that.
7. **Old Home assertions.** `App.test.ts` expects "Today's visits", the date, the midnight rollover and zero controls on Home; `scripts/app-smoke.mjs` waits for `'No visits today'` twice. Update both. `msUntilIstMidnight` becomes unused by Home; keep it (Phase 5 Today's Visits).
8. **`TextField` multiline.** Use `v-if` / `v-else` for `input` and `textarea` (not `<component :is>` with `v-model`), add `textarea` to the `font: inherit` rule in `base.css`, and keep `focus()` working.
9. **Scroll padding.** The bar grows with long names: set `document.documentElement.style.scrollPaddingTop` from its measured height and reset it on unmount. The sticky element's parent must span the whole page.
10. **Reset PC is now blocked.** `reset_pc` refuses while any row is `pending` [VERIFIED: crates/core/src/auth/service.rs, `if pending > 0 { return Err(CoreError::PendingChanges(pending)); }`], and nothing uploads until Phase 4. Expected, but any test or manual flow that registers then resets will fail. Until Phase 4, records exist only on that one PC.
11. **Mobile normalization is lossy by design.** `9876543210 (son)` becomes the 10 digits. This follows the UI-SPEC rule.

## State of the Art

Not applicable: no library or API changes affect this phase.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | "Similar spellings" (D-01) means transliteration variants; arbitrary typos need not match. This is within Claude's Discretion | Pattern 3 | Some typos give no warning; add rules later |
| A2 | Scanning all names per check is fast enough at this clinic's volume (not measured) | Pattern 3 | Add a stored key column (a migration) |

## Open Questions

None. Open behaviour choices are either fixed by CONTEXT.md and the UI-SPEC or fall under Claude's Discretion and are recommended above.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | UI, scripts | yes | 24.15.0 | - |
| Cargo | core, app | yes, after `source scripts/dev-env.sh` (not on the bare Bash PATH) | 1.101.0 | - |

No new external dependencies.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest 5.1.2 (jsdom); Rust built-in tests |
| Config file | `vitest.config.ts` (`src/**/*.test.ts`) |
| Quick run command | `npm test` / `source scripts/dev-env.sh && cargo test -p icmed-core patients` |
| Full suite command | `source scripts/dev-env.sh && npm run verify` |

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| REQ-patient-registration | name+gender only; one patient and one case file, pending, unit from session; validation; locked refused | unit | `cargo test -p icmed-core patients` | no, Wave 0 |
| REQ-patient-codes | first code, 9999 to 10000, trashed not reused, per-unit sequences, parser table, duplicate flag, numeric ordering | unit | same | no, Wave 0 |
| REQ-duplicate-patient-warning | key pairs, tiers, cap of 5 + count, mobile normalization, trashed excluded | unit | same | no, Wave 0 |
| REQ-duplicate-patient-warning | debounce, stale reply, open without dialog, Save still works on error | screen | `npm test` | no, Wave 0 |
| REQ-patient-age | `40 yrs` / `~42 yrs` / day before anniversary / none; edit keeps `age_recorded_on` | unit | `npm test` and `cargo test -p icmed-core patients` | no, Wave 0 |
| REQ-case-file-page | routes, Back, restore, edit, discard dialog, load error | screen | `npm test` | no, Wave 0 |
| Adapter wiring | command and argument names | unit | `npm test` (`desktop.test.ts`, `adapters.test.ts`) | yes, extend |
| D-17 | one-PC sentence | screen | `npm test` (`SetupView.test.ts`) | yes, extend |
| End to end | register in the real window, case file shows `VAS-0001`, row in `clinic.db` | smoke | `npm run app:build && node scripts/app-smoke.mjs` | yes, extend |

The smoke step matters: it is the only check that the Rust serde names and the TS types agree. It opens app windows, needs port 8787 and deletes the development data folder.

### Sampling Rate
- Per task commit: `npm test` or `cargo test -p icmed-core`
- Per wave merge and phase gate: `npm run verify`, then the app smoke

### Wave 0 Gaps
- [ ] Rust tests in `crates/core/src/patients.rs`
- [ ] `src/patient.test.ts`, `src/views/HomeView.test.ts`, `PatientFormView.test.ts`, `CaseFileView.test.ts`

Manual: sticky bar and layout at 1024x640 and 125%/150% scaling.

## Security Domain

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no change | Phase 1 login |
| V3 Session Management | yes | Every patient command requires an open session |
| V4 Access Control | yes | Unit taken from the session, never from arguments. Both units may read all patients, by requirement |
| V5 Input Validation | yes | Rust validation of name, gender, age 0-120, lengths |
| V6 Cryptography | no | None added |

### Known Threat Patterns
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| SQL injection via name or code | Tampering | Bound parameters only; `prefix` comes from a fixed map |
| Script in name or address | Tampering / EoP | Vue interpolation; no `v-html`; existing CSP |
| Patient data in logs or errors | Information disclosure | `CommandError` carries only a code; add no logging |
| Unencrypted `clinic.db` | Information disclosure | Accepted earlier (D-09 of Phase 1) |

## Sources

### Primary (HIGH confidence)
- Repository files read this session: migrations, `worker/src/schema.ts`, `auth/service.rs`, `App.vue`, `db.rs`, `time.rs`, `commands.rs`, adapters, components, tests, scripts
- Probes run this session: jsdom feature check, spelling-key prototype, tool versions
- `02-CONTEXT.md`, `02-UI-SPEC.md`, `REQUIREMENTS.md`, `ROADMAP.md`

No web research was needed: no new library or external API.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - nothing new
- Architecture: HIGH - follows existing patterns
- Name matching: MEDIUM - rules are a judgement call, tested only on the listed pairs
- Pitfalls: HIGH - from the code and probes

**Research date:** 2026-12-28
**Valid until:** 2027-01-27
