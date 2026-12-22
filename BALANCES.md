# Group balances

Apply to the Peach Studio project with TwiggyPeachFix installed. No extra dependencies. After stopping the server, back up the database and source before replacing files. Start with npm start on Node 24. The SQLite schema is added automatically. Keep the database on persistent storage.

## Demo

1. Open Group table and create a table. Share the invite with a second signed-in account. The link opens the invitation once. Refresh returns to the dashboard. Group table → Open saved table reopens the last table in this tab.
2. Add portions on both accounts. The host transfers the group basket, reviews the split and completes demo checkout. Guest shares are locked at transfer. Discarding the group cart creates no debt. Start another table to change the split after transfer.
3. Both accounts can open Balances. You owe and Owed to you are gross outstanding totals. Each person also has a signed net amount, positive when they owe you more. Opposite debts remain separate per order.
4. After paying outside the app, the debtor selects Settle up and reports a full or partial amount in whole rupees. The recipient verifies and confirms or declines it. The debtor can withdraw a pending report. No funds are transferred or verified by the app. For the contest, simulate both sides.
5. Expand the original share for individual dishes and payment events. Closed and cancelled entries move to History. Cancellation voids unpaid amounts and creates a reverse refund balance for already confirmed amounts. Resolve any unconfirmed transfers directly if an order was cancelled.

## Implementation

SQLite shared_carts binds the transferred shares to a locked basket. shares stores one record for each guest with items. The server computes the amounts from the shared basket. The order and shares are saved in one transaction after checkout succeeds, including the existing high-value confirmation requirement. Personal orders and reorders do not create debts. Older orders have no reliable guest snapshot and are not backfilled. The account API checks ownership, role and revision for each update. The Balances view polls every five seconds while open.

Run node balances-test.mjs, node studio-test.mjs, node guardrails.mjs and node checkout-test.mjs. All use isolated local test data. AI assistance covered implementation, testing and this guide.
