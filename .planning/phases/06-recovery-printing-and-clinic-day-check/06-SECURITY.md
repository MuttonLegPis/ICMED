---
phase: "06"
slug: "recovery-printing-and-clinic-day-check"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2027-01-01"
---

# Phase 06 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.
> Checked at ASVS level 1: mitigations were located in the code, git history, built files and local wrangler logs. The audit ran no tests or builds and did not contact a server. The clinic day (06-09 Tasks 2 and 3) is deferred.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| page to core | Ids, group ids and settings text come from the page | Ids, free text |
| PC to Worker | A PC, or a restored database, can send old rows | Patient records |
| other PC to this page and paper | Names and notes written elsewhere are shown and printed | Untrusted markup |
| app to disk and paper | Backups and printouts are further copies | Patient records |
| dev machine to live server | One word separates staging from live | Deploys, test data |
| clinic backups to dev PC | The clinic-day proof reads real records (not yet run) | Patient records |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Status | Evidence |
|-----------|----------|-----------|----------|-------------|--------|----------|
| T-06-01 | Tampering | A stored note runs as HTML on Trash | high | mitigate | CLOSED | `NotePreview.vue` shows `plainText(sanitize())` as text; `TrashView.vue` interpolates names; hostile-markup test `TrashView.test.ts:239` |
| T-06-02 | Denial of service | A record deleted by mistake or for good | high | mitigate | CLOSED | `DeleteDialog` for both deletes (`CaseFileView.vue:204`, `VisitList.vue:332`); `UPDATE` only (`trash.rs:12-34`); transaction (`trash.rs:147-155`); no hard delete of patient rows in app or Worker |
| T-06-03 | Elevation of privilege | A locked app deletes, restores or lists | high | mitigate | CLOSED | `new_row_meta` first (`trash.rs:135,145,162,175`); test `a_locked_app_deletes_restores_and_lists_nothing` |
| T-06-04 | Information disclosure | Names or notes in logs or errors | medium | mitigate | CLOSED | No logging in commands or core; error is code and count (`commands.rs:15-33`); no `Debug` on Trash types |
| T-06-05 | Tampering | A stale edit undoes a delete, or a stale delete a restore | high | mitigate | CLOSED | `moved` rule (`worker/src/sync.ts:19-28`); local guard (`crates/core/src/sync.rs:536`); tests in `worker/test/sync.test.ts` and `worker_integration.rs:279-291` |
| T-06-06 | Denial of service | A skipped row is sent again for ever | medium | mitigate | CLOSED | Local guard is the same predicate as `moved`; Worker deployed first (T-06-24) |
| T-06-07 | Tampering | SQL built from names in a pushed row | high | mitigate | CLOSED | Names only from the strict schema (`schema.ts:68-78`); values bound (`sync.ts:66`) |
| T-06-08 | Denial of service | Longer statements reach the CPU limit | medium | mitigate | CLOSED | Statements built once (`sync.ts:32`) |
| T-06-09 | Information disclosure | One unit's header reaches the other | low | mitigate | CLOSED | `clinic_settings` is in no sync code and not on the Worker; test `nothing_waits_to_be_sent_and_a_locked_app_does_nothing` |
| T-06-10 | Tampering | Blanks or half a header stored | medium | mitigate | CLOSED | Form only after a load (`SettingsView.vue:115`, guard `:79`); transaction (`settings.rs:57-61`); both tested |
| T-06-11 | Denial of service | Very long header text | low | mitigate | CLOSED | `maxlength` 200/1000/64 (`SettingsView.vue`); same limits in core (`settings.rs:44-55`) |
| T-06-12 | Tampering | Typed text lost under a delete | high | mitigate | CLOSED | Save writes into trashed rows (`visits.rs:94`); card kept (`VisitList.vue:110-130`); tests `VisitList.test.ts:859`, `VisitEditor.test.ts:1101` |
| T-06-13 | Repudiation | "Saved" shown for refused text | medium | mitigate | CLOSED | `VisitEditor.vue` `write()`: "saved" only after `saveVisit` resolves, else "failed" |
| T-06-14 | Information disclosure | Backups are not encrypted | medium | accept | CLOSED | R-06-01 |
| T-06-15 | Tampering | A path becomes SQL text | medium | mitigate | CLOSED | `VACUUM INTO ?1` (`backup.rs:106-108`) |
| T-06-16 | Denial of service | Only good copies removed, or backups stop unnoticed | high | mitigate | CLOSED | Mark set first, clean-up only after success (`backup.rs:87-100`), newest seven kept (`:154`); banner (`AppHeader.vue:34-51`) |
| T-06-17 | Tampering | An old log applied to a restored file | high | mitigate | CLOSED | `docs/restore-backup.md` step 3 moves all three files; `restore()` at `worker_integration.rs:414` follows it |
| T-06-18 | Information disclosure | Complain, Footnote or another patient's sheet on paper | high | mitigate | CLOSED | Only `.print-sheet` prints (`print.css`); sheet holds Treatment only and goes with the case file (`PrintSheet.vue`); `PrintSheet.test.ts:123,174,186` |
| T-06-19 | Tampering | A note or name runs as HTML or breaks page rules | high | mitigate | CLOSED | `sanitize` for Treatment, interpolation for the rest, no `v-bind()` in CSS; `PrintSheet.test.ts:156` |
| T-06-20 | Information disclosure | Invented patients reach real records | high | mitigate | CLOSED | Smoke test on a local Worker (`app-smoke.mjs:535`); debug builds default to localhost (`build.rs`); hand checks on staging; clinic day writes no test records |
| T-06-21 | Information disclosure | The proof prints names or notes | high | mitigate | CLOSED | `clinic-day.mjs` prints counts only; `clinic-day.test.mjs` checks every output; part of `verify:web` |
| T-06-22 | Tampering | Live server changed by mistake | high | mitigate | CLOSED | `checkTarget` and `--env staging` (`smoke.mjs`); wrangler logs from phase planning on: live Worker only read until the release deploy, no API call to the live database |
| T-06-23 | Information disclosure | Token or passwords in output or checklist | high | mitigate | CLOSED | No script prints one; password prompt hidden (`account.mjs`); none found in tracked files |
| T-06-24 | Denial of service | New app meets the old server | high | mitigate | CLOSED | Wrangler log: live deploy 2027-01-01 22:25:46 IST (version `87e6730a`); installer written 22:27:11; release exe holds only the live address |
| T-06-25 | Information disclosure | Clinic backups stay on the dev PC | high | mitigate | CLOSED (not exercised) | No copy made: Tasks 2-3 deferred, and `v1.0.0-beta` makes no backups. Proof prints numbers only; deletion is checklist C11. Register again with the clinic day |
| T-06-26 | Repudiation | Unclear which build was tested | low | mitigate | CLOSED | Checklist table; tag `v1.0.0-beta.1` is `574da84`; installer SHA-256 matches |
| T-06-27 | Tampering | Case file half deleted or restored | high | mitigate | CLOSED | One transaction each (`trash.rs:147-155, 164-168`); tests with a failing write |
| T-06-28 | Elevation of privilege | A locked app deletes a case file | high | mitigate | CLOSED | Session check first (`trash.rs:145`); tested |
| T-06-29 | Tampering | A restored database brings deleted records back | high | mitigate | CLOSED | Deletion columns follow `moved` only (`sync.ts:24-27`); tests `worker_integration.rs:440, 516` |
| T-06-30 | Tampering | A build with another address reaches real records | high | mitigate | CLOSED | First staging build (blob in `f1daad2`) matches the checklist SHA-256 and holds only the staging address. The recheck build (`2bb4ed56...`) was searched the same way before it was deleted: staging address only (`docs/recheck.md`) |
| T-06-SC | Tampering | npm and cargo installs | high | mitigate | CLOSED | No package added or upgraded: two crate version numbers, one script line, one rusqlite feature removed; Worker lockfile unchanged |

*Status: open · closed*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on (high) count toward threats_open*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| R-06-01 | T-06-14 | Backups sit beside `clinic.db` with the same protection; the user chose no encryption (Phase 1, D-09). `docs/restore-backup.md` forbids carrying them away; the one exception is the clinic-day proof (checklist C9, BitLocker stick, deleted in C11) | User (D-09), `06-05-PLAN.md` | 2027-01-01 |

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2027-01-01 | 31 | 31 | 0 | gsd-security-auditor (L1) |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2027-01-01
