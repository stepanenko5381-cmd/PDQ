// Mock forecast source used until the engine pushes real events.
// Every mock record is tagged source="mock" and system.environment="mock" so the UI can label it.
import sample from "../../../docs/samples/forecast.created.json";
import { btcKlines } from "./market";
import { read, tx } from "./store";
import type { Direction, ForecastEvent, ForecastRecord } from "./types";

const H = 3_600_000;

function rng(seed: number) {
  let s = (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ (seed >>> 13)) >>> 0;
  s = Math.imul(s ^ (s >>> 16), 0x7feb352d) >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

export function forecastId(startMs: number) {
  const d = new Date(startMs).toISOString(); // 2026-12-02T09:00:00.000Z
  return `BTC-H1-${d.slice(0, 10).replace(/-/g, "")}-${d.slice(11, 13)}00`;
}

function buildEvent(startMs: number, referencePrice: number | null): ForecastEvent {
  const r = rng(startMs / H);
  const dir: Direction = r() < 0.5 ? "UP" : "DOWN";
  const ev = structuredClone(sample) as unknown as ForecastEvent;
  const id = forecastId(startMs);
  const conf = () => +(52 + r() * 10).toFixed(2);
  ev.event_id = `${id}-CREATE`;
  ev.forecast_id = id;
  ev.system.environment = "mock";
  ev.timestamps = {
    generated_at: new Date(startMs + 4000).toISOString(),
    period_start: new Date(startMs).toISOString(),
    period_end: new Date(startMs + H).toISOString(),
  };
  ev.market.reference_price = referencePrice;
  ev.models = (ev.models ?? []).map(m => ({ ...m, direction: r() < 0.85 ? dir : (dir === "UP" ? "DOWN" : "UP"), confidence_pct: conf() }));
  const up = ev.models.filter(m => m.direction === "UP").length;
  ev.prediction = { ...ev.prediction, direction: dir, confidence_pct: conf(), votes_up: up, votes_down: 7 - up, model_agreement: up === 7 || up === 0 };
  for (const k of Object.keys(ev.ensembles ?? {})) {
    const group = ev.models.filter(m => m.group === k.toUpperCase());
    const gu = group.filter(m => m.direction === "UP").length;
    ev.ensembles![k] = { ...ev.ensembles![k], direction: dir, confidence_pct: conf(), votes_up: gu, votes_down: group.length - gu };
  }
  const action = (["ENTRY", "WAIT", "SKIP"] as const)[Math.floor(r() * 3)];
  ev.trade_decision = {
    action, bias: dir === "UP" ? "LONG" : "SHORT", entry_allowed: action === "ENTRY",
    reason_code: action === "ENTRY" ? "ALL_FILTERS_PASSED" : action === "WAIT" ? "COUNTERTREND_M15_REQUIRED" : "THRESHOLD_NOT_MET",
    reason: action === "ENTRY" ? "The signal passes the configured entry filters."
      : action === "WAIT" ? "The signal requires M15 confirmation." : "The signal does not meet the configured entry conditions.",
    next_review_at: action === "WAIT" ? new Date(startMs + 15 * 60_000).toISOString() : null,
  };
  ev.m15_confirmation = { required: action === "WAIT", status: action === "WAIT" ? "PENDING" : "NOT_REQUIRED", checked_at: null, price_at_m15: null, price_change_pct: null, confirmed: null };
  return ev;
}

/** Ensure mock slots exist for the last `hours` hours including the current one. No-op when not in mock mode. */
export async function ensureMock(hours = 72) {
  const now = Date.now();
  // The demo feed only runs while the engine is silent: one real event in the last 2 hours turns it off.
  const engineLive = read(db => Object.values(db.forecasts).some(r => r.source === "engine" && now - Date.parse(r.received_at) < 2 * H));
  if (engineLive) return;
  const cur = Math.floor(now / H) * H;
  let klines: Awaited<ReturnType<typeof btcKlines>> = [];
  try { klines = await btcKlines("1h", Math.min(hours + 1, 1000)); } catch { /* reference stays null */ }
  const openAt = new Map(klines.map(k => [k.openTime, k.open]));
  tx(db => {
    for (let t = cur - (hours - 1) * H; t <= cur; t += H) {
      const id = forecastId(t);
      if (db.forecasts[id]) continue;
      const rec: ForecastRecord = {
        forecast_id: id, event: buildEvent(t, openAt.get(t) ?? null), revisions: [`${id}-CREATE`],
        received_at: new Date(t + 5000).toISOString(), source: "mock",
        proof: { status: "DEMO", network: "devnet", signature: null, account: null, published_at: null },
      };
      db.forecasts[id] = rec;
    }
  });
}
