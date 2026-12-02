import { toPremium } from "@/lib/dto";
import { latest, prepare } from "@/lib/feed";
import { err, json, noStore } from "@/lib/http";
import { currentWallet } from "@/lib/session";
import { subscriptionOf } from "@/lib/subscription";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const wallet = await currentWallet();
  if (!wallet) return err(401, "not_signed_in");
  const sub = subscriptionOf(wallet);
  if (!sub.active) return json({ error: "subscription_required", subscription: sub }, 402, noStore);
  await prepare();
  const r = latest();
  return json({ forecast: r ? toPremium(r) : null, subscription: sub }, 200, noStore);
}
