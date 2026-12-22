# Talk to Genie • bilingual update

Install on the current Twiggy Peach project with Talk to Genie, notifications and balances already installed. Back up the affected files, unzip at project root, run node speech-test.mjs with Node 24, then npm start. The app rebuilds public/app.js on startup. Reload localhost with Ctrl+Shift+R. No new package or key.

Allow mic access, open Talk to Genie and speak when Listening appears. The browser may process audio online. This is a foreground conversation. Use stop to end it. Hindi transcripts are romanized for display. Each recognized utterance chooses the reply locale, with previous language retained for unclear phrases. The browser listens using the previous locale, so switching languages may cause misrecognition. Installed voices affect pronunciation.

Try these with an empty cart and sufficient budget.

- Show paneer under five hundred → pehla wala → do kar do → increase by one → ek kam kar do.
- Panner 2 add karo requests two portions of one matching paneer dish. If already present this adds two more. Paneer 2 kar do sets its total to two.
- Doosra wala do selects the second suggestion. Do aur add karo adds two to the focused item.
- Checkout opens a review. Payment requires on-screen confirmation.

speech.mjs handles transliteration, number parsing and intent. GenieTalk.jsx manages speech turns. app.jsx connects the dialog to chat. server.mjs passes the locale to chat.mjs. Quantity edits use cart tools and do not require a model call. When configured, Gemini can interpret searches with context. The integration test uses an in-memory database on port 3386 and disables Gemini.

## Indian voice and checkout update

Open Indian voice settings inside Talk to Genie. The app prefers Indian language tags, prioritizing natural or neural voices when present. Select a different voice per language for the current tab. If the list is empty, the browser chooses its own fallback. Hindi speech uses Hindi spellings of menu words. Displayed dish names and prices are unchanged.

Review commands like “check out karo”, “चेक आउट करो”, “bill dikhao” and “bas itna hi” use the existing preview tool. This works without Gemini. When configured, the model can also classify requests for the final bill as review_cart. That path can only open a preview. Confirm payment on screen. A device microphone and speaker check is still needed.
