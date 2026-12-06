// Hand-shaped landmarks (approximate massing from public dimensions) and the East River bridges.
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { geo, GRID_ANGLE, FIFTH_X, streetZ, DEG, rng, cityShader } from './common.js';
import { facadeMaterial } from './facade.js';

const box = (w, d, h) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); return g; };
const cyl = (r0, r1, h, seg = 24) => { const g = new THREE.CylinderGeometry(r1, r0, h, seg); g.translate(0, h / 2, 0); return g; };
function hull(bw, bd, tw, td, h, trot = 0) {
  const pts = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pts.push(new THREE.Vector3(sx * bw / 2, 0, sz * bd / 2));
  const c = Math.cos(trot), s = Math.sin(trot);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = sx * tw / 2, z = sz * td / 2;
    pts.push(new THREE.Vector3(x * c - z * s, h, x * s + z * c));
  }
  return new ConvexGeometry(pts);
}
function bboxSize(g) { g.computeBoundingBox(); const b = g.boundingBox; return [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z]; }

const WHITE = [1.0, 0.9, 0.78];

// Each part: [geometry, y0, {style, lit, floorH, bay, flood:[r,g,b,k], noWin, curved, ox, oz, rot, crown}]
function L(name, lat, lon, rotDeg, parts, lights = [], r = 40, at = null) {
  const p = at || geo(lat, lon);
  return { name, x: p.x, z: p.y, rot: rotDeg * DEG, parts, lights, r };
}

