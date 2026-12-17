// =====================================================================================================================
// ---------- powers ----------
// Everyone gets around like a gorilla: pushing off the ground and walls with their arms. A power never replaces that. It makes the
// pushes stronger, or takes over only while you're holding it (a line, flight, a glide), and hands you straight back to your arms.
// =====================================================================================================================
const PW = { line: [null, null], fly: false, flySp: 0, beamT: 0, heat: 0, glide: false, zip: null, clapCool: 0, dashCool: 0, slamUp: 0, crouchT: 0, draw: [null, null], held: [null, null], trail: 0 };
let fxOut = () => {};   // (set by the network: tells everyone else what your powers just did)
// which way your hand points (the controller's aiming ray)
const aimQ = new Q4();
function handAim(h, out) { if (!h.ctrl) return out.set(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(aimQ)); return out.set(0, 0, -1).applyQuaternion(h.ctrl.getWorldQuaternion(aimQ)); }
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
  BODY.jumpK = 1; BODY.maxJump = MAX_JUMP; BODY.grav = 1; BODY.deskK = 1;
  if (ME.hero === 'ms') { BODY.jumpK = suited ? 1.45 : 1.25; BODY.maxJump = (suited ? 13 : 9)*k; BODY.deskK = suited ? 3.5*k : 2; }   // the speedster: flings like nobody else
  else if (ME.hero === 'cs') { BODY.jumpK = 1.2; BODY.maxJump = 8.5*k; }                                                           // strength: big pushes
  else if (ME.hero === 'hw') { BODY.jumpK = 1.1; BODY.maxJump = 7.5; }
  else { BODY.jumpK = 1.08; BODY.maxJump = 7.2; }
}
// =====================================================================================================================
// MILLISECOND: the fastest flinger in the city. Fling hard enough and you leave a streak of light; punch both fists forward to DASH
// =====================================================================================================================
function msTick(dt) {
  const sp = vel.length();
  if (sp > 9 && ME.suited) { PW.trail += dt; if (PW.trail > 0.016) { PW.trail = 0; headWorld(tA); spark(tA.addScaledVector(Y_UP, -0.6 + Math.random()*0.8), _fxv.set(0, 0, 0), HERO_BY.ms.col, 0.12, 0.35); spark(tA, _fxv.set(0, 0, 0), '#fff2a0', 0.05, 0.25); } if (sp > 12) reveal('power'); }
  PW.dashCool -= dt;
  lookDir(headFwd); const dashVR = mode === 'vr' && hands[0].grip > 0.5 && hands[1].grip > 0.5 && hands[0].vel.dot(headFwd) > 3.2 && hands[1].vel.dot(headFwd) > 3.2;
  if ((dashVR || deskPress('KeyE')) && PW.dashCool <= 0) {
    PW.dashCool = 1.1; const d = headFwd.clone(); d.y = Math.max(d.y, 0.05); vel.copy(d.normalize()).multiplyScalar(24*powerK()); vel.y += 2.5; xrHold = 0;
    sfx('dash'); rumble(0.7, 80); reveal('power'); fxOut('dash', {}); PW.dashT = 0.35;
  }
  if (PW.dashT > 0) { PW.dashT -= dt; headWorld(tA); hurtArea(tA.addScaledVector(Y_UP, -0.5), 1.2, 30*powerK(), 12, 'dash'); }
}
// =====================================================================================================================
// TETHERJACK: point and pull the trigger to fire a line. Hold it to swing. Squeeze the grip to reel in. Let go to fling.
// Your other hand can still grab walls like normal.
// =====================================================================================================================
const lineMesh = [makeBeam('#eaf6ff', 0.012, false), makeBeam('#eaf6ff', 0.012, false)];
function tjFire(i, dir, from) {
  const h = hands[i], o = from || h.pos.clone(), r = rayCast(o, dir, 90*powerK());
  if (!r) { sfx('miss', o); return false; }
  PW.line[i] = { a: r.p.clone(), len: Math.max(1.5, r.d), box: r.box }; h.wasTouch = false; sfx('thwip', o); reveal('power'); fxOut('line', { i, a: [r.p.x, r.p.y, r.p.z] }); return true;
}
function tjRelease(i) { if (!PW.line[i]) return; PW.line[i] = null; fxOut('line', { i, a: null }); if (!PW.line[1 - i]) { vel.multiplyScalar(1.08); vel.y += 1.2; sfx('release'); } }
function tjSwing(dt) {
  // in the air on a line: gravity, then the rope won't stretch
  vel.y -= GRAVITY*dt; grounded = false;
  lookDir(headFwd); headFwd.y = 0; headFwd.normalize(); vel.addScaledVector(headFwd, 3*dt);   // (a little steering with your body)
  for (const [i, L] of PW.line.entries()) if (L && (hands[i].grip > 0.6 || DESK.keys.has('KeyQ'))) L.len = Math.max(1.5, L.len - 16*dt);
  moveBody(svA.copy(vel).multiplyScalar(dt));
  headWorld(tA);
  for (const L of PW.line) { if (!L) continue; tB.copy(tA).sub(L.a); const d = tB.length(); if (d > L.len) { tB.multiplyScalar(1/d); rig.position.addScaledVector(tB, L.len - d); const out = vel.dot(tB); if (out > 0) vel.addScaledVector(tB, -out*1.0); vel.multiplyScalar(1.002); } }
  rig.updateMatrixWorld(true); pushHead(); pushBody();
  storeVelocities(dt); for (const h of hands) { h.wasTouch = false; if (h.ctrl) curHand(h, h.last); }
  return true;
}
function tjTick(dt) {
  for (const i of [0, 1]) { const h = hands[i]; if (mode !== 'vr') continue;
    if (pressed(h, 'trig')) tjFire(i, handAim(h, tA).clone());
    if (PW.line[i] && h.trig < 0.3) tjRelease(i); }
  // net: both open palms flicked forward
  lookDir(headFwd); PW.netCool = (PW.netCool || 0) - dt;
  if (PW.netCool <= 0 && ((mode === 'vr' && hands[0].trig < 0.2 && hands[1].trig < 0.2 && hands[0].grip < 0.2 && hands[1].grip < 0.2 && hands[0].vel.dot(headFwd) > 3.5 && hands[1].vel.dot(headFwd) > 3.5) || deskPress('KeyE'))) {
    PW.netCool = 1.5; const o = mode === 'vr' ? tA.lerpVectors(hands[0].pos, hands[1].pos, 0.5).clone() : headWorld(tA).clone(); shoot({ kind: 'net', o, v: headFwd.clone().multiplyScalar(26), col: '#eaf6ff', size: 0.3, dmg: 0, stun: 8, grav: 3 }); sfx('thwip', o); reveal('power');
  }
  for (const i of [0, 1]) { const L = PW.line[i]; if (L) setBeam(lineMesh[i], mode === 'vr' ? hands[i].pos : _v.copy(hands[i].pos), L.a); else lineMesh[i].visible = false; }
}
// =====================================================================================================================
// HIGHNOON: hold BOTH triggers and push your fists the way you want to fly (further out = faster; hands in = hover).
// Let go of the triggers and you're back on your arms. Palm out + grip: SOLAR BEAM. Clap: FLASH.
// =====================================================================================================================
const beamMesh = makeBeam('#ffd060', 0.09), beamCore = makeBeam('#ffffff', 0.035);
function hnFly(dt) {
  headWorld(tA); tB.set(0, 0, 0); let ext = 0;
  if (mode === 'vr') { for (const h of hands) { tC.copy(h.pos).sub(tA); ext += tC.length()/2; tB.add(tC); } tB.normalize(); }
  else { lookDir(tB); ext = DESK.keys.has('KeyW') ? 0.85 : 0.2; }
  const top = 46*powerK(), want = clamp((ext - 0.32)/0.38, 0, 1)*top;
  tC.copy(tB).multiplyScalar(want); vel.lerp(tC, 1 - Math.exp(-(want > 1 ? 2.2 : 4)*dt));
  PW.flySp = vel.length(); grounded = false; moveBody(svA.copy(vel).multiplyScalar(dt));
  storeVelocities(dt); for (const h of hands) { h.wasTouch = false; if (h.ctrl) curHand(h, h.last); }
  if (PW.flySp > 10 && Math.random() < 0.6) { headWorld(tA); spark(tA.addScaledVector(tB, -0.6).addScaledVector(Y_UP, -0.8), _fxv.copy(vel).multiplyScalar(-0.1), '#fff0c0', 0.06, 0.4); }
  if (PW.flySp > 3) reveal('power');
  return true;
}
function hnTick(dt) {
  const vrFly = mode === 'vr' && hands[0].trig > 0.6 && hands[1].trig > 0.6;
  const was = PW.fly; PW.fly = vrFly || (mode === 'desk' && DESK.fly && ME.hero === 'hn');
  if (PW.fly && !was) { sfx('takeoff'); fxOut('fly', { on: 1 }); } if (!PW.fly && was) { PW.flySp = 0; fxOut('fly', { on: 0 }); }
  // the beam: one hand held out, palm forward, gripping (or E on a computer)
  headWorld(tD); let bh = -1;
  if (mode === 'vr') for (const i of [0, 1]) { const h = hands[i]; if (h.grip > 0.6 && h.trig < 0.3 && h.pos.distanceTo(tD) > 0.5) bh = i; }
  const deskBeam = mode === 'desk' && DESK.keys.has('KeyE');
  PW.heat = Math.max(0, PW.heat - dt*0.35);
  if ((bh >= 0 || deskBeam) && PW.heat < 1) {
    const o = bh >= 0 ? hands[bh].pos.clone() : hands[1].pos.clone(), d = bh >= 0 ? handAim(hands[bh], tA).clone() : lookDir(tA).clone();
    const r = rayCast(o, d, 80), end = r ? r.p.clone() : o.clone().addScaledVector(d, 80);
    setBeam(beamMesh, o, end, 0.07 + Math.random()*0.03); setBeam(beamCore, o, end); PW.heat += dt*0.28;
    hurtRay(o, d, o.distanceTo(end), 0.5, 12*powerK(), 'beam');
    if (r) { burst(r.p, '#ffb030', 3, 4, 0.08, 0.4, 3); if (Math.random() < 0.3) puff(r.p, _fxv.set(0, 1, 0), '#3a3430', 0.5, 1.6, 0.4); CITY_U.uHeat.value.set(r.p.x, r.p.y, r.p.z, 2.5); }
    if (!PW.beamOn) { PW.beamOn = true; sfx('beam'); fxOut('beam', { on: 1 }); } PW.beamEnd = end; reveal('power');
    if (bh >= 0) pulse(hands[bh], 0.3, 30);
  } else { beamMesh.visible = beamCore.visible = false; if (PW.beamOn) { PW.beamOn = false; fxOut('beam', { on: 0 }); } CITY_U.uHeat.value.w = Math.max(0, CITY_U.uHeat.value.w - dt*1.5); }
  if (clapped(dt) || deskPress('KeyR')) { headWorld(tA); flashAt(tA, '#fff6d0', 1.4); burst(tA.addScaledVector(lookDir(tB), 0.5), '#fff6d0', 40, 9, 0.1, 0.5, 0); stunCone(tA, tB, 16, 6); sfx('flash'); reveal('power'); fxOut('flash', {}); }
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
function heroGlow() { const S = HERO_BY[ME.hero].suits[suitOf(ME.hero)]; return ME.hero === 'bp' ? (S.c2 || '#3ad0ff') : HERO_BY[ME.hero].col; }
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
  headWorld(tA); const feet = remote ? new V3(...remote.f) : new V3(tA.x, rig.position.y, tA.z);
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
function bpTick(dt) {
  CON.mat.uniforms.uT.value = performance.now()/1000;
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
  if ((PW.slamUp > 0 && hands[0].vel.y < -4 && hands[1].vel.y < -4) || deskPress('KeyQ')) { PW.slamUp = 0; const g = tB.set(tA.x, Math.max(groundAt(tA.x, tA.z), rig.position.y), tA.z); hurtArea(g, 10*powerK(), 40*powerK(), 16); dustRing(g, 5, 36); burst(g, '#ffcf80', 30, 8, 0.1, 0.6, 9); sfx('slam', g); rumble(1, 200); reveal('power'); fxOut('slam', { p: [g.x, g.y, g.z] }); if (!grounded) vel.y = -20; }
  // the super leap: crouch, then spring
  const standH = ME.stand, low = tA.y - rig.position.y < standH - 0.38;
  if (mode === 'vr') { if (low && grounded) PW.crouchT = 0.6; else PW.crouchT -= dt; }
  const headVy = (tA.y - (PW.lastHeadY ?? tA.y))/dt; PW.lastHeadY = tA.y;
  if ((PW.crouchT > 0 && headVy > 1.3 && !low) || deskPress('KeyR')) { PW.crouchT = 0; vel.set(headFwd.x*8, 17*powerK(), headFwd.z*8); dustRing(rig.position, 2); sfx('leap'); reveal('power'); xrHold = 0; for (const h of hands) h.wasTouch = false; }
  // the clap
  if (clapped(dt)) { hurtArea(tA.clone().addScaledVector(headFwd, 4), 6, 20, 22, 'clap'); flashAt(tA, '#ffffff', 0.6); for (let k = 0; k < 30; k++) puff(tA.clone().addScaledVector(headFwd, 1), _fxv.copy(headFwd).multiplyScalar(14).add(_r3().multiplyScalar(3)), '#d8d0c0', 0.6, 1, 0.35, 3); sfx('thunder'); reveal('power'); fxOut('clap', {}); }
}
// a hard landing makes a crater of a shockwave
impactFn = (s, n) => { if (ME.hero === 'cs' && s > 14 && n.y > 0.6) { headWorld(tA); tA.y = rig.position.y; hurtArea(tA, 6, s*1.5, 10); dustRing(tA, 4); sfx('slam', tA); rumble(1, 150); } };
// =====================================================================================================================
// HUSHWING: in the air, spread your arms wide to GLIDE (dip a hand to turn, hands lower to dive faster). Pull in to drop.
// Trigger: GRAPPLE and zip to where it lands. Grip + a flick: SMOKE pellet.
// =====================================================================================================================
const grapMesh = makeBeam('#2a2a2a', 0.015, false);
function hwGlide(dt) {
  headWorld(tA); lookDir(headFwd); headFwd.y = 0; headFwd.normalize();
  let dive = 0, roll = 0;
  if (mode === 'vr') { const sh = tA.y - 0.35; dive = clamp((sh - (hands[0].pos.y + hands[1].pos.y)/2)/0.5, 0, 1); roll = clamp((hands[1].pos.y - hands[0].pos.y)/0.5, -1, 1); }
  else dive = DESK.keys.has('KeyW') ? 0.5 : 0;
  if (roll) { const a = roll*1.4*dt; headFwd.applyAxisAngle(Y_UP, a); }
  const sp = (13 + dive*20)*powerK(), hv = Math.hypot(vel.x, vel.z);
  const ns = lerp(hv, sp, 1 - Math.exp(-1.2*dt)); vel.x = headFwd.x*ns; vel.z = headFwd.z*ns;
  vel.y = Math.max(vel.y - GRAVITY*dt, -2.2 - dive*9); if (vel.y < -2.2 - dive*9) vel.y = lerp(vel.y, -2.2 - dive*9, 0.2);
  grounded = false; moveBody(svA.copy(vel).multiplyScalar(dt)); storeVelocities(dt); for (const h of hands) { h.wasTouch = false; if (h.ctrl) curHand(h, h.last); }
  if (grounded) PW.glide = false; reveal('power');
  return true;
}
function hwZip(dt) {
  const Z = PW.zip; headWorld(tA); tB.copy(Z.p).sub(tA); const d = tB.length();
  if (d < 1.3 || Z.t > 3) { PW.zip = null; grapMesh.visible = false; vel.copy(tB.normalize()).multiplyScalar(3); vel.y = 5; sfx('release'); fxOut('line', { i: 2, a: null }); return false; }
  Z.t += dt; vel.copy(tB.multiplyScalar(1/d)).multiplyScalar(Math.min(30*powerK(), 6 + Z.t*60)); grounded = false; moveBody(svA.copy(vel).multiplyScalar(dt));
  storeVelocities(dt); for (const h of hands) { h.wasTouch = false; if (h.ctrl) curHand(h, h.last); }
  setBeam(grapMesh, hands[Z.i].pos, Z.p); return true;
}
function hwTick(dt) {
  headWorld(tA);
  // spread arms in the air
  const spread = mode === 'vr' ? hands[0].pos.distanceTo(hands[1].pos) > 1.05 && Math.abs(hands[0].pos.y - (tA.y - 0.35)) < 0.45 && Math.abs(hands[1].pos.y - (tA.y - 0.35)) < 0.45 : DESK.keys.has('Space');
  if (!PW.glide && spread && airT > 0.3 && vel.y < -1.5 && !PW.zip) { PW.glide = true; sfx('glide'); fxOut('glide', { on: 1 }); }
  if (PW.glide && (!spread || grounded)) { PW.glide = false; fxOut('glide', { on: 0 }); }
  for (const i of [0, 1]) { const h = hands[i]; if (mode === 'vr' && pressed(h, 'trig') && !PW.zip) { const d = handAim(h, tB).clone(), r = rayCast(h.pos, d, 60*powerK()); if (r) { PW.zip = { p: r.p.clone(), i, t: 0 }; PW.glide = false; sfx('grapple', h.pos); reveal('power'); fxOut('line', { i: 2, a: [r.p.x, r.p.y, r.p.z] }); } else sfx('miss'); }
    if (mode === 'vr' && h.grip > 0.6 && h.vel.length() > 4.5 && !(PW.smokeCool > performance.now()) && h.trig < 0.3) { PW.smokeCool = performance.now() + 2500; shoot({ kind: 'smoke', o: h.pos.clone(), v: h.vel.clone().multiplyScalar(1.4), col: '#444', size: 0.12, grav: 9.8, life: 0.9 }); sfx('throw', h.pos); } }
  if (mode === 'desk') { if (deskPress('KeyE') && !PW.zip) { const d = lookDir(tB).clone(), r = rayCast(headWorld(tC).clone(), d, 60); if (r) { PW.zip = { p: r.p.clone(), i: 1, t: 0 }; sfx('grapple'); fxOut('line', { i: 2, a: [r.p.x, r.p.y, r.p.z] }); } } if (deskPress('KeyR')) { shoot({ kind: 'smoke', o: hands[1].pos.clone(), v: lookDir(tB).clone().multiplyScalar(14), col: '#444', size: 0.12, grav: 9.8, life: 0.9 }); } }
  if (!PW.zip) grapMesh.visible = false;
}
function smokeCloud(p, remote) { for (let k = 0; k < 40; k++) puff(p.clone().add(_r3().multiplyScalar(1.5)).setY(p.y + Math.random()*2), _r3().multiplyScalar(2.5), '#5a5a5e', 2.2, 6 + Math.random()*2, 0.8, 1.5); SMOKES.push({ p: p.clone(), t: 7 }); sfx('smoke', p); if (!remote) { fxOut('smoke', { p: [p.x, p.y, p.z] }); stunCone(p, Y_UP, 6, 6); } }
const SMOKES = [];   // (inside one, nobody can see who you are)
const inSmoke = p => SMOKES.some(s => s.t > 0 && s.p.distanceTo(p) < 6);
// =====================================================================================================================
// things that fly: nets, fists of light, smoke pellets (and the crooks' shots, see the emergencies)
// =====================================================================================================================
const SHOTS = [];
const shotGeo = new THREE.SphereGeometry(1, 8, 6);
function shoot(s) {
  s.t = 0; s.life = s.life ?? 3; s.mesh = s.mesh || new THREE.Mesh(shotGeo, new THREE.MeshBasicMaterial({ color: s.col })); if (!s.mesh.parent) scene.add(s.mesh); if (s.mesh.geometry === shotGeo) s.mesh.scale.setScalar(s.size);
  s.mesh.position.copy(s.o); s.p = s.o.clone(); SHOTS.push(s); if (!s.fake && s.kind !== 'crook') fxOut('shot', { kk: s.kind, o: [s.o.x, s.o.y, s.o.z], v: [s.v.x, s.v.y, s.v.z], c: s.col, z: s.size, g: s.grav || 0, l: s.life });
}
function shotTick(dt) {
  for (let i = SHOTS.length - 1; i >= 0; i--) {
    const s = SHOTS[i]; s.t += dt; s.v.y -= (s.grav || 0)*dt; const step = s.v.clone().multiplyScalar(dt), len = step.length();
    let hit = null; const r = rayCast(s.p, step.clone().normalize(), len + 0.05);
    if (!s.fake && s.kind !== 'crook') for (const T of TARGETS) if (T.alive && T.p.distanceTo(s.p) < T.r + s.size + 0.1) { hit = T; break; }
    if (s.kind === 'crook') { headWorld(tA); tA.y -= 0.4; if (s.p.distanceTo(tA) < 0.45) { hurtMe(s.dmg, s.o); hit = 1; } }
    s.p.add(step); s.mesh.position.copy(s.p);
    if (s.kind === 'net' && Math.random() < 0.5) spark(s.p, _fxv.set(0, 0, 0), '#ffffff', 0.05, 0.3);
    if (hit || r || s.t > s.life) {
      if (hit && hit !== 1) { if (s.kind === 'net') { hit.onHit(1, s.v.clone().multiplyScalar(0.2), 'net', s.stun || 8); sfx('netHit', s.p); } else if (s.dmg) hit.onHit(s.dmg, s.v.clone().setLength(s.push || 6), s.kind); }
      if (s.kind === 'fist') { burst(s.p, s.col, 20, 6); sfx('smash', s.p); }
      if (s.kind === 'smoke') smokeCloud(s.p, s.fake);
      if (s.kind === 'crook' && r) burst(s.p, '#ffd080', 4, 2, 0.04, 0.2, 4);
      if (s.kind === 'net' && r && !hit) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.9, 10), new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.8 })); m.position.copy(s.p).addScaledVector(RAY.n, 0.03); m.lookAt(_v.copy(m.position).add(RAY.n)); scene.add(m); setTimeout(() => scene.remove(m), 8000); }
      scene.remove(s.mesh); SHOTS.splice(i, 1);
    }
  }
  for (const s of SMOKES) s.t -= dt; while (SMOKES.length && SMOKES[0].t <= 0) SMOKES.shift();
}
// ----- on a computer: keys pressed this frame -----
const DPRESS = new Set(); deskKey = c => { if (mode !== 'desk') return; DPRESS.add(c); if (c === 'KeyT') suitToggle(); if (c === 'Tab') { PHONE.deskOpen = !PHONE.deskOpen; } if (c === 'KeyY' && (isOwner || isAdmin)) { STAFF.open = !STAFF.open; STAFF.dirty = true; } if (/^Digit[1-6]$/.test(c) && window.__dev) setHero(HEROES[+c.slice(5) - 1].id); };
addEventListener('keydown', e => { if (e.code === 'Tab' && started) e.preventDefault(); });
const deskPress = c => DPRESS.has(c);
deskClick = () => { if (mode !== 'desk' || !DESK.locked) return; if (panelClick(PHONE) || panelClick(STAFF) || deskButtonClick() || deskPunch()) return; if (ME.hero === 'tj') { if (PW.line[1]) tjRelease(1); else tjFire(1, lookDir(tA).clone(), headWorld(tB).clone()); } };
// ----- every frame -----
MOVE.override = dt => {
  if (ME.ko) { vel.set(0, 0, 0); return true; }
  if (ME.hero === 'tj' && (PW.line[0] || PW.line[1])) return tjSwing(dt);
  if (ME.hero === 'hn' && PW.fly) return hnFly(dt);
  if (ME.hero === 'hw' && PW.zip) return hwZip(dt);
  if (ME.hero === 'hw' && PW.glide) return hwGlide(dt);
  return false;
};
onTick(10, dt => {
  deskHands(); headWorld(tA); lookDir(headFwd); chestPt.copy(tA).addScaledVector(Y_UP, -0.32).addScaledVector(_v.copy(headFwd).setY(0).normalize(), 0.08);
  bodyTick(); suitGesture(dt);
  if (!ME.ko) { punchTick();
    switch (ME.hero) { case 'ms': msTick(dt); break; case 'tj': tjTick(dt); break; case 'hn': hnTick(dt); break; case 'bp': bpTick(dt); break; case 'cs': csTick(dt); break; case 'hw': hwTick(dt); break; } }
  conTick(dt); shotTick(dt);
  // keep track of how tall you stand (for crouching)
  const hh = tA.y - rig.position.y; if (grounded && mode === 'vr') ME.stand = Math.max(ME.stand*0.999 + hh*0.001, Math.min(hh, 2.1));
});
onTick(99, () => DPRESS.clear());   // (last: every system has seen this frame's key presses)
// switching hero drops whatever the old one was doing
function setHero(id) {
  if (!HERO_BY[id] || id === ME.hero) return; for (const i of [0, 1]) { tjRelease(i); if (PW.held[i]) { PROPS.release(PW.held[i], new V3()); PW.held[i] = null; } }
  PW.fly = PW.glide = false; PW.zip = null; beamMesh.visible = beamCore.visible = grapMesh.visible = false;
  ME.hero = id; store('cc_hero', id); dressSelf(); notify('You are ' + HERO_BY[id].name + '. ' + HERO_BY[id].blurb, 'hero');
}
