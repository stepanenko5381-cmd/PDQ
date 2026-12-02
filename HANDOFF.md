# PDQ — handoff for the next agent

Written 2 Dec 2026 (~13:40 UTC) by the cloud session that built everything in this repo.
You are continuing on the owner's computer, with Claude in Chrome (Chrome profile «Андрей»). Read this whole file before doing anything.

---

## 0. Your first tasks, in order

1. `git clone https://github.com/stepanenko5381-cmd/PDQ ~/pdq` (if not already), `cd ~/pdq/web && npm install && cp .env.example .env.local`, fill `.env.local` (section 6), `npm run build && npm run start`, open http://localhost:3000 and check it works.
2. **Deploy to Railway** from the GitHub repo in the owner's Chrome (`docs/deploy-railway.md`). The owner explicitly does NOT want the deploy done any other way than through their own browser/account. Generate secrets locally (`openssl rand -hex 32`), never print them in chat.
3. **Submit to the hackathon** in the owner's Chrome: https://hackathons.solana.com/hackathons/perps-and-prediction-markets → Register → Submit Project. Texts: `docs/submission.md`. Links: GitHub https://github.com/stepanenko5381-cmd/PDQ + the Railway URL. The owner logs in themselves. **Show them the filled form and wait for their OK before the final Submit.** Edits are allowed until the deadline, so submit early and update later.
4. Then work down section 8 ("Not done").

## 1. The owner — how to work with them

- Speak **Russian**. The site itself is **English**.
- The owner is direct and impatient and wants things done, not explained; short answers, no long option lists. When something is blocked, say why in one line and give the single fastest fix.
- They explicitly wanted: real data (no silent mocks), working wallet sign-in, a compact high-quality design, depth of meaning, clean dark (neutral graphite, **not blue**) and clean light themes.
- Their design rules (from their design-system document): mockup first, the owner approves, then code; one accent colour per screen; neutral grey scale; colour only in data; two font weights (400/500); no CAPS-with-tracking, no italics, no emoji, no glow/gradient text/coloured shadows; 4 px rhythm; contrast ≥ 4.5:1; functional charts (axes, units, legend, tooltip); motion only to explain an action; never invent numbers, testimonials or features; demo data must be plausible and labelled.
- Passwords, keys, accounts, payments, publishing: only the owner does them, or you do them with their explicit "yes".
- They rejected: three "same template, different colour" mockups; and anything that looked AI-generic. They approved the **"Logbook × Forecast office"** concept (60/40), see section 3.

## 2. The hackathon

- Solana Foundation "Perps and Prediction Markets". Prize pool $50k main track (6 places) + $1k PREDICT pm-AMM bounty. Free Helius / OrbitFlare RPC for participants.
- Deadline: **Tue 8 Dec 2026, 4:00 pm ET = 23:00 Kyiv**. Judging until 15 Dec.
- Judging: "could this be a real product people use?" — real user/problem, working end-to-end demo, why it belongs on Solana, execution quality. **Only work done during the hackathon is judged**; say clearly what is new. Existing projects are allowed. One submission per team; at least one link (GitHub, live demo or video).
- Team: 2 people. The PDQ forecasting engine is pre-existing and private (not in this repo).

## 3. Product and concept

PDQ = an AI forecast for Bitcoin, one call per UTC hour: will BTC close the hour above or below the mark (price at the start of the hour). The owner's engine: 7 models (4 WIDE + 3 NN), two ensembles with thresholds, market filters (trend, chaos, sanity, trust, drift), entry decision ENTRY / WAIT / SKIP with an M15 confirmation at :15. Future "PDQ Pro" (separate higher tier, not promised): expected close, magnitude, range.

Site metaphor: a **ship's log** — every watch (hour) logs the heading (UP/DOWN) and, like a barometer reading, what the market did. Compass hero with a settling needle; "watches" strip (forecast vs result); live chart; **the bridge** (premium): gauges with green threshold zones, filter lamps, an engine-order telegraph for ENTRY/WAIT/SKIP; "Trade it" guide + cost calculator; the log with hit rate and cumulative chart; Solana community section with code; "Next: dead reckoning" (direction + speed + time = position) for PDQ Pro with a cone of uncertainty; grouped FAQ; footer = live "log nameplate".

Monetisation: free heading for all; **Early Access $10 in SOL / 30 days**, manual renewal, wallet-bound. Not an investment.

