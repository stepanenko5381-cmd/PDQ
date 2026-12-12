// Draft for operator and legal review. Public details must come from the operator.
import { feeReport } from "./performance";
import { config } from "./config";
const details = [process.env.PDQ_OPERATOR_NAME,process.env.PDQ_OPERATOR_ADDRESS,process.env.PDQ_CONTACT_EMAIL];
const operator = details.filter(Boolean).join(" · ");
const access = config.network === "mainnet-beta" ? "Solana Mainnet uses real SOL." : "Test network only. Do not send real SOL.";
type Policy = { title: string; version: string; intro: string; items: [string, string][] };
const V = "Draft 1.1 · 12 Dec 2026";

export const LEGAL: Record<string, Policy> = {
  cookies: { title: "Cookies and storage", version: V, intro: "These controls apply to this browser. Public forecasts and the archive work without a wallet.", items: [
    ["Session · pdq_session", "After sign-in, an HttpOnly cookie holds a random session token. The server stores its keyed digest, wallet address and session timestamps. It lasts up to seven days. Signing out revokes the session. You can also revoke all sessions for your wallet. Blocking it prevents account access."],
    ["Login · pdq_challenge", "An HttpOnly cookie links the one-time signature request to this browser for up to five minutes. It is cleared on successful sign-in."],
    ["Theme · pdq-theme", "If you select Remember theme, choosing a light or dark theme saves that preference in local storage until you change or clear it. You can turn off saving and still change the theme for this visit."],
    ["Notice · pdq-notice", "If you ask us to remember your choice, this browser saves the choice locally until you reset it. Without that choice the notice can return on the next visit."],
    ["Third parties", "This build does not add advertising or analytics cookies. Wallet extensions and sites you choose to open, including blockchain explorers, have their own storage and privacy practices."],
    ["Clearing data", "Resetting preferences removes the two local display settings. It does not sign you out or erase server records. Use Sign out to clear the session and contact support about account data."],
  ] },
  terms: { title: "Terms of service", version: V, intro: "These terms apply when you use pdq.world, its API and your wallet account. Review them before signing in or buying access. Keep a copy for your records.", items: [
    ["What PDQ is", "PDQ publishes experimental, AI-generated forecasts of whether Bitcoin will close each hour above or below its opening price, the public record of those forecasts, and analytics behind them. It is an information service. It does not execute trades, hold your funds or give personalised advice."],
    ["Your account", "Your account is your wallet: a Solana wallet (Phantom, Solflare, Backpack) or an Ethereum wallet (MetaMask or another). You sign in by signing a one-time message; this never moves funds or grants spending rights. You are responsible for your wallet and its keys. We never ask for a seed phrase or private key."],
    ["Early Access", "Early Access is a paid subscription to current premium analytics for the period shown in the quote, paid once in SOL at a quoted rate, from a Solana wallet. It does not renew automatically. It is not an investment, equity, token, revenue share or a promise of future products."],
    ["Performance fee", `The current indicative rate is ${feeReport({}).bps/100}% of positive realized monthly trading profit after trading costs. UTC calendar months are calculated separately. Deposits and withdrawals are excluded. Losses within the same month offset gains. This estimate does not debit your account. Actual settlement requires a separate agreement.`],
    ["Portfolio records", "The portfolio section shows settled records that PDQ's operator imports for your wallet address (deposits, withdrawals, realized trade results and fees). The site itself cannot place orders, accept deposits or send funds. Do not send funds to any address shown on the site unless a separate written agreement says so."],
    ["Forecasts can be wrong", "Forecasts are probabilistic. Past results, including the public archive and the Polymarket account, do not guarantee future results. You decide whether and how to trade."],
    ["Acceptable use", "Do not resell premium data, scrape the service at scale, attack it, impersonate others or use it where it is unlawful. We may suspend access for abuse. Forecast records published on Solana are public and cannot be withdrawn."],
    ["Availability", "We aim to publish every hour but cannot guarantee it. The archive focuses on timely, resolved records. The engine report counts late and missing hours separately. Features may change or stop."],
    ["Liability", "To the extent the law allows, PDQ is not liable for trading losses or indirect damages. These terms do not exclude any mandatory rights or remedies under applicable law."],
    ["Support and changes", "Signed-in users reach us through the support inbox in the portfolio. We may update these terms; the version and date identify each version, and material changes are announced on the site."],
  ] },
  privacy: { title: "Privacy policy", version: V, intro: "PDQ uses wallet-based sign-in. Public addresses and related activity can identify a person. This notice describes how the service handles them.", items: [
    ["What we collect", "Your public wallet address; the sign-in message and a session identifier; Early Access payments and their transaction signatures; portfolio records imported for your address; support messages you send; and short technical logs (IP address, browser) kept for security."],
    ["What we don't collect", "We do not require a name, password or identity document to sign in. Anything you type in a support message may be stored. Do not put personal documents or keys in support messages."],
    ["Public by design", "Blockchain payments and any forecast proofs submitted on-chain are public. Anyone can see them, and we cannot delete them."],
    ["Why we use it", "To sign you in, show your portfolio and subscription, verify payments, answer support requests, prevent abuse and keep the service running."],
    ["Third parties", "Hosting (Railway); blockchain RPC providers that receive your public address when we read your balance or verify a payment (Solana RPC, PublicNode for Ethereum); market data from Binance, CoinGecko API and Jupiter, which never receive your address. We do not sell or share data for advertising."],
    ["Cookies and storage", "A temporary sign-in cookie and an essential HttpOnly session cookie after you sign in (7 days, or until you sign out), and optional local storage for your theme and preference. See Cookies and storage for the current choices."],
    ["Retention", "Sessions expire after 7 days. The application currently has no scheduled deletion of support, quote, payment or ledger records. The operator must review retention and any applicable record-keeping duties. You may request deletion through Support."],
    ["Purpose and legal basis", "Account and subscription processing supports the service you request. Where applicable, security and abuse prevention rely on legitimate interests, accounting on legal duties and optional device storage on your choice. Hosting and RPC providers may process data outside your country."],
    ["Your rights", "Depending on where you live, you can ask to access, correct or delete off-chain data linked to your wallet through the support inbox. You may also request portability, restriction or objection where applicable and complain to a competent supervisory authority. Removing local records cannot remove a transaction from a public blockchain."],
  ] },
  risk: { title: "Risk disclosure", version: V, intro: "Read this before you act on any forecast.", items: [
    ["Not advice", "PDQ provides experimental forecasts and analytics, not personalised investment advice or a recommendation to trade."],
    ["Leverage", "Perpetual futures and prediction markets can lose your entire position, and losses can happen quickly."],
    ["Costs", "Fees, spreads, price impact, funding and borrow rates reduce or reverse results. A correct direction can still lose money after costs; a win rate is not a profit."],
    ["Timing", "A forecast is published shortly after the hour opens. Prices move in that time; the entry you get is not the opening price."],
    ["Venue difference", "Results are scored on Binance spot BTCUSDT. Prices on other venues, including Solana DEXs and perps, differ and can move differently within the hour."],
    ["Model risk", "Models are trained on history. Markets change regime, and historical accuracy does not carry forward. Volatility and missing data can affect results."],
    ["Managed capital", "Portfolio figures are settled records reported by PDQ's operator. They are not audited statements and do not guarantee any future return."],
    ["Technology", "Blockchains, RPC providers, wallets and venues can fail, delay or be attacked. Smart contracts and protocols carry their own risks."],
  ] },
  refunds: { title: "Payments and refunds", version: V, intro: "Early Access is the only payment the site takes.", items: [
    ["Price", `Early Access costs the SOL equivalent of $${config.priceUsd} for ${config.accessDays} days. A quote lasts ${config.quoteTtlSec} seconds. Your wallet may also charge network fees. ${access}`],
    ["How payment is verified", "The server checks the transaction on Solana: network, recipient, amount, payer and a one-time reference. Access starts once it is confirmed."],
    ["Renewal", "Renewal is manual. A verified renewal extends an active subscription. An expired subscription starts again on verification."],
    ["Pending payments", "If the network or our checks are slow, the payment shows as pending. Do not pay again. Use the quote ID and transaction signature in Funding to retry verification, or contact Support."],
    ["Wrong amount or network", "Underpaid, wrong-network or expired-quote payments do not grant access. Write to support with the transaction signature and we will review it."],
    ["Refunds", "If the service was unavailable for a substantial part of your period, or you were charged twice, request a payment review. Market outcomes alone do not qualify. Contact Support with the payment signature and date. Never share a seed phrase. Mandatory cancellation, withdrawal and refund rights remain available where applicable."],
  ] },
};

for (const policy of Object.values(LEGAL)) {
  policy.items.push(["Operator and contact", operator || "Operator details pending. Signed-in users can submit requests through Portfolio → Support."]);
}
