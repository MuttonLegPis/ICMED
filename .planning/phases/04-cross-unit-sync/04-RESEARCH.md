# Phase 4: Cross-Unit Sync - Research

**Researched:** 2026-12-30
**Domain:** Offline-first push/pull sync (Rust core, Tauri v2 shell, Vue header) against the existing Cloudflare Worker + D1
**Confidence:** HIGH for the codebase findings, MEDIUM for Cloudflare limits and CPU margin

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### When sync fails
- **D-01:** Online but sync failing (server down or erroring) is a fourth header state, "Not syncing - saved on this PC", visibly different from Offline.
- **D-02:** A session that cannot sync (recovery-code login, or password reset in the cloud) shows "Not syncing" with the reason, and offers to enter the password without closing the app.
- **D-03:** A record the server refuses is skipped and retried later while other changes keep syncing. The header shows that a record could not sync and names the patient. The record stays on this PC.

#### Changes arriving from the other unit
- **D-04:** When pulled changes affect an open list or patient, the screen stays as it is and shows a "Refresh" notice. It updates when the doctor clicks it.
- **D-05:** If a newer edit arrives for the visit being written, the open box is left alone; the doctor's next keystroke is the newest edit and wins on both PCs.
- **D-06:** When this PC's older edit loses to a newer one, no message is shown.

#### Wrong PC clock
- **D-07:** If the PC clock differs noticeably from server time, a banner asks to turn on Windows automatic time. Sync continues and times are not corrected. (Closes Phase 1 D-21.)

#### Closing with unsent changes
- **D-08:** On close, if online, try to send for a few seconds. If changes are still unsent, or the PC is offline, ask "N changes not sent. Close anyway?".

#### Carried over from the Phase 2 review (not discussed)
- **D-09:** Saving an unchanged patient edit must not change `updated_at` or mark the row pending (Phase 2 WR-01, open), or a no-op save could overwrite a newer edit from the other unit.

#### Decided during plan review (after this research)
- **D-10:** A sync server that gives no response while the internet works shows "Not syncing", not "Offline". The app checks a second internet address when the server is silent to tell the two apart (the check sends no clinic data).
- **D-11:** Closing from the login screen with unsent changes from an earlier run closes without asking; they send after the next login.

### Claude's Discretion
- How far off the clock must be before the D-07 banner shows.
- Wording and placement of the header states, the D-03 message and the D-04 notice, within the existing look.
- Retry timing, and how long D-08 waits.
- How D-05 behaves when the writing card closes without further typing, as long as both PCs end with the same text.

### Deferred Ideas (OUT OF SCOPE)
None - discussion stayed within phase scope.

Phase boundary: Today's Visits, search and shortcuts are Phase 5; trash, backups, print and settings are Phase 6.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| REQ-offline-operation | Full local copy; read and write offline; changes sync automatically when internet returns | Local reads and writes already work offline and mark rows `pending`. Only the background loop is missing (Pattern 1) |
| REQ-cross-unit-sync | Sync every 30-60 s; newest `updated_at` wins; pull from highest sequence number received | Worker routes and `apply_page` exist. Add the push client, version-guarded marking and a monotonic `updated_at` (Patterns 2, 3) |
| REQ-sync-status | Header shows Synced / Syncing N / Offline, plus Sync Now | Status owned by the core, polled by the header (Pattern 5). D-01 adds a fourth state |
</phase_requirements>

## Summary

The server side is done. `POST /sync/push` and `GET /sync/pull` exist with last-write-wins, sequence cursor and seq indexes, and the local side already has `apply_page`, `count_pending`, `obtain_token` and `pending` marking on every write. **No Worker change, no schema migration and no new dependency is needed.** The phase is a Rust sync cycle, one background thread, a status object, and UI around it.

Three things are not obvious from the existing code and would each lose data or stall sync:

1. **A local edit can be stamped older than the row it edits.** `now_utc()` is used as is, so after pulling a row from a PC whose clock is ahead, the doctor's next keystroke loses at the server and is replaced by the other unit's text. That breaks D-05. Stamp each update as `max(now, stored updated_at + 1 ms)`.
2. **One bad row fails the whole push** (400, 409 or 413), and the Worker does not say which row. The client must resend that batch one row at a time.
3. **A card left on screen under D-04 is stale.** Pressing Edit on it would load old text into the writing card and save it as the newest edit. Re-read the visit from the database when a card is opened and when it is closed.

