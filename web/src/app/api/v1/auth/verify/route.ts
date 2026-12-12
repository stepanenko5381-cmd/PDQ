import { cookies } from "next/headers";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { PublicKey } from "@solana/web3.js";
import { NextResponse } from "next/server";
import { err, noStore, sameOrigin } from "@/lib/http";
import { CHALLENGE_COOKIE, cookieOpts, issueSession, SESSION_COOKIE } from "@/lib/session";
import { tx } from "@/lib/store";
import { subscriptionOf } from "@/lib/subscription";
import { recoverPersonalSign } from "@/lib/evm";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return err(403, "bad_origin");
  // Solana: base58 signature (or base64 with encoding "base64"). Ethereum: personal_sign hex. `wallet` may be omitted: the nonce names it.
  const body = await req.json().catch(() => ({}));
  const { nonce, signature, encoding } = body ?? {}; let { wallet } = body ?? {};
  if (typeof nonce !== "string" || typeof signature !== "string" || (wallet != null && typeof wallet !== "string")) return err(400, "bad_request");

  const jar = await cookies();
  if (!/^[a-f0-9]{32}$/.test(nonce) || signature.length > 160 || jar.get(CHALLENGE_COOKIE)?.value !== nonce) return err(401, "restart_sign_in");
  // Consume the nonce atomically (single use), even if verification fails.
  const n = tx(db => {
    const x = db.nonces[nonce];
    if (!x || x.used) return null;
    x.used = true;
    return { ...x };
  });
  if (!n) return err(401, "unknown_or_used_nonce");
  if (Date.parse(n.expires_at) < Date.now()) return err(401, "nonce_expired");
  if (wallet != null && wallet !== n.wallet) return err(401, "wallet_mismatch");
  wallet = n.wallet;

  let ok = false;
  try {
    ok = wallet.startsWith("0x") ? recoverPersonalSign(n.message, signature) === wallet
      : nacl.sign.detached.verify(new TextEncoder().encode(n.message), encoding === "base64" ? Buffer.from(signature, "base64") : bs58.decode(signature), new PublicKey(wallet).toBytes());
  } catch { ok = false; }
  if (!ok) return err(401, "bad_signature");

  const s = issueSession(wallet, jar.get(SESSION_COOKIE)?.value);
  const res = NextResponse.json({ wallet, subscription: subscriptionOf(wallet) }, { headers: noStore });
  res.cookies.set(SESSION_COOKIE, s.value, cookieOpts(s.maxAge));
  res.cookies.set(CHALLENGE_COOKIE, "", cookieOpts(0));
  return res;
}
