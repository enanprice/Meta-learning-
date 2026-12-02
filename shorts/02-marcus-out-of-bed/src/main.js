// Renderer, post-processing and the frame function. window.renderFrame(t) -> JPEG data URL.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { hdr } from './lib.js';
import { buildTent } from './tent.js';
import { buildWorld } from './world.js';
import { buildMarcus } from './marcus.js';
import { buildShots } from './shots.js';

const W = 1080, H = 1920;
const gl = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const camera = new THREE.PerspectiveCamera(35, W / H, .02, 2000);

// post: scene -> depth of field -> bloom -> tone map -> grade (grain, vignette, tint, halation)
// 4x multisampled HDR target: clean edges on stakes, ropes and statue silhouettes
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 })); composer.setPixelRatio(1); composer.setSize(W, H);
const renderPass = new RenderPass(new THREE.Scene(), camera); composer.addPass(renderPass);
const bokeh = new BokehPass(new THREE.Scene(), camera, { focus: 2, aperture: .002, maxblur: .006 }); composer.addPass(bokeh);
const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), .35, .6, .85); composer.addPass(new OutputPass());
composer.addPass(bloom); // after tone mapping, so the threshold is in display terms
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: .55 }, uTint: { value: new THREE.Color(1, 1, 1) }, uLift: { value: new THREE.Color(0, 0, 0) }, uGrain: { value: .05 }, uFade: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime,uVig,uGrain,uFade; uniform vec3 uTint,uLift; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec2 uv=vUv; vec2 d = uv-.5; float r = length(d*vec2(1.,1.6));
      vec3 c; c.r = texture2D(tDiffuse, uv - d*0.0016).r; c.g = texture2D(tDiffuse, uv).g; c.b = texture2D(tDiffuse, uv + d*0.0016).b;
      c = c*uTint + uLift*(1.-c);
      c *= mix(1., smoothstep(1.05, .25, r), uVig);
      float g = h(uv*vec2(1080.,1920.) + fract(uTime*7.13)*100.) - .5; c += g*uGrain*(1.2-dot(c,vec3(.33)));
      c *= 1.-uFade; gl_FragColor = vec4(c,1.); }`,
});
composer.addPass(grade);

const ENV = {};
const pmrem = new THREE.PMREMGenerator(renderer);
async function env(name) { if (ENV[name]) return ENV[name]; const t = await hdr(`assets/hdri/${name}.hdr`); ENV[name] = { bg: t, env: pmrem.fromEquirectangular(t).texture }; return ENV[name]; }

const out = document.getElementById('out'), octx = out.getContext('2d');
let SETS, SHOTS;
async function init() {
  await document.fonts.load('600 60px "Cormorant Garamond"'); await document.fonts.load('italic 500 60px "Cormorant Garamond"'); await document.fonts.load('40px "GFS Didot"', 'ἐγείρομαι');
  const [tent, world, marcus] = await Promise.all([buildTent(), buildWorld(), buildMarcus()]);
  for (const n of ['qwantani_night_puresky', 'qwantani_dawn_puresky', 'kloppenheim_06_puresky', 'snowy_field']) await env(n);
  SETS = { tent, world, marcus }; SHOTS = buildShots(SETS, ENV); window.SETS = SETS;
  window.SHOTLIST = SHOTS.list.map(s => ({ name: s.name, s: +s.s.toFixed(3), e: +s.e.toFixed(3) }));
  window.DURATION = SHOTS.duration;
  // compile shaders for every set once so the first frame of each shot is not slow
  for (const s of SHOTS.list) { s.apply(s.s + .01, { camera, renderer, renderPass, bokeh, bloom, grade }); renderer.compile(renderPass.scene, camera); }
  window.ready = true;
}
function renderFrame(t) {
  const shot = SHOTS.at(t);
  shot.apply(t, { camera, renderer, renderPass, bokeh, bloom, grade });
  if (window.DBGCAM) { const c = window.DBGCAM; camera.position.set(c[0], c[1], c[2]); camera.lookAt(c[3], c[4], c[5]); camera.fov = c[6] || 40; camera.updateProjectionMatrix(); bokeh.enabled = false; }
  if (renderPass.scene === SETS.tent.scene) { camera.updateMatrixWorld(); SETS.tent.breathAfterCamera(camera.position); }
  bokeh.scene = renderPass.scene; bokeh.camera = camera;
  grade.uniforms.uTime.value = t;
  const D = window.DBG || {}; if (D.nobloom) bloom.strength = 0; if (D.nosnow && SETS.world.flakes) SETS.world.flakes.visible = false; if (D.nobg) renderPass.scene.background = null; if (D.exp) renderer.toneMappingExposure = D.exp;
  composer.render(); if (SETS.world.flakes) SETS.world.flakes.visible = true;
  octx.drawImage(gl, 0, 0);
  SHOTS.overlay(octx, t);
  return out.toDataURL('image/jpeg', .94);
}
window.renderFrame = renderFrame;
window.preview = t => { renderFrame(t); };
init().catch(e => { console.error(e); window.initError = String(e && e.stack || e); });
