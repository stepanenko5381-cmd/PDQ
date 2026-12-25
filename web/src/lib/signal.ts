// The 15-minute check, computed on the site: did Bitcoin move the forecast's way in the first 15 minutes of the hour?
// The rule "follow the first 15 minutes" (no model) is scored on the same hours as the benchmark to beat.
import { channelVerdict, NEW_FILTER_SINCE } from "./channel";
import { config } from "./config";
import { publishedOnTime } from "./proof";
import { read, tx, type HourCheck } from "./store";
import type { ForecastRecord } from "./types";

const HOUR = 3_600_000, Q = 900_000;
const startOf = (r: ForecastRecord) => Date.parse(r.event.timestamps.period_start);
const key = (ms: number) => new Date(ms).toISOString().slice(0, 13);
const checkAt = (ms: number) => read(db => db.checks?.[key(ms)] ?? null);

/** true/false = the filter in force at that hour passed or not; null = its verdict is unknown. */
export function filterPassed(r: ForecastRecord): boolean | null {
  if (startOf(r) >= NEW_FILTER_SINCE) return channelVerdict(startOf(r));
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

const g = globalThis as unknown as { __pdqCheck?: { busy: boolean; next: number } };

/** Runs every few seconds: fills missing 15-minute checks. */
export async function collectChecks() {
  const s = g.__pdqCheck ??= { busy: false, next: 0 }, now = Date.now(), hour = Math.floor(now / HOUR) * HOUR, into = now - hour;
  const due = into >= Q + 3_000 && !checkAt(hour);
  if (s.busy || now < s.next || (!due && s.next)) return;
  s.busy = true; s.next = now + 15_000;
  try {
    const rows = await get<(string | number)[][]>(`${config.marketDataBase}/api/v3/klines?symbol=BTCUSDT&interval=15m&limit=1000`);
    const found = rows.filter(k => +k[0] % HOUR === 0 && +k[6] < now && +k[0] >= Date.parse(config.statsSince) && !checkAt(+k[0]))
      .map(k => [+k[0], { open: +k[1], p15: +k[4] }] as [number, HourCheck]);
    if (found.length) tx(db => { db.checks ??= {}; for (const [t, c] of found) db.checks[key(t)] = c; });
  } catch (e) { console.error("15-minute check", e instanceof Error ? e.message : e); }
  finally { s.busy = false; }
}

// ---- Results --------------------------------------------------------------------------------------------------------

interface Score { hours: number; correct: number; accuracy: number | null }
/** Direction accuracy on every closed on-time hour. */
export function signalStats(records: ForecastRecord[]) {
  const blank = (): Score => ({ hours: 0, correct: 0, accuracy: null });
  const out = { filter: blank(), signal: blank(), confirmed: blank(), not_confirmed: blank(), follow_price: blank() };
  let filterHours = 0;
  for (const r of records) {
    const close = r.outcome?.close_price, c = checkAt(startOf(r)), d = r.event.prediction.direction;
    if (!publishedOnTime(r) || !c || !d || close == null || c.p15 === c.open || !["CORRECT", "INCORRECT"].includes(r.outcome!.status)) continue;
    const moveUp = c.p15 > c.open, confirmed = moveUp === (d === "UP"), hit = r.outcome!.status === "CORRECT", f = filterPassed(r);
    if (f !== null) filterHours++;
    const add = (s: Score, ok: boolean) => { s.hours++; s.correct += +ok; };
    add(out.follow_price, confirmed ? hit : !hit);
    add(confirmed ? out.confirmed : out.not_confirmed, hit);
    if (f) add(out.filter, hit);
    if (f && confirmed) add(out.signal, hit);
  }
  for (const s of Object.values(out)) { s.accuracy = s.hours ? +(s.correct / s.hours).toFixed(4) : null; }
  return { ...out, filter: filterHours ? out.filter : null, signal: filterHours ? out.signal : null, filter_hours: filterHours };
}
