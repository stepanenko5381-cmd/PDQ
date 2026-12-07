// Typed client for the PDQ API. Every value shown on the site comes through here.
export type Dir = "UP" | "DOWN";
export interface PublicForecast {
  forecast_id: string; source: "engine" | "mock"; model_version: string; asset: string; symbol: string; timeframe: string; price_source: string;
  reference_price: number | null; direction: Dir | null; available: boolean; period_start: string; period_end: string; generated_at: string; received_at: string; publication?: "ON_TIME" | "LATE";
  outcome: { status: "PENDING" | "CORRECT" | "INCORRECT" | "FLAT" | "NO_DATA"; close_price: number | null; resolved_at: string | null };
  proof: { status: string; network: string; signature: string | null; account: string | null; published_at: string | null } | null;
  proof_state: "VERIFIED" | "PENDING" | "LATE" | "UNVERIFIED" | "DEMO";
}
export type Slot = PublicForecast | { forecast_id: null; period_start: string; period_end: string; missed: true };
export interface Latest { mode: "engine" | "demo"; forecast: PublicForecast | null; stale: boolean | null; server_time: string; next_forecast_at: string }
export interface Stats {
  window_hours: number | null; expected_slots: number; published: number; published_late?: number; missed: number; resolved: number; correct: number; incorrect: number; flat: number; pending: number;
  direction_accuracy: number | null; verified_on_chain: number; late_on_chain: number; verified_accuracy: number | null; verified_resolved: number;
  filtered_accuracy: number | null; filtered_resolved: number; signal_coverage: number | null; entry_signals: number; balanced_accuracy: number | null;
  publication_coverage: number | null; onchain_coverage: number | null; baseline: { hours: number; trend: number | null; countertrend: number | null }; mode: string;
  coingecko?: { hours: number; with_crowd: Split; against_crowd: Split; balanced: Split; entry_not_crowded: Split };
}
export interface Split { resolved: number; accuracy: number | null }
export type Positioning = "LONGS_CROWDED" | "SHORTS_CROWDED" | "BALANCED";
export interface MarketContext {
  time: string; plan: string; status: "live" | "stale" | "unavailable"; source: string;
  rules: { long_crowded_at_or_above: number; short_crowded_at_or_below: number; min_venues: number };
  spot: { price: number; volume_24h_usd: number | null; updated_at: string | null } | null;
  perps: { venues: number; open_interest_usd: number; volume_24h_usd: number; funding_oi_weighted_pct: number; funding_min_pct: number; funding_max_pct: number; basis_oi_weighted_pct: number | null; index_oi_weighted: number | null; positioning: Positioning;
    top: { market: string; symbol: string; price: number; funding_pct: number; basis_pct: number | null; open_interest_usd: number; volume_24h_usd: number }[] } | null;
  solana: { symbol: string; mint: string; price: number | null; premium_vs_index_pct: number | null }[];
  history?: { hour: string; at: string; funding_pct: number; basis_pct: number | null; oi_usd: number; positioning: Positioning; solana_premium_pct: number | null }[];
  errors: string[];
}
export interface History { stats: Stats; items: Slot[] }
export interface Venue {
  venue: "jupiter" | "phoenix"; market: string; status: "live" | "stale" | "unavailable" | "not_connected"; url: string | null; updated_at: string | null;
  price: number | null; change_24h_pct: number | null; volume_24h_usd: number | null; open_fee_pct: number | null; borrow_long_pct_hour: number | null; borrow_short_pct_hour: number | null;
  long_liquidity_usd: number | null; short_liquidity_usd: number | null; long_utilization_pct: number | null; short_utilization_pct: number | null; max_price_impact_fee_pct: number | null;
}
export interface Perps { time: string; venues: Venue[] }
export interface Price { time: string; reference: { source: string; symbol: string; price: number } | null; solana: { pool: string; price: number; at: string } | null }
export interface Series { reference: { symbol: string; points: [number, number][] }; solana: { pool: string; points: [number, number][]; outliers_hidden?: number; outlier_threshold_pct?: number } }
export interface Me { wallet: string | null; network: string; subscription: { active: boolean; expires_at: string | null } | null }
export interface Premium {
  forecast: PublicForecast & {
    prediction: { direction: Dir; status: string; confidence_pct: number | null; model_agreement: boolean | null; votes_up: number | null; votes_down: number | null };
    ensembles: Record<string, { direction: Dir; confidence_pct: number; votes_up: number; votes_down: number; threshold_min_pct: number | null; threshold_max_pct: number | null; threshold_passed: boolean }> | null;
    models: { id: string; group: string; direction: Dir; confidence_pct: number }[];
    market_analysis: { trend?: { direction?: string; signal_alignment?: string }; chaos?: { score?: number; status?: string; trade_allowed?: boolean }; sanity?: { status?: string; trade_allowed?: boolean }; trust?: { status?: string } } | null;
    filters: Record<string, boolean> | null;
    trade_decision: { action: "ENTRY" | "WAIT" | "SKIP" | "UNAVAILABLE"; bias: string | null; reason_code: string; reason: string; next_review_at: string | null } | null;
    m15_confirmation: { required: boolean; status: string; confirmed: boolean | null } | null;
  } | null;
}
export interface Status { mode: string; network: string; last_entry: { forecast_id: string; direction: Dir | null; published_at: string; proof: string } | null; last_24h: { expected: number; published: number; missed: number }; registry_program: string | null; publisher: string | null; treasury: string | null }
export interface Quote { id: string; reference: string; treasury: string; lamports: number; amount_sol: string; sol_usd: number; usd: number; expires_at: string; access_days: number; solana_pay_url: string }
export interface Payment { signature: string; quote_id: string; lamports: number; verified_at: string }

export class ApiError extends Error { constructor(public status: number, public code: string, msg?: string) { super(msg || code); } }
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, { ...init, headers: { "content-type": "application/json", ...(init?.headers || {}) }, credentials: "same-origin", cache: "no-store" });
  const body = await r.json().catch(() => ({}));
  if (!r.ok && r.status !== 202) throw new ApiError(r.status, body.error ?? "error", body.message);
  return body as T;
}

export const fmt = {
  usd: (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  usd0: (v: number) => Math.round(v).toLocaleString("en-US"),
  hm: (t: string | number) => new Date(t).toISOString().slice(11, 16),
  hms: (t: string | number) => new Date(t).toISOString().slice(11, 19),
  date: (t: string | number) => new Date(t).toISOString().slice(0, 10),
  dt: (t: string | number) => new Date(t).toISOString().slice(0, 16).replace("T", " "),
  signed: (v: number, d = 2) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}`,
  mmss: (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; },
  pct: (v: number | null | undefined, d = 1) => (v == null ? "—" : `${(v * 100).toFixed(d)}%`),
  compact: (v: number) => v.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 }),
  short: (a?: string | null) => (a ? `${a.slice(0, 4)}…${a.slice(-4)}` : ""),
};
