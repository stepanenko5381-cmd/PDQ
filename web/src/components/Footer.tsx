"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, fmt, type Status } from "@/lib/client/api";
import { Logo } from "./Header";
import { useFeed } from "./Providers";

// The footer is the log's nameplate: a live status of the record, then where to go next.
export default function Footer() {
  const [s, setS] = useState<Status | null>(null); const { now } = useFeed();
  useEffect(() => { const load = () => api<Status>("/api/v1/status").then(setS).catch(() => {}); load(); const t = setInterval(load, 60_000); return () => clearInterval(t); }, []);
  const age = s?.last_entry ? now - Date.parse(s.last_entry.published_at) : null;
  const state = !s?.last_entry ? "idle" : age! > 75 * 60_000 ? "late" : s.mode === "demo" ? "demo" : "live";
  const label = { idle: "Waiting for the first entry", late: "Latest hour not logged yet", demo: "Demo feed · engine not connected", live: "Logging every hour" }[state];
  return (
    <footer className="ft">
      <div className="wrap">
        <div className="ft-top">
          <div>
            <p className="ft-big">Every hour, logged.<br /><span>Nothing torn out.</span></p>
            <p className="ft-sub">PDQ publishes one AI heading for Bitcoin each hour, records it on Solana and scores it in public.</p>
          </div>
          <div className="plate" aria-live="polite">
            <div className="plate-h"><span className={`dot ${state}`} />{label}</div>
            <dl>
              <div><dt>Last entry</dt><dd className="num">{s?.last_entry ? `${fmt.hms(s.last_entry.published_at)} UTC · ${s.last_entry.direction ?? "none"}` : "—"}</dd></div>
              <div><dt>Last 24 hours</dt><dd className="num">{s ? `${s.last_24h.published} of ${s.last_24h.expected} logged · ${s.last_24h.missed} missed` : "—"}</dd></div>
              <div><dt>Network</dt><dd>Solana {s?.network ?? "devnet"}</dd></div>
              <div><dt>Registry program</dt><dd className="num">{s?.registry_program ? fmt.short(s.registry_program) : "published at launch"}</dd></div>
              <div><dt>Publisher</dt><dd className="num">{s?.publisher ? fmt.short(s.publisher) : "published at launch"}</dd></div>
            </dl>
          </div>
        </div>
        <div className="ft-cols">
          <div className="ft-brand"><Link className="logo" href="/"><Logo size={20} />PDQ</Link><p>AI forecasting for Bitcoin perpetual futures, built for Solana.</p></div>
          <div><h4>Product</h4><ul><li><a href="/#read">How to read</a></li><li><a href="/#instruments">Instruments</a></li><li><a href="/#trade">Trade it</a></li><li><a href="/#log">Log</a></li><li><Link href="/account">Account</Link></li></ul></div>
          <div><h4>Developers</h4><ul><li><a href="/api/v1/forecasts/latest">Latest heading · JSON</a></li><li><a href="/api/v1/forecasts/history?limit=24">Last 24 hours · JSON</a></li><li><a href="/api/v1/status">Log status · JSON</a></li><li><a href="/#solana">Read it from Solana</a></li></ul></div>
          <div><h4>Policies</h4><ul><li><Link href="/terms">Terms of service</Link></li><li><Link href="/privacy">Privacy policy</Link></li><li><Link href="/risk">Risk disclosure</Link></li><li><Link href="/refunds">Payments and refunds</Link></li></ul></div>
        </div>
        <div className="ft-base">
          <p>Information only, not investment advice. Leveraged perpetual futures can lose your whole position. Forecasts are often wrong.</p>
          <p>Charts by TradingView Lightweight Charts. Market data: Binance, GeckoTerminal. Not affiliated with Solana, Phoenix or Jupiter.</p>
        </div>
      </div>
    </footer>
  );
}
