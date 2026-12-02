// BTC liquidity on Solana from CoinGecko onchain data: the largest cbBTC and wBTC pools, and what entering
// a position actually cost in the main cbBTC/USDC pool, measured from its recent trades.
import { onchainGet, SOLANA_BTC } from "./coingecko";
import { SOLANA_POOL } from "./market";

interface PoolRow { attributes: Record<string, unknown> & { name: string; address: string; reserve_in_usd: string; volume_usd: Record<string, string>; transactions: Record<string, { buys: number; sells: number }> }; relationships: { dex: { data: { id: string } } } }
interface TradeRow { attributes: { block_timestamp: string; kind: "buy" | "sell"; from_token_address: string; to_token_address: string; from_token_amount: string; to_token_amount: string; price_from_in_usd: string; price_to_in_usd: string; volume_in_usd: string; is_anomalous?: boolean } }

export interface Pool { name: string; address: string; dex: string; token: string; liquidity_usd: number; volume_24h_usd: number; trades_24h: number }
export interface SizeBucket { label: string; min_usd: number; max_usd: number | null; trades: number; median_cost_bps: number | null; p90_cost_bps: number | null }
export interface SolanaLiquidity {
  time: string; source: string; status: "live" | "unavailable";
  pools: Pool[]; total_liquidity_usd: number | null;
  execution: { pool: string; address: string; trades: number; from: string | null; to: string | null; buckets: SizeBucket[] } | null;
  errors: string[];
}

const n = (v: unknown) => { const x = typeof v === "string" ? parseFloat(v) : Number(v); return Number.isFinite(x) ? x : 0; };
const q = (xs: number[], p: number) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return +s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))].toFixed(1); };
const BUCKETS: [string, number, number | null][] = [["< $1k", 0, 1_000], ["$1k–10k", 1_000, 10_000], ["$10k–50k", 10_000, 50_000], ["≥ $50k", 50_000, null]];

let last: { at: number; v: SolanaLiquidity } | null = null;

export async function solanaLiquidity(): Promise<SolanaLiquidity> {
  if (last && Date.now() - last.at < 120_000) return last.v;
  const errors: string[] = []; let source = "";
  const pools: Pool[] = [];
  for (const t of SOLANA_BTC) {
    try {
      const r = await onchainGet<{ data: PoolRow[] }>(`/networks/solana/tokens/${t.mint}/pools?page=1`); source = r.source;
      for (const p of r.data.data) {
        const a = p.attributes;
        if (pools.some(x => x.address === a.address)) continue;
        pools.push({ name: a.name, address: a.address, dex: p.relationships.dex.data.id, token: t.symbol, liquidity_usd: n(a.reserve_in_usd), volume_24h_usd: n(a.volume_usd?.h24), trades_24h: (a.transactions?.h24?.buys ?? 0) + (a.transactions?.h24?.sells ?? 0) });
      }
    } catch (e) { errors.push(`pools ${t.symbol}: ${e instanceof Error ? e.message : e}`); }
  }
  pools.sort((a, b) => b.liquidity_usd - a.liquidity_usd);

  // Execution cost per trade: effective price from the token amounts, against CoinGecko's cbBTC price at that trade.
  // Positive = the trader paid more than that price on a buy, or received less on a sell (fees + price impact).
  let execution: SolanaLiquidity["execution"] = null;
  try {
    const cb = SOLANA_BTC[0].mint;
    const r = await onchainGet<{ data: TradeRow[] }>(`/networks/solana/pools/${SOLANA_POOL.id}/trades`);
    const rows = r.data.data.map(t => t.attributes).filter(a => !a.is_anomalous);
    const pts: { usd: number; bps: number; at: string }[] = [];
    for (const a of rows) {
      const btcIn = a.from_token_address === cb, btcOut = a.to_token_address === cb;
      if (btcIn === btcOut) continue;
      const btcAmt = n(btcIn ? a.from_token_amount : a.to_token_amount), usdAmt = n(btcIn ? a.to_token_amount : a.from_token_amount) * n(btcIn ? a.price_to_in_usd : a.price_from_in_usd);
      const mid = n(btcIn ? a.price_from_in_usd : a.price_to_in_usd);
      if (!btcAmt || !usdAmt || !mid) continue;
      const exec = usdAmt / btcAmt;
      const bps = (btcOut ? exec / mid - 1 : 1 - exec / mid) * 1e4; // buy BTC: paid above mid; sell BTC: got below mid
      if (Math.abs(bps) > 500) continue; // drop broken rows, never invent replacements
      pts.push({ usd: n(a.volume_in_usd), bps, at: a.block_timestamp });
    }
    const times = pts.map(p => p.at).sort();
    execution = { pool: SOLANA_POOL.name, address: SOLANA_POOL.id, trades: pts.length, from: times[0] ?? null, to: times.at(-1) ?? null,
      buckets: BUCKETS.map(([label, lo, hi]) => { const xs = pts.filter(p => p.usd >= lo && (hi == null || p.usd < hi)).map(p => p.bps); return { label, min_usd: lo, max_usd: hi, trades: xs.length, median_cost_bps: q(xs, 0.5), p90_cost_bps: q(xs, 0.9) }; }) };
  } catch (e) { errors.push(`trades: ${e instanceof Error ? e.message : e}`); }

  const v: SolanaLiquidity = { time: new Date().toISOString(), source, status: pools.length ? "live" : "unavailable", pools: pools.slice(0, 8),
    total_liquidity_usd: pools.length ? pools.reduce((s, p) => s + p.liquidity_usd, 0) : null, execution, errors };
  if (v.status === "live") last = { at: Date.now(), v };
  else if (last) return { ...last.v, errors };
  return v;
}
