"use client";
import { useEffect, useState } from "react";
import { api, fmt, type MarketContext, type Positioning } from "@/lib/client/api";
import { Icon } from "./Icon";
import { Info } from "./Modal";
import { useFeed } from "./Providers";

const CG_URL = "https://www.coingecko.com/en/api";

/** One shared poll of /api/v1/market/context for every component on the page. */
let cache: { at: number; p: Promise<MarketContext> } | null = null;
export function useMarketContext(history = 0) {
  const [c, setC] = useState<MarketContext | null>(null), [err, setErr] = useState(false);
  useEffect(() => {
    const load = () => {
      const p = history ? api<MarketContext>(`/api/v1/market/context?history=${history}`)
        : (cache && Date.now() - cache.at < 30_000 ? cache.p : (cache = { at: Date.now(), p: api<MarketContext>("/api/v1/market/context") }).p);
      p.then(d => { setC(d); setErr(false); }).catch(() => setErr(true));
    };
    load(); const t = setInterval(load, 60_000); return () => clearInterval(t);
  }, [history]);
  return { c, err };
}

export const POS: Record<Positioning, { t: string; tip: string }> = {
  LONGS_CROWDED: { t: "Longs crowded", tip: "Open-interest-weighted funding is at or above the 0.01% base rate: longs pay to hold" },
  SHORTS_CROWDED: { t: "Shorts crowded", tip: "Funding is negative: shorts pay longs to hold" },
  BALANCED: { t: "Balanced", tip: "Funding sits between the two thresholds" },
};

/** Where the derivatives crowd sits relative to a forecast direction. Mirrors crowdVs() on the server. */
export function crowdVs(p: Positioning | undefined, dir: "UP" | "DOWN" | null | undefined) {
  if (!p || !dir) return null;
  if (p === "BALANCED") return "BALANCED" as const;
  return (p === "LONGS_CROWDED") === (dir === "UP") ? "WITH" as const : "AGAINST" as const;
}

/** Lamp for the Analytics console. */
export function positioningLamp(c: MarketContext | null, dir: "UP" | "DOWN" | null | undefined) {
  const p = c?.perps;
  if (!p || c?.status === "unavailable") return { k: "Crowd · CoinGecko", v: "—", s: "" };
  const rel = crowdVs(p.positioning, dir);
  const v = rel === "WITH" ? "crowded with" : rel === "AGAINST" ? "crowd against" : POS[p.positioning].t.toLowerCase();
  return { k: "Crowd · CoinGecko", v, s: rel === "WITH" ? "warn" : "ok" };
}

const pc = (v: number | null | undefined, d = 3) => (v == null ? "—" : `${fmt.signed(v, d)}%`);
const bps = (v: number | null | undefined) => (v == null ? "—" : `${fmt.signed(v * 100, 1)} bps`);

function Spark({ pts, base }: { pts: number[]; base: number }) {
  if (pts.length < 2) return <p className="note">The hourly history fills in as readings are stored, one per hour.</p>;
  const lo = Math.min(...pts, 0, base), hi = Math.max(...pts, 0, base), W = 300, Hh = 64, y = (v: number) => Hh - 4 - (v - lo) / (hi - lo || 1) * (Hh - 8);
  const d = pts.map((v, i) => `${(i / (pts.length - 1)) * W},${y(v).toFixed(1)}`).join(" ");
  return <svg className="spark" viewBox={`0 0 ${W} ${Hh}`} preserveAspectRatio="none" aria-label="Funding, hourly">
    <line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke="var(--edge2)" strokeWidth={1} />
    <line x1={0} x2={W} y1={y(base)} y2={y(base)} stroke="var(--warn)" strokeWidth={1} strokeDasharray="4 4" />
    <polyline points={d} fill="none" stroke="var(--acc)" strokeWidth={2} vectorEffect="non-scaling-stroke" /></svg>;
}

