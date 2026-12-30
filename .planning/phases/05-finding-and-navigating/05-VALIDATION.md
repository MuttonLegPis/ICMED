---
phase: "5"
slug: "finding-and-navigating"
status: draft
nyquist_compliant: false
wave_0_complete: false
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
Filled once plans exist. The exact commands and their failure signs are in each plan's `<verify>`.

## Sampling Rate
- **Per task commit:** the quick command for the file touched; `npm run typecheck` for page changes.
- **Per wave merge:** `npm run verify`.
- **Phase gate:** `npm run verify`, the timing test and the smoke script green before `/gsd-verify-work`.

## Wave 0 Gaps
- [ ] `src/components/SearchDialog.test.ts` and `src/shortcuts.test.ts`
- [ ] A seeded timing test in `crates/core` (`#[ignore]`, run with `--release`)
- [ ] Memory adapter support for the three new calls
- [x] No framework install needed.

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Real Ctrl+K/N/S in a note box, a date field, the Address box and on login open no new window, save page or browser search; Ctrl+B/I/U still work; also with a Gujarati layout | REQ-keyboard-shortcuts | Synthetic key events do not prove what WebView2 does with real keys | `docs/windows-checklist.md` |
| Header stays one line at 1024x640 and 150% scaling | REQ-home-todays-visits | Needs a real window | `docs/windows-checklist.md` |

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all missing references
- [ ] No watch-mode flags
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
