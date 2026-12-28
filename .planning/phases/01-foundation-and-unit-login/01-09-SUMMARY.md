---
phase: 01-foundation-and-unit-login
plan: 09
subsystem: infra
tags: [cloudflare, workers, d1, wrangler, cpu-limit, deployment, accounts]

requires:
  - phase: 01-02
    provides: "Login route, account script and the setup guide"
  - phase: 01-05
    provides: "Push and pull routes, PUSH_MAX_ROWS and scripts/smoke.mjs"
provides:
  - "Production Worker https://icmed-api.ishaclinic.workers.dev and staging https://icmed-api-staging.ishaclinic.workers.dev"
  - "D1 databases icmed and icmed-staging (APAC), migrations applied, a separate JWT_SECRET for each Worker"
  - "vasna and vadodara accounts in production"
  - "src-tauri/api-url.txt and a setup guide with deploy, account and password reset commands"
affects: [01-10, phase-04-sync]

actuals:
  tokens: 18300  # chars/4 over the diff and the listed task files; verification output not counted
  tasks: 3
  commits: 3
commits: 3  # measured; includes b2b19d3, the user-directed change made after Task 2
plan_head_before: c9fd8cd2601189c7e9c717c33727138eb39109fb
plan_head_after: b2b19d3bc42ec21f749deed5951c462620c869a6

tech-stack:
  added: []
  patterns:
    - "Staging is a second Worker and database; the smoke script runs only there or locally"
    - "Production wrangler commands pass --env=\"\", as written in docs/cloudflare-setup.md"

key-files:
  created: [src-tauri/api-url.txt]
  modified: [worker/wrangler.jsonc, worker/src/schema.ts, scripts/smoke.mjs, worker/test/sync.test.ts, worker/test/paging.test.ts, docs/cloudflare-setup.md, scripts/account.mjs, scripts/account.test.mjs, docs/windows-checklist.md]

key-decisions:
  - "PUSH_MAX_ROWS lowered from 100 to 25; the Phase 4 push client must send at most 25 rows per push"
  - "Phase 4 keeps a local record marked unsent until the server confirms it; a resent saved row comes back as rejected with the identical server row, which is fine"
  - "Preview URLs are off and workers.dev is on, set explicitly in wrangler.jsonc"
  - "User removed the 10-character password minimum; only an empty password is refused, maximum 256, lockout unchanged"

requirements-completed: [REQ-schema-and-sync-api, REQ-unit-login]  # copied from the plan; REQ-unit-login stays open in REQUIREMENTS.md until 01-10 finishes

coverage:
  - id: D1
    description: "Production Worker is live over HTTPS with its schema applied and refuses requests without a token"
    requirement: REQ-schema-and-sync-api
    verification:
      - kind: other
        ref: "GET /sync/pull without a token returns 401; tables present; no pending migrations"
        status: pass
    human_judgment: false
  - id: D2
    description: "Deployed staging Worker passes login, 1,200-row push and pull with pushes of 25 rows"
    requirement: REQ-schema-and-sync-api
    verification:
      - kind: e2e
        ref: "node scripts/smoke.mjs --staging (25 rows per push), exit 0"
        status: pass
    human_judgment: true
    rationale: "The highest captured push CPU time equals the 10 ms limit and wrangler tail dropped events, so someone must accept that there is no margin"
  - id: D3
    description: "vasna and vadodara accounts exist in the production database"
    requirement: REQ-unit-login
    verification:
      - kind: manual_procedural
        ref: "Read of username, clinic_id and token_version in production D1 after the user ran scripts/account.mjs"
        status: pass
    human_judgment: false
  - id: D4
    description: "Production address is built into the desktop app"
    requirement: REQ-unit-login
    verification: []
    human_judgment: true
    rationale: "src-tauri/api-url.txt is written, but no desktop release build was run"
  - id: D5
    description: "Setup guide gives the database, migration, secret, deploy, account and password reset commands"
    verification: []
    human_judgment: true
    rationale: "No password reset was run, and secret put and deploy for production were run without the --env=\"\" flag the guide shows"
  - id: D6
    description: "Unit passwords no longer need 10 characters"
    requirement: REQ-unit-login
    verification:
      - kind: unit
        ref: "node --test scripts/account.test.mjs"
        status: pass
    human_judgment: false

duration: 100min
completed: 2026-12-28
status: complete
---

# Phase 01 Plan 09: Cloudflare deployment and unit accounts Summary

**The sync API is live on Cloudflare in production and staging with both unit accounts, after lowering a push from 100 to 25 rows to fit the free plan's 10 ms CPU limit**

## Performance

- **Duration:** about 100 min wall clock, including the two user checkpoints (approximate: measured from the end of plan 01-08)
- **Started:** about 2026-12-28T06:29Z
- **Completed:** 2026-12-28
- **Tasks:** 3
- **Files modified:** 11 across the three commits (one of them STATE.md)

## Accomplishments

