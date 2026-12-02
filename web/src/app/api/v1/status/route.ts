import { config } from "@/lib/config";
import { latest, mode, prepare, stats } from "@/lib/feed";
import { json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public status of the log, shown in the footer.
export async function GET() {
  await prepare();
  const r = latest(), s = stats(24);
  return json({
    mode: mode(),
    network: config.network,
    last_entry: r ? { forecast_id: r.forecast_id, direction: r.event.prediction.direction, published_at: r.event.timestamps.generated_at, proof: r.proof?.status ?? "AWAITING_CONFIRMATION" } : null,
    last_24h: { expected: s.expected_slots, published: s.published, missed: s.missed },
    registry_program: process.env.PDQ_REGISTRY_PROGRAM ?? null,
    publisher: process.env.PDQ_PUBLISHER_ADDRESS ?? null,
    treasury: config.treasury || null,
  }, 200, { "Cache-Control": "public, max-age=15" });
}
