"use client";
import { useState } from "react";
import { Icon } from "./Icon";

// Answers state facts the product can stand behind. Anything not live yet says so.
const GROUPS: { id: string; title: string; items: [string, React.ReactNode][] }[] = [
  { id: "heading", title: "The heading", items: [
    ["What does “heading up” mean exactly?", "That PDQ's models expect Bitcoin to close the current UTC hour above the mark. “Down” means below. It is a call about one hour only, not about where Bitcoin goes next week."],
    ["What is the mark, and which price decides the result?", "The mark is the price to beat: BTCUSDT on Binance spot at the start of the hour, the same market the models are trained on. The result compares that hour's close with the mark. BTC on Solana is shown next to it on the chart so you can see the difference between venues."],
    ["When is a heading published? Can it change?", "Seconds after each hour starts, once the previous hourly candle has closed. It is written to Solana and is never changed afterwards. The only thing that updates during the hour is the subscriber's entry order at :15."],
    ["What if an hour is missed?", "It is shown as missed in the strip and the log, and counted in the statistics. We never fill a gap with a guess or publish a heading after the fact."],
    ["Where do the forecasts come from?", "From PDQ's own engine: seven models in two ensembles (WIDE and NN), with market filters. The engine runs privately; this site receives its output through an authenticated feed and publishes the public part."],
  ] },
  { id: "access", title: "Account and access", items: [
    ["How do I sign up?", "Connect a Solana wallet (Phantom, Solflare or Backpack) and sign a one-time message. That is your account. There is no email, password or form."],
    ["Why sign a message? Does it cost anything?", "Signing proves you own the wallet. It is not a transaction: nothing is sent, no fee is charged and no permission over your funds is given. The message shows this site, your address, a one-time code and an expiry."],
    ["What does Early Access include?", "Thirty days of the bridge: the seven model scores, both ensembles with their threshold zones, the market filters, and the entry order (ENTRY, WAIT or SKIP) with the 15-minute check, every hour."],
    ["How do I pay, renew or get a refund?", <>One payment in SOL equal to $10 at a rate held for 10 minutes. Access starts once the transfer is confirmed on Solana. Renewal is manual; paying again adds 30 days. Refund rules are in <a href="/refunds" style={{ textDecoration: "underline" }}>payments and refunds</a>.</>],
    ["Is PDQ Pro included?", "No. PDQ Pro, the expected close and range, is still in research and will be a separate, higher-priced tier. No upgrade is promised to Early Access."],
  ] },
  { id: "verify", title: "Verification on Solana", items: [
    ["What exactly is recorded on Solana?", "For each hour: the forecast ID, the hour, the direction, the public model version and the publication time, signed by PDQ's publisher key. Premium analytics, model internals and trading results are not recorded."],
    ["How can I check a heading myself?", "Once a heading is confirmed on Solana, the log links to its transaction. Anyone can compare the direction and time with what this site shows, or read the registry account for that hour directly from Solana."],
    ["Why show accuracy together with misses?", "Because accuracy without coverage is easy to inflate. The log shows every expected hour: right, wrong, flat, pending and missed."],
  ] },
  { id: "risk", title: "Trading and risk", items: [
    ["Does PDQ trade for me?", "No. PDQ provides information. You decide whether to trade, and you trade on your own account on external venues such as Phoenix or Jupiter."],
    ["Is a correct heading a profitable trade?", "Not necessarily. Fees, spread, price impact, funding and the seconds between the mark and your entry all cost money. The calculator shows how far BTC must move to cover them."],
    ["Are forecasts guaranteed?", "No. They are probabilistic and are often wrong. Past results, including this log, do not guarantee future results. Read the risk disclosure before trading."],
  ] },
];

export function Faq() {
  const [g, setG] = useState("heading");
  const group = GROUPS.find(x => x.id === g)!;
  return (
    <section id="faq"><div className="wrap faq">
      <div><h2>Questions</h2>
        <div className="faq-tabs" role="tablist">{GROUPS.map(x => <button key={x.id} role="tab" aria-selected={x.id === g} onClick={() => setG(x.id)}>{x.title}<span className="num">{x.items.length}</span></button>)}</div>
        <p className="lbl" style={{ marginTop: 16 }}>Anything else: see the <a href="/terms" style={{ textDecoration: "underline" }}>terms</a> and <a href="/risk" style={{ textDecoration: "underline" }}>risk disclosure</a>.</p></div>
      <div key={g} className="faq-list">{group.items.map(([q, a], i) => (
        <details key={q} open={i === 0}><summary>{q}<Icon n="chev" /></summary><p>{a}</p></details>
      ))}</div>
    </div></section>
  );
}
