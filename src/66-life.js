// =====================================================================================================================
// ---------- the city's life: traffic on the roads, people on the pavements ----------
// =====================================================================================================================
// ----- traffic: cars keep to the right, stop at red lights, stop for you -----
const TRAFFIC = (() => {
  const cars = [], MAX = 22, LANE = 2.3, GO = 12;   // (lights change every 12 s: roads running along x, then roads running along z)
  const green = axis => (Math.floor(Date.now()/1000/GO) % 2 === 0) === (axis === 'x');
  function spawn(at) {
    const axis = Math.random() < 0.5 ? 'x' : 'z', dir = Math.random() < 0.5 ? 1 : -1;
    const k = Math.round((axis === 'x' ? at.z : at.x)/80 + (Math.random() - 0.5)*4), along = (axis === 'x' ? at.x : at.z) + (Math.random() - 0.5)*300;
    const fixed = k*80 + (axis === 'x' ? dir*LANE : -dir*LANE);
    if (axis === 'x' && (k < CITY.BJ0 || k > CITY.BJ1)) return; if (axis === 'z' && (k < CITY.BI0 || k > CITY.BI1 + 1)) return;
    const p = axis === 'x' ? new V3(along, 0, fixed) : new V3(fixed, 0, along);
    if (p.distanceTo(at) < 70 || Math.abs(p.x) > 600 || p.z < -600 || p.z > CITY.SEA_Z - 6) return;
    if (cars.some(c => c.p.distanceTo(p) < 12)) return;
    const r = Math.random(), kind = r < 0.5 ? 'sedan' : r < 0.75 ? 'taxi' : r < 0.92 ? 'van' : 'bus';
    const o = PROPS.make(kind, p, axis === 'x' ? (dir > 0 ? -Math.PI/2 : Math.PI/2) : (dir > 0 ? Math.PI : 0), CAR_KINDS[kind].body || CAR_COLS[Math.floor(Math.random()*CAR_COLS.length)]);
    o.car = { axis, dir, sp: 8 + Math.random()*5, v: 0, honk: 0 }; o.temp = true; cars.push(o);
  }
  function release(o) { const i = cars.indexOf(o); if (i >= 0) cars.splice(i, 1); o.loose = true; if (o.car) o.car = null; }
  function tick(dt, at) {
    if (cars.length < MAX && Math.random() < 0.3) spawn(at);
    for (const o of [...cars]) {
      const c = o.car, along = c.axis === 'x' ? o.p.x : o.p.z;
      if (o.p.distanceTo(at) > 230) { cars.splice(cars.indexOf(o), 1); PROPS.kill(o); continue; }
      // the next crossing ahead: stop short of it on red
      let want = c.sp; const next = (Math.floor(along/80*c.dir) + 1)*80*c.dir, toX = (next - along)*c.dir - 8;
      if (!green(c.axis) && toX > 0 && toX < 6) want = 0;
      // anything in the way: another car, a person, a hero, something you put there
      _v.set(c.axis === 'x' ? c.dir : 0, 0, c.axis === 'z' ? c.dir : 0);
      for (const q of cars) if (q !== o && q.car.axis === c.axis && q.car.dir === c.dir) { const d = ((c.axis === 'x' ? q.p.x : q.p.z) - along)*c.dir, lat = Math.abs(c.axis === 'x' ? q.p.z - o.p.z : q.p.x - o.p.x); if (d > 0 && d < 9 + o.e[2] && lat < 1.5) want = 0; }
      headWorld(tA); { const d = ((c.axis === 'x' ? tA.x : tA.z) - along)*c.dir, lat = Math.abs(c.axis === 'x' ? tA.z - o.p.z : tA.x - o.p.x); if (d > 0 && d < 10 + o.e[2] && lat < 2 && tA.y < 3) { want = 0; c.honk -= dt; if (c.honk < 0) { c.honk = 4 + Math.random()*4; sfx('horn', o.p); } } }
      for (const q of PROPS.list) if (!q.car && q.held < 0 && q !== o) { const d = ((c.axis === 'x' ? q.p.x : q.p.z) - along)*c.dir, lat = Math.abs(c.axis === 'x' ? q.p.z - o.p.z : q.p.x - o.p.x); if (d > 0 && d < 7 + o.e[2] && lat < 2) want = 0; }
      for (const C of CON.list) if (C.boxes.length) for (const b of C.boxes) { const cx = (b[0] + b[3])/2, cz = (b[2] + b[5])/2, d = ((c.axis === 'x' ? cx : cz) - along)*c.dir, lat = Math.abs(c.axis === 'x' ? cz - o.p.z : cx - o.p.x); if (d > 0 && d < 7 + o.e[2] && lat < 2 && b[1] < 2) want = 0; }
      c.v = lerp(c.v, want, 1 - Math.exp(-(want < c.v ? 4 : 1.2)*dt));
      if (c.axis === 'x') o.p.x += c.v*c.dir*dt; else o.p.z += c.v*c.dir*dt;
      o.p.y = 0; PROPS.setBox(o);
    }
  }
  return { cars, tick, release, green };
})();
onTick(13, (dt, at) => TRAFFIC.tick(dt, at));

