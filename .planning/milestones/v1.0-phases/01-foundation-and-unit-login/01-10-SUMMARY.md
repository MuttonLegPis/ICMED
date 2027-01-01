---
phase: 01-foundation-and-unit-login
plan: 10
subsystem: infra
tags: [tauri, nsis, installer, windows, validation, secrets-scan]

requires:
  - phase: 01-08
    provides: "Desktop wiring, app smoke test and docs/windows-checklist.md"
  - phase: 01-09
    provides: "Deployed Worker, unit accounts and src-tauri/api-url.txt"
provides:
  - "icmed_0.1.0_x64-setup.exe in the user's Downloads folder, built from app code 2397780"
  - "Build under test recorded in the Windows checklist"
  - "Automated rows of 01-VALIDATION.md run and green"
affects: [phase-1-verification, phase-2]

actuals:
  tokens: 13300
  basis: touched  # chars/4 over the diff, the files read for the tasks and the check output seen
  tasks: 2
  commits: 2
commits: 2
plan_head_before: 88c22e02782fdcd5bdc211155a1aeffdb4001edc
plan_head_after: ef4f4ae269f27aa136aa108e2c267fba9d4c7f7a

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified: [docs/windows-checklist.md, .planning/phases/01-foundation-and-unit-login/01-VALIDATION.md]

key-decisions:
  - "REQ-project-scaffold and REQ-unit-login stay open until the user reports the Windows 11 checks"

requirements-completed: [REQ-project-scaffold, REQ-unit-login]  # copied from the plan; NOT marked in REQUIREMENTS.md, the Windows checks are pending

coverage:
  - id: D1
    description: "Installer built from committed code with the production address; the copy in Downloads matches the build and its hash is recorded"
    requirement: REQ-project-scaffold
    verification:
      - kind: other
        ref: "01-10-PLAN.md Task 1 verify command"
        status: pass
    human_judgment: false
  - id: D2
    description: "Full git history holds no API token, JWT secret or real password"
    verification:
      - kind: other
        ref: "pattern scan of git log -p --all, hits reviewed with values masked"
        status: pass
    human_judgment: false
  - id: D3
    description: "All 35 automated validation rows pass"
    verification:
      - kind: integration
        ref: ".planning/phases/01-foundation-and-unit-login/01-VALIDATION.md"
        status: pass
    human_judgment: false
  - id: D4
    description: "Installed app: install without admin rights, online setup, printed recovery code, database path (checklist steps 2-4)"
    requirement: REQ-project-scaffold
    verification: []
    human_judgment: true
    rationale: "The installer was not run; installer prompts, printing and the installed app's folder need a person"
  - id: D5
    description: "Installed app: offline login and recovery code (steps 5-6)"
    requirement: REQ-unit-login
    verification: []
    human_judgment: true
    rationale: "Real network loss and app restarts; the smoke test used a development build and a local Worker"
  - id: D6
    description: "Installed app: password reset against the live server (step 7)"
    requirement: REQ-unit-login
    verification: []
    human_judgment: true
    rationale: "Needs the live server, and only the user may type the passwords"
  - id: D7
    description: "Installed app: second copy, 125% and 150% scaling, reset, uninstall and reinstall (steps 8-10)"
    requirement: REQ-project-scaffold
    verification: []
    human_judgment: true
    rationale: "Windows shell, scaling and uninstaller behaviour"

duration: 7min
completed: 2026-12-28
status: complete
---

# Phase 01 Plan 10: Installer build and Windows 11 hand-over Summary

**The 3.0 MiB NSIS installer is built from app code 2397780 with the production address, all automated checks pass, and the Windows 11 checks are waiting for the user**

The installer has not been run. No step of `docs/windows-checklist.md` is marked passed, and ROADMAP success criteria 1-3 are not confirmed.

## Performance

- **Duration:** about 7 min
- **Completed:** 2026-12-28
- **Tasks:** 2 of 2
- **Files modified:** 2

## Accomplishments

- Installer: `C:\Users\Yash Shah\Downloads\icmed_0.1.0_x64-setup.exe`, 3,171,041 bytes
- SHA-256: `a34e8bb164c69c628643d0aa047fc4f4d312b8372e84f9439228d13d305cc0b8`
- `target/release/icmed.exe` holds `https://icmed-api.ishaclinic.workers.dev` and not the development address
- The history search found no secrets
- All 35 automated validation rows are green

## Task Commits

1. **Task 1: Build the installer from committed code** - `168a780` (docs)
2. **Task 2: Record the automated results and hand over the Windows 11 checks** - `ef4f4ae` (docs)

## Secret history search (T-01-40)

- Every commit on every ref was scanned for tokens, keys, long random strings and assigned passwords or secrets.
- The 54 masked hits are test fixtures, UI message strings, a per-run random secret in `scripts/wrangler.mjs`, the plan's fixed check value and generated Worker types.
- The only secret-like path ever committed is `worker/.dev.vars.example`, with an empty `JWT_SECRET`.
- A pattern search cannot prove that no password was ever typed into ordinary prose.
- Nothing was pushed. `origin/main` is at `c663ade`. Keep that GitHub repository private.

## Verification

- `npm run verify`: exit 0 (81 UI tests, 82 Worker tests, 55 core tests, clippy with `-D warnings`)
- Every row command of 01-VALIDATION.md: exit 0, including the app smoke test in a development build
- The 01-09 rows read production: no pending migrations, 401 without a token, 2 unit accounts. No login, no write. The staging smoke test was not repeated
- `%LOCALAPPDATA%\com.icmed.clinic` does not exist; only the `.dev` folder, from the smoke test
- No `icmed.exe` left running

## Deviations from Plan

**1. Requirements left open**
- The close-out protocol marks the plan's requirements complete. Both depend on the installed app on Windows 11, so they stay `Pending` in REQUIREMENTS.md.

The first build also downloaded Tauri's `nsis_tauri_utils` 0.6.1 helper along with the approved NSIS 3.13, both hash-checked by the Tauri CLI.

## Issues Encountered

None.

## User Setup Required

Run steps 2-10 of `docs/windows-checklist.md` on Windows 11 and report what you saw. The build talks to production, and 10 wrong passwords in a row lock a unit for 15 minutes.

## Next Phase Readiness

- Phase 1 verification waits for the checklist results (D4-D7).
- Still open from 01-09: no CPU margin at 25 rows per push, and no password length minimum.

---
*Phase: 01-foundation-and-unit-login*
*Completed: 2026-12-28*

## Self-Check: PASSED

The installer is in Downloads, commits 168a780 and ef4f4ae are on HEAD, and the coverage block classifies with 7 entries.
