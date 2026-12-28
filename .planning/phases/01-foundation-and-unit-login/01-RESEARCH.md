# Phase 1: Foundation and Unit Login - Research

**Researched:** 2026-12-27
**Domain:** Tauri v2 + Vue 3 + SQLite desktop app, Cloudflare Worker + D1 sync API, offline login
**Confidence:** MEDIUM (platform limits HIGH; auth and sync design is this research's recommendation; nothing has been built or run; package legitimacy unchecked)

> **Partly superseded on 2026-12-28 (D-19, D-20).** Development moved to a Windows 11 PC and `origin` exists. Everything here about Google Cloud Shell, Linux packages, disk limits, a missing display, a missing remote or a GitHub Actions build no longer applies: the third finding in the Summary, Pitfall 8, Open Question 1, the "Environment Availability" section, and the `dev-setup.sh` and `.github/workflows` entries. The rest still stands. The current plans hold the Windows facts.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Setup and accounts
- **D-01:** The Vasna and Vadodara accounts are pre-created in the cloud. There is no sign-up screen.
- **D-02:** First-time setup is online: ID and password are entered and the PC downloads its login and records.
- **D-03:** Each PC is locked to the unit chosen at setup. Changing it needs a deliberate reset.
- **D-04:** A replaced or reinstalled PC gets its data by logging in online and downloading everything. No restore-from-backup screen.
- **D-05:** The doctor or staff may do setup, so it must be self-explanatory: the cloud address is built in and only ID and password are asked.

#### Passwords and recovery
- **D-06:** No change-password screen. The developer resets a password in the cloud, and the PC picks it up at its next online login. Planner note: a new password will not match the old local hash, so a failed local check must try the server when online.
- **D-07:** A one-time recovery code is shown at first-time setup, for the doctor to write down or print and keep away from the PC.
- **D-08:** When the password is forgotten offline, the code opens the app for that session only. It does not change the password.

#### Patient data safety
- **D-09:** No extra protection: no database or backup encryption and no BitLocker requirement. Chosen knowing that anyone who can copy the files can read patient records.
- **D-10:** No idle auto-lock. Login lasts until the app closes.

#### Login and home shell
- **D-11:** The daily login screen shows the unit name and asks for the password only (ID is entered at setup). This narrows the brief's "ID and password" wording.
- **D-12:** The unit name is always visible in the header, with the same teal accent at both units.
- **D-13:** After login, Phase 1 shows the header and an empty Today's Visits area that later phases fill in.

### Claude's Discretion
- Rich text is stored as sanitized HTML (default stated to the user, not objected to).
- "Today" follows India time (IST); timestamps are stored in UTC (same basis).
- Recovery code: format, how it is stored (hashed), and when a new one is issued. Under D-08 it is expected to stay usable after being used once offline, despite "one-time" in the option shown.
- How the unit reset in D-03 works.
- How `users` rows reach each PC (normal sync or setup-only).

### Deferred Ideas (OUT OF SCOPE)
None - discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| REQ-project-scaffold | Tauri v2 app on Windows 11, Vue 3 UI, Rust-managed SQLite, data-adapter layer; no `invoke` in components; single `.db` in WAL mode | Standard Stack, Project Structure, Pattern 1, Environment Availability |
| REQ-schema-and-sync-api | Full schema local and D1; Worker push/pull; server sequence cursor; 500-row pages; token required | Schema, Patterns 2 and 3, Pitfalls 1-4 |
| REQ-unit-login | One login per unit; offline check against local hash; server verifies separately and signs token; session ends on close | Pattern 4, Security Domain |

Resolutions that bind this phase: R1 (offline login), R3 (sequence cursor), R4 (group trash), R6 (clinic settings local), R7 (no blood group or allergies).
</phase_requirements>

## Project Constraints (from CLAUDE.md)

No project `CLAUDE.md` and no project skills exist. [VERIFIED: filesystem] The user's global file covers only graphify and command-output tooling; neither constrains the code.

## Summary

Three findings shape the plan. First, the Workers Free plan allows 10 ms CPU per request [CITED: developers.cloudflare.com/workers/platform/limits], and a proper password KDF does not fit: PBKDF2 at 100,000 iterations took 74 ms CPU and Argon2id (19 MiB, t=2) took 58 ms on this dev VM [VERIFIED: local measurement; Cloudflare hardware will differ]. Workers also reportedly cap PBKDF2 at 100,000 iterations [CITED: workerd `limit-enforcer.h` default], far below OWASP's 600,000. So the PC must run the slow KDF and the Worker only a fast keyed HMAC of the result.

Second, the sync API has three ways to silently lose or block rows: a pull that reads the three tables outside one transaction, foreign keys that fail when a parent arrives after its child in sequence order, and UNIQUE constraints that reject a pushed row forever. All are cheap to prevent now.

Third, the dev machine is Google Cloud Shell with no Rust toolchain, no Tauri system libraries, no display, 2.0 GB free in `$HOME`, and system packages that vanish when the VM is discarded. There is also no git remote, so no CI path to a Windows installer yet. The first plan must deal with this.

**Primary recommendation:** Put database, auth and sync logic in a Tauri-free Rust crate (rusqlite bundled), run Argon2id on the client with HMAC-only verification in the Worker, assign sequence numbers inside one D1 `batch()`, and build the Windows installer on a GitHub Actions Windows runner.

## ROADMAP Planning Notes: Answers

| Note | Answer |
|------|--------|
| Rich-text format | Sanitized HTML in `TEXT` columns (discretion default). Phase 1 only fixes the column type; editor and sanitizer are Phase 3. |
| "Today" and `visit_date` | `visit_date` is a UTC instant, fixed format `YYYY-MM-DDTHH:MM:SS.sssZ`. "Today" is the IST day converted to a UTC half-open range. `opened_date` and `age_recorded_on` are IST calendar dates `YYYY-MM-DD`. |
| Account creation; does `users` sync | A developer script creates and resets accounts in D1. `users` is **excluded from push and pull**. Each PC writes its own local `users` row after a successful online login. |
| Sequence assigned with the row write | Counter update and row upsert in the same `db.batch()` (Pattern 2). Pull reads in one batch too (Pattern 3). |
| Telling group-trashed visits apart | Nullable `trash_group_id` on `patients`, `case_files`, `visits`, synced. Case-file delete stamps one new UUID on every row in the group that is not already deleted; restore selects by that UUID. A separately trashed visit keeps `NULL`. |
| Free-tier limits | Table below. |
| Encryption on the PC | Already decided: none (D-09). No work; do not add it. |
| Needs Windows 11 | NSIS installer, WebView2 launch, database path: manual checklist (Validation Architecture). |

### Cloudflare Free-Tier Limits

| Limit | Free value | Effect here |
|-------|-----------|-------------|
| Worker CPU per request | 10 ms (D1 wait time not counted); overrun gives Error 1102 | No server-side slow KDF; cap push batch size |
| Requests per day | 100,000 (resets 00:00 UTC) | 2 PCs polling every 30 s use a few thousand |
| Subrequests per invocation | 50 | Not reached |
| D1 queries per invocation | **1,000**; a `db.batch()` call counts as **one** | One batch per push or pull |
| Bound parameters per query | 100 | One upsert statement per row |
| Statement length / row size | 100 KB / 2 MB | Cap rich-text fields well under 2 MB; bind values, never inline them |
| D1 rows read / written per day | 5,000,000 / 100,000; queries fail when exceeded | Each indexed column changed adds a written row |
| D1 database size | **500 MB** per database (5 GB per account) | See below |
| Time Travel | 7 days | Matches brief |

[CITED: developers.cloudflare.com/workers/platform/limits, /d1/platform/limits, /d1/platform/pricing]

**Capacity warning for the user (outside Phase 1 work, affects budget):** at about 300 visits/day x 260 days and an assumed 2 KB per visit with indexes [ASSUMED], D1 grows about 150 MB a year and would reach the 500 MB per-database limit in roughly three years.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Local DB, schema migrations | Rust core | - | Rust-managed SQLite; no SQL from the webview |
| Offline password check, recovery code, session state, unit identity | Rust core | - | Secrets and `clinic_id` stay out of JS control |
| Setup, login, header, empty home | Webview (Vue) | Rust via adapter | UI only |
| Calls to the Worker | Rust core | - | No CORS; token never reaches JS |
| Server password check, token issue | Worker | D1 | R1 |
| Push/pull, sequence assignment, LWW | Worker | D1 | Server is the authority |
| Account create/reset | Developer script | D1 via wrangler | No UI (D-01, D-06) |

## Standard Stack

All package names are `[ASSUMED]` (see audit). Versions come from registry lookups on 2026-12-27.

### Core
| Library | Version | Purpose | Note |
|---------|---------|---------|------|
| `tauri` / `tauri-build` (crates) | 2.13.1 / 2.8.1 | Desktop shell | |
| `@tauri-apps/cli` / `api` | 2.13.1 / 2.13.0 | Build, IPC | |
| `rusqlite` with `bundled`, `backup` | **0.43.x** | SQLite | Do not take 0.44.0: `rusqlite_migration` 2.9.0 requires `^0.43` [VERIFIED: crates.io dependencies] |
| `rusqlite_migration` | 2.9.0 | Local migrations | Needs Rust 1.89+ |
| `argon2` | 0.6.0 | KDF and local hash | |
| `reqwest` | 0.13.5, `default-features = false`, `native-tls` + `json` | Worker calls | Default TLS pulls aws-lc-rs, which complicates builds; native-tls uses SChannel on Windows, OpenSSL on Linux |
| `vue` / `vue-router` | 3.5.48 / 5.7.7 | UI, three screens | No Pinia needed yet |
| `vite` / `@vitejs/plugin-vue` | 8.4.6 / 6.1.2 | Build | |
| `typescript` | **~6.0.3** | Types | `latest` is 7.1.2, which `vue-tsc` cannot load (community reports; MEDIUM) |
| `vue-tsc` | 3.4.5 | Type check | |
| `wrangler` | 4.177.0 | Worker and D1 | Node 22.19+ |
| `hono` | 5.0.6 | Worker routing | 5.0 released 2026-12-08: ESM only, adapters moved to `@hono/*`. Pin exactly. `hono@4` (4.13.28) is the conservative choice |
| `jose` | 6.3.1 | HS256 tokens | |
| `zod` | 4.6.7 | Push/login validation | |

### Supporting
| Library | Version | Purpose |
|---------|---------|---------|
| `serde`, `serde_json` | 1.0.230 / 1.0.157 | IPC and sync payloads |
| `uuid` (`v4`) | 1.30.0 | IDs |
| `chrono` | 0.4.46 | UTC and IST (fixed +05:30, no DST) |
| `thiserror` | 2.0.24 | Command errors |
| `rand` | 0.10.5 | Recovery code from OS randomness |
| `tauri-plugin-single-instance` | 2.5.5 | One app per PC, one DB writer |
| `vitest` / `@vue/test-utils` / `jsdom` | 5.1.2 / 2.6.0 / 31.3.0 | UI tests |
| `@cloudflare/vitest-plugin` | 1.13.2 | Worker + D1 tests (the newer name; `vitest-pool-workers` is the older package) |

### Alternatives Considered
| Instead of | Could Use | Why not |
|------------|-----------|---------|
| `rusqlite` | `tauri-plugin-sql` | Lets the webview run raw SQL; sync and auth belong in Rust |
| Client KDF | Workers Paid, or PBKDF2 in the Worker | Paid breaks $0; PBKDF2 does not fit 10 ms |
| Argon2 JS dependency in the admin script | `node:crypto` `argon2Sync` | Built into Node 26 here [VERIFIED: local run]; no package needed |

**Installation:**
```bash
npm i vue vue-router @tauri-apps/api
npm i -D vite @vitejs/plugin-vue typescript@~6.0.3 vue-tsc vitest @vue/test-utils jsdom @tauri-apps/cli
# in worker/
npm i hono jose zod && npm i -D wrangler vitest @cloudflare/vitest-plugin
```

## Package Legitimacy Audit

**slopcheck was not run.** The session's permission check blocked installing it, and it was not installed by any other route. Per protocol, every package above is `[ASSUMED]` and **the planner must put a `checkpoint:human-verify` task before the first dependency install** (one checkpoint listing all packages is enough).

What was checked (not a substitute): each package resolves on npm or crates.io; npm source repositories are the expected upstream organisations (vuejs, vitejs, tauri-apps, cloudflare, honojs, panva, microsoft, vitest-dev, jsdom); none of the looked-up npm packages has a `postinstall` script; crates show high download counts and long histories. `zod`, `dompurify` and transitive dependencies were not checked for scripts or repository.

**Removed:** none. **Flagged suspicious:** none (not assessed).

## Architecture Patterns

### System Architecture Diagram

```
 Vue screens ──> DataAdapter interface ──> DesktopSqliteAdapter ──invoke──┐
                                     └──> MemoryAdapter (tests, preview)  │
                                                                          v
                      Rust commands (session: unlocked? which unit?)
                                │                         │
                        local check (Argon2)        sync client
                                │                         │ HTTPS + Bearer
                                v                         v
                          clinic.db (WAL)        Worker: /auth/params, /auth/login,
                                                 /sync/push, /sync/pull
                                                          │ token check
                                                          v
                        developer account script ───>  D1 (users, records, sync_counter)

 Login:  password ─> local hash OK? ─yes─> open ─> (online) server login ─> token
                          │ no
                          └─> online? ─> server login OK? ─yes─> rewrite local hash, open
                                              └ no / offline ─> refuse (or recovery code)
```

### Recommended Project Structure
```
package.json, vite.config.ts
src/
├── adapters/        # DataAdapter.ts, desktop.ts (only importer of @tauri-apps/api), memory.ts
├── views/           # Setup, Login, Home
└── types/           # shared record types
src-tauri/           # thin: commands, window, plugins
crates/core/         # no Tauri dependency: db, migrations, auth, sync
worker/
├── src/             # index.ts, auth.ts, sync.ts, schema.ts
├── migrations/      # D1 SQL
└── test/
scripts/             # dev-setup.sh, account.mjs
.github/workflows/   # windows-build.yml
```

The separate `crates/core` crate lets `cargo test` run without compiling WebKit, which matters given the disk and VM limits.

### Pattern 1: Adapter boundary and Rust-owned session
Components import the `DataAdapter` interface only; enforce with a test or lint rule that no file outside `adapters/desktop.ts` imports `@tauri-apps/api`. Commands take `clinic_id` from Rust session state, never from JS arguments. Data commands fail when the session is locked. Tauri passes arguments as camelCase from JS [CITED: v2.tauri.app/develop/calling-rust]. App-defined commands are **not** gated by capabilities by default [CITED: v2.tauri.app/security/capabilities], so the session check is the guard.

A `MemoryAdapter` also gives a browser preview through Cloud Shell Web Preview, since there is no display for `tauri dev`.

### Schema

Common to `patients`, `case_files`, `visits`: `id TEXT PRIMARY KEY, clinic_id TEXT NOT NULL CHECK (clinic_id IN ('vasna','vadodara')), updated_at TEXT NOT NULL, deleted_at TEXT, trash_group_id TEXT`.

| Table | Own columns |
|-------|-------------|
| `patients` | `patient_code, full_name NOT NULL, phone, age INTEGER, age_recorded_on, gender NOT NULL, address` |
| `case_files` | `patient_id TEXT NOT NULL UNIQUE, opened_date` |
| `visits` | `case_file_id TEXT NOT NULL, visit_date NOT NULL, complain, treatment, footnote` |
| `users` | D1: `username UNIQUE, password_hash, password_salt, kdf_params, token_version, failed_attempts, locked_until, clinic_id, updated_at, deleted_at`. Local: `username, password_hash` (local Argon2 PHC string), `clinic_id, updated_at, deleted_at, sync_status` |

- D1 only: `seq INTEGER NOT NULL` on the three record tables, and `sync_counter(id INTEGER PRIMARY KEY CHECK (id=1), value INTEGER NOT NULL)`. One counter for all tables gives one cursor.
- Local only: `sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending','synced'))`; `app_meta(key, value)` for unit, username, recovery hash, setup-complete flag, pull cursor; `clinic_settings` (R6, never synced).
- Indexes: D1 `seq` and `updated_at` per record table. Local `updated_at`, partial index on `sync_status='pending'`, `visits(case_file_id)`, `visits(visit_date)`, `patients(patient_code)`, `patients(phone)`, `patients(full_name)`.
- `server_updated_at` from the brief is dropped: `seq` replaces its only purpose (R3). [ASSUMED: the user has no other use for it]
- **No `REFERENCES` clauses, in either database** (Pitfall 2). **No UNIQUE on `patient_code`** (Pitfall 3).

### Pattern 2: Push with atomic sequence assignment

`db.batch()` is one transaction; any failure rolls back all statements [CITED: developers.cloudflare.com/d1/worker-api/d1-database].

```typescript
const bump = db.prepare('UPDATE sync_counter SET value = value + 1 WHERE id = 1');
const upsert = db.prepare(`
  INSERT INTO visits (id, case_file_id, visit_date, complain, treatment, footnote,
                      clinic_id, updated_at, deleted_at, trash_group_id, seq)
  VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10, (SELECT value FROM sync_counter WHERE id=1))
  ON CONFLICT(id) DO UPDATE SET
    complain=excluded.complain, treatment=excluded.treatment, footnote=excluded.footnote,
    updated_at=excluded.updated_at, deleted_at=excluded.deleted_at,
    trash_group_id=excluded.trash_group_id, seq=excluded.seq
  WHERE excluded.updated_at > visits.updated_at
  RETURNING id`);
// per row: statements.push(bump, upsert.bind(...)); then await db.batch(statements)
```

