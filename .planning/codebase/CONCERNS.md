---
last_mapped_commit: 5276ddb3812a606782b4d314853015d66ec4b809
last_mapped_at: 2027-01-01
---
<!-- refreshed: 2027-01-01 -->
# Codebase Concerns

**Analysis Date:** 2027-01-01

## Tech Debt

**Phase 6 review follow-ups still open (product decisions):**
- Issue: Restoring a visit row whose case file was just deleted at the other unit still reports "Restored the visit of ...", while the visit stays hidden until the case file is restored too. The wording or the behaviour needs a decision.
- Files: `src/views/TrashView.vue`, `crates/core/src/trash.rs`
- Impact: The doctor can believe a visit is back when it is not visible. No data is lost.
- Fix approach: Choose new wording ("Restored. Its case file is still in Trash") or restore the case file with the visit. Source: `.planning/milestones/v1.0-phases/06-recovery-printing-and-clinic-day-check/06-REVIEW-FIX.md`.

- Issue: A visit trashed before its case file is not listed on its own while the case file is in Trash.
- Files: `crates/core/src/trash.rs`, `src/views/TrashView.vue`
- Impact: Some deleted visits are reachable only through the case file row.
- Fix approach: Follow UI-SPEC screen 5 or amend it; then list the visit under its case file.

**Server password hash rule written twice:**
- Issue: `worker/src/password.ts` and `scripts/account.mjs` each implement `sha256(salt bytes || utf8 password)` (D-18). The local Argon2id hash in `crates/core/src/auth/credentials.rs` is separate and need not match.
- Files: `worker/src/password.ts`, `scripts/account.mjs`
- Impact: Changing one without the other makes newly created accounts fail to log in. The rule is tied together only by a comment.
- Fix approach: Add a shared test vector that checks both.

**Very large modules:**
- Issue: `crates/core/src/patients.rs` (about 2,400 lines including tests), `crates/core/src/visits.rs` (about 890), `crates/core/src/sync.rs` (about 800) and `src/components/VisitEditor.vue` (about 540) combine several responsibilities.
- Files: `crates/core/src/patients.rs`, `crates/core/src/visits.rs`, `crates/core/src/sync.rs`, `src/components/VisitEditor.vue`
- Impact: Review and change risk is high; the phase 6 review still found a critical issue in the UI layer.
- Fix approach: Split by feature (search, duplicate check, rows) when next touched. Do not refactor without tests.

**Unwrap and expect in production paths:**
- Issue: Non-test code calls `unwrap()` or `expect()` on startup and time conversion. `src-tauri/src/lib.rs:82` panics on startup failure. `crates/core/src/time.rs:6, 56, 65` unwrap on fixed-offset and local-time conversion (the IST offset is constant, so low risk).
- Files: `src-tauri/src/lib.rs`, `crates/core/src/time.rs`
- Impact: A panic closes the app without a message to the doctor.
- Fix approach: Return errors through `crates/core/src/error.rs` where the result reaches the UI.

**Type escape hatches in the UI and Worker:**
- Issue: 13 occurrences of `: any` or `as any` outside tests in `src/` and `worker/src/`.
- Files: search with `grep -rn "as any" src worker/src`
- Impact: Shape mismatches between the Worker and the client pass the compiler.
- Fix approach: Type the API responses with the shared schemas in `worker/src/schema.ts`.

## Known Bugs

**Restore with a case file deleted elsewhere (see Tech Debt above):**
- Symptoms: "Restored" is shown, but the visit is not on screen.
- Files: `src/views/TrashView.vue`, `crates/core/src/trash.rs`
- Trigger: Unit A deletes a visit; unit B deletes the case file; unit A presses Restore on the visit row before Refresh.
- Workaround: Restore the case file, then the visit.

**Fixed in phase 6 and verified in code (no longer open):** a printed case file that left out a restored visit (`src/components/VisitList.vue` clears `gone` in `close()`); backup files carrying `backup_failed = 1` (`crates/core/src/backup.rs` removes the flag from the copy); `backup.tmp` left after failure (`crates/core/src/backup.rs` removes it on error); stale print sheet on the context menu (`src/components/PrintSheet.vue` clears on `contextmenu`); clinic-day check passing for one PC's two files (`scripts/clinic-day.mjs` compares `clinic_id`); future-dated backups (`crates/core/src/backup.rs` ignores dates after today).

## Security Considerations

**Login lockout is per username and can be used to lock out a doctor:**
- Risk: Anyone who knows a username can lock it for 15 minutes with 10 wrong passwords (`worker/src/auth.ts`: `MAX_FAILURES = 10`, `LOCK_MS`). There is no per-IP limit.
- Files: `worker/src/auth.ts`
- Current mitigation: Same 401 for unknown and wrong passwords; constant-time compare with a dummy salt; the lock lasts 15 minutes. Login works offline, so the daily work continues.
- Recommendations: Accepted as R-01 and R-07 in `.planning/milestones/v1.0-phases/01-foundation-and-unit-login/01-SECURITY.md`. Revisit if the public API sees abuse; a Cloudflare rate-limit rule on `/auth/login` would add per-IP limits.

