// Point lights seen from far away (street lamps, signals, aircraft beacons, bridge necklaces)
// and their smeared reflections on wet asphalt. Both draw additively in the opaque queue
// so they still show through the refracting window glass.
import * as THREE from 'three';
import { cityShader } from './common.js';

const GLOW_VERT = /* glsl */`
attribute vec3 aPos; attribute vec4 aCol; attribute vec4 aAnim;
varying vec2 vUv; varying vec3 vCol;
void main(){
  vec3 col = aCol.rgb; float size = aCol.a; float type = aAnim.x;
  if (type > 0.5 && type < 1.5) {            // aircraft warning blink
    float ph = fract(uTime / aAnim.y + aAnim.z);
    col *= smoothstep(0.0, 0.06, ph) * smoothstep(0.5, 0.38, ph);
  } else if (type > 1.5 && type < 2.5) {     // traffic signal, 90 s cycle with green wave offset
    float t = mod(uTime - aAnim.y, 90.0);
    vec3 g = vec3(0.10, 1.0, 0.55), y = vec3(1.0, 0.50, 0.02), r = vec3(1.0, 0.035, 0.02);
    vec3 c;
    if (aAnim.z < 0.5) c = t < 50.0 ? g : (t < 53.0 ? y : r);
    else c = t < 53.0 ? r : (t < 87.0 ? g : y);
    col *= c;
  } else if (type > 2.5 && type < 3.5) {     // flame / old lamp flicker
    col *= 0.82 + 0.1*sin(uTime*11.0 + aAnim.z*30.0) + 0.08*sin(uTime*23.0 + aAnim.z*7.0);
  } else if (type > 3.5 && type < 4.5) {     // strobe
    float ph = fract(uTime / aAnim.y + aAnim.z);
    col *= exp(-ph * 30.0) * 6.0 + 0.02;
  } else if (type > 4.5 && type < 5.5) {     // slow breathing (spire beacons)
    col *= 0.6 + 0.4 * sin(uTime * aAnim.y + aAnim.z);
  }
  vec4 mv = viewMatrix * vec4(aPos, 1.0);
  float dist = max(-mv.z, 0.01);
  float pix = dist * uPixelAngle;
  float s = max(size, pix * 2.2);
  float e = (size * size) / (s * s);
  float cm; float f = fogAmount(aPos, cm);
  // rain scatters light into a soft halo that grows with distance
  float halo = 5.0 + min(dist * 0.004, 5.0);
  mv.xy += position.xy * s * halo;
  vUv = position.xy * halo;
  vCol = col * e * (1.0 - f);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;
const GLOW_FRAG = /* glsl */`
varying vec2 vUv; varying vec3 vCol;
void main(){
  #include <logdepthbuf_fragment>
  float r = length(vUv);
  float core = smoothstep(0.5, 0.0, r);
  float halo = exp(-r * 1.25) * 0.05 + exp(-r * 0.45) * 0.008;
  gl_FragColor = vec4(vCol * (core * core * 1.6 + halo), 1.0);
}`;

export class GlowPoints {
  constructor() { this.pos = []; this.col = []; this.anim = []; }
  add(x, y, z, color, intensity, size, type = 0, a = 0, b = 0, c = 0) {
    this.pos.push(x, y, z);
    this.col.push(color.r * intensity, color.g * intensity, color.b * intensity, size);
    this.anim.push(type, a, b, c);
  }
  get count() { return this.pos.length / 3; }
  build() {
    const g = new THREE.InstancedBufferGeometry();
    const q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index; g.attributes.position = q.attributes.position;
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('aCol', new THREE.InstancedBufferAttribute(new Float32Array(this.col), 4));
    g.setAttribute('aAnim', new THREE.InstancedBufferAttribute(new Float32Array(this.anim), 4));
    g.instanceCount = this.count;
    const m = cityShader({ vertex: GLOW_VERT, fragment: GLOW_FRAG, blending: THREE.AdditiveBlending, depthWrite: false, transparent: false });
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.renderOrder = 10;
    return mesh;
  }
}

// Reflections of lights in wet streets: a soft streak on the ground that points at the viewer,
// centred where the mirror image would be (distance * h_light / (h_eye + h_light)).
const STREAK_VERT = /* glsl */`
attribute vec3 aPos; attribute vec4 aCol; attribute vec4 aAnim; // aAnim.x = light height, .y = width, .z = type
varying vec2 vUv; varying vec3 vCol;
void main(){
  vec2 to = cameraPosition.xz - aPos.xz;
  float D = length(to); vec2 dir = to / max(D, 0.001);
  vec2 side = vec2(-dir.y, dir.x);
  float hL = aAnim.x, hC = max(cameraPosition.y - aPos.y, 1.0);
  float c0 = D * hL / (hC + hL);
  float len = c0 * 1.4 + 2.5;
  vec3 wp = aPos + vec3(side * position.x * aAnim.y + dir * (c0 + position.y * len), 0.0);
  vec3 col = aCol.rgb;
  if (aAnim.z > 1.5 && aAnim.z < 2.5) {
    float t = mod(uTime - aCol.a, 90.0);
    col *= aAnim.w < 0.5 ? (t < 50.0 ? vec3(0.1,1.0,0.55) : t < 53.0 ? vec3(1.0,0.5,0.02) : vec3(1.0,0.035,0.02))
                         : (t < 53.0 ? vec3(1.0,0.035,0.02) : t < 87.0 ? vec3(0.1,1.0,0.55) : vec3(1.0,0.5,0.02));
  }
  // grazing views reflect more (Fresnel), steep views from the tower reflect little
  float cosT = hC / sqrt(hC*hC + D*D);
  float F = 0.03 + 0.97 * pow(1.0 - cosT, 5.0);
  float cm; float f = fogAmount(wp, cm);
  vCol = col * F * (1.0 - f);
  vUv = vec2(position.x * 2.0, position.y * 2.0);
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;
const STREAK_FRAG = /* glsl */`
varying vec2 vUv; varying vec3 vCol;
void main(){
  #include <logdepthbuf_fragment>
  float a = exp(-vUv.x*vUv.x * 4.0) * exp(-vUv.y*vUv.y * 2.2);
  gl_FragColor = vec4(vCol * a, 1.0);
}`;

export class Streaks {
  constructor() { this.pos = []; this.col = []; this.anim = []; }
  add(x, y, z, color, intensity, lightH, width, type = 0, offset = 0, which = 0) {
    this.pos.push(x, y, z);
    this.col.push(color.r * intensity, color.g * intensity, color.b * intensity, offset);
    this.anim.push(lightH, width, type, which);
  }
  build() {
    const g = new THREE.InstancedBufferGeometry();
    const q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index; g.attributes.position = q.attributes.position;
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('aCol', new THREE.InstancedBufferAttribute(new Float32Array(this.col), 4));
    g.setAttribute('aAnim', new THREE.InstancedBufferAttribute(new Float32Array(this.anim), 4));
    g.instanceCount = this.pos.length / 3;
    const m = cityShader({ vertex: STREAK_VERT, fragment: STREAK_FRAG, blending: THREE.AdditiveBlending, depthWrite: false, transparent: false });
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.renderOrder = 9;
    return mesh;
  }
}