**Primary recommendation:** put `sync_once()` in `crates/core` (push, then pull), drive it from one `std::thread` woken by `recv_timeout(30 s)`, and let the header poll a status command every 2 s.

## Project Constraints (from CLAUDE.md)

- SemVer. The version is written only in `[workspace.package]` of the root `Cargo.toml`; do not change it unless releasing. No `version` in `tauri.conf.json` or `package.json`.
- A sync format that older installs cannot use is a MAJOR change after 1.0.0. This plan changes no wire format.
- Conventions already in the code, to keep: Vue never calls `invoke` (add to `DataAdapter.ts`, then `desktop.ts` and `memory.ts`); server calls block and never run on the UI or async runtime thread; `commands.rs` logs nothing; `CoreError` messages never hold secrets or patient fields.
- Global user rule: `graphify` for `/graphify` requests only; not relevant to planning. No project skills directory (`.claude/skills`, `.agents/skills`) exists.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Push/pull cycle, row marking, conflict apply | Rust core | Worker (authority) | Must run off the page and be testable without a window |
| Winner between two edits | Worker | Rust core (same rule on apply) | Already implemented on both sides |
| Schedule, Sync Now | Tauri shell | - | One thread; the page only asks |
| Sync status (state, count, refused, skew) | Rust core | Vue header renders | Derived from session, database and last result |
| Refresh notice, close question, password dialog | Vue | Adapter | Screen behaviour |
| Token | Rust core (memory only) | - | The page never sees it |

## Standard Stack

No new packages. Use what is installed:

| Need | Use | Source |
|------|-----|--------|
| HTTP | `reqwest` blocking, already in `HttpServerApi` | `crates/core/Cargo.toml` |
| Schedule and wake-up | `std::thread`, `std::sync::mpsc::sync_channel` | std |
| Local store | `rusqlite` 0.43, existing partial `pending` indexes | `crates/core/migrations/0001_initial.sql` |
| Times | `chrono` (parse `server_time`), SQLite `strftime` (1 ms bump) | installed |
| UI | `AppHeader`, `NoticeBanner`, `AppDialog`, `PasswordField` | `src/components/` |

**Installation:** none.

**Alternatives rejected:** tokio timer (the client is blocking and must stay off the async runtime); Tauri events for status (polling one command needs no listener plumbing in either adapter); `navigator.onLine` (says nothing about reaching the server); a CRDT or per-field merge (R2 fixes one row per visit, newest wins).

## Package Legitimacy Audit

Not applicable: this phase installs nothing.

## Architecture Patterns

### System Architecture Diagram

```
 save_visit / register / update ──> SQLite (row = 'pending', updated_at > previous)
                                        |
 login, Sync Now ──try_send──> [sync thread: cycle, then wait up to 30 s]
                                        |
                              session unlocked and has password? ── no ──> status: not syncing (reason)
                                        | yes
                              obtain_token ── no response ──> second address answers? yes: not syncing, no: offline (D-10)
                                        |
                  PUSH pending rows in small batches ──────> Worker ──> D1
                    accepted ─> mark synced IF updated_at unchanged
                    rejected ─> apply server row (same upsert as pull)
                    batch refused ─> resend one by one ─> remember bad rows
                                        |
                  PULL since cursor, page by page <──────── Worker
                    apply_page (rows + cursor in one transaction), revision += 1
                                        |
                                  status updated
                                        |
 header polls get_sync_status (2 s) ────┘──> views re-read on new revision, show "Refresh" if different
```

### Where the code goes

| File | Change |
|------|--------|
| `crates/core/src/server.rs` | `ServerApi::push`, `ServerError::Refused`, transport mapping |
| `crates/core/src/sync.rs` | `impl ClinicCore { sync_once, sync_status }`, mark-synced, refused set |
| `crates/core/src/model.rs` | `seq` optional and not serialized; push response struct |
| `crates/core/src/auth/service.rs` | `RetryLater(ServerError)`, drop token on 401, use `Token.value` |
| `crates/core/src/visits.rs`, `patients.rs` | monotonic `updated_at`; D-09 no-op guard |
| `src-tauri/src/lib.rs`, `commands.rs` | sync thread replaces `fetch_token`; `sync_now`, `get_sync_status` |
| `src/adapters/*` | `getSyncStatus()`, `syncNow()` |
| `src/components/AppHeader.vue` (+ a status component) | indicator, Sync Now, banners, password dialog |
| `VisitList.vue`, `HomeView.vue`, `CaseFileView.vue` | Refresh notice |
| `PatientFormView.vue` | skip the save when nothing changed |
| `App.vue` | D-08 question after the existing `mayClose` |

