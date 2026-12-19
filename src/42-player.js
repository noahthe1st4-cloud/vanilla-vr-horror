// =====================================================================================================================
// ---------- players: the round furry player from the old game, legless, with arms that follow your hands ----------
// The body is "gorilla tag fangame player model" by DioxideJrs on Sketchfab (CC BY 4.0), loaded from player.glb: a round furry
// head with a face, and a body hanging under it. Its own arms are folded away: the game draws arms that reach for your hands.
// A suit is painted straight onto the same shapes (no fur under it), so every hero fits the body exactly. Street clothes go on
// over the fur. In first person you only ever see your own arms and hands (your body would be in your eyes); the mirror at home
// and everyone else see all of you.
// =====================================================================================================================
const PK = 0.24;   // model units -> metres: the head about 0.27 m across, the body hanging 0.6 m under it
let playerTpl = null;
const PLAYERS = new Set();
// ----- fur: thin layers of the same shape, each a little further out with more of it cut away, so what's left looks like strands.
// All the layers are one mesh (one draw). aSh: how far up the strand a point is (0 the skin, 1 the tips, -1 bare skin) -----
const FUR_TEX = (() => {
  const n = 128, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, n, n);
  const R = CITY.rng(4711);
  for (let i = 0; i < 2600; i++) { const v = 40 + Math.floor(R()*215), px = R()*n, py = R()*n; x.fillStyle = `rgb(${v},${v},${v})`; for (const ox of [0, -n, n]) for (const oy of [0, -n, n]) x.fillRect(px + ox, py + oy, 2, 2.6); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
})();
function furPatch(mat, tip = 2.6, calm = 1) {
  mat.customProgramCacheKey = () => 'fur' + tip + '|' + calm;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uFur = { value: FUR_TEX };
    sh.vertexShader = 'attribute float aSh;\nattribute vec2 aFuv;\nvarying float vSh;\nvarying vec2 vFuv;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSh = aSh; vFuv = aFuv;');
    sh.fragmentShader = 'uniform sampler2D uFur;\nvarying float vSh;\nvarying vec2 vFuv;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
