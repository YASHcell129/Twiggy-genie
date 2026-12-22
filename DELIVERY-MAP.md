# Live delivery map

Apply this update to the Peach build with Balances installed. Stop the server before replacing files. Restart using npm start. The server rebuilds the browser bundle. No extra packages, keys, permissions, database migration or new API routes are needed.

Select Track delivery after demo checkout, open Track orders in the header, or expand an active order in the cart. Each order has an independent map. Follow rider zooms in, Full route fits the entire journey. Order history retains a completed route. Cancelled orders do not show a map.

This is a schematic animation, with illustrated streets and stops. The street positions are fictional. The named restaurants, rider, destination, ETA and order status come from the order. No address is sent to a map provider. The dotted orange route turns green as the scooter travels. Distinct restaurants are grouped by ID and shown in basket order. Pickup positions are evenly spaced along the route.

The existing simulated lifecycle runs for one minute. At 15 seconds the rider is assigned, at 30 seconds the rider moves toward pickup, at 45 seconds delivery begins and at 60 seconds the meal arrives. The displayed minutes are the modelled ETA and the demo countdown is in seconds. The clock uses order creation time and the server time offset. Reloading restores the current position. Reduced-motion mode samples the position less frequently.

Quick check: place an order with two restaurants. Open Track delivery. At 15 seconds try Follow rider. Refresh after 45 seconds and open the route again. After 60 seconds view it in Orders. Try a second order and cancel it before preparation. Verify that no map appears for that cancelled order.