- Production `https://icmed-api.ishaclinic.workers.dev` and staging `https://icmed-api-staging.ishaclinic.workers.dev` are deployed.
- D1 in APAC: `icmed` `0b4fcc28-5035-4381-a30b-6baccad02db0`, `icmed-staging` `210f0271-b4be-41cd-a7c3-a276a9898b44`.
- Each Worker has its own JWT_SECRET.
- Production accounts exist: `vasna` and `vadodara`, each with its own clinic_id and token_version 1.
- The production address is in `src-tauri/api-url.txt`.
- `docs/cloudflare-setup.md` holds the deploy, account and password reset commands.

## CPU time on deployed staging

Highest CPU ms captured per route. The limit is 10.

| Rows per push | Push | Login (success / wrong password) | Pull (500 rows) |
|---------------|------|----------------------------------|-----------------|
| 100 | 11 (first push) | 8 / not captured | not reliably captured (one event, 1 ms) |
| 50 | 15 (3 of 19 captured were 13-15) | 7 / 5 | 8 |
| 25 (deployed) | 10 | 3 / 6 | 7 |

- All three smoke runs exited 0, with no Error 1102 and every outcome `ok`.
- `wrangler tail` drops events: the 25-row run captured 36 of 49 pushes and 7 of 8 pulls.
- **There is no margin at 25 rows.** The highest captured push is exactly the limit, and uncaptured requests are unknown.

## Task Commits

1. **Task 1: User creates the Cloudflare account and saves the credentials** - no commit (user action; deployment approved)
2. **Task 2: Apply remote migrations, deploy and test staging, then production** - `c998713` (fix), `2397780` (feat)
3. **Task 3: User creates the Vasna and Vadodara logins** - no commit (user action)

**User-directed change after Task 2:** `b2b19d3` (fix)

## Verification

- Task 2 verify passed: no pending migrations, 82 worker tests, 401 from production without a token.
- Also passed: typecheck, the smoke unit test, a local smoke run and `wrangler types --check`.
- Production got read checks only. The smoke script never ran there.
- Task 3: both accounts read back from production.
- At close-out, on `b2b19d3`: 82 worker tests and the 7 script tests pass, and `icacls` on the credentials file lists only the user, SYSTEM and Administrators. Nothing was run against Cloudflare.

## Decisions Made

See `key-decisions` above.

## Deviations from Plan

### Auto-fixed Issues

**1. [Plan rule] Push limit lowered from 100 to 25 rows**
- **Found during:** Task 2
- **Issue:** Pushes of 100 and 50 rows used up to 11 and 15 ms of CPU.
- **Fix:** PUSH_MAX_ROWS is 25; the tests and the smoke default follow it. The plan allowed this step.
- **Impact:** The Phase 4 push client must send at most 25 rows per push. `01-05-SUMMARY.md` still says 100.
- **Committed in:** `c998713`

**2. [Rule 2 - Missing Critical] Preview URLs turned off**
- **Found during:** Task 2
- **Issue:** Wrangler had enabled Preview URLs on the first staging deploy, which adds public addresses nobody asked for.
- **Fix:** `preview_urls: false` and `workers_dev: true` in `wrangler.jsonc`.
- **Committed in:** `2397780`

**3. The guide differs slightly from the commands that were run (D-16)**
- The guide uses `--env=""` for production commands. `secret put` and `deploy` were run without it.
- The flag was checked with a deploy dry run and `migrations list`.

### User-directed

**4. 10-character password minimum removed**
- **Requested by:** the user, after Task 2
- **Change:** Only an empty password is refused. The maximum stays 256 and the lockout (10 failures, 15 minutes) is unchanged.
- **Supersedes:** the "10 or more characters" text in this plan's Task 3, and in plan 01-02.
- **Security effect:** This weakens the "10+ character passwords" mitigation of threat T-01-03, and the same assumption behind accepted risk T-01-07. The API is public, so a short or common password can be guessed within the lockout rate (about 960 tries a day per account).
- **Committed in:** `b2b19d3`

---

**Total deviations:** 3 during execution (push limit, Preview URLs, guide flag) and 1 user-directed.
**Impact on plan:** The deployment goals are met. The CPU margin and the password rule are the two open risks.

## Issues Encountered

- The desktop release build was not run, so the built-in address is untested in an installed app (plan 01-10).

## User Setup Required

None outstanding. The user created the account, token and both logins during Tasks 1 and 3.

## Next Phase Readiness

- Ready for 01-10 (local installer build and Windows 11 checks).
- Phase 4: send at most 25 rows per push, and also stay under the 1 MiB body limit.
- Phase 4: keep a local record marked unsent until the server confirms it. A resent row that was already saved comes back in `rejected` with the identical server row; the client must treat that as saved.
- Staging holds 3,600 made-up rows, and its `vasna` password is random.

## Known Stubs

None.

---
*Phase: 01-foundation-and-unit-login*
*Completed: 2026-12-28*

## Self-Check: PASSED

`src-tauri/api-url.txt` exists; commits c998713, 2397780 and b2b19d3 are on HEAD; the coverage block classifies with no errors.
