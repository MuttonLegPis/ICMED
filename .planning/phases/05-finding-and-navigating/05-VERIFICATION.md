---
phase: 05-finding-and-navigating
verified: 2026-12-30T17:11:23Z
status: human_needed
score: 69/74 must-haves verified
covered_files:
  - ".planning/phases/05-finding-and-navigating/05-01-PLAN.md"
  - ".planning/phases/05-finding-and-navigating/05-01-SUMMARY.md"
  - ".planning/phases/05-finding-and-navigating/05-02-PLAN.md"
  - ".planning/phases/05-finding-and-navigating/05-02-SUMMARY.md"
  - ".planning/phases/05-finding-and-navigating/05-03-PLAN.md"
  - ".planning/phases/05-finding-and-navigating/05-03-SUMMARY.md"
  - ".planning/phases/05-finding-and-navigating/05-04-PLAN.md"
  - ".planning/phases/05-finding-and-navigating/05-04-SUMMARY.md"
  - ".planning/phases/05-finding-and-navigating/05-05-PLAN.md"
  - ".planning/phases/05-finding-and-navigating/05-05-SUMMARY.md"
  - ".planning/phases/05-finding-and-navigating/05-06-PLAN.md"
  - ".planning/phases/05-finding-and-navigating/05-06-SUMMARY.md"
  - ".planning/phases/05-finding-and-navigating/05-07-PLAN.md"
  - ".planning/phases/05-finding-and-navigating/05-07-SUMMARY.md"
  - "crates/core/migrations/0002_last_visit.sql"
  - "crates/core/src/db.rs"
  - "crates/core/src/lib.rs"
  - "crates/core/src/patients.rs"
  - "crates/core/src/visits.rs"
  - "docs/windows-checklist.md"
  - "scripts/app-smoke.mjs"
  - "src-tauri/src/commands.rs"
  - "src-tauri/src/lib.rs"
  - "src/App.test.ts"
  - "src/App.vue"
  - "src/adapters/DataAdapter.ts"
  - "src/adapters/adapters.test.ts"
  - "src/adapters/desktop.test.ts"
  - "src/adapters/desktop.ts"
  - "src/adapters/memory.ts"
  - "src/components/AppDialog.vue"
  - "src/components/AppHeader.test.ts"
  - "src/components/AppHeader.vue"
  - "src/components/MatchPanel.vue"
  - "src/components/PatientTable.vue"
  - "src/components/SearchDialog.test.ts"
  - "src/components/SearchDialog.vue"
  - "src/components/SegmentedControl.vue"
  - "src/components/TextField.vue"
  - "src/components/VisitEditor.test.ts"
  - "src/components/VisitEditor.vue"
  - "src/components/VisitList.vue"
  - "src/components/shell-components.test.ts"
  - "src/home-state.ts"
  - "src/ist-date.test.ts"
  - "src/ist-date.ts"
  - "src/shortcuts.test.ts"
  - "src/shortcuts.ts"
  - "src/styles/base.css"
  - "src/views/CaseFileView.vue"
  - "src/views/HomeView.test.ts"
  - "src/views/HomeView.vue"
  - "src/views/PatientFormView.vue"
covered_digest: "v5:sha256:2a84b3d84cf278ba51be9c5a284cedc95c07ea4d17a5651940db2258f62da1aa"
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "Section 13, line 1: with a real keyboard press Ctrl+K, Ctrl+N and Ctrl+S in a note box, in Visit date, in Address and on the login screen"
    expected: "Only what the app does; no new window, save page or browser search"
    why_human: "Backstop truth (05-07), insufficient_spec. The smoke test sends the keys by script, which skips what WebView2 does with a real press"
  - test: "Section 13, lines 2 and 3: cursor mid-word in a note, Ctrl+K, Escape, type on; then Ctrl+B, Ctrl+I, Ctrl+U"
    expected: "Letters go on in the same place; formatting still works"
    why_human: "Real keys in the real window"
  - test: "Section 13, line 4: Gujarati keyboard on, press the three keys, then search a Gujarati name by its first letters"
    expected: "Keys behave as in English and the patient is found"
    why_human: "A script cannot switch the Windows input layout"
  - test: "Section 13, lines 5 and 6: smallest window at Windows Scale 125% and 150%; header, both Home lists (Today with All, long name and treatment) and the search pop-up"
    expected: "Header on one line with Search, state and sync button visible (also with a Not synced message); names wrap, only treatment is cut, nothing scrolls sideways; tab, unit and last-opened row are clear at a glance"
    why_human: "Backstop truths (05-01, 05-04, 05-05), insufficient_spec. jsdom has no layout; only a one-off emulated 1024x640 screenshot exists"
  - test: "Section 13, line 7: open a file from far down in All case files, then Back to patients"
    expected: "Same place, row marked"
    why_human: "Real scrolling under the sticky header"
  - test: "Section 13, line 8: search by part of a name, a spelling variant and four mobile digits"
    expected: "The right patient each time without a wait"
    why_human: "The smoke test searches the real window by code only"
  - test: "Section 13, last line: on each clinic PC, in the installed app, read-only, search and switch between the two tabs"
    expected: "Results and both lists appear without noticeable delay"
    why_human: "Backstop truth (05-07), insufficient_spec. Only the development PC was timed"
  - test: "Leave Home on Today's visits overnight, and once with the PC asleep over midnight"
    expected: "Date and list renew by themselves; yesterday's rows never stand as today's"
    why_human: "Tested with fake timers only; this line is not in section 13"
  - test: "Accept or reject the judgment-tier prohibitions listed under Prohibitions"
    expected: "Each confirmed by a person"
    why_human: "unverified-prohibition: the verdicts there are a non-authoritative model judgment"
