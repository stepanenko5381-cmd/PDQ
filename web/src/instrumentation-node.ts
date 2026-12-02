// Samples the CoinGecko market context every 5 minutes so each forecast hour has a reading taken before it starts.
import { context } from "./lib/coingecko";

if (process.env.PDQ_CONTEXT_SAMPLER !== "off") {
  const tick = () => context().catch(() => undefined);
  setTimeout(tick, 5_000);
  setInterval(tick, 5 * 60_000);
}
