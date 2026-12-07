import crypto from "node:crypto";
import { requireSecret } from "@/lib/config";
import { err, json } from "@/lib/http";
import { read, tx, type IngestAttempt } from "@/lib/store";
import type { ForecastEvent } from "@/lib/types";

export const runtime = "nodejs";
const MAX_SKEW_SEC = 60;

function verifyHmac(ts: string | null, sig: string | null, body: string): boolean {
  if (!ts || !sig || !/^\d+$/.test(ts)) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > MAX_SKEW_SEC) return false;
  const expected = crypto.createHmac("sha256", requireSecret("ingestSecret")).update(`${ts}.${body}`).digest("hex");
  return sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

function validate(e: ForecastEvent): string | null {
  if (!e || typeof e !== "object") return "body";
  if (!["forecast.created", "forecast.m15_updated", "forecast.unavailable"].includes(e.event_type)) return "event_type";
  if (typeof e.event_id !== "string" || !e.event_id) return "event_id";
  if (!/^BTC-H1-\d{8}-\d{2}00$/.test(e.forecast_id ?? "")) return "forecast_id";
  const s = Date.parse(e.timestamps?.period_start), en = Date.parse(e.timestamps?.period_end);
  if (!(s % 3_600_000 === 0 && en - s === 3_600_000)) return "timestamps.period";
  if (e.event_type === "forecast.created" && !["UP", "DOWN"].includes(e.prediction?.direction as string)) return "prediction.direction";
  return null;
}

/** Keep a short, public-safe record of every attempt (see /api/v1/ingest/status). */
// Unsigned rejections only touch memory (saved with the next write), so anonymous requests cannot make the server write to disk.
function log(a: Omit<IngestAttempt, "at">, signed = true) {
  const at: IngestAttempt = { at: new Date().toISOString(), ...a };
  (signed ? tx : read)(db => {
    const l = db.ingest ??= { accepted: 0, duplicates: 0, rejected: 0, since: at.at, recent: [] };
    if (a.status >= 400) { l.rejected++; l.last_rejected = at; }
    else if (a.result === "duplicate") l.duplicates++;
    else if (a.result === "test_ok") l.tests = (l.tests ?? 0) + 1;
    else { l.accepted++; l.last_accepted = at; }
    l.recent = [at, ...l.recent].slice(0, 20);
  });
}
const ids = (e: Partial<ForecastEvent> | null) => e && typeof e === "object"
  ? { event_type: typeof e.event_type === "string" ? e.event_type.slice(0, 40) : undefined, event_id: typeof e.event_id === "string" ? e.event_id.slice(0, 80) : undefined,
      forecast_id: typeof e.forecast_id === "string" ? e.forecast_id.slice(0, 40) : undefined } : {};

export async function POST(req: Request) {
  const body = await req.text();
  if (body.length > 64_000) { log({ status: 413, result: "too_large" }, false); return err(413, "too_large"); }
  const ts = req.headers.get("x-pdq-timestamp");
  if (!verifyHmac(ts, req.headers.get("x-pdq-signature"), body)) {
    // Say which part failed, so the engine side can fix it; the reason never reveals the secret.
    const reason = !ts || !/^\d+$/.test(ts) ? "missing_timestamp" : Math.abs(Date.now() / 1000 - Number(ts)) > MAX_SKEW_SEC ? "clock_skew_over_60s" : "bad_signature";
    log({ status: 401, result: reason }, false);
    return err(401, reason);
  }
  let e: ForecastEvent;
  try { e = JSON.parse(body); } catch { log({ status: 400, result: "bad_json" }); return err(400, "bad_json"); }
  const bad = validate(e);
  if (bad) { log({ status: 422, result: `invalid:${bad}`, ...ids(e) }); return err(422, "invalid", bad); }

  // Dry run: a signed, valid event marked as a test is checked and logged but not stored, so testing never switches the site to engine mode.
  if (e.system?.environment === "test") { log({ status: 200, result: "test_ok", ...ids(e) }); return json({ ok: true, test: true, stored: false }); }

  const now = new Date().toISOString();
  const result = tx(db => {
    const cur = db.forecasts[e.forecast_id];
    if (cur?.source === "engine" && cur.revisions.includes(e.event_id)) return { status: 200, body: { ok: true, duplicate: true } };

    if (e.event_type === "forecast.created" || e.event_type === "forecast.unavailable") {
      if (cur && cur.source === "engine") return { status: 409, body: { error: "slot_exists", message: "Forecast already created; direction is immutable" } };
      if (e.event_type === "forecast.unavailable") e.prediction = { ...(e.prediction ?? {}), direction: null } as ForecastEvent["prediction"];
      db.forecasts[e.forecast_id] = { forecast_id: e.forecast_id, event: e, revisions: [e.event_id], received_at: now, source: "engine" };
      return { status: 201, body: { ok: true } };
    }
    // m15 update: only premium decision fields may change
    if (!cur || cur.source !== "engine") return { status: 404, body: { error: "unknown_forecast" } };
    if (e.prediction?.direction && e.prediction.direction !== cur.event.prediction.direction)
      return { status: 409, body: { error: "direction_immutable" } };
    if (e.m15_confirmation) cur.event.m15_confirmation = e.m15_confirmation;
    if (e.trade_decision) cur.event.trade_decision = e.trade_decision;
    if (e.filters) cur.event.filters = e.filters;
    cur.revisions.push(e.event_id);
    return { status: 200, body: { ok: true } };
  });
  const b = result.body as { duplicate?: boolean; error?: string };
  log({ status: result.status, result: b.duplicate ? "duplicate" : b.error ?? (result.status === 201 ? "created" : "updated"), ...ids(e) });
  return json(result.body, result.status);
}
