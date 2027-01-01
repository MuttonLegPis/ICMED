# Phase 1: Foundation and Unit Login - Context

**Gathered:** 2026-12-27
**Status:** Ready for planning

<domain>
## Phase Boundary

A Tauri v2 + Vue 3 + SQLite app that opens on Windows 11 and logs in by unit (online or offline), on top of the full local and D1 schema and the Worker push/pull sync API.
Requirements: REQ-project-scaffold, REQ-schema-and-sync-api, REQ-unit-login.

</domain>

<decisions>
## Implementation Decisions

### Setup and accounts
- **D-01:** The Vasna and Vadodara accounts are pre-created in the cloud. There is no sign-up screen.
- **D-02:** First-time setup is online: ID and password are entered and the PC downloads its login and records.
- **D-03:** Each PC is locked to the unit chosen at setup. Changing it needs a deliberate reset.
- **D-04:** A replaced or reinstalled PC gets its data by logging in online and downloading everything. No restore-from-backup screen.
- **D-05:** The doctor or staff may do setup, so it must be self-explanatory: the cloud address is built in and only ID and password are asked.

### Passwords and recovery
- **D-06:** No change-password screen. The developer resets a password in the cloud, and the PC picks it up at its next online login. Planner note: a new password will not match the old local hash, so a failed local check must try the server when online.
- **D-07:** A one-time recovery code is shown at first-time setup, for the doctor to write down or print and keep away from the PC.
- **D-08:** When the password is forgotten offline, the code opens the app for that session only. It does not change the password.

### Patient data safety
- **D-09:** No extra protection: no database or backup encryption and no BitLocker requirement. Chosen knowing that anyone who can copy the files can read patient records.
- **D-10:** No idle auto-lock. Login lasts until the app closes.

### Login and home shell
- **D-11:** The daily login screen shows the unit name and asks for the password only (ID is entered at setup). This narrows the brief's "ID and password" wording.
- **D-12:** The unit name is always visible in the header, with the same teal accent at both units.
- **D-13:** After login, Phase 1 shows the header and an empty Today's Visits area that later phases fill in.

### Setup answers after research (2026-12-27)
- **D-14:** The user connects the git remote (GitHub) themselves. Do not create or push to a remote.
- **D-15:** A Windows 11 PC is available for testing.
- **D-16:** The user creates a dedicated Cloudflare account. Their steps are in `docs/cloudflare-setup.md`; keep it updated with exact commands.
- **D-17:** Unit passwords are set during development, typed into the account script. The user also allowed hardcoding; not chosen, so no password enters the repo.
- **D-18:** Keep server password checking simple (user: "we don't need this much security"). The PC sends the password over HTTPS; the Worker compares salted SHA-256 (Web Crypto) with the stored value and issues the token. No client-side KDF, pepper or `/auth/params`. This overrides the research wherever they differ. The local offline check still uses an Argon2 hash.

- **D-19 (2026-12-28):** Development moves to the Windows 11 PC; Google Cloud Shell is no longer the dev machine. Plan setup, scripts and verify commands for Windows. Rust, cargo and wrangler are not installed yet (Node 24 is). This overrides the Linux assumptions in the research and earlier plans.
- **D-20 (2026-12-28):** The user has connected `origin` (GitHub), satisfying D-14. Keep it; commit locally and do not push. No check may require that no remote exists.

- **D-21 (2026-12-28):** Clock skew in last-edit-wins sync (a PC set far in the future would win every conflict) is deferred to Phase 4. User confirmed.

### Claude's Discretion
- Rich text is stored as sanitized HTML (default stated to the user, not objected to).
- "Today" follows India time (IST); timestamps are stored in UTC (same basis).
- Recovery code: format, how it is stored (hashed), and when a new one is issued. Under D-08 it is expected to stay usable after being used once offline, despite "one-time" in the option shown.
- How the unit reset in D-03 works.
- How `users` rows reach each PC (normal sync or setup-only).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

- `.planning/intel/resolutions.md` - overrides the brief wherever they differ
- `icmed_phase1.md` - the brief: §3 stack, §5 sync, §6 pitfalls, §8 schema, §9 web compatibility
- `.planning/REQUIREMENTS.md` - acceptance criteria
- `.planning/ROADMAP.md` - Phase 1 success criteria and planning notes
- `.planning/intel/constraints.md` - technical constraints

Do not read `icmed_planning.md`.

</canonical_refs>

<code_context>
## Existing Code Insights

No application code yet. Phase 1 scaffolds the project. Development is on Windows 11 (D-19); installer, WebView2 and database path need checking on Windows 11.

</code_context>

<specifics>
## Specific Ideas

No specific references; open to standard approaches.

</specifics>

<deferred>
## Deferred Ideas

None - discussion stayed within phase scope.

</deferred>

---

*Phase: 01-foundation-and-unit-login*
*Context gathered: 2026-12-27*
