---
phase: 01-foundation-and-unit-login
plan: 05
subsystem: api
tags: [d1, sqlite, hono, zod, sync, pagination, wrangler, smoke-test]

requires:
  - phase: 01-foundation-and-unit-login
    provides: "plan 01-02 D1 schema, requireToken on /sync/*, runWrangler and buildAccountSql"
provides:
  - "POST /sync/push: strict validation, one-batch seq assignment, newest edit wins, winning rows returned"
  - "GET /sync/pull: 500-row pages from one snapshot with a seq cursor"
  - "startLocalWorker({persistTo, port}) in scripts/wrangler.mjs"
  - "scripts/smoke.mjs: repeatable 1,200-row check of a local or staging Worker"
affects: [01-06, 01-08, 01-09]

actuals:
  tokens: 18600
  basis: touched  # chars/4 over the diff, the files read for the tasks and the test output
  tasks: 3
  commits: 5
commits: 5
plan_head_before: a6dd760c0ef542fabe407bd7fd3db227349a6671
plan_head_after: db8feda499b8fea5fa58e30b717fb138dea1e33a

tech-stack:
  added: []
  patterns:
    - "The keys of rowSchemas are the only table and column names put into sync SQL"
    - "Local end-to-end checks use startLocalWorker with a temporary --persist-to folder"

key-files:
  created: [worker/src/schema.ts, worker/src/sync.ts, worker/test/sync.test.ts, worker/test/paging.test.ts, scripts/smoke.mjs, scripts/smoke.test.mjs]
  modified: [worker/src/index.ts, worker/test/helpers.ts, worker/test/auth.test.ts, scripts/wrangler.mjs]

key-decisions:
  - "A pushed row must carry every column (null when empty), so an update can never blank a column by omission"
  - "smoke.mjs --local takes no --url: it always starts its own Worker on a temporary state folder"

requirements-completed: [REQ-schema-and-sync-api]

coverage:
  - id: D1
    description: "Push assigns seq in the same batch as the write, keeps the newest edit, returns winning rows, refuses users, bad input and oversized requests, and rolls a failed batch back"
    requirement: REQ-schema-and-sync-api
    verification:
      - kind: integration
        ref: "worker/test/sync.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Pull returns every row exactly once in rising seq, in pages of at most 500, using the seq indexes"
    requirement: REQ-schema-and-sync-api
    verification:
      - kind: integration
        ref: "worker/test/paging.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Smoke script pushes and pulls 1,200 rows on a local Worker and leaves no process or temp folder behind"
    requirement: REQ-schema-and-sync-api
    verification:
      - kind: e2e
        ref: "node scripts/smoke.mjs --local"
        status: pass
    human_judgment: false
  - id: D4
    description: "Smoke script refuses every target except its own local Worker and an https icmed-api-staging host"
    verification:
      - kind: unit
        ref: "node --test scripts/smoke.test.mjs"
        status: pass
    human_judgment: false
  - id: D5
    description: "Smoke script passes against the deployed staging Worker without Error 1102"
    verification: []
    human_judgment: true
    rationale: "No staging Worker exists until plan 01-09; local runs do not show CPU-limit compliance"

duration: 6min
completed: 2026-12-28
status: complete
---

# Phase 1 Plan 05: Sync API and Smoke Test Summary

**Push with per-row sequence numbers and newest-edit-wins, snapshot pull in 500-row pages, and a one-command 1,200-row check of a running Worker**

## Performance

- **Duration:** about 6 min
- **Started:** 2026-12-28T06:00:20Z
- **Completed:** 2026-12-28T06:06:05Z
- **Tasks:** 3 of 3
- **Files:** 6 created, 4 modified

## Accomplishments

- `POST /sync/push` and `GET /sync/pull` match the contract plan 01-06 builds against
- 1,200 rows with one timestamp come back exactly once, also when a push lands between pages
- `node scripts/smoke.mjs --local` checks the whole path on a real `wrangler dev`, also with no `worker/.wrangler`

## Task Commits

1. **Task 1: Push** - `43adbe4` (test), `0f753e0` (feat)
2. **Task 2: Pull** - `260bcf2` (test), `243ec31` (feat)
3. **Task 3: Smoke script** - `db8feda` (feat)

## RED Evidence

Both records were classified `RED_EVIDENCE_OK` by `check tdd-red-evidence` from Vitest TAP reports (exit 1). They are in `.gsd/tdd-evidence/01-05/`, which git ignores.

| Task | Target test | Expected | Actual | semanticAssessment |
|------|-------------|----------|--------|--------------------|
| 1 | `one row of each table is accepted with different rising seq values` | 200 | 404 | failed on the status assertion; no push route |
| 2 | `1,200 rows with one updated_at come back exactly once each` | 200 | 404 | failed on the pull status assertion; no pull route |

## Verification

- `npm --prefix worker test`: 82 passed; `npm --prefix worker run typecheck`: exit 0
- `node --test scripts/smoke.test.mjs scripts/account.test.mjs`: 7 passed
- `node scripts/smoke.mjs --local`: 1,200 pushed, 1,200 found once; afterwards the port refuses connections and no `workerd` runs
- `--staging --url https://icmed-api.example.workers.dev` exits 1 before any request
- A failing run (`--batch 101`) exits 1, names the step and still cleans up
- `worker/src/sync.ts` and `schema.ts` never name `users`
- Nothing was pushed to git; no staging or production target was touched

## Decisions Made

See `key-decisions` above.

## Deviations from Plan

**1. [Rule 1 - Bug] Two auth tests expected 404 from `/sync/pull`**
- **Found during:** Task 2
- **Fix:** they now expect 200. **Files:** worker/test/auth.test.ts. **Commit:** `243ec31`

**2. [Rule 1 - Bug] Smoke run exited 1 after passing**
- **Found during:** Task 3
- **Issue:** Windows still held the database files when the temp folder was removed (EPERM).
- **Fix:** asynchronous `rm` with retries; a folder that cannot be removed is reported, not fatal. **Commit:** `db8feda`

**3. [Rule 1 - Bug] A busy port could go unnoticed**
- **Found during:** Task 3
- **Issue:** Windows lets 127.0.0.1 be bound beside another program's 0.0.0.0 listener.
- **Fix:** `startLocalWorker` also tries to connect to a requested port. **Commit:** `db8feda`

**4. [Rule 2 - Missing critical] No automated test for the production guard (T-01-20)**
- **Found during:** Task 3
- **Fix:** `checkTarget` is exported and covered by `scripts/smoke.test.mjs`. **Commit:** `db8feda`

**Total deviations:** 4 auto-fixed (3 bugs, 1 missing test). Row factories for both test files are in `worker/test/helpers.ts`.

## Issues Encountered

None open.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

For plan 01-06 and Phase 4 (push client):

- A push is limited to 100 rows and also to 1 MiB, so batch by bytes too or long notes give 413.
- Send every column, lowercase UUIDs, and times as `YYYY-MM-DDTHH:MM:SS.sssZ`; anything else rejects the whole batch with 400.
- Pull pages are limited by rows, not bytes (`shortcut:` comment in `worker/src/schema.ts`).

For plan 01-09:

- A staging smoke run resets the staging `vasna` password to a random one (set it again with `account.mjs`) and leaves 1,200 made-up rows in the staging database.
- `--batch` lowers the rows per push if staging returns Error 1102.
- `npm run verify` does not run the script tests; run them with `node --test scripts/smoke.test.mjs scripts/account.test.mjs`.

## Self-Check: PASSED

The created files exist, the five task commits are on HEAD, and the coverage block classifies with no errors.
