"use client";
// TradingView Lightweight Charts, themed from CSS variables and repainted when the theme switches.
import { AreaSeries, createChart, createSeriesMarkers, LineSeries, LineStyle, type IChartApi, type ISeriesApi, type Time } from "lightweight-charts";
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

/** Live track: reference market (scoring) as the main area, BTC on Solana as a thin line, the mark as a dashed price line. */
export function TrackChart({ reference, solana, mark, start, live, className }: { reference: [number, number][]; solana: [number, number][]; mark: number | null; start: number | null; live?: number | null; className?: string }) {
  const sref = useRef<{ a: ISeriesApi<"Area">; l: ISeriesApi<"Line"> } | null>(null);
  const ref = useThemed(el => {
    const chart = createChart(el, baseOpts);
    const a = chart.addSeries(AreaSeries, { lineWidth: 2, bottomColor: "rgba(0,0,0,0)", priceLineVisible: false, crosshairMarkerRadius: 4, title: "" });
    const l = chart.addSeries(LineSeries, { lineWidth: 1, priceLineVisible: false, lastValueVisible: true, crosshairMarkerVisible: false });
    sref.current = { a, l };
    const pl = mark != null ? a.createPriceLine({ price: mark, lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: "mark" }) : null;
    const mk = start ? createSeriesMarkers(a, []) : null;
    return { chart, theme: v => {
      a.applyOptions({ lineColor: v("--series"), topColor: v("--series-fill") });
      l.applyOptions({ color: v("--muted"), lineStyle: LineStyle.Dotted });
      pl?.applyOptions({ color: v("--target") });
      mk?.setMarkers([{ time: Math.floor(start! / 1000) as Time, position: "belowBar", shape: "arrowUp", color: v("--acc-data") }]);
    } };
  }, [mark, start]);
  useEffect(() => {
    const s = sref.current; if (!s) return;
    s.a.setData(reference.map(([t, p]) => ({ time: Math.floor(t / 1000) as Time, value: p })));
    s.l.setData(solana.map(([t, p]) => ({ time: Math.floor(t / 1000) as Time, value: p })));
  }, [reference, solana, mark, start]);
  // Live tick: move the current minute's point with the latest trade price between full refreshes.
  useEffect(() => {
    const s = sref.current, last = reference.at(-1); if (!s || live == null || !last) return;
    const minute = Math.floor(Date.now() / 60_000) * 60;
    if (minute >= Math.floor(last[0] / 1000)) { try { s.a.update({ time: minute as Time, value: live }); } catch { /* older than the last bar: ignore */ } }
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