---

# Phase 5: Finding and Navigating Verification Report

**Phase Goal:** The doctor can reach any patient or today's work in a few clicks or keystrokes
**Verified:** 2026-12-30T17:11:23Z
**Status:** human_needed
**Re-verification:** No, initial verification

No gap found. The code delivers the five success criteria. What is left needs a real keyboard, real Windows scaling,
the clinic PCs or a person's judgment.

## Goal Achievement

### Observable Truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | After login: Today's Visits for the logged-in unit, switch to other or both, Search and New Patient at top | VERIFIED | `HomeView.vue`: tab starts `today`, unit starts `home.clinicId`, `SegmentedControl` has Vasna/Vadodara/All, New patient button; `AppHeader.vue` Search button |
| 2 | One-click switch between Today and All Case Files; sort by name, code, last visit, unit | VERIFIED | `TABS` buttons; `PatientTable.vue` sort headers; `list_case_files` sorts all rows in SQL |
| 3 | Vasna patient seen today at Vadodara: Vasna in All, Vadodara in Today | VERIFIED | `list_case_files` filters `p.clinic_id`, `TODAY` filters `v.clinic_id`; app-smoke step 7 |
| 4 | Phone, name or code finds the patient without noticeable delay | VERIFIED | `search_patients` wired through command, adapter, `SearchDialog`; release speed test run now, every case under 200 ms at 100,000 patients. Clinic PCs: human item |
| 5 | Ctrl+K search, Ctrl+N new case or visit, Ctrl+S saves | VERIFIED | One listener in `App.vue`, `useShortcut` in CaseFileView, VisitEditor, PatientFormView; `shortcuts.test.ts`; app-smoke steps 8 to 10. Real key presses: human item |

### Observable Truths (PLAN must_haves)

| Plan | Truths | Status | Evidence |
|------|--------|--------|----------|
| 05-01 | 5 of 6: Search on every unlocked screen, code search order, result fields, trashed and locked, note safe between patients | VERIFIED | Keyed view and `onBeforeRouteUpdate` guards; core and `App.test.ts` tests; smoke steps |
| 05-02 | 10 of 10: keys, focus and caret, late answers, messages, six-result cap, fixed position | VERIFIED | `SearchDialog.vue`, `SearchDialog.test.ts`; `--space-xl` is 32px |
| 05-03 | 12 of 12: matching rules, speed, paging, sort orders, trashed rows | VERIFIED | `patients.rs` and its tests; migration 0002 is in `STEPS`; speed test |
| 05-04 | 12 of 13: list, filter, return to place, paging, empty and failed states, Refresh notice | VERIFIED | `HomeView.vue`, `home-state.ts`, `HomeView.test.ts` |
| 05-05 | 12 of 13: Today rows, unit and India-day rules, midnight renewal | VERIFIED | `visits.rs`, `ist_day_range`, `renew()`; midnight covered by fake-timer test |
| 05-06 | 9 of 9: shortcut table | VERIFIED | `App.vue`, `shortcuts.test.ts` |
| 05-07 | 4 of 6: smoke in real window, caret and last word, one window, checklist | VERIFIED | Smoke script read; run result as reported by the caller. No ticked checklist line was removed |

### Backstop truths (abstained, `insufficient_spec`)

| Plan | Truth | Status |
|------|-------|--------|
| 05-01 | Header stays one line at 1024x640 and 150% | UNCERTAIN, human |
| 05-04 | Long names wrap, nothing scrolls sideways at 1024x640, 125%, 150% | UNCERTAIN, human |
| 05-05 | Today's table fits with the unit column | UNCERTAIN, human |
| 05-07 | Real key presses trigger no browser action | UNCERTAIN, human |
| 05-07 | No noticeable delay on the clinic PCs | UNCERTAIN, human |

