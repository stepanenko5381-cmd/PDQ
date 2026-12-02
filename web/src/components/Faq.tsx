"use client";
import { useState } from "react";
import { Icon } from "./Icon";

// Answers state facts the product can stand behind. Anything not live yet says so.
const GROUPS: { id: string; title: string; items: [string, React.ReactNode][] }[] = [
  { id: "about", title: "About PDQ", items: [
    ["What is PDQ?", "PDQ is an independent AI research project developing Bitcoin forecasting technology for perpetual futures markets."],
    ["Does PDQ predict the exact Bitcoin price?", "The current version forecasts hourly direction. Expected closing price, movement magnitude and range forecasting are under active development for PDQ Pro."],
    ["Does PDQ trade on my behalf?", "No. PDQ provides forecasts and strategy analytics. It does not execute trades, manage positions or hold customer funds."],
    ["Which price decides the result?", "The reference price is BTCUSDT on Binance spot at the start of the hour. The forecast is scored against that hour's close: above means UP was correct, below means DOWN was correct, equal is flat."],
  ] },
  { id: "access", title: "Subscription", items: [
    ["Why should I subscribe?", "Early Access provides individual model predictions, ensemble confidence, signal thresholds, market filters and entry confirmation analytics."],
    ["How does my subscription support development?", "Subscription revenue supports AI research, computational resources, market data and the development of future forecasting models."],
    ["Is PDQ Pro included in Early Access?", "No. PDQ Pro will be a separate professional subscription introduced after its forecasting capabilities are developed and validated."],
    ["How do I sign in and pay?", <>Connect a Solana wallet (Phantom, Solflare or Backpack) and sign a one-time message; signing never moves funds. Early Access is one payment in SOL equal to $10, at a rate held for 10 minutes, for 30 days with no auto-renewal. Refund rules are in <a href="/refunds">payments and refunds</a>.</>],
  ] },
  { id: "verify", title: "Verification", items: [
    ["What does Solana actually verify?", "Solana provides a public record of the basic direction forecast and its publication time. It does not verify the accuracy of the underlying AI models or private premium analytics."],
    ["How can I check a forecast myself?", "When a forecast is verified on Solana, the history links to its transaction. Anyone can compare the direction and time with what this site shows."],
    ["What happens to missed or late forecasts?", "They stay visible. A missed hour is shown as missed and counted in coverage. A record confirmed after the first 60 seconds of the hour is marked late and does not count as a timely proof."],
  ] },
  { id: "risk", title: "Trading and risk", items: [
    ["Does a correct forecast guarantee a profitable trade?", "No. Entry price, market conditions, fees, leverage, slippage and funding can all affect trading results."],
    ["Do I have to close a trade at the end of the hour?", "No. The forecast is evaluated over one hour, but exits, stops and risk management are defined by your own strategy."],
    ["Are forecasts guaranteed?", <>No. They are probabilistic and are often wrong. Past results do not guarantee future results. Read the <a href="/risk">risk disclosure</a> before trading.</>],
  ] },
];

export function Faq() {
  const [g, setG] = useState("about");
  const group = GROUPS.find(x => x.id === g)!;
  return (
    <section id="faq"><div className="wrap faq">
      <div><h2>FAQ</h2>
        <div className="faq-tabs" role="tablist">{GROUPS.map(x => <button key={x.id} role="tab" aria-selected={x.id === g} onClick={() => setG(x.id)}>{x.title}<span className="num">{x.items.length}</span></button>)}</div>
        <p className="lbl" style={{ marginTop: 16 }}>Anything else: see the <a href="/terms" style={{ textDecoration: "underline" }}>terms</a> and <a href="/risk" style={{ textDecoration: "underline" }}>risk disclosure</a>.</p></div>
      <div key={g} className="faq-list">{group.items.map(([q, a], i) => (
        <details key={q} open={i === 0}><summary>{q}<Icon n="chev" /></summary><p>{a}</p></details>
      ))}</div>
    </div></section>
  );
}
