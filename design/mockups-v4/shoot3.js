const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const f = process.argv[2], name = path.basename(f, '.html'); const b = await chromium.launch();
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) {
    const ctx = await b.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 } });
    await ctx.addInitScript(t => { try { localStorage.setItem('pdq-theme', t) } catch (e) {} }, theme);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + path.resolve(f), { waitUntil: 'networkidle' }); await p.waitForTimeout(3200);
    await p.screenshot({ path: `shots/${name}-${theme}-${w}-first.png` });
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < H; y += 300) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(100); }
    await p.waitForTimeout(1400); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300);
    await p.screenshot({ path: `shots/${name}-${theme}-${w}.png`, fullPage: true });
    console.log(name, theme, w, await p.evaluate(() => document.documentElement.scrollWidth), errs.join('|') || 'ok');
    await ctx.close();
  }
  // live toggle check: start dark, switch to light, capture the track chart
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage();
  await ctx.addInitScript(() => { try { localStorage.setItem('pdq-theme', 'dark') } catch (e) {} });
  await p.goto('file://' + path.resolve(f), { waitUntil: 'networkidle' }); await p.waitForTimeout(800);
  await p.click('#theme'); await p.evaluate(() => document.querySelector('#track').scrollIntoView()); await p.waitForTimeout(1200);
  await p.screenshot({ path: `shots/${name}-toggled.png` }); await b.close();
})();