export function MarketContextSection() {
  const { latest } = useFeed();
  const { c, err } = useMarketContext(168);
  const p = c?.perps, f = latest?.forecast, dir = f && !latest?.stale ? f.direction : null;
  const rel = crowdVs(p?.positioning, dir);
  const st = !c ? (err ? ["Unavailable", "bad"] : ["Loading", ""]) : c.status === "live" ? ["Live", "ok"] : c.status === "stale" ? ["Stale", "warn"] : ["Unavailable", "bad"];
  const hist = c?.history ?? [];
  return (
    <section id="context"><div className="wrap">
      <div className="shead"><div><h2 className="rv">Derivatives Context for Every Forecast</h2>
        <p className="sub rv">Funding, basis and open interest for Bitcoin perpetuals across {p ? p.venues : "the largest"} venues, BTC spot, and BTC traded on Solana, all from CoinGecko. PDQ uses them to show whether the derivatives crowd is positioned with this hour&apos;s forecast or against it.</p></div>
        <div className="shead-r"><span className={`tag ${st[1]}`}>{st[0]}</span><HowItWorks /></div></div>

      {p ? <>
        <div className="ctxgrid">
          <div className="card rv"><div className="lbl">Positioning</div><div className="mv">{POS[p.positioning].t}</div>
            <div className="lbl">{dir ? (rel === "WITH" ? `Crowded on the same side as the ${dir} forecast` : rel === "AGAINST" ? `Crowd sits against the ${dir} forecast` : `No crowding either way for the ${dir} forecast`) : "No live forecast this hour"}</div></div>
          <div className="card rv" title="Weighted by each venue's open interest. Percent per funding interval, as CoinGecko reports it."><div className="lbl">Funding, OI-weighted</div><div className="mv num">{pc(p.funding_oi_weighted_pct, 4)}</div><div className="lbl num">range {pc(p.funding_min_pct, 4)} to {pc(p.funding_max_pct, 4)}</div></div>
          <div className="card rv"><div className="lbl">Basis, OI-weighted</div><div className="mv num">{pc(p.basis_oi_weighted_pct, 3)}</div><div className="lbl num">index ${p.index_oi_weighted != null ? fmt.usd(p.index_oi_weighted) : "—"}</div></div>
          <div className="card rv"><div className="lbl">Open interest · {p.venues} venues</div><div className="mv num">${fmt.compact(p.open_interest_usd)}</div><div className="lbl num">24h volume ${fmt.compact(p.volume_24h_usd)}</div></div>
        </div>
        <div className="ctx2">
          <div className="card rv"><div className="vh">BTC on Solana vs perpetual index <span className="lbl num">CoinGecko spot ${c?.spot ? fmt.usd(c.spot.price) : "—"}</span></div>
            {c!.solana.map(s => <div key={s.mint} className="kv"><span>{s.symbol} <a className="lbl" href={`https://solscan.io/token/${s.mint}`} target="_blank" rel="noopener">{fmt.short(s.mint)}</a></span><span className="num">${s.price != null ? fmt.usd(s.price) : "—"} · {bps(s.premium_vs_index_pct)}</span></div>)}
            <p className="note">Onchain token prices on the solana network. Premium or discount against the open-interest-weighted index price of the perpetuals above: what a Solana trader pays over or under the wider market to hold BTC on-chain. wBTC is the custody asset behind Jupiter Perps BTC. Sources update on different schedules, so a few bps of gap can be timing.</p></div>
          <div className="card rv"><div className="vh">Funding, last 7 days <span className="lbl">hourly readings · dashed line {p ? `${c!.rules.long_crowded_at_or_above}%` : ""}</span></div>
            <Spark pts={hist.map(h => h.funding_pct)} base={c?.rules.long_crowded_at_or_above ?? 0.01} />
            <p className="note">{hist.length} hourly readings stored. Each forecast is matched with the reading taken before its hour began.</p></div>
        </div>
        <div className="book go rv" style={{ marginTop: 16 }}><table><thead><tr><th>Venue</th><th className="hide-m">Contract</th><th className="r">Funding</th><th className="r">Basis</th><th className="r">Open interest</th></tr></thead>
          <tbody>{p.top.map(t => <tr key={t.market + t.symbol}><td>{t.market}</td><td className="hide-m num">{t.symbol}</td><td className="r num">{pc(t.funding_pct, 4)}</td><td className="r num">{pc(t.basis_pct, 3)}</td><td className="r num">${fmt.compact(t.open_interest_usd)}</td></tr>)}</tbody></table></div>
      </> : <div className="card rv"><p className="ink2">{err || c?.status === "unavailable" ? "CoinGecko did not answer. Nothing is shown until it does; we do not fill in numbers." : "Loading CoinGecko data…"}</p></div>}

      <p className="lbl" style={{ marginTop: 14 }}>Data provided by <a href={CG_URL} target="_blank" rel="noopener" style={{ textDecoration: "underline" }}>CoinGecko <Icon n="ext" s={12} /></a>{c ? ` · updated ${fmt.hms(c.time)} UTC` : ""}. Positioning describes the market, not a trading signal; PDQ does not open positions.</p>
    </div></section>
  );
}

