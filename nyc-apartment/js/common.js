// Shared geography, uniforms and GLSL used by every part of the scene.
import * as THREE from 'three';

export const DEG = Math.PI / 180;

// Manhattan's street grid runs ~28.9° east of true north. The whole world is built
// in "grid space": +x = grid east (toward the East River), -z = grid north (uptown).
export const GRID_ANGLE = 28.9 * DEG;
const REF = { lat: 40.74844, lon: -73.98566 }; // Empire State Building, raw origin
const M_LAT = 110574, M_LON = 111320 * Math.cos(40.73 * DEG);

function rawGrid(lat, lon) {
  const e = (lon - REF.lon) * M_LON, n = (lat - REF.lat) * M_LAT;
  const c = Math.cos(GRID_ANGLE), s = Math.sin(GRID_ANGLE);
  return { x: e * c - n * s, z: -(e * s + n * c) };
}

// Fifth Avenue's centreline sits 78.5 m east of the ESB centre (half the lot + sidewalk + half road).
const FIFTH_RAW = 78.5;
const streetRaw = n => 40.2 - (n - 33) * 80.4;
// The apartment: NE interior corner sits 16 m west of Fifth's centreline, 12 m south of W 12th St.
const XB = FIFTH_RAW - 16, ZB = streetRaw(12) + 12;

export function geo(lat, lon) { const r = rawGrid(lat, lon); return new THREE.Vector2(r.x - XB, r.z - ZB); }
export const FIFTH_X = FIFTH_RAW - XB;                // = 16
export const streetZ = n => streetRaw(n) - ZB;        // z of street number n (fractional ok)
export const streetNum = z => 33 + (40.2 - (z + ZB)) / 80.4;

// Avenues (grid x of centreline) and the street-number range where each exists.
export const AVENUES = [
  { name: '12th', dx: -1905, n0: 14, n1: 60, w: 34 },
  { name: '11th', dx: -1655, n0: 14, n1: 60, w: 30 },
  { name: '10th', dx: -1385, n0: 14, n1: 60, w: 30 },
  { name: '9th', dx: -1110, n0: 14, n1: 60, w: 30 },
  { name: '8th', dx: -840, n0: 14, n1: 60, w: 30 },
  { name: '7th', dx: -565, n0: 12, n1: 60, w: 30 },
  { name: '6th', dx: -280, n0: -1, n1: 60, w: 30 },
  { name: '5th', dx: 0, n0: 8, n1: 120, w: 30 },
  { name: 'University', dx: 92, n0: 8, n1: 14, w: 20 },
  { name: 'Madison', dx: 125, n0: 23, n1: 120, w: 26 },
  { name: 'Broadway (lower)', dx: 185, n0: -30, n1: 13.5, w: 26 },
  { name: 'Park', dx: 255, n0: 8, n1: 120, w: 34 },
  { name: 'Lexington', dx: 395, n0: 21, n1: 120, w: 26 },
  { name: '3rd', dx: 555, n0: -1, n1: 120, w: 30 },
  { name: '2nd', dx: 815, n0: -1, n1: 120, w: 30 },
  { name: '1st', dx: 1075, n0: -1, n1: 120, w: 30 },
  { name: 'A', dx: 1255, n0: -1, n1: 14, w: 26 },
  { name: 'B', dx: 1420, n0: -1, n1: 14, w: 26 },
  { name: 'C', dx: 1590, n0: -1, n1: 14, w: 26 },
  { name: 'D', dx: 1760, n0: -1, n1: 8, w: 26 },
].map(a => ({ ...a, x: FIFTH_X + a.dx }));

// Broadway's diagonal through the grid above Union Square (grid x, street number).
export const BROADWAY = [[185, 13.5], [130, 17], [0, 23], [-280, 34], [-420, 44], [-490, 50], [-565, 59]]
  .map(([dx, n]) => new THREE.Vector2(FIFTH_X + dx, streetZ(n)));

// Two-way crosstown streets are wider.
export const WIDE_STREETS = [14, 23, 34, 42, 57, 59];

// Shorelines (lat, lon), traced coarsely.
const MANHATTAN_LL = [
  [40.7003, -74.0160], [40.7046, -74.0190], [40.7110, -74.0168], [40.7188, -74.0135], [40.7280, -74.0110],
  [40.7380, -74.0100], [40.7470, -74.0090], [40.7560, -74.0050], [40.7680, -73.9960], [40.7800, -73.9880],
  [40.7950, -73.9780], [40.8100, -73.9640], [40.8300, -73.9500], [40.8500, -73.9450], [40.8700, -73.9300],
  [40.8780, -73.9200], [40.8700, -73.9100], [40.8500, -73.9300], [40.8200, -73.9330], [40.8000, -73.9280],
  [40.7850, -73.9400], [40.7720, -73.9450], [40.7600, -73.9580], [40.7500, -73.9680], [40.7400, -73.9730],
  [40.7320, -73.9740], [40.7250, -73.9710], [40.7170, -73.9740], [40.7110, -73.9780], [40.7090, -73.9900],
  [40.7060, -73.9980], [40.7030, -74.0060], [40.7010, -74.0110],
];
const BROOKLYN_LL = [ // East River shore of Brooklyn/Queens, closed far to the east
  [40.6500, -74.0300], [40.6800, -74.0180], [40.6950, -74.0010], [40.7000, -73.9960], [40.7030, -73.9900],
  [40.7040, -73.9800], [40.7020, -73.9720], [40.7080, -73.9690], [40.7130, -73.9670], [40.7220, -73.9610],
  [40.7350, -73.9600], [40.7430, -73.9585], [40.7550, -73.9500], [40.7700, -73.9370], [40.7850, -73.9200],
  [40.7900, -73.8500], [40.6000, -73.8500], [40.6000, -74.0300],
];
const NJ_LL = [
  [40.6600, -74.0600], [40.6900, -74.0480], [40.7000, -74.0350], [40.7150, -74.0330], [40.7270, -74.0300],
  [40.7450, -74.0250], [40.7600, -74.0220], [40.7800, -74.0060], [40.8000, -73.9900], [40.8500, -73.9600],
  [40.8800, -73.9400], [40.8800, -74.1500], [40.6600, -74.1500],
];
const ROOSEVELT_LL = [[40.7520, -73.9600], [40.7560, -73.9585], [40.7700, -73.9440], [40.7680, -73.9425], [40.7540, -73.9570]];

