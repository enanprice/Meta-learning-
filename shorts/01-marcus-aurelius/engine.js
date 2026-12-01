// Engine: maths, painterly baking, the rigged character, particles, post-processing, captions.
// Everything is a pure function of time so any frame can be rendered in any order (the renderer
// splits the video across several browser pages).
'use strict';
const W = 1080, H = 1920, FPS = 60;

// ---------- maths ----------
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const inv = (a, b, x) => clamp((x - a) / (b - a));
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const smoother = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const easeInOut = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
const easeIn = t => Math.pow(clamp(t), 3);
const TAU = Math.PI * 2;
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function vnoise(x, seed = 0) { // smooth 1D value noise in [-1,1]
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hash(i + seed * 57.3), hash(i + 1 + seed * 57.3), u) * 2 - 1;
}
const fbm = (x, seed = 0, oct = 4) => { let s = 0, a = .5, f = 1; for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, seed + i * 13); a *= .5; f *= 2.03; } return s; };
const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; }
function rgba(c, a) { return `rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`; }
function mix(c1, c2, t) { return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)]; }
function hex(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }

// ---------- painterly baking ----------
// Re-paints a baked layer with thousands of short strokes sampled from its own colours, so flat
// vector fills turn into brushwork. Only run once per layer at load time.
function paintify(cv, o = {}) {
  const { n = Math.round(cv.width * cv.height / 90), len = [6, 22], width = [2, 6], angle = 0, angleJit = .5, jitter = 14, seed = 1, alpha = .55, minA = 40 } = o;
  const ctx = cv.getContext('2d');
  const img = ctx.getImageData(0, 0, cv.width, cv.height).data;
  const r = rng(seed);
  ctx.save(); ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = r() * cv.width, y = r() * cv.height;
    const p = ((y | 0) * cv.width + (x | 0)) * 4;
    const a = img[p + 3];
    if (a < minA) continue;
    const j = (r() - .5) * jitter;
    ctx.strokeStyle = `rgba(${clamp(img[p] + j, 0, 255) | 0},${clamp(img[p + 1] + j, 0, 255) | 0},${clamp(img[p + 2] + j * 1.1, 0, 255) | 0},${alpha * a / 255})`;
    ctx.lineWidth = lerp(width[0], width[1], r());
    const L = lerp(len[0], len[1], r()), an = angle + (r() - .5) * angleJit;
    ctx.beginPath(); ctx.moveTo(x - Math.cos(an) * L / 2, y - Math.sin(an) * L / 2);
    ctx.quadraticCurveTo(x, y + (r() - .5) * 3, x + Math.cos(an) * L / 2, y + Math.sin(an) * L / 2); ctx.stroke();
  }
  ctx.restore();
  return cv;
}
function bake(w, h, fn, paint) { const c = canvas(w, h); fn(c.getContext('2d'), w, h); if (paint) paintify(c, paint); return c; }

// soft round sprite used for snow bokeh, smoke, glows
const SPRITE = (() => { const c = canvas(128, 128), g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return c; })();
const tinted = {};
function sprite(col) { // tinted copy of SPRITE, cached
  const k = col.join(','); if (tinted[k]) return tinted[k];
  const c = canvas(128, 128), g = c.getContext('2d'); g.drawImage(SPRITE, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = rgba(col, 1); g.fillRect(0, 0, 128, 128);
  return (tinted[k] = c);
}
function glow(ctx, x, y, r, col, a) {
  if (a <= 0 || r <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(.25, rgba(col, a * .45)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// ---------- scenery primitives ----------
function ridgePts(x0, x1, y, amp, seed, step = 6, rough = .55) {
  const pts = []; for (let x = x0; x <= x1 + step; x += step) pts.push([x, y + fbm(x / 260, seed, 5) * amp + fbm(x / 40, seed + 9, 3) * amp * .12 * rough]); return pts;
}
function fillRidge(ctx, pts, bottom, fill) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], bottom); for (const p of pts) ctx.lineTo(p[0], p[1]); ctx.lineTo(pts[pts.length - 1][0], bottom); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function conifer(ctx, x, y, h, col, r) { // spruce silhouette with ragged tiers
  const w = h * (.26 + r() * .08); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y - h);
  const tiers = 7 + (r() * 4 | 0);
  for (let i = 1; i <= tiers; i++) { const t = i / tiers, yy = y - h + h * t * .92; const ww = w * t * (0.75 + r() * .4); ctx.lineTo(x + ww, yy); ctx.lineTo(x + ww * .45, yy - h * .02); }
  ctx.lineTo(x + w * .08, y); ctx.lineTo(x - w * .08, y);
  for (let i = tiers; i >= 1; i--) { const t = i / tiers, yy = y - h + h * t * .92; const ww = w * t * (0.75 + r() * .4); ctx.lineTo(x - ww * .45, yy - h * .02); ctx.lineTo(x - ww, yy); }
  ctx.closePath(); ctx.fill();
}
function bareTree(ctx, x, y, h, ang, depth, col, r, w = h * .07) {
  if (depth <= 0 || h < 4) return;
  const ex = x + Math.sin(ang) * h, ey = y - Math.cos(ang) * h;
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.sin(ang + (r() - .5) * .6) * h * .5, y - Math.cos(ang) * h * .5, ex, ey); ctx.stroke();
  const k = 2 + (r() < .4 ? 1 : 0);
  for (let i = 0; i < k; i++) bareTree(ctx, ex, ey, h * (.62 + r() * .2), ang + (r() - .5) * 1.3, depth - 1, col, r, w * .66);
}
// Roman leather tent (contubernium): ridge tent seen at three-quarter angle
function tent(ctx, x, y, w, h, base, shade, r, glowCol) {
  const d = w * .42; // depth offset of the far end
  ctx.save();
  // side (long wall) in shade
  ctx.fillStyle = shade; ctx.beginPath(); ctx.moveTo(x + w * .5, y - h); ctx.lineTo(x + w * .5 + d, y - h - d * .22); ctx.lineTo(x + w + d, y - d * .22); ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill();
  // front gable
  ctx.fillStyle = base; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * .5, y - h); ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill();
  // leather panel seams
  ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = Math.max(1, w * .012);
  for (let i = 1; i < 4; i++) { const t = i / 4; ctx.beginPath(); ctx.moveTo(x + w * .5 * t, y - h * t); ctx.lineTo(x + w - w * .5 * t, y - h * t); ctx.stroke(); }
  for (let i = 1; i < 5; i++) { const t = i / 5; ctx.beginPath(); ctx.moveTo(x + w + d * t, y - d * .22 * t); ctx.lineTo(x + w * .5 + d * t, y - h - d * .22 * t); ctx.stroke(); }
  // door flap
  ctx.fillStyle = glowCol || 'rgba(0,0,0,.45)';
  ctx.beginPath(); ctx.moveTo(x + w * .5, y - h * .78); ctx.lineTo(x + w * .66, y); ctx.lineTo(x + w * .36, y); ctx.closePath(); ctx.fill();
  // snow on the ridge
  ctx.fillStyle = 'rgba(225,232,240,.75)'; ctx.beginPath(); ctx.moveTo(x + w * .5, y - h - 1); ctx.lineTo(x + w * .5 + d, y - h - d * .22 - 1); ctx.lineTo(x + w * .5 + d + w * .05, y - h - d * .22 + h * .12); ctx.lineTo(x + w * .55, y - h + h * .16); ctx.closePath(); ctx.fill();
  // guy ropes and pegs
  ctx.strokeStyle = 'rgba(30,24,20,.5)'; ctx.lineWidth = Math.max(.7, w * .006);
  ctx.beginPath(); ctx.moveTo(x + w * .5, y - h); ctx.lineTo(x - w * .25, y + 2); ctx.moveTo(x + w * .5 + d, y - h - d * .22); ctx.lineTo(x + w + d + w * .25, y - d * .2 + 2); ctx.stroke();
  ctx.restore();
}
function standard(ctx, x, y, h, col, t, r, wind = 1) { // vexillum: pole, crossbar, swaying banner
  ctx.strokeStyle = '#1a1410'; ctx.lineWidth = h * .02; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - h * .12, y - h * .86); ctx.lineTo(x + h * .12, y - h * .86); ctx.stroke();
  const bw = h * .22, bh = h * .26;
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - bw / 2, y - h * .86);
  for (let i = 0; i <= 6; i++) { const u = i / 6; ctx.lineTo(x - bw / 2 + bw * u, y - h * .86 + Math.sin(t * 2.3 + u * 3) * 2 * wind); }
  for (let i = 0; i <= 8; i++) { const u = 1 - i / 8; ctx.lineTo(x - bw / 2 + bw * u + Math.sin(t * 2 + u * 4) * 4 * wind, y - h * .86 + bh + Math.sin(t * 2.7 + u * 5) * 3 * wind); }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x - bw / 2, y - h * .86 + bh * .45, bw, bh * .08);
  ctx.fillStyle = '#b08a3a'; ctx.beginPath(); ctx.arc(x, y - h, h * .025, 0, TAU); ctx.fill();
}

