const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const f = process.argv[2], name = path.basename(f, '.html'); fs.mkdirSync('shots', { recursive: true });
  const b = await chromium.launch();
  for (const w of [1440, 390]) {
    const p = await b.newPage({ viewport: { width: w, height: w === 390 ? 844 : 900 } });
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await p.goto('file://' + path.resolve(f), { waitUntil: 'networkidle' }); await p.waitForTimeout(2500);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    await p.screenshot({ path: `shots/${name}-${w}.png`, fullPage: true }); await p.screenshot({ path: `shots/${name}-${w}-first.png` });
    for (const t of (process.argv[3] || '').split(',').filter(Boolean)) { await p.click(t); await p.waitForTimeout(800); await p.screenshot({ path: `shots/${name}-${w}-${t.replace(/\W/g,'')}.png`, fullPage: true }); }
    console.log(name, w, 'scrollWidth', sw, errs.length ? 'ERR ' + errs.join(' | ') : 'ok');
  }
  await b.close();
})();
