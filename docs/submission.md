# Hackathon submission draft — Perps and Prediction Markets (Solana)

Deadline: Tuesday 8 December 2026, 4:00 pm ET (23:00 Kyiv). Edits are allowed until then.
Required: at least one link (GitHub, live demo or video). Say what was built during the hackathon.

## Project name
PDQ — every hour, logged

## One-liner
One AI heading for Bitcoin every hour, recorded on Solana before the hour closes and scored in public — with the full model breakdown for subscribers and real execution costs on Solana perps.

## Description
Traders are sold AI signals they cannot check: nobody can prove a forecast existed before the outcome, and wrong calls quietly disappear. PDQ fixes the trust problem the way a ship's log does.

Every hour PDQ's engine (seven models in two ensembles, with market filters) sets a heading for Bitcoin: will the hour close above or below the mark. The heading is published within seconds of :00, logged on Solana, and scored against the close — right, wrong or missed, nothing is removed.

- Free for everyone: the heading, the mark, a live chart, and the full public log with hit rate and coverage.
- Early Access ($10 in SOL, 30 days): the bridge — seven model gauges with their threshold zones, filter lamps, and an entry order (ENTRY / WAIT / SKIP) with a 15-minute confirmation.
- For traders: a step-by-step guide and a cost calculator that shows how far BTC must move to cover fees on Solana perps (Phoenix, Jupiter).
- For the Solana community: an open forecast feed any app, bot or AI agent can read, and a registry anyone can verify.

## Track record (the main difference)
PDQ's engine has months of history, and real money behind it. The site's live log only started on 7 Dec.
- **Engine hourly log:** 15 Sep → 8 Dec 2026, 2,011 hours. Every hour: 50.6%. Filtered signals: 56.5% (354/627). Filtered + M15 confirmation: 74.3% (240/323).
- **Real money:** Polymarket account @pred-iq (wallet 0x75b159e760f6fcc9ff00f96449160736e1fad32e). Since 4 Aug: 656 bets on BTC hourly Up/Down, 57.8% won, +$285 net of fees. Entries confirmed at :15: 66.3%, +$441.
- **Cross-check:** 307 of 309 bets since 15 Sep match the engine log's side for that hour. The bets are on-chain on Polygon.
- **Open data:** both datasets are in the repo (`web/public/data/`), along with a script that recomputes every number. December is weak, and it stays in the numbers.
- **Where the signals come from:** models, not a chat channel. One public account, no seeded wallets.

## Why Solana
Verification (an immutable hourly record), distribution (an open, composable feed), market integration (Solana-native perps next to every heading), and fees low enough to log every hour forever. Wallet = account: sign-in by signed message, payment in SOL verified on-chain.

## Built during the hackathon (update before submitting)
Existing before the hackathon (private, not judged): the PDQ forecasting engine.

Built during the hackathon:
- [x] Web app (Next.js): compass, watch strip, live chart (TradingView Lightweight Charts), bridge, trade guide, public log, community section, roadmap, FAQ, policies, dark and light themes
- [x] Engine ingest API with HMAC auth, idempotent events, immutable direction, M15 updates
- [x] Public API: latest heading, history with missed hours, status, market data (reference + BTC on Solana)
- [x] Wallet sign-in (Phantom, Solflare, Backpack) verified server-side; account page
- [x] Early Access checkout: SOL quote, devnet transfer with one-time reference, on-chain verification, credited once
- [ ] On-chain forecast registry (Anchor program, one PDA per hour) and publisher
- [ ] Live Phoenix / Jupiter market adapters
- [ ] Demo video

## Links
- GitHub: https://github.com/stepanenko5381-cmd/PDQ
- Live demo: https://pdq.world (backup: https://pdq-production.up.railway.app)
- Video: (2–3 min)

## Team
2 people. (Names / handles as registered.)
