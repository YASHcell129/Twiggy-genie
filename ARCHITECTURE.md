# Architecture and trade-offs

```mermaid
flowchart TD
 Web[React app] --> Chat[Express /chat]
 Chat --> Client[MCP SDK client]
 Client --> MCP[Bearer-authenticated /mcp]
 Inspector[External clients] --> MCP
 MCP --> Commerce[Commerce functions]
 Web --> REST[Direct app routes]
 REST --> Commerce
 Commerce --> DB[(SQLite)]
 Commerce --> Catalog[JSON menu in memory]
 DB --> Events[Authenticated order events]
 Events --> Web
```

## Data ownership

- commerce.mjs opens DB_PATH or twiggy.db. users.id is a UUID. Email is unique. The legacy password field holds OTP_ONLY for new registrations. users.state stores JSON containing profile, cart, preview and order snapshots. Sessions map hashed bearer tokens to a user ID with a 24-hour expiry.
- auth.mjs keeps pending registration data, OTP verification MACs, expiry and attempts in memory. OTPs last five minutes with five attempts. Restarting loses pending challenges. Email delivery uses SMTP. The web app uses an HTTP-only cookie. MCP requires a bearer credential. Test profiles create fresh users without an email challenge.
- parties, shared_carts, shares and notices hold group, expense and notification records. Payment is a simulation. Chat state and recent exclusions are in process memory. Preference ranking uses delivered orders when enabled.
- Restaurant and dish JSON files are parsed at startup. Dish restaurant_id joins restaurant id. The search layer drops restaurant descriptions, applies location, open flags, diet, allergens, price, spice and rating checks, then calculates prep plus travel at 20 km/h using straight-line distance. Missing coordinates use a city centroid. Delivery estimates are approximate. Dataset allergen labels are not real kitchen guarantees.

## Agent and ordering

Common intents run in code. Optional Gemini function calling proposes a plan. The app invokes typed MCP tools with the current user's token. Direct UI routes reuse commerce logic. The web response streams NDJSON words after processing and shows actual tool names. It is not native model token streaming.

Ambiguous commands should ask for clarification. Named swaps match a cart line before searching. A cheaper or milder replacement must still fit the basket. Multiple matching cart lines require clarification. Selecting the new dish uses replace_id in the same cart update. Multi-item adds validate the whole resulting basket before saving.

Preview stores a per-user ID, expiry and total. Edits invalidate the preview. Placement checks the ID and expiry in code, repeats approval over ₹2000, consumes the preview, books shares, schedules alerts and saves the order in a transaction. Consent in third-party clients remains their responsibility.

## Status updates

The simulator derives stage from elapsed order time at 15-second intervals. Cancellation is allowed only while placed or accepted. /order-events revalidates the session each second, emits changed snapshots and sends a heartbeat when idle. React updates the chat and tracker. /active-orders remains the fallback if streaming fails. The animated route is schematic, not GPS.

## Operating limits

Single-process SQLite keeps local setup simple and transactional. The JSON user state makes analytical queries and concurrent writers harder. A persistent disk is essential. Do not scale to multiple replicas without moving shared state, OTP challenges and conversation state to shared storage. An eventual migration can separate orders, lines, profiles and carts with foreign keys. It is not required by the contest.

## Alternative consent

When a search has no eligible match, commerce reports aggregate open-catalogue price floors. Genie retains only a short-lived proposal per user. A positive reply on the next turn rechecks availability through search_restaurants. The offer is consumed without any add or order action. A changed cart, profile or active preview invalidates it. Alternatives are ranked using dish terms and taste preferences. An empty result does not authorize a different city, quantity or higher budget.
