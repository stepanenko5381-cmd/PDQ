// End-to-end API test. Wallet = local devnet keypair (stands in for Phantom/Solflare).
// Usage: node --env-file=.env.local scripts/e2e.mjs [--pay]
import fs from "node:fs"; import os from "node:os"; import crypto from "node:crypto";
import nacl from "tweetnacl"; import bs58 from "bs58";
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";

const BASE = process.env.PDQ_BASE ?? "http://localhost:3000";
const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(`${os.homedir()}/.config/pdq/test-user-devnet.json`))));
const wallet = kp.publicKey.toBase58();
let cookie = "", fails = 0;
const check = (name, ok, extra = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name} ${extra}`); if (!ok) fails++; };
async function call(path, { method = "GET", body, headers = {} } = {}) {
  const r = await fetch(BASE + path, { method, headers: { "content-type": "application/json", cookie, ...headers }, body: body && (typeof body === "string" ? body : JSON.stringify(body)) });
  const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
  return { status: r.status, cc: r.headers.get("cache-control"), body: await r.json().catch(() => null) };
}
function signed(body) {
  const ts = String(Math.floor(Date.now() / 1000)); const raw = JSON.stringify(body);
  return { body: raw, headers: { "x-pdq-timestamp": ts, "x-pdq-signature": crypto.createHmac("sha256", process.env.PDQ_INGEST_SECRET).update(`${ts}.${raw}`).digest("hex") } };
}

// --- public
const latest = await call("/api/v1/forecasts/latest");
check("public latest 200", latest.status === 200, latest.body?.forecast?.forecast_id);
const PREMIUM_KEYS = ["models", "ensembles", "trade_decision", "m15_confirmation", "filters", "market_analysis", "prediction"];
check("public latest has no premium keys", PREMIUM_KEYS.every(k => !(k in (latest.body?.forecast ?? {}))));
const hist = await call("/api/v1/forecasts/history?limit=5");
check("history 200 + stats", hist.status === 200 && hist.body.stats.published > 0, JSON.stringify(hist.body?.stats));
check("history items have no premium keys", hist.body.items.every(i => PREMIUM_KEYS.every(k => !(k in i))));
const kl = await call("/api/v1/market/klines?interval=1h&limit=3");
check("klines", kl.status === 200 && kl.body.klines.length === 3);

// --- ingest
const sample = JSON.parse(fs.readFileSync(new URL("../../docs/samples/forecast.created.json", import.meta.url)));
const start = Date.UTC(2026, 10, 1, 7); // a past slot, outside the mock window
const d = new Date(start).toISOString();
const id = `BTC-H1-${d.slice(0, 10).replace(/-/g, "")}-${d.slice(11, 13)}00`;
Object.assign(sample, { forecast_id: id, event_id: `${id}-CREATE-${Date.now()}` });
sample.timestamps = { generated_at: new Date(start + 4000).toISOString(), period_start: d, period_end: new Date(start + 3600e3).toISOString() };
check("ingest rejects bad HMAC", (await call("/api/v1/ingest/events", { method: "POST", body: sample, headers: { "x-pdq-timestamp": "1", "x-pdq-signature": "00" } })).status === 401);
let s = signed(sample); const c1 = await call("/api/v1/ingest/events", { method: "POST", ...s });
check("ingest create", [201, 409].includes(c1.status), String(c1.status));
s = signed(sample); check("ingest duplicate idempotent", (await call("/api/v1/ingest/events", { method: "POST", ...s })).status === 200);
const flip = { ...sample, event_id: sample.event_id + "-X", prediction: { ...sample.prediction, direction: "DOWN" } };
s = signed(flip); check("ingest cannot overwrite direction", (await call("/api/v1/ingest/events", { method: "POST", ...s })).status === 409);
const m15 = { ...sample, event_type: "forecast.m15_updated", event_id: sample.event_id + "-M15", m15_confirmation: { ...sample.m15_confirmation, status: "CONFIRMED", confirmed: true } };
s = signed(m15); check("ingest m15 update", (await call("/api/v1/ingest/events", { method: "POST", ...s })).status === 200);

// --- auth
check("premium without session 401", (await call("/api/v1/premium/latest")).status === 401);
const ch = await call("/api/v1/auth/challenge", { method: "POST", body: { wallet } });
check("challenge", ch.status === 200 && ch.body.message.includes(wallet));
const badSig = bs58.encode(nacl.sign.detached(new TextEncoder().encode(ch.body.message + "x"), kp.secretKey));
check("verify rejects wrong message signature", (await call("/api/v1/auth/verify", { method: "POST", body: { wallet, nonce: ch.body.nonce, signature: badSig } })).status === 401);
check("nonce is single-use", (await call("/api/v1/auth/verify", { method: "POST", body: { wallet, nonce: ch.body.nonce, signature: badSig } })).body?.error === "unknown_or_used_nonce");
const ch2 = await call("/api/v1/auth/challenge", { method: "POST", body: { wallet } });
const sig = bs58.encode(nacl.sign.detached(new TextEncoder().encode(ch2.body.message), kp.secretKey));
const v = await call("/api/v1/auth/verify", { method: "POST", body: { wallet, nonce: ch2.body.nonce, signature: sig } });
check("verify ok + cookie", v.status === 200 && cookie.startsWith("pdq_session="));
const me = await call("/api/v1/auth/me"); check("me", me.body.wallet === wallet, JSON.stringify(me.body.subscription));
const prem = await call("/api/v1/premium/latest");
check("premium gated", me.body.subscription.active ? prem.status === 200 : prem.status === 402, String(prem.status));
check("premium no-store", prem.cc?.includes("no-store"));
const saved = cookie; cookie = saved.replace(/.$/, c => (c === "A" ? "B" : "A"));
check("tampered cookie rejected", (await call("/api/v1/premium/latest")).status === 401); cookie = saved;

// --- payment
const q = await call("/api/v1/payments/quote", { method: "POST" });
check("quote", q.status === 200 && q.body.lamports > 0, `${q.body?.amount_sol} SOL @ ${q.body?.sol_usd}`);
check("verify rejects fake signature", [202, 402, 400].includes((await call("/api/v1/payments/verify", { method: "POST", body: { quote_id: q.body.id, signature: "1".repeat(88) } })).status));

if (process.argv.includes("--pay")) {
  const conn = new Connection(process.env.SOLANA_RPC_URL, "confirmed");
  const ix = SystemProgram.transfer({ fromPubkey: kp.publicKey, toPubkey: new PublicKey(q.body.treasury), lamports: q.body.lamports });
  ix.keys.push({ pubkey: new PublicKey(q.body.reference), isSigner: false, isWritable: false });
  const paySig = await sendAndConfirmTransaction(conn, new Transaction().add(ix), [kp]);
  console.log("      paid:", paySig);
  const before = (await call("/api/v1/auth/me")).body.subscription.expires_at;
  const pv = await call("/api/v1/payments/verify", { method: "POST", body: { quote_id: q.body.id, signature: paySig } });
  check("payment verified", pv.status === 200 && pv.body.subscription.active, JSON.stringify(pv.body));
  const pv2 = await call("/api/v1/payments/verify", { method: "POST", body: { quote_id: q.body.id, signature: paySig } });
  check("re-verify does not extend twice", pv2.body.subscription.expires_at === pv.body.subscription.expires_at);
  const q2 = await call("/api/v1/payments/quote", { method: "POST" });
  check("signature reuse on new quote rejected", (await call("/api/v1/payments/verify", { method: "POST", body: { quote_id: q2.body.id, signature: paySig } })).status === 409);
  const p2 = await call("/api/v1/premium/latest");
  check("premium unlocked after payment", p2.status === 200 && p2.body.forecast.models.length === 7);
  console.log("      expires before/after:", before, pv.body.subscription.expires_at);
}

check("logout", (await call("/api/v1/auth/logout", { method: "POST" })).status === 200);
cookie = ""; check("premium after logout 401", (await call("/api/v1/premium/latest")).status === 401);
console.log(fails ? `\n${fails} FAILED` : "\nALL PASSED"); process.exit(fails ? 1 : 0);