function defs() {
  const F = FIFTH_X;
  const esbFlood = 1.1;
  return [
    L('Empire State Building', 40.74844, -73.98566, 0, [
      [box(129, 60, 25), 0, { style: 2, lit: 0.3, floorH: 4.0, bay: 2.2, gf: 6 }],
      [box(98, 48, 55), 25, { style: 2, lit: 0.3, floorH: 3.8, bay: 2.0 }],
      [box(60, 44, 160), 80, { style: 2, lit: 0.32, floorH: 3.8, bay: 1.9 }],
      [box(52, 38, 28), 240, { style: 2, lit: 0.3, floorH: 3.8, bay: 1.9, flood: [...WHITE, 0.35 * esbFlood], tier: 0 }],
      [box(44, 31, 28), 268, { style: 2, lit: 0.25, floorH: 3.8, bay: 1.9, flood: [...WHITE, 0.55 * esbFlood], tier: 0 }],
      [box(34, 26, 24), 296, { style: 2, lit: 0.2, floorH: 3.8, bay: 1.9, flood: [...WHITE, 0.8 * esbFlood], tier: 1 }],
      [cyl(12, 10, 18, 8), 320, { noWin: 1, flood: [...WHITE, 1.1 * esbFlood], curved: 1, tier: 1 }],
      [cyl(8, 6.5, 34, 8), 338, { noWin: 1, flood: [...WHITE, 1.8 * esbFlood], curved: 1, tier: 2 }],
      [cyl(5, 3, 9, 8), 372, { noWin: 1, flood: [...WHITE, 1.6 * esbFlood], curved: 1, tier: 2 }],
      [cyl(1.6, 0.4, 62, 6), 381, { noWin: 1, flood: [0.3, 0.3, 0.32, 0.05], curved: 1 }],
    ], [[0, 443, 0, 'red'], [0, 412, 0, 'red'], [-50, 26, 22, 'redSteady'], [50, 26, 22, 'redSteady']], 72),

    L('One World Trade Center', 40.71274, -74.01338, 16, [
      [box(61, 61, 57), 0, { style: 1, lit: 0.08, floorH: 6, bay: 1.2 }],
      [hull(61, 61, 43.1, 43.1, 360, Math.PI / 4), 57, { style: 1, lit: 0.45, floorH: 4.0, bay: 1.5 }],
      [box(42, 42, 9).rotateY(Math.PI / 4), 417, { noWin: 1, flood: [0.75, 0.85, 1.0, 0.25] }],
      [cyl(6.5, 5, 14, 12), 426, { noWin: 1, flood: [0.8, 0.9, 1.0, 0.4], curved: 1 }],
      [cyl(1.6, 0.5, 101, 8), 440, { noWin: 1, flood: [0.9, 0.95, 1.0, 1.4], curved: 1 }],
    ], [[0, 541, 0, 'beacon'], [0, 520, 0, 'ring'], [0, 500, 0, 'ring'], [0, 480, 0, 'ring'], [0, 460, 0, 'ring'], [0, 428, 0, 'red']], 50),
    L('3 World Trade Center', 40.71070, -74.01175, 16, [[box(52, 52, 329), 0, { style: 1, lit: 0.3, floorH: 4.2, bay: 1.5 }]], [[0, 330, 0, 'red']]),
    L('4 World Trade Center', 40.70995, -74.01200, 16, [[box(55, 40, 298), 0, { style: 1, lit: 0.25, floorH: 4.0, bay: 1.5 }]], [[0, 299, 0, 'red']]),
    L('7 World Trade Center', 40.71330, -74.01220, 16, [[box(46, 40, 228), 0, { style: 1, lit: 0.3, floorH: 4.0, bay: 1.5 }]], [[0, 229, 0, 'red']]),
    L('Woolworth Building', 40.71240, -74.00830, -8, [
      [box(60, 48, 120), 0, { style: 2, lit: 0.2, floorH: 3.6, bay: 1.8, gf: 6 }],
      [box(27, 27, 70), 120, { style: 2, lit: 0.15, floorH: 3.6, bay: 1.8, flood: [1.0, 0.8, 0.55, 0.35] }],
      [box(22, 22, 20), 190, { style: 2, lit: 0.05, floorH: 3.6, bay: 1.8, flood: [1.0, 0.8, 0.55, 0.7] }],
      [cyl(15, 3, 26, 4).rotateY(Math.PI / 4), 210, { noWin: 1, flood: [0.55, 0.9, 0.7, 0.55] }],
      [cyl(1.5, 0.2, 7, 6), 236, { noWin: 1, flood: [1, 0.8, 0.5, 0.8], curved: 1 }],
    ], [[0, 243, 0, 'red']]),
    L('8 Spruce Street', 40.71100, -74.00560, 10, [[box(40, 32, 265), 0, { style: 3, lit: 0.36, floorH: 3.1, bay: 2.8 }]], [[0, 266, 0, 'red']]),
    L('56 Leonard', 40.71810, -74.00590, -10, Array.from({ length: 11 }, (_, i) => {
      const R = rng(56 + i); return [box(30 + R() * 6, 26 + R() * 6, 22.7).translate((R() - 0.5) * 5, 0, (R() - 0.5) * 5), i * 22.7, { style: 3, lit: 0.3, floorH: 3.6, bay: 3.0 }];
    }), [[0, 251, 0, 'red']]),
    L('30 Park Place', 40.71300, -74.00940, 0, [[box(36, 30, 230), 0, { style: 2, lit: 0.3, floorH: 3.5, bay: 2.0 }], [box(26, 22, 52), 230, { style: 2, lit: 0.25, floorH: 3.5, bay: 2.0 }]], [[0, 283, 0, 'red']]),

    L('Chrysler Building', 40.75160, -73.97550, 0, [
      [box(60, 60, 60), 0, { style: 2, lit: 0.25, floorH: 3.8, bay: 2.0 }],
      [box(40, 40, 178), 60, { style: 2, lit: 0.25, floorH: 3.8, bay: 1.9 }],
      ...[18, 15, 12, 9.5, 7].map((r, i) => [cyl(r, r * 0.8, 9, 16), 238 + i * 9, { noWin: 1, flood: [0.85, 0.92, 1.0, 1.6 + i * 0.3], curved: 1 }]),
      [cyl(3, 0.15, 36, 8), 283, { noWin: 1, flood: [0.8, 0.9, 1.0, 1.8], curved: 1 }],
    ], [[0, 319, 0, 'red']], 45),
    L('One Vanderbilt', 40.75300, -73.97870, 0, [
      [hull(70, 52, 34, 30, 375), 0, { style: 1, lit: 0.35, floorH: 4.3, bay: 1.5 }],
      [hull(34, 30, 20, 16, 30), 375, { noWin: 1, flood: [1, 0.95, 0.9, 0.9] }],
      [cyl(1.5, 0.4, 22, 6), 405, { noWin: 1, flood: [1, 1, 1, 0.6], curved: 1 }],
    ], [[0, 428, 0, 'red']], 50),
    L('432 Park Avenue', 40.76150, -73.97180, 0, [[box(28.5, 28.5, 426), 0, { style: 3, lit: 0.18, floorH: 4.7, bay: 3.2 }]], [[0, 427, 0, 'red'], [0, 300, 0, 'red']]),
    L('Central Park Tower', 40.76630, -73.98100, 0, [[box(40, 30, 472), 0, { style: 3, lit: 0.16, floorH: 4.1, bay: 2.8, crown: 1 }]], [[0, 473, 0, 'red'], [0, 350, 0, 'red']]),
    L('111 West 57th', 40.76470, -73.97770, 0, [[box(18, 58, 300), 0, { style: 2, lit: 0.18, floorH: 4.3, bay: 2.1 }], [hull(18, 58, 18, 14, 135), 300, { style: 2, lit: 0.12, floorH: 4.3, bay: 2.1, flood: [1, 0.85, 0.7, 0.2] }]], [[0, 436, 0, 'red']]),
    L('One57', 40.76550, -73.97900, 0, [[box(36, 30, 250), 0, { style: 3, lit: 0.2, floorH: 4, bay: 2.8 }], [box(30, 24, 56), 250, { style: 3, lit: 0.2, floorH: 4, bay: 2.8 }]], [[0, 307, 0, 'red']]),
    L('Bank of America Tower', 40.75560, -73.98450, 0, [[hull(64, 52, 42, 30, 288), 0, { style: 1, lit: 0.35, floorH: 4.2, bay: 1.5 }], [cyl(2.5, 0.5, 78, 8), 288, { noWin: 1, flood: [1, 1, 1, 1.2], curved: 1 }]], [[0, 366, 0, 'red']]),
    L('New York Times Building', 40.75630, -73.99030, 0, [[box(52, 52, 228), 0, { style: 1, lit: 0.3, floorH: 4.2, bay: 1.5 }], [cyl(1.2, 0.4, 91, 6), 228, { noWin: 1, flood: [1, 1, 1, 0.7], curved: 1 }]], [[0, 319, 0, 'red']]),
    L('30 Hudson Yards', 40.75380, -74.00110, 0, [[hull(62, 62, 40, 48, 387), 0, { style: 1, lit: 0.3, floorH: 4.3, bay: 1.5 }]], [[0, 388, 0, 'red']], 45),
    L('35 Hudson Yards', 40.75460, -74.00170, 0, [[box(40, 34, 308), 0, { style: 3, lit: 0.25, floorH: 3.6, bay: 2.8 }]], [[0, 309, 0, 'red']]),
    L('15 Hudson Yards', 40.75300, -74.00200, 0, [[box(38, 34, 270), 0, { style: 3, lit: 0.3, floorH: 3.3, bay: 2.8, crown: 1 }]], [[0, 271, 0, 'red']]),
    L('50 Hudson Yards', 40.75250, -73.99980, 0, [[box(80, 60, 300), 0, { style: 1, lit: 0.25, floorH: 4.3, bay: 1.5 }]], [[0, 301, 0, 'red']], 50),
    L('The Spiral', 40.75630, -73.99800, 0, [[box(56, 50, 180), 0, { style: 1, lit: 0.3, floorH: 4.3, bay: 1.5 }], [box(46, 42, 134), 180, { style: 1, lit: 0.3, floorH: 4.3, bay: 1.5 }]], [[0, 315, 0, 'red']]),
    L('MetLife Building', 40.75350, -73.97650, 0, [[box(90, 40, 246), 0, { style: 1, lit: 0.22, floorH: 3.9, bay: 1.5 }]], [[0, 247, 0, 'red']], 50),
    L('Citigroup Center', 40.75850, -73.97010, 0, [[box(48, 48, 230), 0, { style: 1, lit: 0.25, floorH: 4.0, bay: 1.5 }], [hull(48, 48, 48, 1, 49), 230, { noWin: 1, flood: [1, 1, 1, 0.55] }]], [[0, 280, 0, 'red']]),

    L('MetLife Tower', 40.74130, -73.98740, 0, [
      [box(30, 26, 150), 0, { style: 2, lit: 0.2, floorH: 3.6, bay: 1.9 }],
      [box(26, 22, 32), 150, { style: 2, lit: 0.1, floorH: 3.6, bay: 1.9, flood: [1, 0.85, 0.6, 0.5] }],
      [cyl(14, 3, 22, 4).rotateY(Math.PI / 4), 182, { noWin: 1, flood: [1, 0.75, 0.35, 1.3] }],
      [cyl(3, 0.3, 9, 8), 204, { noWin: 1, flood: [1, 0.75, 0.35, 2.0], curved: 1 }],
    ], [[0, 213, 0, 'red']]),
    L('New York Life Building', 40.74250, -73.98500, 0, [
      [box(62, 60, 140), 0, { style: 2, lit: 0.15, floorH: 3.8, bay: 2.0 }],
      [cyl(18, 2, 40, 4).rotateY(Math.PI / 4), 140, { noWin: 1, flood: [1.0, 0.7, 0.25, 1.6] }],
    ], [], 45),
    L('One Madison', 40.74190, -73.98710, 0, [[box(30, 30, 188), 0, { style: 3, lit: 0.22, floorH: 3.9, bay: 2.8 }]], [[0, 189, 0, 'red']]),
    L('Flatiron Building', 0, 0, 0, [[flatiron(), 0, { style: 2, lit: 0.22, floorH: 3.9, bay: 1.6, gf: 5 }]], [], 30, new THREE.Vector2(F + 16, streetZ(22.05))),
    L('Con Edison Tower', 40.73390, -73.98870, 0, [
      [box(60, 70, 72), 0, { style: 2, lit: 0.12, floorH: 3.8, bay: 2.0, gf: 5 }],
      [box(19, 19, 50), 72, { style: 2, lit: 0.05, floorH: 3.8, bay: 2.0, flood: [1, 0.85, 0.65, 0.5] }],
      [cyl(8, 7, 14, 12), 122, { noWin: 1, flood: [1, 0.92, 0.8, 1.6], curved: 1 }],
      [cyl(6, 0.3, 14, 12), 136, { noWin: 1, flood: [1, 0.75, 0.35, 1.6], curved: 1 }],
    ], [[9.8, 108, 0, 'clock'], [-9.8, 108, 0, 'clock'], [0, 108, 9.8, 'clock'], [0, 108, -9.8, 'clock']], 45),
    ...[[40.73440, -73.98930], [40.73460, -73.98880], [40.73400, -73.98960], [40.73420, -73.98990]].map(([a, b], i) =>
      L('Zeckendorf Tower ' + (i + 1), a, b, 0, [[box(19, 19, 88), 0, { style: 0, lit: 0.38, floorH: 2.95, bay: 1.9 }], [cyl(12, 0.5, 9, 4).rotateY(Math.PI / 4), 88, { noWin: 1, flood: [1, 0.85, 0.6, 1.0] }]], [], 16)),

    L('Brooklyn Tower', 40.68950, -73.98320, 0, [[cyl(32, 24, 325, 6), 0, { style: 3, lit: 0.18, floorH: 3.5, bay: 2.8, curved: 1 }]], [[0, 326, 0, 'red']]),
    L('Williamsburgh Savings Bank', 40.68550, -73.97730, 0, [[box(34, 34, 130), 0, { style: 2, lit: 0.1, floorH: 3.8, bay: 2.0 }], [cyl(9, 1, 26, 8), 130, { noWin: 1, flood: [1, 0.85, 0.6, 1.0], curved: 1 }]], [[0, 157, 0, 'red']]),
    L('99 Hudson Street, Jersey City', 40.71660, -74.03730, 0, [[box(40, 40, 270), 0, { style: 3, lit: 0.25, floorH: 3.3, bay: 2.8 }]], [[0, 271, 0, 'red']]),
    L('30 Hudson Street, Jersey City', 40.71580, -74.03300, 0, [[box(50, 50, 238), 0, { style: 1, lit: 0.25, floorH: 4.2, bay: 1.5, crown: 1 }]], [[0, 239, 0, 'red']]),
    L('Skyline Tower, LIC', 40.74870, -73.94070, 0, [[box(38, 30, 237), 0, { style: 3, lit: 0.3, floorH: 3.2, bay: 2.8 }]], [[0, 238, 0, 'red']]),
    L('One Court Square, LIC', 40.74700, -73.94370, 0, [[box(46, 46, 200), 0, { style: 1, lit: 0.2, floorH: 4.0, bay: 1.5 }]], [[0, 201, 0, 'red']]),
  ];
}

