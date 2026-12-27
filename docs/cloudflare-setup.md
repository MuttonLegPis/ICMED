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
5. **Save both on the dev machine,** outside the project folder. Run this in your own terminal. It asks for the two values without showing them:

   ```bash
   mkdir -p ~/.config/icmed && chmod 700 ~/.config/icmed
   read -rsp "Account ID: " id; echo
   read -rsp "API token: " tok; echo
   (umask 077; printf 'export CLOUDFLARE_ACCOUNT_ID=%s\nexport CLOUDFLARE_API_TOKEN=%s\n' "$id" "$tok" > ~/.config/icmed/cloudflare.env)
   unset id tok
   ```

6. **Say it is done.** Before deploying, load the values with `source ~/.config/icmed/cloudflare.env`.

## Later, after the Worker code exists

These commands do not work yet. Exact commands will be added here when Phase 1 builds them.

7. Create the D1 database (Asia-Pacific location) and apply the table migrations.
8. Set two Worker secrets, `PEPPER` and `JWT_SECRET`, as long random values. Keep a copy of `PEPPER` in a password manager: if it is lost, both passwords must be reset.
9. Deploy the Worker and note its address.
10. Run the account script to create the Vasna and Vadodara logins. Type each password when asked (10 characters or more). The same script resets a forgotten password.
