// The 15-minute check, computed on the site: did Bitcoin move the forecast's way in the first 15 minutes of the hour?
// At :15 the site also records what a $100 paper order would have cost on Polymarket, so signals are scored in money too.
// The rule "follow the first 15 minutes" (no model) is scored on the same hours as the benchmark to beat.
import { config } from "./config";
import { publishedOnTime } from "./proof";
import { read, tx, type HourCheck } from "./store";
import type { ForecastRecord } from "./types";

const HOUR = 3_600_000, Q = 900_000, STAKE = 100;
const startOf = (r: ForecastRecord) => Date.parse(r.event.timestamps.period_start);
const key = (ms: number) => new Date(ms).toISOString().slice(0, 13);
const checkAt = (ms: number) => read(db => db.checks?.[key(ms)] ?? null);

/** true/false = the model filter passed or not; null = the engine did not send what the filter needs. */
export function filterPassed(r: ForecastRecord): boolean | null {
  const verdict = r.event.filters?.all_filters_passed; // the engine's own verdict comes first
  if (typeof verdict === "boolean") return verdict;
  const w = r.event.ensembles?.wide, n = r.event.ensembles?.nn;
  if (!w || !n) return null;
  if (w.direction !== n.direction) return false;
  const f = r.event.filters ?? {}, wide = w.threshold_passed ?? f.wide_threshold_passed, nn = n.threshold_passed ?? f.nn_threshold_passed;
  if (typeof wide === "boolean" && typeof nn === "boolean") return wide && nn;
  // Fallback limits live in the server settings only: "wideMin,wideMax,nnMin,nnMax" in percent.
  const box = (process.env.PDQ_FILTER_LIMITS ?? "").split(",").map(Number), pct = (x: number) => (x <= 1 ? x * 100 : x);
  if (box.length !== 4 || box.some(x => !Number.isFinite(x) || x <= 0)) return null;
  const wc = pct(w.confidence_pct), nc = pct(n.confidence_pct);
  return wc >= box[0] && wc <= box[1] && nc >= box[2] && nc <= box[3];
}

export type CheckState = "PENDING" | "CONFIRMED" | "NOT_CONFIRMED" | "FLAT" | "NO_DATA";
export function m15(r: ForecastRecord): { state: CheckState; open: number | null; price: number | null } {
  const c = checkAt(startOf(r)), d = r.event.prediction.direction;
  if (!c || !d) return { state: Date.now() < startOf(r) + Q + 120_000 && d ? "PENDING" : "NO_DATA", open: null, price: null };
  const state = c.p15 === c.open ? "FLAT" : (c.p15 > c.open) === (d === "UP") ? "CONFIRMED" : "NOT_CONFIRMED";
  return { state, open: c.open, price: c.p15 };
}
/** The full signal: filter passed and the first 15 minutes confirmed it. null while either part is unknown. */
export function entrySignal(r: ForecastRecord): boolean | null {
  const f = filterPassed(r), s = m15(r).state;
  if (f === null) return null;
  if (!f) return false;
  return s === "PENDING" || s === "NO_DATA" ? null : s === "CONFIRMED";
}

// ---- Collection -----------------------------------------------------------------------------------------------------

async function get<T>(url: string): Promise<T> {
  const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8_000) });
  if (!r.ok) throw new Error(`${new URL(url).host} ${r.status}`);
  return r.json() as Promise<T>;
}

/** Cost of a $100 taker buy of `up`/down in the hour's Polymarket market, walking the live order book, fee included. */
export async function paperQuote(hourMs: number, up: boolean): Promise<NonNullable<HourCheck["quote"]> | null> {
  const [m] = await get<{ outcomes: string; clobTokenIds: string; feesEnabled?: boolean; feeSchedule?: { rate?: number; exponent?: number } }[]>(
    `https://gamma-api.polymarket.com/markets?slug=btc-updown-1h-${hourMs / 1000}`);
  if (!m) return null;
  const token = (JSON.parse(m.clobTokenIds) as string[])[(JSON.parse(m.outcomes) as string[]).indexOf(up ? "Up" : "Down")];
  if (!token) return null;
  const book = await get<{ asks: { price: string; size: string }[] }>(`https://clob.polymarket.com/book?token_id=${token}`);
  let left = STAKE, shares = 0, fee = 0;
  const rate = m.feesEnabled ? m.feeSchedule?.rate ?? 0 : 0, exp = m.feeSchedule?.exponent ?? 1;
  for (const [p, s] of book.asks.map(a => [+a.price, +a.size]).sort((a, b) => a[0] - b[0])) {
    const n = Math.min(s, left / p);
    shares += n; left -= n * p; fee += n * rate * (p * (1 - p)) ** exp;
    if (left < 0.01) break;
  }
  if (left >= 0.01) return null; // not enough depth for $100
  return { at: new Date().toISOString(), stake: STAKE, shares: +shares.toFixed(4), price: +(STAKE / shares).toFixed(4), fee: +fee.toFixed(4) };
}

