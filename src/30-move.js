// =====================================================================================================================
// ---------- moving: arm locomotion, and everything that stops you ----------
// =====================================================================================================================
// Dynamic solids that come and go (a hero's hard-light construct, the subway train, a lifted car): boxes in this list as well
const DYN = [];
let ghost = false;   // (staff no-clip)
// Push sphere centre p (mutated) out of every box near it, and off the ground. Returns the last contact normal, or null.
const nHit = new V3();
function pushOut(p, castR, pushR) {
  let hit = null;
  for (let it = 0; it < 3; it++) {
    let any = false;
    const L = boxesNear(p.x, p.z);
    for (let n = 0, all = L.length + DYN.length; n < all; n++) {
      const b = n < L.length ? L[n] : DYN[n - L.length];
      if (b.off) continue;
      if (p.x < b[0] - castR || p.x > b[3] + castR || p.y < b[1] - castR || p.y > b[4] + castR || p.z < b[2] - castR || p.z > b[5] + castR) continue;
      const dx = p.x - clamp(p.x, b[0], b[3]), dy = p.y - clamp(p.y, b[1], b[4]), dz = p.z - clamp(p.z, b[2], b[5]), d2 = dx*dx + dy*dy + dz*dz;
      if (d2 >= castR*castR) continue;
      if (d2 > 1e-12) { const d = Math.sqrt(d2), k = (pushR - d)/d; p.x += dx*k; p.y += dy*k; p.z += dz*k; hit = nHit.set(dx/d, dy/d, dz/d); }
      else {
        const ex = [p.x - b[0], b[3] - p.x, p.y - b[1], b[4] - p.y, p.z - b[2], b[5] - p.z]; let i = 0; for (let j = 1; j < 6; j++) if (ex[j] < ex[i]) i = j;
        const ax = 'xxyyzz'[i], sg = i % 2 ? 1 : -1; hit = nHit.set(0, 0, 0); hit[ax] = sg; p[ax] = sg > 0 ? b[(i >> 1) + 3] + pushR : b[i >> 1] - pushR;
      }
      any = true; if (b.onTouch) b.onTouch(p);
    }
    // the ground (in a thin band only, so nothing under the street is pushed up through it)
    const g = groundAt(p.x, p.z);
    if (g > -50 && p.y < g + castR && p.y > g - 1.2) { p.y = g + pushR; hit = nHit.set(0, 1, 0); any = true; }
    if (!any) break;
  }
  return hit ? hit.clone() : null;
}
const resolve = (p, r) => ghost ? null : pushOut(p, r, r);
const contact = (p, castR, pushR) => ghost ? null : pushOut(p, castR, pushR);

