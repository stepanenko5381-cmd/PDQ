"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import sample from "../../../docs/samples/forecast.created.json";
import { api, fmt, type Premium, type PublicForecast, type Series, type Slot } from "@/lib/client/api";
import { Lines, TrackChart } from "./Charts";
import { Faq } from "./Faq";
import { Icon } from "./Icon";
import { useFeed, useSession } from "./Providers";

const H = 3_600_000;
const isF = (s: Slot): s is PublicForecast => s.forecast_id !== null;

/* reveal-on-view, one observer for the page */
function useReveal() {
  useEffect(() => {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12 });
    document.querySelectorAll(".rv:not(.in)").forEach(x => io.observe(x));
    return () => io.disconnect();
  });
}

export default function Home() {
  useReveal();
  return <>
    <main className="wrap"><Hero /><Strip /></main>
    <Read /><Bridge /><Trade /><Log /><Community /><Next /><Faq />
  </>;
}

/* ---------------- compass ---------------- */
function Compass({ dir, start, now }: { dir: "UP" | "DOWN" | null; start: number | null; now: number }) {
  const needle = useRef<SVGGElement>(null);
  const C = 240;
  useEffect(() => {
    const n = needle.current; if (!n || !dir) return;
    const target = dir === "UP" ? 0 : 180, t0 = performance.now();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { n.style.setProperty("--deg", `${target}deg`); return; }
    let raf = 0;
    const swing = (t: number) => { const x = (t - t0) / 1000; n.style.setProperty("--deg", `${(target + 140 * Math.exp(-2.1 * x) * Math.cos(6.2 * x)).toFixed(2)}deg`); if (x < 3) raf = requestAnimationFrame(swing); else n.style.setProperty("--deg", `${target}deg`); };
    raf = requestAnimationFrame(swing); return () => cancelAnimationFrame(raf);
  }, [dir, start]);
  const ticks = useMemo(() => Array.from({ length: 72 }, (_, i) => { const a = i * 5, big = a % 30 === 0, r1 = 232 - (big ? 22 : 10), rad = (a - 90) * Math.PI / 180;
    return <line key={a} x1={C + r1 * Math.cos(rad)} y1={C + r1 * Math.sin(rad)} x2={C + 226 * Math.cos(rad)} y2={C + 226 * Math.sin(rad)} stroke={big ? "var(--ink2)" : "var(--muted)"} strokeWidth={big ? 1.5 : 1} opacity={big ? 1 : 0.5} />; }), []);
  const k = start ? Math.min(0.9999, Math.max(0, (now - start) / H)) : 0, r = 238, a = k * 2 * Math.PI;
  const prog = `M ${C} ${C - r} A ${r} ${r} 0 ${k > 0.5 ? 1 : 0} 1 ${(C + r * Math.sin(a)).toFixed(1)} ${(C - r * Math.cos(a)).toFixed(1)}`;
  return (
    <svg viewBox="0 0 480 480" role="img" aria-label={dir ? `Compass: heading ${dir.toLowerCase()} for this hour` : "Compass: no heading yet"}>
      <circle cx={C} cy={C} r={232} fill="var(--s1)" stroke="var(--edge2)" /><circle cx={C} cy={C} r={176} fill="none" stroke="var(--edge)" />{ticks}
      <path d={`M ${C - 150} ${C} A 150 150 0 0 1 ${C + 150} ${C}`} fill="none" stroke="var(--up)" strokeWidth={10} opacity={0.14} />
      <path d={`M ${C + 150} ${C} A 150 150 0 0 1 ${C - 150} ${C}`} fill="none" stroke="var(--down)" strokeWidth={10} opacity={0.14} />
      <text x={C + 28} y={C - 96} fontSize={13} fill="var(--muted)">close above the mark</text>
      <text x={C + 28} y={C + 106} fontSize={13} fill="var(--muted)">close below the mark</text>
      <text x={C} y={62} textAnchor="middle" fontSize={22} fontWeight={500} fill="var(--up)">UP</text>
      <text x={C} y={436} textAnchor="middle" fontSize={22} fontWeight={500} fill="var(--down)">DOWN</text>
      <text x={40} y={C + 5} textAnchor="middle" fontFamily="var(--mono)" fontSize={11} fill="var(--muted)">:45</text>
      <text x={440} y={C + 5} textAnchor="middle" fontFamily="var(--mono)" fontSize={11} fill="var(--muted)">:15</text>
      {start && <path d={prog} fill="none" stroke="var(--acc)" strokeWidth={3} strokeLinecap="round" />}
      {dir && <g ref={needle} id="needle"><path d={`M${C} 84 L${C + 16} ${C} L${C} ${C + 18} L${C - 16} ${C} Z`} fill="var(--acc)" /><path d={`M${C} 396 L${C + 16} ${C} L${C} ${C - 18} L${C - 16} ${C} Z`} fill="var(--s3)" /></g>}
      <circle cx={C} cy={C} r={10} fill="var(--bg)" stroke="var(--brass)" strokeWidth={2} />
    </svg>
  );
}