- A row with no returned `id` was rejected; select those ids and return the winning rows (CON-sync-conflict-rule). Rejected rows leave gaps in `seq`, which is harmless.
- Ties keep the server copy, so a retried push is idempotent. This settles the Phase 4 tie-break early.
- `clinic_id` is left out of the update list: it records where the row was created, and one unit legitimately edits the other's rows.
- Table and column names come from a server-side allowlist. `users` is not in it.
- Cap a push at 100 rows and a fixed body size. The right cap must be confirmed against CPU time on the deployed Worker.

### Pattern 3: Pull, one consistent snapshot

```typescript
const results = await db.batch(TABLES.map(t =>
  db.prepare(`SELECT * FROM ${t} WHERE seq > ?1 ORDER BY seq LIMIT 500`).bind(since)));
const merged = results.flatMap((r, i) => r.results.map(row => ({ table: TABLES[i], row })))
  .sort((a, b) => (a.row as any).seq - (b.row as any).seq);
const page = merged.slice(0, 500);
return { changes: page,
         cursor: page.length ? (page.at(-1)!.row as any).seq : since,
         has_more: merged.length > 500 || results.some(r => r.results.length === 500) };
```

The client applies a page and stores the cursor in **one local transaction**, looping while `has_more`. Local apply rule: insert, or overwrite when `incoming.updated_at >= local.updated_at`; mark `synced`.

