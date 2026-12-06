import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { U, FLOOR_Y, FIFTH_X, streetZ } from './common.js';
import { GlowPoints, Streaks } from './glow.js';
import { buildCity } from './city.js';
import { buildLandmarks } from './landmarks.js';
import { buildTraffic } from './traffic.js';
import { makeTextures } from './textures.js';
import { buildApartment } from './interior.js';
import { buildRain, buildDrips, buildSplashes, BALC } from './rain.js';
import { Soundscape } from './audio.js';

{
  const $ = id => document.getElementById(id);
  const ui = { overlay: $('overlay'), bar: $('bar'), status: $('status'), enter: $('enter'), hint: $('hint'), toast: $('toast'), cross: $('cross') };
  const setStatus = (msg, p) => { ui.status.textContent = msg; if (p !== undefined) ui.bar.style.width = (p * 100).toFixed(0) + '%'; };
  const tick = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));

  // ---------- renderer ----------
  const canvas = $('c');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
  } catch (e) {
    setStatus('WebGL 2 is not available in this browser, so the scene can\'t run here.');
    throw e;
  }
  let quality = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(quality);
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(U.uFogColor.value, U.uFogDensity.value);
  // three's built-in fog is exp²; ours is plain exponential, which is what rain actually does.
  THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace('1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth )', '1.0 - exp( - fogDensity * vFogDepth )');

  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.03, 26000);
  const player = { x: -3.6, z: 8.6, yaw: 0.08, pitch: 0.02, vx: 0, vz: 0, bob: 0, stepPhase: 0 };
  const EYE = 1.66;

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth * quality, innerHeight * quality, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.32, 0.45, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const finish = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(innerWidth, innerHeight) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; uniform vec2 uRes; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime * 3.1) * 43758.5453); }
      void main(){
        vec2 c = vUv - 0.5;
        float r2 = dot(c, c);
        vec2 off = c * r2 * 0.0045;
        vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
        col *= 1.0 - r2 * 0.55;
        float g = h(vUv * uRes) - 0.5;
        col += g * 0.022 * (1.0 - col * 0.6);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  composer.addPass(finish);

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(quality);
    renderer.setSize(w, h);
    composer.setPixelRatio(quality);
    composer.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    finish.uniforms.uRes.value.set(w * quality, h * quality);
    U.uPixelAngle.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (h * quality);
  }
  addEventListener('resize', resize);
  resize();

  // ---------- build ----------
  let city, marks, traffic, apt, rain, drips, splashes;
  const audio = new Soundscape();
  async function build() {
    setStatus('Painting surfaces', 0.02); await tick();
    const jobs = 19; let done = 0;
    const T = await makeTextures(renderer, async k => { done++; setStatus('Painting surfaces: ' + k, 0.02 + 0.3 * done / jobs); await tick(); });
    setStatus('Raising the landmarks', 0.34); await tick();
    const glow = new GlowPoints(), streaks = new Streaks();
    marks = buildLandmarks(scene, glow, streaks);
    setStatus('Building Manhattan, block by block', 0.42); await tick();
    city = buildCity(scene, marks.exclusions, glow, streaks);
    setStatus(`${city.buildingCount.toLocaleString()} building masses. Lighting the streets`, 0.6); await tick();
    scene.add(glow.build(), streaks.build());
    setStatus('Putting cars on the avenues', 0.66); await tick();
    traffic = buildTraffic(scene, city.regionOf);
    setStatus('Furnishing the apartment', 0.72); await tick();
    apt = buildApartment(scene, T);
    setStatus('Starting the rain', 0.84); await tick();
    rain = buildRain(scene);
    drips = buildDrips(apt.dripPoints); scene.add(drips.mesh);
    splashes = buildSplashes(apt.splashZones); scene.add(splashes.mesh);
    setStatus('Compiling shaders', 0.88); await tick();
    placeCamera();
    renderer.compile(scene, camera);
    setStatus('Catching reflections', 0.94); await tick();
    captureEnvironment();
    renderer.shadowMap.needsUpdate = true;
    setStatus('Ready. It\'s 11:47 pm and it\'s pouring.', 1);
    ui.enter.disabled = false;
    ui.enter.textContent = 'Step inside';
  }

  // Reflections: a cube map from the middle of the living room, filtered for every roughness.
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null;
  const envMats = new Set();
  function captureEnvironment() {
    const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
    const cc = new THREE.CubeCamera(0.05, 26000, cubeRT);
    cc.position.set(-5, FLOOR_Y + 1.5, 6);
    scene.add(cc);
    const prevEnv = scene.environment; scene.environment = null;
    for (const m of envMats) m.envMap = null;
    // Point sprites are sized for the player's camera; in a 90° cube face they'd balloon and
    // flood every reflection with orange. Leave them, the rain and the glow out of the capture.
    const hidden = [];
    scene.traverse(o => {
      if (!o.visible || o === cc) return;
      const m = o.material;
      if (o.isPoints || o.renderOrder >= 9 || (m && !Array.isArray(m) && m.blending === THREE.AdditiveBlending)) { o.visible = false; hidden.push(o); }
    });
    cc.update(renderer, scene);
    for (const o of hidden) o.visible = true;
    scene.remove(cc);
    for (const m of envMats) m.envMap = envRT ? envRT.texture : null;
    const old = envRT;
    envRT = pmrem.fromCubemap(cubeRT.texture);
    // Hand the map to each material directly: three ignores a material's own envMapIntensity
    // when it only inherits scene.environment, and the ceiling and walls need theirs.
    scene.traverse(o => {
      if (!o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!m.isMeshStandardMaterial) continue;
        if (m.envMap === null) { m.needsUpdate = true; envMats.add(m); }
        if (envMats.has(m)) m.envMap = envRT.texture;
      }
    });
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.9;
    if (old) old.dispose();
    cubeRT.dispose();
  }

  // ---------- input ----------
  const keys = {};
  let locked = false, started = false;
  addEventListener('keydown', e => {
    keys[e.code] = true;
    if (!started) return;
    if (e.code === 'KeyE') useNearest();
    if (e.code === 'KeyL') toggleLamps();
    if (e.code === 'KeyC') toast('Empire State Building: ' + marks.cycleESB());
    if (e.code === 'KeyM') { audio.setMuted(!audio.muted); toast(audio.muted ? 'Sound off' : 'Sound on'); }
    if (e.code === 'KeyQ') { quality = quality > 1 ? 0.75 : quality > 0.7 ? Math.min(devicePixelRatio || 1, 1.5) : 1; resize(); toast('Render scale ' + quality.toFixed(2)); }
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  // Pointer lock can be refused (some embedded viewers sandbox it). Then drag to look instead.
  let dragLook = false;
  function tryLock() {
    if (dragLook || !canvas.requestPointerLock) { dragLook = true; return; }
    try {
      const p = canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => { dragLook = true; ui.overlay.classList.remove('paused'); toast('Drag with the mouse to look around'); });
    } catch { dragLook = true; }
  }
  document.addEventListener('pointerlockerror', () => { if (!dragLook) { dragLook = true; ui.overlay.classList.remove('paused'); toast('Drag with the mouse to look around'); } });
  document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; ui.overlay.classList.toggle('paused', !locked && started && !touch && !dragLook); });
  addEventListener('mousemove', e => {
    if (dragLook && started && (e.buttons & 1)) {
      player.yaw -= e.movementX * 0.004; player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch - e.movementY * 0.004));
      return;
    }
    if (!locked) return;
    player.yaw -= e.movementX * 0.0021; player.pitch -= e.movementY * 0.0021;
    player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch));
  });
  canvas.addEventListener('click', () => { if (started && !locked && !touch && !dragLook) tryLock(); });

  // touch: left half moves, right half looks, two-finger tap uses
  let touch = false; const tmove = { id: null, x0: 0, y0: 0, x: 0, y: 0 }, tlook = { id: null, x: 0, y: 0 };
  addEventListener('touchstart', e => {
    if (!started) return; touch = true;
    for (const t of e.changedTouches) {
      if (t.clientX < innerWidth / 2 && tmove.id === null) Object.assign(tmove, { id: t.identifier, x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY });
      else if (tlook.id === null) Object.assign(tlook, { id: t.identifier, x: t.clientX, y: t.clientY });
    }
    if (e.touches.length === 2 && tmove.id === null) useNearest();
  }, { passive: true });
  addEventListener('touchmove', e => {
    for (const t of e.changedTouches) {
      if (t.identifier === tmove.id) { tmove.x = t.clientX; tmove.y = t.clientY; }
      if (t.identifier === tlook.id) { player.yaw -= (t.clientX - tlook.x) * 0.005; player.pitch = Math.max(-1.4, Math.min(1.4, player.pitch - (t.clientY - tlook.y) * 0.005)); tlook.x = t.clientX; tlook.y = t.clientY; }
    }
  }, { passive: true });
  addEventListener('touchend', e => { for (const t of e.changedTouches) { if (t.identifier === tmove.id) tmove.id = null; if (t.identifier === tlook.id) tlook.id = null; } }, { passive: true });

  ui.enter.addEventListener('click', async () => {
    if (!apt) return;
    ui.enter.disabled = true;
    if (!audio.ready) {
      ui.enter.textContent = 'Tuning the rain…';
      try { await audio.start(k => { ui.enter.textContent = 'Synthesizing ' + k + '…'; }); } catch (e) { console.warn('audio failed', e); }
    }
    started = true;
    ui.overlay.classList.add('hidden');
    ui.cross.hidden = false;
    if (!('ontouchstart' in window)) tryLock();
    ui.enter.disabled = false; ui.enter.textContent = 'Back to the window';
  });
  ui.overlay.addEventListener('click', e => { if (started && e.target === ui.overlay) { ui.overlay.classList.remove('paused'); tryLock(); } });

  let toastT = 0;
  function toast(msg) { ui.toast.textContent = msg; ui.toast.classList.add('on'); toastT = 2.6; }

  function toggleLamps() {
    const anyOn = apt.lamps.some(l => l.light && l.on);
    for (const l of apt.lamps) {
      if (!l.light) continue;
      l.on = !anyOn;
      l.light.intensity = l.on ? l.power : 0;
      if (l.mesh?.material?.emissiveIntensity !== undefined && l.emissive) l.mesh.material.emissiveIntensity = l.on ? l.emissive : 0;
      if (l.basic) l.mesh.visible = l.on;
    }
    audio.click(new THREE.Vector3(camera.position.x, camera.position.y, camera.position.z));
    toast(anyOn ? 'Lights off. Let your eyes adjust' : 'Lights on');
    captureEnvironment();
    renderer.shadowMap.needsUpdate = true;
  }

  function nearestInteract() {
    let best = null, bd = 2.4;
    const f = new THREE.Vector3(); camera.getWorldDirection(f);
    for (const it of apt.interact) {
      const p = it.pos.clone(); p.y += FLOOR_Y;
      const d = p.distanceTo(camera.position);
      const dir = p.clone().sub(camera.position).normalize();
      if (d < bd && dir.dot(f) > 0.35) { bd = d; best = it; }
    }
    return best;
  }
  function useNearest() {
    const it = nearestInteract();
    if (!it) return;
    if (it.kind === 'door') {
      it.door.target = it.door.target > 0.5 ? 0 : 1;
      audio.door(it.door.target > 0.5, new THREE.Vector3(0, FLOOR_Y + 1.2, it.door.z0));
    }
  }

  // ---------- movement & collisions ----------
  const RAD = 0.24;
  function collide(x, z) {
    for (let it = 0; it < 3; it++) {
      for (let i = 0; i < apt.colliders.length; i++) {
        const c = apt.colliders[i];
        if (!c) continue;
        const door = apt.doors.find(d => d.collider === i);
        if (door && door.open > 0.65) continue;
        const cx = Math.max(c[0], Math.min(x, c[2])), cz = Math.max(c[1], Math.min(z, c[3]));
        const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
        if (d2 < RAD * RAD) {
          if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (RAD - d) / d; x += dx * k; z += dz * k; }
          else { // centre inside the box: push out the short way
            const l = x - c[0], r = c[2] - x, u = z - c[1], b = c[3] - z, m = Math.min(l, r, u, b);
            if (m === l) x = c[0] - RAD; else if (m === r) x = c[2] + RAD; else if (m === u) z = c[1] - RAD; else z = c[3] + RAD;
          }
        }
      }
    }
    const B = apt.bounds;
    x = Math.max(B.x0 + RAD, Math.min(B.x1 - RAD, x)); z = Math.max(B.z0 + RAD, Math.min(B.z1 - RAD, z));
    return [x, z];
  }
  function surfaceAt(x, z) {
    if (!apt.inside(x, z)) {
      const edge = Math.min(BALC.x1 - x, z - BALC.z0, BALC.z1 - z);
      return edge < 0.9 ? 'wet' : 'wet';
    }
    if (x > -4.7 && x < -1.3 && z > 1.9 && z < 6.5) return 'rug';
    if (x < -9.6 && x > -12.1 && z > 18.7 && z < 22.3) return 'rug';
    return 'wood';
  }
  function updatePlayer(dt) {
    let fx = 0, fz = 0;
    if (keys.KeyW || keys.ArrowUp) fz -= 1;
    if (keys.KeyS || keys.ArrowDown) fz += 1;
    if (keys.KeyA || keys.ArrowLeft) fx -= 1;
    if (keys.KeyD || keys.ArrowRight) fx += 1;
    if (tmove.id !== null) { fx += (tmove.x - tmove.x0) / 60; fz += (tmove.y - tmove.y0) / 60; }
    const len = Math.hypot(fx, fz); if (len > 1) { fx /= len; fz /= len; }
    const speed = (keys.ShiftLeft || keys.ShiftRight) ? 2.4 : 1.35;
    const s = Math.sin(player.yaw), c = Math.cos(player.yaw);
    const wx = (fx * c + fz * s) * speed, wz = (-fx * s + fz * c) * speed;
    const k = 1 - Math.exp(-dt * 9);
    player.vx += (wx - player.vx) * k; player.vz += (wz - player.vz) * k;
    const [nx, nz] = collide(player.x + player.vx * dt, player.z + player.vz * dt);
    const moved = Math.hypot(nx - player.x, nz - player.z);
    player.x = nx; player.z = nz;
    const sp = moved / Math.max(dt, 1e-4);
    // head bob and footsteps, one step every ~0.62 m
    const prev = player.stepPhase;
    player.stepPhase += moved / 0.62 * Math.PI;
    if (Math.floor(prev / Math.PI) !== Math.floor(player.stepPhase / Math.PI) && sp > 0.3) {
      audio.footstep(surfaceAt(player.x, player.z), new THREE.Vector3(player.x, FLOOR_Y + 0.05, player.z));
    }
    const amp = Math.min(1, sp / 1.4);
    player.bob += (amp - player.bob) * Math.min(1, dt * 6);
    const bobY = Math.abs(Math.sin(player.stepPhase)) * 0.028 * player.bob - 0.014 * player.bob;
    const sway = Math.sin(player.stepPhase) * 0.012 * player.bob;
    camera.position.set(player.x + Math.cos(player.yaw) * sway, FLOOR_Y + EYE + bobY, player.z - Math.sin(player.yaw) * sway);
    camera.rotation.set(player.pitch, player.yaw, Math.sin(player.stepPhase) * 0.004 * player.bob, 'YXZ');
  }
  function placeCamera() { updatePlayer(0.016); camera.updateMatrixWorld(); }

  // ---------- weather ----------
  let gust = 0, nextFlash = 25 + Math.random() * 30, flashSeq = null;
  function weather(dt, t) {
    gust = Math.max(0, Math.min(1, 0.35 + 0.35 * Math.sin(t * 0.13) * Math.sin(t * 0.071 + 1) + 0.25 * Math.sin(t * 0.37 + 2) * Math.sin(t * 0.23)));
    U.uGust.value = gust;
    U.uWind.value.set(1.4 + gust * 2.2, 0.5 + gust * 0.9);
    U.uRain.value = 0.85 + 0.15 * Math.sin(t * 0.05);
    if (t > nextFlash) {
      nextFlash = t + 35 + Math.random() * 80;
      const ang = Math.random() * Math.PI * 2, dist = 2200 + Math.random() * 7000;
      U.uFlashPos.value.set(Math.cos(ang) * dist, 600, Math.sin(ang) * dist - 1000);
      flashSeq = { t0: t, pulses: [[0, 1], [0.08, 0.35], [0.16, 0.9], [0.32, 0.5], [0.6, 0.25]].slice(0, 2 + (Math.random() * 4 | 0)), dist };
      setTimeout(() => audio.thunder(dist), dist / 343 * 1000);
    }
    let f = 0;
    if (flashSeq) {
      const a = t - flashSeq.t0;
      for (const [p, k] of flashSeq.pulses) if (a > p) f = Math.max(f, k * Math.exp(-(a - p) / 0.06));
      f *= Math.min(1, 3000 / flashSeq.dist);
      if (a > 2) flashSeq = null;
    }
    U.uFlash.value = f * 0.6;
    apt.flashLight.intensity = f * 2.2;
  }

  // ---------- audio scene description ----------
  const tmpF = new THREE.Vector3();
  function nearestOnSeg(px, pz, ax, az, bx, bz) {
    const vx = bx - ax, vz = bz - az; const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz)));
    return [ax + vx * t, az + vz * t];
  }
  function nearestOf(segs, x, z) {
    let best = null, bd = 1e9;
    for (const s of segs) { const [qx, qz] = nearestOnSeg(x, z, ...s); const d = Math.hypot(qx - x, qz - z); if (d < bd) { bd = d; best = [qx, qz]; } }
    return best;
  }
  const GLASS = [[-12.5, 0, 0, 0], [0, 0, 0, 26], [-12.5, 26, 0, 26]];
  const RAIL = [[2.1, -2.1, 2.1, 28.1], [-12.5, -2.1, 2.1, -2.1], [-12.5, 28.1, 2.1, 28.1]];
  const audioState = {
    pos: new THREE.Vector3(), fwd: new THREE.Vector3(), openness: 0, balcony: 0, gust: 0, rain: 1, nearPass: 0,
    glassPos: new THREE.Vector3(), glassPos2: new THREE.Vector3(), railPos: new THREE.Vector3(), puddlePos: new THREE.Vector3(),
    fridgePos: null, ptacPos: null,
    streetPoint: () => new THREE.Vector3(FIFTH_X + (Math.random() - 0.5) * 20, 1.2, (Math.random() - 0.6) * 500),
    sirenPath: () => {
      const options = [
        () => { const z0 = -1600, z1 = 1400; return { dur: 75, at: u => new THREE.Vector3(FIFTH_X + 4, 1.5, z0 + (z1 - z0) * u) }; },
        () => { const x0 = 1500, x1 = -1500, z = streetZ(14); return { dur: 70, at: u => new THREE.Vector3(x0 + (x1 - x0) * u, 1.5, z) }; },
        () => { const z0 = 1500, z1 = -1500, x = FIFTH_X - 280; return { dur: 80, at: u => new THREE.Vector3(x, 1.5, z0 + (z1 - z0) * u) }; },
      ];
      return options[(Math.random() * options.length) | 0]();
    },
  };
  function updateAudio(dt) {
    const x = player.x, z = player.z, inside = apt.inside(x, z);
    camera.getWorldDirection(tmpF);
    audioState.pos.copy(camera.position); audioState.fwd.copy(tmpF);
    let open = 0;
    for (const d of apt.doors) open = Math.max(open, d.open * Math.exp(-Math.hypot(x, z - d.z0) / 6));
    audioState.openness = inside ? Math.min(1, 0.0 + open * 0.85) : 1;
    audioState.balcony = inside ? open * 0.3 : 1;
    audioState.gust = gust; audioState.rain = U.uRain.value; audioState.nearPass = traffic.nearPass;
    const g = nearestOf(GLASS, x, z); audioState.glassPos.set(g[0], FLOOR_Y + 1.6, g[1]);
    const r = nearestOf(RAIL, x, z); audioState.railPos.set(r[0], FLOOR_Y + 1.1, r[1]);
    audioState.glassPos2.copy(inside ? audioState.glassPos : audioState.railPos).add(new THREE.Vector3(0, -0.6, 0));
    audioState.puddlePos.set(r[0] - Math.sign(r[0] - x) * 0.3, FLOOR_Y, r[1]);
    audioState.fridgePos = apt.fridgePos; audioState.ptacPos = apt.ptacPos;
    audio.update(dt, audioState);
  }

  // ---------- loop ----------
  let last = performance.now(), t = 0, fpsAcc = 0, fpsN = 0, autoQ = true;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    t += dt;
    U.uTime.value = t; finish.uniforms.uTime.value = t;
    if (!apt) return;
    if (started) updatePlayer(dt);
    let maxOpen = 0;
    for (const d of apt.doors) {
      const prev = d.open;
      d.open += Math.sign(d.target - d.open) * Math.min(Math.abs(d.target - d.open), dt / 1.0);
      const e = d.open * d.open * (3 - 2 * d.open);
      d.group.position.z = d.z0 - e * (d.w - 0.1);
      d.group.position.x = 0.04 + Math.min(1, d.open * 8) * 0.07;
      maxOpen = Math.max(maxOpen, d.open);
    }
    weather(dt, t);
    traffic.update(dt, t);
    marks.bridges.update(dt);
    apt.update(dt, t, gust, maxOpen);
    city.steam && (city.steam.mesh.visible = true);
    // lamps that light the rain and drips
    const lampsOn = apt.lamps.find(l => l.name === 'balcony light')?.on;
    const sc = apt.sconcePos;
    rain.setLamps([new THREE.Vector4(sc.x + 0.6, FLOOR_Y + 1.6, sc.z, lampsOn ? 3.5 : 0), new THREE.Vector4(0.8, FLOOR_Y + 1.6, apt.doors[1].z0, lampsOn ? 3 : 0), new THREE.Vector4(0, -1000, 0, 0)]);
    drips.uniforms.uLamp.value.set(sc.x + 0.6, FLOOR_Y + 1.6, sc.z, lampsOn ? 4 : 0);
    splashes.uniforms.uLamp.value.set(sc.x + 0.6, FLOOR_Y + 1.0, sc.z, lampsOn ? 4 : 0);
    if (started && audio.ready) {
      for (const e of drips.impacts(t)) {
        const d = Math.hypot(e.x - camera.position.x, e.yHit - camera.position.y, e.z - camera.position.z);
        if (d < 7) audio.drip(new THREE.Vector3(e.x, e.yHit, e.z), Math.min(1, 1.5 / (0.5 + d)));
      }
      updateAudio(dt);
    } else drips.impacts(t);
    // interaction hint
    if (started) {
      const it = nearestInteract();
      ui.hint.textContent = it ? (touch ? 'Two-finger tap: ' : 'E: ') + (it.door.target > 0.5 ? 'close ' : 'open ') + it.label.toLowerCase() : '';
    }
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) ui.toast.classList.remove('on'); }
    composer.render(dt);
    // automatic quality: if the first seconds run slowly, render fewer pixels
    if (started && autoQ) {
      fpsAcc += dt; fpsN++;
      if (fpsAcc > 4) {
        const fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0;
        if (fps < 28 && quality > 0.6) { quality = Math.max(0.6, quality * 0.8); resize(); toast('Lowered render scale to ' + quality.toFixed(2) + ' (Q to change)'); }
        else autoQ = false;
      }
    }
  }

  // test hook: lets a script stand somewhere and look somewhere
  window.__view = (x, z, yaw, pitch = 0) => { Object.assign(player, { x, z, yaw, pitch }); updatePlayer(0.001); };
  window.__state = () => ({ buildings: city?.buildingCount, cars: traffic?.count, started, quality });
  window.__dbg = { scene, bloom, finish, composer, renderer, camera, U, get apt() { return apt; }, get city() { return city; } };
  window.__toggle = (what) => { if (what === 'door') { apt.doors[0].target = 1; } if (what === 'lamps') toggleLamps(); };

  build().then(() => requestAnimationFrame(loop)).catch(e => { console.error(e); setStatus('Something broke while building the scene: ' + e.message); });
}
