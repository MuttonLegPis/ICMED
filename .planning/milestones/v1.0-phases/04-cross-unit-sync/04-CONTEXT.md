# Phase 4: Cross-Unit Sync - Context

**Gathered:** 2026-12-30
**Status:** Ready for planning

<domain>
## Phase Boundary

Each PC works fully offline and every record reaches the other unit automatically: background push and pull every 30-60 s, newest edit wins, a header sync status and Sync Now.
Requirements: REQ-offline-operation, REQ-cross-unit-sync, REQ-sync-status.
Today's Visits, search and shortcuts are Phase 5; trash, backups, print and settings are Phase 6.

</domain>

<decisions>
## Implementation Decisions

### When sync fails
- **D-01:** Online but sync failing (server down or erroring) is a fourth header state, "Not syncing - saved on this PC", visibly different from Offline.
- **D-02:** A session that cannot sync (recovery-code login, or password reset in the cloud) shows "Not syncing" with the reason, and offers to enter the password without closing the app.
- **D-03:** A record the server refuses is skipped and retried later while other changes keep syncing. The header shows that a record could not sync and names the patient. The record stays on this PC.

### Changes arriving from the other unit
- **D-04:** When pulled changes affect an open list or patient, the screen stays as it is and shows a "Refresh" notice. It updates when the doctor clicks it.
- **D-05:** If a newer edit arrives for the visit being written, the open box is left alone; the doctor's next keystroke is the newest edit and wins on both PCs.
- **D-06:** When this PC's older edit loses to a newer one, no message is shown.

### Wrong PC clock
- **D-07:** If the PC clock differs noticeably from server time, a banner asks to turn on Windows automatic time. Sync continues and times are not corrected. (Closes Phase 1 D-21.)

### Closing with unsent changes
- **D-08:** On close, if online, try to send for a few seconds. If changes are still unsent, or the PC is offline, ask "N changes not sent. Close anyway?".

### Carried over from the Phase 2 review (not discussed)
- **D-09:** Saving an unchanged patient edit must not change `updated_at` or mark the row pending (Phase 2 WR-01, open), or a no-op save could overwrite a newer edit from the other unit.

### Decided during plan review
- **D-10:** A sync server that gives no response while the internet works shows "Not syncing", not "Offline". The app checks a second internet address when the server is silent to tell the two apart (the check sends no clinic data).
- **D-11:** Closing from the login screen with unsent changes from an earlier run closes without asking; they send after the next login.

### Claude's Discretion
- How far off the clock must be before the D-07 banner shows.
- Wording and placement of the header states, the D-03 message and the D-04 notice, within the existing look.
- Retry timing, and how long D-08 waits.
- How D-05 behaves when the writing card closes without further typing, as long as both PCs end with the same text.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

- `.planning/intel/resolutions.md` - overrides the brief (R2 one row per visit, R3 sequence-number cursor)
- `.planning/intel/constraints.md` - technical constraints
- `.planning/REQUIREMENTS.md` - acceptance criteria
- `.planning/ROADMAP.md` - Phase 4 success criteria and planning notes (mark synced only if `updated_at` unchanged; D1 quota check)
- `.planning/phases/01-foundation-and-unit-login/01-CONTEXT.md` - offline login, recovery code, clock skew (D-21)
- `.planning/phases/03-visit-notes/03-CONTEXT.md` - auto-save and writing card behaviour
- `.planning/phases/02-patients-and-case-files/02-REVIEW-DISPOSITION.md` - WR-01
- `icmed_phase1.md` - the brief, sync section

Do not read `icmed_planning.md`.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `worker/src/sync.ts`: `/sync/push` and `/sync/pull` exist. Push is limited to 25 rows, pull to 100. A tie on `updated_at` keeps the server copy.
- `crates/core/src/sync.rs`: `apply_page` saves a pulled page and cursor together; a row with `updated_at` >= local replaces it.
- `crates/core/src/server.rs`: `ServerApi` has `login` and `pull`; push is still to be added.
- `crates/core/src/auth/service.rs`: `obtain_token` gets and renews the token; recovery sessions have no password.
- `src/components/AppHeader.vue`: right side is reserved for the sync indicator. `NoticeBanner` for D-07.

### Established Patterns
- Local writes set `sync_status = 'pending'`.
- Vue never calls `invoke`: add to `DataAdapter.ts`, then `desktop.ts` and `memory.ts`.
- Server calls block and never run on the UI or async runtime thread.

### Integration Points
- A constraint failure makes the Worker reject the whole push batch (409), so D-03 needs the client (or Worker) to isolate the bad row.
- `reset_pc` refuses while changes are pending; push makes that message true.

</code_context>

<specifics>
## Specific Ideas

No specific requirements - open to standard approaches.

</specifics>

<deferred>
## Deferred Ideas

None - discussion stayed within phase scope.

</deferred>

---

*Phase: 04-cross-unit-sync*
*Context gathered: 2026-12-30*