**Phase 1 boundary:** D-02 requires setup to download records, so Phase 1 needs the Rust pull-and-apply loop. The push loop, timer and status indicator stay in Phase 4.

### Pattern 4: Authentication

**Server (D-18, replaces the earlier client-KDF design).** `POST /auth/login {username, password}` over HTTPS. The Worker computes `SHA-256(salt || password)` with Web Crypto, compares with `crypto.subtle.timingSafeEqual`, and returns a JWT `{sub, clinic_id, tv, exp}`. Every `/sync` request verifies the JWT (algorithm pinned to HS256) and checks `token_version` and `deleted_at`. `JWT_SECRET` is the only Worker secret.

Wherever this document still mentions a client-side KDF, `verifier`, `PEPPER`, `/auth/params`, `kdf_params` or a Node/Rust test vector, D-18 replaces it: there is none, and the password itself takes the verifier's place (kept in Rust memory only, for silent re-login). `scripts/account.mjs` only generates a salt, hashes, bumps `token_version` and writes to D1.

**Local.** Store a standard Argon2id PHC string with its own random salt. Do not store the server verifier: it is password-equivalent.

**Token handling.** Keep token and verifier in Rust memory only. Use about 12 h expiry and re-login silently from the in-memory verifier. A login made offline retries the server later with that verifier. A recovery-code session has no verifier, so it does not sync; changes stay pending until the next password login.

