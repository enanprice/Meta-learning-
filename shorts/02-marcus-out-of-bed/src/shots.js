// The edit: every shot is a function of time; cuts are tied to word timestamps.
import * as THREE from 'three';
import { clamp, lerp, inv, smooth, ease, easeOut, vnoise } from './lib.js';
import { BED, HEAD_Z } from './tent.js';
import { chunksFor, captions, hook, label, endCard } from './overlay.js';

const TL = window.TIMELINE;
const nrm = w => w.toLowerCase().replace(/[^a-z0-9]/g, '');
const S = i => TL.lines[i].start, E = i => TL.lines[i].end;
const wt = (line, word, k = 0, end = false) => { const ws = TL.words.filter(w => w.line === line && nrm(w.w) === word); const w = ws[Math.min(k, ws.length - 1)]; return end ? w.e : w.s; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAIL = 3.6;

export function buildShots(SETS, ENV) {
  const { tent, world } = SETS;
  const g = world.groundH;
  // sun direction for an equirect HDRI at (azimuth, elevation) in degrees
  const sunDir = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); };
  const SUN = { dawn: sunDir(34.6, 9.7), sunset: sunDir(40.6, 4.7) };

  // camera move between two poses with easing; p = position, l = look-at
  const move = (cam, a, b, u, fov = [35, 35]) => { const k = ease(u); cam.position.lerpVectors(a.p, b.p, k); cam.up.set(0, 1, 0); cam.lookAt(new THREE.Vector3().lerpVectors(a.l, b.l, k)); cam.fov = lerp(fov[0], fov[1], k); cam.updateProjectionMatrix(); };
  const shake = (cam, t, amt) => { cam.position.x += vnoise(t * 11, 1) * amt; cam.position.y += vnoise(t * 13, 2) * amt; };
  const handheld = (cam, t, amt = .004) => { cam.rotateX(vnoise(t * .9, 7) * amt); cam.rotateY(vnoise(t * .8, 9) * amt); };

  function look(o, ctx, x) { // apply common look settings
    const { renderer, renderPass, bokeh, bloom, grade } = ctx;
    renderPass.scene = x.scene;
    renderer.toneMappingExposure = o.exposure ?? 1;
    bokeh.enabled = !!o.dof; if (o.dof) { bokeh.uniforms.focus.value = o.dof[0]; bokeh.uniforms.aperture.value = o.dof[1]; bokeh.uniforms.maxblur.value = o.dof[2] ?? .008; }
    bloom.strength = o.bloom ?? .3; bloom.threshold = o.bloomT ?? .8; bloom.radius = .55;
    grade.uniforms.uTint.value.setRGB(...(o.tint || [1, 1, 1])); grade.uniforms.uLift.value.setRGB(...(o.lift || [0, 0, 0])); grade.uniforms.uVig.value = o.vig ?? .6; grade.uniforms.uGrain.value = o.grain ?? .055;
  }
  function sky(scene, name, o = {}) { const e = ENV[name]; scene.background = e.bg; scene.environment = e.env; scene.backgroundIntensity = o.bg ?? 1; scene.environmentIntensity = o.env ?? 1; scene.backgroundBlurriness = o.blur ?? 0; }
  // tent interior uses the night or dawn sky only for reflections
  const tentLook = (mood) => { const sc = tent.scene; sc.background = mood === 'dawn' ? ENV.qwantani_dawn_puresky.bg : new THREE.Color(0x050608); sc.backgroundIntensity = .3; sc.environment = ENV[mood === 'dawn' ? 'qwantani_dawn_puresky' : 'qwantani_night_puresky'].env; sc.environmentIntensity = mood === 'lamp' ? .05 : mood === 'dawn' ? .25 : .12; sc.fog = null; };
  const worldSun = (dir, col, I, center, half = 30) => { const s = world.sun; s.color.set(col); s.intensity = I; s.target.position.copy(center); s.position.copy(center).addScaledVector(dir, 120); const c = s.shadow.camera; c.left = c.bottom = -half; c.right = c.top = half; c.near = 1; c.far = 300; c.updateProjectionMatrix(); };

  const headCam = (yaw, dist, h, lookY = 0) => { const c = V(BED.x, BED.top + .2, HEAD_Z - .1); return { p: V(c.x + Math.sin(yaw) * dist, c.y + h, c.z + Math.cos(yaw) * dist), l: V(c.x, c.y + lookY, c.z) }; };

  const shots = [
    { name: 'S1 bed hook', s: 0, apply(t, ctx) { // Marcus awake under the blanket, moonlight across his face
      const u = inv(this.s, this.e, t); tentLook('night');
      tent.update(t, { noBreath: false, light: 'night', lamp: 0, present: 1, fold: 0, edge: HEAD_Z - .03, roll: smooth(inv(wt(0, 'bed') - 1.0, wt(0, 'bed', 0, true) + .3, t)) * .32, tilt: 0, sink: 0, doorOpen: 0 });
      move(ctx.camera, { p: V(BED.x + .62, BED.top + .72, HEAD_Z + .22), l: V(BED.x - .02, BED.top + .2, HEAD_Z - .16) }, { p: V(BED.x + .33, BED.top + .43, HEAD_Z - .02), l: V(BED.x - .02, BED.top + .21, HEAD_Z - .16) }, u, [34, 27]); handheld(ctx.camera, t);
      look({ exposure: 1.2, dof: [ctx.camera.position.distanceTo(V(BED.x, BED.top + .25, HEAD_Z - .15)), .0025], bloom: .3, tint: [.92, .97, 1.08], lift: [.01, .015, .03], vig: .65 }, ctx, tent);
    } },
    { name: 'S2 empire statue', s: S(1) - .1, apply(t, ctx) { // "He ruled the most powerful empire on Earth"
      const u = inv(this.s, this.e, t), sc = world.scene, p0 = V(-6.5, g(-6.5, 1.5), 1.5);
      world.statue.position.copy(p0); world.statue.position.y += .9; world.statue.rotation.y = .75; world.statue.visible = true; world.equ.visible = false; world.equPlinth.visible = false;
      sky(sc, 'kloppenheim_06_puresky', { bg: .4, env: .8 }); sc.fog.color.set(0x8a6a60); sc.fog.density = .002;
      worldSun(SUN.sunset, 0xffb070, 3.2, p0, 8); world.hemi.intensity = .25; world.birds.on = false;
      world.update(t, { camera: ctx.camera, snow: .45, fireI: 10, mist: 0 });
      move(ctx.camera, { p: V(p0.x + 1.6, p0.y + .5, p0.z + 3.6), l: V(p0.x, p0.y + 2.4, p0.z) }, { p: V(p0.x + 2.4, p0.y + .3, p0.z + 3.2), l: V(p0.x, p0.y + 2.6, p0.z) }, u, [36, 32]);
      look({ exposure: .8, dof: [3.9, .001], bloom: 0.35, bloomT: .8, tint: [1.04, .98, .94], vig: .6 }, ctx, world);
    } },
    { name: 'S3 camp at night', s: wt(1, 'but') - .15, apply(t, ctx) { // "...in a freezing army tent on the Danube"
      const u = inv(this.s, this.e, t), sc = world.scene;
      world.statue.visible = false; world.equ.visible = false; world.equPlinth.visible = false; world.birds.on = false;
      sky(sc, 'qwantani_night_puresky', { bg: .35, env: .35 }); sc.fog.color.set(0x1a2236); sc.fog.density = .004;
      worldSun(V(-.3, .8, -.5).normalize(), 0x8aa0d0, .5, V(0, 0, 0), 60); world.hemi.intensity = .12; world.hemi.color.set(0x6a80b0);
      world.update(t, { camera: ctx.camera, snow: .9, fireI: 45, mist: .6 });
      move(ctx.camera, { p: V(30, 16, 66), l: V(0, 1, -6) }, { p: V(20, 10, 50), l: V(0, 1.5, -6) }, u, [36, 32]);
      look({ exposure: 1.1, bloom: 0.50, bloomT: .8, tint: [.9, .98, 1.12], lift: [.0, .006, .02], vig: .62 }, ctx, world);
    } },
    { name: 'S4 rolls over', s: wt(1, 'he', 1) - .1, apply(t, ctx) { // "...he just didn't want to get up"
      const u = inv(this.s, this.e, t); tentLook('night');
      tent.update(t, { noBreath: true, light: 'night', lamp: 0, present: 1, fold: 0, edge: HEAD_Z - .03, cover: smooth(inv(.3, .9, u)) * .5, roll: lerp(.1, -.55, ease(inv(.1, .75, u))), tilt: 0, sink: smooth(u) * .6, doorOpen: 0 });
      const c = V(BED.x, BED.top, HEAD_Z + .5);
      move(ctx.camera, { p: V(c.x + .55, c.y + 1.15, c.z + .55), l: V(c.x, c.y + .1, c.z - .45) }, { p: V(c.x + .45, c.y + .95, c.z + .35), l: V(c.x, c.y + .1, c.z - .5) }, u, [40, 38]);
      look({ exposure: 1.4, dof: [1.6, .002], bloom: .35, tint: [.9, .96, 1.1], lift: [.0, .01, .025], vig: .7 }, ctx, tent);
    } },
    { name: 'S5 writing desk', s: S(2) - .15, apply(t, ctx) { // "So he argued with himself. And he wrote the argument down."
      const u = inv(this.s, this.e, t); tentLook('lamp');
      tent.update(t, { noBreath: false, light: 'lamp', lamp: 1, present: 0, fold: .6, edge: HEAD_Z + .2, doorOpen: 0 });
      tent.parchTex.write(lerp(40, 260, smooth(inv(this.s + .4, this.e - .2, t))));
      const d = tent.desk.position, P = V(d.x - .08, .77, d.z + .04);
      move(ctx.camera, { p: V(P.x - .55, P.y + .32, P.z + .75), l: V(P.x - .05, P.y, P.z - .02) }, { p: V(P.x - .16, P.y + .42, P.z + .36), l: V(P.x + .02, P.y, P.z - .01) }, u, [34, 30]); handheld(ctx.camera, t, .003);
      const fd = ctx.camera.position.distanceTo(P);
      look({ exposure: .85, dof: [fd, .0012, .006], bloom: 0.30, bloomT: .8, tint: [1.08, .98, .86], vig: .72 }, ctx, tent);
    } },
    { name: 'S6 dawn, first quote', s: S(3) - .2, apply(t, ctx) { // "At dawn, when you don't want to get up..."
      const u = inv(this.s, this.e, t); tentLook('dawn');
      tent.update(t, { noBreath: false, light: 'dawn', lamp: 0, present: 1, fold: 0, edge: HEAD_Z - .03, roll: lerp(-.45, .2, smooth(inv(wt(3, 'tell') - .3, wt(3, 'rising', 0, true), t))), tilt: 0, sink: .3, doorOpen: .08 });
      move(ctx.camera, headCam(2.2, 1.1, .45), headCam(1.55, .85, .4), u, [32, 30]); handheld(ctx.camera, t);
      look({ exposure: 1.1, dof: [ctx.camera.position.distanceTo(V(BED.x, BED.top + .2, HEAD_Z)), .003], bloom: 0.50, bloomT: .8, tint: [1.06, 1.0, .95], vig: .62 }, ctx, tent);
    } },
    { name: 'S7 under the blankets', s: S(4) - .15, apply(t, ctx) { // "Or were you made for this? To lie under the blankets and stay warm?"
      const u = inv(this.s, this.e, t); tentLook('dawn');
      tent.update(t, { noBreath: false, light: 'dawn', lamp: 0, present: 1, fold: 0, edge: HEAD_Z - .03, roll: .15, tilt: 0, sink: .4, doorOpen: .05 });
      const z = lerp(.2, -.35, ease(u));
      move(ctx.camera, { p: V(BED.x + .7, BED.top + .32, .35), l: V(BED.x, BED.top + .15, -.2) }, { p: V(BED.x + .6, BED.top + .3, -.05), l: V(BED.x, BED.top + .18, HEAD_Z + .1) }, u, [30, 28]);
      const focus = lerp(.9, ctx.camera.position.distanceTo(V(BED.x, BED.top + .2, HEAD_Z)), smooth(inv(.3, .8, u)));
      look({ exposure: 1.15, dof: [focus, .005], bloom: .45, tint: [1.05, 1.0, .94], vig: .66 }, ctx, tent);
    } },
    { name: 'S8 nicer in here', s: S(5) - .1, apply(t, ctx) { // "But it's nicer in here." — he burrows down
      const u = inv(this.s, this.e, t); tentLook('dawn');
      tent.update(t, { noBreath: false, light: 'dawn', lamp: 0, present: 1, fold: 0, edge: HEAD_Z - .03 - ease(inv(.05, .7, u)) * .09, cover: ease(inv(.05, .7, u)), roll: lerp(.15, -.3, ease(inv(0, .8, u))), tilt: 0, sink: .4 + u * .6, doorOpen: .02 });
      move(ctx.camera, headCam(1.3, .6, .28, .05), headCam(1.4, .48, .2, .05), u, [30, 30]);
      look({ exposure: 1.0, dof: [.5, .004], bloom: .4, tint: [1.08, 1.0, .9], lift: [.02, .012, .0], vig: .72 }, ctx, tent);
    } },
    { name: 'S9 the door blows open', s: S(6) - .1, apply(t, ctx) { // "So you were born to feel nice? Not to act?"
      const u = inv(this.s, this.e, t); tentLook('dawn');
      const open = easeOut(inv(this.s + .05, this.s + .6, t));
      tent.update(t, { noBreath: false, light: 'dawn', lamp: 0, present: 1, fold: 0, edge: HEAD_Z - .1, cover: 1 - ease(inv(.2, .7, u)), roll: lerp(-.3, .25, ease(inv(.2, .7, u))), tilt: 0, sink: .8, doorOpen: open });
      move(ctx.camera, { p: V(BED.x - .1, BED.top + .9, HEAD_Z - .45), l: V(.6, 1.1, 2.3) }, { p: V(BED.x - .05, BED.top + .8, HEAD_Z - .3), l: V(.55, 1.05, 2.3) }, u, [40, 36]); shake(ctx.camera, t, .012 * (1 - u));
      look({ exposure: 1.0 + open * .15, bloom: 0.50, bloomT: .8, tint: [1.0, 1.0, 1.04], vig: .55 }, ctx, tent);
    } },
    { name: 'S10 birds at sunrise', s: S(7) - .15, apply(t, ctx) { // "Look at the birds, the ants, the bees..."
      const u = inv(this.s, this.e, t), sc = world.scene;
      world.statue.visible = false; world.equ.visible = false; world.equPlinth.visible = false;
      sky(sc, 'qwantani_dawn_puresky', { bg: .38, env: .75 }); sc.fog.color.set(0xa88878); sc.fog.density = .0018;
      const P = V(10, -.6, 52); worldSun(SUN.dawn, 0xffc890, 3.0, P, 40); world.hemi.intensity = .3; world.hemi.color.set(0xb0b8d8);
      world.birds.on = true; world.birds.t0 = this.s + .5; world.birds.origin.set(24, -.9, 62); world.birds.dir.set(-1, .28, -.15).normalize();
      world.update(t, { camera: ctx.camera, snow: .25, fireI: 8, mist: .7 });
      move(ctx.camera, { p: V(-4, .6, 38.5), l: V(30, 3.5, 70) }, { p: V(-2, 1.0, 39.5), l: V(22, 6.5, 66) }, u, [40, 38]); handheld(ctx.camera, t, .003);
      look({ exposure: .4, bloom: 0.25, bloomT: .85, tint: [1.04, .99, .95], vig: .55 }, ctx, world);
    } },
    { name: 'S11 he got up', s: S(8) - .15, apply(t, ctx) { // "Then he got up." — blanket thrown back, the bed empty
      const u = inv(this.s, this.e, t); tentLook('dawn');
      const k = easeOut(inv(this.s + .1, this.s + .7, t));
      tent.update(t, { noBreath: false, light: 'dawn', lamp: 0, present: 0, fold: k, edge: HEAD_Z + .12, doorOpen: 1 });
      move(ctx.camera, { p: V(BED.x + .35, 1.5, BED.z1 + .25), l: V(BED.x, BED.top, HEAD_Z + .35) }, { p: V(BED.x + .3, 1.42, BED.z1 + .05), l: V(BED.x, BED.top, HEAD_Z + .3) }, u, [38, 36]);
      look({ exposure: 1.05, bloom: 0.50, bloomT: .8, tint: [1.05, 1.0, .95], vig: .6 }, ctx, tent);
    } },
    { name: 'S12 out into the cold', s: wt(8, 'not') - .12, apply(t, ctx) { // "Not because he felt like it. Because it was the work."
      const u = inv(this.s, this.e, t), sc = world.scene;
      const p0 = V(-4, g(-4, 1.5), 1.5); world.statue.position.copy(p0); world.statue.position.y += .9; world.statue.rotation.y = .97; world.statue.visible = true;
      world.equ.visible = false; world.equPlinth.visible = false; world.birds.on = false;
      sky(sc, 'qwantani_dawn_puresky', { bg: .38, env: .75 }); sc.fog.color.set(0xa08070); sc.fog.density = .0025;
      worldSun(SUN.dawn, 0xffc890, 3.4, p0, 10); world.hemi.intensity = .25;
      world.update(t, { camera: ctx.camera, snow: .55, fireI: 12, mist: .3 });
      move(ctx.camera, { p: V(p0.x - 2.6, p0.y + 1.2, p0.z - 3.4), l: V(p0.x + .4, p0.y + 2.0, p0.z + 1) }, { p: V(p0.x - 1.7, p0.y + 1.3, p0.z - 2.6), l: V(p0.x + .5, p0.y + 2.1, p0.z + 1.2) }, u, [36, 34]); handheld(ctx.camera, t, .003);
      look({ exposure: .44, dof: [3.2, .0012], bloom: 0.25, bloomT: .85, tint: [1.05, .99, .94], vig: .6 }, ctx, world);
    } },
    { name: 'S13 the emperor at sunrise', s: S(9) - .15, apply(t, ctx) { // "The most powerful man in the world had to win that argument every morning. So do you."
      const u = inv(this.s, this.e, t), sc = world.scene;
      const p0 = V(-6, g(-6, 36), 36); world.equPlinth.position.set(p0.x, p0.y + .2, p0.z); world.equPlinth.rotation.y = 2.54; world.equ.position.set(p0.x, p0.y + 1.0, p0.z); world.equ.rotation.y = 2.54; world.equ.visible = world.equPlinth.visible = true;
      world.statue.visible = false; world.birds.on = false;
      sky(sc, 'qwantani_dawn_puresky', { bg: .38, env: .75 }); sc.fog.color.set(0xa88878); sc.fog.density = .002;
      worldSun(SUN.dawn, 0xffc890, 3.4, p0, 12); world.hemi.intensity = .25;
      world.update(t, { camera: ctx.camera, snow: .3, fireI: 8, mist: .6 });
      move(ctx.camera, { p: V(p0.x - 9, p0.y + 3.2, p0.z - 4.5), l: V(p0.x, p0.y + 3.4, p0.z) }, { p: V(p0.x - 14, p0.y + 5, p0.z - 9), l: V(p0.x + 2, p0.y + 3.4, p0.z + 2) }, u, [36, 40]);
      look({ exposure: .42, bloom: 0.25, bloomT: .85, tint: [1.05, .99, .93], vig: .58 }, ctx, world);
    } },
  ];
  const duration = TL.duration + TAIL;
  shots.forEach((s, i) => { s.e = i + 1 < shots.length ? shots[i + 1].s : duration; });
  const at = t => shots.find(s => t >= s.s && t < s.e) || shots[shots.length - 1];
  const chunks = chunksFor(TL, [0]);
  function overlay(ctx, t) {
    hook(ctx, t, TL, shots[1].s);
    captions(ctx, t, chunks);
    const quote = t > S(3) - .2 && t < E(7) + .3; if (quote) label(ctx, 'MEDITATIONS  ·  5.1', 1080 / 2, 1190, { size: 25, a: clamp((t - S(3) + .2) / .5) * clamp((E(7) + .3 - t) / .4) * .85, col: [244, 214, 160], track: .3 });
    if (t > TL.duration + .3) endCard(ctx, t, TL.duration + .3);
    const f = Math.max(1 - clamp(t / .3), clamp((t - (duration - .8)) / .8)); if (f > 0) { ctx.fillStyle = `rgba(0,0,0,${f})`; ctx.fillRect(0, 0, 1080, 1920); }
  }
  return { list: shots, at, duration, overlay };
}