const HowItWorks = () => <Info text title="How positioning is computed" label="How it is computed">
  <p>Every 5 minutes PDQ reads all unexpired Bitcoin perpetual tickers from the CoinGecko derivatives endpoint and weights each venue&apos;s funding rate and basis by its open interest.</p>
  <p>Funding at or above 0.01% per interval (the usual base rate) means longs are crowded; at or below −0.005% means shorts are crowded; anything between is balanced.</p>
  <p>The last reading before each hour starts is stored with that hour. Performance then splits forecast accuracy by whether the crowd was with the forecast, against it, or balanced. Nothing after the forecast is used.</p>
  <p>BTC on Solana comes from CoinGecko onchain token prices for cbBTC and Wormhole wBTC, compared with the index price of the same perpetual tickers.</p>
</Info>;

/* ---------- BTC liquidity on Solana (CoinGecko onchain) ---------- */
interface Pool { name: string; address: string; dex: string; token: string; liquidity_usd: number; volume_24h_usd: number; trades_24h: number }
interface Bucket { label: string; min_usd: number; max_usd: number | null; trades: number; median_cost_bps: number | null; p90_cost_bps: number | null }
interface Liquidity { time: string; source: string; status: string; pools: Pool[]; total_liquidity_usd: number | null; execution: { pool: string; trades: number; from: string | null; to: string | null; buckets: Bucket[] } | null }

