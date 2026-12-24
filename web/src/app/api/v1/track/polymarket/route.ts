import { json } from "@/lib/http";
import { config } from "@/lib/config";
import { betSummary, PM_PROFILE, PM_WALLET, realBets } from "@/lib/polymarket";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Real-money bets of the public Polymarket account @pred-iq since the current engine started, newest first. Row layout in lib/polymarket.ts. */
export async function GET() {
  const { bets: all, live, updated } = await realBets();
  const since = config.statsSince.slice(0, 13).replace("T", " "), bets = all.filter(b => b[0] >= since);
  return json({ profile: PM_PROFILE, wallet: PM_WALLET, source: live ? "polymarket_data_api" : "saved_export", updated, since: config.statsSince, summary: betSummary(bets), bets },
    200, { "Cache-Control": "public, max-age=60" });
}