**Fast password hash on the server:**
- Risk: The Worker hashes with one SHA-256 round (`worker/src/password.ts`). If the D1 database leaks, offline guessing is cheap. Accepted as R-10 (user decision).
- Files: `worker/src/password.ts`, `worker/src/auth.ts`
- Current mitigation: Random salts per user; no password minimum length (R-09, accepted by user). Known trade-off.
- Recommendations: Move the Worker to a slow KDF if the Workers CPU budget allows (Argon2 is too heavy; PBKDF2 with a tuned iteration count is the practical option). Add a minimum password length at account creation in `scripts/account.mjs`.

**Local database is unencrypted:**
- Risk: `clinic.db` and the backups in `%LOCALAPPDATA%\com.icmed.clinic\backups` hold real patient records in plain SQLite. Anyone who copies them reads the data. Accepted as R-02 (decision D-09).
- Files: `crates/core/src/db.rs`, `crates/core/src/backup.rs`, `docs/restore-backup.md`
- Current mitigation: Windows account protection; the restore guide asks for BitLocker on any USB stick (`docs/windows-checklist.md`, C9).
- Recommendations: Encrypt at rest (SQLCipher) in a later milestone, or document the requirement for BitLocker on the PC.

**Content-Security-Policy allows inline styles:**
- Risk: `src-tauri/tauri.conf.json` sets `style-src 'self' 'unsafe-inline'`. Script is limited to `'self'`, so this is low risk.
- Files: `src-tauri/tauri.conf.json`
- Current mitigation: `script-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`.
- Recommendations: Remove `'unsafe-inline'` if Vue does not need it; check with the built app.

**Rich text is sanitized by an allowlist, but three `v-html` sites depend on it:**
- Risk: Any new `v-html` that skips `sanitize` would render pulled text from the other unit unchecked.
- Files: `src/rich-text.ts` (allowlist), `src/components/VisitCard.vue:41`, `src/components/VisitEditor.vue:351`, `src/components/PrintSheet.vue:119`
- Current mitigation: All three call `sanitize()`; tests in `src/rich-text.test.ts`.
- Recommendations: Add a lint rule or test that fails on any `v-html` not wrapped in `sanitize(`.

**Clock-based conflict resolution:**
- Risk: The newer timestamp wins (`crates/core/src/sync.rs`). A PC with its clock far ahead overwrites later edits from the other unit. Accepted as T-04-12 (D-07). The app warns the doctor (`src/components/AppHeader.vue`).
- Files: `crates/core/src/sync.rs`, `crates/core/src/visits.rs`, `crates/core/src/patients.rs`
- Current mitigation: Warning when the clock is wrong; the Worker uses server time for token life only.
- Recommendations: Compare against the server time on each sync and refuse to stamp edits when the skew is large.

**Public Worker with observability enabled:**
- Risk: `worker/wrangler.jsonc` enables `workers_dev` and observability. The API is reachable by anyone with the URL. Observability is on, so request data goes to Cloudflare's logs.
- Files: `worker/wrangler.jsonc`, `worker/src/index.ts`
- Current mitigation: The error handler logs the route and error name only (`worker/src/index.ts`); bodies are not logged.
- Recommendations: Confirm that observability logs do not store request bodies; add a custom domain with WAF rules.

**Unsigned installer and debug port:**
- Risk: No code-signing certificate (R-06). WebView2 debug port is open on debug builds (R-08).
- Files: `src-tauri/tauri.conf.json`, `src-tauri/build.rs`
- Current mitigation: SHA-256 recorded; release builds refuse a non-https server address (`src-tauri/build.rs`).
- Recommendations: Buy a signing certificate before wider rollout.

## Performance Bottlenecks

**Worker CPU on the free plan:**
- Problem: A push is close to the Cloudflare free-plan CPU limit.
- Files: `worker/src/sync.ts`, `worker/src/schema.ts` (`PUSH_MAX_BYTES`, push row limit)
- Cause: Every push parses and validates the batch; the limit is 25 rows per push, with 10 ms as the highest captured time and no margin (T-01-37).
- Improvement path: Keep the limit; move to the paid plan if sync slows or fails under the clinic day load.

**Sync batching on the client:**
- Problem: Batches are capped at 10 rows and 512 KB (`crates/core/src/sync.rs:18-19`), so a large backlog takes several cycles.
- Files: `crates/core/src/sync.rs`
- Cause: Failed batches split and retry; one pass per cycle and a 10-minute retry (`sync.rs:21-23`).
- Improvement path: Measure on the clinic day before tuning.

## Fragile Areas

