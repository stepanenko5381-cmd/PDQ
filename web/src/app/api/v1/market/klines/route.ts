import { json, err } from "@/lib/http";
import { btcKlines } from "@/lib/market";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const INTERVALS = new Set(["1m", "5m", "15m", "1h", "4h"]);

export async function GET(req: Request) {
  const u = new URL(req.url);
  const interval = u.searchParams.get("interval") ?? "1h";
  const limit = Math.min(Math.max(Number(u.searchParams.get("limit") ?? 168), 1), 1000);
  if (!INTERVALS.has(interval)) return err(400, "bad_interval");
  try {
    return json({ source: "binance_spot", symbol: "BTCUSDT", interval, klines: await btcKlines(interval, limit) }, 200, { "Cache-Control": "public, max-age=10" });
  } catch (e) { return err(502, "market_data_unavailable", String(e)); }
}
