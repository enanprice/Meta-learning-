// Procedural New York around Fifth Avenue & W 12th St: land and rivers, ~20k buildings,
// wet streets with lamp pools, traffic signals, rooftop water towers, parks, steam, sky.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  U, cityShader, geo, FIFTH_X, AVENUES, BROADWAY, WIDE_STREETS, streetZ, streetNum,
  MANHATTAN, BROOKLYN, NEW_JERSEY, ROOSEVELT, landAt, rng,
} from './common.js';
import { facadeMaterial, unitBox } from './facade.js';

const F = FIFTH_X;
export const PARKS = [
  { name: 'Washington Square', x0: F - 235, x1: F + 62, z0: streetZ(7.6), z1: streetZ(5.0) },
  { name: 'Union Square', x0: F + 132, x1: F + 244, z0: streetZ(17), z1: streetZ(14) - 9 },
  { name: 'Madison Square', x0: F + 16, x1: F + 112, z0: streetZ(26) + 9, z1: streetZ(23) - 9 },
  { name: 'Bryant Park', x0: F - 265, x1: F - 105, z0: streetZ(42) + 12, z1: streetZ(40) - 9 },
  { name: 'Central Park', x0: F - 825, x1: F - 15, z0: streetZ(110), z1: streetZ(59.4) },
  { name: 'Tompkins Square', x0: F + 1268, x1: F + 1407, z0: streetZ(10), z1: streetZ(7) },
  { name: 'Stuyvesant Square', x0: F + 830, x1: F + 1060, z0: streetZ(17), z1: streetZ(15.2) },
];
const inPark = (x, z, pad = 0) => PARKS.some(p => x > p.x0 - pad && x < p.x1 + pad && z > p.z0 - pad && z < p.z1 + pad);

// Avenue one-way direction: +1 = downtown (+z), -1 = uptown, 0 = two-way.
export const AVE_DIR = { '12th': 0, '11th': 0, '10th': -1, '9th': 1, '8th': -1, '7th': 1, '6th': -1, '5th': 1, 'University': 1,
  'Madison': -1, 'Broadway (lower)': 1, 'Park': 0, 'Lexington': 1, '3rd': -1, '2nd': 1, '1st': -1, A: 0, B: 0, C: 0, D: 0 };
export const signalOffset = (aveName, z) => (AVE_DIR[aveName] >= 0 ? 1 : -1) * z / 11 + 7;

function regionOf(x, z) {
  const land = landAt(x, z);
  if (land !== 'mn') return land;
  const n = streetNum(z), dx = x - F;
  if (n >= 14) return 'grid';
  if (n >= 0.3) return dx < -280 ? 'wv' : 'grid';
  if (dx > 640) return 'les';
  if (n > -17) return 'soho';
  return 'fidi';
}

function distToPolyline(pts, x, z) {
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const abx = b.x - a.x, abz = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.y) * abz) / (abx * abx + abz * abz)));
    const px = a.x + abx * t - x, pz = a.y + abz * t - z;
    best = Math.min(best, Math.hypot(px, pz));
  }
  return best;
}

// Clusters of towers outside the Manhattan grid (lat, lon, radius m, median height, tall probability).
const CLUSTERS = [
  [40.6925, -73.9860, 650, 95, 0.55], [40.7190, -73.9620, 380, 55, 0.45], [40.7460, -73.9530, 700, 75, 0.5],
  [40.7175, -74.0345, 600, 90, 0.55], [40.7290, -74.0310, 500, 60, 0.45], [40.7030, -73.9890, 380, 30, 0.2],
  [40.7080, -74.0110, 700, 110, 0.6], [40.7150, -74.0160, 400, 80, 0.5],
].map(([la, lo, r, m, t]) => { const p = geo(la, lo); return { x: p.x, z: p.y, r, m, t }; });

