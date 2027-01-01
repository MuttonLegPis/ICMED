# Roadmap: icmed (Clinic Management System)

## Overview

This roadmap delivers the brief's whole "Phase 1" in six roadmap phases. It starts with an app that opens, stores data and logs in by unit. Patients and visit notes come next, giving a usable single-PC case file system. Sync then connects the two clinics, before navigation, recovery and printing complete the working day. The milestone is done when both units can run a full working day on the app, including offline, with every visit saved and synced to the other PC (the user's success metric).

## Phases

**Phase Numbering:**

- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Foundation and Unit Login** - The app opens on Windows 11, logs in by unit even offline, and has its full schema and sync API in place (completed 2026-12-28)
- [x] **Phase 2: Patients and Case Files** - The doctor can register patients and open each one's case file (completed 2026-12-29)
- [x] **Phase 3: Visit Notes** - The doctor can write, auto-save and review rich-text visit notes (completed 2026-12-30)
- [x] **Phase 4: Cross-Unit Sync** - Both clinics work offline and share every record automatically (completed 2026-12-31)
- [x] **Phase 5: Finding and Navigating** - The doctor can reach any patient quickly from the home screen, browser, search or keyboard (completed 2026-12-30)
- [x] **Phase 6: Recovery, Printing and Clinic-Day Check** - Mistakes can be undone, data is backed up, treatments print on A4, and a full clinic day passes (completed 2027-01-01)

## Phase Details

### Phase 1: Foundation and Unit Login

**Goal**: The doctor can open the app on Windows 11 and log in as Vasna or Vadodara, online or offline, on top of the complete schema and sync API
**Depends on**: Nothing (first phase)
**Requirements**: REQ-project-scaffold, REQ-schema-and-sync-api, REQ-unit-login
**Success Criteria** (what must be TRUE):

  1. The app installs and opens on a Windows 11 PC and creates its SQLite database file in WAL mode
  2. After first-time setup online, the doctor can log in with internet disconnected; a wrong password is refused, and login is asked again each time the app opens
  3. The app shows which unit is logged in, and online login also obtains a signed token from the Worker
  4. A test client with a valid token can push a batch and pull it back in sequence-number order; requests without a token are refused
  5. Pulling more than 500 test rows, including rows pushed together, returns every row once with none skipped

**Plans**: 11/11 plans complete

Plans:
**Wave 1**
- [x] 01-01-PLAN.md — npm workspace: Vue UI, Worker and repository rules

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 01-02-PLAN.md — D1 schema, server login and account script
- [x] 01-04-PLAN.md — UI data contract and shared components
- [x] 01-11-PLAN.md — Rust, Tauri shell and the first real app window

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 01-03-PLAN.md — Local database, credentials and applying pulled rows
- [x] 01-05-PLAN.md — Worker push and pull, smoke script
- [x] 01-07-PLAN.md — Setup, Login, Home and Reset screens

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 01-06-PLAN.md — Setup, login, recovery and reset in the Rust core
- [x] 01-09-PLAN.md — Cloudflare deployment and unit accounts

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 01-08-PLAN.md — Desktop wiring, real-window test and Windows checklist

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 01-10-PLAN.md — Local installer build and Windows 11 checks

**UI hint**: yes

**Planning notes:**

- Settle the rich-text format (sanitized HTML or TipTap/ProseMirror JSON) before fixing the schema. It affects previews, printing and sanitizing.
- Settle which time zone defines "today" and how `visit_date` is stored; the brief only says timestamps are UTC.
- The brief does not say how the two unit accounts are created, or whether `users` takes part in normal sync. Settle both here.
- The sequence number must be assigned together with the row write, so a row can never appear behind a cursor that has already passed it.
- Trash and restore must be able to tell visits trashed with a case file from visits trashed separately earlier. Allow for this in the schema now.
- Confirm current Cloudflare free-tier limits, including Worker CPU time for password hashing and D1 queries per request.
- The brief says nothing about encrypting patient data on the PC. Raise it in the phase discussion.
- **Needs Windows 11:** installer, WebView2 launch, database path.

### Phase 2: Patients and Case Files

**Goal**: The doctor can register a patient in seconds and open that patient's case file
**Depends on**: Phase 1
**Requirements**: REQ-patient-registration, REQ-duplicate-patient-warning, REQ-patient-age, REQ-patient-codes, REQ-case-file-page
**Success Criteria** (what must be TRUE):

  1. The doctor can register a patient with only name and gender, and the patient gets one case file and a code such as `VAS-0001` from the logged-in unit
  2. Entering a name or mobile number that matches an existing patient shows a warning that offers to open that file or continue
  3. A patient's age is typed once and later shows as an approximate current age
  4. The doctor can find a patient by code, open the full-screen case file, and use Back to return to the list
  5. Basic info stays visible in a slim bar while scrolling, and Edit opens the full form to change it

**Plans**: 6/6 plans complete

