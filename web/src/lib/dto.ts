// Explicit allowlists. Public DTO must never include premium fields.
import { proofState, publishedOnTime } from "./proof";
import type { ForecastRecord } from "./types";

export function toPublic(r: ForecastRecord) {
  const e = r.event;
  return {
    forecast_id: r.forecast_id,
    source: r.source,                       // "mock" until the engine is connected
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
    proof: r.proof ?? null,
    proof_state: proofState(r),           // VERIFIED | PENDING | LATE | UNVERIFIED | DEMO
  };
}

export function toPremium(r: ForecastRecord) {
  const e = r.event;
  return {
    ...toPublic(r),
    prediction: e.prediction,
    ensembles: e.ensembles ?? null,
    models: e.models ?? [],
    market_analysis: e.market_analysis ?? null,
    filters: e.filters ?? null,
    trade_decision: e.trade_decision ?? null,
    m15_confirmation: e.m15_confirmation ?? null,
  };
}
