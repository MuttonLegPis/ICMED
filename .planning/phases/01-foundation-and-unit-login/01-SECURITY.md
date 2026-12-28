---
phase: "1"
slug: "foundation-and-unit-login"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-28"
---

# Phase 1 — Security

> Threat register from the PLAN.md files, verified by gsd-security-auditor at L1 (presence in code or records).

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| internet to Worker | Public API | Passwords, tokens, records |
| dev machine to Cloudflare | API token controls the account | Deploy and account commands |
| webview to Rust core | Only desktop adapter commands | Passwords, records |
| PC disk | Local clinic.db (readable if copied, D-09) | Patient records |

## Threat Register

Severity and mitigation text are in each plan's `<threat_model>`. Evidence paths are from the project root.

| Threat ID | Category | Component | Severity | Disposition | Mitigation (evidence) | Status |
|-----------|----------|-----------|----------|-------------|-----------------------|--------|
| T-01-SC (npm) | Tampering | npm installs | high | mitigate | Exact versions, tracked lockfiles, `npm ci` | closed |
| T-01-SC (cargo) | Tampering | cargo installs | high | mitigate | Pinned crates, tracked `Cargo.lock` | closed |
| T-01-01 | Information disclosure | git repository | high | mitigate | `.gitignore` | closed |
| T-01-02 | Elevation | webview | medium | mitigate | CSP, only `core:default` | closed |
| T-01-03 | Spoofing | POST /auth/login | high | mitigate | 10-try, 15-minute lockout and same 401 (`worker/src/auth.ts`). Length clause accepted, R-09 | closed |
| T-01-04 | Spoofing | requireToken | high | mitigate | HS256, 12 h, token_version (`worker/src/auth.ts`) | closed |
| T-01-05 | Information disclosure | account script, logs | high | mitigate | Hidden prompt, no password args (`scripts/account.mjs`) | closed |
| T-01-06 | Tampering | account SQL | medium | mitigate | Strict value checks (`scripts/account.mjs`) | closed |
| T-01-07 | Information disclosure | fast hash if D1 leaks | medium | accept | R-10 | closed |
| T-01-08 | Denial of service | lockout of known names | medium | accept | R-01 | closed |
| T-01-09 | Information disclosure | clinic.db contents | high | accept | R-02 | closed |
| T-01-10 | Information disclosure | password, recovery code | high | mitigate | Argon2id (`crates/core/src/auth/credentials.rs`) | closed |
| T-01-11 | Tampering | pulled rows | medium | mitigate | Typed rows, one transaction (`crates/core/src/sync.rs`) | closed |
| T-01-12 | Denial of service | corrupt database | medium | mitigate | WAL and FULL (`crates/core/src/db.rs`) | closed |
| T-01-13 | Elevation | direct invoke | medium | mitigate | Import-rule test (`src/adapters/adapters.test.ts`) | closed |
| T-01-14 | Spoofing | MemoryAdapter in release | high | mitigate | `src/adapters/index.ts`; absent from `dist/` | closed |
| T-01-15 | Information disclosure | password on screen | low | mitigate | `PasswordField.vue` | closed |
| T-01-16 | Tampering | push SQL | high | mitigate | Strict schemas (`worker/src/schema.ts`) | closed |
| T-01-17 | Elevation | users through sync | high | mitigate | No `users` table in sync, tested | closed |
| T-01-18 | Tampering | mass overwrite with stolen token | medium | accept | R-03 | closed |
| T-01-19 | Denial of service | oversized requests | medium | mitigate | Body and field limits | closed |
| T-01-20 | Tampering | test rows in production | high | mitigate | `scripts/smoke.mjs` target check | closed |
| T-01-21 | Spoofing | false 401 from a proxy | medium | mitigate | https, no redirects, exact JSON (`server.rs`) | closed |
| T-01-22 | Information disclosure | password and token | high | mitigate | Redacted `Secret`, https, memory-only session | closed |
| T-01-23 | Elevation | row tagging | medium | mitigate | `service.rs` | closed |
| T-01-24 | Tampering | reset at the PC | medium | mitigate | RESET plus secret, rename only | closed |
| T-01-25 | Spoofing | unlimited local guesses | medium | accept | R-04 | closed |
| T-01-26 | Information disclosure | recovery code | medium | mitigate | No copy or storage (`SetupView.vue`) | closed |
| T-01-27 | Information disclosure | typed passwords | medium | mitigate | Fields cleared, no logging | closed |
| T-01-28 | Tampering | accidental reset | medium | mitigate | `ResetDialog.vue` | closed |
| T-01-29 | Elevation | Home by URL | low | accept | R-05 | closed |
| T-01-30 | Elevation | Tauri commands | medium | mitigate | Seven fixed commands, core checks | closed |
| T-01-31 | Information disclosure | errors and logs | medium | mitigate | `commands.rs`, no logging | closed |
| T-01-32 | Spoofing | wrong server in release | high | mitigate | `src-tauri/build.rs` | closed |
| T-01-33 | Tampering | unsigned installer | medium | accept | R-06 | closed |
| T-01-35 | Information disclosure | API token, JWT_SECRET | high | mitigate | File restricted by `icacls`, outside repo | closed |
| T-01-36 | Tampering | test data in production | high | mitigate | Separate staging database | closed |
| T-01-37 | Denial of service | free-plan CPU limit | high | mitigate | Push limit 25; 10 ms highest captured, no margin | closed |
| T-01-38 | Spoofing | shared JWT secret | medium | mitigate | Separate random secrets (recorded) | closed |
| T-01-39 | Denial of service | request floods | medium | accept | R-07 | closed |
| T-01-40 | Information disclosure | git history | high | mitigate | 76 commits rescanned, fixtures only | closed |
| T-01-41 | Tampering | installer swapped | low | mitigate | SHA-256 recorded and matched | closed |
| T-01-42 | Repudiation | checks marked untested | medium | mitigate | Manual checks left unticked | closed |
| T-01-43 | Tampering | Rust installer | high | mitigate | Approval and winget hash check (recorded) | closed |
| T-01-44 | Tampering | dev runs changing records | high | mitigate | Separate dev data folder | closed |
| T-01-45 | Information disclosure | WebView2 debug port | low | accept | R-08 | closed |
| T-01-46 | Tampering | debug build to production | high | mitigate | `src-tauri/build.rs` | closed |
| T-01-47 | Tampering | NSIS download | medium | mitigate | Approved list, pinned CLI; `nsis_tauri_utils` was also downloaded | closed |

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| R-01 | T-01-08 | Lockout lasts 15 minutes; daily login works offline | Plan 01-02 | 2026-12-28 |
| R-02 | T-01-09 | Copied database files are readable (D-09) | User decision D-09 | 2026-12-28 |
| R-03 | T-01-18 | Both units may edit all rows; revoke with token_version; D1 Time Travel | Plan | 2026-12-28 |
| R-04 | T-01-25 | Argon2 slows tries; file access already exposes data (D-09) | Plan | 2026-12-28 |
| R-05 | T-01-29 | Routing is display only; Rust refuses data work while locked | Plan | 2026-12-28 |
| R-06 | T-01-33 | No signing certificate at $0 budget; SHA-256 recorded | Plan | 2026-12-28 |
| R-07 | T-01-39 | No free fix; login and work continue offline | Plan | 2026-12-28 |
| R-08 | T-01-45 | Needs the starting process to ask; that user can already read the database | Plan | 2026-12-28 |
| R-09 | T-01-03 | No password minimum (`b2b19d3`). Lockout still allows about 960 guesses a day per account on a public API | User (asked and accepted) | 2026-12-28 |
| R-10 | T-01-07 | Fast salted SHA-256 (D-18); random salts, no length minimum | User (asked and accepted) | 2026-12-28 |

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-28 | 48 | 48 | 0 | gsd-security-auditor, then user risk acceptance |

## Sign-Off

- [x] All threats have a disposition
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-28
