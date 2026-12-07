// Reference client for the engine side: sends one event to /api/v1/ingest/events with HMAC.
// Usage: node --env-file=.env.local scripts/send-event.mjs [path/to/event.json] [--now]
//   --now   rewrites ids and timestamps to the current hour (handy for testing)
//   --test  marks it system.environment="test": checked and logged by the server, never stored
import crypto from "node:crypto"; import fs from "node:fs";
const BASE = process.env.PDQ_BASE ?? "http://localhost:3000";
const file = process.argv.find(a => a.endsWith(".json")) ?? new URL("../../docs/samples/forecast.created.json", import.meta.url).pathname;
const ev = JSON.parse(fs.readFileSync(file, "utf8"));
if (process.argv.includes("--now")) {
  const start = Math.floor(Date.now() / 3.6e6) * 3.6e6, iso = t => new Date(t).toISOString().replace(".000Z", "Z");
  const d = new Date(start).toISOString();
  ev.forecast_id = `BTC-H1-${d.slice(0, 10).replace(/-/g, "")}-${d.slice(11, 13)}00`;
  ev.event_id = `${ev.forecast_id}-${ev.event_type === "forecast.m15_updated" ? "M15" : "CREATE"}`;
  ev.timestamps = { generated_at: iso(start + 4000), period_start: iso(start), period_end: iso(start + 3.6e6) };
}
if (process.argv.includes("--test")) ev.system = { ...ev.system, environment: "test" };
const body = JSON.stringify(ev), ts = String(Math.floor(Date.now() / 1000));
const sig = crypto.createHmac("sha256", process.env.PDQ_INGEST_SECRET).update(`${ts}.${body}`).digest("hex");
const r = await fetch(`${BASE}/api/v1/ingest/events`, { method: "POST", headers: { "content-type": "application/json", "x-pdq-timestamp": ts, "x-pdq-signature": sig }, body });
console.log(r.status, await r.text());
