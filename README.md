# PDQ — AI forecast feed for Solana perpetual markets

Live: https://pdq.world (public terminal with every table: https://pdq.world/terminal)

Built for two Solana hackathons (Dec 2026):
- Solana **Perps and Prediction Markets**.
- CoinGecko x Superteam **Long Tail**, Trading & Financial Markets track: the CoinGecko market-context layer below.

## Track record: months of history, not two days

The site went live on 7 Dec 2026, but the engine did not start then. Its record is public and can be recomputed from two files:

| | Period | Numbers |
|---|---|---|
| **Engine hourly log** ([`web/public/data/engine-history.csv`](web/public/data/engine-history.csv)) | 15 Sep → 8 Dec 2026, 2,011 hours | Every hour, no filter: **50.6%** (coin-toss level, shown on purpose). Hours that passed the entry filter: **56.5%** (354 / 627, 31% of hours). Filter + M15 confirmation: **74.3%** (240 / 323, 16% of hours). |
| **Real money on Polymarket**, account [@pred-iq](https://polymarket.com/@pred-iq), wallet [`0x75b1…d32e`](https://polygonscan.com/address/0x75b159e760f6fcc9ff00f96449160736e1fad32e) ([`web/public/data/polymarket-pred-iq.csv`](web/public/data/polymarket-pred-iq.csv)) | 4 Aug → 8 Dec 2026, 656 bets on BTC hourly Up/Down | **57.8%** won (379 / 656), **+$285** net of fees on $14,103 staked. Entries at :15 after M15 confirmation: 66.3%, +$441. Entries at :02 without it: 56.1%, −$413. |

How the two connect: **307 of 309** Polymarket bets placed since 15 Sep took the same side as the engine log for that hour. The bets are on-chain on Polygon, so the log can be checked against money that was actually at risk.

Monthly (accuracy · hours):

| Month | Every hour | Filtered | Filtered + M15 | Polymarket P&L |
|---|---|---|---|---|
| Aug 2026 | — | — | — | +$8 |
| Sep 2026 (from 15th) | 51.2% · 377 | 61.2% · 116 | 74.2% · 66 | +$30 |
| Oct 2026 | 50.6% · 743 | 55.0% · 240 | 76.0% · 125 | +$492 |
| Nov 2026 | 51.3% · 716 | 57.5% · 221 | 75.5% · 106 | +$28 |
| Dec 2026 (1–8) | 46.9% · 175 | 48.0% · 50 | 61.5% · 26 | −$273 |

December so far is weak, and it stays in the table.

Honest limits:
- **The engine log was not written on-chain at the time.** It is exported from the engine's private infrastructure. The independent part is the Polymarket account: real bets, timestamped on Polygon, losses included. Each hour's open and close in the log match Binance BTCUSDT 1h candles (40 random hours checked).
- **Win rate is not profit.** Polymarket prices the move too (average entry 0.58), and fees are paid on every bet.
- **Outputs are public, model internals are not.** The log has direction, filter and M15 flags and prices; it has no model confidences, features or parameters.

Recompute: `node web/scripts/track-record.mjs` rebuilds `web/src/data/track-record.json` (used by the site's Track Record section) from the two CSV files.

Why this matters: the signals come from models with months of hourly history and a public real-money account behind them. They do not come from a chat channel, from a short demo, or from seeded or self-traded wallets.

## How CoinGecko API is used

CoinGecko data drives PDQ's derivatives context and is part of how forecasts are judged:

| Endpoint | What PDQ computes |
|---|---|
| `/derivatives?include_tickers=unexpired` | All unexpired BTC perpetuals (30+ venues). Open-interest-weighted funding and basis, funding range, total OI and volume, OI-weighted index price. |
| `/simple/price?ids=bitcoin` | BTC spot reference shown next to the index. |
| `/onchain/simple/networks/solana/token_price/{cbBTC,wBTC}` | Price of BTC held on Solana; premium or discount against the perpetual index. |

From these, `web/src/lib/coingecko.ts` derives a **positioning state**: funding at or above 0.01% per interval (the usual base rate) = longs crowded, at or below −0.005% = shorts crowded, otherwise balanced. Then:

1. **Analytics**: a "Positioning · CoinGecko" lamp shows whether the derivatives crowd is on the same side as this hour's forecast.
2. **Performance**: forecast accuracy is split by positioning (crowd with the forecast / against it / balanced, and entry-allowed hours not crowded with). Each forecast hour is matched with the last CoinGecko reading taken *before* the hour began, so there is no look-ahead.
3. **Derivatives Context section** (`/terminal#context`): live metrics, the top venues by OI, BTC-on-Solana premium, and 7 days of hourly funding.
4. **API**: `GET /api/v1/market/context?history=168` returns the live context and stored hourly readings.

A sampler (`web/src/instrumentation-node.ts`) reads CoinGecko every 5 minutes and stores one reading per hour (60 days). When CoinGecko does not answer, nothing is filled in: the last good reading is served for 15 minutes marked stale, then the section shows "unavailable". CoinGecko is attributed wherever its data is shown.

## Screenshots

| | |
|---|---|
| ![Live hour: forecast, reference, countdown and past hits](docs/screenshots/01-live-chart.png) | ![Analytics with the CoinGecko crowd lamp](docs/screenshots/02-analytics.png) |
| ![CoinGecko derivatives context](docs/screenshots/04-coingecko-context.png) | ![Solana perps costs](docs/screenshots/05-perps.png) |

Market data in the screenshots is live from CoinGecko and Jupiter at capture time. The forecast feed is the devnet demo until the engine is connected.

## How Solana is used

- Every hourly forecast's basic direction is designed to be recorded on Solana, with a 60-second proof deadline (Verified / Late / Pending states).
- Wallet sign-in (Phantom, Solflare, Backpack) by signed message; Early Access paid in SOL, verified on-chain by the server.
- Solana perps: Jupiter Perps BTC market data and a cost calculator; BTC on Solana (cbBTC, Wormhole wBTC) priced through CoinGecko onchain data.

## Built from 1 Dec 2026

The repository was started on 2 Dec 2026. Everything in it, including the CoinGecko market-context layer, was built during the hackathons. The forecasting engine itself is private and pre-existing (see below).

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

Set `COINGECKO_API_KEY` in `.env.local` (see `.env.example`). Without a key the keyless public API is used, which is rate-limited.
