// =====================================================================================================================
// ---------- rays, and effects: sparks, dust, smoke, light ----------
// =====================================================================================================================
// A ray through the city's boxes (walking the 8 m squares it passes), the ground and the dynamic solids. -> { p, n, d, box } or null
const RAY = { p: new V3(), n: new V3(), d: 0, box: null };
function rayBox(o, dir, b, maxD) {
  let t0 = 0, t1 = maxD, ax = -1, sg = 0;
  for (let a = 0; a < 3; a++) { const oa = a ? (a === 1 ? o.y : o.z) : o.x, da = a ? (a === 1 ? dir.y : dir.z) : dir.x, lo = b[a], hi = b[a + 3];
    if (Math.abs(da) < 1e-9) { if (oa < lo || oa > hi) return -1; continue; }
    let ta = (lo - oa)/da, tb = (hi - oa)/da, s = -1; if (ta > tb) { const t = ta; ta = tb; tb = t; s = 1; }
    if (ta > t0) { t0 = ta; ax = a; sg = s; } if (tb < t1) t1 = tb; if (t0 > t1) return -1; }
  if (ax < 0) return -1; rayBox.ax = ax; rayBox.sg = sg; return t0;
}
function rayCast(o, dir, maxD = 120, skipDyn = null) {
  let best = maxD, hit = false; const seen = new Set();
  const test = b => { if (b.off || b === skipDyn || seen.has(b)) return; seen.add(b); const t = rayBox(o, dir, b, best); if (t >= 0 && t < best) { best = t; hit = true; RAY.box = b; RAY.n.set(0, 0, 0).setComponent(rayBox.ax, rayBox.sg); } };
  // the ground
  if (dir.y < -1e-4) { const tg = (0 - o.y)/dir.y; if (tg > 0 && tg < best) { const x = o.x + dir.x*tg, z = o.z + dir.z*tg; if (groundAt(x, z) > -50 && o.y > -1) { best = tg; hit = true; RAY.box = null; RAY.n.set(0, 1, 0); } } }
  for (const b of DYN) test(b);
  // walk the squares
  let x = o.x, z = o.z, i = Math.floor(x/8), j = Math.floor(z/8); const si = dir.x > 0 ? 1 : -1, sj = dir.z > 0 ? 1 : -1;
  const dX = Math.abs(8/(dir.x || 1e-9)), dZ = Math.abs(8/(dir.z || 1e-9)); let tX = ((si > 0 ? (i + 1)*8 : i*8) - x)/(dir.x || 1e-9), tZ = ((sj > 0 ? (j + 1)*8 : j*8) - z)/(dir.z || 1e-9);
  for (let k = 0; k < 64; k++) {
    for (const b of GRID.get(gkey(i, j)) || NO_BOXES) test(b);
    const tn = Math.min(tX, tZ); if (tn > best) break;
    if (tX < tZ) { tX += dX; i += si; } else { tZ += dZ; j += sj; }
  }
  if (!hit) return null;
  RAY.d = best; RAY.p.copy(o).addScaledVector(dir, best); return RAY;
}

