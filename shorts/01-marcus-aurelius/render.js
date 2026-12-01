// Renders every frame of index.html at 60 fps across several headless Chromium instances.
// usage: node render.js [workers=4] [fromSec] [toSec]
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const ROOT = __dirname, OUT = path.join(ROOT, 'build', 'frames'); fs.mkdirSync(OUT, { recursive: true });
const N = +(process.argv[2] || 4);
(async () => {
  const probe = await chromium.launch(); const pp = await probe.newPage();
  await pp.goto('file://' + path.join(ROOT, 'index.html')); await pp.waitForFunction(() => window.ready === true, null, { timeout: 600000 });
  const DUR = await pp.evaluate(() => window.DURATION); const shots = await pp.evaluate(() => window.SHOTLIST); await probe.close();
  fs.writeFileSync(path.join(ROOT, 'build', 'shots.json'), JSON.stringify({ duration: DUR, fps: 60, shots }, null, 1));
  const total = Math.round(DUR * 60), f0 = Math.round((+(process.argv[3] || 0)) * 60), f1 = process.argv[4] ? Math.round(+process.argv[4] * 60) : total;
  console.log(`duration ${DUR}s -> frames ${f0}..${f1} of ${total}, ${N} workers`);
  const per = Math.ceil((f1 - f0) / N), t0 = Date.now(); let done = 0;
  await Promise.all([...Array(N)].map(async (_, w) => {
    const a = f0 + w * per, b = Math.min(f1, a + per); if (a >= b) return;
    const br = await chromium.launch(); const p = await br.newPage({ viewport: { width: 1080, height: 1920 } });
    p.on('pageerror', e => console.log('PAGEERROR', w, e.message));
    await p.goto('file://' + path.join(ROOT, 'index.html')); await p.waitForFunction(() => window.ready === true, null, { timeout: 600000 });
    for (let f = a; f < b; f++) {
      const data = await p.evaluate(f => { renderFrame(f / 60); return document.getElementById('c').toDataURL('image/jpeg', .95); }, f);
      fs.writeFileSync(path.join(OUT, String(f).padStart(5, '0') + '.jpg'), Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'));
      if (++done % 250 === 0) { const el = (Date.now() - t0) / 1000; console.log(`${done}/${f1 - f0} frames, ${el.toFixed(0)}s, eta ${(el / done * (f1 - f0 - done)).toFixed(0)}s`); }
    }
    await br.close();
  }));
  console.log('done in', ((Date.now() - t0) / 1000).toFixed(0), 's');
})();
