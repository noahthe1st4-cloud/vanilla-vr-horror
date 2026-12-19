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
// ---------- home: CALLOWAY HOUSE, the one safe house on Calloway Row, shared by everyone in the lobby (and everyone starts there).
// Nobody can hurt you in it, and nobody outside sees you change. But your aunt lives downstairs ----------
// =====================================================================================================================
const HOMES = CITY.homes.map(h => ({ n: h.n, B: h.b, owner: null, built: false, g: null }));
function homeFrame(B) {   // (the same frame the city generator uses: a across the front, b in from it)
  const f = B.f, W = f[0] ? B.z1 - B.z0 : B.x1 - B.x0, R = B.room, ra = (W - R.w)/2;
  const at = (a, b) => f[1] === -1 ? [B.x0 + a, B.z0 + b] : f[1] === 1 ? [B.x1 - a, B.z1 - b] : f[0] === 1 ? [B.x1 - b, B.z0 + a] : [B.x0 + b, B.z1 - a];
  const rot = f[1] === -1 ? 0 : f[1] === 1 ? Math.PI : f[0] === 1 ? Math.PI/2 : -Math.PI/2;
  return { W, R, a0: ra + 0.3, a1: W - ra - 0.3, b0: 0.3, b1: R.d, h: R.h, mid: W/2, at, rot, out: new V3(f[0], 0, f[1]) };
}
// is a point inside a home's room?
function homeAt(p) { for (const H of HOMES) { const F = homeFrame(H.B); const [x0, z0] = F.at(F.a0, F.b0), [x1, z1] = F.at(F.a1, F.b1); if (p.x > Math.min(x0, x1) && p.x < Math.max(x0, x1) && p.z > Math.min(z0, z1) && p.z < Math.max(z0, z1) && p.y < CITY.HOUSE_H + 0.5) return H; } return null; }
const AUNT = { A: null, P: null, feet: new V3(), yaw: 0, t: 0, wait: 2, goal: null, sus: clamp(+(stored('cc_aunt') || 0), 0, 100), cool: 0, look: 0, stare: 0, said: 0, F: null };
const myHome = () => HOMES[ME.home] || null;
const atHome = p => { const H = homeAt(p); return !!H && H.n === ME.home; };
// furnish CALLOWAY HOUSE: three floors joined by a switchback staircase along the left wall. Downstairs: the living room and the kitchen
// (your aunt's floor). The first floor up: your room (the suit closet, the wardrobe, the mirror, the computer, the bed) and the window
// that's always open. The top floor: the hero floor (the case board and the leaderboard). Everything you can see, you bump into
const furnMat = new THREE.MeshLambertMaterial({ vertexColors: true }), lampMat = new THREE.MeshBasicMaterial({ color: '#fff4dc', toneMapped: false });
const HF = CITY.HOUSE_F, ST = { w: 1.4, b0: 2.9, run: 0.3, rise: 0.2, n: 18 };
function furnish(H) {
  if (H.built) return; H.built = true; const F = homeFrame(H.B), g = new THREE.Group(), parts = [], lamps = [], Cx = [];
  const put = (a, y, b, w, hh, d, col, solid = true, into = parts) => { if (w < 0.005 || hh < 0.005 || d < 0.005) return; const [x, z] = F.at(a, b); const gg = new THREE.BoxGeometry(w, hh, d).rotateY(F.rot).translate(x, y + hh/2, z); const c = new THREE.Color(col); const n = gg.attributes.position.count, cc = new Float32Array(n*3); for (let i = 0; i < n; i++) c.toArray(cc, i*3); gg.setAttribute('color', new THREE.BufferAttribute(cc, 3)); into.push(gg);
    if (solid) { const s = Math.abs(Math.sin(F.rot)) > 0.5, hw = (s ? d : w)/2, hd = (s ? w : d)/2; Cx.push([x - hw, y, z - hd, x + hw, y + hh, z + hd]); } };
  const bx = (p0, p1, y0, y1, q0, q1, col, solid = true) => put((p0 + p1)/2, y0, (q0 + q1)/2, p1 - p0, y1 - y0, q1 - q0, col, solid);
  const { a0, a1, b0, b1, mid } = F, y0 = HF[0], Y2 = HF[1], Y3 = HF[2];
  // the floors above, each with a hole over its flight of stairs
  const h1 = [a0, a0 + 1.5, ST.b0, ST.b0 + ST.run*ST.n], h2 = [a0 + 1.5, a0 + 3.1, ST.b0, ST.b0 + ST.run*ST.n];
  const slab = (y, [p0, p1, q0, q1], col) => { const t = y - 0.15; bx(a0, p0, t, y, b0, b1, col); bx(p1, a1, t, y, b0, b1, col); bx(p0, p1, t, y, b0, q0, col); bx(p0, p1, t, y, q1, b1, col); };
  slab(Y2, h1, '#8a6448'); slab(Y3, h2, '#7a5a44');
  // the stairs: up from the hall to your floor, then back the other way up to the top
  for (let k = 0; k < ST.n; k++) { bx(a0, a0 + ST.w, y0, y0 + ST.rise*(k + 1), ST.b0 + ST.run*k, ST.b0 + ST.run*(k + 1), k % 2 ? '#6a4a32' : '#74523a');
    bx(a0 + 1.6, a0 + 1.6 + ST.w, Y2, Y2 + ST.rise*(k + 1), h1[3] - ST.run*(k + 1), h1[3] - ST.run*k, k % 2 ? '#6a4a32' : '#74523a'); }
  // rails round the holes (so nobody walks off the edge)
  const rail = (p0, p1, y, q0, q1) => { bx(p0, p1, y + 0.95, y + 1.0, q0, q1, '#2a2220'); const L = Math.max(p1 - p0, q1 - q0), n = Math.ceil(L/0.6); for (let i = 0; i <= n; i++) { const f = i/n; bx(p0 + (p1 - p0)*f - 0.025, p0 + (p1 - p0)*f + 0.025, y, y + 0.95, q0 + (q1 - q0)*f - 0.025, q0 + (q1 - q0)*f + 0.025, '#2a2220', false); } Cx.push(null); Cx.pop(); };
  const railC = (p0, p1, y, q0, q1) => { rail(p0, p1, y, q0, q1); bx(p0, p1, y, y + 1.0, q0, q1, '#2a2220', true); parts.pop(); };
  railC(a0 + 1.47, a0 + 1.53, Y2, h1[2], h1[3]); railC(a0, a0 + 1.5, Y2, h1[2] - 0.06, h1[2]);
  railC(a0 + 3.1, a0 + 3.16, Y3, h2[2], h2[3]); railC(a0 + 1.47, a0 + 1.53, Y3, h2[2], h2[3]); railC(a0 + 1.5, a0 + 3.16, Y3, h2[3], h2[3] + 0.06);
  // ceiling lamps on every floor
  for (const [yc] of [[Y2 - 0.16], [Y3 - 0.16], [CITY.HOUSE_H - 0.06]]) for (let a = a0 + 6; a < a1 - 2; a += 7) for (const b of [4, 10]) put(a, yc - 0.05, b, 1.0, 0.05, 0.5, '#fff', false, lamps);
  // ---- DOWNSTAIRS: the living room (sofa, armchair, coffee table, TV) and the kitchen at the back
  const L0 = mid - 4;
  put(L0, y0, 3.9, 4.2, 0.012, 3.8, '#8a5a4a', false);
  put(L0, y0, 6.4, 2.6, 0.42, 0.9, '#5a6a7a'); put(L0, y0, 6.8, 2.6, 0.9, 0.22, '#4a5a6a'); for (const s of [-1, 1]) put(L0 + s*1.25, y0, 6.4, 0.2, 0.62, 0.9, '#4a5a6a');
  put(L0 - 2.8, y0, 4.6, 0.9, 0.45, 0.9, '#8a4a5a'); put(L0 - 2.8, y0, 5.0, 0.9, 1.0, 0.2, '#7a3a4a');
  put(L0, y0, 4.4, 1.3, 0.4, 0.65, '#6a4a32'); put(L0, y0 + 0.4, 4.4, 1.36, 0.04, 0.7, '#3a2a20', false);
  put(a0 + 4.5, y0, b1 - 0.35, 5.0, 0.9, 0.6, '#d8d0c0'); put(a0 + 4.5, y0 + 0.9, b1 - 0.35, 5.04, 0.05, 0.64, '#2a2a2a', false); put(a0 + 1.6, y0, b1 - 0.4, 0.8, 1.9, 0.7, '#e8ecee'); put(a0 + 4.5, y0 + 1.5, b1 - 0.2, 4.8, 0.7, 0.35, '#c8c0b0', false);
  put(a0 + 6, y0, b1 - 3.2, 1.4, 0.74, 0.9, '#7a5a3a'); for (const s of [-1, 1]) put(a0 + 6 + s*0.95, y0, b1 - 3.2, 0.42, 0.45, 0.42, '#3a2a20');
  put(a1 - 0.25, y0, 3.2, 0.35, 2.0, 1.4, '#5a3a24'); for (let k = 0; k < 4; k++) put(a1 - 0.3, y0 + 0.3 + k*0.45, 3.2, 0.25, 0.3, 1.3, ['#8a2a2a', '#2a4a6a', '#3a6a3a', '#c8a040'][k], false);
  for (const [a, b] of [[a1 - 0.5, 1.0], [mid + 3, b1 - 0.5], [a0 + 3.6, 1.0]]) { put(a, y0, b, 0.42, 0.42, 0.42, '#a85a3a'); put(a, y0 + 0.42, b, 0.55, 0.75, 0.55, '#3a7a3a', false); }
  put(mid + 6, y0, b1 - 2.2, 2.4, 0.012, 3.0, '#5a4a6a', false);   // (the dining rug)
  // ---- YOUR FLOOR: the bed (back right), a nightstand, a rug, the desk the computer sits on, and the suit closet frame (back middle)
  put(a1 - 1.1, Y2, b1 - 1.4, 1.8, 0.45, 2.3, '#5a3a2a'); put(a1 - 1.1, Y2 + 0.45, b1 - 1.4, 1.7, 0.18, 2.2, '#e8e4dc', false); put(a1 - 1.1, Y2 + 0.63, b1 - 0.55, 1.4, 0.14, 0.4, '#f4f2ee', false); put(a1 - 1.1, Y2 + 0.62, b1 - 1.8, 1.72, 0.06, 1.3, '#3a5a8a', false); put(a1 - 1.1, Y2, b1 - 0.08, 1.9, 1.1, 0.12, '#4a2a1a');
  put(a1 - 2.4, Y2, b1 - 0.4, 0.5, 0.55, 0.45, '#6a4a32');
  put(mid + 4, Y2, 7, 4.0, 0.012, 4.0, '#4a6a8a', false);
  put(mid - 4, Y2, 0.75, 1.8, 0.74, 0.8, '#5a4030'); put(mid - 4, Y2, 1.7, 0.5, 0.48, 0.5, '#2a2a30');
  { const c0 = mid - 3.6, c1 = mid + 3.6; bx(c0, c1, Y2, Y2 + 2.6, b1 - 0.12, b1 - 0.02, '#5a3a24'); bx(c0 - 0.1, c0, Y2, Y2 + 2.6, b1 - 0.9, b1 - 0.02, '#5a3a24'); bx(c1, c1 + 0.1, Y2, Y2 + 2.6, b1 - 0.9, b1 - 0.02, '#5a3a24'); bx(c0, c1, Y2 + 2.5, Y2 + 2.6, b1 - 0.9, b1 - 0.02, '#5a3a24', false); bx(c0, c1, Y2 + 2.05, Y2 + 2.08, b1 - 0.58, b1 - 0.52, '#c8c8c8', false);
    bx(c0, c1, Y2, Y2 + 0.06, b1 - 0.9, b1 - 0.02, '#3a2a1c', false); }
  // ---- THE TOP FLOOR: a couch, a punching bag and a training mat (the boards go on the walls)
  put(mid, Y3, 9, 5, 0.03, 4, '#2a3a5a', false); put(a0 + 6, Y3, b1 - 0.6, 2.6, 0.42, 0.9, '#6a3a3a'); put(a0 + 6, Y3, b1 - 0.2, 2.6, 0.9, 0.22, '#5a2a2a');
  put(mid + 6, Y3 + 1.0, 7, 0.45, 1.2, 0.45, '#8a2a2a'); put(mid + 6, Y3 + 2.2, 7, 0.05, 1.2, 0.05, '#2a2a2a', false);
  const geo = mergeGeometries(parts.map(p => { p.deleteAttribute('uv'); return p.index ? p.toNonIndexed() : p; })); const m = new THREE.Mesh(geo, furnMat); m.receiveShadow = true; g.add(m);
  g.add(new THREE.Mesh(mergeGeometries(lamps.map(p => { p.deleteAttribute('uv'); p.deleteAttribute('color'); return p.index ? p.toNonIndexed() : p; })), lampMat));
  for (const b of Cx) { if (!b) continue; b.tag = 'home'; addBox(b); }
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
// ----- the house's controls: the wardrobe, the suit closet, the computer, the boards, the bed, the TV, the mirror -----
let HOME_UI = null;
// each wall station is one touch screen (one draw call), not a pile of separate buttons
function buildHomeUI(H) {
  if (HOME_UI) HOME_UI.g.parent?.remove(HOME_UI.g);
  const F = H.F, g = new THREE.Group(), panels = [], y0 = HF[0], Y2 = HF[1], Y3 = HF[2];
  const place = (o, a, y, b, face) => { const [x, z] = F.at(a, b); o.position.set(x, y, z); o.rotation.y = F.rot + face; g.add(o); return o; };
  const station = (w, h, a, y, b, face, draw, px) => { const P = makePanel(w, h, px || Math.round(Math.min(2048, 900*w/Math.min(w, h*1.0)))); P.draw = draw; P.g.visible = true; place(P.g, a, y, b, face); panels.push(P); return P; };
  const { a0, a1, b1, mid } = F, side = Math.PI/2;   // (side: facing into the room from the left wall; -side from the right wall)
  // THE WARDROBE (your floor, right wall, near the front) and its screen: your street clothes, piece by piece
  const wd = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.2, 1.8), new THREE.MeshLambertMaterial({ color: '#6a4a30' })); place(wd, a1 - 0.3, Y2 + 1.1, 2.8, 0);
  { const [wx, wz] = F.at(a1 - 0.3, 2.8), s = Math.abs(Math.sin(F.rot)) > 0.5; addBox([wx - (s ? 0.9 : 0.3), Y2, wz - (s ? 0.3 : 0.9), wx + (s ? 0.9 : 0.3), Y2 + 2.35, wz + (s ? 0.3 : 0.9)]); }
  const W_ROWS = [['TOP', 'top', WARD.top.map(t => [t[0], t[2]])], ['HAT', 'hat', WARD.hat.map(h => [h[1], null])], ['HAT COLOUR', 'hatC', WARD.hatC], ['GLASSES', 'glasses', WARD.glasses.map(g => [g[1], null])], ['FUR', 'fur', WARD.fur]];
  const civChanged = () => { store('cc_civ', JSON.stringify(ME.civ)); if (ME.suited) suitToggle(false); else dressSelf(); };
  station(1.5, 1.5, a1 - 0.62, Y2 + 1.25, 2.8, -side, P => {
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
  { const mir = new Reflector(new THREE.PlaneGeometry(0.9, 1.9), { textureWidth: 512, textureHeight: 1024, color: 0x9a9a9a, clipBias: 0.003 }); place(mir, a1 - 0.06, Y2 + 1.1, 5.0, -side); H.mirror = mir;
    // (the mirror only draws what's near it: the room, you, the closet. The rest of the city is left out of the reflection, which halves its cost)
    const ob = mir.onBeforeRender; mir.onBeforeRender = function (...a) { if (!SELF) return ob.apply(this, a); mirrorCull(mir); for (const o of MIR_HIDE) o.visible = false; const v = SELF.root.visible, cv = SELF.cape?.mesh.visible; SELF.root.visible = true; if (SELF.cape) SELF.cape.mesh.visible = !!(SELF.look?.suit && SELF.look.cape); ob.apply(this, a); SELF.root.visible = v; if (SELF.cape) SELF.cape.mesh.visible = cv; for (const o of MIR_HIDE) o.visible = true; };
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.0, 1.0), new THREE.MeshLambertMaterial({ color: '#c8a040' })); place(fr, a1 - 0.03, Y2 + 1.1, 5.0, 0); }
  // THE SUIT CLOSET (your floor, back wall): every hero's suit on its own hanger. Grab one and hold it against your chest to put it on
  CLOSET.items.length = 0;
  HEROES.forEach((Hh, i) => { const o = makeHangingSuit(Hh), a = mid - 3.25 + i*0.72, [x, z] = F.at(a, b1 - 0.55);
    o.home = new V3(x, Y2 + 1.3, z); o.position.copy(o.home); o.rotation.y = F.rot + Math.PI; g.add(o); CLOSET.items.push({ id: Hh.id, g: o, held: -1, back: 0 }); });
  { const sign = canvasTex(1024, 128, (x, W, HH) => { x.fillStyle = '#2a1a12'; x.fillRect(0, 0, W, HH); x.fillStyle = '#ffd447'; x.font = '64px Bangers, Impact, sans-serif'; x.textAlign = 'center'; x.fillText('THE SUIT CLOSET', W/2, 62); x.fillStyle = '#d8c8a8'; x.font = '800 30px Nunito, sans-serif'; x.fillText('Grab a suit and hold it to your chest to put it on', W/2, 108); });
    place(new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.45), new THREE.MeshBasicMaterial({ map: sign })), mid, Y2 + 2.85, b1 - 0.06, Math.PI); }
  // THE COMPUTER (your floor, on the desk by the front wall): the map, emergencies, news, messages, missions, the leaderboard, settings
  { const mon = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.25), new THREE.MeshLambertMaterial({ color: '#1a1a1e' })); place(mon, mid - 4, Y2 + 0.79, 0.55, 0);
    PHONE.g.parent?.remove(PHONE.g); PHONE.g.scale.setScalar(COMPUTER_K); place(PHONE.g, mid - 4, Y2 + 0.74 + 0.12*COMPUTER_K, 0.62, Math.PI); PHONE.g.rotation.x = 0; PHONE.dirty = true; }
  // THE CASE BOARD (top floor, right wall): what's going on in the city, and how you're doing
  const boardTex = canvasTex(1024, 640, () => {}); place(new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), new THREE.MeshBasicMaterial({ map: boardTex })), a1 - 0.06, Y3 + 1.6, 7.2, -side); H.boardTex = boardTex;
  // THE LEADERBOARD (top floor, back wall): everyone in this lobby, by renown
  const lbTex = canvasTex(1024, 768, () => {}); place(new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.8), new THREE.MeshBasicMaterial({ map: lbTex })), mid, Y3 + 1.7, b1 - 0.06, Math.PI); H.lbTex = lbTex;
  // THE TV (downstairs, the news) and, by the bed, the bedside panel: sleep, and the radio
  const tvTex = canvasTex(1024, 576, () => {}); place(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), new THREE.MeshBasicMaterial({ map: tvTex })), mid - 4, y0 + 1.4, 1.9, Math.PI); place(new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.0, 0.06), new THREE.MeshLambertMaterial({ color: '#111' })), mid - 4, y0 + 1.4, 1.86, 0); H.tvTex = tvTex;
  station(0.5, 0.3, a1 - 2.4, Y2 + 1.05, b1 - 0.06, Math.PI, P => { const X = P.x; X.fillStyle = '#1a1c24'; X.fillRect(0, 0, P.W, P.H);
    pBtn(P, 20, 20, P.W/2 - 30, P.H - 40, 'SLEEP', () => sleep(), { bg: '#2a3a6a', size: 70, font: '{s}px Bangers, Impact, sans-serif' }); pBtn(P, P.W/2 + 10, 20, P.W/2 - 30, P.H - 40, RADIO.on ? 'RADIO OFF' : 'RADIO', () => radioToggle().then(() => P.dirty = true), { bg: '#5a3a2a', size: 70, font: '{s}px Bangers, Impact, sans-serif' }); });
  H.g.add(g); HOME_UI = { g, pods: [], panels, H }; homeBoards(); auntBuild(H);
}
const COMPUTER_K = 3.4;   // (the old phone's screen, blown up into a tall monitor)
// ----- a suit on a hanger: the shape of the suit in its colours, and its symbol and name on the front (so you can tell them apart) -----
function makeHangingSuit(Hh) {
  const S = Hh.suits[0], parts = [], col = (gg, c) => { const cc = new THREE.Color(c), n = gg.attributes.position.count, a = new Float32Array(n*3); for (let i = 0; i < n; i++) cc.toArray(a, i*3); gg.setAttribute('color', new THREE.BufferAttribute(a, 3)); gg.deleteAttribute('uv'); parts.push(gg.index ? gg.toNonIndexed() : gg); };
  col(new THREE.BoxGeometry(0.44, 0.56, 0.16).translate(0, -0.36, 0), S.c1);
  for (const s of [-1, 1]) col(new THREE.BoxGeometry(0.13, 0.5, 0.13).rotateZ(s*0.25).translate(s*0.28, -0.42, 0), S.c2);
  col(new THREE.BoxGeometry(0.46, 0.06, 0.17).translate(0, -0.6, 0), S.c3);
  col(new THREE.TorusGeometry(0.2, 0.012, 4, 12, Math.PI).translate(0, -0.08, 0), '#c8c8c8'); col(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 5).translate(0, 0.0, 0), '#c8c8c8');
  const g = new THREE.Group(); g.add(new THREE.Mesh(mergeGeometries(parts), furnMat));
  const tex = canvasTex(256, 320, (x, W, HH) => suitFront(x, W, HH, Hh, S));
  const front = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.525), new THREE.MeshBasicMaterial({ map: tex, transparent: true })); front.position.set(0, -0.36, 0.082); g.add(front);
  return g;
}
// each hero's symbol, drawn on the front of their suit
function suitFront(x, W, H, Hh, S) {
  x.clearRect(0, 0, W, H); x.fillStyle = S.c2; x.fillRect(0, 0, 34, H); x.fillRect(W - 34, 0, 34, H);
  x.fillStyle = '#000a'; x.fillRect(0, 0, W, 54); x.fillStyle = Hh.col; x.font = '40px Bangers, Impact, sans-serif'; x.textAlign = 'center'; fitText(x, Hh.name, W - 16, 40, '{s}px Bangers, Impact, sans-serif'); x.fillText(Hh.name, W/2, 42);
  const cx = W/2, cy = 170, gl = S.c4 || S.c3, c2 = S.c2; x.lineWidth = 10; x.lineJoin = 'round'; x.strokeStyle = gl; x.fillStyle = gl;
  const P = (pts, fill) => { x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(cx + a, cy + b) : x.moveTo(cx + a, cy + b)); if (fill) { x.closePath(); x.fill(); } else x.stroke(); };
  switch (Hh.id) {
    case 'ms': for (const o of [-20, 14]) P([[-44, 26 + o], [0, -10 + o], [44, 26 + o]]); break;
    case 'tj': for (const o of [-34, 0, 34]) { x.beginPath(); x.arc(cx + o, cy, 22, 0, 7); x.stroke(); } break;
    case 'hn': x.beginPath(); x.arc(cx, cy + 20, 34, Math.PI, 0); x.fill(); for (let k = 0; k < 7; k++) { const a = Math.PI + k/6*Math.PI; P([[Math.cos(a)*44, 20 + Math.sin(a)*44], [Math.cos(a)*66, 20 + Math.sin(a)*66]]); } break;
    case 'bp': P([[0, -46], [46, 36], [-46, 36]], true); x.fillStyle = c2; P([[0, -18], [20, 20], [-20, 20]], true); break;
    case 'cs': P([[-40, -40], [-8, -6], [-26, 14], [12, 44]]); P([[30, -44], [8, -10], [36, 18]]); break;
    case 'rx': P([[-44, -30], [44, -30], [0, 44]], true); x.fillStyle = '#ffffff'; x.beginPath(); x.arc(cx, cy - 8, 12, 0, 7); x.fill(); break;
    case 'sw': P([[-30, -48], [10, -8], [-12, 2], [30, 48]]); x.beginPath(); x.arc(cx, cy, 52, 0, 7); x.lineWidth = 5; x.stroke(); break;
    case 'cx': P([[0, -50], [24, -6], [12, -12], [30, 40], [0, 18], [-30, 40], [-12, -12], [-24, -6]], true); break;
    case 'fb': for (const o of [-26, 0, 26]) P([[o - 16, -40], [o + 16, 40]]); break;
    case 'sl': x.beginPath(); x.arc(cx, cy, 40, 0, 7); x.stroke(); P([[-58, 0], [-22, 0]]); P([[22, 0], [58, 0]]); P([[0, -58], [0, -22]]); P([[0, 22], [0, 58]]); break;
  }
  x.fillStyle = S.c3; x.fillRect(34, H - 40, W - 68, 22);
}
// ----- taking a suit out of the closet: squeeze the grip on it, bring it to your chest, and you're wearing it -----
const CLOSET = { items: [] }, _cl = new V3();
onTick(5, (dt) => {
  if (!HOME_UI || !HOME_UI.g.visible) return; headWorld(_cl); const chest = _cl.setY(_cl.y - 0.35);
  for (const it of CLOSET.items) {
    if (it.held >= 0) { const h = hands[it.held];
      if (!h.ctrl || (h.grip || 0) < 0.3) { it.held = -1; it.back = 1; sfx('off'); continue; }
      it.g.position.lerp(_v.copy(h.pos).addScaledVector(Y_UP, 0.2), 0.6); h.grip = h.trig = h.pGrip = h.pTrig = 0;   // (holding a suit: that hand does nothing else)
      if (it.g.position.distanceTo(chest) < 0.32) wearSuit(it);
    } else if (it.back) { it.g.position.lerp(it.g.home, 1 - Math.exp(-8*dt)); if (it.g.position.distanceTo(it.g.home) < 0.01) { it.g.position.copy(it.g.home); it.back = 0; } }
  }
  if (mode === 'vr') for (const h of hands) { const raw = h.grip || 0; if (!(raw > 0.6 && !(h.pGrip > 0.6)) || CLOSET.items.some(it => it.held === h.i)) continue;
    let best = null, bd = 0.28; for (const it of CLOSET.items) { if (it.held >= 0) continue; _v.copy(it.g.position).addScaledVector(Y_UP, -0.35); const d = _v.distanceTo(h.pos); if (d < bd) { bd = d; best = it; } }
    if (best) { best.held = h.i; best.back = 0; sfx('select'); pulse(h, 0.6, 40); h.grip = h.trig = h.pGrip = h.pTrig = 0; } }
  else if (deskPress('KeyF')) { lookDir(_v2); headWorld(_v3); let best = null, bd = 0.85; for (const it of CLOSET.items) { _v.copy(it.g.position).sub(_v3); const d = _v.length(); if (d > 3.5) continue; const c = _v.dot(_v2)/d; if (c > bd) { bd = c; best = it; } } if (best) wearSuit(best); }
});
function wearSuit(it) {
  it.held = -1; it.back = 1; const same = ME.hero === it.id && ME.suited;
  if (ME.hero !== it.id) setHero(it.id);
  if (!ME.suited) suitToggle(true); else if (!same) { dressSelf(); onSuitChange?.(true); }
  headWorld(_v); burst(_v.setY(_v.y - 0.5), HERO_BY[it.id].col, 24, 3, 0.05, 0.5, 0); pulse(hands[0], 0.6, 60); pulse(hands[1], 0.6, 60);
}
onTick(31, dt => { if (!HOME_UI || !HOME_UI.g.visible) return; for (const P of HOME_UI.panels) { if (P.dirty) { P.spots = []; P.dirty = false; P.draw(P); P.tex.needsUpdate = true; } if (ME.atHome) panelTick(P, dt); } });
function sleep() { const was = ME.heat; ME.heat = Math.max(0, ME.heat - 45); store('cc_heat', String(ME.heat)); ME.hp = 100; sfx('sleep'); notify(was > 5 ? 'You slept on it. People are talking about you less now.' : 'You feel rested.', 'home'); FADE.to(1, 0.6, () => FADE.to(0, 1.2)); watchDirty = true; }
// the board and the TV: redrawn when something changes
// the leaderboard: every hero in the lobby by renown level (heroes by their hero names: secret identities stay secret, unless they're out)
function leaders() { const L = [{ me: 1, hero: ME.hero, name: myName, lv: myLevel(), known: ME.known }, ...[...peers.values()].filter(p => p.has || p.level).map(p => ({ hero: p.hero, name: p.name, lv: p.level || 1, known: p.known }))]; return L.sort((a, b) => b.lv - a.lv); }
function drawLeaders(x, W, HH) {
  x.fillStyle = '#10141e'; x.fillRect(0, 0, W, HH); x.fillStyle = '#ffd447'; x.fillRect(0, 0, W, 10); x.font = '76px Bangers, Impact, sans-serif'; x.textAlign = 'left'; x.fillText('LEADERBOARD', 40, 92);
  x.font = '800 28px Nunito, sans-serif'; x.fillStyle = '#9aa6d0'; x.fillText('Everyone in ' + (roomName || 'this lobby') + ', by renown', 40, 136);
  leaders().slice(0, 10).forEach((e, i) => { const y = 170 + i*58, Hh = HERO_BY[e.hero] || HEROES[0]; x.fillStyle = e.me ? '#2a2a14' : '#1a2030'; x.fillRect(30, y, W - 60, 50);
    x.fillStyle = i < 3 ? ['#ffd447', '#d8d8e0', '#d8925a'][i] : '#8a94b8'; x.font = '44px Bangers, Impact, sans-serif'; x.fillText('#' + (i + 1), 46, y + 42);
    x.fillStyle = Hh.col; x.fillText(Hh.name, 150, y + 42); x.font = '800 26px Nunito, sans-serif'; x.fillStyle = '#cfd8ff'; x.fillText(e.me ? '(you)' : e.known ? '(' + e.name + ')' : '', 480, y + 36);
    x.textAlign = 'right'; x.fillStyle = '#fff'; x.font = '40px Bangers, Impact, sans-serif'; x.fillText('LV ' + e.lv, W - 50, y + 40); x.textAlign = 'left'; });
}
function homeBoards() {
  const H = myHome(); if (!H?.boardTex) return;
  redraw(H.boardTex, (x, W, HH) => {
    x.fillStyle = '#b08a5a'; x.fillRect(0, 0, W, HH); x.fillStyle = '#d8c8a0'; x.fillRect(16, 16, W - 32, HH - 32);
    x.fillStyle = '#1a1a1a'; x.font = '64px Bangers, Impact, sans-serif'; x.fillText('CASE BOARD', 40, 84);
    x.font = '900 30px Nunito, sans-serif'; const L = myLevel(), into = ME.xp - xpFor(L), need = L >= MAX_LEVEL ? 1 : xpFor(L + 1) - xpFor(L);
    x.fillText(HERO_BY[ME.hero].name + ' · RENOWN LEVEL ' + L, 40, 136); x.fillStyle = '#3a3a3a'; x.fillRect(40, 152, 500, 22); x.fillStyle = '#d83a2a'; x.fillRect(40, 152, 500*clamp(into/need, 0, 1), 22);
    x.fillStyle = '#1a1a1a'; x.fillText('PEOPLE SAVED: ' + ME.saves, 40, 214); x.fillText('SECRET IDENTITY: ' + (ME.known ? 'EXPOSED!' : ME.heat > 60 ? 'IN DANGER' : ME.heat > 25 ? 'RUMOURS' : 'SAFE'), 40, 256);
    x.fillStyle = '#3a3a3a'; x.fillRect(40, 270, 500, 18); x.fillStyle = ME.heat > 60 ? '#d83a2a' : '#e8a020'; x.fillRect(40, 270, 5*Math.min(100, ME.heat), 18);
    x.fillStyle = '#1a1a1a'; x.fillText('AUNT ODETTE\'S SUSPICION: ' + Math.round(AUNT.sus) + '%', 40, 312);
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
  if (H.lbTex) redraw(H.lbTex, (x, W, HH) => drawLeaders(x, W, HH));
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
  if (HOME_UI) { const show = !!H && (!!homeAt(at) || Math.hypot((H.B.x0 + H.B.x1)/2 - at.x, (H.B.z0 + H.B.z1)/2 - at.z) < 30); HOME_UI.g.visible = show; if (show && (frameN % 180) === 0) homeBoards(); }
  // the city forgets
  const home = atHome(at); ME.atHome = home;
  ME.heat = Math.max(0, ME.heat - dt*(home ? 0.6 : 0.08)); if (ME.known && ME.heat < 15) { ME.known = false; store('cc_known', '0'); newsItem('OLD NEWS: NOBODY REMEMBERS WHO ' + HERO_BY[ME.hero].name + ' REALLY IS', 'id'); notify('Your secret is safe again. The city has moved on.', 'id'); netProfile?.(); }
  if ((frameN % 600) === 0) store('cc_heat', String(Math.round(ME.heat)));
}
onTick(25, homeTick);
// which home is mine: the lowest one nobody who joined before me has
function claimHome() { if (ME.home !== 0) { ME.home = 0; netProfile?.(); homeBoards(); } }   // (one house, everybody's)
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
  headWorld(tA); if (ME.atHome) { if (!on) return; if (!stored('cc_aunt_tip')) { store('cc_aunt_tip', '1'); notify('Careful: Aunt Odette lives downstairs. Never let her see you in your suit. Go out and come back in through the open window on your floor.', 'home'); } return; } if (inSmoke(tA)) { notify('Nobody could see you in the smoke.', 'id'); return; }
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

// =====================================================================================================================
// ---------- AUNT ODETTE: she lives downstairs, and she must never find out. She potters about the living room and the kitchen; if she
// sees you in your suit, she gets suspicious (and she doesn't forget quickly). Come and go suited through the open window upstairs ----------
// =====================================================================================================================
const AUNT_LOOK = { ...civLook({ top: 8, hat: 0, hatC: 0, glasses: 1, fur: 4 }), c1: '#9a7aa8' };
const AUNT_SAY = ['"Is that... a costume?!"', '"Where did you get that outfit?"', '"Since when do you wear tights?"', '"Hold on. Turn around."', '"I KNEW something was going on."'];
function auntBuild(H) {
  if (AUNT.A) return; const F = H.F; AUNT.F = F; AUNT.A = makePlayer(); dressPlayer(AUNT.A, AUNT_LOOK);
  AUNT.P = { head: new V3(), hq: new Q4(), hand: [new V3(), new V3()], handQ: [new Q4(), new Q4()], grip: [0.6, 0.6], trig: [0.2, 0.2], vel: new V3(), fly: 0 };
  const L0 = F.mid - 4; AUNT.spots = [[L0 - 2.8, 5.2], [L0, 3.0], [F.a0 + 4.5, F.b1 - 1.2], [F.a0 + 6, F.b1 - 4.4], [F.a1 - 1.3, 3.2], [F.a1 - 4, 1.3], [F.a0 + 2.2, 1.6], [F.mid + 6, F.b1 - 2.2]].map(([a, b]) => { const [x, z] = F.at(a, b); return new V3(x, HF[0], z); });
  AUNT.feet.copy(AUNT.spots[0]); AUNT.goal = null;
}
const _au = new V3(), _ae = new V3();
onTick(26, (dt, at) => {
  const A = AUNT.A; if (!A) return; const vis = !!HOME_UI?.g.visible; showPlayer(A, vis, vis); if (!vis) return;
  AUNT.t += dt; AUNT.cool -= dt; AUNT.stare -= dt; AUNT.sus = Math.max(0, AUNT.sus - dt*0.4); if ((frameN % 300) === 0) store('cc_aunt', String(Math.round(AUNT.sus)));
  // walking between her spots, and pausing at each to look around
  if (AUNT.stare > 0) { headWorld(_au); AUNT.yaw = Math.atan2(-(_au.x - AUNT.feet.x), -(_au.z - AUNT.feet.z)); }
  else if (!AUNT.goal) { AUNT.wait -= dt; AUNT.look = Math.sin(AUNT.t*0.7)*0.9; const g = AUNT.spots[Math.floor(CITY.hash(Math.floor(netNow()/16000), 77)*AUNT.spots.length)]; if (AUNT.wait <= 0 && g.distanceTo(AUNT.feet) > 1) AUNT.goal = g; }   // (where she goes next comes from the shared clock, so everyone in the house sees her in the same place)
  else { _au.copy(AUNT.goal).sub(AUNT.feet); const d = _au.length(); if (d < 0.1) { AUNT.goal = null; AUNT.wait = 1; } else { AUNT.feet.addScaledVector(_au, Math.min(d, 0.9*dt)/d); const want = Math.atan2(-_au.x, -_au.z); let dy = want - AUNT.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); AUNT.yaw += dy*Math.min(1, dt*5); AUNT.look = 0; } }
  // her pose: a slow knuckle-walk, head turning as she looks about
  const P = AUNT.P, mv = AUNT.goal && AUNT.stare <= 0 ? 1 : 0, ph = AUNT.t*6, yaw = AUNT.yaw + (mv ? 0 : AUNT.look*(AUNT.stare > 0 ? 0 : 1));
  P.hq.setFromAxisAngle(Y_UP, yaw); P.head.copy(AUNT.feet).setY(AUNT.feet.y + 1.1 + (mv ? Math.abs(Math.sin(ph))*0.03 : 0)); P.vel.set(0, 0, 0);
  const q = _q.setFromAxisAngle(Y_UP, AUNT.yaw), fwd = _v.set(0, 0, -1).applyQuaternion(q), right = _v2.set(1, 0, 0).applyQuaternion(q);
  for (const i of [0, 1]) { const c = i ? Math.PI : 0; P.hand[i].copy(AUNT.feet).addScaledVector(right, i ? 0.28 : -0.28).addScaledVector(fwd, 0.1 + Math.sin(ph + c)*0.2*mv).setY(AUNT.feet.y + 0.08 + Math.max(0, Math.cos(ph + c))*0.08*mv); P.handQ[i].copy(q).multiply(EM_DN); }
  if (AUNT.stare > 0) { P.hand[1].copy(P.head).addScaledVector(fwd, 0.45).addScaledVector(right, 0.12).setY(P.head.y - 0.15); P.handQ[1].copy(q); }
  posePlayer(A, P, dt);
  // can she see you? (in your suit, on her floor, in front of her, nothing in the way)
  if (!ME.suited || AUNT.cool > 0 || (frameN % 6)) return; headWorld(_au);
  if (_au.y > HF[1] - 0.1 || !ME.atHome) return;
  _ae.copy(P.head); const to = _au.clone().sub(_ae), d = to.length(); if (d > 11) return; to.multiplyScalar(1/d);
  const fw = _v.set(0, 0, -1).applyQuaternion(P.hq); if (fw.dot(to) < 0.45) return;
  const r = rayCast(_ae, to, d - 0.3); if (r) return;
  auntCaught();
});
function auntCaught() {
  AUNT.cool = 8; AUNT.stare = 3.5; AUNT.goal = null; AUNT.wait = 4; const was = AUNT.sus; AUNT.sus = Math.min(100, AUNT.sus + 40); store('cc_aunt', String(Math.round(AUNT.sus)));
  sfx('buzz', AUNT.P.head); notify('AUNT ODETTE: ' + AUNT_SAY[AUNT.said++ % AUNT_SAY.length] + ' She saw you in your suit! (Her suspicion: ' + Math.round(AUNT.sus) + '%) Use the upstairs window.', 'bad');
  if (AUNT.sus >= 100 && was < 100) { AUNT.sus = 45; addHeat(40, 'Aunt Odette worked it out: she knows you are ' + HERO_BY[ME.hero].name + '! She has already told the neighbours...'); }
  homeBoards();
}