**Password reset (D-06).** Local check first; if it fails and the server is reachable, try the server and on success rewrite the local hash. If the local check succeeds but the server then answers 401, mark the local hash invalid so the old password stops working at next launch. Treat only a definite 401 this way, never a timeout or 5xx.

**Offline detection.** Just attempt the request with a short timeout (about 5 s); do not rely on `navigator.onLine`.

**Recovery code.** 16 characters of Crockford base32 (80 bits), shown once at setup in groups of four, stored as an Argon2id PHC string in `app_meta`. Reusable; input ignores case, spaces and hyphens. A new one is issued only when setup is run again.

**Unit reset (D-03).** A "Reset this PC" action: requires the password or recovery code plus a typed confirmation, refuses while any row is `pending`, renames `clinic.db` aside (never deletes it), and returns to setup. Where it appears is for the UI-SPEC.

**Setup atomicity.** Login, full pull, then in one transaction write the local user, unit, recovery hash and `setup_complete`. An interrupted setup simply restarts.

**Account script.** `scripts/account.mjs` generates a salt, derives the verifier with `argon2Sync`, applies the HMAC with the pepper, bumps `token_version`, and writes via `wrangler d1 execute`. Add a shared test vector so Node and Rust derivations are proven identical.

**Server throttling.** `failed_attempts` / `locked_until` on the user row (for example 10 failures, 15 minutes). The Workers rate-limit binding is approximate and per location, and its Free-plan availability is not stated in the docs.

