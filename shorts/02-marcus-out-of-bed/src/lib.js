// Shared helpers: maths, asset loading, materials, particles, light shafts, flames.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const inv = (a, b, x) => clamp((x - a) / (b - a));
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const ease = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
export const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export function vnoise(x, s = 0) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i + s * 57.3), hash(i + 1 + s * 57.3), u) * 2 - 1; }
export const fbm = (x, s = 0, o = 4) => { let v = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { v += a * vnoise(x * f, s + i * 13); a *= .5; f *= 2.03; } return v; };
export function noise2(x, y, s = 0) { // smooth 2D value noise in [-1,1]
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const h = (a, b) => hash(a * 157.31 + b * 311.7 + s * 71.1);
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v) * 2 - 1;
}
export const fbm2 = (x, y, s = 0, o = 5) => { let v = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { v += a * noise2(x * f, y * f, s + i * 7); a *= .5; f *= 2.01; } return v; };
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- assets ----------
const texLoader = new THREE.TextureLoader(), gltf = new GLTFLoader(), rgbe = new RGBELoader();
export async function texAsync(path, { srgb = false, repeat = [1, 1] } = {}) {
  const t = await texLoader.loadAsync(path); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Poly Haven PBR set -> MeshStandardMaterial
export async function pbr(name, o = {}) {
  const r = o.repeat || [1, 1];
  const [map, normalMap, roughnessMap] = await Promise.all([texAsync(`assets/tex/${name}_diff.jpg`, { srgb: true, repeat: r }), texAsync(`assets/tex/${name}_nor.jpg`, { repeat: r }), texAsync(`assets/tex/${name}_rough.jpg`, { repeat: r })]);
  const m = new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, roughness: o.roughness ?? 1, metalness: 0, color: o.color ?? 0xffffff, side: o.side ?? THREE.FrontSide });
  m.normalScale.set(o.normal ?? 1, o.normal ?? 1);
  return m;
}
export const model = path => gltf.loadAsync(path).then(g => g.scene);
export const hdr = path => rgbe.loadAsync(path).then(t => { t.mapping = THREE.EquirectangularReflectionMapping; return t; });

// Normalise a loaded model: centre on x/z, sit its base on y=0, scale to a given height.
export function normalise(obj, height) {
  const b = new THREE.Box3().setFromObject(obj), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  const k = height / s.y; const g = new THREE.Group(); obj.position.set(-c.x, -b.min.y, -c.z); g.add(obj); g.scale.setScalar(k);
  obj.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}

// soft radial sprite texture
export function softTex(size = 128, inner = .0) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, size * inner, size / 2, size / 2, size / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, size, size); const t = new THREE.CanvasTexture(c); return t;
}
const SOFT = softTex();

