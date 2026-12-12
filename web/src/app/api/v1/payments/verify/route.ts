import { Connection, PublicKey, type ParsedInstruction } from "@solana/web3.js";
import { config } from "@/lib/config";
import { err, json, noStore, sameOrigin } from "@/lib/http";
import { currentWallet } from "@/lib/session";
import { read, tx } from "@/lib/store";
import { subscriptionOf } from "@/lib/subscription";

export const runtime = "nodejs";
const DAY = 86_400_000;
const LATE_GRACE_MS = 120_000; // tx may land shortly after quote expiry

export async function POST(req: Request) {
  if (!sameOrigin(req)) return err(403, "bad_origin");
  const wallet = await currentWallet();
  if (!wallet) return err(401, "not_signed_in");
  if (wallet.startsWith("0x")) return err(400, "solana_wallet_required", "Early Access is paid in SOL: sign in with a Solana wallet");
  const { quote_id, signature } = await req.json().catch(() => ({}));
  if (typeof quote_id !== "string" || typeof signature !== "string" || !/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(signature)) return err(400, "bad_request");

  const q = read(db => db.quotes[quote_id]);
  if (!q || q.wallet !== wallet) return err(404, "unknown_quote");
  const used = read(db => db.payments[signature]);
  if (used) return used.quote_id === quote_id
    ? json({ ok: true, already_verified: true, subscription: subscriptionOf(wallet) }, 200, noStore)
    : err(409, "signature_already_used");
  if (q.status === "PAID") return err(409, "quote_already_paid");

  const conn = new Connection(config.rpcUrl, "confirmed");
  let t;
  try { t = await conn.getParsedTransaction(signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0 }); }
  catch { return json({ status: "PENDING", message: "RPC error, retry" }, 202, noStore); }
  if (!t) return json({ status: "PENDING", message: "Transaction not found yet" }, 202, noStore);
  if (t.meta?.err) return err(402, "transaction_failed");

  const keys = t.transaction.message.accountKeys.map(k => k.pubkey.toBase58());
  if (!keys.includes(q.reference)) return err(402, "reference_missing");
  const transfer = t.transaction.message.instructions.find((ix): ix is ParsedInstruction =>
    "parsed" in ix && ix.program === "system" && ix.parsed?.type === "transfer" &&
    ix.parsed.info.source === wallet && ix.parsed.info.destination === q.treasury &&
    Number(ix.parsed.info.lamports) >= q.lamports);
  if (!transfer) return err(402, "transfer_mismatch");
  if (t.blockTime && t.blockTime * 1000 > Date.parse(q.expires_at) + LATE_GRACE_MS) return err(402, "quote_expired");
  new PublicKey(wallet); // sanity

  const sub = tx(db => {
    if (db.payments[signature] || db.quotes[quote_id].status === "PAID") return null; // lost race: no double credit
    db.quotes[quote_id].status = "PAID";
    db.payments[signature] = { signature, quote_id, wallet, lamports: Number((transfer.parsed as { info: { lamports: number } }).info.lamports), verified_at: new Date().toISOString() };
    const prev = db.subscriptions[wallet] ? Date.parse(db.subscriptions[wallet].expires_at) : 0;
    const expires = new Date(Math.max(Date.now(), prev) + config.accessDays * DAY).toISOString();
    db.subscriptions[wallet] = { wallet, expires_at: expires, updated_at: new Date().toISOString() };
    return db.subscriptions[wallet];
  });
  if (!sub) return json({ ok: true, already_verified: true, subscription: subscriptionOf(wallet) }, 200, noStore);
  return json({ ok: true, subscription: subscriptionOf(wallet) }, 200, noStore);
}