// ---------- fire, smoke, particles ----------
function fire(ctx, x, y, s, t, seed = 0, intensity = 1) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  glow(ctx, x, y - s * .4, s * 5.5, [255, 120, 40], .18 * intensity * (1 + .15 * vnoise(t * 7, seed)));
  for (let k = 0; k < 7; k++) {
    const ph = t * (3 + k * .37) + seed * 3 + k * 11;
    const hh = s * (1.1 + .6 * vnoise(ph, k) + (k % 3 === 0 ? .5 : 0)) * intensity;
    const ox = (k - 3) * s * .13 + vnoise(ph * .7, k + 5) * s * .1;
    const sway = vnoise(ph * 1.3, k + 9) * s * .35;
    const w = s * (.32 - k * .015);
    const g = ctx.createLinearGradient(x, y, x, y - hh);
    g.addColorStop(0, 'rgba(255,190,90,.55)'); g.addColorStop(.4, 'rgba(255,120,30,.38)'); g.addColorStop(1, 'rgba(160,30,10,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x + ox - w, y);
    ctx.bezierCurveTo(x + ox - w, y - hh * .45, x + ox + sway - w * .2, y - hh * .7, x + ox + sway, y - hh);
    ctx.bezierCurveTo(x + ox + sway + w * .2, y - hh * .7, x + ox + w, y - hh * .45, x + ox + w, y); ctx.closePath(); ctx.fill();
  }
  glow(ctx, x, y - s * .25, s * .9, [255, 230, 170], .5 * intensity);
  // embers
  for (let i = 0; i < 14; i++) {
    const life = 1.6 + hash(i + seed) * 1.4, age = (t + hash(i * 3 + seed) * life) % life, u = age / life;
    const ex = x + (hash(i * 7 + seed) - .5) * s * .6 + vnoise(t * 1.5 + i, seed) * s * .5 * u, ey = y - s * .4 - age * s * 1.6;
    ctx.fillStyle = `rgba(255,${150 + hash(i) * 80 | 0},70,${(1 - u) * .9})`; ctx.fillRect(ex, ey, s * .035 + 1, s * .035 + 1);
  }
  ctx.restore();
}
function smoke(ctx, x, y, t, o = {}) {
  const { n = 14, life = 9, rise = 60, wind = 18, r0 = 10, r1 = 60, col = [120, 120, 130], a = .25, seed = 0 } = o;
  const sp = sprite(col);
  for (let j = 0; j < n; j++) {
    const age = ((t + j * life / n + hash(seed + j) * .5) % life), u = age / life;
    const px = x + wind * age + vnoise(age * .4 + j, seed) * 14 * (1 + u * 3), py = y - rise * age;
    const rr = lerp(r0, r1, Math.pow(u, .7));
    ctx.globalAlpha = a * Math.sin(Math.PI * Math.pow(u, .6)) * (.7 + .3 * hash(j + seed));
    ctx.drawImage(sp, px - rr, py - rr, rr * 2, rr * 2);
  }
  ctx.globalAlpha = 1;
}
// Falling snow with depth: far flakes small and slow, near ones large, soft and out of focus.
function snowfall(ctx, t, o = {}) {
  const { n = 260, seed = 7, wind = 30, fall = 90, cx = 0, cy = 0, col = [235, 240, 250], a = .85, area = [0, 0, W, H], near = 1, sizeMul = 1 } = o;
  const sp = sprite(col); const r = rng(seed);
  const [ax, ay, aw, ah] = area;
  for (let i = 0; i < n; i++) {
    const d = .25 + Math.pow(r(), 2.2) * 1.6 * near, x0 = r() * aw, y0 = r() * ah, ph = r() * 100, sz = (1.6 + r() * 2.2) * d * sizeMul;
    let x = x0 + wind * d * t + Math.sin(t * (.6 + r() * .8) + ph) * 14 * d - cx * d * .5;
    let y = y0 + fall * d * t - cy * d * .5;
    x = ((x % aw) + aw) % aw + ax; y = ((y % ah) + ah) % ah + ay;
    const bok = d > 1.15;
    const rr = bok ? sz * 3.2 : sz * 1.4;
    ctx.globalAlpha = a * (bok ? .22 : clamp(.35 + d * .5, 0, 1));
    ctx.drawImage(sp, x - rr, y - rr, rr * 2, rr * 2);
  }
  ctx.globalAlpha = 1;
}
function dust(ctx, t, o = {}) { // motes drifting through a light beam, masked by caller's clip
  const { n = 120, seed = 3, col = [255, 230, 190], a = .7, area = [0, 0, W, H] } = o;
  const sp = sprite(col), r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = area[0] + r() * area[2] + fbm(t * .07 + i, i) * 60, y = area[1] + ((r() * area[3] + t * (4 + r() * 8)) % area[3]), s = 1 + r() * 3;
    ctx.globalAlpha = a * (.3 + .7 * (.5 + .5 * Math.sin(t * (.5 + r()) + i)));
    ctx.drawImage(sp, x - s, y - s, s * 2, s * 2);
  }
  ctx.globalAlpha = 1;
}
// Breath vapour: one exhale every `period` seconds from point (x,y), drifting along dir.
function breath(ctx, t, x, y, o = {}) {
  const { period = 3.6, dur = 2.4, dir = 1, col = [225, 232, 245], a = .3, scale = 1, phase = 0, lift = 1 } = o;
  const sp = sprite(col);
  for (let k = -1; k <= 1; k++) {
    const t0 = (Math.floor((t + phase) / period) + k) * period - phase; const age = t - t0;
    if (age < 0 || age > dur) continue;
    for (let j = 0; j < 9; j++) {
      const sub = age - j * .05; if (sub < 0) continue; const u = sub / dur;
      const px = x + dir * (30 + 70 * easeOut(u)) * scale * (1 + j * .08) + vnoise(sub * 2 + j, k) * 8 * scale;
      const py = y - (10 * u + 22 * u * u) * scale * lift + vnoise(sub * 1.7 + j, k + 4) * 6 * scale;
      const rr = (14 + 48 * Math.pow(u, .5)) * scale * (1 + j * .06);
      ctx.globalAlpha = a * (1 - u) * Math.min(1, sub * 3) * .2;
      ctx.drawImage(sp, px - rr, py - rr, rr * 2, rr * 2);
    }
  }
  ctx.globalAlpha = 1;
}

