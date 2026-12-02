// What the site shows: engine records when the engine has ever published, demo records otherwise.
// In engine mode every expected hourly slot appears, so a missed hour is visible instead of silently absent.
import { config } from "./config";
import { toPublic } from "./dto";
import { ensureMock } from "./mock";
import { resolvePending } from "./outcome";
import { read } from "./store";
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
  const m = mode();
  return read(db => Object.values(db.forecasts))
    .filter(r => (m === "engine" ? r.source === "engine" : r.source === "mock"))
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

export function stats(windowHours = 72) {
  const since = Date.now() - windowHours * H;
  const rs = records().filter(r => Date.parse(r.event.timestamps.period_start) >= since);
  const resolved = rs.filter(r => r.outcome && (r.outcome.status === "CORRECT" || r.outcome.status === "INCORRECT"));
  const correct = resolved.filter(r => r.outcome!.status === "CORRECT").length;
  const expected = Math.min(windowHours, rs.length ? Math.ceil((Date.now() - Math.min(...rs.map(r => Date.parse(r.event.timestamps.period_start)))) / H) : 0);
  return {
    window_hours: windowHours,
    expected_slots: expected,
    published: rs.length,
    missed: Math.max(0, expected - rs.length),
    resolved: resolved.length,
    correct,
    incorrect: resolved.length - correct,
    flat: rs.filter(r => r.outcome?.status === "FLAT").length,
    pending: rs.filter(r => !r.outcome || r.outcome.status === "PENDING").length,
    direction_accuracy: resolved.length ? +(correct / resolved.length).toFixed(4) : null,
    verified_on_chain: rs.filter(r => r.proof?.status === "ON_CHAIN_VERIFIED").length,
    mode: mode(),
  };
}