### Anti-Patterns to Avoid
- Syncing `users`: a token holder could overwrite the other unit's password, and hashes would travel to PCs.
- Using `exec()` for multi-statement writes: its atomicity is not documented. Use `batch()`.
- Comparing timestamps of mixed formats: LWW is a string comparison, so one fixed format is mandatory and the Worker must reject others.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead |
|---------|-------------|-------------|
| Password hashing | SHA-256 plus salt | `argon2` |
| Token sign/verify | String-built JWT | `jose` |
| Request validation | Ad-hoc `typeof` checks | `zod` |
| Local migrations | "CREATE IF NOT EXISTS" at startup | `rusqlite_migration` |
| D1 migrations | Manual SQL in console | `wrangler d1 migrations apply` (`--local` for dev; remote otherwise) |
| Secret comparison | `===` | `timingSafeEqual`; Argon2 `verify_password` |
| Windows installer | Custom scripts | Tauri NSIS bundle |

## Common Pitfalls

1. **Pull reads tables separately.** A push commits between two SELECTs, the cursor advances past an unseen row, and it is lost for that PC. Read all tables in one `batch()`.
2. **Foreign keys with sequence-ordered pulls.** Editing a patient gives it a higher `seq` than its existing visits, so a fresh PC receives visits first. Enforced foreign keys would fail setup. Declare none. Test: edit the parent after the children, then pull from 0.
3. **UNIQUE constraints in D1 poison the queue.** One violating row rolls back the whole batch, and it is retried forever. Phase 2 notes duplicate codes are possible, so index `patient_code` without UNIQUE. `case_files.patient_id` UNIQUE is safe only because patient and case file are created together on one PC.
4. **Missing last row at a page boundary.** Cursor must be the last `seq` in the returned page, not the maximum of any query.
5. **WAL with `synchronous=NORMAL`** can roll back commits after a power cut [CITED: sqlite.org/wal.html]. Set `synchronous=FULL`, `busy_timeout`, and verify `journal_mode` returns `wal`.
6. **SQLite WAL-reset corruption bug** affects versions up to 3.51.2 with concurrent connections [CITED: sqlite.org/wal.html]. Use `bundled` (3.53+) and one connection behind a mutex. The system `sqlite3` here is 3.45.1; do not link it.
7. **Server CPU limit passes locally, fails deployed.** Local dev is not evidence of CPU compliance. Deploy early and check login and a full push for Error 1102.
8. **Cloud Shell loses system packages** and its VM after idle [CITED: docs.cloud.google.com/shell/docs/how-cloud-shell-works]. Script the setup; keep build output out of `$HOME`.
9. **Argon2 slow in debug builds.** Add `[profile.dev.package.argon2] opt-level = 3`. [ASSUMED]
10. **Argon2 on the Tauri main thread** freezes the window. Make login commands `async` and hash in `spawn_blocking`.
11. **Data beside the program.** Use Tauri's `app_local_data_dir()` (`%LOCALAPPDATA%\<identifier>\clinic.db`), not the install folder or a roaming or OneDrive-synced folder. The brief's `C:\ClinicData` is only an "e.g.". Fix the bundle identifier now; changing it later moves the database. Confirm on Windows that uninstall and reinstall keep the file. [ASSUMED]

