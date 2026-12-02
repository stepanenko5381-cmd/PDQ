// Screenshots of the running app: both themes, desktop and phone, plus key pages.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.PDQ_BASE ?? "http://localhost:3000", OUT = process.argv[2] ?? "../design/app-shots";
const b = await chromium.launch(); const errs = [];
for (const theme of ["dark", "light"]) for (const [w, h] of [[1440, 900], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(t => { try { localStorage.setItem("pdq-theme", t) } catch {} }, theme);
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${theme}${w}: ${e.message}`)); p.on("console", m => m.type() === "error" && errs.push(`${theme}${w} console: ${m.text()}`));
  await p.goto(BASE + "/", { waitUntil: "networkidle" }); await p.waitForTimeout(3500);
  await p.screenshot({ path: `${OUT}/home-${theme}-${w}-first.png` });
  const H = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H; y += 400) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(120); }
  await p.waitForTimeout(1500); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}/home-${theme}-${w}.png`, fullPage: true });
  console.log(theme, w, "scrollWidth", await p.evaluate(() => document.documentElement.scrollWidth));
  for (const path of ["/account", "/terms"]) { await p.goto(BASE + path, { waitUntil: "networkidle" }); await p.waitForTimeout(800); await p.screenshot({ path: `${OUT}${path.replace("/", "/p-")}-${theme}-${w}.png`, fullPage: true }); }
  await ctx.close();
}
console.log(errs.length ? errs.join("\n") : "no errors"); await b.close();
