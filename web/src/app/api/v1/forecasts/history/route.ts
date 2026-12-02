import { prepare, slots, stats } from "@/lib/feed";
import { json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  await prepare();
  const limit = Math.min(Math.max(Number(new URL(req.url).searchParams.get("limit") ?? 72), 1), 500);
  return json({ stats: stats(72), items: slots(limit) }, 200, { "Cache-Control": "public, max-age=15" });
}
