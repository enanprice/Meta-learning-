// The room and the city. Draws whatever state it is given; it never decides what an agent is doing.
import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c);
const ROOM = { x: 11, z: 7.2, h: 4.2 }, MOON = V(.42, .46, -.78).normalize(), EYE = 290;
const POOL = { x: 8, z0: -6.75, z1: -5.35, y: .34 };
export const SEATS = [-6.3, -2.1, 2.1, 6.3].map(x => [x, -3.3, 0]).concat([-6.3, -2.1, 2.1, 6.3].map(x => [x, 2.6, Math.PI]));

/* ---------- procedural noise, and the maps made from it ---------- */
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, wrap) {
  const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), w = n => ((n % wrap) + wrap) % wrap;
  const p = hash(w(a), w(b)), q = hash(w(a + 1), w(b)), r = hash(w(a), w(b + 1)), z = hash(w(a + 1), w(b + 1));
  return p + (q - p) * s + (r - p) * t + (p - q - r + z) * s * t;
}
const fbm = (x, y, wrap, n = 5) => { let v = 0, a = .5; for (let i = 0; i < n; i++) { v += a * noise(x, y, wrap); x *= 2; y *= 2; wrap *= 2; a *= .5; } return v; };
function surface(paint, bump, repeat, size = 512) {
  const h = new Float32Array(size * size), px = [0, 1, 2].map(() => new Uint8ClampedArray(size * size * 4));
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    const s = paint(x / size, y / size), k = i * 4; h[i] = s[4];
    for (let c = 0; c < 3; c++) px[0][k + c] = s[c] * 255;
    px[1][k] = px[1][k + 2] = 0; px[1][k + 1] = s[3] * 255; px[0][k + 3] = px[1][k + 3] = px[2][k + 3] = 255;
  }
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    const at = (a, b) => h[((b + size) % size) * size + (a + size) % size], dx = (at(x - 1, y) - at(x + 1, y)) * bump, dy = (at(x, y + 1) - at(x, y - 1)) * bump, l = Math.hypot(dx, dy, 1), k = i * 4;
    px[2][k] = (dx / l * .5 + .5) * 255; px[2][k + 1] = (dy / l * .5 + .5) * 255; px[2][k + 2] = (1 / l * .5 + .5) * 255;
  }
  const tex = (d, srgb) => {
    const c = document.createElement("canvas"); c.width = c.height = size; c.getContext("2d").putImageData(new ImageData(d, size), 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  return { map: tex(px[0], true), roughnessMap: tex(px[1]), normalMap: tex(px[2]) };
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), sat = v => Math.min(1, Math.max(0, v));
const marble = (u, v) => {
  const w = fbm(u * 4, v * 4, 4), vein = Math.pow(1 - Math.abs(Math.sin((u * 2 + v * 2 + w * 2.6) * Math.PI)), 14), fine = fbm(u * 24, v * 24, 24, 3), joint = Math.min(u % .5, v % .5) < .003 ? 1 : 0;
  return [...mix(mix([.085, .085, .11], [.15, .14, .17], w), [.55, .47, .4], vein * .55).map(c => c * (joint ? .4 : 1)), sat(.27 + fine * .22 + vein * .2 + joint * .5), .5 + fine * .05 - joint * .4 - vein * .03];
};
const walnut = (u, v) => {
  const n = Math.floor(u * 8), g = fbm(u * 64, v * 4 + n * 3, 64, 4), ring = .5 + .5 * Math.sin((u * 60 + g * 9) * 2), gap = (u * 8) % 1 < .07 ? 1 : 0;
  return [...mix([.16, .085, .05], [.36, .2, .11], g * .7 + ring * .25 + hash(n, 3) * .15).map(c => c * (gap ? .15 : 1)), sat(.42 + g * .35 + gap * .4), g * .25 + (gap ? 0 : .8)];
};
const oak = (u, v) => { const g = fbm(u * 5, v * 70, 5, 4), w = fbm(u * 3 + 9, v * 6, 3); return [...mix([.22, .12, .07], [.42, .25, .145], sat(g * .75 + Math.sin((v * 5 + w * 1.6) * 6.283) * .12 + .1)), sat(.34 + g * .3), g * .4]; };
const cloth = (u, v) => { const s = (Math.sin(u * 402) * Math.sin(v * 402)) * .5 + .5, f = fbm(u * 16, v * 16, 16, 3); return [...[.8, .8, .8].map(c => c * (.72 + s * .2 + f * .15)), .85 + f * .15, s * .6 + f * .3]; };
const plaster = (u, v) => { const f = fbm(u * 12, v * 12, 12); return [...[.62, .58, .62].map(c => c * (.8 + f * .4)), .75 + f * .25, f]; };

/* ---------- shader pieces ---------- */
const GLSL = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*vn(p);p=p*2.03+7.;a*=.5;}return v;}`;
const CAUSTIC = `
float caustic(vec2 uv,float t){vec2 p=mod(uv*6.28318,6.28318)-250.,i=p;float c=1.;
 for(int n=0;n<4;n++){float k=t*(1.-3.5/float(n+1));i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x));c+=1./length(vec2(p.x/(sin(i.x+k)/.005),p.y/(cos(i.y+k)/.005)));}
 c=1.17-pow(c/4.,1.4);return pow(abs(c),8.);}`;
const time = { value: 0 };
function tweak(m, { pars = "", vert = "", frag = "", light = "", uniforms = {} }) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms, { uT: time });
    s.vertexShader = "varying vec3 vWP;varying vec3 vOP;\n" + (uniforms.uM ? "uniform mat4 uM;varying vec4 vM;\n" : "") + s.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
      vWP=(modelMatrix*vec4(transformed,1.)).xyz;vOP=position;${vert}`);
    s.fragmentShader = `uniform float uT;varying vec3 vWP;varying vec3 vOP;\n` + s.fragmentShader
      .replace("#include <lights_physical_pars_fragment>", "#include <lights_physical_pars_fragment>\n" + pars + light)
      .replace("#include <opaque_fragment>", frag + "\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => pars + vert + frag + light; return m;
}
// Subsurface scattering: light wraps past the shadow edge tinted by what's under the surface, and glows through from behind.
const SSS = (tint, wrap, back) => `
#undef RE_Direct
#define RE_Direct RE_Direct_SSS
void RE_Direct_SSS(const in IncidentLight L,const in vec3 P,const in vec3 N,const in vec3 E,const in vec3 K,const in PhysicalMaterial material,inout ReflectedLight o){
 RE_Direct_Physical(L,P,N,E,K,material,o);
 float d=dot(N,L.direction),w=saturate((d+${wrap})/(1.+${wrap}))-saturate(d);
 float b=pow(saturate(dot(E,-normalize(L.direction+N*.45))),3.)*${back};
 o.directDiffuse+=L.color*(w*w*1.4+b)*vec3(${tint})*material.diffuseColor*RECIPROCAL_PI;}`;
const RIM = `{float r=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);outgoingLight+=uRim*r;}`;

