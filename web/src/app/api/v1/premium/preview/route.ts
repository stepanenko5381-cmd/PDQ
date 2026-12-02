import { toPremium } from "@/lib/dto";
import { latest, mode, prepare } from "@/lib/feed";
import { json, noStore } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The full analytics of the current hour, open to everyone only while the site runs the demo simulator.
// Once the engine is live this returns null and premium data stays behind the subscription.
export async function GET() {
  await prepare();
  if (mode() !== "demo") return json({ forecast: null, demo: false }, 200, noStore);
  const r = latest();
  return json({ forecast: r ? toPremium(r) : null, demo: true }, 200, noStore);
}
