import { config } from "@/lib/config";
import { json, noStore } from "@/lib/http";
import { currentWallet } from "@/lib/session";
import { subscriptionOf } from "@/lib/subscription";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  const wallet = await currentWallet();
  return json({ wallet, network: config.network, subscription: wallet ? subscriptionOf(wallet) : null }, 200, noStore);
}
