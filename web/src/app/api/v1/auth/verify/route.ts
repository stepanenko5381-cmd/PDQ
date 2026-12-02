import bs58 from "bs58";
import nacl from "tweetnacl";
import { PublicKey } from "@solana/web3.js";
import { NextResponse } from "next/server";
import { err, noStore, sameOrigin } from "@/lib/http";
import { cookieOpts, issueSession, SESSION_COOKIE } from "@/lib/session";
import { tx } from "@/lib/store";
import { subscriptionOf } from "@/lib/subscription";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return err(403, "bad_origin");
  const { wallet, nonce, signature } = await req.json().catch(() => ({}));
  if (typeof wallet !== "string" || typeof nonce !== "string" || typeof signature !== "string") return err(400, "bad_request");

  // Consume the nonce atomically (single use), even if verification fails.
  const n = tx(db => {
    const x = db.nonces[nonce];
    if (!x || x.used) return null;
    x.used = true;
    return { ...x };
  });
  if (!n) return err(401, "unknown_or_used_nonce");
  if (Date.parse(n.expires_at) < Date.now()) return err(401, "nonce_expired");
  if (n.wallet !== wallet) return err(401, "wallet_mismatch");

  let ok = false;
  try {
    ok = nacl.sign.detached.verify(new TextEncoder().encode(n.message), bs58.decode(signature), new PublicKey(wallet).toBytes());
  } catch { ok = false; }
  if (!ok) return err(401, "bad_signature");

  const s = issueSession(wallet);
  const res = NextResponse.json({ wallet, subscription: subscriptionOf(wallet) }, { headers: noStore });
  res.cookies.set(SESSION_COOKIE, s.value, cookieOpts(s.maxAge));
  return res;
}
