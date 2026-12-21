# Request path
```mermaid
flowchart TD
 Web[React] --> Chat[Express chat]
 Chat --> Client[MCP SDK client]
 Client --> MCP[Authenticated /mcp]
 Inspector --> MCP
 MCP --> Commerce
 Web --> REST
 REST --> Commerce
 Commerce --> SQLite
 Commerce --> Catalogue
```
users(id, email, password, state) owns profile, cart by dish ID, preview and orders as JSON. sessions(token digest, uid, expires) maps bearer credentials. Original JSON catalogue joins dishes.restaurant_id to restaurants.id. Descriptions are dropped before tools see them. City centroid approximates missing coordinates. ETA uses 20 km/h straight-line travel plus longest prep. is_open is authoritative.

Single process synchronous mutations invalidate previews on cart change. One preview per user, five-minute expiry, consumed by placement. External clients control their own yes/no UI. Above ₹2000 requires another call. Orders advance every 15 seconds by elapsed time. UI polls every three seconds. Cancellation only before preparing.
Chat suggestions are in memory. Streaming displays words after processing. No voice, group flow, durable dialogue, profile editor or push notifications. No horizontal scaling. Local demo uses browser token storage. Catalogue labels may be incomplete and cannot guarantee real-world allergy safety.
