// Every surface texture in the apartment, painted procedurally on canvases at load time:
// white oak planks, Calacatta marble, walnut, bouclé, linen, wool rug, concrete, zellige tile,
// leather, book spines, paintings. Height fields are turned into normal maps.
import * as THREE from 'three';
import { rng } from './common.js';

// --- value noise -------------------------------------------------------------
const P = new Uint8Array(512);
{ const r = rng(99); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const X = xi & 255, Y = yi & 255;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = P[P[X] + Y] / 255, b = P[P[X + 1] + Y] / 255, c = P[P[X] + Y + 1] / 255, d = P[P[X + 1] + Y + 1] / 255;
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, oct = 4) { let s = 0, a = 0.5; for (let i = 0; i < oct; i++) { s += a * noise(x, y); x = x * 2.03 + 13.7; y = y * 2.03 + 7.1; a *= 0.5; } return s; }
// tileable noise: blend four offset samples
function tnoise(x, y, period, oct = 4) {
  const fx = x / period, fy = y / period;
  const a = fbm(x, y, oct), b = fbm(x - period, y, oct), c = fbm(x, y - period, oct), d = fbm(x - period, y - period, oct);
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}

function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function fromPixels(w, h, fn) {
  const c = canvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4; const [r, g, b] = fn(x, y); d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
function heightToNormal(hf, w, h, strength = 2, wrap = true) {
  const c = canvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
  const H = (x, y) => { if (wrap) { x = (x + w) % w; y = (y + h) % h; } else { x = Math.max(0, Math.min(w - 1, x)); y = Math.max(0, Math.min(h - 1, y)); } return hf[y * w + x]; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), o = (y * w + x) * 4;
    d[o] = (-dx / l * 0.5 + 0.5) * 255; d[o + 1] = (dy / l * 0.5 + 0.5) * 255; d[o + 2] = (1 / l * 0.5 + 0.5) * 255; d[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
function tex(c, { srgb = false, repeat = [1, 1], aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = aniso;
  return t;
}
const clamp = (v, a = 0, b = 255) => Math.max(a, Math.min(b, v));

// --- surfaces ----------------------------------------------------------------
function oakFloor(aniso) {
  // 1024 px = 4 m; planks 19 cm wide, 1.1-2.4 m long, staggered; brushed white oak, oiled.
  const W = 1024, pxm = 256, pw = Math.round(0.19 * pxm);
  const R = rng(5);
  const cols = Math.ceil(W / pw);
  const planks = [];
  for (let c = 0; c < cols; c++) {
    let y = -R() * 300; const list = [];
    while (y < W) { const len = (1.1 + R() * 1.3) * pxm; list.push({ y0: y, y1: y + len, tone: R(), hue: R(), seed: R() * 100 }); y += len; }
    planks.push(list);
  }
  const hf = new Float32Array(W * W), rough = new Uint8ClampedArray(W * W);
  const color = fromPixels(W, W, (x, y) => {
    const c = Math.min(cols - 1, (x / pw) | 0), lx = x - c * pw;
    const yy = y;
    let p = planks[c].find(q => yy >= q.y0 && yy < q.y1) || planks[c][planks[c].length - 1];
    const gapX = lx < 1 || lx > pw - 2, gapY = yy - p.y0 < 1.5 || p.y1 - yy < 1.5;
    const s = p.seed;
    // grain runs along the plank (y); cathedral figure from warped sine
    const g1 = fbm((x + s * 50) * 0.09, yy * 0.006, 3);
    const fig = Math.sin((lx * 0.12 + g1 * 9 + Math.sin(yy * 0.004 + s) * 3)) * 0.5 + 0.5;
    const fine = noise(x * 0.9 + s, yy * 0.03) * 0.6 + noise(x * 2.1, yy * 0.08 + s) * 0.4;
    const ray = Math.pow(noise(x * 0.35 + s * 3, yy * 0.4), 8) * 0.6; // medullary rays of quartersawn oak
    let k = 0.82 + p.tone * 0.22 - fig * 0.07 - fine * 0.09 + ray * 0.15;
    let r = 186 * k, g = 150 * k, b = 112 * k;
    r += (p.hue - 0.5) * 14; b -= (p.hue - 0.5) * 10;
    let h = 0.6 + fine * 0.15 - fig * 0.05;
    let ro = 120 + fine * 40 + (1 - fig) * 20;
    if (gapX || gapY) { r *= 0.45; g *= 0.42; b *= 0.4; h = 0.1; ro = 230; }
    hf[y * W + x] = h; rough[y * W + x] = ro;
    return [clamp(r), clamp(g), clamp(b)];
  });
  const rc = fromPixels(W, W, (x, y) => { const v = rough[y * W + x]; return [v, v, v]; });
  return { map: tex(color, { srgb: true, aniso }), normalMap: tex(heightToNormal(hf, W, W, 3.0)), roughnessMap: tex(rc), metersPerTile: 4 };
}

function marble(aniso) {
  const W = 1024;
  const hf = new Float32Array(W * W);
  const c = fromPixels(W, W, (x, y) => {
    const u = x / W, v = y / W;
    const w1 = tnoise(x * 0.006, y * 0.006, W * 0.006, 5);
    const w2 = tnoise(x * 0.02 + 5, y * 0.02, W * 0.02, 4);
    const t = u * 3.2 + v * 1.4 + w1 * 3.5 + w2 * 0.6;
    const vein = Math.pow(1 - Math.abs(Math.sin(t * Math.PI * 1.3)), 28);
    const vein2 = Math.pow(1 - Math.abs(Math.sin((v * 6 + w2 * 4 + w1) * Math.PI)), 60) * 0.5;
    const cloud = tnoise(x * 0.03, y * 0.03, W * 0.03, 4);
    let r = 238 - cloud * 18, g = 235 - cloud * 18, b = 229 - cloud * 16;
    const vv = Math.min(1, vein * 0.85 + vein2);
    // Calacatta: grey veins with a warm gold halo
    r = r * (1 - vv) + 120 * vv; g = g * (1 - vv) + 112 * vv; b = b * (1 - vv) + 104 * vv;
    const halo = Math.pow(1 - Math.abs(Math.sin(t * Math.PI * 1.3)), 6) * 0.12;
    r -= halo * 20; g -= halo * 30; b -= halo * 55;
    hf[y * W + x] = vv * 0.1;
    return [clamp(r), clamp(g), clamp(b)];
  });
  return { map: tex(c, { srgb: true, aniso }), normalMap: tex(heightToNormal(hf, W, W, 0.6)) };
}

function walnut(aniso, base = [92, 58, 38]) {
  const W = 1024;
  const hf = new Float32Array(W * W);
  const c = fromPixels(W, W, (x, y) => {
    const w = tnoise(x * 0.004, y * 0.03, W * 0.004, 4);
    const rings = Math.sin((y * 0.045 + w * 14 + Math.sin(x * 0.003) * 2) * Math.PI) * 0.5 + 0.5;
    const pores = Math.pow(noise(x * 0.6, y * 2.3), 6);
    const fine = noise(x * 0.05, y * 1.2);
    const k = 0.78 + rings * 0.28 - pores * 0.35 - fine * 0.08;
    hf[y * W + x] = rings * 0.2 - pores * 0.5;
    return [clamp(base[0] * k), clamp(base[1] * k), clamp(base[2] * k)];
  });
  return { map: tex(c, { srgb: true, aniso }), normalMap: tex(heightToNormal(hf, W, W, 1.2)) };
}

function boucle(aniso) {
  const W = 512, hf = new Float32Array(W * W);
  const c = fromPixels(W, W, (x, y) => {
    const loops = tnoise(x * 0.18, y * 0.18, W * 0.18, 3);
    const tuft = Math.pow(tnoise(x * 0.07 + 9, y * 0.07, W * 0.07, 3), 2);
    const h = loops * 0.7 + tuft * 0.6;
    hf[y * W + x] = h;
    const k = 170 + h * 70;
    return [k, k, k];
  });
  return { map: tex(c, { aniso }), normalMap: tex(heightToNormal(hf, W, W, 6)) };
}

function linen(aniso) {
  const W = 512, hf = new Float32Array(W * W);
  const c = fromPixels(W, W, (x, y) => {
    const wx = Math.sin(x * Math.PI / 2) * 0.5 + 0.5, wy = Math.sin(y * Math.PI / 2) * 0.5 + 0.5;
    const slub = noise(x * 0.02, y * 0.6) * 0.5 + noise(x * 0.6, y * 0.02) * 0.5;
    const h = (wx * 0.5 + wy * 0.5) * 0.6 + slub * 0.4;
    hf[y * W + x] = h;
    const k = 200 + h * 40 - Math.pow(slub, 3) * 40;
    return [k, k, k];
  });
  return { map: tex(c, { aniso }), normalMap: tex(heightToNormal(hf, W, W, 3)) };
}

function leather(aniso) {
  const W = 512, hf = new Float32Array(W * W), rough = new Uint8ClampedArray(W * W);
  const c = fromPixels(W, W, (x, y) => {
    const cell = tnoise(x * 0.12, y * 0.12, W * 0.12, 2);
    const grain = Math.abs(cell - 0.5) * 2;
    const patina = tnoise(x * 0.008, y * 0.008, W * 0.008, 4);
    const h = 1 - Math.pow(grain, 0.4);
    hf[y * W + x] = h;
    rough[y * W + x] = 110 + patina * 80 + h * 30;
    const k = 0.78 + patina * 0.35 - h * 0.12;
    return [clamp(130 * k), clamp(72 * k), clamp(38 * k)];
  });
  const rc = fromPixels(W, W, (x, y) => { const v = rough[y * W + x]; return [v, v, v]; });
  return { map: tex(c, { srgb: true, aniso }), normalMap: tex(heightToNormal(hf, W, W, 2)), roughnessMap: tex(rc) };
}

function concrete(aniso) {
  const W = 1024, hf = new Float32Array(W * W), rough = new Uint8ClampedArray(W * W);
  const c = fromPixels(W, W, (x, y) => {
    const n1 = tnoise(x * 0.01, y * 0.01, W * 0.01, 5), n2 = tnoise(x * 0.08, y * 0.08, W * 0.08, 3);
    const pore = Math.pow(noise(x * 0.7, y * 0.7), 12);
    const stain = Math.pow(tnoise(x * 0.004 + 3, y * 0.004, W * 0.004, 4), 2);
    const k = 128 + n1 * 30 + n2 * 14 - pore * 120 - stain * 40;
    hf[y * W + x] = n2 * 0.4 - pore;
    rough[y * W + x] = 200 + n2 * 40;
    return [k, k * 0.99, k * 0.96];
  });
  const rc = fromPixels(W, W, (x, y) => { const v = rough[y * W + x]; return [v, v, v]; });
  return { map: tex(c, { srgb: true, aniso }), normalMap: tex(heightToNormal(hf, W, W, 2)), roughnessMap: tex(rc) };
}

function plaster(aniso) {
  const W = 512, hf = new Float32Array(W * W);
  const c = fromPixels(W, W, (x, y) => {
    const n = tnoise(x * 0.03, y * 0.03, W * 0.03, 4), m = tnoise(x * 0.2, y * 0.2, W * 0.2, 2);
    hf[y * W + x] = n * 0.5 + m * 0.15;
    const k = 236 + n * 10 - m * 4;
    return [k, k - 2, k - 6];
  });
  return { map: tex(c, { srgb: true, aniso }), normalMap: tex(heightToNormal(hf, W, W, 1.2)) };
}

function rug(aniso) {
  // Beni Ourain-style: cream wool, hand-drawn charcoal lattice, shaggy pile.
  const W = 1024, H = 1024, hf = new Float32Array(W * H);
  const R = rng(31);
  const c = canvas(W, H), ctx = c.getContext('2d');
  const pile = fromPixels(W, H, (x, y) => {
    const n = noise(x * 0.25, y * 0.25) * 0.6 + noise(x * 0.9, y * 0.9) * 0.4;
    const k = 222 + n * 26 - Math.pow(noise(x * 0.05, y * 0.05), 3) * 30;
    hf[y * W + x] = n;
    return [k, k - 6, k - 18];
  });
  ctx.drawImage(pile, 0, 0);
  ctx.strokeStyle = 'rgba(40,36,34,0.85)'; ctx.lineCap = 'round';
  const cell = 170;
  for (let pass = 0; pass < 2; pass++) for (let i = -2; i < 9; i++) {
    ctx.beginPath(); ctx.lineWidth = 9 + R() * 6;
    let x = i * cell, y = 0;
    ctx.moveTo(x, y);
    while (y < H) { y += cell / 2; x += (pass ? -1 : 1) * cell / 2 * ((Math.floor(y / (cell / 2)) % 2) ? 1 : -1) + (R() - 0.5) * 18; ctx.lineTo(x + (R() - 0.5) * 10, y); }
    ctx.stroke();
  }
  // fuzz the drawn lines into the pile
  const img = ctx.getImageData(0, 0, W, H), d = img.data;
  for (let i = 0; i < W * H; i++) { const n = hf[i]; d[i * 4] = clamp(d[i * 4] * (0.85 + n * 0.3)); d[i * 4 + 1] = clamp(d[i * 4 + 1] * (0.85 + n * 0.3)); d[i * 4 + 2] = clamp(d[i * 4 + 2] * (0.85 + n * 0.3)); }
  ctx.putImageData(img, 0, 0);
  return { map: tex(c, { srgb: true, aniso }), normalMap: tex(heightToNormal(hf, W, H, 5)) };
}

function zellige(aniso) {
  // 10 cm glazed tiles, each slightly tilted and wavy: the reason the wall sparkles.
  const W = 1024, n = 8, ts = W / n, R = rng(12);
  const tiles = Array.from({ length: n * n }, () => ({ tx: (R() - 0.5) * 0.25, ty: (R() - 0.5) * 0.25, k: 0.75 + R() * 0.4, s: R() * 50 }));
  const hf = new Float32Array(W * W);
  const c = fromPixels(W, W, (x, y) => {
    const i = (x / ts) | 0, j = (y / ts) | 0, t = tiles[j * n + i];
    const lx = x - i * ts, ly = y - j * ts;
    const grout = lx < 3 || ly < 3 || lx > ts - 3 || ly > ts - 3;
    const wav = noise(x * 0.04 + t.s, y * 0.04) * 0.6 + noise(x * 0.15, y * 0.15 + t.s) * 0.2;
    hf[y * W + x] = grout ? -0.6 : (lx - ts / 2) * t.tx / ts * 4 + (ly - ts / 2) * t.ty / ts * 4 + wav * 0.5;
    if (grout) return [180, 176, 166];
    const pool = Math.pow(1 - Math.min(lx, ly, ts - lx, ts - ly) / (ts / 2), 3) * 0.25; // glaze pools darker at edges
    const k = t.k * (1 - pool) * (0.92 + wav * 0.15);
    return [clamp(28 * k), clamp(78 * k), clamp(70 * k)];
  });
  return { map: tex(c, { srgb: true, aniso }), normalMap: tex(heightToNormal(hf, W, W, 2.5)) };
}

function brushed() {
  const W = 256;
  const c = fromPixels(W, W, (x, y) => { const v = 120 + noise(x * 0.02, y * 3) * 60 + noise(x * 0.1, y * 9) * 30; return [v, v, v]; });
  return tex(c);
}

function books(aniso) {
  // 64 spines in a 2048x512 atlas (each 32 x 512 px)
  const W = 2048, H = 512, c = canvas(W, H), ctx = c.getContext('2d'), R = rng(451);
  const pal = ['#1f2a44', '#5b1a1a', '#e8e1d0', '#2f4a36', '#c9a04a', '#141414', '#f2efe8', '#7a3b2e', '#3e5c76', '#b5553a', '#d8cfb8', '#2b2b2b', '#6d6a4f', '#8c2f39', '#e4b363', '#4b3f72'];
  for (let i = 0; i < 64; i++) {
    const x = i * 32, col = pal[(R() * pal.length) | 0];
    ctx.fillStyle = col; ctx.fillRect(x, 0, 32, H);
    const light = ['#e8e1d0', '#f2efe8', '#d8cfb8', '#e4b363', '#c9a04a'].includes(col);
    const ink = light ? 'rgba(20,20,20,0.85)' : (R() < 0.5 ? 'rgba(220,190,120,0.9)' : 'rgba(240,236,226,0.85)');
    ctx.fillStyle = ink;
    if (R() < 0.6) { ctx.fillRect(x + 2, 30, 28, 2); ctx.fillRect(x + 2, H - 40, 28, 2); }
    // title: a column of glyph-like ticks
    let y = 60 + R() * 40; const words = 2 + (R() * 3 | 0);
    for (let w = 0; w < words; w++) { const len = 30 + R() * 70; for (let k = 0; k < len; k += 6 + R() * 3) ctx.fillRect(x + 12 + (R() - 0.5) * 2, y + k, 8, 4); y += len + 14; }
    ctx.fillRect(x + 11, H - 30, 10, 10);
    // shelf wear
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(x, 0, 2, H); ctx.fillRect(x + 30, 0, 2, H);
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(x + 6, 0, 3, H);
  }
  const t = tex(c, { srgb: true, aniso }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function painting(seed, w = 768, h = 1024, kind = 'fields') {
  const c = canvas(w, h), ctx = c.getContext('2d'), R = rng(seed);
  if (kind === 'fields') {
    // two soft colour fields on a dark ground, brushed edges
    ctx.fillStyle = '#2a1714'; ctx.fillRect(0, 0, w, h);
    const fields = [['#8a2c1d', 0.06, 0.08, 0.88, 0.48], ['#c4762b', 0.08, 0.6, 0.84, 0.32]];
    for (const [col, x, y, fw, fh] of fields) {
      for (let i = 0; i < 1400; i++) {
        ctx.globalAlpha = 0.04 + R() * 0.05; ctx.fillStyle = col;
        const bx = (x + R() * fw) * w, by = (y + R() * fh) * h;
        ctx.fillRect(bx - 30, by - 4, 60 + R() * 80, 8 + R() * 10);
      }
    }
  } else if (kind === 'ink') {
    ctx.fillStyle = '#ece7dc'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#151515'; ctx.lineCap = 'round';
    for (let s = 0; s < 3; s++) {
      ctx.beginPath(); ctx.lineWidth = 18 + R() * 30;
      let x = w * (0.2 + R() * 0.6), y = h * (0.15 + R() * 0.2); ctx.moveTo(x, y);
      for (let k = 0; k < 6; k++) { const nx = w * (0.15 + R() * 0.7), ny = y + h * 0.12; ctx.quadraticCurveTo(x + (R() - 0.5) * w * 0.6, (y + ny) / 2, nx, ny); x = nx; y = ny; }
      ctx.globalAlpha = 0.9; ctx.stroke();
    }
  } else {
    // night photograph: a blurred street of lights, printed with grain
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0d0d10'); g.addColorStop(1, '#2a221c'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      const x = w * 0.5 + (R() - 0.5) * w * (0.2 + i / 160), y = h * (0.35 + i / 400) + (R() - 0.5) * 40, r = 2 + R() * 18 * (i / 160);
      const gg = ctx.createRadialGradient(x, y, 0, x, y, r * 3); gg.addColorStop(0, R() < 0.3 ? 'rgba(255,60,40,0.8)' : 'rgba(255,210,150,0.8)'); gg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gg; ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
    }
  }
  ctx.globalAlpha = 1;
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 14; d[i] = clamp(d[i] + n); d[i + 1] = clamp(d[i + 1] + n); d[i + 2] = clamp(d[i + 2] + n); }
  ctx.putImageData(img, 0, 0);
  const t = tex(c, { srgb: true }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function label(text, bg = '#efe6d2', fg = '#2a2220') {
  const c = canvas(256, 256), ctx = c.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = fg; ctx.font = 'italic 34px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText(text, 128, 110);
  ctx.font = '16px Georgia, serif'; ctx.fillText('2019', 128, 150);
  ctx.fillRect(60, 170, 136, 2);
  const t = tex(c, { srgb: true }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function noiseTex(w, scale, lo, hi) {
  const c = fromPixels(w, w, (x, y) => { const v = lo + tnoise(x * scale, y * scale, w * scale, 4) * (hi - lo); return [v, v, v]; });
  return tex(c);
}

export async function makeTextures(renderer, step) {
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const T = {};
  const jobs = [
    ['oak', () => oakFloor(aniso)], ['marble', () => marble(aniso)], ['walnut', () => walnut(aniso)],
    ['oakLight', () => walnut(aniso, [176, 140, 104])], ['boucle', () => boucle(aniso)], ['linen', () => linen(aniso)],
    ['leather', () => leather(aniso)], ['concrete', () => concrete(aniso)], ['plaster', () => plaster(aniso)],
    ['rug', () => rug(aniso)], ['tile', () => zellige(aniso)], ['brushed', () => brushed()], ['books', () => books(aniso)],
    ['art1', () => painting(3, 768, 1024, 'fields')], ['art2', () => painting(8, 768, 1024, 'ink')], ['art3', () => painting(11, 1024, 683, 'photo')],
    ['labelRed', () => label('Barolo', '#efe6d2', '#5a1a1a')], ['labelWhite', () => label('Sancerre', '#f6f3ea', '#334')],
    ['smudge', () => noiseTex(256, 0.03, 140, 255)],
  ];
  for (const [k, fn] of jobs) { T[k] = fn(); await step?.(k); }
  return T;
}
