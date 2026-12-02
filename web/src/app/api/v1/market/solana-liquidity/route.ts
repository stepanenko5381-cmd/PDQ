import { json } from "@/lib/http";
import { solanaLiquidity } from "@/lib/solana-pools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// BTC liquidity on Solana (CoinGecko onchain): largest cbBTC / wBTC pools and measured execution cost by trade size.
export async function GET() {
  return json(await solanaLiquidity(), 200, { "Cache-Control": "public, max-age=60" });
}