function flatiron() {
  // Triangular plan between Fifth (west face), Broadway (east face) and E 22nd St, nose to the north.
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(24, 0); s.lineTo(2.5, 72); s.quadraticCurveTo(0, 73.5, 0, 71); s.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 87, bevelEnabled: false, curveSegments: 6 });
  g.rotateX(-Math.PI / 2); // shape y -> -z (north), extrude -> +y
  return g;
}

// Washington Square Arch with its December tree, on the Fifth Avenue axis.
function arch(glow) {
  const g = new THREE.Group();
  const F = FIFTH_X, z = streetZ(7.6) + 14;
  const flood = [1.0, 0.94, 0.84, 1.15];
  const mk = (geom, y) => { const m = new THREE.Mesh(geom, facadeMaterial({ instanced: false, size: bboxSize(geom), flood, noWin: 1, baseY: y })); m.position.set(F, y, z); g.add(m); };
  mk(box(7, 9, 17).translate(-9.5, 0, 0), 0);
  mk(box(7, 9, 17).translate(9.5, 0, 0), 0);
  mk(box(26, 9, 7), 17);
  mk(box(27, 10, 1.2), 24);
  // Christmas tree under the arch
  const tree = new THREE.Mesh(new THREE.ConeGeometry(3.2, 11, 12), new THREE.MeshLambertMaterial({ color: 0x0a1a0c, emissive: 0x020502 }));
  tree.position.set(F, 5.8, z + 9);
  g.add(tree);
  const R = rng(1225);
  const warm = new THREE.Color(1, 0.72, 0.4);
  for (let i = 0; i < 160; i++) {
    const t = R(), a = R() * Math.PI * 2, y = 0.6 + t * 10.6, r = 3.2 * (1 - t / 1.05) + 0.1;
    glow.add(F + Math.cos(a) * r, y, z + 9 + Math.sin(a) * r, warm, 9, 0.12, 3, 0, 0, R());
  }
  glow.add(F, 11.6, z + 9, new THREE.Color(1, 0.9, 0.7), 30, 0.35);
  // fountain jets lit at night (it runs in December only in our imagination; the lamps don't)
  return g;
}

