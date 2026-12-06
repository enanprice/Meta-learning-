// Rain: streaks around the viewer and out over the city, drips off the balcony slab above,
// splashes on the rail and floor, water running down the glass, puddles with ripples.
import * as THREE from 'three';
import { U, cityShader, FLOOR_Y } from './common.js';

// The tower (x -26..0, z 0..26) plus its stacked balconies keep the rain off everything
// except a band at the outer edge. Rain particles inside that footprint are hidden.
export const BALC = { x0: -26.5, x1: 2.2, z0: -2.2, z1: 28.2, wet: 0.45 };

// ---------------------------------------------------------------------------
// Rain on glass. Patches MeshPhysicalMaterial: procedural drops perturb the normal, and the
// transmission thickness swells inside each drop so it refracts like a tiny lens.
const RAIN_GLSL = /* glsl */`
uniform float uTime; uniform float uRain;
float rgH11(float p){ p = fract(p*.1031); p *= p+33.33; p *= p+p; return fract(p); }
float rgH12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float rgCap(float d, float r){ float x = clamp(1.0 - d*d/(r*r), 0.0, 1.0); return sqrt(x) * r; }
float rainH(vec2 uv, float t, out float trail){
  float h = 0.0; trail = 0.0;
  // sliding drops: columns 6.5 cm wide, stick-slip motion, a wet trail with beads behind
  vec2 cs = vec2(0.065, 0.30);
  vec2 g = uv / cs;
  float col = floor(g.x);
  float ch = rgH11(col * 1.37 + 0.13);
  g.y += t * (0.04 + 0.07 * ch) / cs.y;
  vec2 id = floor(g); vec2 st = fract(g);
  float n = rgH12(id + 0.71), n2 = rgH12(id + 3.3), n3 = rgH12(id + 9.1);
  float live = step(n3, 0.55 * uRain);
  float lt = t * (0.5 + n) + n * 6.283;
  float py = 0.5 + 0.32 * sin(lt + sin(lt) * 0.8);
  float px = 0.5 + (n2 - 0.5) * 0.55 + sin(st.y * 11.0 + n * 20.0) * 0.04;
  vec2 dm = (st - vec2(px, py)) * cs;
  float r = 0.004 + 0.0035 * n2;
  vec2 dd = dm; dd.y *= dm.y < 0.0 ? 0.72 : 1.15;
  h = max(h, rgCap(length(dd), r) * live);
  float above = st.y - py;
  float tm = smoothstep(r * 0.9, r * 0.25, abs(dm.x)) * step(0.0, above) * smoothstep(0.75, 0.0, above) * live;
  trail = tm;
  float bead = floor(st.y * cs.y / 0.009);
  float bf = fract(st.y * cs.y / 0.009) - 0.5;
  float br = 0.0013 * rgH12(vec2(bead, col)) * tm;
  h = max(h, rgCap(length(vec2(dm.x * 1.3, bf * 0.009)), br) * step(0.45, rgH12(vec2(bead, col + 1.0))));
  // static beads (two scales), wiped by passing trails, slowly forming and evaporating
  float wipe = 1.0 - tm;
  for (int k = 0; k < 2; k++) {
    float cell = k == 0 ? 0.014 : 0.0085;
    vec2 sg = uv / cell + float(k) * 17.3;
    vec2 sid = floor(sg); vec2 sf = fract(sg) - 0.5;
    float a = rgH12(sid), b = rgH12(sid + 7.1), c = rgH12(sid + 3.3);
    vec2 p = (vec2(a, b) - 0.5) * 0.6;
    float life = fract(t * 0.035 * (0.5 + c) + a * 3.0);
    float fade = smoothstep(0.0, 0.03, life) * smoothstep(1.0, 0.55, life);
    float rr = cell * (0.09 + 0.32 * c * c) * fade;
    h = max(h, rgCap(length(sf - p) * cell, rr) * wipe * step(0.3 + 0.4 * (1.0 - uRain), b));
  }
  return h;
}`;

const FLAT = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
FLAT.needsUpdate = true;

