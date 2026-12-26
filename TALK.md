# Talk to Genie

Open the kitchen on HTTPS or localhost, choose Talk to Genie and allow microphone access. The orange indicator means Genie is replying. Speak over the reply to change direction, or say “ruko” and then give a new instruction. Green means the mic is listening. Pause, End and moving the tab into the background stop capture. A request already submitted to the server can still complete.

## Listening modes

- **Phone / laptop · Echo guard** is the default on both phones and computers. During a reply the recognizer looks for new request words, or an explicit interruption like “Ruko”. It ignores short, uncertain fragments and starts a fresh listener 180 ms after playback, discarding late results from the old one. Wait for green before giving a one-word selection.
- **Headphones · Open mic** allows shorter interruptions when using headphones. One recognizer handles both playback and the next turn.
- **Listen after each reply** keeps the microphone closed throughout playback, including when a device has strong speaker feedback. Interrupt is still available.

## Food questions

Try “What’s the difference between ramen and pho?”, then “Can I make the latter without meat?” Try “बिना अंडे के केक कैसे बनाऊं?” and “Gym se aaya hu, kuch protein wala under 350 suggest karo.” Cooking answers are general suggestions. The menu has no exact nutrition or full ingredient data. Verify ingredients directly with the restaurant for allergies.

Common mealtime requests use the stated time or the current time in India. Meal suitability is a ranking preference. Diet, allergens and the budget still filter the candidates. For less familiar requests the voice planner receives the original transcript, dish names and a short per-user context. The last three question and answer pairs can inform follow-ups for five minutes. Reset suggestions clears this context. A model response can explain or suggest a search, but only validated tool calls provide the actual choices and prices. The planner cannot submit orders. If Gemini is unavailable, common commands and several preference searches still work.

## Walkthrough

Use a vegetarian Delhi test profile with a ₹500 budget. Prices and matches depend on the available catalogue.

1. Ask “Could you show me paneer under five hundred?” The screen shows up to seven options at once and reads up to two distinct dish names using their on-screen numbers. If all results share the same name, Genie states the starting price once.
2. While Genie speaks, ask “Doosre wale ki keemat kya hai?” Check that the cart stays empty.
3. Say “Which of these is the cheapest?” Then “Add that one.” The server resolves the dish ID against the user's recent menu. Recheck the total.
4. Try “Make it two” if the budget allows it. Ask “How much can I still spend?” and then “Checkout karo.” Review the order on screen. Voice cannot submit payment or cancel an order.

### Mobile walkthrough

1. Say “Paneer tikka”. If the closest item is Paneer Tikka Salad, listen for the full name and price once. Leave the phone silent through the reply. The cart should stay unchanged.
2. When the indicator turns green, say “Mujhse kuch suggest karo shaam ke 9 baj rahe kuch accha khana hai”. Expect one dinner suggestion with a price and ETA. The clock time must never become a nine-portion request.
3. Say “Kuch aur” for a different recommendation. Check the visible item before saying “haan” to add it. Payment always requires screen confirmation.
4. In a fresh conversation try “Raat ke 9 baj rahe, 2 log hain, 600 ke andar kuch accha suggest karo”. Check the total for two portions against both limits. A lower profile budget still applies.

## Implementation and limitations

- One browser speech recognizer owns the microphone. The meter uses CSS. An accepted interruption stops the audio and cancels its pending fetch. Only a final transcript starts a turn. Stale speech callbacks are ignored. Recognition pauses while a tool request is pending.
- Echo filtering compares words with the current reply. Loud speakers, short numbers and noisy rooms can cause missed or false interruptions. Use headphones or say “Genie” before an interruption. Some phones cannot record during playback. Interrupt remains available in that case. Mic language can be pinned if the browser mishears Hindi or English.
- The browser may process speech online. The app sends final transcripts to the authenticated chat API. It resolves common phrases locally on the server and can use Gemini for harder requests. Menu facts and cart totals come from tool results. The voice planner can retry once after a transient failure within a six-second network budget. Common searches and straightforward preferences bypass the model. This is not a guarantee on total response time.
- Tool replies update the basket without waiting for two more requests. Sarvam synthesizes reply text when configured. Up to twelve short reply clips are reused in tab memory. Audio can fall back to device speech. No additional keys are needed.

## Reproducible checks

Run individually on Node 24 from the repository root.

```sh
node voice-loop-test.mjs
node voice-player-test.mjs
node voice-meaning-test.mjs
node voice-meaning-test.mjs --neon-dialogue
node speech-test.mjs
node multi-test.mjs
node guardrails.mjs
```

The loop and player tests simulate browser callbacks. The dialogue tests use the local MCP server with SQLite in memory and a mocked model response. The Neon variant loads the production conversation modules with the same isolated commerce adapter. It does not access PostgreSQL. Test actual speech and latency on a phone before the demo.