### Pattern 1: One sync thread

Spawn once in `setup`, after `open_core`. It replaces `fetch_token` and its `RUNNING` flag (`src-tauri/src/commands.rs`).

```rust
let (wake, woken) = std::sync::mpsc::sync_channel::<()>(1);
std::thread::spawn(move || loop {
    // does nothing while locked; emits "session-changed" when the password is rejected
    cycle(&core, &app);
    if woken.recv_timeout(Duration::from_secs(30)) == Err(RecvTimeoutError::Disconnected) {
        break;
    }
});
// after login, finish_setup and Sync Now:
let _ = wake.try_send(());
```

The one-slot channel means a Sync Now pressed during a cycle runs one more cycle straight after. 30 s meets "30-60 s" and the request budget. Keep the existing lock order (session, then db) and hold neither across a network call, so auto-save is never blocked by sync.

### Pattern 2: Push, mark by version, apply rejections

- Read pending rows from the three tables (patients, case_files, visits order) and release the lock before sending.
- **Batch:** at most 10 rows and about 512 KB of JSON, always at least 1 row. The server limits are verbatim `PUSH_MAX_ROWS = 25` and `PUSH_MAX_BYTES = 1024 * 1024` [VERIFIED: worker/src/schema.ts:5-6]. Deployed pushes of 25 rows measured exactly the 10 ms CPU limit (`01-09-SUMMARY.md`), so stay below 25 [ASSUMED: fewer rows gives more margin].
- **One push pass per cycle.** Do not loop until nothing is pending, or typing keeps it running.
- **Accepted:** `UPDATE t SET sync_status = 'synced' WHERE id = ?1 AND updated_at = ?2` with the `updated_at` that was pushed. This is success criterion 4.
- **Rejected:** feed the returned rows through the same upsert as a pull. The upsert condition is `WHERE excluded.updated_at >= {table}.updated_at` [VERIFIED: crates/core/src/sync.rs:80], so an edit made during the push stays `pending`, and a lost-response resend (identical row) ends `synced`. No message (D-06).
- **Serialization:** `Change` currently requires `seq`. Mark it `#[serde(default, skip_serializing)]`. The Worker's change object is `z.strictObject`, so a stray `seq` or `sync_status` fails the batch with 400 (`worker/src/schema.ts:53`). `Change` then parses `rejected` entries (`{table, id, row}`) too.
- Never build SQL from a table name the server sent; match `accepted` against the batch you sent.

**Tie-break (roadmap note): the copy already on the server wins.** Already true on both sides: the Worker updates only `WHERE excluded.updated_at > ${table}.updated_at` [VERIFIED: worker/src/sync.ts:15] and the PC applies `>=`. Nothing to build; add a test.

### Pattern 3: `updated_at` never goes backwards on a row

Apply to `save_visit`, `update_patient`, and later Phase 6 trash/restore.

```sql
-- in the SAVE upsert of visits.rs; update_patient uses its ?9 and patients.updated_at the same way
updated_at = max(excluded.updated_at,
    coalesce(strftime('%Y-%m-%dT%H:%M:%fZ', visits.updated_at, '+0.001 seconds'), ''))
```

Checked on this PC with SQLite 3.50.4 across about 28,000 instants: the result is the same 24-character format plus 1 ms, including year rollover; unparsable text such as the test fixtures' `'t'` gives NULL, hence `coalesce`. The app bundles 3.53 or later, so keep a Rust test for it.

This does not correct the clock (D-07). It only keeps a later edit of one row later than the version it replaces. It also gives every local version a distinct stamp, which the mark-synced guard relies on.

### Pattern 4: Refused rows (D-03)

The Worker returns verbatim `invalid_request` (400), `too_large` (413) and `constraint_violation` (409) from `worker/src/sync.ts`. Add `ServerError::Refused` for those three, only when the body is the Worker's own JSON (same captive-portal caution as `is_error` in `server.rs`).

