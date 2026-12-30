---
phase: "3"
slug: "visit-notes"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: validated
nyquist_compliant: false
wave_0_complete: true
created: "2026-12-30"
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest (jsdom), cargo test, scripts/app-smoke.mjs (real window) |
| **Config file** | vitest.config.ts |
| **Quick run command** | `npx vitest run src/<file>.test.ts` or `cargo test -p icmed-core visits` |
| **Full suite command** | `npm run verify`, then `npm run app:build && node scripts/app-smoke.mjs` |

## Sampling Rate

- After every task commit: quick run command
- After every plan wave: full suite command
- Before `/gsd-verify-work`: full suite green

## Verification Map, Wave 0 and Manual-Only

See `03-RESEARCH.md` § Validation Architecture. Per-task rows are in each PLAN.md `<verify>`.

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < {N}s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** {pending / approved YYYY-MM-DD}

## Manual-Only (end of phase)

Not tried in the real window: the leave question, "Try again", save on blur or minimise, the date picker by mouse, Windows shutdown or sign-out, paste from real Word or a browser, layout/zoom and keyboard-only preview checks.

## Validation Audit 2026-12-29

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |
