// =====================================================================================================================
// ---------- heavy things: cars, dumpsters, crates. You can stand on them, and a strong hero can throw them ----------
// =====================================================================================================================
// one geometry per kind, coloured per vertex (body, glass, tyres, lights)
function vcGeo(parts) {   // parts: [geometry, colour, glow]
  const G = parts.map(([g, c, e]) => { g = g.toNonIndexed(); const n = g.attributes.position.count, col = new Float32Array(n*3), em = new Float32Array(n), C = new THREE.Color(c); for (let i = 0; i < n; i++) { col[i*3] = C.r; col[i*3 + 1] = C.g; col[i*3 + 2] = C.b; em[i] = e || 0; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aE', new THREE.BufferAttribute(em, 1)); g.deleteAttribute('uv'); return g; });
  return mergeGeometries(G);
}
const B3 = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
// a wheel: tyre, a silver rim with spokes, a dark hub (facing out of the side it's on)
const wheel = (x, z, r = 0.33) => { const s = Math.sign(x) || 1, w = 0.24;
  return [[new THREE.CylinderGeometry(r, r, w, 18).rotateZ(Math.PI/2).translate(x, r, z), '#161616'], [new THREE.CylinderGeometry(r*0.62, r*0.62, w + 0.02, 14).rotateZ(Math.PI/2).translate(x + s*0.005, r, z), '#b8bcc4'],
    [new THREE.CylinderGeometry(r*0.2, r*0.2, w + 0.05, 8).rotateZ(Math.PI/2).translate(x + s*0.01, r, z), '#3a3a3e'], ...[0, 1, 2, 3, 4].map(k => [B3(0.02, r*1.1, 0.05).rotateX(k*Math.PI*2/5).translate(x + s*(w/2 + 0.012), r, z), '#8a8e96'])]; };
// a body from its side profile (z along the car, y up; the car faces -z), pushed out to its width, with rounded edges
function sideBody(pts, w, bev = 0.06) { const sh = new THREE.Shape(); pts.forEach(([z, y], i) => i ? sh.lineTo(z, y) : sh.moveTo(z, y)); sh.closePath();
  return new THREE.ExtrudeGeometry(sh, { depth: w - bev*2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 4 }).rotateY(-Math.PI/2).translate(w/2 - bev, 0, 0); }
// a car: lower body in the paint, a glass cabin on top with the roof and pillars painted, bumpers, grille, lamps, mirrors, plates and wheels
function carGeo(o) {
  const { L, W, body, cabin, wr, wz, extra = [] } = o, hw = W/2;
  const P = [[sideBody(body, W), '#ffffff'], [sideBody(cabin, W - 0.16, 0.05), '#1a222a'],
    [sideBody(o.roof, W - 0.12, 0.04), '#ffffff'],
    [B3(0.08, o.pillar[1] - o.pillar[0], 0.12, -hw + 0.1, (o.pillar[0] + o.pillar[1])/2, o.pillar[2]), '#ffffff'], [B3(0.08, o.pillar[1] - o.pillar[0], 0.12, hw - 0.1, (o.pillar[0] + o.pillar[1])/2, o.pillar[2]), '#ffffff'],
    [B3(W + 0.04, 0.22, 0.16, 0, 0.42, -L/2 + 0.02), '#2a2a2e'], [B3(W + 0.04, 0.22, 0.16, 0, 0.42, L/2 - 0.02), '#2a2a2e'],              // bumpers
    [B3(W*0.42, 0.16, 0.04, 0, o.lampY - 0.02, -L/2 - 0.02), '#121214'],                                                                    // grille
    ...[-1, 1].map(sd => [B3(0.34, 0.11, 0.05, sd*(hw - 0.26), o.lampY, -L/2 - 0.01), '#fff6d8', 1]),                                        // headlamps
    ...[-1, 1].map(sd => [B3(0.34, 0.1, 0.05, sd*(hw - 0.26), o.lampY + 0.02, L/2 + 0.01), '#ff2a20', 0.8]),                                // tail lamps
    ...[-1, 1].map(sd => [B3(0.34, 0.1, 0.03, 0, 0.42, sd*(L/2 + 0.09)), '#e8e8e0']),                                                       // number plates
    ...[-1, 1].map(sd => [B3(0.16, 0.1, 0.1, sd*(hw + 0.07), o.mirror[0], o.mirror[1]), '#ffffff']),                                      // mirrors
    [B3(W - 0.1, 0.16, L - 0.5, 0, 0.3, 0), '#1a1a1a'],                                                                                      // the dark underside between the wheels
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([sx, sz]) => wheel(sx*(hw - 0.12), sz*wz, wr)), ...extra];
  return vcGeo(P.map(p => p.length === 2 ? [p[0], p[1], 0] : p));
}
const SEDAN = { L: 4.5, W: 1.8, wr: 0.33, wz: 1.38, lampY: 0.74,
  body: [[-2.25, 0.3], [-2.3, 0.62], [-2.18, 0.8], [-1.05, 0.92], [1.35, 0.96], [2.15, 0.92], [2.28, 0.72], [2.25, 0.3]],
  cabin: [[-1.02, 0.9], [-0.42, 1.36], [0.72, 1.38], [1.42, 0.94]], roof: [[-0.48, 1.33], [-0.4, 1.42], [0.7, 1.44], [0.78, 1.35]], pillar: [0.92, 1.38, 0.14], mirror: [1.0, -0.95] };
// cars face -z. 'BODY' is painted per car
const CAR_KINDS = {
  sedan: { e: [0.9, 0.72, 2.25], g: () => carGeo(SEDAN) },
  taxi: { e: [0.9, 0.8, 2.3], body: '#f2c21b', g: () => carGeo({ ...SEDAN, extra: [[B3(0.62, 0.18, 0.28, 0, 1.53, 0.15), '#fff8e0', 1], [B3(1.86, 0.08, 1.6, 0, 0.7, 0.05), '#111111']] }) },
  van: { e: [1.0, 1.15, 2.6], g: () => carGeo({ L: 5.2, W: 2.0, wr: 0.38, wz: 1.75, lampY: 0.85,
    body: [[-2.6, 0.35], [-2.66, 0.85], [-2.45, 1.15], [-1.95, 1.3], [2.58, 1.3], [2.62, 0.35]],
    cabin: [[-1.95, 1.26], [-1.5, 2.0], [-0.6, 2.05], [-0.6, 1.26]], roof: [[-1.55, 1.95], [-1.45, 2.32], [2.6, 2.32], [2.6, 1.28], [-0.62, 1.28], [-0.62, 1.95]], pillar: [1.3, 2.0, -1.6], mirror: [1.55, -1.75],
    extra: [[B3(0.02, 0.9, 2.6, -1.0, 1.75, 1.0), '#c8c8c8'], [B3(0.02, 0.9, 2.6, 1.0, 1.75, 1.0), '#c8c8c8']] }) },
  bus: { e: [1.25, 1.5, 5.5], body: '#d8382a', g: () => vcGeo([[sideBody([[-5.5, 0.45], [-5.55, 2.6], [-5.35, 3.05], [5.45, 3.05], [5.55, 2.6], [5.5, 0.45]], 2.5, 0.1), '#ffffff', 0], [B3(2.52, 0.9, 9.6, 0, 2.3, 0.4), '#1a2026', 0], [B3(2.3, 1.2, 0.06, 0, 2.2, -5.56), '#1a2026', 0], [B3(2.2, 0.3, 0.06, 0, 2.85, -5.6), '#ffb020', 1], ...[-1, 1].map(sd => [B3(0.4, 0.16, 0.06, sd*0.9, 0.9, -5.58), '#fff6d0', 1]), [B3(2.54, 0.12, 10.9, 0, 1.6, 0), '#e8e8e8', 0], ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([sx, sz]) => wheel(sx*1.1, sz*3.6, 0.5)).map(p => [p[0], p[1], 0])]) },
  police: { e: [0.9, 0.8, 2.3], body: '#f0f0f0', g: () => carGeo({ ...SEDAN, extra: [[B3(1.84, 0.3, 2.4, 0, 0.62, 0.1), '#1a2a5a'], [B3(0.5, 0.14, 0.28, -0.3, 1.5, 0.15), '#ff2020', 1], [B3(0.5, 0.14, 0.28, 0.3, 1.5, 0.15), '#2050ff', 1]] }) },
  dumpster: { e: [0.95, 0.65, 0.6], g: () => vcGeo([[B3(1.9, 1.15, 1.2, 0, 0.62, 0), '#2a5a3a'], [B3(1.96, 0.08, 1.26, 0, 1.22, 0), '#1a2a1e'], [B3(1.9, 0.1, 0.1, 0, 0.9, -0.62), '#1a1a1a']]) },
  crate: { e: [0.5, 0.5, 0.5], g: () => vcGeo([[B3(1, 1, 1, 0, 0.5, 0), '#a07a48'], [B3(1.02, 0.12, 1.02, 0, 0.12, 0), '#7a5a32'], [B3(1.02, 0.12, 1.02, 0, 0.88, 0), '#7a5a32']]) },
  girder: { e: [0.2, 0.25, 3], g: () => vcGeo([[B3(0.4, 0.06, 6, 0, 0.03, 0), '#c84a2a'], [B3(0.06, 0.4, 6, 0, 0.25, 0), '#c84a2a'], [B3(0.4, 0.06, 6, 0, 0.47, 0), '#c84a2a']]) },
};
const CAR_COLS = ['#c8c8c8', '#2a2a30', '#8a1a1a', '#1a3a6a', '#e8e8e8', '#3a5a3a', '#6a6a72', '#b86a2a', '#4a2a5a', '#d8d0b8'];
const propMat = new THREE.MeshLambertMaterial({ vertexColors: true });
propMat.onBeforeCompile = sh => { Object.assign(sh.uniforms, CITY_U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aE; varying float vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE = aE;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vE; uniform float uNight;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb*vE*(0.3 + uNight*1.6);'); };
propMat.customProgramCacheKey = () => 'prop';
const KGEO = {}; const kindGeo = k => KGEO[k] || (KGEO[k] = CAR_KINDS[k].g());
// paint a car's body (the white parts of its geometry) by instancing colour
const PROPS = (() => {
  const list = [];
  function make(kind, p, yaw, col) {
    const K = CAR_KINDS[kind], m = new THREE.Mesh(kindGeo(kind), col ? propMat.clone() : propMat); if (col) { m.material.color.set(col); m.material.customProgramCacheKey = () => 'prop'; m.material.onBeforeCompile = propMat.onBeforeCompile; }
    m.castShadow = true; m.position.copy(p); m.rotation.y = yaw; scene.add(m);
    const o = { kind, mesh: m, p: m.position, v: new V3(), yaw, spin: 0, e: K.e, held: -1, rest: true, box: [0, 0, 0, 0, 0, 0], t: 0, r: Math.max(...K.e) };
    o.box.prop = o; setBox(o); DYN.push(o.box); list.push(o); return o;
  }
  function setBox(o) { const c = Math.abs(Math.cos(o.yaw)), s = Math.abs(Math.sin(o.yaw)), ex = o.e[0]*c + o.e[2]*s, ez = o.e[0]*s + o.e[2]*c; const b = o.box; b[0] = o.p.x - ex; b[1] = o.p.y; b[2] = o.p.z - ez; b[3] = o.p.x + ex; b[4] = o.p.y + o.e[1]*2; b[5] = o.p.z + ez; }
  function kill(o) { scene.remove(o.mesh); const i = DYN.indexOf(o.box); if (i >= 0) DYN.splice(i, 1); list.splice(list.indexOf(o), 1); }
  function nearest(at, reach) { let best = null, bd = reach; for (const o of list) { if (o.held >= 0) continue; const b = o.box, dx = Math.max(b[0] - at.x, 0, at.x - b[3]), dy = Math.max(b[1] - at.y, 0, at.y - b[4]), dz = Math.max(b[2] - at.z, 0, at.z - b[5]), d = Math.hypot(dx, dy, dz); if (d < bd) { bd = d; best = o; } } return best; }
  const find = key => key ? list.find(o => o.key === key) : null, colOf = o => '#' + (o.mesh.material.color?.getHexString?.() || 'ffffff');
  // tell everyone what just happened to this one: where it is, which way it's going
  function share(o, at) { if (o.runaway) return; o.mine = true; fxOut('car', { key: o.key || '', kk: o.kind, c: colOf(o), p: [o.p.x, o.p.y, o.p.z], v: [o.v.x, o.v.y, o.v.z], s: o.spin, y: o.yaw, r: at ? 1 : 0 }); }
  // ...and what happened to one on somebody else's headset (d has been checked already). One we've never seen is made on the spot
  function remote(d, p, v) { let o = find(d.key); if (!o) { if (d.key) TRAFFIC.take(d.key); o = make(d.kk, p, d.y, d.c); o.key = d.key; o.temp = true; o.loose = true; } if (o.car) TRAFFIC.release(o); o.rem = null; o.held = -1; o.box.off = false; o.mine = false; o.p.copy(p); if (v) o.v.copy(v); else o.v.set(0, 0, 0); o.yaw = d.y; o.mesh.rotation.set(0, o.yaw, 0); setBox(o); return o; }
  function grab(o, i) { fxOut('hold', { i, key: o.key || '', kk: o.kind, c: colOf(o), p: [o.p.x, o.p.y, o.p.z], y: o.yaw }); o.held = i; o.box.off = true; o.rest = false; if (o.car) TRAFFIC.release(o); o.grabOff = hands[i].pos.clone().sub(o.p).applyAxisAngle(Y_UP, -o.yaw); o.grabYaw = o.yaw - (rig.rotation.y); }
  function release(o, v) { o.held = -1; o.v.copy(v); o.spin = (Math.random() - 0.5)*4; o.thrown = 2.5; o.t = 0; o.box.off = false; share(o); }
  function blast(c, rad, push) { for (const o of list) { if (o.held >= 0) continue; const d = o.p.distanceTo(c); if (d < rad + o.r) { const k = (1 - d/(rad + o.r))*push*(o.kind === 'bus' ? 0.3 : 1); _v.copy(o.p).sub(c).setY(0).normalize(); o.v.addScaledVector(_v, k); o.v.y += k*0.6; o.rest = false; o.thrown = 1.5; o.spin = (Math.random() - 0.5)*3; if (o.car) TRAFFIC.release(o); share(o); } } }
  function tick(dt) {
    for (const o of [...list]) {
      if (o.rem) {   // in another player's hands
        const q = o.rem.p; if (!peers.has(q.id)) { o.rem = null; o.held = -1; o.box.off = false; o.rest = false; o.thrown = 0; continue; }
        nkE.setFromQuaternion(q.hq, 'YXZ'); o.yaw = nkE.y + o.rem.y; o.p.copy(q.hand[o.rem.i]).sub(_v.copy(o.rem.off).applyAxisAngle(Y_UP, o.yaw)); o.mesh.rotation.set(0, o.yaw, 0); setBox(o); continue; }
      if (o.held >= 0) {   // carried: it goes where your hand goes (two hands: halfway between them)
        const h = hands[o.held], other = hands[1 - o.held], both = PW.held[1 - o.held] === o;
        const want = both ? _v.lerpVectors(h.pos, other.pos, 0.5) : _v.copy(h.pos);
        o.p.copy(want).sub(_v2.copy(o.grabOff).applyAxisAngle(Y_UP, o.yaw).multiplyScalar(both ? 0.2 : 1)); o.yaw = rig.rotation.y + o.grabYaw; o.mesh.rotation.set(0, o.yaw, 0); setBox(o); continue;
      }
      if (o.car && !o.loose) continue;   // (driving: moved by the traffic)
      if (o.rest) continue;
      o.t += dt; o.thrown = Math.max(0, (o.thrown || 0) - dt);
      o.v.y -= 9.8*dt; o.p.addScaledVector(o.v, dt); o.yaw += o.spin*dt; o.mesh.rotation.y = o.yaw;
      if (o.thrown > 0) o.mesh.rotation.x += o.spin*dt*0.6;
      // what it hits
      const sp = o.v.length();
      if (o.thrown > 0 && sp > 6) for (const T of TARGETS) if (T.alive && T.p.distanceTo(_v.copy(o.p).setY(o.p.y + o.e[1])) < T.r + o.r*0.8 && !(hitCool.get(T) > performance.now())) { hitCool.set(T, performance.now() + 500); T.onHit(sp*3, o.v.clone().multiplyScalar(0.6), 'throw'); }
      const g = groundAt(o.p.x, o.p.z); let landed = false;
      if (o.p.y < g) { o.p.y = g; if (o.v.y < -6) { dustRing(o.p, 2); sfx(o.kind === 'crate' ? 'crate' : 'crash', o.p); burst(o.p, '#ffd890', 12, 5, 0.05, 0.4, 8); if (sp > 14) hurtArea(o.p, 3, sp*1.2, 6, 'crash'); } o.v.y = -o.v.y*0.25; o.v.x *= 0.6; o.v.z *= 0.6; o.spin *= 0.5; landed = true; o.mesh.rotation.x = 0; }
      // walls: push out of the city's boxes (the centre, at half height)
      _v.set(o.p.x, o.p.y + o.e[1], o.p.z); const before = _v.clone(), R = Math.min(o.e[0], o.e[2]) + 0.1; o.box.off = true; const n = pushOut(_v, R, R); o.box.off = false;   // (never off its own box)
      if (n) { o.p.add(_v.sub(before)); const into = o.v.dot(n); if (into < 0) { if (into < -8) { sfx('crash', o.p); burst(o.p, '#ffd890', 10, 4); } o.v.addScaledVector(n, -into*(into < -3 ? 1.3 : 1)); } if (n.y > 0.7) { landed = true; const f = Math.exp(-5*dt); o.v.x *= f; o.v.z *= f; o.spin *= f; o.mesh.rotation.x = 0; } }
      setBox(o);
      o.still = landed && o.v.lengthSq() < 0.5 ? (o.still || 0) + dt : landed ? 0 : Math.max(0, (o.still || 0) - dt*0.5);
      if (o.still > 0.12) { o.still = 0; if (o.p.y > g + 0.01) o.p.y += o.e[1] - R; setBox(o);   // (stopped: set down flat on whatever's under it)
        if (o.mine) { o.v.set(0, 0, 0); o.spin = 0; share(o, 1); o.mine = false; } o.rest = true; o.v.set(0, 0, 0); o.spin = 0; o.mesh.rotation.x = 0; }
      if (o.p.y < -30 || o.t > 60 && o.temp) kill(o);
    }
  }
  // props that come with each block: dumpsters and crates in the alleys, girders on the building sites
  function forChunk(ch, add) {
    if (!add) { for (const o of [...list]) if (o.chunk === ch.id && o.held < 0) kill(o); return; }
    const b = CITY.blocks[ch.id], r = CITY.rng(ch.id*733 + 1);
    if (b.d === 'park') return;
    const alongX = (b.bi + b.bj) % 2 === 0;
    for (let i = 0; i < 3; i++) { const t = -24 + r()*48, side = r() < 0.5 ? -1.6 : 1.6, p = alongX ? new V3(b.cx + t, 0.15, b.cz + side) : new V3(b.cx + side, 0.15, b.cz + t); const k = ['dumpster', 'crate', 'crate', 'dumpster'][Math.floor(r()*4)]; if (b.d === 'down' || b.sp) continue; const o = make(k, p, alongX ? 0 : Math.PI/2); o.chunk = ch.id; o.key = 'p' + ch.id + '_' + i; }
    if (b.d === 'ind' || b.d === 'dock' || b.d === 'ware') for (let i = 0; i < 3; i++) { const o = make(i ? 'crate' : 'girder', new V3(b.cx + (r() - 0.5)*40, 0.15, b.cz + 22 + r()*8), r()*3); o.chunk = ch.id; o.key = 'q' + ch.id + '_' + i; }
  }
  return { find, remote, share, list, make, kill, nearest, grab, release, blast, tick, forChunk, setBox };
})();
onTick(12, dt => PROPS.tick(dt));
