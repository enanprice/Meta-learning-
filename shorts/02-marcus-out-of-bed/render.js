// Renders every frame at 60 fps across several headless Chromium workers. Needs serve.js running on :8766.
// usage: node render.js [workers=4] [fromSec] [toSec]
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const ROOT = __dirname, OUT = path.join(ROOT, 'build', 'frames'); fs.mkdirSync(OUT, { recursive: true });
const URL = 'http://127.0.0.1:8766/index.html', N = +(process.argv[2] || 4);
const open = async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 540, height: 960 } }); p.on('pageerror', e => console.log('PAGEERROR', e.message)); await p.goto(URL); await p.waitForFunction(() => window.ready || window.initError, null, { timeout: 900000 }); const err = await p.evaluate(() => window.initError); if (err) throw new Error(err); return { b, p }; };
(async () => {
  const pr = await open(); const DUR = await pr.p.evaluate(() => window.DURATION); const shots = await pr.p.evaluate(() => window.SHOTLIST); await pr.b.close();
  fs.writeFileSync(path.join(ROOT, 'build', 'shots.json'), JSON.stringify({ duration: DUR, fps: 60, shots }, null, 1));
  const total = Math.round(DUR * 60), f0 = Math.round((+(process.argv[3] || 0)) * 60), f1 = process.argv[4] ? Math.round(+process.argv[4] * 60) : total;
  console.log(`duration ${DUR}s -> frames ${f0}..${f1} of ${total}, ${N} workers`);
  const t0 = Date.now(); let done = 0;
  // interleave in blocks so every worker gets a mix of cheap and expensive shots
  const blocks = []; for (let f = f0; f < f1; f += 30) blocks.push([f, Math.min(f1, f + 30)]); let next = 0;
  await Promise.all([...Array(N)].map(async () => {
    const { b, p } = await open();
    while (next < blocks.length) { const [a, z] = blocks[next++];
      for (let f = a; f < z; f++) { const fn = path.join(OUT, String(f).padStart(5, '0') + '.jpg'); if (fs.existsSync(fn) && !process.env.FORCE) { done++; continue; }
        const d = await p.evaluate(f => renderFrame(f / 60), f); fs.writeFileSync(fn, Buffer.from(d.slice(d.indexOf(',') + 1), 'base64'));
        if (++done % 120 === 0) { const el = (Date.now() - t0) / 1000; console.log(`${done}/${f1 - f0} ${el.toFixed(0)}s eta ${(el / done * (f1 - f0 - done)).toFixed(0)}s`); } } }
    await b.close();
  }));
  console.log('done in', ((Date.now() - t0) / 1000).toFixed(0), 's');
})();
