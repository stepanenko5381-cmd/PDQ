import { onchainGet } from "./coingecko";
import { config } from "./config";

export interface Kline { openTime: number; open: number; high: number; low: number; close: number; closeTime: number }

const cache = new Map<string, { at: number; data: unknown }>();
async function cached<T>(key: string, ttlMs: number, f: () => Promise<T>): Promise<T> {
  const c = cache.get(key);
  if (c && Date.now() - c.at < ttlMs) return c.data as T;
  const data = await f();
  cache.set(key, { at: Date.now(), data });
  return data;
}

export async function btcKlines(interval = "1h", limit = 168): Promise<Kline[]> {
  return cached(`k:${interval}:${limit}`, 15_000, async () => {
    const r = await fetch(`${config.marketDataBase}/api/v3/klines?symbol=BTCUSDT&interval=${interval}&limit=${limit}`, { cache: "no-store" });
    if (!r.ok) throw new Error(`klines ${r.status}`);
    const rows = (await r.json()) as (string | number)[][];
    return rows.map(k => ({ openTime: +k[0], open: +k[1], high: +k[2], low: +k[3], close: +k[4], closeTime: +k[6] }));
  });
}

export async function solUsd(): Promise<number> {
  return cached("sol", 10_000, async () => {
    const r = await fetch(`${config.marketDataBase}/api/v3/ticker/price?symbol=SOLUSDT`, { cache: "no-store" });
    if (!r.ok) throw new Error(`sol price ${r.status}`);
    const p = Number(((await r.json()) as { price: string }).price);
    if (!(p > 0)) throw new Error("bad sol price");
    return p;
  });
}

// ---- BTC traded on Solana: Orca cbBTC/USDC pool OHLCV from CoinGecko onchain data (Pro key), GeckoTerminal as fallback ----
export const SOLANA_POOL = { id: process.env.PDQ_SOLANA_POOL ?? "HxA6SKW5qA4o12fjVgTpXdq2YnZ5Zv1s7SB4FFomsyLM", name: "Orca cbBTC/USDC" };
let lastSolanaSource: "coingecko_onchain" | "geckoterminal" = "geckoterminal";
export const solanaSource = () => lastSolanaSource;

export async function solanaCandles(tf: "minute" | "hour", limit: number): Promise<Kline[]> {
  return cached(`sol:${tf}:${limit}`, tf === "minute" ? 15_000 : 60_000, async () => {
    const { data, source } = await onchainGet<{ data: { attributes: { ohlcv_list: number[][] } } }>(`/networks/solana/pools/${SOLANA_POOL.id}/ohlcv/${tf}?aggregate=1&limit=${limit}&currency=usd`);
    lastSolanaSource = source;
    const step = tf === "minute" ? 60_000 : 3_600_000;
    return data.data.attributes.ohlcv_list.map(k => ({ openTime: k[0] * 1000, open: k[1], high: k[2], low: k[3], close: k[4], closeTime: k[0] * 1000 + step - 1 })).sort((a, b) => a.openTime - b.openTime);
  });
}

export async function referencePrice(): Promise<number> {
  return cached("ref:last", 5_000, async () => {
    const r = await fetch(`${config.marketDataBase}/api/v3/ticker/price?symbol=BTCUSDT`, { cache: "no-store" });
    if (!r.ok) throw new Error(`ref price ${r.status}`);
    return Number(((await r.json()) as { price: string }).price);
  });
}
