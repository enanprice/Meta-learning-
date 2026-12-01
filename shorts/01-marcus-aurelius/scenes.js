// Shots. Each shot bakes its static layers once (lazily) and draws a frame for local time lt.
'use strict';
const TL = window.TIMELINE;
const nrm = w => w.toLowerCase().replace(/[^a-z0-9]/g, '');
const lineS = i => TL.lines[i].start, lineE = i => TL.lines[i].end;
function wordT(line, word, k = 0, end = false) { const ws = TL.words.filter(w => w.line === line && nrm(w.w) === word); const w = ws[Math.min(k, ws.length - 1)]; return w ? (end ? w.e : w.s) : lineS(line); }

// camera: layer at parallax f, camera centre (cx,cy) in world px, zoom z
function cam(ctx, f, c) { const zf = 1 + (c.z - 1) * f; const px = lerp(W / 2, c.x, f), py = lerp(H / 2, c.y, f); ctx.setTransform(zf, 0, 0, zf, W / 2 - px * zf, H / 2 - py * zf); }
function lay(ctx, img, f, c, x = 0, y = 0) { cam(ctx, f, c); ctx.drawImage(img, x, y); }
const once = fn => { let v; return () => v || (v = fn()); };

// ---------- shared painted pieces ----------
const GREEK = {
  m51: 'Ὄρθρου, ὅταν δυσόκνως ἐξεγείρῃ, πρόχειρον ἔστω· ὅτι ἐπὶ ἀνθρώπου ἔργον ἐγείρομαι.',
  m21: 'Ἕωθεν προλέγειν ἑαυτῷ· συντεύξομαι περιέργῳ, ἀχαρίστῳ, ὑβριστῇ, δολερῷ, βασκάνῳ, ἀκοινωνήτῳ.',
  m630: 'Ὅρα μὴ ἀποκαισαρωθῇς, μὴ βαφῇς.',
  m1016: 'Μηκέτι ὅλως περὶ τοῦ οἷόν τινα εἶναι τὸν ἀγαθὸν ἄνδρα διαλέγεσθαι, ἀλλὰ εἶναι τοιοῦτον.',
  title: 'ΜΑΡΚΟΥ ΑΝΤΩΝΙΝΟΥ ΑΥΤΟΚΡΑΤΟΡΟΣ',
  title2: 'ΤΩΝ ΕΙΣ ΕΑΥΤΟΝ',
};
function parchmentBase(w, h, seed, col = [196, 172, 130]) {
  return bake(w, h, (g) => {
    g.fillStyle = rgba(col, 1); g.fillRect(0, 0, w, h);
    const r = rng(seed);
    for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h, rr = 20 + r() * 160; g.globalAlpha = .06 + r() * .08; g.drawImage(sprite(r() < .5 ? [120, 90, 50] : [235, 215, 175]), x - rr, y - rr, rr * 2, rr * 2); }
    g.globalAlpha = 1;
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(90,60,30,${r() * .2})`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } // fibres
    const ed = g.createLinearGradient(0, 0, w, 0); ed.addColorStop(0, 'rgba(70,45,20,.35)'); ed.addColorStop(.06, 'rgba(70,45,20,0)'); ed.addColorStop(.94, 'rgba(70,45,20,0)'); ed.addColorStop(1, 'rgba(70,45,20,.35)'); g.fillStyle = ed; g.fillRect(0, 0, w, h);
  }, { n: w * h / 140, len: [4, 14], width: [1, 3], alpha: .35, jitter: 10, seed });
}
// Greek text written line by line; progress p in "characters revealed". Returns pen-tip position.
function writtenText(g, lines, x, y, lh, size, p, o = {}) {
  const { col = [38, 22, 12], wet = [95, 40, 18], font = 'GFS Didot' } = o;
  g.save(); g.font = `${size}px "${font}"`; g.textBaseline = 'alphabetic';
  let left = p, tip = null;
  lines.forEach((ln, i) => {
    if (left <= 0) return; const chars = [...ln], n = chars.length, show = Math.min(n, left); left -= n;
    const full = g.measureText(ln).width, part = g.measureText(chars.slice(0, Math.floor(show)).join('')).width + (show % 1) * size * .5;
    const yy = y + i * lh;
    g.save(); g.beginPath(); g.rect(x - 10, yy - size * 1.3, part + 10, size * 1.9); g.clip();
    // ink is glossier and redder for the last ~70 px behind the pen while it is still wet
    const gr = g.createLinearGradient(x + part - 70, 0, x + part, 0); gr.addColorStop(0, rgba(col, .92)); gr.addColorStop(1, rgba(wet, show < n ? .95 : .92));
    g.fillStyle = gr; g.fillText(ln, x, yy);
    g.restore();
    if (show < n) tip = { x: x + part, y: yy - size * .15 };
  });
  g.restore(); return tip;
}
function hand(ctx, x, y, s, ang, light) { // reed pen with the hand soft and out of focus behind it
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s);
  ctx.save(); ctx.filter = 'blur(14px)';
  ctx.fillStyle = 'rgba(40,24,16,.7)'; ctx.beginPath(); ctx.ellipse(130, -560, 110, 64, -1.2, 0, TAU); ctx.fill(); // fingers
  ctx.fillStyle = 'rgba(25,16,10,.8)'; ctx.beginPath(); ctx.ellipse(240, -700, 200, 120, -1.0, 0, TAU); ctx.fill(); // hand and sleeve
  ctx.fillStyle = 'rgba(255,170,100,.25)'; ctx.beginPath(); ctx.ellipse(100, -590, 60, 26, -1.2, 0, TAU); ctx.fill(); // lamplight on a knuckle
  ctx.restore();
  // shadow of the pen on the page
  ctx.strokeStyle = 'rgba(30,15,5,.25)'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-6, 6); ctx.lineTo(70, -690); ctx.stroke();
  // the reed
  ctx.strokeStyle = '#3a2614'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(140, -700); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,205,140,.55)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(5, -18); ctx.lineTo(144, -700); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2; for (const k of [.32, .58]) { ctx.beginPath(); ctx.moveTo(140 * k - 5, -700 * k); ctx.lineTo(140 * k + 5, -700 * k + 2); ctx.stroke(); } // nodes of the reed
  ctx.fillStyle = '#120a05'; ctx.beginPath(); ctx.moveTo(-1, 3); ctx.lineTo(8, -26); ctx.lineTo(-4, -24); ctx.closePath(); ctx.fill(); // inked nib
  ctx.restore();
  if (light) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 90 * s, light, .12); ctx.restore(); }
}

// ---------- A1: the frozen Danube at blue hour ----------
const A_layers = once(() => {
  const L = {};
  L.sky = bake(1300, 1000, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#08111f'); gr.addColorStop(.35, '#16263d'); gr.addColorStop(.62, '#3d5772'); gr.addColorStop(.8, '#8193a3'); gr.addColorStop(.9, '#b8a7a4'); gr.addColorStop(1, '#c9aa9c');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(11); for (let i = 0; i < 380; i++) { const y = Math.pow(r(), 1.8) * h * .55; g.fillStyle = `rgba(230,235,255,${(1 - y / (h * .55)) * (.2 + r() * .6)})`; const s = r() < .05 ? 2.4 : 1.2; g.fillRect(r() * w, y, s, s); }
    // long stratus bands catching the last light from below
    for (let i = 0; i < 26; i++) { const y = 560 + r() * 300, x = r() * w, ww = 160 + r() * 380, hh = 8 + r() * 18; g.globalAlpha = .18 + r() * .2; g.drawImage(sprite(r() < .5 ? [214, 170, 160] : [120, 140, 170]), x - ww, y - hh, ww * 2, hh * 2); }
    g.globalAlpha = 1;
    // crescent moon with halo
    const mx = 300, my = 300; glow(g, mx, my, 160, [190, 205, 235], .18);
    g.fillStyle = '#e8ecf2'; g.beginPath(); g.arc(mx, my, 24, 0, TAU); g.fill(); g.fillStyle = '#16263d'; g.beginPath(); g.arc(mx + 11, my - 6, 22, 0, TAU); g.fill();
  }, { n: 9000, len: [10, 40], width: [3, 8], angle: 0, angleJit: .2, alpha: .35, jitter: 8, seed: 2 });
  L.far = bake(1300, 400, (g, w, h) => {
    const r = rng(4); const p = ridgePts(-20, w + 20, 170, 60, 3);
    fillRidge(g, p, h, '#33445a');
    for (let x = 0; x < w; x += 3 + r() * 5) { const y = p[Math.min(p.length - 1, Math.round((x + 20) / 6))][1]; conifer(g, x, y + 4, 10 + r() * 16, '#2c3c51', r); }
    const hz = g.createLinearGradient(0, 120, 0, h); hz.addColorStop(0, 'rgba(150,165,185,0)'); hz.addColorStop(1, 'rgba(150,165,185,.45)'); g.fillStyle = hz; g.globalCompositeOperation = 'source-atop'; g.fillRect(0, 0, w, h);
  }, { n: 5000, len: [4, 14], width: [2, 4], angle: -1.4, angleJit: .5, alpha: .4, seed: 5 });
  L.mid = bake(1300, 400, (g, w, h) => {
    const r = rng(8); const p = ridgePts(-20, w + 20, 230, 35, 6);
    fillRidge(g, p, h, '#1b2433');
    for (let x = -10; x < w; x += 4 + r() * 7) { const y = p[Math.min(p.length - 1, Math.round((x + 20) / 6))][1]; conifer(g, x, y + 6, 22 + r() * 34, r() < .5 ? '#182030' : '#1e2838', r); }
    g.fillStyle = 'rgba(200,210,225,.18)'; for (let i = 0; i < 300; i++) g.fillRect(r() * w, 250 + r() * 150, 2 + r() * 6, 1.5); // snow on the far bank
  }, { n: 4000, len: [4, 12], width: [2, 4], angle: -1.5, angleJit: .6, alpha: .4, seed: 9 });
  L.ice = bake(1300, 420, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8b9aab'); gr.addColorStop(.5, '#647589'); gr.addColorStop(1, '#4b5a6c'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(21);
    for (let i = 0; i < 160; i++) { const x = r() * w, y = Math.pow(r(), .8) * h, ww = 30 + r() * 220 * (y / h + .3), hh = ww * .06; g.globalAlpha = .25 + r() * .35; g.drawImage(sprite([215, 225, 236]), x - ww, y - hh, ww * 2, hh * 2); }
    g.globalAlpha = 1;
    // open lead of black water winding across, reflecting the sky
    g.fillStyle = '#1b2532'; g.beginPath(); g.moveTo(0, 150); for (let x = 0; x <= w; x += 20) g.lineTo(x, 150 + Math.sin(x / 260) * 40 + fbm(x / 90, 4) * 10); for (let x = w; x >= 0; x -= 20) g.lineTo(x, 166 + Math.sin(x / 260) * 40 + fbm(x / 70, 7) * 12 + (x / w) * 8); g.fill();
    // cracks
    g.strokeStyle = 'rgba(30,40,55,.45)'; g.lineWidth = 1.2;
    for (let i = 0; i < 70; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - .3) * 60; y += (r() - .5) * 10; g.lineTo(x, y); } g.stroke(); }
    // pressure ridges of broken ice
    for (let i = 0; i < 40; i++) { const x = r() * w, y = 220 + r() * 190, s = 6 + r() * 14; g.fillStyle = '#c9d4df'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * .6, y - s); g.lineTo(x + s * 1.4, y); g.fill(); g.fillStyle = 'rgba(40,55,75,.6)'; g.beginPath(); g.moveTo(x + s * .6, y - s); g.lineTo(x + s * 1.4, y); g.lineTo(x + s * .8, y); g.fill(); }
  }, { n: 9000, len: [10, 40], width: [2, 6], angle: 0, angleJit: .15, alpha: .4, seed: 12 });
  // the camp on the south bank: palisade, towers, rows of tents
  L.camp = bake(1300, 560, (g, w, h) => {
    const r = rng(31);
    const bank = g.createLinearGradient(0, 40, 0, h); bank.addColorStop(0, '#7c8a9b'); bank.addColorStop(1, '#5a6879');
    g.fillStyle = bank; g.beginPath(); g.moveTo(0, 70); for (let x = 0; x <= w; x += 20) g.lineTo(x, 60 + fbm(x / 200, 2) * 14); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    // palisade of sharpened stakes
    for (let x = 0; x < w; x += 5) { const y = 62 + fbm(x / 200, 2) * 14, hh = 26 + r() * 6; g.fillStyle = r() < .5 ? '#2a241f' : '#332b24'; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - hh); g.lineTo(x + 2.5, y - hh - 5); g.lineTo(x + 5, y - hh); g.lineTo(x + 5, y); g.fill(); g.fillStyle = 'rgba(220,228,238,.6)'; g.fillRect(x, y - hh, 5, 2); }
    for (const tx of [150, 760, 1180]) { // watchtowers
      g.fillStyle = '#231e1a'; g.fillRect(tx, -40, 8, 110); g.fillRect(tx + 50, -40, 8, 110); g.fillRect(tx - 8, -60, 74, 26);
      g.beginPath(); g.moveTo(tx - 14, -60); g.lineTo(tx + 29, -92); g.lineTo(tx + 72, -60); g.fill(); g.fillStyle = 'rgba(230,236,244,.8)'; g.beginPath(); g.moveTo(tx - 14, -61); g.lineTo(tx + 29, -93); g.lineTo(tx + 33, -88); g.lineTo(tx - 6, -60); g.fill();
      g.strokeStyle = '#231e1a'; g.lineWidth = 3; g.beginPath(); g.moveTo(tx, 60); g.lineTo(tx + 58, -30); g.moveTo(tx + 58, 60); g.lineTo(tx, -30); g.stroke();
    }
    // tents in perspective rows, far rows smaller and hazier
    for (let row = 0; row < 7; row++) {
      const y = 120 + row * row * 9 + row * 34, s = .5 + row * .2, haze = 1 - row / 7;
      for (let x = -30 + (row % 2) * 30 * s; x < w; x += 78 * s + r() * 10) {
        if (row >= 4 && x > 520 && x < 760) continue; // gap for the praetorium
        const base = mix([150, 132, 108], [120, 135, 150], haze * .55), shade = mix([92, 78, 64], [85, 98, 115], haze * .5);
        tent(g, x, y, 56 * s, 34 * s, rgba(base, 1), rgba(shade, 1), r, r() < .12 ? 'rgba(255,170,80,.85)' : null);
      }
    }
    // praetorium: the commander's tent, larger, lamplit
    tent(g, 560, 450, 190, 120, '#9a8466', '#5f4f3e', r, 'rgba(255,180,90,.95)');
    g.fillStyle = 'rgba(255,190,110,.5)'; g.fillRect(600, 452, 130, 4);
  }, { n: 18000, len: [4, 14], width: [1.5, 4], angle: 0, angleJit: .6, alpha: .45, jitter: 12, seed: 33 });
  L.fore = bake(1300, 620, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#a9b6c4'); gr.addColorStop(1, '#6d7b8c'); g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, 120); for (let x = 0; x <= w; x += 10) g.lineTo(x, 110 + fbm(x / 300, 8) * 50 + x * .05); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    const r = rng(40); for (let i = 0; i < 500; i++) { const x = r() * w, y = 150 + r() * (h - 150); g.fillStyle = `rgba(${r() < .5 ? '60,72,90' : '235,240,248'},${.15 + r() * .25})`; g.beginPath(); g.ellipse(x, y, 8 + r() * 40, 2 + r() * 5, 0, 0, TAU); g.fill(); }
  }, { n: 9000, len: [8, 30], width: [2, 6], angle: 0, angleJit: .3, alpha: .4, seed: 41 });
  L.branch = bake(700, 700, (g) => { const r = rng(55); bareTree(g, 720, -20, 240, -2.1, 6, '#0d1118', r, 18); bareTree(g, 720, 120, 180, -1.8, 5, '#0d1118', r, 12); }, null);
  L.reeds = []; const r = rng(77); for (let i = 0; i < 70; i++) L.reeds.push({ x: r() * 1300 - 100, y: 1620 + r() * 300, h: 60 + r() * 150, n: 3 + (r() * 5 | 0), ph: r() * 10, c: r() });
  return L;
});
const A_FIRES = [[220, 1250, 9], [470, 1300, 12], [905, 1270, 10], [1080, 1330, 13], [330, 1390, 16], [800, 1420, 18]];
function drawReeds(ctx, t, reeds, col, wind = 1) {
  ctx.lineCap = 'round';
  for (const rd of reeds) for (let k = 0; k < rd.n; k++) {
    const sway = (Math.sin(t * 1.4 + rd.ph + k) * .06 + fbm(t * .5 + rd.ph, k) * .08) * wind, a = -.25 + k * .5 / rd.n + sway;
    const h = rd.h * (.6 + .4 * ((k * 7 + 3) % 5) / 5), ex = rd.x + k * 4 + Math.sin(a) * h, ey = rd.y - Math.cos(a) * h;
    ctx.strokeStyle = col; ctx.lineWidth = 2.5 - k * .2; ctx.beginPath(); ctx.moveTo(rd.x + k * 4, rd.y); ctx.quadraticCurveTo(rd.x + k * 4 + Math.sin(a) * h * .3, rd.y - h * .55, ex, ey); ctx.stroke();
    if (rd.c > .6 && k === 0) { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(ex, ey - 10, 4, 14, a, 0, TAU); ctx.fill(); }
  }
}
const SHOT_A1 = {
  name: 'A1 Danube wide', draw(ctx, lt, D) {
    const L = A_layers(); const u = lt / D;
    const c = { x: 540 + u * 40, y: 1020 - u * 20, z: 1.0 + easeInOut(u) * .1 };
    lay(ctx, L.sky, .05, c, -110, -20);
    // mist drifting over the far bank
    lay(ctx, L.far, .15, c, -110, 640);
    lay(ctx, L.mid, .25, c, -110, 630);
    lay(ctx, L.ice, .35, c, -110, 860);
    cam(ctx, .35, c); smoke(ctx, -200, 1000, lt + 40, { n: 18, life: 30, rise: 0, wind: 60, r0: 60, r1: 200, col: [180, 190, 205], a: .12, seed: 4 });
    lay(ctx, L.camp, .5, c, -110, 1060);
    cam(ctx, .5, c);
    for (const [x, y, s] of A_FIRES) { fire(ctx, x, y, s, lt + x, x); smoke(ctx, x, y - s, lt + x * .1, { n: 10, life: 7, rise: 26, wind: 9, r0: 4, r1: 30, col: [150, 155, 168], a: .14, seed: x }); }
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, 655, 1480, 160, [255, 160, 70], .22 + .03 * vnoise(lt * 5)); ctx.globalCompositeOperation = 'source-over';
    // open water reflecting the fires
    lay(ctx, L.fore, .9, c, -110, 1420);
    cam(ctx, .9, c); drawReeds(ctx, lt, L.reeds, 'rgba(25,28,35,.85)');
    snowfall(ctx, lt, { n: 320, seed: 3, wind: 20, fall: 70, cx: c.x - 540, cy: c.y - 960 });
    cam(ctx, 1.1, c); ctx.drawImage(L.branch, 520, -60);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const a = clamp((lt - .4) / .8) * clamp((D - lt) / .5);
    label(ctx, 'THE DANUBE FRONTIER', W / 2, 250, { size: 34, a });
    label(ctx, 'AD 172', W / 2, 300, { size: 26, a: a * .8, track: .4 });
    return { grade: { tint: [40, 70, 120], tintA: .25, vig: .6 } };
  }
};

// ---------- A2: inside the camp, sentries at a fire, the praetorium glowing ----------
const A2_layers = once(() => {
  const L = {};
  L.bg = bake(1300, 1200, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0f1a2b'); gr.addColorStop(.45, '#2b405a'); gr.addColorStop(.7, '#5d7189'); gr.addColorStop(1, '#7f8ea0'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(5); for (let i = 0; i < 150; i++) { g.fillStyle = `rgba(230,235,255,${r() * .5})`; g.fillRect(r() * w, r() * h * .4, 1.3, 1.3); }
    const p = ridgePts(-20, w + 20, 860, 30, 12); fillRidge(g, p, h, '#1a2130');
    for (let x = 0; x < w; x += 5 + r() * 8) conifer(g, x, p[Math.min(p.length - 1, Math.round((x + 20) / 6))][1] + 6, 30 + r() * 50, '#151b27', r);
    g.fillStyle = '#6c7d90'; g.fillRect(0, 960, w, 240); // ice band
    for (let i = 0; i < 60; i++) { g.globalAlpha = .3; g.drawImage(sprite([200, 212, 226]), r() * w - 100, 960 + r() * 200, 200, 14); } g.globalAlpha = 1;
  }, { n: 14000, len: [8, 30], width: [2, 7], angle: 0, angleJit: .25, alpha: .35, seed: 6 });
  L.tents = bake(1500, 900, (g, w, h) => {
    const r = rng(9);
    const gr = g.createLinearGradient(0, 300, 0, h); gr.addColorStop(0, '#8795a6'); gr.addColorStop(1, '#5e6b7b'); g.fillStyle = gr; g.fillRect(0, 330, w, h);
    for (let row = 0; row < 3; row++) {
      const y = 360 + row * 120, s = 1.4 + row * .9;
      for (let x = -40 + row * 60; x < w; x += 110 * s + r() * 30) { if (row === 2 && x > 380 && x < 1020) continue; tent(g, x, y, 80 * s, 50 * s, rgba(mix([152, 134, 110], [120, 135, 150], .4 - row * .1), 1), rgba(mix([90, 76, 62], [80, 92, 110], .4 - row * .1), 1), r, r() < .2 ? 'rgba(255,170,80,.8)' : null); }
    }
    tent(g, 520, 720, 440, 300, '#9b8566', '#5d4d3c', r, 'rgba(255,186,100,.95)'); // praetorium
    g.fillStyle = 'rgba(30,24,20,.6)'; for (let i = 0; i < 8; i++) g.fillRect(470 + i * 70, 720, 6, 14);
  }, { n: 22000, len: [5, 18], width: [2, 5], angle: 0, angleJit: .7, alpha: .45, seed: 10 });
  L.ground = bake(1500, 700, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7a8797'); gr.addColorStop(1, '#4c5765'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(12); for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h; g.fillStyle = r() < .5 ? `rgba(45,50,60,${r() * .3})` : `rgba(225,232,240,${r() * .3})`; g.beginPath(); g.ellipse(x, y, 4 + r() * 18, 1.5 + r() * 4, 0, 0, TAU); g.fill(); }
    // trampled path and cart ruts
    g.strokeStyle = 'rgba(40,40,45,.35)'; g.lineWidth = 9; for (const o of [0, 60]) { g.beginPath(); g.moveTo(-10, 200 + o); g.bezierCurveTo(400, 160 + o, 900, 300 + o, w + 10, 260 + o); g.stroke(); }
    // shield and pila rack in the foreground
    for (let i = 0; i < 5; i++) { const x = 1050 + i * 70; g.fillStyle = '#3d1a17'; g.beginPath(); g.ellipse(x, 480, 34, 70, .08, 0, TAU); g.fill(); g.strokeStyle = '#8a6a3a'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#8a6a3a'; g.beginPath(); g.arc(x, 480, 10, 0, TAU); g.fill(); }
    g.strokeStyle = '#1d1713'; g.lineWidth = 6; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(1030 + i * 50, 560); g.lineTo(1080 + i * 50, 250); g.stroke(); }
  }, { n: 14000, len: [6, 20], width: [2, 5], angle: 0, angleJit: .4, alpha: .45, seed: 13 });
  return L;
});
const SHOT_A2 = {
  name: 'A2 camp', draw(ctx, lt, D) {
    const L = A2_layers(); const u = lt / D;
    const c = { x: 600 + u * 30, y: 1000, z: 1.0 + easeInOut(u) * .12 };
    lay(ctx, L.bg, .1, c, -110, -40);
    lay(ctx, L.tents, .4, c, -210, 420);
    cam(ctx, .4, c);
    standard(ctx, 1010, 1150, 360, '#5d1f45', lt, rng(3), 1.4);
    glow(ctx, 740, 1110, 260, [255, 170, 80], .18 + .03 * vnoise(lt * 4));
    lay(ctx, L.ground, .7, c, -210, 1320);
    cam(ctx, .7, c);
    // sentry fire with two soldiers
    const fx = 260, fy = 1520;
    ctx.fillStyle = '#20160f'; ctx.beginPath(); ctx.ellipse(fx, fy + 6, 60, 12, 0, 0, TAU); ctx.fill();
    const rim = { dir: [1, -.2], col: [255, 150, 70], a: 1, w: 3, amb: [10, 15, 30], ambA: .3, shade: .6 };
    soldier(ctx, fx - 170, fy + 20, 1.15, 1, lt, { pose: 'sit', col: '#17181c', rim, seed: 2 });
    soldier(ctx, fx + 140, fy + 10, 1.25, -1, lt, { spear: true, col: '#17181c', rim: { ...rim, dir: [-1, -.2] }, seed: 5 });
    fire(ctx, fx, fy, 34, lt, 3);
    smoke(ctx, fx, fy - 40, lt, { n: 14, life: 6, rise: 60, wind: 14, r0: 8, r1: 70, col: [130, 135, 150], a: .18, seed: 2 });
    soldier(ctx, 860, 1360, .8, -1, lt, { spear: true, col: '#1b1c21', seed: 8, rim: { dir: [-.4, -1], col: [255, 180, 110], a: .6, w: 2 } });
    snowfall(ctx, lt, { n: 360, seed: 9, wind: 26, fall: 80, cx: c.x - 540, cy: c.y - 960, near: 1.2 });
    return { grade: { tint: [40, 70, 120], tintA: .22, vig: .62 } };
  }
};

// ---------- tent interior (shared by the night, lamplight and dawn shots) ----------
const TENT = once(() => {
  const L = {};
  L.wall = bake(1300, 2140, (g, w, h) => {
    const apx = 650, apy = 140, fy = 1580;
    g.fillStyle = '#3a2d22'; g.fillRect(0, 0, w, h);
    // roof planes
    g.fillStyle = '#33271e'; g.beginPath(); g.moveTo(apx, apy); g.lineTo(-10, -10); g.lineTo(-10, 1800); g.lineTo(170, fy); g.closePath(); g.fill();
    g.fillStyle = '#2e231b'; g.beginPath(); g.moveTo(apx, apy); g.lineTo(w + 10, -10); g.lineTo(w + 10, 1800); g.lineTo(1130, fy); g.closePath(); g.fill();
    // back wall
    const bw = g.createLinearGradient(0, apy, 0, fy); bw.addColorStop(0, '#4a3a2c'); bw.addColorStop(1, '#5a4634'); g.fillStyle = bw;
    g.beginPath(); g.moveTo(apx, apy); g.lineTo(1130, fy); g.lineTo(170, fy); g.closePath(); g.fill();
    // stitched leather panels: seams on the back wall and converging seams on the roof
    g.strokeStyle = 'rgba(20,12,8,.5)'; g.lineWidth = 3;
    for (let i = 1; i < 9; i++) { const y = apy + (fy - apy) * i / 9, hw = (y - apy) / (fy - apy) * 480; g.beginPath(); g.moveTo(apx - hw, y); g.lineTo(apx + hw, y); g.stroke(); }
    for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(apx, apy); g.lineTo(apx + i * 120, fy); g.stroke(); }
    for (let i = 0; i < 10; i++) { const t = i / 10; g.beginPath(); g.moveTo(apx - 40 * t, apy); g.lineTo(-10, lerp(-10, 1900, t)); g.stroke(); g.beginPath(); g.moveTo(apx + 40 * t, apy); g.lineTo(w + 10, lerp(-10, 1900, t)); g.stroke(); }
    g.strokeStyle = 'rgba(200,170,120,.12)'; g.lineWidth = 1.5; g.setLineDash([6, 8]);
    for (let i = 1; i < 9; i++) { const y = apy + (fy - apy) * i / 9 + 6, hw = (y - apy) / (fy - apy) * 480; g.beginPath(); g.moveTo(apx - hw, y); g.lineTo(apx + hw, y); g.stroke(); }
    g.setLineDash([]);
    // ridge pole and centre pole
    g.fillStyle = '#21170f'; g.fillRect(apx - 12, apy - 10, 24, fy - apy + 30);
    g.strokeStyle = 'rgba(160,120,80,.25)'; g.lineWidth = 3; g.beginPath(); g.moveTo(apx - 6, apy); g.lineTo(apx - 6, fy); g.stroke();
    // hanging things on the pole: sword in scabbard, a cloak on a peg
    g.fillStyle = '#17100b'; g.fillRect(apx + 14, 700, 10, 10); g.save(); g.translate(apx + 22, 708); g.rotate(.12); g.fillRect(-6, 0, 12, 360); g.fillStyle = '#7a5a2e'; g.fillRect(-14, -6, 28, 8); g.fillRect(-7, 350, 14, 18); g.restore();
    g.fillStyle = '#3c1830'; g.beginPath(); g.moveTo(apx - 16, 640); g.bezierCurveTo(apx - 90, 700, apx - 120, 1000, apx - 80, 1160); g.lineTo(apx - 20, 1170); g.bezierCurveTo(apx - 30, 1000, apx - 20, 760, apx - 10, 650); g.fill();
    // floor: packed earth, straw, rug
    const fl = g.createLinearGradient(0, fy, 0, h); fl.addColorStop(0, '#2c2219'); fl.addColorStop(1, '#3b2e22'); g.fillStyle = fl; g.fillRect(0, fy, w, h - fy);
    const r = rng(3); g.strokeStyle = 'rgba(170,140,80,.3)'; g.lineWidth = 1.4; for (let i = 0; i < 700; i++) { const x = r() * w, y = fy + Math.pow(r(), .7) * (h - fy), a = (r() - .5) * 1.2, L2 = 8 + r() * 30; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L2, y + Math.sin(a) * L2 * .3); g.stroke(); }
    g.fillStyle = '#5a2620'; g.beginPath(); g.moveTo(300, fy + 70); g.lineTo(1000, fy + 70); g.lineTo(1180, h - 60); g.lineTo(120, h - 60); g.closePath(); g.fill();
    g.strokeStyle = '#a07a3a'; g.lineWidth = 6; g.beginPath(); g.moveTo(330, fy + 90); g.lineTo(970, fy + 90); g.lineTo(1130, h - 80); g.lineTo(170, h - 80); g.closePath(); g.stroke();
    g.strokeStyle = 'rgba(30,10,8,.5)'; g.lineWidth = 3; for (let i = 0; i < 12; i++) { const t = i / 11; g.beginPath(); g.moveTo(lerp(360, 940, t), fy + 110); g.lineTo(lerp(210, 1090, t), h - 100); g.stroke(); }
  }, { n: 52000, len: [6, 22], width: [2, 6], angle: Math.PI / 2, angleJit: 1.2, alpha: .45, jitter: 12, seed: 4 });
  L.armor = bake(320, 760, (g) => { // lorica squamata on a stand, helmet on top
    g.fillStyle = '#1e150e'; g.fillRect(150, 160, 18, 600); g.fillRect(70, 730, 180, 18);
    g.fillStyle = '#3a3a3a'; g.beginPath(); g.moveTo(60, 230); g.lineTo(260, 230); g.lineTo(240, 560); g.lineTo(80, 560); g.closePath(); g.fill();
    for (let row = 0; row < 26; row++) for (let i = 0; i < 16; i++) { const x = 66 + i * 12.5 + (row % 2) * 6, y = 236 + row * 12.5; if (x > 254 - row * .6 || x < 66 + row * .6) continue; g.fillStyle = row % 3 ? '#6b6252' : '#7d715c'; g.beginPath(); g.arc(x, y, 6.5, 0, Math.PI); g.fill(); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1; g.stroke(); }
    g.fillStyle = '#4a3a28'; for (let i = 0; i < 9; i++) g.fillRect(80 + i * 18, 560, 12, 70); // pteruges
    g.fillStyle = '#56534d'; g.beginPath(); g.arc(160, 160, 62, Math.PI, 0); g.lineTo(230, 190); g.lineTo(90, 190); g.closePath(); g.fill(); // helmet
    g.fillStyle = '#5e1c1c'; g.beginPath(); g.ellipse(160, 88, 70, 22, 0, Math.PI, 0); g.fill(); // crest
    g.fillStyle = '#3c3a36'; g.fillRect(84, 180, 152, 14);
  }, { n: 2500, len: [3, 9], width: [1, 3], alpha: .4, seed: 7 });
  L.cot = bake(980, 260, (g) => { // camp bed: wooden frame, legs, straw mattress
    g.fillStyle = '#2a1c12'; g.fillRect(20, 60, 940, 40); for (const x of [40, 470, 910]) g.fillRect(x, 90, 26, 170);
    g.strokeStyle = '#1a110a'; g.lineWidth = 6; g.beginPath(); g.moveTo(66, 250); g.lineTo(470, 110); g.moveTo(910, 250); g.lineTo(496, 110); g.stroke();
    g.fillStyle = '#6a5a44'; g.beginPath(); g.moveTo(30, 66); g.bezierCurveTo(30, 20, 60, 10, 120, 12); g.lineTo(880, 14); g.bezierCurveTo(950, 16, 955, 40, 950, 66); g.closePath(); g.fill();
    g.fillStyle = '#8a7a60'; g.beginPath(); g.ellipse(160, 14, 110, 30, -.05, 0, TAU); g.fill(); // pillow
  }, { n: 4000, len: [4, 14], width: [1.5, 4], alpha: .45, seed: 8 });
  L.table = bake(520, 420, (g) => { // folding table with scrolls, tablets, inkpot, oil lamp (unlit)
    g.fillStyle = '#2b1d12'; g.fillRect(10, 120, 500, 26); g.strokeStyle = '#21150d'; g.lineWidth = 12; g.beginPath(); g.moveTo(60, 146); g.lineTo(440, 410); g.moveTo(440, 146); g.lineTo(60, 410); g.stroke();
    g.fillStyle = '#c5ad84'; g.fillRect(150, 108, 210, 14); // sheet
    g.fillStyle = '#b89c70'; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(40 + i * 34, 100 - i * 4, 18, 18, 0, 0, TAU); g.fill(); g.fillRect(40 + i * 34, 82 - i * 4, 0, 0); }
    g.fillStyle = '#d8c39a'; g.fillRect(36, 84, 90, 30);
    g.fillStyle = '#3d2a18'; g.fillRect(390, 92, 80, 26); g.fillStyle = '#8a6a30'; g.fillRect(396, 96, 68, 18); // wax tablet
    g.fillStyle = '#1b1410'; g.beginPath(); g.arc(380, 112, 12, 0, TAU); g.fill(); // inkpot
  }, { n: 1800, len: [3, 9], width: [1, 3], alpha: .4, seed: 9 });
  return L;
});
function lamp(ctx, x, y, s, t, on = 1) { // clay oil lamp with flame
  ctx.fillStyle = '#5a3a22'; ctx.beginPath(); ctx.ellipse(x, y, 34 * s, 13 * s, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(x + 20 * s, y - 6 * s); ctx.lineTo(x + 52 * s, y - 4 * s); ctx.lineTo(x + 50 * s, y + 6 * s); ctx.lineTo(x + 18 * s, y + 8 * s); ctx.fill();
  if (!on) return;
  const fl = vnoise(t * 8, 2) * .5 + vnoise(t * 19, 5) * .25, fx = x + 50 * s + fl * 3 * s, fh = (30 + fl * 8) * s;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  glow(ctx, fx, y - 14 * s, 520 * s, [255, 150, 60], .32 * on * (1 + fl * .12));
  glow(ctx, fx, y - 14 * s, 120 * s, [255, 200, 120], .45 * on);
  const g = ctx.createLinearGradient(fx, y - 4 * s, fx, y - 4 * s - fh); g.addColorStop(0, 'rgba(255,240,200,.95)'); g.addColorStop(.6, 'rgba(255,170,60,.8)'); g.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(fx - 6 * s, y - 4 * s); ctx.quadraticCurveTo(fx - 8 * s, y - fh * .6, fx + fl * 4 * s, y - 4 * s - fh); ctx.quadraticCurveTo(fx + 8 * s, y - fh * .6, fx + 6 * s, y - 4 * s); ctx.fill();
  ctx.restore();
  return { x: fx, y: y - 14 * s, fl };
}
function brazier(ctx, x, y, s, t, heat) {
  ctx.strokeStyle = '#120c08'; ctx.lineWidth = 7 * s; ctx.beginPath(); ctx.moveTo(x - 50 * s, y + 140 * s); ctx.lineTo(x, y); ctx.lineTo(x + 50 * s, y + 140 * s); ctx.moveTo(x, y); ctx.lineTo(x, y + 140 * s); ctx.stroke();
  ctx.fillStyle = '#1a120c'; ctx.beginPath(); ctx.ellipse(x, y, 78 * s, 22 * s, 0, 0, Math.PI); ctx.fill();
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 18; i++) { const a = hash(i) * TAU, rr = hash(i + 4) * 60 * s; const b = .5 + .5 * vnoise(t * 2 + i, i); ctx.fillStyle = `rgba(255,${90 + b * 80 | 0},30,${heat * b * .8})`; ctx.beginPath(); ctx.arc(x + Math.cos(a) * rr, y - 4 * s + Math.sin(a) * rr * .2, (4 + hash(i + 9) * 6) * s, 0, TAU); ctx.fill(); }
  glow(ctx, x, y - 10 * s, 300 * s, [255, 110, 40], .2 * heat * (1 + .1 * vnoise(t * 3)));
  ctx.restore();
}
function shaft(ctx, pts, col, a) { // light beam polygon, brightest at its source edge
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  const g = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[2][0], pts[2][1]); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.filter = 'blur(10px)'; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); ctx.restore();
}
// Blanket over a lying body (u=0) or pushed into a heap on the cot (u=1).
function blanket(ctx, ox, oy, s, u, t) {
  const cover = [[-150, -178], [-90, -186], [-20, -176], [40, -170], [110, -160], [170, -156], [205, -150], [212, -128], [215, -100]];
  const heap = [[-140, -150], [-120, -170], [-80, -186], [-40, -180], [-10, -168], [20, -150], [40, -138], [60, -128], [70, -110]];
  const k = smoother(u), pts = cover.map((p, i) => [lerp(p[0], heap[i][0], k), lerp(p[1], heap[i][1], k) + Math.sin(t * 1.3 + i) * (1 - k) * 1.2]);
  ctx.save(); ctx.translate(ox, oy); ctx.scale(s, s);
  ctx.fillStyle = '#4b3a2c'; ctx.beginPath(); ctx.moveTo(-170, -120);
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)]; ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
  ctx.lineTo(pts[pts.length - 1][0], -92); ctx.lineTo(-170, -92); ctx.closePath(); ctx.fill();
  // fur pelt on top
  ctx.fillStyle = '#6a5440'; ctx.beginPath(); ctx.moveTo(pts[1][0], pts[1][1] - 2); for (let i = 1; i < 7; i++) { const p = pts[i]; ctx.lineTo(p[0], p[1] - 3); } for (let i = 6; i >= 1; i--) { const p = pts[i]; ctx.lineTo(p[0] + 4, p[1] + 34 - i * 2); } ctx.fill();
  ctx.strokeStyle = 'rgba(200,170,130,.25)'; ctx.lineWidth = 1.2; for (let i = 0; i < 60; i++) { const j = 1 + (i % 6), p = pts[j], q = pts[j + 1]; const f = hash(i); const x = lerp(p[0], q[0], f), y = lerp(p[1], q[1], f); ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.lineTo(x + 3, y - 4); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 3; for (let i = 2; i < 8; i += 2) { const p = pts[i]; ctx.beginPath(); ctx.moveTo(p[0], p[1] + 6); ctx.quadraticCurveTo(p[0] + 10, (p[1] - 92) / 2, p[0] - 4, -94); ctx.stroke(); }
  ctx.restore();
}
function lyingPose(t, k = 0) { // k: 0 lying, 1 sitting on the cot edge, 2 standing
  const br = .5 + .5 * Math.sin(t * 1.25);
  const P0 = { hip: { x: 0, y: -146 }, lean: -Math.PI / 2 + .04, headTilt: .05, feet: [{ x: 176, y: -132, a: -1.3 }, { x: 182, y: -138, a: -1.4 }], arms: [{ sh: Math.PI * .5, el: .3 }, { sh: Math.PI * .52, el: .2 }] };
  const P1 = { hip: { x: 140, y: -150 }, lean: .38, headTilt: .42, sitting: 1, feet: [{ x: 222, y: -10, a: 0 }, { x: 236, y: -10, a: 0 }], arms: [{ ik: { x: 214, y: -152 } }, { ik: { x: 226, y: -150 } }] };
  const P2 = { hip: { x: 214, y: -186 }, lean: .04, headTilt: -.05, feet: [{ x: 204, y: -10, a: 0 }, { x: 232, y: -10, a: 0 }], arms: [{ sh: -.04, el: .15 }, { sh: .06, el: .2 }] };
  const A = k < 1 ? P0 : P1, B = k < 1 ? P1 : P2, u = k < 1 ? k : k - 1;
  const e = easeInOut(u);
  const ip = (a, b) => ({ x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e) });
  // feet swing down in an arc rather than cutting through the mattress
  const feet = A.feet.map((f, i) => { const g = B.feet[i]; const p = ip(f, g); if (k < 1) { p.x += Math.sin(Math.PI * e) * 40; p.y -= Math.sin(Math.PI * e) * 30 * (1 - e); } return { ...p, a: lerp(f.a, g.a, e) }; });
  const arm = (a, b, i) => {
    if (a.ik || b.ik) { const ha = a.ik || armHand(A, a, i), hb = b.ik || armHand(B, b, i); return { ik: ip(ha, hb) }; }
    return { sh: lerp(a.sh, b.sh, e), el: lerp(a.el, b.el, e) };
  };
  const hip = ip(A.hip, B.hip); if (k >= 1) hip.y -= Math.sin(Math.PI * e) * 10; // up and over the feet
  return { hip, lean: lerp(A.lean, B.lean, e) + (k >= 1 ? Math.sin(Math.PI * e) * .35 : 0), headTilt: lerp(A.headTilt, B.headTilt, e), sitting: lerp(A.sitting || 0, B.sitting || 0, e), feet, arms: [arm(A.arms[0], B.arms[0], 0), arm(A.arms[1], B.arms[1], 1)], breathe: br };
}
function armHand(P, a, i) { // hand position for an FK arm, used to blend FK -> IK
  const tdir = [Math.sin(P.lean), -Math.cos(P.lean)]; const sj = { x: P.hip.x + tdir[0] * (RIG.torso - 10) + (i ? 2 : -4), y: P.hip.y + tdir[1] * (RIG.torso - 10) };
  const E = { x: sj.x + Math.sin(a.sh) * RIG.upper, y: sj.y + Math.cos(a.sh) * RIG.upper }; return { x: E.x + Math.sin(a.sh + a.el) * RIG.fore, y: E.y + Math.cos(a.sh + a.el) * RIG.fore };
}

// ---------- B: night, awake under the blanket ----------
const SHOT_B = {
  name: 'B tent night', draw(ctx, lt, D) {
    const T = TENT(), u = lt / D;
    const c = { x: 330 + u * 20, y: 1450 - u * 20, z: 1.65 + easeInOut(u) * .25 };
    lay(ctx, T.wall, .6, c, -110, -110);
    cam(ctx, .75, c); ctx.drawImage(T.armor, 40, 880);
    cam(ctx, .85, c); brazier(ctx, 860, 1330, .6, lt, .5);
    cam(ctx, 1, c);
    ctx.drawImage(T.cot, 60, 1490);
    const pose = { ...lyingPose(lt, 0), blink: blinkAt(lt, [1.3, 3.9]), catchLight: .7 };
    pose.headTilt = .05 + Math.sin(lt * .3) * .03;
    const info = figure(ctx, 380, 1680, 1.45, 1, pose, LOOK_MARCUS, { dir: [.8, -.6], col: [190, 215, 255], a: 1, w: 3, amb: [20, 30, 60], ambA: .25, shade: .35 });
    blanket(ctx, 380, 1680, 1.45, 0, lt);
    // the cold: darken everything with moon-blue, then the slit of moonlight from the door
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgb(112,130,178)'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
    cam(ctx, 1, c);
    shaft(ctx, [[1000, 760], [1060, 760], [330, 1620], [-40, 1560]], [150, 180, 230], .42);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(170,200,240,.55)'; ctx.fillRect(1018, 700, 14, 900); glow(ctx, 1025, 1150, 260, [150, 180, 240], .18); ctx.restore();
    snowfall(ctx, lt, { n: 60, seed: 4, wind: -30, fall: 40, area: [700, 700, 340, 900], a: .6, near: .7 });
    cam(ctx, 1, c); breath(ctx, lt, info.mouth.x, info.mouth.y, { period: 3.4, dir: -.3, scale: 1.3, a: .55, col: [200, 215, 240], lift: 2.2, phase: .8 });
    return { grade: { tint: [30, 60, 120], tintA: .3, vig: .7 } };
  }
};
function blinkAt(t, times) { let b = 0; for (const s of times) { const d = t - s; if (d > 0 && d < .2) b = Math.max(b, Math.sin(Math.PI * d / .2)); } return b; }

// ---------- C: walking through the camp at dusk ----------
const C_layers = once(() => {
  const L = {};
  L.sky = bake(1300, 1500, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1d1a30'); gr.addColorStop(.35, '#4a3048'); gr.addColorStop(.6, '#8a4a40'); gr.addColorStop(.78, '#c9763f'); gr.addColorStop(.88, '#e6a55a'); gr.addColorStop(1, '#d8925a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    glow(g, 330, 1250, 420, [255, 200, 120], .55); g.fillStyle = 'rgba(255,225,170,.95)'; g.beginPath(); g.arc(330, 1250, 46, 0, TAU); g.fill();
    const r = rng(14); for (let i = 0; i < 40; i++) { const y = 500 + r() * 800, x = r() * w, ww = 120 + r() * 320, hh = 10 + r() * 26; g.globalAlpha = .25 + r() * .3; g.drawImage(sprite(y > 1000 ? [120, 50, 50] : [60, 35, 60]), x - ww, y - hh, ww * 2, hh * 2); }
    g.globalAlpha = 1;
  }, { n: 12000, len: [10, 50], width: [3, 9], angleJit: .15, alpha: .35, seed: 15 });
  L.hills = bake(1700, 500, (g, w, h) => { const r = rng(16); const p = ridgePts(-20, w + 20, 200, 60, 17); fillRidge(g, p, h, '#3c2836'); for (let x = 0; x < w; x += 4 + r() * 6) conifer(g, x, p[Math.min(p.length - 1, Math.round((x + 20) / 6))][1] + 5, 18 + r() * 28, '#33222f', r); }, { n: 6000, len: [4, 12], width: [2, 4], angle: -1.5, angleJit: .5, alpha: .4, seed: 17 });
  L.mid = bake(2300, 700, (g, w, h) => {
    const r = rng(18);
    const gr = g.createLinearGradient(0, 300, 0, h); gr.addColorStop(0, '#6a5a66'); gr.addColorStop(1, '#4a4254'); g.fillStyle = gr; g.fillRect(0, 320, w, h);
    for (let x = 0; x < w; x += 170 + r() * 90) tent(g, x, 330 + r() * 20, 140 + r() * 30, 90 + r() * 16, '#6e5a52', '#40333a', r, r() < .3 ? 'rgba(255,150,70,.85)' : 'rgba(10,8,10,.6)');
    for (let i = 0; i < 12; i++) { const x = r() * w; g.fillStyle = '#21181e'; g.fillRect(x, 230, 6, 120); } // posts, poles
    // a cart
    g.fillStyle = '#231a1c'; g.fillRect(1500, 300, 160, 40); g.beginPath(); g.arc(1530, 345, 30, 0, TAU); g.arc(1630, 345, 30, 0, TAU); g.fill();
  }, { n: 24000, len: [5, 16], width: [2, 5], angleJit: .7, alpha: .45, seed: 19 });
  L.ground = bake(3200, 520, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7a6466'); gr.addColorStop(.3, '#5c4c55'); gr.addColorStop(1, '#2f2934'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(20);
    for (let i = 0; i < 2600; i++) { const x = r() * w, y = Math.pow(r(), 1.3) * h; g.fillStyle = r() < .45 ? `rgba(30,22,28,${r() * .35})` : `rgba(240,190,160,${r() * .22})`; g.beginPath(); g.ellipse(x, y, 4 + r() * 24 * (1 + y / h), 1 + r() * 4, 0, 0, TAU); g.fill(); }
    g.strokeStyle = 'rgba(25,18,22,.45)'; g.lineWidth = 7; for (const y of [140, 190]) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 40) g.lineTo(x, y + fbm(x / 300, y) * 10); g.stroke(); } // ruts
    g.strokeStyle = 'rgba(255,200,160,.18)'; g.lineWidth = 2; for (const y of [134, 184]) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 40) g.lineTo(x, y + fbm(x / 300, y + 6) * 10); g.stroke(); }
  }, { n: 50000, len: [8, 26], width: [2, 6], angleJit: .3, alpha: .45, seed: 21 });
  return L;
});
const C_CAMPFIRES = [[260, 1350], [980, 1370], [1680, 1355], [2250, 1365]];
const SHOT_C = {
  name: 'C camp walk', draw(ctx, lt, D) {
    const L = C_layers();
    const s = 1.55, groundY = 1600, x0 = 120;
    const gw = gait(lt + 2.4, { T: 1.22, L: 150, x0: 0 });
    const mx = x0 + (gw.hipX - gait(2.4, { T: 1.22, L: 150 }).hipX) * s; // screen-world x of Marcus
    const c = { x: mx + 120, y: 1050, z: 1 };
    lay(ctx, L.sky, .03, c, -110, -60);
    cam(ctx, .08, c);
    // pyres beyond the camp: the plague. Columns of dark smoke leaning in the wind
    for (const [x, k] of [[120, 1], [620, 2], [1100, 3]]) { smoke(ctx, x, 1200, lt + k * 5, { n: 26, life: 16, rise: 55, wind: 16, r0: 20, r1: 150, col: [45, 32, 40], a: .32, seed: k }); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, 1205, 50, [255, 120, 50], .4); ctx.restore(); }
    lay(ctx, L.hills, .12, c, -200, 1000);
    lay(ctx, L.mid, .45, c, -200, 900);
    cam(ctx, .45, c);
    standard(ctx, 700, 1250, 330, '#7a2420', lt, rng(1), 1.6); standard(ctx, 1750, 1250, 300, '#7a2420', lt + 2, rng(2), 1.6);
    for (const [fx, fy] of C_CAMPFIRES) {
      const rim = { dir: [1, -.3], col: [255, 150, 70], a: .95, w: 2.5, amb: [30, 20, 35], ambA: .35, shade: .5 };
      soldier(ctx, fx - 120, fy + 10, .9, 1, lt, { pose: 'sit', col: '#1d171c', rim, seed: fx });
      soldier(ctx, fx + 120, fy + 10, .9, -1, lt, { pose: 'sit', col: '#1d171c', rim: { ...rim, dir: [-1, -.3] }, seed: fx + 3 });
      fire(ctx, fx, fy, 26, lt, fx); smoke(ctx, fx, fy - 30, lt, { n: 10, life: 6, rise: 50, wind: 10, r0: 6, r1: 50, col: [70, 55, 65], a: .2, seed: fx });
    }
    lay(ctx, L.ground, 1, c, -200, 1400);
    cam(ctx, 1, c);
    // footprints behind him in the slush
    const g0 = gait(2.4, { T: 1.22, L: 150 }).hipX;
    for (const p of gw.prints) { const px = x0 + (p.x - g0) * s; ctx.fillStyle = 'rgba(25,18,24,.45)'; ctx.beginPath(); ctx.ellipse(px + 8, groundY + 6, 22, 5, 0, 0, TAU); ctx.fill(); }
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(mx, groundY + 8, 120, 12, 0, 0, TAU); ctx.fill();
    const pose = { ...gw.pose, cloak: { trail: 26 + vnoise(lt * .7) * 8, t: lt, wave: 6, flare: 22 }, blink: blinkAt(lt, [2.2, 5.6]) };
    const info = figure(ctx, mx, groundY, s, 1, pose, LOOK_MARCUS, { dir: [-.85, -.5], col: [255, 170, 100], a: 1, w: 4, amb: [45, 25, 50], ambA: .4, shade: .55 });
    breath(ctx, lt, info.mouth.x, info.mouth.y, { period: 2.6, dir: 1, scale: 1.1, a: .4, col: [240, 200, 180] });
    // foreground fence posts and ropes sweeping past
    cam(ctx, 1.6, c);
    for (let i = 0; i < 8; i++) { const x = 300 + i * 700; ctx.fillStyle = '#120c10'; ctx.fillRect(x, 1100, 46, 900); ctx.strokeStyle = 'rgba(18,12,16,.9)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x + 23, 1180); ctx.quadraticCurveTo(x + 373, 1260, x + 723, 1180); ctx.stroke(); }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    snowfall(ctx, lt, { n: 200, seed: 11, wind: 40, fall: 60, cx: c.x * .6, col: [255, 225, 210], a: .7 });
    return { grade: { tint: [140, 80, 90], tintA: .2, vig: .6 } };
  }
};

// ---------- D1: writing by lamplight, his shadow huge on the tent wall ----------
function writingPose(t) {
  const lineLen = 3.2, p = (t % lineLen) / lineLen, lineN = Math.floor(t / lineLen);
  const lift = p > .9 ? Math.sin(Math.PI * (p - .9) / .1) : 0;
  const hx = 128 + lerp(0, 44, p > .9 ? 1 - (p - .9) / .1 : p / .9) + Math.sin(t * 23) * 1.4, hy = -166 + lineN % 3 * 2 + Math.sin(t * 17) * 1.2 - lift * 8;
  return { hip: { x: 0, y: -100 }, lean: .42 + Math.sin(t * 1.1) * .01, headTilt: .38 + Math.sin(t * .4) * .03, sitting: 1, feet: [{ x: 62, y: -10, a: 0 }, { x: 76, y: -10, a: 0 }], arms: [{ ik: { x: 112, y: -160 } }, { ik: { x: hx, y: hy }, pen: true }], breathe: .5 + .5 * Math.sin(t * 1.2) };
}
const SHOT_D1 = {
  name: 'D1 lamplight', draw(ctx, lt, D) {
    const T = TENT(), u = lt / D;
    const c = { x: 560, y: 1560 + u * 20, z: 1.3 + easeInOut(u) * .12 };
    lay(ctx, T.wall, .7, c, -110, -110);
    const pose = writingPose(lt + 1);
    // his shadow, thrown huge onto the wall by the lamp
    cam(ctx, .7, c);
    const SH = { skin: '#000000', hair: '#000000', beard: '#000000', tunic: '#000000', tunicDark: '#000000', under: '#000000', legs: '#000000', boots: '#000000', belt: '#000000', cloak: '#000000', cloakIn: '#000000', cloakFold: 'rgba(0,0,0,0)', cloakHi: 'rgba(0,0,0,0)', fibula: '#000000' };
    const fl = vnoise(lt * 8, 2) * .5;
    figure(ctx, 210 + fl * 6, 1700, 3.1 + fl * .03, 1, { ...pose, cloak: { hem: -10, trail: 0, t: lt } }, SH, null, { alpha: .55, blur: 10, texture: false });
    cam(ctx, 1, c);
    ctx.drawImage(T.table, 470, 1450);
    const fig = figure(ctx, 360, 1890, 1.7, 1, { ...pose, cloak: { hem: -12, trail: 0, t: lt, flare: 4 }, catchLight: .6 }, LOOK_MARCUS, { dir: [1, -.15], col: [255, 170, 90], a: 1, w: 4, amb: [40, 20, 10], ambA: .2, shade: .6, shadeCol: [10, 5, 3] }, { extra: (g, k) => { g.strokeStyle = '#1b130d'; g.lineWidth = 2.4; const h = k.arms[1].Hn; g.beginPath(); g.moveTo(h.x + 4, h.y + 6); g.lineTo(h.x + 18, h.y - 30); g.stroke(); } });
    // darkness then the lamp
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgb(150,98,62)'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
    cam(ctx, 1, c); lamp(ctx, 760, 1566, 1.2, lt);
    return { grade: { tint: [200, 110, 40], tintA: .22, vig: .72 } };
  }
};
// ---------- D2 / G2b: close on the page, Greek appearing under the pen ----------
const PAGE = once(() => parchmentBase(1400, 1100, 5));
function pageShot(lines, o) {
  return {
    name: o.name, draw(ctx, lt, D) {
      const u = lt / D, P = PAGE();
      const ch = lt * (o.cps || 14) + (o.pre || 0);
      const c = { x: 540 + (o.panX || 0) * u, y: 960 + (o.panY || 0) * easeInOut(u), z: (o.z || 1) + u * .06 };
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0d0805'; ctx.fillRect(0, 0, W, H);
      cam(ctx, 1, c); ctx.save(); ctx.translate(540, 960); ctx.rotate(o.rot || -.06); ctx.translate(-700, -550);
      ctx.drawImage(P, 0, 0);
      const tip = writtenText(ctx, lines, o.tx || 330, o.ty || 420, o.lh || 92, o.size || 58, ch, { maxW: 1200 });
      ctx.restore();
      // lamp light falls off across the page
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const lg = ctx.createRadialGradient(780, 700, 100, 700, 900, 1300); lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(15,6,2,.9)'); ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);
      if (tip) { // pen and hand at the tip, in screen space
        cam(ctx, 1, c); ctx.translate(540, 960); ctx.rotate(o.rot || -.06); ctx.translate(-700, -550);
        hand(ctx, tip.x + Math.sin(lt * 21) * 1.5, tip.y + 4 + Math.sin(lt * 17) * 1.5, 1.0, .05, [255, 180, 100]);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 1000, 260, 700, [255, 150, 60], .2 * (1 + .1 * vnoise(lt * 8, 2))); ctx.restore();
      return { grade: { tint: [200, 120, 50], tintA: .2, vig: .7 } };
    }
  };
}
const SHOT_D2 = pageShot(['Ὄρθρου, ὅταν δυσόκνως', 'ἐξεγείρῃ, πρόχειρον ἔστω·', 'ὅτι ἐπὶ ἀνθρώπου ἔργον', 'ἐγείρομαι.'], { name: 'D2 Greek', cps: 12, pre: 6, panX: 40, panY: 50, z: 1.12 });

// ---------- E: dawn, getting up ----------
const SHOT_E = {
  name: 'E dawn rise', draw(ctx, lt, D, abs) {
    const T = TENT();
    const tStart = abs - lt; // absolute time at shot start
    const sitA = wordT(4, 'dawn'), sitB = wordT(4, 'yourself', 0, true), stA = wordT(4, 'rising') - .1, stB = wordT(4, 'being', 0, true) + .2;
    const t = abs; let k = 0;
    if (t > sitA) k = smoother(inv(sitA, sitB, t)) * .999; if (t > stA) k = 1 + smoother(inv(stA, stB, t));
    const close = t > lineS(4) - .25; // second framing once the quote starts
    const c = close ? { x: 470 + k * 90, y: 1440 - Math.max(0, k - 1) * 170, z: 1.65 } : { x: 370, y: 1420, z: 1.45 + (lt / D) * .06 };
    lay(ctx, T.wall, .6, c, -110, -110);
    cam(ctx, .75, c); ctx.drawImage(T.armor, 40, 880);
    cam(ctx, .85, c); brazier(ctx, 860, 1330, .6, lt, .3);
    cam(ctx, 1, c); ctx.drawImage(T.cot, 60, 1490);
    const pose = { ...lyingPose(lt, k), blink: blinkAt(t, [tStart + 1.0, tStart + 2.6, sitB + .4]), catchLight: .6 };
    if (k === 0) pose.headTilt = .05 + Math.sin(lt * .9) * .08 + smooth(inv(tStart + 2, tStart + 3, t)) * .25; // turns his head toward the light
    const dawn = smooth(inv(tStart, tStart + D, t));
    const info = figure(ctx, 380, 1680, 1.45, 1, pose, LOOK_MARCUS, { dir: [.9, -.4], col: lerp(0, 1, dawn) > .5 ? [255, 210, 170] : [230, 200, 190], a: .85 + dawn * .2, w: 3.5, amb: [30, 35, 60], ambA: .22, shade: .4 });
    blanket(ctx, 380, 1680, 1.45, clamp(k), lt);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = rgba(mix([118, 124, 160], [168, 150, 148], dawn), 1); ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
    cam(ctx, 1, c);
    const op = 14 + dawn * 30;
    shaft(ctx, [[1000, 740], [1000 + op * 4, 740], [420, 1700], [-60, 1600]], mix([200, 190, 210], [255, 205, 160], dawn), .32 + dawn * .2);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(mix([210, 200, 220], [255, 220, 180], dawn), .7); ctx.fillRect(1018, 680, op, 920); glow(ctx, 1025 + op / 2, 1150, 320, [255, 190, 140], .2 + dawn * .15); ctx.restore();
    snowfall(ctx, lt, { n: 30, seed: 6, wind: -20, fall: 30, area: [800, 700, 300, 900], a: .5, near: .7 });
    breath(ctx, t, info.mouth.x, info.mouth.y, { period: 3.0, dir: k > .5 ? 1 : -.2, scale: 1.3, a: .5, col: [225, 215, 225], lift: k > .5 ? 1 : 2, phase: .3 });
    if (close) { const a = clamp((t - lineS(4) + .1) / .6) * clamp((lineE(4) + .5 - t) / .5); label(ctx, 'MEDITATIONS  ·  5.1', W / 2, 1180, { size: 26, a: a * .85, col: [244, 214, 160], track: .3 }); }
    return { grade: { tint: mix([60, 80, 140], [200, 140, 110], dawn), tintA: .25, vig: .66 } };
  }
};

// ---------- F: the ridge above the legions, purple cloak in the wind ----------
const F_layers = once(() => {
  const L = {};
  L.sky = bake(1400, 1200, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5d6673'); gr.addColorStop(.5, '#9aa2aa'); gr.addColorStop(1, '#cfd0cc'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(23); for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h * .8, ww = 150 + r() * 400, hh = 30 + r() * 90; g.globalAlpha = .2 + r() * .25; g.drawImage(sprite(r() < .5 ? [70, 78, 90] : [220, 222, 220]), x - ww, y - hh, ww * 2, hh * 2); }
    g.globalAlpha = 1; glow(g, 1000, 520, 420, [255, 240, 215], .35);
  }, { n: 14000, len: [12, 50], width: [3, 10], angleJit: .3, alpha: .35, seed: 24 });
  L.mtn = bake(1400, 500, (g, w, h) => { const p = ridgePts(-20, w + 20, 200, 120, 25, 5, 1.2); fillRidge(g, p, h, '#8792a0'); const p2 = ridgePts(-20, w + 20, 300, 70, 26); fillRidge(g, p2, h, '#76818f'); g.fillStyle = 'rgba(235,238,242,.7)'; for (const q of p) if (q[1] < 160) g.fillRect(q[0], q[1], 6, 16); }, { n: 8000, len: [6, 22], width: [2, 6], angle: -1, angleJit: 1.2, alpha: .4, seed: 27 });
  L.plain = bake(1400, 800, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#c6c8c8'); gr.addColorStop(1, '#a7acb2'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(28);
    g.strokeStyle = '#6e7d8c'; g.lineWidth = 10; g.beginPath(); g.moveTo(-10, 80); g.bezierCurveTo(400, 40, 700, 160, w + 10, 90); g.stroke(); // the river, far off
    for (let i = 0; i < 60; i++) { const x = r() * w, y = 60 + r() * 200; for (let k = 0; k < 8; k++) conifer(g, x + k * 9, y, 10 + r() * 10, '#59626e', r); }
    // the legion drawn up in blocks; tiny marks in ranks, standards above each cohort
    for (let b = 0; b < 16; b++) {
      const bx = 120 + (b % 8) * 150 + (b >= 8 ? 70 : 0), by = 320 + (b >= 8 ? 150 : 0), sc = by / 400;
      for (let rr = 0; rr < 7; rr++) for (let cc = 0; cc < 14; cc++) { const x = bx + cc * 7.5 * sc + rr * 2, y = by + rr * 6 * sc; g.fillStyle = r() < .2 ? '#5b2020' : '#2a2a30'; g.fillRect(x, y - 8 * sc, 3.5 * sc, 8 * sc); }
      g.strokeStyle = '#222'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(bx + 50 * sc, by - 6); g.lineTo(bx + 50 * sc, by - 40 * sc); g.stroke(); g.fillStyle = '#6a1e2a'; g.fillRect(bx + 44 * sc, by - 40 * sc, 13 * sc, 12 * sc);
    }
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(255,255,255,${r() * .3})`; g.beginPath(); g.ellipse(r() * w, 500 + r() * 300, 10 + r() * 50, 2 + r() * 4, 0, 0, TAU); g.fill(); }
  }, { n: 18000, len: [5, 18], width: [1.5, 4], angleJit: .3, alpha: .35, seed: 29 });
  L.rock = bake(1500, 900, (g, w, h) => {
    const r = rng(30);
    g.fillStyle = '#2b2a2e'; g.beginPath(); g.moveTo(-10, h); g.lineTo(-10, 520); g.lineTo(200, 470); g.lineTo(420, 330); g.lineTo(600, 250); g.lineTo(760, 200); g.lineTo(900, 215); g.lineTo(1100, 170); g.lineTo(1300, 230); g.lineTo(w + 10, 300); g.lineTo(w + 10, h); g.closePath(); g.fill();
    for (let i = 0; i < 90; i++) { const x = r() * w, y = 260 + r() * 640; g.fillStyle = r() < .5 ? '#3b3a3f' : '#1e1d21'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 40 + r() * 90, y - 10 - r() * 30); g.lineTo(x + 60 + r() * 100, y + 30); g.closePath(); g.fill(); }
    g.fillStyle = 'rgba(230,234,238,.9)'; for (let i = 0; i < 160; i++) { const x = r() * w, y = 200 + r() * 650; g.beginPath(); g.ellipse(x, y, 10 + r() * 50, 3 + r() * 8, -.3 + r() * .2, 0, TAU); g.fill(); }
    g.fillStyle = '#e8ebee'; g.beginPath(); g.moveTo(600, 250); g.lineTo(760, 200); g.lineTo(900, 215); g.lineTo(1100, 170); g.lineTo(1104, 186); g.lineTo(900, 232); g.lineTo(760, 216); g.lineTo(600, 268); g.fill();
  }, { n: 30000, len: [6, 20], width: [2, 6], angle: -.4, angleJit: 1, alpha: .45, seed: 31 });
  L.grass = []; const r = rng(32); for (let i = 0; i < 40; i++) L.grass.push({ x: 650 + r() * 700, y: 1160 + r() * 80, h: 30 + r() * 70, n: 3 + (r() * 4 | 0), ph: r() * 10, c: 0 });
  return L;
});
const LOOK_PURPLE = { ...LOOK_MARCUS, cloak: '#5a1a4a', cloakIn: '#3a0f30', tunic: '#857257', cloakHi: 'rgba(255,200,240,.08)' };
function ridgeFigure(ctx, lt, s, x, y, extra = {}) {
  const gust = .6 + .4 * fbm(lt * .35, 7) + .25 * Math.max(0, vnoise(lt * .9, 3));
  const br = .5 + .5 * Math.sin(lt * 1.3);
  const pose = { hip: { x: 0, y: -185 + br }, lean: .03, headTilt: (extra.head || 0) + vnoise(lt * .25, 4) * .03, feet: [{ x: -26, y: -10, a: 0 }, { x: 22, y: -10, a: 0 }], arms: [{ sh: -.08, el: .25 }, { sh: .12 + vnoise(lt * .5, 6) * .02, el: .35 }], cloak: { trail: 60 + gust * 90, t: lt * 1.6, wave: 10 + gust * 10, freq: 4, lift: .45, flare: 30 }, breathe: br, blink: blinkAt(lt, extra.blinks || [1.7, 4.4]), catchLight: .5 };
  return figure(ctx, x, y, s, -1, pose, LOOK_PURPLE, { dir: [-.6, -.8], col: [255, 245, 230], a: .65, w: 3, amb: [60, 66, 80], ambA: .32, shade: .5 });
}
const SHOT_F1 = {
  name: 'F1 ridge', draw(ctx, lt, D) {
    const L = F_layers(), u = lt / D;
    const c = { x: 560 - u * 40, y: 1040 - u * 40, z: 1.0 + easeInOut(u) * .1 };
    lay(ctx, L.sky, .03, c, -160, -30);
    lay(ctx, L.mtn, .1, c, -160, 640);
    lay(ctx, L.plain, .2, c, -160, 930);
    cam(ctx, .2, c); smoke(ctx, -300, 1150, lt + 30, { n: 14, life: 26, rise: 0, wind: 70, r0: 90, r1: 260, col: [230, 232, 236], a: .22, seed: 9 });
    lay(ctx, L.rock, .8, c, -260, 1050);
    cam(ctx, .8, c);
    drawReeds(ctx, lt * 1.6, L.grass, 'rgba(60,55,50,.9)', 2.2);
    const info = ridgeFigure(ctx, lt, 1.5, 780, 1268);
    snowfall(ctx, lt, { n: 300, seed: 13, wind: 260, fall: 50, cx: c.x - 540, a: .7, col: [245, 247, 250] });
    return { grade: { tint: [120, 130, 150], tintA: .18, vig: .5, lift: [10, 10, 14] } };
  }
};
const F2_bg = once(() => { // the F1 world, softly out of focus behind the close-up
  const L = F_layers();
  return bake(W, H, (g) => { const c = { x: 420, y: 1060, z: 1.7 }; g.filter = 'blur(10px)'; lay(g, L.sky, .03, c, -160, -30); lay(g, L.mtn, .1, c, -160, 640); lay(g, L.plain, .2, c, -160, 930); g.filter = 'none'; g.setTransform(1, 0, 0, 1, 0, 0); });
});
const SHOT_F2 = {
  name: 'F2 close', draw(ctx, lt, D) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(F2_bg(), 0, 0);
    const u = lt / D, z = 1 + u * .06;
    ctx.setTransform(z, 0, 0, z, W / 2 * (1 - z), H / 2 * (1 - z));
    ridgeFigure(ctx, lt + 9, 3.4, 600, 2280, { head: .12 + smooth(inv(1.2, 2.4, lt)) * .14, blinks: [.9, 3.3] }); // looks down at the end
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    snowfall(ctx, lt, { n: 160, seed: 21, wind: 300, fall: 60, a: .8, near: 1.4, col: [245, 247, 250] });
    return { grade: { tint: [120, 110, 150], tintA: .2, vig: .62 } };
  }
};