export function buildCity(scene, exclusions, glow, streaks) {
  const R = rng(20261206);
  const gauss = () => { let u = 0, v = 0; while (!u) u = R(); while (!v) v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const lognorm = (med, s) => med * Math.exp(gauss() * s);
  const group = new THREE.Group();
  group.name = 'city';

  // ---------- exclusions ----------
  const blocked = (x, z, r) => {
    if (x > -34 - r && x < 6 + r && z > -8 - r && z < 34 + r) return true; // our tower and its plaza
    for (const c of exclusions) if (Math.hypot(x - c.x, z - c.z) < c.r + r) return true;
    return false;
  };

  // ---------- buildings ----------
  const inst = []; // [x, y, z, w, h, d, rot, seed, style, lit, floorH, crown, hue, gf, bay]
  const waterTowers = [];
  const pickStyle = (h, office) => {
    const r = R();
    if (h > 95) return r < office ? 1 : (r < office + 0.12 ? 2 : 3);
    if (h > 30) return r < office * 0.6 ? 1 : r < 0.5 ? 2 : r < 0.85 ? 0 : 3;
    return r < 0.72 ? 0 : r < 0.92 ? 2 : 3;
  };
  function building(cx, cz, w, d, h, rot, o = {}) {
    if (w < 3 || d < 3 || h < 3) return;
    const style = o.style ?? pickStyle(h, o.office ?? 0.3);
    const seed = R();
    const floorH = style === 1 ? 3.9 + R() * 0.4 : style === 2 ? 3.3 + R() * 0.35 : 2.95 + R() * 0.3;
    const bay = style === 0 ? 1.7 + R() * 0.6 : style === 1 ? 1.5 + R() * 0.3 : style === 2 ? 1.9 + R() * 0.5 : 2.6 + R() * 0.9;
    const lit = style === 1 ? 0.05 + R() * 0.24 : 0.10 + R() * 0.26;   // Sunday, near midnight
    const gf = o.storefront ? 4.4 + R() * 1.2 : 0;
    const crown = h > 105 && R() < 0.3 ? 1 : 0, hue = R();
    const push = (x, z, ww, dd, y0, hh, top) =>
      inst.push([x, y0, z, ww, hh, dd, rot, seed, style, lit, floorH, top ? crown : 0, hue, y0 === 0 ? gf : 0, bay]);
    if (h > 55 && (style === 2 || (style !== 1 && R() < 0.4) || R() < 0.15)) {
      // classic Manhattan setbacks
      const h1 = h * (0.5 + R() * 0.22);
      push(cx, cz, w, d, 0, h1, false);
      const s2 = 0.68 + R() * 0.16, h2 = (h - h1) * (0.55 + R() * 0.3);
      push(cx, cz, w * s2, d * s2, h1, h2, false);
      const s3 = s2 * (0.6 + R() * 0.2);
      push(cx, cz, w * s3, d * s3, h1 + h2, h - h1 - h2, true);
    } else {
      push(cx, cz, w, d, 0, h, true);
    }
    // roof clutter: stair/elevator bulkhead and wooden water tanks on older buildings
    if (h > 12 && h < 160 && R() < 0.65) {
      const bw = 3 + R() * 3, bd = 3 + R() * 3;
      const ox = (R() - 0.5) * Math.max(0, w * 0.4 - bw), oz = (R() - 0.5) * Math.max(0, d * 0.4 - bd);
      const c = Math.cos(rot), s = Math.sin(rot);
      inst.push([cx + ox * c + oz * s, h, cz - ox * s + oz * c, bw, 2.8 + R() * 2, bd, rot, R(), 0, 0.03, 3, 0, 0, 0, 2]);
    }
    if ((style === 0 || style === 2) && h > 15 && h < 130 && R() < 0.32 && Math.hypot(cx, cz) < 3500) {
      const ox = (R() - 0.5) * w * 0.4, oz = (R() - 0.5) * d * 0.4;
      waterTowers.push([cx + ox, h, cz + oz, 0.8 + R() * 0.5, R() * 6]);
    }
  }

  // Height model for the regular grid (street number n, avenue offset dx from Fifth).
  function gridZone(n, dx) {
    let med = 22, tall = 0.04, tallMed = 80, office = 0.15, lotW = [6, 12];
    if (n >= 14 && n < 23) { med = 32; tall = 0.08; tallMed = 120; office = 0.3; lotW = [8, 20]; }
    else if (n >= 23 && n < 30) { med = 42; tall = 0.12; tallMed = 150; office = 0.35; lotW = [10, 24]; }
    else if (n >= 30 && n < 40) { med = 55; tall = 0.2; tallMed = 180; office = 0.5; lotW = [12, 30]; }
    else if (n >= 40 && n < 60) { med = 72; tall = 0.33; tallMed = 210; office = 0.7; lotW = [14, 34]; }
    else if (n >= 60) { med = 48; tall = 0.12; tallMed = 140; office = 0.1; lotW = [8, 20]; }
    if (dx < -1050 && n < 30) { med *= 0.7; tall *= 0.6; }
    if (dx < -1050 && n >= 30 && n < 36) { med = 70; tall = 0.5; tallMed = 230; office = 0.6; } // Hudson Yards
    if (dx > 760 && n >= 14 && n < 21) { med = 38; tall = 0.02; office = 0.05; }        // Stuyvesant Town
    return { med, tall, tallMed, office, lotW };
  }
  // Keep the sightlines to the Empire State Building and down Fifth open-ish, as they are in life.
  const capNearFifth = (x, z, h) => {
    const dx = Math.abs(x - F), n = streetNum(z);
    if (dx < 160 && n > 12 && n < 33) return Math.min(h, 60 + (n - 12) * 3);
    if (dx < 220 && n < 12 && n > 2) return Math.min(h, 45);
    return h;
  };

  function fillGridBlock(x0, x1, z0, z1, n) {
    const W = x1 - x0, D = z1 - z0;
    if (W < 12 || D < 12) return;
    const zone = gridZone(n, (x0 + x1) / 2 - F);
    const lots = [];
    const big = R() < zone.tall * 0.5;
    if (big) {
      // a tower taking a big slice of the block
      const bw = Math.min(W, 40 + R() * 60), bx = x0 + R() * (W - bw);
      lots.push({ x0: bx, x1: bx + bw, z0, z1, ave: true, tall: true });
      if (bx - x0 > 10) lots.push({ x0, x1: bx, z0, z1, ave: true });
      if (x1 - (bx + bw) > 10) lots.push({ x0: bx + bw, x1, z0, z1, ave: true });
    } else {
      const c1 = Math.min(W * 0.4, 16 + R() * 22), c2 = Math.min(W * 0.4, 16 + R() * 22);
      lots.push({ x0, x1: x0 + c1, z0, z1, ave: true });
      lots.push({ x0: x1 - c2, x1, z0, z1, ave: true });
      for (const row of [0, 1]) {
        let x = x0 + c1;
        while (x < x1 - c2 - 3) {
          let w = zone.lotW[0] + R() * (zone.lotW[1] - zone.lotW[0]);
          if (x + w > x1 - c2 - 3) w = x1 - c2 - x;
          const depth = D * 0.5 - R() * 6;
          lots.push(row === 0 ? { x0: x, x1: x + w, z0, z1: z0 + depth } : { x0: x, x1: x + w, z0: z1 - depth, z1 });
          x += w;
        }
      }
    }
    for (const L of lots) {
      const cx = (L.x0 + L.x1) / 2, cz = (L.z0 + L.z1) / 2, w = L.x1 - L.x0 - 0.4, d = L.z1 - L.z0 - 0.4;
      if (regionOf(cx, cz) !== 'grid' || inPark(cx, cz, 2) || blocked(cx, cz, Math.max(w, d) * 0.4)) continue;
      if (n > 13.4 && n < 59 && distToPolyline(BROADWAY, cx, cz) < 14 + Math.max(w, d) * 0.3) continue;
      let h = L.tall ? lognorm(zone.tallMed, 0.3) : lognorm(zone.med * (L.ave ? 1 : 0.62), 0.38);
      if (!L.tall && R() < zone.tall * 0.4) h = lognorm(zone.tallMed * 0.8, 0.3);
      h = capNearFifth(cx, cz, Math.min(h, 330));
      building(cx, cz, w, d, h, 0, { office: zone.office, storefront: L.ave || R() < 0.3 });
    }
  }

  for (let n = -1; n < 78; n++) {
    const zN = streetZ(n + 1), zS = streetZ(n);
    const z0 = zN + (WIDE_STREETS.includes(n + 1) ? 15 : 9), z1 = zS - (WIDE_STREETS.includes(n) ? 15 : 9);
    const nm = n + 0.5;
    const aves = AVENUES.filter(a => nm >= a.n0 && nm <= a.n1).sort((a, b) => a.x - b.x);
    for (let i = 0; i < aves.length - 1; i++) {
      const x0 = aves[i].x + aves[i].w / 2, x1 = aves[i + 1].x - aves[i + 1].w / 2;
      // split very long blocks with an imaginary minor street so lots stay sane
      if (x1 - x0 > 320) { const m = (x0 + x1) / 2; fillGridBlock(x0, m - 7, z0, z1, n); fillGridBlock(m + 7, x1, z0, z1, n); }
      else fillGridBlock(x0, x1, z0, z1, n);
    }
    // east of the last avenue to the river, and west of 12th
    const last = aves[aves.length - 1];
    if (last) fillGridBlock(last.x + last.w / 2, last.x + 260, z0, z1, n);
  }

  // Rotated street patterns: West Village, SoHo/Tribeca, Lower East Side, Financial District,
  // and the other boroughs. Blocks are laid on a grid rotated by `ang`.
  function fillRotated(region, ang, bw, bd, street, bbox, zoneFn, maxDist = 1e9) {
    const c = Math.cos(ang), s = Math.sin(ang);
    const cx0 = (bbox[0] + bbox[1]) / 2, cz0 = (bbox[2] + bbox[3]) / 2;
    const half = Math.hypot(bbox[1] - bbox[0], bbox[3] - bbox[2]) / 2;
    for (let u = -half; u < half; u += bw + street) {
      for (let v = -half; v < half; v += bd + street) {
        const bxc = cx0 + (u + bw / 2) * c + (v + bd / 2) * s, bzc = cz0 - (u + bw / 2) * s + (v + bd / 2) * c;
        if (bxc < bbox[0] || bxc > bbox[1] || bzc < bbox[2] || bzc > bbox[3]) continue;
        const dist = Math.hypot(bxc, bzc);
        if (dist > maxDist) continue;
        const zone = zoneFn(bxc, bzc, dist);
        if (!zone) continue;
        const scale = 1 + dist / 3500; // fewer, larger lots far away
        for (const row of [0, 1]) {
          let a = 0;
          while (a < bw - 3) {
            let w = (zone.lotW[0] + R() * (zone.lotW[1] - zone.lotW[0])) * scale;
            if (a + w > bw) w = bw - a;
            const depth = bd * 0.5 - R() * 4;
            const lu = u + a + w / 2, lv = row === 0 ? v + depth / 2 : v + bd - depth / 2;
            const x = cx0 + lu * c + lv * s, z = cz0 - lu * s + lv * c;
            a += w;
            if (regionOf(x, z) !== region || inPark(x, z, 2) || blocked(x, z, Math.max(w, depth) * 0.4)) continue;
            let h = R() < zone.tall ? lognorm(zone.tallMed, 0.3) : lognorm(zone.med, 0.4);
            h = capNearFifth(x, z, Math.min(h, 300));
            building(x, z, w - 0.5, depth - 0.5, h, ang, { office: zone.office, storefront: R() < 0.5 });
          }
        }
      }
    }
  }
  const clusterZone = (x, z, base) => {
    let best = null;
    for (const k of CLUSTERS) {
      const w = Math.exp(-((x - k.x) ** 2 + (z - k.z) ** 2) / (2 * k.r * k.r));
      if (w > 0.25 && (!best || w > best.w)) best = { w, k };
    }
    if (best) return { med: Math.max(base.med, best.k.m * best.w), tall: best.k.t * best.w, tallMed: best.k.m * 2.2, office: 0.4, lotW: [14, 30] };
    return base;
  };
  const z = n => streetZ(n);
  fillRotated('wv', -0.42, 70, 95, 14, [F - 1500, F - 270, z(14.5), z(-0.2)], () => ({ med: 17, tall: 0.04, tallMed: 55, office: 0.05, lotW: [6, 14] }));
  fillRotated('soho', -0.16, 80, 95, 14, [F - 1600, F + 700, z(0.6), z(-17.5)], (x, zz) => clusterZone(x, zz, { med: 25, tall: 0.07, tallMed: 85, office: 0.2, lotW: [8, 20] }));
  fillRotated('les', 0.06, 75, 120, 15, [F + 600, F + 2300, z(0.6), z(-22)], () => ({ med: 22, tall: 0.07, tallMed: 75, office: 0.05, lotW: [7, 16] }));
  fillRotated('fidi', -0.55, 55, 60, 12, [F - 1900, F + 1100, z(-16.5), z(-62)], (x, zz) => clusterZone(x, zz, { med: 70, tall: 0.35, tallMed: 170, office: 0.7, lotW: [14, 30] }));
  fillRotated('bk', 0.28, 90, 210, 18, [F + 900, F + 7800, -4200, 8000], (x, zz) => clusterZone(x, zz, { med: 13, tall: 0.01, tallMed: 50, office: 0.05, lotW: [7, 14] }), 7800);
  fillRotated('ri', 0.0, 60, 120, 15, [F + 1200, F + 3200, -4500, -1500], () => ({ med: 45, tall: 0.1, tallMed: 80, office: 0.05, lotW: [20, 40] }), 8000);
  fillRotated('nj', -0.2, 90, 160, 18, [-7500, F - 1300, -4000, 7000], (x, zz) => clusterZone(x, zz, { med: 15, tall: 0.02, tallMed: 50, office: 0.1, lotW: [7, 14] }), 7500);

  // Instanced mesh
  const N = inst.length;
  const geom = unitBox();
  const igeo = new THREE.InstancedBufferGeometry().copy(geom);
  const aInfo = new Float32Array(N * 4), aExtra = new Float32Array(N * 4);
  const mesh = new THREE.InstancedMesh(igeo, facadeMaterial({ instanced: true }), N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  inst.forEach((b, i) => {
    q.setFromAxisAngle(up, b[6]);
    m4.compose(new THREE.Vector3(b[0], b[1], b[2]), q, new THREE.Vector3(b[3], b[4], b[5]));
    mesh.setMatrixAt(i, m4);
    aInfo.set([b[7], b[8], b[9], b[10]], i * 4);
    aExtra.set([b[11], b[12], b[13], b[14]], i * 4);
  });
  igeo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(aInfo, 4));
  igeo.setAttribute('aExtra', new THREE.InstancedBufferAttribute(aExtra, 4));
  mesh.frustumCulled = false;
  group.add(mesh);

  // Wooden water tanks on legs
  {
    const legs = [];
    for (const [lx, lz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const l = new THREE.BoxGeometry(0.25, 3, 0.25); l.translate(lx * 1.4, 1.5, lz * 1.4); legs.push(l); }
    const deck = new THREE.CylinderGeometry(2.3, 2.3, 0.3, 14); deck.translate(0, 3.1, 0);
    const barrel = new THREE.CylinderGeometry(2.05, 2.2, 4.2, 14, 1, true); barrel.translate(0, 5.35, 0);
    const roof = new THREE.ConeGeometry(2.35, 1.5, 14); roof.translate(0, 8.2, 0);
    const finial = new THREE.SphereGeometry(0.2, 6, 4); finial.translate(0, 9.0, 0);
    const g = mergeGeometries([...legs, deck, barrel, roof, finial].map(x => x.toNonIndexed()));
    const mat = new THREE.MeshLambertMaterial({ color: 0x24190f, emissive: 0x070403 });
    const wt = new THREE.InstancedMesh(g, mat, waterTowers.length);
    waterTowers.forEach((t, i) => { m4.compose(new THREE.Vector3(t[0], t[1], t[2]), q.setFromAxisAngle(up, t[4]), new THREE.Vector3(t[3], t[3], t[3])); wt.setMatrixAt(i, m4); });
    group.add(wt);
  }

  // ---------- land, water, sky ----------
  const groundMat = groundMaterial();
  for (const [poly, isMn] of [[MANHATTAN, 1], [BROOKLYN, 0], [NEW_JERSEY, 0], [ROOSEVELT, 0]]) {
    const shape = new THREE.Shape(poly.map(p => new THREE.Vector2(p.x, -p.y)));
    const g = new THREE.ShapeGeometry(shape, 1);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, isMn ? groundMat : groundMaterial(0));
    m.position.y = 0.0;
    group.add(m);
  }
  {
    const g = new THREE.PlaneGeometry(60000, 60000);
    g.rotateX(-Math.PI / 2);
    const w = new THREE.Mesh(g, waterMaterial());
    w.position.y = -1.2;
    group.add(w);
  }
  group.add(skyDome());

  // ---------- lights: street lamps, signals, park lamps ----------
  const lamp = new THREE.Color(1.0, 0.80, 0.58), sodium = new THREE.Color(1.0, 0.55, 0.22);
  const parkLamp = new THREE.Color(1.0, 0.74, 0.48);
  for (const a of AVENUES) {
    const zA = streetZ(Math.min(a.n1, 72)), zB = streetZ(Math.max(a.n0, -1));
    for (let zz = zA; zz < zB; zz += 30) {
      for (const side of [-1, 1]) {
        const x = a.x + side * (a.w / 2 - 1.2);
        if (regionOf(x, zz) !== 'grid' || Math.hypot(x, zz) > 5200) continue;
        glow.add(x, 8.6, zz + side * 7, lamp, 26, 0.42);
        if (Math.hypot(x, zz) < 2600) streaks.add(x - side * 3, 0.06, zz + side * 7, lamp, 7, 8.6, 2.6);
      }
    }
  }
  for (let n = -1; n < 72; n++) {
    const zs = streetZ(n);
    for (let x = F - 2000; x < F + 2000; x += 36) {
      if (Math.hypot(x, zs) > 3600) continue;
      for (const side of [-1, 1]) {
        const xx = x + side * 9, zz = zs + side * 6.5;
        if (regionOf(xx, zz) !== 'grid' || AVENUES.some(a => Math.abs(a.x - xx) < a.w / 2 + 3)) continue;
        glow.add(xx, 8.2, zz, lamp, 22, 0.4);
        if (Math.hypot(xx, zz) < 1800) streaks.add(xx, 0.06, zs, lamp, 6, 8.2, 2.4);
      }
    }
  }
  // Signals at every grid intersection within ~2.4 km
  for (const a of AVENUES) {
    for (let n = Math.ceil(Math.max(a.n0, -1)); n <= Math.min(a.n1, 60); n++) {
      const zs = streetZ(n);
      if (Math.hypot(a.x, zs) > 2600 || regionOf(a.x, zs) !== 'grid') continue;
      const off = signalOffset(a.name, zs);
      const hw = a.w / 2 - 1;
      glow.add(a.x + hw, 5.6, zs - 7, lamp, 22, 0.22, 2, off, 0);
      glow.add(a.x - hw, 5.6, zs + 7, lamp, 22, 0.22, 2, off, 0);
      glow.add(a.x - hw - 2, 5.6, zs - 6, lamp, 22, 0.22, 2, off, 1);
      glow.add(a.x + hw + 2, 5.6, zs + 6, lamp, 22, 0.22, 2, off, 1);
      if (Math.hypot(a.x, zs) < 1500) {
        streaks.add(a.x + hw - 3, 0.06, zs - 12, lamp, 3, 5.6, 1.6, 2, off, 0);
        streaks.add(a.x - hw + 3, 0.06, zs + 12, lamp, 3, 5.6, 1.6, 2, off, 0);
      }
    }
  }
  // Other districts: sodium and LED lamps on a jittered lattice
  for (let i = 0; i < 9000; i++) {
    const x = (R() - 0.5) * 15000, zz = (R() - 0.5) * 15000;
    const reg = regionOf(x, zz);
    if (!reg || reg === 'grid' || Math.hypot(x, zz) > 7000) continue;
    glow.add(x, 7.5, zz, R() < 0.3 ? sodium : lamp, 22, 0.4);
  }
  // Park path lamps: the old acorn globes
  for (const p of PARKS) {
    const area = (p.x1 - p.x0) * (p.z1 - p.z0);
    const count = Math.min(400, area / 700);
    for (let i = 0; i < count; i++) {
      const x = p.x0 + R() * (p.x1 - p.x0), zz = p.z0 + R() * (p.z1 - p.z0);
      glow.add(x, 4.2, zz, parkLamp, 14, 0.38);
    }
  }
  // Union Square holiday market: rows of warm stall lights
  {
    const p = PARKS[1];
    for (let r = 0; r < 4; r++) for (let i = 0; i < 26; i++) {
      const x = p.x0 + 12 + i * ((p.x1 - p.x0 - 24) / 25), zz = p.z1 - 18 - r * 9;
      glow.add(x, 3.2, zz, new THREE.Color(1, 0.62, 0.3), 10, 0.25, 3, 0, 0, R());
    }
  }

  // Times Square: the glow you see from downtown is the billboards lighting the low cloud.
  const tsx = F - 430, tsz = streetZ(45.5);
  for (let i = 0; i < 40; i++) {
    const c = new THREE.Color().setHSL(R(), 0.9, 0.55).convertSRGBToLinear();
    const bx = tsx + (R() - 0.5) * 60, bz = tsz + (R() - 0.5) * 300;
    const bw = 8 + R() * 25, bh = 8 + R() * 30;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ color: c.multiplyScalar(4 + R() * 6), side: THREE.DoubleSide }));
    m.position.set(bx + (R() < 0.5 ? -22 : 22), 12 + R() * 45, bz);
    m.rotation.y = Math.PI / 2;
    group.add(m);
  }

  // Con Ed steam stacks on Fifth Avenue
  const steam = steamPlumes([[F - 3, streetZ(13.3)], [F + 4, streetZ(15.6)], [F - 60, streetZ(11.0) + 3], [F + 120, streetZ(18.4)]]);
  group.add(steam.mesh);

  scene.add(group);
  return { group, glow, streaks, buildingCount: N, waterTowerCount: waterTowers.length, steam, regionOf };
}

