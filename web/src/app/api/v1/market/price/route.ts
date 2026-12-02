import { json } from "@/lib/http";
import { referencePrice, solanaCandles, solanaSource, SOLANA_POOL } from "@/lib/market";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Two prices: the reference market the forecast is scored on, and BTC traded on Solana.
export async function GET() {
  const [ref, sol] = await Promise.allSettled([referencePrice(), solanaCandles("minute", 2)]);
  return json({
    time: new Date().toISOString(),
    reference: ref.status === "fulfilled" ? { source: "binance_spot", symbol: "BTCUSDT", price: ref.value } : null,
    solana: sol.status === "fulfilled" && sol.value.length ? { source: solanaSource(), pool: SOLANA_POOL.name, price: sol.value.at(-1)!.close, at: new Date(sol.value.at(-1)!.openTime).toISOString() } : null,
  }, 200, { "Cache-Control": "public, max-age=5" });
}
