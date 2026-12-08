"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import sample from "@/data/forecast.sample.json";
import { api, fmt, type History, type Perps, type Premium, type PublicForecast, type Series, type Slot, type Stats, type Venue } from "@/lib/client/api";
import { Lines, TrackChart, type HourMark } from "./Charts";
import { Faq } from "./Faq";
import { Icon } from "./Icon";
import { LongBaselinesCard, MarketContextSection, positioningLamp, SolanaLiquidityCard, useMarketContext } from "./MarketContext";
import { Info } from "./Modal";
import { TrackRecord } from "./TrackRecord";
import { useFeed, useSession } from "./Providers";

const H = 3_600_000;
const isF = (s: Slot): s is PublicForecast => s.forecast_id !== null;
const PREVIEW = "pdq:preview";
const openPreview = () => { window.dispatchEvent(new Event(PREVIEW)); document.getElementById("analytics")?.scrollIntoView({ behavior: "smooth" }); };

/* reveal-on-view, one observer for the page */
function useReveal() {
  useEffect(() => {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.05 });
    const scan = () => document.querySelectorAll(".rv:not(.in)").forEach(x => io.observe(x));
    scan();
    // Sections that load their data later (CoinGecko, Solana liquidity, baselines) add .rv nodes after mount: watch for them too.
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, []);
}

export default function Home() {
  useReveal();
  return <>
    <main className="wrap"><Hero /><Strip /></main>
    <Chart /><Analytics /><EarlyAccess /><TrackRecord /><Performance /><HistorySection /><MarketContextSection /><PerpsSection /><WhySolana /><Research /><Pro /><Roadmap /><Support /><Faq />
  </>;
}

/* ---------------- shared bits ---------------- */
const PROOF: Record<string, { t: string; c: string; tip: string }> = {
  VERIFIED: { t: "Verified", c: "ok", tip: "Recorded on Solana within 60 seconds of the hour's start" },
  PENDING: { t: "Pending", c: "warn", tip: "Waiting for the Solana record to be confirmed" },
  LATE: { t: "Late", c: "bad", tip: "Recorded on Solana after the 60-second deadline; not counted as a timely proof" },
  UNVERIFIED: { t: "Unverified", c: "", tip: "No valid Solana record for this forecast" },
  DEMO: { t: "Demo · not on-chain", c: "", tip: "Demo feed: this forecast was not recorded on Solana" },
  MISSED: { t: "Missed", c: "bad", tip: "No forecast was published for this hour" },
};
function ProofTag({ f }: { f: PublicForecast | null }) {
  const st = f ? f.proof_state : "MISSED", p = PROOF[st];
  const sig = f?.proof?.signature;
  return <span className="prooftag">
    <span className={`tag ${p.c}`} title={p.tip}>{st === "VERIFIED" && <Icon n="shield" s={12} />}{p.t}</span>
    {sig && (st === "VERIFIED" || st === "LATE") && <a className="ink-line" href={`https://explorer.solana.com/tx/${sig}?cluster=${f!.proof!.network}`} target="_blank" rel="noopener">{sig.slice(0, 8)}… <Icon n="ext" s={12} /></a>}
  </span>;
}
function Result({ s }: { s: PublicForecast["outcome"]["status"] }) {
  if (s === "CORRECT") return <span className="res up"><Icon n="check" s={14} />Correct</span>;
  if (s === "INCORRECT") return <span className="res down"><Icon n="x" s={14} />Incorrect</span>;
  return <span className="muted">{s === "FLAT" ? "Flat" : s === "NO_DATA" ? "No data" : "Pending"}</span>;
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
    const q = (v: number) => +v.toFixed(2); // rounded so server and browser trig agree (no hydration mismatch)
    return <line key={a} x1={q(C + r1 * Math.cos(rad))} y1={q(C + r1 * Math.sin(rad))} x2={q(C + 226 * Math.cos(rad))} y2={q(C + 226 * Math.sin(rad))} stroke={big ? "var(--ink2)" : "var(--muted)"} strokeWidth={big ? 1.5 : 1} opacity={big ? 1 : 0.5} />; }), []);
  const k = start ? Math.min(0.9999, Math.max(0, (now - start) / H)) : 0, r = 238, a = k * 2 * Math.PI;
  const prog = `M ${C} ${C - r} A ${r} ${r} 0 ${k > 0.5 ? 1 : 0} 1 ${(C + r * Math.sin(a)).toFixed(1)} ${(C - r * Math.cos(a)).toFixed(1)}`;
  const col = dir === "DOWN" ? "var(--down)" : "var(--up)";
  return (
    <svg viewBox="0 0 480 480" role="img" aria-label={dir ? `Forecast compass: ${dir} for this hour` : "Forecast compass: no forecast yet"}>
      <circle cx={C} cy={C} r={232} fill="var(--s1)" stroke="var(--edge2)" /><circle cx={C} cy={C} r={176} fill="none" stroke="var(--edge)" />{ticks}
      <path d={`M ${C - 150} ${C} A 150 150 0 0 1 ${C + 150} ${C}`} fill="none" stroke="var(--up)" strokeWidth={10} opacity={dir === "UP" ? 0.5 : 0.14} />
      <path d={`M ${C + 150} ${C} A 150 150 0 0 1 ${C - 150} ${C}`} fill="none" stroke="var(--down)" strokeWidth={10} opacity={dir === "DOWN" ? 0.5 : 0.14} />
      <text x={C + 28} y={C - 96} fontSize={13} fill="var(--muted)">close above reference</text>
      <text x={C + 28} y={C + 106} fontSize={13} fill="var(--muted)">close below reference</text>
      <text x={C} y={62} textAnchor="middle" fontSize={24} fontWeight={500} fill="var(--up)">UP</text>
      <text x={C} y={438} textAnchor="middle" fontSize={24} fontWeight={500} fill="var(--down)">DOWN</text>
      <text x={40} y={C + 5} textAnchor="middle" fontFamily="var(--mono)" fontSize={11} fill="var(--muted)">:45</text>
      <text x={440} y={C + 5} textAnchor="middle" fontFamily="var(--mono)" fontSize={11} fill="var(--muted)">:15</text>
      {start && <path suppressHydrationWarning d={prog} fill="none" stroke="var(--acc)" strokeWidth={3} strokeLinecap="round" />}
      {dir && <g ref={needle} id="needle"><path d={`M${C} 84 L${C + 16} ${C} L${C} ${C + 18} L${C - 16} ${C} Z`} fill={col} /><path d={`M${C} 396 L${C + 16} ${C} L${C} ${C - 18} L${C - 16} ${C} Z`} fill="var(--s3)" /></g>}
      <circle cx={C} cy={C} r={10} fill="var(--bg)" stroke="var(--brass)" strokeWidth={2} />
    </svg>
  );
}

const HowToRead = () => <Info title="How to read the forecast">
  <p>UP means the model expects the hourly close above the reference price. DOWN means it expects a close below that price. The forecast stays fixed throughout the hour.</p>
  <p>The reference price is BTCUSDT on Binance spot at the start of the hour. The ring around the compass shows how much of the hour has passed.</p>
  <p>The basic forecast is recorded on Solana as a public proof. Solana records the forecast, not a trade.</p>