// ---------- the local player ----------
const hands = [0, 1].map(i => ({ i, ctrl: null, gp: null, gripSpace: null, last: new V3(), prev: new V3(), wasTouch: false, name: i ? 'right' : 'left', hapt: 0, lost: false, lp: null, vel: new V3(), grip: 0, trig: 0, a: false, b: false, stick: [0, 0], tip: new V3(), q: new Q4(), pos: new V3() }));
let bareAt = 0;
const bareHand = d => !!d.hand || (d.profiles || []).some(p => /hand/i.test(p));
for (const i of [0, 1]) {
  const c = renderer.xr.getController(i); rig.add(c);
  c.addEventListener('connected', e => { if (bareHand(e.data)) { if (performance.now() > bareAt) { bareAt = performance.now() + 8000; notify('Pick up your controllers to play.'); } return; } const h = hands[e.data.handedness === 'left' ? 0 : 1]; h.ctrl = c; h.gp = e.data.gamepad; c.getWorldPosition(h.last); h.wasTouch = false; h.lost = false; h.lp = null; xrHold = Math.max(xrHold, 0.15); });
  c.addEventListener('disconnected', () => { for (const h of hands) if (h.ctrl === c) { h.ctrl = null; h.gp = null; } });
  const gr = renderer.xr.getControllerGrip(i); rig.add(gr);
  gr.addEventListener('connected', e => { if (!bareHand(e.data)) hands[e.data.handedness === 'left' ? 0 : 1].gripSpace = gr; });
  gr.addEventListener('disconnected', () => { for (const h of hands) if (h.gripSpace === gr) h.gripSpace = null; });
}
const vel = new V3(), velHist = Array.from({ length: VEL_HIST }, () => new V3()), velAvg = new V3(), lastRigPos = new V3();
let velIdx = 0, mode = null;   // 'vr' in a headset, 'desk' on a computer
const tA = new V3(), tB = new V3(), tC = new V3(), tD = new V3(), svA = new V3(), svB = new V3();
const BODY_R = 0.13, BODY_DROP = 0.4, bodyP = new V3(), bodyQ = new V3();
let grounded = false, noHandT = 0, airT = 0;
// how big you are, and how hard you fall (a hero can change these: see the powers)
const BODY = { k: 1, grav: 1, armK: 1, jumpK: 1, maxJump: MAX_JUMP, drag: 0 };
function moveBody(mv) {
  const n = Math.min(60, Math.max(1, Math.ceil(mv.length()/(HEAD_R*0.4))));
  svB.copy(mv).divideScalar(n);
  for (let k = 0; k < n; k++) { rig.position.add(svB); rig.updateMatrixWorld(true); pushHead(); pushBody(); }
}
function pushBody() {
  headWorld(bodyP); bodyP.addScaledVector(rigUp(bodyQ), -(mode === 'desk' ? 1.45 : BODY_DROP)*rig.scale.y); bodyQ.copy(bodyP);
  const n = resolve(bodyQ, BODY_R); if (!n) return;
  if (n.y > 0.6) grounded = true;
  rig.position.add(bodyQ.sub(bodyP)); const into = vel.dot(n); if (into < 0) vel.addScaledVector(n, -into); rig.updateMatrixWorld(true);
}
function pushHead() {
  headWorld(tA); tB.copy(tA); const n = resolve(tB, HEAD_R); if (!n) return false;
  if (n.y > 0.6) grounded = true; lastHeadN.copy(n);
  rig.position.add(tB.sub(tA)); const into = vel.dot(n); if (into < 0) { impact(-into, n); vel.addScaledVector(n, -into); } rig.updateMatrixWorld(true); return true;
}
const lastHeadN = new V3();
let impactFn = null; const impact = (s, n) => impactFn?.(s, n);

