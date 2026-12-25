// The engine's current signal filter. It replaced the first filter on 22 Dec 2026, 20:00 UTC, and its verdict is published
// only in the project's Telegram channel, so the site reads it there: passed or not, nothing else is kept.
// Each hour uses the filter that was in force when the forecast went out. Verdicts are never recalculated for past hours.
import seed from "@/data/filter-verdicts.json";
import { read, tx } from "./store";

export const NEW_FILTER_SINCE = Date.parse("2026-12-22T20:00:00Z");
const HOUR = 3_600_000, ON_TIME = 120_000, KEEP_TRYING = 7 * 24 * HOUR;
const saved = seed as Record<string, boolean>;
const key = (ms: number) => new Date(ms).toISOString().slice(0, 13);

/** true/false = the verdict posted for this hour; null = no verdict on record. */
export const channelVerdict = (hourMs: number): boolean | null => saved[key(hourMs)] ?? read(db => db.verdicts?.[key(hourMs)]) ?? null;

export interface Post { id: number; hour: number; direction: "UP" | "DOWN"; passed: boolean }
/** Forecast posts of one public channel page. Only posts sent within 2 minutes of their hour and never edited count. */
export function parsePosts(html: string): { oldest: number | null; posts: Post[] } {
  const posts: Post[] = [];
  let oldest: number | null = null;
  for (const block of html.split(/(?=data-post=")/).slice(1)) {
    const id = Number(block.match(/^data-post="[^"/]+\/(\d+)"/)?.[1]);
    if (!id) continue;
    oldest = Math.min(oldest ?? id, id);
    const at = Date.parse(block.match(/<time[^>]*datetime="([^"]+)"/)?.[1] ?? ""), hour = Math.floor(at / HOUR) * HOUR;
    const text = (block.match(/js-message_text[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "").replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "");
    const direction = text.match(/Прогноз: (UP|DOWN)/)?.[1] as Post["direction"] | undefined;
    const slot = text.match(/\d\d\.\d\d\.\d{4} \| (\d\d):00/)?.[1];
    const passed = text.includes("Все сигнальные фильтры пройдены"), failed = text.includes("Сигнальные фильтры не пройдены");
    if (!Number.isFinite(at) || at - hour > ON_TIME || !direction || passed === failed || /message_meta">\s*edited/.test(block)) continue;
    const kyiv = new Date(hour).toLocaleString("en-GB", { timeZone: "Europe/Kyiv", hour: "2-digit", hourCycle: "h23" });
    if (slot === kyiv) posts.push({ id, hour, direction, passed });
  }
  return { oldest, posts };
}

const g = globalThis as unknown as { __pdqChannel?: { busy: boolean; next: number } };

/** Fills missing verdicts. The channel name is a server setting: PDQ_FILTER_CHANNEL. */
export async function collectVerdicts() {
  const channel = process.env.PDQ_FILTER_CHANNEL ?? "", s = g.__pdqChannel ??= { busy: false, next: 0 }, now = Date.now();
  if (!/^\w{4,32}$/.test(channel) || s.busy || now < s.next) return;
  const missing = new Map(read(db => Object.values(db.forecasts))
    .filter(r => r.source === "engine" && r.event.prediction.direction).map(r => [Date.parse(r.event.timestamps.period_start), r.event.prediction.direction] as const)
    .filter(([t]) => t >= NEW_FILTER_SINCE && t > now - KEEP_TRYING && channelVerdict(t) === null));
  if (!missing.size) return;
  s.busy = true;
  s.next = now + (now % HOUR < 5 * 60_000 ? 15_000 : 5 * 60_000);
  try {
    const found: Record<string, boolean> = {}, first = Math.min(...missing.keys());
    let before: number | null = null;
    for (let page = 0; page < 10; page++) {
      const r: Response = await fetch(`https://t.me/s/${channel}${before ? `?before=${before}` : ""}`, { cache: "no-store", headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(8_000) });
      if (!r.ok) throw new Error(String(r.status));
      const { oldest, posts } = parsePosts(await r.text());
      for (const p of posts) if (missing.get(p.hour) === p.direction) found[key(p.hour)] ??= p.passed;
      if (!oldest || oldest <= 1 || oldest === before || (posts.length && Math.min(...posts.map(p => p.hour)) <= first)) break;
      before = oldest;
    }
    if (Object.keys(found).length) tx(db => { db.verdicts = { ...found, ...db.verdicts }; });
  } catch (e) { console.error("filter verdicts", e instanceof Error ? e.message : e); }
  finally { s.busy = false; }
}
