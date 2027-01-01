# Short recheck after the last fixes

All four reported "all as expected" by the user on 2027-01-01. The build below was searched before it was deleted: it held the staging address and not the live one.

Test app: `D:\Codespace\ICMED\icmed-staging.exe`, new build from commit `4bcc265`, SHA-256
`2bb4ed56be182cdba53d4328593fe58445a01e69816df26eb30c804b347f0641`. Copy it to PC B again (replace the old one). The
test server has not changed, and your test passwords still work (PC B's is the one you set in check A9). If a PC shows
"Set up this PC", set it up as before (PC A `vasna`, PC B `vadodara`). Made-up patients only, never the installed app.

- [x] **R1** Open **Edit patient** on PC A and do not save. On PC B change that patient's mobile and save. Wait until both show "Synced". On PC A change only the address and save. Expected: both PCs show PC B's mobile and PC A's address.
- [x] **R2** **New patient**, type a name, press the window X. Expected: "Discard what you typed?". **Keep editing** keeps the name. Press X again, choose **Discard**: the window closes. An untouched form closes without asking.
- [x] **R3** On PC A delete one visit, wait for both to sync, and keep PC A on **Trash**. On PC B delete that patient's whole case file. When PC A shows "Changes from the other unit", do not press Refresh; press **Restore** on the visit row. Expected: it says the visit is restored but the case file is still in Trash, and a "Case file" row appears. Restoring that shows the visit again.
- [x] **R4** On PC B choose **Forgot password?** at login and use its recovery code, turn the network off, press **Enter password** and type a wrong password. Expected: "Wrong password. If it was changed recently, connect to the internet and try again." Turn the network on.

When done, close icmed, delete the file on PC B, and tell Claude "all as expected" or what differed.
