// CoinGecko market context for the hourly BTC forecast.
// Three inputs, all from CoinGecko:
//   1. BTC perpetuals across derivatives venues (/derivatives): funding, basis, open interest.
//   2. BTC spot (/simple/price): the reference for every premium below.
//   3. BTC tokens on Solana (onchain token prices, network "solana"): cbBTC and Wormhole wBTC.
// From them PDQ derives a positioning state that the Analytics panel and the stats use.
// Nothing is filled in when a source fails: the field is null and the status says why.
import { read, tx } from "./store";

// A key counts only if it looks like one (CG-...); an empty or placeholder value falls back to the keyless public API.
const RAW_KEY = (process.env.COINGECKO_API_KEY ?? "").trim();
const KEY = /^CG-[A-Za-z0-9]{10,}$/.test(RAW_KEY) ? RAW_KEY : "";
const PLAN = (KEY ? (process.env.COINGECKO_PLAN === "demo" ? "demo" : "pro") : "public") as "pro" | "demo" | "public";
const BASE = PLAN === "pro" ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
const HEADERS: Record<string, string> = { accept: "application/json", ...(KEY ? { [PLAN === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key"]: KEY } : {}) };
// Without a key, CoinGecko's onchain prices come from the same data through its public GeckoTerminal API.
const ONCHAIN_PUBLIC = "https://api.geckoterminal.com/api/v2";

export const SOLANA_BTC = [
  { symbol: "cbBTC", mint: "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij" },
  { symbol: "wBTC (Wormhole)", mint: "3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh" }, // the token Jupiter Perps uses as BTC custody
];

/** Positioning rule. Funding is CoinGecko's funding_rate, in percent per funding interval.
 *  0.01% is the standard base rate on most venues: at or above it longs pay a full premium. */
export const RULES = { long_crowded_at_or_above: 0.01, short_crowded_at_or_below: -0.005, min_venues: 5 };

export interface PerpTicker { market: string; symbol: string; price: number; index: number | null; funding_pct: number; basis_pct: number | null; open_interest_usd: number; volume_24h_usd: number }
export type Positioning = "LONGS_CROWDED" | "SHORTS_CROWDED" | "BALANCED";
export interface Context {
  time: string;
  plan: string;
  status: "live" | "stale" | "unavailable";
  spot: { price: number; volume_24h_usd: number | null; updated_at: string | null } | null;
  perps: {
    venues: number;
    open_interest_usd: number;
    volume_24h_usd: number;
    funding_oi_weighted_pct: number;
    funding_min_pct: number;
    funding_max_pct: number;
    basis_oi_weighted_pct: number | null;
    index_oi_weighted: number | null;
    positioning: Positioning;
    top: PerpTicker[];
  } | null;
  solana: { symbol: string; mint: string; price: number | null; premium_vs_index_pct: number | null }[];
  errors: string[];
}

const num = (v: unknown) => { const x = typeof v === "string" ? parseFloat(v) : Number(v); return Number.isFinite(x) ? x : null; };
/** Set when CoinGecko rejects the key (401/403): every later call uses the keyless public API instead of failing. */
let keyRejected = false;
const PUBLIC_HEADERS = { accept: "application/json" };
export const keyStatus = () => (!KEY ? "none" : keyRejected ? "rejected" : "accepted");
async function get<T>(url: string, headers = HEADERS): Promise<T> {
  if (keyRejected && url.startsWith(BASE)) { url = url.replace(BASE, "https://api.coingecko.com/api/v3"); headers = PUBLIC_HEADERS; }
  const r = await fetch(url, { cache: "no-store", headers, signal: AbortSignal.timeout(8000) });
  if ((r.status === 401 || r.status === 403) && KEY && headers !== PUBLIC_HEADERS) { keyRejected = true; return get<T>(url.replace(BASE, "https://api.coingecko.com/api/v3"), PUBLIC_HEADERS); }
  if (!r.ok) throw new Error(`${new URL(url).hostname} ${r.status}`);
  return r.json() as Promise<T>;
}

export function positioningOf(funding: number): Positioning {
  return funding >= RULES.long_crowded_at_or_above ? "LONGS_CROWDED" : funding <= RULES.short_crowded_at_or_below ? "SHORTS_CROWDED" : "BALANCED";
}
/** How the crowd sits relative to a forecast direction. */
export function crowdVs(p: Positioning, dir: "UP" | "DOWN" | null | undefined): "WITH" | "AGAINST" | "BALANCED" | null {
  if (!dir) return null;
  if (p === "BALANCED") return "BALANCED";
  return (p === "LONGS_CROWDED") === (dir === "UP") ? "WITH" : "AGAINST";
}

async function spot() {
  const d = await get<{ bitcoin?: { usd?: number; usd_24h_vol?: number; last_updated_at?: number } }>(`${BASE}/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_vol=true&include_last_updated_at=true`);
  const b = d.bitcoin; const p = num(b?.usd);
  if (p == null) throw new Error("spot missing");
  return { price: p, volume_24h_usd: num(b?.usd_24h_vol), updated_at: b?.last_updated_at ? new Date(b.last_updated_at * 1000).toISOString() : null };
}

async function perps() {
  const rows = await get<Record<string, unknown>[]>(`${BASE}/derivatives?include_tickers=unexpired`);
  const t: PerpTicker[] = rows
    .filter(x => x.contract_type === "perpetual" && x.index_id === "BTC" && x.coin_id === "bitcoin")
    .map(x => ({ market: String(x.market), symbol: String(x.symbol), price: num(x.price)!, index: num(x.index), funding_pct: num(x.funding_rate)!, basis_pct: num(x.basis), open_interest_usd: num(x.open_interest)!, volume_24h_usd: num(x.volume_24h) ?? 0 }))
    .filter(x => x.price != null && x.funding_pct != null && x.open_interest_usd != null && x.open_interest_usd > 0);
  if (t.length < RULES.min_venues) throw new Error(`only ${t.length} BTC perpetual venues`);
  const oi = t.reduce((s, x) => s + x.open_interest_usd, 0);
  const w = (f: (x: PerpTicker) => number) => t.reduce((s, x) => s + f(x) * x.open_interest_usd, 0) / oi;
  const withBasis = t.filter(x => x.basis_pct != null), oiB = withBasis.reduce((s, x) => s + x.open_interest_usd, 0);
  const funding = w(x => x.funding_pct);
  const withIdx = t.filter(x => x.index != null && x.index > 0), oiI = withIdx.reduce((s, x) => s + x.open_interest_usd, 0);
  return {
    venues: t.length, open_interest_usd: oi, volume_24h_usd: t.reduce((s, x) => s + x.volume_24h_usd, 0),
    funding_oi_weighted_pct: +funding.toFixed(5), funding_min_pct: Math.min(...t.map(x => x.funding_pct)), funding_max_pct: Math.max(...t.map(x => x.funding_pct)),
    basis_oi_weighted_pct: oiB ? +(withBasis.reduce((s, x) => s + x.basis_pct! * x.open_interest_usd, 0) / oiB).toFixed(4) : null,
    index_oi_weighted: oiI ? +(withIdx.reduce((s, x) => s + x.index! * x.open_interest_usd, 0) / oiI).toFixed(2) : null,
    positioning: positioningOf(funding),
    top: [...t].sort((a, b) => b.open_interest_usd - a.open_interest_usd).slice(0, 8),
  };
}

async function solana(ref: number | null) {
  const mints = SOLANA_BTC.map(s => s.mint).join(",");
  let prices: Record<string, string> = {};
  if (KEY && !keyRejected) prices = (await get<{ data: { attributes: { token_prices: Record<string, string> } } }>(`${BASE}/onchain/simple/networks/solana/token_price/${mints}`).catch(() => get<{ data: { attributes: { token_prices: Record<string, string> } } }>(`${ONCHAIN_PUBLIC}/simple/networks/solana/token_price/${mints}`, PUBLIC_HEADERS))).data.attributes.token_prices;
  else prices = (await get<{ data: { attributes: { token_prices: Record<string, string> } } }>(`${ONCHAIN_PUBLIC}/simple/networks/solana/token_price/${mints}`, { accept: "application/json" })).data.attributes.token_prices;
  return SOLANA_BTC.map(s => { const p = num(prices[s.mint]); return { ...s, price: p, premium_vs_index_pct: p != null && ref ? +((p / ref - 1) * 100).toFixed(4) : null }; });
}

let last: { at: number; c: Context } | null = null;
let inflight: Promise<Context> | null = null;

export async function context(): Promise<Context> {
  if (last && Date.now() - last.at < 60_000) return last.c;
  if (inflight) return inflight;
  inflight = (async () => {
    const errors: string[] = [];
    // Spot, derivatives and onchain prices are read together. Solana premiums are measured against the
    // open-interest-weighted index price of the same derivatives tickers, which updates more often than aggregate spot.
    const [s, p, raw] = await Promise.all([
      spot().catch(e => { errors.push(`spot: ${e.message}`); return null; }),
      perps().catch(e => { errors.push(`derivatives: ${e.message}`); return null; }),
      solana(null).catch(e => { errors.push(`solana: ${e.message}`); return SOLANA_BTC.map(x => ({ ...x, price: null, premium_vs_index_pct: null })); }),
    ]);
    const ref = p?.index_oi_weighted ?? null;
    const sol = raw.map(x => ({ ...x, premium_vs_index_pct: x.price != null && ref ? +((x.price / ref - 1) * 100).toFixed(4) : null }));
    const c: Context = { time: new Date().toISOString(), plan: keyRejected ? "public (key rejected)" : PLAN, status: p ? "live" : "unavailable", spot: s, perps: p, solana: sol, errors };
    if (c.status === "live") { last = { at: Date.now(), c }; snapshot(c); return c; }
    if (last && Date.now() - last.at < 15 * 60_000) return { ...last.c, status: "stale" as const, errors };
    return c;
  })().finally(() => { inflight = null; });
  return inflight;
}

/* ---------- hourly snapshots: the history the stats are split by ---------- */
export interface Snapshot { hour: string; at: string; funding_pct: number; basis_pct: number | null; oi_usd: number; positioning: Positioning; solana_premium_pct: number | null }
const HOUR = 3_600_000;
const hourOf = (t: number) => new Date(Math.floor(t / HOUR) * HOUR).toISOString();

/** Keeps the last live reading of each hour (refreshed at most every 4 minutes), 60 days back.
 *  A forecast for the hour starting at H is matched with the hour before H, so it only sees data published before it. */
function snapshot(c: Context) {
  if (!c.perps) return;
  const now = Date.now(), hour = hourOf(now);
  const prev = read(db => db.context?.[hour]);
  if (prev && now - Date.parse(prev.at) < 4 * 60_000) return;
  tx(db => {
    db.context ??= {};
    db.context[hour] = { hour, at: c.time, funding_pct: c.perps!.funding_oi_weighted_pct, basis_pct: c.perps!.basis_oi_weighted_pct, oi_usd: Math.round(c.perps!.open_interest_usd),
      positioning: c.perps!.positioning, solana_premium_pct: c.solana.find(x => x.symbol === "cbBTC")?.premium_vs_index_pct ?? null };
    const cut = now - 60 * 24 * HOUR;
    for (const k of Object.keys(db.context)) if (Date.parse(k) < cut) delete db.context[k];
  });
}

/** The last reading taken before the forecast hour began (no look-ahead). */
export function snapshotBefore(periodStartIso: string): Snapshot | null {
  const s = read(db => db.context?.[hourOf(Date.parse(periodStartIso) - HOUR)] ?? null);
  return s && Date.parse(s.at) <= Date.parse(periodStartIso) ? s : null;
}
export function snapshots(hours: number): Snapshot[] {
  const since = Date.now() - hours * HOUR;
  return read(db => Object.values(db.context ?? {}).filter(s => Date.parse(s.hour) >= since).sort((a, b) => a.hour.localeCompare(b.hour)));
}

/* ---------- key plan and usage (no secret is returned, only CoinGecko's own plan and counters) ---------- */
export interface KeyInfo { status: string; plan?: string; rate_limit_per_minute?: number | null; monthly_call_credit?: number | null; used_this_month?: number | null; remaining_this_month?: number | null; checked_at: string }
let keyCache: { at: number; k: KeyInfo } | null = null;
export async function keyInfo(): Promise<KeyInfo> {
  if (keyCache && Date.now() - keyCache.at < 10 * 60_000) return keyCache.k;
  const checked_at = new Date().toISOString();
  if (!KEY) return { status: "no key", checked_at };
  if (PLAN !== "pro") return { status: "demo key (no /key endpoint)", checked_at };
  try {
    const r = await fetch(`${BASE}/key`, { cache: "no-store", headers: HEADERS, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return { status: `rejected ${r.status}`, checked_at };
    const d = await r.json() as Record<string, unknown>;
    const k: KeyInfo = { status: "accepted", plan: String(d.plan ?? ""), rate_limit_per_minute: num(d.rate_limit_request_per_minute), monthly_call_credit: num(d.monthly_call_credit),
      used_this_month: num(d.current_total_monthly_calls), remaining_this_month: num(d.current_remaining_monthly_calls), checked_at };
    keyCache = { at: Date.now(), k };
    return k;
  } catch (e) { return { status: `error ${e instanceof Error ? e.message : ""}`, checked_at }; }
}

/** CoinGecko onchain data (network "solana"). With an accepted key: the Pro API onchain endpoints (higher limits,
 *  minute history); without one, or if the key is rejected: the same data through the public GeckoTerminal API. */
export function onchainSource(): "coingecko_onchain" | "geckoterminal" { return KEY && !keyRejected ? "coingecko_onchain" : "geckoterminal"; }
export async function onchainGet<T>(path: string): Promise<{ data: T; source: "coingecko_onchain" | "geckoterminal" }> {
  if (onchainSource() === "coingecko_onchain") {
    try { return { data: await get<T>(`${BASE}/onchain${path}`), source: "coingecko_onchain" }; } catch { /* fall through to the public route */ }
  }
  return { data: await get<T>(`${ONCHAIN_PUBLIC}${path}`, PUBLIC_HEADERS), source: "geckoterminal" };
}

/** Any CoinGecko REST path (e.g. "/coins/bitcoin/market_chart/range?..."), with the key when it is accepted. */
export function cg<T>(path: string): Promise<T> { return get<T>(`${BASE}${path}`); }
export const hasKey = () => !!KEY && !keyRejected;
