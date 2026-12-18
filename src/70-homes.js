// =====================================================================================================================
// ---------- things you press with your finger: every control in the game is a real object in the world ----------
// =====================================================================================================================
const BTN = [];   // { obj (its centre), r, fn, live(): is it usable now, cool }
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.c = c; return t; }
function redraw(t, draw) { const c = t.userData.c; draw(c.getContext('2d'), c.width, c.height); t.needsUpdate = true; }
function fitText(x, t, max, size, font = '900 {s}px Nunito, sans-serif') { let s = size; x.font = font.replace('{s}', s); while (x.measureText(t).width > max && s > 8) x.font = font.replace('{s}', --s); return s; }
// a push button: a rounded block with a label on its face, facing `n`
const btnGeo = new THREE.BoxGeometry(1, 1, 1);
function makeButton(label, w, h, fn, opts = {}) {
  const tex = canvasTex(Math.round(256*w/h), 256, (x, W, H) => drawBtn(x, W, H, label, opts));
  const m = new THREE.Mesh(btnGeo, [0, 1, 2, 3, 4, 5].map(i => i === 5 ? new THREE.MeshBasicMaterial({ map: tex }) : new THREE.MeshLambertMaterial({ color: opts.edge || '#2a2a30' })));
  m.scale.set(w, h, 0.03); const B = { obj: m, r: Math.max(w, h)*0.6, fn, live: opts.live || (() => m.visible && isShown(m)), cool: 0, tex, label, opts };
  m.userData.btn = B; BTN.push(B); return B;
}
function drawBtn(x, W, H, label, o = {}) { x.clearRect(0, 0, W, H); x.fillStyle = o.bg || '#3a2a7a'; x.beginPath(); x.roundRect(6, 6, W - 12, H - 12, 40); x.fill(); x.lineWidth = 10; x.strokeStyle = o.ring || '#ffd447'; x.stroke(); x.fillStyle = o.fg || '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle'; fitText(x, label, W - 40, o.size || 110); x.fillText(label, W/2, H/2 + 6); }
function relabelBtn(B, label, o) { B.label = label; if (o) Object.assign(B.opts, o); redraw(B.tex, (x, W, H) => drawBtn(x, W, H, label, B.opts)); }
const isShown = o => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
const _bp = new V3(), tipW = [new V3(), new V3()];
function buttonTick(dt) {
  if (mode === 'vr') for (const h of hands) { if (!h.ctrl) continue; if (SELF) fingerTip(SELF, h.i, tipW[h.i]); else tipW[h.i].copy(h.pos).addScaledVector(handAim(h, _v), 0.07); }
  for (const B of BTN) { B.cool -= dt; if (B.cool > 0 || !B.live()) continue; B.obj.getWorldPosition(_bp);
    if (mode === 'vr') for (const h of hands) if (h.ctrl && tipW[h.i].distanceTo(_bp) < B.r*0.75) { B.cool = 0.6; pulse(h, 0.6, 30); sfx('click', _bp); B.fn(h); break; } }
}
// on a computer: click what's under the crosshair
const _ray = new THREE.Raycaster();
function deskButtonClick() {
  _ray.setFromCamera({ x: 0, y: 0 }, camera); _ray.far = 4;
  const L = BTN.filter(b => b.live()).map(b => b.obj), hit = _ray.intersectObjects(L, false)[0];
  if (hit) { const B = hit.object.userData.btn; sfx('click'); B.fn(hands[1]); return true; } return false;
}
onTick(30, buttonTick);

