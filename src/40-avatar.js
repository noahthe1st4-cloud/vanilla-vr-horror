// =====================================================================================================================
// ---------- people: one skinned mesh per person, posed from their head and hands ----------
// Every part of the body is a region. What colour each region is (and whether it's a suit, a mask, a glove or bare skin) is decided
// here from the outfit, so changing clothes is changing a handful of numbers. Optional parts (hair styles, cowl, helmet, boots) each
// have a bone of their own and are hidden by shrinking that bone to nothing.
// =====================================================================================================================
const R = { skin: 0, torso: 1, upper: 2, fore: 3, hand: 4, hips: 5, thigh: 6, shin: 7, foot: 8, hair: 9, gear: 10, eyes: 11, face: 12, belt: 13, cuff: 14, lens: 15 };
const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'shL', 'upL', 'foL', 'haL', 'fiL', 'thL', 'shR', 'upR', 'foR', 'haR', 'fiR', 'thR', 'leL', 'shiL', 'ftL', 'leR', 'shiR', 'ftR',
  'hairS', 'hairL', 'hairB', 'cowl', 'helm', 'visor', 'hood', 'bootL', 'bootR', 'gauL', 'gauR', 'padL', 'padR', 'belt', 'goggle', 'cap'];
const BI = Object.fromEntries(BONES.map((n, i) => [n, i]));
// bind pose: standing, arms hanging, facing -z. [parent, x, y, z] relative to the parent
const BIND = {
  hips: [null, 0, 1.0, 0], spine: ['hips', 0, 0.12, 0], chest: ['spine', 0, 0.2, 0], neck: ['chest', 0, 0.2, 0], head: ['neck', 0, 0.1, 0],
  shL: ['chest', -0.19, 0.12, 0], upL: ['shL', -0.03, 0, 0], foL: ['upL', 0, -0.29, 0], haL: ['foL', 0, -0.26, 0], fiL: ['haL', 0, -0.09, 0], thL: ['haL', 0, -0.03, -0.035],
  shR: ['chest', 0.19, 0.12, 0], upR: ['shR', 0.03, 0, 0], foR: ['upR', 0, -0.29, 0], haR: ['foR', 0, -0.26, 0], fiR: ['haR', 0, -0.09, 0], thR: ['haR', 0, -0.03, -0.035],
  leL: ['hips', -0.1, -0.06, 0], shiL: ['leL', 0, -0.44, 0], ftL: ['shiL', 0, -0.44, 0], leR: ['hips', 0.1, -0.06, 0], shiR: ['leR', 0, -0.44, 0], ftR: ['shiR', 0, -0.44, 0],
  hairS: ['head', 0, 0, 0], hairL: ['head', 0, 0, 0], hairB: ['head', 0, 0, 0], cowl: ['head', 0, 0, 0], helm: ['head', 0, 0, 0], visor: ['head', 0, 0, 0], hood: ['head', 0, 0, 0], goggle: ['head', 0, 0, 0], cap: ['head', 0, 0, 0],
  bootL: ['shiL', 0, 0, 0], bootR: ['shiR', 0, 0, 0], gauL: ['foL', 0, 0, 0], gauR: ['foR', 0, 0, 0], padL: ['shL', 0, 0, 0], padR: ['shR', 0, 0, 0], belt: ['hips', 0, 0, 0],
};
const BIND_W = {};   // world bind positions
for (const n of BONES) { const [p, x, y, z] = BIND[n]; const o = p ? BIND_W[p] : [0, 0, 0]; BIND_W[n] = [o[0] + x, o[1] + y, o[2] + z]; }
// ----- the body's shape -----
const AVATAR_GEO = (() => {
  const parts = [];
  // g: a geometry in world bind space, bone: its bone, reg: its region
  const put = (g, bone, reg) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count; g.deleteAttribute('uv'); const si = new Uint16Array(n*4), sw = new Float32Array(n*4), rg = new Float32Array(n), bp = new Float32Array(n*3);
    for (let i = 0; i < n; i++) { si[i*4] = BI[bone]; sw[i*4] = 1; rg[i] = reg; } bp.set(g.attributes.position.array);
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setAttribute('aR', new THREE.BufferAttribute(rg, 1)); g.setAttribute('aP', new THREE.BufferAttribute(bp, 3)); parts.push(g); };
  const at = (g, bone, x = 0, y = 0, z = 0) => { const w = BIND_W[bone]; return g.translate(w[0] + x, w[1] + y, w[2] + z); };
  const cap = (r, len, seg = 8) => new THREE.CapsuleGeometry(r, len, 3, seg);
  const ball = (r, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h);
  // torso: chest, waist and hips, a little flattened front to back
  put(at(cap(0.15, 0.16, 10).scale(1.08, 1, 0.72), 'chest', 0, -0.02, 0), 'chest', R.torso);
  put(at(cap(0.125, 0.1, 10).scale(1.08, 1, 0.76), 'spine', 0, 0.02, 0), 'spine', R.torso);
  put(at(cap(0.13, 0.06, 10).scale(1.15, 1, 0.8), 'hips', 0, -0.02, 0), 'hips', R.hips);
  put(at(new THREE.CylinderGeometry(0.055, 0.06, 0.12, 8), 'neck', 0, 0.02, 0), 'neck', R.skin);
  // head: a skull, a jaw, a nose, ears, eyes
  put(at(ball(0.105, 14, 12).scale(0.92, 1.08, 1), 'head', 0, 0.06, 0), 'head', R.face);
  put(at(ball(0.07, 10, 8).scale(1.1, 0.75, 1.0), 'head', 0, -0.01, -0.025), 'head', R.face);
  put(at(new THREE.ConeGeometry(0.018, 0.04, 6).rotateX(-Math.PI/2).scale(1, 1.2, 1), 'head', 0, 0.045, -0.105), 'head', R.face);
  for (const s of [-1, 1]) { put(at(ball(0.024, 6, 5).scale(0.5, 1, 0.8), 'head', s*0.097, 0.05, 0.005), 'head', R.face); put(at(ball(0.017, 8, 6).scale(1.1, 0.8, 0.5), 'head', s*0.037, 0.075, -0.094), 'head', R.eyes); }
  // hair styles and headgear
  put(at(ball(0.112, 12, 8, 0, Math.PI*2, 0, Math.PI*0.55).scale(0.95, 1.05, 1.03), 'head', 0, 0.075, 0.008), 'hairS', R.hair);
  put(at(ball(0.115, 12, 8, 0, Math.PI*2, 0, Math.PI*0.6).scale(0.98, 1.05, 1.05), 'head', 0, 0.075, 0.01), 'hairL', R.hair); put(at(cap(0.085, 0.14, 8).scale(1.15, 1, 0.6), 'head', 0, -0.04, 0.07), 'hairL', R.hair);
  put(at(ball(0.112, 12, 8, 0, Math.PI*2, 0, Math.PI*0.55).scale(0.95, 1.05, 1.03), 'head', 0, 0.075, 0.008), 'hairB', R.hair); put(at(ball(0.05, 8, 6), 'head', 0, 0.16, 0.06), 'hairB', R.hair);
  { const cw = ball(0.118, 14, 10, 0, Math.PI*2, 0, Math.PI*0.62).scale(0.96, 1.08, 1.04); put(at(cw, 'head', 0, 0.06, 0.004), 'cowl', R.gear); for (const s of [-1, 1]) put(at(new THREE.ConeGeometry(0.022, 0.08, 5).translate(0, 0.04, 0).rotateZ(-s*0.18), 'head', s*0.06, 0.16, 0.0), 'cowl', R.gear); }
  put(at(ball(0.13, 14, 10).scale(0.95, 1.05, 1.05), 'head', 0, 0.06, 0.005), 'helm', R.gear); put(at(new THREE.BoxGeometry(0.17, 0.045, 0.06), 'head', 0, 0.07, -0.1), 'visor', R.lens);
  put(at(ball(0.135, 12, 9, Math.PI*0.15, Math.PI*1.7, 0, Math.PI*0.7).rotateY(Math.PI*0.5).scale(1, 1.1, 1.08), 'head', 0, 0.06, 0.012), 'hood', R.gear);
  for (const s of [-1, 1]) put(at(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 10).rotateX(Math.PI/2), 'head', s*0.038, 0.075, -0.1), 'goggle', R.lens);
  put(at(ball(0.117, 12, 6, 0, Math.PI*2, 0, Math.PI*0.42), 'head', 0, 0.08, 0.004), 'cap', R.gear); put(at(new THREE.BoxGeometry(0.15, 0.012, 0.09), 'head', 0, 0.115, -0.1), 'cap', R.gear);
  // arms
  for (const [s, L] of [[-1, 'L'], [1, 'R']]) {
    put(at(ball(0.07, 8, 6).scale(1.1, 0.9, 1), 'sh' + L, s*0.02, 0, 0), 'up' + L, R.upper);
    put(at(cap(0.054, 0.2, 8), 'up' + L, 0, -0.145, 0), 'up' + L, R.upper);
    put(at(cap(0.046, 0.18, 8), 'fo' + L, 0, -0.125, 0), 'fo' + L, R.fore);
    put(at(new THREE.BoxGeometry(0.034, 0.085, 0.078).translate(0, -0.045, 0), 'ha' + L, 0, 0, 0), 'ha' + L, R.hand);
    put(at(new THREE.BoxGeometry(0.028, 0.075, 0.074).translate(0, -0.035, 0), 'fi' + L, 0, 0, 0), 'fi' + L, R.hand);
    put(at(cap(0.013, 0.045, 5).translate(0, -0.03, 0), 'th' + L, 0, 0, 0), 'th' + L, R.hand);
    put(at(new THREE.CylinderGeometry(0.06, 0.05, 0.13, 8), 'fo' + L, 0, -0.17, 0), 'gau' + L, R.cuff);
    put(at(ball(0.085, 8, 6, 0, Math.PI*2, 0, Math.PI*0.5).scale(1.2, 0.8, 1.1), 'sh' + L, s*0.03, 0.02, 0), 'pad' + L, R.gear);
    // legs
    put(at(cap(0.075, 0.32, 8), 'le' + L, 0, -0.22, 0), 'le' + L, R.thigh);
    put(at(cap(0.058, 0.33, 8), 'shi' + L, 0, -0.21, 0), 'shi' + L, R.shin);
    put(at(new THREE.BoxGeometry(0.1, 0.08, 0.25).translate(0, -0.03, -0.06), 'ft' + L, 0, 0, 0), 'ft' + L, R.foot);
    put(at(new THREE.CylinderGeometry(0.075, 0.068, 0.26, 8), 'shi' + L, 0, -0.3, 0), 'boot' + L, R.foot);
  }
  put(at(new THREE.CylinderGeometry(0.148, 0.148, 0.05, 12).scale(1.12, 1, 0.82), 'hips', 0, 0.05, 0), 'belt', R.belt);
  const g = mergeGeometries(parts); g.computeVertexNormals(); g.computeBoundingSphere(); g.boundingSphere.radius = 1.4; g.boundingSphere.center.set(0, 0, 0); return g;
})();
// ----- the look: suits and street clothes -----
// emblem: a symbol painted on the chest (see EMBLEMS). pat: the suit's pattern. head: what's on it. cape: its colour or none
const avatarMatBase = new THREE.MeshLambertMaterial({ color: 0xffffff });
function makeEmblemTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { c, t }; }
function avatarMaterial() {
  const U = { uCol: { value: Array.from({ length: 16 }, () => new THREE.Color(1, 1, 1)) }, uPat: { value: new THREE.Vector4(0, 0, 0, 0) }, uCol2: { value: new THREE.Color() }, uEmb: { value: null }, uEmbOn: { value: 0 }, uMask: { value: 0 }, uMaskCol: { value: new THREE.Color() }, uGlow: { value: new THREE.Color(0, 0, 0) }, uFlash: { value: 0 } };
  const m = avatarMatBase.clone();
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aR; attribute vec3 aP; varying float vR; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = aR; vP = aP;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 uCol[16]; uniform vec4 uPat; uniform vec3 uCol2; uniform sampler2D uEmb; uniform float uEmbOn, uMask, uFlash; uniform vec3 uMaskCol, uGlow; varying float vR; varying vec3 vP;`).replace('#include <color_fragment>', `
int r = int(vR + 0.5); vec3 c = uCol[r]; float glow = 0.0;
// the suit's pattern, painted by where on the body this is
if (uPat.x > 0.5 && (r == 1 || r == 2 || r == 3 || r == 5 || r == 6 || r == 7)) {
  float p = 0.0, ax = abs(vP.x); bool trunk = r == 1 || r == 5, arm = r == 2 || r == 3, leg = r == 6 || r == 7;
  if (uPat.x < 1.5) p = trunk ? step(0.1, ax) : step(0.0, vP.z);                                                   // side panels, backs of the limbs
  else if (uPat.x < 2.5) p = r == 1 ? step(0.5, fract((vP.y + ax*1.4)*4.0)) : (r == 3 || r == 7 ? 1.0 : 0.0);         // chevrons; dark forearms and shins
  else if (uPat.x < 3.5) p = trunk ? step(ax, 0.035) : arm ? step(0.245, ax) : leg ? step(0.15, ax) : 0.0;          // stripes down the middle and the outsides
  else if (uPat.x < 4.5) { float l = abs(fract((vP.x + vP.y*0.6)*7.0) - 0.5); p = step(l, 0.07); glow = p*uPat.y; }   // circuit lines that glow
  else if (uPat.x < 5.5) p = r == 1 ? step(vP.y, 1.32) : (r >= 5 ? 1.0 : 0.0);                                       // two-tone: dark below the chest
  c = mix(c, uCol2, clamp(p, 0.0, 1.0));
}
// the emblem, across the chest
if (uEmbOn > 0.5 && r == 1 && vP.z < 0.0) { vec2 eu = vec2(vP.x/0.2 + 0.5, (vP.y - 1.36)/0.2 + 0.5); if (eu.x > 0.0 && eu.x < 1.0 && eu.y > 0.0 && eu.y < 1.0) { vec4 e = texture2D(uEmb, eu); c = mix(c, e.rgb, e.a); glow += e.a*uPat.z; } }
// a mask round the eyes
if (uMask > 0.5 && r == 12 && vP.z < 0.0) { float my = vP.y - 1.75; if (abs(my) < 0.032 + (uMask > 1.5 ? 0.06 : 0.0) && abs(vP.x) < 0.1) c = uMaskCol; }
if (r == 11) { c = uMask > 0.5 ? vec3(0.95) : vec3(0.06, 0.05, 0.05); glow += uMask > 0.5 ? 0.3 : 0.0; }
if (r == 15) glow += 0.8;
diffuseColor.rgb *= c;
`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb*glow*0.8 + uGlow + vec3(uFlash);');
  };
  m.customProgramCacheKey = () => 'avatar'; m.userData.U = U; return m;
}
// ----- making one -----
const _q = new Q4(), _q2 = new Q4(), _m4 = new THREE.Matrix4(), _v = new V3(), _v2 = new V3(), _v3 = new V3(), _v4 = new V3();
function makeAvatar(opts = {}) {
  const bones = BONES.map(n => { const b = new THREE.Bone(); b.name = n; return b; });
  for (const n of BONES) { const [p, x, y, z] = BIND[n], b = bones[BI[n]]; b.position.set(x, y, z); if (p) bones[BI[p]].add(b); }
  const sk = new THREE.Skeleton(bones), mat = avatarMaterial(), mesh = new THREE.SkinnedMesh(AVATAR_GEO, mat);
  const root = new THREE.Group(); root.add(mesh); mesh.add(bones[0]); mesh.bind(sk); mesh.castShadow = true; mesh.frustumCulled = false;
  bones[0].position.set(0, 0, 0);   // (from now on the root group carries the hips)
  const emb = makeEmblemTex(); mat.userData.U.uEmb.value = emb.t;
  const A = { root, mesh, bones, mat, U: mat.userData.U, emb, cape: null, look: null, wq: bones.map(() => new Q4()), wp: bones.map(() => new V3()),
    yaw: 0, feet: [new V3(), new V3()], footT: [1, 1], footFrom: [new V3(), new V3()], footTo: [new V3(), new V3()], stepSide: 0, planted: false, lean: 0, fly: 0, curl: [0, 0], th: [0, 0], self: !!opts.self };
  scene.add(root);
  return A;
}
const HIDE = ['hairS', 'hairL', 'hairB', 'cowl', 'helm', 'visor', 'hood', 'goggle', 'cap', 'bootL', 'bootR', 'gauL', 'gauR', 'padL', 'padR', 'belt'];
// look: { suit: bool, skin, hair: 'S'|'L'|'B'|'', hairC, c1, c2, c3 (accent), pat, head: 'cowl'|'helm'|'hood'|'goggle'|'cap'|'', mask: 0/1/2, maskC, emblem, embC, cape, boots, gloves, gaunt, pads, belt, glow }
function dressAvatar(A, L) {
  A.look = L; const U = A.U, C = U.uCol.value, col = (i, h) => C[i].set(h);
  const skin = L.skin || '#c68a62';
  for (let i = 0; i < 16; i++) col(i, '#888888');
  col(R.skin, skin); col(R.face, skin); col(R.hair, L.hairC || '#2a1d14');
  col(R.torso, L.c1); col(R.upper, L.sleeves === false ? skin : L.c1); col(R.fore, L.sleeves === 'short' || L.sleeves === false ? skin : L.c1);
  const lg = L.suit ? (L.legC || L.c1) : L.c2; col(R.hips, lg); col(R.thigh, lg); col(R.shin, L.shorts ? skin : lg); col(R.foot, L.c3 || '#222'); col(R.hand, L.gloves ? (L.c3 || L.c1) : skin);
  col(R.gear, L.gearC || L.c1); col(R.belt, L.beltC || L.c3 || '#333'); col(R.cuff, L.c3 || L.c2); col(R.lens, L.lensC || '#ffe060');
  U.uCol2.value.set(L.c2b || L.c2); U.uPat.value.set(L.pat || 0, L.patGlow || 0, L.embGlow || 0, 0);
  U.uMask.value = L.mask || 0; U.uMaskCol.value.set(L.maskC || L.c2 || '#111');
  U.uEmbOn.value = L.emblem ? 1 : 0; if (L.emblem) drawEmblem(A.emb.c, L.emblem, L.embC || '#ffd040', L.embBg); A.emb.t.needsUpdate = true;
  const on = { hairS: L.hair === 'S', hairL: L.hair === 'L', hairB: L.hair === 'B', cowl: L.head === 'cowl', helm: L.head === 'helm', visor: L.head === 'helm' || L.visor, hood: L.head === 'hood', goggle: L.head === 'goggle', cap: L.head === 'cap', bootL: !!L.boots, bootR: !!L.boots, gauL: !!L.gaunt, gauR: !!L.gaunt, padL: !!L.pads, padR: !!L.pads, belt: !!L.belt };
  if ((L.head === 'goggle' || L.head === 'cap' || !L.head) && !L.hair) on.hairS = true;
  A.hidden = HIDE.filter(n => !on[n]).map(n => BI[n]);
  if (L.cape) { if (!A.cape) A.cape = makeCape(A); A.cape.mat.color.set(L.cape); A.cape.mat2.color.set(L.capeIn || L.cape); A.cape.mesh.visible = true; } else if (A.cape) A.cape.mesh.visible = false;
}
// ----- symbols for the chest -----
const EMBLEMS = {
  bolt: x => { x.beginPath(); x.moveTo(74, 8); x.lineTo(34, 70); x.lineTo(62, 70); x.lineTo(48, 120); x.lineTo(96, 50); x.lineTo(66, 50); x.lineTo(84, 8); x.closePath(); x.fill(); },
  sun: x => { x.beginPath(); x.arc(64, 64, 26, 0, 7); x.fill(); for (let i = 0; i < 12; i++) { const a = i/12*Math.PI*2; x.save(); x.translate(64, 64); x.rotate(a); x.beginPath(); x.moveTo(-7, -32); x.lineTo(0, -58); x.lineTo(7, -32); x.fill(); x.restore(); } },
  hook: x => { x.lineWidth = 14; x.lineCap = 'round'; x.beginPath(); x.moveTo(64, 10); x.lineTo(64, 74); x.arc(44, 74, 20, 0, Math.PI, false); x.stroke(); x.beginPath(); x.arc(64, 22, 10, 0, 7); x.fill(); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(64, 50); x.lineTo(64 + s*46, 18); x.lineWidth = 5; x.stroke(); } },
  cube: x => { x.lineWidth = 9; x.lineJoin = 'round'; x.beginPath(); x.moveTo(64, 10); x.lineTo(112, 36); x.lineTo(112, 92); x.lineTo(64, 118); x.lineTo(16, 92); x.lineTo(16, 36); x.closePath(); x.moveTo(16, 36); x.lineTo(64, 62); x.lineTo(112, 36); x.moveTo(64, 62); x.lineTo(64, 118); x.stroke(); },
  stone: x => { x.beginPath(); x.moveTo(20, 30); x.lineTo(108, 30); x.lineTo(96, 110); x.lineTo(32, 110); x.closePath(); x.fill(); x.globalCompositeOperation = 'destination-out'; x.fillRect(20, 62, 88, 8); x.fillRect(60, 30, 8, 32); x.fillRect(40, 70, 8, 40); x.fillRect(80, 70, 8, 40); x.globalCompositeOperation = 'source-over'; },
  wing: x => { x.beginPath(); x.moveTo(64, 70); for (const s of [-1, 1]) { x.moveTo(64, 74); x.quadraticCurveTo(64 + s*30, 20, 64 + s*60, 26); x.lineTo(64 + s*48, 44); x.lineTo(64 + s*54, 60); x.lineTo(64 + s*38, 66); x.lineTo(64 + s*40, 84); x.closePath(); } x.fill(); x.beginPath(); x.moveTo(52, 76); x.lineTo(64, 104); x.lineTo(76, 76); x.fill(); },
  star: x => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i/10*Math.PI*2 - Math.PI/2, r = i % 2 ? 22 : 56; x.lineTo(64 + Math.cos(a)*r, 64 + Math.sin(a)*r); } x.closePath(); x.fill(); },
  ring: x => { x.lineWidth = 16; x.beginPath(); x.arc(64, 64, 40, 0, 7); x.stroke(); x.beginPath(); x.arc(64, 64, 12, 0, 7); x.fill(); },
  arrow: x => { x.beginPath(); x.moveTo(64, 8); x.lineTo(110, 70); x.lineTo(78, 70); x.lineTo(78, 120); x.lineTo(50, 120); x.lineTo(50, 70); x.lineTo(18, 70); x.closePath(); x.fill(); },
  eye: x => { x.beginPath(); x.ellipse(64, 64, 56, 30, 0, 0, 7); x.fill(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(64, 64, 16, 0, 7); x.fill(); x.globalCompositeOperation = 'source-over'; },
};
function drawEmblem(c, k, col, bg) {
  const x = c.getContext('2d'); x.clearRect(0, 0, 128, 128);
  if (bg) { x.fillStyle = bg; x.beginPath(); x.moveTo(64, 2); x.lineTo(124, 32); x.lineTo(124, 96); x.lineTo(64, 126); x.lineTo(4, 96); x.lineTo(4, 32); x.closePath(); x.fill(); }
  x.fillStyle = col; x.strokeStyle = col; (EMBLEMS[k] || EMBLEMS.star)(x);
}
// ----- a cape: a little cloth, pinned at the shoulders, hanging and blowing back -----
function makeCape(A) {
  const W = 5, H = 7, n = W*H, pos = new Float32Array(n*3), prev = new Float32Array(n*3), g = new THREE.BufferGeometry(), idx = [];
  for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j*W + i; idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ color: 0xaa2222, side: THREE.FrontSide }), mat2 = new THREE.MeshLambertMaterial({ color: 0xaa2222, side: THREE.BackSide });
  const mesh = new THREE.Mesh(g, mat); mesh.add(new THREE.Mesh(g, mat2)); mesh.frustumCulled = false; mesh.castShadow = true; scene.add(mesh);
  return { W, H, pos, prev, g, mesh, mat, mat2, init: false };
}
const CAPE_SEG = 0.17;
function capeTick(A, dt) {
  const C = A.cape; if (!C || !C.mesh.visible || !A.root.visible) return;
  const { W, H, pos, prev } = C, chest = A.wp[BI.chest], cq = A.wq[BI.chest];
  // the top edge: across the back of the shoulders
  const top = i => _v.set((i/(W - 1) - 0.5)*0.36, 0.13, 0.1).applyQuaternion(cq).add(chest);
  if (!C.init) { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = (j*W + i)*3; top(i); pos[k] = _v.x; pos[k + 1] = _v.y - j*CAPE_SEG; pos[k + 2] = _v.z; } prev.set(pos); C.init = true; }
  const h = Math.min(dt, 1/45), gy = -9.8*h*h, wind = A.wind || _v4.set(0, 0, 0);
  for (let j = 1; j < H; j++) for (let i = 0; i < W; i++) { const k = (j*W + i)*3; for (let a = 0; a < 3; a++) { const p = pos[k + a], v = (p - prev[k + a])*0.96; prev[k + a] = p; pos[k + a] = p + v + (a === 1 ? gy : 0) - [wind.x, wind.y, wind.z][a]*h*h*(j/H); } }
  for (let it = 0; it < 3; it++) {
    for (let i = 0; i < W; i++) { top(i); const k = i*3; pos[k] = _v.x; pos[k + 1] = _v.y; pos[k + 2] = _v.z; }
    const link = (a, b, len) => { const x = pos[b*3] - pos[a*3], y = pos[b*3 + 1] - pos[a*3 + 1], z = pos[b*3 + 2] - pos[a*3 + 2], d = Math.hypot(x, y, z) || 1e-6, f = (d - len)/d*(a < W ? 1 : 0.5), fa = a < W ? 0 : f, fb = a < W ? f : f;
      pos[a*3] += x*fa; pos[a*3 + 1] += y*fa; pos[a*3 + 2] += z*fa; pos[b*3] -= x*fb; pos[b*3 + 1] -= y*fb; pos[b*3 + 2] -= z*fb; };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = j*W + i; if (i < W - 1) link(a, a + 1, 0.36/(W - 1)*(1 + j*0.08)); if (j < H - 1) link(a, a + W, CAPE_SEG); }
    // keep it off the body: out of a capsule down the back
    _v2.set(0, 0, 1).applyQuaternion(A.wq[BI.hips]);
    for (let k = W; k < W*H; k++) { _v3.set(pos[k*3], pos[k*3 + 1], pos[k*3 + 2]).sub(chest); const back = _v3.dot(_v2); if (back < 0.13 && _v3.y > -0.9) { const push = 0.13 - back; pos[k*3] += _v2.x*push; pos[k*3 + 2] += _v2.z*push; } }
  }
  C.g.attributes.position.needsUpdate = true; C.g.computeVertexNormals();
}
// ----- posing -----
// in: head position and rotation, hand positions and rotations, how fast and whether on the ground. Works out the whole body.
const POSE = { head: new V3(), hq: new Q4(), hand: [new V3(), new V3()], handQ: [new Q4(), new Q4()], vel: new V3(), ground: true, fly: 0, gy: 0 };
const FIX_HAND = new Q4().setFromAxisAngle(new V3(1, 0, 0), Math.PI/2);
function boneWorldDir(A, i, dir, fwd) {   // the bone's -y down `dir`, its -z toward `fwd`
  const y = _v.copy(dir).normalize().negate(), z = _v2.copy(fwd).addScaledVector(y, -fwd.dot(y)); if (z.lengthSq() < 1e-6) z.set(0, 0, 1).applyQuaternion(A.wq[0]); z.normalize().negate(); const x = _v3.crossVectors(y, z);
  _m4.makeBasis(x, y, z); return A.wq[i].setFromRotationMatrix(_m4);
}
function setLocal(A, i) { const p = BIND[BONES[i]][0]; const pw = p ? A.wq[BI[p]] : A.rootQ; A.bones[i].quaternion.copy(_q.copy(pw).invert().multiply(A.wq[i])); }
function worldPos(A, i) { const n = BONES[i], p = BIND[n][0]; if (!p) return A.wp[i]; const b = BIND[n]; return A.wp[i].set(b[1], b[2], b[3]).applyQuaternion(A.wq[BI[p]]).add(A.wp[BI[p]]); }
// two bones from a (shoulder or hip) to reach t, bending toward pole
function twoBone(a, t, l1, l2, pole, outMid) {
  const d = _v4.copy(t).sub(a), len = clamp(d.length(), 0.01, l1 + l2 - 0.001); d.setLength(len);
  const x = (l1*l1 - l2*l2 + len*len)/(2*len), h = Math.sqrt(Math.max(0, l1*l1 - x*x));
  const pn = _v3.copy(pole).addScaledVector(_v2.copy(d).normalize(), -pole.dot(_v2.copy(d).normalize())).normalize();
  outMid.copy(a).addScaledVector(d, x/len).addScaledVector(pn, h); t.copy(a).add(d);
}
const _e = new THREE.Euler(), _mid = new V3(), _tgt = new V3(), _fw = new V3(), _pole = new V3(), _hip = new V3(), _up = new V3();
function poseAvatar(A, P, dt) {
  // which way the body faces: the head's yaw, with some slack
  _e.setFromQuaternion(P.hq, 'YXZ'); const hy = _e.y, pitch = _e.x;
  let d = Math.atan2(Math.sin(hy - A.yaw), Math.cos(hy - A.yaw)); const slack = A.planted && P.vel.lengthSq() < 0.5 ? 0.6 : 0.05;
  if (Math.abs(d) > slack) A.yaw += (d - Math.sign(d)*slack)*Math.min(1, dt*8); A.yaw = Math.atan2(Math.sin(A.yaw), Math.cos(A.yaw));
  const fly = A.fly = lerp(A.fly, P.fly, Math.min(1, dt*4));
  A.rootQ = A.rootQ || new Q4(); A.rootQ.setFromAxisAngle(Y_UP, A.yaw);
  if (fly > 0.01) { _q2.setFromAxisAngle(_v.set(1, 0, 0), -fly*1.35); A.rootQ.multiply(_q2); }
  // the hips: hang under the neck
  _fw.set(0, 0, -1).applyQuaternion(A.rootQ); _up.set(0, 1, 0).applyQuaternion(A.rootQ);
  const neck = _v.set(0, -0.12, 0.06).applyQuaternion(P.hq).add(P.head);
  _hip.copy(neck).addScaledVector(_up, -0.55);
  const floor = P.gy, leg = 0.88;
  if (P.ground && !fly) { const want = clamp(_hip.y - floor, 0.45, leg); _hip.y = floor + want; }
  A.root.position.copy(_hip); A.root.quaternion.identity(); A.root.updateMatrixWorld();
  A.wq[0].copy(A.rootQ); A.wp[0].copy(_hip);
  // spine and chest bend toward the neck
  const sp = _v2.copy(neck).sub(_hip); const fwd = _fw.clone();
  boneWorldDir(A, BI.spine, sp.clone().negate(), fwd); A.wq[BI.chest].copy(A.wq[BI.spine]);
  // (bones point -y in bind for limbs; for the spine we built it pointing up, so fix: spine/chest face up = negate)
  A.wq[BI.chest].copy(A.wq[BI.spine]); A.wq[BI.neck].copy(A.wq[BI.chest]); A.wq[BI.head].copy(P.hq);
  for (const n of ['spine', 'chest', 'neck', 'head', 'shL', 'shR']) { if (n === 'shL' || n === 'shR') A.wq[BI[n]].copy(A.wq[BI.chest]); worldPos(A, BI[n]); }
  // arms reach for the hands
  for (const s of [0, 1]) {
    const L = s ? 'R' : 'L', up = BI['up' + L], fo = BI['fo' + L], ha = BI['ha' + L];
    A.wq[up].copy(A.wq[BI.chest]); const sh = worldPos(A, up).clone();
    // the wrist sits a little behind the hand
    _tgt.set(0, 0.0, 0.07).applyQuaternion(P.handQ[s]).add(P.hand[s]);
    _pole.set(s ? 0.6 : -0.6, -0.7, 0.5).applyQuaternion(A.rootQ);
    twoBone(sh, _tgt, 0.29, 0.26, _pole, _mid);
    boneWorldDir(A, up, _v.copy(_mid).sub(sh), _fw.clone().set(0, 0, -1).applyQuaternion(A.rootQ));
    worldPos(A, fo); boneWorldDir(A, fo, _v.copy(_tgt).sub(_mid), _fw.clone().set(0, 0, -1).applyQuaternion(A.rootQ));
    A.wq[ha].copy(P.handQ[s]).multiply(FIX_HAND); worldPos(A, ha);
    const fi = BI['fi' + L], th = BI['th' + L]; A.wq[fi].copy(A.wq[ha]).multiply(_q.setFromAxisAngle(_v.set(0, 0, s ? -1 : 1), A.curl[s]*1.5)); A.wq[th].copy(A.wq[ha]).multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), -A.th[s]*1.0));
    A.wq[BI['sh' + L]].copy(A.wq[BI.chest]);
  }
  // legs: feet planted on the ground while you stand, stepping when the body gets away from them; trailing when you're in the air
  const speed = Math.hypot(P.vel.x, P.vel.z);
  for (const s of [0, 1]) {
    const L = s ? 'R' : 'L', le = BI['le' + L], shi = BI['shi' + L], ft = BI['ft' + L];
    A.wq[le].copy(A.rootQ); const hip = worldPos(A, le).clone();
    const side = _v.set(s ? 0.11 : -0.11, 0, 0).applyQuaternion(_q.setFromAxisAngle(Y_UP, A.yaw));
    if (P.ground && !fly) {
      const home = _v2.set(_hip.x + side.x, floor, _hip.z + side.z).addScaledVector(_v3.set(P.vel.x, 0, P.vel.z), 0.18);
      if (!A.planted) { A.feet[s].copy(home); A.footT[s] = 1; }
      if (A.footT[s] >= 1 && A.feet[s].distanceTo(home) > 0.3 + Math.min(0.25, speed*0.05) && A.footT[1 - s] >= 1) { A.footFrom[s].copy(A.feet[s]); A.footTo[s].copy(home).addScaledVector(_v3.set(P.vel.x, 0, P.vel.z), 0.15); A.footT[s] = 0; }
      if (A.footT[s] < 1) { A.footT[s] = Math.min(1, A.footT[s] + dt*(3.5 + speed*1.2)); const t = A.footT[s]; A.feet[s].lerpVectors(A.footFrom[s], A.footTo[s], smooth(t)); A.feet[s].y = floor + Math.sin(t*Math.PI)*0.12; }
      _tgt.copy(A.feet[s]).y += 0.08;
    } else {
      const kick = Math.sin(performance.now()/1000*(fly ? 2 : 6) + s*Math.PI)*0.08;
      _tgt.copy(hip).addScaledVector(_up, -0.84 + (fly ? 0 : 0.08)).addScaledVector(_fw, -0.12 - (fly ? 0.0 : Math.min(0.3, speed*0.03)) + kick).add(side.multiplyScalar(0.3)); A.feet[s].copy(_tgt);
    }
    _pole.copy(_fw).addScaledVector(_up, -0.2);
    twoBone(hip, _tgt, 0.44, 0.44, _pole, _mid);
    boneWorldDir(A, le, _v.copy(_mid).sub(hip), _fw.clone()); worldPos(A, shi);
    boneWorldDir(A, shi, _v.copy(_tgt).sub(_mid), _fw.clone()); worldPos(A, ft);
    A.wq[ft].copy(A.rootQ); if (fly) A.wq[ft].multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), 0.6));
  }
  A.planted = P.ground && !fly;
  // write the world rotations back as each bone's own
  A.bones[0].quaternion.copy(A.rootQ); A.bones[0].position.set(0, 0, 0);   // (bound with the hips at y=1, so the body lands on the root)
  for (let i = 1; i < BONES.length; i++) setLocal(A, i);
  for (const i of A.hidden || []) A.bones[i].scale.setScalar(0.0001);
  for (const n of HIDE) { const i = BI[n]; if (!(A.hidden || []).includes(i)) A.bones[i].scale.setScalar(1); }
  if (A.self) A.bones[BI.head].scale.setScalar(mode === 'vr' ? 0.0001 : 1);   // (your own head would be in your eyes)
  capeTick(A, dt);
}
