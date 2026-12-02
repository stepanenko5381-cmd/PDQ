"use client";
// TradingView Lightweight Charts, themed from CSS variables and repainted when the theme switches.
import { BaselineSeries, createChart, createSeriesMarkers, LastPriceAnimationMode, LineSeries, LineStyle, LineType, type IChartApi, type ISeriesApi, type ISeriesMarkersPluginApi, type Time } from "lightweight-charts";
import { useEffect, useRef } from "react";

type V = (n: string) => string;
const reader = (el: HTMLElement): V => { const cs = getComputedStyle(el); return n => cs.getPropertyValue(n).trim(); };
const utc = (t: Time) => new Date((t as number) * 1000).toISOString();

function useThemed(build: (el: HTMLDivElement) => { chart: IChartApi; theme: (v: V) => void } | null, deps: unknown[]) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const made = build(el); if (!made) return;
    const apply = () => {
      const v = reader(el);
      made.chart.applyOptions({
        layout: { background: { color: "transparent" }, textColor: v("--muted"), fontFamily: v("--mono") || "monospace", fontSize: 11, attributionLogo: true },
        grid: { vertLines: { visible: false }, horzLines: { color: v("--grid") } },
        crosshair: { vertLine: { color: v("--edge2"), labelBackgroundColor: v("--ink2") }, horzLine: { color: v("--edge2"), labelBackgroundColor: v("--ink2") } },
      });
      made.theme(v);
    };
    apply();
    const mo = new MutationObserver(() => requestAnimationFrame(apply));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => { mo.disconnect(); made.chart.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

const baseOpts = {
  autoSize: true, handleScroll: false, handleScale: false,
  rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.16, bottom: 0.12 } },
  timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 2, tickMarkFormatter: (t: Time) => utc(t).slice(11, 16) },
  localization: { priceFormatter: (p: number) => p.toLocaleString("en-US", { maximumFractionDigits: 0 }), timeFormatter: (t: Time) => utc(t).slice(11, 19) + " UTC" },
};

export interface HourMark { start: number; ref: number; dir: "UP" | "DOWN" | null; outcome: string }

/** Live track in prediction-market form. Earlier hours: the scoring market as a plain line, each hour's reference price as a
 *  dashed step and a marker with the call and its result. Current hour: a baseline series around the reference price
 *  (green above, red below) with a pulsing last price; the time axis runs to the end of the hour, so the empty space on
 *  the right is the time left. BTC on Solana is a thin dotted line for comparison. */
