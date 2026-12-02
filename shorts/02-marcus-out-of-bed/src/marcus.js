// Marcus as a living marble statue: a rigged body (Mixamo skeleton) in marble, with the scanned head of
// Marcus Aurelius mounted on the head bone. Posed procedurally: every pose is a set of world-space targets
// (pelvis position/orientation, ankles, hands, head direction) solved with aim constraints and two-bone IK.
import * as THREE from 'three';
import { model, texAsync, normalise, clamp, lerp, smooth, ease, vnoise } from './lib.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const qX = a => new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), a), qY = a => new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), a), qZ = a => new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), a);

export async function buildMarcus() {
  const [body, headSrc, mDiff, mNor] = await Promise.all([model('assets/models/body.glb'), model('assets/models/head.glb'), texAsync('assets/tex/marble_grey_diff.jpg', { srgb: true, repeat: [3, 3] }), texAsync('assets/tex/marble_01_nor.jpg', { repeat: [3, 3] })]);
  const root = new THREE.Group(); root.add(body);
  // marble everywhere; keep each garment's own normal map so the cloth folds stay sculpted
  const HIDE = new Set(['Object_8', 'Object_9', 'Object_13', 'Object_16', 'Object_17']); // eyes, teeth, hair, beard
  body.traverse(m => {
    if (!m.isMesh) return;
    if (HIDE.has(m.name)) { m.visible = false; return; }
    const old = m.material; const nm = old.normalMap || mNor;
    m.material = new THREE.MeshStandardMaterial({ color: 0xefe3d0, map: mDiff, normalMap: nm, roughness: .82, metalness: 0 });
    m.material.normalScale.set(old.normalMap ? 1.1 : .3, old.normalMap ? 1.1 : .3);
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  });
  body.updateMatrixWorld(true);
  const B = {}; body.traverse(o => { if (o.isBone) { const k = o.name.replace(/^mixamorig/, '').replace(/_\d+$/, ''); if (!B[k]) B[k] = o; } });
  const need = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'HeadTop_End', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand'];
  for (const n of need) if (!B[n]) throw new Error('missing bone ' + n);
  // bind-pose data
  const bind = {}; for (const [k, b] of Object.entries(B)) bind[k] = { q: b.getWorldQuaternion(new THREE.Quaternion()), p: b.getWorldPosition(new THREE.Vector3()), local: b.quaternion.clone() };
  const len = (a, b) => bind[a].p.distanceTo(bind[b].p);
  const L = { thigh: len('LeftUpLeg', 'LeftLeg'), shin: len('LeftLeg', 'LeftFoot'), upper: len('LeftArm', 'LeftForeArm'), fore: len('LeftForeArm', 'LeftHand'), hipToUpLeg: bind.LeftUpLeg.p.clone().sub(bind.Hips.p), hipToArm: bind.LeftArm.p.clone().sub(bind.Hips.p), hipToHead: bind.Head.p.clone().sub(bind.Hips.p) };

  // the scanned head: hide the body's own head by collapsing it, mount the scan on the head bone
  const head = normalise(headSrc, .345);
  head.traverse(m => { if (m.isMesh) { m.material.color.set(0xe6e4ea); m.material.roughness = .9; m.material.normalMap = mNor; m.material.normalScale.set(.18, .18); m.material.side = THREE.DoubleSide; m.castShadow = m.receiveShadow = true; } });
  head.position.copy(bind.Neck.p).add(V(0, -.07, .02)); root.add(head); head.updateMatrixWorld(true);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(.085, .045, 14, 28), new THREE.MeshStandardMaterial({ color: 0xeadfcc, map: mDiff, normalMap: mNor, roughness: .85 })); // the focale, a soldier's neck scarf
  scarf.rotation.x = Math.PI / 2; scarf.scale.set(1.15, 1.0, .75); scarf.position.copy(bind.Neck.p).add(V(0, -.035, .01)); scarf.castShadow = true; root.add(scarf);
  B.Neck.attach(scarf);
  // a reed pen in the right hand, placed in the bind pose and carried by the hand bone
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(.0035, .005, .2, 8), new THREE.MeshStandardMaterial({ color: 0x5a3c20, roughness: .6 }));
  pen.position.copy(bind.RightHand.p).add(V(-.08, -.02, .03)); pen.quaternion.setFromUnitVectors(V(0, 1, 0), V(.55, .75, -.35).normalize()); pen.castShadow = true; root.add(pen); B.RightHand.attach(pen); pen.visible = false;
  B.Head.scale.setScalar(.001); // the body's own head disappears inside the scan's neck
  const headBindWorld = head.matrixWorld.clone(); head.matrixAutoUpdate = false; // root stays at the world origin
  const bindHeadInv = new THREE.Matrix4().compose(bind.Head.p, bind.Head.q, V(1, 1, 1)).invert();
  const tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3();
  function setWorldQuat(bone, wq) { bone.parent.getWorldQuaternion(tmpQ); bone.quaternion.copy(tmpQ.invert().multiply(wq)); bone.updateMatrixWorld(true); }
  function setDelta(bone, name, dq) { setWorldQuat(bone, dq.clone().multiply(bind[name].q)); }
  function aim(bone, childBone, target) { // rotate bone so the child joint lands on the target direction
    const pb = bone.getWorldPosition(new THREE.Vector3()), pc = childBone.getWorldPosition(new THREE.Vector3());
    const a = pc.sub(pb).normalize(), b = target.clone().sub(pb).normalize(); if (a.lengthSq() < 1e-8 || b.lengthSq() < 1e-8) return;
    const d = new THREE.Quaternion().setFromUnitVectors(a, b); const wq = bone.getWorldQuaternion(new THREE.Quaternion()); setWorldQuat(bone, d.multiply(wq));
  }
  function ik(rootP, target, a, b, pole) { // knee/elbow position for a two-bone chain, bending toward `pole`
    const d = target.clone().sub(rootP); let dist = clamp(d.length(), Math.abs(a - b) + 1e-3, a + b - 1e-3); const dn = d.clone().normalize();
    const x = (a * a - b * b + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, a * a - x * x));
    const pn = pole.clone().sub(dn.clone().multiplyScalar(pole.dot(dn))).normalize();
    return rootP.clone().add(dn.multiplyScalar(x)).add(pn.multiplyScalar(h));
  }
  function frame(yaw, lean, roll = 0) { return qY(yaw).multiply(qX(lean)).multiply(qZ(roll)); }

  // pose: { hip: V, yaw, lean (pelvis), chest (extra spine lean), twist, headYaw, headPitch, headRoll,
  //         feet: [{p: V, pitch}] (left, right), hands: [{p: V, pole: V} | null], kneePole: V }
  function pose(P) {
    // reset to bind locals, then solve top-down
    for (const [k, b] of Object.entries(B)) if (bind[k]) b.quaternion.copy(bind[k].local);
    body.updateMatrixWorld(true);
    const F = frame(P.yaw || 0, P.lean || 0, P.roll || 0);
    // pelvis: position + orientation
    const hips = B.Hips; const hp = hips.parent.worldToLocal(P.hip.clone()); hips.position.copy(hp); setDelta(hips, 'Hips', F);
    const COMP = .15; // the rig's rest spine leans back ~0.17 rad; straighten it so 'lean' means lean
    const spineQ = (k, f) => frame((P.yaw || 0) + (P.twist || 0) * f, (P.lean || 0) + ((P.chest || 0) + COMP) * f, (P.roll || 0));
    setDelta(B.Spine, 'Spine', spineQ('Spine', .33)); setDelta(B.Spine1, 'Spine1', spineQ('Spine1', .66)); setDelta(B.Spine2, 'Spine2', spineQ('Spine2', 1));
    const base = qY((P.yaw || 0) + (P.twist || 0)).multiply(qX((P.lean || 0) + (P.chest || 0))).multiply(qZ(P.roll || 0));
    const hq = k => base.clone().multiply(qY((P.headYaw || 0) * k)).multiply(qX((P.headPitch || 0) * k)).multiply(qZ((P.headRoll || 0) * k));
    setDelta(B.Neck, 'Neck', hq(.45)); setDelta(B.Head, 'Head', hq(1));
    // legs
    const fwd = V(0, 0, 1).applyQuaternion(qY(P.yaw || 0));
    [['Left', 0], ['Right', 1]].forEach(([s, i]) => {
      const f = P.feet[i]; const up = B[s + 'UpLeg'], lo = B[s + 'Leg'], ft = B[s + 'Foot'];
      const hipJ = up.getWorldPosition(new THREE.Vector3());
      const pole = (P.kneePole ? P.kneePole.clone() : fwd.clone()).add(V(i ? -.08 : .08, 0, 0).applyQuaternion(qY(P.yaw || 0)));
      const knee = ik(hipJ, f.p, L.thigh, L.shin, pole);
      aim(up, lo, knee); aim(lo, ft, f.p);
      setDelta(ft, s + 'Foot', qY((P.yaw || 0) + (f.yaw || 0)).multiply(qX(f.pitch || 0)));
    });
    // arms
    [['Left', 0], ['Right', 1]].forEach(([s, i]) => {
      const h = P.hands && P.hands[i]; const ua = B[s + 'Arm'], fa = B[s + 'ForeArm'], hd = B[s + 'Hand'];
      const sh = ua.getWorldPosition(new THREE.Vector3());
      let target, pole;
      if (h) { target = h.p; pole = h.pole || V(0, -1, -.6).applyQuaternion(qY(P.yaw || 0)); }
      else { // relaxed: hang beside the body with a slight swing (swing = radians forward)
        const down = V(0, -1, 0).applyQuaternion(spineQ('x', 1)); const fw = V(0, 0, 1).applyQuaternion(spineQ('x', 1));
        const sw = (P.swing ? P.swing[i] : 0); const dir = down.clone().multiplyScalar(Math.cos(sw)).add(fw.clone().multiplyScalar(Math.sin(sw)));
        const out = V(i ? -1 : 1, 0, 0).applyQuaternion(spineQ('x', 1)).multiplyScalar(.12);
        target = sh.clone().add(dir.multiplyScalar((L.upper + L.fore) * .93)).add(out).add(fw.clone().multiplyScalar(.06 + .1 * Math.max(0, sw)));
        pole = fw.clone().multiplyScalar(-1).add(V(0, -.3, 0));
      }
      const elbow = ik(sh, target, L.upper, L.fore, pole); aim(ua, fa, elbow); aim(fa, hd, target);
    });
    body.updateMatrixWorld(true);
    // the head scan follows the head bone's position and rotation (not its collapse-scale)
    const hb = B.Head; const cur = new THREE.Matrix4().compose(hb.getWorldPosition(new THREE.Vector3()), hb.getWorldQuaternion(new THREE.Quaternion()), V(1, 1, 1));
    head.matrix.copy(cur.multiply(bindHeadInv).multiply(headBindWorld)); head.matrixWorldNeedsUpdate = true; head.updateMatrixWorld(true);
  }
  // mouth and facing direction from the head bone (face toward +z in bind)
  const mouth = () => { const hb = B.Head, q = hb.getWorldQuaternion(new THREE.Quaternion()).multiply(bind.Head.q.clone().invert()); const p = hb.getWorldPosition(new THREE.Vector3()).add(V(0, .03, .12).applyQuaternion(q)); return { p, dir: V(0, -.1, 1).normalize().applyQuaternion(q) }; };
  return { root, pose, L, bind, B, head, mouth, pen };
}

