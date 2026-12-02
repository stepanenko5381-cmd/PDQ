import { context, keyInfo, RULES, snapshots } from "@/lib/coingecko";
import { json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// CoinGecko market context: BTC perpetual funding, basis and open interest across venues, spot, and BTC on Solana.
// ?history=hours adds the stored hourly readings (max 720).
export async function GET(req: Request) {
  const h = Math.min(720, Math.max(0, Number(new URL(req.url).searchParams.get("history") ?? 0) || 0));
  const [c, key] = await Promise.all([context(), keyInfo()]);
  return json({ ...c, key, rules: RULES, source: "CoinGecko API", history: h ? snapshots(h) : undefined }, 200, { "Cache-Control": "public, max-age=30" });
}