## Code Examples

```rust
// Open the database (rusqlite)
let mut conn = Connection::open(dir.join("clinic.db"))?;
let mode: String = conn.query_row("PRAGMA journal_mode=WAL", [], |r| r.get(0))?;
assert_eq!(mode, "wal");
conn.execute_batch("PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;")?;
MIGRATIONS.to_latest(&mut conn)?;
```

```rust
// Local hash and verify. Source: docs.rs/argon2
let phc = Argon2::default().hash_password(password)?.to_string();
let ok = Argon2::default().verify_password(password, &PasswordHash::new(&phc)?).is_ok();
// Server verifier needs a raw output with explicit Params (hash_password_into) [ASSUMED for 0.6]
```

```typescript
// IST "today" as a UTC range
const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const start = new Date(`${d}T00:00:00+05:30`);
const end = new Date(start.getTime() + 86_400_000);
// WHERE visit_date >= start.toISOString() AND visit_date < end.toISOString()
```

## State of the Art

| Old | Current | Impact |
|-----|---------|--------|
| `@cloudflare/vitest-pool-workers` with `defineWorkersConfig` | `@cloudflare/vitest-plugin` with `cloudflareTest()`; `readD1Migrations` + `applyD1Migrations` | Older tutorials will not match |
| Hono 4 with `hono/<runtime>` adapters | Hono 5, ESM only, `@hono/*` adapters | Core usage only is needed |
| TypeScript 6 | TypeScript 7 (native) | Stay on 6 for `vue-tsc` |
| 50 D1 queries per Free invocation (older material) | 1,000, batch counts as one | Do not design around 50 |

## Assumptions Log

| # | Claim | Risk if Wrong |
|---|-------|---------------|
| A1 | All package names are legitimate (slopcheck not run) | Supply-chain compromise |
| A2 | Argon2 at 19 MiB is comfortably fast on the clinic PCs | Slow login; tune parameters |
| A3 | Client-side KDF with server HMAC is acceptable to the user as "server verifies the password" | Redesign, probably needing a paid plan |
| A4 | About 2 KB per stored visit | Capacity estimate off |
| A5 | `server_updated_at` can be dropped | One column to add |
| A6 | `hash_password_into` exists unchanged in argon2 0.6; dev-profile override is needed | Minor code change |
| A7 | Uninstall/reinstall keeps the local data folder by default | Data re-download needed |
| A8 | An unsigned installer only raises a SmartScreen prompt on the clinic PCs | Installer blocked; needs signing or policy change |

## Open Questions (RESOLVED)

1. **How is the Windows installer built and tested?** There is no git remote. Recommend a private GitHub repo with a `windows-latest` job using `tauri-apps/tauri-action@v1`. Free private repos include $12/month of Actions use, about 1,200 Windows minutes [CITED: docs.github.com billing]. `gh` is already logged in. Creating a repo and pushing needs the user's consent. Fallback: cross-compile NSIS with `cargo-xwin`, which Tauri calls a last resort, or build on the Windows machine. Also: is a Windows 11 machine available?
   - RESOLVED: D-14 (the user connects GitHub and pushes) and D-15 (a Windows 11 PC is available). Plans 01-08 and 01-10 provide a GitHub Actions build, or a build on that PC.
