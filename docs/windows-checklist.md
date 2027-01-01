# Checklist for 1.0.0-beta.1

Sync, Trash, printing, backup and screen checks (S, A, T, P, B, K): reported "all as expected" by the user on 2026-12-31.

Go top to bottom. Tick a line when you see the **Expected** result. If you see something else, write it under the line.
Each line has a number, so you can report it by number. Never write a password or recovery code in this file.

**PC A** is this PC (the one with the project). **PC B** is the second PC. Use made-up patients only, and **never open
the installed icmed app** while testing. You need a printer and a real keyboard.

The test app is `D:\Codespace\ICMED\icmed-staging.exe`. It uses the test server, not the real one.
(Built 2026-12-31 from commit `0590907`, SHA-256 `70692b09b61ecee6c7f5c78dbd80d1d07ebc61f000d29ef6763ce1b921059a22`.)
Its records are in `%LOCALAPPDATA%\com.icmed.clinic.dev`. The folder without `.dev` holds real records: leave it alone.

## Set up (once)

**1. Set two test passwords.** On PC A, open **PowerShell** and run these. Type each password twice.

```powershell
cd D:\Codespace\ICMED
node --env-file="$HOME\.config\icmed\cloudflare.env" scripts/account.mjs --unit vasna --staging
node --env-file="$HOME\.config\icmed\cloudflare.env" scripts/account.mjs --unit vadodara --staging
```

**2. Put old test data aside.** Close every icmed window. In the same PowerShell window, run this on PC A. "Does not
exist" errors are fine.

```powershell
Rename-Item "$env:LOCALAPPDATA\com.icmed.clinic.dev" ("com.icmed.clinic.dev.old-" + (Get-Date -Format yyyyMMddHHmmss))
```

**3. Copy `icmed-staging.exe` to PC B** (USB stick). On each PC, double-click it. If Windows warns, choose **More info**,
then **Run anyway**.

**4. Set up each PC**, with internet on: PC A as `vasna`, PC B as `vadodara`. The first download can take a minute,
and made-up records from the server test will already be listed.

- [x] **S1** At the recovery code step on PC A, press **Print code**. Keep the code until testing ends. Expected: the page has only the code, the unit, the date and "Keep this away from the clinic PC".
- [x] **S2** Finish setup on both. Expected: the header shows the unit, and Home shows "No visits today".

## Sync between the two PCs

- [x] **A1** PC A: register a patient and write a visit using bold, italics, underline and bullets. Press nothing else. Expected: within about a minute PC B can open it (Ctrl+K, search the name), with the same formatting.
- [x] **A2** PC B: turn the network off. Expected: "Offline — Saving locally". Register a patient and write a visit. Turn the network on. Expected: "Synced", and PC A has both.
- [x] **A3** Turn both networks off. Edit the same visit on PC A, then a minute later on PC B; press **Done** on each. Turn PC B's network on, wait for "Synced", then PC A's. Expected: both show PC B's text (press **Refresh** if offered).
- [x] **A4** Keep a case file open on PC B and edit one of its visits on PC A. Expected: PC B shows "Changes from the other unit", and nothing moves until you press **Refresh**.
- [x] **A5** Set PC B's clock 5 minutes wrong (Windows Settings > Time & language > Date & time). Expected: a clock warning within a minute. Turn **Set time automatically** back on. Expected: the warning goes.
- [x] **A6** Let PC B sleep for a few minutes while you write a visit on PC A. Wake PC B. Expected: it gets the visit by itself.
- [x] **A7** Write a visit and close the window at once. Expected: it just closes.
- [x] **A8** Turn the network off, write a visit, close the window. Expected: within 5 seconds, "1 change not sent. Close anyway?". Choose **Close anyway**, open the app, and close it on the login screen. Expected: it closes without asking. Turn the network on.
- [x] **A9** With PC B open, run the `vadodara` command of step 1 on PC A with a new password. Expected: on PC B, "Not syncing: the password for this unit has changed. ..." within a minute. Press **Enter password**, type the new one. Expected: "Synced".
- [x] **A10** PC B: close the app, turn the network off, open it, choose **Forgot password?** and type PC B's recovery code. Expected: "Not syncing: this session was opened with the recovery code. ..." Turn the network on, press **Enter password**. Expected: "Synced".

