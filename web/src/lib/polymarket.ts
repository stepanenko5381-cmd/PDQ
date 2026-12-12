// Real-money bets of the public Polymarket account @pred-iq.
// Source: Polymarket's public Data API v2 (every BUY of the wallet), resolved against the Binance BTCUSDT 1h candle
// the hourly "Bitcoin Up or Down" markets settle on (Up when close >= open). The CSV in public/data is the fallback.
import fs from "node:fs";
import path from "node:path";
import { config } from "./config";

export const PM_WALLET = "0x75b159e760f6fcc9ff00f96449160736e1fad32e";
export const PM_PROFILE = "https://polymarket.com/@pred-iq";
const HOUR = 3_600_000;

/** [hourStartUTC "YYYY-MM-DD HH", side 1=UP 0=DOWN, entry price, stake USDC, shares, entry minute, won 1/0/null(open), pnl USDC|null, tx hash|""] */
export type Bet = [string, number, number, number, number, number, number | null, number | null, string];

const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
const hourKey = (ms: number) => new Date(ms).toISOString().slice(0, 13).replace("T", " ");

function seed(): Bet[] {
  try {
    const file = ["public/data", "web/public/data"].map(d => path.join(process.cwd(), d, "polymarket-pred-iq.csv")).find(f => fs.existsSync(f));
    if (!file) return [];
    const [, ...lines] = fs.readFileSync(file, "utf8").trim().split(/\r?\n/);
    return lines.map(l => {
      const v: string[] = []; let cur = "", q = false;
      for (const ch of l) { if (ch === '"') q = !q; else if (ch === "," && !q) { v.push(cur); cur = ""; } else cur += ch; }
      v.push(cur);
      const [h, , side, price, stake, shares, minute, won, pnl] = v;
      return [h.slice(0, 13).replace("T", " "), +(side === "UP"), +price, +stake, +shares, +minute, +won, +pnl, ""] as Bet;
    });
  } catch { return []; }
}

interface Trade { title: string; slug: string; side: string; size: number; price: number; timestamp: number; outcome: string; condition_id: string; transaction_hash: string }

