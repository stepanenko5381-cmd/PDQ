// Background jobs: CoinGecko market context every 5 minutes (each forecast hour gets a reading taken before it starts),
// and the long-run hourly BTC history (built once, topped up every 6 hours).
import { collectVerdicts } from "./lib/channel";
import { context } from "./lib/coingecko";
import { buildHistory } from "./lib/history";
import { collectChecks } from "./lib/signal";

// 15-minute check of every hour (Binance).
setTimeout(collectChecks, 3_000);
setInterval(collectChecks, 5_000);
// Signal filter verdict of every hour (Telegram).
setTimeout(collectVerdicts, 4_000);
setInterval(collectVerdicts, 5_000);

if (process.env.PDQ_CONTEXT_SAMPLER !== "off") {
  const tick = () => context().catch(() => undefined);
  setTimeout(tick, 5_000);
  setInterval(tick, 5 * 60_000);
  const hist = () => buildHistory().catch(e => console.error("btc history", e instanceof Error ? e.message : e));
  setTimeout(hist, 30_000);
  setInterval(hist, 30 * 60_000);
}
