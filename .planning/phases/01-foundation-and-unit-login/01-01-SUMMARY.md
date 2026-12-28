---
phase: 01-foundation-and-unit-login
plan: 01
subsystem: infra
tags: [vue, vite, vitest, typescript, tauri-api, hono, cloudflare-workers, d1, wrangler]

requires: []
provides:
  - "npm package `icmed` (Vue UI) with every root script later plans use"
  - "npm package `icmed-worker` (Hono Worker) with production and staging definitions"
  - "UI half of the first end-to-end path: getSession() and the matching heading"
  - "LF line endings and ignore rules for secrets, databases and build output"
affects: [01-04, 01-05, 01-07, 01-09, 01-11]

actuals:
  tokens: 22000
  basis: touched  # chars/4; lockfiles and the generated worker-configuration.d.ts are left out
  tasks: 3
  commits: 2
commits: 2
plan_head_before: f53c2aaadd0a60894e6b8ee5be807c9236694b1d
plan_head_after: c6ad48ecc419ed214d8df4039ed881f7a9976098

tech-stack:
  added: [vue 3.5.48, vue-router 5.7.7, "@tauri-apps/api 2.13.0", "@tauri-apps/cli 2.13.1", vite 8.4.6, "@vitejs/plugin-vue 6.1.2", typescript ~6.0.3, vue-tsc 3.4.5, vitest 5.1.2, "@vue/test-utils 2.6.0", jsdom 31.3.0, hono 4.13.28, jose 6.3.1, zod 4.6.7, wrangler 4.177.0, "@cloudflare/vitest-plugin 1.13.2"]
  patterns:
    - "Only src/adapters/desktop.ts imports the Tauri packages"
    - "Worker commands run from the root as `npm --prefix worker run wrangler -- ARGS`"

key-files:
  created: [.gitattributes, .gitignore, package.json, src/App.vue, src/App.test.ts, src/adapters/desktop.ts, worker/package.json, worker/wrangler.jsonc, worker/src/index.ts, worker/test/app.test.ts, worker/worker-configuration.d.ts]
  modified: [docs/cloudflare-setup.md]

key-decisions:
  - "Worker compatibility_date is 2026-12-17, the newest the installed workerd (1.20261217.1) supports"
  - "Worker error handler logs method, path and error name only, because error messages can quote the request body"
  - "vitest.config.ts lists the Vue plugin itself and does not import vite.config.ts, which avoids a Vite configLoader warning"

patterns-established:
  - "Worker errors answer as JSON {error: code} with no detail"

requirements-completed: [REQ-project-scaffold]

coverage:
  - id: D1
    description: "Repository rules: LF endings in every checkout; secrets, database files and build output ignored"
    requirement: REQ-project-scaffold
    verification:
      - kind: other
        ref: "git check-attr eol -- scripts/dev-env.sh; git check-ignore node_modules dist target clinic.db worker/.dev.vars"
        status: pass
    human_judgment: false
  - id: D2
    description: "Vue UI package builds, type-checks and passes its tests from a clean install; App.vue shows the heading for each session answer"
    requirement: REQ-project-scaffold
    verification:
      - kind: unit
        ref: "src/App.test.ts (4 tests); npm ci && npm run build && npm test"
        status: pass
    human_judgment: false
  - id: D3
    description: "Worker package type-checks and answers unknown routes and unhandled errors with JSON that has no detail"
    requirement: REQ-project-scaffold
    verification:
      - kind: integration
        ref: "worker/test/app.test.ts (2 tests); npm run verify:web"
        status: pass
    human_judgment: false
  - id: D4
    description: "Cloudflare guide steps 5 and 6 work for the user on this Windows PC"
    verification: []
    human_judgment: true
    rationale: "The Git Bash block asks for the user's Cloudflare secrets, so it was not run"

duration: 3min
completed: 2026-12-28
status: complete
---

# Phase 1 Plan 01: npm Workspace Summary

**Vue 3 UI package and Hono Worker package that build, type-check and pass their first tests on Windows, with all approved npm dependencies pinned and installed**

## Performance

- **Duration:** about 3 min (tasks 2 and 3, this continuation run)
- **Started:** 2026-12-28T05:27:05Z
- **Completed:** 2026-12-28T05:29:58Z
- **Tasks:** 3 of 3
- **Files:** 22 created, 1 modified

## Dependency Approval (Task 1)

On 2026-12-28 the user replied "approved" to the full npm and crates.io list in the plan, including the NSIS download by the Tauri CLI. The plan run that reached this gate recorded no `node_modules` folder, and there was still none when this continuation started. Task 1 changed no files, so it has no commit.

## Accomplishments

- Repository rules for line endings and ignored files
- Vue UI package with `getSession()` and the first screen headings
- Worker package with production and staging definitions and a JSON 404/500
- Cloudflare guide steps 5 and 6 rewritten for Git Bash on this PC

## Task Commits

1. **Task 1: User approves the dependency list** - no commit (no files)
2. **Task 2: Repository rules and the Vue UI package** - `544d526` (feat)
3. **Task 3: Worker package and the Windows note** - `c6ad48e` (feat)

## Verification

- `npm ci && npm run build && npm test`: exit 0, 4 tests passed
- `npm --prefix worker ci && npm --prefix worker run typecheck && npm run verify:web`: exit 0, 2 Worker tests passed
- Neither install used `--legacy-peer-deps` or `--force`
- No caret ranges in either package.json; `origin` is still `https://github.com/MuttonLegPis/ICMED.git`; nothing was pushed
- Extra check: `wrangler deploy --dry-run --env staging` binds `DB` to `icmed-staging`

## Decisions Made

See `key-decisions` above.

## Deviations from Plan

None - plan executed as written. Two tests go beyond it: the plain-browser case and the Worker's 500 answer.

## Issues Encountered

- `npm audit` reports 5 moderate findings in the root package, all under `@vue/test-utils` > `js-beautify` (`glob`, `minimatch`, `editorconfig`). They are test-only and not shipped. The offered fix downgrades an approved version, so nothing was changed. The Worker package reports none.
- Wrangler 4.177.0 prints a notice suggesting a new `cf` CLI. It was not installed or run.

## Known Stubs

None. `database_id` in `worker/wrangler.jsonc` is the all-zero UUID on purpose until plan 01-09.

## User Setup Required

None from this plan. The user may do steps 1 to 6 of `docs/cloudflare-setup.md` early.

## Next Phase Readiness

- The custom `onError` turns every error into a 500, including Hono's `HTTPException`. A later plan that uses Hono's validator or auth middleware must pass those through with `err.getResponse()`.
- `JWT_SECRET` is not yet in the generated `Env` type. Run `npm --prefix worker run types` once `.dev.vars` exists.
- The UI has only been tested against a mocked Tauri runtime; plan 01-11 adds the real window.

## Self-Check: PASSED

Key files exist, commits `544d526` and `c6ad48e` are on HEAD, and the coverage block classifies with no errors.