## Trash

- [x] **T1** PC B network off; edit a visit of a case file there. PC A: **Delete case file** for that patient. PC B network on. Expected: the case file is in **Trash** on both. **Restore** on PC B brings it back on both, with the edit.
- [x] **T2** Type in a visit on PC B while PC A deletes that visit. Expected: PC B keeps the card open with "Moved to Trash at the other unit. What you type is still saved, and restoring brings it back." and still says "Saved". After **Restore**, the typed text is there.
- [x] **T3** Leave a case file open on PC B and delete the whole case file on PC A. Expected: PC B shows "Moved to Trash at the other unit" with **Open Trash**; **New visit**, **Print case file**, **Edit** and **Delete** are greyed out.
- [x] **T4** Delete a case file that has a long patient name and a long note, then open **Trash**. Expected: columns Name, Code, Deleted, Note and **Restore**; long names wrap, long note lines end in "…", and nothing scrolls sideways.

## Printing (on paper)

- [x] **P1** PC A: in **Settings**, type a clinic name, a three-line address and a phone number. On PC B print any visit. Expected: PC B's **Settings** is still empty, it asks about the empty header the first time, and not the second.
- [x] **P2** PC A: press **Print** on one visit. Expected on paper: clinic header, patient name, visit date, Treatment, and nothing else. No date, web address, title or page number at the edges.
- [x] **P3** Press **Print case file** on one with three pages or more. Expected: patient name on every page, no text cut off, no page ending on a date.
- [x] **P4** In the same print dialog, choose **Save as PDF** and open the file. Expected: it looks like the paper.
- [x] **P5** Press Ctrl+P: (a) with the cursor in a note, (b) on a case file with no card open, (c) on Home, (d) on the login screen. Expected: (a) one print dialog with that visit, (b) one with the whole case file, (c) and (d) nothing. After closing a dialog the cursor is where it was.
- [x] **P6** Right-click the page and choose **Print**, if the menu has it. Expected: one blank page in the preview.
- [x] **P7** If the doctor writes in Gujarati: print a Gujarati name and Treatment. Expected: the letters are as typed.

## Backups (do these on PC B)

Today's backup is a file in `%LOCALAPPDATA%\com.icmed.clinic.dev\backups`.

- [x] **B1** Write a visit and close the app. Expected: today's backup file was changed just now.
- [x] **B2** Open icmed, wait 5 minutes, turn the network off, write a visit, close and choose **Close anyway**. Expected: the file's time is this close. Turn the network on.
- [x] **B3** Open icmed, wait 5 minutes, write a visit and, with icmed still open, **sign out** of Windows. Sign in and check the file **before** opening icmed. Expected: its time is the sign-out.
- [x] **B4** The same as B3 with **Shut down**. Expected: its time is the shutdown.
- [x] **B5** Close icmed. Rename the `backups` folder to `backups-kept`, create an empty file named `backups` (no ending), open icmed. Expected: within a minute, "Backup failed. There is no backup on this PC yet. ...".
- [x] **B6** Close icmed, delete that file, rename the folder back, then open, close and open icmed. Expected: the warning is gone.
- [x] **B7** Follow `docs/restore-backup.md` (open it on PC A) with the oldest file in `backups`, up to "Synced". Wherever it says `com.icmed.clinic`, use `com.icmed.clinic.dev`. Expected: every step is as written, and records sent since that day come back.

## Keys, search and screen size

