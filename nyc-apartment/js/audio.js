// Procedural soundscape. Nothing is a recording: rain is built from thousands of synthesized
// drop impacts (clicks, glass ticks, resonant pings on the steel rail, bubble "plinks" in puddles),
// the city from tyre hiss on a wet avenue, horns and sirens with Doppler, thunder from shaped
// brown noise. Everything outside is heard through the glass until you slide a door open.

const TAU = Math.PI * 2;

function rnd(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Grains are written modulo the buffer length, so every loop is seamless.
function clickGrain(d, i, amp, tau, lp, R) {
  const L = d.length, n = Math.min(L, Math.ceil(tau * 7)); let y = 0;
  for (let k = 0; k < n; k++) { y += lp * ((R() * 2 - 1) - y); d[(i + k) % L] += amp * Math.exp(-k / tau) * y; }
}
function ringGrain(d, i, amp, f, tau, sr) {
  const L = d.length, n = Math.min(L, Math.ceil(tau * sr * 6)), w = TAU * f / sr, ph = Math.random() * TAU;
  for (let k = 0; k < n; k++) d[(i + k) % L] += amp * Math.exp(-k / (tau * sr)) * Math.sin(w * k + ph);
}
function bubbleGrain(d, i, amp, f0, tau, sr) {
  const L = d.length, n = Math.min(L, Math.ceil(tau * sr * 6)); let ph = 0;
  for (let k = 0; k < n; k++) { const t = k / sr; const f = f0 * (1 + 0.35 * (1 - Math.exp(-t / (tau * 0.8)))); ph += TAU * f / sr; d[(i + k) % L] += amp * Math.exp(-t / tau) * Math.sin(ph) * Math.min(1, k / 12); }
}
const pareto = (R, a = 1.6) => Math.min(8, Math.pow(1 - R() * 0.999, -1 / a) - 1);
function normalize(d, peak = 0.9) { let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); if (m > 0) for (let i = 0; i < d.length; i++) d[i] *= peak / m; }

function makeBuffer(ctx, secs, ch, fill) {
  const b = ctx.createBuffer(ch, Math.floor(secs * ctx.sampleRate), ctx.sampleRate);
  for (let c = 0; c < ch; c++) { const d = b.getChannelData(c); fill(d, c, ctx.sampleRate); }
  return b;
}