// ---------- G1: a scriptorium, centuries later; the oldest copy ----------
const G_layers = once(() => {
  const L = {};
  L.room = bake(1300, 2140, (g, w, h) => {
    g.fillStyle = '#17130f'; g.fillRect(0, 0, w, h);
    const r = rng(41);
    for (let y = 0; y < h; y += 70) for (let x = (y / 70 % 2) * 60; x < w; x += 120) { const v = 26 + r() * 16; g.fillStyle = `rgb(${v + 8},${v + 4},${v})`; g.fillRect(x + 2, y + 2, 116, 66); } // ashlar
    // arched window, cold daylight
    g.fillStyle = '#9fb4c8'; g.beginPath(); g.moveTo(170, 700); g.lineTo(170, 380); g.arc(290, 380, 120, Math.PI, 0); g.lineTo(410, 700); g.closePath(); g.fill();
    g.fillStyle = '#d6e2ec'; g.beginPath(); g.moveTo(195, 690); g.lineTo(195, 390); g.arc(290, 390, 95, Math.PI, 0); g.lineTo(385, 690); g.closePath(); g.fill();
    g.strokeStyle = '#17130f'; g.lineWidth = 8; g.beginPath(); g.moveTo(290, 300); g.lineTo(290, 690); g.moveTo(195, 520); g.lineTo(385, 520); g.stroke();
    // shelves of codices
    for (let s = 0; s < 5; s++) { const y = 860 + s * 150; g.fillStyle = '#2a1c12'; g.fillRect(760, y, 480, 14); for (let x = 770; x < 1230;) { const bw = 18 + r() * 22, bh = 80 + r() * 50; g.fillStyle = ['#4a2a1c', '#5a3a22', '#3a2a20', '#61432a', '#2e2018'][r() * 5 | 0]; g.fillRect(x, y - bh, bw, bh); g.fillStyle = 'rgba(200,160,90,.35)'; g.fillRect(x + 3, y - bh + 12, bw - 6, 3); x += bw + 2; } }
    // stone column
    g.fillStyle = '#2c2620'; g.fillRect(600, 0, 110, h); g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(612, 0, 18, h);
    g.fillStyle = '#100c09'; g.fillRect(0, 1700, w, h - 1700);
  }, { n: 40000, len: [5, 16], width: [2, 5], angleJit: 1.5, alpha: .45, seed: 42 });
  L.codex = bake(1800, 1400, (g) => { // open codex on a lectern, baked at 2x
    g.scale(2, 2);
    g.fillStyle = '#1e140d'; g.beginPath(); g.moveTo(100, 560); g.lineTo(800, 560); g.lineTo(700, 690); g.lineTo(200, 690); g.fill(); g.fillRect(420, 560, 60, 140);
    const P = parchmentBase(380, 500, 9, [210, 190, 150]); // (drawn at 2x via the outer scale)
    g.save(); g.transform(1, .06, 0, 1, 60, 40); g.drawImage(P, 0, 0); g.restore(); g.save(); g.transform(1, -.06, 0, 1, 450, 64); g.drawImage(P, 0, 0); g.restore();
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(442, 40, 14, 520);
    g.save(); g.transform(1, .06, 0, 1, 60, 40); g.fillStyle = '#8a2014'; g.font = '30px "GFS Didot"'; g.fillText('ΜΑΡΚΟΥ ΑΝΤΩΝΙΝΟΥ', 40, 70); g.fillText('ΤΩΝ ΕΙΣ ΕΑΥΤΟΝ', 60, 110);
    g.fillStyle = '#2a1a10'; g.font = '19px "GFS Didot"'; const txt = (GREEK.m21 + ' ' + GREEK.m51 + ' ' + GREEK.m1016).split(' '); let line = '', y = 150; for (const w of txt) { if (g.measureText(line + w).width > 300) { g.fillText(line, 40, y); y += 26; line = ''; } line += w + ' '; if (y > 470) break; } g.restore();
    g.save(); g.transform(1, -.06, 0, 1, 450, 64); g.fillStyle = '#2a1a10'; g.font = '19px "GFS Didot"'; y = 60; line = ''; for (const w of (GREEK.m1016 + ' ' + GREEK.m630 + ' ' + GREEK.m51 + ' ' + GREEK.m21).split(' ')) { if (g.measureText(line + w).width > 300) { g.fillText(line, 30, y); y += 26; line = ''; } line += w + ' '; if (y > 470) break; } g.restore();
  }, null);
  return L;
});
const SHOT_G1 = {
  name: 'G1 scriptorium', draw(ctx, lt, D) {
    const L = G_layers(), u = lt / D;
    const c = { x: lerp(560, 520, u), y: lerp(1150, 1250, easeInOut(u)), z: lerp(1.0, 1.45, easeInOut(u)) };
    lay(ctx, L.room, .7, c, -110, -110);
    cam(ctx, 1, c); ctx.drawImage(L.codex, 120, 1080, 900, 700);
    // candle
    ctx.fillStyle = '#d9cbb0'; ctx.fillRect(860, 1520, 22, 90); fire(ctx, 871, 1520, 10, lt, 4, .8);
    cam(ctx, .7, c);
    shaft(ctx, [[195, 500], [385, 420], [1000, 1900], [500, 2000]], [200, 220, 240], .45);
    ctx.save(); ctx.beginPath(); ctx.moveTo(195, 500); ctx.lineTo(385, 420); ctx.lineTo(1000, 1900); ctx.lineTo(500, 2000); ctx.closePath(); ctx.clip(); ctx.globalCompositeOperation = 'lighter'; dust(ctx, lt, { n: 160, col: [230, 235, 245], a: .5, area: [150, 400, 900, 1600] }); ctx.restore();
    const a = clamp((lt - .5) / .8) * clamp((D - lt) / .4);
    label(ctx, 'VAT. GR. 1950  ·  FOURTEENTH CENTURY', W / 2, 1470, { size: 24, a: a * .8, track: .25 });
    return { grade: { tint: [110, 120, 140], tintA: .15, vig: .7 } };
  }
};
const SHOT_G2 = { // the page, slow drift across the title and text
  name: 'G2 page', draw(ctx, lt, D) {
    const L = G_layers(), u = lt / D;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0c0907'; ctx.fillRect(0, 0, W, H);
    const z = lerp(3.0, 3.35, u); ctx.setTransform(z, 0, 0, z, W / 2 - lerp(310, 300, u) * z, H / 2 - lerp(250, 330, easeInOut(u)) * z);
    ctx.drawImage(L.codex, 0, 0, 900, 700);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    shaft(ctx, [[0, 0], [600, 0], [1200, 1900], [200, 1900]], [210, 225, 240], .25);
    const a = clamp((lt - .3) / .8) * clamp((D - lt) / .4);
    label(ctx, 'PIERRE HADOT', W / 2, 300, { size: 30, a: a * .9, track: .3 });
    label(ctx, 'The Inner Citadel', W / 2, 345, { size: 30, a: a * .75, track: .05, font: 'italic 500' });
    return { grade: { tint: [150, 130, 110], tintA: .15, vig: .72 } };
  }
};
const SHOT_G3 = pageShot(['ἐπὶ ἀνθρώπου ἔργον ἐγείρομαι.', 'μὴ ἀποκαισαρωθῇς.', 'ἐπὶ ἀνθρώπου ἔργον ἐγείρομαι.', 'μὴ ἀποκαισαρωθῇς.', 'ἐπὶ ἀνθρώπου ἔργον ἐγείρομαι.', 'μὴ ἀποκαισαρωθῇς.', 'ἐπὶ ἀνθρώπου ἔργον ἐγείρομαι.', 'μὴ ἀποκαισαρωθῇς.', 'ἐπὶ ἀνθρώπου ἔργον ἐγείρομαι.'], { name: 'G3 again', cps: 19, pre: 52, panY: 260, size: 50, lh: 84, z: 1.08, rot: -.04, ty: 260, tx: 240 });

