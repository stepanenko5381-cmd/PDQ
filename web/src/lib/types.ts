// Mirrors the engine's ingest JSON (docs/samples/forecast.created.json).
export type Direction = "UP" | "DOWN";

export interface ForecastEvent {
  schema_version: string;
  event_type: "forecast.created" | "forecast.m15_updated" | "forecast.unavailable";
  event_id: string;
  forecast_id: string;
  system: { name: string; version: string; model_bundle_id: string; environment: string };
  timestamps: { generated_at: string; period_start: string; period_end: string };
  market: { asset: string; symbol: string; timeframe: string; price_source: string; reference_price: number | null };
  prediction: {
    direction: Direction | null;
    status: string;
    confidence_pct: number | null;
    model_agreement: boolean | null;
    votes_up: number | null;
    votes_down: number | null;
  };
  ensembles?: Record<string, {
    direction: Direction; confidence_pct: number; votes_up: number; votes_down: number;
    threshold_min_pct: number | null; threshold_max_pct: number | null; threshold_passed: boolean;
  }>;
  models?: { id: string; group: string; direction: Direction; confidence_pct: number }[];
  market_analysis?: Record<string, Record<string, unknown>>;
  filters?: Record<string, boolean>;
  trade_decision?: {
    action: "ENTRY" | "WAIT" | "SKIP" | "UNAVAILABLE"; bias: string | null; entry_allowed: boolean;
    reason_code: string; reason: string; next_review_at: string | null;
  };
  m15_confirmation?: {
    required: boolean; status: string; checked_at: string | null; price_at_m15: number | null;
    price_change_pct: number | null; confirmed: boolean | null;
  };
  price_forecast?: Record<string, unknown>;
}

/** Stored forecast slot: latest merged event + bookkeeping. */
export interface ForecastRecord {
  forecast_id: string;
  event: ForecastEvent;            // full (private) payload, latest revision
  revisions: string[];             // event_ids applied, for idempotency
  received_at: string;
  source: "engine" | "mock" | "telegram"; // telegram = published before the engine was connected (lib/telegram.ts)
  outcome?: Outcome;
  proof?: Proof;
}

export interface Outcome {
  status: "PENDING" | "CORRECT" | "INCORRECT" | "FLAT" | "NO_DATA";
  close_price: number | null;
  resolved_at: string | null;
}

export interface Proof {
  status: "ON_CHAIN_VERIFIED" | "AWAITING_CONFIRMATION" | "LATE" | "UNAVAILABLE" | "DEMO";
  network: string;
  signature: string | null;
  account: string | null;
  published_at: string | null;
}
