# Talk to Genie • Conversational ordering

Use Node 24 with the repository dependencies. Run node conversation-test.mjs, node waiter-test.mjs and node multi-test.mjs separately to verify the chat and voice flows.

- Say “paneer” or “panner”. Up to seven available options appear. Voice reads at most two choices in the opening list. Say “option seven”, “छठा वाला”, “more options”, or tap a row to add it. Similar sizes or other restaurants can fill gaps after distinct dishes.
- Ask “kuch tum suggest karo”, “you pick”, “why this”, “something else”, “isse sasta dikhao”, “faster” or “less spicy”. Suggestions are drawn from eligible results, with previous filters carried forward on follow-ups. New searches can reset context. “Haan” after a specific recommendation adds the recommended item. Review and confirm payment on screen.
- Ask “mera total kitna hai” for the current basket and remaining spending limit.
- Use a fresh session or a new dish search to change topic. Conversation state is in server memory and resets on restart. Personal ranking uses delivered orders when taste memory is enabled, meal time, ETA, rating and price. No extra paid model calls are needed for common requests. Gemini is still available for other searches. Voice replies use your existing Sarvam configuration or the browser fallback.

## Waiter follow-ups
Try “biryani under 450” in Mumbai, “mujhe biryani nahi khani”, “spaici”, “kuch aur”, then “kam spicy”. A new search goes through MCP. Rejected menu terms are filtered before ranking, including on subsequent budget searches. Skipped recommendations are compared by base dish name so another size is not a new idea. Hot means 4–5, mild means 0–2. If nothing fits, ask for a different dish. Say “ab biryani dikhao” to opt back in or “reset preferences” to clear temporary chat filters including spoken exclusions. Saved profile restrictions still apply. These filters apply to Genie chat, not standalone MCP clients or other recommendation panels.

Run node waiter-test.mjs with the server stopped. This uses synthetic users, an in-memory database and no paid model calls. The browser provides transcripts. This update corrects common transcript variants and handles menu and follow-up intents in code. It does not retrain speech recognition.

## Multi-dish cart
Use a single turn with an explicit add command. For example, “ek masala dosa ek veg thali do paneer tikka salad aur ek leman rais ye add kar do”. Use numbers before names, or separate items with “and”, “aur” or commas. A headcount does not multiply the quantities. Up to 20 lines and 100 portions per request. Multiple names without an add command remain a search.

The agent matches exact base names or supported dish categories against one MCP menu search. It chooses the lowest price for each match, then higher rating and shorter ETA. This may mix restaurants or sizes. Existing profile and cart limits apply. A new MCP tool, add_bundle, accepts repeated IDs for quantities and validates the entire resulting cart before a single save. It does not pay or place an order.

If some items cannot be matched, nothing is added. Say “baaki add karo” or “add the rest” on the next turn within two minutes to retry the matched lines against current availability. Run node multi-test.mjs to exercise the chat and MCP paths on a temporary in-memory database.
