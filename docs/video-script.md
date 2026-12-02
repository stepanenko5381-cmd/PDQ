# Demo video script (3 minutes)

One take of the live site, https://pdq.world, screen recording with voice-over in English.
Before recording: dark theme, browser at 1440 px wide, wallet extension installed (Phantom), a fresh hour so the countdown has time left.

Do not show any keys, the Railway dashboard, or `.env` files on screen.

---

## 0:00–0:20 · The problem (Hero)
**Screen:** pdq.world, top of the page. Big UP/DOWN, reference price, time left.

> Traders are sold AI signals they can't check. Nobody can prove a forecast existed before the result, and wrong calls quietly disappear.
> PDQ publishes one Bitcoin forecast every hour: will the hour close above or below this reference price. It is published at the top of the hour and scored in public.

## 0:20–0:45 · Proof and history
**Screen:** scroll to "Publicly Verified Forecast History", point at the Solana Proof column, then to Performance.

> Each forecast has a proof state: Verified means it was recorded on Solana within 60 seconds of the hour. Late, pending and missed hours stay visible. Nothing is removed.
> Performance shows raw, verified and filtered accuracy next to simple baselines, and missed hours stay in the denominator. Right now the site runs a devnet demo feed, and it says so.

## 0:45–1:30 · CoinGecko derivatives context (the new feature)
**Screen:** click "Context" in the header. Hover the four cards, then the venue table, then "How it is computed".

> This is what we built for the CoinGecko track. Every five minutes PDQ reads all unexpired Bitcoin perpetuals from the CoinGecko derivatives API, more than 30 venues, and weights funding and basis by open interest.
> From that we classify positioning: longs crowded, shorts crowded, or balanced, and compare it with this hour's forecast. Is the crowd on the same side as the model, or against it?
> Below, CoinGecko onchain prices for cbBTC and wBTC on Solana against the perp index: what it costs to hold BTC on Solana versus the wider market.

## 1:30–1:55 · The logic uses it
**Screen:** scroll to Analytics, click "Preview a sample forecast". Point at the "Crowd · CoinGecko" lamp. Then Performance, the "By derivatives positioning" bars.

> The positioning feeds the analytics panel as a filter lamp next to model agreement, chaos and trend.
> And it feeds the stats: accuracy is split by whether the crowd was with the forecast, against it, or balanced. Each hour uses only the CoinGecko reading taken before it started, so there is no look-ahead.

## 1:55–2:30 · Solana perps
**Screen:** scroll to Perps. Change the position size to 50k, switch long/short.

> Next to every forecast: live Jupiter Perps data for BTC: price, open fee, borrow rates, liquidity and utilization. The calculator shows how far Bitcoin must move just to cover costs for your size. No made-up numbers: if a source is down, the field says so.

## 2:30–2:50 · Wallet and payment on Solana
**Screen:** click "Connect wallet", sign the message, open the account page.

> Your wallet is your account: sign in with a signed message, no passwords. Early Access is paid in SOL and verified on-chain by the server.

## 2:50–3:00 · Close
**Screen:** back to the top of the page.

> PDQ: every hour, logged, every result visible. Built on Solana, with CoinGecko data driving the derivatives context. Code is open on GitHub.

---

Upload to YouTube (Unlisted) or Loom with link access for anyone, then send the link: it goes into both submissions.