/* ---------------- hero ---------------- */
function Hero() {
  const { latest, price, now } = useFeed(); const { checkout } = useSession();
  const f = latest?.forecast, live = f && !latest?.stale;
  const start = f ? Date.parse(f.period_start) : null, end = f ? Date.parse(f.period_end) : null;
  const px = price?.reference?.price ?? null, d = px != null && f?.reference_price != null ? px - f.reference_price : null;
  return (
    <div className="hero">
      <div className="cbox"><div className="compass"><Compass dir={live ? f!.direction : null} start={live ? start : null} now={now} /></div></div>
      <div>
        <div className="watch"><i />Bitcoin · this watch <span className="num">{f ? `${fmt.hm(f.period_start)}–${fmt.hm(f.period_end)}` : "—"}</span> UTC
          {latest?.mode === "demo" && <span className="tag" title="The engine is not connected yet; this is a demo feed">Demo feed</span>}</div>
        {live ? <>
          <div className="head">Heading <span className={f!.direction === "UP" ? "" : "down"} style={f!.direction === "DOWN" ? { color: "var(--down)" } : undefined}>{f!.direction === "UP" ? "up." : "down."}</span></div>
          <p className="mark">PDQ&apos;s AI expects BTC to close the hour {f!.direction === "UP" ? "above" : "below"} <b className="num">{f!.reference_price != null ? fmt.usd(f!.reference_price) : "the mark"}</b>.</p>
        </> : <>
          <div className="head" style={{ fontSize: 64, lineHeight: "68px" }}>{f ? "Setting the heading…" : "Waiting for the first watch."}</div>
          <p className="mark">{f ? "The heading for this hour has not arrived yet. We never fill a gap with a guess." : "The log starts with the engine's first published hour."}</p>
        </>}
        <div className="reads">
          <div><div className="lbl">Now · {price?.reference?.symbol ?? "BTCUSDT"}</div><div className="v num">{px != null ? fmt.usd(px) : "—"}</div></div>
          <div><div className="lbl">vs the mark</div><div className={`v num ${d == null ? "" : d >= 0 ? "up" : "down"}`}>{d != null ? fmt.signed(d) : "—"}</div></div>
          <div><div className="lbl">Watch ends in</div><div className="v num">{end ? fmt.mmss(end - now) : "—"}</div></div>
        </div>
        <div className="cta"><button className="btn btn-acc" onClick={checkout}>Unlock the instruments · $10</button><a className="btn btn-line" href="#read">How to read the compass</a></div>
      </div>
    </div>
  );
}

function Strip() {
  const { history, latest } = useFeed();
  const items = (history?.items ?? []).slice(0, 13).reverse();
  const nextAt = latest?.next_forecast_at;
  if (!items.length) return null;
  return <>
    <div className="strip-h"><span>Last watches: heading and result</span><span>Logged on Solana, nothing torn out</span></div>
    <div className="strip">
      {items.map((s, i) => {
        const cur = Date.parse(s.period_end) > Date.now();
        if (!isF(s)) return <div key={s.period_start} className="w" style={{ "--d": i } as React.CSSProperties} title="No heading was published for this hour"><span className="t num">{fmt.hm(s.period_start)}</span><span className="f muted"><Icon n="minus" s={18} /></span><span className="lbl">missed</span></div>;
        const o = s.outcome.status;
        return <div key={s.forecast_id} className={`w ${cur ? "now" : ""}`} style={{ "--d": i } as React.CSSProperties} title={`${fmt.hm(s.period_start)} UTC · ${s.direction?.toLowerCase()} · ${o.toLowerCase()}`}>
          <span className="t num">{fmt.hm(s.period_start)}</span>
          <span className={`f ${s.direction === "UP" ? "up" : "down"}`}><Icon n={s.direction === "UP" ? "up" : "down"} s={18} /></span>
          {cur ? <span className="lbl">live</span> : o === "CORRECT" || o === "INCORRECT" ? <span className={`o ${o === "CORRECT" ? "ok" : "bad"}`}><Icon n={o === "CORRECT" ? "check" : "x"} s={12} /></span> : <span className="lbl">{o === "FLAT" ? "flat" : "…"}</span>}
        </div>;
      })}
      {nextAt && <div className="w next" style={{ "--d": 13 } as React.CSSProperties}><span className="t num">{fmt.hm(nextAt)}</span><span className="f"><Icon n="minus" s={18} /></span><span className="lbl">next</span></div>}
    </div>
  </>;
}