const g = globalThis as unknown as { __pdqCheck?: { busy: boolean; next: number } };

/** Runs every few seconds: fills missing 15-minute checks, and prices the current hour within two minutes of :15. */
export async function collectChecks() {
  const s = g.__pdqCheck ??= { busy: false, next: 0 }, now = Date.now(), hour = Math.floor(now / HOUR) * HOUR, into = now - hour;
  const due = into >= Q + 3_000 && !checkAt(hour);
  if (s.busy || now < s.next || (!due && s.next)) return;
  s.busy = true; s.next = now + 15_000;
  try {
    const rows = await get<(string | number)[][]>(`${config.marketDataBase}/api/v3/klines?symbol=BTCUSDT&interval=15m&limit=1000`);
    const found = rows.filter(k => +k[0] % HOUR === 0 && +k[6] < now && +k[0] >= Date.parse(config.statsSince) && !checkAt(+k[0]))
      .map(k => [+k[0], { open: +k[1], p15: +k[4] }] as [number, HourCheck]);
    const cur = found.find(([t]) => t === hour)?.[1];
    if (cur && cur.p15 !== cur.open && into < Q + 120_000) {
      cur.quote = await paperQuote(hour, cur.p15 > cur.open).catch(() => null);
      if (!cur.quote && into < Q + 90_000) found.splice(found.findIndex(([t]) => t === hour), 1); // try again while the price is still fresh
    }
    if (found.length) tx(db => { db.checks ??= {}; for (const [t, c] of found) db.checks[key(t)] = c; });
  } catch (e) { console.error("15-minute check", e instanceof Error ? e.message : e); }
  finally { s.busy = false; }
}

// ---- Results --------------------------------------------------------------------------------------------------------

interface Score { hours: number; correct: number; accuracy: number | null; paper: { orders: number; won: number; staked: number; net: number } }
/** Direction accuracy on every closed on-time hour, and paper results on the hours that have a recorded price. */
export function signalStats(records: ForecastRecord[]) {
  const blank = (): Score => ({ hours: 0, correct: 0, accuracy: null, paper: { orders: 0, won: 0, staked: 0, net: 0 } });
  const out = { signal: blank(), confirmed: blank(), not_confirmed: blank(), follow_price: blank() };
  let filterHours = 0, from: string | null = null;
  for (const r of records) {
    const close = r.outcome?.close_price, c = checkAt(startOf(r)), d = r.event.prediction.direction;
    if (!publishedOnTime(r) || !c || !d || close == null || c.p15 === c.open || !["CORRECT", "INCORRECT"].includes(r.outcome!.status)) continue;
    const moveUp = c.p15 > c.open, confirmed = moveUp === (d === "UP"), hit = r.outcome!.status === "CORRECT", f = filterPassed(r);
    if (f !== null) filterHours++;
    const add = (s: Score, ok: boolean, paid: boolean) => {
      s.hours++; s.correct += +ok;
      if (!paid || !c.quote) return;
      const won = (close >= c.open) === moveUp, q = c.quote; // Polymarket settles a flat hour as Up
      s.paper.orders++; s.paper.won += +won; s.paper.staked += q.stake; s.paper.net += (won ? q.shares : 0) - q.stake - q.fee;
      if (!from || q.at < from) from = q.at;
    };
    add(out.follow_price, confirmed ? hit : !hit, true);
    add(confirmed ? out.confirmed : out.not_confirmed, hit, confirmed);
    if (f && confirmed) add(out.signal, hit, true);
  }
  for (const s of Object.values(out)) { s.accuracy = s.hours ? +(s.correct / s.hours).toFixed(4) : null; s.paper.net = +s.paper.net.toFixed(2); }
  return { ...out, signal: filterHours ? out.signal : null, filter_hours: filterHours, paper_since: from as string | null, paper_stake: STAKE };
}
