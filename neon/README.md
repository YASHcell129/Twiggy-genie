# Twiggy Genie on Neon

This is an additional server entry point for the existing Twiggy Genie checkout (9bf2cd5). Extract the neon directory into the project root. Keep the original source, data, package files and public directory. Use Node 24 from that root. Install pg with npm.cmd install pg and commit the resulting package.json and package-lock.json when ready. Keep .env, SQLite files, private backups and credentials out of Git.

## First migration

Stop the old app before copying data. Keep DATABASE_URL in .env and keep DB_PATH pointing to the original SQLite file. The Neon connection uses verify-full. Use a dedicated empty Neon database. The commands below read your local data and transmit it to the configured database, including personal information. Only migrate records you are authorized to host. For a clean contest demo use --empty instead of both import commands. It sets up tables without copying accounts.

    node --env-file=.env neon/import.mjs --check
    node --env-file=.env neon/import.mjs --import
    node --env-file=.env neon/server.mjs

--check creates a private backup under your home directory in TwiggyPrivateBackups, checks SQLite integrity, runs a real import and verifies each row, then rolls the transaction back. --import repeats the backup and verification, then commits. Stop on any error. An existing migration marker or populated destination blocks the import. Do not run migration on every startup. The server only starts after initialization. Local URL defaults to http://127.0.0.1:3000. Sign in again after switching.

## Storage

The twiggy schema stores user state as JSONB (profile, cart, order history, preferences), plus sessions, parties, shared_carts, shares and notices. Old sessions, legacy credentials and active checkout previews are deliberately invalidated. Numeric timestamps use milliseconds. Version checks prevent stale user snapshots from overwriting newer ones. Checkout, split accounting and notices commit together. Group and payment edits lock their corresponding rows. The 120 restaurants and 3000 dishes stay in the original JSON files. OTP challenges, throttles and conversational context are process-local. Run one app instance. A restart may require a new OTP or chat clarification.

Verify counts in the Neon SQL editor before creating any new test accounts.

    SELECT count(*) AS users, COALESCE(sum(jsonb_array_length(state->'orders')),0) AS orders FROM twiggy.users;

The old SQLite viewer and npm test use the original local backend. For PostgreSQL guardrails run the following only on a test branch or disposable database. It creates synthetic accounts, simulated orders and notices.

    node --env-file=.env neon/guardrails.mjs --test-accounts

## Hosting and recovery

For Render use Node 24, build npm ci and start node neon/server.mjs. Set NODE_ENV=production, DATABASE_URL, OTP_MODE=email, BREVO_API_KEY and BREVO_SENDER (verified sender address) plus your rotated Gemini and Sarvam settings. Do not put secrets in source. Brevo uses HTTPS. In local email mode with no Brevo key, existing SMTP settings are used. Test real delivery before submitting. Recheck the public MCP URL, login, streaming and cold starts. Review rate limits before public launch.

For local rollback, stop the new process and use npm.cmd start to return to the original SQLite version. Neon changes do not sync back to SQLite. Do not run both versions against live users. Keep a separate backup of Neon before future changes.
