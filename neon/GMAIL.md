# Twiggy Genie Gmail OTP (Node 24.13+)

This update targets the Neon build. Back up neon/auth.mjs outside the repo before extracting. Only neon/auth.mjs replaces existing code. Run from the project root. No new npm dependencies.

## Connect the sender once

1. Use a dedicated Google Cloud project. Enable Gmail API. Configure Google Auth Platform Branding, support contact and External audience for a personal Gmail sender. Add only https://www.googleapis.com/auth/gmail.send under Data Access. Only the sender authorizes the app. Recipients never grant Google access.
2. In Testing add the sender under Test users. External Testing refresh tokens for Gmail expire after seven days. For longer use, complete any required Google review and move the consent screen to In production, then run authorization again. Publishing alone does not renew an existing testing token. Follow any Google checks. Do not disable security controls.
3. Create an OAuth client of type Desktop app and download its JSON outside the repository. Rename that file TwiggyGoogle.json in Downloads. This desktop helper is used locally only. No redirect URL or public callback needs to be hosted.
4. Run in PowerShell from the project root.

    node neon/gmail-test.mjs
    $sender = Read-Host "Sender Gmail address"
    node neon/gmail-setup.mjs "$HOME\Downloads\TwiggyGoogle.json" "$sender"

Choose the same sender in Google within five minutes. If the browser does not launch, open the private authorization link printed in that terminal on the same computer. Check for GMAIL AUTHORIZED. Run again if the sender or client changes. Success replaces the prior private gmail.env file. Never share this file, the authorization link, credentials, or screenshots of tokens.

## Start the app

    node --env-file=.env --env-file="$HOME\TwiggyPrivate\gmail.env" neon/server.mjs

Check for OTP provider: Gmail API. Existing shell variables can override files. Sign in as a registered account in a private window. Check inbox and spam. Time the delay. A request accepted by Gmail does not guarantee delivery. Verify the newest code within five minutes. Resend cooldown is 60 seconds. Five requests per email per hour. OTP state is in process memory. Restarting the server clears pending codes.

## Render

Keep the private files off GitHub. Copy only the six settings from the private gmail.env into the Render environment editor. Keep NODE_ENV=production and your existing Neon settings. Use node neon/server.mjs from project root with Node 24. Verify from the live site. The browser never needs OAuth secrets. Revoke previously exposed credentials. An invalid_grant requires checking consent and re-authorizing locally, then updating Render's refresh token. A 403 can indicate permissions, disabled API or quota. A 429 means back off. There is no automatic resend through another provider on uncertain failures.

To return to your previous provider locally, stop and start with node --env-file=.env neon/server.mjs without the extra file. Brevo requires its own verified account and key. On Render Free the old SMTP path is not usable. Do not enable terminal OTP on public servers.

Tests mock Google APIs and database access. They do not send mail, test provider approval, or measure live delivery.