async function trades(): Promise<Trade[]> {
  const out: Trade[] = [];
  let cursor = "";
  for (let page = 0; page < 20; page++) {
    const r = await fetch(`https://data-api.polymarket.com/v2/trades?user=${PM_WALLET}&limit=1000${cursor ? "&cursor=" + encodeURIComponent(cursor) : ""}`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!r.ok) throw new Error(`polymarket ${r.status}`);
    const d = await r.json() as { data: Trade[]; pagination?: { has_more?: boolean; next_cursor?: string | null } };
    out.push(...d.data);
    if (!d.pagination?.has_more || !d.pagination.next_cursor) break;
    cursor = d.pagination.next_cursor;
  }
  return out;
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
/** Start of the market's hour in UTC ms: from the slug "btc-updown-1h-<unix>", else from the ET title ("November 22, 3AM ET", "December 8, 1:00AM-2:00AM ET"). */
export function marketHour(t: Pick<Trade, "slug" | "title" | "timestamp">): number | null {
  const s = /^btc-updown-1h-(\d{10})$/.exec(t.slug ?? "");
  if (s) return +s[1] * 1000;
  const m = /- (\w+) (\d{1,2}), (\d{1,2})(?::(\d{2}))?(AM|PM)/i.exec(t.title ?? "");
  if (!m || MONTHS.indexOf(m[1].toLowerCase()) < 0) return null;
  const tradeYear = new Date(t.timestamp * 1000).getUTCFullYear(), mon = MONTHS.indexOf(m[1].toLowerCase());
  const h = (+m[3] % 12) + (m[5].toUpperCase() === "PM" ? 12 : 0);
  for (const year of [tradeYear, tradeYear + 1, tradeYear - 1]) for (const off of [4, 5]) {
    const ms = Date.UTC(year, mon, +m[2], h + off);
    const ny = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23", day: "numeric" }).formatToParts(ms);
    if (+ny.find(p => p.type === "hour")!.value === h && +ny.find(p => p.type === "day")!.value === +m[2] && Math.abs(ms - t.timestamp * 1000) < 3 * 86_400_000) return ms;
  }
  return null;
}

async function candles(fromMs: number): Promise<Map<string, [number, number]>> {
  const m = new Map<string, [number, number]>();
  for (let t = fromMs; t < Date.now(); t += 1000 * HOUR) {
    const r = await fetch(`${config.marketDataBase}/api/v3/klines?symbol=BTCUSDT&interval=1h&startTime=${t}&limit=1000`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!r.ok) throw new Error(`klines ${r.status}`);
    for (const k of await r.json() as (string | number)[][]) if (+k[6] < Date.now()) m.set(hourKey(+k[0]), [+k[1], +k[4]]);
  }
  return m;
}

const settled = new Map<string, "Up" | "Down">();
/** The market's own settlement from Polymarket's CLOB. null = not settled yet; throws when unreachable. */
async function winner(conditionId: string): Promise<"Up" | "Down" | null> {
  const hit = settled.get(conditionId);
  if (hit) return hit;
  const r = await fetch(`https://clob.polymarket.com/markets/${conditionId}`, { cache: "no-store", signal: AbortSignal.timeout(8_000) });
  if (!r.ok) throw new Error(`clob ${r.status}`);
  const m = await r.json() as { closed?: boolean; tokens?: { outcome: string; winner?: boolean }[] };
  const w = m.closed ? m.tokens?.find(t => t.winner)?.outcome : undefined;
  if (w !== "Up" && w !== "Down") return null;
  settled.set(conditionId, w);
  return w;
}

async function build(): Promise<Bet[]> {
  const known = new Map(seed().map(b => [b[0], b]));
  const byMarket = new Map<string, Trade[]>();
  for (const t of await trades()) if (t.side === "BUY") byMarket.set(t.condition_id, [...(byMarket.get(t.condition_id) ?? []), t]);
  const fresh: Bet[] = [], ids = new Map<Bet, string>();
  for (const list of byMarket.values()) {
    list.sort((a, b) => a.timestamp - b.timestamp);
    const first = list[0], ms = first.timestamp * 1000, start = marketHour(first);
    if (start == null) continue;
    const h = hourKey(start);
    const shares = list.reduce((s, t) => s + t.size, 0), stake = list.reduce((s, t) => s + t.size * t.price, 0);
    const old = known.get(h);
    if (old) { old[8] = first.transaction_hash; continue; }
    const bet: Bet = [h, +(first.outcome === "Up"), r4(stake / shares), r4(stake), r4(shares), Math.round((ms - start) / 6000) / 10, null, null, first.transaction_hash];
    fresh.push(bet); ids.set(bet, first.condition_id);
  }
  const score = (b: Bet, up: boolean) => { b[6] = +(up === (b[1] === 1)); b[7] = r4(b[6] ? b[4] - b[3] : -b[3]); };
  const unsure: Bet[] = [];
  for (let i = 0; i < fresh.length; i += 10) await Promise.all(fresh.slice(i, i + 10).map(async b => {
    if (Date.parse(b[0].replace(" ", "T") + ":00:00Z") + HOUR > Date.now()) return; // hour still running
    try { const w = await winner(ids.get(b)!); if (w) score(b, w === "Up"); } catch { unsure.push(b); }
  }));
  if (unsure.length) { // CLOB unreachable: the Binance hourly candle the market references
    const k = await candles(Math.min(...unsure.map(b => Date.parse(b[0].replace(" ", "T") + ":00:00Z"))));
    for (const b of unsure) { const c = k.get(b[0]); if (c) score(b, c[1] >= c[0]); }
  }
  return [...known.values(), ...fresh].sort((a, b) => b[0].localeCompare(a[0]));
}

const g = globalThis as unknown as { __pdqBets?: { at: number; bets: Bet[]; live: boolean } };

/** Newest first. Refreshed from Polymarket at most every 5 minutes; the saved CSV covers outages. */
export async function realBets(): Promise<{ bets: Bet[]; live: boolean; updated: number }> {
  const c = g.__pdqBets;
  if (c && Date.now() - c.at < 5 * 60_000) return { bets: c.bets, live: c.live, updated: c.at };
  try { g.__pdqBets = { at: Date.now(), bets: await build(), live: true }; }
  catch { g.__pdqBets = c ? { ...c, at: Date.now() - 4 * 60_000 } : { at: Date.now() - 4 * 60_000, bets: seed().reverse(), live: false }; }
  return { bets: g.__pdqBets.bets, live: g.__pdqBets.live, updated: g.__pdqBets.at };
}

export function betSummary(bets: Bet[]) {
  const done = bets.filter(b => b[6] != null);
  const sum = (k: 3 | 7) => Math.round(done.reduce((s, b) => s + (b[k] ?? 0), 0) * 100) / 100;
  return { bets: bets.length, resolved: done.length, won: done.filter(b => b[6]).length, staked: sum(3), pnl: sum(7), from: bets.at(-1)?.[0] ?? null, to: bets[0]?.[0] ?? null };
}
