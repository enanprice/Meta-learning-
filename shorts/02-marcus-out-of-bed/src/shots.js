// The edit: every shot is a function of time; cuts are tied to word timestamps.
import * as THREE from 'three';
import { clamp, lerp, inv, smooth, ease, easeOut, vnoise } from './lib.js';
import { BED, HEAD_Z } from './tent.js';
import { chunksFor, captions, hook, label, endCard } from './overlay.js';
import { walkPose, walkPrints, mixPose } from './marcus.js';

const TL = window.TIMELINE;
const nrm = w => w.toLowerCase().replace(/[^a-z0-9]/g, '');
const S = i => TL.lines[i].start, E = i => TL.lines[i].end;
const wt = (line, word, k = 0, end = false) => { const ws = TL.words.filter(w => w.line === line && nrm(w.w) === word); const w = ws[Math.min(k, ws.length - 1)]; return end ? w.e : w.s; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAIL = 3.4;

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

  // ---------- Marcus (rigged) ----------
  const M = SETS.marcus;
  const useMarcus = (scene, on = true, pen = false) => { if (M.root.parent !== scene) scene.add(M.root); M.root.visible = on; M.pen.visible = pen; };
  const hideMarcus = () => { M.root.visible = false; };
  const PI = Math.PI;
  const LIE = (o = {}) => ({ hip: V(BED.x, BED.top + .07, HEAD_Z + .63), lean: -PI / 2, headPitch: .28, headYaw: o.turn || 0, kneePole: V(0, 1, .2),
    feet: [{ p: V(BED.x + .1, BED.top + .08, HEAD_Z + 1.42), pitch: -1.35 }, { p: V(BED.x - .1, BED.top + .08, HEAD_Z + 1.42), pitch: -1.35 }],
    hands: [{ p: V(BED.x + .22, BED.top + .13, HEAD_Z + .78), pole: V(1, .3, -.2) }, { p: V(BED.x - .22, BED.top + .13, HEAD_Z + .78), pole: V(-1, .3, -.2) }] });
  const SITUP = () => ({ hip: V(BED.x, BED.top + .1, HEAD_Z + .66), lean: .22, chest: .12, headPitch: .15, kneePole: V(0, 1, .2),
    feet: [{ p: V(BED.x + .11, BED.top + .08, HEAD_Z + 1.44), pitch: -1.1 }, { p: V(BED.x - .11, BED.top + .08, HEAD_Z + 1.44), pitch: -1.1 }],
    hands: [{ p: V(BED.x + .26, BED.top + .06, HEAD_Z + .5), pole: V(1, 0, -1) }, { p: V(BED.x - .26, BED.top + .06, HEAD_Z + .5), pole: V(-1, 0, -1) }] });
  const EDGE = () => ({ hip: V(BED.x + .26, BED.top + .1, HEAD_Z + .78), yaw: PI / 2, lean: .3, chest: .1, headPitch: .35, kneePole: V(1, 0, 0),
    feet: [{ p: V(BED.x + .74, .1, HEAD_Z + .66) }, { p: V(BED.x + .74, .1, HEAD_Z + .9) }],
    hands: [{ p: V(BED.x + .6, BED.top + .1, HEAD_Z + .62), pole: V(0, -.3, -1) }, { p: V(BED.x + .6, BED.top + .1, HEAD_Z + .94), pole: V(0, -.3, 1) }] });
  const STAND = (yaw = PI / 2) => ({ hip: V(BED.x + .7, .965, HEAD_Z + .78), yaw, lean: .02, headPitch: -.05, kneePole: V(Math.sin(yaw), 0, Math.cos(yaw)),
    feet: [{ p: V(BED.x + .72, .1, HEAD_Z + .68), yaw: yaw - PI / 2 }, { p: V(BED.x + .72, .1, HEAD_Z + .9), yaw: yaw - PI / 2 }] });
  const arc = (P, k, lift) => { P.feet.forEach(f => { f.p.y += Math.sin(PI * k) * lift; }); return P; };
  const DESK = (t) => { const d = tent.desk.position, stroke = (t * .9) % 1, lineN = Math.floor(t * .9) % 4;
    const hx = d.x - .12 + stroke * .16 + Math.sin(t * 21) * .004, hz = d.z + .02 + lineN * .035, lift = stroke > .9 ? .02 : 0;
    return { hip: V(d.x - .09, .56, d.z + .5), yaw: PI, lean: .4, chest: .14, headPitch: .42, headYaw: -.08 + (stroke - .5) * .1, kneePole: V(0, 0, -1),
      feet: [{ p: V(d.x - .22, .1, d.z + .2), yaw: 0 }, { p: V(d.x + .04, .1, d.z + .18), yaw: 0 }],
      hands: [{ p: V(d.x - .28, .79, d.z + .1), pole: V(-.5, -1, .5) }, { p: V(hx, .79 + lift, hz), pole: V(.6, -1, .4) }] }; };

  const shots = [
    { name: 'S1 bed hook', s: 0, apply(t, ctx) { // the hook: Marcus awake under the blanket, moonlight across his face
      const u = inv(this.s, this.e, t); tentLook('night'); hideMarcus();
      tent.update(t, { rig: false, heap: 0, light: 'night', lamp: 0, present: 1, fold: 0, edge: HEAD_Z - .03, roll: smooth(inv(wt(0, 'bed') - 1.0, wt(0, 'bed', 0, true) + .3, t)) * .32, tilt: 0, sink: 0, doorOpen: 0, noBreath: false });
      move(ctx.camera, { p: V(BED.x + .62, BED.top + .72, HEAD_Z + .22), l: V(BED.x - .02, BED.top + .2, HEAD_Z - .16) }, { p: V(BED.x + .33, BED.top + .43, HEAD_Z - .02), l: V(BED.x - .02, BED.top + .21, HEAD_Z - .16) }, u, [34, 27]); handheld(ctx.camera, t);
      look({ exposure: 1.2, dof: [ctx.camera.position.distanceTo(V(BED.x, BED.top + .25, HEAD_Z - .15)), .0025], bloom: .3, tint: [.92, .97, 1.08], lift: [.01, .015, .03], vig: .65 }, ctx, tent);
    } },
    { name: 'S2 empire statue', s: S(1) - .1, apply(t, ctx) { // "He ruled the most powerful empire on Earth" — the statue on a rock, low angle, sunset
      const u = inv(this.s, this.e, t), sc = world.scene, p0 = V(-5.5, g(-5.5, 1.5), 1.5); hideMarcus(); world.setPrints([], 0);
      world.plinth.visible = true; world.plinth.position.set(p0.x, p0.y - .05, p0.z); world.statue.position.set(p0.x, p0.y + .5, p0.z); world.statue.rotation.y = .75; world.statue.visible = true; world.equ.visible = false; world.equPlinth.visible = false;
      sky(sc, 'kloppenheim_06_puresky', { bg: .4, env: .8 }); sc.fog.color.set(0x8a6a60); sc.fog.density = .002;
      worldSun(SUN.sunset, 0xffb070, 3.2, p0, 8); world.hemi.intensity = .25; world.birds.on = false;
      world.update(t, { camera: ctx.camera, snow: .45, fireI: 10, mist: 0 });
      move(ctx.camera, { p: V(p0.x + 1.7, p0.y + .35, p0.z + 3.6), l: V(p0.x, p0.y + 2.0, p0.z) }, { p: V(p0.x + 2.5, p0.y + .25, p0.z + 3.1), l: V(p0.x, p0.y + 2.2, p0.z) }, u, [36, 32]);
      look({ exposure: .8, dof: [3.9, .001], bloom: .35, bloomT: .8, tint: [1.04, .98, .94], vig: .6 }, ctx, world);
    } },
    { name: 'S3 camp at night', s: wt(1, 'but') - .15, apply(t, ctx) { // "...in a freezing army tent on the Danube" — eye level, down a lane of tents
      const u = inv(this.s, this.e, t), sc = world.scene; hideMarcus(); world.setPrints([], 0);
      world.statue.visible = false; world.plinth.visible = false; world.equ.visible = false; world.equPlinth.visible = false; world.birds.on = false;
      sky(sc, 'qwantani_night_puresky', { bg: .2, env: .35 }); sc.fog.color.set(0x1a2236); sc.fog.density = .012;
      worldSun(V(-.3, .8, -.5).normalize(), 0x8aa0d0, .45, V(0, 0, 6), 25); world.hemi.intensity = .14; world.hemi.color.set(0x6a80b0);
      world.update(t, { camera: ctx.camera, snow: .9, fireI: 45, mist: .2 });
      move(ctx.camera, { p: V(-31, 1.75, 2.3), l: V(0, 1.6, -1.5) }, { p: V(-22.5, 1.65, 2.0), l: V(0, 1.6, -2.5) }, u, [38, 34]); handheld(ctx.camera, t, .003);
      look({ exposure: 1.35, bloom: .5, bloomT: .72, tint: [.9, .98, 1.12], lift: [.0, .006, .02], vig: .62 }, ctx, world);
    } },
    { name: 'S4 turns away', s: wt(1, 'he', 1) - .1, apply(t, ctx) { // "...he just didn't want to get up" — he turns from the light, pulls the blanket up
      const u = inv(this.s, this.e, t); tentLook('night'); hideMarcus();
      tent.update(t, { rig: false, heap: 0, noBreath: false, light: 'night', lamp: 0, present: 1, fold: 0, edge: HEAD_Z - .03, cover: smooth(inv(.3, .9, u)) * .5, roll: lerp(.15, -.55, ease(inv(.05, .7, u))), tilt: 0, sink: smooth(u) * .6, doorOpen: 0 });
      move(ctx.camera, { p: V(BED.x + .95, BED.top + .3, HEAD_Z + .05), l: V(BED.x, BED.top + .2, HEAD_Z - .12) }, { p: V(BED.x + .8, BED.top + .26, HEAD_Z + .0), l: V(BED.x, BED.top + .19, HEAD_Z - .13) }, u, [30, 28]);
      look({ exposure: 1.3, dof: [.85, .0025], bloom: .3, tint: [.9, .96, 1.1], lift: [.0, .01, .025], vig: .68 }, ctx, tent);
    } },
    { name: 'S5 the philosopher writes', s: S(2) - .15, apply(t, ctx) { // "So the philosopher argued with himself." — Marcus at the desk by lamplight
      const u = inv(this.s, this.e, t); tentLook('lamp'); useMarcus(tent.scene, true, true);
      tent.update(t, { rig: true, heap: .0, light: 'lamp', lamp: 1, present: 0, fold: 0, edge: HEAD_Z - .03, doorOpen: 0, noBreath: true });
      M.pose(DESK(t)); tent.parchTex.write(lerp(20, 90, u));
      const d = tent.desk.position;
      move(ctx.camera, { p: V(d.x - .62, 1.28, d.z - .82), l: V(d.x - .06, 1.02, d.z + .35) }, { p: V(d.x - .5, 1.22, d.z - .7), l: V(d.x - .06, 1.04, d.z + .38) }, u, [40, 36]); handheld(ctx.camera, t, .003);
      look({ exposure: .95, dof: [ctx.camera.position.distanceTo(V(d.x - .09, 1.2, d.z + .45)), .0014], bloom: .35, bloomT: .85, tint: [1.08, .98, .86], vig: .7 }, ctx, tent);
    } },
    { name: 'S5b the argument, written down', s: wt(2, 'and') - .12, apply(t, ctx) { // "And he wrote the argument down." — his hand and the Greek
      const u = inv(this.s, this.e, t); tentLook('lamp'); useMarcus(tent.scene, true, true);
      tent.update(t, { rig: true, heap: 0, light: 'lamp', lamp: 1, present: 0, fold: 0, edge: HEAD_Z - .03, doorOpen: 0, noBreath: true });
      M.pose(DESK(t)); tent.parchTex.write(lerp(90, 260, smooth(u)));
      const d = tent.desk.position, P = V(d.x - .06, .77, d.z + .06);
      move(ctx.camera, { p: V(P.x - .46, P.y + .5, P.z + .28), l: V(P.x + .02, P.y, P.z - .02) }, { p: V(P.x - .38, P.y + .43, P.z + .22), l: V(P.x + .02, P.y, P.z - .02) }, u, [36, 32]); handheld(ctx.camera, t, .002);
      look({ exposure: .9, dof: [ctx.camera.position.distanceTo(P), .0015, .006], bloom: .3, bloomT: .9, tint: [1.08, .98, .86], vig: .72 }, ctx, tent);
    } },
    { name: 'S6 dawn, first quote', s: S(3) - .2, apply(t, ctx) { // "At dawn, when you don't want to get up..."
      const u = inv(this.s, this.e, t); tentLook('dawn'); hideMarcus();
      tent.update(t, { rig: false, heap: 0, noBreath: false, light: 'dawn', lamp: 0, present: 1, fold: 0, edge: HEAD_Z - .03, roll: lerp(-.45, .2, smooth(inv(wt(3, 'tell') - .3, wt(3, 'rising', 0, true), t))), tilt: 0, sink: .3, doorOpen: .08 });
      move(ctx.camera, headCam(2.2, 1.1, .45), headCam(1.55, .85, .4), u, [32, 30]); handheld(ctx.camera, t);
      look({ exposure: 1.1, dof: [ctx.camera.position.distanceTo(V(BED.x, BED.top + .2, HEAD_Z)), .003], bloom: .45, bloomT: .8, tint: [1.06, 1.0, .95], vig: .62 }, ctx, tent);
    } },
    { name: 'S7 under the blankets', s: S(4) - .15, apply(t, ctx) { // "Or were you made for this? To lie under the blankets and stay warm?" — at mattress level, the brazier glowing
      const u = inv(this.s, this.e, t); tentLook('dawn'); hideMarcus();
      tent.update(t, { rig: false, heap: 0, noBreath: true, light: 'dawn', lamp: 0, present: 1, fold: 0, edge: HEAD_Z - .03, cover: smooth(inv(.4, .9, u)) * .4, roll: .15, tilt: 0, sink: .4 + u * .2, doorOpen: .05 });
      move(ctx.camera, { p: V(BED.x + 1.35, BED.top + .28, HEAD_Z + 1.25), l: V(BED.x, BED.top + .2, HEAD_Z + .2) }, { p: V(BED.x + 1.05, BED.top + .24, HEAD_Z + .75), l: V(BED.x, BED.top + .2, HEAD_Z - .05) }, u, [34, 30]);
      look({ exposure: 1.1, dof: [ctx.camera.position.distanceTo(V(BED.x, BED.top + .2, HEAD_Z)), .0035], bloom: .45, bloomT: .78, tint: [1.05, 1.0, .94], vig: .66 }, ctx, tent);
    } },
    { name: 'S8 nicer in here', s: S(5) - .1, apply(t, ctx) { // "But it's nicer in here." — he burrows down
      const u = inv(this.s, this.e, t); tentLook('dawn'); hideMarcus();
      tent.update(t, { rig: false, heap: 0, noBreath: false, light: 'dawn', lamp: 0, present: 1, fold: 0, edge: HEAD_Z - .03 - ease(inv(.05, .7, u)) * .09, cover: ease(inv(.05, .7, u)), roll: lerp(.15, -.3, ease(inv(0, .8, u))), tilt: 0, sink: .4 + u * .6, doorOpen: .02 });
      move(ctx.camera, headCam(1.3, .6, .28, .05), headCam(1.4, .48, .2, .05), u, [30, 30]);
      look({ exposure: 1.0, dof: [.5, .004], bloom: .4, bloomT: .8, tint: [1.08, 1.0, .9], lift: [.02, .012, .0], vig: .72 }, ctx, tent);
    } },
    { name: 'S9 the door blows open', s: S(6) - .1, apply(t, ctx) { // "So you were born to feel nice? Not to act?" — over his head, the flap bursts open
      const u = inv(this.s, this.e, t); tentLook('dawn'); hideMarcus();
      const open = easeOut(inv(this.s + .05, this.s + .6, t));
      tent.update(t, { rig: false, heap: 0, noBreath: false, light: 'dawn', lamp: 0, present: 1, fold: 0, edge: HEAD_Z - .1, cover: 1 - ease(inv(.2, .7, u)), roll: lerp(-.3, .35, ease(inv(.15, .6, u))), tilt: 0, sink: .8, doorOpen: open });
      move(ctx.camera, { p: V(BED.x - .05, BED.top + .55, HEAD_Z - .55), l: V(.55, 1.0, 2.3) }, { p: V(BED.x - .02, BED.top + .5, HEAD_Z - .45), l: V(.55, 1.0, 2.3) }, u, [42, 38]); shake(ctx.camera, t, .01 * (1 - u));
      const focus = lerp(.6, 3.6, smooth(inv(.1, .45, u)));
      look({ exposure: 1.0 + open * .1, dof: [focus, .002], bloom: .5, bloomT: .75, tint: [1.0, 1.0, 1.04], vig: .55 }, ctx, tent);
    } },
    { name: 'S10 birds at sunrise', s: S(7) - .15, apply(t, ctx) { // "Look at the birds, the ants, the bees..."
      const u = inv(this.s, this.e, t), sc = world.scene; hideMarcus(); world.setPrints([], 0);
      world.statue.visible = false; world.plinth.visible = false; world.equ.visible = false; world.equPlinth.visible = false;
      sky(sc, 'qwantani_dawn_puresky', { bg: .38, env: .75 }); sc.fog.color.set(0xa88878); sc.fog.density = .0018;
      const P = V(10, -.6, 52); worldSun(SUN.dawn, 0xffc890, 3.0, P, 40); world.hemi.intensity = .3; world.hemi.color.set(0xb0b8d8);
      world.birds.on = true; world.birds.t0 = this.s + .5; world.birds.origin.set(24, -.9, 62); world.birds.dir.set(-1, .28, -.15).normalize();
      world.update(t, { camera: ctx.camera, snow: .25, fireI: 8, mist: .7 });
      move(ctx.camera, { p: V(-4, .6, 38.5), l: V(30, 3.5, 70) }, { p: V(-2, 1.0, 39.5), l: V(22, 6.5, 66) }, u, [40, 38]); handheld(ctx.camera, t, .003);
      look({ exposure: .4, bloom: .25, bloomT: .85, tint: [1.04, .99, .95], vig: .55 }, ctx, world);
    } },
    { name: 'S11 he gets up', s: S(8) - .3, apply(t, ctx) { // "Then he got up. Not because he felt like it." — blanket off, sits up, turns, stands
      const u = inv(this.s, this.e, t); tentLook('dawn'); useMarcus(tent.scene);
      const t0 = this.s, heap = smooth(inv(t0 + .15, t0 + .75, t));
      const k1 = ease(inv(t0 + .35, t0 + 1.45, t)), k2 = ease(inv(t0 + 1.45, t0 + 2.45, t)), k3 = ease(inv(t0 + 2.45, t0 + 3.3, t)), k4 = smooth(inv(t0 + 3.2, t0 + 4.2, t));
      let P = mixPose(LIE({ turn: .15 }), SITUP(), k1);
      if (k2 > 0) P = arc(mixPose(SITUP(), EDGE(), k2), k2, .12);
      if (k3 > 0) P = mixPose(EDGE(), STAND(), k3);
      if (k4 > 0) P = mixPose(STAND(), STAND(.25), k4); // turns toward the door
      P.hip.y += Math.sin(t * 1.4) * .004; M.pose(P);
      tent.update(t, { rig: true, heap, mouth: M.mouth(), light: 'dawn', lamp: 0, present: 1 - heap, fold: 0, edge: HEAD_Z - .03, doorOpen: .55, noBreath: false });
      const hp = P.hip;
      move(ctx.camera, { p: V(BED.x + 1.45, 1.18, HEAD_Z + 2.05), l: V(BED.x + .2, .78, HEAD_Z + .75) }, { p: V(BED.x + 1.5, 1.3, HEAD_Z + 2.2), l: V(hp.x, 1.0, HEAD_Z + .8) }, u, [42, 44]); handheld(ctx.camera, t, .003);
      look({ exposure: .72, dof: [ctx.camera.position.distanceTo(hp), .0012], bloom: .3, bloomT: .85, tint: [1.05, 1.0, .95], vig: .6 }, ctx, tent);
    } },
    { name: 'S12 out into the cold', s: wt(8, 'because', 1) - .15, apply(t, ctx) { // "Because it was the work." — he walks out of the tent into the dawn
      const u = inv(this.s, this.e, t), sc = world.scene; useMarcus(sc);
      world.statue.visible = false; world.plinth.visible = false; world.equ.visible = false; world.equPlinth.visible = false; world.birds.on = false;
      const yaw = .97, start = V(1.5, g(1.5, .2), .2), lt = t - this.s + .3;
      const P = walkPose(lt, { start, yaw, groundY: start.y }); M.pose(P); world.setPrints(walkPrints(lt, { start, yaw }), yaw);
      sky(sc, 'qwantani_dawn_puresky', { bg: .28, env: .75 }); sc.fog.color.set(0xa08070); sc.fog.density = .0025;
      worldSun(SUN.dawn, 0xffc890, 3.4, P.hip, 10); world.hemi.intensity = .28;
      world.update(t, { camera: ctx.camera, snow: .5, fireI: 12, mist: .3 });
      const fwd = V(Math.sin(yaw), 0, Math.cos(yaw)), side = V(Math.cos(yaw), 0, -Math.sin(yaw));
      const c0 = P.hip.clone().addScaledVector(fwd, -2.9).addScaledVector(side, -.55).setY(P.hip.y + .45), c1 = P.hip.clone().addScaledVector(fwd, -2.4).addScaledVector(side, -.45).setY(P.hip.y + .4);
      move(ctx.camera, { p: c0, l: P.hip.clone().addScaledVector(fwd, 2).setY(P.hip.y + .45) }, { p: c1, l: P.hip.clone().addScaledVector(fwd, 2).setY(P.hip.y + .45) }, u, [42, 40]); handheld(ctx.camera, t, .004);
      look({ exposure: .4, dof: [ctx.camera.position.distanceTo(P.hip), .0012], bloom: .3, bloomT: .85, tint: [1.05, .99, .94], vig: .6 }, ctx, world);
    } },
    { name: 'S13 the philosopher-king', s: S(9) - .15, apply(t, ctx) { // "That's what made him a philosopher-king. Not the title." — at the river, facing the sun
      const u = inv(this.s, this.e, t), sc = world.scene; useMarcus(sc); world.setPrints([], 0);
      world.statue.visible = false; world.plinth.visible = false; world.equ.visible = false; world.equPlinth.visible = false; world.birds.on = false;
      const yaw = .97, base = V(4, g(4, 39.5), 39.5), br = Math.sin(t * 1.3) * .006;
      const fwd = V(Math.sin(yaw), 0, Math.cos(yaw)), side = V(Math.cos(yaw), 0, -Math.sin(yaw));
      M.pose({ hip: base.clone().setY(base.y + .965 + br), yaw, lean: .0, chest: -.02 + br, headPitch: -.12, headYaw: Math.sin(t * .3) * .05, kneePole: fwd,
        feet: [{ p: base.clone().addScaledVector(side, .12).setY(base.y + .1), yaw: -.1 }, { p: base.clone().addScaledVector(side, -.12).addScaledVector(fwd, .08).setY(base.y + .1), yaw: .1 }] });
      sky(sc, 'qwantani_dawn_puresky', { bg: .4, env: .75 }); sc.fog.color.set(0xa88878); sc.fog.density = .002;
      worldSun(SUN.dawn, 0xffc890, 3.4, base, 10); world.hemi.intensity = .26;
      world.update(t, { camera: ctx.camera, snow: .2, fireI: 8, mist: .6 });
      const ang = lerp(PI - .55, PI - .3, ease(u)), r = lerp(3.4, 2.9, ease(u));
      const cp = base.clone().add(V(Math.sin(yaw + ang) * r, 1.45, Math.cos(yaw + ang) * r));
      const tgt = base.clone().addScaledVector(fwd, 1.1).setY(base.y + 1.25);
      move(ctx.camera, { p: cp, l: tgt }, { p: cp, l: tgt }, u, [38, 36]);
      look({ exposure: .4, dof: [r, .0012], bloom: .3, bloomT: .85, tint: [1.05, .99, .93], vig: .6 }, ctx, world);
    } },
    { name: 'S14 the emperor at sunrise', s: wt(9, 'winning') - .15, apply(t, ctx) { // "Winning that argument, every morning. Now go win yours."
      const u = inv(this.s, this.e, t), sc = world.scene; hideMarcus(); world.setPrints([], 0);
      const p0 = V(-6, g(-6, 36), 36); world.equPlinth.position.set(p0.x, p0.y - .1, p0.z); world.equPlinth.rotation.y = 2.54; world.equ.position.set(p0.x, p0.y + .85, p0.z); world.equ.rotation.y = 2.54; world.equ.visible = world.equPlinth.visible = true;
      world.statue.visible = false; world.plinth.visible = false; world.birds.on = false;
      sky(sc, 'qwantani_dawn_puresky', { bg: .38, env: .75 }); sc.fog.color.set(0xa88878); sc.fog.density = .002;
      worldSun(SUN.dawn, 0xffc890, 3.4, p0, 12); world.hemi.intensity = .25;
      world.update(t, { camera: ctx.camera, snow: .3, fireI: 8, mist: .6 });
      move(ctx.camera, { p: V(p0.x - 9, p0.y + 2.4, p0.z - 4.5), l: V(p0.x, p0.y + 3.2, p0.z) }, { p: V(p0.x - 14, p0.y + 5, p0.z - 9), l: V(p0.x + 2, p0.y + 3.2, p0.z + 2) }, u, [36, 40]);
      look({ exposure: .42, bloom: .25, bloomT: .85, tint: [1.05, .99, .93], vig: .58 }, ctx, world);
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