/* ---------------- how to read + live track ---------------- */
function Read() {
  const { latest } = useFeed(); const f = latest?.forecast;
  const [series, setSeries] = useState<Series | null>(null);
  useEffect(() => { const load = () => api<Series>("/api/v1/market/series?minutes=90").then(setSeries).catch(() => {}); load(); const t = setInterval(load, 30_000); return () => clearInterval(t); }, []);
  return (
    <section id="read"><div className="wrap">
      <h2 className="rv">How to read the compass.</h2>
      <p className="sub rv">One hour is one watch. At the start of each watch PDQ sets a heading and logs it on Solana.</p>
      <div className="read3">
        <div className="card rv"><span className="ico"><Icon n="up" s={20} /></span><div><h3>The needle</h3><p>UP or DOWN: will BTC close this hour above or below the mark. Set once at :00, never moved inside the hour.</p></div></div>
        <div className="card rv"><span className="ico"><Icon n="minus" s={20} /></span><div><h3>The mark</h3><p>The price to beat: {f?.symbol ?? "BTCUSDT"} on {f?.price_source === "binance_spot" ? "Binance spot" : f?.price_source ?? "the reference market"} at the start of the watch. The dashed line below.</p></div></div>
        <div className="card rv"><span className="ico"><Icon n="shield" s={20} /></span><div><h3>The log</h3><p>The heading is written to Solana seconds after :00. After the close it is scored against the mark, right or wrong.</p></div></div>
      </div>
      <TrackChart className="track rv" reference={series?.reference.points ?? []} solana={series?.solana.points ?? []} mark={f?.reference_price ?? null} start={f ? Date.parse(f.period_start) : null} />
      <div className="key"><span><i style={{ background: "var(--series)" }} />{series?.reference.symbol ?? "BTCUSDT"}, the scoring market</span><span><i style={{ background: "var(--muted)" }} />BTC on Solana · {series?.solana.pool ?? "Orca cbBTC/USDC"}</span><span><i style={{ background: "var(--target)" }} />Mark to beat</span><span><i style={{ background: "var(--acc-data)" }} />Heading logged</span></div>
    </div></section>
  );
}

