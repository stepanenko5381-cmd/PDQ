// Demo forecast source used until the engine pushes real events ("demo_rules_v1").
// It is not PDQ's models: seven simple, deterministic rules on real market data, emitting exactly the engine's
// event JSON (data/forecast.sample.json), so every part of the site runs on the real pipeline. The first engine event
// switches the site to engine data (see feed.ts); nothing here needs to change for that.
//
// No look-ahead: an hour starting at H only sees hourly candles that closed by H, and the CoinGecko reading taken
// before H. The M15 check runs at H+15m on the 15-minute candle that closed then.
import sample from "@/data/forecast.sample.json";
import { positioningOf, snapshotBefore } from "./coingecko";
import { btcKlines, type Kline } from "./market";
import { read, tx } from "./store";
import type { Direction, ForecastEvent, ForecastRecord } from "./types";

const H = 3_600_000, M15 = 15 * 60_000;
export const DEMO_BUNDLE = "demo_rules_v5";

export function forecastId(startMs: number) {
  const d = new Date(startMs).toISOString();
  return `BTC-H1-${d.slice(0, 10).replace(/-/g, "")}-${d.slice(11, 13)}00`;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
const ret = (a: number, b: number) => b / a - 1;
const dirOf = (s: number): Direction => (s >= 0 ? "UP" : "DOWN");
const conf = (s: number) => +(50 + Math.min(1, Math.abs(s)) * 12).toFixed(2); // 50–62%, like the engine's range

function rsi(closes: number[], n = 14) {
  let g = 0, l = 0;
  for (let i = closes.length - n; i < closes.length; i++) { const d = closes[i] - closes[i - 1]; if (d > 0) g += d; else l -= d; }
  return l === 0 ? 100 : 100 - 100 / (1 + g / l);
}

/** The seven rule signals, each in [-1, 1] (positive = UP). `c` = hourly candles closed before the forecast hour. */
function signals(c: Kline[], startMs: number) {
  const last = c.at(-1)!, closes = c.map(k => k.close);
  const absRets = c.slice(-24).map(k => Math.abs(ret(k.open, k.close)));
  const atr = Math.max(mean(absRets), 1e-4); // typical hourly move
  const r1 = ret(last.open, last.close);
  const r3 = ret(c.at(-3)!.open, last.close), r6 = ret(c.at(-6)!.open, last.close), r24 = ret(c.at(-24)!.open, last.close);
  const sma24 = mean(closes.slice(-24));
  const pos = last.high > last.low ? (last.close - last.low) / (last.high - last.low) : 0.5;
  const snap = snapshotBefore(new Date(startMs).toISOString());
  const crowd = snap ? positioningOf(snap.funding_pct) : null;
  const t = Math.tanh;
  const wide = [
    { id: "wide_spot_candle", s: -t(r1 / atr) },                     // last hour reverses
    { id: "wide_perp_candle", s: -t(r3 / (atr * 1.7)) },             // last 3 hours revert
    { id: "wide_perp_no_green", s: (0.5 - pos) * 1.6 },              // close near the candle's high leans down
    { id: "wide_no_color", s: -t(ret(sma24, last.close) / (atr * 3)) }, // stretch from the 24h average reverts
  ];
  const nn = [
    { id: "SPOT_T50_100", s: t(r24 / (atr * 5)) },                   // 24h momentum continues
    { id: "PERP24_X006", s: (50 - rsi(closes)) / 50 },               // RSI(14) extremes revert
    { id: "NG24_A065", s: crowd === "LONGS_CROWDED" ? -0.5 : crowd === "SHORTS_CROWDED" ? 0.5 : t(r6 / (atr * 2.5)) * 0.6 }, // fade a crowded side (CoinGecko funding), else 6h momentum
  ];
  const atr6 = mean(c.slice(-6).map(k => Math.abs(ret(k.open, k.close)))), atr72 = Math.max(mean(c.slice(-72).map(k => Math.abs(ret(k.open, k.close)))), 1e-4);
  return { wide, nn, r6, r24, atr, chaos: Math.max(0, Math.min(100, 100 * (atr6 / atr72 - 0.5))), crowd };
}

function buildEvent(startMs: number, c: Kline[], reference: number | null): ForecastEvent | null {
  if (c.length < 72) return null;
  const { wide, nn, r6, r24, atr, chaos } = signals(c, startMs);
  const ev = structuredClone(sample) as unknown as ForecastEvent;
  const id = forecastId(startMs);
  const sW = mean(wide.map(m => m.s)), sN = mean(nn.map(m => m.s)), sAll = (sW + sN) / 2;
  const dir = dirOf(sAll);
  const models = [...wide.map(m => ({ ...m, group: "WIDE" })), ...nn.map(m => ({ ...m, group: "NN" }))]
    .map(m => ({ id: m.id, group: m.group, direction: dirOf(m.s), confidence_pct: conf(m.s) }));
  const up = models.filter(m => m.direction === "UP").length;

  ev.event_id = `${id}-CREATE`; ev.forecast_id = id;
  ev.system = { ...ev.system, environment: "mock", model_bundle_id: DEMO_BUNDLE };
  ev.timestamps = { generated_at: new Date(startMs + 4000).toISOString(), period_start: new Date(startMs).toISOString(), period_end: new Date(startMs + H).toISOString() };
  ev.market.reference_price = reference;
  ev.models = models;
  ev.prediction = { direction: dir, status: "BASE_OK", confidence_pct: conf(sAll * 1.8), votes_up: up, votes_down: 7 - up, model_agreement: up === 7 || up === 0 };

  const ens = (k: "wide" | "nn", s: number, scale: number, min: number, max: number | null) => {
    // A group average of independent rules is damped, so ensemble confidence scales it back up (four averaged rules ×1.5, three ×2.4) before the 50–62% map.
    const g = models.filter(m => m.group === k.toUpperCase()), gu = g.filter(m => m.direction === "UP").length, cp = conf(s * scale);
    return { direction: dirOf(s), confidence_pct: cp, votes_up: gu, votes_down: g.length - gu, threshold_min_pct: min, threshold_max_pct: max,
      threshold_passed: dirOf(s) === dir && cp >= min && (max == null || cp < max) };
  };
  const w = ens("wide", sW, 1.5, 52.5, 60), n = ens("nn", sN, 2.4, 53.1, null);
  ev.ensembles = { wide: w, nn: n };

  const trend = dirOf(r24), counter = trend !== dir;
  const chaosOk = chaos < 70, extreme = Math.abs(r6) > atr * Math.sqrt(6) * 4;
  const split = sW * sN < 0; // the two groups lean opposite ways
  const trust = up >= 6 || up <= 1 ? "HIGH" : up >= 5 || up <= 2 || !split ? "MODERATE" : "LOW";
  ev.market_analysis = {
    trend: { direction: trend, signal_alignment: counter ? "COUNTERTREND" : "TREND" },
    chaos: { score: +chaos.toFixed(2), status: chaos < 40 ? "GOOD" : chaos < 70 ? "ELEVATED" : "HIGH", trade_allowed: chaosOk },
    trust: { status: trust, trade_allowed: trust !== "LOW" },
    sanity: { status: extreme ? "EXTREME_MOVE" : `OK_${dirOf(r6)}_DRIFT`, trade_allowed: !extreme },
    drift: { direction: dirOf(r6) },
  };
  ev.filters = { ensemble_agreement: w.direction === n.direction, wide_threshold_passed: w.threshold_passed, nn_threshold_passed: n.threshold_passed,
    chaos_passed: chaosOk, sanity_passed: !extreme, countertrend_detected: counter, m15_required: false };

  const bull = dir === "UP" ? "bullish" : "bearish", tr = trend === "UP" ? "bullish" : "bearish";
  let action: "ENTRY" | "WAIT" | "SKIP", code: string, reason: string;
  if (!w.threshold_passed && !n.threshold_passed) { action = "SKIP"; code = "THRESHOLD_NOT_MET"; reason = "Neither ensemble is inside its entry zone on the forecast's side."; }
  else if (w.direction !== n.direction && !(w.threshold_passed && n.threshold_passed) && Math.abs(sAll) < 0.12) { action = "SKIP"; code = "ENSEMBLE_CONFLICT"; reason = "The ensembles point in opposite directions and the combined signal is weak."; }
  else if (!chaosOk || extreme || trust === "LOW") { action = "SKIP"; code = "MARKET_FILTER"; reason = "Market filters block entry: volatility, an extreme move or low model agreement."; }
  else if (counter) { action = "WAIT"; code = "COUNTERTREND_M15_REQUIRED"; reason = `The forecast is ${bull}, but the 24h trend is ${tr}. Wait for M15 confirmation.`; }
  else { action = "ENTRY"; code = "ALL_FILTERS_PASSED"; reason = "The signal passes the configured entry filters."; }
  ev.filters.m15_required = action === "WAIT";
  ev.trade_decision = { action, bias: dir === "UP" ? "LONG" : "SHORT", entry_allowed: action === "ENTRY", reason_code: code, reason,
    next_review_at: action === "WAIT" ? new Date(startMs + M15).toISOString() : null };
  ev.m15_confirmation = { required: action === "WAIT", status: action === "WAIT" ? "PENDING" : "NOT_REQUIRED", checked_at: null, price_at_m15: null, price_change_pct: null, confirmed: null };
  return ev;
}

/** Ensure demo slots exist for the last `hours` hours, and run due M15 checks. No-op while the engine is live. */
export async function ensureMock(hours = 72) {
  const now = Date.now();
  // Once the engine has published anything, the demo stops for good: an engine gap is shown as a missed hour, never filled.
  const engineSeen = read(db => Object.values(db.forecasts).some(r => r.source === "engine"));
  if (engineSeen) return;
  const cur = Math.floor(now / H) * H, first = cur - (hours - 1) * H;

  // Rebuild only what is missing or was made by an older demo generator.
  const todo = read(db => { const ids: number[] = []; for (let t = first; t <= cur; t += H) { const r = db.forecasts[forecastId(t)]; if (!r || (r.source === "mock" && r.event.system.model_bundle_id !== DEMO_BUNDLE)) ids.push(t); } return ids; });
  const m15due = read(db => Object.values(db.forecasts).filter(r => r.source === "mock" && r.event.m15_confirmation?.status === "PENDING" && now >= Date.parse(r.event.timestamps.period_start) + M15).map(r => r.forecast_id));
  if (!todo.length && !m15due.length) return;

  let h1: Kline[] = [], m15: Kline[] = [];
  try { [h1, m15] = await Promise.all([btcKlines("1h", Math.min(1000, hours + 100)), btcKlines("15m", Math.min(1000, hours * 4 + 8))]); } catch { return; }
  const openAt = new Map(h1.map(k => [k.openTime, k.open]));
  const m15At = new Map(m15.map(k => [k.openTime, k]));

  tx(db => {
    // Drop demo records from older generators outside the window (they would otherwise linger in the history).
    for (const [id, r] of Object.entries(db.forecasts)) if (r.source === "mock" && r.event.system.model_bundle_id !== DEMO_BUNDLE && Date.parse(r.event.timestamps.period_start) < first) delete db.forecasts[id];
    for (const t of todo) {
      const ev = buildEvent(t, h1.filter(k => k.closeTime < t), openAt.get(t) ?? null);
      if (!ev) continue;
      const id = forecastId(t);
      const prev = db.forecasts[id];
      db.forecasts[id] = { forecast_id: id, event: ev, revisions: [`${id}-CREATE`], received_at: new Date(t + 5000).toISOString(), source: "mock",
        // Keep a known close, but re-score it against the new direction (the previous generator may have called the other side).
        outcome: prev?.source === "mock" && prev.outcome?.close_price != null && prev.event.market.reference_price === ev.market.reference_price && ev.market.reference_price != null
          ? { ...prev.outcome, status: prev.outcome.close_price === ev.market.reference_price ? "FLAT" : (prev.outcome.close_price > ev.market.reference_price) === (ev.prediction.direction === "UP") ? "CORRECT" : "INCORRECT" }
          : undefined,
        proof: { status: "DEMO", network: "devnet", signature: null, account: null, published_at: null } } as ForecastRecord;
    }
    // M15: the 15-minute candle of the hour's first quarter must close in the forecast's direction from the reference price.
    for (const r of Object.values(db.forecasts)) {
      const m = r.event.m15_confirmation, start = Date.parse(r.event.timestamps.period_start);
      if (r.source !== "mock" || m?.status !== "PENDING" || now < start + M15) continue;
      const k = m15At.get(start), ref = r.event.market.reference_price;
      if (!k || k.closeTime > now || ref == null) continue;
      const chg = (k.close / ref - 1) * 100, ok = r.event.prediction.direction === "UP" ? chg > 0 : chg < 0;
      r.event.m15_confirmation = { required: true, status: ok ? "CONFIRMED" : "NOT_CONFIRMED", checked_at: new Date(start + M15).toISOString(), price_at_m15: k.close, price_change_pct: +chg.toFixed(4), confirmed: ok };
      if (!r.revisions.includes(`${r.forecast_id}-M15`)) r.revisions.push(`${r.forecast_id}-M15`);
    }
  });
}
