// Long-run hourly BTC history from CoinGecko (/coins/bitcoin/market_chart/range, hourly points on the hour).
// Used for one thing: how simple hourly-direction baselines did over years, so PDQ's short live record has context.
// Built once in the background, stored on the data volume, then topped up daily. Nothing is estimated or filled in:
// only consecutive hourly points (exactly one hour apart) are compared.
import fs from "node:fs";
import path from "node:path";
import { cg, hasKey } from "./coingecko";
import { config } from "./config";

const H = 3_600_000, DAY = 86_400_000, CHUNK = 89 * DAY;
const START = Date.UTC(2018, 1, 1); // CoinGecko serves hourly points from 2018
const file = () => path.resolve(config.dataDir ?? ".data", "btc-hourly.json");

type Pt = [number, number];
interface Store { points: Pt[]; updated_at: string | null }
let mem: Store | null = null, building = false, lastError: string | null = null, progress: string | null = null;

function load(): Store {
  if (mem) return mem;
  try { mem = JSON.parse(fs.readFileSync(file(), "utf8")); } catch { mem = { points: [], updated_at: null }; }
  return mem!;
}
function save(s: Store) { fs.mkdirSync(path.dirname(file()), { recursive: true }); fs.writeFileSync(file() + ".tmp", JSON.stringify(s)); fs.renameSync(file() + ".tmp", file()); }

/** Fetches missing 89-day ranges (hourly granularity). Safe to call often: it runs at most once at a time. */
export async function buildHistory() {
  if (building || !hasKey()) return;
  const s = load();
  if (s.updated_at && Date.now() - Date.parse(s.updated_at) < 6 * H) return;
  building = true;
  try {
    const have = new Map(s.points.map(p => [p[0], p[1]]));
    let from = s.points.length ? s.points.at(-1)![0] - DAY : START;
    while (from < Date.now() - H) {
      const to = Math.min(from + CHUNK, Date.now());
      progress = new Date(from).toISOString().slice(0, 10);
      const d = await cg<{ prices: Pt[] }>(`/coins/bitcoin/market_chart/range?vs_currency=usd&from=${Math.floor(from / 1000)}&to=${Math.floor(to / 1000)}`);
      for (const [t, p] of d.prices ?? []) if (t % H === 0 && Number.isFinite(p)) have.set(t, p);
      from = to;
      await new Promise(r => setTimeout(r, 400));
    }
    mem = { points: [...have.entries()].sort((a, b) => a[0] - b[0]), updated_at: new Date().toISOString() };
    save(mem); cache = null; lastError = null;
  } catch (e) { lastError = `${progress ?? ""}: ${e instanceof Error ? e.message : String(e)}`; throw e; }
  finally { building = false; }
}

export interface YearRow { year: number; hours: number; up_share: number; trend: number; countertrend: number }
export interface LongBaselines { source: string; from: string | null; to: string | null; hours: number; up_share: number | null; trend: number | null; countertrend: number | null; always_up: number | null; years: YearRow[]; status: "ready" | "building" | "no_key"; error?: string | null; loading_from?: string | null }
let cache: { at: number; v: LongBaselines } | null = null;

/** Direction of hour h = sign(price at h+1 − price at h). Trend predicts the previous hour's direction again. Flat hours are skipped. */
export function longBaselines(): LongBaselines {
  if (cache && Date.now() - cache.at < H) return cache.v;
  const pts = load().points;
  const base = { source: "CoinGecko /coins/bitcoin/market_chart/range, hourly", from: pts[0] ? new Date(pts[0][0]).toISOString() : null, to: pts.at(-1) ? new Date(pts.at(-1)![0]).toISOString() : null };
  if (pts.length < 100) return { ...base, hours: 0, up_share: null, trend: null, countertrend: null, always_up: null, years: [], status: hasKey() ? "building" : "no_key", error: lastError, loading_from: building ? progress : null };
  const dirs: { t: number; d: 1 | -1 }[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    if (pts[i + 1][0] - pts[i][0] !== H || pts[i + 1][1] === pts[i][1]) continue;
    dirs.push({ t: pts[i][0], d: pts[i + 1][1] > pts[i][1] ? 1 : -1 });
  }
  const by = new Map<number, { n: number; up: number; tn: number; th: number }>(); let N = 0, UP = 0, TN = 0, TH = 0;
  for (let i = 0; i < dirs.length; i++) {
    const y = new Date(dirs[i].t).getUTCFullYear(), r = by.get(y) ?? { n: 0, up: 0, tn: 0, th: 0 };
    r.n++; N++; if (dirs[i].d === 1) { r.up++; UP++; }
    if (i > 0 && dirs[i].t - dirs[i - 1].t === H) { r.tn++; TN++; if (dirs[i].d === dirs[i - 1].d) { r.th++; TH++; } }
    by.set(y, r);
  }
  const f = (a: number, b: number) => (b ? +(a / b).toFixed(4) : 0);
  const v: LongBaselines = { ...base, hours: N, up_share: f(UP, N), trend: f(TH, TN), countertrend: f(TN - TH, TN), always_up: f(UP, N),
    years: [...by.entries()].sort((a, b) => a[0] - b[0]).map(([year, r]) => ({ year, hours: r.n, up_share: f(r.up, r.n), trend: f(r.th, r.tn), countertrend: f(r.tn - r.th, r.tn) })), status: "ready" };
  cache = { at: Date.now(), v };
  return v;
}
