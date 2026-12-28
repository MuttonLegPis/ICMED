# Connecting ICMED to Cloudflare: your steps

The free plan is enough to start. Never paste the token or any password into chat, and never commit them.

## Do now

1. **Create the account.** Sign up at https://dash.cloudflare.com/sign-up with the dedicated email, then verify the email. Turn on two-factor login (My Profile > Authentication) and save the backup codes. This account will hold patient records.
2. **Pick the web address.** Open Workers & Pages in the dashboard and set your `workers.dev` subdomain if asked. The address is built into the app, so avoid changing it later.
3. **Copy your Account ID.** It is shown on the Workers & Pages overview page.
4. **Create an API token.** My Profile > API Tokens > Create Token > Create Custom Token.
   - Name: `icmed-deploy`
   - Permissions: `Account > Workers Scripts > Edit`, `Account > D1 > Edit`, `Account > Account Settings > Read`
   - Account Resources: include only the new account
   - Copy the token. It is shown once.
5. **Save both on the dev machine,** which is this Windows PC, outside the project folder. Run this in Git Bash (Start menu, "Git Bash"), not PowerShell. It asks for the two values without showing them:

   ```bash
   mkdir -p ~/.config/icmed
   read -rsp "Account ID: " id; echo
   read -rsp "API token: " tok; echo
   printf 'export CLOUDFLARE_ACCOUNT_ID=%s\nexport CLOUDFLARE_API_TOKEN=%s\n' "$id" "$tok" > ~/.config/icmed/cloudflare.env
   unset id tok
   ```

   The file is saved as `.config\icmed\cloudflare.env` in your own Windows user folder, which other normal users cannot open.

6. **Say it is done.** Claude loads the file before deploying, so you only need to report that it is done.

## Accounts and passwords (you run these)

Open **PowerShell** (not Git Bash, where the hidden password prompt may not work), go to the project folder with `cd D:\Codespace\ICMED`, and run one command per unit. Type the password (10 characters or more) twice. Use a different password for each unit and keep both somewhere safe: setting up each PC needs them.

```powershell
node --env-file="$HOME\.config\icmed\cloudflare.env" scripts/account.mjs --unit vasna --production
node --env-file="$HOME\.config\icmed\cloudflare.env" scripts/account.mjs --unit vadodara --production
```

**Resetting a forgotten password** is the same command for that unit. A reset signs out the tokens already issued and clears a lockout from wrong tries. A PC picks up the new password at its next online login; until then it still opens with the old one.

## Setup and deploy (done once by Claude)

The live server is `https://icmed-api.ishaclinic.workers.dev`, also saved in `src-tauri/api-url.txt` and built into the app. `icmed-api-staging` is a separate copy with its own database, for testing with made-up rows.

Every command here runs in **Git Bash** from the project folder. Load the credentials first in each new window:

```bash
cd /d/Codespace/ICMED
source ~/.config/icmed/cloudflare.env
npm ci && npm --prefix worker ci   # only if node_modules is missing
```

Databases (already created; their ids are in `worker/wrangler.jsonc`):

```bash
npm --prefix worker run wrangler -- d1 create icmed --location apac
npm --prefix worker run wrangler -- d1 create icmed-staging --location apac
```

Staging, always first: table migrations, secret (first time only), deploy, test.

```bash
npm --prefix worker run wrangler -- d1 migrations apply icmed-staging --env staging --remote
node -e 'process.stdout.write(require("crypto").randomBytes(48).toString("base64url"))' | npm --prefix worker run --silent wrangler -- secret put JWT_SECRET --env staging
npm --prefix worker run wrangler -- deploy --env staging
node scripts/smoke.mjs --staging --url https://icmed-api-staging.ishaclinic.workers.dev
```

The test gives the staging `vasna` login a random password and leaves 1,200 made-up rows in the staging database. Never point it at the live server.

Live, after staging passes. The empty `--env=""` means the live server.

```bash
npm --prefix worker run wrangler -- d1 migrations apply icmed --env="" --remote
node -e 'process.stdout.write(require("crypto").randomBytes(48).toString("base64url"))' | npm --prefix worker run --silent wrangler -- secret put JWT_SECRET --env=""
npm --prefix worker run wrangler -- deploy --env=""
curl -s -o /dev/null -w '%{http_code}\n' https://icmed-api.ishaclinic.workers.dev/sync/pull   # expect 401
```

The secret is never shown or saved. Setting a new one later signs everyone out until their next online login.

## Limits to watch

The free plan allows 500 MB per database. At full use the records are estimated to reach that in roughly three years, so check the database size in the dashboard now and then.