export function TrackChart({ reference, solana, mark, start, live, hours, className }: { reference: [number, number][]; solana: [number, number][]; mark: number | null; start: number | null; live?: number | null; hours?: HourMark[]; className?: string }) {
  const sref = useRef<{ past: ISeriesApi<"Line">; now: ISeriesApi<"Baseline"> | null; refs: ISeriesApi<"Line">[]; sol: ISeriesApi<"Line">; mk: ISeriesMarkersPluginApi<Time>; v: V | null; chart: IChartApi } | null>(null);
  const paintRef = useRef<() => void>(() => {});
  const ref = useThemed(el => {
    const chart = createChart(el, { ...baseOpts, timeScale: { ...baseOpts.timeScale, rightOffset: 0, fixLeftEdge: true, fixRightEdge: true } });
    // One series per hour in view (at most four), so the reference segments do not join across hours.
    const refs = Array.from({ length: 4 }, () => chart.addSeries(LineSeries, { lineWidth: 1, lineStyle: LineStyle.Dashed, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }));
    const sol = chart.addSeries(LineSeries, { lineWidth: 1, lineStyle: LineStyle.Dotted, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
    const past = chart.addSeries(LineSeries, { lineWidth: 2, priceLineVisible: false, lastValueVisible: mark == null, crosshairMarkerRadius: 4 });
    const now = mark != null ? chart.addSeries(BaselineSeries, { baseValue: { type: "price", price: mark }, lineWidth: 2, priceLineVisible: false, lastValueVisible: true,
      lastPriceAnimation: LastPriceAnimationMode.Continuous, crosshairMarkerRadius: 4 }) : null;
    const pl = now?.createPriceLine({ price: mark!, lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: "ref" });
    const mk = createSeriesMarkers(past, []);
    sref.current = { past, now, refs, sol, mk, v: null, chart };
    return { chart, theme: v => {
      sref.current!.v = v;
      past.applyOptions({ color: v("--series") });
      refs.forEach(r => r.applyOptions({ color: v("--target") }));
      sol.applyOptions({ color: v("--muted") });
      now?.applyOptions({ topLineColor: v("--up"), topFillColor1: v("--up-bg"), topFillColor2: "rgba(0,0,0,0)", bottomLineColor: v("--down"), bottomFillColor1: "rgba(0,0,0,0)", bottomFillColor2: v("--down-bg") });
      pl?.applyOptions({ color: v("--target") });
      paintRef.current();
    } };
  }, [mark, start]);
  const paint = () => {
    const s = sref.current; if (!s || !s.v) return; const v = s.v;
    const T = (ms: number) => Math.floor(ms / 1000) as Time;
    const first = reference[0]?.[0] ?? 0, cut = start ?? Infinity;
    s.past.setData(reference.filter(([t]) => t <= cut).map(([t, p]) => ({ time: T(t), value: p })));
    s.now?.setData(reference.filter(([t]) => t >= cut).map(([t, p]) => ({ time: T(t), value: p })));
    s.sol.setData(solana.filter(([t]) => t >= first).map(([t, p]) => ({ time: T(t), value: p })));
    // Each hour's reference price as its own dashed segment (a gap between hours), the last one running to the close of the
    // current hour, which also stretches the time axis to it: the empty space on the right is the time left.
    const hs = (hours ?? []).filter(h => h.start + 3_600_000 > first).sort((a, b) => a.start - b.start);
    const shown = hs.slice(-s.refs.length);
    s.refs.forEach((r, i) => { const h = shown[i]; // A point every minute: the time axis is bar-based, so these minute slots are what extend it to the close.
      const pts: { time: Time; value: number }[] = [];
      if (h) for (let t = Math.ceil(Math.max(h.start, first) / 60_000) * 60_000; t < h.start + 3_600_000; t += 60_000) pts.push({ time: T(t), value: h.ref });
      r.setData(pts); });
    const end = (start ?? hs.at(-1)?.start ?? Date.now()) + 3_600_000;
    if (first) requestAnimationFrame(() => { try { s.chart.timeScale().setVisibleRange({ from: T(first), to: T(end - 60_000) }); } catch { /* chart removed */ } });
    s.mk.setMarkers(hs.filter(h => h.start >= first && h.dir).map(h => {
      const res = h.outcome === "CORRECT" ? " hit" : h.outcome === "INCORRECT" ? " miss" : h.outcome === "FLAT" ? " flat" : "";
      return { time: T(h.start), position: h.dir === "UP" ? "belowBar" : "aboveBar", shape: h.dir === "UP" ? "arrowUp" : "arrowDown",
        color: h.outcome === "CORRECT" ? v("--up") : h.outcome === "INCORRECT" ? v("--down") : v("--acc-data"), text: `${h.dir}${res}` } as const;
    }));
  };
  paintRef.current = paint;
  const hk = JSON.stringify(hours ?? []);
  useEffect(paint, [reference, solana, hk, mark, start]); // eslint-disable-line react-hooks/exhaustive-deps
  // Live tick: move the current minute's point with the latest trade price between full refreshes.
  useEffect(() => {
    const s = sref.current, last = reference.at(-1); if (!s || live == null || !last) return;
    const minute = Math.floor(Date.now() / 60_000) * 60, target = s.now ?? s.past;
    if (minute >= Math.floor(last[0] / 1000)) { try { target.update({ time: minute as Time, value: live }); } catch { /* older than the last bar: ignore */ } }
  }, [live, reference]);
  return <div ref={ref} className={className} />;
}

/** Simple themed line chart; each line names a CSS variable for its colour. */
export function Lines({ lines, className, hideScale }: { lines: { data: { time: number; value: number }[]; color: string; dashed?: boolean; width?: number; zero?: boolean; label?: boolean }[]; className?: string; hideScale?: boolean }) {
  const ref = useThemed(el => {
    const chart = createChart(el, { ...baseOpts, rightPriceScale: { ...baseOpts.rightPriceScale, visible: !hideScale }, crosshair: { mode: hideScale ? 2 : 1 } });
    const parts = lines.map(l => {
      const s = chart.addSeries(LineSeries, { lineWidth: (l.width ?? 2) as 1 | 2 | 3 | 4, lineStyle: l.dashed ? LineStyle.Dashed : LineStyle.Solid, priceLineVisible: false, lastValueVisible: !!l.label, crosshairMarkerVisible: !!l.label, priceFormat: { type: "price", precision: 1, minMove: 0.5 } });
      s.setData(l.data.map(d => ({ time: d.time as Time, value: d.value })));
      const z = l.zero ? s.createPriceLine({ price: 0, lineWidth: 1, lineStyle: LineStyle.Solid, axisLabelVisible: false }) : null;
      return { s, z, l };
    });
    chart.timeScale().fitContent();
    return { chart, theme: v => parts.forEach(p => { p.s.applyOptions({ color: v(p.l.color) }); p.z?.applyOptions({ color: v("--edge2") }); }) };
  }, [JSON.stringify(lines.map(l => [l.data.length, l.data.at(-1)?.value, l.color]))]);
  return <div ref={ref} className={className} />;
}
