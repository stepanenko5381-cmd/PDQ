// Server-side configuration. Never import from client components.
const env = (k: string, d?: string) => process.env[k] ?? d;

export const config = {
  network: env("SOLANA_NETWORK", "devnet") as "devnet" | "mainnet-beta",
  rpcUrl: env("SOLANA_RPC_URL", "https://api.devnet.solana.com")!,
  treasury: env("PDQ_TREASURY_ADDRESS", ""),
  priceUsd: Number(env("PDQ_PRICE_USD", "10")),
  accessDays: Number(env("PDQ_ACCESS_DAYS", "30")),
  quoteTtlSec: Number(env("PDQ_QUOTE_TTL_SEC", "600")),
  ingestSecret: env("PDQ_INGEST_SECRET", ""),
  sessionSecret: env("PDQ_SESSION_SECRET", ""),
  mockMode: env("PDQ_MOCK_MODE", "1") === "1",
  appDomain: env("PDQ_APP_DOMAIN", "localhost:3000"),
  dataDir: env("PDQ_DATA_DIR", ".data"),
  // First hour of the current engine. Earlier forecasts stay in storage but are left out of every public list and statistic.
  statsSince: env("PDQ_STATS_SINCE", "2026-12-18T18:00:00Z")!,
  // First hour the current engine delivered straight to the site. The hours before it come from Telegram.
  siteSince: "2026-12-20T08:00:00Z",
  marketDataBase: env("PDQ_MARKET_DATA_BASE", "https://data-api.binance.vision"),
};

export function requireSecret(name: "ingestSecret" | "sessionSecret"): string {
  const v = config[name];
  if (!v || v.length < 32) throw new Error(`${name} is not configured (min 32 chars)`);
  return v;
}
