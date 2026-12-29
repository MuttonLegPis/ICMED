---
phase: "03"
slug: "visit-notes"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-30"
---

# Phase 03 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.
> Checked at ASVS level 1: mitigations were located by reading and searching the code. Tests were not rerun for this audit.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| webview to Rust commands | Note HTML, ids and dates enter the core | Patient notes |
| stored or downloaded HTML to the page | Notes written on another PC are shown and copied | Untrusted markup |
| clipboard to the page | HTML from any source enters a live box | Untrusted markup |
| core to clinic.db | Rows become changes that later sync to the other unit | Patient notes |
| webview to the app window | The page decides whether the window may close | Unsaved text |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-03-01 | Information disclosure | list_visits, save_visit on a locked app | high | mitigate | Both call `new_row_meta()` first (`crates/core/src/visits.rs`); test `a_locked_app_lists_and_saves_nothing` | closed |
| T-03-02 | Tampering | SQL built from note text | high | mitigate | `LIST` and `SAVE` are constants with bound parameters | closed |
| T-03-03 | Elevation of privilege | Script in a stored note | high | mitigate | `sanitize` in every `v-html` and before filling a box; source test in `src/rich-text.test.ts`; CSP `script-src 'self'` | closed |
| T-03-04 | Spoofing | Unit or case file chosen by the page | medium | mitigate | `VisitInput` has neither; `SAVE` updates only when `visits.case_file_id = excluded.case_file_id`; test covers another patient's visit | closed |
| T-03-05 | Information disclosure | Note text in errors or logs | medium | mitigate | `CommandError` carries a code and a count; no Debug on visit structs; no logging calls found | closed |
| T-03-06 | Denial of service | Values the Worker would refuse | medium | mitigate | `check` (UUID v4, `BOX_LIMIT`) and the date range in `save_visit` | closed |
| T-03-07 | Information disclosure | clinic.db is not encrypted | medium | accept | See accepted risks | closed |
| T-03-08 | Elevation of privilege | Pasted HTML | high | mitigate | `@paste.prevent`, `sanitize` before `insertHTML`, `@drop.prevent` (`VisitEditor.vue`) | closed |
| T-03-09 | Information disclosure | Remote images in pasted HTML | medium | mitigate | `img` is in the sanitizer's drop list and parsing is inert; CSP `img-src 'self' data:` | closed |
| T-03-10 | Denial of service | Very large paste | low | mitigate | `fits` refuses above `BOX_LIMIT` before inserting | closed |
| T-03-11 | Elevation of privilege | Script in a downloaded note on a card | high | mitigate | Previews are text interpolation of `plainText(sanitize())`; sections use `sanitize` (`VisitCard.vue`) | closed |
| T-03-12 | Tampering | Edit landing on another visit | medium | mitigate | One `writing` id in `VisitList.vue`; saves send `props.visit.id` | closed |
| T-03-13 | Tampering | Clicks behind an open dialog | low | mitigate | Backdrop `z-index: 3`, patient bar 2, tool row 1 | closed |
| T-03-14 | Denial of service | A note lost without a word | high | mitigate | Save at most 1 s after a change, one at a time; leave and close wait or ask (`VisitEditor.vue`) | closed |
| T-03-15 | Tampering | Late save writing empty boxes | high | mitigate | `write` reads the `draft` object, never the page | closed |
| T-03-16 | Denial of service | A window that cannot be closed | medium | mitigate | One listener; `mayClose` answers true with no hook; a hung page is accepted (Task Manager) | closed |
| T-03-17 | Elevation of privilege | More window rights | medium | mitigate | Only `core:window:allow-destroy` added, window `main` | closed |
| T-03-18 | Elevation of privilege | Script in an old footnote or treatment | high | mitigate | `sanitize` before the banner and before `append` | closed |
| T-03-19 | Tampering | Wrong or old treatment reused | medium | mitigate | Source is this patient's list, never the open visit; date shown | closed |
| T-03-20 | Tampering | Future or impossible date | low | mitigate | Checked in `applyDate` and in `save_visit` | closed |
| T-03-21 | Tampering | Test records in the real clinic data | medium | mitigate | `docs/windows-checklist.md` section 11 requires the development build | closed |
| T-03-SC | Tampering | npm and cargo installs | high | mitigate | No manifest or lockfile changed between `ac4808e` and `88b5657` | closed |

*Status: open · closed*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-03-01 | T-03-07 | Accepted in Phase 1 (D-09 there); no change in this phase | User (Phase 1) | 2026-12-30 |

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-30 | 22 | 22 | 0 | /gsd-secure-phase (orchestrator, L1) |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-30
