// 2D text over the rendered frame: hook title, captions, labels, end card.
const W = 1080, H = 1920;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const SOFT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.5, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return c; })();

export function chunksFor(TL, skipLines) {
  const chunks = [];
  for (const line of TL.lines) {
    if (skipLines.includes(line.i)) continue;
    const ws = TL.words.filter(w => w.line === line.i); let cur = [];
    const flush = () => { if (cur.length) chunks.push({ words: cur, line }); cur = []; };
    let inq = false; ws.forEach(w => { if (w.w.includes('“')) inq = true; w.q = inq; if (w.w.includes('”')) inq = false; });
    ws.forEach(w => { cur.push(w); const txt = cur.map(x => x.w).join(' '); const strong = /[.!?:”]$/.test(w.w), soft = /[,;]$/.test(w.w); if (strong || (soft && cur.length >= 3) || cur.length >= 5 || txt.length > 26) flush(); });
    flush();
  }
  chunks.forEach((c, i) => { c.s = c.words[0].s - .06; const nx = chunks[i + 1]; c.e = nx && nx.line === c.line ? nx.words[0].s - .06 : Math.min(c.words[c.words.length - 1].e + .45, nx ? nx.words[0].s - .08 : 1e9); });
  return chunks;
}
export function captions(ctx, t, chunks, y0 = 1340) {
  const c = chunks.find(c => t >= c.s && t < c.e); if (!c) return;
  const size = 66, maxW = 880, fade = clamp((t - c.s) / .12) * clamp((c.e - t) / .12);
  ctx.save(); ctx.textBaseline = 'alphabetic';
  const font = w => w.q ? `italic 500 ${size + 6}px "Cormorant Garamond"` : `600 ${size}px "Cormorant Garamond"`;
  const rows = [[]]; let rw = 0; const sp = size * .27;
  for (const w of c.words) { ctx.font = font(w); const ww = ctx.measureText(w.w).width; if (rw + ww > maxW && rows[rows.length - 1].length) { rows.push([]); rw = 0; } rows[rows.length - 1].push({ w, ww }); rw += ww + sp; }
  const lh = size * 1.12, rise = (1 - easeOut((t - c.s) / .25)) * 12;
  ctx.globalAlpha = .45 * fade; ctx.drawImage(SOFT, W / 2 - 560, y0 - 50 - rows.length * 40, 1120, 100 + rows.length * 80); ctx.globalAlpha = 1;
  rows.forEach((row, ri) => {
    const tot = row.reduce((a, b) => a + b.ww, 0) + sp * (row.length - 1); let x = W / 2 - tot / 2; const y = y0 + ri * lh - (rows.length - 1) * lh / 2 + rise;
    for (const { w, ww } of row) { ctx.font = font(w); const on = clamp((t - w.s + .03) / .1); const col = w.q ? [246, 216, 160] : [248, 243, 234];
      ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 2; ctx.fillStyle = rgba(col, fade * lerp(.4, 1, on)); ctx.fillText(w.w, x, y); ctx.shadowBlur = 0; x += ww + sp; }
  });
  ctx.restore();
}
export function label(ctx, text, x, y, o = {}) {
  const { size = 28, a = 1, col = [240, 228, 205], track = .25, font = '600', fam = 'Cormorant Garamond' } = o;
  ctx.save(); ctx.font = `${font} ${size}px "${fam}"`; ctx.textBaseline = 'middle';
  const chars = [...text], ws = chars.map(ch => ctx.measureText(ch).width + size * track), tot = ws.reduce((p, q) => p + q, 0) - size * track; let xx = x - tot / 2;
  ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = 16; ctx.fillStyle = rgba(col, a); chars.forEach((ch, i) => { ctx.fillText(ch, xx, y); xx += ws[i]; }); ctx.restore();
}
// The hook: big words at the top of frame, each appearing as it is spoken.
export function hook(ctx, t, TL, end) {
  const ws = TL.words.filter(w => w.line === 0); const fade = clamp((end - t) / .3);
  if (fade <= 0) return;
  const rows = [['Did', 'you', 'know'], ["Rome's", 'philosopher-king,'], ['Marcus', 'Aurelius,'], ['used', 'to', 'struggle'], ['to', 'get', 'out', 'of', 'bed?']];
  const gold = new Set(['Marcus', 'Aurelius,']), big = new Set(['bed?', 'struggle']);
  let wi = 0; const y0 = 250;
  ctx.save(); ctx.textBaseline = 'alphabetic';
  ctx.globalAlpha = .55 * fade; ctx.drawImage(SOFT, -200, -150, W + 400, 1050); ctx.globalAlpha = 1;
  let y = y0;
  rows.forEach((row, ri) => {
    const sz = ri === 0 ? 54 : ri === 4 ? 98 : ri === 2 ? 96 : 70; y += sz * 1.08;
    const fonts = row.map(w => `${gold.has(w) ? '600' : ri === 0 || ri === 1 ? 'italic 500' : '600'} ${sz}px "Cormorant Garamond"`);
    const wsz = row.map((w, i) => { ctx.font = fonts[i]; return ctx.measureText(w).width; }); const sp = sz * .26; const tot = wsz.reduce((a, b) => a + b, 0) + sp * (row.length - 1); let x = W / 2 - tot / 2;
    row.forEach((w, i) => { const wd = ws[wi++]; const on = wd ? clamp((t - wd.s + .05) / .16) : 1; ctx.font = fonts[i];
      const col = gold.has(w) ? [244, 206, 140] : big.has(w) ? [255, 250, 240] : [240, 234, 222];
      ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 26; ctx.fillStyle = rgba(col, on * fade); ctx.fillText(w, x, y + (1 - easeOut(on)) * 14); x += wsz[i] + sp; });
  });
  ctx.restore();
}
export function endCard(ctx, t, t0) {
  const a = clamp((t - t0) / .8); if (a <= 0) return;
  ctx.save(); ctx.fillStyle = `rgba(0,0,0,${.5 * a})`; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 24;
  const lines = ['“I am rising', 'to do the work', 'of a human being.”'];
  lines.forEach((l, i) => { const ai = clamp((t - t0 - .15 - i * .35) / .6); ctx.font = `italic 500 ${i === 2 ? 92 : 84}px "Cormorant Garamond"`; ctx.fillStyle = `rgba(250,240,220,${ai})`; ctx.fillText(l, W / 2, 760 + i * 104 + (1 - easeOut(ai)) * 12); });
  ctx.restore();
  const b = clamp((t - t0 - 1.4) / .7);
  label(ctx, 'MARCUS AURELIUS  ·  MEDITATIONS 5.1', W / 2, 1130, { size: 27, a: b * .9, col: [244, 214, 160], track: .28 });
  const cr = clamp((t - t0 - 1.8) / .8);
  ctx.save(); ctx.font = '500 21px "Cormorant Garamond"'; ctx.textAlign = 'center'; ctx.fillStyle = `rgba(230,220,200,${cr * .55})`; ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 8;
  ctx.fillText('3D models (CC BY): Fitzwilliam Museum · geoffreymarchal · leifchri92', W / 2, 1460); ctx.fillText('AlbertoGalindo3D · mohsenmousavi2313', W / 2, 1488); ctx.restore();
  ctx.save(); ctx.font = '34px "GFS Didot"'; ctx.textAlign = 'center'; ctx.fillStyle = `rgba(240,228,205,${b * .6})`; ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 12; ctx.fillText('ἐπὶ ἀνθρώπου ἔργον ἐγείρομαι', W / 2, 1195); ctx.restore();
}