Why Solana (pitch): verification (immutable hourly record), distribution (open feed), market integration (Solana perps), cheap to log every hour; wallet = account; SOL payments verified on-chain.

## 4. Repo map

```
HANDOFF.md            this file
README.md             short overview
docs/
  submission.md       ready texts for the hackathon form (update the "Built during" checklist before submitting)
  deploy-railway.md   Railway steps + env table
  ingest-contract.md  engine → site event contract, field visibility (public vs premium), open questions
  ingest-client.py    stdlib Python sender for the engine (HMAC, retries)
  samples/forecast.created.json   the owner's real event format (values illustrative)
design/
  mockups-v5/pdq.html approved mockup (single file); others (v1–v4, research) are history
  app-shots/          screenshots of the running app
web/                  the app (Next.js 15, React 19, TypeScript, plain CSS)
  src/app/            layout, page, account, [legal] (terms/privacy/risk/refunds), api/v1/*
  src/components/     Home (all home sections), Providers (wallet + session + feed + dialogs),
                      Charts (TradingView Lightweight Charts, themed from CSS vars), Header, Footer, Faq, Account, Icon
  src/lib/            server: config, store (JSON file), feed (demo/engine mode, slots, stats), mock, outcome,
                      market (Binance + GeckoTerminal), dto (public/premium allowlists), session, subscription, http, legal
                      client: lib/client/api.ts (types + fetch + formatters)
  scripts/            e2e.mjs (API tests), ui-signin.mjs (browser sign-in test), send-event.mjs, shoot-app.mjs
```

## 5. How it works

**Feed.** Engine posts events to `POST /api/v1/ingest/events` (headers `x-pdq-timestamp`, `x-pdq-signature` = hex HMAC-SHA256 of `"<ts>.<raw body>"` with `PDQ_INGEST_SECRET`; ±60 s skew). Types: `forecast.created`, `forecast.m15_updated` (only premium fields change, direction is immutable → 409), `forecast.unavailable`. Idempotent by `event_id`. While no engine event has arrived in the last 2 h and `PDQ_MOCK_MODE=1`, a **demo feed** fills the last 72 hours (random 50/50 directions, real Binance closes, labelled "Demo feed" everywhere). As soon as any engine record exists, the site shows **only** engine records and every expected hour as a slot (missed hours visible). Outcome: close of the hour vs `reference_price` on Binance spot BTCUSDT (`price_source` in the event); equal = FLAT.

**Public API.** `GET /api/v1/forecasts/latest`, `/forecasts/history?limit=` (stats + slots), `/status` (footer), `/market/price` (reference + BTC on Solana), `/market/series?minutes=` (minute closes for the chart), `/health`.

**Sign-in.** `POST /auth/challenge {wallet}` → SIWS-style message (domain = `PDQ_APP_DOMAIN`, nonce, 5-min expiry) → wallet `signMessage` → `POST /auth/verify {wallet, nonce, signature(base58)}` → ed25519 check, nonce single-use → HttpOnly cookie `pdq_session` (HMAC-signed, 7 days). `GET /auth/me`, `POST /auth/logout`. Client: wallet-adapter (Phantom, Solflare adapters + wallet-standard auto-detect, e.g. Backpack), custom dialog in `Providers.tsx`. Switching wallets logs out the old session.

**Payment.** `POST /payments/quote` (signed in): $10 → lamports at Binance SOLUSDT, 10-min quote, one-time `reference` pubkey, Solana Pay URL. Client builds `SystemProgram.transfer` + reference key, wallet `sendTransaction`, then polls `POST /payments/verify {quote_id, signature}`: server fetches the parsed tx (confirmed), checks success, reference present, transfer from the signed-in wallet to the treasury ≥ quoted lamports, within quote time (+2 min grace), signature not reused; credits 30 days once (`expires = max(now, old) + 30d`). `GET /payments/list`. `GET /premium/latest` → 401/402 unless subscribed (`Cache-Control: no-store`).

**Store.** JSON file `${PDQ_DATA_DIR}/store.json` (single process). Fine for the demo; replace with Postgres before real payments.

## 6. Environment

