import { json } from "@/lib/http";
import { betSummary, PM_PROFILE, PM_WALLET, realBets } from "@/lib/polymarket";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Every real-money bet of the public Polymarket account @pred-iq, newest first. Row layout in lib/polymarket.ts. */
export async function GET() {
  const { bets, live, updated } = await realBets();
  return json({ profile: PM_PROFILE, wallet: PM_WALLET, source: live ? "polymarket_data_api" : "saved_export", updated, summary: betSummary(bets), bets },
    200, { "Cache-Control": "public, max-age=60" });
}
