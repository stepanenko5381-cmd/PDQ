import { toPublic } from "@/lib/dto";
import { latest, mode, prepare, stats } from "@/lib/feed";
import { json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Compact live state for the site: this hour's forecast and all-time stats. */
export async function GET() {
  await prepare();
  const r = latest(), now = Date.now();
  return json({ mode: mode(), latest: r ? toPublic(r) : null, stale: r ? Date.parse(r.event.timestamps.period_end) <= now : null, stats: stats(null), updated: now, offline: false },
    200, { "Cache-Control": "public, max-age=10" });
}
