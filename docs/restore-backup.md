# Putting a backup back

For the person at the clinic PC.

icmed keeps one copy of the records for each day it was open, in
`%LOCALAPPDATA%\com.icmed.clinic\backups`, named like `clinic-2026-12-27.db`
(year, month, day). To open a folder, press Win+R, paste its path and press Enter.

## 1. When to use this

Use it only when:

- icmed cannot open its records, or
- records on this PC are damaged.

Do not use it for these:

- **A new or replaced PC:** set icmed up on it again. It downloads the records.
- **A deleted record:** restore it from Trash inside icmed.

A change that was already sent to the other PC comes back with the next sync, so
a backup cannot undo it.

## 2. Close icmed

Close icmed. Then open Task Manager (Ctrl+Shift+Esc) and check that `icmed` is
not in the list. If it still is, select it and choose **End task**.

## 3. Move the old records aside

1. Open `%LOCALAPPDATA%\com.icmed.clinic`.
2. Make a new folder there named `before-restore`. If it already exists, name the
   new one `before-restore-2`.
3. **Move** these three files into it, those that are there:
   - `clinic.db`
   - `clinic.db-wal`
   - `clinic.db-shm`

Move all three. `clinic.db-wal` and `clinic.db-shm` belong to the old
`clinic.db`. If one is left behind, it damages the copy you put back. If Windows
hides file endings, the three show as `clinic`, `clinic.db-wal` and
`clinic.db-shm`; turn on **View > Show > File name extensions**.

## 4. Copy the backup into place

1. Open `%LOCALAPPDATA%\com.icmed.clinic\backups`.
2. Choose a file: the newest one from before the problem began. icmed writes
   today's file again each time it is closed, so today's file may hold the problem.
   A file dated after today was written while the PC's clock was wrong: its date
   does not say how new it is, so ask the developer before using it.
3. **Copy** it (do not move it) into `%LOCALAPPDATA%\com.icmed.clinic`.
4. Rename the copy to `clinic.db`.

## 5. Open icmed and wait for "Synced"

1. Open icmed and log in.
2. Connect to the internet.
3. Wait until the top of the screen says **Synced**.

**If icmed asks to be set up,** do not set it up: the copy is not in place.
Close icmed (section 2), move the new `clinic.db`, `clinic.db-wal` and
`clinic.db-shm` into another new folder as in section 3, and do section 4 again.
The file must be named exactly `clinic.db`, not `clinic.db.db`; turn on
**View > Show > File name extensions** to see this.

Do not register a patient or write a note before it says Synced. Until then a new
patient can get a code that is already in use.

## What to expect afterwards

- The password, the recovery code and the clinic header are those of the day of
  the backup. If the password was changed since, icmed says so and asks for the
  new one.
- Everything that was sent from either PC comes back. What was deleted since the
  backup is in Trash again.
- Changes that were never sent are only in `before-restore`. **Keep that folder**
  and ask the developer.

## Keep the backups safe

- Uninstalling icmed with **Delete application data** ticked also deletes the
  backups.
- The backups are on the same disk as the records, so they do not help if the
  disk fails.
- They are not encrypted: anyone who has a file can read the patient records.
  Never copy them to a USB stick and never send them by mail.