/* ---------- the city: real landmark positions, x across town, u uptown, metres from the tower ---------- */
const near = u => (u < 700 ? u : 700 + (u - 700) * .5);
const line = pts => u => { for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) { const [a, b] = [pts[i - 1], pts[i]]; return a[1] + (b[1] - a[1]) * sat((u - a[0]) / (b[0] - a[0])); } return pts.at(-1)[1]; };
const EAST = [[-900, 500], [-500, 950], [0, 1250], [500, 1900], [1285, 2650], [2200, 2350], [4600, 1460], [9500, 1500]], WEST = [[-900, -150], [0, -330], [2000, -800], [4500, -1500], [9500, -1550]];
function city(scene) {
  const g = new THREE.Group(); g.position.y = -EYE; scene.add(g);
  const list = [], add = (x, u, w, d, h, glow = 0, tint = 0, base = 0) => list.push([x, u, w, d, h, glow, tint, base]);
  const e = line(EAST), w = line(WEST), bump = (v, a, b) => Math.exp(-(((v - a) / b) ** 2));
  for (let u = -500; u < 8600; u += u < 700 ? 82 : 164) for (let x = -1600; x < 2700; x += 118) {
    const r = hash(x, u), r2 = hash(u, x + 9);
    if (x < w(u) + 60 || x > e(u) - 70 || (Math.abs(x) < 130 && Math.abs(u) < 130) || (u > 6750 && x > -650 && x < 200) || r < .06) continue;
    const mid = bump(u, 5300, 1050) * bump(x, 50, 900), down = bump(u, 0, 750);
    const h = 14 + r2 * 26 + mid * (85 + r ** 2 * 210) + (r2 > .93 ? 60 * r + 20 : 0) + down * (30 + r ** 2 * 170) + (u > 6700 ? r * 45 : 0), X = x + r * 16, U = u + r2 * 10, tall = h > 70;
    if (!tall) { add(X - 24, U, 40 + r * 8, 40 + r2 * 24, h); add(X + 24, U, 40, 44 + r * 18, h * (.6 + r2 * .6)); continue; }
    const s = 40 + r * 22, d = 36 + r2 * 18, cut = .45 + r2 * .35; add(X, U, s, d, h * cut); add(X, U, s * .74, d * .74, h * (1 - cut), 0, r2 > .6 ? 1 : 0, h * cut); add(X + s * .1, U, s * .28, d * .3, 7, 0, 0, h); if (r > .5) add(X + 44, U, 30, 34, h * .38);
  }
  for (let i = 0; i < 900; i++) { const u = -900 + hash(i, 1) * 8200, x = e(u) + 620 + hash(i, 2) ** 1.6 * 3600, r = hash(i, 3), dt = bump(u, -250, 420) * bump(x, 2350, 500); add(x, u, 50 + r * 40, 40 + r * 30, 9 + r * 18 + dt * r * 200); }
  for (let i = 0; i < 260; i++) { const u = -500 + hash(i, 5) * 6500, r = hash(i, 7); add(w(u) - 1350 - hash(i, 6) * 1500, u, 60, 50, 15 + r * r * 150); }
  const tiers = (x, u, t, glow, tint) => { let b = 0; t.forEach(([s, h], i) => { add(x, u, s, s * .8, h, i > t.length - 3 ? glow : 0, tint, b); b += h; }); };
  tiers(121, 4567, [[125, 90], [88, 170], [62, 60], [40, 45], [16, 25], [5, 53]], 1, 0);            // Empire State
  tiers(700, 5296, [[62, 190], [40, 60], [28, 30], [16, 20], [5, 38]], 1, 1);                      // Chrysler
  tiers(388, 5300, [[72, 200], [58, 100], [42, 80], [10, 47]], .6, 1);                             // One Vanderbilt
  tiers(-180, 5302, [[72, 250], [44, 38], [6, 78]], .8, 1);                                        // Bank of America
  tiers(428, 6414, [[28, 426]], 0, 1); tiers(-172, 6488, [[24, 300], [18, 135]], .3, 1); tiers(-501, 6509, [[44, 472]], 0, 1); // the thin ones by the park
  tiers(-1267, 4496, [[70, 330], [40, 57]], .4, 1);                                                // Hudson Yards
  tiers(401, 146, [[60, 115], [28, 95], [18, 20], [7, 17]], 1, 0); tiers(679, 97, [[42, 265]], .15, 1); // Woolworth, 8 Spruce
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, .5, 0);
  const m = new THREE.InstancedMesh(box, new THREE.ShaderMaterial({ uniforms: { uT: time }, vertexShader: `
    attribute vec4 aS;varying vec3 vP,vN,vW;varying vec4 vS;varying vec3 vD;
    void main(){vS=aS;vD=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vP=position*vD;vN=normal;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: GLSL + `uniform float uT;varying vec3 vP,vN,vW,vD;varying vec4 vS;
    void main(){float dist=length(vW-cameraPosition),up=vW.y+${EYE}.;vec3 c=vec3(.012,.014,.026)*(1.+.5*abs(vN.x));
     if(abs(vN.y)<.5){vec2 q=vec2(abs(vN.x)>.5?vP.z:vP.x,vP.y),fw=fwidth(q);float lod=exp2(max(0.,floor(log2(max(fw.x,fw.y)*.55))));
      vec2 s=q/(vec2(3.4,3.7)*lod),id=floor(s),f=fract(s);float r=h21(id+vS.x*91.+abs(vN.x)*17.),fl=h21(vec2(id.y,vS.x*53.));
      float lit=step(.62-.22*step(.8,fl)-.1*vS.z,r),pane=lod>1.5?.42:step(.16,f.x)*step(f.x,.84)*step(.24,f.y)*step(f.y,.82);
      vec3 warm=mix(vec3(1.,.62,.3),vec3(.75,.87,1.),step(.66-.2*vS.z,h21(vec2(fl,vS.x))));
      float tw=.85+.15*sin(uT*.5+r*90.);c+=warm*lit*pane*tw*(.3+1.9*r*r)*(lod>1.5?.75:1.);
      c+=vec3(.5,.24,.09)*exp(-up/28.)*.5;
      c+=vS.y*mix(vec3(1.,.86,.66),vec3(.8,.9,1.),vS.z)*.55*(.4+.6*vP.y/vD.y);}
     else c+=vec3(.01,.01,.016)+vS.y*.1;
     float hz=1.-exp(-dist/6000.);c=mix(c,vec3(.036,.028,.052),hz);gl_FragColor=vec4(c,1.);}` }), list.length);
  const s = new Float32Array(list.length * 4), M = new THREE.Matrix4();
  list.forEach(([x, u, bw, bd, h, glow, tint, base], i) => { m.setMatrixAt(i, M.compose(V(x, base, -near(u)), new THREE.Quaternion(), V(bw, h, bd))); s.set([hash(i, 11), glow, tint, 0], i * 4); });
  box.setAttribute("aS", new THREE.InstancedBufferAttribute(s, 4)); m.frustumCulled = false; g.add(m);

  // land, with street light, traffic and a glow between blocks
  const land = new THREE.ShaderMaterial({ uniforms: { uT: time }, vertexShader: `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: GLSL + `uniform float uT;varying vec3 vW;void main(){float d=length(vW-cameraPosition),ax=abs(fract(vW.x/236.+.25)-.5)*236.,sz=abs(fract(vW.z/82.)-.5)*82.;
     float a=smoothstep(16.,5.,ax),st=smoothstep(12.,3.,sz),px=fwidth(vW.z);vec3 c=vec3(.016,.015,.022)+vec3(1.,.5,.18)*(a*.42+st*.16);
     float side=sign(fract(vW.x/236.+.25)-.5),lane=smoothstep(3.,0.,abs(ax-7.)),k=fract(vW.z/34.+side*uT*.35+h21(vec2(floor(vW.x/118.),1.)));
     c+=lane*mix(vec3(1.,.12,.06),vec3(1.,.93,.8),step(0.,side))*mix(smoothstep(.14,.0,abs(k-.5))*2.6,.35,smoothstep(8.,30.,px));
     c*=.75+.5*vn(vW.xz*.01);c=mix(c,vec3(.036,.028,.052),1.-exp(-d/6000.));gl_FragColor=vec4(c,1.);}` });
  const shape = p => { const q = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(p.map(([x, u]) => new THREE.Vector2(x, near(u))))).rotateX(-Math.PI / 2), land); g.add(q); };
  const E = EAST.map(([u, x]) => [x, u]), W = WEST.map(([u, x]) => [x, u]).reverse();
  shape([...E, ...W]); shape([...E.map(([x, u]) => [x + 560, u]), [9000, 9500], [9000, -900]]); shape([[-6500, -900], [-6500, 9500], ...W.map(([x, u]) => [x - 1280, u])]);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(26000, 26000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uT: time }, vertexShader: land.vertexShader,
    fragmentShader: GLSL + `uniform float uT;varying vec3 vW;void main(){vec3 v=vW-cameraPosition;float d=length(v);vec2 r=normalize(v.xz),q=vec2(dot(vW.xz,vec2(-r.y,r.x))*.02,dot(vW.xz,r)*.0022);
     float s=pow(vn(q+vec2(0.,uT*.03)),3.)*vn(vW.xz*.05+uT*.3);vec3 c=vec3(.006,.009,.02)+vec3(1.,.6,.32)*s*.42;gl_FragColor=vec4(mix(c,vec3(.036,.028,.052),1.-exp(-d/6000.)),1.);}` }));
  water.position.y = -4; g.add(water);

  // bridges: stone towers, a lit deck and bulbs strung along the cables
  const dots = [], tint = [], bulb = (p, c) => { dots.push(p.x, p.y, p.z); tint.push(...c); };
  const stone = new THREE.MeshBasicMaterial({ color: C("#4a3826").multiplyScalar(.7) }), deckM = new THREE.MeshBasicMaterial({ color: C("#6b3d16").multiplyScalar(.5) });
  const bridge = (a, b, h, col) => {
    const dir = b.clone().sub(a), side = V(-dir.z, 0, dir.x).normalize(), ang = Math.atan2(-dir.z, dir.x), put = (x, y, z, sx, sy, sz, m) => { const q = new THREE.Mesh(box, m); q.position.set(x, y, z); q.scale.set(sx, sy, sz); q.rotation.y = ang; g.add(q); };
    const A = a.clone().addScaledVector(dir, -.75), D = dir.clone().multiplyScalar(2.5), mid = A.clone().addScaledVector(D, .5); put(mid.x, 41, mid.z, D.length(), 5, 26, deckM);
    for (const t of [a, b]) { for (const o of [-11, 0, 11]) put(t.x + side.x * o, 0, t.z + side.z * o, 12, h, 5, stone); put(t.x, h - 12, t.z, 14, 12, 30, stone); bulb(V(t.x, h + 5, t.z), [2, .1, .1]); }
    for (const o of [-13, 13]) for (let i = 0; i <= 120; i++) { const s = -.75 + i / 48, y = s < 0 ? h - (h - 46) * -s / .75 : s > 1 ? h - (h - 46) * (s - 1) / .75 : 50 + (h - 50) * (2 * s - 1) ** 2, p = a.clone().addScaledVector(dir, s).addScaledVector(side, o); bulb(V(p.x, y, p.z), col); if (i % 2) bulb(V(p.x, 48, p.z), [1.3, .7, .3]); }
  };
  bridge(V(1333, 0, -66), V(1815, 0, 74), 84, [1.1, 1.05, .95]); bridge(V(1720, 0, -470), V(2150, 0, -260), 102, [.7, .85, 1.3]);
  list.forEach(([x, u, , , h, , , b], i) => { if (h + b > 210 && hash(i, 4) > .3) bulb(V(x, h + b + 4, -near(u)), [2.4, .12, .08]); });
  const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.Float32BufferAttribute(dots, 3)); pg.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3));
  const pts = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: { uT: time, uP: { value: 1 } }, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uT,uP;varying vec3 vC;void main(){vC=color*(color.g<.2?.35+.65*step(.5,fract(uT*.5+position.x*.01)):1.);vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=uP*clamp(5200./-p.z,1.6,5.);gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vC*smoothstep(.5,.05,d),1.);}` })); pts.frustumCulled = false; g.add(pts);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(12500, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uT: time, uL: { value: MOON } }, vertexShader: `varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: GLSL + `uniform float uT;uniform vec3 uL;varying vec3 vD;void main(){vec3 d=normalize(vD);float y=max(d.y,0.);vec3 c=mix(vec3(.062,.042,.07),vec3(.006,.009,.028),pow(smoothstep(0.,.5,y),.55));
     vec2 q=d.xz/(d.y+.16);float cl=smoothstep(.48,.85,fb(q*1.5+uT*.004));c+=cl*vec3(.075,.055,.075)*smoothstep(.0,.15,y)*(1.-y);
     vec2 g=floor(d.xz/(d.y+.4)*170.);c+=step(.9975,h21(g))*h21(g+3.)*.5*smoothstep(.12,.4,y)*(1.-cl);
     float m=dot(d,uL);c+=vec3(1.7,1.62,1.45)*smoothstep(.99972,.99980,m)*(.75+.35*vn(d.xy*160.))+vec3(.32,.33,.42)*pow(max(m,0.),420.)*.5;gl_FragColor=vec4(c,1.);}` }));
  g.add(sky); sky.position.y = EYE; return pts;
}

