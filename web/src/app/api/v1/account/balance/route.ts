import { isEvm } from "@/lib/account";
import { config } from "@/lib/config";
import { err, json, noStore } from "@/lib/http";
import { currentWallet } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ETH_RPC = process.env.ETH_RPC_URL ?? "https://ethereum-rpc.publicnode.com";

/** Native balance of the signed-in wallet: ETH on Ethereum mainnet, SOL on the configured Solana network. */
export async function GET() {
  const owner = await currentWallet();
  if (!owner) return err(401, "not_signed_in", "Sign in required");
  const eth = isEvm(owner);
  try {
    const r = await fetch(eth ? ETH_RPC : config.rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: eth ? "eth_getBalance" : "getBalance", params: eth ? [owner, "latest"] : [owner, { commitment: "finalized" }] }) });
    const d = await r.json();
    const value = eth ? Number(BigInt(d.result)) / 1e18 : d.result.value / 1e9;
    return json({ value: +value.toFixed(6), unit: eth ? "ETH" : "SOL", network: eth ? "ethereum" : config.network }, 200, noStore);
  } catch { return err(503, "rpc_unavailable", "RPC unavailable"); }
}
