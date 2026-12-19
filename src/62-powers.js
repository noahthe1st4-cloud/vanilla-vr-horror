// =====================================================================================================================
// ---------- powers ----------
// Everyone gets around like a gorilla: pushing off the ground and walls with their arms. A power never replaces that. It makes the
// pushes stronger, or takes over only while you're holding it (a line, flight, a glide), and hands you straight back to your arms.
// =====================================================================================================================
const PW = { line: [null, null], fly: false, flySp: 0, beamT: 0, heat: 0, glide: false, zip: null, clapCool: 0, dashCool: 0, slamUp: 0, crouchT: 0, draw: [null, null], held: [null, null], trail: 0, claws: false, berserk: 0, ham: 'away', swFly: false };
let fxOut = () => {};   // (set by the network: tells everyone else what your powers just did)
// which way your hand points (the controller's aiming ray)
const aimQ = new Q4();
function handAim(h, out) { if (!h.ctrl) return out.set(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(aimQ)); return out.set(0, 0, -1).applyQuaternion(h.ctrl.getWorldQuaternion(aimQ)); }
const facePressed = () => mode === 'vr' ? hands.some(h => pressed(h, 'a')) : deskPress('KeyG');
const faceHeld = () => mode === 'vr' ? hands.some(h => h.a) : DESK.keys.has('KeyG');
function lookDir(out) { return camera.getWorldDirection(out); }
// using a power in plain clothes, or in front of people, gives you away (see SECRET IDENTITY)
let reveal = () => {};
// ----- on a computer: pretend hands, in front of you -----
function deskHands() {
  if (mode !== 'desk') return;
  for (const h of hands) { h.pos.set(h.i ? 0.22 : -0.22, -0.28, -0.42).applyMatrix4(camera.matrixWorld); h.q.copy(camera.getWorldQuaternion(aimQ)); h.vel.set(0, 0, 0); }
}
// ----- movement strength: Gorilla Tag's speed boost, sized by hero and level -----
function bodyTick() {
  const suited = ME.suited, k = powerK();
  BODY.jumpK = 1; BODY.maxJump = MAX_JUMP; BODY.grav = 1; BODY.deskK = 1; BODY.maxUp = 0;
  if (ME.hero === 'ms') { BODY.jumpK = suited ? 1.9 : 1.25; BODY.maxJump = (suited ? 22 : 9)*k; BODY.deskK = suited ? 3.5*k : 2; BODY.maxUp = 7.5; }   // the speedster: flings like nobody else (fast along the ground, not up into the sky)
  else if (ME.hero === 'cs') { BODY.jumpK = 1.2; BODY.maxJump = 8.5*k; }                                                           // strength: big pushes
  else if (ME.hero === 'fb') { BODY.jumpK = 1.15; BODY.maxJump = 8; }                                                             // the feral one: a big pounce
  else { BODY.jumpK = 1.08; BODY.maxJump = 7.2; }
}
// =====================================================================================================================
// MILLISECOND: the fastest flinger in the city. Fling hard enough and you leave a streak of light; punch both fists forward to DASH
// =====================================================================================================================
function msTick(dt) {
  const sp = vel.length(), hs = Math.hypot(vel.x, vel.z); PW.boomCool = (PW.boomCool || 0) - dt;
  if (ME.suited && hs > 17 && (PW.lastHs || 0) <= 17 && PW.boomCool <= 0) sonicBoom();
  PW.lastHs = hs;
  if (ME.suited && hs > 12) { headWorld(tA); for (let k = 0; k < 3; k++) spark(_fxw.copy(tA).add(_r3().multiplyScalar(0.5)).addScaledVector(Y_UP, -0.7), _fxv.copy(vel).multiplyScalar(-0.15).add(_r3().multiplyScalar(2)), k ? '#ffe04a' : '#ffffff', 0.04, 0.25); }
  if (sp > 9 && ME.suited) { PW.trail += dt; if (PW.trail > 0.016) { PW.trail = 0; headWorld(tA); spark(tA.addScaledVector(Y_UP, -0.6 + Math.random()*0.8), _fxv.set(0, 0, 0), HERO_BY.ms.col, 0.12, 0.35); spark(tA, _fxv.set(0, 0, 0), '#fff2a0', 0.05, 0.25); } if (sp > 12) reveal('power'); }
  PW.dashCool -= dt;
  lookDir(headFwd); headWorld(tA);
  // DASH: both fists punched forward TOGETHER, side by side in front of you (running with your fists closed swings them one at a time, so it never dashes)
  const [h0, h1] = hands, inFront = h => _v.copy(h.pos).sub(tA).dot(headFwd) > 0.3;
  const dashVR = mode === 'vr' && h0.grip > 0.5 && h1.grip > 0.5 && h0.vel.dot(headFwd) > 3.4 && h1.vel.dot(headFwd) > 3.4 && h0.vel.dot(h1.vel) > 0.7*h0.vel.length()*h1.vel.length() && Math.abs(h0.pos.y - h1.pos.y) < 0.22 && h0.pos.distanceTo(h1.pos) < 0.7 && inFront(h0) && inFront(h1);
  if ((dashVR || deskPress('KeyE')) && PW.dashCool <= 0) {
    PW.dashCool = 1.4; const d = headFwd.clone(); d.y = clamp(d.y, 0.03, 0.18); vel.copy(d.normalize()).multiplyScalar(24*powerK()); vel.y += 2.5; xrHold = 0;
    sfx('dash'); rumble(0.7, 80); reveal('power'); fxOut('dash', {}); PW.dashT = 0.35;
  }
  if (PW.dashT > 0) { PW.dashT -= dt; headWorld(tA); hurtArea(tA.addScaledVector(Y_UP, -0.5), 1.2, 30*powerK(), 12, 'dash'); }
}
// the sound barrier: a white ring blasting out round you, a bang, and everyone near knocked off their feet
const BOOMS = [], BOOM_GEO = new THREE.TorusGeometry(1, 0.06, 6, 32).rotateX(Math.PI/2);
function sonicBoomFx(at, v) {
  const m = new THREE.Mesh(BOOM_GEO, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false })); m.position.copy(at).addScaledVector(Y_UP, -0.5);
  _v.copy(v); if (_v.lengthSq() < 0.01) _v.set(0, 1, 0); _v.normalize(); m.quaternion.setFromUnitVectors(Y_UP, _v); scene.add(m); BOOMS.push({ m, t: 0 }); sfx('slam', at);
}
function sonicBoom() {
  PW.boomCool = 1.2; headWorld(tA); sonicBoomFx(tA, vel); rumble(0.9, 120); flashAt(tA, '#ffffff', 0.25); hurtArea(tA, 6, 8, 14, 'dash'); PEOPLE.scare?.(tA, 14, 2); fxOut('boom', {}); reveal('power');
}
onTick(64, dt => { for (let i = BOOMS.length - 1; i >= 0; i--) { const b = BOOMS[i]; b.t += dt; b.m.scale.setScalar(1 + b.t*30); b.m.material.opacity = Math.max(0, 0.9 - b.t*1.8); if (b.t > 0.5) { scene.remove(b.m); b.m.material.dispose(); BOOMS.splice(i, 1); } } });
// =====================================================================================================================
// TETHERJACK: point and pull the trigger to fire a line. Hold it to swing. Squeeze the grip to reel in. Let go to fling.
// Your other hand can still grab walls like normal.
// =====================================================================================================================
const lineMesh = [makeBeam('#eaf6ff', 0.012, false), makeBeam('#eaf6ff', 0.012, false)];
function tjAim(o, dir) {   // where a line shot this way would stick (straight on, or the nearest of a few tries tilted up and to the sides)
  const R = 90*powerK(); let r = rayCast(o, dir, R); if (r) return r;
  for (const [u, s] of [[0.08, 0], [0.16, 0], [0.08, 0.1], [0.08, -0.1], [0.25, 0], [0.16, 0.18], [0.16, -0.18]]) { _v3.copy(dir).applyAxisAngle(Y_UP, s); _v3.y += u; _v3.normalize(); r = rayCast(o, _v3, R); if (r) return r; }
  return null;
}
const AIM_DOT = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: '#eaf6ff', toneMapped: false, depthTest: false, transparent: true, opacity: 0.85 })); m.renderOrder = 9; m.visible = false; scene.add(m); return m; });
function tjFire(i, dir, from) {
  const h = hands[i], o = from || h.pos.clone(), r = tjAim(o, dir);
  if (!r) { sfx('miss', o); return false; }
  PW.line[i] = { a: r.p.clone(), len: Math.max(1.5, r.d*0.94), box: r.box, hp: null }; h.wasTouch = false; sfx('thwip', o); reveal('power'); fxOut('line', { i, a: [r.p.x, r.p.y, r.p.z] }); return true;
}
function tjRelease(i) { if (!PW.line[i]) return; PW.line[i] = null; PW.tjRelT = performance.now(); fxOut('line', { i, a: null }); if (!PW.line[1 - i]) {   // let go on the way up and you're flung: the faster the swing, the bigger the fling
  const sp = vel.length(), up = clamp(vel.y/Math.max(sp, 1), 0, 1); vel.multiplyScalar(1.06 + up*0.1); vel.y += 1 + Math.min(3.5, sp*0.12)*up; sfx('release'); } }
