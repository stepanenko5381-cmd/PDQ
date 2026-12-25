// The site: one HTML document (web/v2, built by scripts/build-v2.mjs) with this hour's state injected server-side.
import { toPublic } from "@/lib/dto";
import { latest, prepare, records, stats } from "@/lib/feed";
import { config } from "@/lib/config";
import { LEGAL } from "@/lib/legal";
import { publishedOnTime } from "@/lib/proof";
import { V2_HTML } from "@/generated/v2-html";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CSP = "default-src 'none'; connect-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; font-src data:; manifest-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";

export async function GET() {
  await prepare();
  // Archive rows of the current engine (since PDQ_STATS_SINCE): on time, resolved. [hour, up, filter|null, 15-minute check|null, ref, close, correct|null, proof, Telegram publication time|null]
  const rows = records().filter(r => r.source !== "mock" && publishedOnTime(r)).map(toPublic)
    .filter(f => (f.direction === "UP" || f.direction === "DOWN") && ["CORRECT", "INCORRECT", "FLAT"].includes(f.outcome.status) && Number.isFinite(f.reference_price) && Number.isFinite(f.outcome.close_price))
    .map(f => [f.period_start.slice(0, 13).replace("T", " "), +(f.direction === "UP"), f.filter_passed == null ? null : +f.filter_passed, f.m15_check === "CONFIRMED" ? 1 : f.m15_check === "NOT_CONFIRMED" ? 0 : null, f.reference_price, f.outcome.close_price, f.outcome.status === "FLAT" ? null : +(f.outcome.status === "CORRECT"), f.proof_state, f.source === "telegram" ? f.received_at.slice(11, 19) : null]);
  const r = latest();
  const feed = { latest: r ? toPublic(r) : null, stale: r ? Date.parse(r.event.timestamps.period_end) <= Date.now() : null, stats: stats(null), updated: Date.now() };
  const inject = JSON.stringify({ rows, since: config.statsSince, feed, legal: LEGAL, offer: { network: config.network, usd: config.priceUsd, days: config.accessDays, ttl: config.quoteTtlSec, enabled: !!config.treasury } }).replaceAll("<", "\\u003c");
  return new Response(V2_HTML.replace("/*SERVER*/null", () => inject), {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "Content-Security-Policy": CSP, "Referrer-Policy": "strict-origin-when-cross-origin", "X-Content-Type-Options": "nosniff" },
  });
}
