// Traffic: cars on the one-way avenues and crosstown streets, stopping for the same signals
// the street shows. Car state lives in a float texture the GPU reads for bodies and lamps.
import * as THREE from 'three';
import { cityShader, AVENUES, FIFTH_X, WIDE_STREETS, streetZ, rng } from './common.js';
import { AVE_DIR, signalOffset } from './city.js';

const TEX_W = 1024;
const greenAt = (axis, off, t) => { const tt = (((t - off) % 90) + 90) % 90; return axis === 0 ? tt < 51 : tt >= 53 && tt < 88; };

export function buildTraffic(scene, regionOf) {
  const R = rng(4242);
  const lanes = [];
  const add = (x0, z0, dx, dz, len, stops, vmax, density) => lanes.push({ x0, z0, dx, dz, len, stops, vmax, density, cars: [] });

  for (const a of AVENUES) {
    if (Math.abs(a.x) > 2300) continue;
    const dir = AVE_DIR[a.name];
    const nA = Math.max(a.n0, -1), nB = Math.min(a.n1, 70);
    const zTop = streetZ(nB), zBot = streetZ(nA);
    const hw = a.w / 2 - 4.5;
    const defs = dir === 0
      ? [[hw * 0.55, -1], [hw * 0.18, -1], [-hw * 0.18, 1], [-hw * 0.55, 1]]
      : [[-hw * 0.55, dir], [-hw * 0.18, dir], [hw * 0.18, dir], [hw * 0.55, dir]];
    const near = Math.abs(a.x) < 400;
    for (const [ox, d] of defs) {
      const start = d > 0 ? zTop : zBot;
      const stops = [];
      for (let n = Math.ceil(nA); n <= Math.floor(nB); n++) {
        const zs = streetZ(n), s = (zs - start) * d - 9;
        if (s > 0) stops.push({ s, off: signalOffset(a.name, zs), axis: 0 });
      }
      stops.sort((p, q) => p.s - q.s);
      add(a.x + ox, start, 0, d, zBot - zTop, stops, 10 + R() * 4, near ? 1 / 32 : 1 / 48);
    }
  }
  for (let n = 1; n <= 42; n++) {
    const zs = streetZ(n);
    const aves = AVENUES.filter(a => n >= a.n0 && n <= a.n1 && Math.abs(a.x) < 1900).sort((p, q) => p.x - q.x);
    if (aves.length < 2) continue;
    const xW = aves[0].x, xE = aves[aves.length - 1].x;
    const two = WIDE_STREETS.includes(n);
    const defs = two ? [[2.2, 1], [-2.2, -1]] : [[0, n % 2 === 0 ? 1 : -1]];
    for (const [oz, d] of defs) {
      const start = d > 0 ? xW : xE;
      const stops = aves.map(a => ({ s: (a.x - start) * d - a.w / 2 - 2, off: signalOffset(a.name, zs), axis: 1 })).filter(p => p.s > 0).sort((p, q) => p.s - q.s);
      add(start, zs + oz, d, 0, xE - xW, stops, 8 + R() * 3, 1 / 75);
    }
  }

  // Spawn cars
  const COLORS = [0, 0, 1, 1, 7, 2, 3, 4, 5, 6, 0, 1, 7, 3]; // lots of yellow cabs and black cars
  const cars = [];
  for (const L of lanes) {
    for (let s = L.len - R() * 30; s > 0; s -= 8 + R() * 2 / L.density) {
      const c = { L, s, v: L.vmax * (0.6 + R() * 0.4), vmax: L.vmax * (0.85 + R() * 0.3), color: COLORS[(R() * COLORS.length) | 0], brake: 0, si: 0, idx: cars.length };
      while (c.si < L.stops.length && L.stops[c.si].s < c.s) c.si++;
      L.cars.push(c); cars.push(c);
    }
  }
  const moving = cars.length;
  // Parked cars along the curbs near the tower
  const parked = [];
  for (const a of AVENUES) {
    if (Math.abs(a.x) > 900) continue;
    for (let n = 0; n < 30; n++) {
      const z0 = streetZ(n + 1) + 12, z1 = streetZ(n) - 12;
      if (Math.hypot(a.x, (z0 + z1) / 2) > 1400 || n + 0.5 < a.n0 || n + 0.5 > a.n1) continue;
      for (const side of [-1, 1]) for (let zz = z0; zz < z1; zz += 5.6 + R() * 1.5) {
        if (R() < 0.75 && regionOf(a.x, zz) === 'grid') parked.push([a.x + side * (a.w / 2 - 5.6), zz, R() < 0.5 ? 0 : Math.PI]);
      }
    }
  }
  for (let n = 2; n < 26; n++) {
    const zs = streetZ(n);
    for (let x = FIFTH_X - 1100; x < FIFTH_X + 1300; x += 5.8 + R() * 1.5) {
      if (Math.hypot(x, zs) > 1100 || R() > 0.72 || AVENUES.some(a => Math.abs(a.x - x) < a.w / 2 + 8)) continue;
      if (regionOf(x, zs) !== 'grid') continue;
      for (const side of [-1, 1]) if (R() < 0.85) parked.push([x, zs + side * 3.6, side > 0 ? Math.PI / 2 : -Math.PI / 2]);
    }
  }
  const total = moving + parked.length;
  const H = Math.ceil(total / TEX_W);
  const data = new Float32Array(TEX_W * H * 4);
  for (let i = total; i < TEX_W * H; i++) data[i * 4] = 1e7;
  parked.forEach(([x, z, a], i) => { const k = (moving + i) * 4; data[k] = x; data[k + 1] = z; data[k + 2] = a; data[k + 3] = 8 + COLORS[(R() * COLORS.length) | 0] % 8; });
  const tex = new THREE.DataTexture(data, TEX_W, H, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  const texU = { uCars: { value: tex }, uTexW: { value: TEX_W } };

  const FETCH = /* glsl */`
    uniform highp sampler2D uCars; uniform float uTexW;
    vec4 carData(float idx){ int i = int(idx + 0.5); return texelFetch(uCars, ivec2(i % int(uTexW), i / int(uTexW)), 0); }
    vec3 carToWorld(vec4 d, vec3 p){ float c = cos(d.z), s = sin(d.z); return vec3(d.x + p.x*c + p.z*s, p.y, d.y - p.x*s + p.z*c); }
  `;

  // Bodies
  const parts = [];
  const lower = new THREE.BoxGeometry(1.82, 0.72, 4.65); lower.translate(0, 0.66, 0); parts.push(lower);
  const cabin = new THREE.BoxGeometry(1.6, 0.52, 2.5); cabin.translate(0, 1.28, -0.25); parts.push(cabin);
  const bodyG = new THREE.InstancedBufferGeometry();
  const merged = mergeBoxes(parts);
  bodyG.index = merged.index; bodyG.setAttribute('position', merged.attributes.position); bodyG.setAttribute('normal', merged.attributes.normal);
  bodyG.setAttribute('aIdx', new THREE.InstancedBufferAttribute(new Float32Array(total).map((_, i) => i), 1));
  bodyG.instanceCount = total;
  const bodyM = cityShader({
    uniforms: texU,
    vertex: FETCH + `attribute float aIdx; varying vec3 vN; varying vec3 vW; varying float vCol;
      void main(){
        vec4 d = carData(aIdx);
        vec3 wp = carToWorld(d, position);
        vec3 n = carToWorld(vec4(0.0, 0.0, d.z, 0.0), normal);
        vN = n; vW = wp; vCol = mod(floor(d.w), 8.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        if (d.x > 1e6) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragment: `varying vec3 vN; varying vec3 vW; varying float vCol;
      void main(){
        #include <logdepthbuf_fragment>
        vec3 alb = vCol < 0.5 ? vec3(0.85, 0.52, 0.03) : vCol < 1.5 ? vec3(0.018) : vCol < 2.5 ? vec3(0.55) : vCol < 3.5 ? vec3(0.28)
                 : vCol < 4.5 ? vec3(0.07) : vCol < 5.5 ? vec3(0.02, 0.03, 0.08) : vCol < 6.5 ? vec3(0.18, 0.02, 0.02) : vec3(0.012);
        vec3 n = normalize(vN); vec3 V = normalize(cameraPosition - vW);
        float F = 0.04 + 0.96 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
        vec3 sky = mix(uFogColor, uCloudColor, 0.5);
        vec3 col = alb * (sky * 4.0 + vec3(1.0, 0.7, 0.45) * 0.06) + sky * (F * 2.5 + max(n.y, 0.0) * 0.6);
        col = applyFog(col, vW);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const bodies = new THREE.Mesh(bodyG, bodyM);
  bodies.frustumCulled = false;

  // Lamps: 2 head, 2 tail, 1 roof sign per moving car
  const quad = new THREE.PlaneGeometry(1, 1);
  const lampG = new THREE.InstancedBufferGeometry();
  lampG.index = quad.index; lampG.setAttribute('position', quad.attributes.position);
  const li = new Float32Array(moving * 5), lk = new Float32Array(moving * 5);
  for (let i = 0; i < moving; i++) for (let k = 0; k < 5; k++) { li[i * 5 + k] = i; lk[i * 5 + k] = k; }
  lampG.setAttribute('aIdx', new THREE.InstancedBufferAttribute(li, 1));
  lampG.setAttribute('aKind', new THREE.InstancedBufferAttribute(lk, 1));
  lampG.instanceCount = moving * 5;
  const lampM = cityShader({
    uniforms: texU,
    vertex: FETCH + `attribute float aIdx; attribute float aKind; varying vec2 vUv; varying vec3 vCol;
      void main(){
        vec4 d = carData(aIdx);
        float colorI = mod(floor(d.w), 8.0), brake = fract(d.w) * 2.0;
        vec3 lp; vec3 c; float size; float k = aKind;
        vec2 fwd = vec2(sin(d.z), cos(d.z));
        vec2 toCam = normalize(cameraPosition.xz - d.xy);
        float facing = dot(fwd, toCam);
        if (k < 1.5) { lp = vec3(k < 0.5 ? -0.68 : 0.68, 0.72, 2.32); c = vec3(1.0, 0.93, 0.82) * 45.0 * (0.04 + smoothstep(-0.3, 0.85, facing)); size = 0.2; }
        else if (k < 3.5) { lp = vec3(k < 2.5 ? -0.74 : 0.74, 0.88, -2.33); c = vec3(1.0, 0.025, 0.01) * (7.0 + 22.0 * brake) * (0.12 + smoothstep(-0.3, 0.85, -facing)); size = 0.18; }
        else { lp = vec3(0.0, 1.66, -0.1); c = colorI < 0.5 ? vec3(1.0, 0.82, 0.45) * 5.0 : vec3(0.0); size = 0.16; }
        vec3 wp = carToWorld(d, lp);
        vec4 mv = viewMatrix * vec4(wp, 1.0);
        float dist = max(-mv.z, 0.01);
        float s = max(size, dist * uPixelAngle * 2.0);
        float e = size * size / (s * s);
        mv.xy += position.xy * s * 5.0;
        vUv = position.xy * 5.0;
        float cm; float f = fogAmount(wp, cm);
        vCol = c * e * (1.0 - f);
        gl_Position = projectionMatrix * mv;
        if (d.x > 1e6) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragment: `varying vec2 vUv; varying vec3 vCol;
      void main(){
        #include <logdepthbuf_fragment>
        float r = length(vUv);
        float core = smoothstep(0.5, 0.0, r);
        gl_FragColor = vec4(vCol * (core * core * 1.6 + exp(-r * 1.3) * 0.05), 1.0);
      }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: false,
  });
  const lamps = new THREE.Mesh(lampG, lampM);
  lamps.frustumCulled = false; lamps.renderOrder = 10;

  // Reflections of head and tail lights on the wet road
  const stG = new THREE.InstancedBufferGeometry();
  stG.index = quad.index; stG.setAttribute('position', quad.attributes.position);
  const si = new Float32Array(moving * 2), sk = new Float32Array(moving * 2);
  for (let i = 0; i < moving; i++) { si[i * 2] = si[i * 2 + 1] = i; sk[i * 2] = 0; sk[i * 2 + 1] = 1; }
  stG.setAttribute('aIdx', new THREE.InstancedBufferAttribute(si, 1));
  stG.setAttribute('aKind', new THREE.InstancedBufferAttribute(sk, 1));
  stG.instanceCount = moving * 2;
  const stM = cityShader({
    uniforms: texU,
    vertex: FETCH + `attribute float aIdx; attribute float aKind; varying vec2 vUv; varying vec3 vCol;
      void main(){
        vec4 d = carData(aIdx);
        float brake = fract(d.w) * 2.0;
        vec2 fwd = vec2(sin(d.z), cos(d.z));
        vec3 base = carToWorld(d, vec3(0.0, 0.03, aKind < 0.5 ? 2.4 : -2.4));
        vec2 to = cameraPosition.xz - base.xz; float D = length(to); vec2 dir = to / max(D, 0.001);
        vec2 side = vec2(-dir.y, dir.x);
        float hL = 0.8, hC = max(cameraPosition.y, 1.0);
        float c0 = D * hL / (hC + hL), len = c0 * 1.6 + 2.0;
        vec3 wp = base + vec3(side * position.x * 2.2 + dir * (c0 + position.y * len), 0.0);
        float facing = dot(fwd, dir);
        vec3 c = aKind < 0.5 ? vec3(1.0, 0.9, 0.75) * 9.0 * smoothstep(-0.3, 0.85, facing)
                             : vec3(1.0, 0.03, 0.01) * (2.0 + 6.0 * brake) * smoothstep(-0.3, 0.85, -facing);
        float cosT = hC / sqrt(hC*hC + D*D);
        float F = 0.03 + 0.97 * pow(1.0 - cosT, 5.0);
        float cm; float f = fogAmount(wp, cm);
        vCol = c * F * (1.0 - f);
        vUv = position.xy * 2.0;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        if (d.x > 1e6) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragment: `varying vec2 vUv; varying vec3 vCol;
      void main(){
        #include <logdepthbuf_fragment>
        float a = exp(-vUv.x*vUv.x*4.0) * exp(-vUv.y*vUv.y*2.2);
        gl_FragColor = vec4(vCol * a, 1.0);
      }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: false,
  });
  const streaks = new THREE.Mesh(stG, stM);
  streaks.frustumCulled = false; streaks.renderOrder = 9;

  const group = new THREE.Group();
  group.add(bodies, lamps, streaks);
  scene.add(group);

  function write(c) {
    const L = c.L, k = c.idx * 4;
    data[k] = L.x0 + L.dx * c.s; data[k + 1] = L.z0 + L.dz * c.s;
    data[k + 2] = Math.atan2(L.dx, L.dz);
    data[k + 3] = c.color + Math.min(c.brake, 0.99) * 0.5;
  }
  cars.forEach(write);

  // A rough census of what passes under the balcony, for the audio (tyre hiss on Fifth).
  let nearPass = 0;
  return {
    group, count: total, moving,
    update(dt, t) {
      dt = Math.min(dt, 0.1);
      nearPass = 0;
      for (const L of lanes) {
        const cs = L.cars;
        for (let i = 0; i < cs.length; i++) {
          const c = cs[i];
          let limit = i === 0 ? 1e9 : cs[i - 1].s - 7.6;
          while (c.si < L.stops.length && L.stops[c.si].s < c.s - 0.5) c.si++;
          const st = L.stops[c.si];
          if (st && st.s - c.s < 55 && !greenAt(st.axis, st.off, t)) {
            // run a just-turned amber if too close to stop
            if (!(st.s - c.s < 6 && c.v > 6)) limit = Math.min(limit, st.s);
          }
          const vt = Math.max(0, Math.min(c.vmax, (limit - c.s) * 0.85));
          const dv = Math.max(-7 * dt, Math.min(2.6 * dt, vt - c.v));
          c.v = Math.max(0, c.v + dv);
          c.brake = dv < -0.4 * dt || c.v < 0.3 ? Math.min(1, c.brake + dt * 6) : Math.max(0, c.brake - dt * 4);
          c.s += c.v * dt;
          write(c);
          if (L.dx === 0 && Math.abs(L.x0 - FIFTH_X) < 12) {
            const z = L.z0 + L.dz * c.s;
            if (Math.abs(z - 10) < 40) nearPass += c.v / 12 * (1 - Math.abs(z - 10) / 40);
          }
        }
        // recycle the lead car to the back of the queue
        if (cs.length && cs[0].s > L.len) {
          const c = cs.shift();
          const back = cs.length ? cs[cs.length - 1].s : L.len;
          c.s = Math.min(-5, back - 8 - Math.random() * 2 / L.density);
          c.si = 0; c.v = c.vmax * 0.8;
          cs.push(c);
        }
      }
      tex.needsUpdate = true;
    },
    get nearPass() { return nearPass; },
  };
}

function mergeBoxes(geoms) {
  const pos = [], nor = [], idx = [];
  let off = 0;
  for (const g of geoms) {
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
    for (const i of g.index.array) idx.push(i + off);
    off += p.length / 3;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
