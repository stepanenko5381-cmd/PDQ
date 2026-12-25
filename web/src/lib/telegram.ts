// The first 38 hours of the current engine, before it was connected to the site. Source: the project's public Telegram
// channel, every hour of the period, hits and misses. Each post went out within 45 seconds of the hour (published_at is
// Telegram's own timestamp). Prices match Binance BTCUSDT hourly closes. Directions and the filter verdict only.
import history from "@/data/telegram-history.json";
import type { Direction, ForecastRecord } from "./types";

export const telegramRecords: ForecastRecord[] = history.map(h => {
  const start = Date.parse(h.hour), id = `BTC-H1-${h.hour.slice(0, 13).replace(/-/g, "").replace("T", "-")}00`;
  const up = h.close > h.reference;
  return {
    forecast_id: id, source: "telegram", revisions: [], received_at: h.published_at,
    event: {
      schema_version: "1.0", event_type: "forecast.created", event_id: `telegram-${id}`, forecast_id: id,
      system: { name: "PDQ", version: "telegram", model_bundle_id: "pdq_7_models_v1", environment: "production" },
      timestamps: { generated_at: h.published_at, period_start: h.hour, period_end: new Date(start + 3_600_000).toISOString() },
      market: { asset: "BTC", symbol: "BTCUSDT", timeframe: "1h", price_source: "binance_spot", reference_price: h.reference },
      prediction: { direction: h.direction as Direction, status: "PUBLISHED", confidence_pct: null, model_agreement: null, votes_up: null, votes_down: null },
      filters: { all_filters_passed: h.filter_passed },
    },
    outcome: { status: h.close === h.reference ? "FLAT" : up === (h.direction === "UP") ? "CORRECT" : "INCORRECT", close_price: h.close, resolved_at: new Date(start + 3_600_000).toISOString() },
  };
});