// ----- people: everyone in the city is the same legless gorilla as the players, in their own street clothes. The few nearest you are
// full player models (arms, hands, clothes, hats, glasses) knuckle-walking along; everyone further off is one cheap instanced crowd
// of the same shape, so the pavements stay busy without costing the headset much -----
const PEOPLE = (() => {
  const N = 130, NEAR = 6, NEAR_R = 28;   // (fewer full-detail people up close: lighter on the headset)
  // the far crowd: a hunched body in a top, a furry head, long arms reaching down to the knuckles (aL: which limb, aM: which colour)
  const parts = [], add = (g, limb, mat) => { g = g.toNonIndexed(); g.deleteAttribute('uv'); const n = g.attributes.position.count; g.setAttribute('aL', new THREE.BufferAttribute(new Float32Array(n).fill(limb), 1)); g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(n).fill(mat), 1)); parts.push(g); };
  add(new THREE.CapsuleGeometry(0.2, 0.22, 2, 8).scale(1, 1, 0.8).rotateX(-0.25).translate(0, 0.74, 0.04), 0, 1);             // the body, in its top
  add(new THREE.SphereGeometry(0.135, 8, 6).scale(1, 1.05, 1).translate(0, 1.06, -0.05), 5, 0);                              // the head
  add(new THREE.SphereGeometry(0.14, 8, 3, 0, Math.PI*2, 0, Math.PI*0.45).translate(0, 1.08, -0.05), 5, 2);                   // a hat (fur-coloured when they wear none)
  add(new THREE.SphereGeometry(0.06, 6, 4).scale(1.1, 0.8, 0.6).translate(0, 1.04, -0.18), 5, 4);                              // the face
  for (const s of [-1, 1]) {
    add(new THREE.CapsuleGeometry(0.065, 0.62, 1, 5).rotateZ(-s*0.12).translate(s*0.29, 0.55, -0.04), s < 0 ? 3 : 4, 0);        // a long furry arm
    add(new THREE.SphereGeometry(0.075, 6, 4).scale(1, 0.75, 1.15).translate(s*0.33, 0.09, -0.06), s < 0 ? 3 : 4, 3);           // its knuckles
  }
  const geo = mergeGeometries(parts); geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uT: { value: 0 } }); mat.userData.sh = sh;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute float aL; attribute float aM; attribute vec3 iSkin; attribute vec3 iTop; attribute vec3 iBot; attribute vec4 iAn; uniform float uT; varying vec3 vC;