// ----- particles: one cloud of soft glowing points for every spark, ember and puff in the game -----
const FXN = 1600;
const FX = (() => {
  const g = new THREE.BufferGeometry(), P = new Float32Array(FXN*3), C = new Float32Array(FXN*4), S = new Float32Array(FXN);
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 4)); g.setAttribute('size', new THREE.BufferAttribute(S, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float size; attribute vec4 color; varying vec4 vC; void main(){ vC = color; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = size*(600.0/max(0.1, -mv.z)); }`,
    fragmentShader: `varying vec4 vC; void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d, d)*4.0; if (r > 1.0) discard; gl_FragColor = vec4(vC.rgb*vC.a*(1.0 - r)*(1.0 - r), 1.0); }` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  // smoke and dust: the same, but soft and dark, drawn normally
  const g2 = new THREE.BufferGeometry(), P2 = new Float32Array(400*3), C2 = new Float32Array(400*4), S2 = new Float32Array(400);
  g2.setAttribute('position', new THREE.BufferAttribute(P2, 3)); g2.setAttribute('color', new THREE.BufferAttribute(C2, 4)); g2.setAttribute('size', new THREE.BufferAttribute(S2, 1));
  const m2 = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    vertexShader: `attribute float size; attribute vec4 color; varying vec4 vC; void main(){ vC = color; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = size*(600.0/max(0.1, -mv.z)); }`,
    fragmentShader: `varying vec4 vC; void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d, d)*4.0; if (r > 1.0) discard; gl_FragColor = vec4(vC.rgb, vC.a*(1.0 - r)); }` });
  const pts2 = new THREE.Points(g2, m2); pts2.frustumCulled = false; pts2.renderOrder = 4; scene.add(pts2);
  const L = [], L2 = [];
  return { g, P, C, S, L, g2, P2, C2, S2, L2, n: 0, n2: 0 };
})();
// spawn: at, velocity, colour, size, life, [gravity, drag]
function spark(at, v, col, size = 0.08, life = 0.6, grav = 0, drag = 0) { if (FX.L.length >= FXN) FX.L.shift(); FX.L.push({ p: at.clone(), v: v.clone(), c: new THREE.Color(col), s: size, life, t: 0, g: grav, dr: drag }); }
function puff(at, v, col, size = 0.8, life = 2, a = 0.5, grow = 1) { if (FX.L2.length >= 400) FX.L2.shift(); FX.L2.push({ p: at.clone(), v: v.clone(), c: new THREE.Color(col), s: size, life, t: 0, a, grow }); }
const _r3 = () => _fxv.set(Math.random()*2 - 1, Math.random()*2 - 1, Math.random()*2 - 1);
const _fxv = new V3(), _fxw = new V3();
function burst(at, col, n = 20, speed = 4, size = 0.08, life = 0.6, grav = 6) { for (let i = 0; i < n; i++) spark(at, _fxw.copy(_r3()).normalize().multiplyScalar(speed*(0.3 + Math.random()*0.7)), col, size*(0.6 + Math.random()*0.8), life*(0.6 + Math.random()*0.8), grav, 1.5); }
function dustRing(at, r = 3, n = 24, col = '#b8ab98') { for (let i = 0; i < n; i++) { const a = i/n*Math.PI*2; puff(_fxw.set(at.x + Math.cos(a)*0.5, at.y + 0.2, at.z + Math.sin(a)*0.5), _fxv.set(Math.cos(a)*r*2, 0.6, Math.sin(a)*r*2), col, 1.0, 1.6, 0.55, 2.2); } }
function fxTick(dt) {
  const { L, P, C, S } = FX; let n = 0;
  for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.t += dt; if (q.t >= q.life) { L.splice(i, 1); continue; } q.v.y -= q.g*dt; if (q.dr) q.v.multiplyScalar(Math.exp(-q.dr*dt)); q.p.addScaledVector(q.v, dt); }
  for (const q of L) { const k = 1 - q.t/q.life; P[n*3] = q.p.x; P[n*3 + 1] = q.p.y; P[n*3 + 2] = q.p.z; C[n*4] = q.c.r; C[n*4 + 1] = q.c.g; C[n*4 + 2] = q.c.b; C[n*4 + 3] = k; S[n] = q.s; n++; }
  FX.g.setDrawRange(0, n); for (const a of ['position', 'color', 'size']) FX.g.attributes[a].needsUpdate = true;
  const { L2, P2, C2, S2 } = FX; n = 0;
  for (let i = L2.length - 1; i >= 0; i--) { const q = L2[i]; q.t += dt; if (q.t >= q.life) { L2.splice(i, 1); continue; } q.v.multiplyScalar(Math.exp(-1.6*dt)); q.p.addScaledVector(q.v, dt); }
  for (const q of L2) { const k = q.t/q.life; P2[n*3] = q.p.x; P2[n*3 + 1] = q.p.y; P2[n*3 + 2] = q.p.z; C2[n*4] = q.c.r; C2[n*4 + 1] = q.c.g; C2[n*4 + 2] = q.c.b; C2[n*4 + 3] = q.a*Math.min(1, k*6)*(1 - k); S2[n] = q.s*(1 + k*q.grow); n++; }
  FX.g2.setDrawRange(0, n); for (const a of ['position', 'color', 'size']) FX.g2.attributes[a].needsUpdate = true;
}
// ----- lines and beams: a glowing stretched cylinder from a to b -----
const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, 0.5, 0).rotateX(Math.PI/2);
function makeBeam(col, r = 0.02, glow = true) {
  const m = new THREE.Mesh(beamGeo, glow ? new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }) : new THREE.MeshLambertMaterial({ color: col }));
  m.userData.r = r; m.visible = false; m.frustumCulled = false; scene.add(m); return m;
}
function setBeam(m, a, b, r) { const d = a.distanceTo(b); m.position.copy(a); m.lookAt(b); m.scale.set(r ?? m.userData.r, r ?? m.userData.r, Math.max(d, 1e-3)); m.visible = true; }
// a flash that lights everything (a clap, an explosion): briefly raises the scene's light
const FLASH = { t: 0, col: new THREE.Color(), light: new THREE.PointLight(0xffffff, 0, 40, 2) };
scene.add(FLASH.light);
function flashAt(p, col = '#fff2c0', k = 1) { FLASH.t = 0.35*k; FLASH.col.set(col); FLASH.light.position.copy(p); FLASH.light.color.copy(FLASH.col); FLASH.k = k; }
function flashTick(dt) { if (FLASH.t > 0) { FLASH.t -= dt; FLASH.light.intensity = Math.max(0, FLASH.t)*400*(FLASH.k || 1); } else FLASH.light.intensity = 0; }
// a camera shake you feel in your hands, not your eyes (shaking a VR view makes people sick)
function rumble(s = 0.6, ms = 120) { for (const h of hands) pulse(h, s, ms); }
onTick(5, dt => { fxTick(dt); flashTick(dt); });
