// Shared mockup data + helpers. Prices are real BTC candles from Solana (Orca cbBTC/USDC via GeckoTerminal), captured 02.12.2026.
// Forecast directions, model scores and filters are illustrative (demo), labeled as such in the UI.
(function () {
  const H = 3600e3;
  const KL = window.SOLBTC;                   // [openTime, o, h, l, c] 1h — BTC on Solana (cbBTC/USDC, Orca)
  const cur = KL[KL.length - 1];
  const NOW = cur[0] + 7 * 60e3 + 12e3;       // mockup clock frozen at 09:07:12 UTC
  const price = cur[4];
  const closed = KL.slice(0, -1);

  function rng(seed) { let s = (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ (seed >>> 13)) >>> 0; s = Math.imul(s ^ (s >>> 16), 0x7feb352d) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }

  // Demo history: directions are seeded, outcomes come from the real closes.
  const history = closed.slice(-24).reverse().map(k => {
    const r = rng(k[0] / H)();
    const dir = r < 0.5 ? "UP" : "DOWN";
    const moved = k[4] - k[1];
    const correct = moved === 0 ? null : (moved > 0) === (dir === "UP");
    return { start: k[0], dir, ref: k[1], close: k[4], correct, proof: "Demo" };
  });
  const resolved = history.filter(h => h.correct !== null);
  const nCorrect = resolved.filter(h => h.correct).length;

  const fmt = {
    usd: v => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    usd0: v => v.toLocaleString("en-US", { maximumFractionDigits: 0 }),
    hm: t => new Date(t).toISOString().slice(11, 16),
    date: t => new Date(t).toISOString().slice(0, 10),
    pct: (v, d = 1) => `${v.toFixed(d)}%`,
    signed: (v, d = 2) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(d)}`,
  };

  const forecast = {
    id: "BTC-H1-" + fmt.date(cur[0]).replace(/-/g, "") + "-" + fmt.hm(cur[0]).replace(":", ""),
    start: cur[0], end: cur[0] + H, direction: "UP", ref: cur[1], price,
    generated: cur[0] + 4e3, nextIn: cur[0] + H - NOW,
  };

  const premium = {
    ensembles: [
      { name: "WIDE ensemble", dir: "UP", score: 57.8, min: 52.5, max: 59.0, passed: true, votes: "4 / 4" },
      { name: "NN ensemble", dir: "UP", score: 59.4, min: 53.1, max: null, passed: true, votes: "3 / 3" },
    ],
    models: [
      ["wide_spot_candle", "WIDE", 57.1], ["wide_perp_candle", "WIDE", 58.4], ["wide_perp_no_green", "WIDE", 56.9],
      ["wide_no_color", "WIDE", 58.8], ["SPOT_T50_100", "NN", 56.1], ["PERP24_X006", "NN", 61.3], ["NG24_A065", "NN", 60.8],
    ].map(([id, group, score]) => ({ id, group, dir: "UP", score })),
    filters: [
      ["Model agreement", "7 of 7 up", true], ["WIDE threshold", "57.8 in 52.5–59.0", true], ["NN threshold", "59.4 ≥ 53.1", true],
      ["Market chaos", "19.56 · good", true], ["Signal sanity", "OK, down drift", true], ["Trend", "Down · countertrend", false],
    ],
    decision: { action: "WAIT 15M", reason: "The forecast is up while the hourly trend is down. Entry needs M15 confirmation.", review: cur[0] + 15 * 60e3 },
  };

  // Price chart on TradingView Lightweight Charts. Data: BTC traded on Solana (cbBTC/USDC, Orca) via GeckoTerminal.
  function theme(el) {
    const cs = getComputedStyle(el), v = n => cs.getPropertyValue(n).trim();
    return { v, layout: { background: { type: "solid", color: "transparent" }, textColor: v("--muted"), fontFamily: cs.getPropertyValue("--mono").trim() || "monospace", fontSize: 11, attributionLogo: true },
      grid: { vertLines: { visible: false }, horzLines: { color: v("--grid") } },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.12, bottom: 0.12 } },
      timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, tickMarkFormatter: t => new Date(t * 1000).toISOString().slice(11, 16) },
      localization: { priceFormatter: p => p.toLocaleString("en-US", { maximumFractionDigits: 0 }), timeFormatter: t => new Date(t * 1000).toISOString().slice(0, 16).replace("T", " ") + " UTC" },
      crosshair: { vertLine: { color: v("--edge2"), labelBackgroundColor: v("--ink2") }, horzLine: { color: v("--edge2"), labelBackgroundColor: v("--ink2") } } };
  }
  function chart(el, opts = {}) {
    const n = opts.hours ?? 24, t = theme(el), v = t.v;
    const src = KL.slice(-n - 1);
    const c = LightweightCharts.createChart(el, { ...t, autoSize: true, handleScroll: false, handleScale: false });
    const s = c.addSeries(LightweightCharts.CandlestickSeries, {
      upColor: v("--up"), downColor: v("--down"), borderVisible: false, wickUpColor: v("--up"), wickDownColor: v("--down"),
      priceFormat: { type: "price", precision: 0, minMove: 1 } });
    s.setData(src.map(k => ({ time: k[0] / 1000, open: k[1], high: k[2], low: k[3], close: k[4] })));
    s.createPriceLine({ price: forecast.ref, color: v("--ink2"), lineWidth: 1, lineStyle: LightweightCharts.LineStyle.Dashed, axisLabelVisible: true, title: "reference" });
    const hmap = new Map(history.map(r => [r.start, r]));
    const marks = src.slice(0, -1).filter(k => hmap.has(k[0])).map(k => { const r = hmap.get(k[0]);
      return { time: k[0] / 1000, position: r.dir === "UP" ? "belowBar" : "aboveBar", shape: r.dir === "UP" ? "arrowUp" : "arrowDown", size: 0.4, color: v("--muted") }; });
    marks.push({ time: cur[0] / 1000, position: "belowBar", shape: "arrowUp", color: v("--acc-data") || v("--ink"), size: 1 });
    LightweightCharts.createSeriesMarkers(s, marks);
    c.timeScale().fitContent();
    return c;
  }
  function lineChart(el, series, opts = {}) {
    const t = theme(el), v = t.v;
    const c = LightweightCharts.createChart(el, { ...t, autoSize: true, handleScroll: false, handleScale: false, ...opts.chart });
    series.forEach(sr => { const s = c.addSeries(LightweightCharts.LineSeries, { color: v(sr.color), lineWidth: sr.width ?? 2, lineStyle: sr.dashed ? 2 : 0, priceLineVisible: false, lastValueVisible: sr.label ?? true, title: sr.title ?? "", priceFormat: sr.format ?? { type: "price", precision: 1, minMove: 0.5 } });
      s.setData(sr.data); if (sr.zero) s.createPriceLine({ price: 0, color: v("--edge2"), lineWidth: 1, lineStyle: 0, axisLabelVisible: false }); });
    c.timeScale().fitContent(); return c;
  }

  window.PDQ = { NOW, forecast, premium, history, stats: { total: history.length, resolved: resolved.length, correct: nCorrect, acc: nCorrect / resolved.length }, fmt, chart, lineChart, H, sol: 72.39 };
})();
// One linear icon set: 16px, stroke 1.5, currentColor.
window.icon = function (name) {
  const p = {
    lock: '<rect x="3.5" y="7" width="9" height="6.5" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/>',
    check: '<path d="M3.5 8.5l3 3 6-7"/>',
    x: '<path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/>',
    ext: '<path d="M9 3.5h3.5V7M12.5 3.5L7 9M11 9.5v3H3.5V5h3"/>',
    up: '<path d="M8 12.5v-9M4.5 7L8 3.5 11.5 7"/>',
    down: '<path d="M8 3.5v9M4.5 9L8 12.5 11.5 9"/>',
    clock: '<circle cx="8" cy="8" r="5.5"/><path d="M8 5v3l2 1.5"/>',
    chev: '<path d="M6 4l4 4-4 4"/>',
    wallet: '<rect x="2.5" y="4.5" width="11" height="8" rx="1.5"/><path d="M10.5 8.5h3M4.5 4.5l6-2v2"/>',
    minus: '<path d="M4 8h8"/>',
  }[name];
  return `<svg class="ic" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
};
