# Twiggy Genie notifications

For Peach Studio with Balances and the delivery map. Stop the existing server before copying the files. Start the project with npm start. The app rebuilds its frontend and automatically creates the notices table on your current SQLite database. No extra packages or keys.

The notification bell shows unread updates, the latest 100 events, order and payment filters, and controls to mark individual or all available alerts read. Read state belongs to the signed-in account. The app checks every 2.2 seconds while open. Browser background throttling may delay alerts. This is an in-app inbox, with no OS push, emails or SMS. Events from new transactions are stored even if a participant is offline.

Order placement schedules alerts within the existing database transaction for the buyer and guests with a share. The demo milestones in seconds are placed (0), accepted (15), preparing (30), packed (40), out for delivery (45) and delivered (60). Packing remains inside PREPARING for MCP compatibility. Cancellation removes future events. The server filters by current time, so no background scheduler is needed.

For settlement, report a full or partial external payment in Balances. Both accounts get a pending notice. Only the recipient can confirm or reject it. Confirmed payments record both names from the participants' profiles in the respective notices, the amount and remaining share. Reports can be withdrawn. No bank transfer or bank verification takes place.

Run node notifications-test.mjs to exercise the notification API with isolated data and a simulated clock. Test the UI by placing a demo order and opening the bell after one minute. Repeat with two accounts for payment alerts. The suite also verifies that a third account cannot read or mark another account's notices.
