# Talk to Genie

Open the kitchen on HTTPS or localhost, choose Talk to Genie and allow microphone access. The orange indicator means Genie is replying. Speak over the reply to change direction, or say “ruko” and then give a new instruction. Green means the mic is listening. Pause, End and moving the tab into the background stop capture. A request already submitted to the server can still complete.

## Walkthrough

Use a vegetarian Delhi test profile with a ₹500 budget. Prices and matches depend on the available catalogue.

1. Ask “Could you show me paneer under five hundred?” The screen shows up to seven options at once and reads the first two.
2. While Genie speaks, ask “Doosre wale ki keemat kya hai?” Check that the cart stays empty.
3. Say “Which of these is the cheapest?” Then “Add that one.” The server resolves the dish ID against the user's recent menu. Recheck the total.
4. Try “Make it two” if the budget allows it. Ask “How much can I still spend?” and then “Checkout karo.” Review the order on screen. Voice cannot submit payment or cancel an order.

## Implementation and limitations

- One browser speech recognizer owns the microphone. The meter uses CSS. A non-echo interim transcript interrupts the audio and cancels its pending fetch. Only a final transcript starts a turn. Stale speech callbacks are ignored. Recognition pauses while a tool request is pending.
- Echo filtering compares words with the current reply. Loud speakers, short numbers and noisy rooms can cause missed or false interruptions. Use headphones or say “Genie” before an interruption. Some phones cannot record during playback. Interrupt remains available in that case. Mic language can be pinned if the browser mishears Hindi or English.
- The browser may process speech online. The app sends final transcripts to the authenticated chat API. It resolves common phrases locally on the server and can use Gemini for harder requests. Menu facts and cart totals come from tool results. The voice planner makes one model attempt with a 2.6 second timeout. This is not a guarantee on total response time.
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
