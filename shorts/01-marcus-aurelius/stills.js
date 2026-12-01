// node stills.js [times...] — one still per shot (or at the given times) into build/stills/ for quick review
const { chromium } = require('playwright'); const path = require('path');
const OUT = require('path').join(__dirname, 'build', 'stills') + '/'; require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on('pageerror', e => console.log('PAGEERROR', e.message, (e.stack || '').split('\n').slice(0, 3).join(' | ')));
  const t0 = Date.now(); await p.goto('file://' + path.resolve(__dirname, 'index.html'));
  await p.waitForFunction(() => window.ready === true, null, { timeout: 600000 }); console.log('ready', Date.now() - t0, 'ms');
  const shots = await p.evaluate(() => window.SHOTLIST); console.log(JSON.stringify(shots));
  const ts = process.argv.slice(2).length ? process.argv.slice(2).map(Number).map(t => ({ name: 't' + t, t })) : shots.map(s => ({ name: s.name.split(' ')[0], t: (s.s + s.e) / 2 }));
  for (const s of ts) { const a = Date.now(); await p.evaluate(t => renderFrame(t), s.t); const ms = Date.now() - a; await p.locator('canvas').screenshot({ path: OUT + 's_' + s.name + '.png' }); console.log(s.name, s.t.toFixed(2), ms + 'ms'); }
  await b.close();
})();
