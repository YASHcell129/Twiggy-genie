# Twiggy Genie
Use Node 24 and run npm ci then npm start in this folder. Open http://localhost:3000. Sign up with your own demo email and 8+ character password. Try Bengaluru, veg, ₹500, spicy veg under 300, first, yes. Refresh to see the latest order. No real payments or deliveries.

## MCP smoke test in PowerShell
```powershell
$body = '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
$auth = Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/eval/token -ContentType application/json -Body $body
$auth.token
npx.cmd @modelcontextprotocol/inspector
```
Choose Streamable HTTP at http://localhost:3000/mcp with Authorization header Bearer followed by a space and the returned token. List tools, get_menu restaurant_id R001, add_to_cart dish_id D0001, preview_order. Only after approval pass the confirmation_id to place_order. Tokens expire after one day. Use fresh users for independent tests.

## Modes and eval
Default chat uses local parsing and the official MCP client. For experimental Gemini filter extraction copy .env.example to .env, set GEMINI_API_KEY and GEMINI_MODEL to a function-calling model identifier available on your account and restart. This sends request text to Google. Tool execution and checkout stay in application code. Gemini was not live tested. No model fallback on provider error.
Run npm test for isolated tests, npm run eval against a running local app (creates users and orders). Offline result in results.txt: 34/40 scripted outcomes, 13 distinct prompts, 0 detected selected-item violations, 2.125 MCP calls and 84.675 ms per case including user creation, USD 0. Failures 5,6,15,20,29,34 had no matching results. Test 5 has a ₹400 profile budget for ten portions. We preserve that cap. Large orders tested separately. Missing sample budgets use ₹5000 in eval. Checks cover a subset of semantics, not an independent judge. Online token costs require provider-specific pricing.
## Deploy
Use one Node 24 web service, npm ci build, npm start launch, HTTPS, persistent writable disk with DB_PATH pointing to a file on that disk. Set secrets in host settings only. Test in incognito, repeat Inspector against public URL. Before public exposure add rate limiting to registration, eval and model routes, restrict origins and review session storage. Keep service up through Jan 31. Create a public repository with your own development commits and verify contest data redistribution terms before pushing dataset.
## AI usage log
ChatGPT generated implementation, docs and local tests with the supplied brief and data. Review each module, log your own edits and record failures before walkthrough.