/* ---------------- bridge (premium) ---------------- */
type PF = NonNullable<Premium["forecast"]>;
const SC: [number, number] = [50, 66];
const ang = (v: number) => -90 + (Math.max(SC[0], Math.min(SC[1], v)) - SC[0]) / (SC[1] - SC[0]) * 180;
const arc = (a1: number, a2: number, r: number) => { const p = (a: number) => [100 + r * Math.sin(a * Math.PI / 180), 100 - r * Math.cos(a * Math.PI / 180)]; const [x1, y1] = p(a1), [x2, y2] = p(a2); return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`; };

function Gauge({ name, score, min, max, ens, i, small }: { name: string; score: number | null; min?: number | null; max?: number | null; ens?: boolean; i: number; small?: boolean }) {
  const ticks = [];
  for (let v = SC[0]; v <= SC[1]; v += 2) { const a = ang(v), big = v % 4 === 2, q = (x: number) => [100 + x * Math.sin(a * Math.PI / 180), 100 - x * Math.cos(a * Math.PI / 180)]; const [x1, y1] = q(big ? 70 : 74), [x2, y2] = q(80);
    ticks.push(<line key={v} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--muted)" strokeWidth={big ? 1.5 : 1} opacity={big ? 1 : 0.5} />); }
  return (
    <div className={`g ${small ? "sm" : ""}`}>
      <svg viewBox="0 0 200 116">
        {min != null && <path d={arc(ang(min), ang(max ?? SC[1]), 84)} fill="none" stroke="var(--zone)" strokeWidth={10} />}
        <path d={arc(-90, 90, 80)} fill="none" stroke="var(--s3)" strokeWidth={2} />{ticks}
        {!small && <><text x={22} y={114} fontFamily="var(--mono)" fontSize={11} fill="var(--muted)">50</text><text x={178} y={114} textAnchor="end" fontFamily="var(--mono)" fontSize={11} fill="var(--muted)">66</text></>}
        <g className="nd" style={{ "--a": `${ang(score ?? 50).toFixed(1)}deg`, "--d": i } as React.CSSProperties}><line x1={100} y1={100} x2={100} y2={small ? 34 : 28} stroke={ens ? "var(--acc)" : "var(--ink)"} strokeWidth={small ? 2.5 : 3} strokeLinecap="round" /></g>
        <circle cx={100} cy={100} r={small ? 6 : 7} fill="var(--brass)" />
      </svg>
      <div className={`nm ${small ? "m" : ""}`}>{name}</div>
      <div className="vl">{score != null ? score.toFixed(1) : "—"}{min != null && !small && <> <span className="lbl">zone {min}–{max ?? 66}</span></>}</div>
    </div>
  );
}

function lampsOf(f: PF | null) {
  const ma = f?.market_analysis ?? {}, p = f?.prediction;
  const counter = ma.trend?.signal_alignment === "COUNTERTREND";
  return [
    { k: "Agreement", v: p?.votes_up != null ? `${f!.direction === "UP" ? p.votes_up : p.votes_down} of ${(p.votes_up ?? 0) + (p.votes_down ?? 0)} agree` : "—", s: p?.model_agreement ? "ok" : "warn" },
    { k: "Market chaos", v: ma.chaos?.score != null ? `${ma.chaos.score.toFixed(1)} ${(ma.chaos.status ?? "").toLowerCase()}` : "—", s: ma.chaos?.trade_allowed === false ? "warn" : "ok" },
    { k: "Signal sanity", v: (ma.sanity?.status ?? "—").toLowerCase().replace(/_/g, " "), s: ma.sanity?.trade_allowed === false ? "warn" : "ok" },
    { k: "Hourly trend", v: ma.trend?.direction ? `${ma.trend.direction.toLowerCase()}${counter ? ", countertrend" : ""}` : "—", s: counter ? "warn" : "ok" },
  ];
}

function Bridge() {
  const { me, checkout } = useSession(); const { latest } = useFeed();
  const [prem, setPrem] = useState<PF | null>(null);
  const [preview, setPreview] = useState(false);
  const active = !!me?.subscription?.active;
  useEffect(() => {
    if (!active) { setPrem(null); return; }
    const load = () => api<Premium>("/api/v1/premium/latest").then(r => setPrem(r.forecast)).catch(() => setPrem(null));
    load(); const t = setInterval(load, 60_000); return () => clearInterval(t);
  }, [active, latest?.forecast?.forecast_id]);
  // preview uses the documented sample event, clearly labelled as an example
  const example = useMemo(() => { const s = sample as unknown as { prediction: PF["prediction"]; ensembles: PF["ensembles"]; models: PF["models"]; market_analysis: PF["market_analysis"]; trade_decision: PF["trade_decision"] };
    return { direction: "UP", prediction: s.prediction, ensembles: s.ensembles, models: s.models, market_analysis: s.market_analysis, trade_decision: s.trade_decision } as unknown as PF; }, []);
  const view = active ? prem : preview ? example : null;
  const on = !!view;
  const wide = view?.ensembles?.wide, nn = view?.ensembles?.nn, td = view?.trade_decision;
  const teleAng = !on ? -60 : td?.action === "ENTRY" ? 60 : td?.action === "WAIT" ? 0 : -60;
  const modelsList = view?.models ?? (sample as unknown as { models: PF["models"] }).models;
  return (
    <section id="instruments"><div className="wrap">
      <div className="shead"><div><h2 className="rv">The bridge: why the needle points {latest?.forecast?.direction === "DOWN" ? "down" : "up"}.</h2>
        <p className="sub rv">Seven models vote. Two ensembles must sit inside their zone. Filters light up. The telegraph gives the order.</p></div>
        {preview && !active && <span className="tag warn">Example, not a live forecast</span>}</div>
      <div className="bridge">
        <div className={`console rv ${on ? "live-on" : ""}`}>
          <div className="c-top">
            <Gauge name="WIDE ensemble" score={wide?.confidence_pct ?? null} min={wide?.threshold_min_pct} max={wide?.threshold_max_pct} ens i={0} />
            <Gauge name="NN ensemble" score={nn?.confidence_pct ?? null} min={nn?.threshold_min_pct} max={nn?.threshold_max_pct} ens i={1} />
            <div className="g tele">
              <svg viewBox="0 0 240 150"><Tele /><g className="hd" style={{ transform: `rotate(${teleAng}deg)` }}><line x1={120} y1={120} x2={120} y2={20} stroke="var(--ink)" strokeWidth={3} strokeLinecap="round" /><circle cx={120} cy={20} r={6} fill="var(--acc)" /></g>
                <circle cx={120} cy={120} r={9} fill="var(--brass)" /><text x={120} y={146} textAnchor="middle" fontSize={13} fill="var(--muted)">Order for this watch</text></svg>
              <div className="why">{td ? `${td.reason}${td.next_review_at ? ` Check at ${fmt.hm(td.next_review_at)}.` : ""}` : "Order hidden"}</div>
            </div>
          </div>
          <div className="models">{modelsList.map((m, i) => <Gauge key={m.id} name={m.id} score={on ? m.confidence_pct : null} i={i + 2} small />)}</div>
          <div className="lamps">{lampsOf(view).map(l => <div key={l.k} className={`lamp ${l.s}`}><i /><span>{l.k}</span><b>{l.v}</b></div>)}</div>
          <div className="legend3"><span><i style={{ background: "var(--zone)" }} />Threshold zone: the needle must be inside</span><span><i style={{ background: "var(--acc)" }} />Ensemble</span><span><i style={{ background: "var(--ink)" }} />Model</span></div>
          {!active && <div className="lockpane" style={preview ? { opacity: 0, pointerEvents: "none" } : undefined}><Icon n="lock" s={20} /><h3 style={{ marginTop: 6 }}>The bridge is locked</h3><p>Subscribers see every dial, lamp and order, live each hour.</p>
            <button className="btn btn-acc" style={{ width: "100%" }} onClick={checkout}>Unlock · $10 / 30 days</button>
            <button className="btn btn-line btn-sm" style={{ width: "100%", marginTop: 8 }} onClick={() => setPreview(true)}>Preview an example</button></div>}
        </div>
        <div className="sidebar">
          <div className="card"><div className="lbl">Early Access</div><div className="price">$10</div><p className="ink2">30 days · paid once in SOL · no auto-renewal</p>
            <button className="btn btn-acc" style={{ width: "100%", marginTop: 18 }} onClick={checkout}>{active ? `Active until ${fmt.date(me!.subscription!.expires_at!)} · add 30 days` : me?.wallet ? "Subscribe with SOL" : "Connect wallet to subscribe"}</button>
            {preview && !active && <button className="btn btn-line btn-sm" style={{ width: "100%", marginTop: 8 }} onClick={() => setPreview(false)}>Back to the locked view</button>}
            <p className="fine">Every subscription funds the research for PDQ Pro.</p></div>
          <div className="card"><h3>What the order means</h3>
            <div className="kv"><span><span className="tag ok">ENTRY</span></span><span className="ink2" style={{ fontSize: 14 }}>filters passed</span></div>
            <div className="kv"><span><span className="tag warn">WAIT</span></span><span className="ink2" style={{ fontSize: 14 }}>confirm at :15</span></div>
            <div className="kv"><span><span className="tag">SKIP</span></span><span className="ink2" style={{ fontSize: 14 }}>conditions not met</span></div></div>
        </div>
      </div>
    </div></section>
  );
}
function Tele() {
  const C = 120;
  const seg = (a1: number, a2: number, col: string, label: string, la: number) => { const p = (a: number) => [C + 92 * Math.sin(a * Math.PI / 180), C - 92 * Math.cos(a * Math.PI / 180)]; const [x1, y1] = p(a1), [x2, y2] = p(a2);
    return <g key={label}><path d={`M ${x1} ${y1} A 92 92 0 0 1 ${x2} ${y2}`} fill="none" stroke={col} strokeWidth={18} /><text x={C + 70 * Math.sin(la * Math.PI / 180)} y={C - 70 * Math.cos(la * Math.PI / 180) + 4} textAnchor="middle" fontFamily="var(--mono)" fontSize={12} fill="var(--ink2)">{label}</text></g>; };
  return <>{seg(-88, -31, "var(--s3)", "SKIP", -60)}{seg(-29, 29, "var(--warn-bg)", "WAIT", 0)}{seg(31, 88, "var(--up-bg)", "ENTRY", 60)}</>;
}

/* ---------------- trade it ---------------- */
// Venue fee assumptions until the live Phoenix / Jupiter adapters land (shown as "sample").
const FEES = { phoenix: { halfSpreadBps: 0.4, taker: 0.00035 }, jupiter: { fee: 0.0006, impact: 0.0001 } };
function Trade() {
  const { history, price } = useFeed();
  const [n, setN] = useState("10000");
  const N = Math.max(0, +n.replace(/\D/g, "") || 0), px = price?.reference?.price ?? 60000;
  const c1 = 2 * N * (FEES.phoenix.halfSpreadBps / 1e4 + FEES.phoenix.taker), c2 = 2 * N * (FEES.jupiter.fee + FEES.jupiter.impact);
  const ex = (history?.items ?? []).filter(isF).find(s => s.outcome.status === "CORRECT" || s.outcome.status === "INCORRECT");
  const move = ex && ex.reference_price && ex.outcome.close_price ? (ex.outcome.close_price - ex.reference_price) / ex.reference_price : null;
  const gross = move != null ? 10000 * move * (ex!.direction === "UP" ? 1 : -1) : null, cost = 2 * 10000 * (FEES.phoenix.halfSpreadBps / 1e4 + FEES.phoenix.taker);
  return (
    <section id="trade"><div className="wrap">
      <h2 className="rv">How traders use the heading.</h2>
      <p className="sub rv">PDQ never trades for you. This is how a subscriber can act on one watch, step by step.</p>
      <div className="steps">
        <div className="card rv"><span className="n">01 · :00</span><h3>Read the heading</h3><p>The needle and the mark, free for everyone, logged on Solana.</p></div>
        <div className="card rv"><span className="n">02 · :00–:15</span><h3>Check the order</h3><p>ENTRY, WAIT or SKIP from the bridge. WAIT means confirm at :15.</p></div>
        <div className="card rv"><span className="n">03 · entry</span><h3>Open on Solana</h3><p>Long for UP, short for DOWN, on Phoenix or Jupiter perps. Size to your own risk.</p></div>
        <div className="card rv"><span className="n">04 · :59</span><h3>Close the watch</h3><p>Exit at the close or on your stop. The next heading is already being set.</p></div>
      </div>
      <div className="example">
        <div className="card rv">{ex && move != null ? <>
          <div className="vh">The last scored watch, {fmt.hm(ex.period_start)}–{fmt.hm(ex.period_end)} UTC <span className="tag">Worked example</span></div>
          <div className="kv"><span>Heading</span><span className={ex.direction === "UP" ? "up" : "down"}>{ex.direction === "UP" ? "Up · long" : "Down · short"}</span></div>
          <div className="kv"><span>$10,000 at the mark</span><span className="num">{fmt.usd(ex.reference_price!)}</span></div>
          <div className="kv"><span>Close</span><span className="num">{fmt.usd(ex.outcome.close_price!)}</span></div>
          <div className="kv"><span>Position result</span><span className={`num ${gross! >= 0 ? "up" : "down"}`}>{fmt.signed(move * 100 * (ex.direction === "UP" ? 1 : -1))}% · {fmt.signed(gross!)} $</span></div>
          <div className="kv"><span>Entry and exit cost, sample Phoenix fees</span><span className="num">−{cost.toFixed(2)} $</span></div>
          <div className="kv"><span>Result before funding</span><span className={`num ${gross! - cost >= 0 ? "up" : "down"}`}>{fmt.signed(gross! - cost)} $</span></div>
          <p className="note">Computed from the log, not picked: this is simply the latest finished hour, right or wrong. Leverage multiplies both. Not a promise of results.</p>
        </> : <p className="ink2">The worked example appears after the first scored watch.</p>}</div>
        <div className="card calc rv"><div className="vh">Cost to set sail <span className="tag">Sample fees</span></div>
          <label className="lbl" htmlFor="nt">Position size, USD</label><div className="in"><input id="nt" inputMode="numeric" value={n} onChange={e => setN(e.target.value)} /><span className="lbl">USD</span></div>
          <div className="chips">{["1000", "10000", "50000", "100000"].map(v => <button key={v} onClick={() => setN(v)}>{+v / 1000}k</button>)}</div>
          <div className="kv"><span>Phoenix, spread + taker, in and out</span><span className="num">${c1.toFixed(2)}</span></div>
          <div className="kv"><span>Jupiter, fees + impact, in and out</span><span className="num">${c2.toFixed(2)}</span></div>
          <div className="kv"><span>Move needed to break even</span><span className="num">{N ? `+$${(Math.min(c1, c2) / N * px).toFixed(0)} on BTC` : "—"}</span></div>
          <p className="note">Fees here are assumptions. Live spreads and fees from Phoenix and Jupiter replace them when the venue adapters are connected.</p></div>
      </div>
    </div></section>
  );
}

/* ---------------- log ---------------- */
function Log() {
  const { history } = useFeed(); const s = history?.stats; const items = useMemo(() => history?.items ?? [], [history]);
  const book = useRef<HTMLDivElement>(null); const [hit, setHit] = useState(0);
  const acc = s?.direction_accuracy != null ? s.direction_accuracy * 100 : null;
  useEffect(() => {
    const el = book.current; if (!el || acc == null) return;
    const io = new IntersectionObserver(es => { if (!es[0].isIntersecting) return; io.disconnect(); el.classList.add("go"); const t0 = performance.now();
      const st = (k: number) => { const x = Math.min(1, (k - t0) / 1200); setHit(acc * (1 - (1 - x) ** 3)); if (x < 1) requestAnimationFrame(st); }; requestAnimationFrame(st); }, { threshold: 0.2 });
    io.observe(el); return () => io.disconnect();
  }, [acc]);
  const cum = useMemo(() => { let a = 0; return items.filter(isF).filter(x => x.outcome.status === "CORRECT" || x.outcome.status === "INCORRECT").reverse().map(x => ({ time: Date.parse(x.period_end) / 1000, value: (a += (x.outcome.status === "CORRECT" ? 1 : 0) - 0.5) })); }, [items]);
  return (
    <section id="log"><div className="wrap">
      <div className="shead"><div><h2 className="rv">The log. Nothing torn out.</h2><p className="sub rv">Entered on Solana before each watch ends, scored after. Missed hours stay visible.</p></div>
        {s && <div className="tally rv">{s.published} logged · {s.correct} on course · {s.incorrect} off · {s.missed} missed</div>}</div>
      <div className="ver">
        <div className="rv"><div className="hit">{acc != null ? hit.toFixed(1) : "—"}<small>%</small></div><p className="muted" style={{ marginTop: 10 }}>on course, last {s?.window_hours ?? 72} hours · n = {s?.resolved ?? 0}</p></div>
        <div className="rv">{cum.length > 1 ? <Lines className="cum" lines={[{ data: cum, color: "--series", zero: true, label: true }]} /> : <div className="cum" />}<p className="lbl" style={{ marginTop: 8 }}>On-course watches above a coin toss, cumulative</p></div>
      </div>
      <div className="book" ref={book}><table><thead><tr><th>Watch, UTC</th><th>Heading</th><th className="r hide-m">Mark</th><th className="r">Close</th><th>Result</th><th className="hide-m">On Solana</th></tr></thead>
        <tbody>{items.slice(0, 10).map((x, i) => isF(x) ? (
          <tr key={x.forecast_id} style={{ "--d": i } as React.CSSProperties}><td className="num">{fmt.hm(x.period_start)}–{fmt.hm(x.period_end)}</td>
            <td className={x.direction === "UP" ? "up" : "down"}><Icon n={x.direction === "UP" ? "up" : "down"} s={14} /> {x.direction === "UP" ? "Up" : "Down"}</td>
            <td className="r num hide-m">{x.reference_price != null ? fmt.usd(x.reference_price) : "—"}</td><td className="r num">{x.outcome.close_price != null ? fmt.usd(x.outcome.close_price) : "—"}</td>
            <td>{x.outcome.status === "CORRECT" ? <span className="res up"><Icon n="check" s={14} />On course</span> : x.outcome.status === "INCORRECT" ? <span className="res down"><Icon n="x" s={14} />Off course</span> : <span className="muted">{x.outcome.status === "FLAT" ? "Flat" : "Pending"}</span>}</td>
            <td className="hide-m ink-line">{x.proof?.status === "ON_CHAIN_VERIFIED" && x.proof.signature ? <a href={`https://explorer.solana.com/tx/${x.proof.signature}?cluster=${x.proof.network}`} target="_blank" rel="noopener">{x.proof.signature.slice(0, 8)}…</a> : x.source === "mock" ? "demo, not on-chain" : "awaiting record"}</td></tr>
        ) : (
          <tr key={x.period_start} style={{ "--d": i } as React.CSSProperties}><td className="num">{fmt.hm(x.period_start)}–{fmt.hm(x.period_end)}</td><td className="muted">No heading</td><td className="hide-m" /><td /><td className="muted">Missed</td><td className="hide-m ink-line">—</td></tr>
        ))}</tbody></table></div>
      <p className="lbl" style={{ marginTop: 10 }}>{s?.mode === "demo" ? "Demo feed: the engine is not connected yet. Headings are random, closes are real Binance prices. " : ""}Direction accuracy is not trading profitability; a few hundred hours are needed before it means much.</p>
    </div></section>
  );
}

