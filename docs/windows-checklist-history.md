# Windows 11 checklist: earlier results (1.0.0-beta)

A record of earlier rounds. **Nothing here needs doing.** What is to be done now is in `windows-checklist.md`.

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
