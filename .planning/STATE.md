---
gsd_state_version: "1.0"
milestone: v1.0
status: completed
stopped_at: Phase 6 complete — all phases complete
last_updated: "2027-01-01T17:39:47.372Z"
last_activity: 2027-01-01
last_activity_desc: Milestone v1.0 completed and archived
state_head: d214c61e4fae14fe7776abdea227ad0490c8de9d
progress:
  total_phases: 6
  completed_phases: 6
  total_plans: 49
  completed_plans: 49
  percent: 100
milestone_name: milestone
current_phase: 6
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2027-01-01)

**Core value:** The doctor can write and find visit notes instantly at either unit, online or offline, and no saved visit is lost.
**Current focus:** Planning the next milestone

## Current Position

Phase: Milestone v1.0 complete
Plan: —
Status: Awaiting next milestone
Last activity: 2027-01-01 — Milestone v1.0 completed and archived

## Performance Metrics

**Velocity:**

- Total plans completed: 49
- Average duration: -
- Total execution time: 0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 1 | 11 | - | - |
| 02 | 6 | - | - |
| 3 | 5 | - | - |
| 05 | 7 | - | - |
| 4 | 8 | - | - |
| 6 | 12 | - | - |

**Recent Trend:**

- Last 5 plans: none
- Trend: -

*Updated after each plan completion*
**Per-Plan Metrics:**

| Plan | Duration | Tasks | Files |
|------|----------|-------|-------|
| Phase 01 P01 | 3 min | 3 tasks | 23 files |
| Phase 01 P02 | 3 min | 3 tasks | 12 files |
| Phase 01 P04 | 3min | 3 tasks | 19 files |
| Phase 01 P11 | 14min | 3 tasks | 21 files |
| Phase 01 P03 | 5 min | 3 tasks | 9 files |
| Phase 01 P05 | 6 min | 3 tasks | 10 files |
| Phase 01 P07 | 5min | 3 tasks | 19 files |
| Phase 01 P06 | 9 min | 3 tasks | 7 files |
| Phase 01 P08 | 9 min | 3 tasks | 12 files |
| Phase 01 P09 | 100min | 3 tasks | 11 files |
| Phase 01 P10 | 7min | 2 tasks | 2 files |
| Phase 02 P01 | 9 min | 2 tasks | 17 files |
| Phase 02 PP02 | 6 min | 3 tasks | 8 files |
| Phase 02 P03 | 4 min | 2 tasks | 11 files |
| Phase 02 P04 | 6 min | 3 tasks | 16 files |
| Phase 02 P05 | 10min | 2 tasks | 14 files |
| Phase 02 P06 | 5 min | 3 tasks | 18 files |
| Phase 03 P01 | 8min | 3 tasks | 21 files |
| Phase 03 P02 | 7min | 3 tasks | 11 files |
| Phase 03 P03 | 2min | 2 tasks | 4 files |
| Phase 03 P04 | 6min | 3 tasks | 12 files |
| Phase 03 P05 | 8 min | 3 tasks | 9 files |
| Phase 05 P01 | 13 min | 2 tasks | 22 files |
| Phase 05 P02 | 1 min | 2 tasks | 4 files |
| Phase 05 P03 | 19 min | 2 tasks | 11 files |
| Phase 05 P04 | 11 min | 2 tasks | 18 files |
| Phase 05 P05 | 10 min | 3 tasks | 17 files |
| Phase 05 P06 | 9 min | 2 tasks | 13 files |
| Phase 05 P07 | 5 min | 1 tasks | 2 files |
| Phase 06 PP01 | 11 min | 1 tasks | 23 files |
| Phase 06 P10 | 5min | 1 tasks | 14 files |
| Phase 06 P02 | 5min | 2 tasks | 6 files |
| Phase 06 P03 | 6 min | 2 tasks | 20 files |
| Phase 06 P11 | 3 min | 1 tasks | 6 files |
| Phase 6 P04 | 4min | 2 tasks | 7 files |
| Phase 06 P05 | 7 min | 1 tasks | 7 files |
| Phase 06 P06 | 6 min | 2 tasks | 17 files |
| Phase 06 P12 | 4 min | 1 tasks | 11 files |
| Phase 06 P07 | 11min | 2 tasks | 5 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table. The user's seven resolutions are locked; full text is in `.planning/intel/resolutions.md`.
Recent decisions affecting current work:

- [Phase 1]: Passwords are checked on the PC; the server token is obtained separately when online
- [Phase 1]: The pull cursor is a server-assigned sequence number, not a timestamp
- [Phase 1]: No `blood_group` or `allergies` columns
- [Phase 1]: One row per visit, edited in place
- [Phase 01]: Worker compatibility_date is 2026-12-17, the newest the installed workerd supports
- [Phase 01]: Worker error handler logs method, path and error name only, because messages can quote the request body
- [Phase 01]: A login attempt is counted in one UPDATE before the password is checked, so a parallel burst gets at most 10 checks
- [Phase 01]: The account script refuses passwords over 256 characters, the most the login route accepts
- [Phase 01]: MemoryAdapter normalizes recovery codes as Rust will, because screens send the input as typed
- [Phase 01]: AppDialog listens for Esc and Tab on the document, so they work after a focused control is disabled
- [Phase 01]: Direct crates with a full approved version are pinned with =; the rest are held by the committed Cargo.lock
- [Phase 01]: Development runs use identifier com.icmed.clinic.dev, chosen in code, so they never touch the installed app's data
- [Phase 01]: An unknown table in a pull response fails when PullPage is parsed, so apply_page has no error variant for it
- [Phase 01]: ist_day_range accepts only 10-character dates, so its bounds always compare correctly as strings
- [Phase 01]: A pushed row must carry every column, so an update can never blank one by omission
- [Phase 01]: smoke.mjs --local takes no --url: it starts its own Worker on a temporary state folder
- [Phase 01]: A wrong recovery code stays in the field so it can be checked; passwords and the reset secret are cleared after a failure
- [Phase 01]: App.vue renders a view only when the route matches the session kind, so no screen shows for the wrong session
- [Phase 01]: The browser preview opens on Login with ?locked (dev build only)
- [Phase 01]: Only the Worker's own JSON body counts as a wrong password (401) or a lockout (429); anything else is a server fault
- [Phase 01]: Token lifetime is expires_at minus server_time on the monotonic clock, so a wrong PC clock cannot stretch it
- [Phase 01]: A login that returns the other unit's account is refused as server_error and changes nothing
- [Phase 01]: A reset refuses to run if its target file name exists, because a Windows rename would replace it
- [Phase 01]: A release build takes the server address from ICMED_API_URL or src-tauri/api-url.txt and needs https; a debug build uses 127.0.0.1:8787 unless ICMED_API_URL is set
- [Phase 01]: The desktop adapter drops progress messages that arrive after the setup answer
- [Phase 01]: User removed the 10-character minimum for unit passwords (only empty is refused); the 10-try, 15-minute lockout stays
- [Phase 01]: A push is limited to 25 rows (was 100) to fit the free plan's 10 ms CPU limit, with no margin; the Phase 4 push client must send at most 25
- [Phase 01]: Phase 4 keeps local records marked unsent until the server confirms them; a resent saved row returns as rejected with the identical server row, which is fine
- [Phase 01]: All Windows 11 checks passed (01-UAT.md, 2026-12-28)
- [Phase 01]: Pull page lowered to 100 rows; a server lockout during daily login now reads as a wrong password while the local password still works (differs from 01-UI-SPEC)
- [Phase 02]: No new error code for patients: refused input and a missing patient both return internal
- [Phase 02]: Patient length limits are measured on the cleaned value, in UTF-16 units
- [Phase 02]: Enter is handled once on the patient form for every input; Address and input method composing are left alone
- [Phase 02]: A saved patient is never reported as not saved: the route change is outside the save try block
- [Phase 02]: Screen tests of a routed view push the route and mount RouterView; jsdom gaps are stubbed once in src/test-setup.ts
- [Phase 02]: Every screen starts scrolled to the top (router.afterEach); Home scrolls back to its place itself after Back
- [Phase 02]: A typed patient code is read by one Rust function, parse_code; the memory adapter keeps only a short pattern
- [Phase 02]: Possible-patient matching runs in Rust, scanning names on each check with no stored key column; the memory adapter matches same mobile and same words only
- [Phase 02]: An Age left as shown on Edit keeps the stored age and its date, and is not range checked
- [Phase 02]: update_patient names neither patient_code nor clinic_id
- [Phase 03]: A box with no text is stored as empty, so formatting around nothing never reaches the database
- [Phase 03]: Pasted block elements beyond the UI-SPEC list become div and hr becomes br, so words never join
- [Phase 03]: bullet() counts the caret from the paragraph start, not the visual line start, because the bullet indent moves where long lines wrap
- [Phase 03]: A paste is measured as it will be stored, and HTML with no text (a copied image) inserts nothing
- [Phase 03]: New visit on a not yet stored new card saves first and keeps that card if it is still not stored
- [Phase 03]: Closing the writing card clears the new-visit mark, so Edit passes is-new as false
- [Phase 03]: Saved and leaving wait until a write has covered every typed change, because a save queued behind a slow one has no timer to show it
- [Phase 03]: Leaving the page and closing the window share one question and one pending answer, registered once in App.vue
- [Phase 03]: A visit date must be exactly 10 characters as well as in range, because a six-digit year passes the string comparison
- [Phase 03]: Checklist steps that write visits use the development build and a local Worker, never the installed app
- [Phase 05]: LAST_VISIT is a subquery correlated on the case file alias c, so the list of 05-03 can select it directly
- [Phase 05]: The window's X closes the search pop-up before asking, so the unsaved-visit question is never hidden under it
- [Phase 05]: The routed view is keyed by path, and a screen with unsaved text passes one guard to both onBeforeRouteLeave and onBeforeRouteUpdate
- [Phase 05]: An ignored search answer does not count as answered, so Enter compares the field with the text of the results on screen
- [Phase 05]: A dialog that must give back a caret copies the range at setup and restores it on unmount, after AppDialog has returned focus
- [Phase 05]: The name scan joins no case files; last visits are read one by one up to 5,000 matches and in one pass above that
- [Phase 05]: open_db sets a 64 MB SQLite page cache, or sorted lists take up to 750 ms at 100,000 patients
- [Phase 05]: The next page of All case files starts after the rows read, not the rows kept, so rows that sync added are never asked for twice
- [Phase 05]: homeState also holds openedInView: the opened row is scrolled into view only if it was on the screen when Home was left
- [Phase 05]: A failed new sort or filter scrolls its message into view, so it cannot pass for a list that found nobody
- [Phase 05]: When India's day changes, yesterday's rows are removed before the new read, so a failed read shows the error with no rows
- [Phase 05]: An answer for Today that arrives after midnight is discarded and asked for again
- [Phase 05]: The core reads today's visits without joining patients and skips a row whose patient is trashed or not arrived
- [Phase 05]: 05-06: a screen registers Ctrl+N and Ctrl+S with useShortcut; App.vue has the only listener
- [Phase 05]: 05-06: Ctrl+S on a bad date clears the visit status, so Saved does not stand beside an unstored date
- [Phase 05]: The key steps run after all others in app-smoke.mjs, so the visits they write change no earlier count
- [Phase 05]: The speed check on the clinic PCs is a read-only checklist line for the installed app; section 13 stays on the development build
- [Phase 06]: 06-01: a delete or restore stamps updated_at 1 ms after the stored value, so it still says how new the text is
- [Phase 06]: 06-01: Search and Trash sit in one .buttons group in the header; Settings goes into the same group
- [Phase 06]: 06-10: the Trash list leaves out a trashed patient with no group id, which Restore could not bring back
- [Phase 06]: 06-10: a case file is deleted patient first; if no patient row moved nothing else is touched
- [Phase 06]: A deletion is merged apart from the text: the Worker takes it only from a delete the row does not know or a restore of that delete (06-02)
- [Phase 06]: Two-PC trash cases run only against the real Worker; the fake cloud in sync_tests.rs keeps its simpler rule (06-02)
- [Phase 06]: The clinic header is three rows in clinic_settings (clinic_name, address, phone), checked for length only in Rust and by maxlength
- [Phase 06]: The header's measured height is in --header-height; a long refused patient name is still cut with an ellipsis, as in Phase 4
- [Phase 06]: If the read after a restore fails, Trash shows the load error instead of the old rows, so it can never claim to be empty
- [Phase 06]: The note preview and the list spinner are shared pieces: NotePreview.vue and ListSpinner.vue
- [Phase 6]: 06-04: a failed read while the case file is in Trash keeps the Trash notice and the actions stay off
- [Phase 6]: 06-04: the line for a single deleted visit counts only a re-read that began after the visit was stored
- [Phase 06]: The newest seven backups count today's file, so after a backup six older ones stay however old (06-05)
- [Phase 06]: A backup file carries the backup_failed mark set during its own copy; a restored database clears it at its first backup, and closing overwrites today's backup, so the restore procedure copies the chosen file (06-05)
- [Phase 06]: 06-06: every Print button and Ctrl+P save and re-read before the sheet is filled; on paper only .print-sheet shows
- [Phase 06]: 06-06: the print sheet is a block, not a flex column, so a long table breaks over pages
- [Phase 06]: 06-12: a backup is restored by hand (docs/restore-backup.md): copy the file, move clinic.db with -wal and -shm aside; pick one from before the problem, as closing icmed rewrites today's
- [Phase 06]: clinic-day.mjs passes only when both backups hold the same records, nothing is unsent and each has a visit of both units that day
- [Phase 06]: Clinic-day proof copies the two real backups to the dev PC on a USB stick the developer keeps and deletes them after; the user has not yet agreed to this exception

