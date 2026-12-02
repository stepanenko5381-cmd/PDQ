const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('pdq-theme', 'dark') } catch (e) {} });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const url = 'file://' + path.resolve('pdq.html');
  await p.goto(url + '#/instruments', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  await p.screenshot({ path: 'shots/f1-locked.png' });
  await p.click('#preview'); await p.waitForTimeout(2200); await p.screenshot({ path: 'shots/f2-preview.png' });
  await p.click('#connect'); await p.waitForTimeout(500); await p.screenshot({ path: 'shots/f3-connect.png' });
  await p.click('[data-w=demo]'); await p.waitForTimeout(400); await p.screenshot({ path: 'shots/f4-sign.png' });
  await p.click('#sign'); await p.waitForTimeout(400); await p.click('#go'); await p.waitForTimeout(800); await p.screenshot({ path: 'shots/f5-account.png', fullPage: true });
  await p.click('[data-buy2]'); await p.waitForTimeout(500); await p.screenshot({ path: 'shots/f6-checkout.png' });
  await p.click('#pay'); await p.waitForTimeout(3800); await p.screenshot({ path: 'shots/f7-done.png' });
  await p.click('#go2'); await p.waitForTimeout(2500); await p.screenshot({ path: 'shots/f8-unlocked.png' });
  await p.goto(url + '#/terms'); await p.waitForTimeout(600); await p.screenshot({ path: 'shots/f9-terms.png' });
  await p.goto(url + '#/account'); await p.waitForTimeout(600); await p.screenshot({ path: 'shots/f10-account-paid.png', fullPage: true });
  console.log(errs.join('|') || 'flow ok'); await b.close();
})();