// the line is a real rope: slack until it goes tight, then it stretches a little and springs back (a pendulum you can pump);
// gravity and air drag act on you all the time. Grip: reel in. Yank the line hand back towards you: pull yourself along it.
const _tjH = [new V3(), new V3()], _tjD = new V3();
function tjSwing(dt) {
  const K = powerK(); vel.y -= GRAVITY*dt; grounded = false;
  vel.multiplyScalar(Math.exp(-0.04*dt));                                                                                   // (air drag)
  // the bottom of the arc drives you on, as if you were pumping a swing: a good rhythm builds real speed
  { const s0 = vel.length(); if (s0 > 4 && s0 < 30*K && vel.y < 2) vel.multiplyScalar(1 + (vel.y < -1 ? 5 : 8)*dt/s0); }
  lookDir(headFwd); headFwd.y = 0; headFwd.normalize(); vel.addScaledVector(headFwd, 4.5*dt);                                // (a little steering with your body)
  headWorld(tA);
  for (const [i, L] of PW.line.entries()) { if (!L) continue; const h = hands[i];
    _tjD.copy(L.a).sub(tA); const d = Math.max(_tjD.length(), 1e-3); _tjD.multiplyScalar(1/d);                                // (towards the anchor)
    // your hand, relative to your head: pulling it back from the anchor hauls you along the rope
    _v.copy(h.pos).sub(tA); if (L.hp) { const rv = _v2.copy(_v).sub(L.hp).multiplyScalar(1/Math.max(dt, 1e-3)), pull = -rv.dot(_tjD); if (pull > 1.4 && d > L.len*0.95) { vel.addScaledVector(_tjD, Math.min(pull - 1.4, 5)*7*K*dt); L.len = Math.max(1.5, Math.min(L.len, d)); } } else L.hp = new V3(); L.hp.copy(_v);
    if (h.grip > 0.6 || (mode === 'desk' && DESK.keys.has('KeyQ'))) { L.len = Math.max(1.5, Math.min(L.len, d) - 9*dt); const inn = vel.dot(_tjD); if (inn < 13*K) vel.addScaledVector(_tjD, Math.min(10*K*dt, 13*K - inn)); L.reel = 1; } else L.reel = 0;   // reel in (up to a steady 13 m/s)
    const stretch = d - L.len;
    if (stretch > 0) {   // tight: a stiff spring, damped only while it's stretching out
      const out = -vel.dot(_tjD), inn = vel.dot(_tjD); if (!(L.reel && inn > 13*K)) vel.addScaledVector(_tjD, (stretch*90 + Math.max(0, out)*7)*dt);
      if (stretch > 0.45) { rig.position.addScaledVector(_tjD, stretch - 0.45); const o2 = -vel.dot(_tjD); if (o2 > 0) vel.addScaledVector(_tjD, o2); }   // (it never stretches further than this)
    }
  }
  const sp = vel.length(), top = 44*K; if (sp > top) vel.multiplyScalar(top/sp);
  moveBody(svA.copy(vel).multiplyScalar(dt));
  if (grounded) { const f = Math.exp(-4*dt); vel.x *= f; vel.z *= f; if (vel.y < 0) vel.y = 0; }                             // (dragging along the ground)
  rig.updateMatrixWorld(true); pushHead(); pushBody();
  storeVelocities(dt); for (const h of hands) { h.wasTouch = false; if (h.ctrl) curHand(h, h.last); }
  return true;
}
function tjTick(dt) {
  for (const i of [0, 1]) { const h = hands[i]; if (mode !== 'vr') continue;
    if (pressed(h, 'trig') && !tjTogether()) tjFire(i, handAim(h, tA).clone());
    if (PW.line[i] && h.trig < 0.3) tjRelease(i); }
  // net: both open palms flicked forward
  lookDir(headFwd); PW.netCool = (PW.netCool || 0) - dt;
  // (only with no line out, not just after letting go of one, and only with your wrists together: swinging and flinging never throws one)
  const netOk = !PW.line[0] && !PW.line[1] && performance.now() - (PW.tjRelT || 0) > 1200;
  if (PW.netCool <= 0 && netOk && ((mode === 'vr' && tjTogether() && hands[0].trig < 0.2 && hands[1].trig < 0.2 && hands[0].grip < 0.2 && hands[1].grip < 0.2 && hands[0].vel.dot(headFwd) > 3.5 && hands[1].vel.dot(headFwd) > 3.5) || deskPress('KeyE'))) {
    PW.netCool = 1.5; const o = mode === 'vr' ? tA.lerpVectors(hands[0].pos, hands[1].pos, 0.5).clone() : headWorld(tA).clone(); shoot({ kind: 'net', o, v: headFwd.clone().multiplyScalar(26), col: '#eaf6ff', size: 0.3, dmg: 0, stun: 8, grav: 3 }); sfx('thwip', o); reveal('power');
  }
  // the aim dots (every other frame, for each hand with no line out)
  for (const i of [0, 1]) { const m = AIM_DOT[i]; if (mode !== 'vr' || PW.line[i] || !hands[i].ctrl) { m.visible = false; continue; }
    if ((frameN + i) % 2) continue; const r = tjAim(hands[i].pos, handAim(hands[i], tA).clone()); m.visible = !!r; if (r) { m.position.copy(r.p); m.scale.setScalar(clamp(r.d/12, 0.5, 4)); m.material.color.set(i ? '#eaf6ff' : '#cfe0ff'); } }
  // the rope: straight when it's tight, sagging when it's slack
  for (const i of [0, 1]) { const L = PW.line[i]; if (!L) { lineMesh[i].visible = lineSag[i].visible = false; continue; }
    const a = hands[i].pos, d = a.distanceTo(L.a), sag = Math.sqrt(Math.max(0, L.len*L.len - d*d))*0.5;
    if (sag < 0.05) { setBeam(lineMesh[i], a, L.a); lineSag[i].visible = false; }
    else { _v.lerpVectors(a, L.a, 0.5); _v.y -= sag; setBeam(lineMesh[i], a, _v); setBeam(lineSag[i], _v, L.a); } }
}
const lineSag = [makeBeam('#eaf6ff', 0.012, false), makeBeam('#eaf6ff', 0.012, false)];
function tjTogether() { return mode === 'vr' && hands[0].pos.distanceTo(hands[1].pos) < 0.28; }
// =====================================================================================================================
// HIGHNOON: hold BOTH triggers and push your fists the way you want to fly (further out = faster; hands in = hover).
// Grips squeezed with your hands down at your sides: HEAT VISION where you look. Hands cupped at your mouth: FREEZE BREATH. Clap: FLASH.
// =====================================================================================================================
// flying has weight: you push against your own speed. Building up takes a moment, turning at speed is a wide carve that keeps your
// momentum, pulling up bleeds it, and a dive gives some back. dir: which way, want: how fast, acc: how hard you can push
const _mfd = new V3(), _mfa = new V3();
function flyWeight(dir, want, acc, turn, dt) {
  const sp = vel.length();
  if (want > 1 && sp > 4) {   // carve: swing the speed you have round towards where you're pointing
    _mfd.copy(vel).multiplyScalar(1/sp); const c = clamp(_mfd.dot(dir), -1, 1);
    if (c > -0.3) { const ang = Math.acos(c); if (ang > 1e-3) { const k = Math.min(1, turn/(1 + sp*0.012)*dt/ang); _mfd.lerp(dir, k).normalize(); vel.copy(_mfd).multiplyScalar(sp*(1 - Math.min(0.5, ang*0.12*dt))); } }
    if (dir.y < -0.2) { want *= 1 - dir.y*0.35; acc *= 1.3; } else if (dir.y > 0.3) acc *= 0.85;
  }
  _mfa.copy(dir).multiplyScalar(want).sub(vel); const d = _mfa.length(), step = (want > 1 ? acc : acc*0.75)*dt; if (d > 1e-4) vel.addScaledVector(_mfa, Math.min(1 - Math.exp(-5*dt), step/d));
}
const beamMesh = makeBeam('#ffd060', 0.09), beamCore = makeBeam('#ffffff', 0.035), beam2Mesh = makeBeam('#ffd060', 0.09);
function hnFly(dt) {
  headWorld(tA); tB.set(0, 0, 0); let ext = 0;
  if (mode === 'vr') { for (const h of hands) { tC.copy(h.pos).sub(tA); ext += tC.length()/2; tB.add(tC); } tB.normalize(); }
  else { lookDir(tB); ext = DESK.keys.has('KeyW') ? 0.85 : 0.2; }
  const k = clamp((ext - 0.32)/0.38, 0, 1);
  // fists held right out for a second: you break into full speed, with a bang
  PW.boostT = k > 0.97 ? (PW.boostT || 0) + dt : Math.max(0, (PW.boostT || 0) - dt*3); PW.boomCool = (PW.boomCool || 0) - dt; const fast = PW.boostT > 1.1; if (fast && !PW.boosting && PW.boomCool <= 0 && vel.length() > 25) sonicBoom(); PW.boosting = fast;
  flyWeight(tB, k*(fast ? 64 : 44)*powerK(), (fast ? 46 : 34)*powerK(), 2.6, dt); if (k < 0.02) vel.y += Math.sin(performance.now()/700)*0.25*dt;
  PW.flySp = vel.length(); grounded = false; moveBody(svA.copy(vel).multiplyScalar(dt));
  storeVelocities(dt); for (const h of hands) { h.wasTouch = false; if (h.ctrl) curHand(h, h.last); }
  if (PW.flySp > 10 && Math.random() < 0.6) { headWorld(tA); spark(tA.addScaledVector(tB, -0.6).addScaledVector(Y_UP, -0.8), _fxv.copy(vel).multiplyScalar(-0.1), ME.hero === 'rx' ? '#c8f0ff' : '#fff0c0', 0.06, 0.4); }
  if (ME.hero === 'rx') for (const h of hands) if (Math.random() < 0.8) spark(h.pos, _fxv.copy(tB).multiplyScalar(-6).add(_r3()), Math.random() < 0.5 ? '#ffffff' : heroGlow(), 0.05, 0.25);
  if (PW.flySp > 3) reveal('power');
  return true;
}
function flyCheck(on) {
  const was = PW.fly; PW.fly = on;
  if (PW.fly && !was) { sfx('takeoff'); fxOut('fly', { on: 1 }); } if (!PW.fly && was) { PW.flySp = PW.boostT = 0; PW.boosting = false; fxOut('fly', { on: 0 }); }
}
// a beam: from o along d, as far as it goes. bounce: once off whatever it hits. Draws it, hurts what's in it, scorches where it lands
const _eyeR = new V3(), _eA = new V3(), _eB = new V3();
function beamFire(o, d, col, w, dmg, push, bounce, dt, twin) {
  const r = rayCast(o, d, 90), end = r ? r.p.clone() : o.clone().addScaledVector(d, 90);
  // drawn from a hand's length in front of you (a beam from inside your own eyes would only blind you)
  const s0 = _eA.copy(o).addScaledVector(d, Math.min(0.3, o.distanceTo(end)*0.5)).addScaledVector(Y_UP, -0.05);   // (and a touch below your eyeline, so you see it go)
  beamMesh.material.color.set(col);
  if (twin) { _eyeR.set(1, 0, 0).applyQuaternion(camera.getWorldQuaternion(_q)).multiplyScalar(0.032);   // one from each eye, meeting where you look
    setBeam(beamMesh, _eB.copy(s0).sub(_eyeR), end, w*(0.85 + Math.random()*0.3)); beam2Mesh.material.color.set(col); setBeam(beam2Mesh, _eB.copy(s0).add(_eyeR), end, w*(0.85 + Math.random()*0.3)); setBeam(beamCore, s0, end, w*0.25); }
  else { setBeam(beamMesh, s0, end, w*(0.85 + Math.random()*0.3)); setBeam(beamCore, s0, end, w*0.4); }
  hurtRay(o, d, o.distanceTo(end), 0.4 + w*2, dmg, 'beam');
  if (r) { burst(r.p, col, 3, 4, 0.08, 0.4, 3); if (Math.random() < 0.3) puff(r.p, _fxv.set(0, 1, 0), '#3a3430', 0.5, 1.6, 0.4); CITY_U.uHeat.value.set(r.p.x, r.p.y, r.p.z, 0.9); }
  if (bounce && r) { const n = RAY.n.clone(), rd = d.clone().addScaledVector(n, -2*d.dot(n)).normalize(), o2 = r.p.clone().addScaledVector(n, 0.05), r2 = rayCast(o2, rd, 45), e2 = r2 ? r2.p : o2.clone().addScaledVector(rd, 45);
    beam2Mesh.material.color.set(col); setBeam(beam2Mesh, o2, e2, w*0.8); hurtRay(o2, rd, o2.distanceTo(e2), 0.4 + w*2, dmg*0.7, 'beam'); if (r2) burst(r2.p, col, 2, 3, 0.07, 0.3, 3); } else if (!twin) beam2Mesh.visible = false;
  reveal('power'); return r;
}
function beamOff() { beamMesh.visible = beamCore.visible = beam2Mesh.visible = false; if (PW.beamOn) { PW.beamOn = false; fxOut('beam', { on: 0 }); } CITY_U.uHeat.value.w = Math.max(0, CITY_U.uHeat.value.w - 0.05); }
function beamOn(o, c, w, b) { if (!PW.beamOn) { PW.beamOn = true; sfx('beam'); fxOut('beam', { on: 1, o, c, w, b: b ? 1 : 0 }); } }
const eyesAt = (out) => { headWorld(out); return out.addScaledVector(lookDir(_v), 0.14).addScaledVector(Y_UP, -0.02); };
function hnTick(dt) {
  flyCheck((mode === 'vr' && hands[0].trig > 0.6 && hands[1].trig > 0.6) || (mode === 'desk' && DESK.fly && (ME.hero === 'hn' || ME.hero === 'rx')));
  headWorld(tD); PW.heat = Math.max(0, PW.heat - dt*0.35);
  // HEAT VISION: grips squeezed, hands down by your sides
  const sides = mode === 'vr' && hands.every(h => h.grip > 0.6 && h.trig < 0.5 && h.pos.y < tD.y - 0.5);
  if ((sides || (mode === 'desk' && DESK.keys.has('KeyE'))) && PW.heat < 1) {
    const o = eyesAt(new V3()), d = lookDir(new V3()); beamFire(o, d, '#ff3a20', 0.03, 12*powerK(), 0, false, dt, true); PW.heat += dt*0.28; beamOn('eyes', '#ff3a20', 0.045); if (sides) for (const h of hands) pulse(h, 0.25, 30);
  } else beamOff();
  // FREEZE BREATH: both hands cupped in front of your mouth
  lookDir(headFwd); const mouth = tC.copy(tD).addScaledVector(headFwd, 0.1).addScaledVector(Y_UP, -0.09);
  const cupped = mode === 'vr' && hands.every(h => h.pos.distanceTo(mouth) < 0.2 && h.grip < 0.5 && h.trig < 0.5);
  PW.frostT = (PW.frostT || 0) - dt;
  if (cupped || (mode === 'desk' && DESK.keys.has('KeyG'))) { for (let k = 0; k < 4; k++) spark(_fxw.copy(mouth).addScaledVector(headFwd, 0.2), _fxv.copy(headFwd).multiplyScalar(9 + Math.random()*5).add(_r3().multiplyScalar(1.6)), Math.random() < 0.5 ? '#e8f8ff' : '#a8dcff', 0.07, 0.7, -1, 1.5);
    if (PW.frostT <= 0) { PW.frostT = 0.5; frostCone(mouth.clone(), headFwd.clone(), false); } reveal('power'); }
  if (clapped(dt) || deskPress('KeyR')) { headWorld(tA); flashAt(tA, '#fff6d0', 1.4); burst(tA.addScaledVector(lookDir(tB), 0.5), '#fff6d0', 40, 9, 0.1, 0.5, 0); stunCone(tA, tB, 16, 6); sfx('flash'); reveal('power'); fxOut('flash', {}); }
}
function frostCone(o, d, remote) {
  for (let k = 0; k < 18; k++) puff(_fxw.copy(o).addScaledVector(d, 1 + Math.random()*6).add(_r3().multiplyScalar(0.8)), _fxv.copy(d).multiplyScalar(3), '#dff4ff', 0.6, 1.2, 0.35, 2);
  sfx('glide', o); if (remote) return; stunCone(o, d, 10, 5); fxOut('frost', {});
  for (const T of TARGETS) if (T.alive && T.p.distanceTo(o) < 10) for (let k = 0; k < 6; k++) spark(_fxw.copy(T.p).add(_r3().multiplyScalar(0.5)), _fxv.set(0, 0.5, 0), '#c8ecff', 0.06, 1.5);
}
// a clap: hands meeting fast
function clapped(dt) {
  PW.clapCool -= dt; if (mode !== 'vr' || !hands[0].ctrl || !hands[1].ctrl) return false;
  const d = hands[0].pos.distanceTo(hands[1].pos), close = (PW.lastGap ?? d) - d; PW.lastGap = d;
  if (d < 0.14 && close/dt > 2.2 && PW.clapCool <= 0) { PW.clapCool = 1.0; rumble(1, 80); return true; } return false;
}
function stunCone(o, dir, range, secs) { for (const T of TARGETS) { if (!T.alive) continue; _v.copy(T.p).sub(o); const d = _v.length(); if (d < range && _v.normalize().dot(dir) > 0.3) T.onHit(2, _v.clone().multiplyScalar(2), 'stun', secs); } }
// =====================================================================================================================
// BLUEPRINT: hold the trigger and draw in the air. Let go and it's built from hard light, and it's solid: climb it, run along it.
//   a straight line -> BRIDGE that way    an upward stroke -> a rising PLATFORM under you    a downward stroke -> a WALL
//   a loop -> SHIELD on that hand         a zigzag -> a HAMMER in that hand                  a jab -> a flying FIST
// =====================================================================================================================
const CON = { list: [], mat: null };
CON.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Color('#3ad0ff') }, uT: { value: 0 }, uA: { value: 1 } },
  vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vW; void main(){ vP = position; vN = normalize(normalMatrix*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform vec3 uC; uniform float uT, uA; varying vec3 vP; varying vec3 vN; varying vec3 vW; void main(){ vec3 g = abs(fract(vW*1.2) - 0.5); float grid = 1.0 - smoothstep(0.0, 0.05, min(min(g.x, g.y), g.z)); float rim = pow(1.0 - abs(vN.z), 2.0); float scan = 0.5 + 0.5*sin(vW.y*8.0 - uT*6.0); gl_FragColor = vec4(uC*(0.18 + grid*0.8 + rim*0.6 + scan*0.08)*uA, 1.0); }` });
const conGeo = new THREE.BoxGeometry(1, 1, 1);
function conMat(col) { const m = CON.mat.clone(); m.uniforms.uC.value = new THREE.Color(col); return m; }
function heroGlow() { const S = HERO_BY[ME.hero].suits[suitOf(ME.hero)]; return S.g || S.c4 || HERO_BY[ME.hero].col; }
// a solid thing at any angle is a run of small boxes along it (the city's solids are all square to the world)
function conSolid(c, a, b, w, thick, yTop) {
  const n = Math.max(1, Math.ceil(a.distanceTo(b)/0.6)), side = _v3.copy(b).sub(a).setY(0).normalize(), px = -side.z, pz = side.x;
  for (let k = 0; k < n; k++) { const t0 = k/n, t1 = (k + 1)/n, p = _v.lerpVectors(a, b, (t0 + t1)/2), ex = Math.abs(px)*w/2 + 0.35, ez = Math.abs(pz)*w/2 + 0.35, y1 = yTop ? p.y + yTop : p.y;
    const bx = [p.x - ex, y1 - thick, p.z - ez, p.x + ex, y1, p.z + ez]; DYN.push(bx); c.boxes.push(bx); }
}
function conAdd(kind, mesh, life, extra = {}) {
  const c = { kind, mesh, life, t: 0, boxes: [], ...extra }; scene.add(mesh); CON.list.push(c);
  while (CON.list.length > 5) conKill(CON.list[0]);
  sfx('construct', mesh.position); reveal('power'); return c;
}
function conKill(c) { scene.remove(c.mesh); for (const b of c.boxes) { const i = DYN.indexOf(b); if (i >= 0) DYN.splice(i, 1); } const i = CON.list.indexOf(c); if (i >= 0) CON.list.splice(i, 1); burst(c.mesh.position, heroGlow(), 16, 3, 0.06, 0.5, 0); for (const h of [0, 1]) if (PW.held[h] === c) PW.held[h] = null; }
function buildConstruct(kind, i, from, dir, remote) {
  const col = remote?.col || heroGlow(), K = powerK(), life = (remote?.life) || 22*K;
  headWorld(tA); const feet = remote ? new V3(...remote.f) : new V3(tA.x, feetY(), tA.z);
  if (!remote) fxOut('con', { kind, i, o: [from.x, from.y, from.z], d: [dir.x, dir.y, dir.z], f: [feet.x, feet.y, feet.z], col });
  if (kind === 'bridge') {
    const h = dir.clone(); const pitch = clamp(Math.atan2(h.y, Math.hypot(h.x, h.z)), -0.45, 0.45); h.y = 0; h.normalize(); const L = 18*K;
    const a = feet.clone().addScaledVector(h, 0.4), b = a.clone().addScaledVector(h, L*Math.cos(pitch)); b.y += L*Math.sin(pitch);
    const m = new THREE.Mesh(conGeo, conMat(col)); m.position.lerpVectors(a, b, 0.5).y -= 0.12; m.scale.set(2.4, 0.24, a.distanceTo(b)); m.lookAt(_v.copy(b).add(_v2.set(0, -0.12, 0)));
    const c = conAdd('bridge', m, life); conSolid(c, a, b, 2.4, 0.24, 0); return c;
  }
  if (kind === 'wall') {
    const h = dir.clone().setY(0).normalize(), mid = feet.clone().addScaledVector(h, 3), s = new V3(-h.z, 0, h.x), a = mid.clone().addScaledVector(s, -3), b = mid.clone().addScaledVector(s, 3);
    const m = new THREE.Mesh(conGeo, conMat(col)); m.position.copy(mid).y += 2.2; m.scale.set(6, 4.4, 0.3); m.lookAt(_v.copy(m.position).add(h));
    const c = conAdd('wall', m, life); conSolid(c, a, b, 0.3, 4.4, 4.4); c.shield = { p: m.position.clone(), n: h.clone(), r: 3.2 }; return c;
  }
  if (kind === 'platform') {
    const m = new THREE.Mesh(conGeo, conMat(col)); m.scale.set(3, 0.3, 3); m.position.copy(feet).y -= 0.15;
    const c = conAdd('platform', m, life, { y0: feet.y - 0.15, rise: 7*K }); const bx = [0, 0, 0, 0, 0, 0]; DYN.push(bx); c.boxes.push(bx); c.box = bx; return c;
  }
  if (kind === 'shield') {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.06, 24).rotateX(Math.PI/2), conMat(col)); m.position.copy(from);
    return conAdd('shield', m, remote ? life : 10*K, { hand: i, shield: { p: m.position, n: new V3(0, 0, -1), r: 1.2 } });
  }
  if (kind === 'hammer') {
    const g = new THREE.Group(); const head = new THREE.Mesh(conGeo, conMat(col)); head.scale.set(0.55, 0.55, 0.9); head.position.set(0, 0, -0.85); const shaft = new THREE.Mesh(conGeo, conMat(col)); shaft.scale.set(0.09, 0.09, 0.8); shaft.position.set(0, 0, -0.4); g.add(head, shaft); g.position.copy(from);
    return conAdd('hammer', g, remote ? life : 14*K, { hand: i });
  }
  if (kind === 'fist') {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 10), conMat(col)); m.position.copy(from);
    if (!remote) shoot({ kind: 'fist', o: from.clone(), v: dir.clone().multiplyScalar(32), col, size: 0.4, dmg: 45*K, push: 16, grav: 0, mesh: m });
    else shoot({ kind: 'fist', o: from.clone(), v: dir.clone().multiplyScalar(32), col, size: 0.4, dmg: 0, push: 0, grav: 0, mesh: m, fake: true });
    scene.add(m); sfx('construct', from); return null;
  }
}
// what shape did you draw?
function classify(pts) {
  if (pts.length < 3) return 'fist';
  let len = 0; for (let k = 1; k < pts.length; k++) len += pts[k].distanceTo(pts[k - 1]);
  const D = pts[pts.length - 1].clone().sub(pts[0]), dl = D.length();
  if (len < 0.22) return 'fist';
  if (len > 0.6 && dl < len*0.28) return 'shield';
  let turns = 0, prev = null; for (let k = 1; k < pts.length; k++) { const s = pts[k].clone().sub(pts[k - 1]); if (s.length() < 0.06) continue; s.normalize(); if (prev && s.dot(prev) < -0.2) turns++; prev = s; }
  if (turns >= 3) return 'hammer';
  if (D.y > dl*0.65) return 'platform';
  if (D.y < -dl*0.65) return 'wall';
  return 'bridge';
}
// LUMEN's BUBBLE: the face button wraps you in a ball of light. Push your right hand out from your chest the way you want to go
// (further out = faster); bring it in to hover. The face button again pops it
const BUBBLE = new THREE.Mesh(new THREE.SphereGeometry(1.05, 24, 16), new THREE.MeshBasicMaterial({ color: '#4aff7a', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }));
BUBBLE.visible = false; scene.add(BUBBLE);
function bubbleFly(dt) {
  const K = powerK(); let ext = 0;
  if (mode === 'vr') { tB.copy(hands[1].pos).sub(chestPt); ext = clamp((tB.length() - 0.25)/0.35, 0, 1); tB.normalize(); } else { lookDir(tB); ext = DESK.keys.has('KeyW') ? 1 : 0; }
  flyWeight(tB, ext*22*K, 22*K, 3, dt); grounded = false; moveBody(svA.copy(vel).multiplyScalar(dt));
  storeVelocities(dt); for (const h of hands) { h.wasTouch = false; if (h.ctrl) curHand(h, h.last); } reveal('power'); return true;
}
function bpTick(dt) {
  CON.mat.uniforms.uT.value = performance.now()/1000;
  if (facePressed() && ME.suited) { PW.bubble = !PW.bubble; sfx(PW.bubble ? 'takeoff' : 'off'); fxOut('bubble', { on: PW.bubble ? 1 : 0 }); if (!PW.bubble) vel.multiplyScalar(0.5); }
  if (!ME.suited) PW.bubble = false;
  BUBBLE.visible = !!PW.bubble; if (PW.bubble) { headWorld(tA); BUBBLE.position.copy(tA).addScaledVector(Y_UP, -0.45); BUBBLE.material.color.set(heroGlow()); BUBBLE.material.opacity = 0.13 + Math.sin(performance.now()/200)*0.03; return; }
  if (mode === 'vr') for (const i of [0, 1]) {
    const h = hands[i];
    if (h.trig > 0.6) { const D = PW.draw[i] || (PW.draw[i] = []); if (!D.length || D[D.length - 1].distanceTo(h.pos) > 0.03) { D.push(h.pos.clone()); spark(h.pos, _fxv.set(0, 0, 0), heroGlow(), 0.05, 1.2); } }
    else if (PW.draw[i]) { const D = PW.draw[i]; PW.draw[i] = null; const k = classify(D); const dir = D.length > 1 ? D[D.length - 1].clone().sub(D[0]).normalize() : handAim(h, tA).clone(); buildConstruct(k, i, h.pos.clone(), k === 'fist' ? handAim(h, tB).clone() : k === 'wall' || k === 'platform' ? lookDir(tB).clone() : dir); }
  } else if (mode === 'desk') { lookDir(tB); if (deskPress('KeyE')) buildConstruct('bridge', 1, hands[1].pos.clone(), tB.clone()); if (deskPress('KeyQ')) buildConstruct('platform', 1, hands[1].pos.clone(), tB.clone()); if (deskPress('KeyR')) buildConstruct('wall', 1, hands[1].pos.clone(), tB.clone()); if (deskPress('KeyG')) buildConstruct('fist', 1, hands[1].pos.clone(), tB.clone()); }
}
function conTick(dt) {
  for (const c of [...CON.list]) {
    c.t += dt; const fade = clamp((c.life - c.t)/1.5, 0, 1); (c.mesh.material || c.mesh.children[0].material).uniforms.uA.value = fade*(0.8 + 0.2*Math.sin(c.t*20)*(fade < 1 ? 1 : 0));
    if (c.mesh.children) for (const m of c.mesh.children) m.material.uniforms && (m.material.uniforms.uA.value = fade);
    if (c.t > c.life) { conKill(c); continue; }
    if (c.kind === 'platform') { const y = c.y0 + Math.min(1, c.t/2)*c.rise, p = c.mesh.position; p.y = y; const b = c.box; b[0] = p.x - 1.5; b[1] = y - 0.15; b[2] = p.z - 1.5; b[3] = p.x + 1.5; b[4] = y + 0.15; b[5] = p.z + 1.5; }
    if (c.follow && c.hand !== undefined) { if (!peers.has(c.remote)) { conKill(c); continue; } c.mesh.position.copy(c.follow.hand[c.hand]); c.mesh.quaternion.copy(c.follow.tHandQ[c.hand]); }   // (somebody else's: it goes with their hand)
    if ((c.kind === 'shield' || c.kind === 'hammer') && !c.remote) {
      const h = hands[c.hand]; if (mode === 'vr' && h.ctrl) { c.mesh.position.copy(h.pos); c.mesh.quaternion.copy(h.ctrl.getWorldQuaternion(aimQ)); } else { c.mesh.position.copy(hands[1].pos); c.mesh.quaternion.copy(camera.getWorldQuaternion(aimQ)); }
      if (c.shield) c.shield.n.set(0, 0, -1).applyQuaternion(c.mesh.quaternion);
      if (c.kind === 'hammer') { const sp = h.vel.length(); if (sp > 2.5) { const tip = _v.set(0, 0, -0.85).applyQuaternion(c.mesh.quaternion).add(c.mesh.position); for (const T of TARGETS) if (T.alive && tip.distanceTo(T.p) < T.r + 0.6 && !(hitCool.get(T) > performance.now())) { hitCool.set(T, performance.now() + 400); T.onHit(sp*12*powerK(), h.vel.clone().setLength(Math.min(30, sp*4)), 'hammer'); burst(tip, heroGlow(), 20, 5); sfx('smash', tip); pulse(h, 1, 80); }
        if (tip.y < groundAt(tip.x, tip.z) + 0.3 && sp > 5 && !(PW.hamSlam > performance.now())) { PW.hamSlam = performance.now() + 600; hurtArea(tip, 5, 25, 10); dustRing(tip, 3); sfx('slam', tip); rumble(1, 120); } } }
    }
  }
}
// is this shot stopped by a shield or a light wall?
CON.shieldBlocks = from => { if (!from) return false; headWorld(tA); for (const c of CON.list) if (c.shield) { _v.copy(from).sub(tA); if (_v.dot(c.shield.n) > 0 && tA.distanceTo(c.shield.p) < 3.5) { burst(c.shield.p, heroGlow(), 10, 3); sfx('block', c.shield.p); return true; } } return false; };
// =====================================================================================================================
// CORNERSTONE: squeeze the grip on anything heavy to lift it, swing and let go to throw. Both fists up high and down hard: SLAM.
// Crouch low and spring up: SUPER LEAP. Clap: THUNDERCLAP.
// =====================================================================================================================
function csTick(dt) {
  headWorld(tA); lookDir(headFwd);
  // grabbing and throwing
  for (const i of [0, 1]) { const h = hands[i];
    if (mode === 'vr' && pressed(h, 'grip') && !PW.held[i]) { const P = PROPS.nearest(h.pos, 1.3); if (P) { PW.held[i] = P; PROPS.grab(P, i); sfx('lift', h.pos); reveal('power'); } }
    if (PW.held[i] && (mode === 'vr' ? h.grip < 0.3 : false)) { const P = PW.held[i]; PW.held[i] = null; PROPS.release(P, h.vel.clone().multiplyScalar(2.6*powerK()).clampLength(0, 45)); sfx('throw', h.pos); }
  }
  if (mode === 'desk' && deskPress('KeyE')) { if (PW.held[1]) { const P = PW.held[1]; PW.held[1] = null; PROPS.release(P, headFwd.clone().multiplyScalar(28)); sfx('throw'); } else { const P = PROPS.nearest(hands[1].pos, 3); if (P) { PW.held[1] = P; PROPS.grab(P, 1); sfx('lift'); reveal('power'); } } }
  // the slam
  if (mode === 'vr' && hands[0].pos.y > tA.y + 0.05 && hands[1].pos.y > tA.y + 0.05) PW.slamUp = 0.8; else PW.slamUp -= dt;
  if ((PW.slamUp > 0 && hands[0].vel.y < -4 && hands[1].vel.y < -4) || deskPress('KeyQ')) { PW.slamUp = 0; const g = tB.set(tA.x, Math.max(groundAt(tA.x, tA.z), feetY()), tA.z); hurtArea(g, 10*powerK(), 40*powerK(), 16); dustRing(g, 5, 36); burst(g, '#ffcf80', 30, 8, 0.1, 0.6, 9); sfx('slam', g); rumble(1, 200); reveal('power'); fxOut('slam', { p: [g.x, g.y, g.z] }); if (!grounded) vel.y = -20; }
  // the super leap: crouch, then spring
  const standH = ME.stand, low = !FLIP.tilt && (tA.y - rig.position.y)/rig.scale.y < standH - 0.38;
  if (mode === 'vr') { if (low && grounded) PW.crouchT = 0.6; else PW.crouchT -= dt; }
  const headVy = (tA.y - (PW.lastHeadY ?? tA.y))/dt; PW.lastHeadY = tA.y;
  if (faceHeld()) { PW.jumpCharge = Math.min(1, (PW.jumpCharge || 0) + dt*1.2); if (Math.random() < 0.5) dustRing(rig.position, 0.6 + PW.jumpCharge, 4); for (const h of hands) pulse(h, 0.2 + PW.jumpCharge*0.5, 20); }
  else if (PW.jumpCharge > 0) { const c = PW.jumpCharge; PW.jumpCharge = 0; if (grounded || airT < 0.3) { vel.set(headFwd.x*(6 + c*10), (14 + c*16)*powerK(), headFwd.z*(6 + c*10)); dustRing(rig.position, 2 + c*4, 24); burst(rig.position, '#ffcf80', 20, 6); sfx('slam', rig.position); rumble(0.8, 100); reveal('power'); xrHold = 0; for (const h of hands) h.wasTouch = false; } }
  if ((PW.crouchT > 0 && headVy > 1.3 && !low) || deskPress('KeyR')) { PW.crouchT = 0; vel.set(headFwd.x*10, 24*powerK(), headFwd.z*10); dustRing(rig.position, 2); sfx('leap'); reveal('power'); xrHold = 0; for (const h of hands) h.wasTouch = false; }
  // the clap. Fingers pointing at the ground when you clap: a THUNDER LAUNCH, the shockwave blasts you up into the sky (clap again
  // on the way up to go higher and further: that's how BRUTEFORCE flies)
  const clap = clapped(dt), down = mode === 'vr' && hands.every(h => _v.set(0, 0, -1).applyQuaternion(h.q).y < -0.5);
  if ((down && clap) || (mode === 'desk' && deskPress('KeyY'))) { PW.clapCool = 0.45; const K = powerK(), fw = _fxv.copy(headFwd).setY(0); if (fw.lengthSq() < 1e-4) fw.set(0, 0, -1); fw.normalize();
    const g = tB.set(tA.x, Math.max(groundAt(tA.x, tA.z), feetY()), tA.z), onGround = grounded || airT < 0.3;
    if (onGround) vel.set(fw.x*7, 21*K, fw.z*7); else { vel.y = Math.min(Math.max(vel.y, 0) + 15*K, 28); vel.x += fw.x*6; vel.z += fw.z*6; }
    flashAt(tA, '#ffffff', 0.7); if (onGround) { hurtArea(g, 7, 18*K, 14, 'clap'); dustRing(g, 5, 30); } for (let k = 0; k < 24; k++) puff(rig.position.clone(), _r3().multiplyScalar(5).setY(-6 - Math.random()*6), '#d8d0c0', 0.8, 1, 0.35, 3);
    sfx('thunder'); rumble(1, 160); reveal('power'); fxOut('clap', {}); xrHold = 0; for (const h of hands) h.wasTouch = false; }
  else if (clap) { hurtArea(tA.clone().addScaledVector(headFwd, 4), 6, 20, 22, 'clap'); flashAt(tA, '#ffffff', 0.6); for (let k = 0; k < 30; k++) puff(tA.clone().addScaledVector(headFwd, 1), _fxv.copy(headFwd).multiplyScalar(14).add(_r3().multiplyScalar(3)), '#d8d0c0', 0.6, 1, 0.35, 3); sfx('thunder'); reveal('power'); fxOut('clap', {}); }
}
// a hard landing makes a crater of a shockwave
impactFn = (s, n) => { if (ME.hero === 'cs' && s > 14 && n.y > 0.6) { headWorld(tA); tA.y = feetY(); hurtArea(tA, 6, s*1.5, 10); dustRing(tA, 4); sfx('slam', tA); rumble(1, 150); } };
// smoke (a cloud nobody can see into: see SECRET IDENTITY)
function smokeCloud(p, remote) { for (let k = 0; k < 40; k++) puff(p.clone().add(_r3().multiplyScalar(1.5)).setY(p.y + Math.random()*2), _r3().multiplyScalar(2.5), '#5a5a5e', 2.2, 6 + Math.random()*2, 0.8, 1.5); SMOKES.push({ p: p.clone(), t: 7 }); sfx('smoke', p); if (!remote) { fxOut('smoke', { p: [p.x, p.y, p.z] }); stunCone(p, Y_UP, 6, 6); } }
const SMOKES = [];   // (inside one, nobody can see who you are)
const inSmoke = p => SMOKES.some(s => s.t > 0 && s.p.distanceTo(p) < 6);
// =====================================================================================================================
// REACTOR: both triggers held: fly on your thrusters (like HIGHNOON, push your hands the way you want to go). One open hand out and
// its trigger: a REPULSOR blast from the palm. Both fists squeezed at your chest: the CHEST BEAM (it overheats if you hold it too long)
// =====================================================================================================================
// your palms: the way each open hand faces (the jets and repulsors are in them)
const _pq2 = new Q4(); function palmDir(h, out) { return out.set(h.i ? -1 : 1, 0, 0).applyQuaternion(h.ctrl ? h.ctrl.getWorldQuaternion(_pq2) : camera.getWorldQuaternion(_pq2)); }
// REACTOR flies on the jets in his palms: each pushes you the opposite way to where that palm faces, as hard as its trigger is pulled.
// Palms down: you lift (half triggers hover). Palms back: you shoot forward. Let go of the triggers and you fall
function rxFly(dt) {
  tB.set(0, 0, 0); const K = powerK();
  if (mode === 'vr') { for (const h of hands) tB.addScaledVector(palmDir(h, tC), -h.trig); }
  else { lookDir(tB); tB.multiplyScalar(DESK.keys.has('KeyW') ? 1.6 : 0.2); tB.y += 1.0; }
  vel.addScaledVector(tB, 13*K*dt); vel.y -= GRAVITY*dt; vel.multiplyScalar(Math.exp(-0.55*dt));
  const sp = vel.length(), top = 42*K; if (sp > top) vel.multiplyScalar(top/sp);
  PW.flySp = vel.length(); grounded = false; moveBody(svA.copy(vel).multiplyScalar(dt));
  storeVelocities(dt); for (const h of hands) { h.wasTouch = false; if (h.ctrl) curHand(h, h.last); }
  const glow = heroGlow(); for (const h of hands) if (mode !== 'vr' || h.trig > 0.15) { palmDir(h, tC); for (let k = 0; k < 2; k++) spark(_fxw.copy(h.pos).addScaledVector(tC, 0.06), _fxv.copy(tC).multiplyScalar(7 + Math.random()*4).add(_r3()), k ? glow : '#ffffff', 0.06, 0.18); }
  if (PW.flySp > 3) reveal('power'); return true;
}
function rxTick(dt) {
  flyCheck((mode === 'vr' && hands[0].trig > 0.35 && hands[1].trig > 0.35) || (mode === 'desk' && DESK.fly));
  headWorld(tD); PW.heat = Math.max(0, PW.heat - dt*0.3); const glow = heroGlow();
  // the repulsor: a short wait, so pulling both triggers to fly doesn't fire one
  for (const i of [0, 1]) { const h = hands[i], o = hands[1 - i];
    if (mode === 'vr' && pressed(h, 'trig') && h.grip < 0.4 && o.trig < 0.3 && !PW.fly) PW.rep = { i, t: 0.12 };
  }
  if (PW.rep) { PW.rep.t -= dt; const h = hands[PW.rep.i], o = hands[1 - PW.rep.i]; if (o.trig > 0.6) PW.rep = null; else if (PW.rep.t <= 0) { repulsor(h.pos.clone(), palmDir(h, tA).clone(), h); PW.rep = null; } }
  if (deskPress('KeyE')) repulsor(hands[1].pos.clone(), lookDir(tA).clone(), null);
  // the chest beam
  const chest = mode === 'vr' && hands.every(h => h.grip > 0.6 && h.pos.distanceTo(chestPt) < 0.32);
  if ((chest || (mode === 'desk' && DESK.keys.has('KeyR'))) && PW.heat < 1) { const o = chestPt.clone().addScaledVector(lookDir(tB), 0.15), d = lookDir(new V3()); beamFire(o, d, glow, 0.14, 16*powerK(), 0, false, dt); PW.heat += dt*0.32; beamOn('chest', glow, 0.14); }
  else beamOff();
  // the palms glow while a trigger is half pulled
  if (mode === 'vr') for (const h of hands) if (h.trig > 0.2 && !PW.fly && Math.random() < 0.5) spark(h.pos, _fxv.set(0, 0, 0), glow, 0.04, 0.15);
}
function repulsor(o, d, h) {
  shoot({ kind: 'repulsor', o: o.addScaledVector(d, 0.1), v: d.clone().multiplyScalar(55), col: heroGlow(), size: 0.11, dmg: 34*powerK(), push: 14, grav: 0, life: 1.6 });
  sfx('beam', o); burst(o, heroGlow(), 8, 3, 0.05, 0.2, 0); if (h) pulse(h, 0.8, 60); vel.addScaledVector(d, -0.6); reveal('power');
}
// =====================================================================================================================
// STORMWARDEN: squeeze the right grip and the HAMMER flies to your hand. Swing hard and let go: THROW. Squeeze again: it comes back.
// Hammer up over your head + trigger: LIGHTNING where you look. Hammer out in front + trigger held: it pulls you through the air.
// =====================================================================================================================
function makeHammer() {
  const g = new THREE.Group(), metal = new THREE.MeshLambertMaterial({ color: '#9aa0a8', emissive: '#1a1e24' }), grip = new THREE.MeshLambertMaterial({ color: '#4a2e1c' });
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.22), metal); head.position.y = 0.3; const band = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.124, 0.03), grip); band.position.y = 0.3;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.36, 8), grip); shaft.position.y = 0.1; const loop = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 4, 10), grip); loop.position.y = -0.1;
  g.add(head, band, shaft, loop); g.visible = false; scene.add(g); return g;
}
const HAMMER = makeHammer(), HAM_GRIP = new Q4().setFromAxisAngle(new V3(1, 0, 0), -Math.PI/2);   // (the handle runs through your fist, head forward)
function hammerToHand(h) { if (mode === 'vr' && h.ctrl) { HAMMER.position.copy(h.last); HAMMER.quaternion.copy(h.q).multiply(HAM_GRIP); HAMMER.translateY(-0.04); }
  else { camera.getWorldQuaternion(HAMMER.quaternion); HAMMER.position.copy(h.pos).addScaledVector(Y_UP, -0.12); HAMMER.quaternion.multiply(_hq.setFromAxisAngle(new V3(1, 0, 0), -0.5)); } }
const _hq = new Q4();
function swTick(dt) {
  const h = hands[1], K = powerK(); headWorld(tD); PW.boltCool = (PW.boltCool || 0) - dt;
  if (!PW.ham) PW.ham = 'away';
  const call = (mode === 'vr' && pressed(h, 'grip')) || deskPress('KeyQ');
  if (call) { if (PW.ham === 'away') { PW.ham = 'hand'; hammerToHand(h); burst(h.pos, '#cfe8ff', 14, 3, 0.05, 0.3, 0); sfx('thunder', h.pos); reveal('power'); } else if (PW.ham === 'stuck' || PW.ham === 'fly') { PW.ham = 'back'; fxOut('ham', { s: 'back' }); PW.hamV.set(0, 0, 0); sfx('glide', PW.hamP); } }
  if (PW.ham === 'hand') {
    hammerToHand(h); HAMMER.visible = true;
    const sp = h.vel.length(), hh = HAMMER.localToWorld(_v.set(0, 0.3, 0)); if (sp > 3) for (const T of TARGETS) if (T.alive && T.p.distanceTo(hh) < T.r + 0.4 && !(hitCool.get(T) > performance.now())) { hitCool.set(T, performance.now() + 400); T.onHit(sp*10*K, h.vel.clone().setLength(Math.min(30, sp*4)), 'hammer'); burst(_v, '#cfe8ff', 18, 5); sfx('smash', _v); pulse(h, 1, 80); reveal('power'); }
    // let go: thrown if you were swinging, back to wherever it lives if not
    const letGo = mode === 'vr' ? h.grip < 0.3 : deskPress('KeyE');
    if (letGo) { if (sp > 3 || mode === 'desk') { const v = mode === 'vr' ? h.vel.clone().normalize() : lookDir(new V3()); PW.ham = 'fly'; PW.hamP = HAMMER.position.clone(); PW.hamV = v.multiplyScalar(42*K); PW.hamT = 0; sfx('throw', h.pos); fxOut('shot', { kk: 'hammer', o: [PW.hamP.x, PW.hamP.y, PW.hamP.z], v: [PW.hamV.x, PW.hamV.y, PW.hamV.z], c: '#9aa0a8', z: 0.2, g: 0, l: 1.2 }); reveal('power'); }
      else { PW.ham = 'away'; burst(h.pos, '#cfe8ff', 8, 2, 0.04, 0.3, 0); } }
    // LIGHTNING: held up over your head, trigger
    if (((mode === 'vr' && hands[0].pos.y > tD.y + 0.05 && pressed(hands[0], 'trig')) || deskPress('KeyR')) && PW.boltCool <= 0) { PW.boltCool = 1.4; const r = rayCast(tD.clone(), lookDir(tB).clone(), 140); const at = r ? r.p.clone() : tD.clone().addScaledVector(tB, 60); lightningAt(at, false); }
    // FLIGHT: the right trigger held with your arm out: you fly the way your arm points (straight up, down, anywhere)
    PW.swFly = (mode === 'vr' && h.trig > 0.6 && h.pos.distanceTo(chestPt) > 0.38) || (mode === 'desk' && DESK.fly);
  } else { PW.swFly = false; if (PW.ham === 'away') HAMMER.visible = false; }
  if (PW.ham === 'fly' || PW.ham === 'back') {
    HAMMER.visible = true; PW.hamT += dt;
    if (PW.ham === 'back') { tA.copy(h.pos).sub(PW.hamP); const d = tA.length(); if (d < 0.35) { if (h.grip > 0.5 || mode === 'desk') { PW.ham = 'hand'; pulse(h, 1, 90); sfx('block', h.pos); } else PW.ham = 'away'; } else PW.hamV.lerp(tA.multiplyScalar(1/d*Math.min(55, 12 + PW.hamT*60)), 1 - Math.exp(-8*dt)); }
    const step = PW.hamV.clone().multiplyScalar(dt), r = PW.ham === 'fly' ? rayCast(PW.hamP, step.clone().normalize(), step.length() + 0.1) : null;
    for (const T of TARGETS) if (T.alive && T.p.distanceTo(PW.hamP) < T.r + 0.35 && !(hitCool.get(T) > performance.now())) { hitCool.set(T, performance.now() + 500); T.onHit(55*K, PW.hamV.clone().setLength(18), 'hammer'); burst(PW.hamP, '#cfe8ff', 20, 5); sfx('smash', PW.hamP); }
    if (r) { PW.ham = 'stuck'; PW.hamP.copy(r.p); fxOut('ham', { s: 'stuck', p: [r.p.x, r.p.y, r.p.z] }); burst(r.p, '#cfe8ff', 20, 5); dustRing(r.p, 1.5, 12); sfx('slam', r.p); hurtArea(r.p, 3, 25*K, 10); }
    else PW.hamP.add(step); if (PW.ham === 'fly' && PW.hamT > 1.4) { PW.ham = 'back'; fxOut('ham', { s: 'back' }); }
    HAMMER.position.copy(PW.hamP); HAMMER.rotation.x += dt*18; if (Math.random() < 0.5) spark(PW.hamP, _fxv.set(0, 0, 0), '#cfe8ff', 0.05, 0.3);
  }
}
function swFly(dt) {
  const h = hands[1], K = powerK();
  let ext = 1; if (mode === 'vr') { tB.copy(h.pos).sub(chestPt); ext = clamp((tB.length() - 0.3)/0.3, 0.35, 1); tB.normalize(); } else lookDir(tB);
  if (grounded && tB.y < 0.2) { tB.y = 0.2; tB.normalize(); }   // (off the ground, never into it)
  flyWeight(tB, 36*K*ext, 32*K, 2.4, dt); grounded = false; moveBody(svA.copy(vel).multiplyScalar(dt));
  storeVelocities(dt); for (const q of hands) { q.wasTouch = false; if (q.ctrl) curHand(q, q.last); }
  if (Math.random() < 0.5) spark(HAMMER.position, _fxv.copy(vel).multiplyScalar(-0.1), '#cfe8ff', 0.05, 0.3); reveal('power'); return true;
}
// lightning: a jagged bolt from the sky (several glowing segments), a flash, thunder, and everyone where it lands knocked flat
const BOLT = Array.from({ length: 9 }, () => makeBeam('#d8ecff', 0.1)); let boltT = 0;
function lightningAt(p, remote) {
  let a = p.clone().add(_v.set((Math.random() - 0.5)*6, 45, (Math.random() - 0.5)*6)); const n = BOLT.length;
  for (let i = 0; i < n; i++) { const t = (i + 1)/n, b = i === n - 1 ? p.clone() : a.clone().lerp(p, 1/(n - i)).add(_v.set((Math.random() - 0.5)*2.4, 0, (Math.random() - 0.5)*2.4)); setBeam(BOLT[i], a, b, 0.09 + 0.08*(1 - t)); a = b; }
  boltT = 0.28; flashAt(p.clone().add(_v.set(0, 3, 0)), '#cfe8ff', 2.2); sfx('thunder', p); burst(p, '#e0f0ff', 40, 9, 0.1, 0.6, 6); dustRing(p, 3, 20);
  if (remote) return; hurtArea(p, 5*powerK(), 55*powerK(), 14, 'bolt'); for (const T of TARGETS) if (T.alive && T.p.distanceTo(p) < 6) T.onHit(1, _v.set(0, 2, 0), 'stun', 4); fxOut('bolt', { p: [p.x, p.y, p.z] }); reveal('power'); rumble(1, 150);
}
onTick(6, dt => { if (boltT > 0) { boltT -= dt; for (const b of BOLT) b.material.opacity = Math.random() < 0.3 ? 0.3 : 0.95; if (boltT <= 0) for (const b of BOLT) b.visible = false; } });
// =====================================================================================================================
// CINDERSKULL: a trigger held and that arm swung: a burning CHAIN lashes out. An open hand held out, grip squeezed: HELLFIRE pours from it
// =====================================================================================================================
// a chain: links that hang from your hand, swing and whip with it (and burn)
const CH_N = 12, CH_L = 0.3;
function makeChain(col) { const C = { on: false, p: Array.from({ length: CH_N }, () => new V3()), o: Array.from({ length: CH_N }, () => new V3()), seg: [], col };
  for (let i = 0; i < CH_N - 1; i++) { const m = makeBeam(col, 0.016); C.seg.push(m); } return C; }
function chainTick(C, hand, dt, on, col) {
  if (!on) { if (C.on) { C.on = false; for (const m of C.seg) m.visible = false; } return 0; }
  if (!C.on) { C.on = true; for (let i = 0; i < CH_N; i++) { C.p[i].copy(hand).addScaledVector(Y_UP, -i*0.05); C.o[i].copy(C.p[i]); } }
  const st = Math.min(dt, 1/30); let tipSp = 0;
  for (let i = 1; i < CH_N; i++) { const P = C.p[i], O = C.o[i]; _v.copy(P).sub(O).multiplyScalar(0.985); O.copy(P); P.add(_v); P.y -= 9.8*st*st; const g = groundAt(P.x, P.z) + 0.03; if (P.y < g) P.y = g; }
  C.p[0].copy(hand); C.o[0].copy(hand);
  for (let it = 0; it < 4; it++) for (let i = 0; i < CH_N - 1; i++) { const a = C.p[i], b = C.p[i + 1]; _v.copy(b).sub(a); const d = _v.length() || 1e-4, f = (d - CH_L)/d; if (i === 0) b.addScaledVector(_v, -f); else { a.addScaledVector(_v, f*0.5); b.addScaledVector(_v, -f*0.5); } }
  tipSp = C.p[CH_N - 1].distanceTo(C.o[CH_N - 1])/st;
  for (let i = 0; i < CH_N - 1; i++) { C.seg[i].material.color.set(col); setBeam(C.seg[i], C.p[i], C.p[i + 1], 0.014 + 0.006*Math.random()); }
  if (Math.random() < 0.9) { const k = 1 + Math.floor(Math.random()*(CH_N - 1)); spark(C.p[k], _fxv.set(0, 1.2, 0).add(_r3().multiplyScalar(0.5)), Math.random() < 0.6 ? col : '#ffd060', 0.07, 0.35, -2); }
  return tipSp;
}
const CHAIN = [makeChain('#ff8a30'), makeChain('#ff8a30')];
// CINDERSKULL's HELLCYCLE: the face button calls it up under you (and sends it back). Hold it by the handlebars: right trigger to go,
// left trigger to brake, twist the handlebars to steer. It burns through anyone in its way
const BIKE = (() => {
  const g = new THREE.Group(), dark = new THREE.MeshLambertMaterial({ color: '#1a1a1e' }), chrome = new THREE.MeshLambertMaterial({ color: '#9aa0a8', emissive: '#202428' }), flame = new THREE.MeshBasicMaterial({ color: '#ff6a1a', toneMapped: false });
  for (const z of [-0.75, 0.72]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.09, 8, 22).rotateY(Math.PI/2), dark); w.position.set(0, 0.36, z); g.add(w); const f = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 4, 22).rotateY(Math.PI/2), flame); f.position.copy(w.position); g.add(f); }
  const add = (geo, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o; };
  add(new THREE.BoxGeometry(0.22, 0.28, 1.1), dark, 0, 0.62, 0); add(new THREE.BoxGeometry(0.3, 0.22, 0.45), chrome, 0, 0.82, -0.25); add(new THREE.BoxGeometry(0.28, 0.1, 0.55), dark, 0, 0.82, 0.3);
  add(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 6), chrome, 0, 0.62, -0.62, -0.45); add(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 6).rotateZ(Math.PI/2), chrome, 0, 1.02, -0.78);
  add(new THREE.CylinderGeometry(0.05, 0.08, 0.5, 6).rotateX(Math.PI/2), chrome, 0.16, 0.42, 0.55); add(new THREE.SphereGeometry(0.08, 8, 6), flame, 0, 0.88, -0.86);
  g.visible = false; scene.add(g); return { g, yaw: 0, sp: 0 };
})();
function bikeRide(dt) {
  const K = powerK(); let thr = 0, brk = 0, turn = 0;
  if (mode === 'vr') { thr = hands[1].trig || 0; brk = hands[0].trig || 0; const r = tB.copy(hands[1].pos).sub(hands[0].pos).setY(0); if (r.lengthSq() > 0.01) { const want = Math.atan2(-r.z, r.x); let d = want - BIKE.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); turn = clamp(d*2.2, -1.8, 1.8); } }
  else { thr = DESK.keys.has('KeyW') ? 1 : 0; brk = DESK.keys.has('KeyS') ? 1 : 0; turn = (DESK.keys.has('KeyA') ? 1.6 : 0) - (DESK.keys.has('KeyD') ? 1.6 : 0); }
  BIKE.sp += (thr*18 - brk*26*Math.sign(BIKE.sp || 1))*dt; if (brk > 0.5 && Math.abs(BIKE.sp) < 1) BIKE.sp -= brk*6*dt; BIKE.sp = clamp(BIKE.sp*Math.exp(-0.3*dt), -6, 36*K);
  const dy = turn*Math.min(1, Math.abs(BIKE.sp)/3)*dt; BIKE.yaw += dy; if (mode === 'vr') turnBy(dy); else DESK.yaw += dy;
  const fx = -Math.sin(BIKE.yaw), fz = -Math.cos(BIKE.yaw); vel.x = fx*BIKE.sp; vel.z = fz*BIKE.sp; vel.y -= GRAVITY*dt;
  const p0 = tC.copy(rig.position); moveBody(svA.copy(vel).multiplyScalar(dt)); if (grounded && vel.y < 0) vel.y = 0;
  const moved = Math.hypot(rig.position.x - p0.x, rig.position.z - p0.z), want = Math.abs(BIKE.sp)*dt; if (want > 0.05 && moved < want*0.4) { if (Math.abs(BIKE.sp) > 12) { sfx('crash0', p0); rumble(0.8, 120); } BIKE.sp *= 0.3; }
  storeVelocities(dt); for (const h of hands) { h.wasTouch = false; if (h.ctrl) curHand(h, h.last); }
  // (it runs down whoever's in front of it)
  if (Math.abs(BIKE.sp) > 6) { headWorld(tA); _v.set(tA.x + fx*1.2, rig.position.y + 0.6, tA.z + fz*1.2); for (const T of TARGETS) if (T.alive && T.p.distanceTo(_v) < T.r + 0.8 && !(hitCool.get(T) > performance.now())) { hitCool.set(T, performance.now() + 500); T.onHit(Math.abs(BIKE.sp)*3*K, new V3(fx, 0.4, fz).multiplyScalar(Math.abs(BIKE.sp)), 'fire'); sfx('smash', _v); } }
  if (Math.abs(BIKE.sp) > 3) reveal('power'); return true;
}
function bikeTick(dt) {
  if (facePressed() && ME.suited) { PW.bike = !PW.bike; headWorld(tA); if (PW.bike) { lookDir(tB); BIKE.yaw = Math.atan2(-tB.x, -tB.z); BIKE.sp = 0; burst(tA.clone().setY(rig.position.y + 0.4), heroGlow(), 30, 4, 0.08, 0.6); sfx('takeoff'); } else { sfx('off'); vel.multiplyScalar(0.5); } fxOut('bike', { on: PW.bike ? 1 : 0 }); }
  if (!ME.suited || ME.ko) PW.bike = false;
  BIKE.g.visible = !!PW.bike; if (!PW.bike) return false;
  headWorld(tA); BIKE.g.position.set(tA.x, rig.position.y, tA.z).addScaledVector(_v.set(-Math.sin(BIKE.yaw), 0, -Math.cos(BIKE.yaw)), 0.1); BIKE.g.rotation.y = BIKE.yaw;
  if (Math.random() < 0.7) for (const z of [-0.75, 0.72]) spark(_fxw.set(0, 0.36, z).applyAxisAngle(Y_UP, BIKE.yaw).add(BIKE.g.position).add(_r3().multiplyScalar(0.2)), _fxv.set(0, 1.2, 0), Math.random() < 0.5 ? '#ffd23a' : heroGlow(), 0.06, 0.3);
  return true;
}
function cxTick(dt) {
  const K = powerK(), fire = heroGlow(); headWorld(tD); PW.chainTip ||= [new V3(), new V3()]; PW.chainOn ||= [0, 0]; PW.fireOn ||= [0, 0];
  if (bikeTick(dt)) { for (const i of [0, 1]) { if (PW.chainOn[i]) { PW.chainOn[i] = 0; fxOut('chain', { i, on: 0 }); chainTick(CHAIN[i], null, 0, false); } if (PW.fireOn[i]) { PW.fireOn[i] = 0; fxOut('fire', { i, on: 0 }); } } return; }
  for (const i of [0, 1]) { const h = hands[i];
    // the chain
    const on = (mode === 'vr' && h.trig > 0.6) || (mode === 'desk' && i === 1 && DESK.keys.has('KeyE'));
    if (on && !PW.chainOn[i]) { PW.chainOn[i] = 1; sfx('grapple', h.pos); fxOut('chain', { i, on: 1 }); } else if (!on && PW.chainOn[i]) { PW.chainOn[i] = 0; fxOut('chain', { i, on: 0 }); }
    if (mode === 'desk' && on && i === 1) h.pos.addScaledVector(_v.set(Math.sin(performance.now()*0.012), 0, 0).applyQuaternion(camera.quaternion), 0.35);   // (desk testing: wave it about)
    const sp = chainTick(CHAIN[i], h.pos, dt, on, fire);
    // the chain hits whatever its fast-moving links pass through (the faster the lash, the harder)
    if (on && sp > 5) { for (let k = 3; k < CH_N; k++) for (const T of TARGETS) if (T.alive && T.p.distanceTo(CHAIN[i].p[k]) < T.r + 0.35 && !(hitCool.get(T) > performance.now())) { hitCool.set(T, performance.now() + 350); T.onHit((8 + sp*2)*K, _v.copy(CHAIN[i].p[k]).sub(CHAIN[i].o[k]).setLength(Math.min(20, sp)), 'fire'); burst(CHAIN[i].p[k], fire, 14, 4); sfx('punch', CHAIN[i].p[k]); pulse(h, 0.8, 50); }
      if (sp > 9 && Math.random() < 0.2) sfx('glide', CHAIN[i].p[CH_N - 1]); reveal('power'); }
    // hellfire
    const pour = (mode === 'vr' && h.grip > 0.6 && h.trig < 0.3 && !PW.grab?.[i] && h.pos.distanceTo(tD) > 0.45) || (mode === 'desk' && i === 1 && DESK.keys.has('KeyR'));
    if (pour) { const aim = mode === 'vr' ? handAim(h, tB).clone() : lookDir(tB).clone(); hellfire(h.pos, aim, fire, false); hurtRay(h.pos, aim, 9, 0.9, 9*K, 'fire'); if (!PW.fireOn[i]) { PW.fireOn[i] = 1; fxOut('fire', { i, on: 1 }); sfx('beam', h.pos); } pulse(h, 0.3, 20); reveal('power'); }
    else if (PW.fireOn[i]) { PW.fireOn[i] = 0; fxOut('fire', { i, on: 0 }); }
  }
}
function hellfire(o, d, col, remote) {
  for (let k = 0; k < (remote ? 3 : 5); k++) spark(_fxw.copy(o).addScaledVector(d, 0.1), _fxv.copy(d).multiplyScalar(10 + Math.random()*6).add(_r3().multiplyScalar(1.4)), Math.random() < 0.5 ? col : Math.random() < 0.5 ? '#ffd060' : '#ffffff', 0.1 + Math.random()*0.08, 0.55, -3, 1);
  if (Math.random() < 0.15) puff(_fxw.copy(o).addScaledVector(d, 6), _fxv.set(0, 1.5, 0), '#2a2420', 0.6, 1.8, 0.35, 2);
}
// =====================================================================================================================
// FERALBLADE: a hand's CLAWS come out while you hold its trigger AND its grip together (and punches slash for three times the damage). HEALING (see hurtMe).
// Both clawed fists raised over your head: ROAR. Everyone close is stunned, and you hit twice as hard for six seconds
// =====================================================================================================================
function fbTick(dt) {
  headWorld(tD); PW.clawsH = PW.clawsH || [false, false];
  for (const h of hands) { const on = ME.suited && (mode !== 'vr' || h.grip > 0.5 && h.trig > 0.5); if (on && !PW.clawsH[h.i] && mode === 'vr') { sfx('block', h.pos); pulse(h, 0.7, 60); } PW.clawsH[h.i] = on; }
  PW.claws = PW.clawsH[0] || PW.clawsH[1];
  PW.berserk = Math.max(0, (PW.berserk || 0) - dt); PW.roarCool = (PW.roarCool || 0) - dt; PW.pounceCool = (PW.pounceCool || 0) - dt;
  lookDir(headFwd); const both = mode === 'vr' && PW.clawsH[0] && PW.clawsH[1] && hands.every(h => h.vel.dot(headFwd) > 3.2) && hands[0].pos.distanceTo(hands[1].pos) < 0.7;
  if ((facePressed() || both) && PW.pounceCool <= 0 && ME.suited) { PW.pounceCool = 1.0; const d = headFwd.clone(); d.y = clamp(d.y, 0.05, 0.5); vel.copy(d.normalize()).multiplyScalar(19*powerK()); vel.y += 3; xrHold = 0; for (const h of hands) h.wasTouch = false; PW.pounceT = 0.4; sfx('dash'); rumble(0.6, 70); reveal('power'); }
  if (PW.pounceT > 0) { PW.pounceT -= dt; hurtArea(_v.copy(tD).addScaledVector(Y_UP, -0.5), 1.4, 28*powerK()*(PW.berserk > 0 ? 2 : 1), 10, 'slash'); if (Math.random() < 0.6) spark(_v, _fxv.set(0, 0, 0), '#d8dde4', 0.05, 0.3); }
  const up = mode === 'vr' && hands.every(h => PW.clawsH[h.i] && h.pos.y > tD.y + 0.15);
  if ((up || deskPress('KeyR')) && PW.roarCool <= 0) { PW.roarCool = 10; PW.berserk = 6; roarFx(tD.clone(), false); }
  if (PW.berserk > 0 && Math.random() < 0.3) spark(_fxw.copy(tD).add(_r3().multiplyScalar(0.4)).addScaledVector(Y_UP, -0.4), _fxv.set(0, 1, 0), '#ff4020', 0.05, 0.4);
}
function roarFx(o, remote) {
  sfx('roar', o); burst(o, '#ffd040', 30, 6, 0.08, 0.5, 0); dustRing(_v.copy(o).setY(o.y - 1.4), 3, 18);
  if (remote) return; flashAt(o, '#ffb040', 0.5); rumble(1, 250); fxOut('roar', {}); reveal('power');
  for (const T of TARGETS) if (T.alive && T.p.distanceTo(o) < 9) T.onHit(4, _v.copy(T.p).sub(o).setY(0.4).setLength(8), 'stun', 5);
}
// =====================================================================================================================
// SIGHTLINE: a hand touching the side of your visor and that trigger pulled: OPTIC BLAST where you look, bouncing once off what it
// hits. Both hands, both triggers: WIDE BLAST. Blast the ground right under you and it launches you up
// =====================================================================================================================
function slTick(dt) {
  headWorld(tD); const near = h => h.pos.distanceTo(tD) < 0.2, glow = heroGlow();
  const on = hands.filter(h => mode === 'vr' && near(h) && h.trig > 0.6).length, wide = on === 2 || (mode === 'desk' && DESK.keys.has('KeyR'));
  if (on || wide || (mode === 'desk' && DESK.keys.has('KeyE'))) {
    const o = eyesAt(new V3()), d = lookDir(new V3()), w = wide ? 0.32 : 0.07;
    const r = beamFire(o, d, glow, w, (wide ? 24 : 14)*powerK(), 0, true, dt); beamOn('eyes', glow, w, true);
    if (wide) for (const T of TARGETS) if (T.alive) { _v.copy(T.p).sub(o); const t = _v.dot(d); if (t > 0 && t < 40 && _v.addScaledVector(d, -t).length() < T.r + 1) T.onHit(0.5, d.clone().multiplyScalar(18), 'blast'); }
    // aimed at the ground right under you: it throws you up
    if (r && r.d < 40 && d.y < -0.35) { const k = wide ? 1.35 : 1; vel.y += (GRAVITY + (vel.y < 5*k ? 10*k : 0))*dt; vel.x -= d.x*12*k*dt; vel.z -= d.z*12*k*dt; const hs = Math.hypot(vel.x, vel.z), top = 14*k; if (hs > top) { vel.x *= top/hs; vel.z *= top/hs; } xrHold = 0; for (const h of hands) h.wasTouch = false; PW.slFly = 1; } else PW.slFly = 0;
    for (const h of hands) if (near(h)) pulse(h, 0.3, 25);
  } else beamOff();
}
// =====================================================================================================================
// what everyone else's powers look like (their beams, chains, fire, hammer, burning head)
// =====================================================================================================================
const _pa = new V3(), _pb = new V3();
function peerPowerTick(p, dt, vis, far) {
  const L = p.A.look, B = p.fx.beam;
  if (B && vis) { const hi = B.o === 'h0' ? 0 : 1, eyes = B.o === 'eyes' || B.o === 'chest', d = eyes ? _pa.set(0, 0, -1).applyQuaternion(p.hq) : _pa.set(0, 0, -1).applyQuaternion(p.tHandQ[hi]);
    const o = eyes ? _pb.copy(p.head).addScaledVector(d, 0.14).addScaledVector(Y_UP, B.o === 'chest' ? -0.3 : -0.02) : _pb.copy(p.hand[hi]);
    const r = rayCast(o, d, 90), end = r ? r.p.clone() : o.clone().addScaledVector(d, 90); p.beam.material.color.set(B.c); setBeam(p.beam, o, end, B.w*(0.85 + Math.random()*0.3)); if (r) burst(r.p, B.c, 2, 3, 0.08, 0.3, 3);
    if (B.b && r) { const n = RAY.n.clone(), rd = d.clone().addScaledVector(n, -2*d.dot(n)), o2 = r.p.clone().addScaledVector(n, 0.05), r2 = rayCast(o2, rd, 45); p.beam2.material.color.set(B.c); setBeam(p.beam2, o2, r2 ? r2.p : o2.clone().addScaledVector(rd, 45), B.w*0.8); } else p.beam2.visible = false;
  } else { p.beam.visible = false; p.beam2.visible = false; }
  for (const i of [0, 1]) { const ch = p.fx.chain?.[i] && vis, aim = _pa.set(0, 0, -1).applyQuaternion(p.tHandQ[i]);
    if (far < 80 || !ch) chainTick(p.chain[i], p.hand[i], dt, !!ch, L?.c4 || '#ff8a30');
    if (p.fx.fire?.[i] && vis && far < 60) hellfire(p.hand[i], aim.clone(), L?.c4 || '#ff7a1a', true); }
  // the burning skull
  if (vis && far < 45 && L?.suit && L.hero === 'cx' && Math.random() < 0.9) spark(_pa.copy(p.head).add(_pb.set((Math.random() - 0.5)*0.18, 0.08 + Math.random()*0.08, (Math.random() - 0.5)*0.18)), _pb.set(0, 1.2 + Math.random(), 0), Math.random() < 0.6 ? L.c4 : '#ffd060', 0.07 + Math.random()*0.05, 0.4, -2);
  // their hammer, in their hand
  const hm = vis && (p.flags & 32); if (hm) p.fx.ham = null; p.ham.visible = !!hm || (vis && !!p.fx.ham && L?.hero === 'sw');
  if (!hm && p.fx.ham === 'back') { _pa.copy(p.hand[1]).sub(p.ham.position); const d = _pa.length(); if (d < 0.6) p.fx.ham = null; else { p.ham.position.addScaledVector(_pa, Math.min(1, 45*dt/d)); p.ham.rotation.x += dt*18; } }
  // LUMEN's bubble, CINDERSKULL's bike, and the phone in their hand or on their hip
  const bub = vis && p.fx.bubble && L?.hero === 'bp', bik = vis && p.fx.bike && L?.hero === 'cx', cell = vis && far < 40; nkE.setFromQuaternion(p.P.T ? _pq2.copy(p.P.T).invert().multiply(p.hq) : p.hq, 'YXZ'); const yw = nkE.y;
  if (bub && !p.bubbleM) { p.bubbleM = new THREE.Mesh(BUBBLE.geometry, BUBBLE.material.clone()); scene.add(p.bubbleM); } if (p.bubbleM) { p.bubbleM.visible = !!bub; if (bub) { p.bubbleM.position.copy(p.head).addScaledVector(Y_UP, -0.45); p.bubbleM.material.color.set(L.c4 || '#4aff7a'); } }
  if (bik && !p.bikeM) { p.bikeM = BIKE.g.clone(); scene.add(p.bikeM); }
  if (p.bikeM) { p.bikeM.visible = !!bik; if (bik) { if (p.vel.x*p.vel.x + p.vel.z*p.vel.z > 2) p.bikeYaw = Math.atan2(-p.vel.x, -p.vel.z); p.bikeM.position.set(p.head.x, Math.max(groundAt(p.head.x, p.head.z), p.head.y - 1.6), p.head.z); p.bikeM.rotation.y = p.bikeYaw ?? yw;
    if (Math.random() < 0.7) spark(_pb.copy(p.bikeM.position).add(_pa.set(Math.random() - 0.5, 0.3, Math.random() - 0.5)), _fxv.set(0, 1.2, 0), Math.random() < 0.5 ? '#ffd23a' : L.c4 || '#ff7a1a', 0.06, 0.3); } }
  if (cell && !p.cell) { const g = p.cell = new THREE.Group(); g.add(new THREE.Mesh(CELL.g.children[0].geometry, CELL.caseM.clone()), new THREE.Mesh(CELL.face.geometry, new THREE.MeshBasicMaterial({ color: '#2a3a6a' }))); scene.add(g); }
  if (p.cell) { p.cell.visible = !!cell; if (cell) { const i = p.flags & 64 ? 0 : p.flags & 128 ? 1 : -1; p.cell.children[0].material.color.set(p.suited ? HERO_BY[p.hero].col : '#2a2e3a');
    if (i >= 0) { p.cell.position.copy(p.hand[i]); p.cell.position.y += 0.185; p.cell.scale.setScalar(1); p.cell.lookAt(p.head); }
    else { _pa.set(-0.2, -0.56, -0.1).applyAxisAngle(Y_UP, yw); if (p.P.T) _pa.applyQuaternion(p.P.T); p.cell.position.copy(p.head).add(_pa); p.cell.rotation.set(0, yw + Math.PI, 0); p.cell.scale.setScalar(POCKET_K); } } }
  if (hm) { p.ham.position.copy(p.hand[1]); p.ham.quaternion.copy(p.tHandQ[1]).multiply(HAM_GRIP); p.ham.translateY(-0.04); }
}
// =====================================================================================================================
// things that fly: nets, fists of light, smoke pellets (and the crooks' shots, see the emergencies)
// =====================================================================================================================
const SHOTS = [];
const shotGeo = new THREE.SphereGeometry(1, 8, 6);
function shoot(s) {
  s.t = 0; s.life = s.life ?? 3; s.mesh = s.mesh || (s.kind === 'hammer' ? makeHammer() : new THREE.Mesh(shotGeo, new THREE.MeshBasicMaterial({ color: s.col }))); s.mesh.visible = true; if (!s.mesh.parent) scene.add(s.mesh); if (s.mesh.geometry === shotGeo) s.mesh.scale.setScalar(s.size);
  s.mesh.position.copy(s.o); s.p = s.o.clone(); SHOTS.push(s); if (!s.fake && s.kind !== 'crook') fxOut('shot', { kk: s.kind, o: [s.o.x, s.o.y, s.o.z], v: [s.v.x, s.v.y, s.v.z], c: s.col, z: s.size, g: s.grav || 0, l: s.life });
}
function shotTick(dt) {
  for (let i = SHOTS.length - 1; i >= 0; i--) {
    const s = SHOTS[i]; s.t += dt; s.v.y -= (s.grav || 0)*dt; const step = s.v.clone().multiplyScalar(dt), len = step.length();
    let hit = null; const r = rayCast(s.p, step.clone().normalize(), len + 0.05);
    if (!s.fake && s.kind !== 'crook') for (const T of TARGETS) if (T.alive && T.p.distanceTo(s.p) < T.r + s.size + 0.1) { hit = T; break; }
    if (s.kind === 'crook') { headWorld(tA); tA.y -= 0.4; if (s.p.distanceTo(tA) < 0.45) { hurtMe(s.dmg, s.o); hit = 1; } }
    s.p.add(step); s.mesh.position.copy(s.p); if (s.kind === 'hammer') s.mesh.rotation.x += dt*18; if (s.kind === 'repulsor' && Math.random() < 0.6) spark(s.p, _fxv.set(0, 0, 0), s.col, 0.06, 0.2);
    if (s.kind === 'net' && Math.random() < 0.5) spark(s.p, _fxv.set(0, 0, 0), '#ffffff', 0.05, 0.3);
    if (hit || r || s.t > s.life) {
      if (hit && hit !== 1) { if (s.kind === 'net') { hit.onHit(1, s.v.clone().multiplyScalar(0.2), 'net', s.stun || 8); sfx('netHit', s.p); } else if (s.dmg) hit.onHit(s.dmg, s.v.clone().setLength(s.push || 6), s.kind); }
      if (s.kind === 'fist' || s.kind === 'repulsor') { burst(s.p, s.col, 20, 6); sfx('smash', s.p); }
      if (s.kind === 'smoke') smokeCloud(s.p, s.fake);
      if (s.kind === 'crook' && r) burst(s.p, '#ffd080', 4, 2, 0.04, 0.2, 4);
      if (s.kind === 'net' && r && !hit) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.9, 10), new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.8 })); m.position.copy(s.p).addScaledVector(RAY.n, 0.03); m.lookAt(_v.copy(m.position).add(RAY.n)); scene.add(m); setTimeout(() => scene.remove(m), 8000); }
      scene.remove(s.mesh); SHOTS.splice(i, 1);
    }
  }
  for (const s of SMOKES) s.t -= dt; while (SMOKES.length && SMOKES[0].t <= 0) SMOKES.shift();
}
// ----- on a computer: keys pressed this frame -----
const DPRESS = new Set(); deskKey = c => { if (mode !== 'desk') return; DPRESS.add(c); if (c === 'KeyT') suitToggle(); if (/^Digit[0-9]$/.test(c) && window.__dev) setHero(HEROES[(+c.slice(5) + 9) % 10].id); };
addEventListener('keydown', e => { if (e.code === 'Tab' && started) e.preventDefault(); });
const deskPress = c => DPRESS.has(c);
deskClick = () => { if (mode !== 'desk' || !DESK.locked) return; if ((CELL.held >= 0 && panelClick(CELL)) || panelClick(PHONE) || deskButtonClick() || deskPunch()) return; if (ME.hero === 'tj') { if (PW.line[1]) tjRelease(1); else tjFire(1, lookDir(tA).clone(), headWorld(tB).clone()); } };
// ----- every frame -----
MOVE.override = dt => {
  if (ME.ko) { vel.set(0, 0, 0); return true; }
  if (ME.hero === 'tj' && (PW.line[0] || PW.line[1])) return tjSwing(dt);
  if (ME.hero === 'hn' && PW.fly) return hnFly(dt);
  if (ME.hero === 'rx' && PW.fly) return rxFly(dt);
  if (ME.hero === 'sw' && PW.swFly) return swFly(dt);
  if (ME.hero === 'cx' && PW.bike) return bikeRide(dt);
  if (ME.hero === 'bp' && PW.bubble) return bubbleFly(dt);
  return false;
};
onTick(10, dt => {
  deskHands(); headWorld(tA); lookDir(headFwd); chestPt.copy(tA).addScaledVector(rigUp(_v2), -0.32).addScaledVector(_v.copy(headFwd).setY(0).normalize(), 0.08);
  bodyTick(); suitGesture(dt);
  { const gT = ME.hero === 'cs' && ME.suited && !ME.atHome && !ME.ko ? GIANT : 1, s = rig.scale.x; if (s !== gT) { let n = s + (gT - s)*(1 - Math.exp(-2.5*dt)); if (Math.abs(gT - n) < 0.003) n = gT; rig.scale.setScalar(n); rig.updateMatrixWorld(); } BODY.armK = rig.scale.x; }
  if (!ME.ko) { punchTick();
    switch (ME.hero) { case 'ms': msTick(dt); break; case 'tj': tjTick(dt); break; case 'hn': hnTick(dt); break; case 'bp': bpTick(dt); break; case 'cs': csTick(dt); break; case 'rx': rxTick(dt); break; case 'sw': swTick(dt); break; case 'cx': cxTick(dt); break; case 'fb': fbTick(dt); break; case 'sl': slTick(dt); break; } }
  conTick(dt); shotTick(dt);
  // keep track of how tall you stand (for crouching)
  const hh = (tA.y - rig.position.y)/rig.scale.y; if (grounded && mode === 'vr' && !FLIP.tilt) ME.stand = Math.max(ME.stand*0.999 + hh*0.001, Math.min(hh, 2.1));
});
onTick(99, () => DPRESS.clear());   // (last: every system has seen this frame's key presses)
// switching hero drops whatever the old one was doing
function setHero(id) {
  if (!HERO_BY[id] || id === ME.hero) return; for (const i of [0, 1]) { tjRelease(i); if (PW.held[i]) { PROPS.release(PW.held[i], new V3()); PW.held[i] = null; } }
  PW.fly = PW.glide = PW.swFly = PW.claws = PW.bike = PW.bubble = false; BIKE.g.visible = BUBBLE.visible = false; for (const m of AIM_DOT) m.visible = false; for (const m of lineSag) m.visible = false; PW.clawsH = [false, false]; PW.zip = null; PW.berserk = 0; PW.rep = null; beamOff(); PW.ham = 'away'; HAMMER.visible = false;
  for (const i of [0, 1]) { chainTick(CHAIN[i], null, 0, false); if (PW.chainOn?.[i]) { PW.chainOn[i] = 0; fxOut('chain', { i, on: 0 }); } if (PW.fireOn?.[i]) { PW.fireOn[i] = 0; fxOut('fire', { i, on: 0 }); } }
  ME.hero = id; store('cc_hero', id); dressSelf(); notify('You are ' + HERO_BY[id].name + '. ' + HERO_BY[id].blurb, 'hero'); showGuide(true);
}
