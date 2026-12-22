# Talk to Genie

Apply over Twiggy Peach with Balances. Includes the notification update and payment map components. Node 24, existing dependencies. Stop the server, copy the files into the project root, npm start, then refresh. No extra keys. Use localhost or HTTPS and grant microphone permission.

Choose Talk to Genie above Meal planner. The app speaks a greeting and turns green when ready. Speak one turn at a time. The mic stops while Genie processes or speaks and restarts after the voice ends. This is an active foreground session. No background wake word. Speech recognition and voice quality depend on browser, installed voices and network. The browser may send speech to its recognition provider. The app sends final transcripts to the existing chat API. If configured, Gemini can process search requests.

Try “Mujhe dosa under 900 dikhao”, “pehla”, “make it two”, “show my cart”, “checkout”. Also try “more options”, “repeat”, “track my order”, “pause” and “stop”. Speak after Listening appears. End closes the dialog. Resume restarts the microphone after pause. Silence or backgrounding can pause the session. An already submitted cart request may finish after ending. The hands-free route cannot submit payment or cancel an order. Review and confirm demo payment on screen.

Browser test with simulated recognition and playback against an isolated local server: verified automatic turns, ambiguous yes, repeat, first choice, quantity, cart, preview without placement, pause, resume and stop. Manual checks on your device: listen for natural voice, test microphone permission and review the transcript before checkout. The original tap-to-dictate and text chat are still available.
