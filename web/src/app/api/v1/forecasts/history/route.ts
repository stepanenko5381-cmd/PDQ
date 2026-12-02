import { prepare, slots, stats } from "@/lib/feed";
import { json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  await prepare();
  const q = new URL(req.url).searchParams;
  const limit = Math.min(Math.max(Number(q.get("limit") ?? 72), 1), 500);
  // window: 24 | 72 | 168 | 720 hours, or "all"
  const w = q.get("window"), win = w === "all" ? null : [24, 72, 168, 720].includes(Number(w)) ? Number(w) : 72;
  return json({ stats: stats(win), items: slots(limit) }, 200, { "Cache-Control": "public, max-age=15" });
}
