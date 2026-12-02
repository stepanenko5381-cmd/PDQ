# PDQ — AI forecast feed for Solana perpetual markets

Hackathon project for the Solana **Perps and Prediction Markets** hackathon (Dec 2026).

## What is new vs. existing

| Component | Status |
|---|---|
| PDQ forecasting engine (7 models, WIDE/NN ensembles, filters, M15) | **Existing, private.** Not part of this repo. Pushes events to this app over an authenticated API. |
| Everything in this repository | **Built during the hackathon.** |

## What runs today

- **Live site** (`web/`): Next.js app. Compass, watch strip, live chart, bridge (premium), trade guide, log, community, roadmap, FAQ, account, policies (`/terms`, `/privacy`, `/risk`, `/refunds`), dark and light themes.
- **Engine feed**: `POST /api/v1/ingest/events` takes the engine JSON (`docs/ingest-contract.md`). The first engine event switches the site from the demo feed to live data. Reference senders: `web/scripts/send-event.mjs`, `docs/ingest-client.py`.
- **Wallet account**: Phantom / Solflare / Backpack via wallet-adapter, sign-in by signed message verified on the server, HttpOnly session.
- **Early Access**: $10 in SOL, quote held 10 min, real devnet transfer with a one-time reference, verified on-chain by the server, credited once.
- **Public API**: `/api/v1/forecasts/latest`, `/forecasts/history`, `/status`, `/market/price`, `/market/series`.

Not yet: on-chain forecast registry (publisher), live Phoenix / Jupiter adapters, Postgres (JSON file store for now).

## Layout

- `web/` — Next.js app: public forecast API, premium API, wallet sign-in, SOL checkout.
- `docs/ingest-contract.md` — engine → app event contract and field visibility (public vs. premium).

## Run locally

```bash
cd web && cp .env.example .env.local   # fill in values
npm install && npm run dev
node --env-file=.env.local scripts/e2e.mjs        # API end-to-end test
node --env-file=.env.local scripts/e2e.mjs --pay  # + real devnet SOL payment
```
