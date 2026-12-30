---
phase: "2"
slug: "patients-and-case-files"
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-28"
---

# Phase 2 — Validation Strategy

Source: `02-RESEARCH.md` § Validation Architecture.

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest (jsdom); Rust built-in tests |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npm test` / `source scripts/dev-env.sh && cargo test -p icmed-core patients` |
| **Full suite command** | `source scripts/dev-env.sh && npm run verify` |

## Sampling Rate

- After every task commit: `npm test` or `cargo test -p icmed-core`
- After every plan wave: `npm run verify`
- Before `/gsd-verify-work`: full suite and `npm run app:build && node scripts/app-smoke.mjs` green

## Per-Requirement Verification Map

| Requirement | Secure Behavior | Test Type | Command | File Exists |
|-------------|-----------------|-----------|---------|-------------|
| REQ-patient-registration | unit from session; input validated; locked refused | unit | `cargo test -p icmed-core patients` | W0 |
| REQ-patient-codes | trashed codes not reused; 9999 to 10000 | unit | `cargo test -p icmed-core patients` | W0 |
| REQ-duplicate-patient-warning | trashed excluded; save still works on error | unit, screen | `cargo test -p icmed-core patients`, `npm test` | W0 |
| REQ-patient-age | edit keeps `age_recorded_on` | unit | `npm test`, `cargo test -p icmed-core patients` | W0 |
| REQ-case-file-page | routes, Back, edit, load error | screen | `npm test` | W0 |

## Wave 0 Requirements

- [x] Rust patient tests (`cargo test -p icmed-core patients`: 42 passed)
- [x] `src/patient.test.ts`, `src/views/HomeView.test.ts`, `PatientFormView.test.ts`, `CaseFileView.test.ts` (exist; `npm test`: 499 passed)

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Sticky basic-info bar and layout | REQ-case-file-page | jsdom has no layout | Check at 1024x640 and 125%/150% scaling |

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] No 3 consecutive tasks without automated verify
- [x] No watch-mode flags
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

## Validation Audit 2026-12-30

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |
