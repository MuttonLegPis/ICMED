# User Resolutions

Decided by the user on 2026-12-27 during ingest. These settle the 7 warnings in `.planning/INGEST-CONFLICTS.md` and override `icmed_phase1.md` and the other intel files wherever they differ.

1. **Offline login:** The password is checked on the PC against a locally stored hash, so login works offline. The server token is obtained separately when online. Internet is needed only for first-time setup.
2. **Visits:** One row per visit, edited in place. "Append-only" means a new visit never overwrites an earlier one. No history of old text is kept.
3. **Pull cursor:** Sync uses a server-assigned, always-increasing sequence number instead of `server_updated_at` as the pull cursor. It is indexed, with the 500-row limit kept. The next cursor comes from the rows received, never from the PC's clock.
4. **Delete and restore:** Deleting a case file trashes its patient, case file and visits as a group. Restoring brings back that group, but not visits trashed separately earlier.
5. **Unit in the All Case Files list:** The column and filter use the registering unit (where the patient was first added). Today's Visits uses each visit's own unit.
6. **Print header:** The logged-in unit's header is printed, including for visits made at the other unit. Clinic settings are stored on each PC and do not sync.
7. **Blood group and allergies:** Both are dropped from the schema and do not appear on the form.

## User-supplied project field

- **Success metric** (chosen by the user, not stated in the brief): both units can run a full working day on the app, including offline, with every visit saved and synced to the other PC.