const toPoly = ll => ll.map(([a, b]) => geo(a, b));
export const MANHATTAN = toPoly(MANHATTAN_LL);
export const BROOKLYN = toPoly(BROOKLYN_LL);
export const NEW_JERSEY = toPoly(NJ_LL);
export const ROOSEVELT = toPoly(ROOSEVELT_LL);

export function inPoly(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > z) !== (b.y > z) && x < (b.x - a.x) * (z - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
export function landAt(x, z) {
  if (inPoly(MANHATTAN, x, z)) return 'mn';
  if (inPoly(BROOKLYN, x, z)) return 'bk';
  if (inPoly(NEW_JERSEY, x, z)) return 'nj';
  if (inPoly(ROOSEVELT, x, z)) return 'ri';
  return null;
}

// Deterministic RNG so the city is the same every visit.
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// The apartment: floor 44. World y of the finished floor.
export const FLOOR_Y = 148;
export const STOREY = 3.3;

// Uniforms shared (by reference) across every custom shader.
export const U = {
  uTime: { value: 0 },
  uFogColor: { value: new THREE.Color(0.060, 0.043, 0.042) },
  uFogDensity: { value: 0.00034 },
  uCloudBase: { value: 405 },
  uCloudColor: { value: new THREE.Color(0.105, 0.072, 0.066) },
  uFlash: { value: 0 },
  uFlashPos: { value: new THREE.Vector3(3000, 600, -4000) },
  uPixelAngle: { value: 0.001 },
  uGust: { value: 0 },
  uWind: { value: new THREE.Vector2(1.6, 0.6) },
  uRain: { value: 1 },
};

export const GLSL_COMMON = /* glsl */`
uniform float uTime;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uCloudBase;
uniform vec3 uCloudColor;
uniform float uFlash;
uniform vec3 uFlashPos;
uniform float uPixelAngle;
uniform float uGust;
uniform vec2 uWind;
uniform float uRain;
float hash11(float p){ p = fract(p*.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float hash13(vec3 p3){ p3 = fract(p3*.1031); p3 += dot(p3, p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3 += dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),u.x), mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),u.x),u.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.03+vec2(17.1,9.2); a*=.5; } return s; }
float fogAmount(vec3 wp, out float cloudMix){
  vec3 d = wp - cameraPosition; float L = length(d);
  // rain bands drifting across the city thicken the haze in patches
  float band = vnoise(wp.xz*0.0009 + uWind*uTime*0.004);
  float od = uFogDensity * L * (0.75 + 0.6*band + 0.35*uGust);
  float ymin = min(cameraPosition.y, wp.y), ymax = max(cameraPosition.y, wp.y), dy = max(ymax-ymin, 0.001);
  float b1 = uCloudBase - 110.0, b2 = uCloudBase + 20.0;
  float f1 = ymax > b1 ? clamp((ymax - max(b1, ymin))/dy, 0., 1.) : 0.;
  float f2 = ymax > b2 ? clamp((ymax - max(b2, ymin))/dy, 0., 1.) : 0.;
  od += L * (0.0016*f1 + 0.010*f2);
  cloudMix = clamp(f1*0.5 + f2, 0., 1.);
  return 1.0 - exp(-od);
}
vec3 fogColorAt(float cloudMix){ return mix(uFogColor, uCloudColor, cloudMix) * (1.0 + uFlash*3.0); }
vec3 applyFog(vec3 col, vec3 wp){ float cm; float f = fogAmount(wp, cm); return mix(col, fogColorAt(cm), f); }
`;

// Wrap a custom shader so it plays well with three's log depth buffer and colour pipeline.
export function cityShader({ vertex, fragment, uniforms = {}, ...opts }) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, ...uniforms },
    vertexShader: `#include <common>\n#include <logdepthbuf_pars_vertex>\n${GLSL_COMMON}\n${vertex}`,
    fragmentShader: `#include <common>\n#include <logdepthbuf_pars_fragment>\n${GLSL_COMMON}\n${fragment}`,
    ...opts,
  });
}

// Linear-light colour from a colour temperature (K), good enough for lamps and windows.
export function kelvin(k) {
  const t = k / 100; let r, g, b;
  if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.12; b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04; }
  else { r = 329.7 * Math.pow(t - 60, -0.1332); g = 288.12 * Math.pow(t - 60, -0.0755); b = 255; }
  const c = new THREE.Color(Math.min(255, Math.max(0, r)) / 255, Math.min(255, Math.max(0, g)) / 255, Math.min(255, Math.max(0, b)) / 255);
  return c.convertSRGBToLinear();
}
