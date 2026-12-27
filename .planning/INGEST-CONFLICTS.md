## Conflict Detection Report

Only one document was ingested, so every entry is a contradiction or gap inside the brief itself.
source for all section references: /home/shahyash5982/icmed/icmed_phase1.md

### BLOCKERS (0)

None. There are no locked ADRs, reference cycles or unclassified documents.

### WARNINGS (7)

[WARNING] Offline login conflicts with server-side password checks
  Found: Section 7F asks for login every time the app opens and section 1 requires the app to work offline, but section 9 says to verify the password server-side and issue a signed token. Section 8 also puts `password_hash` in `users`, which section 5 implies is synced to each PC.
  Impact: If only the server can verify the password, the doctor cannot open the app during an internet outage. If the PC verifies it, password hashes are stored on each PC, which section 9 does not mention.
  → Decide how login works offline. Suggested: check locally against a stored hash, and get the server token separately when online. Also decide whether first-time setup may require internet, and whether `users` is left out of normal sync.
  source: sections 1, 5, 7F, 8, 9

[WARNING] Visits are called append-only, but past visits can be edited
  Found: Section 6 item 2 says to keep `visits` append-only (new row per entry). Section 7F lets past visits be edited, section 7E auto-saves every 1-2 s, and section 5 says a newer edit replaces the older one with no copy kept.
  Impact: Strict append-only needs a new row per edit and keeps old text. Editing in place loses the old text of a clinical note. The two need different schemas.
  → Confirm the meaning. Suggested: one new row per visit, edited in place, which fits sections 5, 7E and 7F. Choose revision rows only if a history of edits is wanted.
  source: sections 5, 6, 7E, 7F

[WARNING] The specified pull query can skip records
  Found: Section 6 item 1 fixes the query as `WHERE server_updated_at > ? ORDER BY server_updated_at ASC LIMIT 500`, and section 6 item 3 has the Worker stamp that time on each push.
  Impact: Rows pushed together can share one timestamp. If a 500-row page ends partway through such a group, the next pull starts after that timestamp and the remaining rows never reach the other clinic. Rows committed out of timestamp order can be missed the same way.
  → Approve a change to the cursor. Suggested: a server-assigned, always-increasing sequence number, or at minimum a (`server_updated_at`, `id`) cursor plus overlap for late commits. Keep the index and the 500-row limit. The cursor must come from the rows received, not the PC's clock.
  source: sections 5, 6

[WARNING] Delete and restore rules are undefined, and clash with the one-case-file rule
  Found: Section 7E restores deleted visits or case files using `deleted_at`. Section 8 makes `case_files.patient_id` unique, and section 5 forbids hard deletes. The brief does not say what deleting a case file does to its patient and visits.
  Impact: A trashed case file still holds the unique `patient_id`, so a new one for that patient would fail. A patient could also stay searchable with no case file to open.
  → Define what is deleted and restored together. Suggested: deleting a case file trashes the patient, case file and visits as a group, and restore brings back that group but not visits trashed separately earlier.
  source: sections 5, 7E, 8

[WARNING] "Unit" is ambiguous for patients seen at both clinics
  Found: Section 7D filters case files by unit and section 7F shows a unit column. Section 2 shares all records between units, and section 8 stores `clinic_id` separately on patients, case files and visits.
  Impact: For a patient registered at Vasna and last seen at Vadodara, the column and filter could show either unit.
  → Choose one meaning for the All Case Files list: registering unit, last visit's unit, or any unit visited. Today's Visits can use the visit's own unit.
  source: sections 2, 7D, 7F, 8

[WARNING] Clinic header settings have no storage, and the header choice is unclear
  Found: Section 7F has each unit set its clinic name, address and phone on a settings screen. The section 8 schema has no table for them. Section 7E prints "under the unit's clinic header".
  Impact: It is unclear whether settings stay on one PC or sync. It is also unclear which header appears when one unit prints a visit made at the other, or a full case file with visits from both.
  → Decide which unit's header prints (the visit's or the logged-in unit's), and whether settings sync. Printing the visit's unit header needs both units' settings on both PCs.
  source: sections 7E, 7F, 8

[WARNING] Blood group and allergies are in the database but not on the form
  Found: Section 8 includes `blood_group` and `allergies` on `patients`. The Basic Info list in section 7A and the UI decisions in section 7F mention neither.
  Impact: The columns would stay empty, or the form would gain fields that were never confirmed.
  → Choose: add both as optional fields, or drop the columns.
  source: sections 7A, 7F, 8

### INFO (11)

[INFO] No success metric or formal acceptance criteria
  Found: The brief lists goals and deliverables but no measure of success for the milestone.
  Note: Any metric in PROJECT.md must be attributed to a source other than the brief. Criteria in requirements.md restate the brief's behaviour statements.
  source: sections 1, 10

[INFO] The deliverables list is shorter than the feature list
  Found: Section 10 omits search, shortcuts, auto-save, repeat treatment, pinned footnote, Trash, A4 print, settings, sync status and backups.
  Note: All are extracted as Phase 1 requirements, because section 7E is titled "Quality-of-Life Features (Phase 1)", section 7F is "Confirmed", and sections 5 and 6 specify the sync indicator and backups for implementation.
  source: sections 5, 6, 7E, 7F, 10

[INFO] Mobile number: sort option versus search only
  Found: Section 7D gives mobile number as an example for sorting and filtering. Section 7F says it is searchable but not a column.
  Note: requirements.md follows 7F, which is specific and marked "Confirmed"; the 7D list is introduced with "e.g.". The result is no sorting by mobile number.
  source: sections 7D, 7F

[INFO] Visit date is listed under patient Basic Info
  Found: Section 7A lists Date of Visit in Basic Info but notes it is added per visit. Section 8 stores it as `visits.visit_date`.
  Note: Treated as a visit field.
  source: sections 7A, 8

[INFO] `sync_status` is missing from the schema draft
  Found: Section 5 puts it on every table as "local only". Section 8 omits it.
  Note: Consistent if section 8 describes the shared columns. Local tables need the column; D1 does not.
  source: sections 5, 8

[INFO] Edits made during a push could be marked synced by mistake
  Found: Section 5 marks rows `'synced'` after a successful push, while section 7E auto-saves every 1-2 s.
  Note: A row edited while its push is in flight must stay pending. Mark it synced only if its `updated_at` still matches the pushed version. Equal `updated_at` values also need a fixed tie-break, which the brief does not give.
  source: sections 5, 7E

[INFO] Backups need care with WAL mode and long sessions
  Found: Section 3 enables WAL mode. Section 6 item 5 copies `clinic.db` only on app close.
  Note: Copying the `.db` file alone can miss changes still in the WAL file, so use SQLite's backup API or `VACUUM INTO`. A crash, power cut or app left open for days produces no backup. The brief gives no steps for restoring one.
  source: sections 3, 6

[INFO] Patient code numbering is not fully specified
  Found: Sections 6 and 8 show three-digit codes (`VAS-001`). Section 2 gives a Vasna peak of ~250 patients/day.
  Note: Codes may need to grow past 999. Numbering offline is safe only while each unit's login is used on one PC, as section 2 assumes; logging in as Vasna on the Vadodara PC could create duplicate codes.
  source: sections 2, 6, 8

[INFO] Rich-text storage format is left open
  Found: Section 7B allows sanitized HTML or TipTap/ProseMirror JSON/HTML.
  Note: Pick one during planning, before the schema and editor are built. It affects previews, printing and sanitizing.
  source: section 7B

[INFO] Other details left open
  Found: The brief stores timestamps in UTC (section 5) but does not say which time zone defines "today" for Today's Visits (section 7F). The sync indicator has no state for being online with sync failing (section 5). There is no statement on encrypting patient data on the PC, or on importing existing records.
  Note: Settle these in the relevant phase discussions. Free-tier limits quoted in sections 3 and 6 were not checked; confirm current Cloudflare limits, including Worker CPU time for password hashing and D1 queries per request, against the $0 budget in section 2.
  source: sections 2, 3, 5, 6, 7F

[INFO] Section 4 is missing
  Found: Section numbering goes from 3 to 5.
  Note: Nothing else in the brief refers to section 4. It may have been removed on purpose; its content is unknown.
  source: section numbering
