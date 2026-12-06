// The apartment: a floor-through on the east side of a 54-storey tower at Fifth & 12th.
// Great room to the north (living, dining, kitchen), a gallery with books in the middle, the
// bedroom to the south. A balcony wraps the north, east and south faces.
//
// Local frame: x east, z south, y up; (0,0,0) is the NE interior corner at finished-floor level.
// Interior: x -12.5..0, z 0..26. Ceiling 2.85 m.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FLOOR_Y, STOREY, kelvin, rng } from './common.js';
import { facadeMaterial, unitBox } from './facade.js';
import { rainGlassMaterial, glassPane, makeWetFloor, BALC } from './rain.js';

const CEIL = 2.85;
const W0 = -12.5;           // west wall
const BAL = 2.2;            // balcony depth

export function buildApartment(scene, T) {
  RectAreaLightUniformsLib.init();
  const root = new THREE.Group();
  root.position.y = FLOOR_Y;
  root.name = 'apartment';
  scene.add(root);
  const colliders = [];     // [x0, z0, x1, z1] in local metres
  const interact = [];      // things you can press E on
  const lamps = [];         // { light, mesh(es), on, power }
  const doors = [];
  const R = rng(4417);

  // ---------- helpers ----------
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = root, { cast = true, receive = true } = {}) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = receive; parent.add(m); return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const rbox = (w, h, d, r = 0.02, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2, h / 2, d / 2) * 0.999);
  const col = (x0, z0, x1, z1) => colliders.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]);
  const rep = (t, sx, sy) => { const c = t.clone(); c.repeat.set(sx, sy); c.needsUpdate = true; return c; };
  const std = o => new THREE.MeshStandardMaterial(o);
  const phys = o => new THREE.MeshPhysicalMaterial(o);

  // ---------- materials ----------
  const M = {};
  M.floor = std({ map: rep(T.oak.map, 26 / 4, 26 / 4), normalMap: rep(T.oak.normalMap, 26 / 4, 26 / 4), roughnessMap: rep(T.oak.roughnessMap, 26 / 4, 26 / 4), roughness: 1, normalScale: new THREE.Vector2(0.6, 0.6), envMapIntensity: 0.9 });
  M.wall = std({ color: 0xf2eee6, map: rep(T.plaster.map, 3, 3), normalMap: rep(T.plaster.normalMap, 3, 3), normalScale: new THREE.Vector2(0.25, 0.25), roughness: 0.93, envMapIntensity: 0.3 });
  M.ceiling = std({ color: 0xf4f2ec, roughness: 0.97, envMapIntensity: 0.14 });
  M.baseboard = std({ color: 0xece8df, roughness: 0.55 });
  M.mullion = std({ color: 0x2a2622, roughness: 0.42, metalness: 0.75 });
  M.blackMetal = std({ color: 0x0f0f10, roughness: 0.38, metalness: 0.85 });
  M.brass = std({ color: 0xc8a165, roughness: 0.28, metalness: 1, roughnessMap: T.brushed });
  M.steel = std({ color: 0xbfc3c7, roughness: 0.22, metalness: 1, roughnessMap: T.brushed });
  M.chrome = std({ color: 0xe6e8ea, roughness: 0.05, metalness: 1 });
  M.marble = phys({ map: rep(T.marble.map, 1, 1), normalMap: T.marble.normalMap, normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.14, clearcoat: 0.6, clearcoatRoughness: 0.08 });
  M.walnut = std({ map: rep(T.walnut.map, 1, 1), normalMap: T.walnut.normalMap, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.42 });
  M.oak = std({ map: rep(T.oakLight.map, 1, 1), normalMap: T.oakLight.normalMap, normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.5 });
  M.cabinet = std({ color: 0x2c3a31, roughness: 0.62, map: T.smudge });
  M.cabinetInner = std({ color: 0x1d241f, roughness: 0.8 });
  M.boucle = phys({ color: 0xe9e1d2, map: rep(T.boucle.map, 3, 3), normalMap: rep(T.boucle.normalMap, 3, 3), normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.95, sheen: 1, sheenColor: 0xfff6ea, sheenRoughness: 0.6 });
  M.cushion = phys({ color: 0x6b5a48, map: rep(T.linen.map, 2, 2), normalMap: rep(T.linen.normalMap, 2, 2), roughness: 0.9, sheen: 0.8, sheenColor: 0xc9b9a6, sheenRoughness: 0.5 });
  M.cushion2 = phys({ color: 0x24364a, map: rep(T.linen.map, 2, 2), normalMap: rep(T.linen.normalMap, 2, 2), roughness: 0.9, sheen: 0.8, sheenColor: 0x8899aa, sheenRoughness: 0.5 });
  M.throw = phys({ color: 0x8a6d4f, map: rep(T.boucle.map, 4, 4), normalMap: rep(T.boucle.normalMap, 4, 4), roughness: 1, sheen: 1, sheenColor: 0xd8b89a, sheenRoughness: 0.4 });
  M.leather = std({ map: rep(T.leather.map, 2, 2), normalMap: rep(T.leather.normalMap, 2, 2), roughnessMap: rep(T.leather.roughnessMap, 2, 2), roughness: 1 });
  M.rug = std({ map: T.rug.map, normalMap: T.rug.normalMap, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 1 });
  M.linen = phys({ color: 0xf3efe6, map: rep(T.linen.map, 3, 3), normalMap: rep(T.linen.normalMap, 3, 3), roughness: 0.95, sheen: 0.6, sheenColor: 0xffffff, sheenRoughness: 0.5 });
  M.duvet = phys({ color: 0xd9d3c7, map: rep(T.linen.map, 4, 4), normalMap: rep(T.linen.normalMap, 4, 4), roughness: 0.95, sheen: 0.7, sheenColor: 0xffffff, sheenRoughness: 0.5 });
  M.tile = phys({ map: rep(T.tile.map, 2, 1), normalMap: rep(T.tile.normalMap, 2, 1), normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
  M.ceramic = phys({ color: 0xf1ede4, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.1 });
  M.ceramicDark = phys({ color: 0x2d2a27, roughness: 0.35, clearcoat: 0.6 });
  M.glass = phys({ color: 0xffffff, roughness: 0.02, transmission: 1, thickness: 0.004, ior: 1.5, metalness: 0 });
  M.bottleGreen = phys({ color: 0x1d3a1f, roughness: 0.08, transmission: 0.6, thickness: 0.01, ior: 1.5 });
  M.wine = phys({ color: 0x3a050a, roughness: 0.05, transmission: 0.3, thickness: 0.05 });
  M.plantLeaf = phys({ color: 0x2b4a23, roughness: 0.55, sheen: 0.3, sheenColor: 0x88aa66, side: THREE.DoubleSide });
  M.soil = std({ color: 0x1e1712, roughness: 1 });
  M.pot = std({ color: 0xb8a690, roughness: 0.85, map: T.smudge });
  M.potDark = std({ color: 0x2f2b27, roughness: 0.7 });
  M.screen = std({ color: 0x050506, roughness: 0.12, metalness: 0.3 });
  M.lampShade = phys({ color: 0xf6ead4, roughness: 0.9, side: THREE.DoubleSide, emissive: 0x000000, sheen: 0.5, sheenColor: 0xffffff });
  M.paper = std({ color: 0xf0ebe0, roughness: 0.9 });
  M.concrete = std({ map: rep(T.concrete.map, 4, 4), normalMap: rep(T.concrete.normalMap, 4, 4), roughnessMap: rep(T.concrete.roughnessMap, 4, 4), roughness: 1 });
  M.concreteDark = std({ color: 0x8a8580, map: rep(T.concrete.map, 6, 1), roughnessMap: rep(T.concrete.roughnessMap, 6, 1), roughness: 1 });
  M.door = std({ color: 0xeeeae2, roughness: 0.5 });
  M.rubber = std({ color: 0x111111, roughness: 0.9 });
  M.vinyl = std({ color: 0x080808, roughness: 0.28 });
  M.books = std({ map: T.books, roughness: 0.75 });
  M.flame = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.55, 0.18).multiplyScalar(6) });
  M.led = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 1, 0.4).multiplyScalar(3) });
  M.ledBlue = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.45, 1).multiplyScalar(2) });
  M.clockDigits = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.3, 0.15).multiplyScalar(1.2) });

  // ---------- shell: floor, ceiling, walls ----------
  {
    const f = new THREE.PlaneGeometry(12.5, 26); f.rotateX(-Math.PI / 2);
    // UVs in metres / 4 so planks are the right size; planks run north-south
    const uv = f.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 12.5 / 26, uv.getY(i));
    add(f, M.floor, W0 / 2, 0, 13, root, { cast: false });
    const c = new THREE.PlaneGeometry(12.5, 26); c.rotateX(Math.PI / 2);
    add(c, M.ceiling, W0 / 2, CEIL, 13, root, { cast: false });
  }
  const wall = (x0, z0, x1, z1, h = CEIL, y = 0, mat = M.wall, t = 0.14, base = true) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const g = box(len, h, t);
    const m = add(g, mat, (x0 + x1) / 2, y + h / 2, (z0 + z1) / 2);
    m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    if (base) {
      for (const s of [-1, 1]) {
        const b = add(box(len, 0.1, 0.016), M.baseboard, 0, 0, 0);
        b.position.set((x0 + x1) / 2 + Math.sin(m.rotation.y) * 0 , 0.05, (z0 + z1) / 2);
        b.rotation.y = m.rotation.y;
        b.translateZ(s * (t / 2 + 0.008));
      }
    }
    return m;
  };
  // West wall (with the kitchen), interior partitions with openings
  wall(W0 - 0.07, 0, W0 - 0.07, 26);
  wall(W0, 11, -9.6, 11); wall(-8.7, 11, -3, 11);           // great room south wall, door to foyer at -9.6..-8.7
  wall(W0, 15, -2.8, 15);                                    // bedroom north wall, opening -2.8..0
  wall(-3, 11, -3, 15, CEIL, 0, M.wall, 0.12);               // gallery wall (bookshelf)
  wall(-0.2, 15, 0, 15, CEIL, 0, M.mullion, 0.14, false);
  for (const [x0, z0, x1, z1] of [[W0 - 0.15, 0, W0, 26], [W0, 10.93, -9.6, 11.07], [-8.7, 10.93, -3, 11.07], [W0, 14.93, -2.8, 15.07], [-3.06, 11, -2.94, 15]]) col(x0, z0, x1, z1);
  // Ceiling soffit with a shade pocket along the glass
  for (const [x, z, w, d] of [[-6.25, 0.12, 12.5, 0.24], [-0.12, 13, 0.24, 26], [-6.25, 25.88, 12.5, 0.24]]) add(box(w, 0.16, d), M.ceiling, x, CEIL - 0.08, z, root, { cast: false });

  // Foyer door (closed) with lever handle
  {
    const d = add(rbox(0.88, 2.1, 0.045, 0.004), M.door, -9.15, 1.05, 11.0);
    add(box(0.96, 0.06, 0.06), M.door, -9.15, 2.13, 11.0);
    const lever = add(rbox(0.13, 0.018, 0.018, 0.008), M.steel, -8.85 + 0.05, 1.0, 10.95);
    add(new THREE.CylinderGeometry(0.026, 0.026, 0.01, 20).rotateX(Math.PI / 2), M.steel, -8.84, 1.0, 10.975);
  }

  // ---------- exterior glass: mullions + panes with rain ----------
  const glass = rainGlassMaterial();
  const glassBuild = (axis, fixed, a0, a1, segs, doorSeg = -1) => {
    // axis 'x': wall along x at z=fixed; axis 'z': wall along z at x=fixed
    const span = a1 - a0, seg = span / segs;
    const res = [];
    for (let i = 0; i <= segs; i++) {
      const a = a0 + i * seg;
      const mg = box(axis === 'x' ? 0.06 : 0.14, CEIL, axis === 'x' ? 0.14 : 0.06);
      add(mg, M.mullion, axis === 'x' ? a : fixed, CEIL / 2, axis === 'x' ? fixed : a);
    }
    // sill and head
    for (const y of [0.02, CEIL - 0.05]) add(box(axis === 'x' ? span : 0.16, 0.06, axis === 'x' ? 0.16 : span), M.mullion, axis === 'x' ? (a0 + a1) / 2 : fixed, y, axis === 'x' ? fixed : (a0 + a1) / 2);
    for (let i = 0; i < segs; i++) {
      const a = a0 + (i + 0.5) * seg;
      if (i === doorSeg) { res.push({ a, seg }); continue; }
      const p = new THREE.Mesh(glassPane(seg - 0.06, CEIL - 0.1), glass);
      p.position.set(axis === 'x' ? a : fixed, CEIL / 2, axis === 'x' ? fixed : a);
      p.rotation.y = axis === 'x' ? Math.PI : -Math.PI / 2;
      root.add(p);
    }
    if (axis === 'x') col(a0, fixed - 0.08, a1, fixed + 0.08); else col(fixed - 0.08, a0, fixed + 0.08, a1);
    return res;
  };
  glassBuild('x', 0, W0, 0, 8);                       // north glass
  const eastGreat = glassBuild('z', 0, 0, 11, 6, 4);   // east glass, great room; door in segment 4
  glassBuild('z', 0, 11, 15, 2);                      // east glass, gallery
  const eastBed = glassBuild('z', 0, 15, 26, 6, 2);   // east glass, bedroom; door in segment 2
  glassBuild('x', 26, W0, 0, 8);                      // south glass, bedroom

  // Sliding doors: a pane in a heavier frame that slides north over the fixed pane.
  const makeSlider = (seg, name) => {
    const g = new THREE.Group();
    const w = seg.seg, h = CEIL - 0.12;
    const p = new THREE.Mesh(glassPane(w - 0.1, h - 0.1), glass); p.rotation.y = -Math.PI / 2; g.add(p);
    for (const s of [-1, 1]) add(box(0.06, h, 0.05), M.mullion, 0.02, 0, s * (w / 2 - 0.025), g);
    for (const s of [-1, 1]) add(box(0.06, 0.05, w), M.mullion, 0.02, s * (h / 2 - 0.025), 0, g);
    add(rbox(0.03, 0.32, 0.03, 0.01), M.blackMetal, -0.04, 0, w / 2 - 0.08, g);
    add(rbox(0.03, 0.32, 0.03, 0.01), M.blackMetal, 0.08, 0, w / 2 - 0.08, g);
    g.position.set(0.04, CEIL / 2, seg.a);
    root.add(g);
    const door = { name, group: g, z0: seg.a, w, open: 0, target: 0, collider: colliders.length };
    colliders.push([-0.1, seg.a - w / 2, 0.1, seg.a + w / 2]);
    doors.push(door);
    interact.push({ kind: 'door', door, pos: new THREE.Vector3(0, 1.2, seg.a), label: name });
    // threshold
    add(box(0.2, 0.02, w), M.blackMetal, 0, 0.01, seg.a);
    return door;
  };
  // the segment list returned the door slots; the colliders for the glass line must leave the doorway passable
  colliders.forEach((c, i) => { if (c[0] === -0.08 && c[2] === 0.08 && c[1] === 0 && c[3] === 11) colliders[i] = [-0.08, 0, 0.08, eastGreat[0].a - eastGreat[0].seg / 2]; });
  col(-0.08, eastGreat[0].a + eastGreat[0].seg / 2, 0.08, 11);
  colliders.forEach((c, i) => { if (c[0] === -0.08 && c[2] === 0.08 && c[1] === 15 && c[3] === 26) colliders[i] = [-0.08, 15, 0.08, eastBed[0].a - eastBed[0].seg / 2]; });
  col(-0.08, eastBed[0].a + eastBed[0].seg / 2, 0.08, 26);
  makeSlider(eastGreat[0], 'Living room door');
  makeSlider(eastBed[0], 'Bedroom door');

  // Sheer curtains on a ceiling track by the dining table and in the bedroom (gently breathing)
  const sheerMat = phys({ color: 0xf5f0e6, roughness: 0.9, transmission: 0.0, transparent: true, opacity: 0.55, side: THREE.DoubleSide, sheen: 1, sheenColor: 0xffffff, sheenRoughness: 0.6, depthWrite: false });
  const curtains = [];
  const curtain = (x0, x1, z, w, thick = false, axis = 'x') => {
    const len = Math.abs(x1 - x0);
    const g = new THREE.PlaneGeometry(len, CEIL - 0.08, Math.round(len * 22), 8);
    const pos = g.attributes.position;
    const base = pos.array.slice();
    const mat = thick ? phys({ color: 0x5e5244, roughness: 0.95, side: THREE.DoubleSide, sheen: 1, sheenColor: 0xa99a88, sheenRoughness: 0.5, map: rep(T.linen.map, 3, 2) }) : sheerMat;
    const m = new THREE.Mesh(g, mat);
    if (axis === 'x') m.position.set((x0 + x1) / 2, (CEIL - 0.08) / 2 + 0.02, z);
    else { m.position.set(z, (CEIL - 0.08) / 2 + 0.02, (x0 + x1) / 2); m.rotation.y = Math.PI / 2; }
    m.castShadow = thick; m.receiveShadow = true;
    root.add(m);
    curtains.push({ pos, base, folds: len * 6 / (w || 1), thick });
    add(box(axis === 'x' ? len + 0.1 : 0.03, 0.025, axis === 'x' ? 0.03 : len + 0.1), M.blackMetal, axis === 'x' ? (x0 + x1) / 2 : z, CEIL - 0.03, axis === 'x' ? z : (x0 + x1) / 2);
  };
  curtain(-12.4, -10.2, 0.22, 1.4);
  curtain(-12.4, -10.9, 25.78, 1.2, true);
  curtain(-2.6, -0.2, 25.78, 1.5);
  curtain(15.3, 16.6, -0.22, 1.2, true, 'z');

  // ---------- kitchen ----------
  {
    const kx = W0, d = 0.62, top = 0.91;
    // base run
    add(box(d, top - 0.12, 7.4), M.cabinet, kx + d / 2, 0.12 + (top - 0.12) / 2, 6.9);
    add(box(d - 0.06, 0.12, 7.4), M.rubber, kx + d / 2 - 0.03, 0.06, 6.9);
    // drawer & door reveals
    for (let z = 3.2; z <= 10.6; z += 0.6) add(box(0.005, top - 0.14, 0.004), M.cabinetInner, kx + d + 0.002, 0.12 + (top - 0.12) / 2, z, root, { cast: false });
    for (const y of [0.42, 0.66]) add(box(0.005, 0.004, 7.4), M.cabinetInner, kx + d + 0.002, y, 6.9, root, { cast: false });
    for (let z = 3.5; z < 10.6; z += 0.6) add(rbox(0.02, 0.012, 0.16, 0.005), M.brass, kx + d + 0.015, 0.8, z);
    // countertop and backsplash
    const ct = add(box(d + 0.03, 0.03, 7.4), M.marble, kx + (d + 0.03) / 2, top + 0.015, 6.9);
    const bs = new THREE.PlaneGeometry(7.4, 0.62); bs.rotateY(Math.PI / 2);
    add(bs, M.tile, kx + 0.075, top + 0.03 + 0.31, 6.9, root, { cast: false });
    // uppers with under-cabinet light
    add(box(0.36, 0.78, 4.6), M.cabinet, kx + 0.18 + 0.07, 1.55 + 0.39, 5.2);
    add(box(0.36, 0.78, 1.6), M.cabinet, kx + 0.18 + 0.07, 1.55 + 0.39, 9.6);
    for (let z = 2.9 + 0.46; z < 7.5; z += 0.46) add(box(0.004, 0.76, 0.004), M.cabinetInner, kx + 0.432, 1.94, z, root, { cast: false });
    const strip = add(box(0.02, 0.008, 4.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.8, 0.55).multiplyScalar(4) }), kx + 0.38, 1.545, 5.2, root, { cast: false });
    // range with hood and open shelf between the uppers
    add(box(0.6, 0.02, 0.76), M.steel, kx + 0.33, top + 0.035, 8.1);
    for (const [dz, dx] of [[-0.18, -0.13], [0.18, -0.13], [-0.18, 0.13], [0.18, 0.13]]) {
      add(new THREE.TorusGeometry(0.07, 0.008, 6, 20).rotateX(Math.PI / 2), M.blackMetal, kx + 0.33 + dx, top + 0.05, 8.1 + dz);
      add(box(0.18, 0.012, 0.02), M.blackMetal, kx + 0.33 + dx, top + 0.058, 8.1 + dz);
    }
    for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(0.018, 0.018, 0.025, 14).rotateZ(Math.PI / 2), M.blackMetal, kx + d + 0.012, top - 0.08, 7.82 + i * 0.14);
    add(box(0.5, 0.5, 0.9), M.steel, kx + 0.3, 2.1, 8.1);
    add(box(0.32, 0.6, 0.3), M.steel, kx + 0.16, 2.6, 8.1);
    add(box(0.25, 0.03, 1.0), M.walnut, kx + 0.13, 1.55, 7.0);
    // sink and faucet
    add(box(0.46, 0.02, 0.7), M.steel, kx + 0.33, top + 0.025, 4.6);
    add(box(0.42, 0.2, 0.66), M.cabinetInner, kx + 0.33, top - 0.08, 4.6, root, { cast: false });
    const faucet = new THREE.Group(); faucet.position.set(kx + 0.12, top + 0.03, 4.6); root.add(faucet);
    add(new THREE.CylinderGeometry(0.018, 0.022, 0.3, 16), M.brass, 0, 0.15, 0, faucet);
    const arc = new THREE.TorusGeometry(0.11, 0.012, 10, 24, Math.PI); arc.rotateY(0);
    add(arc, M.brass, 0.11, 0.3, 0, faucet);
    add(new THREE.CylinderGeometry(0.014, 0.012, 0.06, 12), M.brass, 0.22, 0.27, 0, faucet);
    // fridge column
    add(box(0.66, 2.1, 0.9), M.cabinet, kx + 0.33, 1.05, 10.1);
    add(rbox(0.02, 0.6, 0.02, 0.008), M.brass, kx + 0.68, 1.2, 9.72);
    col(kx, 2.9, kx + d + 0.04, 10.6);
    // counter things: kettle, cutting board, knife magnet, oil bottles, fruit bowl, dish rack
    const kettle = new THREE.Group(); kettle.position.set(kx + 0.32, top + 0.03, 6.9); root.add(kettle);
    add(new THREE.CylinderGeometry(0.07, 0.09, 0.18, 24), M.steel, 0, 0.09, 0, kettle);
    add(new THREE.TorusGeometry(0.06, 0.01, 8, 16, Math.PI).rotateY(Math.PI / 2), M.blackMetal, 0, 0.2, 0, kettle);
    add(new THREE.CylinderGeometry(0.01, 0.018, 0.12, 8).rotateZ(-0.8), M.steel, 0.1, 0.12, 0, kettle);
    add(rbox(0.3, 0.025, 0.45, 0.01), M.walnut, kx + 0.36, top + 0.045, 5.6).rotation.y = 0.1;
    add(box(0.02, 0.04, 0.4), M.blackMetal, kx + 0.08, 1.25, 5.6);
    for (let i = 0; i < 4; i++) add(box(0.004, 0.2, 0.03), M.steel, kx + 0.1, 1.17, 5.45 + i * 0.1);
    for (let i = 0; i < 3; i++) {
      const b = add(new THREE.CylinderGeometry(0.03, 0.03, 0.22 + i * 0.03, 16), i === 1 ? M.bottleGreen : M.glass, kx + 0.12, top + 0.03 + (0.22 + i * 0.03) / 2, 7.55 + i * 0.07);
    }
  }
  // Island: waterfall marble, stools
  {
    const ix = -9.4, iz = 6.4, w = 1.0, L = 3.2, h = 0.92;
    add(box(w, 0.04, L), M.marble, ix, h - 0.02, iz);
    for (const s of [-1, 1]) add(box(w, h - 0.04, 0.04), M.marble, ix, (h - 0.04) / 2, iz + s * (L / 2 - 0.02));
    add(box(w - 0.12, h - 0.1, L - 0.1), M.cabinet, ix - 0.06, (h - 0.1) / 2 + 0.06, iz);
    add(box(w - 0.18, 0.06, L - 0.2), M.rubber, ix - 0.09, 0.03, iz);
    col(ix - w / 2, iz - L / 2, ix + w / 2, iz + L / 2);
    for (let i = 0; i < 3; i++) {
      const sz = iz - 1.0 + i * 1.0, sx = ix + w / 2 + 0.38 + (i === 1 ? 0.08 : 0);
      const st = new THREE.Group(); st.position.set(sx, 0, sz); st.rotation.y = (R() - 0.5) * 0.4; root.add(st);
      add(new THREE.CylinderGeometry(0.19, 0.17, 0.05, 28), M.leather, 0, 0.66, 0, st);
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const leg = add(new THREE.CylinderGeometry(0.012, 0.014, 0.66, 8), M.blackMetal, a * 0.12, 0.32, b * 0.12, st);
        leg.rotation.set(b * 0.12, 0, -a * 0.12);
      }
      add(new THREE.TorusGeometry(0.15, 0.008, 6, 24).rotateX(Math.PI / 2), M.brass, 0, 0.24, 0, st);
      col(sx - 0.2, sz - 0.2, sx + 0.2, sz + 0.2);
    }
    // fruit bowl, a laptop half-closed, a mug, a wine bottle and a glass with some left in it
    const bowl = add(new THREE.SphereGeometry(0.16, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.ceramicDark, ix - 0.1, h + 0.16, iz - 0.8);
    bowl.scale.y = 0.45;
    for (let i = 0; i < 6; i++) {
      const c = i < 3 ? 0xd9611e : i < 5 ? 0xc4b12a : 0x7a1a14;
      add(new THREE.SphereGeometry(0.038 + R() * 0.01, 16, 12), std({ color: c, roughness: 0.45 }), ix - 0.1 + (R() - 0.5) * 0.16, h + 0.05 + R() * 0.03, iz - 0.8 + (R() - 0.5) * 0.16);
    }
    const lap = new THREE.Group(); lap.position.set(ix + 0.1, h, iz + 0.6); lap.rotation.y = 0.3; root.add(lap);
    add(rbox(0.31, 0.012, 0.22, 0.005), M.steel, 0, 0.006, 0, lap);
    const lid = add(rbox(0.31, 0.006, 0.22, 0.003), M.steel, 0, 0.012, -0.11, lap);
    lid.geometry.translate(0, 0, 0.11); lid.rotation.x = -0.35;
    wineSet(ix - 0.2, h, iz + 1.15);
  }
  function wineSet(x, y, z) {
    const b = new THREE.Group(); b.position.set(x, y, z); root.add(b);
    add(new THREE.CylinderGeometry(0.037, 0.037, 0.22, 24), M.bottleGreen, 0, 0.11, 0, b);
    add(new THREE.CylinderGeometry(0.014, 0.037, 0.07, 24), M.bottleGreen, 0, 0.255, 0, b);
    add(new THREE.CylinderGeometry(0.014, 0.014, 0.06, 16), M.bottleGreen, 0, 0.32, 0, b);
    add(new THREE.CylinderGeometry(0.0145, 0.0145, 0.04, 16), std({ color: 0x5a1015, roughness: 0.6 }), 0, 0.335, 0, b);
    const lab = add(new THREE.CylinderGeometry(0.0375, 0.0375, 0.09, 24, 1, true, -0.9, 1.8), std({ map: T.labelRed, roughness: 0.8 }), 0, 0.1, 0, b);
    for (let i = 0; i < 2; i++) wineGlass(x + 0.14 + i * 0.12, y, z - 0.08 + i * 0.13, i === 0 ? 0.35 : 0);
  }
  function wineGlass(x, y, z, fill) {
    const pts = [];
    for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(new THREE.Vector2(0.0 + 0.042 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62) + (t > 0.8 ? -0.005 * (t - 0.8) * 5 : 0), 0.11 + t * 0.12)); }
    const bowlG = new THREE.LatheGeometry([new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.035, 0.0), new THREE.Vector2(0.036, 0.003), new THREE.Vector2(0.004, 0.006), new THREE.Vector2(0.0035, 0.11), ...pts], 32);
    const g = add(bowlG, M.glass, x, y, z, root, { cast: false });
    if (fill > 0) add(new THREE.CylinderGeometry(0.034, 0.02, 0.035, 24), M.wine, x, y + 0.13, z, root, { cast: false });
  }

  // ---------- dining ----------
  {
    const tx = -10.6, tz = 1.7;
    add(rbox(2.0, 0.045, 0.95, 0.015), M.walnut, tx, 0.75, tz);
    for (const [a, b] of [[-0.85, -0.38], [0.85, -0.38], [-0.85, 0.38], [0.85, 0.38]]) add(rbox(0.06, 0.73, 0.06, 0.01), M.walnut, tx + a, 0.365, tz + b);
    add(box(1.7, 0.06, 0.03), M.walnut, tx, 0.69, tz - 0.38); add(box(1.7, 0.06, 0.03), M.walnut, tx, 0.69, tz + 0.38);
    col(tx - 1.0, tz - 0.48, tx + 1.0, tz + 0.48);
    for (const [cx, cz, ry] of [[-0.55, -0.72, 0], [0.5, -0.74, 0.05], [-0.5, 0.74, Math.PI], [0.55, 0.72, Math.PI - 0.08], [1.25, 0.02, -Math.PI / 2 + 0.1]]) chair(tx + cx, tz + cz, ry);
    // candles in brass holders, a linen runner, a carafe
    add(box(1.6, 0.004, 0.34), M.linen, tx, 0.775, tz, root, { cast: false });
    for (const dx of [-0.18, 0.05, 0.22]) {
      const h = 0.16 + R() * 0.12;
      add(new THREE.CylinderGeometry(0.03, 0.035, 0.03, 20), M.brass, tx + dx, 0.79, tz + (R() - 0.5) * 0.08);
      add(new THREE.CylinderGeometry(0.011, 0.011, h, 12), M.paper, tx + dx, 0.8 + h / 2, tz + (R() - 0.5) * 0.01);
      const fl = add(new THREE.SphereGeometry(0.008, 8, 6), M.flame, tx + dx, 0.8 + h + 0.014, tz, root, { cast: false });
      fl.scale.set(1, 2.4, 1);
      lamps.push({ candle: true, mesh: fl, baseY: fl.position.y, phase: R() * 10 });
    }
    const candle = new THREE.PointLight(kelvin(1900), 0.45, 6, 2); candle.position.set(tx + 0.03, 1.05, tz); root.add(candle);
    lamps.push({ candleLight: candle });
  }
  function chair(x, z, ry) {
    const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = ry; root.add(c);
    add(rbox(0.46, 0.05, 0.44, 0.02), M.oak, 0, 0.45, 0, c);
    add(rbox(0.44, 0.06, 0.42, 0.03), M.cushion, 0, 0.49, 0.01, c);
    for (const [a, b] of [[-0.2, -0.19], [0.2, -0.19], [-0.2, 0.19], [0.2, 0.19]]) add(rbox(0.035, 0.45, 0.035, 0.008), M.oak, a, 0.225, b, c);
    for (const a of [-0.2, 0.2]) add(rbox(0.03, 0.42, 0.03, 0.008), M.oak, a, 0.68, 0.2, c).rotation.x = -0.1;
    const back = add(rbox(0.44, 0.16, 0.025, 0.012), M.oak, 0, 0.82, 0.215, c); back.rotation.x = -0.12;
    const w = 0.5;
    const wx = x, wz = z;
    col(wx - 0.24, wz - 0.24, wx + 0.24, wz + 0.24);
  }
  // Dining pendant: a big paper lantern
  {
    const lantern = add(new THREE.SphereGeometry(0.32, 32, 20), phys({ color: 0xfaf3e3, roughness: 1, transmission: 0.0, emissive: new THREE.Color(1, 0.72, 0.42), emissiveIntensity: 0.6, side: THREE.DoubleSide }), -10.6, 1.95, 1.7, root, { cast: false });
    lantern.scale.y = 0.9;
    add(new THREE.CylinderGeometry(0.002, 0.002, 0.7, 4), M.blackMetal, -10.6, 2.5, 1.7);
    const pl = new THREE.PointLight(kelvin(2600), 2.2, 9, 2); pl.position.set(-10.6, 1.9, 1.7); root.add(pl);
    lamps.push({ light: pl, mesh: lantern, on: true, power: 2.2, emissive: 0.6, name: 'dining lantern', pos: new THREE.Vector3(-10.6, 1.95, 1.7) });
  }
  // Island pendants: two smoked-glass globes
  for (const z of [5.6, 7.2]) {
    const g = add(new THREE.SphereGeometry(0.13, 28, 18), phys({ color: 0x6b5a4a, roughness: 0.1, transmission: 0.4, thickness: 0.01, emissive: new THREE.Color(1, 0.62, 0.3), emissiveIntensity: 0.45 }), -9.4, 1.62, z, root, { cast: false });
    add(new THREE.CylinderGeometry(0.003, 0.003, 1.1, 4), M.blackMetal, -9.4, 2.3, z);
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 16), M.brass, -9.4, 2.83, z);
    const pl = new THREE.PointLight(kelvin(2400), 1.1, 7, 2); pl.position.set(-9.4, 1.55, z); root.add(pl);
    lamps.push({ light: pl, mesh: g, on: true, power: 1.1, emissive: 0.45, name: 'island pendants', pos: new THREE.Vector3(-9.4, 1.6, z) });
  }
  // under-cabinet rect light
  {
    const ra = new THREE.RectAreaLight(kelvin(2900), 0.6, 4.4, 0.05);
    ra.position.set(W0 + 0.38, 1.54, 5.2); ra.lookAt(W0 + 0.38, 0, 5.2); ra.rotateZ(Math.PI / 2);
    root.add(ra);
    lamps.push({ light: ra, on: true, power: 0.6, name: 'cabinet lights' });
  }

  // ---------- living area ----------
  // Rug
  add(new THREE.PlaneGeometry(3.4, 4.6).rotateX(-Math.PI / 2), M.rug, -3.0, 0.006, 4.2, root, { cast: false });
  // Sectional sofa: back to the room, facing the east glass; chaise at the north end
  {
    const s = new THREE.Group(); s.position.set(-4.7, 0, 4.4); root.add(s);
    const L = 3.0, D = 0.98;
    add(rbox(D, 0.14, L, 0.03), M.blackMetal, 0, 0.1, 0, s);
    add(rbox(D, 0.24, L, 0.07), M.boucle, 0.0, 0.3, 0, s);
    for (let i = 0; i < 3; i++) {
      const c = add(rbox(D - 0.22, 0.17, L / 3 - 0.02, 0.07, 4), M.boucle, 0.1, 0.505, -L / 2 + L / 6 + i * L / 3, s);
      c.rotation.z = (R() - 0.5) * 0.02;
      const b = add(rbox(0.24, 0.42, L / 3 - 0.03, 0.1, 4), M.boucle, -D / 2 + 0.14, 0.68, -L / 2 + L / 6 + i * L / 3, s);
      b.rotation.z = 0.12 + (R() - 0.5) * 0.04;
    }
    add(rbox(0.2, 0.62, L, 0.06), M.boucle, -D / 2 + 0.1, 0.5, 0, s);
    add(rbox(D, 0.5, 0.2, 0.07), M.boucle, 0, 0.42, L / 2 + 0.06, s);
    // chaise
    add(rbox(1.7, 0.24, 0.95, 0.07), M.boucle, 0.36, 0.3, -L / 2 - 0.47, s);
    add(rbox(1.5, 0.17, 0.9, 0.07, 4), M.boucle, 0.42, 0.5, -L / 2 - 0.47, s);
    add(rbox(0.24, 0.42, 0.9, 0.1, 4), M.boucle, -D / 2 + 0.14, 0.68, -L / 2 - 0.47, s).rotation.z = 0.12;
    add(rbox(0.2, 0.62, 0.95, 0.06), M.boucle, -D / 2 + 0.1, 0.5, -L / 2 - 0.47, s);
    add(rbox(1.7, 0.14, 0.95, 0.03), M.blackMetal, 0.36, 0.1, -L / 2 - 0.47, s);
    // cushions and a thrown blanket
    for (const [z, m, r] of [[0.9, M.cushion, 0.25], [0.45, M.cushion2, -0.15], [-1.9, M.cushion, 0.1]]) {
      const c = add(rbox(0.14, 0.45, 0.48, 0.07, 4), m, -0.2, 0.82, z, s); c.rotation.set(0, r, 0.3);
    }
    const bl = add(rbox(0.9, 0.035, 0.7, 0.017, 2), M.throw, 0.15, 0.6, 1.05, s); bl.rotation.set(0.05, 0.4, -0.1);
    const bl2 = add(rbox(0.6, 0.03, 0.45, 0.015, 2), M.throw, 0.5, 0.48, 1.25, s); bl2.rotation.set(0.0, 0.1, 0.9);
    col(-4.7 - D / 2, 4.4 - L / 2 - 0.95, -4.7 + D / 2, 4.4 + L / 2 + 0.16);
    col(-4.7 - D / 2, 4.4 - L / 2 - 0.95, -4.7 + D / 2 + 1.2, 4.4 - L / 2);
  }
  // Coffee table: travertine slab on a plinth, with books, a mug that still steams, a tray
  let mugPos;
  {
    const tx = -2.9, tz = 4.7;
    const trav = std({ color: 0xd6c9b1, roughness: 0.55, map: T.smudge, normalMap: T.concrete.normalMap, normalScale: new THREE.Vector2(0.3, 0.3) });
    add(rbox(1.3, 0.06, 0.75, 0.02), trav, tx, 0.36, tz);
    add(rbox(0.9, 0.33, 0.42, 0.02), trav, tx, 0.165, tz);
    col(tx - 0.65, tz - 0.38, tx + 0.65, tz + 0.38);
    // stack of books
    let y = 0.39;
    for (let i = 0; i < 3; i++) {
      const bw = 0.24 + R() * 0.08, bd = 0.3 + R() * 0.06, bh = 0.025 + R() * 0.02;
      const bk = add(box(bw, bh, bd), std({ color: [0x1f2a44, 0xe8e1d0, 0x7a3b2e][i], roughness: 0.7 }), tx - 0.35, y + bh / 2, tz - 0.05);
      bk.rotation.y = (R() - 0.5) * 0.3; y += bh;
    }
    // mug
    mugPos = new THREE.Vector3(tx + 0.25, 0.39, tz + 0.12);
    const mug = add(new THREE.CylinderGeometry(0.042, 0.038, 0.095, 28, 1, true), M.ceramic, mugPos.x, 0.39 + 0.0475, mugPos.z);
    add(new THREE.CircleGeometry(0.038, 24).rotateX(-Math.PI / 2), M.ceramic, mugPos.x, 0.391, mugPos.z);
    add(new THREE.CircleGeometry(0.039, 24).rotateX(-Math.PI / 2), std({ color: 0x1b0f08, roughness: 0.15 }), mugPos.x, 0.47, mugPos.z, root, { cast: false });
    add(new THREE.TorusGeometry(0.027, 0.007, 8, 16), M.ceramic, mugPos.x + 0.05, 0.44, mugPos.z);
    // tray with remote and a candle
    add(rbox(0.36, 0.02, 0.22, 0.008), M.brass, tx + 0.2, 0.4, tz - 0.18);
    add(rbox(0.04, 0.015, 0.16, 0.006), M.rubber, tx + 0.12, 0.418, tz - 0.18);
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.07, 20), M.ceramicDark, tx + 0.28, 0.445, tz - 0.18);
  }
  // Leather lounge chair by the glass, angled toward the uptown view
  {
    const c = new THREE.Group(); c.position.set(-1.25, 0, 8.2); c.rotation.y = -2.4; root.add(c);
    add(rbox(0.78, 0.18, 0.78, 0.06, 4), M.leather, 0, 0.36, 0, c);
    add(rbox(0.78, 0.62, 0.14, 0.06, 4), M.leather, 0, 0.72, 0.36, c).rotation.x = -0.18;
    for (const s of [-1, 1]) add(rbox(0.1, 0.2, 0.7, 0.04), M.leather, s * 0.4, 0.52, 0.02, c);
    for (const s of [-1, 1]) for (const t of [-1, 1]) add(new THREE.CylinderGeometry(0.014, 0.01, 0.28, 10), M.walnut, s * 0.33, 0.14, t * 0.3, c);
    col(-1.75, 7.7, -0.75, 8.7);
    // ottoman
    add(rbox(0.5, 0.36, 0.45, 0.06, 4), M.leather, -0.6, 0.18, 7.3);
    col(-0.85, 7.07, -0.35, 7.53);
  }
  // Side table + table lamp at the sofa's south end
  {
    const x = -4.7, z = 6.3;
    add(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 40), M.walnut, x, 0.55, z);
    add(new THREE.CylinderGeometry(0.03, 0.05, 0.54, 16), M.walnut, x, 0.27, z);
    add(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 32), M.walnut, x, 0.01, z);
    col(x - 0.26, z - 0.26, x + 0.26, z + 0.26);
    add(new THREE.SphereGeometry(0.09, 28, 18), M.ceramic, x, 0.66, z);
    add(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 8), M.brass, x, 0.8, z);
    const shade = add(new THREE.CylinderGeometry(0.11, 0.16, 0.2, 32, 1, true), M.lampShade.clone(), x, 0.92, z, root, { cast: false });
    shade.material.emissive = new THREE.Color(1, 0.7, 0.4); shade.material.emissiveIntensity = 0.35;
    const pl = new THREE.PointLight(kelvin(2700), 1.4, 6, 2); pl.position.set(x, 0.9, z); root.add(pl);
    lamps.push({ light: pl, mesh: shade, on: true, power: 1.4, emissive: 0.35, name: 'table lamp', pos: new THREE.Vector3(x, 0.9, z) });
  }
  // Arc floor lamp: marble base behind the sofa, brass arm arcing over the coffee table
  {
    const bx = -5.45, bz = 3.0;
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 6), M.marble, bx, 0.04, bz);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(bx, 0.08, bz), new THREE.Vector3(bx + 0.3, 2.65, bz + 0.6), new THREE.Vector3(-3.0, 2.05, 4.6));
    add(new THREE.TubeGeometry(curve, 48, 0.012, 8), M.brass, 0, 0, 0);
    const sh = new THREE.Group(); sh.position.set(-3.0, 2.0, 4.6); root.add(sh);
    const shade = add(new THREE.SphereGeometry(0.2, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.45), std({ color: 0x1a1a1a, roughness: 0.35, metalness: 0.6, side: THREE.DoubleSide }), 0, 0, 0, sh);
    const bulb = add(new THREE.SphereGeometry(0.05, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.78, 0.5).multiplyScalar(3) }), 0, -0.04, 0, sh, { cast: false });
    const sp = new THREE.SpotLight(kelvin(2700), 7, 9, 0.95, 0.65, 2);
    sp.position.set(-3.0, 1.95, 4.6); sp.target.position.set(-3.0, 0, 4.7);
    sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -0.0004; sp.shadow.radius = 4; sp.shadow.camera.near = 0.1; sp.shadow.camera.far = 6;
    root.add(sp, sp.target);
    lamps.push({ light: sp, mesh: bulb, on: true, power: 7, name: 'arc lamp', pos: new THREE.Vector3(-3.0, 1.95, 4.6), basic: true });
    col(bx - 0.2, bz - 0.2, bx + 0.2, bz + 0.2);
  }
  // Record console on the great room's south wall: walnut, turntable spinning, speakers, art above
  let platter;
  {
    const x = -5.4, z = 10.73;
    add(box(2.0, 0.6, 0.45), M.walnut, x, 0.32, z);
    for (const lx of [-0.95, 0.95]) for (const lz of [-0.18, 0.18]) add(new THREE.CylinderGeometry(0.015, 0.012, 0.12, 8), M.blackMetal, x + lx, 0.06, z + lz);
    for (let i = 0; i < 4; i++) add(box(0.004, 0.5, 0.004), M.cabinetInner, x - 0.75 + i * 0.5, 0.33, z - 0.226, root, { cast: false });
    // records in the left cubby (visible edges)
    for (let i = 0; i < 40; i++) add(box(0.004, 0.31, 0.31), std({ color: [0x111111, 0x2a1d14, 0xd4c7a8, 0x7c2b21, 0x22344a][i % 5], roughness: 0.7 }), x - 0.9 + i * 0.008, 0.33, z - 0.02);
    // turntable
    add(rbox(0.44, 0.1, 0.35, 0.01), M.walnut, x + 0.35, 0.67, z);
    platter = add(new THREE.CylinderGeometry(0.15, 0.15, 0.015, 48), M.vinyl, x + 0.3, 0.73, z);
    add(new THREE.CylinderGeometry(0.045, 0.045, 0.002, 24), std({ color: 0xc23b22, roughness: 0.6 }), 0, 0.0085, 0, platter);
    const arm = add(box(0.008, 0.008, 0.24), M.steel, x + 0.5, 0.75, z - 0.02); arm.rotation.y = 0.35;
    // speakers
    for (const s of [-1, 1]) {
      add(rbox(0.22, 0.34, 0.25, 0.01), M.walnut, x + s * 0.8, 0.79, z);
      add(new THREE.CircleGeometry(0.07, 24), M.rubber, x + s * 0.8, 0.76, z - 0.126, root, { cast: false }).rotation.y = Math.PI;
      add(new THREE.CircleGeometry(0.025, 16), M.steel, x + s * 0.8, 0.88, z - 0.126, root, { cast: false }).rotation.y = Math.PI;
    }
    col(x - 1.0, z - 0.25, x + 1.0, z + 0.25);
    frame(x, 1.75, z + 0.08, 0.9, 1.2, T.art1, Math.PI);
  }
  function frame(x, y, z, w, h, map, ry, axis = 'z') {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; root.add(g);
    add(box(w + 0.06, h + 0.06, 0.035), M.blackMetal, 0, 0, 0, g);
    add(box(w - 0.02, h - 0.02, 0.01), M.paper, 0, 0, 0.018, g);
    add(new THREE.PlaneGeometry(w - 0.14, h - 0.14), std({ map, roughness: 0.85 }), 0, 0, 0.024, g, { cast: false });
    add(new THREE.PlaneGeometry(w, h), phys({ roughness: 0.03, transparent: true, opacity: 0.06, depthWrite: false }), 0, 0, 0.03, g, { cast: false });
  }
  frame(W0 + 0.03, 1.6, 1.9, 1.1, 0.75, T.art3, Math.PI / 2);

  // Plants: fiddle-leaf fig by the north glass, a monstera by the gallery
  fig(-7.6, 0.7);
  monstera(-0.8, 10.1);
  function pot(x, z, r, h, mat = M.pot) {
    add(new THREE.CylinderGeometry(r, r * 0.82, h, 32), mat, x, h / 2, z);
    add(new THREE.CylinderGeometry(r * 0.94, r * 0.94, 0.01, 32), M.soil, x, h - 0.04, z);
    col(x - r, z - r, x + r, z + r);
  }
  function leafGeo(len, wid, cup = 0.3) {
    const g = new THREE.PlaneGeometry(wid, len, 4, 8); g.translate(0, len / 2, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / len, x = p.getX(i) / (wid / 2);
      const prof = Math.max(0, Math.sin(Math.min(1, Math.max(0, y) * 1.1) * Math.PI)) ** 0.7;
      p.setX(i, p.getX(i) * prof);
      p.setZ(i, -Math.abs(x * prof) * cup * wid + Math.sin(y * Math.PI) * 0.04 * len);
    }
    g.computeVertexNormals();
    return g;
  }
  function fig(x, z) {
    pot(x, z, 0.24, 0.48, M.potDark);
    const trunk = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 0.45, z), new THREE.Vector3(x + 0.05, 1.1, z - 0.02), new THREE.Vector3(x - 0.04, 1.7, z + 0.05), new THREE.Vector3(x + 0.02, 2.05, z)]);
    add(new THREE.TubeGeometry(trunk, 20, 0.022, 6), std({ color: 0x5b4a3a, roughness: 0.9 }), 0, 0, 0);
    const leaves = [];
    for (let i = 0; i < 46; i++) {
      const t = 0.3 + (i / 46) * 0.7, p = trunk.getPoint(t);
      const g = leafGeo(0.26 + R() * 0.12, 0.2 + R() * 0.06, 0.25);
      const m4 = new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.4 - R() * 0.9, i * 2.4, (R() - 0.5) * 0.6, 'YXZ')), new THREE.Vector3(1, 1, 1));
      g.applyMatrix4(m4); leaves.push(g);
    }
    add(mergeGeometries(leaves), M.plantLeaf, 0, 0, 0);
  }
  function monstera(x, z) {
    pot(x, z, 0.28, 0.42, M.pot);
    const leaves = [];
    for (let i = 0; i < 14; i++) {
      const a = i * 2.39, h = 0.6 + R() * 0.7, r = 0.15 + R() * 0.3;
      const tip = new THREE.Vector3(x + Math.cos(a) * r, 0.4 + h, z + Math.sin(a) * r);
      const stem = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, 0.4, z), new THREE.Vector3(x + Math.cos(a) * r * 0.3, 0.4 + h * 0.8, z + Math.sin(a) * r * 0.3), tip);
      leaves.push(new THREE.TubeGeometry(stem, 10, 0.008, 5).toNonIndexed());
      const g = leafGeo(0.42 + R() * 0.15, 0.4 + R() * 0.1, 0.15).toNonIndexed();
      // fenestrations: drop some triangles near the edges
      const p = g.attributes.position;
      const m4 = new THREE.Matrix4().compose(tip, new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.0 - R() * 0.5, -a + Math.PI / 2, 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
      g.applyMatrix4(m4);
      leaves.push(g);
    }
    add(mergeGeometries(leaves.map(g => { g.deleteAttribute('uv'); return g; })), M.plantLeaf, 0, 0, 0);
  }

  // Recessed downlights (dimmed) and HVAC grille, smoke detector with its green blink
  const downs = [[-2.5, 2.5], [-2.5, 6.5], [-6.5, 2.5], [-6.5, 6.5], [-10.6, 4.2], [-10.6, 8.6], [-1.5, 13], [-6, 18], [-6, 23], [-2, 20.5]];
  for (const [x, z] of downs) {
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.01, 24), M.ceiling, x, CEIL - 0.004, z, root, { cast: false });
    add(new THREE.CircleGeometry(0.04, 20).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.75, 0.5).multiplyScalar(0.25) }), x, CEIL - 0.01, z, root, { cast: false });
  }
  add(box(1.2, 0.01, 0.2), std({ color: 0xdedad2, roughness: 0.6 }), -7.5, CEIL - 0.006, 0.5, root, { cast: false });
  for (let i = 0; i < 20; i++) add(box(0.004, 0.012, 0.18), M.rubber, -8.08 + i * 0.06, CEIL - 0.012, 0.5, root, { cast: false });
  add(new THREE.CylinderGeometry(0.065, 0.07, 0.035, 24), M.ceramic, -5.5, CEIL - 0.018, 8.5);
  const smokeLed = add(new THREE.SphereGeometry(0.003, 6, 4), M.led, -5.5 + 0.03, CEIL - 0.04, 8.5, root, { cast: false });
  // thermostat, light switches, outlets
  add(rbox(0.09, 0.09, 0.02, 0.008), M.ceramicDark, -8.0, 1.45, 10.92);
  add(new THREE.PlaneGeometry(0.05, 0.02), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.95, 1).multiplyScalar(0.6) }), -8.0, 1.46, 10.909, root, { cast: false }).rotation.y = Math.PI;
  for (const [x, z, ry] of [[-8.4, 10.92, Math.PI], [-2.75, 14.92, Math.PI]]) add(rbox(0.075, 0.12, 0.01, 0.004), M.ceramic, x, 1.2, z).rotation.y = ry;
  for (const [x, z, ry] of [[-7.0, 10.92, 0], [-3.4, 10.92, 0], [W0 + 0.01, 1.3, Math.PI / 2], [-11.0, 15.08, 0]]) add(rbox(0.07, 0.11, 0.01, 0.004), M.ceramic, x, 0.3, z).rotation.y = ry;

  // ---------- gallery: floor-to-ceiling bookshelf ----------
  {
    const x = -2.88, z0 = 11.08, z1 = 14.92, depth = 0.32;
    const sh = new THREE.Group(); root.add(sh);
    for (let y = 0.1; y <= CEIL - 0.1; y += 0.36) add(box(depth, 0.025, z1 - z0), M.oak, x + depth / 2, y, (z0 + z1) / 2, sh);
    for (let z = z0; z <= z1 + 0.01; z += 0.96) add(box(depth, CEIL - 0.1, 0.025), M.oak, x + depth / 2, (CEIL - 0.1) / 2 + 0.05, z, sh);
    // books, instanced with atlas UVs per spine
    const bookG = new THREE.BoxGeometry(1, 1, 1);
    const count = 380;
    const books = new THREE.InstancedMesh(bookG, M.books, count);
    const uvOff = new Float32Array(count);
    let i = 0;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let y = 0.1; y < CEIL - 0.4 && i < count; y += 0.36) {
      let z = z0 + 0.03;
      while (z < z1 - 0.05 && i < count) {
        if (Math.abs(((z - z0) % 0.96)) < 0.03) { z += 0.03; continue; }
        if (R() < 0.04) { z += 0.12 + R() * 0.2; continue; }  // a gap, or a little object
        const t = 0.018 + R() * 0.035, hgt = 0.2 + R() * 0.11, dep = 0.15 + R() * 0.08;
        const lean = R() < 0.05 ? 0.25 : 0;
        q.setFromEuler(new THREE.Euler(lean, 0, 0));
        m4.compose(new THREE.Vector3(x + 0.03 + dep / 2, y + 0.0125 + hgt / 2, z + t / 2), q, new THREE.Vector3(dep, hgt, t));
        books.setMatrixAt(i, m4);
        uvOff[i] = (R() * 64) | 0;
        z += t + 0.001; i++;
      }
    }
    books.count = i;
    books.geometry.setAttribute('aSpine', new THREE.InstancedBufferAttribute(uvOff, 1));
    M.books.onBeforeCompile = shd => {
      shd.vertexShader = shd.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSpine;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = vec2((aSpine + (normal.x > 0.5 ? uv.x : 0.5)) / 64.0, normal.x > 0.5 ? uv.y : 0.5);\n#endif');
    };
    books.castShadow = true; books.receiveShadow = true;
    root.add(books);
    col(x, z0, x + depth + 0.05, z1);
    // reading spot: a little stool and a brass floor lamp near the glass
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.45, 28), M.walnut, -1.4, 0.225, 13.6);
    col(-1.6, 13.4, -1.2, 13.8);
  }

  // ---------- bedroom ----------
  {
    // bed: headboard against the west wall
    const bx = W0 + 1.15, bz = 20.5;
    add(rbox(2.15, 0.26, 2.0, 0.03), M.walnut, bx, 0.2, bz);
    add(rbox(2.05, 0.24, 1.9, 0.08, 4), M.linen, bx, 0.44, bz);
    const duv = add(rbox(1.75, 0.12, 2.1, 0.06, 4), M.duvet, bx + 0.22, 0.6, bz);
    duv.rotation.z = -0.02;
    const fold = add(rbox(0.35, 0.1, 2.12, 0.05, 3), M.duvet, bx - 0.48, 0.64, bz); fold.rotation.z = 0.08;
    for (const s of [-0.45, 0.45]) {
      const p = add(rbox(0.35, 0.16, 0.62, 0.08, 4), M.linen, bx - 0.72, 0.68, bz + s); p.rotation.z = 0.45;
    }
    add(rbox(0.12, 1.15, 2.2, 0.03), M.boucle, W0 + 0.07, 0.58, bz);
    col(W0, bz - 1.05, bx + 1.08, bz + 1.05);
    // nightstands with lamps (one on), phone charging, a book, glass of water
    for (const s of [-1, 1]) {
      const nz = bz + s * 1.35;
      add(rbox(0.45, 0.5, 0.45, 0.02), M.walnut, W0 + 0.3, 0.25, nz);
      col(W0, nz - 0.23, W0 + 0.53, nz + 0.23);
      add(new THREE.CylinderGeometry(0.06, 0.08, 0.3, 24), M.ceramic, W0 + 0.3, 0.65, nz);
      const shade = add(new THREE.CylinderGeometry(0.12, 0.15, 0.18, 28, 1, true), M.lampShade.clone(), W0 + 0.3, 0.88, nz, root, { cast: false });
      if (s < 0) {
        shade.material.emissive = new THREE.Color(1, 0.68, 0.38); shade.material.emissiveIntensity = 0.3;
        const pl = new THREE.PointLight(kelvin(2500), 0.9, 6, 2); pl.position.set(W0 + 0.3, 0.86, nz); root.add(pl);
        lamps.push({ light: pl, mesh: shade, on: true, power: 0.9, emissive: 0.3, name: 'bedside lamp', pos: new THREE.Vector3(W0 + 0.3, 0.86, nz) });
        add(rbox(0.075, 0.009, 0.15, 0.004), M.screen, W0 + 0.36, 0.505, nz + 0.12);
        add(new THREE.CylinderGeometry(0.03, 0.028, 0.1, 18), M.glass, W0 + 0.22, 0.55, nz + 0.14, root, { cast: false });
      } else {
        add(box(0.14, 0.03, 0.2), std({ color: 0x5b1a1a, roughness: 0.7 }), W0 + 0.32, 0.515, nz - 0.05);
        // alarm clock with dim red digits
        add(rbox(0.12, 0.06, 0.05, 0.01), M.screen, W0 + 0.36, 0.53, nz + 0.12);
        add(new THREE.PlaneGeometry(0.08, 0.025), M.clockDigits, W0 + 0.387, 0.53, nz + 0.12, root, { cast: false }).rotation.y = Math.PI / 2;
      }
    }
    // dresser and mirror, wardrobe, bench, rug, armchair by the corner glass
    add(box(1.6, 0.8, 0.5), M.oak, -7.2, 0.4, 15.33); col(-8.0, 15.07, -6.4, 15.6);
    for (let i = 0; i < 3; i++) add(box(1.56, 0.004, 0.004), M.cabinetInner, -7.2, 0.27 + i * 0.25, 15.582, root, { cast: false });
    add(rbox(0.7, 1.0, 0.03, 0.01), M.chrome, -7.2, 1.45, 15.1);
    add(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 20), M.ceramicDark, -7.7, 0.86, 15.35);
    add(box(2.2, 2.6, 0.62), M.oak, -10.0, 1.3, 15.38); col(-11.1, 15.07, -8.9, 15.7);
    add(box(0.004, 2.5, 0.004), M.cabinetInner, -10.0, 1.3, 15.69, root, { cast: false });
    add(rbox(0.4, 0.42, 1.4, 0.03), M.leather, bx + 1.3, 0.21, bz); col(bx + 1.1, bz - 0.7, bx + 1.5, bz + 0.7);
    add(new THREE.PlaneGeometry(3.0, 3.6).rotateX(-Math.PI / 2), M.rug, bx + 0.9, 0.006, bz, root, { cast: false });
    const ch = new THREE.Group(); ch.position.set(-1.2, 0, 24.6); ch.rotation.y = -0.7; root.add(ch);
    add(rbox(0.75, 0.42, 0.75, 0.15, 5), M.boucle, 0, 0.25, 0, ch);
    add(rbox(0.75, 0.55, 0.2, 0.1, 4), M.boucle, 0, 0.6, 0.3, ch);
    col(-1.65, 24.15, -0.75, 25.05);
    frame(-7.2, 1.8, 15.12, 0.6, 0.8, T.art2, 0);

    // En-suite bath in the north-east corner of the room, and the short hall that leads in from
    // the gallery past it. Door shut, the bathroom light left on: a warm line under the door.
    wall(-5.6, 15, -5.6, 21);
    wall(-5.6, 21, -4.9, 21); wall(-4.1, 21, -2.8, 21);
    wall(-4.9, 21, -4.1, 21, CEIL - 2.1, 2.1, M.wall, 0.14, false);
    wall(-2.8, 15.07, -2.8, 21);
    col(-5.67, 15, -5.53, 21); col(-5.6, 20.93, -2.73, 21.07); col(-2.87, 15, -2.73, 21);
    add(box(0.8, 2.09, 0.04), M.walnut, -4.5, 1.05, 21.0);
    for (const s of [-1, 1]) add(rbox(0.12, 0.02, 0.025, 0.008), M.brushed, -4.2, 1.02, 21 + s * 0.04);
    add(box(0.78, 0.004, 0.18), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.8, 0.58).multiplyScalar(0.55), transparent: true, opacity: 0.5, depthWrite: false }), -4.5, 0.003, 21.12, root, { cast: false, receive: false });
    add(box(0.78, 0.012, 0.004), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.8, 0.58).multiplyScalar(2.2) }), -4.5, 0.007, 21.03, root, { cast: false, receive: false });
    frame(-2.71, 1.55, 18.0, 0.7, 0.95, T.art3, Math.PI / 2);
    frame(-5.69, 1.6, 18.0, 1.1, 0.8, T.art1, -Math.PI / 2);

    // reading corner by the south glass: floor lamp beside the chair
    {
      const lx = -2.15, lz = 25.35;
      add(new THREE.CylinderGeometry(0.16, 0.17, 0.025, 32), M.blackMetal, lx, 0.012, lz);
      add(new THREE.CylinderGeometry(0.011, 0.011, 1.42, 12), M.brass, lx, 0.72, lz);
      const shade = add(new THREE.CylinderGeometry(0.2, 0.22, 0.3, 36, 1, true), M.lampShade.clone(), lx, 1.5, lz, root, { cast: false });
      shade.material.emissive = new THREE.Color(1, 0.7, 0.4); shade.material.emissiveIntensity = 0.32;
      const pl = new THREE.PointLight(kelvin(2600), 1.0, 6, 2); pl.position.set(lx, 1.42, lz); root.add(pl);
      lamps.push({ light: pl, mesh: shade, on: true, power: 1.0, emissive: 0.32, name: 'reading lamp', pos: new THREE.Vector3(lx, 1.45, lz) });
      col(lx - 0.18, lz - 0.18, lx + 0.18, lz + 0.18);
      // side table with a stack of books and reading glasses
      add(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 32), M.walnut, -0.55, 0.52, 25.2);
      add(new THREE.CylinderGeometry(0.03, 0.05, 0.5, 16), M.walnut, -0.55, 0.26, 25.2);
      add(box(0.2, 0.04, 0.27), std({ color: 0x24384a, roughness: 0.75 }), -0.56, 0.555, 25.2).rotation.y = 0.3;
      add(box(0.18, 0.03, 0.25), std({ color: 0xc9b48a, roughness: 0.8 }), -0.55, 0.59, 25.21).rotation.y = -0.1;
      col(-0.8, 24.95, -0.3, 25.45);
    }
  }

  // ---------- the rest of floor 44, and the tower above and below ----------
  const tower = new THREE.Group(); root.add(tower);
  {
    // west half of the floor at our level (other unit + core), seen only from outside
    const info = [0.4, 3, 0.35, STOREY], extra = [0, 0, 0, 2.8];
    const mk = (w, h, d, x, y, z) => {
      const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0);
      const m = new THREE.Mesh(g, facadeMaterial({ instanced: false, info, extra, size: [w, h, d], baseY: FLOOR_Y + y }));
      m.position.set(x, y, z); tower.add(m); return m;
    };
    mk(13.5, STOREY, 26, -26 + 6.75 - 0.15, -0.25, 13);
    mk(26, FLOOR_Y - 0.3, 26, -13, -FLOOR_Y, 13);
    const above = 184 - FLOOR_Y - STOREY;
    mk(26, above, 26, -13, STOREY - 0.25, 13);
    // our slab edge, floor and ceiling slabs visible from the balcony
    add(box(12.8, 0.3, 26.3), M.concreteDark, W0 / 2, -0.156, 13, tower, { cast: false });
    add(box(12.8, 0.44, 26.3), M.concreteDark, W0 / 2, CEIL + 0.23, 13, tower, { cast: false });
    // roof crown
    const crown = mk(26.4, 6, 26.4, -13, 184 - FLOOR_Y, 13);
  }
  // Balconies on every floor (instanced), ours detailed separately
  {
    const slabs = [], rails = [];
    for (let f = 1; f < 54; f++) {
      const y = 6 + f * STOREY - FLOOR_Y;
      if (Math.abs(y) < 0.1) continue;
      slabs.push(y);
    }
    const sg = mergeGeometries([
      box(BAL, 0.25, 26 + 2 * BAL).translate(BAL / 2, -0.125, 13),
      box(12.5, 0.25, BAL).translate(-6.25, -0.125, -BAL / 2),
      box(12.5, 0.25, BAL).translate(-6.25, -0.125, 26 + BAL / 2),
    ]);
    const im = new THREE.InstancedMesh(sg, M.concreteDark, slabs.length);
    const railG = mergeGeometries([
      box(0.02, 1.0, 26 + 2 * BAL).translate(BAL - 0.08, 0.5, 13),
      box(12.5, 1.0, 0.02).translate(-6.25, 0.5, -BAL + 0.08),
      box(12.5, 1.0, 0.02).translate(-6.25, 0.5, 26 + BAL - 0.08),
      box(0.05, 0.05, 26 + 2 * BAL).translate(BAL - 0.08, 1.05, 13),
      box(12.5, 0.05, 0.05).translate(-6.25, 1.05, -BAL + 0.08),
      box(12.5, 0.05, 0.05).translate(-6.25, 1.05, 26 + BAL - 0.08),
    ]);
    const rm = new THREE.InstancedMesh(railG, std({ color: 0x0d1416, roughness: 0.1, metalness: 0.5, transparent: true, opacity: 0.55 }), slabs.length);
    const m4 = new THREE.Matrix4();
    slabs.forEach((y, i) => { m4.makeTranslation(0, y, 0); im.setMatrixAt(i, m4); rm.setMatrixAt(i, m4); });
    root.add(im, rm);
    // the slab right above us: what you see when you look up from the balcony, with a sconce
    // our slab: concrete edge + the wet floor plane
  }
  // Our balcony floor (wet near the edge) and edge
  const wetBox = [-12.5, BAL, -BAL, 26 + BAL];
  {
    const floorM = makeWetFloor(std({ map: rep(T.concrete.map, 6, 6), normalMap: rep(T.concrete.normalMap, 6, 6), roughnessMap: rep(T.concrete.roughnessMap, 6, 6), roughness: 1, color: 0x9a958e }), [W0, BAL, -BAL, 26 + BAL]);
    const pieces = [[BAL / 2, 13, BAL, 26 + 2 * BAL], [W0 / 2, -BAL / 2, -W0, BAL], [W0 / 2, 26 + BAL / 2, -W0, BAL]];
    for (const [x, z, w, d] of pieces) {
      const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2);
      const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 4, uv.getY(i) * d / 4);
      add(g, floorM, x, 0.001, z, root, { cast: false });
    }
    // slab bodies (beneath the walking surface), drip edge
    add(box(BAL, 0.25, 26 + 2 * BAL), M.concreteDark, BAL / 2, -0.126, 13, root, { cast: false });
    add(box(-W0, 0.25, BAL), M.concreteDark, W0 / 2, -0.126, -BAL / 2, root, { cast: false });
    add(box(-W0, 0.25, BAL), M.concreteDark, W0 / 2, -0.126, 26 + BAL / 2, root, { cast: false });
    // slab above (its underside is our balcony ceiling)
    add(box(BAL, 0.25, 26 + 2 * BAL), M.concreteDark, BAL / 2, STOREY - 0.125, 13, root, { cast: false });
    add(box(-W0, 0.25, BAL), M.concreteDark, W0 / 2, STOREY - 0.125, -BAL / 2, root, { cast: false });
    add(box(-W0, 0.25, BAL), M.concreteDark, W0 / 2, STOREY - 0.125, 26 + BAL / 2, root, { cast: false });
    // the strip of facade between our ceiling and the slab above
    add(box(0.05, STOREY - CEIL - 0.25, 26), M.mullion, 0.03, CEIL + (STOREY - CEIL - 0.25) / 2, 13);
    add(box(12.5, STOREY - CEIL - 0.25, 0.05), M.mullion, W0 / 2, CEIL + (STOREY - CEIL - 0.25) / 2, -0.03);
    add(box(12.5, STOREY - CEIL - 0.25, 0.05), M.mullion, W0 / 2, CEIL + (STOREY - CEIL - 0.25) / 2, 26.03);
  }
  // Glass railing with a steel cap rail, panels jointed every 1.5 m
  const railGlass = rainGlassMaterial({ color: 0xdfeae6, roughness: 0.05 });
  {
    const H = 1.07, rx = BAL - 0.1;
    const run = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(len / 1.5), dx = (x1 - x0) / n, dz = (z1 - z0) / n;
      for (let i = 0; i < n; i++) {
        const cx = x0 + dx * (i + 0.5), cz = z0 + dz * (i + 0.5), w = Math.hypot(dx, dz) - 0.03;
        const p = new THREE.Mesh(glassPane(w, H - 0.08), railGlass);
        p.position.set(cx, (H - 0.08) / 2 + 0.03, cz); p.rotation.y = Math.abs(dx) > Math.abs(dz) ? 0 : Math.PI / 2;
        root.add(p);
        // clamps
        for (const t of [0.15, 0.85]) {
          const k = add(rbox(0.05, 0.07, 0.05, 0.01), M.steel, x0 + dx * (i + t), 0.12, z0 + dz * (i + t));
          add(rbox(0.05, 0.07, 0.05, 0.01), M.steel, x0 + dx * (i + t), H - 0.18, z0 + dz * (i + t));
        }
      }
      const cap = new THREE.Mesh(rbox(Math.abs(x1 - x0) + 0.06, 0.035, Math.abs(z1 - z0) + 0.06, 0.012), M.steel);
      cap.position.set((x0 + x1) / 2, H + 0.0175, (z0 + z1) / 2); cap.castShadow = true; root.add(cap);
      add(box(Math.abs(x1 - x0) + 0.04, 0.05, Math.abs(z1 - z0) + 0.04), M.blackMetal, (x0 + x1) / 2, 0.025, (z0 + z1) / 2);
    };
    run(rx, -BAL + 0.1, rx, 26 + BAL - 0.1);
    run(W0, -BAL + 0.1, rx, -BAL + 0.1);
    run(W0, 26 + BAL - 0.1, rx, 26 + BAL - 0.1);
    // the balcony's west ends: privacy fins of frosted glass between units
    for (const z of [-BAL / 2, 26 + BAL / 2]) {
      add(box(0.04, CEIL + 0.3, BAL), phys({ color: 0xdfe6e4, roughness: 0.6, transmission: 0.7, thickness: 0.01 }), W0 - 0.02, (CEIL + 0.3) / 2, z, root, { cast: false });
    }
    col(rx - 0.03, -BAL, rx + 0.2, 26 + BAL); col(W0 - 0.2, -BAL - 0.2, rx, -BAL + 0.13); col(W0 - 0.2, 26 + BAL - 0.13, rx, 26 + BAL + 0.2);
    col(W0 - 0.3, -BAL, W0 + 0.02, 0); col(W0 - 0.3, 26, W0 + 0.02, 26 + BAL);
  }
  // Balcony things: two teak chairs and a little table on the north side (one cushion forgotten
  // out there, soaked), a cup filling with rain, planters, a sconce above the living-room door.
  {
    const teak = std({ map: T.walnut.map, color: 0x8a6a4e, roughness: 0.45 });
    for (const [x, z, ry] of [[-3.4, -1.1, 0.4], [-1.7, -1.25, -0.3]]) {
      const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = ry; root.add(c);
      for (let i = 0; i < 6; i++) add(box(0.6, 0.02, 0.07), teak, 0, 0.42, -0.2 + i * 0.08, c);
      for (let i = 0; i < 5; i++) add(box(0.6, 0.06, 0.02), teak, 0, 0.55 + i * 0.09, 0.27, c).rotation.x = -0.25;
      for (const a of [-0.28, 0.28]) for (const b of [-0.22, 0.26]) add(box(0.04, 0.42, 0.04), teak, a, 0.21, b, c);
      for (const a of [-0.3, 0.3]) add(box(0.05, 0.04, 0.6), teak, a, 0.64, 0.02, c);
      col(x - 0.35, z - 0.35, x + 0.35, z + 0.35);
    }
    const cush = add(rbox(0.52, 0.07, 0.5, 0.03, 3), phys({ color: 0x3e4a3a, roughness: 0.5, map: rep(T.linen.map, 2, 2), sheen: 0.3 }), -3.4, 0.47, -1.1);
    cush.rotation.y = 0.4;
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.025, 32), teak, -2.55, 0.5, -1.25);
    add(new THREE.CylinderGeometry(0.03, 0.04, 0.5, 12), M.blackMetal, -2.55, 0.25, -1.25);
    add(new THREE.CylinderGeometry(0.18, 0.18, 0.02, 24), M.blackMetal, -2.55, 0.01, -1.25);
    col(-2.85, -1.55, -2.25, -0.95);
    add(new THREE.CylinderGeometry(0.04, 0.035, 0.09, 20, 1, true), M.ceramic, -2.45, 0.558, -1.3);
    add(new THREE.CircleGeometry(0.037, 20).rotateX(-Math.PI / 2), std({ color: 0x2a1c12, roughness: 0.02 }), -2.45, 0.59, -1.3, root, { cast: false });
    // planters with ornamental grass that sways
    for (const [x, z] of [[-11.6, -1.4], [1.4, 1.5], [1.4, 24.5], [-11.6, 27.4]]) {
      add(box(0.55, 0.55, 0.55), std({ color: 0x2a2a2a, roughness: 0.6 }), x, 0.275, z);
      col(x - 0.3, z - 0.3, x + 0.3, z + 0.3);
    }
  }
  const grass = (() => {
    const blades = [];
    for (const [x, z] of [[-11.6, -1.4], [1.4, 1.5], [1.4, 24.5], [-11.6, 27.4]]) for (let i = 0; i < 70; i++) {
      const g = new THREE.PlaneGeometry(0.012, 0.6 + R() * 0.45, 1, 5); g.translate(0, (0.6) / 2, 0);
      const a = R() * Math.PI * 2, r = R() * 0.2;
      const m4 = new THREE.Matrix4().compose(new THREE.Vector3(x + Math.cos(a) * r, 0.5, z + Math.sin(a) * r), new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - 0.5) * 0.5, R() * 3, (R() - 0.5) * 0.5)), new THREE.Vector3(1, 1, 1));
      g.applyMatrix4(m4); blades.push(g);
    }
    const mat = std({ color: 0x5c5a3a, roughness: 0.7, side: THREE.DoubleSide });
    mat.onBeforeCompile = sh => {
      sh.uniforms.uTime = { value: 0 }; mat.userData.sh = sh;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float hgt = max(position.y - 0.5, 0.0);
          transformed.x += sin(uTime * 2.3 + position.x * 7.0 + position.z * 3.0) * hgt * hgt * 0.25 + hgt * hgt * 0.18;
          transformed.z += cos(uTime * 1.7 + position.z * 5.0) * hgt * hgt * 0.12;`);
    };
    const m = add(mergeGeometries(blades), mat, 0, 0, 0);
    return m;
  })();
  // Sconce on the strip above the living-room door, lighting the rain
  const sconcePos = new THREE.Vector3(0.12, 2.65, eastGreat[0].a);
  {
    add(rbox(0.1, 0.22, 0.14, 0.02), M.blackMetal, 0.06, 2.65, sconcePos.z);
    add(new THREE.CylinderGeometry(0.04, 0.04, 0.01, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.75, 0.45).multiplyScalar(6) }), 0.12, 2.535, sconcePos.z, root, { cast: false });
    const sp = new THREE.SpotLight(kelvin(2700), 6, 7, 1.0, 0.8, 2);
    sp.position.set(0.14, 2.55, sconcePos.z); sp.target.position.set(1.2, 0, sconcePos.z);
    sp.castShadow = true; sp.shadow.mapSize.set(512, 512); sp.shadow.bias = -0.0005;
    root.add(sp, sp.target);
    lamps.push({ light: sp, on: true, power: 6, name: 'balcony light', pos: new THREE.Vector3(0.14, 2.55, sconcePos.z) });
    const sp2 = new THREE.SpotLight(kelvin(2700), 4.5, 7, 1.0, 0.8, 2);
    sp2.position.set(0.14, 2.55, eastBed[0].a); sp2.target.position.set(1.2, 0, eastBed[0].a);
    add(rbox(0.1, 0.22, 0.14, 0.02), M.blackMetal, 0.06, 2.65, eastBed[0].a);
    add(new THREE.CylinderGeometry(0.04, 0.04, 0.01, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.75, 0.45).multiplyScalar(6) }), 0.12, 2.535, eastBed[0].a, root, { cast: false });
    root.add(sp2, sp2.target);
  }
  // PTAC heater-AC unit under the north glass by the dining table: hums, glows faintly
  {
    add(rbox(1.05, 0.42, 0.3, 0.02), std({ color: 0xe8e6df, roughness: 0.5 }), -6.0, 0.21, 0.32);
    for (let i = 0; i < 14; i++) add(box(0.9, 0.006, 0.05), std({ color: 0xc9c6be, roughness: 0.5 }), -6.0, 0.43, 0.24 + i * 0.012, root, { cast: false });
    add(new THREE.PlaneGeometry(0.02, 0.008), M.led, -5.6, 0.36, 0.471, root, { cast: false });
    col(-6.55, 0.15, -5.45, 0.5);
  }

  // Hemisphere fill: city glow from outside + warm bounce off the oak floor
  const hemi = new THREE.HemisphereLight(new THREE.Color(0.30, 0.26, 0.28), new THREE.Color(0.15, 0.11, 0.08), 0.35);
  hemi.position.set(-6, 2, 10); root.add(hemi);
  // City glow coming in through the north and east glass
  const cityKey = new THREE.DirectionalLight(new THREE.Color(0.9, 0.7, 0.62), 0.45);
  cityKey.position.set(40, 30, -60); cityKey.target.position.set(-6, 0, 8); root.add(cityKey, cityKey.target);
  const flashLight = new THREE.DirectionalLight(new THREE.Color(0.75, 0.82, 1.0), 0);
  flashLight.position.set(80, 120, -100); flashLight.target.position.set(-6, 0, 8); root.add(flashLight, flashLight.target);

  // Drips: along the slab edge above the balcony, over the handrail
  const dripPoints = [];
  const railTop = 1.07 + 0.035;
  for (let z = -BAL + 0.2; z < 26 + BAL - 0.2; z += 0.18 + R() * 0.22) dripPoints.push({ x: BAL - 0.07 + (R() - 0.5) * 0.02, z, yTop: FLOOR_Y + STOREY - 0.25, yHit: FLOOR_Y + railTop, period: 1.6 + R() * 3.4, phase: R() });
  for (let x = W0 + 0.3; x < BAL - 0.2; x += 0.2 + R() * 0.25) {
    dripPoints.push({ x, z: -BAL + 0.07, yTop: FLOOR_Y + STOREY - 0.25, yHit: FLOOR_Y + railTop, period: 1.6 + R() * 3.4, phase: R() });
    dripPoints.push({ x, z: 26 + BAL - 0.07, yTop: FLOOR_Y + STOREY - 0.25, yHit: FLOOR_Y + railTop, period: 1.6 + R() * 3.4, phase: R() });
  }
  const splashZones = [
    [BAL - 0.55, BAL - 0.15, -BAL + 0.15, 26 + BAL - 0.15, FLOOR_Y],
    [W0, BAL - 0.15, -BAL + 0.15, -BAL + 0.5, FLOOR_Y],
    [W0, BAL - 0.15, 26 + BAL - 0.5, 26 + BAL - 0.15, FLOOR_Y],
    [BAL - 0.12, BAL - 0.07, -BAL, 26 + BAL, FLOOR_Y + railTop],
    [W0, BAL, -BAL + 0.08, -BAL + 0.12, FLOOR_Y + railTop],
    [W0, BAL, 26 + BAL - 0.12, 26 + BAL - 0.08, FLOOR_Y + railTop],
  ];

  // Steam over the mug
  const steam = (() => {
    const g = new THREE.InstancedBufferGeometry();
    const q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position);
    const n = 24, a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = i / n;
    g.setAttribute('aT', new THREE.InstancedBufferAttribute(a, 1)); g.instanceCount = n;
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPos: { value: mugPos.clone().add(new THREE.Vector3(0, FLOOR_Y + 0.08, 0)) } },
      vertexShader: `attribute float aT; uniform float uTime; uniform vec3 uPos; varying vec2 vUv; varying float vA;
        #include <common>
        #include <logdepthbuf_pars_vertex>
        void main(){
          float life = fract(uTime * 0.18 + aT);
          vec3 p = uPos + vec3(sin(life * 9.0 + aT * 20.0) * 0.02 * life, life * 0.32, cos(life * 7.0 + aT * 13.0) * 0.02 * life);
          vec4 mv = viewMatrix * vec4(p, 1.0);
          float s = 0.02 + life * 0.08;
          mv.xy += position.xy * s;
          vUv = position.xy * 2.0; vA = smoothstep(0.0, 0.1, life) * (1.0 - life);
          gl_Position = projectionMatrix * mv;
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `varying vec2 vUv; varying float vA;
        #include <common>
        #include <logdepthbuf_pars_fragment>
        void main(){
          #include <logdepthbuf_fragment>
          float a = smoothstep(1.0, 0.0, length(vUv)) * vA * 0.05;
          gl_FragColor = vec4(vec3(1.0, 0.85, 0.7) * a, 1.0);
        }`,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 14;
    scene.add(mesh);
    return m;
  })();

  // ---------- per-frame ----------
  const curtainT = { t: 0 };
  function update(dt, t, gust, doorOpenAmount) {
    platter.rotation.y -= dt * 3.49; // 33⅓ rpm
    steam.uniforms.uTime.value = t;
    if (grass.material.userData.sh) grass.material.userData.sh.uniforms.uTime.value = t * (1 + gust);
    smokeLed.visible = (t % 6) < 0.08;
    for (const l of lamps) {
      if (l.candle) { const k = 1 + 0.12 * Math.sin(t * 13 + l.phase) + 0.08 * Math.sin(t * 29 + l.phase * 3); l.mesh.scale.set(1, 2.4 * k, 1); l.mesh.position.x += Math.sin(t * 7 + l.phase) * 0.00005; }
      if (l.candleLight) l.candleLight.intensity = 1.4 * (0.85 + 0.1 * Math.sin(t * 11) + 0.08 * Math.sin(t * 23.7) + 0.05 * Math.sin(t * 5.3));
    }
    // sheers breathe when a door is open
    curtainT.t += dt * (0.6 + doorOpenAmount * 2.5 + gust);
    for (const c of curtains) {
      const p = c.pos, b = c.base;
      for (let i = 0; i < p.count; i++) {
        const x = b[i * 3], y = b[i * 3 + 1];
        const hang = (CEIL / 2 - y) / CEIL; // 0 top -> 1 bottom
        const fold = Math.sin(x * c.folds) * 0.045 + Math.sin(x * c.folds * 2.3 + 1) * 0.015;
        const sway = c.thick ? 0 : Math.sin(curtainT.t + x * 2.0) * 0.02 * hang * (0.3 + doorOpenAmount * 3);
        p.setZ(i, fold * (0.8 + hang * 0.3) + sway);
      }
      p.needsUpdate = true;
    }
  }

  return {
    root, colliders, interact, lamps, doors, update, flashLight, cityKey, hemi, sconcePos,
    dripPoints, splashZones, wetBox, mugPos,
    glass, railGlass,
    fridgePos: new THREE.Vector3(W0 + 0.33, FLOOR_Y + 1.0, 10.1),
    ptacPos: new THREE.Vector3(-6.0, FLOOR_Y + 0.3, 0.32),
    turntablePos: new THREE.Vector3(-5.1, FLOOR_Y + 0.75, 10.73),
    bounds: { x0: W0, x1: BAL - 0.1, z0: -BAL + 0.1, z1: 26 + BAL - 0.1 },
    inside: (x, z) => x < -0.05 && z > 0.05 && z < 25.95 && x > W0,
  };
}