// ---------- materials ----------
function groundMaterial(isMn = 1) {
  const aves = AVENUES.map(a => new THREE.Vector4(a.x, a.w / 2 - 4.5, a.n0, a.n1));
  while (aves.length < 20) aves.push(new THREE.Vector4(1e6, 0, 0, 0));
  const parks = PARKS.map(p => new THREE.Vector4(p.x0, p.x1, p.z0, p.z1));
  return cityShader({
    uniforms: {
      uAve: { value: aves }, uParks: { value: parks }, uStreetA: { value: streetNum(0) },
      uIsMn: { value: isMn }, uFifth: { value: F },
    },
    vertex: `varying vec3 vWorld;
      void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
        #include <logdepthbuf_vertex>
      }`,
    fragment: `varying vec3 vWorld;
      uniform vec4 uAve[20]; uniform vec4 uParks[7]; uniform float uStreetA; uniform float uIsMn; uniform float uFifth;
      void main(){
        #include <logdepthbuf_fragment>
        vec2 p = vWorld.xz;
        vec3 V = normalize(cameraPosition - vWorld);
        float F = 0.02 + 0.98*pow(1.0 - max(V.y, 0.0), 5.0);
        vec3 sky = mix(uFogColor, uCloudColor, 0.4);
        vec3 lampC = vec3(1.0, 0.78, 0.55);
        float n = uStreetA - p.y / 80.4;
        vec3 col;
        bool park = false;
        for (int i = 0; i < 7; i++) { vec4 k = uParks[i]; if (p.x > k.x && p.x < k.y && p.y > k.z && p.y < k.w) park = true; }
        float grain = 0.75 + 0.5*vnoise(p * 0.7);
        if (park) {
          vec2 c = floor(p / 22.0); vec2 o = (c + hash22(c)) * 22.0;
          float pool = exp(-dot(p - o, p - o) / (2.0 * 36.0));
          col = vec3(0.0035, 0.0045, 0.0035) * grain + vec3(1.0, 0.72, 0.45) * pool * 0.05 + sky * F * 0.4;
        } else if (uIsMn > 0.5 && (n > 14.0 || (n > 0.3 && p.x > uFifth - 280.0))) {
          float da = 1e5, ax = 1e5, hw = 10.0;
          for (int i = 0; i < 20; i++) { vec4 a = uAve[i]; if (n >= a.z && n <= a.w) { float d = abs(p.x - a.x) - a.y; if (d < da) { da = d; ax = p.x - a.x; hw = a.y; } } }
          float zs = (uStreetA - floor(n + 0.5)) * 80.4;
          float ds = abs(p.y - zs) - 5.0;
          float road = step(min(da, ds), 0.0);
          float walk = step(min(da, ds), 4.6) * (1.0 - road);
          float dz = mod(p.y, 30.0) - 15.0;
          float lx = abs(ax) - (hw + 3.5);
          float pool = exp(-(lx*lx + dz*dz) / (2.0 * 49.0));
          float dx = mod(p.x, 36.0) - 18.0, lz = abs(p.y - zs) - 6.5;
          pool += exp(-(dx*dx + lz*lz) / (2.0 * 36.0));
          vec3 asphalt = vec3(0.0055, 0.0055, 0.006) * grain + lampC * pool * 0.09 + sky * F * 1.6;
          // crosswalk stripes and lane lines, fading out before they alias
          float cwA = step(abs(abs(p.y - zs) - 7.5), 1.6) * step(da, 0.0);
          float cwS = step(abs(abs(ax) - hw - 1.8), 1.6) * step(ds, 0.0);
          float stripes = cwA * step(0.5, fract(p.x / 1.2)) + cwS * step(0.5, fract(p.y / 1.2));
          float fw = fwidth(p.x);
          asphalt += vec3(0.05) * stripes * (1.0 - smoothstep(0.1, 0.5, fw)) * (0.3 + pool);
          vec3 sidewalk = vec3(0.012, 0.011, 0.010) * grain + lampC * pool * 0.12 + sky * F * 0.9;
          sidewalk += vec3(1.0, 0.7, 0.45) * 0.03 * step(0.5, hash12(floor(p / 7.0)));
          col = mix(vec3(0.006), asphalt, road) ;
          col = mix(col, sidewalk, walk);
          if (road < 0.5 && walk < 0.5) col = vec3(0.006, 0.006, 0.0065) * grain + sky * F * 0.6;
        } else {
          vec2 c = floor(p / 40.0); vec2 o = (c + hash22(c)) * 40.0;
          float pool = exp(-dot(p - o, p - o) / (2.0 * 64.0));
          col = vec3(0.006, 0.0058, 0.0058) * grain + vec3(1.0, 0.65, 0.35) * pool * 0.08 + sky * F * 1.2;
        }
        col = applyFog(col, vWorld);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

function waterMaterial() {
  return cityShader({
    vertex: `varying vec3 vWorld;
      void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
        #include <logdepthbuf_vertex>
      }`,
    fragment: `varying vec3 vWorld;
      void main(){
        #include <logdepthbuf_fragment>
        vec3 V = normalize(cameraPosition - vWorld);
        vec2 q = vWorld.xz * vec2(0.012, 0.05) + vec2(uTime * 0.02, uTime * 0.05);
        float w = fbm(q) - 0.5;
        float cosT = clamp(V.y + w * 0.25, 0.0, 1.0);
        float F = 0.02 + 0.98 * pow(1.0 - cosT, 5.0);
        vec3 sky = mix(uFogColor, uCloudColor, 0.6) * 1.8;
        vec3 col = vec3(0.0015, 0.0022, 0.0028) + sky * F;
        // the skyline's light trembling on the river
        float shimmer = pow(max(vnoise(vWorld.xz * vec2(0.08, 0.6) + uTime*0.6), 0.0), 6.0);
        col += vec3(1.0, 0.7, 0.45) * shimmer * 0.06 * F * 4.0;
        col = applyFog(col, vWorld);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

function skyDome() {
  const tsq = new THREE.Vector2(F - 430, streetZ(45.5));
  const mid = new THREE.Vector2(F - 250, streetZ(48));
  const dt = geo(40.7100, -74.0110);
  const m = cityShader({
    uniforms: { uTsq: { value: tsq }, uMid: { value: mid }, uDt: { value: dt } },
    vertex: `varying vec3 vDir;
      void main(){ vDir = normalize(position); vec3 wp = position + cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragment: `varying vec3 vDir; uniform vec2 uTsq; uniform vec2 uMid; uniform vec2 uDt;
      void main(){
        #include <logdepthbuf_fragment>
        vec3 d = normalize(vDir);
        vec3 horizon = uFogColor * 1.05;
        vec3 col = horizon;
        if (d.y > 0.0) {
          float t = (uCloudBase + 30.0 - cameraPosition.y) / max(d.y, 0.0005);
          vec3 p = cameraPosition + d * t;
          vec2 w = uWind * uTime * 2.2;
          float n = fbm(p.xz * 0.0016 + w * 0.001);
          float n2 = fbm(p.xz * 0.006 - w * 0.0021 + n);
          float cl = 0.55 + 0.55 * n + 0.25 * n2;
          float glow = 0.5 + 0.9 * exp(-distance(p.xz, uMid) / 2600.0) + 0.45 * exp(-distance(p.xz, uDt) / 1600.0)
                     + 0.35 * exp(-length(p.xz) / 2200.0);
          vec3 ts = vec3(0.9 + 0.3*sin(uTime*0.21), 0.55 + 0.2*sin(uTime*0.13 + 2.0), 0.9 + 0.3*sin(uTime*0.17 + 4.0));
          vec3 c = uCloudColor * cl * glow;
          c += ts * uCloudColor * 1.4 * exp(-distance(p.xz, uTsq) / 520.0) * cl;
          // lightning lights the cloud deck from inside
          c += vec3(0.75, 0.8, 1.0) * uFlash * (0.25 + 1.6 * exp(-distance(p.xz, uFlashPos.xz) / 2800.0)) * (0.4 + n2);
          float fogT = 1.0 - exp(-uFogDensity * t * 1.1);
          col = mix(c, horizon * (1.0 + uFlash * 3.0), fogT);
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(18000, 48, 24), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

// Steam from Con Ed's orange-and-white stacks: soft particles lit by the street lamps.
function steamPlumes(sources) {
  const PER = 60, N = sources.length * PER;
  const g = new THREE.InstancedBufferGeometry();
  const q = new THREE.PlaneGeometry(1, 1);
  g.index = q.index; g.attributes.position = q.attributes.position;
  const a = new Float32Array(N * 4);
  sources.forEach(([x, z], s) => { for (let i = 0; i < PER; i++) a.set([x, z, i / PER, Math.random()], (s * PER + i) * 4); });
  g.setAttribute('aSrc', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = N;
  const m = cityShader({
    vertex: `attribute vec4 aSrc; varying vec2 vUv; varying float vA; varying vec3 vWorld;
      void main(){
        float life = fract(uTime * 0.11 + aSrc.z + aSrc.w * 0.05);
        vec3 wp = vec3(aSrc.x, 2.5 + life * 26.0, aSrc.y);
        wp.xz += uWind * life * life * 14.0 + vec2(sin(life*6.0 + aSrc.w*20.0), cos(life*5.0 + aSrc.w*13.0)) * life * 3.0;
        float size = 2.0 + life * 11.0;
        vec4 mv = viewMatrix * vec4(wp, 1.0);
        mv.xy += position.xy * size;
        vUv = position.xy * 2.0;
        vA = smoothstep(0.0, 0.08, life) * (1.0 - life) * (1.0 - life);
        vWorld = wp;
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`,
    fragment: `varying vec2 vUv; varying float vA; varying vec3 vWorld;
      void main(){
        #include <logdepthbuf_fragment>
        float r = length(vUv);
        float a = smoothstep(1.0, 0.1, r) * vA * (0.7 + 0.3 * vnoise(vUv * 3.0 + uTime));
        float cm; float f = fogAmount(vWorld, cm);
        gl_FragColor = vec4(vec3(1.0, 0.75, 0.55) * a * 0.035 * (1.0 - f), 1.0);
      }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: false,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 11;
  return { mesh };
}
