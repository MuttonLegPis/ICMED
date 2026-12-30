---
phase: "5"
slug: "finding-and-navigating"
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-30"
---

# Phase 5 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Seeded from 05-RESEARCH.md; the per-task map is filled once plans exist.

## Test Framework
| Property | Value |
|----------|-------|
| Framework | cargo test (core), Vitest 5.1.2 with jsdom (page) |
| Config file | `vitest.config.ts` |
| Quick run command | `cargo test -p icmed-core patients` or `npx vitest run <file>` |
| Full suite command | `npm run verify` |

## Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|--------------|
| REQ-home-todays-visits | IST day edges, unit filter by visit, grouping, count, newest first, trashed excluded | unit | `cargo test -p icmed-core visits` | extend |
| REQ-home-todays-visits | Columns, filter, captions, empty/error/spinner, midnight reload | screen | `npx vitest run src/views/HomeView.test.ts` | rewrite |
| REQ-case-file-browser | Each sort both ways, ties, no-visit by registration date, paging, registering unit (criterion 3) | unit | `cargo test -p icmed-core patients` | extend |
| REQ-case-file-browser | Tabs, `aria-sort`, return state (D-11), late answers ignored | screen | `npx vitest run src/views/HomeView.test.ts` | rewrite |
| REQ-instant-search | Matching, ranking, 6 + more, trashed excluded, locked app, Gujarati, backtracking | unit | `cargo test -p icmed-core search` | extend |
| REQ-instant-search | Keys, stale answers, Enter before the answer, roles, focus and caret return | screen | `npx vitest run src/components/SearchDialog.test.ts` | Wave 0 |
| REQ-instant-search | Under 200 ms at 100k patients / 300k visits | timing, `#[ignore]` | `cargo test --release -p icmed-core speed -- --ignored --nocapture` | Wave 0 |
| REQ-keyboard-shortcuts | Every cell of the UI-SPEC shortcut table; default prevented; repeat and AltGr ignored | screen | `npx vitest run src/shortcuts.test.ts` | Wave 0 |
| REQ-keyboard-shortcuts | Patient A to B saves the note, asks to discard, shows nothing of A | screen | `npx vitest run src/App.test.ts` | extend |
| all | Real window: search, open, Back; Ctrl+S in a note | smoke | `npm run app:build && node scripts/app-smoke.mjs` | update |

## Per-Task Map
The exact commands and their failure signs are in each plan's `<verify>`.

| Task | Wave | Requirement | Threat Ref | Automated check | Status |
|------|------|-------------|------------|-----------------|--------|
| 05-01 T1 | 1 | search (D-01, D-03, D-04) | T-05-01, T-05-04, T-05-05 | `cargo test patients::`, App, AppHeader and adapter tests, app smoke test | ✅ green |
| 05-01 T2 | 1 | search | T-05-01 | App tests | ✅ green |
| 05-02 T1 | 2 | search (D-04) | T-05-06 to T-05-08 | SearchDialog tests | ✅ green |
| 05-02 T2 | 2 | search (D-01) | - | SearchDialog and shell-components tests | ✅ green |
| 05-03 T1 | 2 | search (D-02, D-03, criterion 4) | T-05-02, T-05-03 | core tests, timing test in a release build | ✅ green |
| 05-03 T2 | 2 | browser (D-09, D-10, criteria 2, 3) | T-05-09, T-05-12 | `cargo test patients::`, timing test, adapter tests | ✅ green |
| 05-04 T1 | 3 | browser (D-08 to D-10) | T-05-11 | HomeView, PatientFormView and App tests | ✅ green |
| 05-04 T2 | 3 | browser (D-01, D-08, D-11) | T-05-10 | HomeView tests, full suite, removal check | ✅ green |
| 05-05 T1 | 4 | today (D-05 to D-07, criterion 3) | T-05-14 | `cargo test visits::`, adapter tests | ✅ green |
| 05-05 T2 | 4 | today, browser (D-06 to D-08, D-11, criterion 1) | T-05-13, T-05-15 | HomeView and ist-date tests | ✅ green |
| 05-05 T3 | 4 | today, browser (criteria 1 to 3) | T-05-13 | app smoke test | ✅ green |
| 05-06 T1 | 5 | shortcuts (D-01, D-12, criterion 5) | T-05-16, T-05-17 | shortcuts and AppHeader tests | ✅ green |
| 05-06 T2 | 5 | shortcuts (D-13, D-14, criterion 5) | T-05-16, T-05-18 | shortcuts and VisitEditor tests | ✅ green |
| 05-07 T1 | 6 | all, criteria 1 to 5 | T-05-19 | full suite, timing test, app smoke test; real keys and scaling by hand | ✅ green |

The app smoke test takes minutes, so it runs only in 05-01 T1 (the tracer), 05-05 T3 and 05-07 T1. Waves 2 and 3 change the window too, but 05-05 changes the same steps of the script again, so wave 4 covers them; wave 6 covers wave 5.

The three Wave 0 gaps below are closed by 05-02 T1 (`SearchDialog.test.ts`), 05-06 T1 (`shortcuts.test.ts`), 05-03 T1 (timing test), and by 05-01 T1, 05-03 T2 and 05-05 T1 (memory adapter), each before anything needs them.

## Sampling Rate
- **Per task commit:** the quick command for the file touched; `npm run typecheck` for page changes.
- **Per wave merge:** `npm run verify`.
- **Phase gate:** `npm run verify`, the timing test and the smoke script green before `/gsd-verify-work`.

## Wave 0 Gaps
- [x] `src/components/SearchDialog.test.ts` and `src/shortcuts.test.ts`
- [x] A seeded timing test in `crates/core` (`#[ignore]`, run with `--release`)
- [x] Memory adapter support for the three new calls
- [x] No framework install needed.

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Real Ctrl+K/N/S in a note box, a date field, the Address box and on login open no new window, save page or browser search; Ctrl+B/I/U still work; also with a Gujarati layout | REQ-keyboard-shortcuts | Synthetic key events do not prove what WebView2 does with real keys | `docs/windows-checklist.md` |
| Header stays one line at 1024x640 and 150% scaling | REQ-home-todays-visits | Needs a real window | `docs/windows-checklist.md` |

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all missing references
- [x] No watch-mode flags
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-30. On that day `npm run verify`, the timing test (slowest answer 172 ms) and the app smoke test passed. The manual-only checks were not run.

## Validation Audit 2026-12-30

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |
