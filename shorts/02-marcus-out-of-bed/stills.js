// node stills.js [t ...] — renders stills (one per shot by default) into build/stills/. Needs the local server (serve.js).
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const OUT = path.join(__dirname, 'build', 'stills'); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 540, height: 960 } });
  p.on('pageerror', e => console.log('PAGEERROR', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('console', m.text()); });
  const t0 = Date.now(); await p.goto('http://127.0.0.1:8766/index.html');
  await p.waitForFunction(() => window.ready || window.initError, null, { timeout: 900000 });
  const err = await p.evaluate(() => window.initError); if (err) { console.log('INIT', err); process.exit(1); }
  console.log('ready', Date.now() - t0, 'ms');
  if (process.env.DBG) await p.evaluate(c => window.DBG = JSON.parse(c), process.env.DBG);
  if (process.env.CAM) await p.evaluate(c => window.DBGCAM = JSON.parse(c), process.env.CAM);
  const shots = await p.evaluate(() => window.SHOTLIST);
  const ts = process.argv.slice(2).length ? process.argv.slice(2).map(Number).map(t => ({ n: 't' + t, t })) : shots.map(s => ({ n: s.name.split(' ')[0], t: (s.s + s.e) / 2 }));
  for (const s of ts) { const a = Date.now(); const d = await p.evaluate(t => renderFrame(t), s.t); fs.writeFileSync(path.join(OUT, s.n + '.jpg'), Buffer.from(d.split(',')[1], 'base64')); console.log(s.n, s.t.toFixed(2), Date.now() - a, 'ms'); }
  await b.close();
})();
