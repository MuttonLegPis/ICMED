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

- [ ] Double-click the installer. It is not signed, so Windows may say "Windows protected your PC": choose **More info**, then **Run anyway**. Expected: the installer starts.
- [ ] Finish the installer. Expected: it never asks for an administrator password.
- [ ] Open icmed from the Start menu. Expected: a window titled "icmed" shows "Set up this PC".

## 3. Set up the PC

- [ ] Type the unit ID with a wrong password. Expected: "The unit ID or password is wrong. Check both and try again."
- [ ] Turn off the internet and try the right password. Expected: "Cannot reach the server. Check the internet connection and try again."
- [ ] Turn the internet on and try again. Expected: "Downloading records", then "Save your recovery code" with a code in four groups of four.
- [ ] Press **Print code**. Expected: the printed page has only the recovery code, the unit, the date and "Keep this away from the clinic PC".
- [ ] Tick the box and press **Finish setup**. Expected: the header shows the unit, and the page shows "No visits today".

## 4. Where the records are

- [ ] With the app open, paste `%LOCALAPPDATA%\com.icmed.clinic` into the File Explorer address bar. Expected: `clinic.db`, with `clinic.db-wal` beside it.

On the dev PC, the folder ending in `.dev` belongs to development runs, not to the installed app.

## 5. Log in without internet

- [ ] Close the app, turn off the internet and open the app. Expected: it asks for the password.
- [ ] Type a wrong password. Expected: a message that starts "Wrong password".
- [ ] Type the right password. Expected: Home opens and the header shows the unit.
- [ ] Close and open the app again. Expected: it asks for the password again.

## 6. Recovery code without internet

- [ ] Choose **Forgot password?** and type the recovery code. Expected: Home opens with "Opened with the recovery code. Changes stay on this PC until you next log in with the password."
- [ ] Close and open the app. Expected: the password still works.

## 7. Password reset

On the dev PC, open **PowerShell** (not Git Bash), go to the project folder and run this, with `vadodara` in place of
`vasna` if that is the unit under test. Type the new password twice.

```powershell
node --env-file="$HOME\.config\icmed\cloudflare.env" scripts/account.mjs --unit vasna --production
```

- [ ] Run the command. Expected: "Done: the login for unit ... is set."
- [ ] With the internet on, open the app and type the **old** password. Expected: it opens once, then shows "The password for this unit has changed. Next time you open the app, log in with the new password."
- [ ] Close the app, open it and type the old password. Expected: it is refused.
- [ ] Type the new password. Expected: Home opens.

## 8. Second copy and display scaling

- [ ] With the app open and minimised, open it again from the Start menu. Expected: no second window; the first one comes back to the front.
- [ ] In Windows Settings > System > Display, set Scale to 125%. Expected: on every screen all text and buttons are reachable, with no sideways scrolling.
- [ ] Set Scale to 150%. Expected: the same. Set the scale back afterwards.

## 9. Reset this PC

- [ ] On the password screen choose **Reset this PC**, type the password, type `RESET` and confirm. Expected: "Set up this PC" appears.
- [ ] Look in `%LOCALAPPDATA%\com.icmed.clinic`. Expected: the old records file is still there, renamed to `clinic-reset-` followed by the date and time.
- [ ] Set up the PC again. Expected: Home opens. Keep the new recovery code; the old one no longer works.

## 10. Uninstall and reinstall

- [ ] Close the app and uninstall icmed in Windows Settings > Apps > Installed apps. Leave the option to delete application data **unticked**. Expected: the app is removed.
- [ ] Run the installer again and open icmed. Expected: it asks for the password, so the PC is still set up.