- [x] **K1** Press Ctrl+K, Ctrl+N and Ctrl+S in a note, in **Visit date**, in **Address** and on the login screen. Expected: only icmed reacts; no new window, save page or browser search.
- [x] **K2** Put the cursor mid-word in a note, press Ctrl+K, then Escape, and type. Expected: the letters go in at that place.
- [x] **K3** In a note, press Ctrl+B, type, press Ctrl+B again; same with Ctrl+I and Ctrl+U. Expected: bold, italics, underline. With a Gujarati keyboard, if used, the same.
- [x] **K4** Search by part of a name, by a different spelling and by four digits of a mobile number (also a Gujarati name, if used). Expected: the right patient, without a wait.
- [x] **K5** Scroll to a patient far down in **All case files**, open it, press **Back to patients**. Expected: the same place, with the row marked.
- [x] **K6** Make the window as small as it goes and set Windows Scale to 125% (Settings > System > Display). Look at Home (**Today's visits** > **All**, and **All case files**), the search pop-up, a case file while writing, **Trash** and **Settings**, with a long patient name. Expected: all header buttons reachable (a second line is fine), nothing cut off or covered, no sideways scrolling.
- [x] **K7** The same at 150%. Then set the scale back.
- [x] **K8** Look over the messages you saw while testing. Expected: each was clear at a glance, "Offline" and "Not syncing" looked different, and no text was cut.

## Finish

1. Close icmed on both PCs.
2. Delete `icmed-staging.exe` on PC B.
3. Tell Claude: **"all as expected"**, or the line numbers that differed and what you saw. Claude then rebuilds the
   normal development app on PC A and puts the test data aside.

Then you decide whether to release 1.0.0-beta.1. Releasing also updates the real server.

## Clinic day (later, after the release)

Released on 2027-01-01; the real server is updated. Both clinic PCs, with the **installed** app. Write counts only, never a patient's name, code or
note.

The new installer (filled in at release):

| | |
|---|---|
| Version | 1.0.0-beta.1 |
| Commit | `574da84` (tag `v1.0.0-beta.1`) |
| File | `D:\Codespace\ICMED\target\release\bundle\nsis\icmed_1.0.0-beta.1_x64-setup.exe` |
| Size | 3,428,929 bytes |
| Date | 2027-01-01 |
| SHA-256 | `65177ea02cda9380478be4f3fa505263428d1be6e3647c97826760c2c93385e5` |

Before:

- [ ] **C1** Install it over the old version on both clinic PCs, on the same day, and log in. Expected: the records are still there, and both show "Synced".
- [ ] **C2** Set both clinic headers in **Settings** and print one test page at each clinic.
- [ ] **C3** On each PC, search for a patient and switch between **Today's visits** and **All case files**. Expected: no noticeable delay. Write nothing.

One normal working day at both clinics:

- [ ] **C4** Every visit is written in the app.
- [ ] **C5** At each clinic the network is off for at least 30 minutes, with visits written meanwhile. Note the minutes.
- [ ] **C6** Do not try deleting or restoring on real patients.

After the last patient at both clinics:

- [ ] **C7** Both PCs online. Press **Sync Now** on one, then the other, then the first again. Expected: both show "Synced".
- [ ] **C8** Close icmed on both with the X, before shutting down Windows.

Proof:

- [ ] **C9** Copy the day's file from `%LOCALAPPDATA%\com.icmed.clinic\backups` of each PC to PC A, as `vasna.db` and `vadodara.db` in a folder outside the project. These are real, unencrypted patient records: this is the one exception to "never copy them" in `docs/restore-backup.md`. Carry them on a USB stick you keep with you, never by mail or a cloud folder. Use a stick with nothing else on it, and first turn on BitLocker for it on PC A (right-click the stick > **Turn on BitLocker**).
- [ ] **C10** Run `node scripts/clinic-day.mjs <folder>/vasna.db <folder>/vadodara.db <YYYY-MM-DD>`. Expected: "same records", "Result: pass", and the doctor misses no visit.
- [ ] **C11** Delete both files from PC A (Shift+Delete). Deleting does not erase a USB stick: then right-click the stick > **Format**, untick **Quick Format**, and start.

| | |
|---|---|
| Version | |
| Date | |
| Visits at Vasna | |
| Visits at Vadodara | |
| Minutes offline at Vasna | |
| Minutes offline at Vadodara | |
| Result | |