// ---------- arm locomotion ----------
// A JavaScript port of GorillaLocomotion's Player.cs (https://github.com/Another-Axiom/GorillaLocomotion).
//   MIT License. Copyright (c) 2021 Another-Axiom. Permission is hereby granted, free of charge, to any person
//   obtaining a copy of this software, to deal in the Software without restriction, subject to including this
//   copyright notice and permission notice in all copies or substantial portions of the Software.
//   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.
// Unity's sphere casts are replaced by small steps along the path plus a push-out against the city's boxes.
function castSphere(start, castR, pushR, move, out) {
  const steps = Math.max(1, Math.min(80, Math.ceil(move.length()/(castR*0.25))));
  for (let i = 1; i <= steps; i++) { out.copy(start).addScaledVector(move, i/steps); const n = contact(out, castR, pushR); if (n) return n; }
  return null;
}
const cA = new V3(), cB = new V3(), cC = new V3(), cD = new V3(), cE = new V3(), cF = new V3();
function iterCast(start, r, move, out, singleHand) {
  const n = castSphere(start, r*PREC, r, move, cA);
  if (n) {
    const first = cF.copy(cA), slip = singleHand ? 0.001 : SLIDE;
    cB.copy(start).add(move).sub(first); cB.addScaledVector(n, -cB.dot(n)).multiplyScalar(slip);
    if (castSphere(first, r*PREC*PREC, r, cB, out)) return true;
    cC.copy(first).add(cB); cD.copy(start).add(move).sub(cC);
    if (castSphere(cC, r*PREC*PREC*PREC, r, cD, out)) return true;
    out.copy(first); return true;
  }
  const len = move.length();
  if (len > 1e-9) { cB.copy(move).multiplyScalar((len + r*PREC*0.34)/len); if (castSphere(start, r*PREC*0.66, r, cB, cC)) { out.copy(start); return true; } }
  return false;
}
function curHand(h, out) { h.ctrl.getWorldPosition(out); headWorld(cE); const arm = MAX_ARM*BODY.armK; if (out.distanceTo(cE) > arm) out.sub(cE).setLength(arm).add(cE); return out; }
function storeVelocities(dt) {
  velIdx = (velIdx + 1) % VEL_HIST; const oldest = velHist[velIdx];
  tC.copy(rig.position).sub(lastRigPos).divideScalar(Math.max(dt, 1e-4));
  velAvg.addScaledVector(oldest, -1/VEL_HIST).addScaledVector(tC, 1/VEL_HIST); oldest.copy(tC); lastRigPos.copy(rig.position);
}
const g2 = new V3(), firstIt = [new V3(), new V3()], rbMove = new V3();
let xrPaused = false, xrHold = 0, adminFrozen = false, ownerFly = 0;
const camPrev = new V3();
function trackingJumped() {
  let jump = false;
  for (const h of hands) { if (!h.ctrl) continue; if (!h.lp) h.lp = h.ctrl.position.clone(); if (h.ctrl.visible === false) h.lost = true; else { if (h.lost || h.ctrl.position.distanceTo(h.lp) > 0.5) jump = true; h.lost = false; } h.lp.copy(h.ctrl.position); }
  if (camera.position.distanceTo(camPrev) > 0.5) jump = true; camPrev.copy(camera.position); return jump;
}
function resyncBody() { vel.set(0, 0, 0); velHist.forEach(v => v.set(0, 0, 0)); velAvg.set(0, 0, 0); lastRigPos.copy(rig.position); for (const h of hands) { h.wasTouch = false; if (h.ctrl && !h.lost) curHand(h, h.last); h.prev.copy(h.last); } }
// the powers hook in here: anything that holds or moves you instead of your arms (flying, swinging, being carried)
const MOVE = { override: null, handBlock: [false, false], onTouch: null, afterStep: null };
const stepLast = [0, 0];
function stepVR(dt) {
  if (trackingJumped()) xrHold = Math.max(xrHold, 0.12);
  if (xrPaused || xrHold > 0) { xrHold -= dt; resyncBody(); return; }
  if (adminFrozen) { resyncBody(); return; }
  if (ownerFly && (isOwner || isAdmin)) { flyStep(dt); return; }
  if (MOVE.override && MOVE.override(dt)) return;
  vel.y -= GRAVITY*BODY.grav*dt;
  if (BODY.drag) { const f = Math.exp(-BODY.drag*dt); vel.multiplyScalar(f); }
  grounded = false;
  moveBody(svA.copy(vel).multiplyScalar(dt));
  const col = [false, false];
  g2.set(0, -2*GRAVITY*dt*dt, 0);
  hands.forEach((h, i) => {
    firstIt[i].set(0, 0, 0);
    if (!h.ctrl || h.lost || MOVE.handBlock[i]) return;
    curHand(h, tA); tB.copy(tA).sub(h.last).add(g2);
    if (iterCast(h.last, HAND_R, tB, tC, true)) {
      firstIt[i].copy(h.wasTouch ? h.last : tC).sub(tA); vel.set(0, 0, 0); col[i] = true;
      if (!h.wasTouch) { pulse(h, 0.35, 20); const now = performance.now(), sp = h.vel.length(); if (sp > 0.4 && now - stepLast[i] > 110) { stepLast[i] = now; MOVE.onTouch?.(h, sp, tC); } }
    }
  });
  const both = (col[0] || hands[0].wasTouch) && (col[1] || hands[1].wasTouch);
  rbMove.copy(firstIt[0]).add(firstIt[1]); if (both) rbMove.multiplyScalar(0.5);
  if (rbMove.lengthSq() > 0) moveBody(rbMove);
  hands.forEach((h, i) => {
    if (!h.ctrl) return;
    if (h.lost || MOVE.handBlock[i]) { if (!h.lost) curHand(h, h.last); return; }
    curHand(h, tA); tB.copy(tA).sub(h.last);
    if (iterCast(h.last, HAND_R, tB, tC, !both)) { h.last.copy(tC); col[i] = true; } else h.last.copy(tA);
  });
  storeVelocities(dt);
  if (col[0] || col[1]) {
    const s = velAvg.length();
    if (s > VEL_LIMIT) { const jm = JUMP_MULT*BODY.jumpK, mj = BODY.maxJump; if (s*jm > mj) vel.copy(velAvg).setLength(mj); else vel.copy(velAvg).multiplyScalar(jm); if (BODY.maxUp && vel.y > BODY.maxUp) vel.y = BODY.maxUp; }
  }
  noHandT = col[0] || col[1] ? 0 : noHandT + dt;
  if (grounded && noHandT > 0.4) { const f = Math.exp(-14*dt); vel.x *= f; vel.z *= f; if (vel.x*vel.x + vel.z*vel.z < 0.0004) vel.x = vel.z = 0; }
  airT = grounded || col[0] || col[1] ? 0 : airT + dt;
  hands.forEach((h, i) => {
    if (!h.ctrl || h.lost || MOVE.handBlock[i]) { h.wasTouch = false; return; }
    curHand(h, tA);
    if (col[i] && tA.distanceTo(h.last) > UNSTICK) { headWorld(tB); cD.copy(tA).sub(tB); if (!castSphere(tB, HAND_R*PREC, HAND_R, cD, cC)) { h.last.copy(tA); col[i] = false; } }
    h.wasTouch = col[i];
  });
  MOVE.afterStep?.(dt, col);
}
// turning with the right thumbstick: snap, smooth or none (set on your phone)
let turnReady = true;
function turnTick(dt) {
  if (turnMode === 'none' || FLIP.on) return; const g = hands[1].gp; if (!g) return; const x = g.axes[2] ?? g.axes[0] ?? 0;
  if (turnMode === 'smooth') { if (Math.abs(x) > 0.2) turnBy(-Math.sign(x)*(Math.abs(x) - 0.2)/0.8*smoothSpeed*Math.PI/180*dt); return; }
  if (Math.abs(x) < 0.3) { turnReady = true; return; } if (!turnReady || Math.abs(x) < 0.75) return; turnReady = false; turnBy((x > 0 ? -1 : 1)*snapDeg*Math.PI/180);
}
function turnBy(ang) {
  headWorld(tA); const before = tC.copy(rig.position); rig.rotation.y += ang; rig.updateMatrixWorld(true); headWorld(tB); rig.position.add(tA.sub(tB)); rig.updateMatrixWorld(true);
  lastRigPos.add(tB.copy(rig.position).sub(before)); headWorld(tA);
  for (const h of hands) { if (h.wasTouch) continue; h.last.sub(tA).applyAxisAngle(Y_UP, ang).add(tA); h.prev.sub(tA).applyAxisAngle(Y_UP, ang).add(tA); }
}
function pulse(h, s, ms) { if (!h.gp || performance.now() - h.hapt < 40) return; h.hapt = performance.now(); try { h.gp.hapticActuators?.[0]?.pulse(s, ms); } catch (e) {} }
function teleportHead(x, y, z) { headWorld(tA); rig.position.x += x - tA.x; rig.position.y += y - tA.y; rig.position.z += z - tA.z; rig.updateMatrixWorld(true); resyncBody(); }
// staff flying: hold a trigger and you fly where that hand points. FLY stops at walls; NO-CLIP goes through them
const flyQ = new Q4();
function flyStep(dt) {
  vel.set(0, 0, 0); ghost = ownerFly === 2;
  for (const h of hands) { const tr = h.gp?.buttons?.[0]?.value || 0; if (tr > 0.1 && h.ctrl) { tA.set(0, 0, -1).applyQuaternion(h.ctrl.getWorldQuaternion(flyQ)).multiplyScalar(tr*14*mySpeed*dt); if (ghost) rig.position.add(tA); else moveBody(tA); } }
  ghost = false; rig.updateMatrixWorld(true); resyncBody();
}
let mySpeed = 1;
// controller buttons, read once a frame: trigger, grip, A/X, B/Y, thumbstick and its click
function readPads(dt) {
  for (const h of hands) {
    const b = h.gp?.buttons || [], ax = h.gp?.axes || [];
    h.pTrig = h.trig; h.pGrip = h.grip; h.pA = h.a; h.pB = h.b; h.pStick = h.stickDown;
    h.trig = b[0]?.value || 0; h.grip = b[1]?.value || 0; h.a = !!b[4]?.pressed; h.b = !!b[5]?.pressed; h.stickDown = !!b[3]?.pressed;
    h.rawGrip = h.grip; h.rawTrig = h.trig; if (h.mute) { h.grip = 0; h.trig = 0; }   // (a hand that's busy with your phone doesn't set off your powers)
    h.stick[0] = ax[2] ?? 0; h.stick[1] = ax[3] ?? 0;
    if (h.ctrl) { h.ctrl.getWorldPosition(h.pos); (h.gripSpace || h.ctrl).getWorldQuaternion(h.q); tD.copy(h.pos).sub(h.prev).divideScalar(Math.max(dt, 1e-3)); h.vel.lerp(tD, 0.5); h.prev.copy(h.pos); }
  }
}
const pressed = (h, k) => k === 'trig' ? h.trig > 0.6 && !(h.pTrig > 0.6) : k === 'grip' ? h.grip > 0.6 && !(h.pGrip > 0.6) : k === 'a' ? h.a && !h.pA : k === 'b' ? h.b && !h.pB : k === 'stick' ? h.stickDown && !h.pStick : false;

