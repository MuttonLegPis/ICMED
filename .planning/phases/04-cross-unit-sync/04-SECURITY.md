---
phase: "04"
slug: "cross-unit-sync"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-30"
---

# Phase 04 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.
> Checked at ASVS level 1: mitigations were located by reading and searching the code. Tests were run for the listed suites only; the Worker integration test, the app smoke test and the Windows checklist were not run.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| PC to Worker | Patient rows and the token leave the PC | Patient records, credentials |
| Worker answer to clinic.db | Accepted, rejected and pulled rows change local records | Patient records |
| PC to a second internet address | Internet check request to a fixed host | None (bare GET) |
| core status to page | Counts and patient names leave the core for the header | Patient names |
| webview to Rust commands | Two new commands, without arguments | None |
| PC clocks to the winner rule | Each PC decides the time its edits carry | Timestamps |
| person to unlocked app | A password is typed while records are open | Credentials |
| pulled records to the open page | Text from the other unit reaches an open card | Untrusted markup |
| page to app window | The page decides whether the window may close | None |
| environment to app start | A variable chooses the data folder of a development build | Local data path |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Status | Evidence |
|-----------|----------|-----------|----------|-------------|--------|----------|
| T-04-01 | Tampering | Newer local edit marked synced by an older answer | high | mitigate | CLOSED | `crates/core/src/sync.rs:418-421`; test `sync_tests.rs:292` (held push) |
| T-04-02 | Tampering | Server-supplied table or column name used in SQL | high | mitigate | CLOSED | Literal names (`sync.rs:285-291, 372, 446-492`); accepted rows matched against the batch (`sync.rs:410-423`); test `sync.rs:710` |
| T-04-03 | Information disclosure | Token or patient rows in logs, errors or the page | high | mitigate | CLOSED | No logging in `crates/core/src` or `src-tauri/src`; `commands.rs:15-33` returns code and count only; `ServerError` holds no data (`server.rs:62-76`); `Secret` hides itself (`server.rs:40-44`, test `server.rs:587`) |
| T-04-04 | Information disclosure | Rows sent in clear or to another host | high | mitigate | CLOSED | `server.rs:97-104` (http only on loopback, no redirects); TLS via `native-tls` (`crates/core/Cargo.toml:13`), no `danger_*` call; test `server.rs:565` |
| T-04-05 | Spoofing | Wi-Fi sign-in page answers in place of the Worker | medium | mitigate | CLOSED | A 200 counts only if it parses (`server.rs:143, 159, 183-185`); tests `server.rs:450`, `sync_tests.rs:625` |
| T-04-06 | Denial of service | Cycle holds the database or never ends | high | mitigate | CLOSED | No db or session guard across `push` (`sync.rs:226`) or `pull` (`service.rs:306`); one pass (`sync.rs:223`); stuck cursor ends (`service.rs:317`); 30 s timeout; tests `sync_tests.rs:292, 481` |
| T-04-07 | Tampering | Edit stamped older than the text it changes | high | mitigate | CLOSED | `newer_stamp!` in both updates (`visits.rs:65`, `patients.rs:303`); test `sync_tests.rs:878` |
| T-04-08 | Denial of service | One refused row blocks every later change | high | mitigate | CLOSED | Failed batch split (`sync.rs:245-249`); bad row set aside and retried (`sync.rs:255-281, 295-332`); tests `sync_tests.rs:1000, 1169` |
| T-04-09 | Denial of service | Endless resending uses up the daily quota | medium | mitigate | CLOSED | One pass per cycle, stop after three faults, 10 min between tries (`sync.rs:21, 23, 223, 320`); test `sync_tests.rs:1056` |
| T-04-10 | Spoofing | Sign-in page makes good records look refused | medium | mitigate | CLOSED | `Refused` needs the Worker's own JSON body (`server.rs:161-163`); test `server.rs:400` |
| T-04-11 | Information disclosure | Names of refused patients in logs or errors | medium | mitigate | CLOSED | `SyncStatus` derives no Debug (`sync.rs:34-36`); session check first (`sync.rs:96`) |
| T-04-12 | Tampering | PC with a clock far ahead wins against later edits | medium | accept | CLOSED | Accepted in `04-03-PLAN.md` (D-07): the doctor is told (`sync.rs:87-91, 131-135`, `service.rs:310`, `AppHeader.vue:21-33`); see Accepted Risks |
| T-04-13 | Information disclosure | Typed password left in the field, an error or a log | high | mitigate | CLOSED | Cleared after a failure (`PasswordDialog.vue:41`); hidden again (`PasswordField.vue:16-18`); errors carry code and count only (`src/adapters/desktop.ts:19-26`); test in `AppHeader.test.ts` |
| T-04-14 | Spoofing | Password guessing through the dialog | medium | mitigate | CLOSED | Same `login_with_password` as Login (`PasswordDialog.vue:38`, `LoginView.vue:45`); 10-try lock (`worker/src/auth.ts:13, 43-68`); tests `worker/test/auth.test.ts:74, 96` |
| T-04-15 | Elevation of privilege | Markup in a patient name run by the header | high | mitigate | CLOSED | Text and `title` binding (`AppHeader.vue:123-125`); no `v-html`; test `AppHeader.test.ts:243` |
| T-04-16 | Repudiation | Header says Synced while a record is refused | medium | mitigate | CLOSED | Synced hidden while a refused record is named (`AppHeader.vue:131`); test `AppHeader.test.ts:225`. Narrow gap: see Accepted Risks / Open notes |
| T-04-17 | Tampering | Old card opened for writing replaces a newer note | high | mitigate | CLOSED | Stored visits read before a card opens (`VisitList.vue:132, 146, 163`); `CaseFileView.vue:58-70` returns false on failure; tests `VisitList.test.ts:584, 592, 674` |
| T-04-18 | Tampering | Pulled row changes a box under the cursor | high | mitigate | CLOSED | Writing card left out of refresh (`VisitList.vue:98-109`); notice only (`CaseFileView.vue:40-53`); box content set once on mount (`VisitEditor.vue:296`); tests `CaseFileView.test.ts:285, 322` |
| T-04-19 | Elevation of privilege | Markup in pulled notes or names | high | mitigate | CLOSED | Both `v-html` uses go through `sanitize` (`VisitCard.vue:41`, `VisitEditor.vue:327`); no new `v-html`; test `VisitList.test.ts:201` |
| T-04-20 | Denial of service | Window cannot close because the server or status hangs | high | mitigate | CLOSED | Dialog up before the send; does not wait for it; failed status read closes (`App.vue:66-69, 95-104`); test `App.test.ts:363`. A hung page is ended in Task Manager (accepted, T-03-16) |
| T-04-21 | Repudiation | Doctor leaves believing everything was sent | medium | mitigate | CLOSED | `unsent` includes refused rows (`sync.rs:98`, `db.rs:56-62`); recounted after the try (`App.vue:85-103`); test in `App.test.ts` |
| T-04-22 | Tampering | Save without a change becomes newest and overwrites the other unit | high | mitigate | CLOSED | Form guard `PatientFormView.vue:127`; SQL guard `patients.rs:307-309`; tests `PatientFormView.test.ts:587`, `patients.rs:994, 1014` |
| T-04-23 | Tampering | Invented patients in real clinic records | high | mitigate | CLOSED | Debug build defaults to loopback and never reads `api-url.txt` (`src-tauri/build.rs:13-18`); `docs/windows-checklist.md` lines 104-106, 151-152, 207-210 |
| T-04-24 | Tampering | Smoke test deletes the installed app's records | high | mitigate | CLOSED | Guard at `scripts/app-smoke.mjs:241-244`; data folders only renamed (`370`); only `rm` is its own temp folder (`732`) |
| T-04-25 | Elevation of privilege | Installed app started with another data folder | low | mitigate | CLOSED | Variable read only in the development block, only `"2"` counts (`src-tauri/src/lib.rs:23-30`) |
| T-04-26 | Information disclosure | Internet check tells an outside host about the clinic | medium | mitigate | CLOSED | Fixed address, bare GET (`server.rs:24, 168-172`); tests `server.rs:511, 556` |
| T-04-27 | Spoofing | Fake answer to the internet check | low | accept | CLOSED | Accepted in `04-01-PLAN.md`: the check only picks Offline or Not syncing (`sync.rs:174`); the close flow sends either way (`App.vue:96-100`) |
| T-04-28 | Information disclosure | Locked app gives a status holding patient names | medium | mitigate | CLOSED | Session check first (`sync.rs:96`, `service.rs:215-219`); test `sync_tests.rs:765` |
| T-04-29 | Denial of service | Many presses on Sync Now or the internet check | medium | mitigate | CLOSED | Cycle lock (`sync.rs:140`); off the page thread (`commands.rs:49-60, 234-242`); one check with 3 s limit (`sync.rs:174`, `server.rs:20`); tests `sync_tests.rs:507, 687` |
| T-04-SC | Tampering | npm and cargo installs | high | mitigate | CLOSED | `git diff f567118 HEAD` over every `package.json`, `package-lock.json`, `Cargo.toml` and `Cargo.lock` is empty; none has uncommitted changes |

