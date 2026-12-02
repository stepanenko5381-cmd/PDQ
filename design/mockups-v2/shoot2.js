// scroll through the page to trigger reveal animations, then screenshot
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const f = process.argv[2], name = path.basename(f, '.html'); const b = await chromium.launch();
  for (const w of [1440, 390]) {
    const p = await b.newPage({ viewport: { width: w, height: w === 390 ? 844 : 900 } });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + path.resolve(f), { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
    await p.screenshot({ path: `shots/${name}-${w}-first.png` });
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < H; y += 300) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(120); }
    await p.waitForTimeout(1500); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300);
    await p.screenshot({ path: `shots/${name}-${w}.png`, fullPage: true });
    console.log(name, w, 'scrollWidth', await p.evaluate(() => document.documentElement.scrollWidth), errs.join('|') || 'ok');
  }
  await b.close();
})();