**Score:** 69/74 truths verified (5 roadmap, 64 plan; 0 present but behavior-unverified)

### Prohibitions (judgment tier, unverified, human review recommended)

| Prohibition | Model verdict (not authoritative) |
|-------------|-----------------------------------|
| Nothing of the previous patient shown or saved under another | Holds: view keyed by path, guards on leave and update, smoke step 9 |
| No name, mobile or search text in a log or error | Holds: the only added print is the timing test's label and time |
| No patient opened that the doctor did not choose | Holds: Enter opens only when `answered === text` |
| No patient made to seem missing by slow, failed or filtered lists | Holds: spinner, failure messages, captions follow the shown rows |
| Yesterday's list never shown as today's | Holds in code and fake-timer tests |
| Note markup not run or rendered in the Treatment cell | Holds: `plainText(sanitize(...))` as text |
| No typed text lost or replaced by the three keys | Holds |
| Never "Saved" for text not stored | Holds: Ctrl+S needs `flush()`, `stored` and a good date |

### Required Artifacts and Key Links

`verify.artifacts` passed 19 of 19 across the seven plans and `verify.key-links` 18 of 18. Commands
`search_patients`, `list_case_files` and `list_todays_visits` are registered in `src-tauri/src/lib.rs` and called from
`src/adapters/desktop.ts`.

### Data-Flow Trace

| Artifact | Source | Status |
|----------|--------|--------|
| SearchDialog results | `search_patients`, SQLite query | FLOWING |
| Home, All case files | `list_case_files`, SQLite query | FLOWING |
| Home, Today's visits | `list_todays_visits`, SQLite query | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Page tests | `npm test` | 694 passed, 19 files | PASS |
| Core tests | `cargo test -p icmed-core --lib` | 191 passed, 1 ignored | PASS |
| Search and list speed | `cargo test --release -p icmed-core --lib speed -- --ignored` | passed | PASS |
| Late `focus()` behind the pop-up (WR-01) | Headless Edge with focus emulation, the `AppDialog` redirect copied into a page | Focus and typed text stayed in the search field | PASS |
| Real app window | `node scripts/app-smoke.mjs` | Not run here, on instruction; caller reports it passed on the final code | Reported |

### Probe Execution

No probes declared or present for this phase.

### Requirements Coverage

| Requirement | Plans | Status | Evidence |
|-------------|-------|--------|----------|
| REQ-home-todays-visits | 05-05, 05-07 | SATISFIED | Criteria 1 and 3 |
| REQ-case-file-browser | 05-03, 05-04, 05-05, 05-07 | SATISFIED | Criteria 2 and 3 |
| REQ-instant-search | 05-01, 05-02, 05-03, 05-07 | SATISFIED | Criterion 4; clinic-PC speed pending |
| REQ-keyboard-shortcuts | 05-06, 05-07 | SATISFIED | Criterion 5; real key presses pending |

All four IDs are in PLAN frontmatter and REQUIREMENTS.md maps no other ID to Phase 5. No orphans.

### Decision Coverage

All trackable CONTEXT.md decisions are honored by shipped artifacts (14/14).

### Test Quality Audit

No skipped or `only` tests in `src`. The one ignored test (speed) was run. No circular fixtures seen. jsdom does not
model focus moved by a script-set selection, so the WR-01 unit test alone does not prove it; the headless Edge check
above covers that path, not in the app window.

### Anti-Patterns Found

No `TBD`, `FIXME` or `XXX` in any file changed by the phase. The three review warnings are fixed in the code
(`AppDialog.vue` focus redirect, `renew()` clears the notice, `compare()` counts its reads). The three review Info
items are still open; none breaks a success criterion.

| File | Item | Severity | Impact |
|------|------|----------|--------|
| `src/views/HomeView.vue`, `src/home-state.ts` | IN-01: unit filter can be stored unchosen and survives Reset PC | Info | After setting the PC up as the other unit without a restart, Home may start on the old unit |
| `crates/core/src/patients.rs` | IN-02: search ties without a code order by id, not name | Info | Only affects patients with no code |
| `src/App.vue` | IN-03: choosing a case file that failed to load does not retry it | Info | Back, then open again |

### Human Verification Required

The nine items in the frontmatter. Items 1 to 7 are the unticked lines of section 13 of `docs/windows-checklist.md`.

---

_Verified: 2026-12-30T17:11:23Z_
_Verifier: Claude (gsd-verifier)_
