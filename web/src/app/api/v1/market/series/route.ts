import { err, json } from "@/lib/http";
import { btcKlines, solanaCandles, solanaSource, SOLANA_POOL } from "@/lib/market";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Minute closes for the chart: reference market (scoring) and BTC on Solana, last `minutes` minutes.
export async function GET(req: Request) {
  const minutes = Math.min(Math.max(Number(new URL(req.url).searchParams.get("minutes") ?? 90), 10), 300);
  const [ref, sol] = await Promise.allSettled([btcKlines("1m", minutes), solanaCandles("minute", minutes)]);
  if (ref.status === "rejected" && sol.status === "rejected") return err(502, "market_data_unavailable");
  const pick = (r: PromiseSettledResult<{ openTime: number; close: number }[]>) => r.status === "fulfilled" ? r.value.map(k => [k.openTime, k.close] as [number, number]) : [];
  const refPts = pick(ref), refAt = new Map(refPts);
  // A thin pool can print single trades far from the market. Minutes more than 0.5% away from Binance in the same minute are not drawn.
  const OUT = 0.005; let hidden = 0;
  const solPts = pick(sol).filter(([t, p]) => { const r = refAt.get(t); const keep = r == null || Math.abs(p / r - 1) <= OUT; if (!keep) hidden++; return keep; });
  return json({ reference: { source: "binance_spot", symbol: "BTCUSDT", points: refPts }, solana: { source: solanaSource(), pool: SOLANA_POOL.name, points: solPts, outliers_hidden: hidden, outlier_threshold_pct: OUT * 100 } },
    200, { "Cache-Control": "public, max-age=15" });
}