// ---------- H: out into the dawn, towards the river ----------
const H_layers = once(() => {
  const L = {};
  L.sky = bake(1300, 1500, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#16223a'); gr.addColorStop(.4, '#3d4a6a'); gr.addColorStop(.65, '#a3727a'); gr.addColorStop(.82, '#e9a873'); gr.addColorStop(.92, '#f7d39a'); gr.addColorStop(1, '#ffe7b8');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(51); for (let i = 0; i < 36; i++) { const y = 400 + r() * 900, x = r() * w, ww = 140 + r() * 360, hh = 8 + r() * 20; g.globalAlpha = .3 + r() * .3; g.drawImage(sprite(y > 900 ? [255, 190, 150] : [120, 100, 140]), x - ww, y - hh, ww * 2, hh * 2); }
    g.globalAlpha = 1;
  }, { n: 12000, len: [10, 50], width: [3, 9], angleJit: .15, alpha: .35, seed: 52 });
  L.far = bake(1600, 400, (g, w, h) => { const r = rng(53); const p = ridgePts(-20, w + 20, 200, 50, 54); fillRidge(g, p, h, '#4a4058'); for (let x = 0; x < w; x += 4 + r() * 6) conifer(g, x, p[Math.min(p.length - 1, Math.round((x + 20) / 6))][1] + 5, 14 + r() * 26, '#40374f', r); }, { n: 6000, len: [4, 12], width: [2, 4], angle: -1.5, angleJit: .5, alpha: .4, seed: 55 });
  L.ice = bake(1800, 500, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f2c999'); gr.addColorStop(.3, '#b99aa0'); gr.addColorStop(1, '#6c6f8a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(56); for (let i = 0; i < 140; i++) { const x = r() * w, y = Math.pow(r(), .8) * h, ww = 30 + r() * 220, hh = ww * .05; g.globalAlpha = .3; g.drawImage(sprite(r() < .5 ? [255, 230, 200] : [120, 120, 150]), x - ww, y - hh, ww * 2, hh * 2); }
    g.globalAlpha = 1; g.strokeStyle = 'rgba(60,50,80,.35)'; g.lineWidth = 1.2; for (let i = 0; i < 60; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - .3) * 70; y += (r() - .5) * 10; g.lineTo(x, y); } g.stroke(); }
  }, { n: 12000, len: [10, 40], width: [2, 6], angleJit: .15, alpha: .4, seed: 57 });
  L.ground = bake(2800, 600, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#d8b4a8'); gr.addColorStop(.25, '#a5939f'); gr.addColorStop(1, '#4f5068'); g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, 20); for (let x = 0; x <= w; x += 20) g.lineTo(x, 10 + fbm(x / 400, 3) * 16); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    const r = rng(58); for (let i = 0; i < 1800; i++) { const x = r() * w, y = 30 + Math.pow(r(), 1.2) * h; g.fillStyle = r() < .5 ? `rgba(70,70,100,${r() * .25})` : `rgba(255,220,200,${r() * .3})`; g.beginPath(); g.ellipse(x, y, 6 + r() * 30, 1.5 + r() * 4, 0, 0, TAU); g.fill(); }
    tent(g, 40, 230, 420, 280, '#8a7268', '#4d4050', r, 'rgba(255,180,100,.55)');
  }, { n: 36000, len: [8, 26], width: [2, 6], angleJit: .3, alpha: .45, seed: 59 });
  return L;
});
function sunrise(ctx, x, y, r, a) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 14, [255, 170, 90], .35 * a); glow(ctx, x, y, r * 4, [255, 220, 160], .5 * a); ctx.fillStyle = rgba([255, 240, 210], a); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.restore(); }
const SHOT_H = {
  name: 'H dawn walk', draw(ctx, lt, D, abs) {
    const L = H_layers();
    const s = 1.25, groundY = 1640, x0 = 260;
    const gw = gait(lt, { T: 1.3, L: 140, x0: 0, lean: .09 });
    const mx = x0 + gw.hipX * s, c = { x: 540 + gw.hipX * s * .6, y: 1040, z: 1 };
    const crest = smooth(inv(wordT(9, 'every') - .5, wordT(9, 'cold', 0, true) + .5, abs));
    lay(ctx, L.sky, .03, c, -110, -40);
    cam(ctx, .03, c); sunrise(ctx, 820, lerp(1340, 1270, crest), 44, .5 + crest * .5);
    lay(ctx, L.far, .1, c, -200, 1120);
    lay(ctx, L.ice, .25, c, -200, 1360);
    cam(ctx, .25, c); smoke(ctx, -400, 1420, lt + 20, { n: 16, life: 24, rise: 0, wind: 70, r0: 80, r1: 220, col: [255, 210, 190], a: .16, seed: 3 });
    lay(ctx, L.ground, 1, c, -400, 1420);
    cam(ctx, 1, c);
    for (const p of gw.prints) { const px = x0 + p.x * s; ctx.fillStyle = 'rgba(70,70,110,.45)'; ctx.beginPath(); ctx.ellipse(px + 8, groundY + 4, 18, 4.5, 0, 0, TAU); ctx.fill(); }
    ctx.fillStyle = 'rgba(40,40,80,.3)'; ctx.beginPath(); ctx.moveTo(mx - 20, groundY + 6); ctx.lineTo(mx - 360, groundY + 30); ctx.lineTo(mx - 360, groundY + 50); ctx.lineTo(mx + 20, groundY + 10); ctx.fill(); // long dawn shadow
    const pose = { ...gw.pose, cloak: { trail: 22, t: lt, wave: 5 }, blink: blinkAt(lt, [1.8, 4.6]) };
    const info = figure(ctx, mx, groundY, s, 1, pose, LOOK_MARCUS, { dir: [.85, -.3], col: [255, 200, 140], a: 1, w: 4, amb: [60, 50, 90], ambA: .4, shade: .55 });
    breath(ctx, lt, info.mouth.x, info.mouth.y, { period: 2.6, dir: 1, scale: 1, a: .55, col: [255, 220, 190] });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    snowfall(ctx, lt, { n: 80, seed: 31, wind: 20, fall: 30, a: .5, col: [255, 230, 210] });
    return { grade: { tint: [230, 150, 110], tintA: .18, vig: .55 } };
  }
};

