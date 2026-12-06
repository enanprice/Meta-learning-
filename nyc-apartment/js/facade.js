// Night facade shader: windows, offices lit floor-by-floor, storefronts, wet roofs,
// floodlit crowns and distance filtering so far towers sparkle instead of shimmering.
import * as THREE from 'three';
import { cityShader } from './common.js';

const VERT = /* glsl */`
#ifdef INSTANCED
attribute vec4 aInfo;   // seed, style, litFrac, floorH
attribute vec4 aExtra;  // crown, crownHue, groundFloorH, bayW
#else
uniform vec4 uInfo; uniform vec4 uExtra; uniform vec3 uSize;
#endif
varying vec3 vLocal; varying vec3 vN; varying vec3 vWorld; varying vec4 vInfo; varying vec4 vExtra; varying vec3 vSize;
void main(){
#ifdef INSTANCED
  vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vLocal = position * size;
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vInfo = aInfo; vExtra = aExtra; vSize = size;
#else
  vLocal = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vInfo = uInfo; vExtra = uExtra; vSize = uSize;
#endif
  vN = normal;
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
  #include <logdepthbuf_vertex>
}`;

const FRAG = /* glsl */`
varying vec3 vLocal; varying vec3 vN; varying vec3 vWorld; varying vec4 vInfo; varying vec4 vExtra; varying vec3 vSize;
uniform vec4 uFlood;      // rgb, strength: floodlit landmark parts
uniform float uCurved;    // 1 for cylinders
uniform float uBaseY;     // world y where this part starts
uniform float uNoWin;     // 1 = solid (spires, masts)
uniform float uCrownBand; // landmark crown band height (0 = none)

vec3 lightColor(float h){
  if (h < 0.50) return vec3(1.0, 0.50, 0.20);      // incandescent / warm LED
  if (h < 0.78) return vec3(1.0, 0.70, 0.42);      // neutral warm
  if (h < 0.92) return vec3(0.70, 0.82, 1.0);      // cool LED / fluorescent
  return vec3(0.35, 0.50, 1.0);                    // television
}
vec3 crownColor(float h){
  if (h < 0.35) return vec3(1.0, 0.85, 0.62);
  if (h < 0.55) return vec3(0.55, 0.75, 1.0);
  if (h < 0.70) return vec3(1.0, 0.55, 0.25);
  if (h < 0.82) return vec3(0.35, 1.0, 0.55);
  if (h < 0.92) return vec3(1.0, 0.25, 0.45);
  return vec3(0.65, 0.4, 1.0);
}

void main(){
  #include <logdepthbuf_fragment>
  float seed = vInfo.x, style = vInfo.y, litFrac = vInfo.z, floorH = vInfo.w;
  float gfH = vExtra.z, bayW = vExtra.w;
  vec3 n = normalize(vN);
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 sky = mix(uFogColor, uCloudColor, 0.5);
  float yy = vWorld.y;
  vec3 col;

  if (n.y > 0.5) {
    // Roof: wet tar and gravel, a few bare bulbs over roof doors, terrace string lights.
    float fr = 0.04 + 0.96*pow(1.0 - max(dot(n, V), 0.0), 5.0);
    col = vec3(0.010, 0.010, 0.011) * (0.7 + 0.6*vnoise(vLocal.xz*0.3 + seed*10.0)) + sky * fr * 1.6;
    vec2 rc = vLocal.xz / 6.0; vec2 rid = floor(rc); vec2 rf = fract(rc) - 0.5;
    float rh = hash13(vec3(rid, seed*17.0));
    vec2 fwr = fwidth(rc);
    float pt = exp(-dot(rf, rf) * 260.0);
    if (rh < 0.035 && fwr.x < 0.6) col += vec3(1.0, 0.62, 0.32) * 4.0 * pt;
    // string lights along the parapet of some low buildings
    if (hash11(seed*7.3) < 0.12 && vSize.y < 60.0) {
      vec2 e = 0.5*vSize.xz - abs(vLocal.xz);
      float edge = min(e.x, e.y);
      if (edge < 0.6 && edge > 0.0) {
        float along = (e.x < e.y ? vLocal.z : vLocal.x) / 0.9;
        float b = exp(-pow(fract(along) - 0.5, 2.0) * 90.0);
        col += vec3(1.0, 0.72, 0.38) * b * 2.2 * (1.0 - smoothstep(0.3, 0.9, fwr.x*6.0));
      }
    }
  } else if (n.y < -0.5) {
    col = vec3(0.004);
  } else {
    float u;
    if (uCurved > 0.5) u = atan(vLocal.z, vLocal.x) * length(vLocal.xz);
    else { vec2 hor = normalize(vec2(-n.z, n.x)); u = dot(vLocal.xz, hor); }
    float faceId = floor(atan(n.z, n.x) * 1.2732 + 0.5);
    vec3 wall;
    if (style < 0.5) wall = vec3(0.030, 0.014, 0.010);       // brick
    else if (style < 1.5) wall = vec3(0.006, 0.008, 0.011);  // office curtain wall
    else if (style < 2.5) wall = vec3(0.040, 0.034, 0.027);  // prewar limestone
    else wall = vec3(0.008, 0.010, 0.013);                   // glass residential
    wall *= 0.8 + 0.4*hash11(seed*3.1);
    float fr = 0.04 + 0.96*pow(1.0 - max(dot(n, V), 0.0), 5.0);
    float glassy = (style > 0.5 && style < 1.5) || style > 2.5 ? 1.0 : 0.25;
    // ambient: cloud glow from above, street light from below, a little of everything else
    vec3 amb = sky * 0.9 + vec3(1.0, 0.62, 0.34) * 0.10 * exp(-yy/16.0);
    vec3 wallCol = wall * amb * 3.6 + sky * fr * glassy * 1.4;
    // lightning briefly lights the faces that look toward the flash
    wallCol += wall * uFlash * 18.0 * max(dot(n, normalize(uFlashPos - vWorld)), 0.15);

    float baseY = yy - vLocal.y;
    bool ground = yy < gfH && baseY < 1.0 && gfH > 0.5;
    if (uNoWin > 0.5) {
      col = wallCol;
    } else if (ground) {
      // storefronts: big glazed bays, most lit, a few with roll-down gates
      vec2 sc = vec2(u / 5.5, yy / gfH);
      vec2 sid = floor(sc); vec2 sf = fract(sc);
      float sh = hash13(vec3(sid.x, faceId, seed*11.0));
      float win = step(0.08, sf.x) * step(sf.x, 0.92) * step(0.08, sf.y) * step(sf.y, 0.78);
      vec3 lc = sh < 0.5 ? vec3(1.0, 0.78, 0.55) : sh < 0.8 ? vec3(0.9, 0.95, 1.0) : vec3(1.0, 0.55, 0.30);
      float on = step(0.3, sh);
      col = mix(wallCol, lc * (1.2 + 1.8*hash11(sh*91.0)) * on + wallCol*(1.0-on), win);
      // signage strip
      if (sf.y > 0.82 && sf.y < 0.95 && sh > 0.55) col += crownColor(hash11(sh*7.0)) * 1.4;
    } else {
      float yWin = yy - max(gfH, baseY < 1.0 ? gfH : 0.0);
      vec2 cell = vec2(u / bayW, (yy - gfH) / floorH);
      vec2 id = floor(cell); vec2 f = fract(cell);
      vec2 fw = fwidth(cell);
      vec2 wmin, wmax;
      if (style < 0.5)      { wmin = vec2(0.26, 0.24); wmax = vec2(0.74, 0.80); }
      else if (style < 1.5) { wmin = vec2(0.03, 0.10); wmax = vec2(0.97, 0.93); }
      else if (style < 2.5) { wmin = vec2(0.30, 0.22); wmax = vec2(0.70, 0.80); }
      else                  { wmin = vec2(0.04, 0.05); wmax = vec2(0.96, 0.95); }
      vec2 a = smoothstep(wmin - fw, wmin + fw, f) * (1.0 - smoothstep(wmax - fw, wmax + fw, f));
      float inWin = a.x * a.y;
      vec2 wf = (f - wmin) / (wmax - wmin);

      // Which windows are lit, and for how long. Lights go on and off every few minutes.
      float s2 = seed * 91.7 + faceId * 7.3;
      float period = 240.0 + 900.0 * hash13(vec3(id, s2 + 3.0));
      float slot = floor((uTime + hash13(vec3(id, s2 + 5.0)) * period) / period);
      float h1 = hash13(vec3(id, s2 + slot * 0.37));
      float lit;
      vec3 lc; float inten;
      if (style > 0.5 && style < 1.5) {
        // offices: whole floors on (cleaning crews, late workers), with a few dark bays
        float hf = hash12(vec2(id.y, seed*31.3 + faceId + floor(uTime/1800.0 + hash11(seed)) ));
        lit = step(hf, litFrac) * step(0.12, hash13(vec3(id, s2)));
        lc = mix(vec3(0.78, 0.88, 1.0), vec3(1.0, 0.86, 0.68), hash11(seed*5.0));
        inten = 0.8 + 0.5*hash12(vec2(id.y, seed));
        // ceiling fixtures show as bright bands near the top of each floor
        inten *= 0.75 + 0.5*smoothstep(0.55, 0.95, wf.y);
      } else {
        lit = step(h1, litFrac);
        float hc = hash13(vec3(id, s2 + 11.0));
        lc = lightColor(hc);
        float hi = hash13(vec3(id, s2 + 19.0)); inten = 0.22 + 1.3 * hi * hi;
        if (hc > 0.92) inten *= 0.35 + 0.25*sin(uTime*6.0 + hc*90.0) + 0.2*sin(uTime*17.0 + hc*31.0);
        float treat = hash13(vec3(id, s2 + 23.0));
        if (treat < 0.28) inten *= 0.55 + 0.45*step(0.45, fract(wf.y * 13.0));                     // blinds
        else if (treat < 0.52) inten *= mix(1.0, 0.25, smoothstep(0.55, 0.62, abs(wf.x - 0.5)*2.0)); // curtains half drawn
        else if (treat < 0.58) inten *= 0.35;                                                        // sheer, lamp only
        // room depth: brighter ceiling, furniture shadow low down
        inten *= mix(0.55, 1.15, smoothstep(0.1, 0.85, wf.y)) * (0.8 + 0.4*vnoise(wf*vec2(3.0, 2.0) + id));
        // fairy lights in a few windows (it's December)
        if (lit > 0.5 && hash13(vec3(id, s2 + 41.0)) < 0.05) {
          float edge = min(min(wf.x, 1.0-wf.x), min(wf.y, 1.0-wf.y));
          float dots = exp(-pow(fract((wf.x + wf.y) * 14.0) - 0.5, 2.0) * 60.0) * step(edge, 0.06);
          lc += crownColor(hash12(id + floor((wf.x+wf.y)*14.0))) * dots * 3.0;
        }
      }
      vec3 dark = vec3(0.0025, 0.0028, 0.0035) + sky * fr * 2.4;
      vec3 winCol = mix(dark, lc * inten * 1.15, lit);

      // Far away: average the windows inside each pixel so the facade twinkles but never crawls.
      float fwm = max(fw.x, fw.y);
      float farMix = smoothstep(0.3, 0.9, fwm);
      if (farMix > 0.0) {
        float area = (wmax.x - wmin.x) * (wmax.y - wmin.y);
        float k = exp2(ceil(log2(max(fwm, 1.0))));
        vec2 idc = floor(cell / k);
        float var = sqrt(litFrac * (1.0 - litFrac) / (k * k));
        float cl = clamp(litFrac + (hash13(vec3(idc, seed*13.0 + k)) - 0.5) * 2.2 * var, 0.0, 1.0);
        // offices light whole floors, so from afar they read as bands, not static
        if (style > 0.5 && style < 1.5) cl = step(hash12(vec2(idc.y, seed*31.3 + faceId + k)), litFrac) * 0.6;
        vec3 avgLight = (style > 0.5 && style < 1.5) ? vec3(0.85, 0.9, 1.0) * 1.0 : vec3(1.0, 0.62, 0.34) * 0.6;
        vec3 far = mix(wallCol, avgLight * cl + dark * (1.0 - cl), area);
        vec3 near = mix(wallCol, winCol, inWin);
        col = mix(near, far, farMix);
      } else {
        col = mix(wallCol, winCol, inWin);
      }
    }

    // Floodlit crown on some towers, and on landmark parts.
    float topY = vSize.y;
    if (vExtra.x > 0.5) {
      float band = min(18.0, topY * 0.12);
      float c = smoothstep(topY - band - 1.0, topY - band + 1.0, vLocal.y);
      float grad = 1.0 - 0.6 * (vLocal.y - (topY - band)) / band;
      col = mix(col, crownColor(vExtra.y) * (0.25 + wall*12.0) * 3.5 * grad, c * 0.85);
    }
    if (uFlood.w > 0.0) {
      float grad = 1.0 - 0.45 * clamp((yy - uBaseY) / max(topY, 1.0), 0.0, 1.0);
      col += uFlood.rgb * uFlood.w * grad * (0.6 + 0.4*abs(n.x) + 0.2*fr);
    }
  }
  col = applyFog(col, vWorld);
  gl_FragColor = vec4(col, 1.0);
}`;

export function facadeMaterial({ instanced = true, info = [0.5, 1, 0.3, 3.6], extra = [0, 0, 0, 2],
  size = [10, 10, 10], flood = [0, 0, 0, 0], curved = 0, baseY = 0, noWin = 0 } = {}) {
  return cityShader({
    vertex: VERT, fragment: FRAG,
    defines: instanced ? { INSTANCED: '' } : {},
    uniforms: {
      uInfo: { value: new THREE.Vector4(...info) },
      uExtra: { value: new THREE.Vector4(...extra) },
      uSize: { value: new THREE.Vector3(...size) },
      uFlood: { value: new THREE.Vector4(...flood) },
      uCurved: { value: curved },
      uBaseY: { value: baseY },
      uNoWin: { value: noWin },
      uCrownBand: { value: 0 },
    },
  });
}

// Unit box with its base at y=0, for instancing (scale gives size in metres).
export function unitBox() {
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.translate(0, 0.5, 0);
  return g;
}
