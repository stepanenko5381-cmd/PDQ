// Policy texts shown on the site (#terms, #privacy, #risk, #refunds). Version 1.0, 12 December 2026.
// The operating entity, registered address and governing law are added before mainnet payments.
type Policy = { title: string; version: string; intro: string; items: [string, string][] };
const V = "v1.0 · 12 Dec 2026";

export const LEGAL: Record<string, Policy> = {
  terms: { title: "Terms of service", version: V, intro: "These terms apply when you use pdq.world, its API and your wallet account. By using the site you accept them.", items: [
    ["What PDQ is", "PDQ publishes experimental, AI-generated forecasts of whether Bitcoin will close each hour above or below its opening price, the public record of those forecasts, and analytics behind them. It is an information service. It does not execute trades, hold your funds or give personalised advice."],
    ["Your account", "Your account is your wallet: a Solana wallet (Phantom, Solflare, Backpack) or an Ethereum wallet (MetaMask or another). You sign in by signing a one-time message; this never moves funds or grants spending rights. You are responsible for your wallet and its keys. We never ask for a seed phrase or private key."],
    ["Early Access", "Early Access is a paid subscription to current premium analytics for 30 days, paid once in SOL at a quoted rate, from a Solana wallet. It does not renew automatically. It is not an investment, equity, token, revenue share or a promise of future products."],
    ["Portfolio records", "The portfolio section shows settled records that PDQ's operator imports for your wallet address (deposits, withdrawals, realized trade results and fees). The site itself cannot place orders, accept deposits or send funds. Do not send funds to any address shown on the site unless a separate written agreement says so."],
    ["Forecasts can be wrong", "Forecasts are probabilistic. Past results, including the public archive and the Polymarket account, do not guarantee future results. You decide whether and how to trade."],
    ["Acceptable use", "Do not resell premium data, scrape the service at scale, attack it, impersonate others or use it where it is unlawful. We may suspend access for abuse. Forecast records published on Solana are public and cannot be withdrawn."],
    ["Availability", "We aim to publish every hour but cannot guarantee it. Missed and late hours stay visible in the archive. Features may change or stop."],
    ["Liability", "To the extent the law allows, PDQ is not liable for trading losses or indirect damages. Our total liability is limited to what you paid us in the last 30 days."],
    ["Support and changes", "Signed-in users reach us through the support inbox in the portfolio. We may update these terms; the version and date identify each version, and material changes are announced on the site."],
  ] },
  privacy: { title: "Privacy policy", version: V, intro: "PDQ works without names, emails or passwords. This is what we keep and why.", items: [
    ["What we collect", "Your public wallet address; the sign-in message and a signed session cookie; Early Access payments and their transaction signatures; portfolio records imported for your address; support messages you send; and short technical logs (IP address, browser) kept for security."],
    ["What we don't collect", "No name, email, phone number, identity documents or private keys. We never see your seed phrase. Do not put personal documents or keys in support messages."],
    ["Public by design", "Payments and forecast records live on public blockchains. Anyone can see them, and we cannot delete them."],
    ["Why we use it", "To sign you in, show your portfolio and subscription, verify payments, answer support requests, prevent abuse and keep the service running."],
    ["Third parties", "Hosting (Railway); blockchain RPC providers that receive your public address when we read your balance or verify a payment (Solana RPC, PublicNode for Ethereum); market data from Binance, CoinGecko API and Jupiter, which never receive your address. We do not sell or share data for advertising."],
    ["Cookies and storage", "One essential, HttpOnly session cookie after you sign in (7 days, or until you sign out), and local storage for your theme and for having seen the storage notice. No analytics, advertising or tracking cookies, so no consent is needed for them."],
    ["Retention", "Sessions expire after 7 days. Support messages are kept for 24 months. Payment and portfolio records are kept as long as accounting rules require."],
    ["Your rights", "Depending on where you live, you can ask to access, correct or delete off-chain data linked to your wallet through the support inbox. On-chain records cannot be deleted by anyone."],
  ] },
  risk: { title: "Risk disclosure", version: V, intro: "Read this before you act on any forecast.", items: [
    ["Not advice", "PDQ provides experimental forecasts and analytics, not personalised investment advice or a recommendation to trade."],
    ["Leverage", "Perpetual futures and prediction markets can lose your entire position, and losses can happen quickly."],
    ["Costs", "Fees, spreads, price impact, funding and borrow rates reduce or reverse results. A correct direction can still lose money after costs; a win rate is not a profit."],
    ["Timing", "A forecast is published shortly after the hour opens. Prices move in that time; the entry you get is not the opening price."],
    ["Venue difference", "Results are scored on Binance spot BTCUSDT. Prices on other venues, including Solana DEXs and perps, differ and can move differently within the hour."],
    ["Model risk", "Models are trained on history. Markets change regime, and historical accuracy does not carry forward. Accuracy drops in extreme volatility."],
    ["Managed capital", "Portfolio figures are settled records reported by PDQ's operator. They are not audited statements and do not guarantee any future return."],
    ["Technology", "Blockchains, RPC providers, wallets and venues can fail, delay or be attacked. Smart contracts and protocols carry their own risks."],
  ] },
  refunds: { title: "Payments and refunds", version: V, intro: "Early Access is the only payment the site takes.", items: [
    ["Price", "Early Access costs the SOL equivalent of $10 for 30 days, at a rate held for 10 minutes when you request a quote. It is paid from a Solana wallet."],
    ["How payment is verified", "The server checks the transaction on Solana: network, recipient, amount, payer and a one-time reference. Access starts once it is confirmed."],
    ["Renewal", "Manual. Paying again adds 30 days to the current end date."],
    ["Pending payments", "If the network or our checks are slow, the payment shows as pending. Do not pay twice; it will be confirmed or flagged."],
    ["Wrong amount or network", "Underpaid, wrong-network or expired-quote payments do not grant access. Write to support with the transaction signature and we will review it."],
    ["Refunds", "If the service was unavailable for a substantial part of your period, or you were charged twice, we refund in SOL to the paying wallet. Market results are never grounds for a refund."],
  ] },
};
