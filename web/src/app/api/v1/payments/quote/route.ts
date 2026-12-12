import crypto from "node:crypto";
import { Keypair, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { config } from "@/lib/config";
import { err, json, noStore, sameOrigin } from "@/lib/http";
import { solUsd } from "@/lib/market";
import { currentWallet } from "@/lib/session";
import { tx } from "@/lib/store";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return err(403, "bad_origin");
  const wallet = await currentWallet();
  if (!wallet) return err(401, "not_signed_in");
  if (wallet.startsWith("0x")) return err(400, "solana_wallet_required", "Early Access is paid in SOL: sign in with a Solana wallet");
  if (!config.treasury) return err(503, "treasury_not_configured");
  let price: number;
  try { price = await solUsd(); } catch { return err(503, "price_unavailable"); }

  const lamports = Math.ceil((config.priceUsd / price) * LAMPORTS_PER_SOL);
  const reference = Keypair.generate().publicKey.toBase58();
  const now = new Date(), exp = new Date(now.getTime() + config.quoteTtlSec * 1000);
  const quote = {
    id: crypto.randomUUID(), wallet, reference, treasury: config.treasury, lamports, usd: config.priceUsd,
    sol_usd: price, network: config.network, created_at: now.toISOString(), expires_at: exp.toISOString(), status: "OPEN" as const,
  };
  tx(db => { db.quotes[quote.id] = quote; });

  const sol = (lamports / LAMPORTS_PER_SOL).toFixed(9).replace(/0+$/, "");
  const solanaPayUrl = `solana:${config.treasury}?amount=${sol}&reference=${reference}` +
    `&label=${encodeURIComponent("PDQ")}&message=${encodeURIComponent(`PDQ Early Access ${config.accessDays} days`)}`;
  return json({ ...quote, amount_sol: sol, access_days: config.accessDays, price_source: "binance_spot SOLUSDT", solana_pay_url: solanaPayUrl }, 200, noStore);
}
