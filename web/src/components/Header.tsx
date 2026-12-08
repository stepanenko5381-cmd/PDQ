"use client";
import Link from "next/link";
import { fmt } from "@/lib/client/api";
import { Icon } from "./Icon";
import { useFeed, useSession } from "./Providers";

export function Logo({ size = 22 }: { size?: number }) {
  return <svg viewBox="0 0 24 24" fill="none" width={size} height={size} aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="var(--brass)" strokeWidth="1.5" /><path d="M12 4l2.5 8L12 20l-2.5-8z" fill="var(--acc)" /></svg>;
}

export default function Header() {
  const { me, connect } = useSession(); const { latest } = useFeed();
  const toggle = () => { const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; try { localStorage.setItem("pdq-theme", t); } catch {} };
  return (
    <header className={me?.wallet ? "signed" : ""}><div className="wrap hdr">
      <Link className="logo" href="/"><Logo />PDQ</Link>
      <nav><a href="/#forecast">Forecast</a><a href="/#analytics">Analytics</a><a href="/#record">Track record</a><a href="/#performance">Performance</a><a href="/#context">Context</a><a href="/#perps">Perps</a><a href="/#roadmap">Roadmap</a></nav>
      <details className="mnav"><summary aria-label="Menu"><span /><span /><span /></summary>
        <div onClick={e => (e.currentTarget.parentElement as HTMLDetailsElement).open = false}><a href="/#forecast">Forecast</a><a href="/#analytics">Analytics</a><a href="/#record">Track record</a><a href="/#performance">Performance</a><a href="/#history">History</a><a href="/#context">Context</a><a href="/#perps">Perps</a><a href="/#roadmap">Roadmap</a><a href="/#faq">FAQ</a></div></details>
      <div className="r">
        <span className="net" title={latest?.mode === "demo" ? "Demo feed: the engine is not connected yet" : "Live engine feed"}><i style={{ background: latest?.mode === "engine" ? "var(--up)" : "var(--warn)" }} />{(process.env.NEXT_PUBLIC_SOLANA_NETWORK ?? "devnet") === "mainnet-beta" ? "Mainnet" : latest?.mode === "engine" ? "Devnet · live engine" : "Devnet demo"}</span>
        <button className="theme" onClick={toggle} aria-label="Switch theme"><i><Icon n="sun" className="sun" /><Icon n="moon" className="moon" /></i></button>
        <button className="btn btn-line btn-sm" id="connect" onClick={() => connect()}><Icon n="wallet" /><span className="t">Connect wallet</span></button>
        <Link className="acct" href="/account"><span className="av" /><span className="num">{fmt.short(me?.wallet)}</span>{me?.subscription?.active && <span className="tag ok">Early Access</span>}</Link>
      </div>
    </div></header>
  );
}