export function start({ canvas, holder, team, state, onPick, tag, calm }) {
  const phone = matchMedia("(pointer:coarse)").matches;
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12; R.shadowMap.enabled = true; R.shadowMap.type = THREE.VSMShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, .1, 13500); cam.rotation.order = "YXZ";
  const bulbs = city(scene), room = new THREE.Group(); scene.add(room);
  const mesh = (geo, mat, x = 0, y = 0, z = 0, p = room, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; p.add(m); return m; };
  const std = o => new THREE.MeshStandardMaterial(o), glow = (c, k) => new THREE.MeshBasicMaterial({ color: C(c).multiplyScalar(k) }), block = (w, h, d, r = .02) => new RoundedBoxGeometry(w, h, d, 2, r);

  /* light */
  scene.add(new THREE.HemisphereLight("#6f7fc4", "#8a5a3c", 1.05));
  const moon = new THREE.DirectionalLight("#9db8ff", 2.6); moon.position.copy(MOON).multiplyScalar(22); moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048); moon.shadow.radius = 5; moon.shadow.blurSamples = 14; moon.shadow.bias = -.0004; moon.shadow.normalBias = .03; Object.assign(moon.shadow.camera, { left: -14, right: 14, top: 10, bottom: -10, near: 1, far: 45 }); scene.add(moon);
  const env = new THREE.Scene(); env.background = C("#0b0d1c"); for (const [x, y, z, w, h, c, k] of [[0, 1, -8, 14, 2, "#ffb070", 1.6], [8, 1, 0, 2, 6, "#7f9bff", 1.2], [0, 6, 0, 6, 1, "#ffd9a8", 5], [-4, 6, 3, 3, 1, "#ffd9a8", 5]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1), glow(c, k)); m.position.set(x, y, z); env.add(m); }
  scene.environment = new THREE.PMREMGenerator(R).fromScene(env, .03).texture; scene.environmentIntensity = .5;

  /* shell */
  const desk = std({ ...surface(oak, 1.3, [1, .5]), roughness: 1 }), wood = surface(walnut, 2.2, [3, 1]), weave = surface(cloth, 1.4, [3, 3], 256), wall = surface(plaster, 1.6, [5, 3], 256), stone = surface(marble, 2.4, [5, 3.3]);
  const mirror = new Reflector(new THREE.PlaneGeometry(ROOM.x * 2, ROOM.z * 2), { textureWidth: 512, textureHeight: 512, multisample: 0, clipBias: .002 });
  const old = mirror.material.uniforms, rt = mirror.getRenderTarget();
  mirror.material = tweak(std({ ...stone, roughness: 1, normalScale: new THREE.Vector2(.5, .5), envMapIntensity: .3 }), {
    uniforms: { uM: old.textureMatrix, uR: old.tDiffuse }, vert: "vM=uM*vec4(position,1.);", pars: "varying vec4 vM;uniform sampler2D uR;float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}",
    frag: `{vec2 q=vM.xy/vM.w+(normal.xy-nonPerturbedNormal.xy)*.05;float b=(.0015+roughnessFactor*.012);vec3 r=vec3(0.);
      for(int i=0;i<8;i++){float a=float(i)*2.4+h21(gl_FragCoord.xy)*6.28;r+=min(texture2D(uR,q+vec2(cos(a),sin(a)*1.8)*b*sqrt(float(i)/8.)).rgb,vec3(4.));}
      float f=.1+.9*pow(1.-saturate(dot(normal,normalize(vViewPosition))),4.);outgoingLight=min(outgoingLight,vec3(.9))+r*.125*f*(1.-roughnessFactor*.6);}` });
  mirror.rotation.x = -Math.PI / 2; mirror.receiveShadow = true; room.add(mirror);
  let mirrored = false; const reflect = mirror.onBeforeRender; mirror.onBeforeRender = function (...a) { if (!mirrored) { mirrored = true; reflect.apply(this, a); } };

  const ceil = mesh(new THREE.PlaneGeometry(ROOM.x * 2, ROOM.z * 2), tweak(std({ ...wall, roughness: 1 }), { pars: CAUSTIC, // light thrown up off the pool
    frag: `{float e=smoothstep(4.6,0.,abs(vWP.z+6.))*smoothstep(10.5,6.,abs(vWP.x));outgoingLight+=vec3(.25,.75,.85)*caustic(vWP.xz*.32,uT*.5)*e*.75;}` }), 0, ROOM.h, 0, room, false); ceil.rotation.x = Math.PI / 2;
  const timber = std({ ...wood, roughness: 1 });
  mesh(new THREE.PlaneGeometry(ROOM.z * 2, ROOM.h), timber, -ROOM.x, ROOM.h / 2, 0, room, false).rotation.y = Math.PI / 2; mesh(new THREE.PlaneGeometry(ROOM.x * 2, ROOM.h), timber, 0, ROOM.h / 2, ROOM.z, room, false).rotation.y = Math.PI;
  const metal = std({ color: "#16171d", metalness: .8, roughness: .6 }), strip = glow("#ffb26b", 2.2);
  for (const z of [-3.4, .4, 4.2]) { mesh(block(ROOM.x * 2 - 2, .05, .16), metal, 0, ROOM.h - .02, z, room, false); mesh(new THREE.BoxGeometry(ROOM.x * 2 - 2.1, .01, .05), glow("#ffd2a0", 1.7), 0, ROOM.h - .05, z, room, false); }
  for (const y of [.03, ROOM.h - .03]) { mesh(new THREE.BoxGeometry(.03, .025, ROOM.z * 2), strip, -ROOM.x + .03, y, 0, room, false); mesh(new THREE.BoxGeometry(ROOM.x * 2, .025, .03), strip, 0, y, ROOM.z - .03, room, false); }
  const glass = new THREE.MeshStandardMaterial({ color: "#8fb0d8", transparent: true, opacity: .06, roughness: .04, metalness: .1, depthWrite: false });
  mesh(new THREE.PlaneGeometry(ROOM.x * 2, ROOM.h), glass, 0, ROOM.h / 2, -ROOM.z, room, false); mesh(new THREE.PlaneGeometry(ROOM.z * 2, ROOM.h), glass, ROOM.x, ROOM.h / 2, 0, room, false).rotation.y = -Math.PI / 2;
  for (let i = 0; i <= 8; i++) mesh(block(.09, ROOM.h, .16), metal, -ROOM.x + i * 2.75, ROOM.h / 2, -ROOM.z);
  for (let i = 1; i <= 5; i++) mesh(block(.16, ROOM.h, .09), metal, ROOM.x, ROOM.h / 2, -ROOM.z + i * 2.88);
  for (const y of [.06, ROOM.h - .08]) { mesh(block(ROOM.x * 2, .16, .2), metal, 0, y, -ROOM.z); mesh(block(.2, .16, ROOM.z * 2), metal, ROOM.x, y, 0); }

  /* pool */
  const pz = (POOL.z0 + POOL.z1) / 2, pd = POOL.z1 - POOL.z0, slate = std({ ...stone, color: "#8a8a98", roughness: 1 });
  for (const z of [POOL.z0, POOL.z1]) mesh(block(POOL.x * 2 + .16, .42, .16), slate, 0, .21, z); for (const x of [-POOL.x, POOL.x]) mesh(block(.16, .42, pd), slate, x, .21, pz);
  const bed = mesh(new THREE.PlaneGeometry(POOL.x * 2, pd), tweak(std({ color: "#0b4a56", roughness: .6 }), { pars: CAUSTIC, frag: `outgoingLight+=vec3(.02,.13,.16)+vec3(.35,.95,1.)*caustic(vWP.xz*.62,uT*.6)*1.15;` }), 0, .05, pz, room, false); bed.rotation.x = -Math.PI / 2;
  const water = mesh(new THREE.PlaneGeometry(POOL.x * 2, pd), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: time }, vertexShader: `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: GLSL + `uniform float uT;varying vec3 vW;float h(vec2 p){return vn(p*2.2+uT*.35)+.5*vn(p*5.-uT*.5);}void main(){vec2 p=vW.xz;float e=.04;vec3 n=normalize(vec3(h(p)-h(p+vec2(e,0.)),.55,h(p)-h(p+vec2(0.,e)))),v=normalize(cameraPosition-vW),r=reflect(-v,n);
     float f=.03+.97*pow(1.-max(dot(n,v),0.),5.);vec3 s=mix(vec3(.16,.1,.09),vec3(.012,.017,.045),smoothstep(0.,.5,r.y));s+=vec3(1.,.7,.42)*pow(vn(vec2(r.x*26.,r.y*9.)),6.)*2.*smoothstep(.35,.0,r.y);
     s+=vec3(1.6,1.7,2.)*pow(max(dot(r,vec3(${MOON.toArray().map(n => n.toFixed(3))})),0.),260.);gl_FragColor=vec4(s,clamp(f+.1,0.,1.));}` }), 0, POOL.y, pz, room, false); water.rotation.x = -Math.PI / 2;
  for (const x of [-5, 0, 5]) { const l = new THREE.PointLight("#4fd6e6", 2.6, 6, 2); l.position.set(x, 1.15, pz); room.add(l); }

  /* furniture */
  const leather = std({ ...weave, color: "#3a2a4a", roughness: 1 }), rug = std({ ...weave, color: "#7a3148", roughness: 1 }), dark = std({ color: "#1b1c24", roughness: .5, metalness: .3 });
  mesh(new THREE.CylinderGeometry(1.7, 1.7, .025, 48), rug, 8.6, .013, 4.7, room, false);
  const sofa = new THREE.Group(); sofa.position.set(8.7, 0, 6.35); room.add(sofa); mesh(block(2.7, .38, .95, .1), leather, 0, .3, 0, sofa); mesh(block(2.7, .62, .28, .12), leather, 0, .66, .38, sofa); for (const x of [-1.35, 1.35]) mesh(block(.26, .56, .95, .1), leather, x, .4, 0, sofa); for (const x of [-.6, .6]) mesh(block(1.1, .16, .72, .07), leather, x, .55, -.08, sofa);
  mesh(new THREE.CylinderGeometry(.5, .5, .05, 40), desk, 8.6, .4, 4.6); mesh(new THREE.CylinderGeometry(.05, .2, .38, 20), metal, 8.6, .2, 4.6);
  const paper = tweak(std({ color: "#ffd9ac", emissive: "#ff9a4a", emissiveIntensity: .9, roughness: .9 }), {}); mesh(new THREE.SphereGeometry(.26, 32, 24), paper, 10.35, 1.45, 6.4, room, false); mesh(new THREE.CylinderGeometry(.015, .015, 1.3, 8), metal, 10.35, .65, 6.4); mesh(new THREE.CylinderGeometry(.17, .17, .03, 24), metal, 10.35, .02, 6.4);
  const sofaL = new THREE.PointLight("#ffac66", 7, 6, 2); sofaL.position.set(10.1, 1.5, 6); room.add(sofaL);
  for (let s = 0; s < 4; s++) mesh(block(.34, .04, 5), dark, -ROOM.x + .2, .9 + s * .62, 2.6); // shelves and books
  const books = new THREE.InstancedMesh(block(1, 1, 1, .06), std({ roughness: .75 }), 190), BM = new THREE.Matrix4(); let bi = 0;
  for (let s = 0; s < 4; s++) for (let z = .2; z < 5 && bi < 190;) { const w = .03 + hash(z, s) * .035, h = .24 + hash(s, z) * .17; if (hash(z * 3, s) > .16) { books.setMatrixAt(bi, BM.compose(V(-ROOM.x + .2, .92 + s * .62 + h / 2, z), new THREE.Quaternion(), V(.24, h, w))); books.setColorAt(bi++, C().setHSL([.02, .09, .55, .62, .95][Math.floor(hash(bi, 8) * 5)], .45, .16 + hash(bi, 2) * .3)); } z += w + .006; }
  books.count = bi; books.castShadow = true; room.add(books); for (let s = 1; s < 4; s++) mesh(new THREE.BoxGeometry(.02, .015, 4.9), strip, -ROOM.x + .3, .87 + s * .62, 2.6, room, false);
  const leafM = tweak(std({ color: "#2f7a3c", roughness: .55, side: THREE.DoubleSide }), { light: SSS(".55,1.,.18", ".6", "2.6") }), leafG = new THREE.PlaneGeometry(.3, 1.15, 4, 8);
  { const p = leafG.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i) / 1.15 + .5, x = p.getX(i) * Math.sin(Math.PI * Math.min(1, v * .9 + .08)) * 1.1; p.setXYZ(i, x, v * 1.15 - v * v * v * .3, v * v * .5 + Math.abs(x) * .35); } leafG.computeVertexNormals(); }
  const plant = (x, z, k) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(k); room.add(g); mesh(new THREE.CylinderGeometry(.27, .2, .5, 28), slate, 0, .25, 0, g); for (let i = 0; i < 15; i++) { const l = mesh(leafG, leafM, 0, .48, 0, g); l.rotation.set(.15 + hash(i, x) * .5, i * 2.4, 0, "YXZ"); l.scale.setScalar(.75 + hash(i, z) * .5); } };
  plant(-10.2, -4.4, 1.25); plant(10.2, -4.3, 1.4); plant(6.5, 6.4, 1.1); plant(-10.2, 6.3, 1.3);

  /* desks and people */
  const eyes = std({ color: "#0d0b10", roughness: .15 }), black = std({ color: "#101116", roughness: .45 }), mugM = std({ color: "#f0e4d2", roughness: .35 }), trousers = std({ ...weave, color: "#23283c", roughness: 1 });
  const ball = new THREE.SphereGeometry(1, 28, 20), tube = new THREE.CylinderGeometry(1, 1, 1, 14), legG = new THREE.CapsuleGeometry(.075, .34, 4, 12), shade = new THREE.CylinderGeometry(.07, .3, .24, 36, 1, true), shadeM = std({ color: "#20222c", roughness: .35, metalness: .7, side: THREE.DoubleSide }), hot = glow("#ffd39a", 5), torso = new THREE.LatheGeometry([[0, 0], [.15, 0], [.165, .08], [.15, .22], [.172, .38], [.176, .45], [.15, .52], [.07, .57], [0, .58]].map(p => new THREE.Vector2(...p)), 28);
  const hits = [], up = V(0, 1, 0), tmp = V(0, 0, 0);
  const rod = (m, a, b, r) => { tmp.subVectors(b, a); const l = tmp.length(); m.position.copy(a).addScaledVector(tmp, .5); m.scale.set(r, l, r); m.quaternion.setFromUnitVectors(up, tmp.divideScalar(l)); };
  const crew = team.map((t, i) => {
    const [x, z, ry] = SEATS[i], g = new THREE.Group(), [skinC, hairC, topC, style] = t.look; g.position.set(x, 0, z); g.rotation.y = ry; room.add(g);
    const rim = { value: C("#000") }, live = o => ({ uniforms: { uRim: rim }, pars: "uniform vec3 uRim;", frag: RIM, ...o });
    const skin = tweak(std({ color: skinC, roughness: .52 }), live({ light: SSS("1.,.3,.16", ".4", ".6") })), hair = tweak(std({ ...weave, color: hairC, roughness: .7 }), live({})), top = tweak(std({ ...weave, color: topC, roughness: 1 }), live({}));
    // desk
    mesh(block(1.9, .05, .82), desk, 0, .735, .82, g); for (const lx of [-.88, .88]) mesh(block(.05, .71, .7), metal, lx, .355, .82, g);
    mesh(block(.7, .42, .03), black, 0, 1.08, .98, g); mesh(block(.05, .2, .05), metal, 0, .85, 1.02, g); mesh(block(.28, .015, .18), metal, 0, .767, 1, g); mesh(block(.46, .02, .15), black, 0, .77, .62, g);
    const cv = document.createElement("canvas"); cv.width = 640; cv.height = 372; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const scr = mesh(new THREE.PlaneGeometry(.66, .384), new THREE.MeshBasicMaterial({ map: tex, color: C("#fff").multiplyScalar(1.25) }), 0, 1.08, .962, g, false); scr.rotation.y = Math.PI;
    const page = mesh(block(.21, .012, .29, .004), new THREE.MeshBasicMaterial({ color: "#fff" }), -.62, .772, .7, g); page.rotation.y = .25;
    // chair
    mesh(block(.52, .09, .5, .04), leather, 0, .47, 0, g); mesh(block(.48, .62, .08, .04), leather, 0, .86, -.27, g); mesh(tube, metal, 0, .24, 0, g).scale.set(.035, .4, .035); for (let k = 0; k < 5; k++) { const f = mesh(block(.3, .035, .05), metal, Math.cos(k * 1.257) * .15, .05, Math.sin(k * 1.257) * .15, g); f.rotation.y = -k * 1.257; }
    // body
    const body = new THREE.Group(); body.position.set(0, .52, -.02); g.add(body); const tr = mesh(torso, top, 0, 0, 0, body); tr.scale.set(1.04, 1, .68);
    for (const s of [-1, 1]) { const a = mesh(legG, trousers, s * .1, .57, .2, g); a.rotation.x = Math.PI / 2; mesh(legG, trousers, s * .1, .3, .42, g); mesh(block(.1, .08, .24, .035), black, s * .1, .045, .48, g); mesh(ball, top, s * .168, .465, 0, body).scale.set(.058, .061, .056); }
    mesh(tube, skin, 0, .6, .005, body).scale.set(.052, .12, .052);
    const head = new THREE.Group(); head.position.set(0, .65, .01); body.add(head); const part = (m, x, y, z, a, b, c) => { const q = mesh(ball, m, x, y, z, head); q.scale.set(a, b, c); return q; };
    part(skin, 0, .125, 0, .105, .132, .116); part(skin, 0, .058, .012, .072, .062, .08); part(skin, 0, .112, .116, .015, .022, .018); for (const s of [-1, 1]) { part(skin, s * .104, .115, -.005, .016, .03, .02); part(eyes, s * .038, .137, .104, .0115, .0145, .008); const b = mesh(block(.036, .007, .01, .003), hair, s * .039, .167, .108, head); b.rotation.z = s * -.12; }
    const lid = std({ color: C(skinC).multiplyScalar(.45), roughness: .5 }), smile = mesh(new THREE.TorusGeometry(.024, .004, 8, 20, Math.PI), lid, 0, .083, .108, head); smile.rotation.z = Math.PI; smile.scale.y = .45; smile.rotation.x = .18;
    const cap = k => { const G = new THREE.SphereGeometry(1, 48, 30), P = G.attributes.position; for (let n = 0; n < P.count; n++) { const x = P.getX(n), y = P.getY(n), z = P.getZ(n), edge = .34 + .16 * Math.sin(x * 3 + i) + (style === 6 || style === 2 ? Math.abs(x) * -.5 : 0), low = z > -.1 ? edge + (z > .2 ? .12 : 0) - Math.max(0, .15 - z) * 1.8 : -.42, tuft = .035 * noise((x + 2) * 5 + i, (z + 2) * 14, 99) + .05 * Math.max(0, z) * Math.max(0, y); const f = y < low ? .8 : 1 + tuft; P.setXYZ(n, x * f, y * f, z * f); } G.computeVertexNormals(); const m = mesh(G, hair, 0, .134, -.008, head); m.scale.set(.113 * k, .142 * k, .125 * k); return m; };
    if (style === 4) for (const s of [-1, 1]) part(hair, s * .098, .13, -.03, .022, .045, .06); else cap(1.02);
    if (style === 2) { part(hair, 0, .03, -.075, .115, .17, .05); for (const s of [-1, 1]) part(hair, s * .095, .05, -.03, .03, .13, .05); } if (style === 6) part(hair, 0, .285, -.045, .052, .048, .052); if (style === 1) for (let k = 0; k < 14; k++) part(hair, Math.cos(k * 2.4) * .075, .2 + hash(k, 1) * .05, Math.sin(k * 2.4) * .075 - .03, .04, .035, .04); if (style === 3) part(hair, .03, .245, .045, .075, .04, .06); if (style === 5) { const m = cap(1.1); m.scale.y *= 1.05; }
    if (style === 4 || style === 1 || style === 7) for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(.026, .0035, 8, 24), black, s * .04, .137, .115, head);
    const arm = [-1, 1].map(s => ({ s, a: mesh(tube, top, 0, 0, 0, g), b: mesh(tube, top, 0, 0, 0, g), e: mesh(ball, top, 0, 0, 0, g), h: mesh(ball, skin, 0, 0, 0, g), at: V(s * .2, .8, .4) })); for (const k of arm) { k.e.scale.setScalar(.049); k.h.scale.set(.04, .034, .052); }
    const mug = new THREE.Group(); g.add(mug); mesh(new THREE.CylinderGeometry(.038, .033, .09, 20), mugM, 0, .045, 0, mug); const ear = mesh(new THREE.TorusGeometry(.024, .007, 8, 16), mugM, .04, .045, 0, mug); mug.position.set(.55, .762, .62);
    // lamp
    mesh(shade, shadeM, x, 2.62, z + Math.cos(ry) * .75, room, false); const disc = mesh(new THREE.CircleGeometry(.24, 32), hot, x, 2.54, z + Math.cos(ry) * .75, room, false); disc.rotation.x = Math.PI / 2; mesh(tube, metal, x, 3.46, z + Math.cos(ry) * .75, room, false).scale.set(.006, 1.5, .006);
    const l = new THREE.SpotLight("#ffc48a", 9, 7, .95, .75, .8); l.position.set(x, 2.5, z + Math.cos(ry) * .75); l.target.position.set(x, 0, z + Math.cos(ry) * .45); room.add(l, l.target);
    const hit = mesh(new THREE.BoxGeometry(1.9, 1.6, 1.7), new THREE.MeshBasicMaterial({ visible: false }), 0, .8, .4, g, false); hit.userData.i = i; hits.push(hit);
    return { t, g, rim, body, head, arm, mug, page, cv, tex, seen: null, lamp: V(x, 2.52, z + Math.cos(ry) * .75), face: V(x, 1.62, z), lean: 0 };
  });

  const TONE = { free: "#9fb0e8", thinking: "#b79bff", writing: "#5fdcf0", done: "#6fe0a0", trouble: "#ff7a6b" };
  function screen(c, s) {
    const x = c.cv.getContext("2d"), W = 640, H = 372; x.fillStyle = "#0b1022"; x.fillRect(0, 0, W, H); x.fillStyle = TONE[s.mode]; x.fillRect(0, 0, W, 54); x.fillStyle = "#0b1022"; x.font = "600 27px Figtree,sans-serif"; x.fillText(c.t.role, 20, 36); x.textAlign = "right"; x.fillText(s.label, W - 20, 36); x.textAlign = "left";
    x.font = "24px Figtree,sans-serif"; x.fillStyle = "#e6ebff"; const out = []; for (const p of (s.text || "Ready for a job.").slice(-900).split("\n")) { let l = ""; for (const w of p.split(" ")) { if (x.measureText(l + w).width > W - 44) { out.push(l); l = ""; } l += w + " "; } out.push(l); }
    out.slice(-9).forEach((l, i) => x.fillText(l, 22, 92 + i * 32)); c.tex.needsUpdate = true;
  }

  /* picture pipeline: scene, then occlusion and fog at half size, combine, bloom, tone map */
  const RT = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, ...o }), raw = RT({ samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }), half = RT(), joined = RT();
  const quad = new FullScreenQuad(), vs = "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}", depthFn = `uniform sampler2D tD;uniform vec2 uNF;float vz(vec2 u){float d=texture2D(tD,u).x;return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}`, NF = { value: new THREE.Vector2(cam.near, cam.far) }, tD = { value: raw.depthTexture };
  const airM = new THREE.ShaderMaterial({ vertexShader: vs, depthTest: false, depthWrite: false, uniforms: { tD, uNF: NF, uT: time, uK: { value: new THREE.Vector2() }, uW: { value: new THREE.Matrix4() }, uL: { value: MOON }, uLamp: { value: crew.map(c => c.lamp) }, uPx: { value: new THREE.Vector2() }, uS: { value: 18 } }, fragmentShader: GLSL + depthFn + `
    varying vec2 vUv;uniform float uT;uniform int uS;uniform vec2 uK,uPx;uniform mat4 uW;uniform vec3 uL,uLamp[8];
    vec3 at(vec2 u){float z=vz(u);return vec3((u*2.-1.)*uK*z,-z);}
    float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
    float shaft(vec3 p){float a=(-${ROOM.z}-p.z)/uL.z,b=(${ROOM.x}.-p.x)/uL.x,t=min(a,b);vec3 h=p+uL*t;float m=a<b?abs(fract((h.x+11.)/2.75)-.5)*2.75:abs(fract((h.z+${ROOM.z})/2.88)-.5)*2.88;return step(h.y,4.05)*smoothstep(1.36,1.22,m);}
    void main(){vec3 P=at(vUv);float z=-P.z,ao=1.,n0=ign(gl_FragCoord.xy);
     if(z<30.){vec3 a=at(vUv+vec2(uPx.x,0.))-P,b=P-at(vUv-vec2(uPx.x,0.)),c=at(vUv+vec2(0.,uPx.y))-P,d=P-at(vUv-vec2(0.,uPx.y));vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
      float s=0.;for(int i=0;i<12;i++){float k=(float(i)+n0)/12.,an=float(i)*2.4+n0*6.283;vec2 u=vUv+vec2(cos(an),sin(an))*k*min(.42/z,.2)/uK*.5;vec3 v=at(u)-P;float q=dot(v,v);s+=max(0.,dot(v,N)-.012-z*.0015)/(q+.02)*step(q,.36)*.42;}ao=clamp(1.-s/12.*2.6,.12,1.);}
     vec3 o=uW[3].xyz,w=(uW*vec4(P,1.)).xyz-o;float L=length(w);w/=L;vec3 lim=(sign(w)*vec3(${ROOM.x}.,${ROOM.h / 2},${ROOM.z})-(o-vec3(0.,${ROOM.h / 2},0.)))/w;L=min(L,max(0.,min(lim.x,min(lim.y,lim.z))));
     vec3 fog=vec3(0.);float dt=L/float(uS);for(int i=0;i<uS;i++){vec3 p=o+w*(float(i)+n0)*dt;float den=.55+.9*fb(p.xz*.55+vec2(uT*.05,p.y*.8-uT*.03));den*=1.+.8*exp(-p.y*1.6);
      vec3 li=vec3(.1,.115,.2)*.3+vec3(.42,.55,1.)*shaft(p)*(.5+1.2*pow(max(dot(w,uL),0.),4.))*.62;
      for(int j=0;j<8;j++){vec3 q=p-uLamp[j];float r=length(q);li+=vec3(1.,.66,.36)*(smoothstep(.62,.95,-q.y/r)*1.1/(.35+r*r)+.012/(.02+r*r));}
      fog+=li*den*dt*.017;}
     gl_FragColor=vec4(fog,ao);}` });
  const joinM = new THREE.ShaderMaterial({ vertexShader: vs, depthTest: false, depthWrite: false, uniforms: { tC: { value: raw.texture }, tH: { value: half.texture }, tD, uNF: NF, uPx: airM.uniforms.uPx }, fragmentShader: depthFn + `varying vec2 vUv;uniform sampler2D tC,tH;uniform vec2 uPx;
    void main(){vec3 c=min(texture2D(tC,vUv).rgb,vec3(30.));float z=vz(vUv),k=0.;vec4 s=vec4(0.);for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){vec2 u=vUv+vec2(x,y)*uPx;float w=1./(.02+abs(vz(u)-z)/z);s+=texture2D(tH,u)*w;k+=w;}s/=k;
     float l=dot(c,vec3(.3,.6,.1));gl_FragColor=vec4(c*mix(s.a,1.,smoothstep(.7,1.6,l))+s.rgb,1.);}` });
  const outM = new THREE.ShaderMaterial({ vertexShader: vs, depthTest: false, depthWrite: false, uniforms: { tC: { value: joined.texture }, uT: time }, fragmentShader: GLSL + `varying vec2 vUv;uniform sampler2D tC;uniform float uT;void main(){vec3 c=texture2D(tC,vUv).rgb;vec2 e=1./vec2(textureSize(tC,0)); // light sharpening
    vec3 n=(texture2D(tC,vUv+vec2(e.x,0.)).rgb+texture2D(tC,vUv-vec2(e.x,0.)).rgb+texture2D(tC,vUv+vec2(0.,e.y)).rgb+texture2D(tC,vUv-vec2(0.,e.y)).rgb)*.25;c=max(c+clamp((c-n)*.45,-.12,.12),0.);vec2 q=vUv-.5;c*=1.-dot(q,q)*.75;gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb+=(h21(gl_FragCoord.xy+fract(uT)*7.)-.5)*.014;}` });
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .42, .65, 1), pass = (m, t) => { R.setRenderTarget(t); quad.material = m; quad.render(R); };

  /* size and quality */
  // When it's slow, hidden work goes first (fog steps, reflection size, how often shadows redraw). Sharpness never drops below 1.5 on a high-density screen, or native on a normal one.
  const steps = [[2, 2, 18, 2, 1], [1.75, 2, 12, 3, 2], [1.5, 3, 8, 6, 2], [1.5, 4, 5, 12, 3]]; let q = phone ? 1 : 0, W = 1, H = 1;
  function size() {
    W = Math.max(1, holder.clientWidth); H = Math.max(1, holder.clientHeight); R.setPixelRatio(Math.min(devicePixelRatio, steps[q][0])); R.setSize(W, H, false);
    const v = R.getDrawingBufferSize(new THREE.Vector2()), w = v.x, h = v.y, n = steps[q][1], a = Math.ceil(w / n), b = Math.ceil(h / n); airM.uniforms.uS.value = steps[q][2]; raw.setSize(w, h); half.setSize(a, b); joined.setSize(w, h); bloom.setSize(w >> (q > 1 ? 1 : 0), h >> (q > 1 ? 1 : 0)); rt.setSize(a, b);
    airM.uniforms.uPx.value.set(1 / a, 1 / b); cam.aspect = W / H; cam.fov = W < H ? 74 : 58; cam.updateProjectionMatrix(); const f = Math.tan(cam.fov * Math.PI / 360); airM.uniforms.uK.value.set(f * cam.aspect, f); bulbs.material.uniforms.uP.value = R.getPixelRatio();
  }
  new ResizeObserver(size).observe(holder); size();

  /* moving around */
  const look = (p, at) => { const d = at.clone().sub(p); return { p, yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) }; };
  const HOME = () => (W < H ? look(V(-5.4, 2.15, 6.6), V(.4, 1.3, -5)) : look(V(-7.6, 2.12, 6.5), V(.9, 1.28, -4.4)));
  const me = HOME(), keys = {}, stick = { x: 0, y: 0 }; let fly = null;
  const go = v => { if (calm) { Object.assign(me, v, { p: v.p.clone() }); fly = null; return; } let dy = v.yaw - me.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); fly = { a: { p: me.p.clone(), yaw: me.yaw, pitch: me.pitch }, b: { p: v.p, yaw: me.yaw + dy, pitch: v.pitch }, t: 0 }; };
  const visit = i => { const [x, z, r] = SEATS[i], f = Math.cos(r); go(f > 0 ? look(V(x + 1.55, 1.75, z + 2.15), V(x - .1, 1.12, z + .2)) : look(V(x + 1.05, 1.72, z + 1.25), V(x - .1, 1.05, z - .75))); };
  const solid = p => { p.x = THREE.MathUtils.clamp(p.x, -10.4, 10.6); p.z = THREE.MathUtils.clamp(p.z, -4.9, 6.8); for (const [x, z, r] of SEATS) { const cz = z + Math.cos(r) * .45, dx = p.x - x, dz = p.z - cz, hx = 1.2, hz = 1.15; if (Math.abs(dx) < hx && Math.abs(dz) < hz) { if (hx - Math.abs(dx) < hz - Math.abs(dz)) p.x = x + Math.sign(dx || 1) * hx; else p.z = cz + Math.sign(dz || 1) * hz; } } };
  const ray = new THREE.Raycaster(); let drag = null;
  canvas.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, far: 0, id: e.pointerId }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", e => { if (!drag || drag.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.far += Math.abs(dx) + Math.abs(dy); if (drag.far > 6) { fly = null; me.yaw += dx * .0042; me.pitch = THREE.MathUtils.clamp(me.pitch + dy * .0036, -1.2, 1.1); } });
  canvas.addEventListener("pointercancel", () => drag = null);
  canvas.addEventListener("pointerup", e => {
    const tap = drag && drag.far <= 6; drag = null; if (!tap) return; const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.x) / b.width * 2 - 1, 1 - (e.clientY - b.y) / b.height * 2), cam);
    const h = ray.intersectObjects([...hits, mirror])[0]; if (!h) return; if (h.object !== mirror) return onPick(h.object.userData.i); const p = V(h.point.x, 1.65, h.point.z); solid(p); go({ p, yaw: me.yaw, pitch: Math.max(me.pitch, -.12) });
  });
  canvas.addEventListener("wheel", e => { e.preventDefault(); fly = null; step(0, THREE.MathUtils.clamp(e.deltaY, -60, 60) * .006); }, { passive: false });
  const busy = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  addEventListener("keydown", e => { if (!busy() && !e.ctrlKey && !e.metaKey && /^(Arrow|Key[WASDQE])/.test(e.code)) { keys[e.code] = 1; if (e.code.startsWith("Arrow") && (document.activeElement === canvas || document.activeElement === document.body)) e.preventDefault(); } }); addEventListener("keyup", e => delete keys[e.code]); addEventListener("blur", () => { for (const k in keys) delete keys[k]; });
  const step = (x, z) => { const s = Math.sin(me.yaw), c = Math.cos(me.yaw); me.p.x += x * c + z * s; me.p.z += z * c - x * s; solid(me.p); };

  /* every frame */
  const hands = { free: s => V(s * .2, .785, .47), thinking: s => (s > 0 ? V(.035, 1.2, .16) : V(-.16, .785, .44)), done: s => (s > 0 ? V(.34, 1.62, .12) : V(-.2, .785, .46)), trouble: s => V(s * .125, 1.36, .07) };
  const S = V(0, 0, 0), D = V(0, 0, 0), mid = V(0, 0, 0), pole = V(0, 0, 0); let last = performance.now(), slow = 0, seenFrames = 0, drawn = 0, on = true;
  function people(t, dt) {
    let painted = false;
    crew.forEach((c, i) => {
      const s = state(i), m = s.mode, k = calm ? 1 : 1 - Math.exp(-dt * 6), o = i * 1.7, sip = m === "free" && (t * .11 + i * .37) % 1 > .86;
      c.lean += ((m === "writing" ? .1 : m === "thinking" ? .07 : m === "done" ? -.08 : -.03) - c.lean) * k; c.body.rotation.x = c.lean; c.body.scale.y = 1 + Math.sin(t * 1.5 + o) * .006;
      const nod = m === "writing" ? .16 : m === "thinking" ? -.12 + Math.sin(t * .6 + o) * .05 : m === "trouble" ? .3 : sip ? -.16 : .04; c.head.rotation.x += (nod - c.head.rotation.x) * k; c.head.rotation.y += ((m === "free" ? Math.sin(t * .23 + o * 3) * .5 : Math.sin(t * .5 + o) * .09) - c.head.rotation.y) * k * .6;
      c.arm.forEach(a => {
        const T = m === "writing" ? V(a.s * (.1 + .05 * Math.sin(t * 3.1 + a.s + o)), .795 + Math.max(0, Math.sin(t * 17 + a.s * 1.6 + o)) * .018, .6) : sip && a.s > 0 ? V(.05, 1.2, .2) : hands[m](a.s); if (m === "done" && a.s > 0) T.x += Math.sin(t * 5 + o) * .05; a.at.lerp(T, k);
        S.set(a.s * .182, .975, -.02 + c.lean * .45); D.subVectors(a.at, S); const len = Math.min(D.length(), .6); D.normalize(); mid.copy(S).addScaledVector(D, len / 2); pole.set(a.s * .7, -1, -.35); pole.addScaledVector(D, -pole.dot(D)).normalize(); mid.addScaledVector(pole, Math.sqrt(Math.max(.0004, .095 - len * len / 4)));
        rod(a.a, S, mid, .05); rod(a.b, mid, a.at, .04); a.e.position.copy(mid); a.h.position.copy(a.at);
      });
      if (sip) c.mug.position.lerp(tmp.copy(c.arm[1].at).add(V(0, -.02, .06)), k); else c.mug.position.lerp(V(.55, .762, .62), k);
      const lit = s.on ? .6 : m === "free" ? .16 : .5; c.rim.value.set(TONE[m]).multiplyScalar(lit * (m === "thinking" ? .75 + .25 * Math.sin(t * 2.2) : 1)); c.page.visible = m === "done";
      const key = m + s.label + s.text; if (!painted && c.seen !== key && t * 1000 - (c.at || -1e4) > 220) { painted = true; c.seen = key; c.at = t * 1000; screen(c, s); }
    });
  }
  function frame(now) {
    requestAnimationFrame(frame); if (!on || document.hidden) { last = now; return; }
    const real = Math.min(.1, Math.max(0, now - last) / 1000); last = now; clock += real; if (!calm) time.value += real;
    if (!navigator.webdriver && ++seenFrames > 120) { if (real > .04) slow++; if (seenFrames >= 240) { if (slow > 70 && q < steps.length - 1) { q++; size(); } slow = 0; seenFrames = 60; } } // mostly under 25 frames a second, loading aside
    let x = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + stick.x, z = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + stick.y, turn = (keys.ArrowLeft || keys.KeyQ ? 1 : 0) - (keys.ArrowRight || keys.KeyE ? 1 : 0);
    if (x || z || turn) { fly = null; me.yaw += turn * real * 1.6; step(x * real * 2.7, z * real * 2.7); me.p.y += (1.65 - me.p.y) * Math.min(1, real * 3); }
    if (fly) { fly.t = Math.min(1, fly.t + real / 1.15); const e = fly.t * fly.t * (3 - 2 * fly.t); me.p.lerpVectors(fly.a.p, fly.b.p, e); me.yaw = fly.a.yaw + (fly.b.yaw - fly.a.yaw) * e; me.pitch = fly.a.pitch + (fly.b.pitch - fly.a.pitch) * e; if (fly.t === 1) fly = null; }
    cam.position.copy(me.p); cam.rotation.set(me.pitch, me.yaw, 0); cam.updateMatrixWorld(); people(calm ? 0 : clock, real); if (calm) crew.forEach((c, i) => { const s = state(i), key = s.mode + s.label + s.text; if (c.seen !== key) { c.seen = key; screen(c, s); } });
    mirrored = drawn % steps[q][4] !== 0; R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = drawn % steps[q][3] === 0; R.setRenderTarget(raw); R.render(scene, cam); airM.uniforms.uW.value.copy(cam.matrixWorld); pass(airM, half); pass(joinM, joined); bloom.render(R, null, joined, 0, false); pass(outM, null);
    const put = []; crew.map((c, i) => [i, c.face.distanceTo(me.p)]).sort((a, b) => a[1] - b[1]).forEach(([i, d]) => { // nearer labels keep their place, others move up
      tmp.copy(crew[i].face).project(cam); const k = Math.max(.74, Math.min(1, 7 / d)), x = (tmp.x * .5 + .5) * W, w = 118 * k, h = 50 * k; let y = (.5 - tmp.y * .5) * H; const see = tmp.z < 1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.1;
      if (see) { for (const o of put) if (Math.abs(o[0] - x) < (o[2] + w) / 2 && Math.abs(o[1] - y) < Math.max(o[3], h)) y = o[1] - o[3] - 2; put.push([x, y, w, h]); } tag(i, see, x, y, k, d); }); drawn++;
  }
  let clock = 0; const api = { visit, home: () => go(HOME()), stick, frames: () => drawn, quality: n => { q = n; size(); }, go: (p, at) => go(look(V(...p), V(...at))) }; requestAnimationFrame(frame); return api;
}
