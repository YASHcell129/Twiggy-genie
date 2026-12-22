# Twiggy Genie · Peach Studio upgrade

Apply to the existing Peach version with Delivery.jsx, Feast.jsx, auth.mjs, public/peach.css and the Twiggy dataset. Keep your own .env and SQLite file. Node 24. Stop the old server before applying. npm start rebuilds public/app.js automatically. No additional packages.

## Walkthrough

1. Sign in, select Bengaluru and a ₹1000 profile budget. Try “dosa under 300”. Normal search ranks the shortlist by a transparent score. Price-only browsing alternates high and low price groups. Use Cheapest for ascending order. Ask for “first”, then review. Opening the demo gateway still requires explicit action.
2. Meal planner → 2 people → ₹500. Compare a high score with minimum spend. The multiple-choice knapsack keeps the highest score for each (portion count, rupee total) after each dish family. Only one variant of each family is allowed. Cost excludes real-world delivery charges. The limit applies to the bundle. The existing profile and explicit chat cart cap still apply to the full cart.
3. For you → review the basis for each pick. The server reads up to 30 delivered orders. Frequent cuisine and average spice level are quantity weighted. Pausing stops use of history without deleting receipts. The history includes anything the host paid for in group orders. This personalization uses rules, with optional Gemini for chat parsing.
4. Open-Meteo (https://open-meteo.com/) provides city-centre temperature and precipitation. No personal address or coordinates are sent. Successful readings are cached 15 minutes. If unavailable, IST meal periods still work. Score = round(10 × rating) minus floor(ETA / 5), plus 12 for usual cuisine, 6 for usual spice, 7 for a time match and 10 for a weather match. Mystery picks one of the top ten distinct eligible dishes. Revealing never adds or purchases.
5. Group table → create → copy link. Open in a second signed-in browser in the same city. Reopen the invited table after login. Use the same server URL. Localhost only works on the same computer. Up to eight members, 20 portions each. The 24-hour invitation grants access to signed-in users who join. Share privately. Updates poll every four seconds while the table is open. Your profile name and item choices are visible to participants. Each share is the sum of that seat's items. Host and item owner filters both apply. Other guests may have different allergies. Do not assume all items suit everyone. Empty the host cart before transfer. Transfer takes a SQLite write transaction and checks the table version. The split freezes on transfer. Later personal cart edits do not adjust that split. Payments and delivery are simulations.
6. Voice off → toggle the wave button on → tap the mic once per turn. The browser starts recognition in the browser locale (Hindi or Indian English) then uses the most recent reply language. Text detection chooses Hindi/Hinglish or English for each prompt. Browser speech recognition may send audio to its provider. With voice replies disabled, dictate into the editable text field. Use localhost or HTTPS. Hindi support covers common commands and depends on installed voices and recognition. Try “मुझे ३०० के अंदर डोसा दिखाओ”. Always check the cart visually.
7. Safety shield counts menu exclusions by the first failing rule. Eligibility is measured against the profile, not remaining basket space. The checkout rechecks diet, known allergens, availability, budget and preview. Data may omit ingredients or cross-contact.

## Engineering notes

The existing chat continues through the eight authenticated MCP tools. Extra dashboard functions use authenticated HTTP endpoints backed by the same commerce code. POST /picks, /memory, /add-picks and /party. GET /shield. Group state lives in parties(id, expires, body) in the existing SQLite database. Expired rows are removed on subsequent table requests. Taste memory is derived from orders, with memoryOff stored on user state. Use one Node process and a persistent DB_PATH on an HTTPS host. Production requires working email OTP. Keep API keys and SMTP credentials out of Git.

## Local verification

Run node studio-test.mjs, node guardrails.mjs, node checkout-test.mjs and npm test in separate steps. The first three use isolated test databases. The new suite uses simulated weather. The offline npm test run scored 34/40 across 13 unique prompts with zero selected-item violations detected, 2.975 tool calls and 35.9 ms per case, no model spend. Cases 5, 6, 15, 20, 29 and 34 returned no matches. This is a partial evaluator, not a prediction of hidden results. Record your own live measurements before submission. Update README and ARCHITECTURE with the above changes and your AI usage log.

AI assistance included the Studio UI, recommendation scoring, group transactions, speech integration, tests and this guide. Review implementation and limitations before walkthrough.

## Login update
Unknown emails are rejected before OTP generation and do not consume the email cooldown. Existing addresses cannot register twice. This exposes whether an email is registered. Keep request limits enabled. The mock SMTP test uses a local TLS certificate and key.