/* ---------------- community ---------------- */
function Community() {
  const { toast } = useSession(); const code = useRef<HTMLPreElement>(null);
  return (
    <section id="solana"><div className="wrap">
      <h2 className="rv">What PDQ gives the Solana community.</h2>
      <p className="sub rv">The heading is a public good: free to read, impossible to edit, easy to build on.</p>
      <div className="comm">
        <div className="pts rv">
          <div><span className="ico"><Icon n="feed" s={18} /></span><span><h3>An open forecast feed</h3><p>Every hourly heading is free at <code>/api/v1/forecasts/latest</code>. Bots, dashboards and AI agents read it directly.</p></span></div>
          <div><span className="ico"><Icon n="shield" s={18} /></span><span><h3>A registry anyone can verify</h3><p>One account per hour, derived from the hour itself. No server to trust.</p></span></div>
          <div><span className="ico"><Icon n="layers" s={18} /></span><span><h3>Flow for Solana perps</h3><p>Each heading links to Phoenix and Jupiter with execution costs.</p></span></div>
          <div><span className="ico"><Icon n="bolt" s={18} /></span><span><h3>Cheap enough to run forever</h3><p>A record every hour costs a fraction of a cent in fees.</p></span></div>
        </div>
        <div className="rv">
          <div className="code"><div className="bar"><span>Read the heading from any app</span><button className="btn btn-line btn-sm" style={{ height: 30 }} onClick={async () => { try { await navigator.clipboard.writeText(code.current?.innerText ?? ""); toast("Copied"); } catch { toast("Copy is blocked here"); } }}>Copy</button></div>
<pre ref={code}><span className="c">{"// 1. Plain HTTP, no key"}</span>{"\n"}<span className="k">const</span>{" f = "}<span className="k">await</span>{" (await fetch("}<span className="s">&quot;https://pdq.app/api/v1/forecasts/latest&quot;</span>{")).json();\n// → { forecast: { direction: \"UP\", reference_price, period_start, proof } }\n\n"}<span className="c">{"// 2. Straight from Solana, once the registry program is live"}</span>{"\n"}<span className="k">const</span>{" [pda] = PublicKey.findProgramAddressSync(\n  [Buffer.from("}<span className="s">&quot;forecast&quot;</span>{"), Buffer.from("}<span className="s">&quot;BTC-H1&quot;</span>{"), u64(hourStart)], REGISTRY);\n"}<span className="k">const</span>{" acc = "}<span className="k">await</span>{" connection.getAccountInfo(pda);"}</pre></div>
          <div className="ports">
            <div className="card"><div className="vh">Phoenix · BTC-PERP <span className="tag">Adapter next</span></div><div className="kv"><span>Mark, spread</span><span className="muted">live data soon</span></div></div>
            <div className="card"><div className="vh">Jupiter Perps · BTC <span className="tag">Adapter next</span></div><div className="kv"><span>Oracle, impact</span><span className="muted">live data soon</span></div></div>
          </div>
        </div>
      </div>
    </div></section>
  );
}

