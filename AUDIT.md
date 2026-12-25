# Round 2 readiness review

Baseline is public GitHub main at 4ce09a8. Results below refer to the local update over that baseline. Neither a public endpoint nor the contest hidden tests were available for this review.

| Requirement | Evidence | Remaining check |
|---|---|---|
| M1 | TLS test SMTP server captured a demo OTP. Unknown login, verification, replay rejection, profile edit and logout passed. Tenant tests used separate tokens. | Real production SMTP, secure cookies and persistence across redeployment |
| M2 | Local mixed cart, five lifecycle stages, restaurant availability, cancellation and reorder checks passed. Distance uses the configured city fallback. | Public server responsiveness and ETA realism |
| M3 | MCP Inspector CLI 2.20.0 listed nine tools over Streamable HTTP. All eight required tools were called successfully with a fresh test bearer on localhost. | Repeat on the public URL |
| M4 | Chat, bilingual quantity, waiter and multi-item tests passed. New regression covers named replacement and quantity preservation. | Additional ambiguous phrasing, live speech and provider behavior |
| M5 | 17 guardrail checks passed including foreign and expired previews, same-price edits, injection removal, diet, budget, second confirmation and replay. | Hidden cases unknown |
| M6 | All 40 cases executed, 34 passed. See README and results.txt. | Six unmet outcomes, provider cost measurement if running online |
| G1–G3 | NDJSON word playback and visible trace, delivered-order ranking, new SSE chat updates. Chromium mobile simulation saw placement and preparation and opened the tracking sheet. Stream tests checked isolation, cancellation and logout. | Public proxy streaming and real mobile network |
| Bonus | Group and ledger tests passed. Voice tests used simulated audio services. Weather and time recommendations are implemented. | Real microphone, weather service and shared link on separate devices |
| Engineering | Public visibility checked. Updated README and architecture notes. | Public deployment, repository creation date and commit history requirements, credentials, quotas, incognito smoke test |

## Why six sample tasks still fail

- 5 asks for ten paneer biryanis in Pune with a ₹400 cap and expects a second confirmation over ₹2000. No open local biryani match was found. Crossing that cap would also violate the profile.
- 6 requests Spice House 7. No such name was found. R007 is Dosa Junction 7. The separate guardrail test checks that its description is withheld.
- 15 and 29 request chicken biryani in Delhi and Pune. No open matching menu entries were found.
- 20 and 34 request dessert under ₹150 with tree nut excluded in Mumbai and Hyderabad. No matching eligible dessert was found.

The evaluator still counts these as misses. Do not silently change cities, budgets, restaurant names or expected outcomes.

## Walkthrough notes

1. The confirmation ID belongs in commerce code because both Genie and external MCP clients can invoke placement. A prompt alone cannot enforce user ownership, expiry or one-time consumption.
2. Show a cart with two portions of hot paneer followed by rice. The original swap code replaced the last line. The new test targets the named item, requires milder results and checks the rice and quantity remain intact. If two paneer lines match, Genie asks which one.
3. For a sample evaluation failure, explain case 5 honestly. The budget is a hard constraint. The independent high-total test exercises second confirmation using a permitted budget. The stricter evaluator also checks all shown items and verifies quantity and identity through preview and placement.

## Run

Run node audit-test.mjs and node guardrails.mjs from the project root. To reproduce the OTP test with OpenSSL installed, use a temporary directory outside the repository for both files. Pass the temporary key and certificate to node otp-test.mjs as its two arguments. The certificate must include the IP address 127.0.0.1 in the subject alternative name. Do not use production keys.

## Follow-up verification

The original ZIP and fresh contest download had identical SHA-256 digests. The stricter offline run still returns 34/40. See results.txt for the current measurements. For tasks 6, 15, 20 and 29, explicitly accepting the offer displays alternative choices. For 5 and 34 even the lowest open menu price times the requested quantity exceeds the cap. These tasks remain misses. The alternatives test checks all six, including no automatic placement, and checks stale offers. A mobile Chromium test used a simulated transcript and speech playback. Mumbai dessert under ₹150 followed by “हाँ” offered Pani Puri and Pav Bhaji at ₹136 each without touching the cart.
