import { config } from "@/lib/config";
import { toPublic } from "@/lib/dto";
import { json } from "@/lib/http";
import { ensureMock } from "@/lib/mock";
import { resolvePending } from "@/lib/outcome";
import { read } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (config.mockMode) await ensureMock();
  await resolvePending();
  const u = new URL(req.url);
  const limit = Math.min(Math.max(Number(u.searchParams.get("limit") ?? 48), 1), 500);
  const all = read(db => Object.values(db.forecasts)).sort((a, b) => b.forecast_id.localeCompare(a.forecast_id));
  const items = all.slice(0, limit).map(toPublic);

  const resolved = all.filter(r => r.outcome && ["CORRECT", "INCORRECT"].includes(r.outcome.status));
  const correct = resolved.filter(r => r.outcome!.status === "CORRECT").length;
  const stats = {
    total: all.length,
    resolved: resolved.length,
    correct,
    incorrect: resolved.length - correct,
    flat: all.filter(r => r.outcome?.status === "FLAT").length,
    unavailable: all.filter(r => r.event.prediction.direction === null).length,
    pending: all.filter(r => !r.outcome || r.outcome.status === "PENDING").length,
    direction_accuracy: resolved.length ? +(correct / resolved.length).toFixed(4) : null,
    includes_mock: all.some(r => r.source === "mock"),
  };
  return json({ stats, items }, 200, { "Cache-Control": "public, max-age=15" });
}
