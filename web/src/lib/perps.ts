// Live BTC perpetual market data on Solana.
// Jupiter Perps: public perps-api.jup.ag (market stats + pool info for the BTC custody).
// Phoenix: no adapter yet, reported as not connected. Nothing is ever filled in when a source fails.
const JUP = "https://perps-api.jup.ag/v1";
const BTC_MINT = "3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh"; // Jupiter Perps BTC custody (Wormhole wBTC)
export const JUPITER_BTC_URL = "https://jup.ag/perps/long/BTC-BTC";

export interface VenueQuote {
  venue: "jupiter" | "phoenix";
  market: string;
  status: "live" | "stale" | "unavailable" | "not_connected";
  url: string | null;
  updated_at: string | null;
  price: number | null;
  change_24h_pct: number | null;
  volume_24h_usd: number | null;
  open_fee_pct: number | null;
  borrow_long_pct_hour: number | null;
  borrow_short_pct_hour: number | null;
  long_liquidity_usd: number | null;
  short_liquidity_usd: number | null;
  long_utilization_pct: number | null;
  short_utilization_pct: number | null;
  max_price_impact_fee_pct: number | null;
  error?: string;
}

let last: { at: number; q: VenueQuote } | null = null;
const n = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? x : null; };

async function getJson(url: string) {
  const r = await fetch(url, { cache: "no-store", headers: { accept: "application/json" }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`${r.status}`);
  return r.json() as Promise<Record<string, string>>;
}

export async function jupiterBtc(): Promise<VenueQuote> {
  if (last && Date.now() - last.at < 15_000) return last.q;
  const base: VenueQuote = { venue: "jupiter", market: "BTC-PERP", status: "unavailable", url: JUPITER_BTC_URL, updated_at: null, price: null, change_24h_pct: null, volume_24h_usd: null, open_fee_pct: null,
    borrow_long_pct_hour: null, borrow_short_pct_hour: null, long_liquidity_usd: null, short_liquidity_usd: null, long_utilization_pct: null, short_utilization_pct: null, max_price_impact_fee_pct: null };
  try {
    const [s, p] = await Promise.all([getJson(`${JUP}/market-stats?mint=${BTC_MINT}`), getJson(`${JUP}/pool-info?mint=${BTC_MINT}`)]);
    const q: VenueQuote = { ...base, status: n(s.price) ? "live" : "unavailable", updated_at: new Date().toISOString(),
      price: n(s.price), change_24h_pct: n(s.priceChange24H), volume_24h_usd: n(s.volume), open_fee_pct: n(p.openFeePercent),
      borrow_long_pct_hour: n(p.longBorrowRatePercent), borrow_short_pct_hour: n(p.shortBorrowRatePercent),
      long_liquidity_usd: n(p.longAvailableLiquidity), short_liquidity_usd: n(p.shortAvailableLiquidity),
      long_utilization_pct: n(p.longUtilizationPercent), short_utilization_pct: n(p.shortUtilizationPercent), max_price_impact_fee_pct: n(p.maxPriceImpactFeePercent) };
    last = { at: Date.now(), q };
    return q;
  } catch (e) {
    // Serve the last good quote for up to 5 minutes, clearly marked stale; otherwise unavailable.
    if (last && Date.now() - last.at < 300_000) return { ...last.q, status: "stale" };
    return { ...base, error: e instanceof Error ? e.message : "fetch failed" };
  }
}

export function phoenixBtc(): VenueQuote {
  return { venue: "phoenix", market: "BTC-PERP", status: "not_connected", url: null, updated_at: null, price: null, change_24h_pct: null, volume_24h_usd: null, open_fee_pct: null,
    borrow_long_pct_hour: null, borrow_short_pct_hour: null, long_liquidity_usd: null, short_liquidity_usd: null, long_utilization_pct: null, short_utilization_pct: null, max_price_impact_fee_pct: null };
}