2. **Cloudflare account.** Deploying needs the user's account and an API token (`CLOUDFLARE_API_TOKEN`, simpler than browser login from Cloud Shell). Worker URL must be known before release builds, since it is compiled in (D-05).
   - RESOLVED: D-16 (the user creates a dedicated account by following `docs/cloudflare-setup.md`). Plan 01-09 deploys and records the address before the release build in 01-10.
3. **Who picks the two passwords?** Recommend the user chooses them at script time, at least 10 characters; the script must not echo or commit them.
   - RESOLVED: D-17 (typed into the account script during development; none in the repo). In plan 01-09 the user types them.
4. **Clock skew.** A PC set far in the future would win all conflicts. Leave to Phase 4, but returning server time in sync responses now costs nothing.
   - RESOLVED: D-21 (deferred to Phase 4, confirmed by the user). `server_time` is already in the login, push and pull contracts (01-02, 01-05).

## Environment Availability

> **Superseded on 2026-12-28 by D-19.** This table describes the old Linux machine. On the Windows PC, checked 2026-12-28: Node 24.15.0, npm 11.12.1, Git Bash, Visual Studio Build Tools 2026 with the x64 C++ tools, Windows SDK 10.0.26100 and WebView2 are present; Rust is not installed. See the context of plan 01-11.

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node / npm | UI, Worker | yes | 26.15.0 / 12.2.3 | - |
| rustup | Rust | yes, **no toolchain installed** | 1.26.0 | `rustup toolchain install stable` (1.89+) |
| gcc, pkg-config | bundled SQLite | yes | 13.3.0 | - |
| webkit2gtk-4.1, gtk3, librsvg, libssl dev | compile Tauri, native-tls | **no** | - | `sudo apt install` (passwordless sudo works) |
| Display | `tauri dev` window | **no** | - | Browser preview with MemoryAdapter; real check on Windows |
| wrangler | Worker | no | - | project dev dependency |
| `$HOME` disk | toolchain, node_modules | **2.0 GB free** | - | see below |
| `/` disk | build output | 30 GB free, ephemeral | - | set `CARGO_TARGET_DIR` outside `$HOME` |
| GitHub remote | Windows build | **no** | gh 2.107.0 logged in | cargo-xwin |
| Cloudflare credentials | deploy | not verified | - | local `wrangler dev` until provided |
| Windows 11 PC | success criteria 1-3 | not on this machine | - | none |

**Blocking, no fallback:** a Windows 11 machine for criterion 1. **Plan for:** a `scripts/dev-setup.sh` with the apt list from v2.tauri.app/start/prerequisites; a minimal Rust profile; `RUSTUP_HOME`/`CARGO_HOME` either in `$HOME` (persists, tight) or outside it (reinstalled each session); about 2 cores and 7 GB RAM, so first builds are slow. Free space in `$HOME` (`~/.npm` holds 833 MB of cache) may need the user's approval to clear.

Win11 includes the WebView2 runtime [CITED: learn.microsoft.com WebView2 distribution], so keep Tauri's default `downloadBootstrapper`. Default NSIS install is per-user with no admin rights [CITED: v2.tauri.app/distribute/windows-installer].

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `cargo test` (core crate), Vitest (UI, jsdom; `mockIPC` from `@tauri-apps/api/mocks`), Vitest + `@cloudflare/vitest-plugin` (Worker, D1) |
| Config files | none yet (Wave 0) |
| Quick run | `cargo test -p icmed-core` / `npx vitest run` in the area touched |
| Full suite | `cargo test --workspace && npx vitest run && npx vue-tsc --noEmit && (cd worker && npx vitest run)` |

### Phase Requirements to Test Map
| Req | Behavior | Type | Command | Exists |
|-----|----------|------|---------|--------|
| scaffold | DB file created, WAL, all tables and indexes | unit | `cargo test -p icmed-core db::` | Wave 0 |
| scaffold | Only the desktop adapter imports Tauri | unit | `npx vitest run adapters` | Wave 0 |
| scaffold | Installer, WebView2, DB path | manual (Windows) | checklist | - |
| schema-and-sync | No token / bad / expired token refused | integration | `npx vitest run auth` (worker) | Wave 0 |
| schema-and-sync | Push then pull returns rows in `seq` order; `users` rejected | integration | `npx vitest run sync` | Wave 0 |
| schema-and-sync | 1,200+ rows, identical `updated_at`, mixed tables: every id exactly once | integration | `npx vitest run paging` | Wave 0 |
| schema-and-sync | Older and tied pushes rejected with winner returned | integration | `npx vitest run sync` | Wave 0 |
| schema-and-sync | Child-before-parent page applies | unit | `cargo test -p icmed-core sync::` | Wave 0 |
| unit-login | Offline correct/wrong password; locked on reopen; `clinic_id` from session | unit | `cargo test -p icmed-core auth::` | Wave 0 |
| unit-login | Recovery code opens one session, stays valid, password unchanged | unit | same | Wave 0 |
| unit-login | Reset password: new accepted online, old invalidated; timeout does not invalidate | unit (mock server) | same | Wave 0 |
| unit-login | Node and Rust derive the same verifier | unit (fixed vector) | both suites | Wave 0 |
| unit-login | Offline login with network off; header shows unit | manual (Windows) | checklist | - |
| all | Login and 100-row push under CPU limit | smoke (deployed) | `wrangler tail` | - |

