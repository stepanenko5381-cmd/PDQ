import { config } from "@/lib/config";
import { mode } from "@/lib/feed";
import { json, noStore } from "@/lib/http";
import { read } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public health of the engine feed: whether the endpoint can verify events, and what it saw last.
// Contains ids, times and reasons only: no request body, header, secret or address.
export async function GET() {
  const { log, engine, lastEngine, fields } = read(db => {
    const eng = Object.values(db.forecasts).filter(r => r.source === "engine");
    const now = eng.filter(r => r.event.timestamps.period_start >= config.statsSince && r.event.prediction.direction);
    const has = (f: (e: (typeof now)[number]["event"]) => unknown) => now.filter(r => f(r.event) != null).length;
    const fields = { forecasts: now.length, ensembles: has(e => e.ensembles?.wide && e.ensembles?.nn), ensemble_confidence: has(e => e.ensembles?.wide?.confidence_pct), threshold_flags: has(e => e.ensembles?.wide?.threshold_passed), models: has(e => e.models?.length || null), filters: has(e => e.filters && Object.keys(e.filters).length ? 1 : null), trade_decision: has(e => e.trade_decision?.action), m15_confirmed: has(e => e.m15_confirmation?.confirmed),
      filter_flags: now.reduce<Record<string, number>>((n, r) => { for (const [k, v] of Object.entries(r.event.filters ?? {})) n[k.slice(0, 40)] = (n[k.slice(0, 40)] ?? 0) + +(v === true); return n; }, {}) };
    return { fields, log: db.ingest ?? null, engine: eng.length, lastEngine: eng.map(r => r.received_at).sort().at(-1) ?? null };
  });
  return json({
    endpoint: "/api/v1/ingest/events",
    secret_configured: (config.ingestSecret ?? "").length >= 32,
    mode: mode(),
    engine_forecasts: engine,
    last_engine_forecast_at: lastEngine,
    // How many current-engine forecasts carried each optional block (counts only; filter_flags = how often each flag was true).
    fields,
    counts: log ? { accepted: log.accepted, duplicates: log.duplicates, tests: log.tests ?? 0, rejected: log.rejected, since: log.since } : null,
    last_accepted: log?.last_accepted ?? null,
    last_rejected: log?.last_rejected ?? null,
    recent: log?.recent ?? [],
    server_time: new Date().toISOString(),
  }, 200, noStore);
}