/* ---------------- next ---------------- */
function Next() {
  const { history, latest } = useFeed(); const { checkout } = useSession();
  const pts = (history?.items ?? []).filter(isF).filter(x => x.outcome.close_price).slice(0, 10).reverse().map(x => ({ time: Date.parse(x.period_end) / 1000, value: x.outcome.close_price! }));
  const L = pts.at(-1)?.value, base = latest?.forecast ? Date.parse(latest.forecast.period_start) / 1000 : null;
  const cone = L && base ? [0, 1, 2, 3].map(i => ({ t: base + i * 1200, e: L + i * 55, u: L + i * 55 + i * i * 90, d: L + i * 55 - i * i * 90 })) : [];
  return (
    <section id="next"><div className="wrap">
      <h2 className="rv">Next: dead reckoning.</h2>
      <div className="dr">
        <div className="rv"><p className="sub" style={{ margin: "0 0 24px" }}>Position is direction plus speed plus time. PDQ Pro adds the rest: the expected close and its cone.</p>
          <div className="formula"><span className="have">Direction</span><b>+</b><span>Speed</span><b>+</b><span>Time</span><b>=</b><span className="goal">Position</span></div>
          <div className="road"><div><span>Live</span><span>Heading every hour</span></div><div className="on"><span>Now</span><span>Log on Solana, wallet access</span></div><div><span>Research</span><span>Expected close</span></div><div><span>Planned</span><span>Range · PDQ Pro, separate tier</span></div></div></div>
        <div className="rv">{cone.length ? <Lines className="cone" hideScale lines={[{ data: pts, color: "--series" }, { data: cone.map(c => ({ time: c.t, value: c.e })), color: "--acc-data", dashed: true }, { data: cone.map(c => ({ time: c.t, value: c.u })), color: "--brass", width: 1 }, { data: cone.map(c => ({ time: c.t, value: c.d })), color: "--brass", width: 1 }]} /> : <div className="cone" />}
          <p className="lbl" style={{ marginTop: 8 }}>Illustration, not a live prediction</p></div>
      </div>
      <div className="join rv"><div><h3>Fund the next instrument.</h3><p>Early Access pays for research. A subscription, not an investment.</p></div><button className="btn btn-acc" onClick={checkout}>Join · $10 / 30 days</button></div>
    </div></section>
  );
}