| Batch result | Action |
|--------------|--------|
| no response, or 401 | stop the cycle |
| refused, or other server answer (500, 503 CPU overrun) | resend this batch one row at a time |
| single row refused | remember it as bad, continue |
| single row 5xx while another row in the pass succeeds | remember it as bad |
| 3 single rows in a row 5xx | stop: the server is failing, show Not syncing |

Keep bad rows in memory: `(table, id) -> (updated_at, when)`. Leave them out of batches; retry one alone when its `updated_at` changes, on Sync Now, or after 10 minutes. No migration; a restart simply retries. Get the name for the message by joining visit -> case file -> patient. The status must not count bad rows as "Syncing N", or the header never leaves yellow; D-08 still counts them as unsent.

### Pattern 5: Status object

Proposed shape (new names, the planner may rename):

```ts
interface SyncStatus {
  state: 'synced' | 'syncing' | 'offline' | 'notSyncing'
  reason: 'server' | 'recovery' | 'passwordChanged' | null
  pending: number                 // count_pending minus refused
  secondsSinceSync: number | null // from a monotonic clock, not the PC clock
  refused: string[]               // patient names
  clockWrong: boolean
  revision: number                // rises when pulled or rejected rows were applied
}
```

Order of precedence: no password in the session (`recovery` or `passwordChanged`) -> `notSyncing`; last cycle got no response and the internet check failed too -> `offline`; last cycle failed, or got no response while the internet works (D-10) -> `notSyncing` / `server`; `pending > 0` or first cycle not finished -> `syncing`; else `synced`.

**Offline against Not syncing (D-10):** any HTTP response that is not success = Not syncing. No HTTP response = ask `http://www.msftconnecttest.com/connecttest.txt`, the address Windows itself uses to see whether it is online: exactly "Microsoft Connect Test" means the internet works, so Not syncing; anything else means Offline. Checked on this PC on 2026-12-30: 200 with that text. It is plain http on purpose: nothing is sent, and it also answers when a wrong clock breaks TLS. Tests use a local stub server. Change `send` in `server.rs` so every `request.send()` error is `Unreachable`: today only `error.is_timeout() || error.is_connect()` is (line 137), so a dropped pooled connection would read as a server fault.

`obtain_token` returns `RetryLater` for both no-network and server fault [VERIFIED: crates/core/src/auth/service.rs:45-51 declares `Ready, PasswordRejected, RetryLater, NotApplicable`]. Make it `RetryLater(ServerError)` so the status can tell them apart. On `Unauthorized` from push or pull, clear the session token so the next cycle logs in again; that is how a password reset is detected.

### Pattern 6: The D-decisions on screen

- **D-02:** no new core method. `login_with_password` already works while unlocked: it checks the local hash, else asks the server, and replaces the session. Show a dialog with `PasswordField`, call `adapter.loginWithPassword`, then `setSession`, then `syncNow`. The screen name stays `home`, so `App.vue` does not navigate and an open visit is not disturbed. Update the two notice texts in `HomeView.vue` ("...until you next log in with the password", "Next time you open the app...").
- **D-04:** do not map changed rows to screens. When `revision` changes, the open view re-reads what it shows (`listVisits`, `getPatient`, `listRecentPatients(0, shownCount)`) and compares; show Refresh only on a difference. The echo of this PC's own pushes then shows nothing. Exclude the visit being written from the comparison and from the refresh, and keep an unstored new card.
- **D-05:** `VisitEditor` saves only when its draft differs from what it last wrote, so a pulled newer row is not overwritten until the doctor types. Then all three boxes and the date are saved from the card, which is row-level newest-wins. **Discretion recommendation:** on card close, and before mounting the editor on Edit, re-read that visit and replace it in the list. Closing without typing then shows the other unit's text, the same as both databases.
- **D-07:** skew = `|midpoint of request send/receive - server_time|`, updated on every push and pull. Recommend a 2-minute threshold; hide the banner when it falls back under.
- **D-08:** in the page. After `mayClose()` (editor flush) returns true and the session is unlocked and `pending + refused > 0`: call `syncNow()` whenever the session has a password, also when the last state was offline, because that state can be half a minute old; show the dialog as UI-SPEC screen 6 says. A session that is not unlocked closes without asking (D-11). Reuse one pending promise, because every further click on the window X calls the handler again (Phase 3 does the same in `VisitEditor`). Tauri destroys the window after the handler resolves unless `preventDefault()` was called [CITED: github.com/tauri-apps/tauri, packages/api/src/window.ts].
- **D-09:** two guards. In `PatientFormView.save`, return to the case file without calling `updatePatient` when the form equals `opened` (this covers a row pulled while the form was open). In `update_patient`, add `AND (full_name IS NOT ?2 OR ...)` for values equal after cleaning, and keep "patient not found" an error rather than treating 0 changed rows as one.

