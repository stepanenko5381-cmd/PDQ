import { CHALLENGE_COOKIE, cookieOpts } from "@/lib/session";
import crypto from "node:crypto";
import { PublicKey } from "@solana/web3.js";
import { config } from "@/lib/config";
import { err, json, noStore, sameOrigin } from "@/lib/http";
import { tx } from "@/lib/store";
import { checksum, isEvmAddress } from "@/lib/evm";

export const runtime = "nodejs";
const TTL_MS = 5 * 60_000;

export async function POST(req: Request) {
  if (!sameOrigin(req)) return err(403, "bad_origin");
  const body = await req.json().catch(() => ({}));
  if (typeof body?.wallet !== "string" || body.wallet.length > 64) return err(400, "bad_wallet");
  const eth = body.network === "ethereum";
  let wallet: string = body.wallet;
  if (eth) { if (!isEvmAddress(wallet)) return err(400, "bad_wallet"); wallet = checksum(wallet); }
  else { try { if (new PublicKey(wallet).toBase58() !== wallet) throw Error(); } catch { return err(400, "bad_wallet"); } }
  const nonce = crypto.randomBytes(16).toString("hex");
  const issued = new Date(), exp = new Date(issued.getTime() + TTL_MS);
  const message = [
    `${config.appDomain} wants you to sign in with your ${eth ? "Ethereum" : "Solana"} account:`,
    wallet,
    "",
    "Sign in to PDQ. This request does not trigger a transaction or cost any fees.",
    "",
    `URI: https://${config.appDomain}`,
    "Version: 1",
    `Chain ID: ${eth ? "1" : config.network === "mainnet-beta" ? "mainnet" : config.network}`,
    `Nonce: ${nonce}`,
    `Issued At: ${issued.toISOString()}`,
    `Expiration Time: ${exp.toISOString()}`,
  ].join("\n");
  const accepted = tx(db => {
    for (const [k, n] of Object.entries(db.nonces)) if (Date.parse(n.expires_at) < Date.now()) delete db.nonces[k];
    const recent = Object.values(db.nonces);
    if (recent.length >= 2500 || recent.filter(n=>n.wallet===wallet).length >= 12) return false;
    db.nonces[nonce] = { nonce, wallet, message, expires_at: exp.toISOString(), used: false };
    return true;
  });
  if (!accepted) return err(429,"login_limit","Too many requests. Try again in five minutes.");
  const res = json({ nonce, message }, 200, noStore);
  res.cookies.set(CHALLENGE_COOKIE, nonce, cookieOpts(TTL_MS/1000));
  return res;
}