function bearingToGrid(beta) {
  const e = Math.sin(beta * DEG), n = Math.cos(beta * DEG), c = Math.cos(GRID_ANGLE), s = Math.sin(GRID_ANGLE);
  return new THREE.Vector2(e * c - n * s, -(e * s + n * c));
}

// Suspension bridges: dark towers, decks, cables and the lamp "necklaces" along the main cables.
function bridges(glow, streaks, group) {
  const R = rng(77);
  const list = [
    { name: 'Williamsburg Bridge', c: [40.71440, -73.97210], b: 110, span: 488, side: 300, tower: 102, deck: 41, ramp: 450, color: new THREE.Color(1, 0.92, 0.82), k: 14 },
    { name: 'Manhattan Bridge', c: [40.70750, -73.99070], b: 155, span: 448, side: 220, tower: 102, deck: 41, ramp: 420, color: new THREE.Color(0.85, 0.92, 1.0), k: 16 },
    { name: 'Brooklyn Bridge', c: [40.70610, -73.99690], b: 138, span: 486, side: 283, tower: 84, deck: 41, ramp: 330, color: new THREE.Color(1, 0.84, 0.62), k: 13 },
  ];
  const towerMat = (y, h) => facadeMaterial({ instanced: false, size: [10, h, 10], noWin: 1, flood: [1, 0.85, 0.65, 0.12], baseY: y });
  const deckMat = new THREE.MeshLambertMaterial({ color: 0x0b0b0c });
  const sodium = new THREE.Color(1, 0.6, 0.28);
  const trains = [];
  for (const B of list) {
    const c = geo(...B.c), d = bearingToGrid(B.b), side = new THREE.Vector2(-d.y, d.x);
    const at = (t, off = 0) => new THREE.Vector2(c.x + d.x * t + side.x * off, c.y + d.y * t + side.y * off);
    const ang = Math.atan2(-d.y, d.x);
    // towers
    for (const s of [-1, 1]) {
      const p = at(s * B.span / 2);
      for (const o of [-1, 1]) {
        const g = box(8, 8, B.tower); const m = new THREE.Mesh(g, towerMat(0, B.tower));
        const q = at(s * B.span / 2, o * 11); m.position.set(q.x, 0, q.y); m.rotation.y = ang; group.add(m);
      }
      for (const y of [B.deck - 4, B.tower - 6]) {
        const g = box(6, 24, 4); const m = new THREE.Mesh(g, towerMat(y, 4)); m.position.set(p.x, y, p.y); m.rotation.y = ang; group.add(m);
      }
      for (const o of [-1, 1]) { const q = at(s * B.span / 2, o * 11); glow.add(q.x, B.tower + 0.5, q.y, new THREE.Color(1, 0.05, 0.02), 40, 0.6, 1, 2.2, R()); }
    }
    // deck: level across the river, ramping down to the streets
    const total = B.span / 2 + B.side + B.ramp;
    const deckY = t => { const a = Math.abs(t); return a < B.span / 2 + B.side ? B.deck : Math.max(1, B.deck * (1 - (a - B.span / 2 - B.side) / B.ramp)); };
    const segs = 40;
    for (let i = 0; i < segs; i++) {
      const t0 = -total + (2 * total) * i / segs, t1 = t0 + 2 * total / segs;
      const p0 = at(t0), p1 = at(t1), y0 = deckY(t0), y1 = deckY(t1);
      const len = Math.hypot(p1.x - p0.x, p1.y - p0.y, y1 - y0);
      const g = new THREE.BoxGeometry(len, 2.2, 26);
      const m = new THREE.Mesh(g, deckMat);
      m.position.set((p0.x + p1.x) / 2, (y0 + y1) / 2, (p0.y + p1.y) / 2);
      m.rotation.set(0, ang, Math.atan2(y1 - y0, Math.hypot(p1.x - p0.x, p1.y - p0.y)), 'YXZ');
      group.add(m);
    }
    // necklace lamps along both main cables, and deck lamps
    const cableY = t => {
      const a = Math.abs(t);
      if (a <= B.span / 2) { const u = t / (B.span / 2); return B.deck + 3 + (B.tower - 2 - B.deck - 3) * u * u; }
      const u = (a - B.span / 2) / B.side; return B.tower - 2 - (B.tower - 2 - B.deck - 2) * (u * 0.8 + 0.2 * u * u);
    };
    for (let t = -B.span / 2 - B.side; t <= B.span / 2 + B.side; t += B.k) {
      for (const o of [-1, 1]) {
        const p = at(t, o * 11);
        glow.add(p.x, cableY(t), p.y, B.color, 16, 0.45);
      }
    }
    for (let t = -total; t <= total; t += 26) {
      for (const o of [-1, 1]) {
        const p = at(t, o * 12.5);
        const y = deckY(t) + 6;
        glow.add(p.x, y, p.y, sodium, 18, 0.45);
        if (Math.abs(t) < B.span / 2 + B.side) streaks.add(p.x, -1.1, p.y, sodium, 10, y + 1.2, 6);
      }
    }
    for (const t of [-B.span / 2, B.span / 2]) for (const o of [-1, 1]) {
      const p = at(t, o * 11);
      streaks.add(p.x, -1.1, p.y, B.color, 6, B.tower * 0.6, 10);
    }
    // cables as faint lines
    for (const o of [-1, 1]) {
      const pts = [];
      for (let t = -B.span / 2 - B.side; t <= B.span / 2 + B.side; t += 10) { const p = at(t, o * 11); pts.push(new THREE.Vector3(p.x, cableY(t), p.y)); }
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x1a1612 })));
    }
    if (B.name !== 'Brooklyn Bridge') trains.push({ B, at, deckY, total, t: (R() - 0.5) * 2 * total, dir: R() < 0.5 ? 1 : -1, wait: R() * 60 });
  }
  // subway trains crossing (J/M/Z on the Williamsburg, B/D/N/Q on the Manhattan)
  const trainMat = cityShader({
    vertex: `varying vec3 vW; void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vW = wp.xyz; gl_Position = projectionMatrix*viewMatrix*wp;
      #include <logdepthbuf_vertex>
    }`,
    fragment: `varying vec3 vW; void main(){
      #include <logdepthbuf_fragment>
      vec3 c = vec3(0.75, 0.85, 1.0) * 1.6 * (0.6 + 0.4*step(0.3, fract(vW.x*0.4 + vW.z*0.4)));
      c = applyFog(c, vW); gl_FragColor = vec4(c, 1.0); }`,
  });
  for (const T of trains) {
    T.mesh = new THREE.Mesh(new THREE.BoxGeometry(150, 3.2, 3), trainMat);
    T.mesh.visible = false;
    group.add(T.mesh);
  }
  return {
    update(dt) {
      for (const T of trains) {
        if (T.wait > 0) { T.wait -= dt; T.mesh.visible = false; continue; }
        T.t += T.dir * dt * 14;
        if (Math.abs(T.t) > T.total) { T.wait = 40 + Math.random() * 120; T.dir *= -1; T.t = -T.dir * T.total; continue; }
        const p = T.at(T.t, 4), y = T.deckY(T.t) - 2.5;
        T.mesh.visible = true;
        T.mesh.position.set(p.x, y, p.y);
        T.mesh.rotation.y = Math.atan2(-(T.at(1).y - T.at(0).y), T.at(1).x - T.at(0).x);
      }
    },
  };
}

