import { toPublic } from "@/lib/dto";
import { latest, mode, prepare } from "@/lib/feed";
import { json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  await prepare();
  const r = latest();
  const now = Date.now(), H = 3_600_000;
  const next = Math.floor(now / H) * H + H;
  return json({
    mode: mode(),
    forecast: r ? toPublic(r) : null,
    stale: r ? Date.parse(r.event.timestamps.period_end) <= now : null,
    server_time: new Date(now).toISOString(),
    next_forecast_at: new Date(next).toISOString(),
  }, 200, { "Cache-Control": "public, max-age=5" });
}
