---
phase: "02"
slug: "patients-and-case-files"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-29"
---

# Phase 02 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

## Trust Boundaries

| Boundary | Description |
|---|---|
| webview to Rust commands | Typed patient details and ids enter the core; Lookup text, offset and limit enter the core; Partly typed names and numbers enter the core on each pause; An id and new details change a stored patient |
| core to clinic.db | Values become stored rows that later sync to the other unit |
| keyboard to form | Free text becomes patient details |
| WebView2 profile folder | The browser engine can remember what is typed in fields |
| clinic.db to page | Stored text, some of it pulled from the other unit, is shown |
| local row to later sync | The edited row will be pushed in Phase 4 |

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|---|---|---|---|---|---|---|
| T-02-01 | Information disclosure | `get_patient`, `register_patient` | high | mitigate | Both call `new_row_meta()` first, which fails without an open session; tested on a locked core | closed |
| T-02-02 | Tampering | SQL built from typed text | high | mitigate | Bound parameters only; the code prefix comes from a fixed match on the unit | closed |
| T-02-03 | Spoofing | Unit or code chosen by the page | medium | mitigate | No command takes a unit or a code; both come from the core | closed |
| T-02-04 | Tampering | Markup in a name or address | high | mitigate | Vue text interpolation only, on top of the existing CSP | closed |
| T-02-05 | Information disclosure | Patient details in errors or logs | medium | mitigate | `CommandError` carries only a code; the patient structs have no Debug; no logging | closed |
| T-02-06 | Denial of service | Values the Worker would refuse, so the row never syncs | medium | mitigate | The core applies the Worker's limits in UTF-16 units | closed |
| T-02-07 | Information disclosure | `clinic.db` is not encrypted | medium | accept | Accepted by the user in Phase 1 (D-09 there); no change in this phase | closed |
| T-02-08 | Information disclosure | WebView2 autofill storing and suggesting other patients' details | medium | mitigate | `autocomplete="off"` on every patient field | closed |
| T-02-09 | Tampering | Checks bypassed in the page | medium | mitigate | The page's checks are for messages only; the core validates again (plan 02-01) | closed |
| T-02-10 | Repudiation | A double submit creating a second patient | medium | mitigate | Busy flag set before the first await; tested with two submits | closed |
| T-02-11 | Tampering | Markup in a stored name or address, including pulled rows | high | mitigate | Text interpolation with `white-space: pre-wrap`; tested with a tag in both fields | closed |
| T-02-12 | Spoofing | Reading one patient's file as another's when codes are shared | medium | mitigate | "Duplicate code" tag and sentence (D-18); files open by id, not by code | closed |
| T-02-13 | Information disclosure | A late answer showing another patient's details | medium | mitigate | Each page holds its own answer; tested with a delayed reply | closed |
| T-02-14 | Information disclosure | `list_recent_patients`, `find_patient_by_code` | high | mitigate | Both call `new_row_meta()` first; tested on a locked core | closed |
| T-02-15 | Tampering | SQL injection through the lookup text | high | mitigate | Only a parsed prefix and digits reach the query, as a bound parameter | closed |
| T-02-16 | Information disclosure | Patient data kept in module state after leaving Home | low | mitigate | `home-state.ts` holds a count, a position and an id only | closed |
| T-02-17 | Spoofing | Opening the wrong patient when two share a code | medium | mitigate | Both are listed and tagged, never opened by guess (D-18) | closed |
| T-02-18 | Denial of service | A very large limit from the page | low | accept | The page is the app's own code and reads one unit's local rows | closed |
| T-02-19 | Information disclosure | `find_patient_matches` | high | mitigate | Calls `new_row_meta()` first; tested on a locked core. Showing patients of both units is required | closed |
| T-02-20 | Tampering | SQL injection through the name or mobile | high | mitigate | The mobile is bound and the name never reaches SQL; it is compared in Rust | closed |
| T-02-21 | Tampering | Markup in a matched patient's name | high | mitigate | Text interpolation only | closed |
| T-02-22 | Tampering | A match changing an existing record | medium | mitigate | The matcher only reads; registration only inserts | closed |
| T-02-23 | Denial of service | A full scan of names on each pause | low | accept | 250 ms delay and one unit's small database; the limit is noted in the code | closed |
| T-02-24 | Tampering | `update_patient` on a locked app | high | mitigate | Calls `new_row_meta()` first; tested on a locked core | closed |
| T-02-25 | Tampering | An edit changing the code or the unit | medium | mitigate | The statement names neither column; tested with a patient of the other unit | closed |
| T-02-26 | Tampering | SQL injection through edited text | high | mitigate | Bound parameters only | closed |
| T-02-27 | Tampering | Blank fields overwriting a patient that has not loaded | medium | mitigate | The fields appear only after the patient has loaded | closed |
| T-02-28 | Repudiation | An edit that is never sent to the other unit | medium | mitigate | Status pending and a new edit time are set with the change; tested on a synced row | closed |
| T-02-SC | Tampering | npm and cargo installs | high | mitigate | No package is added or upgraded; manifests and lockfiles stay unchanged | closed |

Checked at ASVS level 1: each mitigation was found by searching the source. Tests were not re-run for this audit.

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---|---|---|---|---|
| AR-02-01 | T-02-07 | Accepted by the user in Phase 1 (D-09 there); no change in this phase | Plan disposition | 2026-12-29 |
| AR-02-02 | T-02-18 | The page is the app's own code and reads one unit's local rows | Plan disposition | 2026-12-29 |
| AR-02-03 | T-02-23 | 250 ms delay and one unit's small database; the limit is noted in the code | Plan disposition | 2026-12-29 |

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|---|---|---|---|---|
| 2026-12-29 | 29 | 29 | 0 | orchestrator (L1) |

## Sign-Off

- [x] All threats have a disposition
- [x] Accepted risks documented
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-29