// =====================================================================================================================
// ---------- your home: Calloway Row. Twenty brownstones, one for each player in the room. Home is safe: nobody can hurt you there,
// and nobody sees you change ----------
// =====================================================================================================================
const HOMES = CITY.homes.map(h => ({ n: h.n, B: h.b, owner: null, built: false, g: null }));
function homeFrame(B) {   // (the same frame the city generator uses: a across the front, b in from it)
  const f = B.f, W = f[0] ? B.z1 - B.z0 : B.x1 - B.x0, R = B.room, ra = (W - R.w)/2;
  const at = (a, b) => f[1] === -1 ? [B.x0 + a, B.z0 + b] : f[1] === 1 ? [B.x1 - a, B.z1 - b] : f[0] === 1 ? [B.x1 - b, B.z0 + a] : [B.x0 + b, B.z1 - a];
  const rot = f[1] === -1 ? 0 : f[1] === 1 ? Math.PI : f[0] === 1 ? Math.PI/2 : -Math.PI/2;
  return { W, R, a0: ra + 0.3, a1: W - ra - 0.3, b0: 0.3, b1: R.d, h: R.h, mid: W/2, at, rot, out: new V3(f[0], 0, f[1]) };
}
// is a point inside a home's room?
function homeAt(p) { for (const H of HOMES) { const F = homeFrame(H.B); const [x0, z0] = F.at(F.a0, F.b0), [x1, z1] = F.at(F.a1, F.b1); if (p.x > Math.min(x0, x1) && p.x < Math.max(x0, x1) && p.z > Math.min(z0, z1) && p.z < Math.max(z0, z1) && p.y < 4) return H; } return null; }
const myHome = () => HOMES[ME.home] || null;
const atHome = p => { const H = homeAt(p); return !!H && H.n === ME.home; };
// furnish every home (furniture you can sit on, lean on and climb), and the controls in your own
const furnMat = new THREE.MeshLambertMaterial({ vertexColors: true });
function furnish(H) {
  if (H.built) return; H.built = true; const F = homeFrame(H.B), g = new THREE.Group(), parts = [], Cx = [];
  const put = (a, y, b, w, hh, d, col, solid = true) => { const [x, z] = F.at(a, b); const gg = new THREE.BoxGeometry(w, hh, d).rotateY(F.rot).translate(x, y + hh/2, z); const c = new THREE.Color(col); const n = gg.attributes.position.count, cc = new Float32Array(n*3); for (let i = 0; i < n; i++) c.toArray(cc, i*3); gg.setAttribute('color', new THREE.BufferAttribute(cc, 3)); parts.push(gg);
    if (solid) { const s = Math.abs(Math.sin(F.rot)) > 0.5, hw = (s ? d : w)/2, hd = (s ? w : d)/2; Cx.push([x - hw, y, z - hd, x + hw, y + hh, z + hd]); } };
  const { a0, a1, b0, b1, mid } = F, y0 = 0.15;
  // the bed (back right), with a nightstand and lamp
  put(a1 - 1.1, y0, b1 - 1.4, 1.8, 0.45, 2.3, '#5a3a2a'); put(a1 - 1.1, y0 + 0.45, b1 - 1.4, 1.7, 0.18, 2.2, '#e8e4dc', false); put(a1 - 1.1, y0 + 0.63, b1 - 0.55, 1.4, 0.14, 0.4, '#f4f2ee', false); put(a1 - 1.1, y0 + 0.62, b1 - 1.8, 1.72, 0.06, 1.3, H.n % 2 ? '#3a5a8a' : '#8a3a3a', false); put(a1 - 1.1, y0, b1 - 0.08, 1.9, 1.1, 0.12, '#4a2e20');
  put(a1 - 2.4, y0, b1 - 0.4, 0.5, 0.55, 0.45, '#6a4a32');
  // the sofa and coffee table, facing the TV
  put(a0 + 3.4, y0, 5.6, 2.4, 0.42, 0.9, '#5a6a7a'); put(a0 + 3.4, y0, 6.0, 2.4, 0.9, 0.22, '#4a5a6a'); for (const s of [-1, 1]) put(a0 + 3.4 + s*1.15, y0, 5.6, 0.2, 0.62, 0.9, '#4a5a6a');
  put(a0 + 3.4, y0, 4.2, 1.2, 0.4, 0.6, '#6a4a32'); put(a0 + 3.4, y0 + 0.4, 4.2, 1.26, 0.04, 0.66, '#3a2a20', false);
  put(a0 + 3.4, y0, 3.6, 3.4, 0.012, 3.6, H.n % 3 ? '#8a6a4a' : '#5a4a6a', false);
  // the kitchen: along the back left
  put(a0 + 1.6, y0, b1 - 0.35, 3.0, 0.9, 0.6, '#d8d0c0'); put(a0 + 1.6, y0 + 0.9, b1 - 0.35, 3.04, 0.05, 0.64, '#2a2a2a', false); put(a0 + 0.4, y0, b1 - 0.4, 0.7, 1.9, 0.7, '#e8ecee'); put(a0 + 1.6, y0 + 1.5, b1 - 0.2, 2.8, 0.7, 0.35, '#c8c0b0', false);
  put(a0 + 1.9, y0, b1 - 2.0, 1.0, 0.74, 0.8, '#7a5a3a'); for (const s of [-1, 1]) put(a0 + 1.9 + s*0.75, y0, b1 - 2.0, 0.4, 0.45, 0.4, '#3a2a20');
  // a bookshelf and plants
  put(a1 - 0.25, y0, 3.2, 0.35, 2.0, 1.4, '#5a3a24'); for (let k = 0; k < 4; k++) put(a1 - 0.3, y0 + 0.3 + k*0.45, 3.2, 0.25, 0.3, 1.3, ['#8a2a2a', '#2a4a6a', '#3a6a3a', '#c8a040'][(k + H.n) % 4], false);
  put(a0 + 0.4, y0, 1.0, 0.4, 0.4, 0.4, '#a85a3a'); put(a0 + 0.4, y0 + 0.4, 1.0, 0.5, 0.7, 0.5, '#3a7a3a', false);
  const geo = mergeGeometries(parts.map(p => { p.deleteAttribute('uv'); return p.index ? p.toNonIndexed() : p; })); const m = new THREE.Mesh(geo, furnMat); m.castShadow = m.receiveShadow = true; g.add(m);
  for (const b of Cx) { const bx = b; bx.tag = 'home'; addBox(bx); }
  put(mid, 3.45, 6, 0.8, 0.08, 0.8, '#fff4d8', false); put(mid, 3.35, 6, 0.5, 0.1, 0.5, '#fffaf0', false);   // (the ceiling lamp)
  // (no front door: an open doorway, so it can never stick shut on you)
  scene.add(g); H.g = g; H.F = F;
}
// ----- what a mirror leaves out: anything whose bounds are all further than MIR_R from it (looked again every 1.5 s) -----
const MIR_HIDE = [], MIR_R = 14, _mw = new V3(), _ms = new THREE.Sphere(); let mirT = 0, mirOf = null;
function mirrorCull(mir) {
  const now = performance.now(); if (mirOf === mir && now - mirT < 1500) return; mirT = now; mirOf = mir; MIR_HIDE.length = 0; mir.getWorldPosition(_mw);
  const far = o => {
    if (o.isSkinnedMesh) return false;   // (arms and hands: their bounds don't follow them)
    if (o.isMesh) { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); _ms.copy(o.isInstancedMesh && o.boundingSphere ? o.boundingSphere : g.boundingSphere).applyMatrix4(o.matrixWorld); return _ms.radius < 400 && _ms.center.distanceTo(_mw) - _ms.radius > MIR_R; }
    if (o === SELF?.root) return false; o.getWorldPosition(_ms.center); return o.children.length && _ms.center.distanceTo(_mw) > MIR_R + 3;
  };
  for (const o of scene.children) { if (!o.visible || o === mir) continue; if (o === cityRoot) { for (const c of o.children) if (c.visible && far(c)) MIR_HIDE.push(c); } else if (far(o)) MIR_HIDE.push(o); }
}
// ----- your own home's controls: the wardrobe, the suit pods, the board, the bed, the TV, the mirror -----
let HOME_UI = null;
// each wall station is one touch screen (one draw call), not a pile of separate buttons
function buildHomeUI(H) {
  if (HOME_UI) { HOME_UI.g.parent?.remove(HOME_UI.g); for (const P of HOME_UI.pods) disposePlayer(P.A); }
  const F = H.F, g = new THREE.Group(), pods = [], panels = [], y0 = 0.15;
  const place = (o, a, y, b, face) => { const [x, z] = F.at(a, b); o.position.set(x, y, z); o.rotation.y = F.rot + face; g.add(o); return o; };
  const station = (w, h, a, y, b, face, draw, px) => { const P = makePanel(w, h, px || Math.round(Math.min(2048, 900*w/Math.min(w, h*1.0)))); P.draw = draw; P.g.visible = true; place(P.g, a, y, b, face); panels.push(P); return P; };
  const { a0, a1, b1, mid } = F, side = Math.PI/2;   // (facing into the room from the left wall)
  // THE WARDROBE (left wall, near the front) and its screen: your street clothes, piece by piece
  const wd = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.2, 1.8), new THREE.MeshLambertMaterial({ color: '#6a4a30' })); place(wd, a0 + 0.3, y0 + 1.1, 2.6, 0);
  { const [wx, wz] = F.at(a0 + 0.3, 2.6), s = Math.abs(Math.sin(F.rot)) > 0.5; addBox([wx - (s ? 0.9 : 0.3), 0, wz - (s ? 0.3 : 0.9), wx + (s ? 0.9 : 0.3), 2.35, wz + (s ? 0.3 : 0.9)]); }
  const W_ROWS = [['TOP', 'top', WARD.top.map(t => [t[0], t[2]])], ['HAT', 'hat', WARD.hat.map(h => [h[1], null])], ['HAT COLOUR', 'hatC', WARD.hatC], ['GLASSES', 'glasses', WARD.glasses.map(g => [g[1], null])], ['FUR', 'fur', WARD.fur]];
  const civChanged = () => { store('cc_civ', JSON.stringify(ME.civ)); if (ME.suited) suitToggle(false); else dressSelf(); };
  station(1.5, 1.5, a0 + 0.62, 1.25, 2.6, side, P => {
    const X = P.x; X.fillStyle = '#2a2018'; X.fillRect(0, 0, P.W, P.H); pText(P, 'WARDROBE', P.W/2, 70, 90, '#ffd447', 'center', 0, '{s}px Bangers, Impact, sans-serif');
    pText(P, ME.suited ? 'Touch any arrow to take your suit off' : 'Your street clothes', P.W/2, 140, 34, '#d8c8a8', 'center');
    W_ROWS.forEach(([n, k, L], i) => { const y = 190 + i*128, v = ((ME.civ[k] | 0) % L.length + L.length) % L.length, val = Array.isArray(L[v]) ? L[v][0] : null;
      pBtn(P, 30, y, 110, 96, '◀', () => { ME.civ[k] = (v - 1 + L.length) % L.length; civChanged(); }, { bg: '#2a5a8a', size: 56 });
      X.fillStyle = '#3a2e24'; X.beginPath(); X.roundRect(156, y, P.W - 312, 96, 20); X.fill();
      pText(P, n, 180, y + 30, 28, '#b8a888'); if (val) pText(P, val, P.W/2 + 40, y + 62, 40, '#fff', 'center', P.W - 420);
      const sw = typeof L[v] === 'string' ? L[v] : Array.isArray(L[v]) ? L[v][1] : null; if (sw && /^#/.test(sw)) { X.fillStyle = sw; X.beginPath(); X.roundRect(val ? P.W - 250 : P.W/2 - 60, y + 36, val ? 70 : 160, 48, 12); X.fill(); }
      pBtn(P, P.W - 140, y, 110, 96, '▶', () => { ME.civ[k] = (v + 1) % L.length; civChanged(); }, { bg: '#2a5a8a', size: 56 }); });
  });
  // THE MIRROR, beside it
  { const mir = new Reflector(new THREE.PlaneGeometry(0.9, 1.9), { textureWidth: 512, textureHeight: 1024, color: 0x9a9a9a, clipBias: 0.003 }); place(mir, a0 + 0.06, y0 + 1.1, 4.4, side); H.mirror = mir;
    // (the mirror only draws what's near it: the room, you, the pods. The rest of the city is left out of the reflection, which halves its cost)
    const ob = mir.onBeforeRender; mir.onBeforeRender = function (...a) { if (!SELF) return ob.apply(this, a); mirrorCull(mir); for (const o of MIR_HIDE) o.visible = false; const v = SELF.root.visible, cv = SELF.cape?.mesh.visible; SELF.root.visible = true; if (SELF.cape) SELF.cape.mesh.visible = !!(SELF.look?.suit && SELF.look.cape); ob.apply(this, a); SELF.root.visible = v; if (SELF.cape) SELF.cape.mesh.visible = cv; for (const o of MIR_HIDE) o.visible = true; };
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.0, 1.0), new THREE.MeshLambertMaterial({ color: '#c8a040' })); place(fr, a0 + 0.03, y0 + 1.1, 4.4, 0); }
  // THE SUIT PODS (along the back wall): one glass pod per hero, wearing your chosen suit. One long screen under them all
  const podMat = new THREE.MeshLambertMaterial({ color: '#a8d8ff', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }), baseMat = new THREE.MeshLambertMaterial({ color: '#2a2e34' });
  const podGeo = mergeGeometries([new THREE.CylinderGeometry(0.25, 0.27, 0.12, 16).translate(0, 0.06, 0), new THREE.CylinderGeometry(0.25, 0.27, 0.12, 16).translate(0, 2.0, 0)]), glassGeo = new THREE.CylinderGeometry(0.235, 0.235, 1.88, 16, 1, true).translate(0, 1.06, 0);
  // (each pod lit in its hero's colour: a glowing ring at the floor and the top, and a light strip up the back)
  const podRing = new THREE.TorusGeometry(0.255, 0.012, 6, 24).rotateX(Math.PI/2), podStrip = new THREE.BoxGeometry(0.05, 1.7, 0.01).translate(0, 1.06, 0.228);
  const PODW = 0.54, podA = i => a0 + 3.3 + i*PODW, nPods = HEROES.length;
  HEROES.forEach((Hh, i) => {
    const a = podA(i), b = b1 - 0.4; place(new THREE.Mesh(podGeo, baseMat), a, y0, b, 0); place(new THREE.Mesh(glassGeo, podMat), a, y0, b, 0);
    { const lm = new THREE.MeshBasicMaterial({ color: Hh.col, toneMapped: false }); place(new THREE.Mesh(podRing, lm), a, y0 + 0.125, b, 0); place(new THREE.Mesh(podRing, lm), a, y0 + 1.995, b, 0); place(new THREE.Mesh(podStrip, lm), a, y0, b, 0); }
    const A = makePlayer(), [px, pz] = F.at(a, b), q = new Q4().setFromAxisAngle(Y_UP, F.rot); A.yaw = F.rot;   // (facing out into the room)
    const P = { head: new V3(px, y0 + 1.42, pz), hq: q, hand: [], handQ: [], grip: [0.5, 0.5], trig: [0.4, 0.4], vel: new V3(), fly: 0 }; const right = new V3(1, 0, 0).applyQuaternion(q), fwd = new V3(0, 0, -1).applyQuaternion(q);
    for (const s of [-1, 1]) { P.hand.push(P.head.clone().addScaledVector(right, s*0.17).addScaledVector(fwd, 0.08).add(new V3(0, -0.92, 0))); P.handQ.push(q.clone().multiply(new Q4().setFromAxisAngle(new V3(1, 0, 0), -1.35))); }
    pods.push({ A, P, hero: Hh.id, i });
  });
  const cycleSuit = (id, d) => { let k = suitOf(id); for (let t = 0; t < 3; t++) { k = (k + d + 3) % 3; if (suitUnlocked(id, k)) break; } ME.suits[id] = k; store('cc_suits', JSON.stringify(ME.suits)); refreshPods(); if (id === ME.hero && ME.suited) dressSelf(); };
  // each pod has its own small screen in front of it: the hero, their suit (arrows to change it) and a button to become them
  const podPanels = pods.map(pd => station(PODW - 0.04, 0.4, podA(pd.i), 0.62, b1 - 0.75, Math.PI, P => {
    const X = P.x, W = P.W, Hh = HERO_BY[pd.hero], S = Hh.suits, k = suitOf(pd.hero), me = pd.hero === ME.hero;
    X.fillStyle = me ? '#2a2410' : '#141824'; X.fillRect(0, 0, W, P.H); X.fillStyle = Hh.col; X.fillRect(0, 0, W, 12);
    pText(P, Hh.name, W/2, 62, 64, Hh.col, 'center', W - 30, '{s}px Bangers, Impact, sans-serif'); pText(P, Hh.power, W/2, 110, 26, '#9aa6d0', 'center', W - 30);
    pBtn(P, 12, 138, 92, 96, '◀', () => cycleSuit(pd.hero, -1), { bg: '#3a3a4a', size: 46 }); pText(P, S[k].n, W/2, 190, 32, '#fff', 'center', W - 230); pBtn(P, W - 104, 138, 92, 96, '▶', () => cycleSuit(pd.hero, 1), { bg: '#3a3a4a', size: 46 });
    const nl = S.findIndex((s, j) => !suitUnlocked(pd.hero, j)); pText(P, nl >= 0 ? 'NEXT SUIT: LEVEL ' + S[nl].lv : 'ALL SUITS UNLOCKED', W/2, 262, 24, nl >= 0 ? '#b0a070' : '#80c890', 'center', W - 30);
    pBtn(P, 12, 288, W - 24, 92, me ? '★ YOU' : 'BE ' + Hh.name, () => { setHero(pd.hero); refreshPods(); }, { bg: me ? '#c8a020' : Hh.col, size: 40, font: '{s}px Bangers, Impact, sans-serif' });
  }, 512));
  function refreshPods() { for (const P of pods) { dressPlayer(P.A, heroLook(P.hero, suitOf(P.hero))); for (let q = 0; q < 12; q++) posePlayer(P.A, P.P, 0.05); if (P.A.cape) for (let q = 0; q < 30; q++) capeTick(P.A, 0.03); } for (const pp of podPanels) pp.dirty = true; }
  // THE BOARD (right wall): what's going on in the city, and how you're doing
  const boardTex = canvasTex(1024, 640, () => {}); place(new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), new THREE.MeshBasicMaterial({ map: boardTex })), a1 - 0.06, 1.75, 7.2, -Math.PI/2); H.boardTex = boardTex;
  // THE TV (the news) and, by the bed, the bedside panel: sleep, and the radio
  const tvTex = canvasTex(1024, 576, () => {}); place(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), new THREE.MeshBasicMaterial({ map: tvTex })), a0 + 3.4, 1.55, 1.9, Math.PI); place(new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.0, 0.06), new THREE.MeshLambertMaterial({ color: '#111' })), a0 + 3.4, 1.55, 1.86, 0); H.tvTex = tvTex;
  station(0.5, 0.3, a1 - 2.4, 1.2, b1 - 0.06, Math.PI, P => { const X = P.x; X.fillStyle = '#1a1c24'; X.fillRect(0, 0, P.W, P.H);
    pBtn(P, 20, 20, P.W/2 - 30, P.H - 40, 'SLEEP', () => sleep(), { bg: '#2a3a6a', size: 70, font: '{s}px Bangers, Impact, sans-serif' }); pBtn(P, P.W/2 + 10, 20, P.W/2 - 30, P.H - 40, RADIO.on ? 'RADIO OFF' : 'RADIO', () => radioToggle().then(() => P.dirty = true), { bg: '#5a3a2a', size: 70, font: '{s}px Bangers, Impact, sans-serif' }); });
  H.g.add(g); HOME_UI = { g, pods, panels, H, refreshPods }; refreshPods(); homeBoards();
}
onTick(31, dt => { if (!HOME_UI || !HOME_UI.g.visible) return; for (const P of HOME_UI.panels) { if (P.dirty) { P.spots = []; P.dirty = false; P.draw(P); P.tex.needsUpdate = true; } if (ME.atHome) panelTick(P, dt); } });
function sleep() { const was = ME.heat; ME.heat = Math.max(0, ME.heat - 45); store('cc_heat', String(ME.heat)); ME.hp = 100; sfx('sleep'); notify(was > 5 ? 'You slept on it. People are talking about you less now.' : 'You feel rested.', 'home'); FADE.to(1, 0.6, () => FADE.to(0, 1.2)); watchDirty = true; }
// the board and the TV: redrawn when something changes
function homeBoards() {
  const H = myHome(); if (!H?.boardTex) return;
  redraw(H.boardTex, (x, W, HH) => {
    x.fillStyle = '#b08a5a'; x.fillRect(0, 0, W, HH); x.fillStyle = '#d8c8a0'; x.fillRect(16, 16, W - 32, HH - 32);
    x.fillStyle = '#1a1a1a'; x.font = '64px Bangers, Impact, sans-serif'; x.fillText('CASE BOARD', 40, 84);
    x.font = '900 30px Nunito, sans-serif'; const L = myLevel(), into = ME.xp - xpFor(L), need = L >= MAX_LEVEL ? 1 : xpFor(L + 1) - xpFor(L);
    x.fillText(HERO_BY[ME.hero].name + ' · RENOWN LEVEL ' + L, 40, 136); x.fillStyle = '#3a3a3a'; x.fillRect(40, 152, 500, 22); x.fillStyle = '#d83a2a'; x.fillRect(40, 152, 500*clamp(into/need, 0, 1), 22);
    x.fillStyle = '#1a1a1a'; x.fillText('PEOPLE SAVED: ' + ME.saves, 40, 214); x.fillText('SECRET IDENTITY: ' + (ME.known ? 'EXPOSED!' : ME.heat > 60 ? 'IN DANGER' : ME.heat > 25 ? 'RUMOURS' : 'SAFE'), 40, 256);
    x.fillStyle = '#3a3a3a'; x.fillRect(40, 270, 500, 18); x.fillStyle = ME.heat > 60 ? '#d83a2a' : '#e8a020'; x.fillRect(40, 270, 5*Math.min(100, ME.heat), 18);
    x.fillStyle = '#1a1a1a'; x.fillText('ACTIVE EMERGENCIES', 40, 340); x.font = '800 26px Nunito, sans-serif';
    (EMS?.list || []).slice(0, 5).forEach((e, i) => { x.fillStyle = '#c8302a'; x.beginPath(); x.arc(52, 374 + i*44, 9, 0, 7); x.fill(); x.fillStyle = '#1a1a1a'; x.fillText(e.title + ' · ' + e.where, 72, 383 + i*44); });
    if (!(EMS?.list || []).length) { x.fillStyle = '#4a4a4a'; x.fillText('All quiet. For now.', 72, 383); }
    // a little map: the city's blocks, you, and every emergency
    const mx = 600, my = 40, mw = 380, mh = 560, sx = mw/((CITY.BI1 - CITY.BI0 + 1)*80), sz = mh/((CITY.BJ1 - CITY.BJ0 + 1)*80 + 40), X = v => mx + (v - CITY.BI0*80)*sx, Z = v => my + (v - CITY.BJ0*80)*sz;
    x.fillStyle = '#3a4a5a'; x.fillRect(mx, my, mw, mh); for (const b of CITY.blocks) { x.fillStyle = b.d === 'park' ? '#5a8a4a' : b.d === 'down' ? '#9aa0a8' : b.sp === 'homes' ? '#e8c040' : '#c8c0b0'; x.fillRect(X(b.cx - 35), Z(b.cz - 35), 70*sx, 70*sz); }
    x.fillStyle = '#2a5a8a'; x.fillRect(mx, Z(CITY.SEA_Z), mw, my + mh - Z(CITY.SEA_Z));
    for (const e of EMS?.list || []) { x.fillStyle = '#ff2a1a'; x.beginPath(); x.arc(X(e.p.x), Z(e.p.z), 9, 0, 7); x.fill(); }
    x.fillStyle = '#1a1aff'; x.beginPath(); x.arc(X(HEAD.x), Z(HEAD.z), 7, 0, 7); x.fill();
  });
  redraw(H.tvTex, (x, W, HH) => { x.fillStyle = '#0a1830'; x.fillRect(0, 0, W, HH); x.fillStyle = '#c8202a'; x.fillRect(0, HH - 120, W, 120); x.fillStyle = '#fff'; x.font = '72px Bangers, Impact, sans-serif'; x.fillText('CALLOWAY 9 NEWS', 40, 90);
    const N = NEWS[0] || { t: 'QUIET NIGHT IN CAPE CALLOWAY' }; x.font = '900 46px Nunito, sans-serif'; fitText(x, N.t, W - 80, 46); x.fillText(N.t, 40, HH - 44);
    x.font = '800 30px Nunito, sans-serif'; x.fillStyle = '#c8d8f0'; NEWS.slice(1, 6).forEach((n, i) => { fitText(x, n.t, W - 80, 30, '800 {s}px Nunito, sans-serif'); x.fillText('• ' + n.t, 40, 170 + i*56); }); });
}
// ----- homes: building them as you come near, and claiming one -----
function homeTick(dt, at) {
  // build the homes once you're near the row
  for (const H of HOMES) if (!H.built && Math.hypot(H.B.x0 - at.x, H.B.z0 - at.z) < 150) furnish(H);
  for (const H of HOMES) { if (!H.built) continue;
    H.g.visible = Math.hypot(H.B.x0 - at.x, H.B.z0 - at.z) < 70;
    if (H.mirror) H.mirror.visible = H.n === ME.home && atHome(at);
  }
  const H = myHome(); if (H && H.built && (!HOME_UI || HOME_UI.H !== H)) buildHomeUI(H);
  if (HOME_UI) { const show = !!H && Math.hypot(H.B.x0 - at.x, H.B.z0 - at.z) < 30; HOME_UI.g.visible = show; for (const P of HOME_UI.pods) showPlayer(P.A, show, show); }
  // the city forgets
  const home = atHome(at); ME.atHome = home;
  ME.heat = Math.max(0, ME.heat - dt*(home ? 0.6 : 0.08)); if (ME.known && ME.heat < 15) { ME.known = false; store('cc_known', '0'); newsItem('OLD NEWS: NOBODY REMEMBERS WHO ' + HERO_BY[ME.hero].name + ' REALLY IS', 'id'); notify('Your secret is safe again. The city has moved on.', 'id'); netProfile?.(); }
  if ((frameN % 600) === 0) store('cc_heat', String(Math.round(ME.heat)));
}
onTick(25, homeTick);
// which home is mine: the lowest one nobody who joined before me has
function claimHome() {
  const taken = new Set(); for (const p of peers.values()) if (p.home >= 0 && (p.joinT < MY_JOIN || (p.joinT === MY_JOIN && p.id < selfId))) taken.add(p.home);
  let n = 0; while (taken.has(n) && n < HOMES.length - 1) n++;
  if (n !== ME.home) { const first = ME.home < 0, inOld = !first && started && homeAt(headWorld(_v))?.n === ME.home; ME.home = n;
    if (!first) notify('You moved into No. ' + (n + 1) + ' Calloway Row' + (inOld ? ' (someone was here first). Your suits came with you.' : '.'), 'home'); netProfile?.(); homeBoards();
    if (inOld) goHome(); }   // (standing in the home you just lost: you go with your things to the new one)
}
const MY_JOIN = Date.now();
function goHome() {   // (standing just inside the front door, looking into the room)
  const H = myHome() || HOMES[0]; const F = homeFrame(H.B), [x, z] = F.at(F.mid, 2.2), yaw = Math.atan2(H.B.f[0], H.B.f[1]);
  if (mode === 'desk') { placeAt(new V3(x, 0.15, z), 0); DESK.yaw = yaw; DESK.pitch = -0.05; } else { placeAt(new V3(x, 0.15, z), 0); camera.updateMatrixWorld(); lookDir(tB); turnBy(yaw - Math.atan2(-tB.x, -tB.z)); } resyncBody(); }