`web/.env.local` (never commit; `.env*` is git-ignored except `.env.example`):
```
SOLANA_NETWORK=devnet
SOLANA_RPC_URL=https://api.devnet.solana.com
NEXT_PUBLIC_SOLANA_NETWORK=devnet
NEXT_PUBLIC_SOLANA_RPC_URL=https://api.devnet.solana.com
PDQ_TREASURY_ADDRESS=D4y5SmgR1BuV8ERvFr5AtvW5wDdVEkjJfmTKr5kSHjXZ   # devnet test treasury (its keypair stayed in the cloud container; make a new one for real use)
PDQ_INGEST_SECRET=<openssl rand -hex 32>
PDQ_SESSION_SECRET=<openssl rand -hex 32>
PDQ_MOCK_MODE=1
PDQ_APP_DOMAIN=localhost:3000          # on Railway: the generated domain, no https://
PDQ_DATA_DIR=.data                     # on Railway: /data (volume)
```
Optional: `PDQ_REGISTRY_PROGRAM`, `PDQ_PUBLISHER_ADDRESS` (shown in the footer once they exist), `PDQ_SOLANA_POOL` (GeckoTerminal pool id), `PDQ_MARKET_DATA_BASE` (default `https://data-api.binance.vision`).

## 7. Commands and tests

```
cd web
npm run build && npm run start                       # prod on :3000
node --env-file=.env.local scripts/e2e.mjs           # 23 API checks (all passed); --pay does a real devnet payment (needs SOL in ~/.config/pdq/test-user-devnet.json — recreate locally)
node --env-file=.env.local scripts/send-event.mjs --now   # sends the sample event for the current hour → site switches to engine mode
node scripts/ui-signin.mjs                           # Playwright sign-in with a stand-in Phantom (needs that test keypair)
node scripts/shoot-app.mjs                           # screenshots, both themes, 1440 and 390
```
Note: the e2e and send-event scripts write engine records into `.data`; delete `.data` (with the server stopped) to go back to the demo feed.

## 8. Not done (priority order)

1. **Railway deploy + hackathon submission** (owner's browser, section 0).
2. **On-chain forecast registry** — the main "why Solana" proof. Plan: Anchor program, config account with authorised publisher, `publish_forecast(instrument, start_ts, direction, model_version)` creating a PDA `["forecast", registry, instrument, start_ts_le]`, checks publisher signature, window alignment and a publish deadline via `Clock`; no update/close instructions. A publisher job in the app sends the tx after each `forecast.created`, then stores `proof {status, network, signature, account, published_at}` on the record (UI already renders explorer links when `proof.status === "ON_CHAIN_VERIFIED"`). Fallback if time runs out: Memo program transaction signed by the publisher key. Tooling used before: Solana CLI 2.3.13 (Agave), Anchor 0.31.1, devnet.
3. **Live Phoenix / Jupiter adapters** — replace the "Adapter next" cards and the fee assumptions in `Home.tsx` (`FEES`). Only show fields the venue really provides.
4. **Real devnet payment end-to-end** — needs devnet SOL from https://faucet.solana.com for a test wallet.
5. **Postgres** instead of the JSON store; policies: add operating entity, contact, governing law (pages say "Draft").
6. **Demo video** 2–3 min; then update `docs/submission.md` "Built during the hackathon" and the submission itself.
7. Connect the real engine: give the engine team `PDQ_INGEST_URL=https://<domain>/api/v1/ingest/events` + the secret, and `docs/ingest-client.py`.

## 9. Open questions for the owner / engine team

Listed in `docs/ingest-contract.md`: is `reference_price` the previous close or the open; flat rule; other values of `prediction.status`; full or delta M15 payload; typical publish lag (sets the on-chain deadline); does the engine send `forecast.unavailable` for missed hours. Also: scoring market stays Binance (current) or moves to a Solana venue.

## 10. Gotchas learned

- `api.binance.com` is geo-blocked from some regions; use `data-api.binance.vision` (market data mirror).
- Pyth Hermes now requires a paid API key (since Aug 2026) — not used.
- GeckoTerminal free API ≈ 30 req/min: server caches 20–60 s; don't call it from the browser.
- TradingView Lightweight Charts renders into a `<table>`: never style bare `tr`/`td` globally with opacity/transform (it hid the charts once).
- Phantom adapter detects the wallet via `window.isPhantomInstalled && window.phantom.solana.isPhantom`.
- `*{margin:0}` kills `<dialog>` centering: `dialog{margin:auto}` is set.
- Next lint rule `no-html-link-for-pages` is off on purpose (anchors `/#section` and raw JSON links).
- Never fabricate accuracy: demo directions are seeded 50/50; the "worked example" in Trade uses the latest scored hour, right or wrong.