export function SolanaLiquidityCard({ size }: { size: number }) {
  const [d, setD] = useState<Liquidity | null>(null), [err, setErr] = useState(false);
  useEffect(() => { const load = () => api<Liquidity>("/api/v1/market/solana-liquidity").then(x => { setD(x); setErr(false); }).catch(() => setErr(true)); load(); const t = setInterval(load, 120_000); return () => clearInterval(t); }, []);
  const ex = d?.execution, top = d?.pools[0];
  const bucket = ex?.buckets.find(b => size >= b.min_usd && (b.max_usd == null || size < b.max_usd));
  return (
    <div className="card rv solliq"><div className="vh">BTC liquidity on Solana <span className="lbl">CoinGecko onchain{d?.time ? ` · ${fmt.hms(d.time)} UTC` : ""}</span></div>
      {!d || d.status !== "live" ? <p className="note">{err || d ? "CoinGecko onchain data is unavailable right now. Nothing is shown until it returns." : "Loading…"}</p> : <>
        <div className="kv"><span>Liquidity, top {d.pools.length} cbBTC and wBTC pools</span><span className="num">${fmt.compact(d.total_liquidity_usd ?? 0)}</span></div>
        {top && size > 0 && <div className="kv"><span>Your size vs {top.name} on {top.dex}</span><span className="num">{(size / top.liquidity_usd * 100).toFixed(2)}% of the pool</span></div>}
        <div className="book go" style={{ marginTop: 10 }}><table><thead><tr><th>Pool</th><th className="hide-m">DEX</th><th className="r">Liquidity</th><th className="r">24h volume</th><th className="r hide-m">24h trades</th></tr></thead>
          <tbody>{d.pools.slice(0, 6).map(p => <tr key={p.address}><td>{p.name}</td><td className="hide-m">{p.dex}</td><td className="r num">${fmt.compact(p.liquidity_usd)}</td><td className="r num">${fmt.compact(p.volume_24h_usd)}</td><td className="r num hide-m">{p.trades_24h.toLocaleString("en-US")}</td></tr>)}</tbody></table></div>
        {ex && <>
          <div className="vh" style={{ marginTop: 16 }}>Measured price impact in {ex.pool} <span className="lbl">last {ex.trades} trades{ex.from ? `, ${fmt.hm(ex.from)}–${fmt.hm(ex.to!)} UTC` : ""}</span></div>
          {ex.buckets.map(b => <div key={b.label} className={`kv ${bucket === b ? "hl" : ""}`}><span>{b.label} · {b.trades} trades</span><span className="num">{b.median_cost_bps != null ? `median ${b.median_cost_bps} bps · p90 ${b.p90_cost_bps} bps` : "no trades this size"}</span></div>)}
          <p className="note">Effective price of each swap against CoinGecko&apos;s cbBTC price at that trade. A small sample, refreshed every 2 minutes; the pool&apos;s swap fee may not be fully included. Measured, not a quote.</p>
        </>}
      </>}
    </div>
  );
}

/* ---------- long-run baselines (CoinGecko hourly history) ---------- */
interface Long { from: string | null; to: string | null; hours: number; up_share: number | null; trend: number | null; countertrend: number | null; years: { year: number; hours: number; up_share: number; trend: number; countertrend: number }[]; status: string }
export function LongBaselinesCard({ live }: { live: number | null }) {
  const [d, setD] = useState<Long | null>(null);
  useEffect(() => { api<Long>("/api/v1/research/baselines").then(setD).catch(() => setD(null)); }, []);
  return (
    <div className="card rv"><div className="vh">Long-run baselines · CoinGecko <span className="lbl">{d?.status === "ready" ? `${d.hours.toLocaleString("en-US")} hours, ${d.from?.slice(0, 4)}–${d.to?.slice(0, 4)}` : ""}</span></div>
      {d?.status !== "ready" ? <p className="note">{d?.status === "building" ? "Hourly BTC history since 2018 is being loaded from CoinGecko. It appears here when complete." : "Not available."}</p> : <>
        {([["PDQ forecast, this window", live], ["Always UP", d.up_share], ["Trend (repeat last hour)", d.trend], ["Countertrend", d.countertrend]] as [string, number | null][]).map(([k, v]) =>
          <div key={k} className="bar"><span>{k}</span><div><i style={{ width: `${v == null ? 0 : v * 100}%` }} className={k.startsWith("PDQ") ? "me" : ""} /><b style={{ left: "50%" }} /></div><span className="num">{fmt.pct(v)}</span></div>)}
        <div className="book go" style={{ marginTop: 12 }}><table><thead><tr><th>Year</th><th className="r">Hours</th><th className="r">Up hours</th><th className="r">Trend</th><th className="r">Countertrend</th></tr></thead>
          <tbody>{d.years.map(y => <tr key={y.year}><td className="num">{y.year}</td><td className="r num">{y.hours.toLocaleString("en-US")}</td><td className="r num">{fmt.pct(y.up_share)}</td><td className="r num">{fmt.pct(y.trend)}</td><td className="r num">{fmt.pct(y.countertrend)}</td></tr>)}</tbody></table></div>
        <p className="note">Hourly BTC prices from CoinGecko since 2018. A baseline is right when its call matches the next hour&apos;s move. The bar PDQ must clear over time is the best of these, not 50%.</p>
      </>}
    </div>
  );
}
