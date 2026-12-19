// =====================================================================================================================
// ---------- the city's life: traffic on the roads, people on the pavements ----------
// =====================================================================================================================
// ----- traffic: cars keep to the right, stop at red lights, stop for you. Where every car in the city is comes from the shared clock and
// nothing else, so everyone in a room sees the same cars in the same places. Each green light takes a car one block on. If something's in
// its way it falls behind (lag), and catches up when the road's clear -----
const TRAFFIC = (() => {
  const cars = [], live = new Map(), gone = new Map(), MAX = 24, LANE = 2.3, GO = 12, FAR = 210, GAP = 12;   // (lights change every 12 s: roads running along x, then roads running along z)
  const green = axis => (Math.floor(netNow()/1000/GO) % 2 === 0) === (axis === 'x');
  const rnd = CITY.hash, SPAN = { x: [CITY.BI0*80, (CITY.BI1 + 1)*80], z: [CITY.BJ0*80, CITY.BJ1*80] };
  // how far along its block a car is, t seconds into the green (it pulls away, cruises, and brakes for the next line)
  function roll(t, late) { const T = 11.3 - late, a = 2.2, v = 80/(T - a); t -= late; return t <= 0 ? 0 : t >= T ? 80 : t < a ? v*t*t/(2*a) : t < T - a ? v*(t - a/2) : 80 - v*(T - t)*(T - t)/(2*a); }
  // every car that should be near here right now: [key, how far along, ...]
  function due(at, T) {
    const L = [];
    for (const axis of ['x', 'z']) { const ax = axis === 'x', t = ax ? T : T - GO, cyc = Math.floor(t/(GO*2)), tau = t - cyc*GO*2, [lo, hi] = SPAN[axis], n = (hi - lo)/80, across = ax ? at.z : at.x, [k0, k1] = ax ? [CITY.BJ0, CITY.BJ1] : [CITY.BI0, CITY.BI1 + 1];
      for (let k = Math.max(k0, Math.ceil((across - FAR)/80)); k <= Math.min(k1, Math.floor((across + FAR)/80)); k++) for (const dir of [1, -1]) for (let j = 0; j < n; j++) {
        const line = j*80 + 72, mid = dir > 0 ? lo + line + 40 : hi - line - 40; if (Math.abs(mid - (ax ? at.x : at.z)) > FAR + 80) continue;
        const id = ((j - cyc) % n + n) % n, road = (ax ? 0 : 1000) + (k + 20)*2 + (dir > 0 ? 1 : 0);
        for (let q = 0; q < 3; q++) { if (rnd(road, id, q) > [0.3, 0.16, 0.08][q]) continue; const s = line - q*GAP + roll(tau, q*0.7 + rnd(road, id, q + 9)*0.4), u = dir > 0 ? lo + s : hi - s, f = k*80 + (ax ? dir*LANE : -dir*LANE);
          if (!ax && u > CITY.SEA_Z - 12) continue; const d = Math.hypot(u - (ax ? at.x : at.z), f - across); if (d < FAR) L.push({ key: 'c' + road + '_' + id + '_' + q, axis, dir, u, f, d, road, id, q }); } } }
    return L;
  }
  function add(D) {
    const r = rnd(D.road, D.id, D.q + 20), kind = r < 0.5 ? 'sedan' : r < 0.75 ? 'taxi' : r < 0.92 || D.q ? 'van' : 'bus', p = D.axis === 'x' ? new V3(D.u, 0, D.f) : new V3(D.f, 0, D.u);
    const o = PROPS.make(kind, p, D.axis === 'x' ? (D.dir > 0 ? -Math.PI/2 : Math.PI/2) : (D.dir > 0 ? Math.PI : 0), CAR_KINDS[kind].body || CAR_COLS[Math.floor(rnd(D.road, D.id, D.q + 30)*CAR_COLS.length)]);
    o.key = D.key; o.car = { axis: D.axis, dir: D.dir, u: D.u, lag: 0, v: 0, honk: 0 }; o.temp = true; cars.push(o); live.set(D.key, o); return o;
  }
  // out of the traffic: thrown, lifted, knocked away. Nobody sees it driving again for a few minutes
  function release(o) { const i = cars.indexOf(o); if (i >= 0) cars.splice(i, 1); if (o.car) { live.delete(o.key); take(o.key); } o.loose = true; o.car = null; }
  function take(key) { gone.set(key, performance.now() + 180000); }
  function drop(o) { cars.splice(cars.indexOf(o), 1); live.delete(o.key); PROPS.kill(o); }
  const was = new V3(0, -999, 0), WHO = []; let pickT = 0, NOW = new Map();
  function tick(dt, at) {
    const T = netNow()/1000, jumped = was.distanceTo(at) > 40; was.copy(at); pickT -= dt;
    const L = due(at, T); NOW.clear(); for (const D of L) NOW.set(D.key, D);
    if (pickT <= 0 || jumped) { pickT = 0.4; for (const [k, t] of gone) if (t < performance.now()) gone.delete(k);
      L.sort((a, b) => a.d - b.d); const keep = new Set(L.slice(0, MAX).map(D => D.key)); for (const o of [...cars]) if (!NOW.has(o.key) || (!keep.has(o.key) && o.p.distanceTo(at) > 90)) drop(o);
      for (const D of L.slice(0, MAX)) if (!live.has(D.key) && !gone.has(D.key) && (D.d > 60 || jumped)) add(D);
      for (const o of [...PROPS.list]) if (o.loose && o.key?.[0] === 'c' && o.held < 0 && o.p.distanceTo(at) > 260) PROPS.kill(o); }
    // everyone who could be standing in the road (all the players, not just you: so a car stops for the same reason on every headset)
    WHO.length = 0; WHO.push(at); for (const p of peers.values()) if (p.has && !(p.flags & 8)) WHO.push(p.head);
    for (const o of [...cars]) {
      const c = o.car, D = NOW.get(o.key); if (!D) { drop(o); continue; }
      const ax = c.axis === 'x', along = ax ? o.p.x : o.p.z, side = ax ? o.p.z : o.p.x; let stop = false;
      const ahead = (x, z, far, wide) => { const d = ((ax ? x : z) - along)*c.dir; return d > 0 && d < far + o.e[2] && Math.abs((ax ? z : x) - side) < wide; };
      for (const q of cars) if (q !== o && q.car && q.car.axis === c.axis && q.car.dir === c.dir && ahead(q.p.x, q.p.z, 2.2 + q.e[2], 1.5)) stop = true;
      for (const w of WHO) if (w.y < 3 && ahead(w.x, w.z, 9, 2)) { stop = true; c.honk -= dt; if (c.honk < 0) { c.honk = 4 + Math.random()*4; sfx('horn', o.p); } }
      for (const q of PROPS.list) if (!q.car && q.held < 0 && q !== o && q.p.y < 2 && ahead(q.p.x, q.p.z, 5 + Math.min(q.e[0], q.e[2]), 2)) stop = true;
      for (const C of CON.list) for (const b of C.boxes) if (b[1] < 2 && ahead((b[0] + b[3])/2, (b[2] + b[5])/2, 7, 2)) stop = true;
      const went = (D.u - c.u)*c.dir; c.u = D.u; if (stop) c.lag += Math.max(0, went); else c.lag = Math.max(0, c.lag - 6*dt);
      if (c.lag > 70) { drop(o); continue; }
      const u = D.u - c.lag*c.dir; c.v = Math.max(0, (u - along)*c.dir/Math.max(dt, 1e-3));
      if (ax) { o.p.x = u; o.p.z = D.f; } else { o.p.z = u; o.p.x = D.f; } o.p.y = 0; PROPS.setBox(o);
    }
  }
  return { cars, live, tick, release, take, green, due };
})();
onTick(13, (dt, at) => TRAFFIC.tick(dt, at));