// =====================================================================================================================
// ---------- SECRET IDENTITY ----------
// People notice. Use a power in plain clothes, or change in or out of your suit where anyone can see, and they start to put it
// together. Enough of them, and it's on the news: everyone knows who you are. Change at home, behind a door, or in a cloud of smoke.
// =====================================================================================================================
const NEWS = [];
function newsItem(t, kind = 'news', share = true) { NEWS.unshift({ t, k: kind, at: Date.now() }); if (NEWS.length > 20) NEWS.pop(); homeBoards(); phoneDirty = true; if (share) netNews?.(t); }
let revealT = 0;
reveal = kind => {
  if (revealT > 0) return; revealT = 0.6; headWorld(tA);
  if (ME.atHome || inSmoke(tA)) return;
  if (ME.suited) return;   // (a hero doing hero things is just news)
  const n = PEOPLE.witnesses(tA) + nearPlayers(tA, 25);
  if (n) addHeat(n*5, 'Someone saw ' + (n > 1 ? n + ' people' : 'somebody') + ' use powers in plain clothes...');
};
onSuitChange = on => {
  headWorld(tA); if (ME.atHome) return; if (inSmoke(tA)) { notify('Nobody could see you in the smoke.', 'id'); return; }
  const n = PEOPLE.witnesses(tA, 30, 8) + nearPlayers(tA, 25);
  if (n) addHeat(10 + n*8, n + (n > 1 ? ' people' : ' person') + ' saw you change ' + (on ? 'into' : 'out of') + ' your suit!');
  else notify('Changed unseen.', 'id');
};
const nearPlayers = (p, r) => { let n = 0; for (const q of peers.values()) if (q.has && q.head.distanceTo(p) < r) n++; return n; };
function addHeat(k, why) {
  const was = ME.heat; ME.heat = Math.min(100, ME.heat + k); store('cc_heat', String(Math.round(ME.heat))); watchDirty = true; homeBoards(); notify(why, 'id');
  PEOPLE.scare?.(HEAD, 8, 2);
  const H = HERO_BY[ME.hero];
  if (was < 50 && ME.heat >= 50) newsItem('RUMOUR: IS ' + H.name + ' SECRETLY SOMEONE FROM CALLOWAY ROW?', 'id');
  if (!ME.known && ME.heat >= 100) { ME.known = true; store('cc_known', '1'); newsItem(H.name + ' UNMASKED! IT\'S ' + myName + '!', 'id'); notify('Your secret identity is OUT. Everyone knows ' + H.name + ' is ' + myName + '. Lie low (sleep at home) until it blows over.', 'bad'); netProfile?.(); }
}
onTick(26, dt => { revealT -= dt; });
// ----- fading the view to black and back (sleeping, being knocked out) -----
const FADE = (() => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, fog: false }));
  m.renderOrder = 999; camera.add(m); const F = { v: 0, to: 0, sp: 1, cb: null };
  F.to = (v, s, cb) => { F.target = v; F.sp = 1/Math.max(0.05, s); F.cb = cb; };
  onTick(90, dt => { if (F.target === undefined) return; const d = F.target - F.v; F.v += Math.sign(d)*Math.min(Math.abs(d), dt*F.sp); m.material.opacity = F.v; m.visible = F.v > 0.001; if (Math.abs(F.target - F.v) < 1e-3 && F.cb) { const c = F.cb; F.cb = null; c(); } });
  return F;
})();
