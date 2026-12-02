// Exterior: the legion's winter camp beside the frozen Danube.
// Camp around the origin; the river runs east-west at z = +40..+100; forested hills beyond it.
import * as THREE from 'three';
import { pbr, model, normalise, Puffs, flame, snow, rng, fbm2, smooth, clamp, lerp, vnoise, hash } from './lib.js';

const RIVER0 = 42, RIVER1 = 100;
export function groundH(x, z) {
  let h = fbm2(x * .012, z * .012, 1, 5) * 3.5 + fbm2(x * .06, z * .06, 2, 3) * .35;
  const camp = smooth(1 - (Math.hypot(x / 70, (z + 5) / 50) - .6) / .5); h = lerp(h, h * .15, camp); // flatten the camp
  const rv = smooth((z - (RIVER0 - 8)) / 10) * smooth(((RIVER1 + 8) - z) / 10); h = lerp(h, -1.6, rv); // riverbed
  h += smooth((z - (RIVER1 + 10)) / 90) * (22 + fbm2(x * .01, z * .01, 5, 4) * 16); // far bank rises into hills
  h += smooth((-60 - z) / 80) * 14 * (.6 + .4 * fbm2(x * .01, 3, 6)); // low ridge behind the camp
  return h;
}

export async function buildWorld() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x9aa8b8, .006);
  const [snowM, leather, wood, rock] = await Promise.all([
    pbr('snow_02', { repeat: [140, 140], color: 0xf4f7fb, normal: 1.0 }),
    pbr('fabric_leather_02', { repeat: [2, 2], color: 0xb08a68, side: THREE.DoubleSide, normal: 1.2 }),
    pbr('rough_wood', { repeat: [1, 2], color: 0x7a5a40 }),
    pbr('dark_rock', { repeat: [1, 1], color: 0xa0a0a0 }),
  ]);

  // ----- terrain -----
  const tg = new THREE.PlaneGeometry(900, 900, 260, 260); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, 60);
  { const p = tg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, groundH(p.getX(i), p.getZ(i))); tg.computeVertexNormals(); }
  const terrain = new THREE.Mesh(tg, snowM); terrain.receiveShadow = true; scene.add(terrain);
  // river ice: smooth, slightly glossy, with blown-snow streaks from the normal map of a second snow set
  const iceM = new THREE.MeshStandardMaterial({ color: 0x9fb4c6, roughness: .22, metalness: 0, envMapIntensity: 1.3 });
  const snowB = await pbr('snow_03', { repeat: [60, 8] }); iceM.normalMap = snowB.normalMap; iceM.normalScale.set(.25, .25); iceM.roughnessMap = snowB.roughnessMap;
  const ice = new THREE.Mesh(new THREE.PlaneGeometry(900, RIVER1 - RIVER0 + 16), iceM); ice.rotation.x = -Math.PI / 2; ice.position.set(0, -1.05, (RIVER0 + RIVER1) / 2); ice.receiveShadow = true; scene.add(ice);

  // ----- conifers: a painted, snow-laden spruce on crossed cards (reads well at camp distances, cheap to instance) -----
  const treeTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const g = c.getContext('2d'); const r = rng(77);
    g.strokeStyle = '#2a1d14'; g.lineWidth = 9; g.beginPath(); g.moveTo(256, 1024); g.lineTo(256, 40); g.stroke();
    for (let i = 0; i < 70; i++) { const u = i / 69, y = 60 + u * 900, len = (30 + u * 200) * (.75 + r() * .5);
      for (const side of [-1, 1]) { const droop = 25 + u * 60; const ex = 256 + side * len, ey = y + droop;
        g.strokeStyle = '#1b2a20'; g.lineWidth = 3 + u * 3; g.beginPath(); g.moveTo(256, y); g.quadraticCurveTo(256 + side * len * .6, y + droop * .1, ex, ey); g.stroke();
        for (let k = 0; k < 26; k++) { const f = k / 25, px = 256 + side * len * f, py = y + droop * f * f; const nl = 10 + 22 * (1 - f) * (.5 + u);
          g.strokeStyle = r() < .5 ? '#16251b' : '#203427'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(px, py); g.lineTo(px + side * nl * .3, py + nl); g.stroke();
          if (r() < .55) { g.strokeStyle = `rgba(232,238,245,${.6 + r() * .4})`; g.lineWidth = 3 + r() * 3; g.beginPath(); g.moveTo(px - side * 4, py - 2); g.lineTo(px + side * 5, py - 1); g.stroke(); } } } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const card = new THREE.PlaneGeometry(1, 2).translate(0, 1, 0); const card2 = card.clone().rotateY(Math.PI / 2);
  const treeGeo = new THREE.BufferGeometry(); { const a = card.toNonIndexed(), b = card2.toNonIndexed(); treeGeo.setAttribute('position', new THREE.Float32BufferAttribute([...a.attributes.position.array, ...b.attributes.position.array], 3)); treeGeo.setAttribute('uv', new THREE.Float32BufferAttribute([...a.attributes.uv.array, ...b.attributes.uv.array], 2)); treeGeo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(24).fill(0).flatMap((_, i) => [0, 1, 0]).slice(0, 36), 3)); }
  const treeM = new THREE.MeshStandardMaterial({ map: treeTex, alphaTest: .45, side: THREE.DoubleSide, roughness: .95 });
  const trees = new THREE.InstancedMesh(treeGeo, treeM, 3400); trees.castShadow = true; trees.receiveShadow = true;
  { const r = rng(12), m = new THREE.Matrix4(), q = new THREE.Quaternion(); let n = 0;
    while (n < 3400) { const x = (r() - .5) * 800, z = -60 + r() * 400; const far = z > RIVER1 + 6 || z < -55 || Math.abs(x) > 95; if (!far || (z > RIVER0 - 12 && z < RIVER1 + 6)) continue; if (fbm2(x * .02, z * .02, 9) < -.15) continue;
      const s = 4.5 + r() * 6; q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.28); m.compose(new THREE.Vector3(x, groundH(x, z) - .3, z), q, new THREE.Vector3(s * (.75 + r() * .3), s, s)); trees.setMatrixAt(n++, m); } }
  scene.add(trees);

  // ----- the camp -----
  const tentGeo = (() => { // leather ridge tent ~2.4 x 3.0 x 2.0: sagging ridge, walls bowed by the wind, flared hem
    const w = 1.2, l = 1.5, h = 2.0, nx = 10, nz = 14, P = [], UV = [], I = [];
    const side = sgn => { const base = P.length / 3;
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / nz, z = lerp(-l, l, v);
        const sag = .09 * Math.sin(Math.PI * v), bow = .06 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v), flare = .1 * Math.pow(1 - u, 3);
        P.push(sgn * (w * (1 - u) + flare - bow * .7), lerp(0, h - sag, u) - bow * .4, z); UV.push(v * 2, u * 1.4); }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a0 = base + j * (nx + 1) + i, b0 = a0 + 1, c0 = a0 + nx + 1, d0 = c0 + 1; if (sgn > 0) I.push(a0, c0, b0, b0, c0, d0); else I.push(a0, b0, c0, b0, d0, c0); } };
    side(1); side(-1);
    const gable = (z, door) => { const base = P.length / 3; P.push(-w - .1, 0, z, w + .1, 0, z, 0, h, z); UV.push(0, 0, 1.5, 0, .75, 1.2);
      if (door) { P.push(-.35, 0, z + .01 * Math.sign(z), .35, 0, z + .01 * Math.sign(z), 0, 1.55, z + .01 * Math.sign(z)); UV.push(0, 0, 0, 0, 0, 0); }
      if (z > 0) I.push(base, base + 1, base + 2); else I.push(base, base + 2, base + 1); };
    gable(-l, false); gable(l, false);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  })();
  const doorGeo = new THREE.BufferGeometry(); doorGeo.setAttribute('position', new THREE.Float32BufferAttribute([-.42, 0, 1.52, .42, 0, 1.52, 0, 1.5, 1.52], 3)); doorGeo.computeVertexNormals();
  const tentPos = []; { const r = rng(5); for (let z = -36; z <= 26; z += 6.5) for (let x = -46; x <= 46; x += 4.6) { if (Math.abs(x) < 9 && z > -16 && z < 8) continue; if (Math.abs(z - 2) < 2.5) continue; if (r() < .12) continue; tentPos.push([x + (r() - .5) * .6, z + (r() - .5) * .5, (r() - .5) * .08]); } }
  const tents = new THREE.InstancedMesh(tentGeo, leather, tentPos.length); tents.castShadow = tents.receiveShadow = true;
  const ridgeSnow = new THREE.InstancedMesh(new THREE.BoxGeometry(.5, .12, 3.05), new THREE.MeshStandardMaterial({ color: 0xf0f4f8, roughness: .9 }), tentPos.length);
  { const m = new THREE.Matrix4(), q = new THREE.Quaternion(); tentPos.forEach(([x, z, a], i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a); m.compose(new THREE.Vector3(x, groundH(x, z), z), q, new THREE.Vector3(1, 1, 1)); tents.setMatrixAt(i, m); m.compose(new THREE.Vector3(x, groundH(x, z) + 1.9, z), q, new THREE.Vector3(1, .7, 1)); ridgeSnow.setMatrixAt(i, m); }); }
  scene.add(tents, ridgeSnow);
  { const doors = new THREE.InstancedMesh(doorGeo, new THREE.MeshBasicMaterial({ color: 0x0b0806 }), tentPos.length);
    const ropeGeo = new THREE.CylinderGeometry(.012, .012, 1, 4).translate(0, .5, 0); const ropes = new THREE.InstancedMesh(ropeGeo, new THREE.MeshStandardMaterial({ color: 0x5a4a38, roughness: 1 }), tentPos.length * 4);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), r = rng(31); let k = 0;
    tentPos.forEach(([x, z, a], i) => { const y = groundH(x, z); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a); m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1)); doors.setMatrixAt(i, m);
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const from = new THREE.Vector3(0, 2.0, sz * 1.5).applyQuaternion(q).add(new THREE.Vector3(x, y, z)), to = new THREE.Vector3(sx * 2.1, 0, sz * 2.3).applyQuaternion(q).add(new THREE.Vector3(x, groundH(x + sx * 2, z + sz * 2.3), z));
        const d = to.clone().sub(from); const rq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); m.compose(from, rq, new THREE.Vector3(1, d.length(), 1)); ropes.setMatrixAt(k++, m); } });
    ropes.castShadow = true; scene.add(doors, ropes); }
  // praetorium: the commander's tent, larger, lamplit doorway
  const praet = new THREE.Mesh(tentGeo, leather); praet.scale.set(2.6, 1.9, 2.6); praet.position.set(0, groundH(0, -6), -6); praet.castShadow = praet.receiveShadow = true; scene.add(praet);
  const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.6).translate(0, 1.3, 0), new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: .95 })); doorGlow.position.set(0, groundH(0, -6) + .02, -6 + 1.5 * 2.6 + .02); scene.add(doorGlow);
  const praetLight = new THREE.PointLight(0xffa050, 18, 14, 2); praetLight.position.set(0, 1.6, -6 + 1.5 * 2.6 + .8); scene.add(praetLight);
  // palisade on the river side and the flanks, watchtowers
  const stakeGeo = new THREE.CylinderGeometry(.13, .15, 3.2, 7).translate(0, 1.6, 0); const tipGeo = new THREE.ConeGeometry(.13, .4, 7).translate(0, 3.4, 0);
  const stakeG = new THREE.BufferGeometry(); { const a = stakeGeo.toNonIndexed(), b = tipGeo.toNonIndexed(); const pos = new Float32Array([...a.attributes.position.array, ...b.attributes.position.array]); const uv = new Float32Array([...a.attributes.uv.array, ...b.attributes.uv.array]); stakeG.setAttribute('position', new THREE.BufferAttribute(pos, 3)); stakeG.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); stakeG.computeVertexNormals(); }
  const stakePos = []; for (let x = -50; x <= 50; x += .3) if (x < -18 || x > 6) stakePos.push([x, 32]); for (let z = -40; z < 32; z += .3) { stakePos.push([-50, z]); stakePos.push([50, z]); }
  const stakes = new THREE.InstancedMesh(stakeG, wood, stakePos.length); stakes.castShadow = stakes.receiveShadow = true;
  { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), r = rng(8); stakePos.forEach(([x, z], i) => { q.setFromEuler(new THREE.Euler((r() - .5) * .05, r() * 6, (r() - .5) * .05)); m.compose(new THREE.Vector3(x, groundH(x, z) - .2, z), q, new THREE.Vector3(1, .9 + r() * .2, 1)); stakes.setMatrixAt(i, m); }); }
  scene.add(stakes);
  const tower = (x, z) => { const g = new THREE.Group(); const y0 = groundH(x, z); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.3, 7, .3), wood); p.position.set(a * 1.4, 3.5, b * 1.4); p.castShadow = true; g.add(p); } const d = new THREE.Mesh(new THREE.BoxGeometry(3.6, .3, 3.6), wood); d.position.y = 6; d.castShadow = true; g.add(d); const roof = new THREE.Mesh(new THREE.ConeGeometry(2.9, 1.8, 4), leather); roof.position.y = 8.2; roof.rotation.y = Math.PI / 4; roof.castShadow = true; g.add(roof); const sr = new THREE.Mesh(new THREE.ConeGeometry(2.95, 1.0, 4), new THREE.MeshStandardMaterial({ color: 0xf0f4f8, roughness: .9 })); sr.position.y = 8.55; sr.rotation.y = Math.PI / 4; g.add(sr); g.position.set(x, y0, z); scene.add(g); };
  tower(-50, 32); tower(50, 32); tower(-21, 32); tower(9, 32);
  // standards with purple and red banners
  const bannerMat = c => new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Color(c) } }, side: THREE.DoubleSide, lights: false,
    vertexShader: `uniform float uTime; varying vec2 vUv; varying float vS; void main(){ vUv=uv; vec3 p=position; float w = sin(uTime*3.2 + uv.x*5. - uv.y*1.5)*0.12*uv.x + sin(uTime*5.1+uv.x*9.)*0.04*uv.x; p.z += w; vS = w*4.; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform vec3 uCol; varying vec2 vUv; varying float vS; void main(){ vec3 c = uCol*(0.55+0.35*vS) ; c *= 0.85+0.15*step(0.08, abs(vUv.y-0.5)); gl_FragColor=vec4(c,1.); }` });
  const banners = [];
  const standard = (x, z, col, h = 5.5) => { const g = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.05, .06, h, 8), wood); pole.position.y = h / 2; pole.castShadow = true; g.add(pole); const bar = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.3, 6), wood); bar.rotation.z = Math.PI / 2; bar.position.y = h - .3; g.add(bar); const bm = bannerMat(col); const b = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.5, 16, 10).translate(0, -.75, 0), bm); b.rotation.y = Math.PI / 2; b.position.set(0, h - .32, 0); g.add(b); banners.push(bm); const eagle = new THREE.Mesh(new THREE.SphereGeometry(.16, 12, 8), new THREE.MeshStandardMaterial({ color: 0xb08a3a, metalness: .9, roughness: .35 })); eagle.position.y = h + .1; g.add(eagle); g.position.set(x, groundH(x, z), z); scene.add(g); return g; };
  standard(-4.5, 4, 0x6a1850); standard(4.5, 4, 0x8a1e1e); standard(-20, 20, 0x8a1e1e, 5);

  // ----- fires -----
  const firepit = normalise(await model('assets/models/firepit.glb'), .4); firepit.scale.multiplyScalar(1.1);
  const fires = [[-13, 6], [12, 8], [-26, -10], [24, -18], [0, 18]].map(([x, z], i) => {
    const y = groundH(x, z); const f = flame(1.0, 1.7, 1.1); f.position.set(x, y, z); scene.add(f);
    const logs = new THREE.Mesh(new THREE.CylinderGeometry(.5, .6, .18, 10), new THREE.MeshStandardMaterial({ color: 0x1a1008, emissive: 0x501400, roughness: 1 })); logs.position.set(x, y + .08, z); scene.add(logs);
    const pit = firepit.clone(); pit.position.set(x, y, z); pit.rotation.y = i; scene.add(pit);
    return { x, y, z, f, seed: i };
  });
  const fireLights = [new THREE.PointLight(0xff7a30, 30, 22, 2), new THREE.PointLight(0xff7a30, 30, 22, 2)]; fireLights.forEach(l => scene.add(l));
  const smokeP = new Puffs(70, { color: 0x8a8f9a }); scene.add(smokeP.group);
  const mist = new Puffs(30, { color: 0xc8d2de }); scene.add(mist.group);

  // ----- the statues, on snow-capped rock -----
  const rockGeo = (seed, sx, sy, sz) => { const g = new THREE.IcosahedronGeometry(1, 5); const p = g.attributes.position, c = new Float32Array(p.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + .28 * fbm2(v.x * 1.7 + seed, v.z * 1.7 + v.y, seed, 5) + .08 * fbm2(v.x * 6, v.y * 6 + v.z, seed + 3, 3); v.multiplyScalar(n); v.y = Math.max(v.y, -.3) * (v.y > 0 ? 1 : .4); v.set(v.x * sx, v.y * sy, v.z * sz);
      if (v.y > sy * .55) v.y = sy * .55 + (v.y - sy * .55) * .15; // flat-ish top to stand on
      p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); const nrm = g.attributes.normal; for (let i = 0; i < p.count; i++) { const s = clamp((nrm.getY(i) - .55) * 4) * (.8 + .2 * hash(i)); const col = [lerp(.42, 1.0, s), lerp(.41, 1.0, s), lerp(.4, 1.02, s)]; c.set(col, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  const rockMat = new THREE.MeshStandardMaterial({ map: rock.map, normalMap: rock.normalMap, roughness: .95, vertexColors: true, color: 0xd0d0d0 });
  const statue = normalise(await model('assets/models/statue.glb'), 2.05); scene.add(statue);
  const plinth = new THREE.Mesh(rockGeo(3, .95, .55, .9), rockMat); plinth.castShadow = plinth.receiveShadow = true; scene.add(plinth);
  const equ = normalise(await model('assets/models/equestrian.glb'), 4.6); scene.add(equ);
  { const m = new THREE.MeshStandardMaterial({ color: 0xd8d2c8, roughness: .55, metalness: .0 }); equ.traverse(o => { if (o.isMesh && !o.material.map) o.material = m; }); }
  const equPlinth = new THREE.Mesh(rockGeo(7, 2.6, 1.0, 1.8), rockMat); equPlinth.castShadow = equPlinth.receiveShadow = true; scene.add(equPlinth);
  [statue, equ].forEach(o => o.traverse(m => { if (m.isMesh && m.material) { m.material.envMapIntensity = 1.0; } }));

  // ----- birds: a flock lifting off the ice -----
  const NB = 70;
  const wingGeo = new THREE.BufferGeometry(); wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.12, 0, 0, .1, .45, .02, -.02], 3)); wingGeo.computeVertexNormals();
  const bodyGeo = new THREE.SphereGeometry(.07, 8, 6).scale(.8, .7, 2.4);
  const birdM = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: .9, side: THREE.DoubleSide });
  const bBody = new THREE.InstancedMesh(bodyGeo, birdM, NB), bL = new THREE.InstancedMesh(wingGeo, birdM, NB), bR = new THREE.InstancedMesh(wingGeo, birdM, NB);
  [bBody, bL, bR].forEach(m => { m.frustumCulled = false; scene.add(m); });
  const birds = { origin: new THREE.Vector3(20, -1, 60), dir: new THREE.Vector3(-1, .35, -.2).normalize(), t0: 0, on: false };
  function updateBirds(t) {
    const show = birds.on; [bBody, bL, bR].forEach(m => m.visible = show); if (!show) return;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); const lt = t - birds.t0;
    for (let i = 0; i < NB; i++) {
      const r1 = hash(i * 3.1), r2 = hash(i * 7.7), r3 = hash(i * 1.3), start = r1 * 1.2; const a = Math.max(0, lt - start);
      const speed = 7 + r2 * 3; const d = a * speed * (1 - Math.exp(-a * 1.5));
      const p = birds.origin.clone().add(new THREE.Vector3((r1 - .5) * 14, 0, (r3 - .5) * 10));
      p.addScaledVector(birds.dir, d); p.y += Math.min(a, 3) * 1.5 + Math.sin(a * 1.3 + i) * .6 * Math.min(1, a); p.x += Math.sin(a * .7 + r2 * 6) * 2 * Math.min(1, a * .5);
      const yaw = Math.atan2(birds.dir.x, birds.dir.z) + Math.sin(a * .8 + i) * .2;
      const flap = a > 0 ? Math.sin(t * (14 + r2 * 4) + i) * .9 : -.1;
      e.set(-.15, yaw, 0); q.setFromEuler(e); m4.compose(p, q, new THREE.Vector3(1, 1, 1)); bBody.setMatrixAt(i, m4);
      e.set(-.15, yaw, flap); q.setFromEuler(e); m4.compose(p, q, new THREE.Vector3(1, 1, 1)); bL.setMatrixAt(i, m4);
      e.set(-.15, yaw + Math.PI, -flap); q.setFromEuler(e); m4.compose(p, q, new THREE.Vector3(1, 1, -1)); bR.setMatrixAt(i, m4);
    }
    [bBody, bL, bR].forEach(m => m.instanceMatrix.needsUpdate = true);
  }

  // ----- footprints (decals) -----
  const printGeo = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2); printGeo.scale(.075, 1, .16);
  const prints = new THREE.InstancedMesh(printGeo, new THREE.MeshStandardMaterial({ color: 0x8a94a8, roughness: 1, transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 80); prints.count = 0; prints.receiveShadow = true; scene.add(prints);
  function setPrints(list, yaw) { const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw); prints.count = Math.min(80, list.length); list.slice(-80).forEach((p, i) => { m.compose(new THREE.Vector3(p.x, groundH(p.x, p.z) + .015, p.z), q, new THREE.Vector3(1, 1, 1)); prints.setMatrixAt(i, m); }); prints.instanceMatrix.needsUpdate = true; }
  // ----- light -----
  const sun = new THREE.DirectionalLight(0xffd0a0, 2.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xb0c0e0, 0x404050, .2); scene.add(hemi);
  const flakes = snow(2600, { size: .03, vel: [1.2, -1.4, .4], box: [40, 22, 40] }); scene.add(flakes);

  function update(t, o) {
    banners.forEach(b => b.uniforms.uTime.value = t);
    const fl = k => 1 + .18 * vnoise(t * 6 + k * 3, k) + .1 * vnoise(t * 15, k + 4);
    fires.forEach(f => { f.f.update(t + f.seed * 3); f.f.scale.set(1.0, 1.7 * fl(f.seed), 1); });
    // the two fire lights follow the fires nearest the camera
    const cp = o.camera.position; const near = [...fires].sort((a, b) => Math.hypot(a.x - cp.x, a.z - cp.z) - Math.hypot(b.x - cp.x, b.z - cp.z));
    fireLights.forEach((l, i) => { const f = near[i]; l.position.set(f.x, f.y + 1.2, f.z); l.intensity = (o.fireI ?? 30) * fl(f.seed); });
    smokeP.update(i => { const f = fires[i % fires.length], j = Math.floor(i / fires.length), life = 9, age = (t + j * life / 14 + f.seed * 1.7) % life, u = age / life; return { pos: [f.x + age * 1.1 + vnoise(age * .5 + j, f.seed) * .8 * (1 + u * 3), f.y + 1.4 + age * 1.6, f.z + age * .3], size: .8 + u * 5, alpha: .28 * Math.sin(Math.PI * Math.pow(u, .6)) }; });
    mist.update(i => { if (!o.mist) return null; const r1 = hash(i * 3.3), r2 = hash(i * 9.1); const x = ((r1 * 300 + t * 2.5) % 300) - 150; return { pos: [x, -0.6 + r2 * .8, RIVER0 + 15 + r2 * (RIVER1 - RIVER0 - 10)], size: 10 + r1 * 12, alpha: o.mist * (.05 + .05 * r2) }; });
    updateBirds(t);
    flakes.update(t, o.camera.position.clone().add(o.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(14)));
    flakes.material.uniforms.uOpacity.value = o.snow ?? .8;
  }
  return { scene, update, sun, hemi, statue, plinth, equ, equPlinth, setPrints, birds, praetLight, doorGlow, flakes, groundH };
}