// ---------- the character ----------
const RIG = { thigh: 92, shin: 90, ankle: 10, torso: 108, neck: 13, headR: 26, upper: 62, fore: 58 };
const LOOK_MARCUS = {
  skin: '#b4886c', hair: '#2e231b', beard: '#33271e', tunic: '#7b6a54', tunicDark: '#5c4e3e', under: '#463b30', legs: '#3a3129',
  boots: '#2b1e15', belt: '#24180f', cloak: '#3a302a', cloakIn: '#241c17', cloakFold: 'rgba(0,0,0,.28)', cloakHi: 'rgba(255,240,220,.06)', fibula: '#c49a45',
};

function ik2(hx, hy, tx, ty, a, b, bend) {
  const dx = tx - hx, dy = ty - hy; let d = Math.hypot(dx, dy); d = clamp(d, Math.abs(a - b) + .01, a + b - .01);
  const th = Math.atan2(dy, dx), al = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), an = th - bend * al;
  return { x: hx + a * Math.cos(an), y: hy + a * Math.sin(an) };
}
function limb(ctx, a, b, wa, wb, bulge = 0, side = 1) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, wm = (wa + wb) / 2;
  ctx.beginPath();
  ctx.moveTo(a.x + nx * wa / 2, a.y + ny * wa / 2);
  ctx.quadraticCurveTo(mx + nx * (wm / 2 + bulge * side), my + ny * (wm / 2 + bulge * side), b.x + nx * wb / 2, b.y + ny * wb / 2);
  ctx.lineTo(b.x - nx * wb / 2, b.y - ny * wb / 2);
  ctx.quadraticCurveTo(mx - nx * (wm / 2 + bulge * -side * .4), my - ny * (wm / 2 + bulge * -side * .4), a.x - nx * wa / 2, a.y - ny * wa / 2);
  ctx.closePath(); ctx.moveTo(a.x + wa / 2, a.y); ctx.arc(a.x, a.y, wa / 2, 0, TAU); ctx.moveTo(b.x + wb / 2, b.y); ctx.arc(b.x, b.y, wb / 2, 0, TAU);
}
function boot(ctx, ank, fa, col) {
  const P = (x, y) => { const [rx, ry] = rot(x, y, fa); return [ank.x + rx, ank.y + ry]; };
  ctx.fillStyle = col; ctx.beginPath();
  const pts = [[-9, -22], [8, -22], [9, -4], [22, 0], [31, 4], [34, 9], [30, 11], [-11, 11], [-13, 4], [-11, -6]];
  pts.forEach((p, i) => { const [x, y] = P(p[0], p[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); // lacing
  for (let i = 0; i < 4; i++) { const [x1, y1] = P(-8, -18 + i * 5), [x2, y2] = P(8, -15 + i * 5); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); } ctx.stroke();
}
function head(ctx, c, ang, R, look, o) {
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(ang); ctx.scale(R, R);
  // neck
  ctx.fillStyle = look.skin; ctx.beginPath(); ctx.moveTo(-.55, .5); ctx.lineTo(.35, .6); ctx.lineTo(.3, 1.5); ctx.lineTo(-.6, 1.5); ctx.closePath(); ctx.fill();
  // face and skull
  ctx.beginPath(); ctx.moveTo(-1.0, .05); ctx.bezierCurveTo(-1.05, -.85, -.3, -1.2, .3, -1.05); ctx.bezierCurveTo(.75, -.9, .92, -.55, .93, -.2);
  ctx.lineTo(1.0, -.08); ctx.lineTo(1.24, .28); ctx.lineTo(1.0, .36); ctx.lineTo(1.03, .5); ctx.lineTo(.97, .58); ctx.lineTo(.98, .68);
  ctx.bezierCurveTo(.9, .95, .55, 1.05, .2, 1.0); ctx.bezierCurveTo(-.3, .95, -.7, .6, -1.0, .05); ctx.fillStyle = look.skin; ctx.fill();
  // ear
  ctx.fillStyle = 'rgba(90,50,35,.5)'; ctx.beginPath(); ctx.ellipse(-.12, .12, .14, .22, .2, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(60,30,20,.28)'; ctx.beginPath(); ctx.ellipse(.6, -.08, .22, .14, -.2, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,220,190,.1)'; ctx.beginPath(); ctx.ellipse(.62, .2, .2, .12, 0, 0, TAU); ctx.fill();
  // eye, brow
  const blink = o.blink || 0;
  ctx.fillStyle = 'rgba(25,15,10,.9)'; ctx.beginPath(); ctx.ellipse(.62, -.07, .065, .045 * (1 - blink) + .008, -.1, 0, TAU); ctx.fill();
  if (o.catch && blink < .5) { ctx.fillStyle = `rgba(255,240,220,${o.catch})`; ctx.beginPath(); ctx.arc(.64, -.085, .016, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = look.hair; ctx.lineWidth = .1; ctx.beginPath(); ctx.moveTo(.45, -.27); ctx.quadraticCurveTo(.7, -.32, .9, -.24); ctx.stroke();
  // hair: tight curls over the crown and the back of the head
  const r = rng(91); ctx.fillStyle = look.hair;
  ctx.beginPath(); ctx.moveTo(-1.02, .15); ctx.bezierCurveTo(-1.12, -.9, -.3, -1.32, .35, -1.15); ctx.bezierCurveTo(.7, -1.05, .82, -.8, .78, -.62); ctx.bezierCurveTo(.4, -.78, .05, -.7, -.15, -.45); ctx.bezierCurveTo(-.3, -.2, -.45, .05, -.62, .25); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 26; i++) { const a = lerp(-.35, 3.6, i / 25) + (r() - .5) * .1; const rr = .98 + r() * .14; ctx.beginPath(); ctx.arc(Math.cos(a + Math.PI) * rr * .98 + .05, -Math.abs(Math.sin(a)) * rr * .98 - .05 + (a > 3 ? (a - 3) * .5 : 0), .13 + r() * .07, 0, TAU); ctx.fill(); }
  // beard: full and curly, from the ear down to below the chin
  ctx.fillStyle = look.beard; ctx.beginPath(); ctx.moveTo(-.05, .3); ctx.bezierCurveTo(.2, .38, .55, .55, .72, .58); ctx.lineTo(.98, .66); ctx.bezierCurveTo(1.02, .98, .78, 1.3, .32, 1.32); ctx.bezierCurveTo(-.15, 1.3, -.45, .9, -.42, .45); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 20; i++) { const u = i / 19; const x = lerp(-.35, .95, u), y = .7 + Math.sin(u * Math.PI) * .55 + (r() - .5) * .12; ctx.beginPath(); ctx.arc(x, y, .1 + r() * .06, 0, TAU); ctx.fill(); }
  ctx.fillStyle = look.beard; ctx.beginPath(); ctx.moveTo(.62, .52); ctx.quadraticCurveTo(.9, .42, 1.06, .52); ctx.lineTo(1.0, .58); ctx.quadraticCurveTo(.85, .52, .66, .6); ctx.fill(); // moustache
  ctx.restore();
  // mouth in world coords (for breath)
  const [mx, my] = rot(1.05 * R, .55 * R, ang); return { x: c.x + mx, y: c.y + my };
}

// Draw the figure into ctx at (x,y)=ground point under the pelvis, scale s, facing ±1.
// pose: {hip:{x,y}, lean, headTilt, feet:[{x,y,a}x2] (far, near), arms:[{sh,el} | {ik:{x,y}}]x2, cloak:{trail,wave,t,hem,lift}, breathe, blink}
// light: {dir:[x,y] towards the key light, col, a, w (rim width), amb:[r,g,b], ambA, shade}
const FIGC = canvas(900, 1000), FIGR = canvas(900, 1000);
const FOX = 450, FOY = 720;
function figure(ctx, x, y, s, facing, pose, look, light, opt = {}) {
  const g = FIGC.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, FIGC.width, FIGC.height);
  g.setTransform(facing, 0, 0, 1, FOX, FOY); // local units, 1 unit = 1 px here; scaled when composited
  const P = pose, Hp = P.hip, lean = P.lean || 0, br = (P.breathe || 0);
  const tdir = [Math.sin(lean), -Math.cos(lean)], tn = [Math.cos(lean), Math.sin(lean)]; // up along torso, forward normal
  const S = { x: Hp.x + tdir[0] * (RIG.torso + br * 2), y: Hp.y + tdir[1] * (RIG.torso + br * 2) };
  const Sj = { x: S.x - tdir[0] * 10, y: S.y - tdir[1] * 10 };
  const ha = lean + (P.headTilt || 0);
  const N = { x: S.x + Math.sin(lean * .6 + ha * .4) * RIG.neck + 3, y: S.y - Math.cos(lean * .6 + ha * .4) * RIG.neck };
  const C = { x: N.x + Math.sin(ha) * RIG.headR * 1.0 + 2, y: N.y - Math.cos(ha) * RIG.headR * 1.0 };
  // legs
  const legs = P.feet.map(f => { const K = ik2(Hp.x, Hp.y, f.x, f.y, RIG.thigh, RIG.shin, 1); return { K, A: { x: f.x, y: f.y }, a: f.a || 0 }; });
  // arms
  const arms = P.arms.map((a, i) => {
    const sj = { x: Sj.x + (i ? 2 : -4), y: Sj.y };
    if (a.ik) { const E = ik2(sj.x, sj.y, a.ik.x, a.ik.y, RIG.upper, RIG.fore, -1); return { sj, E, Hn: { x: a.ik.x, y: a.ik.y } }; }
    const E = { x: sj.x + Math.sin(a.sh) * RIG.upper, y: sj.y + Math.cos(a.sh) * RIG.upper };
    const Hn = { x: E.x + Math.sin(a.sh + a.el) * RIG.fore, y: E.y + Math.cos(a.sh + a.el) * RIG.fore }; return { sj, E, Hn };
  });
  const L = look;
  // --- cloak, back panel ---
  const cl = P.cloak;
  if (cl && L.cloak) {
    const top = { x: S.x - tn[0] * 18 + tdir[0] * 6, y: S.y - tn[1] * 18 + tdir[1] * 6 };
    const hemY = cl.hem != null ? cl.hem : Hp.y + 128, back = { x: Hp.x - 24, y: Hp.y };
    const n = 14, edge = [], inner = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n; const bx = lerp(top.x, back.x - 10 - (cl.flare || 18), u), by = lerp(top.y, hemY, u);
      const tr = Math.pow(u, 1.25) * (cl.trail || 0);
      const wv = Math.sin((cl.t || 0) * (cl.freq || 3.1) - u * 4.2) * (cl.wave || 0) * u + vnoise((cl.t || 0) * 1.7 - u * 2, 3) * (cl.wave || 0) * .6 * u;
      edge.push([bx - tr - 6 * u + wv, by - Math.pow(u, 2) * (cl.trail || 0) * (cl.lift || .25) + wv * .3]);
    }
    const bodyBack = [[top.x + 8, top.y + 2], [S.x - tn[0] * 22 - tdir[0] * 40, S.y - tn[1] * 22 - tdir[1] * 40], [back.x, back.y], [back.x - 4, lerp(back.y, hemY, .5)], [back.x - 2, hemY]];
    g.beginPath(); g.moveTo(bodyBack[0][0], bodyBack[0][1]); for (const p of bodyBack) g.lineTo(p[0], p[1]);
    // wavy hem from body side to the trailing edge
    const e = edge[n];
    for (let i = 1; i <= 6; i++) { const u = i / 6; g.lineTo(lerp(back.x - 2, e[0], u), lerp(hemY, e[1], u) + Math.sin(u * 9 + (cl.t || 0) * 2.4) * 3); }
    for (let i = n; i >= 0; i--) g.lineTo(edge[i][0], edge[i][1]);
    g.closePath(); g.fillStyle = L.cloak; g.fill();
    // lining visible along the trailing edge when the wind lifts it
    if ((cl.trail || 0) > 20) { g.strokeStyle = L.cloakIn; g.lineWidth = 7; g.beginPath(); for (let i = 4; i <= n; i++) { const p = edge[i]; i === 4 ? g.moveTo(p[0] + 3, p[1]) : g.lineTo(p[0] + 3, p[1]); } g.stroke(); }
    // folds
    for (const [k, col, w] of [[.3, L.cloakFold, 4], [.55, L.cloakFold, 5], [.78, L.cloakFold, 4], [.42, L.cloakHi, 3], [.67, L.cloakHi, 3]]) {
      g.strokeStyle = col; g.lineWidth = w; g.beginPath();
      for (let i = 2; i <= n; i++) { const u = i / n; const bx = lerp(lerp(top.x, back.x - 4, u), edge[i][0], k), by = lerp(lerp(top.y, hemY, u), edge[i][1], k) - 2; i === 2 ? g.moveTo(bx, by) : g.lineTo(bx, by); }
      g.stroke();
    }
  }
  // --- far leg & far arm (darker) ---
  const drawLeg = (lg, dark) => {
    g.fillStyle = dark ? shadeCol(L.legs, .7) : L.legs; limb(g, Hp, lg.K, 34, 24, 4); g.fill();
    limb(g, lg.K, lg.A, 23, 15, 3); g.fill();
    boot(g, lg.A, lg.a, dark ? shadeCol(L.boots, .7) : L.boots);
    // knee-high boot wrap / puttees
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; g.beginPath();
    for (let i = 0; i < 4; i++) { const u = .55 + i * .1; const px = lerp(lg.K.x, lg.A.x, u), py = lerp(lg.K.y, lg.A.y, u); g.moveTo(px - 9, py - 2); g.lineTo(px + 9, py + 3); } g.stroke();
  };
  const drawArm = (ar, dark) => {
    g.fillStyle = dark ? shadeCol(L.under, .7) : L.under; limb(g, ar.sj, ar.E, 25, 18, 3); g.fill(); limb(g, ar.E, ar.Hn, 18, 12, 2); g.fill();
    g.fillStyle = dark ? shadeCol(L.skin, .7) : L.skin; g.beginPath(); g.ellipse(ar.Hn.x + (ar.Hn.x - ar.E.x) * .1, ar.Hn.y + (ar.Hn.y - ar.E.y) * .1, 7.5, 10.5, Math.atan2(ar.Hn.y - ar.E.y, ar.Hn.x - ar.E.x) - Math.PI / 2, 0, TAU); g.fill();
    if (ar.pen) { g.strokeStyle = '#1b130d'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(ar.Hn.x + 2, ar.Hn.y + 4); g.lineTo(ar.Hn.x + 16, ar.Hn.y - 26); g.stroke(); }
  };
  if (P.arms[1] && P.arms[1].pen) arms[1].pen = true;
  drawLeg(legs[0], true); drawArm(arms[0], true);
  // --- torso and tunic ---
  const kf = legs[0].K.x > legs[1].K.x ? legs[0].K : legs[1].K, kb = legs[0].K.x > legs[1].K.x ? legs[1].K : legs[0].K;
  const T = (a, b) => [Hp.x + tdir[0] * a + tn[0] * b, Hp.y + tdir[1] * a + tn[1] * b];
  const sitting = P.sitting || 0;
  const hemF = [Math.max(kf.x, Hp.x + 18) + 10, lerp(lerp(kf.y, Hp.y + 70, .5), kf.y - 6, sitting)], hemB = [Math.min(kb.x, Hp.x - 20) - 10, lerp(lerp(kb.y, Hp.y + 70, .4), Hp.y + 24, sitting)];
  g.fillStyle = L.tunic; g.beginPath();
  const tp = [T(RIG.torso + 2, -16), T(RIG.torso + 8, 6), T(RIG.torso - 14, 27 + br * 1.5), T(RIG.torso - 52, 26 + br), T(14, 20), [Hp.x + 24, Hp.y + 8], hemF, [lerp(hemF[0], hemB[0], .5), lerp(hemF[1], hemB[1], .5) + 6], hemB, [Hp.x - 24, Hp.y + 6], T(30, -22), T(RIG.torso - 45, -25), T(RIG.torso - 12, -24)];
  // closed Catmull-Rom through the outline for soft cloth instead of hard corners
  const cr = (pts) => { const n = pts.length; g.moveTo(pts[0][0], pts[0][1]); for (let i = 0; i < n; i++) { const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n]; g.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]); } };
  cr(tp); g.closePath(); g.fill();
  // tunic folds and belt
  g.strokeStyle = L.tunicDark; g.lineWidth = 3;
  for (let i = 0; i < 4; i++) { const u = (i + 1) / 5; g.beginPath(); const bx = lerp(Hp.x - 18, Hp.x + 20, u), by = Hp.y + 6; g.moveTo(bx, by); g.quadraticCurveTo(bx + (i - 1.5) * 4, by + 30, lerp(hemB[0], hemF[0], u), lerp(hemB[1], hemF[1], u) - 3); g.stroke(); }
  g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 4; g.beginPath(); const c1 = T(RIG.torso - 30, 22), c2 = T(40, 20); g.moveTo(c1[0], c1[1]); g.quadraticCurveTo(c1[0] - 14, (c1[1] + c2[1]) / 2, c2[0] - 4, c2[1]); g.stroke();
  g.strokeStyle = L.belt; g.lineWidth = 8; g.beginPath(); const b1 = T(12, -24), b2 = T(16, 22); g.moveTo(b1[0], b1[1]); g.lineTo(b2[0], b2[1]); g.stroke();
  g.fillStyle = L.fibula; const bk = T(15, 20); g.fillRect(bk[0] - 3, bk[1] - 4, 6, 8);
  // --- near leg ---
  drawLeg(legs[1], false);
  // re-cover the near thigh with the tunic skirt so the hem sits over the leg
  g.fillStyle = L.tunic; g.beginPath(); g.moveTo(Hp.x - 20, Hp.y - 4); g.lineTo(Hp.x + 24, Hp.y - 2); g.lineTo(hemF[0], hemF[1]); g.lineTo(lerp(hemF[0], hemB[0], .45), lerp(hemF[1], hemB[1], .45) + 6); g.lineTo(Hp.x - 18, Hp.y + 20); g.closePath(); g.fill();
  g.strokeStyle = L.tunicDark; g.lineWidth = 2.5; g.beginPath(); g.moveTo(Hp.x + 6, Hp.y + 8); g.quadraticCurveTo(Hp.x + 14, Hp.y + 40, lerp(hemF[0], hemB[0], .25), lerp(hemF[1], hemB[1], .25) + 2); g.stroke();
  // --- head ---
  const mouth = head(g, C, ha * .9, RIG.headR, L, { blink: P.blink || 0, catch: P.catchLight || 0 });
  // --- near arm, then the cloak over the near shoulder ---
  drawArm(arms[1], false);
  if (cl && L.cloak) {
    const p1 = T(RIG.torso + 6, -22), p2 = T(RIG.torso + 10, 2), p3 = T(RIG.torso - 22, 22), e = arms[1].E;
    g.fillStyle = L.cloak; g.beginPath(); g.moveTo(p1[0], p1[1]); g.quadraticCurveTo(p2[0], p2[1] - 6, p2[0] + 8, p2[1] + 4);
    g.lineTo(lerp(arms[1].sj.x, e.x, .45) + 10, lerp(arms[1].sj.y, e.y, .45)); g.lineTo(lerp(arms[1].sj.x, e.x, .5) - 12, lerp(arms[1].sj.y, e.y, .5) + 4);
    g.lineTo(p3[0] - 34, p3[1] + 14); g.lineTo(T(RIG.torso - 70, -24)[0], T(RIG.torso - 70, -24)[1]); g.closePath(); g.fill();
    g.strokeStyle = L.cloakFold; g.lineWidth = 3; g.beginPath(); g.moveTo(p2[0] - 4, p2[1] + 4); g.quadraticCurveTo(p3[0] - 10, p3[1], p3[0] - 28, p3[1] + 12); g.stroke();
    g.fillStyle = L.fibula; g.beginPath(); g.arc(p2[0] + 2, p2[1] + 6, 5.5, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,240,200,.5)'; g.beginPath(); g.arc(p2[0] + 1, p2[1] + 4.5, 1.8, 0, TAU); g.fill();
  }
  if (opt.extra) opt.extra(g, { S, Hp, C, arms, legs, mouth });
  // --- lighting ---
  g.setTransform(1, 0, 0, 1, 0, 0);
  const lt = light || {};
  if (lt.amb) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = rgba(lt.amb, lt.ambA ?? .5); g.fillRect(0, 0, FIGC.width, FIGC.height); }
  if (lt.dir) { // darken the side facing away from the key light
    const [dx, dy] = lt.dir; const cx = FOX + Hp.x * facing, cy = FOY + Hp.y - 60;
    const gr = g.createLinearGradient(cx + dx * 120, cy + dy * 120, cx - dx * 120, cy - dy * 120);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(${(lt.shadeCol || [5, 8, 15]).join(',')},${lt.shade ?? .45})`);
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = gr; g.fillRect(0, 0, FIGC.width, FIGC.height);
    // rim: pixels whose neighbour towards the light is empty
    const r = FIGR.getContext('2d'); r.setTransform(1, 0, 0, 1, 0, 0); r.globalCompositeOperation = 'source-over'; r.clearRect(0, 0, FIGR.width, FIGR.height);
    r.drawImage(FIGC, 0, 0); r.globalCompositeOperation = 'source-in'; r.fillStyle = rgba(lt.col || [255, 220, 170], 1); r.fillRect(0, 0, FIGR.width, FIGR.height);
    r.globalCompositeOperation = 'destination-out'; const w = lt.w || 3; r.drawImage(FIGC, -dx * w, -dy * w);
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = lt.a ?? .9; g.drawImage(FIGR, 0, 0); g.globalAlpha = (lt.a ?? .9) * .5; g.filter = 'blur(3px)'; g.drawImage(FIGR, 0, 0); g.filter = 'none'; g.globalAlpha = 1;
  }
  if (opt.texture !== false) {
    const r = FIGR.getContext('2d'); r.setTransform(1, 0, 0, 1, 0, 0); r.globalCompositeOperation = 'source-over'; r.clearRect(0, 0, FIGR.width, FIGR.height);
    r.drawImage(WEAVE, 0, 0, 900, 1000, 0, 0, 900, 1000); r.globalCompositeOperation = 'destination-in'; r.drawImage(FIGC, 0, 0);
    g.globalCompositeOperation = 'overlay'; g.globalAlpha = .55; g.drawImage(FIGR, 0, 0); g.globalAlpha = 1;
  }
  g.globalCompositeOperation = 'source-over';
  // --- composite ---
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (opt.alpha != null) ctx.globalAlpha = opt.alpha;
  if (opt.blur) ctx.filter = `blur(${opt.blur}px)`;
  ctx.drawImage(FIGC, -FOX, -FOY); ctx.restore();
  const toWorld = p => ({ x: x + p.x * facing * s, y: y + p.y * s });
  return { mouth: toWorld(mouth), head: toWorld(C), hands: arms.map(a => toWorld(a.Hn)), hip: toWorld(Hp) };
}
function shadeCol(h, k) { const c = hex(h); return rgba([c[0] * k, c[1] * k, c[2] * k], 1); }

// Simple background person: flat silhouette with optional rim, used for soldiers.
function soldier(ctx, x, y, s, facing, t, o = {}) {
  const { col = '#141518', pose = 'stand', seed = 1, rim = null, cloakCol = col } = o;
  const look = { skin: col, hair: col, beard: col, tunic: col, tunicDark: col, under: col, legs: col, boots: col, belt: col, cloak: cloakCol, cloakIn: cloakCol, cloakFold: 'rgba(0,0,0,.2)', cloakHi: 'rgba(0,0,0,0)', fibula: col };
  const br = Math.sin(t * 1.3 + seed) * .5 + .5, sw = vnoise(t * .3, seed) * .03;
  let pose_;
  if (pose === 'sit') { // sitting on a log by the fire, elbows on knees, hands to the fire
    pose_ = { hip: { x: 0, y: -62 }, lean: .5 + sw + br * .02, headTilt: .15, sitting: 1, feet: [{ x: 70, y: -10, a: 0 }, { x: 78, y: -10, a: 0 }], arms: [{ ik: { x: 92 + vnoise(t * .8, seed) * 4, y: -78 } }, { ik: { x: 96 + vnoise(t * .7, seed + 2) * 4, y: -84 } }], cloak: { hem: -40, trail: 4, t, wave: 2 }, breathe: br };
  } else {
    pose_ = { hip: { x: 0, y: -186 + br }, lean: .02 + sw, headTilt: vnoise(t * .2, seed + 7) * .1, feet: [{ x: -14, y: -10, a: 0 }, { x: 16, y: -10, a: 0 }], arms: [{ sh: -.05, el: .2 }, { sh: o.spear ? .55 : .08, el: o.spear ? 1.1 : .2 }], cloak: { trail: 6 + vnoise(t, seed) * 4, t, wave: 3 }, breathe: br };
  }
  return figure(ctx, x, y, s, facing, pose_, look, rim, { extra: o.spear ? (g, k) => { g.strokeStyle = col; g.lineWidth = 4; const h = k.arms[1].Hn; g.beginPath(); g.moveTo(h.x - 6, h.y + 180); g.lineTo(h.x + 6, h.y - 150); g.stroke(); g.fillStyle = col; g.beginPath(); g.moveTo(h.x + 6, h.y - 150); g.lineTo(h.x + 2, h.y - 175); g.lineTo(h.x + 11, h.y - 150); g.fill(); } : null });
}

// Walking gait. Returns the hip's world x, a pose, and every footprint planted so far.
// Feet never slide: stance feet are pinned to their plant position; swing feet arc between plants.
function gait(t, o = {}) {
  const { T = 1.2, L = 150, lift = 16, x0 = 0, lean = .07, armAmp = .32, offsets = [.5, 0] } = o;
  const v = L / T, hipX = x0 + v * t;
  const feet = [], prints = [];
  const plant = (n, oi) => x0 + (n + .31 - oi) * L;
  offsets.forEach((oi, i) => {
    const ph = t / T + oi, n = Math.floor(ph), p = ph - n;
    const toeOff = (n, fa) => { const toe = plant(n, oi) + 30; const [rx, ry] = rot(30, 10, fa); return { x: toe - rx, y: 0 - ry }; };
    let f;
    if (p < .62) {
      if (p < .08) f = { x: plant(n, oi), y: -10 - 3 * (1 - p / .08), a: lerp(-.25, 0, p / .08) };
      else if (p < .45) f = { x: plant(n, oi), y: -10, a: 0 };
      else { const fa = lerp(0, .6, smooth((p - .45) / .17)); const q = toeOff(n, fa); f = { x: q.x, y: q.y, a: fa }; }
    } else {
      const u = (p - .62) / .38, e = .5 - .5 * Math.cos(Math.PI * u);
      const a0 = toeOff(n, .6), x1 = plant(n + 1, oi);
      f = { x: lerp(a0.x, x1, e), y: lerp(a0.y, -13, e) - lift * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.15)), 1.3), a: lerp(.6, -.25, smooth(u * 1.3)) - .25 * Math.sin(Math.PI * u) };
    }
    feet[i] = { x: f.x - hipX, y: f.y, a: f.a };
    for (let k = n; k > n - 40; k--) { const tk = (k - oi) * T; if (tk <= t && tk > -50) prints.push({ x: plant(k, oi) + 8, t: tk, leg: i }); }
  });
  const bob = Math.cos(TAU * 2 * (t / T - .31 + .5)) * 3.2;
  const arms = offsets.map(oi => { const p = t / T + oi; const sh = -armAmp * Math.cos(TAU * p); return { sh, el: .25 + .3 * Math.max(0, sh) + .06 * Math.sin(TAU * p) }; });
  // near arm swings with the far leg and vice versa
  const pose = { hip: { x: 0, y: -186 - bob }, lean: lean + Math.sin(TAU * 2 * t / T) * .012, headTilt: -.04 - Math.sin(TAU * 2 * t / T) * .015, feet, arms: [arms[1], arms[0]], breathe: .5 + .5 * Math.sin(t * 1.6) };
  return { hipX, pose, prints, v };
}

// ---------- post ----------
const GRAIN = (() => { const out = []; for (let k = 0; k < 6; k++) { const c = canvas(540, 960), g = c.getContext('2d'), d = g.createImageData(540, 960), r = rng(100 + k); for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (r() + r() + r() - 1.5) * 90; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); out.push(c); } return out; })();
const WEAVE = (() => { const c = canvas(W, H), g = c.getContext('2d'); g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, W, H); const r = rng(5); g.lineCap = 'round';
  for (let i = 0; i < 60000; i++) { const x = r() * W, y = r() * H, v = 128 + (r() - .5) * 70, L = 4 + r() * 16, a = (r() - .5) * .9 + (r() < .5 ? 0 : Math.PI / 2) * .15; g.strokeStyle = `rgba(${v},${v},${v},.35)`; g.lineWidth = 1 + r() * 2.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
  return c; })();
function post(ctx, t, o = {}) {
  const { vig = .55, grain = .06, weave = .14, tint = null, tintA = 0, lift = null } = o;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (tint) { ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = rgba(tint, tintA); ctx.fillRect(0, 0, W, H); }
  if (lift) { ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = rgba(lift, 1); ctx.fillRect(0, 0, W, H); }
  ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = weave; ctx.drawImage(WEAVE, 0, 0);
  ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = grain; const f = Math.floor(t * FPS);
  ctx.drawImage(GRAIN[f % 6], (f * 37) % 50 - 50, (f * 53) % 50 - 50, W + 100, H + 100);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  const g = ctx.createRadialGradient(W / 2, H * .46, H * .22, W / 2, H * .5, H * .72); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${vig})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// ---------- captions ----------
function captionChunks(TL) {
  const chunks = [];
  for (const line of TL.lines) {
    const ws = TL.words.filter(w => w.line === line.i); let cur = [];
    const flush = () => { if (cur.length) chunks.push({ words: cur, line, quote: line.quote }); cur = []; };
    ws.forEach((w, i) => {
      cur.push(w); const txt = cur.map(x => x.w).join(' ');
      const strong = /[.!?:”]$/.test(w.w) && !/^Another:$/.test(w.w), soft = /[,;]$/.test(w.w);
      if (strong || (soft && cur.length >= 3) || cur.length >= 6 || txt.length > 30) flush();
    });
    flush();
  }
  chunks.forEach((c, i) => { c.s = c.words[0].s - .08; const nx = chunks[i + 1]; c.e = nx && nx.line === c.line ? nx.words[0].s - .08 : Math.min(c.words[c.words.length - 1].e + .55, nx ? nx.words[0].s - .1 : 1e9); });
  // within a quoted line, words outside the quotation marks are not italic
  for (const line of TL.lines) { let inq = false; for (const w of TL.words.filter(x => x.line === line.i)) { if (w.w.includes('“')) inq = true; w.q = inq; if (w.w.includes('”')) inq = false; } }
  return chunks;
}
function captions(ctx, t, chunks, o = {}) {
  const c = chunks.find(c => t >= c.s && t < c.e); if (!c) return;
  const y0 = o.y || 1330, size = 62, maxW = 860;
  const fade = clamp((t - c.s) / .18) * clamp((c.e - t) / .15);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.textBaseline = 'alphabetic';
  const font = w => w.q ? `italic 500 ${size + 4}px "Cormorant Garamond"` : `600 ${size}px "Cormorant Garamond"`;
  // layout into rows
  const rows = [[]]; let rw = 0; const sp = size * .28;
  for (const w of c.words) { ctx.font = font(w); const ww = ctx.measureText(w.w).width; if (rw + ww > maxW && rows[rows.length - 1].length) { rows.push([]); rw = 0; } rows[rows.length - 1].push({ w, ww }); rw += ww + sp; }
  // soft dark band behind the words so they hold up over bright frames
  ctx.globalAlpha = .38 * fade; ctx.drawImage(sprite([0, 0, 0]), W / 2 - 560, y0 - 40 - rows.length * 45, 1120, 80 + rows.length * 90); ctx.globalAlpha = 1;
  const lh = size * 1.12, rise = (1 - easeOut(clamp((t - c.s) / .35))) * 14;
  rows.forEach((row, ri) => {
    const tot = row.reduce((a, b) => a + b.ww, 0) + sp * (row.length - 1); let x = W / 2 - tot / 2; const y = y0 + ri * lh - (rows.length - 1) * lh / 2 + rise;
    for (const { w, ww } of row) {
      ctx.font = font(w); const on = clamp((t - w.s + .04) / .14);
      const col = w.q ? [244, 214, 160] : [246, 241, 232];
      ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 2;
      ctx.fillStyle = rgba(col, fade * lerp(.42, 1, on)); ctx.fillText(w.w, x, y);
      ctx.shadowBlur = 0; x += ww + sp;
    }
  });
  ctx.restore();
}
function label(ctx, text, x, y, o = {}) { // small-caps tracking label, e.g. place and date
  const { size = 30, a = 1, col = [235, 225, 205], align = 'center', track = .22, font = '600', fam = 'Cormorant Garamond' } = o;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.font = `${font} ${size}px "${fam}"`; ctx.textBaseline = 'middle';
  const chars = [...text]; const ws = chars.map(ch => ctx.measureText(ch).width + size * track); const tot = ws.reduce((a, b) => a + b, 0) - size * track;
  let xx = align === 'center' ? x - tot / 2 : align === 'right' ? x - tot : x;
  ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 16; ctx.fillStyle = rgba(col, a);
  chars.forEach((ch, i) => { ctx.fillText(ch, xx, y); xx += ws[i]; }); ctx.restore();
}