### Anti-Patterns to Avoid
- Marking rows synced by id alone after a push.
- Holding the database lock while sending, or pushing from the save commands.
- Using the PC time as the pull cursor or for "synced X mins ago".
- A retry loop that keeps sending the same refused batch.
- Reloading a list or the open visit without a click.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead |
|---------|-------------|-------------|
| Merge of a server row into local | a second apply path for `rejected` | the existing `upsert` in `sync.rs` |
| Paging the download | a new loop | factor the loop in `ClinicCore::download` to take a start cursor and keep the raw `ServerError` |
| Pending count | a counter kept by writes | `count_pending` (`db.rs:56`) |
| Token renewal | a new login path | `obtain_token` |
| Outbox or change-log table | new tables | the `sync_status` column |
| Status push events | emit/listen wiring | polling |

## Common Pitfalls

1. **Edit stamped older than the row** (clock ahead elsewhere): typed text is silently replaced. See Pattern 3. Test by storing a visit with `updated_at` an hour ahead, saving, and asserting the new stamp is greater.
2. **Stale card edited after a pull:** see D-05 above.
3. **One refused row blocks all sync:** see Pattern 4.
4. **CPU overrun looks like a server fault:** Error 1102 is an HTML page, not the Worker's JSON. The one-by-one fallback is what gets past it.
5. **No-op patient save overwrites the other unit:** the Rust guard alone does not cover a pull that arrives while the form is open.
6. **Unreadable pulled page stalls pull for good** (unknown table, constraint). Push still works because it runs first; the status must show Not syncing, not Synced.
7. **A badly wrong clock can break TLS**, which shows as Not syncing (the internet check is plain http) and never reaches the D-07 banner [ASSUMED].
8. **Existing tests that this phase will break:**
   - `PatientFormView.test.ts`, "an unchanged age above 120 can be saved...": asserts `update` is called for a form equal to what opened; the D-09 guard skips it.
   - `service_tests.rs:526`: asserts `TokenOutcome::RetryLater`.
   - `service_tests.rs` `Fake`: must implement `push` once it is in the trait.
   - `shell-components.test.ts:17`: mounts `AppHeader` with no adapter and reads `header > *` as the unit name.
   - `begin_setup` in `service.rs` lists `ServerError` variants, so a new variant needs an arm.
9. **Header is not sticky:** on a scrolled case file the indicator is out of view while writing. Leave placement to the UI-SPEC, but decide it there.

## Cloudflare Quota Check (roadmap planning note)

Free limits: 5 million rows read and 100,000 rows written per day, reset 00:00 UTC; queries fail once exceeded; an index adds a written row per write that touches it [CITED: developers.cloudflare.com/d1/platform/pricing]. 100,000 Worker requests per day, 10 ms CPU per request [CITED: developers.cloudflare.com/workers/platform/limits]. 500 MB per database, 2 MB per row [CITED: developers.cloudflare.com/d1/platform/limits].

Estimate at 300 new patients a day, the worst case [ASSUMED: index accounting and 5 minutes of writing per visit]:

| Item | Per day | Limit |
|------|---------|-------|
| Rows written: first upload of patient, case file, visit with counter updates (about 16 each) | about 4,800 | |
| Rows written: visit re-sent each cycle while written (10 x about 4) | about 12,000 | |
| **Total written** | **about 17,000** (about 50,000 if each visit is open 3 times longer) | 100,000 |
| Rows read: 2 PCs x 2 pulls a minute x 12 h, token check, echoes | under 50,000 | 5,000,000 |
| Requests: pulls plus pushes, both PCs | under 15,000 | 100,000 |