// ---------- I: at the river's edge, the sun up; the last line ----------
const SHOT_I = {
  name: 'I riverbank', draw(ctx, lt, D, abs) {
    const L = H_layers(), u = lt / D;
    const c = { x: 560, y: lerp(1080, 1040, u), z: lerp(1.18, 1.0, easeOut(u)) };
    lay(ctx, L.sky, .03, c, -110, -40);
    cam(ctx, .03, c); sunrise(ctx, 700, 1230 - u * 30, 46, 1);
    lay(ctx, L.far, .1, c, -350, 1120);
    lay(ctx, L.ice, .25, c, -300, 1360);
    cam(ctx, .25, c); ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const yy = 1390 + i * 50, ww = 40 + i * 26; ctx.globalAlpha = .22 - i * .015; ctx.drawImage(sprite([255, 200, 140]), 710 - ww, yy - 16, ww * 2, 32); } ctx.globalAlpha = 1; ctx.restore(); // sun path on the ice
    smoke(ctx, -400, 1420, lt + 50, { n: 16, life: 24, rise: 0, wind: 70, r0: 80, r1: 220, col: [255, 210, 190], a: .2, seed: 3 });
    lay(ctx, L.ground, 1, c, -1500, 1500);
    cam(ctx, 1, c);
    ctx.fillStyle = 'rgba(40,40,80,.3)'; ctx.beginPath(); ctx.moveTo(500, 1712); ctx.lineTo(120, 1760); ctx.lineTo(120, 1780); ctx.lineTo(530, 1716); ctx.fill();
    const br = .5 + .5 * Math.sin(lt * 1.2);
    const pose = { hip: { x: 0, y: -186 + br }, lean: .02, headTilt: -.06, feet: [{ x: -20, y: -10, a: 0 }, { x: 18, y: -10, a: 0 }], arms: [{ sh: -.05, el: .2 }, { sh: .05, el: .22 }], cloak: { trail: 18 + vnoise(lt * .6) * 6, t: lt, wave: 5 }, breathe: br };
    const info = figure(ctx, 520, 1710, .95, 1, pose, LOOK_MARCUS, { dir: [.9, -.25], col: [255, 205, 140], a: 1, w: 3, amb: [50, 40, 80], ambA: .45, shade: .6 });
    breath(ctx, lt, info.mouth.x, info.mouth.y, { period: 3.2, dir: 1, scale: .8, a: .55, col: [255, 225, 195] });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    snowfall(ctx, lt, { n: 60, seed: 41, wind: 15, fall: 25, a: .45, col: [255, 230, 210] });
    return { grade: { tint: [240, 160, 110], tintA: .2, vig: .6 } };
  }
};

