# Twiggy Genie architecture

Render runs a single Node.js process from `neon/server.mjs`. It bundles the React UI with esbuild and serves the site, application API and MCP endpoint over one origin. The root `server.mjs` is the local SQLite entry point.

## Request flow

```mermaid
flowchart TD
  UI[React web and voice UI] -->|POST /chat| Genie[Genie in neon/chat.mjs]
  Genie --> Rules[Intent rules and conversation state]
  Rules -->|Complex requests| Planner[Gemini planner]
  Planner -->|Proposed plan| Genie
  Genie --> Client[MCP SDK client]
  Client -->|Bearer| Tools[POST /mcp]
  External[External MCP assistant] -->|Bearer| Tools
  Tools -->|Zod schemas| Commerce[neon/commerce.mjs]
  UI -->|App routes| API[Express handlers]
  API --> Commerce
  API -->|Read only directory| Menu[JSON catalogue]
  Commerce --> Menu
  Commerce --> DB[(Neon PostgreSQL)]
  DB --> Events[Authenticated order events]
  Events -->|SSE| UI
```

The MCP server uses Streamable HTTP with JSON responses and no persistent transport session. Tool discovery exposes nine tools including add_bundle. Each request authenticates its bearer token. Tool handlers use the identity resolved by the server. A client cannot choose another user by supplying a user ID. Results include text and structuredContent. The application also has direct routes for clicks and profile management. See [tool examples](README.md#mcp-client-setup).

## Ask, act and confirm

1. Common commands and clear references use deterministic logic. The agent resolves “second wala” against recent choices. An ambiguous replacement requires clarification. A vague dinner request can get a recommendation without choosing a dish for the cart.
2. Gemini can propose structured actions for harder requests. The planner receives limited context. Tool responses supply actual menu and pricing data. The planner has no authority to place an order. Chat streams words as NDJSON after processing. This is presentation streaming.
3. The commerce layer removes restaurant descriptions, checks city, open flag, diet and allergen tags, and enforces basket budgets. Search also supports spice, rating and time filters. A restaurant directory can show browse-only items. All cart writes still require backend validation.
4. The tightest supplied basket cap remains until the basket is cleared. Multi-item additions validate the resulting basket before saving. An unavailable dish can trigger a two-minute alternative offer. Acceptance rechecks matches and displays choices. Selecting an alternative is a separate step.
5. preview_order generates a server-side UUID and stores the preview with pricing and a five-minute expiry in the user's state. A cart edit clears the preview even if the total is unchanged. place_order checks the ID, expiry, subtotal and coupon validity. A subtotal above ₹2,000 requires a second approval even if a coupon reduces the final total. Success consumes the preview. The ID ties placement to a preview. External clients must separately obtain human consent. Genie hands-free checkout hands off to the screen.
6. Order placement saves the order, clears the basket, books group shares and schedules notices in one transaction. Cancellation is restricted to PLACED or ACCEPTED and voids the corresponding ledger entries.

## Production data model

See [schema.sql](neon/schema.sql) for exact columns and constraints.

| Store | Keys and contents |
|---|---|
| users | Unique email, text ID, legacy password placeholder, JSONB state and bigint version. State contains profile, preferences, cart, preview and order snapshots. |
| sessions | Hashed token, user foreign key and expiry. Sessions last 24 hours. |
| parties and shared_carts | Expiring group records and a host-linked shared cart with split details. |
| shares | Order ID, debtor and creditor user references and serialized ledger data. |
| notices | User reference, optional order reference, due time, kind, text and seen flag. |
| migrations | Initialization and import markers. |
| Catalogue | JSON files in data/twiggy_genie_v1. Dish restaurant_id links to restaurant id. The directory projects approved fields only. |

The Gmail API sends six-digit email codes. Each challenge lasts five minutes and permits five attempts. A successful verification issues an HTTP-only web cookie. MCP requires a bearer token. POST /api/eval/token provisions a fresh synthetic profile without an email challenge for judging. Restrict it before general release.

## Trade-offs and failure modes

- PostgreSQL persists state through Render restarts. JSONB simplifies snapshot reads but complicates reporting and concurrent edits. A version-checked update rejects stale writes. The database pool uses one connection per transaction through AsyncLocalStorage. A conflict requires a refresh and retry.
- Pending OTPs, conversation context, throttles and weather caches are process-local. Restarts can interrupt a conversation or require a new OTP. Multiple replicas would need shared storage for these and cross-instance coordination.
- Menu data is static. ETA uses preparation time plus straight-line travel at 20 km/h, with a city-centre fallback. A basket uses the longest individual estimate plus five minutes per additional restaurant. Listed allergens cannot establish real kitchen safety.
- The simulator advances every 15 seconds from placed through accepted, preparing, out for delivery and delivered. SSE sends changed order snapshots, with /active-orders as fallback. The map is schematic. Billing and settlement are simulations.
- Voice recognition depends on browser support and microphone conditions. Echo filtering can miss short interruptions. Common commands work without Gemini. Broader food questions and generated voice depend on provider availability.
- Local tests use SQLite. The production dialogue test substitutes a local commerce adapter. Neither replaces a PostgreSQL integration test. See [verification](README.md#verification) for the recorded evaluation and limitations.
