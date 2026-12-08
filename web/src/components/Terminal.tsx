"use client";
// The public terminal: every detailed table and live data section, moved off the landing page.
import { useEffect, useState } from "react";
import { HistorySection, Performance, PerpsSection, useReveal } from "./Home";
import { MarketContextSection } from "./MarketContext";
import { TrackRecord } from "./TrackRecord";

const TABS: [string, string][] = [["record", "Track record"], ["performance", "Live performance"], ["context", "CoinGecko context"], ["perps", "Solana perps"], ["history", "Public log"]];

export default function Terminal() {
  useReveal();
  const [on, setOn] = useState("record");
  useEffect(() => {
    // Highlight the tab of the section that is under the header.
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) setOn(e.target.id); }), { rootMargin: "-130px 0px -60% 0px" });
    TABS.forEach(([id]) => { const el = document.getElementById(id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, []);
  return <>
    <div className="term-head"><div className="wrap">
      <div className="lbl">PDQ Terminal · public, no wallet needed</div>
      <h1>Every number behind the forecast</h1>
      <p className="sub">The engine&apos;s record since September, live accuracy against baselines, CoinGecko API derivatives context, Solana perps costs and the full hourly log.</p>
    </div></div>
    <nav className="term-nav" aria-label="Terminal sections"><div className="wrap">{TABS.map(([id, l]) => <a key={id} href={`#${id}`} className={on === id ? "on" : ""}>{l}</a>)}</div></nav>
    <TrackRecord /><Performance /><MarketContextSection /><PerpsSection /><HistorySection />
  </>;
}
