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

// ----- people: one instanced crowd, walking the pavements round the blocks near you -----
const PEOPLE = (() => {
  const N = 150;
  // a simple person, every vertex knowing which limb it's on (for walking) and what it's made of (skin, top, trousers, shoes, hair)
  const parts = [], add = (g, limb, mat) => { g = g.toNonIndexed(); g.deleteAttribute('uv'); const n = g.attributes.position.count; g.setAttribute('aL', new THREE.BufferAttribute(new Float32Array(n).fill(limb), 1)); g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(n).fill(mat), 1)); parts.push(g); };
  add(new THREE.CapsuleGeometry(0.17, 0.36, 3, 8).scale(1, 1, 0.7).translate(0, 1.28, 0), 0, 1);
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 6).translate(0, 1.6, 0), 0, 0);
  add(new THREE.SphereGeometry(0.11, 10, 8).scale(0.92, 1.08, 1).translate(0, 1.73, 0), 5, 0);
  add(new THREE.SphereGeometry(0.115, 10, 6, 0, Math.PI*2, 0, Math.PI*0.55).translate(0, 1.75, 0.01), 5, 4);
  for (const s of [-1, 1]) {
    add(new THREE.CapsuleGeometry(0.07, 0.36, 3, 6).translate(s*0.1, 0.72, 0), s < 0 ? 1 : 2, 2);
    add(new THREE.CapsuleGeometry(0.06, 0.34, 3, 6).translate(s*0.1, 0.32, 0), s < 0 ? 1 : 2, 2);
    add(new THREE.BoxGeometry(0.1, 0.08, 0.24).translate(s*0.1, 0.04, -0.05), s < 0 ? 1 : 2, 3);
    add(new THREE.CapsuleGeometry(0.05, 0.5, 3, 6).translate(s*0.23, 1.22, 0), s < 0 ? 3 : 4, 1);
    add(new THREE.SphereGeometry(0.045, 6, 4).translate(s*0.23, 0.92, 0), s < 0 ? 3 : 4, 0);
  }
  const geo = mergeGeometries(parts); geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uT: { value: 0 } }); mat.userData.sh = sh;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute float aL; attribute float aM; attribute vec3 iSkin; attribute vec3 iTop; attribute vec3 iBot; attribute vec4 iAn; uniform float uT; varying vec3 vC;