### Pending Todos

- Run the full clinic day after the next milestone (`todos/pending/2027-01-01-run-the-clinic-day.md`)

### Blockers/Concerns

No blockers. Details for each item are in the ROADMAP.md planning notes.

- [Phase 2]: Patient codes must work past 999; one unit's login used on two PCs could duplicate codes
- [Phase 3]: One smoke run once saved a stray "l" in a note ("two daysl"), cause unknown; watch for it
- [Phase 3]: The written visit card has no heading (the date field replaced it), so screen-reader heading navigation skips it; review IN-01 (window X reuses the leave dialog) is still open
- [Phase 4]: Edits made during a push must stay pending; equal edit times need a tie-break
- [Phase 4]: No indicator state exists for being online while sync fails
- [Phase 6]: Backups must be WAL-safe; crashes and long sessions produce none
- [Milestone]: The brief says nothing about importing existing records
- [All phases]: Development is on Windows 11 (D-19); two PCs are needed for the final check

### Quick Tasks Completed

| # | Description | Date | Commit | Directory |
|---|-------------|------|--------|-----------|
| 261229-1hh | fix the three UI-REVIEW warnings for phase 02 | 2026-12-29 | e7bf68b | [261229-1hh-fix-the-three-ui-review-warnings-for-pha](./quick/261229-1hh-fix-the-three-ui-review-warnings-for-pha/) |
| 270101-vux | Default Unit Reset in Today's Visit: stop reverting to Vasna; keep the active/logged-in default unit's files open (and preserve the user's selected unit filter when navigating back). | 2027-01-01 | 83c4cd4 | .planning/quick/270101-vux-default-unit-reset-in-today-s-visit |
| 270101-vuy | Missing Sync Loader: show a loading spinner/indicator in the header while a sync is in progress. | 2027-01-01 | d4ea2e3 | .planning/quick/270101-vuy-missing-sync-loader |
| 270101-vuz | Missing Home Button: add a direct Home button in the header so the user does not have to press Back repeatedly. | 2027-01-01 | 4612d98 | .planning/quick/270101-vuz-missing-home-button |
| 270101-vv0 | Sync Status Colors: change the offline sync indicator color from red to orange; reserve red strictly for failed syncs. | 2027-01-01 | 9651ca3 | .planning/quick/270101-vv0-sync-status-colors |
| 270101-vv1 | Search Button Placement: move the Search button below the New Patient button, aligned to the far right of the Vasna / Vadodara / All filter row on Home. | 2027-01-01 | d214c61 | .planning/quick/270101-vv1-search-button-placement |
| 270101-vv2 | Repeat Last Treatment Button UI: replace the text button with an icon and a hover tooltip (keep an accessible aria-label). | 2027-01-01 | ed9d01a | .planning/quick/270101-vv2-repeat-last-treatment-button-ui |
| 270101-vv3 | Repeat Last Treatment One-Shot Bug: fix the bug where Repeat Last Treatment only works once after the treatment text is modified; it should work whenever pressed. | 2027-01-01 | f3e622d | .planning/quick/270101-vv3-repeat-last-treatment-one-shot-bug |

## Deferred Items

Items acknowledged and carried forward from previous milestone close:

| Category | Item | Status | Deferred At |
|----------|------|--------|-------------|
| todos | 2027-01-01-run-the-clinic-day.md | acknowledged | 2027-01-01 |

## Session Continuity

Last session: 2026-12-30T20:35:20.017Z
Stopped at: Phase 6 complete — all phases complete
Resume file: None

## Operator Next Steps

- Start the next milestone with /gsd-new-milestone
