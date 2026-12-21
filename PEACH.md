# Twiggy Genie — Peach upgrade
Apply to the existing TwiggyGenie project with Node 24. Stop the old server. Back up the project outside the repository. Extract the included files into the project root and run npm.cmd ci. The existing data/, chat.mjs, commerce.mjs, .env and SQLite file are required and are not overwritten.

## Email verification
Enter these settings in your private .env alongside the existing Gemini keys. Use the SMTP credentials for your provider. For Gmail use an account with app passwords enabled and an app password, not the regular password.
```
OTP_MODE=email
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your_sender_address
SMTP_PASS=your_app_password
```
Restart with npm.cmd start. Open http://127.0.0.1:3000 in a browser. Register with full name, Indian mobile, address, city, diet, allergens and a reachable email. Phone is a contact field only. Confirm the six-digit code in the same browser. The account is created only after verification. A signup for an existing email prompts you to sign in instead. Existing users sign in by email, then complete missing profile details before saving changes. OTP expires in five minutes, five guesses max, one request per minute, five per email per hour. Pending codes are invalidated on restart. Sessions expire after 24 hours. Logout revokes the session.

For local testing only, use OTP_MODE=terminal with npm.cmd start. The code prints on the server terminal. Never expose this mode through a tunnel or host. For deployment use HTTPS, NODE_ENV=production, OTP_MODE=email, SMTP secrets on the host, persistent DB_PATH and a single Node process. The in-memory rate limits and pending challenges are single-instance only. The contest endpoint /api/eval/token remains available separately for fresh simulated profiles.

## Test
Run node guardrails.mjs and npm.cmd test. Both use isolated data. For the optional local SMTP test supply a disposable TLS key and matching self-signed certificate with IP SAN 127.0.0.1 to node otp-test.mjs KEY_PATH CERT_PATH. No external emails are sent by this test.
Try Dosa under 300 in Bengaluru. Choose a card, go Back to cart, open Edit budget, set 700 and select Apply new budget to this cart. Increase quantity, then decrease. The default preserves the original chat budget. Minus at one removes the item. Click Review order to confirm the updated basket. To edit diet, allergies or city empty the cart first. The burger is an interactive illustration, not a menu listing. Browser voice dictation needs browser support and microphone permission.
