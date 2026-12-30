---
phase: 05-finding-and-navigating
plan: 03
subsystem: database
tags: [sqlite, search, sorting, paging, performance, tauri-command, migration]

requires:
  - phase: 05-finding-and-navigating
    provides: "05-01: search_patients for codes, CaseFileRow, SearchResults, the last-visit subquery, the search pop-up"
provides:
  - search_patients finds by code, mobile number, word starts and similar spelling, ranked
  - list_case_files from the core to the page (listCaseFiles on both adapters), sorted and paged over all rows
  - migration 0002 (index visits_case_file_date) and a 64 MB SQLite page cache
  - an ignored timing test at 100,000 patients and 300,000 visits
affects: [05-04, 05-05, 05-07]

actuals:
  tokens: 45000
  basis: touched
  tasks: 2
  commits: 4
plan_head_before: bc38cde4365792a7ac793af0913ccdf6561d1509
plan_head_after: c84cc4340224a6b487e965eebeff9a7567edb4d9

tech-stack:
  added: []
  patterns:
    - "Sort and filter in SQL from fixed texts chosen by an enum, then read the full rows of one page"
    - "Look up last visits one by one for a few matches, in one pass for many"

key-files:
  created:
    - crates/core/migrations/0002_last_visit.sql
  modified:
    - crates/core/src/patients.rs
    - crates/core/src/db.rs
    - crates/core/src/lib.rs
    - src-tauri/src/commands.rs
    - src-tauri/src/lib.rs
    - src/adapters/DataAdapter.ts
    - src/adapters/desktop.ts
    - src/adapters/memory.ts

key-decisions:
  - "The name scan joins no case files; last visits are looked up for matches only, one by one up to 5,000 and in one pass above that"
  - "open_db sets a 64 MB page cache; with SQLite's 2 MB the sorted lists took up to 750 ms at full size"
  - "Timing data uses 36-character scattered ids, as real records do; short ordered ids hid a 576 ms search"

patterns-established:
  - "Speed tests are #[ignore] with speed in the name and run with --release"

requirements-completed: [REQ-instant-search, REQ-case-file-browser]

coverage:
  - id: D1
    description: "Typed words find names by word start in any order, 3 or more characters also by spelling, ranked whole, start, spelling, then last visit, then code"
    requirement: "REQ-instant-search"
    verification:
      - kind: unit
        ref: "cargo test -p icmed-core --lib patients::tests (typed_words_find_names..., a_word_of_two_letters..., whole_words_come_first..., equal_names_are_ordered..., many_matches_are_ordered..., a_name_of_repeated_words...)"
        status: pass
    human_judgment: false
  - id: D2
    description: "4 or more digits also find mobile numbers that contain them, at either unit"
    requirement: "REQ-instant-search"
    verification:
      - kind: unit
        ref: "cargo test -p icmed-core --lib patients::tests (four_or_more_digits..., a_patient_found_by_code_and_mobile..., six_matches_leave_no_rest...)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Each search and each first list page is under 200 ms at 100,000 patients and 300,000 visits, on the development PC"
    requirement: "REQ-instant-search"
    verification:
      - kind: other
        ref: "cargo test --release -p icmed-core --lib speed -- --ignored --nocapture"
        status: pass
    human_judgment: true
    rationale: "One letter has little margin (151 to 184 ms, one run of 316 ms right after a build), clinic PCs and a cold file cache were not measured"
  - id: D4
    description: "All case files by name, code, last visit or unit, both ways, one unit or both, without gaps or repeats across pages"
    requirement: "REQ-case-file-browser"
    verification:
      - kind: unit
        ref: "cargo test -p icmed-core --lib patients::tests (case_files_sort_by..., the_unit_filter..., trashed_patients_are_not_listed..., two_pages_of_case_files..., the_page_names_a_sort...)"
        status: pass
    human_judgment: false
  - id: D5
    description: "listCaseFiles on both adapters and the list_case_files command"
    requirement: "REQ-case-file-browser"
    verification:
      - kind: unit
        ref: "npm test -- adapters; npm run typecheck"
        status: pass
    human_judgment: true
    rationale: "No screen calls it yet and the command was not run in the real app"
  - id: D6
    description: "A database made by the first step only opens at migration 2 with its rows"
    verification:
      - kind: unit
        ref: "crates/core/src/db.rs#a_file_made_by_the_first_step_gets_the_later_ones_and_keeps_its_rows"
        status: pass
    human_judgment: false
  - id: D7
    description: "Names, mobile numbers and search text are not logged or put into errors"
    verification:
      - kind: other
        ref: "grep for println/eprintln/dbg/console in the changed source files: one match, the timing test printing a label and a time"
        status: pass
    human_judgment: true
    rationale: "The plan marks this prohibition as verified by judgment"