Within limits with room to spare. Pull queries use the `seq` index, already asserted by `worker/test/paging.test.ts`. A database filling toward 500 MB in a few years was noted in Phase 1 and is unchanged by this phase. A daily-limit error arrives as a 500 and shows as Not syncing.

## Runtime State

Not a rename phase. One related check: rows written before sync exists are all `pending` and go up on the first cycle, and cannot be deleted until Phase 6. Read on this dev PC (read-only): the installed app's database has 0 pending rows; the dev database has 2 patients, 2 case files and 5 visits pending, which only reach a local Worker (debug builds use `http://127.0.0.1:8787`, `src-tauri/build.rs`).

## Code Examples

### Accepted rows
```rust
// table is one of the fixed literals, taken from the batch that was sent
let sql = format!("UPDATE {table} SET sync_status = 'synced' WHERE id = ?1 AND updated_at = ?2");
tx.execute(&sql, params![id, pushed_updated_at])?;
```

### Wire types
```rust
Visits { #[serde(default, skip_serializing)] seq: i64, row: Visit },   // same for the other two

#[derive(Deserialize)]
pub struct PushResult {
    pub accepted: Vec<RowRef>,   // { table, id }
    pub rejected: Vec<Change>,   // { table, id, row }; the extra id is ignored
    pub server_time: String,
}
```

## Suggested Plan Slices

1. Core engine: push, mark, reject, pull, monotonic stamp, tie and refused rows, with two-PC tests against a fake server; one real-Worker round trip.
2. Sync thread, status, header states, Sync Now (criteria 1, 2, 5).
3. D-02, D-03 and D-07 messages.
4. D-04/D-05 refresh, D-08 close question, D-09, Windows two-PC check.

Run `/gsd-ui-phase 4` before planning the UI tasks: the phase has UI and no UI-SPEC.

## Environment Availability

| Dependency | Available | Version | Fallback |
|------------|-----------|---------|----------|
| Node | yes | 24.15.0 | - |
| npm | yes | 11.12.1 | - |
| cargo | yes | 1.101.0 | - |
| wrangler (local Worker) | yes, in `worker/node_modules` | 4.177.0 pinned | - |
| Second Windows 11 PC | not checked, needs the user | - | two `ClinicCore`s in tests; optionally a debug-only env var in `lib.rs` that changes the dev identifier, giving a second app copy its own data folder and single-instance lock |

Simulating states on one PC: stop the local Worker with the internet on for Not syncing (D-10), and switch the network off as well for Offline; start the Worker without `JWT_SECRET` for a 500 (Not syncing).

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | cargo test (core), Vitest 5.1.2 (web and Worker), `node --test` (scripts) |
| Config file | `vitest.config.ts`, `worker/vitest.config.ts` |
| Quick run command | `cargo test -p icmed-core sync` or `npx vitest run <file>` |
| Full suite command | `npm run verify` |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|--------------|
| REQ-offline-operation | Saves succeed with the server unreachable; next cycle sends everything, pending 0 | unit | `cargo test -p icmed-core sync` | Wave 0 |
| REQ-cross-unit-sync | Two cores, one fake server: patient and formatted visit appear at the other | integration | same | Wave 0 |
| REQ-cross-unit-sync | Older edit uploaded later loses on both; equal stamps keep the server copy | integration | same | Wave 0 |
| REQ-cross-unit-sync | Row edited while the push is held stays pending and arrives with final text | integration | same | Wave 0 |
| REQ-cross-unit-sync | Edit after pulling a future-stamped row still wins | unit | same | Wave 0 |
| REQ-cross-unit-sync | One refused row: the rest sync, it stays pending and is named | unit | same | Wave 0 |
| REQ-cross-unit-sync | Real Worker accepts the Rust push body and returns a rejection Rust parses | integration | `node scripts/core-integration.mjs` | extend `crates/core/tests/worker_integration.rs` |
| REQ-sync-status | State precedence, each failure kind | unit | `cargo test -p icmed-core sync_status` | Wave 0 |
| REQ-sync-status | Header text per state, Sync Now calls the adapter | component | `npx vitest run src/components` | Wave 0 |
| D-04/D-05 | Refresh notice only on a real difference; open box untouched; Edit re-reads | component | `npx vitest run src/components/VisitList.test.ts` | extend |
| D-08 | Close asks only when rows stay unsent; repeated X asks once | component | `npx vitest run src/App.test.ts` | extend |
| D-09 | Unchanged save keeps `updated_at` and `synced` | unit + component | `cargo test -p icmed-core patients` | extend |
| Criteria 1, 2 | Real network off and on, two PCs | manual | checklist in `docs/windows-checklist.md` | add section |