Plans:
**Wave 1**
- [x] 02-01-PLAN.md — Register a patient and open the case file, end to end, with the numbering rules

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 02-02-PLAN.md — Complete New patient form, discard confirmation and the one-PC sentence in setup
- [x] 02-03-PLAN.md — Case file page with sticky bar and approximate age

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 02-04-PLAN.md — Home patient list, lookup by code and return to the same place

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 02-05-PLAN.md — Duplicate patient warning by name and mobile

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 02-06-PLAN.md — Edit patient, and the whole phase checked in the real window

**UI hint**: yes

**Planning notes:**

- Codes must keep working past 9999 (for example `VAS-10000`).
- Offline numbering is safe only if each unit's login is used on one PC. Logging in as Vasna on the Vadodara PC could create duplicate codes; decide how to handle this.
- This phase needs only a basic patient list with code lookup. Phase 5 delivers the full browser and search.

### Phase 3: Visit Notes

**Goal**: The doctor can write visit notes during the consultation and trust that they are saved
**Depends on**: Phase 2
**Requirements**: REQ-visit-entry, REQ-visit-history, REQ-rich-text, REQ-auto-save, REQ-repeat-last-treatment, REQ-pinned-footnote
**Success Criteria** (what must be TRUE):

  1. Clicking New Visit creates a visit with the date and unit filled in and three stacked boxes that grow while typing; nothing is created before the click
  2. Bold, italics, underline and bullet lists still appear after closing and reopening the app
  3. After the app is force-closed mid-note, everything typed up to the last 1-2 seconds is still there
  4. Earlier visits show as collapsed cards with date and preview, expand on click, and stay read-only until Edit; adding a visit never changes an earlier one
  5. For a returning patient, the last Footnote shows as a banner and one click copies the last Treatment into the new visit for editing

**Plans**: 5/5 plans complete

Plans:
**Wave 1**
- [x] 03-01-PLAN.md — Write a self-saving visit note end to end, with the storage rules and the sanitizer

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 03-02-PLAN.md — Formatting toolbar, shortcuts and paste
- [x] 03-03-PLAN.md — Visit cards, Edit, and the question about a second visit today

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 03-04-PLAN.md — Save timing, failed saves, and leaving or closing mid-note

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 03-05-PLAN.md — Visit date, footnote banner, Repeat last treatment, and the whole phase checked in the real window

**UI hint**: yes

**Planning notes:**

- Visits are edited in place, one row each, with no history of old text.
- Use the rich-text format and time zone settled in Phase 1.
- **Needs Windows 11:** editor behaviour in WebView2 and the force-close test.

### Phase 4: Cross-Unit Sync

**Goal**: Each clinic works fully offline, and every record reaches the other clinic automatically
**Depends on**: Phase 3
**Requirements**: REQ-offline-operation, REQ-cross-unit-sync, REQ-sync-status
**Success Criteria** (what must be TRUE):

  1. With internet disconnected, the doctor can register patients and write visits; when it returns, those changes sync without any action
  2. A patient or visit saved at one unit appears at the other, formatting intact, after both PCs have completed a 30-60 second sync cycle
  3. When both units edit the same visit, both PCs end up with the newest edit, even if the older one uploads later
  4. A note edited while its sync is in progress still reaches the other unit with its final text
  5. The header shows Synced, Syncing N changes or Offline correctly, and Sync Now starts a sync immediately

**Plans**: 8/8 plans complete

Plans:
**Wave 1**
- [x] 04-01-PLAN.md — A record saved in the window reaches the server and the other PC by itself, and survives every interruption

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 04-02-PLAN.md — The four states told apart, with the internet check, and Sync Now for the page

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 04-03-PLAN.md — Newest edit wins whatever the clocks say, refused records set aside, checked against the real Worker
- [x] 04-04-PLAN.md — The state, Sync Now and records that could not sync in the header

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 04-05-PLAN.md — A header that stays, banners with the reason, and the password without closing the app

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 04-06-PLAN.md — Refresh notice on the case file and Home, and no note from old text
- [x] 04-07-PLAN.md — An unchanged patient save that changes nothing, and closing with unsent changes

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 04-08-PLAN.md — Both clinics in two real windows, and the two-PC checklist

**UI hint**: yes

**Planning notes:**

- Mark a row synced only if its `updated_at` still matches the version that was pushed.
- Equal `updated_at` values need a fixed tie-break, which the brief does not give.
- The indicator has no state for being online while sync is failing. Settle this in the phase discussion.
- Conflict handling relies on Windows automatic time sync being on at both PCs.
- Check expected daily reads and writes at about 300 patients/day against the limits confirmed in Phase 1.
- **Needs Windows 11:** a two-PC test. Two app copies with separate databases can cover most sync logic on Linux first.

### Phase 5: Finding and Navigating

**Goal**: The doctor can reach any patient or today's work in a few clicks or keystrokes
**Depends on**: Phase 4
**Requirements**: REQ-home-todays-visits, REQ-case-file-browser, REQ-instant-search, REQ-keyboard-shortcuts
**Success Criteria** (what must be TRUE):

  1. After login, the doctor sees Today's Visits for the logged-in unit and can switch to the other unit or both, with Search and New Patient at the top
  2. The doctor can switch between Today's Visits and All Case Files in one click and sort by name, code, last visit date or unit
  3. A patient registered at Vasna and seen today at Vadodara is listed under Vasna in All Case Files and under Vadodara in Today's Visits
  4. Typing a phone number, name or patient code finds the patient without noticeable delay
  5. `Ctrl+K` opens search, `Ctrl+N` starts a new case or visit, and `Ctrl+S` saves

