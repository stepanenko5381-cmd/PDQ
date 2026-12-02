import { json } from "@/lib/http";
import { longBaselines } from "@/lib/history";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Long-run hourly baselines for BTC direction from CoinGecko history (since 2018).
export async function GET() {
  return json(longBaselines(), 200, { "Cache-Control": "public, max-age=600" });
}