export function rainGlassMaterial(opts = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xf4f8f6, metalness: 0, roughness: 0.035, transmission: 1, thickness: 0.01, ior: 1.5,
    normalMap: FLAT, normalScale: new THREE.Vector2(1, 1), specularIntensity: 1, envMapIntensity: 1.0,
    side: THREE.DoubleSide, ...opts,
  });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = U.uTime; sh.uniforms.uRain = U.uRain;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + RAIN_GLSL)
      .replace('#include <normal_fragment_maps>', `
        float rainMask = 0.0;
        #ifdef USE_NORMALMAP_TANGENTSPACE
        {
          vec2 ruv = vNormalMapUv; float e = 0.0006; float tr;
          float h0 = rainH(ruv, uTime, tr);
          float hx = rainH(ruv + vec2(e, 0.0), uTime, tr);
          float hy = rainH(ruv + vec2(0.0, e), uTime, tr);
          vec3 mapN = normalize(vec3(-(hx - h0) / e * 0.9, -(hy - h0) / e * 0.9, 1.0));
          rainMask = smoothstep(0.0, 0.0008, h0);
          normal = normalize(tbn * mapN);
        }
        #endif`)
      .replace('material.thickness = thickness;', 'material.thickness = thickness + rainMask * 0.5;');
  };
  m.customProgramCacheKey = () => 'rain-glass';
  return m;
}

// Plane geometry whose UVs are in metres (so drops have a real size on any pane).
export function glassPane(w, h) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
  return g;
}

// ---------------------------------------------------------------------------
// Wet concrete: dry near the wall, soaked toward the edge, puddles with rain rings.
const RIPPLE_GLSL = /* glsl */`
uniform float uTime; uniform float uRain; uniform vec4 uWetBox; uniform float uWetBand;
varying vec3 vWPos;
float wfH12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 wfH22(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3 += dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float wfN(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(wfH12(i),wfH12(i+vec2(1,0)),u.x), mix(wfH12(i+vec2(0,1)),wfH12(i+vec2(1,1)),u.x),u.y); }
vec2 ripples(vec2 p, float t){
  vec2 acc = vec2(0.0);
  for (int k = 0; k < 2; k++) {
    vec2 g = p * (k == 0 ? 6.0 : 9.0) + float(k) * 3.7;
    vec2 id = floor(g);
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
      vec2 c = id + vec2(i, j);
      vec2 o = wfH22(c);
      float ph = fract(t * (0.9 + wfH12(c + 2.0)) + wfH12(c + 5.0));
      vec2 d = g - (c + o);
      float r = length(d), ring = ph * 0.9;
      float w = sin((r - ring) * 28.0) * smoothstep(0.14, 0.0, abs(r - ring)) * (1.0 - ph) * (1.0 - ph);
      acc += d / max(r, 1e-3) * w;
    }
  }
  return acc;
}
float wetness(vec3 wp){
  // distance in from the open (outer) edge of the balcony
  float dx = uWetBox.y - wp.x, dzN = wp.z - uWetBox.z, dzS = uWetBox.w - wp.z;
  float edge = min(dx, min(dzN, dzS));
  float w = smoothstep(uWetBand + 0.35, uWetBand * 0.4, edge);
  float puddle = smoothstep(0.55, 0.7, wfN(wp.xz * 1.7) * 0.7 + wfN(wp.xz * 5.0) * 0.3 + w * 0.25);
  return clamp(max(w, puddle * w * 1.4), 0.0, 1.0) * uRain;
}`;

