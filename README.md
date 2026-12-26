# Twiggy Genie

[Live demo](https://twiggy-genie-7ck9.onrender.com/) · [Create a test account](https://twiggy-genie-7ck9.onrender.com/kitchen.html?join=1) · [Architecture](ARCHITECTURE.md) · [Evaluation output](results.txt)

Twiggy Genie is a conversational food ordering demo for 120 restaurants and 3,000 dishes in six Indian cities. Genie and external MCP clients share a commerce backend. Payments, settlements and delivery are simulated.

## Reviewer access and test logins

- **Web** — Use the registration link above with an inbox you control and fictional profile details. Choose Bengaluru, vegetarian, peanut exclusion and ₹500. Enter the six-digit email code within five minutes. Returning users sign in with their email and a fresh OTP. There is no shared password. Check spam if needed. The free Render instance may need time to wake up.
- **MCP** — No mailbox required. Use the disposable profile command below with the live base URL. Each call creates an isolated test account. Keep its token private. The web cookie and evaluator bearer token are separate.
- **Local** — Run the terminal OTP setup below. A test email such as reviewer@example.com works in this mode. Read the code in your own terminal.
- **Walkthrough** — Ask “Show spicy vegetarian food under ₹300 within 30 minutes, no peanuts.” Choose a result, review the cart and confirm the demo payment on screen. Try editing the cart after preview to see why a new preview is necessary.

## Feature status

| Area | Implementation and limits |
|---|---|
| Ordering | Search, menus, quantity changes, multi-item adds, swaps, preview, confirmation, tracking and early cancellation. |
| Genie | English, Hindi and Hinglish. Local intent handling plus optional Gemini planning. Follow-ups and alternatives depend on recent context. |
| Voice | Browser recognition, playback interruption and echo filtering. Optional Sarvam voice with device fallback. Device support varies. See [voice guide](TALK.md). |
| Discovery | City and restaurant browsing, ratings, favourites, comparison, food memory, weather and meal suggestions. Full menus include browse-only items. |
| Extras | Group carts, split ledger, notifications, simulated delivery map, mystery picks and date-limited coupons. |
| Scope | Fixed catalogue and approximate ETAs. Confirm ingredients with the restaurant. No real kitchen inventory, payment capture or GPS. |

## Run locally

Use Node 24 and npm. From the repository root in PowerShell, run the following for an offline demo.

```powershell
npm.cmd ci
# Optional for provider configuration, only create if missing
if (!(Test-Path .env)) { Copy-Item .env.example .env }
$env:OTP_MODE = 'terminal'
$env:DB_PATH = 'twiggy.db'
npm.cmd start
```

Open http://localhost:3000. Register a fresh test email, name, phone, address, city, dietary restrictions and budget. Read the six-digit code in the local terminal. Login is by email OTP. The phone number is a profile field. Terminal mode is for local development only. Remove the temporary PowerShell variables or use a fresh shell when switching back to email mode.

For email delivery set OTP_MODE=email, SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS in a private .env. Set SMTP_SECURE=true for implicit TLS where needed. For the optional Gemini planner configure GEMINI_API_KEY and GEMINI_MODEL. Requests and limited conversational context may go to Google. Local parsing handles common commands and provides fallback. Voice uses browser speech recognition and optional Sarvam TTS with SARVAM_API_KEY. External services may receive speech or text and incur usage charges. Never commit credentials, token values, OTPs or the database.

Try Mumbai, veg, ₹3000. Ask for “ek masala dosa ek veg thali do paneer tikka salad aur ek lemon rice add karo”. Check the cart, say “checkout”, review the preview and explicitly approve the demo payment. For an ambiguous request try “something nice”. To reject a recommendation try “biryani ke alawa kuch suggest karo”.

## MCP client setup

Live Streamable HTTP endpoint: `https://twiggy-genie-7ck9.onrender.com/mcp`. Use POST via an MCP client. Opening this endpoint in the address bar does not test the protocol. For local testing start the server and change $base to http://localhost:3000. Run in PowerShell with a disposable account.

```powershell
$base = 'https://twiggy-genie-7ck9.onrender.com'
$body = '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
$auth = Invoke-RestMethod -Method Post -Uri "$base/api/eval/token" -ContentType application/json -Body $body
npx.cmd --yes @modelcontextprotocol/inspector --cli "$base/mcp" --transport http --header "Authorization: Bearer $($auth.token)" --method tools/list
```

POST /api/eval/token creates a fresh isolated test user on every call and returns a token field. Diet accepts veg, jain, eggetarian and nonveg. Use the same token for the entire sequence. Use an HTTPS public base URL for external evaluation. The MCP endpoint requires an Authorization header with Bearer followed by a space and the token. Avoid sharing the terminal or command output with credentials.

| Tool | Example arguments |
|---|---|
| search_restaurants | `{"query":"dosa","max_price":300}` |
| get_menu | `{"restaurant_id":"R001"}` |
| add_to_cart | `{"dish_id":"D0001","quantity":1}` |
| view_cart | `{}` |
| preview_order | `{}` |
| place_order | `{"confirmation_id":"<from preview>"}` only after explicit approval |
| track_order | `{"order_id":"<from placement>"}` |
| cancel_order | Same order ID while placed or accepted |

The extra add_bundle tool accepts repeated dish IDs and a maximum cart total for atomic multi-item adds. Obtain separate approval after ask_again for totals over ₹2,000, then repeat placement with confirm_again set to true. Each preview expires in five minutes. External assistants must display the preview and collect user consent.

## Verification

Run these commands separately from the root. Tests start local servers and rebuild public/app.js. Use a test shell with no paid provider keys.

```powershell
npm.cmd test
node guardrails.mjs
node checkout-test.mjs
node audit-test.mjs
node alternatives-test.mjs
node conversation-test.mjs
node waiter-test.mjs
node multi-test.mjs
node speech-test.mjs
node voice-loop-test.mjs
node voice-meaning-test.mjs --neon-dialogue
node directory-test.mjs
node festival-days-test.mjs
node festival-test.mjs
```

npm test uses an in-memory SQLite database. It prints failed sample IDs even if the command exits successfully. npm run eval uses BASE_URL or localhost:3000 and creates accounts and simulated orders on that server. Do not run it against personal data.

### Offline results

| Measure | Observed |
|---|---:|
| Task success | 34/40 (85%) |
| Distinct prompt texts | 13 |
| Detected constraint violation cases | 0 |
| Mean traced MCP calls per case | 3.35 |
| Mean latency including account setup | 70.6 ms |
| Model tokens and model cost | 0 and USD 0 |

This is a single local run on Node 24 without Gemini or external speech calls. Timing varies. Missing profile budgets default to ₹5000 in the evaluation harness. The checks cover displayed items for profile diet, listed allergens, expected allergen and budget, plus selected workflow assertions. They are not a complete semantic judge. No paid-model cost estimate is claimed. See results.txt and AUDIT.md for the six missed tasks and test coverage.

## Deployment

Render runs one Node 24 service from the repository root. Build with `npm ci` and start with `node neon/server.mjs`. Startup bundles React with esbuild. Render supplies PORT. Production persistence uses Neon PostgreSQL. The root `npm start` command runs SQLite for local development.

1. Create an empty Neon database. In a private .env configure DATABASE_URL. Initialize once with `node --env-file=.env neon/import.mjs --empty`. Skip this on an initialized database. See [Neon notes](neon/README.md).
2. Configure Render environment variables using [.env.example](.env.example) as the key list. Set NODE_ENV=production, OTP_MODE=email and OTP_PROVIDER=gmail. Set GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN and GMAIL_SENDER for an authorized sender with gmail.send access. Keep OAuth credentials private. The sender authorizes Gmail, customers use email codes.
3. Optional services require GEMINI_API_KEY with GEMINI_MODEL and optionally GEMINI_FALLBACK_MODEL, and SARVAM_API_KEY for speech. Keep secrets out of Git and do not deploy terminal OTP. Preserve HTTPS and streaming for /order-events and /chat.
4. Check the public landing page, OTP delivery and the authenticated MCP flow after deployment. Monitor uptime and provider quotas through 31 January. Before wider use restrict evaluator provisioning, rate-limit expensive endpoints and move ephemeral state into shared storage.

## AI usage log

| Work | Assistance and checks |
|---|---|
| Commerce and MCP | ChatGPT assisted with backend, typed tool integration and tests for budget, allergy, confirmation and replay handling. |
| Agent and voice | ChatGPT and Codex assisted with multilingual intent parsing, fallback design, playback filtering and regression cases. Browser callback tests simulate microphone events. |
| UI and deployment | AI assistance covered React components, the directory, animations, Neon migration, Gmail configuration and deployment troubleshooting. |
| Submission review | Codex compared documentation with source, ran local eval and guardrails, and checked live MCP discovery, search, menu and cart reads. Hidden judge results are unknown. |

Runtime AI use is separate. Gemini proposes plans and answers food questions. Sarvam can synthesize speech. The recorded offline eval used neither provider.

## Alternative suggestions and outcome labels

Try “chicken biryani for two” in Delhi. The agent asks before showing substitutes. Say “yes” or “haan”, or tap Show alternatives. This only displays choices. Pick a dish separately, then review and confirm checkout. A new topic, an expired two-minute offer, a changed profile or a changed cart invalidates the proposal. The agent rechecks the eligible menu over MCP with the original limits. No city or budget is changed automatically.

The final local run counted 23 ordinary successes and 11 refusals permitted by the sample expectations. Four unavailable requests and two budget conflicts remained misses. The two budget conflicts also lacked the requested dish locally. Zero cases were classified as AGENT_ERROR in this run. These labels explain the observed outcomes. They are not an independent guarantee of correctness. Fallback selections are tested separately and never count as completing the original request.
