// node shoot.js <file.html> [scale]  -> shots/<name>-1440.png, -390.png
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const f = process.argv[2], scale = +(process.argv[3] || 1), name = path.basename(f, '.html');
  fs.mkdirSync('shots', { recursive: true });
  const b = await chromium.launch();
  for (const w of [1440, 390]) {
    const p = await b.newPage({ viewport: { width: w, height: w === 390 ? 844 : 900 }, deviceScaleFactor: scale });
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await p.goto('file://' + path.resolve(f), { waitUntil: 'networkidle' });
    await p.waitForTimeout(400);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    await p.screenshot({ path: `shots/${name}-${w}.png`, fullPage: true });
    await p.screenshot({ path: `shots/${name}-${w}-first.png` });
    console.log(name, w, 'scrollWidth', sw, errs.length ? 'ERR ' + errs.join(' | ') : 'no errors');
  }
  await b.close();
})();
