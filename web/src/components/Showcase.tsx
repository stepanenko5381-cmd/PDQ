"use client";
// Landing-page pieces: live ticker, count-up numbers, the engine's hour map, the compact proof block and the terminal teaser.
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import data from "@/data/track-record.json";
import { fmt, type PublicForecast, type Slot } from "@/lib/client/api";
import { Icon } from "./Icon";
import { positioningLamp, useMarketContext } from "./MarketContext";
import { useFeed } from "./Providers";

const { engine: E, polymarket: P } = data;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (t: number | string) => { const d = new Date(t); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };
const usd = (v: number) => `${v >= 0 ? "+" : "−"}$${fmt.usd0(Math.abs(v))}`;
const isF = (s: Slot): s is PublicForecast => s.forecast_id !== null;
const still = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Runs once when the element first scrolls into view. */
function useSeen<T extends Element>() {
  const ref = useRef<T>(null); const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold: 0.25 });
    io.observe(el); return () => io.disconnect();
  }, []);
  return [ref, seen] as const;
}

/* A number that counts up from zero the first time it is seen. */
export function CountUp({ to, format, ms = 1400 }: { to: number; format: (v: number) => string; ms?: number }) {
  const [ref, seen] = useSeen<HTMLSpanElement>(); const [v, setV] = useState<number | null>(null);
  useEffect(() => {
    if (!seen) return; if (still()) { setV(to); return; }
    let raf = 0; const t0 = performance.now();
    const step = (t: number) => { const k = Math.min(1, (t - t0) / ms); setV(to * (1 - Math.pow(1 - k, 3))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [seen, to, ms]);
  return <span ref={ref}>{format(v ?? (seen ? to : 0))}</span>;
}

/* ---------------- live ticker under the header ---------------- */
export function Ticker() {
  const { latest, history, price } = useFeed(); const { c } = useMarketContext();
  const f = latest?.forecast, p = c?.perps;
  const last = (history?.items ?? []).filter(isF).filter(x => x.outcome.status === "CORRECT" || x.outcome.status === "INCORRECT").slice(0, 8);
  const items: [string, React.ReactNode][] = [];
  if (price?.reference) items.push(["BTC", <b key="p" className="num">${fmt.usd(price.reference.price)}</b>]);
  if (f?.direction) items.push([`This hour ${fmt.hm(f.period_start)}–${fmt.hm(f.period_end)} UTC`, <b key="d" className={f.direction === "UP" ? "up" : "down"}>{f.direction === "UP" ? "↑ UP" : "↓ DOWN"}</b>]);
  if (last.length) items.push(["Last hours", <span key="l" className="tk-dots">{last.map(x => <i key={x.forecast_id} className={x.outcome.status === "CORRECT" ? "hit" : "miss"} title={`${fmt.hm(x.period_start)} UTC · ${x.outcome.status === "CORRECT" ? "correct" : "incorrect"}`} />)}</span>]);
  if (p) {
    items.push(["Funding, OI-weighted · CoinGecko API", <b key="fu" className="num">{fmt.signed(p.funding_oi_weighted_pct, 4)}%</b>]);
    items.push([`Open interest · ${p.venues} venues`, <b key="oi" className="num">${fmt.compact(p.open_interest_usd)}</b>]);
  }
  items.push(["Filtered signals since " + day(E.from), <b key="fs" className="num">{fmt.pct(E.filtered.accuracy)}</b>]);
  items.push(["Filter + M15", <b key="m15" className="num">{fmt.pct(E.confirmed.accuracy)}</b>]);
  items.push([`Polymarket @pred-iq · ${P.n} bets`, <b key="pm" className="num">{fmt.pct(P.win_rate)} won</b>]);
  const row = (k: string) => <div className="tk-row" aria-hidden={k === "b" || undefined}>{items.map(([l, v], i) => <span key={k + i} className="tk-i"><span className="lbl">{l}</span>{v}</span>)}</div>;
  return <div className="ticker" role="region" aria-label="Live market and track record"><div className="tk-track">{row("a")}{row("b")}</div></div>;
}

/* ---------------- hour map: every engine hour since mid-September ---------------- */
type Mode = "filtered" | "confirmed" | "all";
const MODES: [Mode, string][] = [["filtered", "Filtered"], ["confirmed", "Filter + M15"], ["all", "Every hour"]];
const t0 = Date.parse(E.from);
const DAYS = Math.ceil(E.cells.length / 24), OFF = new Date(t0).getUTCHours();

function HourMap() {
  const [mode, setMode] = useState<Mode>("filtered"); const [hover, setHover] = useState<number | null>(null);
  const [ref, seen] = useSeen<HTMLDivElement>();
  const cells = useMemo(() => {
    const out: { i: number; col: number; row: number; v: number | null }[] = [];
    for (let i = 0; i < E.cells.length; i++) { const k = i + OFF; const ch = E.cells[i]; out.push({ i, col: Math.floor(k / 24), row: k % 24, v: ch === "-" ? null : +ch }); }
    return out;
  }, []);
  const shown = (v: number | null) => v != null && (mode === "all" || (mode === "filtered" ? (v & 2) > 0 : (v & 4) > 0));
  const s = mode === "all" ? E.all : mode === "filtered" ? E.filtered : E.confirmed;
  const h = hover != null ? cells[hover] : null;
  const readout = h ? `${day(t0 + h.i * 3_600_000)} · ${fmt.hm(t0 + h.i * 3_600_000)} UTC · ${h.v == null ? "no result" : `${(h.v & 4) ? "filter + M15" : (h.v & 2) ? "filtered" : "no entry"} · ${(h.v & 1) ? "correct" : "incorrect"}`}` : null;
  return (
    <div className="card hmap rv">
      <div className="hm-top">
        <div className="seg" role="tablist">{MODES.map(([m, l]) => <button key={m} role="tab" aria-selected={mode === m} className={mode === m ? "on" : ""} onClick={() => setMode(m)}>{l}</button>)}</div>
        <div className="hm-read num">{readout ?? <><b>{fmt.pct(s.accuracy)}</b> <span className="muted">· {s.correct} of {s.n} correct</span></>}</div>
      </div>
      <div ref={ref} className={`hm-grid ${seen ? "go" : ""} m-${mode}`} style={{ gridTemplateColumns: `repeat(${DAYS}, 1fr)` }} onMouseLeave={() => setHover(null)}>
        {cells.map(x => <i key={x.i} style={{ gridColumn: x.col + 1, gridRow: x.row + 1, ["--c" as string]: x.col }}
          className={x.v == null ? "na" : shown(x.v) ? ((x.v & 1) ? "hit" : "miss") : "off"} onMouseEnter={() => setHover(x.i)} />)}
      </div>
      <div className="hm-axis lbl"><span>{day(E.from)}</span><span>one column = one day · one row = one UTC hour</span><span>{day(E.to)}</span></div>
      <div className="hm-key lbl"><span><i className="hit" />correct</span><span><i className="miss" />incorrect</span><span><i className="off" />not in this view</span></div>
    </div>
  );
}

/* ---------------- compact proof block for the landing ---------------- */
export function Proof() {
  const pct = (v: number) => `${(v * 100).toFixed(1)}%`, int = (v: number) => Math.round(v).toLocaleString("en-US");
  const m: [string, React.ReactNode, string][] = [
    ["Hours logged", <CountUp key="h" to={E.hours} format={int} />, `${day(E.from)} → ${day(E.to)}`],
    ["Filtered signals", <CountUp key="f" to={E.filtered.accuracy!} format={pct} />, `${E.filtered.correct} / ${E.filtered.n} · ${fmt.pct(E.filtered.coverage, 0)} of hours`],
    ["Filter + M15", <CountUp key="c" to={E.confirmed.accuracy!} format={pct} />, `${E.confirmed.correct} / ${E.confirmed.n} · ${fmt.pct(E.confirmed.coverage, 0)} of hours`],
    ["Real money · Polymarket", <CountUp key="p" to={P.win_rate!} format={pct} />, `${P.won} / ${P.n} bets won · ${usd(P.pnl)} net`],
  ];
  return (
    <section id="record"><div className="wrap">
      <div className="shead"><div><h2 className="rv">{E.hours.toLocaleString("en-US")} Hours of Track Record, Not Two Days</h2>
        <p className="sub rv">The engine ran long before this site, with real money behind it. Every hour and every bet is in public files you can recompute.</p></div>
        <Link className="btn btn-line rv" href="/terminal#record">Full record and data <Icon n="chev" /></Link></div>
      <div className="metrics">{m.map(([l, v, s], i) => <div key={l} className={`card metric rv ${i === 3 ? "hl" : ""}`}><div className="lbl">{l}</div><div className="mv num">{v}</div><div className="lbl num">{s}</div></div>)}</div>
      <HourMap />
      <div className="proof-foot rv">
        <span><b className="num">{P.engine_match.same_side} of {P.engine_match.overlap}</b> Polymarket bets since {day(E.from)} took the engine log&apos;s side, on-chain on Polygon.</span>
        <span>Every hour with no filter: <b className="num">{fmt.pct(E.all.accuracy)}</b>, shown as the honest baseline. December is weak and stays in.</span>
        <span className="links"><a href={P.profile} target="_blank" rel="noreferrer">@pred-iq ↗</a><a href="/data/engine-history.csv" download>engine CSV</a><a href="/data/polymarket-pred-iq.csv" download>bets CSV</a></span>
      </div>
    </div></section>
  );
}

/* ---------------- what the public terminal holds ---------------- */
export function TerminalTeaser() {
  const { history } = useFeed(); const { c } = useMarketContext(); const st = history?.stats, p = c?.perps;
  const crowd = p ? positioningLamp(c, null).v : null;
  const cards: { id: string; ico: string; h: string; v: React.ReactNode; s: string; p: string }[] = [
    { id: "performance", ico: "feed", h: "Live performance", v: fmt.pct(st?.direction_accuracy), s: st ? `${st.correct} / ${st.resolved} live hours · ${fmt.pct(st.publication_coverage, 0)} published` : "live log since 7 Dec",
      p: "Accuracy by window against trend and counter-trend baselines, coverage and on-chain proof." },
    { id: "context", ico: "layers", h: "Derivatives context · CoinGecko API", v: p ? `${fmt.signed(p.funding_oi_weighted_pct, 4)}%` : "—", s: p ? `funding, OI-weighted · ${p.venues} venues · $${fmt.compact(p.open_interest_usd)} OI` : "loading",
      p: `${crowd && crowd !== "—" ? `Crowd now: ${crowd}. ` : ""}Funding, basis and OI across BTC perpetuals, BTC on Solana, and accuracy split by crowd side.` },
    { id: "perps", ico: "bolt", h: "Solana perps", v: "Jupiter", s: "BTC price, open fee, borrow, liquidity",
      p: "Live market data and a calculator for how far BTC must move to cover the cost of a trade." },
    { id: "history", ico: "shield", h: "Public log", v: st ? `${st.published}` : "—", s: "hours published, nothing removed",
      p: "Every forecast hour with its reference, close, result and proof state, misses included." },
  ];
  return (
    <section id="terminal" className="tight"><div className="wrap">
      <div className="shead"><div><h2 className="rv">Inside the Terminal</h2>
        <p className="sub rv">The detailed numbers live on one public page: track record, live performance, CoinGecko API market context, Solana perps and the full log.</p></div>
        <Link className="btn btn-acc rv" href="/terminal">Open the terminal <Icon n="chev" /></Link></div>
      <div className="tz">{cards.map(x => <Link key={x.id} href={`/terminal#${x.id}`} className="card tz-c rv">
        <div className="tz-h"><span className="ico"><Icon n={x.ico} s={16} /></span>{x.h}</div>
        <div className="mv num">{x.v}</div><div className="lbl">{x.s}</div><p className="ink2">{x.p}</p><span className="tz-go lbl">Open <Icon n="chev" /></span></Link>)}</div>
    </div></section>
  );
}
