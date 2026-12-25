// What the site shows: engine records when the engine has ever published, demo records otherwise.
// In engine mode every expected hourly slot appears, so a missed hour is visible instead of silently absent.
import { crowdVs, snapshotBefore } from "./coingecko";
import { config } from "./config";
import { toPublic } from "./dto";
import { ensureMock } from "./mock";
import { resolvePending } from "./outcome";
import { proofState, publishedOnTime } from "./proof";
import { entrySignal, signalStats } from "./signal";
import { read } from "./store";
import { telegramRecords } from "./telegram";
import type { ForecastRecord } from "./types";

const H = 3_600_000;

export async function prepare() {
  if (config.mockMode) await ensureMock();
  await resolvePending();
}

export function mode(): "engine" | "demo" {
  return read(db => Object.values(db.forecasts).some(r => r.source === "engine")) ? "engine" : "demo";
}

export function records(): ForecastRecord[] {
  const m = mode(), since = Date.parse(config.statsSince), direct = Math.max(since, Date.parse(config.siteSince));
  const start = (r: ForecastRecord) => Date.parse(r.event.timestamps.period_start);
  const stored = read(db => Object.values(db.forecasts));
  if (m === "demo") return stored.filter(r => r.source === "mock").sort((a, b) => b.forecast_id.localeCompare(a.forecast_id));
  return [...stored.filter(r => r.source === "engine" && start(r) >= direct), ...telegramRecords.filter(r => start(r) >= since && start(r) < direct)]
    .sort((a, b) => b.forecast_id.localeCompare(a.forecast_id));
}

export function latest(): ForecastRecord | null {
  return records()[0] ?? null;
}

export type Slot = ReturnType<typeof toPublic> | { forecast_id: null; period_start: string; period_end: string; missed: true };

export function slots(limit: number): Slot[] {
  const rs = records();
  if (!rs.length) return [];
  const byStart = new Map(rs.map(r => [Date.parse(r.event.timestamps.period_start), r]));
  const newest = Math.floor(Date.now() / H) * H;
  const oldest = Math.min(...byStart.keys());
  const out: Slot[] = [];
  for (let t = newest; t >= oldest && out.length < limit; t -= H) {
    const r = byStart.get(t);
    out.push(r ? toPublic(r) : { forecast_id: null, period_start: new Date(t).toISOString(), period_end: new Date(t + H).toISOString(), missed: true });
  }
  return out;
}

const scored = (r: ForecastRecord) => r.outcome?.status === "CORRECT" || r.outcome?.status === "INCORRECT";
const actualDir = (r: ForecastRecord): "UP" | "DOWN" | null => {
  const c = r.outcome?.close_price, ref = r.event.market.reference_price;
  return c == null || ref == null || c === ref ? null : c > ref ? "UP" : "DOWN";
};
// Entry signal: the model filter passed and the first 15 minutes went the forecast's way (lib/signal.ts).
const entryAllowed = (r: ForecastRecord) => entrySignal(r) === true;
const ratio = (a: number, b: number) => (b ? +(a / b).toFixed(4) : null);