// ---------- GPU snow: positions are a pure function of time ----------
export function snow(n, { size = 0.05, color = 0xe8eef8, opacity = .85, vel = [0.4, -0.9, 0.1], box = [30, 16, 30], near = .5 } = {}) {
  const g = new THREE.BufferGeometry(), seed = new Float32Array(n * 4), r = rng(n * 7 + 3);
  for (let i = 0; i < n * 4; i++) seed[i] = r();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(...box) }, uVel: { value: new THREE.Vector3(...vel) }, uSize: { value: size * 900 }, uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity }, uTex: { value: SOFT }, uNear: { value: near } },
    vertexShader: `attribute vec4 seed; uniform float uTime,uSize,uNear; uniform vec3 uCenter,uBox,uVel; varying float vA;
      void main(){ vec3 v = uVel*(0.55+seed.w*0.9);
        vec3 p = seed.xyz*uBox + v*uTime; p.x += sin(uTime*(0.7+seed.w)+seed.y*50.)*0.25; p.z += cos(uTime*(0.6+seed.x)+seed.z*40.)*0.25;
        p = mod(p - (uCenter - uBox*0.5), uBox) + (uCenter - uBox*0.5);
        vec4 mv = modelViewMatrix*vec4(p,1.); gl_PointSize = uSize*(0.45+seed.w*0.9)/max(0.2,-mv.z);
        vA = smoothstep(uNear*0.4,uNear*1.6,-mv.z); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; uniform sampler2D uTex; varying float vA;
      void main(){ float a = texture2D(uTex, gl_PointCoord).r; gl_FragColor = vec4(uColor, a*uOpacity*vA); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 10;
  p.update = (t, center) => { m.uniforms.uTime.value = t; if (center) m.uniforms.uCenter.value.copy(center); };
  return p;
}

// ---------- billboard puffs (smoke, breath, mist) driven by a function of time ----------
export class Puffs {
  constructor(n, { color = 0xffffff, blending = THREE.NormalBlending, opacity = 1 } = {}) {
    this.n = n; this.group = new THREE.Group(); this.items = [];
    for (let i = 0; i < n; i++) {
      const m = new THREE.SpriteMaterial({ map: SOFT, color, transparent: true, depthWrite: false, blending, opacity: 0, fog: true });
      const s = new THREE.Sprite(m); s.visible = false; s.renderOrder = 5; this.group.add(s); this.items.push(s);
    }
    this.baseOpacity = opacity;
  }
  // fn(i) -> {pos:[x,y,z], size, alpha, rot} | null
  update(fn) { this.items.forEach((s, i) => { const r = fn(i); if (!r || r.alpha <= 0.002) { s.visible = false; return; } s.visible = true; s.position.set(...r.pos); s.scale.setScalar(r.size); s.material.opacity = r.alpha * this.baseOpacity; s.material.rotation = r.rot || 0; if (r.color) s.material.color.set(r.color); }); }
}
// breath: exhale every `period` s from a mouth position, drifting along dir
export function breathFn(t, mouth, dir, o = {}) {
  const { period = 3.4, dur = 2.6, n = 24, scale = 1, phase = 0, up = .12 } = o;
  return i => {
    const k = Math.floor(i / 12) - 1, j = i % 12; const t0 = (Math.floor((t + phase) / period) + k) * period - phase; const age = t - t0 - j * .04;
    if (age < 0 || age > dur) return null; const u = age / dur;
    const d = (.05 + .35 * easeOut(u)) * scale;
    return { pos: [mouth.x + dir.x * d + vnoise(age * 2 + j, k) * .03 * scale, mouth.y + dir.y * d + (up * u * u) * scale, mouth.z + dir.z * d + vnoise(age * 1.6 + j, k + 3) * .03 * scale], size: (.05 + .32 * Math.pow(u, .6)) * scale, alpha: .2 * (1 - u) * Math.min(1, age * 5), rot: j };
  };
}

// ---------- flame: animated billboard shader ----------
export function flame(w = .3, h = .5, intensity = 1) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uI: { value: intensity } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; vec4 mv = modelViewMatrix*vec4(0.,0.,0.,1.); vec2 sc = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); mv.xy += position.xy*sc; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime,uI;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){ vec2 p = vUv; float t=uTime;
        float nz = n(vec2(p.x*4., p.y*3.-t*3.))*.6 + n(vec2(p.x*9., p.y*7.-t*6.))*.4;
        float w = (1.-p.y)*.42 + .02; float x = abs(p.x-.5 + (nz-.5)*.25*p.y);
        float shape = smoothstep(w, w*.35, x) * smoothstep(1., .25, p.y + (nz-.5)*.35) * smoothstep(0., .08, p.y);
        vec3 col = mix(vec3(1.,.35,.06), vec3(1.,.82,.5), smoothstep(.2,.9,shape)); col = mix(col, vec3(1.,.97,.85), smoothstep(.75,1.,shape)*(1.-p.y));
        gl_FragColor = vec4(col*shape*uI*1.6, shape*uI); }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), m); mesh.scale.set(w, h, 1); mesh.renderOrder = 8; mesh.frustumCulled = false;
  mesh.update = t => { m.uniforms.uTime.value = t; };
  return mesh;
}

// ---------- volumetric light shaft: additive cone that fades along its length and at its edges ----------
export function lightShaft(len, r0, r1, color = 0xbfd4ff, strength = .25) {
  const geo = new THREE.CylinderGeometry(r0, r1, len, 48, 1, true).translate(0, -len / 2, 0).rotateX(-Math.PI / 2); // points along +z
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uS: { value: strength }, uTime: { value: 0 } },
    vertexShader: `varying vec3 vN, vV; varying float vL; uniform float uTime; void main(){ vL = uv.y; vec4 wp = modelMatrix*vec4(position,1.); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition-wp.xyz); gl_Position = projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `varying vec3 vN, vV; varying float vL; uniform vec3 uColor; uniform float uS;
      void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); float along = pow(vL, 1.4); gl_FragColor = vec4(uColor*edge*along*uS, 1.); }`,
  });
  const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = 9; return mesh;
}

// ---------- parchment texture with Greek text, written progressively ----------
export function parchmentCanvas(w, h, lines, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const base = document.createElement('canvas'); base.width = w; base.height = h; const b = base.getContext('2d');
  b.fillStyle = '#c9b089'; b.fillRect(0, 0, w, h); const r = rng(9);
  for (let i = 0; i < 400; i++) { const x = r() * w, y = r() * h, rr = 20 + r() * 200; const gr = b.createRadialGradient(x, y, 0, x, y, rr); const dark = r() < .5; gr.addColorStop(0, dark ? 'rgba(110,80,40,.10)' : 'rgba(240,220,180,.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); b.fillStyle = gr; b.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  for (let i = 0; i < 4000; i++) { b.fillStyle = `rgba(80,55,25,${r() * .15})`; b.fillRect(r() * w, r() * h, 1 + r() * 2, 1); }
  const eg = b.createLinearGradient(0, 0, w, 0); eg.addColorStop(0, 'rgba(60,35,10,.45)'); eg.addColorStop(.05, 'rgba(0,0,0,0)'); eg.addColorStop(.95, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(60,35,10,.45)'); b.fillStyle = eg; b.fillRect(0, 0, w, h);
  const texr = new THREE.CanvasTexture(c); texr.colorSpace = THREE.SRGBColorSpace; texr.anisotropy = 8;
  const { size = 46, lh = 74, x0 = 70, y0 = 110 } = o;
  let last = -1;
  texr.write = (p) => { // p = characters revealed
    if (Math.abs(p - last) < .5 && last >= 0) return; last = p;
    g.drawImage(base, 0, 0); g.font = `${size}px "GFS Didot"`; g.textBaseline = 'alphabetic'; let left = p;
    lines.forEach((ln, i) => { if (left <= 0) return; const ch = [...ln], show = Math.min(ch.length, left); left -= ch.length; const s = ch.slice(0, Math.floor(show)).join('');
      g.fillStyle = 'rgba(40,22,10,.93)'; g.fillText(s, x0, y0 + i * lh);
      if (show < ch.length) { const wpx = g.measureText(s).width; const gr = g.createLinearGradient(x0 + wpx - 60, 0, x0 + wpx, 0); gr.addColorStop(0, 'rgba(90,40,15,0)'); gr.addColorStop(1, 'rgba(90,40,15,.6)'); g.fillStyle = gr; g.fillText(s, x0, y0 + i * lh); } });
    texr.needsUpdate = true;
  };
  texr.write(1e9);
  return texr;
}
