# Twiggy Genie • Peach Kitchen

Update for commit 5db34c4 with Sarvam. Stop the server, extract separately, run install-kitchen.mjs from the existing project directory with Node 24. It backs up replaced files outside the project, installs the source and restores files on test failure. No new packages, credentials or schema migrations. Do not commit .env, databases or backups.

## Try it

1. Home shows a collapsible menu, personalised picks and a live cart. On mobile use bottom navigation and swipe the top strip. Explore filters by name and cuisine. Hearts save favourites to your profile. Only currently available favourites appear.
2. Meal builder accepts 1–8 diners, non-veg count and optional desserts. Try typing “4 log budget 1200” and reviewing the fields. The server reserves the cheapest feasible portion per remaining seat before ranking by value, taste and variety. Choices remain editable. Optional Gemini ranking sends a taste note and menu names to your configured model, using its normal quota. It can only rank candidates. Set allergies in Profile. Everyone shares the ordering profile's restrictions. Use Group table for separate profiles.
3. Cart savings only appears when eligible. It compares cheaper variants of the same base name with the same diet type and no additional known allergens, within one spice level and ten minutes per item. Size or restaurant may change. Check prices and ETA before applying. Stale or locked changes are rejected.
4. Menu pictures are AI-generated illustrations from a local 16-tile sheet. Related dishes share images. Prices and dietary details come from the supplied catalogue. Confirm allergens and cross-contact with a restaurant.
5. Group table proposes one main per member with votes, host restrictions, individual diet and limits, and the host's total. Only each person can replace their own items. An infeasible plan shows why. A guest may need to remove existing items before switching if the current split would exceed the total.
6. Talk to Genie opens full screen with transcript, live cart, pause, interrupt, repeat and voice settings. In supporting browsers, the listening meter uses an additional mic stream only while listening. Speaking waves are animated. Use localhost or HTTPS. Payment still requires on-screen review.
7. New live rooms poll every 1.8 seconds while open. Share the link on a reachable deployment, sign into different accounts in the same city, and try votes, seat limits, activity and ready buttons. Only the host transfers after everyone marks ready. Existing rooms retain the older transfer rules. Demo debts post at checkout.
8. Compare using the arrows on two cards, selectors or type “compare dosa vs idli”. Ranking uses taste memory when enabled, rating, meal time and ETA.
9. Spending shows six calendar months in India time. Select a bar for order count and average. Totals count full delivered demo bills paid by the host before guest reimbursements. The goal is advisory.
10. Drag the 3D hero or expand its layers. Dosa and dessert search results change the model. Other dishes use the burger. Reduced motion or unavailable WebGL uses a static fallback.

## Validation

Run node kitchen-test.mjs, node studio-test.mjs, node checkout-test.mjs, node balances-test.mjs, node notifications-test.mjs, node speech-test.mjs, node tts-test.mjs, node voice-player-test.mjs and node guardrails.mjs. Test databases are in-memory. Provider calls in these checks are mocked or disabled. The existing offline npm test evaluation scored 34/40 with 0 reported constraint violations. The six unmatched intents remain open.