### Sampling Rate
- Per task commit: quick run for the area touched.
- Per wave: full suite.
- Phase gate: full suite green, deployed smoke test and Windows checklist before `/gsd:verify-work`.

### Wave 0 Gaps
- [ ] `scripts/dev-setup.sh` (apt packages, Rust toolchain, target dir)
- [ ] Cargo workspace with `crates/core` test modules
- [ ] `vitest.config.ts` (UI) and `worker/vitest.config.ts` with D1 migrations and test secrets
- [ ] Shared KDF test vector
- [ ] Windows 11 manual checklist

## Security Domain

### ASVS Categories (L1)

| Category | Applies | Control |
|----------|---------|---------|
| V2 Authentication | yes | Argon2id, server pepper HMAC, attempt lockout, no default or committed passwords, 10+ characters |
| V3 Session | yes | In-memory token and session, about 12 h expiry, `token_version` revocation; no idle lock is a user decision (D-10) |
| V4 Access Control | yes | Token on all `/sync`; table and column allowlist; `users` never exposed; data commands require an unlocked session. Both units reading all records is intended |
| V5 Validation | yes | `zod` on the Worker; bound parameters everywhere; size and row caps; CSP in `tauri.conf.json` with no remote scripts. HTML sanitizing is required in Phase 3, on render as well as on save, because synced HTML is untrusted |
| V6 Cryptography | yes | Library primitives only; HTTPS only; OS randomness |
| V7/V8 Logging and Data | yes | Never log passwords, verifiers, tokens or patient fields. At-rest encryption deliberately absent (D-09) |

### Threats

| Pattern | STRIDE | Mitigation |
|---------|--------|------------|
| Password guessing against public Worker | Spoofing | Lockout, strong passwords |
| Lockout abuse of the known usernames | Denial of service | Short lockout; offline login unaffected |
| Request flooding exhausts daily quota | Denial of service | Reject early before D1; accept residual risk on Free |
| Forged or replayed token | Spoofing | HS256 pinned, expiry, long random secret |
| SQL injection via pushed fields | Tampering | Bound values, allowlisted identifiers |
| Mass overwrite with a stolen token | Tampering | Revoke with `token_version`; D1 Time Travel 7 days |
| Script injection in synced rich text | Elevation | CSP now, sanitizer in Phase 3 |
| Secrets committed to git | Information disclosure | Ignore `.dev.vars*`, `.env*`; `wrangler secret put` |
| Stolen PC or copied DB | Information disclosure | Accepted by user (D-09) |

## Sources

### Primary (HIGH)
- developers.cloudflare.com: workers/platform/limits; d1/platform/limits; d1/platform/pricing; d1/worker-api/d1-database; d1/reference/migrations; workers/runtime-apis/web-crypto; .../bindings/rate-limit; workers/configuration/secrets; workers/testing/vitest-integration
- v2.tauri.app: start/prerequisites; distribute/windows-installer; distribute/pipelines/github; security/capabilities; develop/calling-rust; develop/tests/mocking
- sqlite.org/wal.html; OWASP Password Storage Cheat Sheet; docs.rs (argon2, rusqlite, libsqlite3-sys)
- learn.microsoft.com WebView2 distribution; docs.cloud.google.com Cloud Shell; docs.github.com Actions billing
- npm and crates.io registry lookups; local measurements on the dev VM

### Secondary (MEDIUM)
- github.com/cloudflare/workerd `src/workerd/io/limit-enforcer.h` (PBKDF2 default cap)

### Tertiary (LOW)
- Web search: TypeScript 7 / `vue-tsc` incompatibility; Hono 5 release summary (official migration guide not read); PBKDF2 cap failing only in production

## Metadata

**Confidence:** Stack MEDIUM (versions checked, legitimacy not, never compiled together). Architecture MEDIUM (design from documented primitives, untested). Pitfalls HIGH for limits and SQLite, MEDIUM otherwise.

**Valid until:** about 2027-01-10 for versions; 30 days for the rest.
