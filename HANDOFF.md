# PDQ — handoff report (2 Dec 2026)

Hackathon: Solana "Perps and Prediction Markets". Deadline Tue 8 Dec 2026, 4:00 pm ET (23:00 Kyiv). Judges: real user/problem, working end-to-end demo, why Solana, execution. Only work done during the hackathon is judged; say what is new. One submission per team, at least one link (GitHub / live demo / video), edits allowed until the deadline.

## What exists (this archive)
- `web/` — Next.js 15 app, production build passes, tested at 1440 and 390, dark and light themes.
  - Pages: `/` (compass hero, watch strip, live chart, bridge/premium, trade guide, log, community, roadmap, FAQ), `/account`, `/terms`, `/privacy`, `/risk`, `/refunds`. Footer shows live log status.
  - Design: "Logbook × Forecast office" (approved by owner). Source mockup: `design/mockups-v5/pdq.html`.
  - Charts: TradingView Lightweight Charts. Market data: Binance (data-api.binance.vision) for the reference market, GeckoTerminal Orca cbBTC/USDC for BTC on Solana.
- Backend (Next.js API routes, JSON file store in `PDQ_DATA_DIR`):
  - `POST /api/v1/ingest/events` — engine JSON (`docs/samples/forecast.created.json`, contract `docs/ingest-contract.md`), HMAC (`x-pdq-timestamp`, `x-pdq-signature` = hex HMAC-SHA256 of `ts.body`), idempotent, direction immutable, M15 updates.
  - Demo feed runs only while the engine is silent; first engine event switches the site to live. Missed hours are shown.
  - Public: `/api/v1/forecasts/latest`, `/forecasts/history`, `/status`, `/market/price`, `/market/series`.
  - Wallet sign-in: `/auth/challenge` → wallet signs → `/auth/verify` (ed25519, one-time nonce, HttpOnly session). `/auth/me`, `/auth/logout`.
  - Payments: `/payments/quote` ($10 in SOL, 10-min quote, one-time reference key) → client sends devnet SOL transfer → `/payments/verify` checks the tx on-chain (recipient, amount, payer, reference, credited once) → 30 days. `/payments/list`. Premium: `/premium/latest` (402 without subscription).
- Tests: `web/scripts/e2e.mjs` (23 API checks, all pass), `web/scripts/ui-signin.mjs` (browser sign-in with a stand-in Phantom), `web/scripts/shoot-app.mjs` (screenshots).
- Engine senders: `docs/ingest-client.py` (Python, stdlib), `web/scripts/send-event.mjs`.
- Docs: `docs/submission.md` (all form texts), `docs/deploy-railway.md` (deploy steps).

## Not done yet
1. Railway deploy (live demo link) and the hackathon submission — needs the owner's browser.
2. Public GitHub repo (none yet). The archive has no git history and no secrets.
3. On-chain forecast registry (Anchor program, PDA per hour) + publisher; until then the log shows "awaiting record". Toolchain used before: Solana CLI 2.3.13, Anchor 0.31.1.
4. Live Phoenix / Jupiter adapters (UI says "Adapter next"; fees in the calculator are labelled assumptions).
5. Real devnet payment end-to-end: needs devnet SOL (faucet.solana.com) for the test wallet.
6. Postgres instead of the JSON store before real payments; fill entity/contact/law in the policies.
7. Demo video (2–3 min).

## Owner's rules (from their design system)
Mockup first, owner approves, then code. One accent colour, neutral scale, two font weights, no caps/emoji/glow. Never invent numbers; demo data must be labelled. Passwords, keys, payments, publishing: only the owner or with their explicit yes. Answer the owner in Russian; the site is in English.

## Deploy env (Railway, root `web`, volume `/data`)
SOLANA_NETWORK=devnet, NEXT_PUBLIC_SOLANA_NETWORK=devnet, SOLANA_RPC_URL=NEXT_PUBLIC_SOLANA_RPC_URL=https://api.devnet.solana.com, PDQ_TREASURY_ADDRESS=D4y5SmgR1BuV8ERvFr5AtvW5wDdVEkjJfmTKr5kSHjXZ (devnet test treasury; replace for mainnet), PDQ_INGEST_SECRET and PDQ_SESSION_SECRET (each `openssl rand -hex 32`, generated locally, never pasted in chat), PDQ_MOCK_MODE=1, PDQ_DATA_DIR=/data, PDQ_APP_DOMAIN=<railway domain>.
