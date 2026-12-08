"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, fmt, type Payment } from "@/lib/client/api";
import { Analytics } from "./Home";
import { useFeed, useSession } from "./Providers";

export default function Account() {
  const { me, ready, connect, checkout, signOut } = useSession(); const { latest } = useFeed();
  const [pays, setPays] = useState<Payment[] | null>(null);
  useEffect(() => { if (me?.wallet) api<{ items: Payment[] }>("/api/v1/payments/list").then(r => setPays(r.items)).catch(() => setPays([])); }, [me?.wallet, me?.subscription?.expires_at]);
  if (!ready) return <main className="wrap acc-wrap"><div className="spin" style={{ marginTop: 120 }} /></main>;
  if (!me?.wallet) return (
    <main className="wrap acc-wrap" style={{ textAlign: "center", paddingTop: 96 }}>
      <h2>Your account is your wallet.</h2><p className="sub" style={{ margin: "12px auto 24px" }}>Connect Phantom, Solflare or Backpack and sign a message. No email, no password, no fee.</p>
      <button className="btn btn-acc" onClick={() => connect()}>Connect wallet</button>
    </main>);
  const sub = me.subscription, active = !!sub?.active, left = active ? Math.ceil((Date.parse(sub!.expires_at!) - Date.now()) / 86_400_000) : 0;
  const f = latest?.forecast;
  return (
    <main className="wrap acc-wrap">
      <div className="acc-head"><span className="av" /><div><div className="lbl">Signed in with a Solana wallet</div><div className="num" style={{ fontSize: 22 }}>{fmt.short(me.wallet)}</div></div>
        <button className="btn btn-line btn-sm" style={{ marginLeft: "auto" }} onClick={() => signOut().then(() => { location.href = "/"; })}>Sign out</button></div>
      <div className="acc-grid">
        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <div className="card">{active ? <>
            <div className="vh">Early Access <span className="tag ok">Active</span></div><div className="num" style={{ fontSize: 28 }}>{left} days left</div>
            <div className="days"><i style={{ width: `${Math.min(100, left / 30 * 100)}%` }} /></div><div className="lbl">until {fmt.date(sub!.expires_at!)} · manual renewal</div>
            <button className="btn btn-line" style={{ marginTop: 16 }} onClick={checkout}>Add 30 days · $10</button></> : <>
            <div className="vh">Early Access <span className="tag">Not active</span></div><p className="ink2">Unlock Advanced AI Intelligence: every model, threshold, filter and decision, each hour.</p>
            <button className="btn btn-acc" style={{ marginTop: 16 }} onClick={checkout}>Subscribe · $10 / 30 days</button></>}</div>
          <div className="card"><div className="vh">This hour&apos;s forecast <a className="lbl" href="#analytics">{active ? "Open the bridge below" : "Preview below"}</a></div>
            {f ? <div className="mini"><span className="dir" style={{ color: f.direction === "DOWN" ? "var(--down)" : "var(--up)" }}>{f.direction === "DOWN" ? "↓ Down" : "↑ Up"}</span>
              <div><div className="num">{fmt.hm(f.period_start)}–{fmt.hm(f.period_end)} UTC</div><div className="lbl">reference <span className="num">{f.reference_price != null ? fmt.usd(f.reference_price) : "—"}</span></div></div></div> : <p className="ink2">Awaiting next AI forecast.</p>}</div>
          <div className="card"><div className="vh">Payments</div>
            <table><thead><tr><th>Date, UTC</th><th className="r">Amount</th><th className="hide-m">Transaction</th><th>Status</th></tr></thead>
              <tbody>{pays?.length ? pays.map(p => <tr key={p.signature}><td className="num">{fmt.dt(p.verified_at)}</td><td className="r num">{(p.lamports / 1e9).toFixed(4)} SOL</td>
                <td className="hide-m ink-line"><a href={`https://explorer.solana.com/tx/${p.signature}?cluster=${me.network}`} target="_blank" rel="noopener">{p.signature.slice(0, 8)}…</a></td><td><span className="tag ok">Confirmed</span></td></tr>)
                : <tr><td colSpan={4}><div className="empty">{pays ? "No payments yet." : "Loading…"}</div></td></tr>}</tbody></table></div>
        </div>
        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <div className="card"><div className="vh">Wallet and session</div>
            <div className="kv"><span>Address</span><span className="num">{fmt.short(me.wallet)}</span></div><div className="kv"><span>Network</span><span>Solana {me.network}</span></div>
            <div className="kv"><span>Session</span><span>7 days, this browser</span></div>
            <p className="note">Signing in proves you own the wallet. It never moves funds and costs nothing.</p></div>
          <div className="card"><div className="vh">Your data</div><p className="ink2" style={{ fontSize: 15 }}>We keep your wallet address, payments and session. No email, no name. See the <Link href="/privacy" style={{ textDecoration: "underline" }}>privacy policy</Link>.</p></div>
        </div>
      </div>
      <div className="acc-premium"><Analytics /></div>
    </main>
  );
}
