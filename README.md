# Twiggy Genie

Order from a six-city demo menu through the Peach Kitchen web app or a Streamable HTTP MCP client. Delivery, settlement and payment are simulated. No real payment is collected.

## Run locally

Use Node 24 and npm. From the repository root in PowerShell, run the following for an offline demo.

```powershell
npm.cmd ci
$env:OTP_MODE = 'terminal'
$env:DB_PATH = 'twiggy.db'
npm.cmd start
```

Open http://localhost:3000. Register a fresh test email, name, phone, address, city, dietary restrictions and budget. Read the six-digit code in the local terminal. Login is by email OTP. The phone number is a profile field. Terminal mode is for local development only. Remove the temporary PowerShell variables or use a fresh shell when switching back to email mode.

For email delivery set OTP_MODE=email, SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS in a private .env. Set SMTP_SECURE=true for implicit TLS where needed. For the optional Gemini planner configure GEMINI_API_KEY and GEMINI_MODEL. Requests and limited conversational context may go to Google. Local parsing handles common commands and provides fallback. Voice uses browser speech recognition and optional Sarvam TTS with SARVAM_API_KEY. External services may receive speech or text and incur usage charges. Never commit credentials, token values, OTPs or the database.

Try Mumbai, veg, ₹3000. Ask for “ek masala dosa ek veg thali do paneer tikka salad aur ek lemon rice add karo”. Check the cart, say “checkout”, review the preview and explicitly approve the demo payment. For an ambiguous request try “something nice”. To reject a recommendation try “biryani ke alawa kuch suggest karo”.

## MCP client setup

Start the server first. In a second PowerShell window run the following with a disposable test account.

```powershell
$base = 'http://localhost:3000'
$body = '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
$auth = Invoke-RestMethod -Method Post -Uri "$base/api/eval/token" -ContentType application/json -Body $body
npx.cmd --yes @modelcontextprotocol/inspector@2.20.0 --cli "$base/mcp" --transport http --header "Authorization: Bearer $($auth.token)" --method tools/list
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

Use one Node 24 process behind HTTPS with a persistent writable volume. Set DB_PATH to an absolute file on that volume. Build with npm ci and start with npm start. Use NODE_ENV=production and OTP_MODE=email. Keep keys in host settings. Allow streaming without proxy buffering on /order-events, /chat and /mcp. Test login in incognito, then run the Inspector sequence on the live URL. Keep the service available through 31 January per the brief. Before exposing it publicly, set appropriate request limits for the eval, chat and model routes, check allowed origins, verify backups and rotate any exposed credentials.

## AI usage log

ChatGPT assisted with implementation, tests, documentation and debugging. The audit reproduced a wrong-item swap, corrected cart targeting, added live delivery events and checked the MCP contract locally. The developer should understand the code and record further changes and deployment verification.

## Alternative suggestions and outcome labels

Try “chicken biryani for two” in Delhi. The agent asks before showing substitutes. Say “yes” or “haan”, or tap Show alternatives. This only displays choices. Pick a dish separately, then review and confirm checkout. A new topic, an expired two-minute offer, a changed profile or a changed cart invalidates the proposal. The agent rechecks the eligible menu over MCP with the original limits. No city or budget is changed automatically.

The final local run counted 23 ordinary successes and 11 refusals permitted by the sample expectations. Four unavailable requests and two budget conflicts remained misses. The two budget conflicts also lacked the requested dish locally. Zero cases were classified as AGENT_ERROR in this run. These labels explain the observed outcomes. They are not an independent guarantee of correctness. Fallback selections are tested separately and never count as completing the original request.