mat3 rx(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rz(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }`).replace('#include <begin_vertex>', `#include <begin_vertex>
// iAn: x the walk's phase, y how fast it cycles, z what they're doing (0 walk, 1 stand, 2 wave, 3 run, 4 cower), w their size
float ph = iAn.x + uT*iAn.y, sw = sin(ph), act = iAn.z; int L = int(aL + 0.5);
float armA = act > 0.5 && act < 2.5 ? sin(uT*0.7 + iAn.x)*0.05 : sw*(act > 2.5 && act < 3.5 ? 0.75 : 0.45);
if (L == 3 || L == 4) { float s = L == 3 ? -1.0 : 1.0; vec3 o = vec3(s*0.27, 0.88, -0.04); float up = (act > 1.5 && act < 2.5 && L == 4) ? 2.7 + sin(uT*8.0 + iAn.x)*0.35 : 0.0; if (act > 3.5) up = 2.4;
  transformed = rz(-s*up)*(rx(L == 3 ? armA : -armA)*(transformed - o)) + o; if (act < 0.5 || (act > 2.5 && act < 3.5)) transformed.y += max(0.0, (L == 3 ? 1.0 : -1.0)*cos(ph))*0.06; }
if (act > 3.5) transformed.y *= 0.75;
transformed *= iAn.w; transformed.y += abs(sw)*0.035*(act < 0.5 || (act > 2.5 && act < 3.5) ? 1.0 : 0.0);
if (L == 0 || L == 5) transformed.z -= abs(sw)*0.02;
int M = int(aM + 0.5); vC = M == 0 ? iSkin : M == 1 ? iTop : M == 2 ? iBot : M == 3 ? iSkin*0.7 : vec3(0.18, 0.16, 0.16);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;').replace('#include <color_fragment>', 'diffuseColor.rgb *= vC;');
  };
  mat.customProgramCacheKey = () => 'crowd2';
  const mesh = new THREE.InstancedMesh(geo, mat, N); mesh.frustumCulled = false; mesh.castShadow = true; scene.add(mesh);
  const iSkin = new THREE.InstancedBufferAttribute(new Float32Array(N*3), 3), iTop = new THREE.InstancedBufferAttribute(new Float32Array(N*3), 3), iBot = new THREE.InstancedBufferAttribute(new Float32Array(N*3), 3), iAn = new THREE.InstancedBufferAttribute(new Float32Array(N*4), 4);
  geo.setAttribute('iSkin', iSkin); geo.setAttribute('iTop', iTop); geo.setAttribute('iBot', iBot); geo.setAttribute('iAn', iAn);
  const P = [], C = new THREE.Color(), M4 = new THREE.Matrix4(), Q = new Q4(), ZERO = new V3(0, 0, 0);
  // what they wear: a top (any colour), maybe a hat, maybe glasses, the colour of their fur; and a few carry something
  const TOPC = ['#3a4a6a', '#7a2a2a', '#e8e4da', '#2a2a2a', '#5a3a24', '#4a6a9a', '#22262e', '#1a6a4a', '#c8a040', '#e86a4a', '#8a5a9a', '#d8d0b8', '#2a7a8a', '#b84a6a', '#6a8a3a', '#e8c84a', '#4a4a52', '#a8c8e8'];
  const FURS = ['#6a6a70', '#7a4a2a', '#2a2224', '#b88a50', '#d8d4cc', '#c0602a', '#4a3a30', '#8a8478', '#3a3a3e', '#a87a5a'];
  const pick = a => a[Math.floor(Math.random()*a.length)];
  function pedLook() {
    const c = civDefault(); c.top = Math.floor(Math.random()*10); c.hat = Math.random() < 0.45 ? 1 + Math.floor(Math.random()*(WARD.hat.length - 1)) : 0; c.glasses = Math.random() < 0.3 ? 1 + Math.floor(Math.random()*2) : 0;
    const L = civLook(c); L.c1 = pick(TOPC); L.fur = pick(FURS); L.ped = 1; L.bag = Math.random() < 0.3 ? (Math.random() < 0.5 ? 'bag' : 'cup') : ''; return L;
  }
  for (let i = 0; i < N; i++) { const p = { i, blk: -1, s: Math.random(), dir: Math.random() < 0.5 ? 1 : -1, sp: 1.0 + Math.random()*0.5, act: 0, actT: 0, pos: new V3(0, -100, 0), yaw: 0, h: 0.92 + Math.random()*0.16, ph: Math.random()*6, look: pedLook(), full: null, look2: Math.random()*6 };
    P.push(p); C.set(p.look.fur).toArray(iSkin.array, i*3); C.set(p.look.top < 0 ? p.look.fur : p.look.c1).toArray(iTop.array, i*3); C.set(p.look.hat ? p.look.hatC : p.look.fur).toArray(iBot.array, i*3); }
  // ----- the near ones: full player models, posed every frame -----
  const BAG = new THREE.BoxGeometry(0.2, 0.24, 0.07).translate(0, -0.16, 0), CUP = new THREE.CylinderGeometry(0.035, 0.028, 0.11, 10).translate(0, -0.06, -0.04);
  const BAG_MAT = new THREE.MeshLambertMaterial({ color: '#6a4a30' }), CUP_MAT = new THREE.MeshLambertMaterial({ color: '#e8e0d0' });
  const POOL = []; let poolT = 0;
  function poolGet() {
    if (POOL.length < NEAR) { const G = makePlayer(); G.pedP = { head: new V3(), hq: new Q4(), hand: [new V3(), new V3()], handQ: [new Q4(), new Q4()], grip: [0.9, 0.9], trig: [0.9, 0.9], vel: new V3(), fly: 0 };
      G.carry = new THREE.Mesh(BAG, BAG_MAT); G.hands[1].add(G.carry); G.carry.visible = false; POOL.push(G); G.ped = null; return G; }
    return POOL.find(G => !G.ped) || null;
  }
  const _f = new V3(), _r = new V3(), _hq = new Q4(), _dn = new Q4().setFromAxisAngle(new V3(1, 0, 0), -1.45);
  function poseFull(p, dt, at) {
    const G = p.full, PP = G.pedP, h = p.h, g = p.pos.y, act = p.act, walk = act === 0 || act === 3;
    p.ph += dt*(act === 3 ? 9 : 5.2*p.sp); const ph = p.ph, sw = Math.sin(ph);
    _f.set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)); _r.set(-_f.z, 0, _f.x);
    const crouch = act === 4 ? 0.3 : 0, bob = walk ? Math.abs(sw)*0.04 : Math.sin(ph*0.25)*0.008;
    PP.head.copy(p.pos).setY(g + (1.12 - crouch)*h + bob).addScaledVector(_f, walk ? 0.06 : 0);
    // the head looks about now and then, and at you when you're close
    let look = Math.sin(p.look2 + performance.now()/2600)*0.35; const dme = p.pos.distanceTo(at); if (dme < 8 && act !== 3) look = clamp(Math.atan2(-(at.x - p.pos.x), -(at.z - p.pos.z)) - p.yaw, -0.9, 0.9);
    const pitch = act === 4 ? -0.5 : walk ? -0.12 : 0.02;
    PP.hq.setFromEuler(_e.set(pitch, p.yaw + look, 0, 'YXZ'));
    _hq.setFromAxisAngle(Y_UP, p.yaw);
    for (const i of [0, 1]) { const s = i ? 1 : -1, H = PP.hand[i]; let k = 0, lift = 0;
      if (walk) { const st = Math.sin(ph + (i ? Math.PI : 0)); k = st*(act === 3 ? 0.36 : 0.24); lift = Math.max(0, Math.cos(ph + (i ? Math.PI : 0)))*(act === 3 ? 0.16 : 0.1); }
      H.copy(p.pos).addScaledVector(_r, s*0.3*h).addScaledVector(_f, 0.08 + k).setY(g + 0.07 + lift);
      PP.handQ[i].copy(_hq).multiply(_dn); PP.grip[i] = 0.95; PP.trig[i] = 0.9;
      if (act === 2 && i === 1) { H.copy(PP.head).addScaledVector(_r, 0.32).setY(PP.head.y + 0.25 + Math.sin(performance.now()/120)*0.06); PP.handQ[i].copy(_hq); PP.grip[i] = 0; PP.trig[i] = 0; }
      if (act === 4) { H.copy(PP.head).addScaledVector(_r, s*0.12).addScaledVector(_f, 0.05).setY(PP.head.y + 0.12); PP.handQ[i].copy(_hq); }
      if (act === 1 && i === 1 && p.look.bag === 'cup') { H.copy(PP.head).addScaledVector(_r, 0.2).addScaledVector(_f, 0.25).setY(PP.head.y - 0.3); PP.handQ[i].copy(_hq); PP.grip[i] = 0.7; } }
    PP.vel.copy(_f).multiplyScalar(walk ? (act === 3 ? 4.5 : p.sp) : 0);
    posePlayer(G, PP, dt);
  }
  function release(p) { const G = p.full; if (!G) return; G.ped = null; p.full = null; showPlayer(G, false, false); }
  function assign(p) { const G = poolGet(); if (!G) return; G.ped = p; p.full = G; dressPlayer(G, p.look); G.root.scale.setScalar(p.h); G.k = p.h;
    G.carry.visible = !!p.look.bag; if (p.look.bag) { G.carry.geometry = p.look.bag === 'cup' ? CUP : BAG; G.carry.material = p.look.bag === 'cup' ? CUP_MAT : BAG_MAT; }
    G.yaw = p.yaw; showPlayer(G, true, true); }
  // round the block at pavement distance: s (0-1) -> a point and the way it faces
  const RING = 33.6;
  function ringAt(b, s, out) { const per = s*4 % 4, k = Math.floor(per), f = per - k, a = -RING + f*2*RING; switch (k) { case 0: out.set(b.cx + a, 0.15, b.cz - RING); return 0; case 1: out.set(b.cx + RING, 0.15, b.cz + a); return 1; case 2: out.set(b.cx - a, 0.15, b.cz + RING); return 2; default: out.set(b.cx - RING, 0.15, b.cz - a); return 3; } }
  const SCARES = [];
  function tick(dt, at) {
    if (mat.userData.sh) mat.userData.sh.uniforms.uT.value = performance.now()/1000;
    // which blocks have people: the ones near you
    const near = CITY.blocks.filter(b => b.d !== 'park' && b.d !== 'dock' && Math.hypot(b.cx - at.x, b.cz - at.z) < 140);
    for (const s of SCARES) s.t -= dt; while (SCARES.length && SCARES[0].t <= 0) SCARES.shift();
    for (const p of P) {
      if (p.blk < 0 || Math.hypot(CITY.blocks[p.blk].cx - at.x, CITY.blocks[p.blk].cz - at.z) > 160) { if (!near.length) continue; p.blk = near[Math.floor(Math.random()*near.length)].id; p.s = Math.random(); release(p); }
      const b = CITY.blocks[p.blk];
      // reactions: run from danger; wave at a hero going by (quietly: nobody shouts)
      let fear = null; for (const s of SCARES) if (s.p.distanceTo(p.pos) < s.r) fear = s;
      if (fear) { p.act = p.pos.distanceTo(fear.p) < 5 && Math.random() < 0.3 ? 4 : 3; p.actT = 3; ringAt(b, (p.s + 0.003*p.dir + 1) % 1, _v2); _v2.sub(p.pos); if (_v2.dot(_v3.copy(fear.p).sub(p.pos)) > 0) p.dir = -p.dir; }
      else if (p.actT > 0) p.actT -= dt;
      else { p.act = 0; if (ME.suited && !ME.ko && p.pos.distanceTo(at) < 12 && Math.random() < dt*0.25) { p.act = Math.random() < 0.5 ? 2 : 1; p.actT = 2 + Math.random()*3; } else if (Math.random() < dt*0.03) { p.act = 1; p.actT = 2 + Math.random()*4; } }
      const speed = p.act === 3 ? 4.5 : p.act === 0 ? p.sp : 0;
      p.s = (p.s + p.dir*speed*dt/(8*RING) + 1) % 1;
      const side = ringAt(b, p.s, p.pos); p.pos.x += (side === 1 ? 1 : side === 3 ? -1 : 0)*(p.i % 3 - 1)*0.6; p.pos.z += (side === 0 ? -1 : side === 2 ? 1 : 0)*(p.i % 3 - 1)*0.6;
      let yaw = [-Math.PI/2, Math.PI, Math.PI/2, 0][side] + (p.dir > 0 ? 0 : Math.PI);
      if (p.act === 2 || p.act === 1 && p.pos.distanceTo(at) < 12) yaw = Math.atan2(-(at.x - p.pos.x), -(at.z - p.pos.z));
      p.yaw += Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw))*Math.min(1, dt*6);
      if (p.full) { M4.makeScale(0, 0, 0); mesh.setMatrixAt(p.i, M4); poseFull(p, dt, at); continue; }
      Q.setFromAxisAngle(Y_UP, p.yaw); M4.compose(p.pos, Q, _v.set(1, 1, 1)); mesh.setMatrixAt(p.i, M4);
      iAn.array[p.i*4] = p.ph; iAn.array[p.i*4 + 1] = p.act === 3 ? 9 : 5.2*p.sp; iAn.array[p.i*4 + 2] = p.act; iAn.array[p.i*4 + 3] = p.h;
    }
    // every quarter second: the nearest few (in front of you first) get full bodies
    poolT -= dt; if (poolT <= 0) { poolT = 0.25; lookDir(_v);
      const want = P.filter(p => p.blk >= 0 && p.pos.distanceTo(at) < NEAR_R).map(p => { _v2.copy(p.pos).sub(at); const d = _v2.length(); return [p, d*(_v2.dot(_v) < 0 ? 2.5 : 1)]; }).sort((a, b) => a[1] - b[1]).slice(0, NEAR).map(x => x[0]);
      for (const G of POOL) if (G.ped && !want.includes(G.ped)) release(G.ped);
      for (const p of want) if (!p.full) assign(p); }
    mesh.instanceMatrix.needsUpdate = true; iAn.needsUpdate = true;
  }
  // who saw that? people near p who could see it (a clear line from their eyes)
  function witnesses(p, range = 26, max = 6) {
    const L = P.filter(q => q.blk >= 0 && q.pos.distanceTo(p) < range).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p)).slice(0, max); let n = 0;
    for (const q of L) { tA0.copy(q.pos).setY(q.pos.y + 1.1*q.h); const d = _v.copy(p).sub(tA0), dist = d.length(); d.normalize(); const r = rayCast(tA0, d, dist - 0.5); if (!r) n++; }
    return n;
  }
  return { P, mesh, tick, witnesses, pool: POOL, scare: (p, r = 20, t = 6) => SCARES.push({ p: p.clone(), r, t }) };
})();
onTick(14, (dt, at) => PEOPLE.tick(dt, at));