/** windowHours = null means all history. */
export function stats(windowHours: number | null = 72) {
  const all = records();
  const since = windowHours == null ? -Infinity : Date.now() - windowHours * H;
  const inWindow = all.filter(r => Date.parse(r.event.timestamps.period_start) >= since);
  // Only forecasts that arrived within 2 minutes of the hour are scored; late ones stay visible but count as published late.
  const rs = inWindow.filter(publishedOnTime), late = inWindow.length - rs.length;
  const resolved = rs.filter(scored);
  const correct = resolved.filter(r => r.outcome!.status === "CORRECT").length;
  const firstStart = inWindow.length ? Math.min(...inWindow.map(r => Date.parse(r.event.timestamps.period_start))) : null;
  const span = firstStart == null ? 0 : Math.ceil((Date.now() - firstStart) / H);
  const expected = windowHours == null ? span : Math.min(windowHours, span);

  const proofs = rs.map(proofState);
  const verifiedRs = rs.filter((_, i) => proofs[i] === "VERIFIED");
  const verifiedResolved = verifiedRs.filter(scored);
  const filtered = rs.filter(entryAllowed), filteredResolved = filtered.filter(scored);

  // Balanced accuracy: mean recall over the hours that actually closed up and down.
  const upHours = resolved.filter(r => actualDir(r) === "UP"), downHours = resolved.filter(r => actualDir(r) === "DOWN");
  const recUp = ratio(upHours.filter(r => r.outcome!.status === "CORRECT").length, upHours.length);
  const recDown = ratio(downHours.filter(r => r.outcome!.status === "CORRECT").length, downHours.length);

  // Simple baselines on the same hours: trend = repeat the previous hour's actual move, countertrend = the opposite.
  const byStart = new Map(all.map(r => [Date.parse(r.event.timestamps.period_start), r]));
  let base = 0, trendHit = 0;
  for (const r of resolved) {
    const prev = byStart.get(Date.parse(r.event.timestamps.period_start) - H), a = actualDir(r), p = prev ? actualDir(prev) : null;
    if (!a || !p) continue;
    base++; if (p === a) trendHit++;
  }

  // CoinGecko positioning split: how the forecast did when derivatives traders were crowded with it, against it, or balanced.
  // Each forecast is matched with the CoinGecko reading taken before its hour began.
  const cg = { WITH: [0, 0], AGAINST: [0, 0], BALANCED: [0, 0] } as Record<"WITH" | "AGAINST" | "BALANCED", [number, number]>;
  const cgFilt = [0, 0];
  for (const r of resolved) {
    const snap = snapshotBefore(r.event.timestamps.period_start), rel = snap ? crowdVs(snap.positioning, r.event.prediction.direction) : null;
    if (!rel) continue;
    const hit = r.outcome!.status === "CORRECT" ? 1 : 0;
    cg[rel][0]++; cg[rel][1] += hit;
    if (entryAllowed(r) && rel !== "WITH") { cgFilt[0]++; cgFilt[1] += hit; }
  }
  const split = (k: keyof typeof cg) => ({ resolved: cg[k][0], accuracy: ratio(cg[k][1], cg[k][0]) });

  return {
    window_hours: windowHours,
    expected_slots: expected,
    published: inWindow.length,
    published_late: late,
    missed: Math.max(0, expected - inWindow.length),
    resolved: resolved.length,
    correct,
    incorrect: resolved.length - correct,
    flat: rs.filter(r => r.outcome?.status === "FLAT").length,
    pending: rs.filter(r => !r.outcome || r.outcome.status === "PENDING").length,
    direction_accuracy: ratio(correct, resolved.length),
    verified_on_chain: verifiedRs.length,
    late_on_chain: inWindow.map(proofState).filter(p => p === "LATE").length,
    verified_accuracy: ratio(verifiedResolved.filter(r => r.outcome!.status === "CORRECT").length, verifiedResolved.length),
    verified_resolved: verifiedResolved.length,
    filtered_accuracy: ratio(filteredResolved.filter(r => r.outcome!.status === "CORRECT").length, filteredResolved.length),
    filtered_resolved: filteredResolved.length,
    signal_coverage: ratio(filtered.length, rs.length),
    entry_signals: filtered.length,
    balanced_accuracy: recUp != null && recDown != null ? +((recUp + recDown) / 2).toFixed(4) : null,
    publication_coverage: ratio(rs.length, expected), // on time only
    onchain_coverage: ratio(verifiedRs.length, expected),
    baseline: { hours: base, trend: ratio(trendHit, base), countertrend: ratio(base - trendHit, base) },
    coingecko: { hours: cg.WITH[0] + cg.AGAINST[0] + cg.BALANCED[0], with_crowd: split("WITH"), against_crowd: split("AGAINST"), balanced: split("BALANCED"),
      entry_not_crowded: { resolved: cgFilt[0], accuracy: ratio(cgFilt[1], cgFilt[0]) } },
    signals: signalStats(inWindow),
    mode: mode(),
  };
}
