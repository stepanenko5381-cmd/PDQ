import { config } from "@/lib/config";
import { toPremium } from "@/lib/dto";
import { err, json, noStore } from "@/lib/http";
import { ensureMock } from "@/lib/mock";
import { currentWallet } from "@/lib/session";
import { read } from "@/lib/store";
import { subscriptionOf } from "@/lib/subscription";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const wallet = await currentWallet();
  if (!wallet) return err(401, "not_signed_in");
  const sub = subscriptionOf(wallet);
  if (!sub.active) return json({ error: "subscription_required", subscription: sub }, 402, noStore);
  if (config.mockMode) await ensureMock();
  const latest = read(db => Object.values(db.forecasts).sort((a, b) => b.forecast_id.localeCompare(a.forecast_id))[0]);
  return json({ forecast: latest ? toPremium(latest) : null, subscription: sub }, 200, noStore);
}