export function buildLandmarks(scene, glow, streaks) {
  const group = new THREE.Group();
  group.name = 'landmarks';
  const L = defs();
  const red = new THREE.Color(1, 0.04, 0.02), white = new THREE.Color(0.92, 0.95, 1);
  const R = rng(9);
  const esbTiers = [[], [], []];
  for (const lm of L) {
    for (const [g, y0, o] of lm.parts) {
      const size = bboxSize(g);
      const mat = facadeMaterial({
        instanced: false,
        info: [R(), o.style ?? 1, o.lit ?? 0.3, o.floorH ?? 3.8],
        extra: [o.crown ?? 0, R(), o.gf ?? 0, o.bay ?? 1.8],
        size, flood: o.flood ?? [0, 0, 0, 0], curved: o.curved ?? 0, baseY: y0, noWin: o.noWin ?? 0,
      });
      const m = new THREE.Mesh(g, mat);
      m.position.set(lm.x, y0, lm.z);
      m.rotation.y = lm.rot;
      group.add(m);
      if (lm.name === 'Empire State Building' && o.tier !== undefined) esbTiers[o.tier].push({ mat, k: o.flood[3] });
    }
    for (const [ox, y, oz, kind] of lm.lights) {
      const c = Math.cos(lm.rot), s = Math.sin(lm.rot);
      const x = lm.x + ox * c + oz * s, z = lm.z - ox * s + oz * c;
      if (kind === 'red') glow.add(x, y, z, red, 60, 0.7, 1, 2.0 + R() * 0.4, R());
      else if (kind === 'redSteady') glow.add(x, y, z, red, 20, 0.5);
      else if (kind === 'beacon') glow.add(x, y, z, white, 300, 1.6, 4, 1.6, 0);
      else if (kind === 'ring') glow.add(x, y, z, white, 40, 1.2, 5, 1.2, y * 0.05);
      else if (kind === 'clock') glow.add(x, y, z, new THREE.Color(1, 0.95, 0.85), 30, 2.2);
    }
  }
  group.add(arch(glow));
  const br = bridges(glow, streaks, group);
  scene.add(group);

  // Empire State tower lighting schemes, cycled with C.
  const schemes = [
    { name: 'classic white', c: [[1, 0.9, 0.78], [1, 0.9, 0.78], [1, 0.9, 0.78]] },
    { name: 'red, white and blue', c: [[1, 0.08, 0.06], [1, 1, 1], [0.12, 0.25, 1]] },
    { name: 'holiday red and green', c: [[1, 0.06, 0.05], [0.1, 1, 0.25], [1, 0.06, 0.05]] },
    { name: 'blue', c: [[0.15, 0.4, 1], [0.15, 0.4, 1], [0.6, 0.8, 1]] },
    { name: 'orange', c: [[1, 0.45, 0.08], [1, 0.45, 0.08], [1, 0.7, 0.3]] },
  ];
  let scheme = 0;
  const exclusions = L.map(l => ({ x: l.x, z: l.z, r: l.r }));
  exclusions.push({ x: FIFTH_X + 12, z: streetZ(22.5), r: 38 });
  return {
    group, exclusions, bridges: br,
    cycleESB() {
      scheme = (scheme + 1) % schemes.length;
      const s = schemes[scheme];
      esbTiers.forEach((tier, i) => tier.forEach(({ mat, k }) => mat.uniforms.uFlood.value.set(...s.c[i], k)));
      return s.name;
    },
  };
}
