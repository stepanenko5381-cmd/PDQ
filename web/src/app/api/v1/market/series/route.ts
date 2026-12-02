import { err, json } from "@/lib/http";
import { btcKlines, solanaCandles, solanaSource, SOLANA_POOL } from "@/lib/market";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Minute closes for the chart: reference market (scoring) and BTC on Solana, last `minutes` minutes.
export async function GET(req: Request) {
  const minutes = Math.min(Math.max(Number(new URL(req.url).searchParams.get("minutes") ?? 90), 10), 300);
  const [ref, sol] = await Promise.allSettled([btcKlines("1m", minutes), solanaCandles("minute", minutes)]);
  if (ref.status === "rejected" && sol.status === "rejected") return err(502, "market_data_unavailable");
  const pick = (r: PromiseSettledResult<{ openTime: number; close: number }[]>) => r.status === "fulfilled" ? r.value.map(k => [k.openTime, k.close]) : [];
  return json({ reference: { source: "binance_spot", symbol: "BTCUSDT", points: pick(ref) }, solana: { source: solanaSource(), pool: SOLANA_POOL.name, points: pick(sol) } },
    200, { "Cache-Control": "public, max-age=15" });
}
