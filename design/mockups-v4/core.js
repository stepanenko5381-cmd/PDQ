// PDQ mockups v2 — shared data and live simulation.
// Prices: real BTC traded on Solana (Orca cbBTC/USDC, GeckoTerminal), captured 02.12.2026 ~10:10 UTC.
// After load the price keeps moving with a small random walk so the page behaves live. Forecasts, model
// scores and filters are illustrative and labelled as demo in the UI.
(function () {
  const HOUR = 3600e3, MIN = 60e3;
  const H1 = window.H1, M1 = window.M1;
  const cur = H1[H1.length - 1];
  const t0 = Date.now();
  const clockStart = M1[M1.length - 1][0] + MIN;          // 10:10:00 UTC
  const now = () => clockStart + (Date.now() - t0);

  function rng(seed) { let s = (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ (seed >>> 13)) >>> 0; s = Math.imul(s ^ (s >>> 16), 0x7feb352d) >>> 0;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }

  const history = H1.slice(0, -1).map(k => {
    const dir = rng(k[0] / HOUR)() < 0.5 ? "UP" : "DOWN";
    return { start: k[0], dir, ref: k[1], close: k[4], correct: (k[4] > k[1]) === (dir === "UP"), conf: +(52 + rng(k[0])() * 9).toFixed(1) };
  }).reverse(); // newest first
  const last24 = history.slice(0, 24), correct24 = last24.filter(h => h.correct).length;
  const all = history, correctAll = all.filter(h => h.correct).length;

  const forecast = { id: "BTC-H1-20261202-1000", start: cur[0], end: cur[0] + HOUR, dir: "UP", ref: cur[1], generated: cur[0] + 4e3 };

  const premium = {
    confidence: 58.5,
    ensembles: [{ name: "WIDE", score: 57.8, min: 52.5, max: 59.0, votes: [4, 0] }, { name: "NN", score: 59.4, min: 53.1, max: null, votes: [3, 0] }],
    models: [["wide_spot_candle", "WIDE", 57.1], ["wide_perp_candle", "WIDE", 58.4], ["wide_perp_no_green", "WIDE", 56.9], ["wide_no_color", "WIDE", 58.8],
      ["SPOT_T50_100", "NN", 56.1], ["PERP24_X006", "NN", 61.3], ["NG24_A065", "NN", 60.8]].map(([id, group, score]) => ({ id, group, score, dir: "UP" })),
    filters: [["Model agreement", "7 of 7 up", "ok"], ["WIDE threshold", "57.8 within 52.5–59.0", "ok"], ["NN threshold", "59.4 above 53.1", "ok"],
      ["Market chaos", "19.6, calm", "ok"], ["Signal sanity", "Normal, slight down drift", "ok"], ["Hourly trend", "Down, signal is countertrend", "warn"]],
    decision: { action: "WAIT", label: "Wait for M15", reason: "The forecast is up while the hourly trend is down. Entry needs confirmation at 10:15.", at: cur[0] + 15 * MIN },
  };

  // live price: minute closes of the current window, then a random walk each second
  const series = M1.map(k => ({ t: k[0], p: k[4] }));
  let price = series[series.length - 1].p, drift = 0;
  const subs = [];
  const walk = rng(42);
  setInterval(() => {
    drift = drift * 0.92 + (walk() - 0.47) * 6;
    price = +(price + drift).toFixed(2);
    const t = now();
    if (t - series[series.length - 1].t >= 5e3) series.push({ t, p: price }); else series[series.length - 1].p = price;
    subs.forEach(f => f(price, t));
  }, 1000);

  const fmt = {
    usd: v => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    usd0: v => Math.round(v).toLocaleString("en-US"),
    hm: t => new Date(t).toISOString().slice(11, 16),
    hms: t => new Date(t).toISOString().slice(11, 19),
    signed: (v, d = 2) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}`,
    pct: (v, d = 1) => `${v.toFixed(d)}%`,
    mmss: ms => { const s = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(s / 60), s % 60].map(n => String(n).padStart(2, "0")); },
  };

  // TradingView Lightweight Charts helpers, themed from CSS variables of the host element.
  // Every style is a function of the theme, so retheme() can repaint all charts when the theme switches.
  const themed = [];
  const reader = el => { const cs = getComputedStyle(el); return n => cs.getPropertyValue(n).trim(); };
  function on(el, fn) { themed.push({ el, fn }); fn(reader(el)); }
  function retheme() { themed.forEach(t => t.fn(reader(t.el))); }
  function base(el, extra = {}) {
    const c = LightweightCharts.createChart(el, {
      autoSize: true, handleScroll: false, handleScale: false,
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.18, bottom: 0.12 } },
      timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 2, tickMarkFormatter: t => new Date(t * 1000).toISOString().slice(11, 16) },
      localization: { priceFormatter: p => p.toLocaleString("en-US", { maximumFractionDigits: 0 }), timeFormatter: t => new Date(t * 1000).toISOString().slice(11, 19) + " UTC" },
      ...extra,
    });
    on(el, v => c.applyOptions({
      layout: { background: { type: "solid", color: "transparent" }, textColor: v("--muted"), fontFamily: v("--mono") || "monospace", fontSize: 11, attributionLogo: true, ...(extra.layout || {}) },
      grid: { vertLines: { visible: false }, horzLines: { color: v("--grid"), ...((extra.grid || {}).horzLines || {}) } },
      crosshair: { vertLine: { color: v("--edge2"), labelBackgroundColor: v("--ink2") }, horzLine: { color: v("--edge2"), labelBackgroundColor: v("--ink2") }, ...(extra.crosshair || {}) },
    }));
    return c;
  }

  function liveChart(el, opt = {}) {
    const c = base(el, opt.chart || {});
    const s = c.addSeries(LightweightCharts.AreaSeries, { lineWidth: opt.width ?? 2, bottomColor: "rgba(0,0,0,0)", priceLineVisible: false, lastValueVisible: true, crosshairMarkerRadius: 4 });
    const from = opt.from ?? forecast.start - 30 * MIN;
    const pts = () => series.filter(x => x.t >= from).map(x => ({ time: Math.floor(x.t / 1000), value: x.p }));
    s.setData(pts());
    const pl = s.createPriceLine({ price: forecast.ref, lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: opt.targetTitle ?? "to beat" });
    const mk = opt.marker !== false ? LightweightCharts.createSeriesMarkers(s, []) : null;
    on(el, v => { s.applyOptions({ lineColor: v(opt.color || "--series"), topColor: v(opt.fill || "--series-fill") }); pl.applyOptions({ color: v("--target") });
      if (mk) mk.setMarkers([{ time: Math.floor(forecast.start / 1000), position: "belowBar", shape: "arrowUp", color: v("--acc-data"), text: opt.markerText ?? "" }]); });
    c.timeScale().fitContent();
    subs.push(() => { const p = pts(); s.update(p[p.length - 1]); });
    return c;
  }

  function candleChart(el, opt = {}) {
    const c = base(el, opt.chart || {});
    const s = c.addSeries(LightweightCharts.CandlestickSeries, { borderVisible: false });
    const data = H1.slice(-(opt.hours ?? 48)).map(k => ({ time: k[0] / 1000, open: k[1], high: k[2], low: k[3], close: k[4] }));
    s.setData(data);
    const pl = s.createPriceLine({ price: forecast.ref, lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: "to beat" });
    const mk = LightweightCharts.createSeriesMarkers(s, []);
    const hm = new Map(history.map(h => [h.start, h]));
    on(el, v => { s.applyOptions({ upColor: v("--up"), downColor: v("--down"), wickUpColor: v("--up"), wickDownColor: v("--down") }); pl.applyOptions({ color: v("--target") });
      mk.setMarkers([...data.slice(0, -1).map(d => hm.get(d.time * 1000)).filter(Boolean).map(h => ({ time: h.start / 1000, position: h.dir === "UP" ? "belowBar" : "aboveBar",
        shape: h.dir === "UP" ? "arrowUp" : "arrowDown", size: 0.6, color: h.correct ? v("--ink2") : v("--muted") })),
        { time: forecast.start / 1000, position: "belowBar", shape: "arrowUp", color: v("--acc-data"), size: 1.4 }]); });
    c.timeScale().fitContent();
    subs.push(p => { const b = data[data.length - 1]; b.close = p; b.high = Math.max(b.high, p); b.low = Math.min(b.low, p); s.update(b); });
    return c;
  }

  function lineChart(el, lines, extra = {}) {
    const c = base(el, extra);
    lines.forEach(l => { const s = c.addSeries(LightweightCharts.LineSeries, { lineWidth: l.width ?? 2, lineStyle: l.dashed ? 2 : 0, priceLineVisible: false,
      lastValueVisible: l.label ?? false, crosshairMarkerVisible: l.label ?? false, priceFormat: l.format ?? { type: "price", precision: 1, minMove: 0.5 } });
      s.setData(l.data); const z = l.zero ? s.createPriceLine({ price: 0, lineWidth: 1, lineStyle: 0, axisLabelVisible: false }) : null;
      on(el, v => { s.applyOptions({ color: v(l.color) }); if (z) z.applyOptions({ color: v("--edge2") }); }); });
    c.timeScale().fitContent(); return c;
  }

  // number that rolls to its new value
  function roll(el, value, f = fmt.usd) {
    const from = +el.dataset.v || value, start = performance.now(), d = 450;
    el.dataset.v = value;
    const step = n => { const k = Math.min(1, (n - start) / d), e = 1 - (1 - k) ** 3; el.textContent = f(from + (value - from) * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  const icons = {
    up: '<path d="M8 12.5v-9M4.5 7L8 3.5 11.5 7"/>', down: '<path d="M8 3.5v9M4.5 9L8 12.5 11.5 9"/>',
    lock: '<rect x="3.5" y="7" width="9" height="6.5" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/>',
    check: '<path d="M3.5 8.5l3 3 6-7"/>', x: '<path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/>', ext: '<path d="M9 3.5h3.5V7M12.5 3.5L7 9M11 9.5v3H3.5V5h3"/>',
    chev: '<path d="M6 4l4 4-4 4"/>', wallet: '<rect x="2.5" y="4.5" width="11" height="8" rx="1.5"/><path d="M10.5 8.5h3M4.5 4.5l6-2v2"/>',
    minus: '<path d="M4 8h8"/>', clock: '<circle cx="8" cy="8" r="5.5"/><path d="M8 5v3l2 1.5"/>', shield: '<path d="M8 2.5l4.5 1.5v4c0 3-2 4.8-4.5 5.5C5.5 12.8 3.5 11 3.5 8V4z"/><path d="M6 8l1.5 1.5L10.5 6.5"/>',
    bolt: '<path d="M9 2.5L4 9h4l-1 4.5L12 7H8z"/>', link: '<path d="M7 9a2.5 2.5 0 0 0 3.5 0l2-2A2.5 2.5 0 0 0 9 3.5l-.5.5M9 7a2.5 2.5 0 0 0-3.5 0l-2 2A2.5 2.5 0 0 0 7 12.5l.5-.5"/>',
    layers: '<path d="M8 2.5l5.5 3L8 8.5 2.5 5.5z"/><path d="M2.5 8.5L8 11.5l5.5-3"/>', feed: '<path d="M3.5 3.5a9 9 0 0 1 9 9M3.5 7a5.5 5.5 0 0 1 5.5 5.5"/><circle cx="4" cy="12" r="1"/>',
  };
  window.icon = (n, s = 16) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[n]}</svg>`;
  document.addEventListener("DOMContentLoaded", () => document.querySelectorAll("[data-i]").forEach(e => e.outerHTML = icon(e.dataset.i, +e.dataset.s || 16)));

  window.PDQ = { HOUR, MIN, now, forecast, premium, history, stats: { n24: last24.length, c24: correct24, n: all.length, c: correctAll }, fmt, liveChart, candleChart, lineChart, retheme, roll,
    onTick: f => subs.push(f), price: () => price, sol: 72.39, faq: [
      ["What is PDQ?", "An AI research project developing Bitcoin forecasting for perpetual futures. Today it publishes one hourly direction forecast and model analytics."],
      ["What exactly is recorded on Solana?", "The public direction, its hour and the publication time. Premium analytics, model internals and trading results are not part of that record."],
      ["What does Early Access include?", "Thirty days of model scores, ensembles, thresholds, market filters and the entry decision with its 15-minute check."],
      ["Why do some hours say wait or skip?", "A model can call a direction without meeting the entry conditions. Some signals need confirmation at :15, others are filtered out."],
      ["How do I pay?", "Connect a Solana wallet and approve one SOL payment equal to $10 at the quoted rate. Access lasts 30 days, no automatic renewal."],
      ["Does PDQ trade for me?", "No. PDQ provides information. Trading decisions and execution stay with you on external venues."],
      ["Is PDQ Pro included?", "No automatic upgrade is promised. PDQ Pro is a separate tier still in research."],
      ["Are forecasts guaranteed?", "No. Forecasts are probabilistic and can be wrong. Past results do not guarantee future results."]] };
})();
