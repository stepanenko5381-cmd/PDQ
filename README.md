# PDQ — AI forecast feed for Solana perpetual markets

Hackathon project for the Solana **Perps and Prediction Markets** hackathon (Dec 2026).

## What is new vs. existing

| Component | Status |
|---|---|
| PDQ forecasting engine (7 models, WIDE/NN ensembles, filters, M15) | **Existing, private.** Not part of this repo. Pushes events to this app over an authenticated API. |
| Everything in this repository | **Built during the hackathon.** |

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
