# Twiggy Genie on Neon

Run from the repository root with Node 24 and npm ci. The Neon backend uses the pg dependency in the root lockfile. Keep credentials and backups outside Git. See the [deployment instructions](../README.md#deployment).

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

Render runs node neon/server.mjs with DATABASE_URL, NODE_ENV=production, OTP_MODE=email, OTP_PROVIDER=gmail and private Gmail sender credentials. See the root README for all variables. Verify fresh sign-in and MCP discovery after deployment.

For local rollback, stop the new process and use npm.cmd start to return to the original SQLite version. Neon changes do not sync back to SQLite. Do not run both versions against live users. Keep a separate backup of Neon before future changes.
