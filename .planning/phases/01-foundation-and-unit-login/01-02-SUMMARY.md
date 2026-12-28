---
phase: 01-foundation-and-unit-login
plan: 02
subsystem: auth
tags: [d1, sqlite, hono, jose, zod, sha-256, jwt, wrangler, vitest]

requires:
  - phase: 01-foundation-and-unit-login
    provides: "plan 01-01 Worker package, wrangler config and test runner"
provides:
  - "D1 schema: patients, case_files, visits, users, sync_counter"
  - "POST /auth/login and the requireToken middleware on /sync/*"
  - "scripts/account.mjs (create or reset a unit login) and scripts/wrangler.mjs (runWrangler)"
  - "Test helpers seedUser, resetDb, login with D1 migrations applied in Vitest"
affects: [01-05, 01-06, 01-09]

actuals:
  tokens: 19700
  basis: touched  # chars/4 over the diff, the files read for the tasks and the test output
  tasks: 3
  commits: 6
commits: 6
plan_head_before: 2b7287b27c7d6c58e48e321215df119b79989e7e
plan_head_after: 70719fbe8d4606e9467743b22f148dc2d5510a95

tech-stack:
  added: []
  patterns:
    - "Token-protected routes go under /sync/*; userId and clinicId are on the Hono context"
    - "Scripts run wrangler through runWrangler, never through a shell"

key-files:
  created: [worker/migrations/0001_initial.sql, worker/src/auth.ts, worker/src/password.ts, worker/test/apply-migrations.ts, worker/test/helpers.ts, worker/test/schema.test.ts, worker/test/auth.test.ts, scripts/wrangler.mjs, scripts/account.mjs, scripts/account.test.mjs]
  modified: [worker/src/index.ts, worker/vitest.config.ts]

key-decisions:
  - "A login attempt is counted in one UPDATE before the password is checked, so a parallel burst gets at most 10 checks"
  - "The account script refuses passwords over 256 characters, the most the login route accepts"

requirements-completed: [REQ-schema-and-sync-api, REQ-unit-login]

coverage:
  - id: D1
    description: "D1 schema with seq and updated_at indexes, no foreign keys, no unique patient_code, applied to local D1"
    requirement: REQ-schema-and-sync-api
    verification:
      - kind: integration
        ref: "worker/test/schema.test.ts; npm --prefix worker run wrangler -- d1 migrations apply icmed --local"
        status: pass
    human_judgment: false
  - id: D2
    description: "POST /auth/login: 12 h token, same 401 for unknown users, 10-try 15-minute lockout, 400 on a bad body"
    requirement: REQ-unit-login
    verification:
      - kind: integration
        ref: "worker/test/auth.test.ts#POST /auth/login"
        status: pass
    human_judgment: false
  - id: D3
    description: "/sync refuses missing, forged, expired, revoked and deleted-user tokens"
    requirement: REQ-unit-login
    verification:
      - kind: integration
        ref: "worker/test/auth.test.ts#/sync token check"
        status: pass
    human_judgment: false
  - id: D4
    description: "Account script creates and resets a unit login without putting the password in arguments or SQL"
    requirement: REQ-unit-login
    verification:
      - kind: unit
        ref: "node --test scripts/account.test.mjs"
        status: pass
      - kind: manual_procedural
        ref: "two piped runs with a faked terminal against local D1: token_version 1 then 2, temp folder removed"
        status: pass
    human_judgment: false
  - id: D5
    description: "Typed password stays hidden in a real PowerShell or Windows Terminal window"
    requirement: REQ-unit-login
    verification: []
    human_judgment: true
    rationale: "The agent has no real terminal; echo off depends on the console's raw mode"

duration: 3min
completed: 2026-12-28
status: complete
---

# Phase 1 Plan 02: Cloud Schema, Login and Account Script Summary

**D1 schema, salted SHA-256 login with lockout and 12-hour HS256 tokens, a per-request token check on /sync, and a one-command unit account script**

## Performance

- **Duration:** about 3 min
- **Started:** 2026-12-28T05:32:00Z
- **Completed:** 2026-12-28T05:35:05Z
- **Tasks:** 3 of 3
- **Files:** 10 created, 2 modified

## Accomplishments

- D1 schema written, tested and applied to local D1
- `POST /auth/login` and `requireToken` matching the HTTP contract
- `scripts/account.mjs` creates or resets a unit login

## Task Commits

Each task has a failing-test commit and then the implementation commit.

1. **Task 1: D1 schema** - `ebef89a` (test), `88a73e1` (feat)
2. **Task 2: Server login and token middleware** - `025e7e1` (test), `b78f29f` (feat)
3. **Task 3: Account create and reset script** - `412d67e` (test), `70719fb` (feat)

## Verification

- `npm --prefix worker test`: 40 passed; `npm --prefix worker run typecheck`: exit 0
- `node --test scripts/account.test.mjs`: 6 passed
- `npm test` (UI): 4 passed
- `node scripts/account.mjs --unit vasna --local < /dev/null`: exit 1, says a terminal is needed
- The only `console.` call in `worker/src` logs method, path and error name
- Nothing was pushed; no cloud target was touched

## Decisions Made

See `key-decisions` above.

## Deviations from Plan

**1. [Rule 2 - Missing critical] Upper password limit in the account script**
- **Found during:** Task 3
- **Issue:** The script could set a password longer than 256 characters, which the login route refuses.
- **Fix:** The script accepts 10 to 256 characters.
- **Files modified:** scripts/account.mjs, scripts/account.test.mjs
- **Committed in:** `412d67e`, `70719fb`

**Total deviations:** 1 auto-fixed. **Impact on plan:** none on scope.

## Issues Encountered

None.

## Known Stubs

None.

## User Setup Required

None from this plan.

## Next Phase Readiness

- `/sync/*` returns 404 with a valid token until plan 01-05 adds the routes.
- Local D1 has the schema and no accounts.

## Self-Check: PASSED

All key files exist, the six task commits are on HEAD, and the coverage block classifies with no errors.