export function makeWetFloor(material, box, band = BALC.wet) {
  const wetU = { value: new THREE.Vector4(...box) }, bandU = { value: band };
  material.onBeforeCompile = sh => {
    sh.uniforms.uTime = U.uTime; sh.uniforms.uRain = U.uRain; sh.uniforms.uWetBox = wetU; sh.uniforms.uWetBand = bandU;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + RIPPLE_GLSL)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float wetK = wetness(vWPos);
        roughnessFactor = mix(roughnessFactor, 0.06, wetK);
        diffuseColor.rgb *= mix(1.0, 0.45, wetK);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec2 rp = ripples(vWPos.xz, uTime) * 0.3 * uRain;
          vec3 wn = normalize(vec3(rp.x, 1.0, rp.y));
          vec3 vn = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
          normal = normalize(mix(normal, vn, wetK));
        }`);
  };
  material.customProgramCacheKey = () => 'wet-floor';
  return material;
}

// ---------------------------------------------------------------------------
// Falling rain. Two layers: dense near streaks around the viewer, sparse long streaks far out.
function rainLayer(count, box, len, width, bright) {
  const g = new THREE.InstancedBufferGeometry();
  const q = new THREE.PlaneGeometry(1, 1); q.translate(0, -0.5, 0);
  g.index = q.index; g.setAttribute('position', q.attributes.position);
  const a = new Float32Array(count * 4);
  for (let i = 0; i < count * 4; i++) a[i] = Math.random();
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = count;
  const m = cityShader({
    uniforms: {
      uBox: { value: new THREE.Vector3(...box) }, uLen: { value: len }, uWidth: { value: width }, uBright: { value: bright },
      uBalc: { value: new THREE.Vector4(BALC.x0, BALC.x1, BALC.z0, BALC.z1) }, uBand: { value: BALC.wet },
      uLamps: { value: [new THREE.Vector4(0, -1000, 0, 0), new THREE.Vector4(0, -1000, 0, 0), new THREE.Vector4(0, -1000, 0, 0)] },
      uDensity: { value: 1 },
    },
    vertex: `attribute vec4 aSeed; uniform vec3 uBox; uniform float uLen; uniform float uWidth; uniform float uBright;
      uniform vec4 uBalc; uniform float uBand; uniform vec4 uLamps[3]; uniform float uDensity;
      varying vec2 vUv; varying vec3 vCol;
      void main(){
        float speed = 8.0 + aSeed.w * 2.5;
        vec3 vel = vec3(uWind.x * (1.0 + uGust), -speed, uWind.y * (1.0 + uGust));
        vec3 base = cameraPosition - uBox * 0.5;
        vec3 p = mod(aSeed.xyz * uBox + vel * uTime - base, uBox) + base;
        float hide = step(uDensity * (0.55 + 0.45 * uRain), aSeed.w);
        // sheltered by the tower and the balcony slabs above
        if (p.y < 186.0 && p.x > uBalc.x && p.x < uBalc.y - uBand && p.z > uBalc.z + uBand && p.z < uBalc.w - uBand) hide = 1.0;
        if (p.y < 186.0 && p.x > uBalc.x && p.x < 0.0 && p.z > 0.0 && p.z < 26.0) hide = 1.0;
        vec3 axis = normalize(vel);
        vec3 toCam = normalize(cameraPosition - p);
        vec3 side = normalize(cross(axis, toCam));
        float dist = length(cameraPosition - p);
        float pw = dist * uPixelAngle;
        float w = max(uWidth, pw * 0.9);
        float e = uWidth / w;
        vec3 wp = p + side * position.x * w + axis * (position.y + 0.5) * uLen * (speed / 9.0);
        // light: city glow, warm spill from the windows, and any lamps the drops fall through
        vec3 c = uCloudColor * 2.2 + uFogColor * 1.2;
        for (int i = 0; i < 3; i++) { vec3 d = p - uLamps[i].xyz; c += vec3(1.0, 0.72, 0.45) * uLamps[i].w / (1.0 + dot(d, d) * 2.0); }
        float nearWall = smoothstep(4.0, 0.0, min(abs(p.x), abs(p.z))) * step(p.x, 6.0) * step(-6.0, p.z) * step(abs(p.y - ${FLOOR_Y + 1.5}), 2.0);
        c += vec3(1.0, 0.7, 0.45) * 0.18 * nearWall;
        c += vec3(0.8, 0.85, 1.0) * uFlash * 2.5;
        vCol = c * uBright * e * (1.0 - hide) * smoothstep(0.3, 1.2, dist);
        vUv = vec2(position.x * 2.0, position.y + 0.5);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        if (hide > 0.5) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragment: `varying vec2 vUv; varying vec3 vCol;
      void main(){
        #include <logdepthbuf_fragment>
        float a = (1.0 - abs(vUv.x)) * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.6, vUv.y);
        gl_FragColor = vec4(vCol * a, 1.0);
      }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: false,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 12;
  return mesh;
}

// ---------------------------------------------------------------------------
// Drips from the slab edge above, landing on the handrail or the slab lip, with splashes.
export function buildDrips(points) {
  // points: [{x, z, yTop, yHit}], each with its own rhythm
  const N = points.length;
  const g = new THREE.InstancedBufferGeometry();
  const q = new THREE.PlaneGeometry(1, 1);
  g.index = q.index; g.setAttribute('position', q.attributes.position);
  const a = new Float32Array(N * 2 * 4), b = new Float32Array(N * 2 * 4);
  points.forEach((p, i) => {
    for (let k = 0; k < 2; k++) {
      a.set([p.x, p.z, p.yTop, p.yHit], (i * 2 + k) * 4);
      b.set([p.period, p.phase, k, 0], (i * 2 + k) * 4);
    }
  });
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4));
  g.setAttribute('aT', new THREE.InstancedBufferAttribute(b, 4));
  g.instanceCount = N * 2;
  const m = cityShader({
    uniforms: { uLamp: { value: new THREE.Vector4(0, -1000, 0, 0) } },
    vertex: `attribute vec4 aP; attribute vec4 aT; uniform vec4 uLamp; varying vec2 vUv; varying vec3 vCol; varying float vKind;
      void main(){
        float period = aT.x, life = fract(uTime / period + aT.y);
        float hangT = 0.5;
        float fallH = aP.z - aP.w;
        float tf = (life - hangT) * period;
        float tHit = sqrt(2.0 * fallH / 9.81);
        vec3 p; float sx = 0.006, sy = 0.006; float vis = 1.0;
        vKind = aT.z;
        if (aT.z < 0.5) {
          if (life < hangT) { p = vec3(aP.x, aP.z - 0.004 - 0.004 * life / hangT, aP.y); sx = sy = 0.003 + 0.004 * life / hangT; }
          else { float y = aP.z - 0.5 * 9.81 * tf * tf; vis = step(tf, tHit); float v = 9.81 * tf; p = vec3(aP.x, y, aP.y); sx = 0.004; sy = 0.006 + v * 0.012; }
        } else {
          float ts = tf - tHit; vis = step(0.0, ts) * step(ts, 0.12);
          p = vec3(aP.x, aP.w + 0.01 + ts * 0.25, aP.y); sx = sy = 0.01 + ts * 0.5;
        }
        vec3 toCam = normalize(cameraPosition - p);
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
        float dist = length(cameraPosition - p);
        float pw = dist * uPixelAngle;
        float w = max(sx, pw), h = max(sy, pw);
        float e = (sx * sy) / (w * h);
        vec3 wp = p + side * position.x * w * 2.0 + vec3(0.0, 1.0, 0.0) * position.y * h * 2.0;
        vec3 d = p - uLamp.xyz;
        vec3 c = (uCloudColor * 3.0 + vec3(1.0, 0.72, 0.45) * (0.25 + uLamp.w / (1.0 + dot(d, d) * 2.0)));
        vCol = c * vis * e * (aT.z > 0.5 ? 1.6 : 2.4);
        vUv = position.xy * 2.0;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        if (vis < 0.5) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragment: `varying vec2 vUv; varying vec3 vCol; varying float vKind;
      void main(){
        #include <logdepthbuf_fragment>
        float r = length(vUv);
        float a = vKind < 0.5 ? smoothstep(1.0, 0.2, r) : smoothstep(0.15, 0.0, abs(r - 0.7)) * step(0.0, vUv.y + 0.2);
        gl_FragColor = vec4(vCol * a, 1.0);
      }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: false,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 13;
  // Impact times, for the audio: a drip lands when t/period + phase passes hang + fall time.
  const events = points.map(p => ({ ...p, hitFrac: 0.5 + Math.sqrt(2 * (p.yTop - p.yHit) / 9.81) / p.period, last: null }));
  return {
    mesh, uniforms: m.uniforms,
    impacts(t) {
      const out = [];
      for (const e of events) {
        const k = Math.floor(t / e.period + e.phase - e.hitFrac);
        if (e.last === null) e.last = k;
        else if (k !== e.last) { e.last = k; out.push(e); }
      }
      return out;
    },
  };
}

// Splashes across the exposed strip of the balcony and along the handrail.
export function buildSplashes(zones, count = 700) {
  // zones: array of [x0, x1, z0, z1, y]
  const g = new THREE.InstancedBufferGeometry();
  const q = new THREE.PlaneGeometry(1, 1);
  g.index = q.index; g.setAttribute('position', q.attributes.position);
  const a = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) a.set([Math.random(), Math.random(), (Math.random() * zones.length) | 0, Math.random()], i * 4);
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = count;
  const zv = zones.map(z => new THREE.Vector4(z[0], z[1], z[2], z[3]));
  const zy = zones.map(z => z[4]);
  while (zv.length < 8) { zv.push(new THREE.Vector4(0, 0, 0, 0)); zy.push(-1000); }
  const m = cityShader({
    uniforms: { uZ: { value: zv }, uZy: { value: zy }, uLamp: { value: new THREE.Vector4(0, -1000, 0, 0) } },
    vertex: `attribute vec4 aS; uniform vec4 uZ[8]; uniform float uZy[8]; uniform vec4 uLamp; varying vec2 vUv; varying vec3 vCol;
      void main(){
        float period = 0.35 + aS.w * 0.5;
        float cyc = uTime / period + aS.w * 7.0;
        float k = floor(cyc), life = fract(cyc);
        int zi = int(aS.z);
        vec4 z = uZ[zi];
        vec2 r = vec2(hash12(vec2(k, aS.x * 91.0)), hash12(vec2(aS.y * 37.0, k)));
        vec3 p = vec3(mix(z.x, z.y, r.x), uZy[zi] + 0.004, mix(z.z, z.w, r.y));
        float vis = step(life, 0.22) * step(hash12(vec2(k, aS.w * 13.0)), 0.55 + 0.45 * uRain);
        float s = 0.006 + life * 0.09;
        vec3 toCam = normalize(cameraPosition - p);
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
        float dist = length(cameraPosition - p);
        float w = max(s, dist * uPixelAngle);
        float e = s / w;
        vec3 wp = p + side * position.x * w * 2.0 + vec3(0.0, 1.0, 0.0) * (position.y + 0.5) * w * 1.2;
        vec3 d = p - uLamp.xyz;
        vCol = (uCloudColor * 3.0 + vec3(1.0, 0.72, 0.45) * (0.2 + uLamp.w / (1.0 + dot(d, d) * 2.0))) * vis * e * (1.0 - life * 4.0) * 1.4;
        vUv = vec2(position.x * 2.0, position.y + 0.5);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        if (vis < 0.5) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragment: `varying vec2 vUv; varying vec3 vCol;
      void main(){
        #include <logdepthbuf_fragment>
        float crown = smoothstep(0.25, 0.0, abs(abs(vUv.x) - 0.6 + vUv.y * 0.3)) * smoothstep(1.0, 0.2, vUv.y);
        float spray = step(0.85, hash12(floor(vUv * 9.0) + uTime)) * smoothstep(1.0, 0.0, length(vUv));
        gl_FragColor = vec4(vCol * (crown + spray * 0.6), 1.0);
      }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: false,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 13;
  return { mesh, uniforms: m.uniforms };
}

export function buildRain(scene) {
  const near = rainLayer(14000, [26, 22, 26], 0.16, 0.0012, 0.9);
  const far = rainLayer(16000, [260, 160, 260], 1.2, 0.012, 0.22);
  scene.add(near, far);
  return { near, far, setLamps(l) { near.material.uniforms.uLamps.value = l; } };
}
