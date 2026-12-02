const { chromium } = require('playwright');
const sites = process.argv.slice(2);
(async () => {
  const b = await chromium.launch();
  await Promise.all(sites.map(async s => {
    const [name, url] = s.split('=');
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    try { await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }); await p.waitForTimeout(6000);
      await p.screenshot({ path: `${name}.png` }); console.log('ok', name, await p.title()); }
    catch (e) { console.log('ERR', name, e.message.split('\n')[0]); }
  }));
  await b.close();
})();
