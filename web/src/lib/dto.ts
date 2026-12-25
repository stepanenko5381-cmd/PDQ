// Explicit allowlists. Public DTO must never include premium fields.
import { proofState, publishedOnTime } from "./proof";
import { NEW_FILTER_SINCE } from "./channel";
import { entrySignal, filterPassed, m15 } from "./signal";
import type { ForecastRecord } from "./types";

export function toPublic(r: ForecastRecord) {
  const e = r.event, c = m15(r), closed = Date.parse(e.timestamps.period_end) <= Date.now();
  return {
    forecast_id: r.forecast_id,
    source: r.source,                       // "engine", or "telegram" for hours published there before the engine was connected
    model_version: e.system.model_bundle_id,
    asset: e.market.asset,
    symbol: e.market.symbol,
    timeframe: e.market.timeframe,
    price_source: e.market.price_source,
    reference_price: e.market.reference_price,
    direction: e.prediction.direction,
    available: e.event_type !== "forecast.unavailable" && e.prediction.direction !== null,
    period_start: e.timestamps.period_start,
    period_end: e.timestamps.period_end,
    generated_at: e.timestamps.generated_at,
    received_at: r.received_at,
    publication: publishedOnTime(r) ? "ON_TIME" : "LATE", // LATE = arrived over 2 min into the hour; not scored
    outcome: r.outcome ?? { status: "PENDING", close_price: null, resolved_at: null },
    m15_check: c.state,                   // public: anyone can recompute it from Binance 15-minute candles
    filter_passed: closed ? filterPassed(r) : null, // the running hour's filter is part of Early Access
    proof: r.proof ?? null,
    proof_state: r.source === "telegram" ? "TELEGRAM" : proofState(r), // TELEGRAM | VERIFIED | PENDING | LATE | UNVERIFIED | DEMO
  };
}

export function toPremium(r: ForecastRecord) {
  const e = r.event, c = m15(r), f = filterPassed(r), s = entrySignal(r);
  const action = f === null ? null : !f || s === false ? "SKIP" : s ? "ENTRY" : "WAIT";
  return {
    ...toPublic(r),
    filter_passed: f,
    prediction: e.prediction,
    ensembles: e.ensembles ?? null,
    models: e.models ?? [],
    market_analysis: e.market_analysis ?? null,
    // The flags sent with the forecast belong to the first filter; since the change only the new verdict counts.
    filters: Date.parse(e.timestamps.period_start) < NEW_FILTER_SINCE ? e.filters ?? null : f === null ? null : { signal_filter: f },
    trade_decision: e.trade_decision?.action && e.trade_decision.action !== "WAIT" ? e.trade_decision : action ? { ...e.trade_decision, action } : e.trade_decision ?? null,
    m15_confirmation: e.m15_confirmation?.checked_at ? e.m15_confirmation : {
      required: true, status: c.state, checked_at: c.price == null ? null : new Date(Date.parse(e.timestamps.period_start) + 900_000).toISOString(),
      price_at_m15: c.price, price_change_pct: c.price && c.open ? +((c.price / c.open - 1) * 100).toFixed(4) : null,
      confirmed: c.state === "CONFIRMED" ? true : c.state === "NOT_CONFIRMED" || c.state === "FLAT" ? false : null,
    },
  };
}