// ---------- end card text for the last line ----------
function endQuote(ctx, t) {
  const L = TL.lines[10], ws = TL.words.filter(w => w.line === 10);
  const qStart = ws.find(w => w.w.startsWith('“')).s;
  const a0 = clamp((t - L.start + .2) / .5);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const dim = clamp((t - qStart + .5) / 1.2) * .45; ctx.fillStyle = `rgba(0,0,0,${dim})`; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 24;
  const rows = [['“Stop', 'talking', 'about'], ['what', 'a', 'good', 'man'], ['should', 'be.'], ['Be', 'one.”']];
  let wi = ws.indexOf(ws.find(w => w.w.startsWith('“')));
  rows.forEach((row, ri) => {
    const big = ri === 3, size = big ? 118 : 74, y = 640 + ri * 104 + (big ? 70 : 0);
    ctx.font = `${big ? '600' : 'italic 500'} ${size}px "Cormorant Garamond"`;
    const text = row.join(' '), tw = ctx.measureText(text).width; let x = W / 2 - tw / 2; ctx.textAlign = 'left';
    for (const w of row) { const ww = ws[wi++]; const on = clamp((t - ww.s + .05) / .25); ctx.fillStyle = `rgba(248,236,212,${on})`; ctx.fillText(w, x, y + (1 - easeOut(on)) * 10); x += ctx.measureText(w + ' ').width; }
  });
  const ca = clamp((t - ws[ws.length - 1].e - .2) / .8);
  ctx.shadowBlur = 0; label(ctx, 'MARCUS AURELIUS  ·  MEDITATIONS 10.16', W / 2, 1110, { size: 26, a: ca * .85, col: [244, 214, 160], track: .28 });
  ctx.font = '30px "GFS Didot"'; ctx.textAlign = 'center'; ctx.fillStyle = `rgba(240,225,200,${ca * .6})`; ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 12;
  ctx.fillText('μηκέτι ὅλως περὶ τοῦ οἷόν τινα εἶναι τὸν ἀγαθὸν ἄνδρα', W / 2, 1175); ctx.fillText('διαλέγεσθαι, ἀλλὰ εἶναι τοιοῦτον.', W / 2, 1218);
  ctx.restore();
}

// ---------- the edit ----------
const TAIL = 3.4;
function buildShots() {
  const cut = (i, lead = .25) => lineS(i) - lead;
  const S = [
    [SHOT_A1, 0], [SHOT_A2, wordT(0, 'earth', 0, true) + .05], [SHOT_B, wordT(0, 'trying') - .15],
    [SHOT_C, cut(1)], [SHOT_D1, cut(2)], [SHOT_D2, wordT(2, 'greek') - .35],
    [SHOT_E, cut(3)], [SHOT_F1, cut(5)], [SHOT_F2, cut(6, .2)],
    [SHOT_G1, cut(7, .45)], [SHOT_G2, wordT(8, 'hadot') - .6], [SHOT_G3, wordT(8, 'training') - .25],
    [SHOT_H, cut(9, .35)], [SHOT_I, cut(10, .45)],
  ];
  const end = TL.duration + TAIL;
  return S.map(([shot, s], i) => ({ shot, s, e: i + 1 < S.length ? S[i + 1][1] : end, xf: shot === SHOT_G1 || shot === SHOT_H ? .5 : .22 }));
}