// ----- people: everyone in the city is the same legless gorilla as the players, in their own street clothes. The few nearest you are
// full player models (arms, hands, clothes, hats, glasses) knuckle-walking along; everyone further off is one cheap instanced crowd
// of the same shape, so the pavements stay busy without costing the headset much -----
const PEOPLE = (() => {
  const PER = 13, N = PER*10, NEAR = 6, NEAR_R = 28;   // (fewer full-detail people up close: lighter on the headset)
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
  function pedLook(r) {
    const pick = a => a[Math.floor(r()*a.length)], c = { top: Math.floor(r()*10), hat: r() < 0.45 ? 1 + Math.floor(r()*(WARD.hat.length - 1)) : 0, hatC: Math.floor(r()*WARD.hatC.length), glasses: r() < 0.3 ? 1 + Math.floor(r()*2) : 0, fur: 0 };
    const L = civLook(c); L.c1 = pick(TOPC); L.fur = pick(FURS); L.ped = 1; L.bag = r() < 0.3 ? (r() < 0.5 ? 'bag' : 'cup') : ''; return L;
  }
  // who they are goes with the block they live on, not with your headset: person 7 of block 40 is the same for everyone, in the same clothes
  for (let i = 0; i < N; i++) P.push({ i, blk: -1, n: 0, s: 0, s0: 0, dir: 1, sp: 1, wob: 0, off: 0, act: 0, actT: 0, pos: new V3(0, -100, 0), yaw: 0, h: 1, ph: 0, look: null, full: null, look2: 0 });
  function become(p, blk, n) {
    const r = CITY.rng(blk*977 + n*31 + 5); p.blk = blk; p.n = n; p.s0 = r(); p.dir = r() < 0.5 ? 1 : -1; p.sp = 1.0 + r()*0.5; p.h = 0.92 + r()*0.16; p.ph = r()*6; p.look2 = r()*6; p.wob = r()*6.28; p.off = 0; p.act = 0; p.actT = 0; p.look = pedLook(r); p.fresh = true;
    C.set(p.look.fur).toArray(iSkin.array, p.i*3); C.set(p.look.top < 0 ? p.look.fur : p.look.c1).toArray(iTop.array, p.i*3); C.set(p.look.hat ? p.look.hatC : p.look.fur).toArray(iBot.array, p.i*3); iSkin.needsUpdate = iTop.needsUpdate = iBot.needsUpdate = true; }
  // (the walk: round the block at their own pace, slowing to a stop now and then, all from the shared clock)
  const WOB = 2*Math.PI/46, walkAt = (p, T) => p.sp*(T + Math.sin(T*WOB + p.wob)*0.97/WOB), paceAt = (p, T) => p.sp*(1 + Math.cos(T*WOB + p.wob)*0.97);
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
    const G = p.full, PP = G.pedP, h = p.h, g = p.pos.y, act = p.still ? 1 : p.act, walk = act === 0 || act === 3;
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
  const SCARES = []; let crowdT = 0;
  function tick(dt, at) {
    if (mat.userData.sh) mat.userData.sh.uniforms.uT.value = performance.now()/1000;
    // which blocks have people: the ten nearest you (looked at again twice a second)
    const T = netNow()/1000; crowdT -= dt;
    if (crowdT <= 0) { crowdT = 0.5; const near = CITY.blocks.filter(b => b.d !== 'park' && b.d !== 'dock').map(b => [b.id, Math.hypot(b.cx - at.x, b.cz - at.z)]).filter(q => q[1] < 190).sort((a, b) => a[1] - b[1]).slice(0, N/PER).map(q => q[0]), want = new Set(near);
      for (const p of P) if (p.blk >= 0 && !want.has(p.blk)) { p.blk = -1; p.pos.y = -100; release(p); M4.makeScale(0, 0, 0); mesh.setMatrixAt(p.i, M4); }
      const have = new Set(P.filter(p => p.blk >= 0).map(p => p.blk)), free = P.filter(p => p.blk < 0); for (const id of near) if (!have.has(id)) for (let n = 0; n < PER && free.length; n++) become(free.pop(), id, n); }
    for (const s of SCARES) s.t -= dt; while (SCARES.length && SCARES[0].t <= 0) SCARES.shift();
    for (const p of P) {
      if (p.blk < 0) continue;
      const b = CITY.blocks[p.blk];
      // reactions: run from danger; wave at a hero going by (quietly: nobody shouts)
      p.hero = null; { let d = 12; if (ME.suited && !ME.ko && p.pos.distanceTo(at) < d) { d = p.pos.distanceTo(at); p.hero = at; } for (const q of peers.values()) if (q.has && q.suited && q.tHead.distanceTo(p.pos) < d) { d = q.tHead.distanceTo(p.pos); p.hero = q.tHead; } }
      let fear = null; for (const s of SCARES) if (s.p.distanceTo(p.pos) < s.r) fear = s;
      if (fear) { p.act = p.pos.distanceTo(fear.p) < 5 && CITY.hash(p.blk, p.n, 3) < 0.3 ? 4 : 3; p.actT = 3; if (!p.run) { ringAt(b, (p.s + 0.003 + 1) % 1, _v2); _v2.sub(p.pos); p.run = _v2.dot(_v3.copy(fear.p).sub(p.pos)) > 0 ? -1 : 1; } }
      else if (p.actT > 0) p.actT -= dt;
      else { const E = Math.floor(T/3); p.act = p.hero && CITY.hash(p.blk*100 + p.n, E, 1) < 0.4 ? (CITY.hash(p.blk*100 + p.n, E, 2) < 0.5 ? 2 : 1) : 0; }   // (same choice on every headset)
      if (p.act !== 3) p.run = 0;
      // (running, waving or stopping puts them out of step with the clock; afterwards they walk a bit faster or slower until they're back in it)
      const pace = paceAt(p, T); if (p.act === 3) p.off += (p.run*4.5 - p.dir*pace)*dt; else if (p.act) p.off -= p.dir*pace*dt; else p.off -= clamp(p.off, -0.8*dt, 0.8*dt);
      const stand = p.act === 0 && pace < 0.3 && Math.abs(p.off) < 0.5, way = p.act === 3 ? p.run : p.dir;
      p.s = (((p.s0 + (p.dir*walkAt(p, T) + p.off)/(8*RING)) % 1) + 1) % 1;
      const side = ringAt(b, p.s, p.pos); p.pos.x += (side === 1 ? 1 : side === 3 ? -1 : 0)*(p.i % 3 - 1)*0.6; p.pos.z += (side === 0 ? -1 : side === 2 ? 1 : 0)*(p.i % 3 - 1)*0.6;
      let yaw = [-Math.PI/2, Math.PI, Math.PI/2, 0][side] + (way > 0 ? 0 : Math.PI);
      if ((p.act === 2 || p.act === 1) && p.hero) yaw = Math.atan2(-(p.hero.x - p.pos.x), -(p.hero.z - p.pos.z));
      p.yaw += Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw))*(p.fresh ? 1 : Math.min(1, dt*6)); p.fresh = false; p.still = stand; p.pace = pace;
      if (p.full) { M4.makeScale(0, 0, 0); mesh.setMatrixAt(p.i, M4); poseFull(p, dt, at); continue; }
      Q.setFromAxisAngle(Y_UP, p.yaw); M4.compose(p.pos, Q, _v.set(1, 1, 1)); mesh.setMatrixAt(p.i, M4);
      iAn.array[p.i*4] = p.ph; iAn.array[p.i*4 + 1] = p.act === 3 ? 9 : 5.2*p.sp; iAn.array[p.i*4 + 2] = stand ? 1 : p.act; iAn.array[p.i*4 + 3] = p.h;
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
