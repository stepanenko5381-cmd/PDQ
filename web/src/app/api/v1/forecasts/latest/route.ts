import { config } from "@/lib/config";
import { toPublic } from "@/lib/dto";
import { json } from "@/lib/http";
import { ensureMock } from "@/lib/mock";
import { read } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (config.mockMode) await ensureMock();
  const latest = read(db => Object.values(db.forecasts).sort((a, b) => b.forecast_id.localeCompare(a.forecast_id))[0]);
  const now = Date.now();
  const nextAt = Math.floor(now / 3_600_000) * 3_600_000 + 3_600_000;
  if (!latest) return json({ forecast: null, server_time: new Date(now).toISOString(), next_forecast_at: new Date(nextAt).toISOString() });
  const stale = Date.parse(latest.event.timestamps.period_end) <= now;
  return json({ forecast: toPublic(latest), stale, server_time: new Date(now).toISOString(), next_forecast_at: new Date(nextAt).toISOString() },
    200, { "Cache-Control": "public, max-age=5" });
}