mat3 rx(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rz(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }`).replace('#include <begin_vertex>', `#include <begin_vertex>
// iAn: x the walk's phase, y how fast it cycles, z what they're doing (0 walk, 1 stand, 2 cheer, 3 run, 4 cower), w their height
float ph = iAn.x + uT*iAn.y, sw = sin(ph), act = iAn.z; int L = int(aL + 0.5);
float legA = act > 0.5 && act < 2.5 ? 0.0 : sw*(act > 2.5 && act < 3.5 ? 0.9 : 0.45), armA = act > 0.5 && act < 2.5 ? 0.0 : -sw*(act > 2.5 ? 0.9 : 0.4);
vec3 hip = vec3(0.0, 0.92, 0.0), sh = vec3(0.0, 1.45, 0.0);
if (L == 1) transformed = rx(legA)*(transformed - hip) + hip;
if (L == 2) transformed = rx(-legA)*(transformed - hip) + hip;
if (L == 3 || L == 4) { float s = L == 3 ? -1.0 : 1.0; vec3 o = vec3(s*0.21, 1.45, 0.0); float up = act > 1.5 && act < 2.5 ? 2.6 + sin(uT*8.0 + iAn.x)*0.4 : 0.0; if (act > 3.5) up = 2.2; transformed = rz(-s*up)*(rx(L == 3 ? armA : -armA)*(transformed - o)) + o; }
if (act > 3.5) transformed.y *= 0.72;   // (crouched, hands over their head)
transformed.y *= iAn.w; transformed.y += abs(sw)*0.03*(act < 0.5 ? 1.0 : 0.0);
int M = int(aM + 0.5); vC = M == 0 ? iSkin : M == 1 ? iTop : M == 2 ? iBot : M == 3 ? vec3(0.12) : vec3(0.1, 0.07, 0.05);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;').replace('#include <color_fragment>', 'diffuseColor.rgb *= vC;');
  };
  mat.customProgramCacheKey = () => 'crowd';
  const mesh = new THREE.InstancedMesh(geo, mat, N); mesh.frustumCulled = false; mesh.castShadow = true; scene.add(mesh);
  const iSkin = new THREE.InstancedBufferAttribute(new Float32Array(N*3), 3), iTop = new THREE.InstancedBufferAttribute(new Float32Array(N*3), 3), iBot = new THREE.InstancedBufferAttribute(new Float32Array(N*3), 3), iAn = new THREE.InstancedBufferAttribute(new Float32Array(N*4), 4);
  geo.setAttribute('iSkin', iSkin); geo.setAttribute('iTop', iTop); geo.setAttribute('iBot', iBot); geo.setAttribute('iAn', iAn);
  const P = [], C = new THREE.Color(), M4 = new THREE.Matrix4(), Q = new Q4();
  const TOPS = ['#3a4a6a', '#7a2a2a', '#e8e4da', '#2a2a2a', '#5a3a24', '#4a6a9a', '#22262e', '#1a6a4a', '#c8a040', '#e86a4a', '#8a5a9a', '#d8d0b8', '#2a7a8a'], BOTS = ['#3a4a6a', '#b8a070', '#202024', '#3a3a40', '#6a7a4a', '#4a3a30'];
  for (let i = 0; i < N; i++) { const p = { i, blk: -1, s: Math.random(), dir: Math.random() < 0.5 ? 1 : -1, sp: 1.1 + Math.random()*0.5, act: 0, actT: 0, pos: new V3(0, -100, 0), yaw: 0, h: 0.9 + Math.random()*0.16, ph: Math.random()*6, cheer: 0, look: null };
    P.push(p); C.set(HUMAN.skin[Math.floor(Math.random()*HUMAN.skin.length)]).toArray(iSkin.array, i*3); C.set(TOPS[i % TOPS.length]).toArray(iTop.array, i*3); C.set(BOTS[Math.floor(Math.random()*BOTS.length)]).toArray(iBot.array, i*3); }
  // round the block at pavement distance: s (0-1) -> a point and the way it faces
  const RING = 33.6;
  function ringAt(b, s, out) { const per = s*4 % 4, k = Math.floor(per), f = per - k, a = -RING + f*2*RING; switch (k) { case 0: out.set(b.cx + a, 0.15, b.cz - RING); return 0; case 1: out.set(b.cx + RING, 0.15, b.cz + a); return 1; case 2: out.set(b.cx - a, 0.15, b.cz + RING); return 2; default: out.set(b.cx - RING, 0.15, b.cz - a); return 3; } }
  let scare = null; const SCARES = [];
  function tick(dt, at) {
    if (mat.userData.sh) mat.userData.sh.uniforms.uT.value = performance.now()/1000;
    // which blocks have people: the ones near you
    const near = CITY.blocks.filter(b => b.d !== 'park' && b.d !== 'dock' && Math.hypot(b.cx - at.x, b.cz - at.z) < 140);
    for (const s of SCARES) s.t -= dt; while (SCARES.length && SCARES[0].t <= 0) SCARES.shift();
    for (const p of P) {
      if (p.blk < 0 || Math.hypot(CITY.blocks[p.blk].cx - at.x, CITY.blocks[p.blk].cz - at.z) > 160) { if (!near.length) continue; p.blk = near[Math.floor(Math.random()*near.length)].id; p.s = Math.random(); }
      const b = CITY.blocks[p.blk];
      // reactions: run from danger, crowd round a hero
      let fear = null; for (const s of SCARES) if (s.p.distanceTo(p.pos) < s.r) fear = s;
      if (fear) { p.act = p.pos.distanceTo(fear.p) < 5 && Math.random() < 0.3 ? 4 : 3; p.actT = 3; ringAt(b, (p.s + 0.003*p.dir + 1) % 1, _v2); _v2.sub(p.pos); if (_v2.dot(_v3.copy(fear.p).sub(p.pos)) > 0) p.dir = -p.dir; }
      else if (p.actT > 0) p.actT -= dt;
      else { p.act = 0; if (ME.suited && !ME.ko && p.pos.distanceTo(at) < 12 && Math.random() < dt*0.4) { p.act = Math.random() < 0.6 ? 2 : 1; p.actT = 3 + Math.random()*3; } else if (Math.random() < dt*0.03) { p.act = 1; p.actT = 2 + Math.random()*4; } }
      const speed = p.act === 3 ? 4.5 : p.act === 0 ? p.sp : 0;
      p.s = (p.s + p.dir*speed*dt/(8*RING) + 1) % 1;
      const side = ringAt(b, p.s, p.pos); p.pos.x += (side === 1 ? 1 : side === 3 ? -1 : 0)*(p.i % 3 - 1)*0.5; p.pos.z += (side === 0 ? -1 : side === 2 ? 1 : 0)*(p.i % 3 - 1)*0.5;
      let yaw = [-Math.PI/2, Math.PI, Math.PI/2, 0][side] + (p.dir > 0 ? 0 : Math.PI);
      if (p.act === 2 || p.act === 1 && p.pos.distanceTo(at) < 12) yaw = Math.atan2(-(at.x - p.pos.x), -(at.z - p.pos.z));
      p.yaw = yaw; Q.setFromAxisAngle(Y_UP, yaw); M4.compose(p.pos, Q, _v.set(1, 1, 1)); mesh.setMatrixAt(p.i, M4);
      iAn.array[p.i*4] = p.ph; iAn.array[p.i*4 + 1] = p.act === 3 ? 11 : 6.5*p.sp; iAn.array[p.i*4 + 2] = p.act; iAn.array[p.i*4 + 3] = p.h;
    }
    mesh.instanceMatrix.needsUpdate = true; iAn.needsUpdate = true;
  }
  // who saw that? people near p who could see it (a clear line from their eyes)
  function witnesses(p, range = 26, max = 6) {
    const L = P.filter(q => q.blk >= 0 && q.pos.distanceTo(p) < range).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p)).slice(0, max); let n = 0;
    for (const q of L) { tA0.copy(q.pos).setY(q.pos.y + 1.65*q.h); const d = _v.copy(p).sub(tA0), dist = d.length(); d.normalize(); const r = rayCast(tA0, d, dist - 0.5); if (!r) n++; }
    return n;
  }
  return { P, mesh, tick, witnesses, scare: (p, r = 20, t = 6) => SCARES.push({ p: p.clone(), r, t }) };
})();
onTick(14, (dt, at) => PEOPLE.tick(dt, at));