float fS = max(vSh, 0.0); if (vSh > 0.01) { float hF = texture2D(uFur, vFuv).r; if (hF < vSh*0.86 + 0.06) discard; }
if (vSh > -0.5) { vec3 hue = emissive*3.33; float dye = smoothstep(0.05, 0.12, max(hue.r, max(hue.g, hue.b))); float pat = 0.95 + ${calm.toFixed(2)}*(0.42*texture2D(uFur, vFuv*0.043).r - 0.21 + 0.16*(texture2D(uFur, vFuv*0.21).r - 0.5)); diffuseColor.rgb = mix(diffuseColor.rgb*mix(0.5, ${tip.toFixed(1)}, fS*fS), hue*mix(0.34, 0.95, fS), dye*0.94)*pat; }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vSh > -0.5) totalEmissiveRadiance *= 0.1 + 0.2*vSh*vSh;');
  };
  return mat;
}
// len(i, x, y, z, nx, ny, nz): how long the fur is at a point (0: none). uv(...): where on the fur picture, in metres. keep(a, b, c): use this triangle?
function furGeo(src, layers, len, uv, keep = null) {
  const g = src.index ? src : src.clone(), P = g.attributes.position, N = g.attributes.normal, n = P.count, K = layers + 1;
  const idx = g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, i) => i);
  const L = new Float32Array(n), U = new Float32Array(n*2);
  for (let i = 0; i < n; i++) { const a = [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)]; L[i] = len(i, ...a); const q = uv(...a); U[i*2] = q[0]/0.11; U[i*2 + 1] = q[1]/0.11; }
  const out = new THREE.BufferGeometry(), sh = new Float32Array(n*K), fu = new Float32Array(n*K*2);
  for (const k in g.attributes) {
    const A = g.attributes[k], s = A.itemSize, arr = new A.array.constructor(n*K*s), raw = A.isInterleavedBufferAttribute;
    for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) { const v = raw ? A.data.array[i*A.data.stride + A.offset + c] : A.array[i*s + c]; for (let l = 0; l < K; l++) arr[(l*n + i)*s + c] = v; }
    out.setAttribute(k, new THREE.BufferAttribute(arr, s, A.normalized));
  }
  const Q = out.attributes.position, ix = []; let skinN = 0;
  for (let l = 0; l < K; l++) {
    for (let i = 0; i < n; i++) { const v = l*n + i, h = l/layers; sh[v] = L[i] > 0 ? h : -1;
      fu[v*2] = U[i*2]; fu[v*2 + 1] = U[i*2 + 1]; if (l && L[i] > 0) Q.setXYZ(v, P.getX(i) + N.getX(i)*L[i]*h, P.getY(i) + N.getY(i)*L[i]*h - L[i]*h*h*0.25, P.getZ(i) + N.getZ(i)*L[i]*h); }
    for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], c = idx[t + 2]; if (keep && !keep(a, b, c)) continue; if (l && !(L[a] > 0 && L[b] > 0 && L[c] > 0)) continue; ix.push(l*n + a, l*n + b, l*n + c); }
    if (!l) skinN = ix.length;
  }
  out.userData.skin = skinN; out.userData.n = n;
  out.setAttribute('aSh', new THREE.BufferAttribute(sh, 1)); out.setAttribute('aFuv', new THREE.BufferAttribute(fu, 2)); out.setIndex(ix);
  return out;
}
const furUV = (x, y, z, nx, ny, nz) => { const a = Math.abs(nx), b = Math.abs(ny), c = Math.abs(nz); return a > b && a > c ? [z, y] : b > c ? [x, z] : [x, y]; };
const FUR_COL = '#232224';
// far away you can't see strands, so only the skin is drawn there; and nothing at all when it's well behind the camera
const furC = new V3(), furD = new V3();
function furFar(m, near = 8, behind = 5) {
  m.onBeforeRender = (r, s, cam, g) => {
    furC.setFromMatrixPosition(cam.matrixWorld); furD.setFromMatrixPosition(m.matrixWorld).sub(furC); const d = furD.length(), e = cam.matrixWorld.elements;
    const back = furD.x*e[8] + furD.y*e[9] + furD.z*e[10];
    g.setDrawRange(0, back > behind ? 0 : d > near ? g.userData.skin : Infinity);
  };
}
// ----- hands: each a single smooth model (a round palm, two thick fingers in a V and a chunky thumb), built once by melting rounded
// shapes together, with bones inside so the fingers curl with grip and trigger. Built in the controller's pose: fingers along its
// pointing ray. side: -1 left, 1 right -----
const WRIST_AT = new V3(0, 0.056, 0.003);
const HAND_F = [0.0163, 0.0163], NF = HAND_F.length, NP = 3 + 2*NF;
const HAND_J = [-1, 1].map(s => [new V3(0.001, -0.034, s*0.0225), new V3(-0.001, -0.083, s*0.0275), new V3(-0.004, -0.127, s*0.0305)]);
const HAND_TH = [new V3(0.000, 0.008, -0.026), new V3(-0.004, 0.001, -0.066), new V3(-0.008, -0.0095, -0.094)];
const HWR_A = new V3(0.001, 0.016, 0.001), HWR_B = new V3(0.001, 0.066, 0.003);
function segD(px, py, pz, A, B, r, r2 = r) {
  const bx = B.x - A.x, by = B.y - A.y, bz = B.z - A.z, ax = px - A.x, ay = py - A.y, az = pz - A.z;
  const t = Math.max(0, Math.min(1, (ax*bx + ay*by + az*bz)/(bx*bx + by*by + bz*bz)));
  const dx = ax - bx*t, dy = ay - by*t, dz = az - bz*t; return Math.sqrt(dx*dx + dy*dy + dz*dz) - r - (r2 - r)*t;
}
function roundD(px, py, pz) { const x = px - 0.001, y = py + 0.01, z = pz - 0.001, a = Math.hypot(x/0.0195, y/0.041, z/0.0465), b = Math.hypot(x/0.00038, y/0.001681, z/0.002162); return b < 1e-6 ? -0.0195 : a*(a - 1)/b; }
function smin(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0)/k; return Math.min(a, b) - h*h*k*0.25; }
function handParts(px, py, pz, out) {
  out[0] = smin(roundD(px, py, pz), segD(px, py, pz, HWR_A, HWR_B, 0.0165, 0.0145), 0.03);
  for (let f = 0; f < NF; f++) { const J = HAND_J[f], r = HAND_F[f]; out[1 + 2*f] = segD(px, py, pz, J[0], J[1], r*1.12, r); out[2 + 2*f] = segD(px, py, pz, J[1], J[2], r, r*0.8); }
  out[NP - 2] = segD(px, py, pz, HAND_TH[0], HAND_TH[1], 0.0178, 0.0165); out[NP - 1] = segD(px, py, pz, HAND_TH[1], HAND_TH[2], 0.0165, 0.0142);
  return out;
}
const hpTmp = new Float32Array(NP);
function handSDF(x, y, z) { const d = handParts(x, y, z, hpTmp); let fing = Infinity; for (let i = 1; i <= 2*NF; i++) fing = Math.min(fing, d[i]); return smin(smin(d[0], Math.min(d[NP - 2], d[NP - 1]), 0.024), fing, 0.017); }
// the surface where f = 0, as triangles (marching tetrahedra over a grid)
function polygonize(f, x0, y0, z0, x1, y1, z1, cell) {
  const nx = Math.ceil((x1 - x0)/cell), ny = Math.ceil((y1 - y0)/cell), nz = Math.ceil((z1 - z0)/cell), sx = nx + 1, sy = ny + 1;
  const V = new Float32Array(sx*sy*(nz + 1));
  for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) V[(k*sy + j)*sx + i] = f(x0 + i*cell, y0 + j*cell, z0 + k*cell);
  const C = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
  const T = [[0, 5, 1, 6], [0, 1, 2, 6], [0, 2, 3, 6], [0, 3, 7, 6], [0, 7, 4, 6], [0, 4, 5, 6]];
  const P = C.map(() => [0, 0, 0]), D = new Float32Array(8), out = [];
  const cut = (a, b) => { const t = D[a]/(D[a] - D[b]); return [P[a][0] + (P[b][0] - P[a][0])*t, P[a][1] + (P[b][1] - P[a][1])*t, P[a][2] + (P[b][2] - P[a][2])*t]; };
  const tri = (A, B, Q, ins, outs) => {
    let dx = 0, dy = 0, dz = 0;
    for (const o of outs) { dx += P[o][0]/outs.length; dy += P[o][1]/outs.length; dz += P[o][2]/outs.length; }
    for (const q of ins) { dx -= P[q][0]/ins.length; dy -= P[q][1]/ins.length; dz -= P[q][2]/ins.length; }
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = Q[0] - A[0], vy = Q[1] - A[1], vz = Q[2] - A[2];
    if ((uy*vz - uz*vy)*dx + (uz*vx - ux*vz)*dy + (ux*vy - uy*vx)*dz < 0) out.push(...A, ...Q, ...B); else out.push(...A, ...B, ...Q);
  };
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    let neg = 0;
    for (let c = 0; c < 8; c++) { const [a, b, e] = C[c]; P[c][0] = x0 + (i + a)*cell; P[c][1] = y0 + (j + b)*cell; P[c][2] = z0 + (k + e)*cell; D[c] = V[((k + e)*sy + j + b)*sx + i + a]; if (D[c] < 0) neg++; }
    if (neg === 0 || neg === 8) continue;
    for (const t of T) {
      const ins = t.filter(c => D[c] < 0); if (ins.length === 0 || ins.length === 4) continue;
      const outs = t.filter(c => D[c] >= 0);
      if (ins.length === 1) tri(cut(ins[0], outs[0]), cut(ins[0], outs[1]), cut(ins[0], outs[2]), ins, outs);
      else if (ins.length === 3) tri(cut(ins[0], outs[0]), cut(ins[1], outs[0]), cut(ins[2], outs[0]), ins, outs);
      else { const a = cut(ins[0], outs[0]), b = cut(ins[0], outs[1]), c = cut(ins[1], outs[1]), d = cut(ins[1], outs[0]); tri(a, b, c, ins, outs); tri(a, c, d, ins, outs); }
    }
  }
  return out;
}
// fine: your own two hands; coarse: everyone else's (cheaper to draw)
const HAND_GEO = {};
function handGeo(side, fine) {
  const key = side + (fine ? 'f' : 'c'); if (HAND_GEO[key]) return HAND_GEO[key];
  const raw = (HAND_GEO.raw ||= polygonize(handSDF, -0.042, -0.156, -0.118, 0.034, 0.09, 0.07, 0.003));
  const q = fine ? 0.0052 : 0.007, map = new Map(), sum = [], idx = [], seen = new Set();
  const vid = (x, y, z) => { const key = Math.floor(x/q) + ',' + Math.floor(y/q) + ',' + Math.floor(z/q); let i = map.get(key); if (i === undefined) { i = map.size; map.set(key, i); sum.push(0, 0, 0, 0); } sum[i*4] += x; sum[i*4 + 1] += y; sum[i*4 + 2] += z; sum[i*4 + 3]++; return i; };
  for (let i = 0; i < raw.length; i += 9) {
    const a = vid(raw[i], raw[i + 1], raw[i + 2]), b = vid(raw[i + 3], raw[i + 4], raw[i + 5]), c = vid(raw[i + 6], raw[i + 7], raw[i + 8]);
    if (a === b || b === c || a === c) continue; const k = [a, b, c].sort((u, v) => u - v).join(','); if (seen.has(k)) continue; seen.add(k);
    idx.push(a, side < 0 ? c : b, side < 0 ? b : c);
  }
  const pos = new Float32Array(map.size*3);
  for (let i = 0; i < map.size; i++) { const k = sum[i*4 + 3]; pos[i*3] = sum[i*4]/k*side; pos[i*3 + 1] = sum[i*4 + 1]/k; pos[i*3 + 2] = sum[i*4 + 2]/k; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.position.count, P = g.attributes.position, d = new Float32Array(NP), si = new Uint16Array(n*4), sw = new Float32Array(n*4);
  for (let v = 0; v < n; v++) {
    handParts(P.getX(v)*side, P.getY(v), P.getZ(v), d);
    let mn = Infinity; for (let i = 0; i < NP; i++) mn = Math.min(mn, d[i]);
    const w = Array.from(d, (x, i) => [Math.exp(-(x - mn)/0.003), i]).sort((a, b) => b[0] - a[0]).slice(0, 4), s = w.reduce((t, a) => t + a[0], 0);
    w.forEach(([ww, i], k) => { si[v*4 + k] = i; sw[v*4 + k] = ww/s; });
  }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  return HAND_GEO[key] = furGeo(g, fine ? 4 : 3, (i, x, y) => 0.0046*(1 - 0.5*clamp((-y - 0.05)/0.06, 0, 1))*clamp((0.078 - y)/0.02, 0.15, 1), (x, y, z, nx, ny, nz) => { const r = furUV(x, y, z, nx, ny, nz); return [r[0]*0.9, r[1]*0.36]; });
}
function makeHand(mat, side, fine) {
  const at = v => new V3(v.x*side, v.y, v.z), root = new THREE.Bone(), bones = [root];
  for (let f = 0; f < NF; f++) { const J = HAND_J[f], a = new THREE.Bone(), b = new THREE.Bone(); a.position.copy(at(J[0])); b.position.copy(at(J[1])).sub(at(J[0])); root.add(a); a.add(b); bones.push(a, b); }
  const t1 = new THREE.Bone(), t2 = new THREE.Bone(); t1.position.copy(at(HAND_TH[0])); t2.position.copy(at(HAND_TH[1])).sub(at(HAND_TH[0])); root.add(t1); t1.add(t2); bones.push(t1, t2);
  const m = new THREE.SkinnedMesh(handGeo(side, fine), mat);
  if (!fine) furFar(m, 5);
  m.add(root); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones)); m.frustumCulled = false;
  Object.assign(m.userData, { bones, side, cg: 0, ct: 0, cth: 0 });
  scene.add(m); return m;
}
function setHandCurl(m, g, t, th = 0) {
  const u = m.userData, B = u.bones, s = u.side; u.cg = g; u.ct = t; u.cth = th;
  B[1].rotation.z = -s*t*1.1; B[2].rotation.z = -s*t*1.3;
  for (let f = 1; f < NF; f++) { B[1 + 2*f].rotation.z = -s*g*1.15; B[2 + 2*f].rotation.z = -s*g*1.35; }
  B[NP - 2].rotation.y = s*th*0.5; B[NP - 1].rotation.y = s*th*0.7;
}
// the hand points exactly where the controller points (its aiming ray)
const HAND_FWD = new Q4().setFromAxisAngle(new V3(1, 0, 0), Math.PI/2);
// the very tip of the pointing finger, where it is right now (bent or straight): what you press buttons and screens with
function fingerTip(G, i, out) { const h = G.hands[i], s = h.userData.side; h.updateMatrixWorld(true); return h.userData.bones[2].localToWorld(out.set(-0.003*s, -0.056, -0.003)); }
const handTip = (m, out) => out.set(-0.004*m.userData.side, -0.140, -0.031).multiply(m.scale).applyQuaternion(m.quaternion).add(m.position);
// ----- arms: two rounded furry halves, shoulder to elbow and elbow to wrist -----
function segGeo(prof, thin = () => 1) {
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 16); g.computeVertexNormals(); const N = g.attributes.normal;
  for (let i = 0; i < N.count; i++) { const l = Math.hypot(N.getX(i), N.getZ(i)) || 1; if (l > 0.02) N.setXYZ(i, N.getX(i)/l, 0, N.getZ(i)/l); }
  return furGeo(g, 5, (i, x, y, z) => Math.hypot(x, z) > 0.012 ? 0.015*thin(y) : 0, (x, y, z) => [Math.atan2(z, x)/(Math.PI*2)*0.33, y*0.4]);
}
const UP_GEO = segGeo([[0.001, -0.14], [0.04, -0.1], [0.058, 0], [0.062, 0.2], [0.056, 0.5], [0.048, 0.8], [0.048, 1.0], [0.034, 1.09], [0.001, 1.12]]);
const FORE_GEO = segGeo([[0.001, -0.12], [0.034, -0.09], [0.047, 0], [0.051, 0.2], [0.047, 0.42], [0.037, 0.68], [0.029, 0.86], [0.025, 0.95], [0.022, 1.0], [0.014, 1.028], [0.001, 1.04]], y => 1 - 0.72*Math.max(0, Math.min(1, (y - 0.35)/0.6)));
const ARM_UP = 0.36, ARM_FORE = 0.36;
function makeArm(mat) { const upper = new THREE.Mesh(UP_GEO, mat), fore = new THREE.Mesh(FORE_GEO, mat); upper.frustumCulled = fore.frustumCulled = false; scene.add(upper, fore); return { upper, fore, thick: 1 }; }
const aD = new V3(), aP = new V3(), aE = new V3();
function placeSeg(mesh, from, to, thick = 1) { aD.copy(to).sub(from); const len = aD.length(); mesh.position.copy(from); if (len > 1e-6) mesh.quaternion.setFromUnitVectors(Y_UP, aD.divideScalar(len)); mesh.scale.set(thick, Math.max(len, 1e-3), thick); }
// shoulder S, wrist H, pole: which way the elbow points
function poseArm(arm, S, H, pole, k = 1) {
  const d = Math.max(1e-4, S.distanceTo(H)); let a = ARM_UP*k, b = ARM_FORE*k;
  if (d > a + b) { const s = d/(a + b); a *= s; b *= s; }
  const cos = clamp((a*a + d*d - b*b)/(2*a*d), -1, 1);
  aD.copy(H).sub(S).divideScalar(d); aP.copy(pole).addScaledVector(aD, -pole.dot(aD)); if (aP.lengthSq() < 1e-8) aP.set(0, -1, 0); aP.normalize();
  aE.copy(S).addScaledVector(aD, a*cos).addScaledVector(aP, a*Math.sqrt(1 - cos*cos));
  placeSeg(arm.upper, S, aE, arm.thick); placeSeg(arm.fore, aE, H, arm.thick);
}
const SHOULDER = [new V3(-0.15, -0.21, 0.05), new V3(0.15, -0.21, 0.05)];   // from the head, facing -Z
const ELBOW = [new V3(-1, -0.6, 0.4), new V3(1, -0.6, 0.4)];                 // elbows out, down and back
// ----- the body, from player.glb -----
// The model comes out of its file with every polygon flat. Join up the points that touch so light rolls over it, then split each polygon
// in four and puff the new points out onto the curve they should have been on. Where the face and chest meet the fur they fall into shadow.
function roundBody(root) {
  const L = []; root.traverse(o => { if (o.isMesh && o.geometry.attributes.skinIndex) L.push(o); }); if (!L.length) return;
  const key = (x, y, z) => Math.round(x*2e3) + ',' + Math.round(y*2e3) + ',' + Math.round(z*2e3), sum = new Map(), owners = new Map(), a = new V3(), b = new V3(), c = new V3(), n = new V3(), e = new V3();
  const D = L.map((o, oi) => {
    const g = o.geometry, at = k => g.attributes[k], P = at('position'), I = g.index ? Array.from(g.index.array) : Array.from({ length: P.count }, (_, i) => i), V = [];
    for (let i = 0; i < P.count; i++) { const w = new Map(); for (let k = 0; k < 4; k++) { const v = at('skinWeight').getComponent(i, k); if (v > 0) { const j = at('skinIndex').getComponent(i, k); w.set(j, (w.get(j) || 0) + v); } } V.push({ p: new V3().fromBufferAttribute(P, i), uv: [at('uv').getX(i), at('uv').getY(i)], w }); V[i].k = key(V[i].p.x, V[i].p.y, V[i].p.z); if (!owners.has(V[i].k)) owners.set(V[i].k, new Set()); owners.get(V[i].k).add(oi); }
    for (let t = 0; t < I.length; t += 3) { a.copy(V[I[t]].p); b.copy(V[I[t + 1]].p); c.copy(V[I[t + 2]].p); n.copy(b).sub(a).cross(e.copy(c).sub(a)); for (let q = 0; q < 3; q++) { const v = V[I[t + q]], r = V[I[t + (q + 1) % 3]].p, s = V[I[t + (q + 2) % 3]].p, ang = a.copy(r).sub(v.p).angleTo(b.copy(s).sub(v.p)) || 0, N = sum.get(v.k) || new V3(); N.addScaledVector(c.copy(n).normalize(), ang); sum.set(v.k, N); } }
    return { o, V, I };
  });
  for (const N of sum.values()) N.normalize();
  for (const { o, V, I } of D) {
    const out = [], ix = [], seen = new Map(), mids = new Map(), fur = o.material.name === 'body';
    for (const v of V) { v.n = sum.get(v.k); v.rim = !fur && owners.get(v.k).size > 1 ? 1 : 0; }
    const id = v => { const k = v.k + '|' + v.uv[0].toFixed(4) + ',' + v.uv[1].toFixed(4); let i = seen.get(k); if (i === undefined) { i = out.length; out.push(v); seen.set(k, i); } return i; };
    const mid = (i, j) => { const k = i < j ? i + '_' + j : j + '_' + i; let r = mids.get(k); if (r !== undefined) return r;
      const A = out[i], B = out[j], p = new V3().addVectors(A.p, B.p).multiplyScalar(0.5), q = p.clone(); q.addScaledVector(A.n, -0.5*e.copy(p).sub(A.p).dot(A.n)).addScaledVector(B.n, -0.5*e.copy(p).sub(B.p).dot(B.n)); p.lerp(q, 0.8);
      const w = new Map(); for (const S of [A.w, B.w]) for (const [bb, v] of S) w.set(bb, (w.get(bb) || 0) + v/2);
      r = out.length; out.push({ p, n: new V3().addVectors(A.n, B.n).normalize(), uv: [(A.uv[0] + B.uv[0])/2, (A.uv[1] + B.uv[1])/2], w, rim: (A.rim + B.rim)/2 }); mids.set(k, r); return r; };
    for (let t = 0; t < I.length; t += 3) { const i = id(V[I[t]]), j = id(V[I[t + 1]]), k = id(V[I[t + 2]]); if (i === j || j === k || i === k) continue; const x = mid(i, j), y = mid(j, k), z = mid(k, i); ix.push(i, x, z, x, j, y, z, y, k, x, y, z); }
    const g = new THREE.BufferGeometry(), N = out.length, P = new Float32Array(N*3), M = new Float32Array(N*3), U = new Float32Array(N*2), SI = new Uint16Array(N*4), SW = new Float32Array(N*4), C = new Float32Array(N*3);
    out.forEach((v, i) => { P.set([v.p.x, v.p.y, v.p.z], i*3); M.set([v.n.x, v.n.y, v.n.z], i*3); U.set(v.uv, i*2); const W = [...v.w].sort((p, q) => q[1] - p[1]).slice(0, 4), T = W.reduce((s, q) => s + q[1], 0) || 1; W.forEach(([bb, w], k) => { SI[i*4 + k] = bb; SW[i*4 + k] = w/T; }); const r = 1 - 0.8*v.rim; C.set([r, r*(1 - 0.06*v.rim), r*(1 - 0.12*v.rim)], i*3); });
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(M, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4)); if (!fur) g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    g.setIndex(ix); o.geometry = g;
  }
}
new GLTFLoader().load('player.glb', gl => {
  gl.scene.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.material.side = THREE.DoubleSide; } });
  try { roundBody(gl.scene); } catch (e) { console.warn('body smoothing', e); }
  playerTpl = gl.scene; for (const G of PLAYERS) buildBody(G);
}, undefined, e => console.warn('Player model failed to load', e));
// the fur on the body, worked out once and shared by everyone (the model's own folded-away arms are left out)
const FUR_BODY = new Map();
function furBody(o) {
  if (FUR_BODY.has(o.geometry)) return FUR_BODY.get(o.geometry);
  const g = o.geometry, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, B = o.skeleton.bones, arm = new Set(); B.forEach((b, i) => { for (let q = b; q; q = q.parent) if (/^Bone004[LR]/.test(q.name)) arm.add(i); });
  const isArm = i => { let w = 0; for (let k = 0; k < 4; k++) if (arm.has(SI.getComponent(i, k))) w += SW.getComponent(i, k); return w > 0.6; };
  const f = furGeo(g, 4, () => 0.075, (x, y, z, nx, ny, nz) => furUV(x, y, z, nx, ny, nz).map(v => v*PK), (a, b, c) => !(isArm(a) && isArm(b) && isArm(c)));
  FUR_BODY.set(g, f); return f;
}
// A suit fits over the same shapes with no fur. aAv: where each point is on a body standing at rest, in metres from the head
// (that's what the suit is painted by). Worked out once per shape while a body still stands at rest.
const SUIT_G = new Map();
function suitGeo(g, rest = null) {
  let s = SUIT_G.get(g); if (s) return s;
  const P = g.attributes.position, n = g.userData.n || P.count, a = new Float32Array(P.count*3), v = new V3();
  for (let i = 0; i < n; i++) { if (rest) rest(i, v); else v.fromBufferAttribute(P, i); a[i*3] = v.x; a[i*3 + 1] = v.y; a[i*3 + 2] = v.z; }
  s = new THREE.BufferGeometry(); for (const k in g.attributes) if (k !== 'aSh' && k !== 'aFuv' && k !== 'color') s.setAttribute(k, g.attributes[k]);
  s.setAttribute('aAv', new THREE.BufferAttribute(a, 3)); if (g.index) s.setIndex(g.userData.skin ? Array.from(g.index.array.slice(0, g.userData.skin)) : g.index);
  s.boundingSphere = new THREE.Sphere(new V3(), 10); SUIT_G.set(g, s); return s;
}
// ----- painting a suit: one shader for every hero, the hero and their suit's colours are uniforms -----
// part: 0 the body (and its chest patch), 1 the face, 2 upper arm, 3 forearm, 4 hand. Style: which hero (see SUIT_STYLE); 20: street clothes
const SUIT_STYLE = { ms: 1, tj: 2, hn: 3, bp: 4, cs: 5, rx: 6, sw: 7, cx: 8, fb: 9, sl: 10, v1: 11, v2: 12 };   // (v1, v2: the villains)
const SUIT_GLSL = `
float sSeg(vec2 q, vec2 a, vec2 b, float w0, float w1) { vec2 d = b - a; float h = clamp(dot(q - a, d)/dot(d, d), 0.0, 1.0); return length(q - a - d*h) - mix(w0, w1, h); }
float sBolt(vec2 q) { return min(sSeg(q, vec2(-0.026, 0.076), vec2(0.008, 0.002), 0.004, 0.015), sSeg(q, vec2(-0.009, 0.010), vec2(0.026, -0.078), 0.015, 0.0)); }
float sStar(vec2 p, float r) { const vec2 k1 = vec2(0.809016994, -0.587785252); const vec2 k2 = vec2(-k1.x, k1.y); p.x = abs(p.x); p -= 2.0*max(dot(k1, p), 0.0)*k1; p -= 2.0*max(dot(k2, p), 0.0)*k2; p.x = abs(p.x); p.y -= r; vec2 ba = 0.42*vec2(-k1.y, k1.x) - vec2(0.0, 1.0); float h = clamp(dot(p, ba)/dot(ba, ba), 0.0, r); return length(p - ba*h)*sign(p.y*ba.x - p.x*ba.y); }
float sDiamond(vec2 q, vec2 r) { q = abs(q); return (q.x/r.x + q.y/r.y - 1.0)*min(r.x, r.y)*0.7; }
float sShield(vec2 q) { float top = q.y - 0.045; float sides = abs(q.x)*1.15 - 0.055 + max(0.0, -q.y)*0.55; return max(top, max(sides, -q.y - 0.07)); }
`;
// p: where on the body (metres from the head, facing -z). Sets c (colour), lit (how much it glows), a (0: not painted here)
const SUIT_PAINT = {
  body: `
  bool head = p.y > -0.125, front = p.z < 0.0; vec2 q = p.xy - vec2(0.0, -0.285); float ang = atan(p.x, p.z);
  if (s == 20) {   // street clothes: a top over the fur (the head and below the hem show the fur)
    if (head || p.y < -0.56) a = 0.0; c = c1; float tp = uTop;
    if (p.y > -0.155 && front && abs(p.x) < 0.07 + (tp > 5.5 ? 0.0 : 0.0)) c = c1*0.7;                                                 // collar
    if (tp < 0.5 && front && abs(q.x) < 0.07 && q.y < -0.09 && q.y > -0.17) c = c1*0.8;                                                  // HOODIE: the pocket
    if (tp < 0.5 && !front && p.y > -0.2) c = c1*0.85;                                                                                  //   and the hood at the back
    if (tp > 1.5 && tp < 3.5 && front && abs(p.x) < 0.018) c = tp < 2.5 ? c2 : c3;                                                      // JACKET / DENIM: open down the front
    if (tp > 2.5 && tp < 3.5 && (abs(abs(p.x) - 0.07) < 0.004 || abs(p.y + 0.24) < 0.004)) c = c1*0.6;                                  //   denim seams
    if (tp > 3.5 && tp < 4.5 && front && abs(p.x) < 0.065 - (p.y + 0.14)*0.25 && p.y > -0.36) { c = abs(p.x) < 0.012 ? c3 : c2; }       // BLAZER: lapels over a shirt
    if (tp > 4.5 && tp < 5.5 && front && abs(p.x) < 0.01) c = c3;                                                                       // TRACK TOP: a zip
    if (tp > 5.5 && tp < 6.5 && p.y < -0.5) c = c1*(0.75 + 0.25*step(0.5, fract(ang*14.0)));                                            // SWEATER: a ribbed hem
    if (tp > 6.5 && front && p.y > -0.2 && abs(p.x) < 0.09) a = 0.0;                                                                    // TANK: a scoop neck
    return;
  }
  c = c1;
  if (s == 1) {   // MILLISECOND: teal, white speed slashes running down the sides, two coral chevrons pointing up on the chest; a white crown
    if (head) { if (p.y > 0.06) c = c2; } else {
      if (fract((p.y + abs(p.x)*0.8)*7.0) < 0.16 && abs(p.x) > 0.06) c = c2;
      if (p.y < -0.48) c = c1*0.55; if (abs(p.y + 0.48) < 0.008) { c = c3; lit = 0.3; }
      if (front) { float ch = 1.0; for (int i = 0; i < 2; i++) { vec2 w = vec2(abs(q.x), q.y + 0.012 - float(i)*0.034); ch = min(ch, sSeg(w, vec2(0.0, 0.022), vec2(0.036, -0.01), 0.007, 0.007)); } if (ch < 0.0) { c = c3; lit = 0.35; } }
    }
  } else if (s == 2) {   // SKYTHREAD: violet with charcoal sides, a lime honeycomb over the shoulders, three linked lime rings on the chest
    if (!head) {
      if (abs(p.x) > 0.09 || p.y < -0.47) c = c2;
      if (p.y > -0.22) { vec2 h = vec2(p.x + p.z*0.6, p.y)*34.0; vec2 r = vec2(1.0, 1.732); vec2 a1 = mod(h, r) - r*0.5, b1 = mod(h - r*0.5, r) - r*0.5; vec2 g = dot(a1, a1) < dot(b1, b1) ? a1 : b1; vec2 ag = abs(g); float e = 0.5 - max(dot(ag, vec2(0.5, 0.866)), ag.x); if (e < 0.07) c = mix(c, c3, 0.75); }
      if (front) { float k = 1.0; for (int i = 0; i < 3; i++) { float an = float(i)*2.0944; k = min(k, abs(length(q - vec2(sin(an), cos(an))*0.017) - 0.02) - 0.0028); } if (k < 0.0) { c = c3; lit = 0.4; } }
    }
  } else if (s == 3) {   // HIGHNOON: ivory with copper piping, a copper sunrise (half a sun on a horizon) on the chest; dark hair
    if (head) c = c3; else {
      if (p.y < -0.46) c = c2; if (abs(p.y + 0.46) < 0.01) c = c2*0.6;
      if (abs(abs(p.x) - 0.1) < 0.007 && p.y > -0.46) c = c2;
      if (front) { vec2 v = q - vec2(0.0, -0.015); float r = length(v); bool up = v.y > 0.0;
        if (up && r < 0.026) { c = c2; lit = 0.25; }
        float ray = abs(fract(atan(v.x, v.y)*5.0/3.1416 + 0.5) - 0.5); if (up && r > 0.032 && r < 0.052 && ray < 0.13) { c = c2; lit = 0.2; }
        if (abs(v.y + 0.002) < 0.004 && abs(v.x) < 0.058) c = c2*0.7; }
    }
  } else if (s == 4) {   // LUMEN: navy, darker sides, a glowing prism on the chest: one white ray goes in, three coloured rays fan out
    if (head) c = c3; else {
      if (abs(p.x) > 0.1 || p.y < -0.48) c = c2;
      if (front) { float t = max(abs(q.x)*0.866 + q.y*0.5, -q.y) - 0.014;
        if (abs(t) < 0.003) { c = c4; lit = 0.9; }
        if (sSeg(q, vec2(-0.075, 0.03), vec2(-0.008, 0.006), 0.002, 0.002) < 0.0) { c = vec3(0.95); lit = 0.5; }
        for (int i = 0; i < 3; i++) if (sSeg(q, vec2(0.01, 0.008), vec2(0.075, 0.035 - float(i)*0.03), 0.0015, 0.003) < 0.0) { c = c4; lit = 0.7; } }
    }
  } else if (s == 5) {   // BRUTEFORCE: no suit. Basalt-dark skin split by glowing magma cracks, a dark wrap at the waist
    float cr = abs(fract((p.x*1.3 + p.y)*9.0 + sin(p.y*40.0 + p.x*25.0)*0.25) - 0.5), cr2 = abs(fract((p.y - p.x*1.1)*7.0 + sin(p.x*33.0 + p.z*20.0)*0.3) - 0.5);
    if (min(cr, cr2) < 0.03) { c = c4; lit = 0.8; }
    if (head && p.y > 0.06 && p.z > -0.08) { c = c3; lit = 0.0; }
    if (!head && p.y < -0.46) { c = c2; lit = 0.0; if (abs(fract(ang*2.0) - 0.5) < 0.05) c = c2*1.8; }
  } else if (s == 6) {   // REACTOR: navy armour plates with silver shoulders, hexagonal seams, a glowing triangle core pointing down
    c = c1; if (!head) { if (abs(p.x) > 0.105 && p.y > -0.4) c = c2*0.85; if (front && p.y < -0.33 && abs(p.x) < 0.08) c = c3; }
    if (head && front && p.z < -0.11 && p.y < 0.07) c = c2;
    float hx = abs(fract(ang*2.7 + floor(p.y*14.0)*0.5) - 0.5), hy = abs(fract(p.y*14.0) - 0.5); if (min(hx*1.2, hy) < 0.035) c *= 0.6;
    if (front && !head) { float t = max(abs(q.x)*0.866 - q.y*0.5, q.y) - 0.016; if (t < 0.0) { c = c4; lit = 1.3; } else if (t < 0.006) c = vec3(0.4); }
  } else if (s == 7) {   // STORMWARDEN: slate armour, a yellow zigzag band across the chest, the eye of a storm (a yellow spiral) over the heart
    if (head) { c = p.y > 0.03 ? c1*1.25 : vec3(0.92, 0.78, 0.6); } else {
      float zz = abs(fract((p.x + p.z)*10.0) - 0.5)*0.04; if (abs(p.y + 0.42 + zz) < 0.008) { c = c2; lit = 0.25; }
      if (front) { vec2 v = q - vec2(-0.04, 0.025); float r = length(v), th = atan(v.x, v.y); if (r < 0.034 && fract(r*110.0 - th/6.2832) < 0.32) { c = c2; lit = 0.35; } }
      if (p.y < -0.48) c = c1*0.6;
    }
  } else if (s == 8) {   // CINDERSKULL: a charcoal coat, ember seams down the sides, a glowing flame outline on the chest; an ember-cracked hood
    if (head) { c = c2*0.5; if (abs(fract((p.x + p.y*0.7)*14.0) - 0.5) < 0.03) { c = c4; lit = 0.6; } } else {
      c = c1; if (front && abs(p.x) < 0.006) c = c3*0.5;
      if (abs(abs(p.x) - 0.11) < 0.004) { c = c4; lit = 0.6; }
      if (p.y < -0.48) c = c2;
      if (front) { vec2 v = q - vec2(-0.05, 0.015); float d = v.y < 0.0 ? length(v) - 0.018 : abs(v.x + sin(v.y*90.0)*0.003) - 0.018*(1.0 - v.y/0.05); if (v.y > 0.05) d = 1.0; if (abs(d) < 0.003) { c = c4; lit = 0.9; } else if (d < -0.009) { c = c4*0.7; lit = 0.5; } }
    }
  } else if (s == 9) {   // FERALBLADE: forest green, bone-white trunks, three bone-white claw slashes torn across the chest
    if (!head) {
      if (abs(p.x) > 0.1) c = c1*0.7;
      if (p.y < -0.46) c = c2*0.8; if (abs(p.y + 0.46) < 0.01) c = c3;
      if (front) for (int i = 0; i < 3; i++) { float o = float(i - 1)*0.028; float d = sSeg(q, vec2(-0.05 + o, 0.05), vec2(0.03 + o, -0.06), 0.002, 0.007); if (d < 0.0) c = c2; else if (d < 0.003) c = c3; }
    }
  } else if (s == 10) {   // SIGHTLINE: white, a charcoal sash from shoulder to hip, a rose target reticle on the chest
    if (!head) {
      if (front && abs(p.x*0.8 + p.y + 0.3) < 0.035) c = c2; if (abs(p.y + 0.47) < 0.014) c = c2; if (p.y < -0.48) c = c2*1.5;
      if (front) { vec2 v = q - vec2(0.05, 0.03); float r = length(v); bool gap = abs(v.x) < 0.004 || abs(v.y) < 0.004; if ((abs(r - 0.022) < 0.0035 && !gap) || r < 0.005) { c = c3; lit = 0.5; } if ((abs(v.x) < 0.002 || abs(v.y) < 0.002) && r > 0.011 && r < 0.032) c = c3; }
    }
  } else if (s == 11) {   // VILLAIN ARMOUR: heavy dark plates, glowing chevrons pointing down the chest, spiked trim
    if (!head) { if (abs(p.x) > 0.1) c = c2; float ch = abs(abs(p.x)*0.9 - (q.y + 0.04) - fract(q.y*9.0)*0.0); if (front) { for (int i = 0; i < 3; i++) { float d = abs(abs(q.x)*0.8 + q.y - 0.05 + float(i)*0.035); if (d < 0.006 && abs(q.x) < 0.07) { c = c4; lit = 0.9; } } }
      if (p.y < -0.46) c = c3*0.6; if (abs(p.y + 0.46) < 0.01) c = c3; }
    else { c = c2; if (p.y > 0.05 && abs(fract(atan(p.x, p.z)*1.6) - 0.5) < 0.12) c = c3; }
  } else if (s == 12) {   // VILLAIN COAT: a long dark hooded coat, a glowing eye-sigil on the chest, glowing hems
    if (head) c = c2; else {
      if (front && abs(p.x) < 0.035 + max(0.0, -p.y - 0.3)*0.3) c = c3;
      if (front) { vec2 v = q - vec2(0.0, 0.02); float e = length(vec2(v.x*0.6, v.y*1.4)); if (abs(e - 0.02) < 0.003) { c = c4; lit = 1.0; } if (length(v) < 0.007) { c = c4; lit = 1.2; } }
      if (abs(p.y + 0.52) < 0.006) { c = c4; lit = 0.7; }
    }
  }`,
  face: `
  vec3 sk = c; float ey = p.y - 0.015, ex = abs(p.x) - 0.045; c = sk;
  if (s == 1) { if (p.y > -0.01) c = c1; if (abs(ey) < 0.012 && abs(p.x) < 0.095) c = c2; }                                    // a teal cowl, a white goggle band
  else if (s == 2) { c = c1; float sx = sign(p.x); if (abs(ex) < 0.024 && abs(ey - ex*0.35) < 0.008) { c = c3; lit = 0.6; } }     // a full mask, narrow slanted lime lenses
  else if (s == 4) { if (abs(ey) < 0.022 - abs(p.x)*0.08 && abs(p.x) < 0.1) c = c2; if (length(vec2(ex, ey)) < 0.012) { c = c4; lit = 1.0; } }   // an angular mask, glowing eyes
  else if (s == 5) { c = sk*0.3 + c1*0.6; if (length(vec2(ex, ey)) < 0.008) { c = c4; lit = 1.0; } }                              // basalt skin, ember eyes
  else if (s == 6) { c = c1; if (abs(ey) < 0.008 && abs(p.x) < 0.07) { c = c4; lit = 1.2; } if (p.y < -0.05 && abs(p.x) < 0.03 && fract(p.x*80.0) < 0.3) c = c1*0.4; }   // a faceplate with one wide visor
  else if (s == 8) { c = vec3(0.06); if (abs(fract((p.x*1.4 - p.y)*18.0) - 0.5) < 0.04) { c = c4*0.8; lit = 0.6; } if (length(vec2(ex, ey)) < 0.012) { c = c4; lit = 1.5; } }   // an obsidian mask, ember cracks
  else if (s == 9) { if (p.y > -0.02 && p.y < 0.075) { c = c1; float e = length(vec2(ex*0.9, ey*1.8)); if (e < 0.018) c = c2; } }   // a green band mask
  else if (s == 10) { if (p.y > 0.04) c = c1; }                                                                                  // a cowl (the goggles sit over the eyes)
  else if (s == 11) { c = c2; if (abs(ey) < 0.007 && abs(ex) < 0.022) { c = c4; lit = 1.3; } if (p.y < -0.04 && abs(p.x) < 0.04 && fract(p.x*70.0) < 0.35) c = c3*0.7; }   // a villain's helm: glowing eye slits, a grille
  else if (s == 12) { c = c2*0.5; if (length(vec2(ex, ey)) < 0.009) { c = c4; lit = 1.4; } }                                     // a face lost in the hood, eyes glowing
  else if (s == 20) { a = 0.0; }`,
  up: `
  c = c1;
  if (s == 20) { if (uTop > 6.5) a = 0.0; if (uTop > 4.5 && uTop < 5.5 && abs(fract(atan(p.x, p.z)/6.2832 + 0.25) - 0.5) < 0.05) c = c3; if (uTop > 0.5 && uTop < 1.5 && p.y > 0.4) a = 0.0; return; }
  if (s == 1) { if (fract(p.y*3.0 + atan(p.x, p.z)*0.3) < 0.15) c = c2; }
  else if (s == 2) { if (p.z > 0.02) c = c2; }
  else if (s == 3) { if (p.y < 0.12) c = c2; }
  else if (s == 4) c = c2;
  else if (s == 5) { float cr = abs(fract((p.x*1.3 + p.y)*9.0 + sin(p.y*40.0)*0.25) - 0.5); if (cr < 0.03) { c = c4; lit = 0.8; } }
  else if (s == 6) { c = p.y < 0.4 ? c2 : c1; if (abs(fract(p.y*5.0) - 0.5) < 0.04) c *= 0.55; }
  else if (s == 7) { if (abs(p.y - 0.5) < 0.03) { c = c2; lit = 0.2; } }
  else if (s == 9) c = c1*0.85;
  else if (s == 10) { if (p.y < 0.15) c = c2; }`,
  fore: `
  c = c1;
  if (s == 20) { if (uTop > 6.5 || uTop > 0.5 && uTop < 1.5) a = 0.0; if (p.y > 0.86) c = c1*0.7; return; }
  if (s == 1) { if (p.y > 0.65) c = c2; if (abs(p.y - 0.65) < 0.02) { c = c3; lit = 0.35; } }
  else if (s == 2) { if (p.z > 0.02) c = c2; if (abs(p.y - 0.85) < 0.015) { c = c3; lit = 0.3; } }
  else if (s == 3) { if (p.y > 0.8) c = c2; }
  else if (s == 4) { c = p.y > 0.6 ? c2 : c1; if (abs(p.y - 0.6) < 0.018) { c = c4; lit = 0.9; } }
  else if (s == 5) { float cr = abs(fract((p.x*1.3 + p.y)*9.0 + sin(p.y*40.0)*0.25) - 0.5); if (cr < 0.03) { c = c4; lit = 0.8; } }
  else if (s == 6) { c = c1; if (p.y > 0.6) c = c2; if (abs(fract(p.y*5.0) - 0.5) < 0.04) c *= 0.55; }
  else if (s == 7) { c = c1*0.8; if (abs(p.y - 0.6) < 0.03) c = c2; }
  else if (s == 8) { c = c1; if (abs(p.y - 0.82) < 0.02) { c = c4; lit = 0.6; } }
  else if (s == 9) { c = c1; if (p.y > 0.7) c = c2*0.8; }
  else if (s == 10) { if (p.y > 0.6) c = c2; }`,
  hand: `
  c = c1;
  if (s == 20) { a = 0.0; return; }
  if (s == 1 || s == 2 || s == 4 || s == 10) c = c2;
  else if (s == 3) c = c1;
  else if (s == 5) c = c1*0.9;
  else if (s == 6) { c = c2; if (length(vec2(p.x*float(1), p.z) - vec2(0.0, 0.0)) < 0.018 && p.y < -0.0 && p.y > -0.05 && abs(p.x) > 0.01) { c = c4; lit = 1.0; } }
  else if (s == 7) c = c1*0.5;
  else if (s == 8) c = vec3(0.08);
  else if (s == 9) c = c1*0.7;`,
};
function suitMat(part, U) {
  const name = ['body', 'face', 'up', 'fore', 'hand'][part];
  const m = new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide });
  m.customProgramCacheKey = () => 'suit' + part;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute vec3 aAv;\nvarying vec3 vAv;\nuniform float uInfl;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAv = aAv; transformed += normalize(objectNormal)*uInfl;');
    sh.fragmentShader = 'uniform sampler2D uFur;\nuniform float uS, uTop, uT;\nuniform vec3 uC1, uC2, uC3, uC4;\nvarying vec3 vAv;\nvec3 suitLit;\n' + SUIT_GLSL + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 p = vAv; int s = int(uS + 0.5); float lit = 0.0, a = 1.0; vec3 c1 = uC1, c2 = uC2, c3 = uC3, c4 = uC4, c = diffuseColor.rgb;
  for (int once = 0; once < 1; once++) { ${SUIT_PAINT[name].replace(/return;/g, 'break;')} }
  if (a < 0.5) discard;
  float gr = texture2D(uFur, vec2(p.x + p.z, p.y)*7.0).r; c *= 0.86 + 0.28*gr; diffuseColor.rgb = c; suitLit = c*lit; }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += suitLit + diffuseColor.rgb*0.1;');
  };
  return m;
}
function suitUniforms() { return { uFur: { value: FUR_TEX }, uS: { value: 1 }, uTop: { value: 0 }, uT: { value: 0 }, uInfl: { value: 0 }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uC3: { value: new THREE.Color() }, uC4: { value: new THREE.Color() } }; }
// ----- accessories: small things worn on the head, the body or the hands (built once, shared) -----
const ACC = (() => {
  const fin0 = (() => { const s = new THREE.Shape(); [[0, -0.02], [0.062, 0.0], [0.056, 0.016], [0.15, 0.062], [0.04, 0.034], [0.046, 0.02], [0, 0.016]].forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1 }).translate(0, 0, -0.003); })();
  const wing = (() => { const s = new THREE.Shape(); [[0, 0], [0.05, 0.02], [0.11, 0.09], [0.07, 0.07], [0.09, 0.11], [0.04, 0.07], [0.05, 0.1], [0.0, 0.05]].forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false }).translate(0, 0, -0.003); })();
  const ear = (() => { const s = new THREE.Shape(); [[0, 0], [0.04, 0.0], [0.11, 0.12], [0.02, 0.05]].forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }).translate(0, 0, -0.006); })();
  // FERALBLADE's claws: three long blades that come straight out from between the knuckles (the hand's knuckles are at y -0.034, fingers run down -y)
  const blade = new THREE.BoxGeometry(0.009, 0.3, 0.02, 1, 4, 1).translate(0, -0.15, 0); { const P = blade.attributes.position; for (let i = 0; i < P.count; i++) { const t = clamp(-P.getY(i)/0.3, 0, 1); P.setZ(i, P.getZ(i)*(1 - t*0.85)); P.setX(i, P.getX(i)*(1 - t*0.5)); } }
  const socket = new THREE.CylinderGeometry(0.009, 0.011, 0.016, 8).translate(0, -0.008, 0);
  const claws = mergeGeometries([-0.026, 0, 0.026].flatMap(z => [blade.clone().translate(0, -0.03, z).toNonIndexed(), socket.clone().translate(0, -0.022, z).toNonIndexed()]));
  return { claws,
    goggles: mergeGeometries([-1, 1].map(s => new THREE.CylinderGeometry(0.027, 0.03, 0.02, 16).rotateX(Math.PI/2).translate(s*0.047, 0, 0).toNonIndexed())),
    crest: new THREE.BoxGeometry(0.02, 0.035, 0.24).toNonIndexed(), gem: new THREE.OctahedronGeometry(0.014).scale(1, 1.6, 1),
    cap: mergeGeometries([new THREE.SphereGeometry(0.15, 14, 8, 0, Math.PI*2, 0, Math.PI*0.42).toNonIndexed(), new THREE.CylinderGeometry(0.15, 0.15, 0.008, 16, 1, false, Math.PI*0.75, Math.PI*0.5).translate(0, 0.02, 0).scale(1, 1, 1.35).toNonIndexed()]),
    beanie: new THREE.SphereGeometry(0.152, 14, 8, 0, Math.PI*2, 0, Math.PI*0.5).scale(1, 1.08, 1),
    phones: mergeGeometries([new THREE.TorusGeometry(0.155, 0.012, 6, 20, Math.PI).toNonIndexed(), ...[-1, 1].map(s => new THREE.CylinderGeometry(0.04, 0.04, 0.03, 12).rotateZ(Math.PI/2).translate(s*0.15, 0, 0).toNonIndexed())]),
    bucket: mergeGeometries([new THREE.CylinderGeometry(0.12, 0.15, 0.09, 16).toNonIndexed(), new THREE.CylinderGeometry(0.21, 0.21, 0.006, 18).translate(0, -0.045, 0).toNonIndexed()]),
    glasses: mergeGeometries([...[-1, 1].map(s => new THREE.TorusGeometry(0.03, 0.005, 5, 14).translate(s*0.046, 0, 0).toNonIndexed()), new THREE.BoxGeometry(0.03, 0.005, 0.005).toNonIndexed()]),
    shades: mergeGeometries([...[-1, 1].map(s => new THREE.CircleGeometry(0.032, 14).translate(s*0.046, 0, 0).toNonIndexed()), new THREE.BoxGeometry(0.03, 0.006, 0.005).toNonIndexed()]),
  };
})();
const CLAW_MAT = new THREE.MeshLambertMaterial({ color: '#d8dde4', emissive: '#30343a' });
// ----- making one -----
function makePlayer(opts = {}) {
  const U = suitUniforms(), fine = !!opts.self;
  const fur = furPatch(new THREE.MeshLambertMaterial({ color: FUR_COL, emissive: '#6a6a70', emissiveIntensity: 0.3 }), 2.4);
  const M = { fur, suit: [0, 1, 2, 3, 4].map(k => suitMat(k, U)), top: suitMat(0, { ...U, uInfl: { value: 0.085 } }), accA: new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide }), accB: new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide }), glow: new THREE.MeshBasicMaterial({ color: '#ff3040' }) };
  M.top.customProgramCacheKey = () => 'suit0top';
  const root = new THREE.Group(), headG = new THREE.Group(), accBody = new THREE.Group(); root.add(headG, accBody); scene.add(root);
  const G = { root, headG, accBody, U, M, self: fine, look: null, body: null, k: 1, yaw: 0,
    arms: [makeArm(fur), makeArm(fur)], hands: [makeHand(fur, -1, fine), makeHand(fur, 1, fine)], claws: [], hammer: null, cape: null,
    wp: [], wq: [], wind: null, limbs: true, shown: true, P: null };
  G.wp[BI.chest] = new V3(); G.wq[BI.chest] = new Q4(); G.wq[BI.hips] = new Q4();
  for (const i of [0, 1]) { const c = new THREE.Mesh(ACC.claws, CLAW_MAT); c.position.x = (i ? 1 : -1)*0.012; c.visible = false; G.hands[i].add(c); G.claws.push(c); }
  PLAYERS.add(G); buildBody(G); return G;
}
function disposePlayer(G) {
  PLAYERS.delete(G); scene.remove(G.root); for (const a of G.arms) scene.remove(a.upper, a.fore); for (const h of G.hands) scene.remove(h); if (G.cape) scene.remove(G.cape.mesh);
}
function buildBody(G) {
  if (!playerTpl) return; if (G.body) G.root.remove(G.body);
  const m = SkeletonUtils.clone(playerTpl), meshes = [];
  m.traverse(o => {
    if (o.isMesh) { const std = o.material, kind = std.name; o.userData.kind = kind;
      if (kind === 'body') { o.geometry = furBody(o); o.material = G.M.fur; if (!G.self) furFar(o, 6); }
      else { o.material = new THREE.MeshLambertMaterial({ name: kind, map: std.map, vertexColors: !!o.geometry.attributes.color }); if (kind === 'face') G.M.faceMap = std.map; }
      meshes.push(o); }
    if (o.isBone && /^Bone004[LR]/.test(o.name)) o.scale.setScalar(0.001);   // fold the model's own arms away
  });
  // the model faces +Z with its head centre 0.05 up and 0.1 forward of its origin: turn it to face -Z, head at the origin
  m.scale.setScalar(PK); m.rotation.y = Math.PI; m.position.set(0, -0.05*PK, 0.1*PK);
  G.root.add(m); G.body = m; G.meshes = meshes;
  // the neck bone: everything above it is the head
  const q0 = G.root.quaternion.clone(), p0 = G.root.position.clone(), s0 = G.root.scale.clone(); G.root.position.set(0, 0, 0); G.root.quaternion.identity(); G.root.scale.setScalar(1);
  let hbn = null; m.traverse(o => { if (o.isBone && /^Bone003_\d+$/.test(o.name)) hbn = o; });
  G.root.updateMatrixWorld(true); const gi = G.root.matrixWorld.clone().invert();
  if (hbn) { const Qp = new Q4(); new THREE.Matrix4().multiplyMatrices(gi, hbn.parent.matrixWorld).decompose(new V3(), Qp, new V3()); G.headBone = hbn; G.hb = { L0: hbn.quaternion.clone(), Qp, QpInv: Qp.clone().invert(), N: new V3().setFromMatrixPosition(new THREE.Matrix4().multiplyMatrices(gi, hbn.matrixWorld)) }; }
  // the suit's shapes, painted by where each point is on a body standing at rest
  for (const o of meshes) { if (SUIT_G.has(o.userData.f0g || o.geometry)) continue; o.skeleton.update(); const src = o.geometry; suitGeo(src, (i, v) => { o.getVertexPosition(i, v); G.root.worldToLocal(o.localToWorld(v)); }); }
  // a second skin for street clothes, worn over the fur
  G.topMeshes = meshes.filter(o => o.userData.kind !== 'face').map(o => { const t = new THREE.SkinnedMesh(suitGeo(o.geometry), G.M.top); t.bind(o.skeleton, o.bindMatrix); t.frustumCulled = false; t.visible = false; o.parent.add(t); return t; });
  G.root.position.copy(p0); G.root.quaternion.copy(q0); G.root.scale.copy(s0);
  if (G.look) dressPlayer(G, G.look, true);
}
// swap a mesh between its own shape and material (fur) and a suit's
function dressMesh(o, suitM) {
  const u = o.userData; if (!u.f0) u.f0 = { g: o.geometry, m: o.material, b: o.onBeforeRender };
  if (!suitM) { o.geometry = u.f0.g; o.material = u.f0.m; o.onBeforeRender = u.f0.b; return; }
  o.geometry = suitGeo(u.f0.g); o.material = suitM; o.onBeforeRender = () => {};
}
const SUIT_FACE_MAT = new WeakMap();
// look: { suit: bool, hero, c1, c2, c3, c4, cape, capeIn, fur, top, topC, hat, hatC, glasses }
function dressPlayer(G, L, force) {
  const same = !force && G.look && JSON.stringify(G.look) === JSON.stringify(L); G.look = L; if (same) return;
  const U = G.U, M = G.M, st = L.suit ? (SUIT_STYLE[L.hero] || 1) : 20;
  U.uS.value = st; U.uC1.value.set(L.c1 || '#888'); U.uC2.value.set(L.c2 || '#444'); U.uC3.value.set(L.c3 || '#ddd'); U.uC4.value.set(L.c4 || '#fff'); U.uTop.value = L.top || 0;
  M.fur.emissive.set(L.fur || '#6a6a70');
  // the body
  if (G.meshes) for (const o of G.meshes) {
    const kind = o.userData.kind;
    if (!L.suit) { dressMesh(o, null); continue; }
    if (kind === 'face') { let fm = M.faceSuit; if (!fm) { fm = M.faceSuit = suitMat(1, U); fm.map = M.faceMap; } dressMesh(o, fm); }
    else dressMesh(o, M.suit[0]);
  }
  for (const t of G.topMeshes || []) t.visible = !L.suit && L.top >= 0;
  // arms and hands: the suit, or sleeves over fur
  const anySl = !L.suit && L.top >= 0 && L.top !== 7, longSl = anySl && L.top !== 1;
  for (const a of G.arms) { dressMesh(a.upper, L.suit || anySl ? M.suit[2] : null); dressMesh(a.fore, L.suit || longSl ? M.suit[3] : null); a.thick = L.hero === 'cs' && L.suit ? 1.35 : 1; }
  G.cs = L.hero === 'cs' && !!L.suit; G.k0 = G.cs ? 1.14 : 1; G.gk = G.cs ? G.gk || 0 : 0;
  for (const h of G.hands) dressMesh(h, L.suit ? M.suit[4] : null);
  G.k = G.k0*(1 + (GIANT - 1)*G.gk); G.root.scale.setScalar(G.k);
  // things worn
  for (const g of [G.headG, G.accBody]) while (g.children.length) g.remove(g.children[0]);
  M.accA.color.set(L.c3 || '#ddd'); M.accA.emissive?.set?.('#000'); M.accB.color.set(L.c2 || '#444'); M.glow.color.set(L.c4 || '#ff3040');
  const put = (geo, mat, g, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.setScalar(s); g.add(o); return o; };
  if (L.suit) {
    if (L.hero === 'sl') put(ACC.goggles, M.glow, G.headG, 0, 0.015, -0.162);                                   // twin round goggles
    if (L.hero === 'sw') put(ACC.crest, M.accB, G.headG, 0, 0.13, 0.0);                                        // a low storm-fin crest along the helm
    if (L.hero === 'bp') for (const i of [0, 1]) { const r = put(ACC.gem, M.glow, G.hands[i], (i ? 1 : -1)*0.026, 0.0, 0.0); r.userData.acc = 1; }   // a light crystal on the back of each wrist
  } else {
    if (L.hat) { const o = put(ACC[L.hat], M.accB, G.headG, 0, L.hat === 'phones' ? 0.02 : L.hat === 'bucket' ? 0.1 : 0.04, L.hat === 'phones' ? 0.01 : 0.01); M.accB.color.set(L.hatC || '#333'); }
    if (L.glasses) put(ACC[L.glasses], L.glasses === 'shades' ? M.glow : M.accA, G.headG, 0, 0.015, -0.168);
    if (L.glasses === 'shades') M.glow.color.set('#0a0a0e'); else if (L.glasses) M.accA.color.set('#1a1a1a');
  }
  for (const h of G.hands) for (const c of [...h.children]) if (c.userData.acc && !(L.suit && L.hero === 'bp')) h.remove(c);
  // a cape
  if (L.suit && L.cape) { if (!G.cape) G.cape = makeCape(G); G.cape.mat.color.set(L.cape); G.cape.mat2.color.set(L.capeIn || L.cape); G.cape.mesh.visible = true; G.cape.init = false; } else if (G.cape) G.cape.mesh.visible = false;
}
// ----- posing: from the head (where and which way), the hands, and how fast -----
// P: { head, hq, hand[2], handQ[2] (the controller's own rotation), grip[2], trig[2], vel, fly }
const nkE = new THREE.Euler(), nkQ = new Q4(), nkV = new V3(), lnQ = new Q4(), plS = new V3(), plW = new V3(), plE = new V3(), plQ = new Q4();
function posePlayer(G, P, dt) {
  const R = G.root; R.position.copy(P.head);
  // BRUTEFORCE out in the city in his suit: a giant (growing and shrinking takes a moment)
  if (G.cs || G.gk) { const gt = G.cs ? P.big || 0 : 0; G.gk += (gt - G.gk)*(1 - Math.exp(-4*dt)); if (Math.abs(gt - G.gk) < 0.002) G.gk = gt;
    const kk = (G.k0 || 1)*(1 + (GIANT - 1)*G.gk); if (Math.abs(kk - G.k) > 1e-4) { G.k = kk; R.scale.setScalar(kk); for (const a of G.arms) a.thick = (G.cs ? 1.35 : 1) + 0.25*G.gk; } }
  // P.T: mid-flip, the whole body is turned by this. Everything below works on the body as if it were upright, then it's all turned over at once
  if (P.T) { (G.lastT ||= new Q4()).copy(P.T); G.flipping = true; } else if (G.flipping) { G.flipping = false; nkE.setFromQuaternion(G.lastT, 'YXZ'); G.yaw += nkE.y; }
  nkE.setFromQuaternion(P.T ? nkQ.copy(P.T).invert().multiply(P.hq) : P.hq, 'YXZ'); const yaw = nkE.y, pitch = nkE.x, roll = nkE.z;
  // the body turns to follow the head, a moment behind (never more than 50 degrees off), and leans with it
  let d = Math.atan2(Math.sin(yaw - G.yaw), Math.cos(yaw - G.yaw)); G.yaw += d*(1 - Math.exp(-5*dt));
  let rel = Math.atan2(Math.sin(yaw - G.yaw), Math.cos(yaw - G.yaw)); if (Math.abs(rel) > 0.87) { G.yaw += rel - Math.sign(rel)*0.87; rel = Math.sign(rel)*0.87; }
  const q = 1 - Math.exp(-9*dt), p = clamp(pitch, -1.35, 1.1), r = clamp(roll, -1.2, 1.2), fly = P.fly ? 1 : 0;
  const wantP = fly ? -1.25 : clamp(p < 0 ? p*0.8 : p*0.45, -1.05, 0.4);
  G.leanP = (G.leanP ?? 0) + (wantP - (G.leanP ?? 0))*q; G.leanR = (G.leanR ?? 0) + (clamp(r*0.85, -0.9, 0.9) - (G.leanR ?? 0))*q;
  R.rotation.order = 'YXZ'; R.rotation.set(G.leanP, G.yaw, G.leanR);
  nkE.set(p, G.yaw + rel, r, 'YXZ'); const hrel = nkQ.copy(R.quaternion).invert().multiply(lnQ.setFromEuler(nkE));
  if (G.headBone && G.hb) G.headBone.quaternion.copy(G.hb.QpInv).multiply(hrel).multiply(G.hb.Qp).multiply(G.hb.L0);
  { const N = G.hb?.N || nkV.set(0, 0, 0); G.headG.quaternion.copy(hrel); G.headG.position.copy(N).sub(plW.copy(N).applyQuaternion(hrel)); }
  if (P.T) R.quaternion.premultiply(P.T);
  R.updateMatrixWorld(true);
  // the hands, and the arms reaching for them from the shoulders
  for (const i of [0, 1]) {
    const h = G.hands[i]; h.position.copy(P.hand[i]); h.quaternion.copy(P.handQ[i]).multiply(HAND_FWD); h.scale.setScalar(G.k);
    const u = h.userData, k = Math.min(1, dt*20), g = P.grip?.[i] || 0, t = P.trig?.[i] || 0; setHandCurl(h, u.cg + (g - u.cg)*k, u.ct + (t - u.ct)*k, 0);
    h.updateMatrixWorld(); h.localToWorld(plW.copy(WRIST_AT));
    plS.copy(SHOULDER[i]).multiplyScalar(G.k).applyQuaternion(R.quaternion).add(P.head); plE.copy(ELBOW[i]).applyQuaternion(R.quaternion);
    poseArm(G.arms[i], plS, plW, plE, G.k);
  }
  // where the cape hangs from
  G.wq[BI.chest].copy(R.quaternion); G.wq[BI.hips].copy(R.quaternion); G.wp[BI.chest].set(0, -0.33*G.k, 0.0).applyQuaternion(R.quaternion).add(P.head);
  if (G.cape && G.cape.mesh.visible) capeTick(G, dt);
  // the claws come out with the grip (FERALBLADE)
  const clawsOn = !!(G.look?.suit && G.look.hero === 'fb' && P.claws); for (const i of [0, 1]) G.claws[i].visible = clawsOn && (P.grip?.[i] || 0) > 0.5 && (P.trig?.[i] || 0) > 0.5;
}
// what can be seen: the body (head, body, cape, things worn) and the limbs (arms and hands)
function showPlayer(G, body, limbs) {
  G.root.visible = body; if (G.cape) G.cape.mesh.visible = body && !!G.look?.suit && !!G.look?.cape;
  for (const a of G.arms) { a.upper.visible = a.fore.visible = limbs; } for (const h of G.hands) h.visible = limbs;
}
