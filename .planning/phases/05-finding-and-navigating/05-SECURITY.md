---
phase: "05"
slug: "finding-and-navigating"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-30"
---

# Phase 05 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.
> Checked at ASVS level 1: mitigations were located by reading and searching the code. `npm run verify` passed. The app smoke test, the timing test and the Windows checklist were not run.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| page to core | Typed search text, sort, direction and unit reach SQL under the one database lock | Search text |
| core to page | Answers can arrive after the text, filter or sort has changed | Patient records |
| one patient's screen to the next | The router reuses a view when only the id changes | Patient records |
| synced records to page | Names and notes written at the other unit are shown | Untrusted markup |
| run to run | View state outlives a screen, but not the app | Ids, view settings |
| keyboard to app | A key press acts on whatever screen is open | Commands |
| test data to servers | Invented records must stay away from the real database | Invented records |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Status | Evidence |
|-----------|----------|-----------|----------|-------------|--------|----------|
| T-05-01 | Tampering | Patient A's data shown, or a note stored, under patient B | high | mitigate | CLOSED | View keyed by path (`App.vue:166`); leave guard on an id change (`VisitEditor.vue:333`) |
| T-05-02 | Tampering | SQL injection through the search text | high | mitigate | CLOSED | Codes and mobile bound as parameters; names matched in Rust (`patients.rs:565-624`) |
| T-05-03 | Denial of service | Long repeated words hold the database lock | medium | mitigate | CLOSED | Test `a_name_of_repeated_words_is_answered_at_once` (`patients.rs:1815`); `maxlength="200"` in `SearchDialog.vue` |
| T-05-04 | Information disclosure | Names, numbers or search text in logs or errors | medium | mitigate | CLOSED | No logging in `src`, `crates/core/src`, `src-tauri/src` (the one `println!` is in the ignored timing test); no `Debug` on new types |
| T-05-05 | Elevation of privilege | Search on a locked app | high | mitigate | CLOSED | `new_row_meta` first (`patients.rs:566`); test `patients.rs:1029`; pop-up shown only while unlocked |
| T-05-06 | Tampering | A late answer changes what Enter opens | high | mitigate | CLOSED | `SearchDialog.vue`: `answered`, `enter` dropped on change, `pressEnter` |
| T-05-07 | Denial of service | A request per key delays autosave | medium | mitigate | CLOSED | `SearchDialog.vue` `search()`: one in flight, newest text next |
| T-05-08 | Elevation of privilege | Markup in a name from the other unit | medium | mitigate | CLOSED | Interpolation only in `SearchDialog.vue`; no new `v-html` |
| T-05-09 | Tampering | SQL injection through sort or unit | high | mitigate | CLOSED | Sort is an enum mapped to fixed text, unit bound (`patients.rs:629-660`); test `patients.rs:2140` |
| T-05-10 | Information disclosure | Patient details kept after a screen is left | low | mitigate | CLOSED | `home-state.ts` holds ids and view settings; no web storage |
| T-05-11 | Tampering | A late answer reorders rows under the pointer | medium | mitigate | CLOSED | `HomeView.vue`: `mine !== request` in `load` and `refresh`; sync changes only raise a notice (`compare`) |
| T-05-12 | Information disclosure | The list on a locked app | high | mitigate | CLOSED | `new_row_meta` first (`patients.rs:631`); test `patients.rs:1029` |
| T-05-13 | Elevation of privilege | Script in a pulled Treatment runs in the table | high | mitigate | CLOSED | `plainText(sanitize())` with interpolation (`PatientTable.vue:86`); CSP `script-src 'self'` |
| T-05-14 | Information disclosure | Today's visits on a locked app | high | mitigate | CLOSED | `new_row_meta` first (`visits.rs:137`); test `no_visits_today_is_an_empty_list_and_a_locked_app_is_an_error` |
| T-05-15 | Tampering | The list renews at midnight under the pointer | low | accept | CLOSED | See Accepted Risks Log |
| T-05-16 | Tampering | A key leaves the screen or opens a second card | high | mitigate | CLOSED | `onShortcut` (`App.vue`): nothing over a dialog or while a form saves; same leave guards as the buttons |
| T-05-17 | Elevation of privilege | A key acts on a locked app | high | mitigate | CLOSED | `!unit.value` stops the listener; tests `shortcuts.test.ts:97-103` |
| T-05-18 | Repudiation | "Saved" shown for text that is not stored | medium | mitigate | CLOSED | Only after `flush` succeeded, stored, good date (`VisitEditor.vue:156-169`) |
| T-05-19 | Information disclosure | Invented patients reach the real server | high | mitigate | CLOSED | Smoke test uses development ids and a local Worker (`app-smoke.mjs:244, 409`); checklist section 13 is development build only |
| T-05-SC | Tampering | npm and cargo installs | high | mitigate | CLOSED | No change to manifests or lockfiles since before the first 05 commit |

*Status: open · closed*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on (high) count toward threats_open*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| R-05-01 | T-05-15 | Once a day, outside clinic hours; opening a wrong file changes nothing by itself | `05-05-PLAN.md` | 2026-12-30 |

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-30 | 20 | 20 | 0 | /gsd-secure-phase (L1, no auditor agent) |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-30
