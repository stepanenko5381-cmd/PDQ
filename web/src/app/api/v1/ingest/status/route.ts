import { config } from "@/lib/config";
import { mode } from "@/lib/feed";
import { json, noStore } from "@/lib/http";
import { read } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public health of the engine feed: whether the endpoint can verify events, and what it saw last.
// Contains ids, times and reasons only: no request body, header, secret or address.
export async function GET() {
  const { log, engine, lastEngine } = read(db => {
    const eng = Object.values(db.forecasts).filter(r => r.source === "engine");
    return { log: db.ingest ?? null, engine: eng.length, lastEngine: eng.map(r => r.received_at).sort().at(-1) ?? null };
  });
  return json({
    endpoint: "/api/v1/ingest/events",
    secret_configured: (config.ingestSecret ?? "").length >= 32,
    mode: mode(),
    engine_forecasts: engine,
    last_engine_forecast_at: lastEngine,
    counts: log ? { accepted: log.accepted, duplicates: log.duplicates, tests: log.tests ?? 0, rejected: log.rejected, since: log.since } : null,
    last_accepted: log?.last_accepted ?? null,
    last_rejected: log?.last_rejected ?? null,
    recent: log?.recent ?? [],
    server_time: new Date().toISOString(),
  }, 200, noStore);
}