// Thousands of tiny impacts per second: the hiss of a whole city being rained on.
const rainBed = (ctx) => makeBuffer(ctx, 12, 2, (d, c, sr) => {
  const R = rnd(11 + c), N = 12 * 4200;
  for (let g = 0; g < N; g++) clickGrain(d, (R() * d.length) | 0, 0.05 * pareto(R, 2.2), sr * (0.00012 + R() * 0.0005), 0.25 + R() * 0.7, R);
  normalize(d, 0.7);
});
// Closer, sparser, heavier drops on concrete, glass and water: the texture you can pick apart.
const rainNear = (ctx) => makeBuffer(ctx, 10, 2, (d, c, sr) => {
  const R = rnd(23 + c), N = 10 * 380;
  for (let g = 0; g < N; g++) {
    const i = (R() * d.length) | 0, a = 0.08 * pareto(R, 1.5);
    clickGrain(d, i, a, sr * (0.0004 + R() * 0.0018), 0.3 + R() * 0.6, R);
    if (R() < 0.35) ringGrain(d, i, a * 0.25, 700 + R() * 3200, 0.002 + R() * 0.004, sr);
    if (R() < 0.06) bubbleGrain(d, i + 40, a * 0.4, 1400 + R() * 3000, 0.008 + R() * 0.012, sr);
  }
  normalize(d, 0.75);
});
// Drops striking a window pane: a sharp tick and a short glassy ring.
const glassTaps = (ctx) => makeBuffer(ctx, 9, 1, (d, c, sr) => {
  const R = rnd(37), N = 9 * 46;
  for (let g = 0; g < N; g++) {
    const i = (R() * d.length) | 0, a = 0.12 * pareto(R, 1.3);
    clickGrain(d, i, a, sr * 0.00008, 0.9, R);
    ringGrain(d, i, a * 0.35, 2300 + R() * 3600, 0.0018 + R() * 0.004, sr);
    if (R() < 0.08) for (let k = 1; k < 4; k++) clickGrain(d, i + ((k * (0.03 + R() * 0.05) * sr) | 0), a * 0.5, sr * 0.0001, 0.8, R);
  }
  normalize(d, 0.8);
});
// Drops on the steel cap rail: little bell-like pings with inharmonic partials.
const metalPings = (ctx) => makeBuffer(ctx, 11, 1, (d, c, sr) => {
  const R = rnd(41), N = 11 * 6;
  for (let g = 0; g < N; g++) {
    const i = (R() * d.length) | 0, a = 0.1 * (0.3 + R()), f0 = 900 + R() * 1700;
    clickGrain(d, i, a * 0.8, sr * 0.0001, 0.9, R);
    [[1, 1, 0.16], [2.32, 0.55, 0.09], [4.25, 0.32, 0.05], [6.63, 0.18, 0.03]].forEach(([m, k, t]) => ringGrain(d, i, a * k * 0.5, f0 * m, t * (0.6 + R() * 0.6), sr));
  }
  normalize(d, 0.7);
});
// Minnaert bubbles: the rising "plink" of drops into standing water.
const puddle = (ctx) => makeBuffer(ctx, 8, 1, (d, c, sr) => {
  const R = rnd(53), N = 8 * 16;
  for (let g = 0; g < N; g++) {
    const i = (R() * d.length) | 0, a = 0.1 * (0.2 + R());
    clickGrain(d, i, a * 0.5, sr * 0.0002, 0.6, R);
    bubbleGrain(d, i + 30, a, 1100 + R() * 3400, 0.005 + R() * 0.018, sr);
  }
  normalize(d, 0.7);
});
// Tyres on the wet avenue far below: long swells of broadband hiss drifting across the stereo field.
const traffic = (ctx) => makeBuffer(ctx, 40, 2, (d, c, sr) => {
  const R = rnd(61), L = d.length, passes = 22;
  for (let p = 0; p < passes; p++) {
    const t0 = R() * L, dur = (3.5 + R() * 4) * sr, a = 0.2 + R() * 0.8, dir = R() < 0.5 ? -1 : 1, bright = 0.25 + R() * 0.35;
    let y1 = 0, y2 = 0, lo = 0;
    const NR = rnd(1000 + p * 7 + c * 3);
    for (let k = -dur; k < dur; k++) {
      const u = k / dur, env = Math.exp(-u * u * 4.5) * a;
      const pan = Math.max(-1, Math.min(1, u * dir * 1.4));
      const g = c === 0 ? Math.sqrt((1 - pan) / 2) : Math.sqrt((1 + pan) / 2);
      const x = NR() * 2 - 1;
      y1 += bright * (x - y1); y2 += 0.02 * (y1 - y2);
      lo += 0.004 * (x - lo);
      const v = (y1 - y2) * 0.9 + lo * 3.0;
      d[(((t0 + k) | 0) % L + L) % L] += env * g * v;
    }
  }
  normalize(d, 0.7);
});
const white = (ctx, secs = 6) => makeBuffer(ctx, secs, 1, d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });

function impulse(ctx, secs, decay, damp) {
  return makeBuffer(ctx, secs, 2, (d, c, sr) => {
    let lp = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr; lp += (damp + (1 - damp) * Math.exp(-t * 3)) * ((Math.random() * 2 - 1) - lp);
      d[i] = lp * Math.pow(1 - i / d.length, decay) * (i < sr * 0.004 ? i / (sr * 0.004) : 1);
    }
  });
}

