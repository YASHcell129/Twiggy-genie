# Seasonal offers

Run node festival-test.mjs for an isolated in-memory SQLite checkout test. For a throwaway PostgreSQL database only, initialize the Twiggy schema and v1 migration flag and run node festival-test.mjs --postgres-test with DATABASE_URL set. The latter creates synthetic rows. Do not run against production.

GET /offers exposes the current promotion. The first rows in offers.mjs define recurring events in IST and how many days each offer runs before and after the event. The New Year campaign runs December 26 to January 3 inclusive. Holi and Diwali use year-specific dates through 2030 in offers.mjs. HOLI20 and DIWALI20 each apply on the festival day only, midnight to midnight IST. Both give 20% off orders from ₹299, capped at ₹150. Run node festival-days-test.mjs to check the boundaries. Refreshes once a minute. Outside events the regular PEACH10 offer remains available. No external holiday feed.

Use preview_order with the optional coupon string, e.g. {"coupon":"NY2027"} while active. A new preview with an empty coupon removes the discount. Only one coupon can be used per order. No lifetime redemption limits. The server recalculates on placement. Prices are whole rupees and savings are rounded down. Subtotal and discount are saved with the order. Profile, cart and additional confirmation checks use the original subtotal. Shared baskets divide savings by item cost with cumulative rupee rounding. The pre-checkout split is an estimate.

For the web demo use the banner or choose an offer in Review order, then confirm the simulated payment. Invalid codes leave the existing preview intact. Cart changes require a new preview. No schema migrations or new dependencies. Preserve your existing email and database environment variables.

To undo, close the server, copy the backed up files from the printed backup folder to the project preserving subdirectories, then remove newly introduced files listed in new-files.txt in that backup if no longer needed.