### Sampling Rate
- **Per task commit:** the quick command for the touched side.
- **Per wave merge:** `npm run verify`.
- **Phase gate:** `npm run verify` and `node scripts/core-integration.mjs` green before `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] Fake server with `push` (keeps rows, newest wins, tie keeps stored, pull by seq) and a hook to hold or refuse a push; extend `service_tests::Fake`, which already has a `Barrier` hold.
- [ ] Helper that sets up two `ClinicCore`s for `vasna` and `vadodara` on that fake.
- [ ] `MemoryAdapter.getSyncStatus` / `syncNow` with a settable status.
- [ ] No framework install needed.

## Security Domain

| ASVS Category | Applies | Control |
|---------------|---------|---------|
| V2 Authentication | yes | Reuse `login_with_password` for D-02; server lockout unchanged |
| V3 Session Management | yes | Token stays in Rust memory; drop it on 401 |
| V4 Access Control | yes | `requireToken` on `/sync/*`, unchanged. Either unit may edit any record by design |
| V5 Input Validation | yes | Worker zod schemas; serde on responses; fixed table and column names in SQL |
| V6 Cryptography | yes | TLS through `native-tls`; `HttpServerApi::new` refuses non-loopback http and redirects |

| Threat | STRIDE | Mitigation |
|--------|--------|------------|
| Patient data or token in logs or errors | Information disclosure | No logging of rows; refused-row names go only into the status, not into `CoreError` |
| Captive portal answering for the Worker | Spoofing | Act on 4xx only when the body is the Worker's JSON |
| Server-supplied table name used in SQL | Tampering | Match against the sent batch or the `Change` enum |
| Endless resend draining the daily quota | Denial of service | Refused set, one pass per cycle, stop after 3 failures |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Withdrawn: D-10 settles it with a check of a second address | Pattern 5 | - |
| A2 | 10 rows per push has more CPU margin than 25 | Pattern 2 | Some pushes hit 1102; the one-by-one fallback still gets them through |
| A3 | D1 counts the text primary-key index as a written row; visits are written for about 5 minutes | Quota Check | Estimate shifts; margin is several times over |
| A4 | A very wrong PC clock fails TLS | Pitfall 7 | Banner would work after all; no plan change |

## Open Questions (RESOLVED)

1. **A server that does not answer at all: Offline or Not syncing?**
   - What we know: the user put "server down" under Not syncing. A server answering with errors can be told apart. No response at all looks the same as no internet without probing a second address.
   - What's unclear: whether showing Offline in that case is acceptable.
   - Resolved by D-10: Not syncing while the internet works. The app checks a second address when the server is silent (04-01 task 2, 04-02 task 1). This replaces the recommendation not to add a probe.
2. **Closing on the login screen with unsent rows from an earlier run: ask or close?**
   - What we know: a locked app cannot send, and no changes can be made there.
   - What's unclear: the decision about closing does not say.
   - Resolved by D-11: it closes without asking (04-07 task 2).

## Sources

### Primary (HIGH confidence)
- Repository source read this session: `worker/src/{sync,schema,auth}.ts`, `worker/migrations/0001_initial.sql`, `crates/core/src/**`, `src-tauri/src/{lib,commands}.rs`, `src/{App.vue,adapters,components,views}`, phase 1-3 planning files.
- Local checks: SQLite stamp expression; pending-row counts; tool versions.

### Secondary (MEDIUM confidence)
- https://developers.cloudflare.com/d1/platform/pricing/
- https://developers.cloudflare.com/d1/platform/limits/
- https://developers.cloudflare.com/workers/platform/limits/
- https://github.com/tauri-apps/tauri (`packages/api/src/window.ts`, dev branch)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - nothing new.
- Architecture: HIGH - built on code read this session; none of the new design has been run yet.
- Pitfalls: HIGH for the code-derived ones, MEDIUM for CPU and clock behaviour.

**Research date:** 2026-12-30
**Valid until:** 30 days (Cloudflare limits are the part that can move)