// One-shot sound sets
function dripSet(ctx) {
  return [0, 1, 2, 3, 4, 5].map(v => makeBuffer(ctx, 0.25, 1, (d, c, sr) => {
    const R = rnd(70 + v);
    clickGrain(d, 0, 0.9, sr * 0.00015, 0.9, R);
    ringGrain(d, 0, 0.35, 2600 + R() * 2400, 0.012 + R() * 0.02, sr);
    ringGrain(d, 0, 0.18, 5200 + R() * 3000, 0.006, sr);
    for (let k = 0; k < 18; k++) clickGrain(d, (sr * (0.003 + R() * 0.04)) | 0, 0.12 * R(), sr * 0.0003, 0.7, R);
    if (v % 2) bubbleGrain(d, (sr * 0.01) | 0, 0.25, 1500 + R() * 1500, 0.012, sr);
    normalize(d, 0.9);
  }));
}
function stepSet(ctx, kind) {
  return [0, 1, 2, 3, 4, 5].map(v => makeBuffer(ctx, 0.35, 1, (d, c, sr) => {
    const R = rnd(90 + v + (kind === 'wood' ? 0 : 50));
    let y = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      if (kind === 'wood') {
        // heel thud, then the board answering a little
        const x = R() * 2 - 1; y += 0.05 * (x - y);
        d[i] = y * 6 * Math.exp(-t / 0.018) + Math.sin(TAU * (95 + v * 7) * t) * 0.25 * Math.exp(-t / 0.04);
        if (t > 0.07) d[i] += (R() * 2 - 1) * 0.02 * Math.exp(-(t - 0.07) / 0.01);
      } else {
        // wet concrete: a slap and a small spray
        const x = R() * 2 - 1; y += 0.4 * (x - y);
        d[i] = y * Math.exp(-t / 0.01) * 0.9 + (x - y) * 0.35 * Math.exp(-t / 0.05) * (t > 0.01 ? 1 : 0);
      }
    }
    if (kind === 'wood' && v === 3) ringGrain(d, (sr * 0.03) | 0, 0.05, 340, 0.08, sr); // a creak
    normalize(d, kind === 'wood' ? 0.6 : 0.5);
  }));
}
function slideSound(ctx, open) {
  return makeBuffer(ctx, 1.25, 1, (d, c, sr) => {
    const R = rnd(open ? 5 : 6); let y = 0, z = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr, env = t < 0.95 ? Math.sin(Math.PI * Math.min(1, t / 0.95)) : 0;
      const x = R() * 2 - 1; y += 0.03 * (x - y); z += 0.3 * (x - z);
      d[i] = y * 5 * env * (0.7 + 0.3 * Math.sin(TAU * 31 * t)) + z * 0.04 * env;
      if (Math.abs(t - (open ? 0.05 : 1.0)) < 0.004) d[i] += (R() * 2 - 1) * 0.8;   // latch
      if (!open && t > 1.0) d[i] += Math.sin(TAU * 80 * t) * Math.exp(-(t - 1.0) / 0.03) * 0.5; // thunk
    }
    normalize(d, 0.6);
  });
}
function thunderBuffer(ctx, dist) {
  return makeBuffer(ctx, 11, 2, (d, c, sr) => {
    const R = rnd((Math.random() * 1e9) | 0);
    const bursts = []; let t = 0;
    while (t < 7) { bursts.push([t, 0.3 + R() * 0.7, 0.4 + R() * 1.6]); t += 0.15 + R() * 0.9; }
    let b1 = 0, b2 = 0, crack = 0;
    for (let i = 0; i < d.length; i++) {
      const s = i / sr; let env = 0;
      for (const [t0, a, w] of bursts) if (s > t0) env += a * Math.exp(-(s - t0) / w) * Math.min(1, (s - t0) / 0.08);
      const x = R() * 2 - 1; b1 += 0.012 * (x - b1); b2 += 0.004 * (b1 - b2);
      const flutter = 0.7 + 0.3 * Math.sin(TAU * (6 + c) * s + Math.sin(s * 3) * 2);
      d[i] = (b1 * 2.5 + b2 * 5) * env * flutter;
      if (dist < 2500 && s < 0.4) { crack += 0.4 * (x - crack); d[i] += crack * Math.exp(-s / 0.06) * 0.8 * (1 - dist / 2500); }
    }
    normalize(d, 0.95);
  });
}

export class Soundscape {
  constructor() { this.ready = false; this.muted = false; }

