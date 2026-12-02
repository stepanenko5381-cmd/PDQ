# PDQ site mockups (02.12.2026)

Three directions on the master spec section order, under the design-system rules (one accent, neutral scale, 400/500 weights, no caps/emoji/glow, 4 px rhythm, functional charts).

| File | Direction | Palette | Fonts |
|---|---|---|---|
| `a-terminal.html` | Trading-terminal dashboard: text left, live forecast panel right | P8 Indigo & amber | Geist + Geist Mono |
| `b-ledger.html` | Light editorial ledger: forecast as a statement + proof receipt, sections in a labelled gutter | PM white + blue | IBM Plex Sans + Mono |
| `c-hour.html` | Built around the current hour: timeline 00 → M15 → 60, pipeline models → filters → decision, hour grid | P5 Graphite & raspberry | Instrument Sans + JetBrains Mono |

- Charts: TradingView Lightweight Charts (Apache-2.0, `lwc.js` v5.0.8) — attribution logo kept as the licence asks.
- Price data: BTC traded on Solana — Orca cbBTC/USDC pool, hourly OHLCV from GeckoTerminal, captured 02.12.2026 (`data.js`).
- Forecast directions, model scores, filters and venue numbers are illustrative and labelled as demo/sample in the UI.
- `dist/` — self-contained copies (scripts inlined). `node shoot.js <file>` — screenshots 1440 and 390.
