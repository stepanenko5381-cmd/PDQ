import { Connection, PublicKey, SystemProgram, Transaction } from "@solana/web3.js";
import { config } from "@/lib/config";
import { err, json, noStore, sameOrigin } from "@/lib/http";
import { currentWallet } from "@/lib/session";
import { read } from "@/lib/store";

export const runtime = "nodejs";

/** The unsigned transfer for an open quote, serialized for the wallet to sign and send (Wallet Standard takes raw bytes). */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return err(403, "bad_origin");
  const wallet = await currentWallet();
  if (!wallet) return err(401, "not_signed_in");
  if (wallet.startsWith("0x")) return err(400, "solana_wallet_required", "Early Access is paid in SOL: sign in with a Solana wallet");
  const { quote_id } = await req.json().catch(() => ({}));
  const q = typeof quote_id === "string" ? read(db => db.quotes[quote_id]) : null;
  if (!q || q.wallet !== wallet) return err(404, "unknown_quote");
  if (q.status !== "OPEN" || Date.parse(q.expires_at) < Date.now()) return err(410, "quote_closed", "This quote has expired. Request a new one.");
  try {
    const payer = new PublicKey(wallet);
    const ix = SystemProgram.transfer({ fromPubkey: payer, toPubkey: new PublicKey(q.treasury), lamports: q.lamports });
    ix.keys.push({ pubkey: new PublicKey(q.reference), isSigner: false, isWritable: false }); // one-time reference the server matches on
    const { blockhash, lastValidBlockHeight } = await new Connection(config.rpcUrl, "confirmed").getLatestBlockhash("confirmed");
    const t = new Transaction({ feePayer: payer, blockhash, lastValidBlockHeight }).add(ix);
    const transaction = t.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64");
    return json({ transaction, chain: `solana:${config.network === "mainnet-beta" ? "mainnet" : config.network}` }, 200, noStore);
  } catch { return err(503, "rpc_unavailable", "Solana RPC unavailable. Try again."); }
}