  async start(onStep) {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = this.ctx = new AC({ latencyHint: 'playback' });
    if (ctx.state === 'suspended') await ctx.resume();
    const step = async k => { onStep?.(k); await new Promise(r => setTimeout(r, 0)); };
    const B = this.B = {};
    B.bed = rainBed(ctx); await step('rain');
    B.near = rainNear(ctx); await step('near rain');
    B.glass = glassTaps(ctx); await step('glass');
    B.metal = metalPings(ctx); B.puddle = puddle(ctx); await step('rail and puddles');
    B.traffic = traffic(ctx); await step('traffic');
    B.white = white(ctx); B.drips = dripSet(ctx); B.wood = stepSet(ctx, 'wood'); B.wet = stepSet(ctx, 'wet');
    B.open = slideSound(ctx, true); B.close = slideSound(ctx, false);
    B.room = impulse(ctx, 0.7, 4, 0.5); B.city = impulse(ctx, 3.4, 2.2, 0.08);
    await step('reverb');

    const g = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    const f = (type, freq, Q = 0.707) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = freq; n.Q.value = Q; return n; };
    const loop = (buf, rate = 1, offset = 0) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(0, offset); return s; };
    this.g = g; this.f = f;

    // master chain
    this.master = g(0);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.3;
    this.master.connect(comp).connect(ctx.destination);
    this.master.gain.setTargetAtTime(0.9, ctx.currentTime, 1.5);

    // outdoors: everything passes the "window" filter
    this.outIn = g(1);
    this.outLP = f('lowpass', 600, 0.4);
    this.outShelf = f('highshelf', 3000); this.outShelf.gain.value = -6;
    this.outGain = g(0.3);
    this.outIn.connect(this.outLP).connect(this.outShelf).connect(this.outGain).connect(this.master);
    this.cityVerb = ctx.createConvolver(); this.cityVerb.buffer = B.city;
    this.verbSend = g(0.35); this.verbSend.connect(this.cityVerb).connect(this.outLP);
    this.roomVerb = ctx.createConvolver(); this.roomVerb.buffer = B.room;
    this.roomSend = g(0.25); this.roomSend.connect(this.roomVerb).connect(this.master);

    // rain layers
    const bed = loop(B.bed); this.bedGain = g(0.55);
    bed.connect(f('highpass', 160)).connect(f('lowpass', 8000)).connect(this.bedGain).connect(this.outIn);
    const roar = loop(B.white, 0.5); this.roarGain = g(0.08);
    roar.connect(f('lowpass', 900, 0.5)).connect(f('highpass', 70)).connect(this.roarGain).connect(this.outIn);
    const near = loop(B.near, 1, 3.3); this.nearGain = g(0.2);
    near.connect(f('highpass', 300)).connect(this.nearGain).connect(this.outIn);
    this.bedGain.connect(this.verbSend);

    // rail pings and puddles, placed on the balcony around you
    this.metalPan = this.panner(1.5, 6); this.puddlePan = this.panner(1.2, 4);
    const metal = loop(B.metal); this.metalGain = g(0.25); metal.connect(this.metalGain).connect(this.metalPan).connect(this.outIn);
    const pud = loop(B.puddle); this.puddleGain = g(0.25); pud.connect(f('highpass', 600)).connect(this.puddleGain).connect(this.puddlePan).connect(this.outIn);

    // rain on the window you're nearest to (heard directly, not through the window filter)
    this.glassPan = this.panner(0.6, 3);
    const gl = loop(B.glass); this.glassGain = g(0.3);
    gl.connect(f('highpass', 900)).connect(this.glassGain).connect(this.glassPan).connect(this.master);
    this.glassPan.connect(this.roomSend);
    this.glassPan2 = this.panner(0.6, 3);
    const gl2 = loop(B.glass, 0.93, 4.1); this.glassGain2 = g(0.2);
    gl2.connect(f('highpass', 900)).connect(this.glassGain2).connect(this.glassPan2).connect(this.master);

    // the city
    const tr = loop(B.traffic); this.trafficGain = g(0.25);
    tr.connect(f('lowpass', 5500)).connect(this.trafficGain).connect(this.outIn);
    this.trafficGain.connect(this.verbSend);
    const rum = loop(B.white, 0.25, 2); this.rumbleGain = g(0.06);
    rum.connect(f('lowpass', 110, 0.6)).connect(this.rumbleGain).connect(this.outIn);

    // the apartment: fridge hum, PTAC fan
    this.fridgePan = this.panner(0.6, 5);
    this.fridgeGain = g(0.0);
    for (const [fq, a] of [[59.8, 1], [119.6, 0.5], [179.4, 0.25], [299, 0.08]]) { const o = ctx.createOscillator(); o.frequency.value = fq; const og = g(a); o.connect(og).connect(this.fridgeGain); o.start(); }
    this.fridgeGain.connect(this.fridgePan).connect(this.master);
    this.ptacPan = this.panner(0.6, 4);
    const fan = loop(B.white, 1, 1); this.fanGain = g(0.018);
    fan.connect(f('bandpass', 380, 0.6)).connect(f('lowpass', 1200)).connect(this.fanGain).connect(this.ptacPan).connect(this.master);

    this.nextHorn = ctx.currentTime + 6 + Math.random() * 10;
    this.nextSiren = ctx.currentTime + 25 + Math.random() * 30;
    this.fridgeOn = true; this.nextFridge = ctx.currentTime + 90;
    this.sirens = [];
    this.stepIdx = 0;
    this.ready = true;
  }

  panner(ref = 1, max = 20, rolloff = 1) {
    const p = this.ctx.createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.maxDistance = 10000; p.rolloffFactor = rolloff;
    return p;
  }
  setPos(p, v) { const t = this.ctx.currentTime; if (p.positionX) { p.positionX.setTargetAtTime(v.x, t, 0.05); p.positionY.setTargetAtTime(v.y, t, 0.05); p.positionZ.setTargetAtTime(v.z, t, 0.05); } else p.setPosition(v.x, v.y, v.z); }

  oneShot(buf, pos, gain = 1, { rate = 1, out = 'out', ref = 1, verb = 0.2 } = {}) {
    if (!this.ready) return;
    const ctx = this.ctx, s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
    const gg = this.g(gain);
    let node = s.connect(gg);
    if (pos) { const p = this.panner(ref); this.setPos(p, pos); node = node.connect(p); }
    node.connect(out === 'out' ? this.outIn : this.master);
    if (out === 'room') node.connect(this.roomSend);
    if (verb && out === 'out') { const vg = this.g(verb); node.connect(vg).connect(this.verbSend); }
    s.start();
  }

  drip(pos, near) { this.oneShot(this.B.drips[(Math.random() * 6) | 0], pos, 0.35 * near, { rate: 0.9 + Math.random() * 0.25, ref: 0.4 }); }
  footstep(surface, pos) {
    const set = surface === 'wet' ? this.B.wet : this.B.wood;
    this.oneShot(set[(this.stepIdx++) % 6], pos, surface === 'wet' ? 0.25 : surface === 'rug' ? 0.05 : 0.14, { rate: 0.92 + Math.random() * 0.16, out: surface === 'wet' ? 'master' : 'room', ref: 0.8 });
  }
  door(open, pos) { this.oneShot(open ? this.B.open : this.B.close, pos, 0.5, { out: 'room', ref: 1 }); }
  click(pos) {
    if (!this.ready) return;
    const b = this.ctx.createBuffer(1, 800, this.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < 800; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 40) + Math.sin(i * 0.9) * Math.exp(-i / 90) * 0.3;
    this.oneShot(b, pos, 0.25, { out: 'room' });
  }
  thunder(dist) {
    if (!this.ready) return;
    const ctx = this.ctx, s = ctx.createBufferSource(); s.buffer = thunderBuffer(ctx, dist);
    const lp = this.f('lowpass', Math.max(180, 1400 - dist / 6), 0.5);
    const gg = this.g(Math.min(1.4, 2400 / dist));
    s.connect(lp).connect(gg).connect(this.outIn);
    gg.connect(this.verbSend);
    s.start();
  }

  horn(pos) {
    const ctx = this.ctx, t = ctx.currentTime;
    const p = this.panner(25); this.setPos(p, pos);
    const bp = this.f('bandpass', 1100, 0.9), gg = this.g(0);
    const pairs = Math.random() < 0.4 ? 2 : 1, len = 0.18 + Math.random() * 0.5;
    for (const fq of [405 + Math.random() * 30, 505 + Math.random() * 30]) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = fq; o.connect(bp); o.start(t); o.stop(t + 2); }
    for (let k = 0; k < pairs; k++) { const a = t + k * (len + 0.12); gg.gain.setValueAtTime(0, a); gg.gain.linearRampToValueAtTime(0.5, a + 0.02); gg.gain.setValueAtTime(0.5, a + len); gg.gain.linearRampToValueAtTime(0, a + len + 0.05); }
    bp.connect(gg).connect(p).connect(this.outIn);
    gg.connect(this.verbSend);
  }

  siren(path) {
    const ctx = this.ctx, t = ctx.currentTime;
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
    o1.type = 'square'; o2.type = 'triangle';
    const lp = this.f('lowpass', 2600, 0.5), air = this.f('lowpass', 6000), gg = this.g(0);
    const p = this.panner(40);
    o1.connect(lp); o2.connect(lp); lp.connect(air).connect(gg).connect(p).connect(this.outIn); gg.connect(this.verbSend);
    o1.start(t); o2.start(t);
    gg.gain.setTargetAtTime(0.55, t, 1.5);
    this.sirens.push({ o1, o2, gg, p, air, path, t0: t, dur: path.dur, mode: Math.random() < 0.5 ? 'wail' : 'yelp', lastD: null });
  }

  update(dt, s) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime, L = ctx.listener;
    // listener
    if (L.positionX) {
      L.positionX.setTargetAtTime(s.pos.x, t, 0.02); L.positionY.setTargetAtTime(s.pos.y, t, 0.02); L.positionZ.setTargetAtTime(s.pos.z, t, 0.02);
      L.forwardX.setTargetAtTime(s.fwd.x, t, 0.02); L.forwardY.setTargetAtTime(s.fwd.y, t, 0.02); L.forwardZ.setTargetAtTime(s.fwd.z, t, 0.02);
      L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
    } else { L.setPosition(s.pos.x, s.pos.y, s.pos.z); L.setOrientation(s.fwd.x, s.fwd.y, s.fwd.z, 0, 1, 0); }

    // How much of outside reaches you: shut glass, a door ajar, or out in it.
    const o = s.openness;
    this.outLP.frequency.setTargetAtTime(380 * Math.pow(46, o), t, 0.12);
    this.outShelf.gain.setTargetAtTime(-12 * (1 - o), t, 0.12);
    this.outGain.gain.setTargetAtTime(0.32 + 0.68 * o, t, 0.12);
    const rain = s.rain * (0.8 + 0.45 * s.gust);
    this.bedGain.gain.setTargetAtTime(0.5 * rain, t, 0.3);
    this.roarGain.gain.setTargetAtTime(0.06 * rain, t, 0.3);
    this.nearGain.gain.setTargetAtTime((0.08 + 0.42 * s.balcony) * rain, t, 0.2);
    this.metalGain.gain.setTargetAtTime(0.25 * s.balcony * rain, t, 0.2);
    this.puddleGain.gain.setTargetAtTime(0.3 * s.balcony * rain, t, 0.2);
    this.setPos(this.metalPan, s.railPos); this.setPos(this.puddlePan, s.puddlePos);
    // glass: louder the closer you stand to it
    this.setPos(this.glassPan, s.glassPos);
    this.glassGain.gain.setTargetAtTime(0.38 * rain * (1 - 0.5 * s.balcony), t, 0.15);
    this.setPos(this.glassPan2, s.glassPos2);
    this.glassGain2.gain.setTargetAtTime(0.22 * rain, t, 0.15);
    this.trafficGain.gain.setTargetAtTime(0.18 + Math.min(0.5, s.nearPass * 0.25), t, 0.6);
    this.setPos(this.fridgePan, s.fridgePos); this.setPos(this.ptacPan, s.ptacPos);
    if (t > this.nextFridge) { this.fridgeOn = !this.fridgeOn; this.nextFridge = t + (this.fridgeOn ? 120 : 200) + Math.random() * 60; }
    this.fridgeGain.gain.setTargetAtTime(this.fridgeOn ? 0.006 : 0, t, 0.8);

    // the city's occasional voices
    if (t > this.nextHorn) {
      this.nextHorn = t + 8 + Math.random() * 30;
      this.horn(s.streetPoint());
    }
    if (t > this.nextSiren) {
      this.nextSiren = t + 70 + Math.random() * 110;
      this.siren(s.sirenPath());
    }
    for (const S of this.sirens.slice()) {
      const age = t - S.t0;
      if (age > S.dur) { S.gg.gain.setTargetAtTime(0, t, 0.8); S.o1.stop(t + 4); S.o2.stop(t + 4); this.sirens.splice(this.sirens.indexOf(S), 1); continue; }
      const P = S.path.at(age / S.dur);
      this.setPos(S.p, P);
      const d = Math.hypot(P.x - s.pos.x, P.y - s.pos.y, P.z - s.pos.z);
      const vr = S.lastD === null ? 0 : (d - S.lastD) / Math.max(dt, 1e-3);
      S.lastD = d;
      const dop = 343 / (343 + Math.max(-60, Math.min(60, vr)));
      if (age > S.dur * 0.55 && S.mode === 'wail' && Math.random() < 0.002) S.mode = 'yelp';
      const base = S.mode === 'wail' ? 1050 + 400 * Math.sin(TAU * age / 4.4) : 1050 + 380 * Math.sin(TAU * age * 3.2);
      S.o1.frequency.setTargetAtTime(base * dop, t, 0.02); S.o2.frequency.setTargetAtTime(base * dop * 2.003, t, 0.02);
      S.air.frequency.setTargetAtTime(Math.max(900, 14000 * Math.exp(-d / 500)), t, 0.1);
    }
  }

  setMuted(m) { this.muted = m; if (this.ready) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.2); }
}
