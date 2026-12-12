import { isEvm, portfolio } from "@/lib/account";
import { config } from "@/lib/config";
import { err, json, noStore } from "@/lib/http";
import { sessionInfo } from "@/lib/session";
import { subscriptionOf } from "@/lib/subscription";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await sessionInfo();
  const owner = session?.wallet;
  if (!owner) return err(401, "not_signed_in", "Sign in required");
  const eth = isEvm(owner);
  return json({ session, owner, eth, network: eth ? "ethereum" : config.network, subscription: eth ? null : subscriptionOf(owner), ...portfolio(owner) }, 200, noStore);
}
