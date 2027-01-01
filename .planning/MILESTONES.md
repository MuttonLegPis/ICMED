# Milestones

## v1.0 MVP (Shipped: 2027-01-01)

**Phases completed:** 6 phases, 49 plans, 107 tasks

**Closed with:** all six phases verified again on 2027-01-01 and a static cross-phase check with no broken links (no formal milestone audit file).

Known verification overrides: 1 newly acknowledged, 0 carried forward (see STATE.md Deferred Items)

**Not proven:** the full clinic day (the success metric), and the installed 1.0.0-beta.1 itself.

**Key accomplishments:**
- Vue 3 UI package and Hono Worker package that build, type-check and pass their first tests on Windows, with all approved npm dependencies pinned and installed
- D1 schema, salted SHA-256 login with lockout and 12-hour HS256 tokens, a per-request token check on /sync, and a one-command unit account script
- Migrated local SQLite schema, Argon2id secrets with Crockford recovery codes, and pulled pages applied with their cursor in one transaction, all in the Tauri-free core
- DataAdapter interface with an in-memory implementation, design tokens from the UI contract, and eight hand-written Vue components with keyboard and label tests
- Push with per-row sequence numbers and newest-edit-wins, snapshot pull in 500-row pages, and a one-command 1,200-row check of a running Worker
- `ClinicCore`, a UI-free login service: online setup, offline Argon2 login, password change pickup, recovery code, server token and a reset that never deletes records
- The Phase 1 screens on the shared components, routed by session state and working against MemoryAdapter, with the UI contract's copy
- The desktop screens now run on the Rust core and clinic.db through seven Tauri commands; setup and offline login pass in the real window against a local Worker
- The sync API is live on Cloudflare in production and staging with both unit accounts, after lowering a push from 100 to 25 rows to fit the free plan's 10 ms CPU limit
- The 3.0 MiB NSIS installer is built from app code 2397780 with the production address, all automated checks pass, and the Windows 11 checks are waiting for the user
- Rust workspace with a Tauri-free core and a Tauri shell; a real Windows window shows the session state that Rust read from a WAL-mode clinic.db
- A patient registered with a name and a gender in the real window opens as a case file with VAS-0001; the core numbers codes per unit, validates input and refuses a locked app.
- The New patient form takes name, gender, age, mobile and address, explains wrong input at its field, saves once, and asks before discarding typed details; setup says to use each unit's login on one PC only.
- The case file is now a full page whose sticky bar keeps the patient's name and a "code · ~age · gender · mobile" line in view, with the address, registration line and an empty Visits section below.
- Home now lists this unit's patients newest first, opens any patient by a typed code (12 is enough), and returns to the same rows, scroll position and patient after Back.
- While a new patient is typed, patients with the same mobile or a similar name (spelling variants, any word order) appear beside the form; the doctor opens one or saves anyway.
- The doctor corrects a patient from the case file; the code and unit never change, and an age left as shown keeps its date.
- A visit note written in the real app window saves itself to SQLite within a second and survives a forced stop, with the stored-data rules in the core and one allowlist sanitizer for all note HTML.
- The writing card has Bold, Italic, Underline and Bullet list in a sticky tool row, and everything pasted goes through the sanitizer, checked in the real window before and after a restart.
- A patient's visits are collapsing cards that can be scanned, opened and edited one at a time, and a second visit on one day is added only after the doctor chooses it.
- A note is saved within a second of typing and before the page or window closes, says so when it cannot be saved, and a force-closed real app lost only its last 9 words (under a second of typing).
- A returning patient's last footnote shows above a new visit and the last treatment is added with one button, both dated; a visit can be dated to a past day.
- A background cycle pushes unsent rows to the Worker and pulls the other unit's, proven in the real window and between two PCs on a fake cloud.
- The core says Synced, Syncing, Offline or Not syncing in one place, and the page can read it and start a cycle through the adapter.
- The newest edit wins on both PCs even with a wrong clock, a record the server will not take is set aside and named while the rest syncs, and this is proven between two PCs through the real Worker.
- Every screen with a header now says whether this PC's records are synced, syncing, offline or not syncing, has a Sync Now button, and names the patient whose record the server refused.
- The header now stays in view, says why sync has stopped (recovery code, changed password, wrong clock), and takes the password in a dialog without closing the app or touching an open note.
- The case file and Home keep still when the other unit's records arrive, offer Refresh, and read the stored visits before any card opens.
- Closing the window now sends unsent changes and asks "N changes not sent. Close anyway?" when some stay behind, and pressing Save on an unchanged patient can no longer overwrite the other unit's edit.
- A second development copy, a smoke test that drives Vasna and Vadodara to identical databases, and the two-PC checklist. The smoke test has not been run, so nothing in real windows is proven yet.
- A Search button on every unlocked screen opens one pop-up that finds a patient of either unit by code and opens a fresh case file, with the unsaved-note and discard protections still in place
- The search pop-up works by keyboard, Enter opens only a result of the text in the field, and closing it puts the caret back in the middle of the note
- The core now finds patients by name, spelling or mobile number and gives any page of all case files in four orders, each under 200 ms on the development PC at 100,000 patients
- Home now lists every case file by last visit, sortable and filtered by registering unit, returns to the same row after Back, and the recent list and code lookup are deleted
- Home now opens on who was seen today (time, code, name, age, gender, treatment, unit), renewed at India's midnight, with both tabs proven in real windows of both units
- Ctrl+K searches, Ctrl+N starts the next patient or visit and Ctrl+S saves, from one listener that only does what the buttons do
- The smoke test now sends Ctrl+K, Ctrl+N and Ctrl+S to the real app window, and the checklist lists what still needs a real keyboard, real scaling and the clinic PCs
- A visit can be deleted from its card, found on a new Trash page at either unit and restored; rows are only marked, never removed.
- A delete now beats an edit made without knowing of it, a restore holds, and the newest typed text stays inside the record; proven with two PCs and the real Worker.
- Each PC stores its own print header (name, address, phone) on a new Settings page, and the app header wraps to a second line instead of cutting off.
- The case file page now says in words that the other unit moved the open case file or visit to Trash, takes nothing off the screen, and goes on saving what is typed.
- The app now keeps one SQLite copy of the records per day in `backups/`, written on close, at start and daily, and marks a failed attempt until one succeeds.
- One press or Ctrl+P prints an A4 page with the clinic header, patient name, visit date and Treatment, for one visit or the whole case file.
- The app smoke test now proves Trash, settings and the printed pages in two real windows, and `clinic-day.mjs` decides the clinic day from the two backups.
- A case file is deleted by one button and comes back whole: patient, case file and visits move together as one Trash group.
- Each Trash row now shows the start of its note, and the page says when it is loading, empty, unreadable, restoring or behind the other unit.
- A failed backup now shows a banner with the date of the last good one, and a one-page guide puts a backup back, proven with two PCs and the real Worker.

---