// ---------- poses ----------
// Walk: feet planted during stance (no sliding), arcs in swing, pelvis bob and sway, arm swing.
export function walkPose(t, o) {
  const { T = 1.15, step = .72, yaw = 0, start = V(0, 0, 0), hipH = .965, groundY = 0 } = o;
  const fwd = V(Math.sin(yaw), 0, Math.cos(yaw)), side = V(Math.cos(yaw), 0, -Math.sin(yaw));
  const v = step / T, dist = v * t;
  const feet = [.5, 0].map((oi, i) => {
    const ph = t / T + oi, n = Math.floor(ph), p = ph - n; const plant = k => (k + .31 - oi) * step;
    let s, y = .1, pitch = 0;
    if (p < .62) { s = plant(n); if (p > .45) { const k = (p - .45) / .17; pitch = .55 * smooth(k); y += .1 * Math.sin(pitch); s += .03 * smooth(k); } if (p < .08) pitch = -.25 * (1 - p / .08); }
    else { const u = (p - .62) / .38, e = .5 - .5 * Math.cos(Math.PI * u); s = lerp(plant(n) + .03, plant(n + 1), e); y += .08 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.1)), 1.3); pitch = lerp(.55, -.25, smooth(u * 1.3)) - .2 * Math.sin(Math.PI * u); }
    const lat = (i ? -1 : 1) * .1;
    return { p: start.clone().addScaledVector(fwd, s).addScaledVector(side, lat).setY(groundY + y), pitch, plantS: plant(n) };
  });
  const bob = Math.cos(Math.PI * 2 * 2 * (t / T - .31 + .5)) * .018, sway = Math.sin(Math.PI * 2 * (t / T)) * .025;
  const hip = start.clone().addScaledVector(fwd, dist).addScaledVector(side, sway).setY(groundY + hipH - .02 + bob);
  const swing = [.5, 0].map(oi => -.32 * Math.cos(Math.PI * 2 * (t / T + oi)));
  return { hip, yaw, lean: .07, chest: .03, twist: Math.sin(Math.PI * 2 * t / T) * .06, headPitch: -.05, feet, swing: [swing[1], swing[0]], kneePole: fwd, prints: [] };
}
// footprints planted so far (for snow)
export function walkPrints(t, o) {
  const { T = 1.15, step = .74, yaw = 0, start = V(0, 0, 0) } = o; const fwd = V(Math.sin(yaw), 0, Math.cos(yaw)), side = V(Math.cos(yaw), 0, -Math.sin(yaw)); const out = [];
  [.5, 0].forEach((oi, i) => { for (let k = -2; k < 60; k++) { const tk = (k - oi) * T; if (tk > t || tk < -3) continue; out.push(start.clone().addScaledVector(fwd, (k + .31 - oi) * step + .05).addScaledVector(side, (i ? -1 : 1) * .1)); } });
  return out;
}
// blend two pose objects (positions lerp, angles lerp)
export function mixPose(A, Bp, k) {
  const lv = (a, b) => a.clone().lerp(b, k), la = (a, b) => lerp(a || 0, b || 0, k);
  return { hip: lv(A.hip, Bp.hip), yaw: la(A.yaw, Bp.yaw), lean: la(A.lean, Bp.lean), chest: la(A.chest, Bp.chest), roll: la(A.roll, Bp.roll), twist: la(A.twist, Bp.twist), headYaw: la(A.headYaw, Bp.headYaw), headPitch: la(A.headPitch, Bp.headPitch), headRoll: la(A.headRoll, Bp.headRoll),
    kneePole: lv(A.kneePole || V(0, 0, 1), Bp.kneePole || V(0, 0, 1)).normalize(),
    feet: A.feet.map((f, i) => ({ p: lv(f.p, Bp.feet[i].p), pitch: la(f.pitch, Bp.feet[i].pitch), yaw: la(f.yaw, Bp.feet[i].yaw) })),
    hands: (A.hands || Bp.hands) ? [0, 1].map(i => { const a = A.hands && A.hands[i], b = Bp.hands && Bp.hands[i]; if (a && b) return { p: lv(a.p, b.p), pole: lv(a.pole || V(0, -1, 0), b.pole || V(0, -1, 0)).normalize() }; return k < .5 ? a || null : b || null; }) : null,
    swing: [la(A.swing && A.swing[0], Bp.swing && Bp.swing[0]), la(A.swing && A.swing[1], Bp.swing && Bp.swing[1])] };
}