**Sync conflict handling:**
- Files: `crates/core/src/sync.rs`, `crates/core/src/auth/service.rs`, `worker/src/sync.ts`
- Why fragile: Three paths (held push, refused rows, pulled rows) interact. Tests cover these (`crates/core/src/sync_tests.rs`), but the lock order is documented only in a comment (`sync.rs:57`).
- Safe modification: Add a test for each new path before changing it; keep the lock order (cycle, session, db, sync).
- Test coverage: Unit tests exist; the Worker integration test (`crates/core/tests/worker_integration.rs`) and the app smoke test were not run in the 04 security review.

**Visit editor and card states:**
- Files: `src/components/VisitList.vue`, `src/components/VisitEditor.vue`, `src/views/CaseFileView.vue`
- Why fragile: A card open for writing must not be replaced by a pulled row (T-04-17, T-04-18). Two phase-6 bugs came from state that outlived the card (`gone`, `page`).
- Safe modification: Change state only in `close()` or its equivalent; add a test using the delete, Done, restore sequence.
- Test coverage: `src/components/VisitList.test.ts`, `src/components/PrintSheet.test.ts`.

**Backup and restore:**
- Files: `crates/core/src/backup.rs`, `docs/restore-backup.md`
- Why fragile: A restored backup must not carry state from the day it was taken. Recent fixes (WR-01, WR-02) show how easy this is to break.
- Safe modification: Run `backup.rs` tests after any change to `app_meta` keys.
- Test coverage: Tests at `crates/core/src/backup.rs:179` and following.

## Scaling Limits

**Single clinic pair, single Worker database:**
- Current capacity: Two units, one D1 database (`icmed`) and a staging database (`icmed-staging`) configured in `worker/wrangler.jsonc`.
- Limit: Patient and visit tables grow without archiving; all rows sync to both PCs.
- Scaling path: Add pagination or date-based pull windows before the row count grows large. Worker pull is already capped (`PULL_MAX_ROWS` in `worker/src/schema.ts`).

**Free-plan quotas:** D1 and Workers free-plan limits apply (see the Performance section). Sync slows first.

## Dependencies at Risk

**Tauri v2 and WebView2:**
- Risk: The desktop shell depends on WebView2 behaviour for print and context menu (WR-03 fix relies on `contextmenu` events).
- Files: `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs`, `src/components/PrintSheet.vue`
- Impact: A WebView2 update could change print dialog events.
- Migration plan: Check the print flow in the real window after each WebView2 update (not yet done; the phase 6 fix report says it was not checked by hand).

## Missing Critical Features

**Off-device backup:**
- Problem: Backups are written only to the PC's own folder (`crates/core/src/backup.rs`). If the PC fails, local copies fail with it; the D1 copy is the only other one.
- Blocks: Disaster recovery without a manual USB copy (`docs/restore-backup.md`).

**Clinic day not yet proven:**
- Problem: The success metric (full working day at both units, offline, with every visit synced) is not proven. The user deferred it on 2027-01-01 (`.planning/todos/pending/2027-01-01-run-the-clinic-day.md`).
- Blocks: Sign-off of the milestone and the installer rollout to the clinics.

**Code signing:** see Security Considerations.

## Test Coverage Gaps

**Worker integration and app smoke tests:**
- What's not tested: The Worker integration test and `scripts/app-smoke.mjs` were not run in the last security review (`04-SECURITY.md`). The phase 6 review did not run Rust, Worker or app tests.
- Files: `crates/core/tests/worker_integration.rs`, `scripts/app-smoke.mjs`, `worker/test/*.test.ts`
- Risk: Regressions in sync and the deploy path go unnoticed.
- Priority: High

**Windows-only behaviour:**
- What's not tested: Installer, data folder under `%LOCALAPPDATA%`, printing from WebView2, file-lock behaviour during backup. Covered only by the manual checklist `docs/windows-checklist.md`; manual checks are left unticked until run.
- Files: `docs/windows-checklist.md`, `docs/recheck.md`
- Risk: Bugs that appear only on a clinic PC.
- Priority: High

**Concurrent edits across units:**
- What's not tested automatically: Two units editing the same visit at the same time under real network conditions. Covered by Rust unit tests (`crates/core/src/sync_tests.rs`); no live two-PC run is recorded.
- Files: `crates/core/src/sync_tests.rs`
- Risk: Last-write-wins surprises in the field.
- Priority: Medium

**Staging build:**
- What's not tested: `docs/recheck.md` records that the staging build was handed to both PCs and then deleted. The release build path (`src-tauri/build.rs`, `api-url.txt`) is checked only by reading the code.
- Files: `src-tauri/build.rs`, `src-tauri/api-url.txt`, `docs/recheck.md`
- Risk: A staging or debug build reaching production records.
- Priority: Medium

---

*Concerns audit: 2027-01-01*
