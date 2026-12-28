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

## Later, after the Worker code exists

These commands do not work yet. Exact commands will be added here when Phase 1 builds them.

7. Create the D1 database (Asia-Pacific location) and apply the table migrations.
8. Set one Worker secret, `JWT_SECRET`, as a long random value.
9. Deploy the Worker and note its address.
10. Run the account script to create the Vasna and Vadodara logins. Type each password when asked (10 characters or more). The same script resets a forgotten password.