duration: 19min
completed: 2026-12-30
status: complete
---

# Phase 5 Plan 03: Matching and the case file list in the core Summary

**The core now finds patients by name, spelling or mobile number and gives any page of all case files in four orders, each under 200 ms on the development PC at 100,000 patients**

## Performance

- **Duration:** 19 min
- **Started:** 2026-12-30T14:34:20Z
- **Completed:** 2026-12-30T14:53:09Z
- **Tasks:** 2
- **Files modified:** 11

## Accomplishments
- `search_patients`: word starts in any order (augmenting paths), similar spellings from 3 characters, mobiles that contain 4 or more digits, ranked as UI-SPEC screen 4
- `list_case_files`: name, code, last visit (India date) and unit, both ways, registering-unit filter, from the core to both adapters
- Migration `0002`, and speed measured by a repeatable test

## Task Commits

1. **Task 1: Find by name, spelling or mobile number** - `a95059d` (test, red: 12 tests failed on their assertions), `af0293e` (feat)
2. **Task 2: Every case file, sorted and paged** - `6d5bc1e` (test, red: 6 Rust and 2 page tests failed), `c84cc43` (feat)

For Task 2 the red commit holds a stub `list_case_files` that returns nothing, so the Rust tests compile and fail on expectations.

## Timing (release build, medians of five, final run)

| Search | ms | List, first page (up / down) | both units | Vasna |
|--------|----|------------------------------|-----------|-------|
| one letter | 151 | name | 41 / 39 | 22 / 22 |
| name | 57 | code | 38 / 93 | 21 / 72 |
| spelling | 55 | last visit | 119 / 117 | 67 / 65 |
| code | 0 | unit | 119 / 136 | 71 / 71 |
| code and mobile | 23 | | | |
| mobile | 24 | | | |

One letter was 151 to 184 ms over the runs with the final matching code, and 316 ms once in a run started right after a build (three reruns gave 160 to 163 ms). The invented letter matches about half of all patients.

## Verification
- Task verify commands: exit 0 (62 patient tests, speed test, clippy, 26 adapter tests, typecheck)
- `npm run verify`: exit 0 (7 script tests, 568 page tests, 83 Worker tests, 187 core tests with 1 ignored, 2 ignored in another target, clippy)
- The app smoke test was not run, as the plan says

## Decisions Made
See `key-decisions` above.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] One-letter search took 576 ms with real-sized ids**
- **Found during:** Task 1
- **Issue:** The first timing test used short ordered ids and showed 176 ms. With 36-character scattered ids it was 576 ms: the name scan joined a case file to every patient
- **Fix:** The scan reads patients only; last visits are read for matches, in one pass over `visits` and `case_files` above 5,000 matches. The plan's "one statement" is two here, which measured faster than one
- **Verification:** speed test; `many_matches_are_ordered_as_a_few_are` checks both paths give the same order
- **Committed in:** `af0293e`

**2. [Rule 1 - Bug] Sorted lists took 200 to 750 ms**
- **Found during:** Task 2
- **Fix:** `PRAGMA cache_size=-65536` in `open_db`, the lever the plan and RESEARCH name. It applies to the whole app and can use up to 64 MB of RAM once the database is large
- **Verification:** the table above
- **Committed in:** `c84cc43`

### Other notes
- A memory adapter test was added to `src/adapters/adapters.test.ts`, not in the plan's file list.
- The 05-01 test no longer lists "Old Row" among texts that find nobody: names are found now.

**Total deviations:** 2 auto-fixed (2 speed bugs)
**Impact on plan:** No scope added.

## Issues Encountered
- One hostile input in the Task 1 red tests, `a%`, was a fair search for "a". It was replaced by `%_` in the feat commit.

## Known Stubs
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- 05-04 can call `listCaseFiles`; `list_recent_patients` and `find_patient_by_code` are still there for Home.
- The development database is at migration 2 after the next run: do not start an older build on the same data folder.
- The search pop-up's name and mobile search was not tried in the real window.
- Time search and the list on a clinic PC at the Phase 6 clinic day; the first search after start reads from a cold file and was not measured.

---
*Phase: 05-finding-and-navigating*
*Completed: 2026-12-30*

## Self-Check: PASSED

The migration file exists, commits `a95059d`, `af0293e`, `6d5bc1e` and `c84cc43` are on `main`, and the coverage block parses.
