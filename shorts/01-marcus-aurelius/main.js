// Frame compositor: picks the shot(s) for time t, crossfades at cuts, grades, captions.
'use strict';
const SHOTS = buildShots();
const DURATION = SHOTS[SHOTS.length - 1].e;
const CHUNKS = captionChunks(TL).filter(c => !(c.line.i === 10 && c.words.some(w => w.q)));
const main = document.getElementById('c'), mctx = main.getContext('2d');
const buf = canvas(W, H), bctx = buf.getContext('2d');
function drawShot(ctx, sh, t) {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const r = sh.shot.draw(ctx, t - sh.s, sh.e - sh.s, t) || {};
  ctx.restore(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
  return r.grade || {};
}
function renderFrame(t) {
  let i = SHOTS.findIndex(s => t >= s.s && t < s.e); if (i < 0) i = SHOTS.length - 1;
  const cur = SHOTS[i], prev = SHOTS[i - 1];
  let grade;
  if (prev && t < cur.s + cur.xf) { // crossfade from the previous shot
    const g0 = drawShot(mctx, prev, t); const g1 = drawShot(bctx, cur, t); const k = smooth((t - cur.s) / cur.xf);
    mctx.globalAlpha = k; mctx.drawImage(buf, 0, 0); mctx.globalAlpha = 1;
    grade = { tint: g1.tint && g0.tint ? mix(g0.tint, g1.tint, k) : g1.tint, tintA: lerp(g0.tintA || 0, g1.tintA || 0, k), vig: lerp(g0.vig ?? .6, g1.vig ?? .6, k), lift: k > .5 ? g1.lift : g0.lift };
  } else grade = drawShot(mctx, cur, t);
  post(mctx, t, grade);
  if (t >= TL.lines[10].start - .3) endQuote(mctx, t);
  captions(mctx, t, CHUNKS);
  // open from black, close to black
  const fade = Math.max(1 - clamp(t / .35), clamp((t - (DURATION - 1.1)) / 1.0));
  if (fade > 0) { mctx.fillStyle = `rgba(0,0,0,${fade})`; mctx.fillRect(0, 0, W, H); }
}
window.renderFrame = renderFrame;
window.DURATION = DURATION;
window.SHOTLIST = SHOTS.map(s => ({ name: s.shot.name, s: +s.s.toFixed(3), e: +s.e.toFixed(3) }));
// warm every baked layer once, after fonts are in, so frame times are steady
(async () => {
  await Promise.all(['600 60px "Cormorant Garamond"', 'italic 500 60px "Cormorant Garamond"', '500 60px "Cormorant Garamond"', '40px "GFS Didot"'].map(f => document.fonts.load(f, 'ΑΒΓ ἐγείρομαι abc')));
  for (const s of SHOTS) drawShot(bctx, s, s.s + .01);
  window.ready = true;
  if (location.search.includes('play')) { // live preview with sound: index.html?play
    const au = new Audio('build/mix.wav'); const t0 = performance.now(); au.play().catch(() => {});
    const loop = () => { const t = au.currentTime || (performance.now() - t0) / 1000; renderFrame(t % DURATION); requestAnimationFrame(loop); }; loop();
  }
})();
