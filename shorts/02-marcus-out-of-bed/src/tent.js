// The tent: Marcus's quarters on the Danube. Units are metres. x across, z along the tent, y up.
// The bed runs along z against the left wall; the head lies at the back (-z), the door is at +z.
import * as THREE from 'three';
import { pbr, texAsync, model, normalise, Puffs, flame, lightShaft, parchmentCanvas, snow, rng, fbm2, smooth, clamp, lerp, vnoise } from './lib.js';

export const BED = { x: -0.85, w: 0.92, z0: -1.75, z1: 0.35, top: 0.56 }; // mattress top height
export const HEAD_Z = -1.42;

export async function buildTent() {
  const scene = new THREE.Scene();
  const T = new THREE.Group(); scene.add(T);
  const [leather, wood, dirt, wool, fur, hessian, planks] = await Promise.all([
    pbr('fabric_leather_02', { repeat: [3, 3], color: 0xb08a68, side: THREE.DoubleSide, normal: 1.2 }),
    pbr('rough_wood', { repeat: [1, 3], color: 0x8a6a50 }),
    pbr('dirt_floor', { repeat: [4, 4], color: 0x9a8270 }),
    pbr('cabandull', { repeat: [3, 4], color: 0xa89888, normal: 1.4, side: THREE.DoubleSide }),
    pbr('curly_teddy_natural', { repeat: [2, 2], color: 0x8a7258, normal: 2, side: THREE.DoubleSide }),
    pbr('hessian_230', { repeat: [3, 3], color: 0xa89070 }),
    pbr('dark_wooden_planks', { repeat: [1, 1], color: 0x9a7a60 }),
  ]);

  // ----- tent shell: low side walls, pitched roof, gable ends -----
  const W = 1.7, L = 2.3, WALL = 0.55, RIDGE = 2.45;
  const shell = new THREE.BufferGeometry();
  const P = [], UV = [];
  const quad = (a, b, c, d, u = 1, v = 1) => { P.push(...a, ...b, ...c, ...a, ...c, ...d); UV.push(0, 0, u, 0, u, v, 0, 0, u, v, 0, v); };
  quad([-W, 0, -L], [-W, 0, L], [-W, WALL, L], [-W, WALL, -L], 4, .6);
  quad([W, 0, L], [W, 0, -L], [W, WALL, -L], [W, WALL, L], 4, .6);
  quad([-W, WALL, -L], [-W, WALL, L], [0, RIDGE, L], [0, RIDGE, -L], 4, 2.2);
  quad([W, WALL, L], [W, WALL, -L], [0, RIDGE, -L], [0, RIDGE, L], 4, 2.2);
  const gable = z => { P.push(-W, 0, z, W, 0, z, W, WALL, z, -W, 0, z, W, WALL, z, -W, WALL, z, -W, WALL, z, W, WALL, z, 0, RIDGE, z); UV.push(0, 0, 3, 0, 3, .5, 0, 0, 3, .5, 0, .5, 0, .5, 3, .5, 1.5, 2); };
  gable(-L);
  shell.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); shell.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); shell.computeVertexNormals();
  const shellMesh = new THREE.Mesh(shell, leather); shellMesh.receiveShadow = true; shellMesh.castShadow = true; T.add(shellMesh);
  // front gable with a door slit at +x of centre; the flap can open (doorOpen 0..1)
  const front = new THREE.Group(); T.add(front);
  const frontL = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-W, 0), new THREE.Vector2(0.25, 0), new THREE.Vector2(0.25, RIDGE * .86), new THREE.Vector2(0, RIDGE), new THREE.Vector2(-W, WALL)])), leather);
  frontL.position.z = L; frontL.receiveShadow = frontL.castShadow = true; front.add(frontL);
  const flapGeo = new THREE.PlaneGeometry(W - 0.25, RIDGE, 12, 16); flapGeo.translate((W - 0.25) / 2, RIDGE / 2, 0);
  const flap = new THREE.Mesh(flapGeo, leather); flap.position.set(0.25, 0, L); flap.castShadow = flap.receiveShadow = true; front.add(flap);
  const flapBase = flapGeo.attributes.position.array.slice();
  // seams and timber
  const beam = (x0, y0, z0, x1, y1, z1, r = .045) => { const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 10), wood); m.position.copy(a).add(b).multiplyScalar(.5); m.lookAt(b); m.rotateX(Math.PI / 2); m.castShadow = m.receiveShadow = true; T.add(m); return m; };
  beam(0, RIDGE - .05, -L, 0, RIDGE - .05, L, .06); beam(0, 0, -L + .05, 0, RIDGE, -L + .05, .06); beam(0, 0, L - .05, 0, RIDGE, L - .05, .06);
  for (const z of [-1.2, 0, 1.2]) { beam(-W + .02, WALL, z, 0, RIDGE - .05, z, .025); beam(W - .02, WALL, z, 0, RIDGE - .05, z, .025); }
  // floor and rug
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 7), dirt); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; T.add(floor);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.4), hessian.clone()); rug.material.color.set(0x8a3a2a); rug.rotation.x = -Math.PI / 2; rug.position.set(0.15, 0.005, -0.4); rug.receiveShadow = true; T.add(rug);

  // ----- bed: wooden frame, straw mattress, pillow -----
  const bed = new THREE.Group(); T.add(bed);
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; bed.add(m); return m; };
  const bl = BED.z1 - BED.z0, bc = (BED.z0 + BED.z1) / 2;
  box(BED.w + .08, .09, bl + .08, planks, BED.x, .40, bc);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(.08, .42, .08, wood, BED.x + sx * (BED.w / 2), .21, bc + sz * (bl / 2));
  box(.06, .22, bl + .1, wood, BED.x - BED.w / 2 - .02, .48, bc); box(.06, .22, bl + .1, wood, BED.x + BED.w / 2 + .02, .48, bc);
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(BED.w, .12, bl, 6, 2, 10), hessian); mattress.position.set(BED.x, .50, bc); mattress.receiveShadow = mattress.castShadow = true; bed.add(mattress);
  const pillowGeo = new THREE.SphereGeometry(.5, 32, 16); pillowGeo.scale(.62, .14, .34); const pillow = new THREE.Mesh(pillowGeo, hessian.clone()); pillow.material.color.set(0x8a7e6c); pillow.position.set(BED.x, BED.top + .055, HEAD_Z - .06); pillow.castShadow = pillow.receiveShadow = true; bed.add(pillow);

  // ----- the head: marble Marcus lying on his back, face to the roof -----
  const headScan = normalise(await model('assets/models/head.glb'), .33);
  // full-resolution scan; add a fine marble grain so close-ups hold detail beyond the 1k colour texture
  const [mNor, mRough] = await Promise.all([texAsync('assets/tex/marble_01_nor.jpg', { repeat: [7, 7] }), texAsync('assets/tex/marble_01_rough.jpg', { repeat: [7, 7] })]);
  headScan.traverse(m => { if (m.isMesh) { m.material.roughness = .9; m.material.metalness = 0; m.material.normalMap = mNor; m.material.normalScale.set(.18, .18); m.material.side = THREE.DoubleSide; m.material.needsUpdate = true; } });
  const headPivot = new THREE.Group(); // pivot at the nape; roll = turning on the pillow
  const headTilt = new THREE.Group(); headPivot.add(headTilt); headTilt.add(headScan);
  headScan.rotation.x = -Math.PI / 2; headScan.position.set(0, .0, .02); // crown toward -z, face up
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.066, .075, .22, 20), new THREE.MeshStandardMaterial({ color: 0x5a5048, roughness: .8 }));
  neck.position.set(0, -.085, .015); headScan.add(neck); neck.scale.setScalar(1 / headScan.scale.x); neck.position.multiplyScalar(1 / headScan.scale.x);
  headPivot.position.set(BED.x, BED.top + .13, HEAD_Z + .02); T.add(headPivot);
  const mouthLocal = new THREE.Vector3(0, .16, .095);

  // ----- blanket and fur pelt: draped over a body-shaped volume -----
  const blanketGeo = new THREE.PlaneGeometry(1.0, 1.0, 70, 110), furGeo = new THREE.PlaneGeometry(1, 1, 40, 40);
  const blanket = new THREE.Mesh(blanketGeo, wool); blanket.castShadow = blanket.receiveShadow = true; T.add(blanket);
  const pelt = new THREE.Mesh(furGeo, fur); pelt.castShadow = pelt.receiveShadow = true; T.add(pelt);
  const bump = (d, r) => Math.max(0, 1 - (d / r) ** 2) ** 1.5;
  function body(x, z, s) { // height of the sleeper above the mattress at (x,z)
    if (s.present <= 0) return 0; const dx = x - BED.x, dz = z - HEAD_Z; let h = 0;
    { const zr = smooth((dz + .07) / .05) * (1 - smooth((dz - .3) / .25)), xr = 1 - smooth((Math.abs(dx) - .1) / .16); h = Math.max(h, .245 * zr * xr); } // blanket tucked up under the beard
    h = Math.max(h, .215 * bump(Math.hypot(dx / 1.15, (dz - .3) / .7), .3));             // shoulders
    h = Math.max(h, (.22 + .018 * s.breath) * bump(Math.hypot(dx / 1.1, (dz - .58) / .9), .3)); // chest
    h = Math.max(h, .17 * bump(Math.hypot(dx / 1.1, (dz - 1.0) / .9), .26));             // hips
    for (const lx of [-.1, .1]) { if (dz > 1.0 && dz < 1.9) h = Math.max(h, lerp(.13, .1, clamp((dz - 1.05) / .8)) * bump(Math.abs(dx - lx) / .55, .14)); h = Math.max(h, .16 * bump(Math.hypot((dx - lx * 1.3) / .5, (dz - 1.88) / .5), .12)); }
    h = Math.max(h, .275 * (s.cover || 0) * bump(Math.hypot(dx / 1.0, (dz + .06) / .6), .16)); // pulled up over the beard
    return h * s.present;
  }
  const drape = (geo, s, o) => { // o: x0,x1 (across), z0,z1 (along), lift, fold
    const p = geo.attributes.position, uv = geo.attributes.uv; const half = BED.w / 2;
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i), v = 1 - uv.getY(i);
      let lx = lerp(o.x0, o.x1, u), z = lerp(o.z0, o.z1, v), y;
      // fold back the top part when thrown off
      let folded = false; if (o.fold > 0 && z < o.foldZ) { z = 2 * o.foldZ - z; folded = true; }
      const ax = Math.abs(lx), sx = Math.sign(lx) || 1;
      const wr = fbm2(lx * 3 + 4, z * 2.2, 3, 3) * .025 + fbm2(lx * 9, z * 7, 5, 2) * .006; // wrinkles
      if (ax <= half) { y = BED.top + .015 + body(BED.x + lx, z, s) + wr + (folded ? .05 + (o.foldZ - lerp(o.z0, o.z1, v)) * .04 : 0); }
      else { const d = ax - half, top = BED.top + .015 + body(BED.x + sx * half, z, s) * .6; lx = sx * (half + .035 + .03 * smooth(d * 12)); y = top - d * 1.05 + fbm2(z * 3, d * 4, 8) * .03; }
      if (!folded && v < .02 && o.hem) y += .012 * (1 - v / .02);
      if (z > BED.z1 + .02) { const d = z - BED.z1; z = BED.z1 + .04 + .02 * smooth(d * 10); y = Math.min(y, BED.top + .02) - d; }
      if (o.heap > 0) { // thrown back: gathered into a rumpled heap over the foot of the bed
        const k = smooth(o.heap), hz = lerp(BED.z1 - .55, BED.z1 - .05, v), hx = BED.x + lerp(-.42, .42, u) * (.85 + .15 * Math.sin(v * 9));
        const hy = BED.top + .03 + (.16 * Math.sin(Math.PI * v) * Math.sin(Math.PI * u) + .05 * fbm2(u * 6, v * 6, 4)) * (1 - Math.abs(u - .5));
        lx = lerp(lx, hx - BED.x, k); z = lerp(z, hz, k); y = lerp(y, hy, k);
      }
      p.setXYZ(i, BED.x + lx, y + (o.lift || 0), z);
    }
    p.needsUpdate = true; geo.computeVertexNormals();
  };

  // ----- desk with lamp, parchment, tablets, scroll -----
  const desk = new THREE.Group(); desk.position.set(0.95, 0, -1.25); T.add(desk);
  const dk = (w, h, d, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; desk.add(m); return m; };
  dk(.95, .05, .6, planks, 0, .74, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) dk(.05, .72, .05, wood, sx * .4, .36, sz * .24);
  const lines = ['Ὄρθρου, ὅταν δυσόκνως ἐξεγείρῃ,', 'πρόχειρον ἔστω· ὅτι ἐπὶ ἀνθρώπου', 'ἔργον ἐγείρομαι. τί οὖν ἔτι', 'δυσκολαίνω, εἰ πορεύομαι ἐπὶ', 'τὸ ποιεῖν ὧν ἕνεκεν γέγονα;', 'ἢ ἐπὶ τοῦτο κατεσκεύασμαι,', 'ἵνα κατακείμενος ἐν στρωματίοις', 'ἐμαυτὸν θάλπω;'];
  const parchTex = parchmentCanvas(1024, 768, lines, { size: 40, lh: 82, x0: 60, y0: 100 });
  const parch = new THREE.Mesh(new THREE.PlaneGeometry(.42, .315, 20, 10), new THREE.MeshStandardMaterial({ map: parchTex, roughness: .85 }));
  { const p = parch.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 18) * .002 + (Math.abs(p.getX(i)) > .19 ? .006 : 0)); parch.geometry.computeVertexNormals(); }
  parch.rotation.x = -Math.PI / 2; parch.rotation.z = .12; parch.position.set(-.08, .768, .04); parch.receiveShadow = true; desk.add(parch);
  const scroll = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .34, 20), new THREE.MeshStandardMaterial({ color: 0xc8b088, roughness: .9 })); scroll.rotation.z = Math.PI / 2; scroll.rotation.y = .4; scroll.position.set(.25, .8, -.18); scroll.castShadow = true; desk.add(scroll);
  const tab = dk(.2, .02, .14, new THREE.MeshStandardMaterial({ color: 0x5a3a1a, roughness: .5 }), .3, .775, .15, -.3);
  const wax = dk(.17, .006, .11, new THREE.MeshStandardMaterial({ color: 0x3a2410, roughness: .35 }), .3, .788, .15, -.3);
  const ink = new THREE.Mesh(new THREE.CylinderGeometry(.03, .035, .06, 20), new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: .3 })); ink.position.set(.16, .795, -.05); ink.castShadow = true; desk.add(ink);
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(.004, .005, .24, 8), new THREE.MeshStandardMaterial({ color: 0x6a4a28, roughness: .6 })); pen.rotation.z = Math.PI / 2; pen.rotation.y = -.6; pen.position.set(.08, .772, .17); pen.castShadow = true; desk.add(pen);
  // oil lamp
  const lampPts = [[0, 0], [.05, 0], [.07, .015], [.065, .03], [.03, .04], [.015, .05], [0, .05]].map(([x, y]) => new THREE.Vector2(x, y));
  const lampBody = new THREE.Mesh(new THREE.LatheGeometry(lampPts, 24), new THREE.MeshStandardMaterial({ color: 0x8a4a2a, roughness: .7 })); lampBody.position.set(-.3, .765, -.12); lampBody.castShadow = true; desk.add(lampBody);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(.012, .02, .06, 12), lampBody.material); nozzle.rotation.z = Math.PI / 2.4; nozzle.position.set(-.245, .795, -.12); desk.add(nozzle);
  const lampFlame = flame(.035, .085, 1.2); lampFlame.position.set(-.215, .81, -.12); desk.add(lampFlame);
  // stool
  const stool = new THREE.Group(); stool.position.set(.85, 0, -.75); T.add(stool);
  { const s = new THREE.Mesh(new THREE.BoxGeometry(.42, .04, .36), fur); s.position.y = .46; s.castShadow = true; stool.add(s); for (const a of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .6, 8), wood); l.position.set(0, .23, a * .12); l.rotation.x = a * .75; l.castShadow = true; stool.add(l); } }

  // ----- brazier -----
  const braz = new THREE.Group(); braz.position.set(0.35, 0, 0.55); T.add(braz);
  const iron = new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: .55, metalness: .6 });
  { const bowl = new THREE.Mesh(new THREE.SphereGeometry(.22, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), iron); bowl.position.y = .55; bowl.castShadow = true; braz.add(bowl);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; const l = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .62, 6), iron); l.position.set(Math.cos(a) * .12, .28, Math.sin(a) * .12); l.rotation.set(Math.sin(a) * .35, 0, -Math.cos(a) * .35); l.castShadow = true; braz.add(l); } }
  const embers = new THREE.InstancedMesh(new THREE.SphereGeometry(.025, 8, 6), new THREE.MeshStandardMaterial({ color: 0x220800, emissive: 0xff4a08, emissiveIntensity: 1.1, roughness: 1 }), 40);
  { const r = rng(4), m4 = new THREE.Matrix4(); for (let i = 0; i < 40; i++) { const a = r() * 6.28, rr = Math.sqrt(r()) * .17; m4.makeScale(1 + r(), .6 + r() * .6, 1 + r()); m4.setPosition(Math.cos(a) * rr, .545 + r() * .03, Math.sin(a) * rr); embers.setMatrixAt(i, m4); } braz.add(embers); }
  const brazLight = new THREE.PointLight(0xff6a20, 6, 5, 1.6); brazLight.position.set(0, .75, 0); braz.add(brazLight);

  // ----- helmet on a chest, purple cloak on the back pole -----
  const chest = new THREE.Mesh(new THREE.BoxGeometry(.6, .42, .4), planks); chest.position.set(1.15, .21, .9); chest.castShadow = chest.receiveShadow = true; T.add(chest);
  const helmet = normalise(await model('assets/models/helmet.glb'), .3); helmet.position.set(1.15, .42, .9); helmet.rotation.y = -1.9; T.add(helmet);
  const cloakGeo = new THREE.PlaneGeometry(.6, 1.35, 16, 24);
  { const p = cloakGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), u = (.675 - y) / 1.35; p.setZ(i, Math.sin(x * 22) * .035 * (.3 + u) + fbm2(x * 4, y * 3, 2) * .03); p.setX(i, x * (.45 + .55 * u)); } cloakGeo.computeVertexNormals(); }
  const cloak = new THREE.Mesh(cloakGeo, new THREE.MeshStandardMaterial({ color: 0x4a1238, roughness: .85, side: THREE.DoubleSide, map: wool.map, normalMap: wool.normalMap })); cloak.position.set(0, 1.35, -L + .12); cloak.castShadow = true; T.add(cloak);

  // ----- lights -----
  const hemi = new THREE.HemisphereLight(0x5a6a90, 0x201510, .4); scene.add(hemi);
  const door = new THREE.SpotLight(0xa8c0ff, 40, 9, .42, .7, 1.4); door.position.set(0.75, 1.6, L + .6); door.target.position.set(BED.x - .05, BED.top + .1, HEAD_Z + .3); door.castShadow = true; door.shadow.mapSize.set(1024, 1024); door.shadow.bias = -.0005; door.shadow.radius = 4; scene.add(door, door.target);
  const lampLight = new THREE.SpotLight(0xffa050, 40, 8, 1.35, .9, 1.4); lampLight.position.set(desk.position.x - .215, 1.35, desk.position.z - .12); lampLight.target.position.set(desk.position.x - .4, .2, desk.position.z + .5); lampLight.castShadow = true; lampLight.shadow.mapSize.set(1024, 1024); lampLight.shadow.bias = -.0008; scene.add(lampLight, lampLight.target);
  const faceAt = new THREE.Vector3(BED.x, BED.top + .2, HEAD_Z - .15);
  const faceKey = new THREE.SpotLight(0xaac4ff, 22, 4, .32, .85, 1.5); faceKey.position.set(BED.x + 1.25, BED.top + 1.0, HEAD_Z + .85); faceKey.target.position.copy(faceAt);
  faceKey.castShadow = true; faceKey.shadow.mapSize.set(1024, 1024); faceKey.shadow.camera.near = .2; faceKey.shadow.camera.far = 4; faceKey.shadow.bias = -.0003; faceKey.shadow.normalBias = .004; scene.add(faceKey, faceKey.target);
  const faceRim = new THREE.SpotLight(0x8aa8ff, 10, 4, .4, .9, 1.5); faceRim.position.set(BED.x - .35, BED.top + 1.1, HEAD_Z - 1.0); faceRim.target.position.copy(faceAt); scene.add(faceRim, faceRim.target);
  const shaft = lightShaft(3.6, .12, .75, 0xa8c0ff, .12); shaft.position.copy(door.position); shaft.lookAt(door.target.position); scene.add(shaft);
  const breathPuffs = new Puffs(24, { color: 0xdfe6f2 }); scene.add(breathPuffs.group);
  const dust = snow(400, { near: .8, size: .0035, color: 0xfff0e0, opacity: .55, vel: [.02, -.01, .015], box: [3.2, 2.4, 4.2] }); scene.add(dust);
  const blowIn = snow(900, { near: .7, size: .007, color: 0xf0f4ff, opacity: .9, vel: [-.6, -.4, -2.2], box: [2.2, 2.4, 4.5] }); scene.add(blowIn);

  // ----- per-frame state -----
  const state = { rig: false, heap: 0, mouth: null, noBreath: false, cover: 0, breath: 0, present: 1, edge: HEAD_Z - .03, fold: 0, roll: 0, tilt: 0, sink: 0, doorOpen: 0, light: 'night', lamp: 0, flicker: 0 };
  function update(t, s) {
    Object.assign(state, s);
    const br = .5 + .5 * Math.sin(t * 1.35 * Math.PI * .5 + .4); state.breath = br;
    const so = { breath: br, present: state.present, cover: state.cover || 0 };
    const foldZ = state.edge + state.fold * .95;
    drape(blanketGeo, so, { x0: -1.0, x1: 1.0, z0: state.edge, z1: BED.z1 + .45, fold: state.fold, foldZ, hem: true, heap: state.heap || 0 });
    drape(furGeo, so, { x0: -.62, x1: .62, z0: Math.max(HEAD_Z + .45, foldZ) + (state.fold > 0 ? .15 : 0), z1: .15 + state.fold * .3, lift: .025 + (state.heap || 0) * .09, fold: 0, heap: state.heap || 0 });
    pelt.visible = true;
    headPivot.visible = state.present > .5 && !state.rig;
    headPivot.rotation.set(0, 0, 0); headTilt.rotation.set(0, 0, 0);
    headPivot.rotateZ(state.roll); headTilt.rotateX(state.tilt);
    headPivot.position.y = BED.top + .13 - state.sink * .035;
    // door flap: rolls back and flutters in the wind when open
    { const p = flapGeo.attributes.position, o = state.doorOpen; for (let i = 0; i < p.count; i++) { const x0 = flapBase[i * 3], y0 = flapBase[i * 3 + 1]; const u = x0 / (W - .25); const ang = o * 1.9 * smooth(u * 1.2) + o * .25 * Math.sin(t * 7 + y0 * 3 + u * 4) * u; p.setXYZ(i, Math.cos(ang) * x0 * (1 - .25 * o * u), y0 + o * .04 * Math.sin(t * 5 + u * 6), Math.sin(ang) * x0 * .8); } p.needsUpdate = true; flapGeo.computeVertexNormals(); }
    // lights by mood
    const L_ = state.light;
    const fl = vnoise(t * 9, 2) * .5 + vnoise(t * 23, 5) * .25;
    lampFlame.visible = state.lamp > 0; lampFlame.update(t); lampLight.intensity = state.lamp * (11 + fl * 2.5); lampLight.visible = state.lamp > 0;
    brazLight.intensity = (L_ === 'lamp' ? 3 : 6) * (1 + .15 * vnoise(t * 3, 8));
    if (L_ === 'night') { door.color.set(0x9db8ff); door.intensity = 170 + state.doorOpen * 300; hemi.intensity = .55; hemi.color.set(0x56689a); shaft.material.uniforms.uColor.value.set(0x9db8ff); shaft.material.uniforms.uS.value = .10 + state.doorOpen * .2; }
    if (L_ === 'dawn') { door.color.set(0xffc8a0); door.intensity = 260 + state.doorOpen * 220; hemi.intensity = .7; hemi.color.set(0x8a8aa8); shaft.material.uniforms.uColor.value.set(0xffc090); shaft.material.uniforms.uS.value = .16 + state.doorOpen * .25; }
    faceKey.visible = faceRim.visible = L_ !== 'lamp';
    if (L_ === 'night') { faceKey.color.set(0xaac4ff); faceKey.intensity = 7; faceRim.color.set(0x7a98ff); faceRim.intensity = 5; }
    if (L_ === 'dawn') { faceKey.color.set(0xffd2ac); faceKey.intensity = 6; faceRim.color.set(0xb8b8ff); faceRim.intensity = 3; }
    if (L_ === 'lamp') { door.intensity = 20; hemi.intensity = .12; shaft.material.uniforms.uS.value = 0; }
    dust.update(t, new THREE.Vector3(0, 1.2, 0)); dust.visible = L_ !== 'lamp';
    blowIn.visible = state.doorOpen > .05; blowIn.material.uniforms.uOpacity.value = .9 * state.doorOpen; blowIn.update(t, new THREE.Vector3(.2, 1.2, .3));
    lastT = t;
  }
  let lastT = 0;
  function breathAfterCamera(camP) { // called once the camera is placed, so puffs can fade near the lens
    const t = lastT; let mouth, bdir;
    if (state.rig && state.mouth) { mouth = state.mouth.p; bdir = state.mouth.dir; }
    else { mouth = mouthLocal.clone(); headScan.updateMatrixWorld(true); headTilt.localToWorld(mouth); bdir = new THREE.Vector3(0, 1, .15).normalize().applyQuaternion(headTilt.getWorldQuaternion(new THREE.Quaternion())); }
    const bf = breathFnLocal(t, mouth, bdir), on = (state.present > .5 || state.rig) && state.light !== 'lamp' && !state.noBreath;
    breathPuffs.update(i => { if (!on) return null; const r = bf(i); if (r) { const d = Math.hypot(r.pos[0] - camP.x, r.pos[1] - camP.y, r.pos[2] - camP.z); r.alpha *= smooth((d - .3) / .4); } return r; });
  }
  function breathFnLocal(t, mouth, dir) { return i => { const period = 3.3, dur = 2.4, k = Math.floor(i / 12) - 1, j = i % 12; const t0 = (Math.floor(t / period) + k) * period; const age = t - t0 - j * .05; if (age < 0 || age > dur) return null; const u = age / dur; const d = .02 + .28 * (1 - Math.pow(1 - u, 3)); return { pos: [mouth.x + dir.x * d + vnoise(age * 2 + j, k) * .02, mouth.y + dir.y * d + .08 * u * u, mouth.z + dir.z * d + vnoise(age * 1.6 + j, k + 3) * .02], size: .02 + .09 * Math.pow(u, .6), alpha: .09 * (1 - u) * Math.min(1, age * 5), rot: j }; }; }

  return { scene, update, breathAfterCamera, state, T, parchTex, headPivot, headScan, mouthLocal, desk, door, shaft, flap, lights: { hemi, door, lampLight, brazLight } };
}
