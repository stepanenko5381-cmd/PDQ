// Resolve outcomes from Binance spot BTCUSDT 1h closes.
// ASSUMPTION (confirm with engine): UP is correct when close(period) > reference_price; equal = FLAT.
import { btcKlines } from "./market";
import { tx, read } from "./store";

export async function resolvePending() {
  const now = Date.now();
  const pending = read(db => Object.values(db.forecasts).filter(r =>
    (!r.outcome || r.outcome.status === "PENDING") && Date.parse(r.event.timestamps.period_end) <= now));
  if (!pending.length) return;
  let kl: Awaited<ReturnType<typeof btcKlines>>;
  try { kl = await btcKlines("1h", 1000); } catch { return; }
  const closeAt = new Map(kl.map(k => [k.openTime, k.close]));
  tx(db => {
    for (const p of pending) {
      const r = db.forecasts[p.forecast_id];
      const start = Date.parse(r.event.timestamps.period_start);
      const close = closeAt.get(start);
      const ref = r.event.market.reference_price;
      const dir = r.event.prediction.direction;
      if (close === undefined) continue; // not available yet; retry later
      if (ref == null || dir == null) { r.outcome = { status: "NO_DATA", close_price: close, resolved_at: new Date().toISOString() }; continue; }
      const status = close === ref ? "FLAT" : (close > ref) === (dir === "UP") ? "CORRECT" : "INCORRECT";
      r.outcome = { status, close_price: close, resolved_at: new Date().toISOString() };
    }
  });
}
