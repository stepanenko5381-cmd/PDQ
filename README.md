# PDQ — AI forecast feed for Solana perpetual markets

Live: https://pdq.world

Built for two Solana hackathons (Dec 2026):
- Solana **Perps and Prediction Markets**.
- CoinGecko x Superteam **Long Tail**, Trading & Financial Markets track: the CoinGecko market-context layer below.

## Track record: the current engine, every hour

The record starts on **18 Dec 2026, 18:00 UTC**, with the current engine. Live numbers: [archive](https://pdq.world/#archive) · [JSON](https://pdq.world/api/v1/forecasts/history?window=all&limit=500).

Snapshot on 25 Dec 2026, 18:00 UTC:

| | Correct / scored | Direction accuracy |
|---|---|---|
| **Every hour** | 88 / 168 | **52.4%** |
| Up calls | 54 / 91 | 59.3% |
| Down calls | 34 / 77 | 44.2% |
| First 38 hours, from Telegram | 24 / 38 | 63.2% |
| Since 20 Dec 08:00, straight to the site | 64 / 130 | 49.2% |
| Confirmed by the first 15 minutes | 56 / 80 | 70.0% |
| Follow the first 15 minutes, no model | 112 / 168 | 66.7% |

All 168 closed hours in this period were published on time; none were missed.

The first 38 hours were published in our Telegram channel, each within 45 seconds of the hour, before the engine was connected to the site. All of them are included, hits and misses ([data](web/src/data/telegram-history.json)).

How an hour is scored: the forecast must reach the site within 2 minutes of the hour. It is correct when the Binance BTCUSDT hourly close lands on the called side of the opening price. Flat closes are excluded, and misses stay in the archive.

Honest limits:
- **The sample is small.** 168 hours cannot yet tell this result apart from chance. The figure will move.
- **Earlier results are not included.** Forecasts and Polymarket bets made before 18 Dec 2026, 18:00 UTC came from the previous engine and do not count here. Its exports stay in [`web/public/data`](web/public/data).
- **No hour has an on-chain proof yet.** The Solana forecast registry is not live, so every proof shows as pending.
- **The signal filter changed once.** It was replaced on 22 Dec 2026, 20:00 UTC. Each hour is scored with the filter in force at the time, never recalculated for past hours ([verdicts](web/src/data/filter-verdicts.json)).
- **Accuracy is not profit.** It measures direction only, before prices, fees and slippage.
- **Outputs are public, model internals are not.** The feed has no model confidences, features or parameters.

Recompute from the public API (the last 500 hours):

```bash
curl -s "https://pdq.world/api/v1/forecasts/history?limit=500" | python3 -c "import json,sys; r=[i['outcome']['status'] for i in json.load(sys.stdin)['items'] if i.get('publication')=='ON_TIME']; c,m=r.count('CORRECT'),r.count('INCORRECT'); print(c,'/',c+m,round(100*c/(c+m),1),'%')"
```

The start date is set by `PDQ_STATS_SINCE` (default in `web/src/lib/config.ts`).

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
3. **Live chart and ticker** (`/#chart`): live metrics, the top venues by OI, BTC-on-Solana premium, and 7 days of hourly funding.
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
