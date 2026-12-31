# Windows 11 checklist: build and test the installer

Tick each line when you see the expected result. If something differs, write down what you saw instead.
Never write a password or the recovery code in this file.

## Build under test

| | |
|---|---|
| App version | 1.0.0-beta (this installer file was built as 0.1.0 and then renamed, so Windows still shows 0.1.0) |
| Last change to the app code | commit `6bf30bc` |
| Installer | `C:\Users\Yash Shah\Downloads\icmed_0.1.0_x64-setup.exe` (3,170,444 bytes), built 2026-12-28, not committed |
| SHA-256 | `bb6df06d990157dc8622aae3e14c56e0271997cebe7a84dea00edb71a3fd79c6` |

This installer is already built, so for it you can start at step 2. It talks to the **production** server, and 10 wrong
passwords in a row lock a unit for 15 minutes. After copying it to another PC, compare the hash in PowerShell with
`Get-FileHash <file>`.

## Checks for 1.0.0-beta.1: start here

The staging server already has this version, and the test build is `icmed-staging.exe` in the project folder
(`D:\Codespace\ICMED`). You need a second Windows 11 PC, a printer and a real keyboard. Use invented patients only, and
**never the installed app**.

1. Set both staging passwords (the server test's random one was thrown away): section 12, step 1.
2. Close every copy of the app and move the old development data folders aside: section 12, step 2.
3. Copy `icmed-staging.exe` to the second PC. It is not signed: choose **More info**, then **Run anyway**. Set up this
   PC as `vasna` and the other as `vadodara`; both need internet. Keep each recovery code until testing ends, and do
   not write it here. Staging holds thousands of made-up rows, so the first download may take about a minute.
4. Go through, in this order:
   - Section 12, skipping step 3. Use `icmed-staging.exe` wherever it says `target/debug/icmed.exe`.
   - Section 14, with a printer. Look above all at the edges of the paper (no date, title or page number), at pages
     two and three, at Ctrl+P inside a note, and at right-click then **Print**, which must give one blank page.
   - The open lines of section 13. Leave the last one, which needs the installed app.
   - The last paragraph of section 12, to clean up. Delete `icmed-staging.exe` on both PCs.

When done, report "all as expected", or the lines that differed and what you saw. Releasing 1.0.0-beta.1, which also
updates the live server, is decided after that.

## 1. Build the installer (on the dev PC)

The server must be deployed first. Until its address is saved in the project (`src-tauri/api-url.txt`), the build
stops with "A release build needs an https server address".

Open **Git Bash** (Start menu, "Git Bash"), go to the project folder and run these one at a time:

```bash
source scripts/dev-env.sh
npm ci
npm run tauri -- build
```

- [ ] The build finishes without an error. Expected: the installer is at `target/release/bundle/nsis/icmed_1.0.0-beta_x64-setup.exe`.

Only the dev PC needs Node, Rust and the C++ tools. To test on another Windows 11 PC, copy only the installer file
there, for example on a USB stick. Nothing is uploaded anywhere for this.

## 2. Install and open

- [x] Double-click the installer. It is not signed, so Windows may say "Windows protected your PC": choose **More info**, then **Run anyway**. Expected: the installer starts.
- [x] Finish the installer. Expected: it never asks for an administrator password.
- [x] Open icmed from the Start menu. Expected: a window titled "icmed" shows "Set up this PC".

## 3. Set up the PC

- [x] Type the unit ID with a wrong password. Expected: "The unit ID or password is wrong. Check both and try again."
- [x] Turn off the internet and try the right password. Expected: "Cannot reach the server. Check the internet connection and try again."
- [x] Turn the internet on and try again. Expected: "Downloading records", then "Save your recovery code" with a code in four groups of four.
- [x] Press **Print code**. Expected: the printed page has only the recovery code, the unit, the date and "Keep this away from the clinic PC".
- [x] Tick the box and press **Finish setup**. Expected: the header shows the unit, and the page shows "No patients yet".
- [ ] From the next installer on, the same step shows another text. Expected: the header shows the unit, and the page shows "No visits today".

## 4. Where the records are

- [x] With the app open, paste `%LOCALAPPDATA%\com.icmed.clinic` into the File Explorer address bar. Expected: `clinic.db`, with `clinic.db-wal` beside it.

On the dev PC, the folder ending in `.dev` belongs to development runs, not to the installed app.

## 5. Log in without internet

- [x] Close the app, turn off the internet and open the app. Expected: it asks for the password.
- [x] Type a wrong password. Expected: a message that starts "Wrong password".
- [x] Type the right password. Expected: Home opens and the header shows the unit.
- [x] Close and open the app again. Expected: it asks for the password again.

## 6. Recovery code without internet

- [x] Choose **Forgot password?** and type the recovery code. Expected: Home opens with "Opened with the recovery code. Changes stay on this PC until you next log in with the password."
- [ ] From the next installer on, the same step shows another text. Expected: Home opens with the banner "Not syncing: this session was opened with the recovery code. Select Enter password to send changes."
- [x] Close and open the app. Expected: the password still works.

## 7. Password reset

On the dev PC, open **PowerShell** (not Git Bash), go to the project folder and run this, with `vadodara` in place of
`vasna` if that is the unit under test. Type the new password twice.

```powershell
node --env-file="$HOME\.config\icmed\cloudflare.env" scripts/account.mjs --unit vasna --production
```

- [x] Run the command. Expected: "Done: the login for unit ... is set."
- [x] With the internet on, open the app and type the **old** password. Expected: it opens once, then shows "The password for this unit has changed. Next time you open the app, log in with the new password."
- [ ] From the next installer on, the same step shows another text. Expected: the banner "Not syncing: the password for this unit has changed. Select Enter password and type the new one."
- [x] Close the app, open it and type the old password. Expected: it is refused.
- [x] Type the new password. Expected: Home opens.

## 8. Second copy and display scaling

- [x] With the app open and minimised, open it again from the Start menu. Expected: no second window; the first one comes back to the front.
- [x] In Windows Settings > System > Display, set Scale to 125%. Expected: on every screen all text and buttons are reachable, with no sideways scrolling.
- [x] Set Scale to 150%. Expected: the same. Set the scale back afterwards.

## 9. Reset this PC

- [x] On the password screen choose **Reset this PC**, type the password, type `RESET` and confirm. Expected: "Set up this PC" appears.
- [x] Look in `%LOCALAPPDATA%\com.icmed.clinic`. Expected: the old records file is still there, renamed to `clinic-reset-` followed by the date and time.
- [x] Set up the PC again. Expected: Home opens. Keep the new recovery code; the old one no longer works.

## 10. Uninstall and reinstall

- [x] Close the app and uninstall icmed in Windows Settings > Apps > Installed apps. Leave the option to delete application data **unticked**. Expected: the app is removed.
- [x] Run the installer again and open icmed. Expected: it asks for the password, so the PC is still set up.

## 11. Visit notes

Do this section only in the development build (`target/debug/icmed.exe`, with its own data folder), **never in the
installed app**: sync exists now, so a test patient there would reach the real records of both clinics and stay in
their Trash.

On the dev PC, open **PowerShell** in the project folder and run these one at a time. Choose a throwaway password when
asked. The last command keeps running; leave its window open.

```powershell
npm ci
npm --prefix worker ci
npm run app:build
cd worker
node node_modules/wrangler/bin/wrangler.js d1 migrations apply DB --local
cd ..
node scripts/account.mjs --unit vasna --local
cd worker
node node_modules/wrangler/bin/wrangler.js dev --ip 127.0.0.1 --port 8787 --var "JWT_SECRET:$(New-Guid)"
```

In a second PowerShell window in the project folder, delete the development data folder (the smoke test leaves one with
a password nobody knows) and start the app:

```powershell
Remove-Item -Recurse -Force "$env:LOCALAPPDATA\com.icmed.clinic.dev" -ErrorAction SilentlyContinue
.\target\debug\icmed.exe
```

Set it up with unit ID `vasna` and that password, then register an invented patient and press **New visit**.

- [x] Copy formatted text with a bullet list from Word and paste it into Complain. Expected: bold, italics, underline and bullets stay; colours, fonts and pictures do not.
- [x] Do the same with text from a web page. Expected: the same.
- [x] Press Ctrl+B, type, press Ctrl+B again; do the same with Ctrl+I and Ctrl+U. Expected: bold, italic and underlined text, and the matching button looks pressed while it is on.
- [x] Pick a past date in **Visit date** with the mouse, press **Done**, press **Edit**, then type another past date with the keyboard and press **Done**. Expected: each time the visit shows that date and sits in its place by date.
- [x] Type a note longer than the window. Expected: the formatting buttons stay just under the patient bar, and the cursor never hides behind them.
- [x] Type a few words and at once minimise the window, then bring it back. Expected: "Saved".
- [x] Type a few words and at once close the window. Open the app and log in. Expected: the words are there.
- [x] While typing, end icmed in Task Manager. Open it again and log in. Expected: the note is there; at most the last 2 seconds of typing are missing.
- [x] Set Windows Scale to 125%, then 150%, and open the case file with a visit that has a footnote and a **New visit**. Expected: text wraps, no button or "From" date is cut off, and there is no sideways scrolling. Set the scale back.
- [x] If the doctor writes in Gujarati: type a sentence with the Gujarati keyboard, close and reopen. Expected: the letters appear as typed and are still there.
- [ ] With the app logged in and the internet on, stop the server with Ctrl+C in the first window. Expected: within about a minute the header reads "Not syncing — saved on this PC".
- [ ] Switch the network off as well. Expected: "Offline — Saving locally".
- [ ] Switch the network on, then in the first window press the Up arrow and Enter to start the server again. Expected: "Synced" within about a minute.

When you are done, stop the app and press Ctrl+C in the first window.

## 12. Two PCs

This section uses the development build and the **staging** server, never the installed app, because test records
there would reach the real records of both clinics and stay in their Trash. Use invented patients only. The staging database already holds made-up rows from the server
test, so the lists are not empty after setup.

To get there:

1. Set both staging passwords. Open **PowerShell** in the project folder, run these one at a time and type each
   password twice:

   ```powershell
   node --env-file="$HOME\.config\icmed\cloudflare.env" scripts/account.mjs --unit vasna --staging
   node --env-file="$HOME\.config\icmed\cloudflare.env" scripts/account.mjs --unit vadodara --staging
   ```

2. Close every copy of the app. In the same window, move the development data folders out of the way (an error that a
   folder does not exist is fine):

   ```powershell
   Rename-Item "$env:LOCALAPPDATA\com.icmed.clinic.dev" ("com.icmed.clinic.dev.old-" + (Get-Date -Format yyyyMMddHHmmss))
   Rename-Item "$env:LOCALAPPDATA\com.icmed.clinic.dev2" ("com.icmed.clinic.dev2.old-" + (Get-Date -Format yyyyMMddHHmmss))
   ```

3. Open **Git Bash** in the project folder and build for staging:

   ```bash
   source scripts/dev-env.sh
   ICMED_API_URL=https://icmed-api-staging.ishaclinic.workers.dev npm run app:build
   ```

4. Copy `target/debug/icmed.exe` to the second Windows 11 PC. It is not signed: choose **More info**, then
   **Run anyway**. Set up the first PC (PC A) as `vasna` and the second (PC B) as `vadodara`.

Without a second PC: start the app on this PC, then start the same file again from PowerShell in the project folder
with the two lines below. The second copy is PC B and has its own records. The clock and network lines then need a
real second PC.

```powershell
$env:ICMED_DEV_COPY = "2"
.\target\debug\icmed.exe
```

To find a patient registered on the other PC, press **Search** or Ctrl+K. **All case files** with the filter on the
other unit lists that patient too.

- [ ] On PC A register a patient and write a visit with bold, italics, underline and bullets. Press nothing. Expected: within about a minute PC B opens it by its code, formatting intact.
- [ ] Switch the network off on PC B. Expected: "Offline — Saving locally". Register a patient and write a visit there. Switch the network on. Expected: "Synced", and PC A has both, without a press.
- [ ] Switch both PCs' networks off. Edit the same visit on PC A, and a minute later on PC B; press **Done** on each. Bring PC B online, wait for "Synced", then bring PC A online. Expected: both show PC B's text (press **Refresh** if it is offered).
- [ ] Leave a case file open on PC B and edit one of its visits on PC A. Expected: PC B shows "Changes from the other unit", and nothing moves until **Refresh**.
- [ ] With the app open on PC B, run the `vadodara` command of step 1 again on the dev PC with a new password. Expected: the banner "Not syncing: the password for this unit has changed. ..." within about a minute. Press **Enter password** and type the new one. Expected: "Synced", with the page as it was.
- [ ] Set PC B's clock 5 minutes off by hand (Windows Settings > Time & language > Date & time). Expected: the clock banner within a minute, while sync goes on. Turn **Set time automatically** on again. Expected: the banner goes.
- [ ] Write a visit and close the window at once. Expected: it closes by itself.
- [ ] Switch the network off, write a visit and close the window. Expected: "1 change not sent. Close anyway?" (after at most 5 seconds). Choose **Close anyway**, open the app again and close it on the login screen. Expected: it closes without a question.
- [ ] Let PC B sleep for some minutes while you write a visit on PC A, then wake it. Expected: PC B syncs again by itself and has the visit.
- [ ] Set Windows Scale to 125%, then 150%, and scroll a case file while writing. Expected: the header takes one line, or a second one, with nothing cut off, the patient bar and the buttons under it stay below the header, a long patient name wraps onto more lines and never pushes **Refresh** or **Edit patient** away, and nothing scrolls sideways. Set the scale back.
- [ ] Read each header state, each banner, the password dialog and the close question as the doctor would. Expected: each is clear at a glance, "Offline" and "Not syncing" look different, and texts wrap and are never cut.

When you are done with this section and with section 14, close the app on both PCs and delete the copied `icmed.exe`
from PC B. **Build again without the
setting before any other development work, because this exe talks to staging:** in a new Git Bash window run
`source scripts/dev-env.sh` and `npm run app:build`. Then run the two commands of step 2 again, so the test records
are not sent to the server on this PC.

## 13. Finding patients and shortcuts

Do this section in the development build that section 11 sets up, with a real keyboard and invented patients only,
**never in the installed app**.

- [ ] Press Ctrl+K, Ctrl+N and Ctrl+S with the cursor in a note box, in **Visit date**, in **Address** and on the login screen. Expected: only what the app does, and no new window, save page or browser search. If something else opens, write down which key and where.
- [ ] Put the cursor in the middle of a word in a note, press Ctrl+K, then Escape, and type on. Expected: the letters go on in that place.
- [ ] In a note, press Ctrl+B, type, press Ctrl+B again; do the same with Ctrl+I and Ctrl+U. Expected: they still format.
- [ ] Switch the Gujarati keyboard on and press the same three keys. Then search a Gujarati name by its first letters. Expected: the keys do the same as in English, and the patient is found.
- [ ] Make the window as small as it goes and set Windows Scale to 125%, then 150%. On **Today's visits** choose **All**, with a long patient name and a long treatment. Expected: the header shows Search, the state and the sync button, on a second line if needed, with nothing cut off; names wrap, only the treatment is cut, and nothing scrolls sideways. Set the scale back.
- [ ] At the same sizes, look at both Home lists and the search pop-up as the doctor would. Expected: it is clear at a glance which tab and unit are shown, which row was opened last, and why a patient with no visit stands where it does.
- [ ] With more patients than fit in the window, open a file from far down in **All case files** and press **Back to patients**. Expected: the same place, with the row marked.
- [ ] Search by part of a name, by a spelling variant and by four digits of a mobile number. Expected: the right patient each time, without a wait.

One check is on the clinic PCs, in the installed app, once this version is there. Only look things up; write nothing.

- [ ] On each clinic PC, search for a patient and switch between **Today's visits** and **All case files**. Expected: results and both lists appear without noticeable delay.

## 14. Trash, backups, settings and printing

Do this with the staging build and the two PCs of section 12, **before the last paragraph of section 12** cleans them
up, and **never with the installed app**. Use invented patients only. The staging server must run the Worker of this
version (`docs/cloudflare-setup.md`). You need a printer and a real keyboard.

Under test: commit `0590907` (last change to the app code: `b279ce7`), built 2026-12-31 for the staging server as
`icmed-staging.exe` in the project folder, SHA-256
`70692b09b61ecee6c7f5c78dbd80d1d07ebc61f000d29ef6763ce1b921059a22`. For sections 12 and 14, use this file or a copy of
it on both PCs instead of step 3 of section 12, and delete it on both when done.

The records of this build are in `%LOCALAPPDATA%\com.icmed.clinic.dev` (for a second copy on the same PC,
`com.icmed.clinic.dev2`). The folder without `.dev` holds real records: do not open or change it.

Trash and the other unit:

- [ ] Switch PC B's network off and edit a visit of a case file there; on PC A delete that case file. Switch PC B's network on. Expected: the case file is in **Trash** on both. **Restore** on PC B brings it back on both, with the edit.
- [ ] Type in a visit on PC B while PC A deletes that visit. Expected: PC B keeps the card open with "Moved to Trash at the other unit. What you type is still saved, and restoring brings it back.", still says "Saved", and after **Restore** the typed text is there.
- [ ] Leave a case file open on PC B and delete the whole case file on PC A. Expected: PC B shows "Moved to Trash at the other unit" with **Open Trash** beside the name; **New visit**, **Print case file**, **Edit** and **Delete** are greyed out, and nothing else moves.
- [ ] Open **Trash** with a long patient name and a long note in it, also with the window at its smallest size. Expected: the columns Name (with "Case file" or "Visit of" and the date under it), Code, Deleted, Note and **Restore**; names wrap, each line of the note is cut with "…", Code, Deleted and **Restore** stay on one line, and nothing scrolls sideways.

Printing:

- [ ] In **Settings** on PC A only, type a clinic name, an address of three lines and a phone number. Expected: on PC B **Settings** stays empty, its first print asks about the empty header, and the next print does not ask.
- [ ] Print one visit on A4 paper. Expected: the header, the patient name, the visit date and the Treatment, and nothing else, above all no date, title, address or page number added by the browser.
- [ ] Print a case file of three pages or more on paper. Expected: the patient name is on every page, no text is cut, and no page ends on a date.
- [ ] In the same print dialog choose **Save as PDF** and open the file. Expected: it looks like the paper.
- [ ] Press Ctrl+P on the keyboard with the cursor in a note, then on a case file with no card open, then on Home, then on the login screen. Expected: one print dialog in the first two (the visit alone, then the whole case file), nothing in the other two, and after closing the dialog the cursor is where it was. If nothing happens in a note, or a second dialog comes, write down which.
- [ ] Print a Gujarati name and Treatment on paper. Expected: the letters are as typed. Then right-click the page and choose **Print**, if the menu has it. Expected: the preview is one blank page, never the screen and never the last print.
- [ ] Print the recovery code once more (at a setup, or after **Reset this PC**). Expected: the page has only the recovery code, the unit, the date and "Keep this away from the clinic PC".

Backups:

- [ ] Write a visit and close the app. Expected: `backups` in the data folder has today's file, changed just now.
- [ ] Open icmed, wait five minutes, switch the network off, write a visit, close and choose **Close anyway**. Expected: today's file in `backups` has the time of this close.
- [ ] Open icmed, wait five minutes, write a visit and, with icmed still open, sign out of Windows. Sign in and look at today's file **before** opening icmed. Expected: it has the time of the sign-out. Do the same with **Shut down**. If the time is older, write down both.
- [ ] Close icmed, rename `backups` to `backups-kept`, make an empty file named `backups` without an ending, and open icmed. Expected: within a minute the banner "Backup failed. There is no backup on this PC yet. ...". Close icmed, delete that file, rename the folder back, then open, close and open icmed. Expected: the banner is gone.
- [ ] Follow `docs/restore-backup.md` once by hand, with the oldest file in `backups`, up to "Synced". Read `com.icmed.clinic.dev` wherever it says `com.icmed.clinic`. Expected: every step is as written, and the records sent since that day come back.

Window size:

- [ ] Make the window as small as it goes (1024 wide) and set Windows Scale to 125%, then 150%, with a long name in the "Not synced" message if there is one. Look at Home, a case file being written, **Trash** and **Settings**. Expected: all header buttons are reachable, on a second line if needed, nothing is covered, and nothing scrolls sideways. Set the scale back.

## 15. Clinic day

Both clinic PCs, with the installed app. Write counts only, never a patient's name, code or note.

Before:

- [ ] Section 12 is ticked.
- [ ] Both PCs have the same new version and show "Synced".
- [ ] Both clinic headers are set, and one test page is printed at each clinic.

One normal working day at both clinics:

- [ ] Every visit is written in the app.
- [ ] At each clinic the network is off for at least 30 minutes, with visits written meanwhile. Note the minutes.
- [ ] Deleting and restoring is not tried on real patients.

After the last patient at both clinics:

- [ ] Both PCs are online. Press **Sync Now** on PC A, then on PC B, then on PC A again. Expected: both show "Synced", with no "Not synced" message.
- [ ] Close icmed on both PCs with the X, before shutting down Windows.

Proof:

- [ ] The developer copies the day's file from `%LOCALAPPDATA%\com.icmed.clinic\backups` of each PC to the dev PC, as `vasna.db` and `vadodara.db` in a folder outside the project. These are real records that are not encrypted: this is the one exception to "never copy them" in `docs/restore-backup.md`. Carry them on a USB stick you keep with you, never by mail or a cloud folder.
- [ ] In the project folder run `node scripts/clinic-day.mjs <folder>/vasna.db <folder>/vadodara.db <date as YYYY-MM-DD>` and write its numbers below. Expected: "same records", "Result: pass", and the doctor misses no visit.
- [ ] Delete both files from the dev PC and the USB stick (Shift+Delete).

| | |
|---|---|
| Version | |
| Date | |
| Visits at Vasna | |
| Visits at Vadodara | |
| Minutes offline at Vasna | |
| Minutes offline at Vadodara | |
| Result | |