**Plans**: 7/7 plans complete

Plans:
**Wave 1**
- [x] 05-01-PLAN.md — Open any patient by code from any screen, end to end, without losing a note

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 05-02-PLAN.md — The search pop-up by keyboard, with the cursor back in its place
- [x] 05-03-PLAN.md — Search by name, spelling and mobile, and the sorted list of all case files, in the core and fast at full size

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 05-04-PLAN.md — All case files on Home: sorting, unit filter and return to the same place

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 05-05-PLAN.md — Today's visits as the opening tab, and both lists checked in real windows

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 05-06-PLAN.md — Ctrl+K, Ctrl+N and Ctrl+S

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 05-07-PLAN.md — The whole phase checked in the real window, and the checklist for real keys

**UI hint**: yes

**Planning notes:**

- There is no sorting by mobile number; it is searchable only.
- Settle when `Ctrl+N` starts a new case and when it starts a new visit.
- Test list and search speed with a database sized for sustained use at about 300 patients/day.
- **Needs Windows 11:** WebView2 may reserve some shortcuts.

### Phase 6: Recovery, Printing and Clinic-Day Check

**Goal**: The doctor can undo deletions, rely on backups, print treatments, and run a full clinic day at both units
**Depends on**: Phase 5
**Requirements**: REQ-trash-restore, REQ-local-backups, REQ-a4-print, REQ-clinic-settings
**Success Criteria** (what must be TRUE):

  1. Deleting a case file moves its patient, case file and visits to Trash together; restoring brings them back on both PCs, except visits trashed separately earlier
  2. Closing the app writes a backup to `backups/` that opens with the latest notes in it, and backups older than 30 days are removed, except that the newest 7 always stay
  3. The doctor can print, or export to PDF, the Treatment from one visit or the full case file on A4, with patient name and visit date and no Complain or Footnote
  4. Each unit can set its clinic name, address and phone, and its prints use that header even for visits made at the other unit
  5. Both units complete a full working day on the app, including a period offline, and every visit is saved and present on both PCs
     - *Deferred by the user on 2027-01-01 to after the next milestone. Not run, and not required to close this phase.*

**Plans**: 12/12 plans complete

Plans:
**Wave 1**
- [x] 06-01-PLAN.md — Delete a visit and bring it back from Trash, end to end

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 06-10-PLAN.md — Delete and restore a whole case file

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 06-02-PLAN.md — A delete and a restore hold at both clinics, and no typed text is lost
- [x] 06-03-PLAN.md — Settings page for the clinic header, and a page header that can wrap
- [x] 06-11-PLAN.md — The Trash page complete, with the start of each note

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 06-04-PLAN.md — What the page says when the other unit deletes what is open
- [x] 06-05-PLAN.md — Daily backups, checked in the real window

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 06-06-PLAN.md — Print one visit or the full case file, and Ctrl+P
- [x] 06-12-PLAN.md — The backup failure banner, and a tested guide to put a backup back

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 06-07-PLAN.md — The phase in real windows, the checklist and the clinic-day proof

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 06-08-PLAN.md — Staging server, checks by hand on two PCs and paper, and the release decision

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 06-09-PLAN.md — Live server, version 1.0.0-beta.1 and the clinic day

**UI hint**: yes

**Planning notes:**

- Copying the `.db` file alone can miss changes still in the WAL file. Use SQLite's backup API or `VACUUM INTO`.
- Backup on close does not cover a crash, a power cut or an app left open for days, and the brief gives no steps for restoring one. Raise both in the phase discussion.
- Clinic settings are local to each PC and must stay out of sync.
- Criterion 5 is the user's success metric for the milestone, not an added feature.
- **Needs Windows 11:** printing, PDF export, backup on close, and the clinic-day check on both PCs.

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → 6

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation and Unit Login | 11/11 | Complete    | 2026-12-28 |
| 2. Patients and Case Files | 6/6 | Complete    | 2026-12-29 |
| 3. Visit Notes | 5/5 | Complete    | 2026-12-30 |
| 4. Cross-Unit Sync | 8/8 | Complete    | 2026-12-31 |
| 5. Finding and Navigating | 7/7 | Complete    | 2026-12-30 |
| 6. Recovery, Printing and Clinic-Day Check | 12/12 | Complete    | 2027-01-01 |

## Backlog

### Phase 999.1: Follow-up — Phase 05 deferred UAT follow-up: Test 8 (BACKLOG)

**Goal:** Resolve the UAT checkpoint deferred during Phase 05 verification
**Source phase:** 05
**Deferred at:** 2026-12-30 during /gsd-verify-work 05 session completion
**Follow-ups:**
- [ ] Test 8: After deployment, check that Home left open over midnight, also with the PC asleep, shows the new day (deferred 2026-12-30)