// ---------- on a computer: walk with WASD, look with the mouse ----------
const DESK = { keys: new Set(), yaw: 0, pitch: 0, locked: false, fly: false };
addEventListener('keydown', e => { DESK.keys.add(e.code); if (e.code === 'KeyF' && mode === 'desk') DESK.fly = !DESK.fly; deskKey?.(e.code); });
addEventListener('keyup', e => DESK.keys.delete(e.code));
let deskKey = null;
renderer.domElement.addEventListener('click', () => { if (mode === 'desk' && !DESK.locked) renderer.domElement.requestPointerLock?.(); deskClick?.(); });
let deskClick = null;
document.addEventListener('pointerlockchange', () => DESK.locked = document.pointerLockElement === renderer.domElement);
addEventListener('mousemove', e => { if (!DESK.locked) return; DESK.yaw -= e.movementX*0.0022; DESK.pitch = clamp(DESK.pitch - e.movementY*0.0022, -1.5, 1.5); });
function stepDesk(dt) {
  camera.position.set(0, 1.6, 0); camera.rotation.set(DESK.pitch, DESK.yaw, 0, 'YXZ'); camera.updateMatrixWorld();
  if (MOVE.override && MOVE.override(dt)) return;
  const K = DESK.keys, f = (K.has('KeyW') ? 1 : 0) - (K.has('KeyS') ? 1 : 0), s = (K.has('KeyD') ? 1 : 0) - (K.has('KeyA') ? 1 : 0), run = K.has('ShiftLeft') ? 2.4 : 1;
  tA.set(-Math.sin(DESK.yaw), 0, -Math.cos(DESK.yaw)); tB.set(-tA.z, 0, tA.x);
  const sp = (DESK.fly ? 22 : 5)*run*(BODY.deskK || 1);
  if (DESK.fly && (isOwner || isAdmin || window.__dev)) { tC.copy(tA).multiplyScalar(f).addScaledVector(tB, s); if (DESK.pitch) tC.y = f*Math.sin(DESK.pitch)*1.2; if (K.has('Space')) tC.y += 1; if (K.has('KeyC')) tC.y -= 1; vel.copy(tC).multiplyScalar(sp); grounded = false; moveBody(svA.copy(vel).multiplyScalar(dt)); return; }
  vel.x = lerp(vel.x, (tA.x*f + tB.x*s)*sp, 1 - Math.exp(-10*dt)); vel.z = lerp(vel.z, (tA.z*f + tB.z*s)*sp, 1 - Math.exp(-10*dt));
  vel.y -= GRAVITY*BODY.grav*dt; const wasG = grounded; grounded = false; moveBody(svA.copy(vel).multiplyScalar(dt));
  if ((grounded || wasG) && K.has('Space')) vel.y = 5.2*(BODY.jumpK || 1);
  airT = grounded ? 0 : airT + dt;
}
