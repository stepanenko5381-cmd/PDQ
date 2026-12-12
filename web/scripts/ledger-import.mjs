// Operator: import settled managed-account records into PDQ portfolios.
//   PDQ_LEDGER_SECRET=... node scripts/ledger-import.mjs settled.json [https://pdq.world]
// settled.json: [{ id, owner, stamp, kind: "deposit"|"withdrawal"|"trade", symbol, usd_cents, fee_cents }]
//   owner: Solana address or 0x Ethereum address; stamp: ms UTC; usd_cents signed (deposit > 0, withdrawal < 0, trade = gross realized); fee_cents >= 0.
// Idempotent: records with a known id are skipped; a known id with different content rejects the whole file.
import { readFileSync } from "node:fs";
const [file, base = "https://pdq.world"] = process.argv.slice(2);
const secret = process.env.PDQ_LEDGER_SECRET;
if (!file || !secret) { console.error("usage: PDQ_LEDGER_SECRET=... node scripts/ledger-import.mjs settled.json [base-url]"); process.exit(1); }
const r = await fetch(`${base}/api/v1/account/ledger`, { method: "POST", headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" }, body: readFileSync(file, "utf8") });
console.log(r.status, await r.text());
process.exit(r.ok ? 0 : 1);
