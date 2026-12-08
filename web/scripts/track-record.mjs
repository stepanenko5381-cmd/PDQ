// Builds src/data/track-record.json from the two public CSV files in public/data.
// Anyone can rerun it: node scripts/track-record.mjs
// engine-history.csv  : the engine's hourly log exported from its private infrastructure (direction, filter, M15, Binance open/close).
// polymarket-pred-iq.csv : every bet of the public Polymarket account @pred-iq, read from Polymarket's public Data API.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const csv = f => {
  const [head, ...lines] = readFileSync(join(root, "public/data", f), "utf8").trim().split(/\r?\n/);
  const cols = head.split(",");
  return lines.map(l => {
    const v = []; let cur = "", q = false;
    for (const ch of l) { if (ch === '"') q = !q; else if (ch === "," && !q) { v.push(cur); cur = ""; } else cur += ch; }
    v.push(cur);
    return Object.fromEntries(cols.map((c, i) => [c, v[i]]));
  });
};
const r4 = x => Math.round(x * 10000) / 10000, r2 = x => Math.round(x * 100) / 100;

/* engine log */
const H = csv("engine-history.csv").filter(r => r.actual === "UP" || r.actual === "DOWN");
const acc = rs => ({ n: rs.length, correct: rs.filter(r => r.correct === "1").length, accuracy: rs.length ? r4(rs.filter(r => r.correct === "1").length / rs.length) : null });
const filt = rs => rs.filter(r => r.filter_pass === "1"), conf = rs => filt(rs).filter(r => r.m15_confirm === "1");
const months = [...new Set(H.map(r => r.hour_start_utc.slice(0, 7)))].sort();
const engine = {
  from: H[0].hour_start_utc, to: H.at(-1).hour_end_utc, hours: H.length,
  all: acc(H), filtered: { ...acc(filt(H)), coverage: r4(filt(H).length / H.length) }, confirmed: { ...acc(conf(H)), coverage: r4(conf(H).length / H.length) },
  months: months.map(m => { const rs = H.filter(r => r.hour_start_utc.startsWith(m)); return { month: m, all: acc(rs), filtered: acc(filt(rs)), confirmed: acc(conf(rs)) }; }),
  // One character per hour from `from`, for the hour map: bit 1 = correct, bit 2 = passed the filter, bit 4 = filter + M15 confirmed; "-" = no scored result.
  cells: (() => { const by = new Map(H.map(r => [r.hour_start_utc, r])); const t0 = Date.parse(H[0].hour_start_utc), t1 = Date.parse(H.at(-1).hour_start_utc); let s = "";
    for (let t = t0; t <= t1; t += 3_600_000) { const r = by.get(new Date(t).toISOString().slice(0, 19) + "Z"); s += r ? String((r.correct === "1" ? 1 : 0) | (r.filter_pass === "1" ? 2 : 0) | (r.filter_pass === "1" && r.m15_confirm === "1" ? 4 : 0)) : "-"; }
    return s; })(),
};

/* Polymarket account */
const P = csv("polymarket-pred-iq.csv");
const sum = (rs, k) => rs.reduce((a, r) => a + +r[k], 0);
const book = rs => ({ n: rs.length, won: rs.filter(r => r.won === "1").length, win_rate: rs.length ? r4(rs.filter(r => r.won === "1").length / rs.length) : null, staked: r2(sum(rs, "stake_usdc")), pnl: r2(sum(rs, "pnl_usdc")) });
const pm = [...new Set(P.map(r => r.hour_start_utc.slice(0, 7)))].sort();
const matched = P.filter(r => r.engine_forecast);
const polymarket = {
  profile: "https://polymarket.com/@pred-iq", wallet: "0x75b159e760f6fcc9ff00f96449160736e1fad32e",
  from: P[0].hour_start_utc, to: P.at(-1).hour_start_utc, ...book(P),
  avg_entry_price: r4(sum(P, "stake_usdc") / sum(P, "shares")),
  months: pm.map(m => ({ month: m, ...book(P.filter(r => r.hour_start_utc.startsWith(m))) })),
  entry_early: book(P.filter(r => +r.entry_minute >= 0 && +r.entry_minute < 10)),
  entry_m15: book(P.filter(r => +r.entry_minute >= 10)),
  engine_match: { overlap: matched.length, same_side: matched.filter(r => r.engine_forecast === r.side).length },
};

writeFileSync(join(root, "src/data/track-record.json"), JSON.stringify({ engine, polymarket }, null, 1) + "\n");
console.log(JSON.stringify({ engine: { ...engine, months: engine.months.length }, polymarket: { ...polymarket, months: polymarket.months.length } }, null, 1));