</Info>;

/* ---------------- hero + live forecast ---------------- */
function Hero() {
  const { latest, price, now } = useFeed(); const { checkout } = useSession();
  const f = latest?.forecast;
  const current = !!f && !latest?.stale;
  const live = current && f!.available && !!f!.direction;
  const start = f ? Date.parse(f.period_start) : null;
  const nextAt = latest?.next_forecast_at ? Date.parse(latest.next_forecast_at) : null;
  const curStart = Math.floor(now / H) * H;
  const px = price?.reference?.price ?? null, d = live && px != null && f?.reference_price != null ? px - f.reference_price : null;
  const up = f?.direction === "UP";
  // explicit states instead of a blank compass
  const state = !f ? "none" : live ? "live" : current ? "unavailable" : now - (nextAt ? nextAt - H : curStart) > 5 * 60_000 ? "missing" : "delayed";
  return (
    <div className="hero-wrap">
      <div className="hero-top">
        <h1>AI-Powered Bitcoin Forecasting</h1>
        <p className="sub">Building the next generation of AI price prediction technology for perpetual futures markets.</p>
      </div>
      <div className="hero" id="forecast">
        <div className="cbox"><div className="compass"><Compass dir={live ? f!.direction : null} start={live ? start : curStart} now={now} /></div></div>
        <div>
          <div className="watch"><i />Bitcoin · forecast period <span className="num">{live ? `${fmt.hm(f!.period_start)}–${fmt.hm(f!.period_end)}` : `${fmt.hm(curStart)}–${fmt.hm(curStart + H)}`}</span> UTC
            {latest?.mode === "demo" && <span className="tag warn" title="The engine is not connected yet; this is a demo feed on devnet">Devnet demo</span>}<HowToRead /></div>
          {live ? <>
            <div className="lbl" style={{ marginTop: 14 }}>AI forecast</div>
            <div className={`dirbig ${up ? "up" : "down"}`}><Icon n={up ? "up" : "down"} s={64} /><span>{up ? "UP" : "DOWN"}</span></div>
            <p className="mark">BTC is expected to close this hour {up ? "above" : "below"} the reference price.</p>
          </> : <>
            <div className="head waiting">{state === "none" ? "Awaiting next AI forecast" : state === "unavailable" ? "No forecast this hour" : state === "missing" ? "Forecast missing" : "Awaiting next AI forecast"}</div>
            <p className="mark">{state === "none" ? "The history starts with the engine's first published hour."
              : state === "unavailable" ? "The engine reported that no forecast is available for this hour. It is shown as missed in the history."
              : state === "missing" ? "This hour's forecast has not arrived. It will be shown as missed; we never fill a gap with a guess."
              : "The forecast for this hour is being published. Delays are shown, never hidden."}</p>
          </>}
          <div className="reads">
            <div><div className="lbl">Reference price</div><div className="v num">{live && f!.reference_price != null ? fmt.usd(f!.reference_price) : "—"}</div></div>
            <div><div className="lbl">Now · {price?.reference?.symbol ?? "BTCUSDT"}</div><div className="v num">{px != null ? fmt.usd(px) : "—"}</div></div>
            <div><div className="lbl">vs reference</div><div className={`v num ${d == null ? "" : d >= 0 ? "up" : "down"}`}>{d != null ? fmt.signed(d) : "—"}</div></div>
            <div><div className="lbl">Time left</div><div className="v num" suppressHydrationWarning>{fmt.mmss(curStart + H - now)}</div></div>
          </div>
          <div className="proofrow"><span className="lbl">Solana Proof</span>{live ? <ProofTag f={f!} /> : <span className="tag">No forecast to prove yet</span>}</div>
          <div className="cta"><button className="btn btn-acc" onClick={checkout}>Unlock Advanced Intelligence · $10</button><button className="btn btn-line" onClick={openPreview}>Preview a sample forecast</button></div>
        </div>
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
    <div className="strip-h"><span>Recent forecasts: direction and result</span><span>{latest?.mode === "demo" ? "Devnet demo · not recorded on-chain" : "Basic forecasts are recorded on Solana"}</span></div>
    <div className="strip">
      {items.map((s, i) => {
        const cur = Date.parse(s.period_end) > Date.now();
        if (!isF(s)) return <div key={s.period_start} className="w" style={{ "--d": i } as React.CSSProperties} title="No forecast was published for this hour"><span className="t num">{fmt.hm(s.period_start)}</span><span className="f muted"><Icon n="minus" s={18} /></span><span className="lbl">missed</span></div>;
        const o = s.outcome.status;
        return <div key={s.forecast_id} className={`w ${cur ? "now" : ""}`} style={{ "--d": i } as React.CSSProperties} title={`${fmt.hm(s.period_start)} UTC · ${s.direction ?? "none"} · ${o.toLowerCase()}`}>
          <span className="t num">{fmt.hm(s.period_start)}</span>
          <span className={`f ${s.direction === "UP" ? "up" : "down"}`}><Icon n={s.direction === "UP" ? "up" : "down"} s={18} /></span>
          {cur ? <span className="lbl">live</span> : o === "CORRECT" || o === "INCORRECT" ? <span className={`o ${o === "CORRECT" ? "ok" : "bad"}`}><Icon n={o === "CORRECT" ? "check" : "x"} s={12} /></span> : <span className="lbl">{o === "FLAT" ? "flat" : "…"}</span>}
        </div>;
      })}
      {nextAt && <div className="w next" style={{ "--d": 13 } as React.CSSProperties}><span className="t num">{fmt.hm(nextAt)}</span><span className="f"><Icon n="minus" s={18} /></span><span className="lbl">next</span></div>}
    </div>
  </>;
}

/* ---------------- live chart ---------------- */
function Chart() {
  const { latest, history, now } = useFeed(); const f = latest?.forecast;
  const [series, setSeries] = useState<Series | null>(null);
  const [live, setLive] = useState<number | null>(null);
  // Two finished hours plus the current one, refreshed every 20 s; the last price every 3 s in between.
  useEffect(() => { const load = () => { const from = Math.floor(Date.now() / H) * H - 2 * H; api<Series>(`/api/v1/market/series?minutes=${Math.min(180, Math.ceil((Date.now() - from) / 60_000))}`).then(setSeries).catch(() => {}); };
    load(); const t = setInterval(load, 20_000); return () => clearInterval(t); }, []);
  useEffect(() => { const tick = () => api<{ reference: { price: number } | null }>("/api/v1/market/price").then(p => setLive(p.reference?.price ?? null)).catch(() => {}); tick(); const t = setInterval(tick, 3_000); return () => clearInterval(t); }, []);
  const curStart = Math.floor(now / H) * H;
  const cur = f && Date.parse(f.period_start) === curStart && !latest?.stale ? f : null;
  const hours = useMemo<HourMark[]>(() => {
    const m = new Map<number, HourMark>();
    for (const x of history?.items ?? []) if (x.forecast_id && x.reference_price != null) m.set(Date.parse(x.period_start), { start: Date.parse(x.period_start), ref: x.reference_price, dir: x.direction, outcome: Date.parse(x.period_end) > Date.now() ? "PENDING" : x.outcome.status });
    if (f?.reference_price != null) m.set(Date.parse(f.period_start), { start: Date.parse(f.period_start), ref: f.reference_price, dir: f.direction, outcome: "PENDING" });
    return [...m.values()];
  }, [history, f]);
  const px = live ?? series?.reference.points.at(-1)?.[1] ?? null, ref = cur?.reference_price ?? null;
  const chg = px != null && ref ? (px / ref - 1) * 100 : null;
  const onSide = chg == null || !cur?.direction ? null : chg === 0 ? null : (cur.direction === "UP") === (chg > 0);
  const left = curStart + H - now, done = Math.min(100, Math.max(0, (now - curStart) / H * 100));
  return (
    <section id="chart" className="tight"><div className="wrap">
      <div className="shead"><div><h2 className="rv">This hour, live.</h2><p className="sub rv">The scoring market against the reference price. The forecast is judged on the hourly close.</p></div></div>
      <div className="trackw rv">
        <div className="hud">
          <div><div className="lbl">Forecast · {fmt.hm(new Date(curStart).toISOString())}–{fmt.hm(new Date(curStart + H).toISOString())} UTC</div>
            <div className={`big ${cur?.direction === "UP" ? "up" : cur?.direction === "DOWN" ? "down" : ""}`}>{cur?.direction ? `${cur.direction === "UP" ? "↑" : "↓"} ${cur.direction}` : "None yet"}</div></div>
          <div><div className="lbl">Reference</div><div className="mid num">{ref != null ? fmt.usd0(ref) : "—"}</div></div>
          <div><div className="lbl"><span className="ldot" /> Now · Binance</div><div className="mid num">{px != null ? fmt.usd0(px) : "—"}{chg != null && <span className={`chg ${chg >= 0 ? "up" : "down"}`}> {chg >= 0 ? "+" : ""}{chg.toFixed(3)}%</span>}</div></div>
          <div><div className="lbl">Status</div><div className="mid">{onSide == null ? <span className="tag">{cur ? "At the reference" : "Waiting"}</span> : <span className={`tag ${onSide ? "ok" : "bad"}`}>{onSide ? "On the forecast side" : "Against the forecast"}</span>}</div></div>
          <div className="cd"><div className="lbl">Closes in</div><div className="big num" suppressHydrationWarning>{fmt.mmss(left)}</div></div>
        </div>
        <TrackChart className="track" reference={series?.reference.points ?? []} solana={series?.solana.points ?? []} mark={ref} start={cur ? curStart : null} live={live} hours={hours} />
        <div className="hbar" title={`${done.toFixed(0)}% of the hour passed`}><i suppressHydrationWarning style={{ width: `${done}%` }} /></div>
      </div>
      <div className="key"><span><i style={{ background: "var(--series)" }} />{series?.reference.symbol ?? "BTCUSDT"} · Binance spot, the scoring market (green above the reference, red below in the current hour)</span><span><i style={{ background: "var(--muted)" }} />BTC on Solana · {series?.solana.pool ?? "Orca cbBTC/USDC"}, CoinGecko onchain{series && !series.solana.points.length ? " (no recent trades returned right now)" : ""}{series?.solana.outliers_hidden ? ` (${series.solana.outliers_hidden} single prints over 0.5% from Binance not drawn)` : ""}</span><span><i style={{ background: "var(--target)" }} />Reference price of each hour</span><span><i style={{ background: "var(--acc-data)" }} />Forecast and result (hit or miss)</span></div>
    </div></section>
  );
}

/* ---------------- advanced AI intelligence (premium) ---------------- */
type PF = NonNullable<Premium["forecast"]>;
const SC: [number, number] = [50, 66];
const ang = (v: number) => -90 + (Math.max(SC[0], Math.min(SC[1], v)) - SC[0]) / (SC[1] - SC[0]) * 180;
const arc = (a1: number, a2: number, r: number) => { const p = (a: number) => [100 + r * Math.sin(a * Math.PI / 180), 100 - r * Math.cos(a * Math.PI / 180)]; const [x1, y1] = p(a1), [x2, y2] = p(a2); return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`; };

function Gauge({ name, sub, score, min, max, ens, i, small, dir }: { name: string; sub?: string; score: number | null; min?: number | null; max?: number | null; ens?: boolean; i: number; small?: boolean; dir?: "UP" | "DOWN" | null }) {
  const ticks = [];
  for (let v = SC[0]; v <= SC[1]; v += 2) { const a = ang(v), big = v % 4 === 2, q = (x: number) => [100 + x * Math.sin(a * Math.PI / 180), 100 - x * Math.cos(a * Math.PI / 180)]; const [x1, y1] = q(big ? 70 : 74), [x2, y2] = q(80);
    ticks.push(<line key={v} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--muted)" strokeWidth={big ? 1.5 : 1} opacity={big ? 1 : 0.5} />); }
  return (
    <div className={`g ${small ? "sm" : ""}`}>
      <svg viewBox="0 0 200 116">
        {min != null && <path d={arc(ang(min), ang(max ?? SC[1]), 84)} fill="none" stroke="var(--zone)" strokeWidth={10} />}
        <path d={arc(-90, 90, 80)} fill="none" stroke="var(--s3)" strokeWidth={2} />{ticks}
        {!small && <><text x={22} y={114} fontFamily="var(--mono)" fontSize={11} fill="var(--muted)">50%</text><text x={178} y={114} textAnchor="end" fontFamily="var(--mono)" fontSize={11} fill="var(--muted)">66%</text></>}
        <g className="nd" style={{ "--a": `${ang(score ?? 50).toFixed(1)}deg`, "--d": i } as React.CSSProperties}><line x1={100} y1={100} x2={100} y2={small ? 34 : 28} stroke={ens ? "var(--acc)" : "var(--ink)"} strokeWidth={small ? 2.5 : 3} strokeLinecap="round" /></g>
        <circle cx={100} cy={100} r={small ? 6 : 7} fill="var(--brass)" />
      </svg>
      <div className={`nm ${small ? "m" : ""}`}>{name}{sub && <span className="lbl"> · {sub}</span>}</div>
      <div className="vl">{score != null ? <>{dir && <span className={dir === "UP" ? "up" : "down"}>{dir === "UP" ? "↑" : "↓"} </span>}{score.toFixed(1)}%</> : "—"}</div>
      {min != null && !small && <div className="lbl zone">entry zone ≥ {min}%{max != null ? ` and < ${max}%` : ""}</div>}
    </div>
  );
}

function lampsOf(f: PF | null) {
  const ma = f?.market_analysis ?? {}, p = f?.prediction, m15 = f?.m15_confirmation;
  const counter = ma.trend?.signal_alignment === "COUNTERTREND";
  return [
    { k: "Model agreement", v: p?.votes_up != null ? `${f!.direction === "UP" ? p.votes_up : p.votes_down} of ${(p.votes_up ?? 0) + (p.votes_down ?? 0)} agree` : "—", s: p?.model_agreement ? "ok" : "warn" },
    { k: "Market chaos", v: ma.chaos?.score != null ? `${ma.chaos.score.toFixed(1)} ${(ma.chaos.status ?? "").toLowerCase()}` : "—", s: ma.chaos?.trade_allowed === false ? "warn" : "ok" },
    { k: "Signal sanity", v: (ma.sanity?.status ?? "—").toLowerCase().replace(/_/g, " "), s: ma.sanity?.trade_allowed === false ? "warn" : "ok" },
    { k: "Hourly trend", v: ma.trend?.direction ? `${ma.trend.direction.toLowerCase()}${counter ? ", countertrend" : ""}` : "—", s: counter ? "warn" : "ok" },
    { k: "M15 confirmation", v: !m15 ? "—" : !m15.required ? "not required" : m15.confirmed === true ? "confirmed" : m15.confirmed === false ? "not confirmed" : "pending", s: m15?.required && m15.confirmed !== true ? "warn" : "ok" },
  ];
}

const HowToUse = () => <Info text title="How to use the signal" label="How to use the signal">
  <p>Review the strategy filters and entry status. ENTRY means the configured conditions passed; WAIT means confirmation is pending; SKIP means the conditions were not met. This is analytical information, not an executed order.</p>
  <p>A WAIT is checked again at :15 (M15 confirmation). The hourly forecast itself never changes; only the entry status can.</p>
  <p>The forecast is scored on the hourly close, but exits, stops and risk management belong to your own strategy. PDQ does not execute trades.</p>
</Info>;
const DECISION_TIP = { ENTRY: "The configured entry conditions passed", WAIT: "Confirmation is pending; checked again at :15", SKIP: "The entry conditions were not met", UNAVAILABLE: "No decision for this hour" };

function Analytics() {
  const { me, checkout } = useSession(); const { latest } = useFeed(); const { c: mctx } = useMarketContext();
  const [prem, setPrem] = useState<PF | null>(null);
  const [preview, setPreview] = useState(false);
  const active = !!me?.subscription?.active;
  useEffect(() => { const on = () => setPreview(true); window.addEventListener(PREVIEW, on); return () => window.removeEventListener(PREVIEW, on); }, []);
  useEffect(() => {
    if (!active) { setPrem(null); return; }
    const load = () => api<Premium>("/api/v1/premium/latest").then(r => setPrem(r.forecast)).catch(() => setPrem(null));
    load(); const t = setInterval(load, 60_000); return () => clearInterval(t);
  }, [active, latest?.forecast?.forecast_id]);
  // The preview is the documented sample event, clearly labelled as an example. Live premium data is only served to subscribers.
  const example = useMemo(() => { const s = sample as unknown as { prediction: PF["prediction"]; ensembles: PF["ensembles"]; models: PF["models"]; market_analysis: PF["market_analysis"]; trade_decision: PF["trade_decision"]; m15_confirmation: PF["m15_confirmation"] };
    return { direction: "UP", prediction: s.prediction, ensembles: s.ensembles, models: s.models, market_analysis: s.market_analysis, trade_decision: s.trade_decision, m15_confirmation: s.m15_confirmation } as unknown as PF; }, []);
  // Preview: the current hour from the demo simulator when it is running; the documented sample event otherwise.
  const [demoPrev, setDemoPrev] = useState<PF | null>(null);
  useEffect(() => {
    if (!preview || active) return;
    const load = () => api<Premium>("/api/v1/premium/preview").then(r => setDemoPrev(r.forecast)).catch(() => setDemoPrev(null));
    load(); const t = setInterval(load, 60_000); return () => clearInterval(t);
  }, [preview, active, latest?.forecast?.forecast_id]);
  const view = active ? prem : preview ? (demoPrev ?? example) : null;
  const on = !!view;
  const wide = view?.ensembles?.wide, nn = view?.ensembles?.nn, td = view?.trade_decision;
  const teleAng = !on ? -60 : td?.action === "ENTRY" ? 60 : td?.action === "WAIT" ? 0 : -60;
  const modelsList = view?.models ?? (sample as unknown as { models: PF["models"] }).models;
  const label = (i: number) => { const m = modelsList[i]; const n = modelsList.slice(0, i + 1).filter(x => x.group === m.group).length; return `${m.group} ${n}`; };
  return (
    <section id="analytics"><div className="wrap">
      <div className="shead"><div><h2 className="rv">Advanced AI Intelligence</h2>
        <p className="sub rv">Go beyond the basic UP or DOWN forecast. Explore the individual predictions of seven AI models, ensemble confidence, signal thresholds, market conditions and entry confirmation filters.</p>
        <p className="sub rv" style={{ marginTop: 6 }}>Understand not only what our system predicts, but also how reliable the current signal is and whether the strategy&apos;s entry conditions are met.</p></div>
        <div className="shead-r">{preview && !active && <span className="tag warn">{demoPrev ? "Demo simulator, this hour" : "Sample forecast, not live"}</span>}<HowToUse /></div></div>
      <div className="bridge">
        <div className={`console rv ${on ? "live-on" : ""}`}>
          <div className="c-top">
            <Gauge name="WIDE ensemble" sub="4 models" score={wide?.confidence_pct ?? null} min={wide?.threshold_min_pct} max={wide?.threshold_max_pct} ens i={0} dir={on ? wide?.direction : null} />
            <Gauge name="NN ensemble" sub="3 models" score={nn?.confidence_pct ?? null} min={nn?.threshold_min_pct} max={nn?.threshold_max_pct} ens i={1} dir={on ? nn?.direction : null} />
            <div className="g tele">
              <svg viewBox="0 0 240 150"><Tele /><g className="hd" style={{ transform: `rotate(${teleAng}deg)` }}><line x1={120} y1={120} x2={120} y2={20} stroke="var(--ink)" strokeWidth={3} strokeLinecap="round" /><circle cx={120} cy={20} r={6} fill="var(--acc)" /></g>
                <circle cx={120} cy={120} r={9} fill="var(--brass)" /><text x={120} y={146} textAnchor="middle" fontSize={13} fill="var(--muted)">Trade Decision</text></svg>
              <div className="why" title={td ? DECISION_TIP[td.action] : undefined}>{td ? `${td.action}: ${td.reason}${td.next_review_at ? ` Next check ${fmt.hm(td.next_review_at)} UTC.` : ""}` : "Decision hidden"}</div>
            </div>
          </div>
          <div className="models">{modelsList.map((m, i) => <Gauge key={m.id} name={label(i)} score={on ? m.confidence_pct : null} i={i + 2} small dir={on ? m.direction : null} />)}</div>
          <div className="lamps">{[...lampsOf(view), positioningLamp(on ? mctx : null, view?.direction)].map(l => <div key={l.k} className={`lamp ${l.s}`}><i /><span>{l.k}</span><b>{l.v}</b></div>)}</div>
          <div className="legend3"><span><i style={{ background: "var(--zone)" }} />Entry zone from the signal: the ensemble must sit inside</span><span><i style={{ background: "var(--acc)" }} />Ensemble</span><span><i style={{ background: "var(--ink)" }} />Model</span></div>
          {!active && <div className="lockpane" style={preview ? { opacity: 0, pointerEvents: "none" } : undefined}><Icon n="lock" s={20} /><h3 style={{ marginTop: 6 }}>Live analytics are locked</h3><p>Early Access shows every model, threshold, filter and decision, live each hour.</p>
            <button className="btn btn-acc" style={{ width: "100%" }} onClick={checkout}>Subscribe with SOL · $10</button>
            <button className="btn btn-line btn-sm" style={{ width: "100%", marginTop: 8 }} onClick={() => setPreview(true)}>Preview a sample forecast</button></div>}
        </div>
        <div className="sidebar">
          <div className="card"><h3>Trade Decision</h3>
            <div className="kv"><span><span className="tag ok" title={DECISION_TIP.ENTRY}>ENTRY</span></span><span className="ink2" style={{ fontSize: 14 }}>conditions passed</span></div>
            <div className="kv"><span><span className="tag warn" title={DECISION_TIP.WAIT}>WAIT</span></span><span className="ink2" style={{ fontSize: 14 }}>confirmation at :15</span></div>
            <div className="kv"><span><span className="tag" title={DECISION_TIP.SKIP}>SKIP</span></span><span className="ink2" style={{ fontSize: 14 }}>conditions not met</span></div>
            <p className="note">Analytical information, not an executed order.</p></div>
          <div className="card"><h3>Read the numbers right</h3>
            <p className="note" style={{ marginTop: 6 }}>Confidence is the model&apos;s score for its direction, not the probability of a profitable trade. Thresholds come from each hour&apos;s signal.</p>
            {preview && !active && <button className="btn btn-line btn-sm" style={{ width: "100%", marginTop: 12 }} onClick={() => setPreview(false)}>Back to the locked view</button>}</div>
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

/* ---------------- early access ---------------- */
function EarlyAccess() {
  const { me, checkout } = useSession(); const active = !!me?.subscription?.active;
  return (
    <section id="access" className="tight"><div className="wrap">
      <div className="ea rv">
        <div>
          <div className="lbl">PDQ Early Access</div>
          <h2 style={{ marginTop: 6 }}>Unlock full hourly AI intelligence for $10 in SOL — 30 days of access.</h2>
          <ul className="ticks">
            <li>Individual confidence of all seven models</li><li>WIDE &amp; NN ensemble analytics</li><li>Signal thresholds and market filters</li>
            <li>ENTRY / WAIT / SKIP decisions</li><li>15-minute entry confirmation</li>
          </ul>
          <p className="ea-strong">Access today&apos;s technology. Help build tomorrow&apos;s.</p>
          <p className="ink2">Every subscription supports our ongoing research into Bitcoin price, movement magnitude and range forecasting for perpetual futures markets.</p>
        </div>
        <div className="card ea-card">
          <div className="price">$10</div><p className="ink2">paid in SOL at a live quote held for 10 minutes</p>
          <button className="btn btn-acc" style={{ width: "100%", marginTop: 18 }} onClick={checkout}>{active ? `Active until ${fmt.date(me!.subscription!.expires_at!)} · add 30 days` : "Subscribe with SOL"}</button>
          <button className="btn btn-line" style={{ width: "100%", marginTop: 8 }} onClick={openPreview}>Preview a sample forecast</button>
          <p className="fine center">One-time payment · 30 days · No auto-renewal</p>
          <p className="fine">Your wallet signs in, the server verifies the payment on Solana and grants access. We never ask for private keys. This is a purchase of current analytics, not an investment, share, promise of profit or guaranteed access to future PDQ Pro.</p>
        </div>
      </div>
    </div></section>
  );
}

/* ---------------- verified performance ---------------- */
const WINDOWS: [string, string][] = [["24", "24H"], ["72", "72H"], ["168", "7D"], ["720", "30D"], ["all", "All"]];
function Performance() {
  const { history } = useFeed();
  const [win, setWin] = useState("72");
  const [st, setSt] = useState<Stats | null>(null);
  useEffect(() => { let alive = true; api<History>(`/api/v1/forecasts/history?limit=1&window=${win}`).then(h => alive && setSt(h.stats)).catch(() => alive && setSt(null)); return () => { alive = false; }; }, [win, history?.stats.published]);
  const s = st;
  const items = useMemo(() => history?.items ?? [], [history]);
  const cum = useMemo(() => { let a = 0; return items.filter(isF).filter(x => x.outcome.status === "CORRECT" || x.outcome.status === "INCORRECT").reverse().map(x => ({ time: Date.parse(x.period_end) / 1000, value: (a += (x.outcome.status === "CORRECT" ? 1 : 0) - 0.5) })); }, [items]);
  const M: [string, number | null | undefined, string, string][] = s ? [
    ["Raw Direction Accuracy", s.direction_accuracy, `${s.correct} / ${s.resolved} scored`, "Correct directions / all scored forecasts."],
    ["Verified Accuracy", s.verified_accuracy, `${s.verified_resolved} timely verified`, "Accuracy of forecasts confirmed on Solana on time."],
    ["Filtered Signal Accuracy", s.filtered_accuracy, `${s.filtered_resolved} scored with entry allowed`, "Accuracy of forecasts that passed the entry rules."],
    ["Signal Coverage", s.signal_coverage, `${s.entry_signals} / ${s.published} forecasts`, "Share of forecasts where entry was allowed."],
    ["Balanced Accuracy", s.balanced_accuracy, "mean of UP and DOWN recall", "Average recall of the hours that actually closed up and down."],
    ["Publication Coverage", s.publication_coverage, `${s.published} / ${s.expected_slots} hours`, "Forecasts received / expected hours."],
    ["On-chain Coverage", s.onchain_coverage, `${s.verified_on_chain} / ${s.expected_slots} hours`, "Timely verified on Solana / expected hours."],
  ] : [];
  const bars: [string, number | null][] = s ? [["PDQ forecast", s.direction_accuracy], ["Coin toss", 0.5], ["Trend baseline", s.baseline.trend], ["Countertrend baseline", s.baseline.countertrend]] : [];
  return (
    <section id="performance"><div className="wrap">
      <div className="shead"><div><h2 className="rv">Verified Performance</h2><p className="sub rv">Every number shows what it counts. Missed hours stay in the count; a forecast that arrives over 2 minutes into its hour is shown as late and never scored.</p></div>
        <div className="seg" role="tablist">{WINDOWS.map(([k, l]) => <button key={k} role="tab" aria-selected={win === k} onClick={() => setWin(k)}>{l}</button>)}</div></div>
      {s?.mode === "demo" && <p className="demo-note">Devnet demo: the engine is not connected yet. Forecasts come from a rule-based demo simulator (seven simple rules on real Binance candles and CoinGecko funding, no look-ahead), in the engine&apos;s exact format; closes are real Binance prices. These numbers describe the simulator, not PDQ&apos;s models.</p>}
      <div className="metrics">{M.map(([k, v, n, tip]) => <div key={k} className="card metric" title={tip}><div className="lbl">{k}</div><div className="mv num">{fmt.pct(v)}</div><div className="lbl num">{n}</div></div>)}
        {s && <div className="card metric" title={`Late on-chain records: ${s.late_on_chain}`}><div className="lbl">Missed · Late</div><div className="mv num">{s.missed} · {s.published_late ?? 0}</div><div className="lbl">missed hours · arrived over 2 min into the hour, not scored</div></div>}</div>
      <div className="perf2">
        <div className="card rv"><div className="vh">Against simple baselines <span className="lbl">{s ? `n = ${s.baseline.hours} hours` : ""}</span></div>
          {bars.map(([k, v]) => <div key={k} className="bar"><span>{k}</span><div><i style={{ width: `${v == null ? 0 : v * 100}%` }} className={k === "PDQ forecast" ? "me" : ""} /><b style={{ left: "50%" }} /></div><span className="num">{fmt.pct(v)}</span></div>)}
          <p className="note">Trend repeats the previous hour&apos;s move; countertrend bets against it. The line marks 50%.</p>
          {s?.coingecko && <><div className="vh" style={{ marginTop: 18 }}>By derivatives positioning · CoinGecko <span className="lbl">{`n = ${s.coingecko.hours} hours`}</span></div>
            {([["Crowd with the forecast", s.coingecko.with_crowd], ["Crowd against it", s.coingecko.against_crowd], ["Balanced", s.coingecko.balanced], ["Entry allowed, not crowded with", s.coingecko.entry_not_crowded]] as const).map(([k, v]) =>
              <div key={k} className="bar"><span>{k}</span><div><i style={{ width: `${v.accuracy == null ? 0 : v.accuracy * 100}%` }} /><b style={{ left: "50%" }} /></div><span className="num">{fmt.pct(v.accuracy)} · {v.resolved}</span></div>)}
            <p className="note">Accuracy and scored hours, split by the CoinGecko funding reading taken before each hour began. Small samples say little.</p></>}</div>
        <div className="rv">{cum.length > 1 ? <Lines className="cum" lines={[{ data: cum, color: "--series", zero: true, label: true }]} /> : <div className="cum" />}<p className="lbl" style={{ marginTop: 8 }}>Correct minus incorrect versus a coin toss, cumulative, last {items.length} hours</p></div>
      </div>
      <div style={{ marginTop: 16 }}><LongBaselinesCard live={s?.direction_accuracy ?? null} /></div>
      <p className="lbl" style={{ marginTop: 14 }}>Accuracy is not profitability: trading P&amp;L also depends on entry price, spread, fees, slippage, funding and exit rules. A short window says little; read 7D and 30D together with coverage. This live log started on 7 Dec 2026 and scores every hour, filtered or not; the engine&apos;s longer record, with its real-money account, is in Track Record above.</p>
    </div></section>
  );
}

/* ---------------- public forecast history ---------------- */
function HistorySection() {
  const { history } = useFeed(); const items = useMemo(() => history?.items ?? [], [history]);
  const book = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = book.current; if (!el) return; const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { el.classList.add("go"); io.disconnect(); } }, { threshold: 0.1 }); io.observe(el); return () => io.disconnect(); }, []);
  return (
    <section id="history"><div className="wrap">
      <h2 className="rv">Publicly Verified Forecast History</h2>
      <p className="sub rv">Every prediction. Every result. Nothing hidden.</p>
      <div className="hist3">
        <div className="card rv"><span className="n">01 · :00</span><h3>Forecast published</h3><p>At the beginning of each hour, PDQ generates a Bitcoin direction forecast and publishes its basic prediction to the Solana blockchain.</p></div>
        <div className="card rv"><span className="n">02 · on Solana</span><h3>Independently verifiable</h3><p>This creates an independently verifiable record of what our AI predicted and when it was published.</p></div>
        <div className="card rv"><span className="n">03 · after the close</span><h3>Result shown</h3><p>Once the forecast period ends, we compare the prediction with the actual Bitcoin closing price. Correct, incorrect, late and missed forecasts remain visible.</p></div>
      </div>
      <div className="book" ref={book}><table><thead><tr><th>Period, UTC</th><th>Forecast</th><th className="r hide-m">Reference</th><th className="r">Close</th><th>Result</th><th className="hide-m">Solana Proof</th></tr></thead>
        <tbody>{items.slice(0, 12).map((x, i) => isF(x) ? (
          <tr key={x.forecast_id} style={{ "--d": i } as React.CSSProperties}><td className="num">{fmt.hm(x.period_start)}–{fmt.hm(x.period_end)}{x.publication === "LATE" && <span className="tag warn" style={{ marginLeft: 8 }} title={`Arrived at ${fmt.hm(x.received_at)} UTC, over 2 minutes into the hour. Shown, not scored.`}>late</span>}</td>
            <td className={x.direction === "UP" ? "up" : "down"}>{x.direction ? <><Icon n={x.direction === "UP" ? "up" : "down"} s={14} /> {x.direction}</> : <span className="muted">none</span>}</td>
            <td className="r num hide-m">{x.reference_price != null ? fmt.usd(x.reference_price) : "—"}</td><td className="r num">{x.outcome.close_price != null ? fmt.usd(x.outcome.close_price) : "—"}</td>
            <td><Result s={Date.parse(x.period_end) > Date.now() ? "PENDING" : x.outcome.status} /></td>
            <td className="hide-m"><ProofTag f={x} /></td></tr>
        ) : (
          <tr key={x.period_start} style={{ "--d": i } as React.CSSProperties}><td className="num">{fmt.hm(x.period_start)}–{fmt.hm(x.period_end)}</td><td className="muted">No forecast</td><td className="hide-m" /><td /><td className="muted">—</td><td className="hide-m"><ProofTag f={null} /></td></tr>
        ))}</tbody></table></div>
      <div className="rules rv">
        <div><h3>What is recorded on Solana</h3><p>Forecast ID, asset and pair, period, direction and model version, with the transaction signature, network and the official publisher and registry addresses. Solana records the basic forecast, not a trade. Premium analytics are never published, not even as a hash.</p></div>
        <div><h3>When it counts as proof</h3><p>A record is a timely proof only if it is confirmed within the first 60 seconds of the hour. A later record is marked Late. Devnet demo data is never presented as mainnet.</p></div>
        <div><h3>Statuses</h3><p>Proof: <b>Verified</b>, <b>Pending</b>, <b>Late</b>, <b>Unverified</b>, <b>Missed</b>. Result: <b>Correct</b>, <b>Incorrect</b>, <b>Flat</b>, or <b>Pending</b> while the hour is open.</p></div>
      </div>
    </div></section>
  );
}

/* ---------------- solana perpetual markets ---------------- */
function PerpsSection() {
  const { latest, price } = useFeed();
  const [p, setP] = useState<Perps | null>(null), [err, setErr] = useState(false);
  useEffect(() => { const load = () => api<Perps>("/api/v1/market/perps").then(d => { setP(d); setErr(false); }).catch(() => setErr(true)); load(); const t = setInterval(load, 30_000); return () => clearInterval(t); }, []);
  const jup = p?.venues.find(v => v.venue === "jupiter") ?? null, phx = p?.venues.find(v => v.venue === "phoenix") ?? null;
  const f = latest?.forecast, side = f && !latest?.stale && f.direction ? (f.direction === "UP" ? "long" : "short") : null;
  const [n, setN] = useState("10000"), [slip, setSlip] = useState("5"), [side2, setSide2] = useState<"long" | "short">("long");
  useEffect(() => { if (side) setSide2(side); }, [side]);
  const N = Math.max(0, +n.replace(/[^\d.]/g, "") || 0), slipBps = Math.max(0, +slip.replace(/[^\d.]/g, "") || 0);
  const px = jup?.price ?? price?.reference?.price ?? null;
  const fee = jup?.open_fee_pct != null ? jup.open_fee_pct / 100 : null;
  const borrow = jup ? (side2 === "long" ? jup.borrow_long_pct_hour : jup.borrow_short_pct_hour) : null;
  const costs = fee != null ? { open: N * fee, close: N * fee, borrow: borrow != null ? N * borrow / 100 : 0, slip: 2 * N * slipBps / 1e4 } : null;
  const total = costs ? costs.open + costs.close + costs.borrow + costs.slip : null;
  const usable = jup && (jup.status === "live" || jup.status === "stale");
  return (
    <section id="perps"><div className="wrap">
      <h2 className="rv">AI Intelligence for Solana Perpetual Markets</h2>
      <p className="sub rv">Connect hourly Bitcoin forecasts with real market conditions on Solana-native perpetual futures markets. Review market prices and estimated execution costs before considering a position.</p>
      {side && <div className="ctx rv">This hour&apos;s forecast is <b className={side === "long" ? "up" : "down"}>{f!.direction}</b>: the matching side is <b>{side}</b>. PDQ does not open positions; the decision and the trade are yours.</div>}
      <div className="venues">
        <div className="vcol"><VenueCard v={jup} err={err} /><VenueCard v={phx} err={err} /></div>
        <div className="card calc rv"><div className="vh">Cost to open a position <span className={`tag ${usable ? "" : "warn"}`}>{usable ? "Jupiter fees · estimate" : "Live fees unavailable"}</span></div>
          <div className="seg sm" role="tablist">{(["long", "short"] as const).map(x => <button key={x} role="tab" aria-selected={side2 === x} onClick={() => setSide2(x)}>{x}</button>)}</div>
          <label className="lbl" htmlFor="nt">Position size, USD</label><div className="in"><input id="nt" inputMode="numeric" value={n} onChange={e => setN(e.target.value)} /><span className="lbl">USD</span></div>
          <div className="chips">{["1000", "10000", "50000", "100000"].map(v => <button key={v} onClick={() => setN(v)}>{+v / 1000}k</button>)}</div>
          <label className="lbl" htmlFor="sl">Your slippage estimate per side, bps</label><div className="in"><input id="sl" inputMode="decimal" value={slip} onChange={e => setSlip(e.target.value)} /><span className="lbl">bps</span></div>
          {costs && usable ? <>
            <div className="kv"><span>Open fee · {jup!.open_fee_pct}%</span><span className="num">${costs.open.toFixed(2)}</span></div>
            <div className="kv"><span>Close fee · estimated equal to open</span><span className="num">${costs.close.toFixed(2)}</span></div>
            <div className="kv"><span>Borrow, 1 hour · {borrow != null ? `${borrow}%/h` : "n/a"}</span><span className="num">${costs.borrow.toFixed(2)}</span></div>
            <div className="kv"><span>Slippage, in and out · your estimate</span><span className="num">${costs.slip.toFixed(2)}</span></div>
            <div className="kv"><span><b>Move needed to cover costs</b></span><span className="num"><b>{N && px ? `$${fmt.usd0(total! / N * px)} · ${(total! / N * 100).toFixed(3)}%` : "—"}</b></span></div>
            <p className="note">Price impact is not included: it depends on size and pool state, up to {jup!.max_price_impact_fee_pct ?? "—"}% on Jupiter. Estimates, not quotes.</p>
          </> : <p className="note">Live fee data is unavailable right now, so no cost is shown. We do not substitute made-up numbers.</p>}
        </div>
      </div>
      <div style={{ marginTop: 16 }}><SolanaLiquidityCard size={N} /></div>
      <p className="lbl" style={{ marginTop: 14 }}>Perpetual futures and spot are different markets. The forecast is scored on Binance spot BTCUSDT; Orca cbBTC/USDC appears only as a spot comparison on the chart. Phoenix is connected once its BTC perpetual market data is available through our adapter.</p>
    </div></section>
  );
}
function VenueCard({ v, err }: { v: Venue | null; err: boolean }) {
  const name = v?.venue === "phoenix" ? "Phoenix" : "Jupiter Perps";
  if (!v) return <div className="card venue rv"><div className="vh">{err ? "Market data unavailable" : "Loading…"}</div></div>;
  const st = { live: ["Live", "ok"], stale: ["Stale", "warn"], unavailable: ["Unavailable", "bad"], not_connected: ["Not connected", ""] }[v.status];
  return (
    <div className="card venue rv">
      <div className="vh">{name} · {v.market} <span className={`tag ${st[1]}`}>{st[0]}</span></div>
      {v.status === "live" || v.status === "stale" ? <>
        <div className="vprice num">{v.price != null ? fmt.usd(v.price) : "—"}{v.change_24h_pct != null && <span className={v.change_24h_pct >= 0 ? "up" : "down"}> {fmt.signed(v.change_24h_pct)}% 24h</span>}</div>
        <div className="kv"><span>Open fee</span><span className="num">{v.open_fee_pct != null ? `${v.open_fee_pct}%` : "—"}</span></div>
        <div className="kv"><span>Borrow rate long · short</span><span className="num">{v.borrow_long_pct_hour ?? "—"} · {v.borrow_short_pct_hour ?? "—"} %/h</span></div>
        <div className="kv"><span>Available liquidity long · short</span><span className="num">${v.long_liquidity_usd != null ? fmt.compact(v.long_liquidity_usd) : "—"} · ${v.short_liquidity_usd != null ? fmt.compact(v.short_liquidity_usd) : "—"}</span></div>
        <div className="kv"><span>Utilization long · short</span><span className="num">{v.long_utilization_pct ?? "—"}% · {v.short_utilization_pct ?? "—"}%</span></div>
        <div className="kv"><span>Volume, 24h</span><span className="num">${v.volume_24h_usd != null ? fmt.compact(v.volume_24h_usd) : "—"}</span></div>
        <p className="note">Source: perps-api.jup.ag · updated {v.updated_at ? `${fmt.hms(v.updated_at)} UTC` : "—"}{v.url && <> · <a href={v.url} target="_blank" rel="noopener" style={{ textDecoration: "underline" }}>open the market <Icon n="ext" s={12} /></a></>}</p>
      </> : v.status === "not_connected" ? <p className="ink2" style={{ fontSize: 15 }}>No live data yet. The adapter for Phoenix BTC-PERP is in development; nothing is shown until it returns real quotes.</p>
        : <p className="ink2" style={{ fontSize: 15 }}>The venue did not answer. No prices or fees are shown until it does.</p>}
    </div>
  );
}

/* ---------------- why solana ---------------- */
function WhySolana() {
  const pts: [string, string, string][] = [
    ["shield", "Transparent Forecasts", "The basic hourly forecast and its publication time are recorded publicly, so anyone can check them."],
    ["bolt", "Fast & Efficient", "Fees low enough to record every hour, and confirmations fast enough to prove a forecast within its first minute."],
    ["layers", "Perpetual Markets", "Solana-native perpetual futures sit next to every forecast, with live market conditions and costs."],
    ["feed", "Open Infrastructure", "Our long-term goal is a forecasting layer other Solana applications can build on."],
  ];
  return (
    <section id="solana"><div className="wrap">
      <div className="why2">
        <div><h2 className="rv">Open and Verifiable AI Forecasts</h2>
          <p className="sub rv">PDQ&apos;s basic Bitcoin direction forecasts are publicly recorded on Solana. This creates a transparent forecasting history that anyone can independently verify through the blockchain.</p>
          <p className="sub rv">Our long-term vision is to make this public forecasting infrastructure available for integration with other applications and trading protocols across the Solana ecosystem.</p></div>
        <div className="card rv"><div className="vh">Why Solana? <span className="lbl">More than a payment network</span></div>
          <div className="pts">{pts.map(([i, h, p]) => <div key={h}><span className="ico"><Icon n={i} s={18} /></span><span><h3>{h}</h3><p>{p}</p></span></div>)}</div>
          <p className="ea-strong" style={{ fontSize: 16, marginTop: 16 }}>Solana is the verification, distribution and market integration layer of PDQ&apos;s AI forecasting technology.</p></div>
      </div>
    </div></section>
  );
}

/* ---------------- research ---------------- */
function Research() {
  return (
    <section id="research"><div className="wrap">
      <h2 className="rv">Built on Research. Not Hype.</h2>
      <div className="res2">
        <div className="prose rv">
          <p>PDQ is an independent AI research project focused on short-term Bitcoin market forecasting.</p>
          <p>Our existing forecasting engine combines seven predictive models, two ensembles, market regime analysis, signal confidence thresholds and adaptive entry confirmation filters.</p>
          <p>We train and evaluate our models using historical spot and perpetual futures market data, with chronological out-of-sample testing designed to measure performance on unseen market periods.</p>
          <p>Our research is now expanding from directional forecasting toward expected closing prices, movement magnitude and potential price ranges.</p>
          <p>The forecasting engine runs on our private infrastructure. Only its prediction outputs are distributed to the platform.</p>
          <p>PDQ is currently at an early stage of development. Every subscription helps us invest in further research, computational resources, market data and model validation.</p>
        </div>
        <div className="facts rv">
          <div className="card"><div className="fv num">7</div><div className="lbl">predictive models</div></div>
          <div className="card"><div className="fv num">2</div><div className="lbl">model ensembles</div></div>
          <div className="card"><div className="fv num">24/7</div><div className="lbl">designed for continuous forecasting</div></div>
          <div className="card"><div className="fv num">H1</div><div className="lbl">primary forecast horizon</div></div>
        </div>
      </div>
    </div></section>
  );
}

/* ---------------- future PDQ Pro ---------------- */
function Pro() {
  const { history, latest } = useFeed();
  const pts = (history?.items ?? []).filter(isF).filter(x => x.outcome.close_price).slice(0, 10).reverse().map(x => ({ time: Date.parse(x.period_end) / 1000, value: x.outcome.close_price! }));
  const L = pts.at(-1)?.value, base = latest?.forecast ? Date.parse(latest.forecast.period_start) / 1000 : null;
  const cone = L && base ? [0, 1, 2, 3].map(i => ({ t: base + i * 1200, e: L + i * 55, u: L + i * 55 + i * i * 90, d: L + i * 55 - i * i * 90 })) : [];
  const feats: [string, string][] = [["Expected Close", "Forecast the next closing price."], ["Movement Magnitude", "Estimate the size of the upcoming move."], ["Potential Range", "Estimate upper and lower price boundaries."], ["Risk & Reward", "Support more informed trading decisions."]];
  return (
    <section id="pro"><div className="wrap">
      <div className="shead"><div><h2 className="rv">Beyond Direction. The Future of PDQ.</h2>
        <p className="sub rv">We are developing a comprehensive AI forecasting engine designed to predict not only the direction of Bitcoin, but also its expected price, movement magnitude and potential trading range.</p></div></div>
      <div className="dr">
        <div className="rv">
          <div className="feats">{feats.map(([h, p]) => <div key={h} className="card"><h3>{h}</h3><p className="ink2" style={{ fontSize: 15 }}>{p}</p></div>)}</div>
          <p className="ink2" style={{ marginTop: 16, fontSize: 15 }}>Direction alone is not enough for a strategy: the size of the move, a possible move the other way, and the likely boundaries and their uncertainty all matter. That is what PDQ Pro is being built to estimate.</p>
        </div>
        <div className="rv">
          <div className="card pro-card"><div className="vh">PDQ Pro <span className="tag warn">IN DEVELOPMENT</span></div>
            <p className="ink2" style={{ fontSize: 15 }}>A future professional subscription designed specifically for perpetual futures traders, with advanced AI price and range forecasting. Separate premium tier. Features and pricing will be announced after research and validation.</p></div>
          {cone.length ? <Lines className="cone" hideScale lines={[{ data: pts, color: "--series" }, { data: cone.map(c => ({ time: c.t, value: c.e })), color: "--acc-data", dashed: true }, { data: cone.map(c => ({ time: c.t, value: c.u })), color: "--brass", width: 1 }, { data: cone.map(c => ({ time: c.t, value: c.d })), color: "--brass", width: 1 }]} /> : <div className="cone" />}
          <p className="lbl" style={{ marginTop: 8 }}>Concept illustration of expected close and range. Not a live forecast.</p>
        </div>
      </div>
    </div></section>
  );
}

/* ---------------- roadmap ---------------- */
function Roadmap() {
  const steps: [string, string, string, string][] = [
    ["01", "DEVELOPED", "AI Direction Engine", "Seven models, two ensembles, market filters and M15 confirmation."],
    ["02", "INTEGRATION", "Solana Early Access", "Wallet sign-in and subscriptions are live on devnet; Jupiter Perps market data is connected; the on-chain forecast proof is being integrated."],
    ["03", "ACTIVE RESEARCH", "Bitcoin Price Forecasting", "Expected closing price and movement magnitude."],
    ["04", "PLANNED", "Range & Risk Intelligence", "Upper and lower boundaries, and their uncertainty."],
    ["05", "PLANNED", "PDQ Pro Launch", "A professional tier for perpetual futures traders."],
    ["06", "LONG-TERM VISION", "AI Forecasting Infrastructure", "Integrations, new horizons and applications."],
  ];
  return (
    <section id="roadmap"><div className="wrap">
      <h2 className="rv">Roadmap</h2>
      <div className="road2">{steps.map(([n, s, h, p], i) => <div key={n} className={`card rv ${i < 2 ? "now" : ""}`}><div className="rn"><span className="num">{n}</span><span className={`tag ${i === 0 ? "ok" : i < 3 ? "warn" : ""}`}>{s}</span></div><h3>{h}</h3><p className="ink2" style={{ fontSize: 15 }}>{p}</p></div>)}</div>
    </div></section>
  );
}

/* ---------------- support our mission ---------------- */
function Support() {
  const { checkout } = useSession();
  return (
    <section id="support" className="tight"><div className="wrap">
      <div className="join rv"><div><h3>Support Our Mission</h3><p>Access today&apos;s technology. Help build tomorrow&apos;s. Early Access is $10 in SOL for 30 days: a subscription to current analytics, not an investment.</p></div>
        <div className="join-b"><button className="btn btn-acc" onClick={checkout}>Subscribe with SOL</button><button className="btn btn-line" onClick={openPreview}>Preview a sample forecast</button></div></div>
    </div></section>
  );
}