**Unregistered threat flags:** none. No Phase 4 summary has a `## Threat Flags` section.

---

## Accepted Risks Log

| Risk ID | Threat | Accepted by | Rationale | Limits |
|---------|--------|-------------|-----------|--------|
| AR-04-01 | T-04-12 | Plan `04-03-PLAN.md` (D-07) | A PC clock far ahead wins against later edits; the doctor is told and times are not corrected | Review WR-02: after a future-stamped row, stamps count saves rather than time, so a newer edit can lose. Review IN-01: a clock wrong enough to break HTTPS shows no clock banner (not tested) |
| AR-04-02 | T-04-27 | Plan `04-01-PLAN.md` | A fake internet check can only choose between two header words; no row, token or send depends on it | None |

---

## Open notes (not blocking this gate)

These are real findings from `04-REVIEW.md` that no registered threat covers. They do not change `threats_open`.

- **WR-01** (`crates/core/src/sync.rs:262-277`): if the server starts failing partway through a push, healthy records can be named "Not synced" for the retry period. No data is lost.
- **WR-03** (`src/views/PatientFormView.vue:125-127`): saving a changed patient form writes its old values over the other unit's change. T-04-22 covers only a save with no change, so this is not a registered threat. Decision needed.
- **T-04-16 narrow gap** (`sync.rs:358-359`): a refused row whose patient is not on this PC has no name, so the header could still say Synced. No normal app action was found that creates such a row.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-30 | 30 | 30 | 0 | gsd-security-auditor (ASVS 1, block_on high) |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** pending
