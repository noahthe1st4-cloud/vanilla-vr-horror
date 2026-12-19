// =====================================================================================================================
// ---------- no HUD. Messages pop up low in front of you for a moment; everything else is on your phone (in a pocket on your left hip: hold
// your grip there to take it out) and on the computer in your room, which shows the same screen ----------
// =====================================================================================================================
const INBOX = [];
let onNotify = null;
function notify(text, kind = 'info') {
  INBOX.unshift({ t: String(text), k: kind, at: Date.now(), read: false }); if (INBOX.length > 30) INBOX.pop();
  onNotify?.(INBOX[0]);
}
// ----- a flat screen in the world with touchable spots on it -----
function makePanel(w, h, px) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px*h/w); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const g = new THREE.Group(), face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false }));
  const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.012, h + 0.012, 0.008).translate(0, 0, -0.0045), new THREE.MeshLambertMaterial({ color: '#1a1c22' })); g.add(back, face); g.visible = false; scene.add(g);
  return { g, face, c, x: c.getContext('2d'), tex, w, h, W: c.width, H: c.height, spots: [], cool: 0, dirty: true };
}
const _pl = new V3(), _pm = new THREE.Matrix4();
// is a fingertip pressing it? returns canvas coords
function panelTouch(P, tip) {
  _pm.copy(P.face.matrixWorld).invert(); _pl.copy(tip).applyMatrix4(_pm);
  if (Math.abs(_pl.z) > 0.012 || Math.abs(_pl.x) > P.w/2 || Math.abs(_pl.y) > P.h/2) return null;
  return [(_pl.x/P.w + 0.5)*P.W, (0.5 - _pl.y/P.h)*P.H];
}
function spotAt(P, x, y, m = 0) { let best = null, bd = m + 0.01; for (const s of P.spots) { const d = Math.hypot(Math.max(s.x - x, 0, x - s.x - s.w), Math.max(s.y - y, 0, y - s.y - s.h)); if (d < bd) { bd = d; best = s; if (!d) break; } } return best; }
function panelHit(P, x, y, m = 0) { const s = spotAt(P, x, y, m); if (!s) return false; sfx('click'); s.fn(); P.dirty = true; return true; }
// Touching a screen with your right forefinger: a dot shows where your finger is as it comes close, and it only counts as a press when the
// finger comes in from the front and touches the glass. Brushing past, or reaching through from behind, does nothing; to press again,
// lift your finger off first.
const DOT_GEO = new THREE.RingGeometry(0.0028, 0.0048, 20), DOT_MAT = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, fog: false, transparent: true, opacity: 0.9, depthTest: false });
// The button under your finger lights up before you touch it, a near miss counts as a hit, and the one that was lit is the one that's
// pressed (so a finger that slides a little on the way in still gets the key you meant)
const HI_GEO = new THREE.PlaneGeometry(1, 1);
function panelTick(P, dt, ti = 1) {
  P.cool -= dt; if (!P.dot) { P.dot = new THREE.Mesh(DOT_GEO, DOT_MAT); P.dot.renderOrder = 10; P.g.add(P.dot); P.hi = new THREE.Mesh(HI_GEO, new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, fog: false, transparent: true, opacity: 0.28, depthWrite: false })); P.hi.renderOrder = 9; P.g.add(P.hi); P.lastZ = 1; P.armed = true; }
  P.dot.visible = P.hi.visible = false; if (!P.g.visible || mode !== 'vr' || !hands[ti].ctrl) { P.lastZ = 1; P.lock = null; return; }
  if (P.ti !== ti) { P.ti = ti; P.lastZ = -1; P.armed = false; }              // (the other finger: start again)
  _pm.copy(P.face.matrixWorld).invert(); _pl.copy(tipW[ti]).applyMatrix4(_pm); const k = P.g.scale.x;
  const e = 0.01/k, inside = Math.abs(_pl.x) < P.w/2 + e && Math.abs(_pl.y) < P.h/2 + e, z = _pl.z*k, x = (_pl.x/P.w + 0.5)*P.W, y = (0.5 - _pl.y/P.h)*P.H, slop = 16;
  if (!inside || z > 0.012) P.armed = true;                                   // (lifted off: ready to press again)
  if (inside && z > 0.005 && z < 0.09) P.lock = spotAt(P, x, y, slop); else if (!inside || z >= 0.09) P.lock = null;
  if (inside && z < 0.09 && z > -0.03) { P.dot.visible = true; P.dot.position.set(_pl.x, _pl.y, 0.0022); P.dot.scale.setScalar((z > 0 ? 1 + z*25 : 1)/k);
    const s = P.lock; if (s) { P.hi.visible = true; P.hi.scale.set(s.w/P.W*P.w, s.h/P.H*P.h, 1); P.hi.position.set(((s.x + s.w/2)/P.W - 0.5)*P.w, (0.5 - (s.y + s.h/2)/P.H)*P.h, 0.0014); } }
  if (inside && P.armed && P.cool <= 0 && z < 0.005 && z > -0.06 && P.lastZ >= 0.005) {
    P.armed = false; P.cool = 0.16; pulse(hands[ti], 0.5, 25); const s = P.lock; let px = x, py = y;
    if (s && x > s.x - 45 && x < s.x + s.w + 45 && y > s.y - 45 && y < s.y + s.h + 45) { px = s.x + s.w/2; py = s.y + s.h/2; } panelHit(P, px, py, slop); }
  P.lastZ = z;
}
// a click on a computer: what's under the crosshair
function panelClick(P) {
  if (!P.g.visible) return false; _ray.setFromCamera({ x: 0, y: 0 }, camera); _ray.far = 3; const h = _ray.intersectObject(P.face, false)[0]; if (!h) return false;
  return panelHit(P, h.uv.x*P.W, (1 - h.uv.y)*P.H);
}
// drawing helpers: a rounded button that's also a touch spot
function pBtn(P, x, y, w, h, label, fn, o = {}) {
  const X = P.x; X.fillStyle = o.bg || '#2c3350'; X.beginPath(); X.roundRect(x, y, w, h, o.r ?? 22); X.fill(); if (o.ring) { X.lineWidth = 4; X.strokeStyle = o.ring; X.stroke(); }
  X.fillStyle = o.fg || '#fff'; X.textAlign = o.al || 'center'; X.textBaseline = 'middle'; fitText(X, label, w - 24, o.size || 34, o.font || '900 {s}px Nunito, sans-serif'); X.fillText(label, o.al === 'left' ? x + 20 : x + w/2, y + h/2 + 2);
  if (fn) P.spots.push({ x, y, w, h, fn });
}
function pText(P, t, x, y, size, col = '#fff', al = 'left', max = 0, font = '800 {s}px Nunito, sans-serif') { const X = P.x; X.fillStyle = col; X.textAlign = al; X.textBaseline = 'middle'; if (max) fitText(X, t, max, size, font); else X.font = font.replace('{s}', size); X.fillText(t, x, y); }
function wrapText(P, t, x, y, w, size, col, lh = 1.25, maxL = 6) { const X = P.x; X.font = '700 ' + size + 'px Nunito, sans-serif'; X.fillStyle = col; X.textAlign = 'left'; X.textBaseline = 'middle'; const words = t.split(' '); let line = '', n = 0; for (const wd of words) { const tt = line ? line + ' ' + wd : wd; if (X.measureText(tt).width > w && line) { X.fillText(line, x, y + n*size*lh); line = wd; if (++n >= maxL) return n; } else line = tt; } if (line) X.fillText(line, x, y + n*size*lh); return n + 1; }
// =====================================================================================================================
// THE PHONE
// =====================================================================================================================
const PHONE = makePanel(0.13, 0.24, 520);
PHONE.app = 'HOME'; PHONE.zoom = 0; PHONE.open = false; PHONE.t = 0; PHONE.scroll = 0; PHONE.code = '';
const APPS = [['DISPATCH', '#d83a2a', '🚨'], ['MAP', '#2a8a5a', '🗺'], ['HERO', '#2a5ad8', '🦸'], ['NEWS', '#c8a020', '📰'], ['MESSAGES', '#7a3ad8', '💬'], ['ROOM', '#2a9ab8', '👥'], ['SETTINGS', '#5a5a6a', '⚙'], ['MISSIONS', '#c86a2a', '⭐'], ['LEADERBOARD', '#b8902a', '🏆']];
let WAYPOINT = null;
// leaving a room takes two touches (so a stray finger never throws you out), and you can always go back where you were
const phoneAsk = (k, go) => () => { if (PHONE.ask === k && performance.now() < PHONE.askT) { PHONE.ask = null; PHONE.prev = { name: roomName, pub: matching || /^PUBLIC/i.test(roomName) ? pubNow : 0 }; go(); } else { PHONE.ask = k; PHONE.askT = performance.now() + 3000; setTimeout(() => { if (performance.now() >= PHONE.askT) PHONE.ask = null; phoneDirty = true; }, 3100); } };
function drawPhone() {
  const P = PHONE, X = P.x, W = P.W, H = P.H; P.spots = []; P.dirty = false;
  X.fillStyle = '#0d1018'; X.fillRect(0, 0, W, H);
  const g = X.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1c2440'); g.addColorStop(1, '#0d1018'); X.fillStyle = g; X.fillRect(0, 0, W, H);
  // the status bar
  const d = new Date(); pText(P, d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0'), 30, 30, 26, '#cfd8ff');
  pText(P, '♥ ' + Math.round(ME.hp), 150, 30, 26, ME.hp > 35 ? '#7aff9a' : '#ff6a5a');
  pText(P, (roomName || 'OFFLINE') + ' · ' + (peers.size + 1) + '/' + MAX_PLAYERS, W - 30, 30, 22, '#cfd8ff', 'right', 300);
  const app = P.app;
  if (app !== 'HOME') { pBtn(P, 12, 52, 130, 72, '◀', () => { P.app = app === 'CODE' ? 'ROOM' : 'HOME'; P.scroll = 0; }, { bg: '#3a4a8a', size: 44 }); pText(P, app === 'CODE' ? 'ROOM CODE' : app, W/2 + 60, 88, 42, '#fff', 'center', W - 200, '{s}px Bangers, Impact, sans-serif'); }
  const y0 = app === 'HOME' ? 56 : 138;
  if (app === 'HOME') {
    const H0 = HERO_BY[ME.hero]; X.fillStyle = ME.suited ? H0.col : '#3a4060'; X.beginPath(); X.roundRect(14, y0, W - 28, 142, 26); X.fill();
    pText(P, ME.suited ? H0.name : myName, 44, y0 + 46, 50, '#fff', 'left', W - 90, '{s}px Bangers, Impact, sans-serif');
    pText(P, (ME.suited ? 'ON DUTY' : 'OFF DUTY · ' + H0.name) + ' · LV ' + myLevel(), 44, y0 + 96, 24, '#ffffffcc', 'left', W - 90);
    pText(P, 'IDENTITY: ' + (ME.known ? 'EXPOSED' : ME.heat > 60 ? 'IN DANGER' : ME.heat > 25 ? 'RUMOURS' : 'SECRET'), 44, y0 + 128, 22, ME.known || ME.heat > 60 ? '#ffb0a0' : '#c0ffd0');
    APPS.forEach(([n, c, ic], i) => { const cx = 14 + (i % 3)*167, cy = y0 + 156 + Math.floor(i/3)*196; const unread = n === 'MESSAGES' ? INBOX.filter(m => !m.read).length : n === 'DISPATCH' ? EMS.list.filter(e => !e.done).length : 0;
      pBtn(P, cx, cy, 158, 152, ic, () => { P.app = n; P.scroll = 0; if (n === 'MESSAGES') for (const m of INBOX) m.read = true; }, { bg: c, size: 84, font: '{s}px sans-serif', r: 30 });
      pText(P, n, cx + 79, cy + 172, 26, '#dfe6ff', 'center', 158); if (unread) { X.fillStyle = '#ff3a2a'; X.beginPath(); X.arc(cx + 136, cy + 20, 24, 0, 7); X.fill(); pText(P, String(unread), cx + 136, cy + 21, 30, '#fff', 'center'); } });
    const sure = performance.now() < homeArm; pBtn(P, 14, H - 152, W - 28, 96, ME.atHome ? "YOU'RE HOME" : sure ? 'TOUCH AGAIN TO GO HOME' : '🏠  GO HOME', ME.atHome ? null : () => { goHomeAsk(); setTimeout(() => { phoneDirty = true; }, 2600); }, { bg: ME.atHome ? '#3a4060' : sure ? '#c87a10' : '#e0b000', fg: ME.atHome || sure ? '#fff' : '#1a1400', size: 42 });
    pText(P, 'Aunt Odette suspects you: ' + Math.round(AUNT.sus) + '%', W/2, H - 28, 22, '#9aa6d0', 'center', W - 40);
  }
  if (app === 'DISPATCH') {
    const L = EMS.list.filter(e => !e.done).sort((a, b) => a.p.distanceTo(HEAD) - b.p.distanceTo(HEAD));
    if (!L.length) wrapText(P, 'All quiet in the city. Emergencies come up all the time; this buzzes when one does.', 30, y0 + 40, W - 60, 28, '#cfd8ff');
    L.slice(0, 4).forEach((e, i) => { const y = y0 + 4 + i*198, d = Math.round(e.p.distanceTo(HEAD)), on = WAYPOINT === e;
      X.fillStyle = on ? '#4a1a1a' : '#1e2440'; X.beginPath(); X.roundRect(14, y, W - 28, 188, 20); X.fill();
      pText(P, e.title, 40, y + 32, 34, '#ff7a6a', 'left', W - 200, '{s}px Bangers, Impact, sans-serif'); pText(P, d + ' m', W - 40, y + 32, 26, '#fff', 'right');
      pText(P, e.where, 40, y + 72, 22, '#cfd8ff', 'left', W - 80);
      pBtn(P, 26, y + 96, W - 52, 82, on ? 'GUIDING YOU THERE ✓' : 'SHOW ME THE WAY', () => { WAYPOINT = on ? null : e; }, { bg: on ? '#2a8a4a' : '#3a4a8a', size: 34, r: 18 }); });
  }
  if (app === 'LEADERBOARD') {
    pText(P, 'EVERYONE IN ' + (roomName || 'THIS LOBBY'), 30, y0 + 20, 22, '#9aa6d0', 'left', W - 60);
    leaders().slice(0, 10).forEach((e, i) => { const y = y0 + 50 + i*72, Hh = HERO_BY[e.hero] || HEROES[0]; X.fillStyle = e.me ? '#2a2a14' : '#1e2440'; X.beginPath(); X.roundRect(20, y, W - 40, 62, 14); X.fill();
      pText(P, '#' + (i + 1), 40, y + 31, 30, i < 3 ? ['#ffd447', '#d8d8e0', '#d8925a'][i] : '#8a94b8', 'left', 0, '{s}px Bangers, Impact, sans-serif'); pText(P, Hh.name + (e.me ? ' (you)' : ''), 100, y + 31, 28, Hh.col, 'left', W - 240, '{s}px Bangers, Impact, sans-serif'); pText(P, 'LV ' + e.lv, W - 40, y + 31, 28, '#fff', 'right'); });
  }
  if (app === 'MISSIONS') {
    pText(P, 'Finish one for renown; a new one takes its place.', 30, y0 + 20, 22, '#9aa6d0', 'left', W - 60);
    MISSIONS.forEach((m, i) => { const y = y0 + 50 + i*170, done = m.p >= m.n; X.fillStyle = done ? '#1a4a2a' : '#1e2440'; X.beginPath(); X.roundRect(20, y, W - 40, 150, 22); X.fill();
      pText(P, (done ? '✓ ' : '') + m.t.toUpperCase(), 40, y + 36, 32, done ? '#7aff9a' : '#ffd040', 'left', W - 80, '{s}px Bangers, Impact, sans-serif');
      X.fillStyle = '#ffffff22'; X.fillRect(40, y + 74, W - 80, 22); X.fillStyle = done ? '#3ad06a' : '#ffb020'; X.fillRect(40, y + 74, (W - 80)*Math.min(1, m.p/m.n), 22);
      pText(P, m.p + ' / ' + m.n + '   ·   +' + m.xp + ' RENOWN', 40, y + 124, 24, '#cfd8ff', 'left', W - 80); });
  }
  if (app === 'MAP') {
    const mx = 20, my = y0, mw = W - 40, mh = H - y0 - 30, cx = HEAD.x, cz = HEAD.z, S = 0.55 + PHONE.zoom*0.5, X0 = mx + mw/2, Z0 = my + mh/2;
    X.save(); X.beginPath(); X.roundRect(mx, my, mw, mh, 20); X.clip(); X.fillStyle = '#2a4a6a'; X.fillRect(mx, my, mw, mh);
    for (const b of CITY.blocks) { const x = X0 + (b.cx - 35 - cx)*S, y = Z0 + (b.cz - 35 - cz)*S; X.fillStyle = b.d === 'park' ? '#4a7a3a' : b.sp === 'homes' ? '#c8a040' : b.d === 'down' ? '#8a909a' : '#b0a898'; X.fillRect(x, y, 70*S, 70*S); }
    X.fillStyle = '#3a6a9a'; X.fillRect(mx, Z0 + (CITY.SEA_Z - cz)*S, mw, mh);
    X.font = '800 16px Nunito, sans-serif'; X.fillStyle = '#fff'; X.textAlign = 'center'; for (const l of CITY.landmarks) { const x = X0 + (l.x - cx)*S, y = Z0 + (l.z - cz)*S; if (x > mx && x < mx + mw && y > my && y < my + mh) X.fillText(l.n, x, y); }
    for (const e of EMS.list) if (!e.done) { X.fillStyle = '#ff2a1a'; X.beginPath(); X.arc(X0 + (e.p.x - cx)*S, Z0 + (e.p.z - cz)*S, 9, 0, 7); X.fill(); }
    for (const p of peers.values()) if (p.has) { X.fillStyle = p.suited ? HERO_BY[p.hero].col : '#ffffff'; X.beginPath(); X.arc(X0 + (p.head.x - cx)*S, Z0 + (p.head.z - cz)*S, 7, 0, 7); X.fill(); }
    const H0 = myHome(); if (H0) { X.fillStyle = '#ffe060'; X.font = '28px sans-serif'; X.fillText('🏠', X0 + (H0.B.x0 - cx)*S, Z0 + (H0.B.z0 - cz)*S); }
    lookDir(tB); const a = Math.atan2(tB.x, -tB.z); X.save(); X.translate(X0, Z0); X.rotate(a); X.fillStyle = '#2aa0ff'; X.beginPath(); X.moveTo(0, -16); X.lineTo(11, 12); X.lineTo(0, 6); X.lineTo(-11, 12); X.closePath(); X.fill(); X.strokeStyle = '#fff'; X.lineWidth = 3; X.stroke(); X.restore();
    X.restore(); pBtn(P, W - 124, y0 + 10, 96, 96, '+', () => { PHONE.zoom = Math.min(3, (PHONE.zoom || 0) + 1); }, { bg: '#000a', size: 60 }); pBtn(P, W - 124, y0 + 116, 96, 96, '−', () => { PHONE.zoom = Math.max(0, (PHONE.zoom || 0) - 1); }, { bg: '#000a', size: 60 });
  }
  if (app === 'HERO') {
    const H0 = HERO_BY[ME.hero], L = myLevel(), into = ME.xp - xpFor(L), need = L >= MAX_LEVEL ? 1 : xpFor(L + 1) - xpFor(L);
    pText(P, H0.name, 30, y0 + 30, 50, H0.col, 'left', W - 60, '{s}px Bangers, Impact, sans-serif'); pText(P, H0.power + ' · ' + H0.suits[suitOf(ME.hero)].n, 30, y0 + 74, 24, '#cfd8ff', 'left', W - 60);
    pText(P, 'RENOWN LEVEL ' + L, 30, y0 + 118, 30, '#fff'); X.fillStyle = '#2a3050'; X.fillRect(30, y0 + 140, W - 60, 18); X.fillStyle = '#ffd040'; X.fillRect(30, y0 + 140, (W - 60)*clamp(into/need, 0, 1), 18);
    pText(P, 'PEOPLE SAVED: ' + ME.saves, 30, y0 + 186, 24, '#cfd8ff');
    pText(P, 'HOW TO USE YOUR POWERS', 30, y0 + 226, 26, H0.col, 'left', W - 60, '{s}px Bangers, Impact, sans-serif'); let y = y0 + 250;
    for (const [doIt, get] of H0.how || []) { X.fillStyle = '#1e2440'; X.beginPath(); X.roundRect(20, y, W - 40, 78, 14); X.fill(); pText(P, doIt, 34, y + 24, 19, '#cfd8ff', 'left', W - 68); pText(P, '→ ' + get, 34, y + 56, 23, '#fff', 'left', W - 68); y += 86; }
    wrapText(P, 'SUIT UP: grip both hands at your chest, then pull them apart. Change out of sight, or people work out who you are.', 30, y + 14, W - 60, 18, '#9aa6d0', 1.25, 3);
    pBtn(P, 14, H - 92, W - 28, 80, 'SHOW THE GUIDE IN FRONT OF ME', () => showGuide(true), { bg: '#3a4a8a', size: 28, r: 18 });
  }
  if (app === 'NEWS') {
    pText(P, 'CALLOWAY 9 NEWS', 30, y0 + 24, 34, '#ff5a4a', 'left', 0, '{s}px Bangers, Impact, sans-serif'); let y = y0 + 70;
    if (!NEWS.length) wrapText(P, 'No news yet. Make some.', 30, y, W - 60, 26, '#cfd8ff');
    for (const n of NEWS.slice(0, 7)) { if (y > H - 60) break; X.fillStyle = n.k === 'id' ? '#3a1a2a' : '#1e2440'; const lines = Math.min(3, Math.ceil(X.measureText(n.t).width/(W - 90)) + 1); X.beginPath(); X.roundRect(20, y - 24, W - 40, lines*30 + 24, 14); X.fill(); wrapText(P, n.t, 36, y, W - 72, 24, '#fff', 1.25, 3); y += lines*30 + 36; }
  }
  if (app === 'MESSAGES') {
    let y = y0 + 20; if (!INBOX.length) wrapText(P, 'Nothing yet.', 30, y, W - 60, 26, '#cfd8ff');
    for (const m of INBOX.slice(PHONE.scroll, PHONE.scroll + 7)) { if (y > H - 150) break; const col = { em: '#ff7a6a', id: '#ffb0d0', level: '#ffd040', xp: '#ffd040', bad: '#ff8a7a', staff: '#ffd34a', home: '#c8e0a0' }[m.k] || '#cfd8ff'; const n = wrapText(P, m.t, 34, y, W - 68, 22, col, 1.25, 3); y += n*28 + 22; X.fillStyle = '#ffffff18'; X.fillRect(30, y - 14, W - 60, 2); }
    pBtn(P, 14, H - 104, (W - 42)/2, 92, '▲', () => { PHONE.scroll = Math.max(0, PHONE.scroll - 5); }, { bg: '#2a3050' }); pBtn(P, 28 + (W - 42)/2, H - 104, (W - 42)/2, 92, '▼', () => { PHONE.scroll = Math.min(Math.max(0, INBOX.length - 5), PHONE.scroll + 5); }, { bg: '#2a3050' });
  }
  if (app === 'ROOM') {
    pText(P, 'YOU ARE IN', 30, y0 + 20, 22, '#9aa6d0'); pText(P, roomName || 'NOT CONNECTED', 30, y0 + 58, 40, '#fff', 'left', W - 60, '{s}px Bangers, Impact, sans-serif');
    let y = y0 + 96; const list = [[myName + ' (you)', ME.suited ? HERO_BY[ME.hero].col : '#fff'], ...[...peers.values()].map(p => [(p.owner ? '★ ' : p.admin ? '◆ ' : '') + (p.suited ? HERO_BY[p.hero].name + (p.known ? ' (' + p.name + ')' : '') : p.name), p.suited ? HERO_BY[p.hero].col : '#fff'])];
    for (const [n, c] of list.slice(0, 9)) { pText(P, '• ' + n, 36, y, 26, c, 'left', W - 70); y += 34; } if (list.length > 9) pText(P, '+' + (list.length - 9) + ' more', 36, y, 24, '#9aa6d0');
    y = H - 360; pBtn(P, 14, y, W - 28, 106, 'TYPE A ROOM CODE', () => { P.app = 'CODE'; }, { bg: '#2a8a4a', size: 44 });
    pBtn(P, 14, y + 120, W - 28, 106, PHONE.ask === 'pub' ? 'TOUCH AGAIN TO JOIN' : 'JOIN A PUBLIC LOBBY', phoneAsk('pub', () => joinPublic()), { bg: PHONE.ask === 'pub' ? '#c87a10' : '#2a5ad8', size: 40 });
    if (PHONE.prev && PHONE.prev.name && PHONE.prev.name !== roomName) pBtn(P, 14, y + 240, W - 28, 100, '◀ BACK TO ' + PHONE.prev.name, () => { const v = PHONE.prev; PHONE.prev = null; if (v.pub) joinPublic(v.pub); else switchRoom(v.name); }, { bg: '#5a3a8a', size: 34 });
  }
  if (app === 'CODE') {   // six big keys across, the whole width of the screen
    X.fillStyle = '#05070c'; X.beginPath(); X.roundRect(14, y0, W - 28, 84, 18); X.fill(); X.lineWidth = 4; X.strokeStyle = '#ffd040'; X.stroke();
    pText(P, PHONE.code || 'TYPE THE CODE', W/2, y0 + 44, PHONE.code ? 60 : 34, PHONE.code ? '#ffd040' : '#6a7090', 'center', W - 60);
    const keys = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', kw = (W - 28 + 8)/6, kh = 95;
    for (let i = 0; i < keys.length; i++) pBtn(P, 14 + (i % 6)*kw, y0 + 96 + Math.floor(i/6)*kh, kw - 8, kh - 8, keys[i], () => { if (PHONE.code.length < 10) PHONE.code += keys[i]; }, { bg: i < 26 ? '#34407a' : '#2a5a6a', size: 56, r: 14 });
    const y = y0 + 96 + 6*kh + 4; pBtn(P, 14, y, 150, H - y - 14, '⌫', () => { PHONE.code = PHONE.code.slice(0, -1); }, { bg: '#8a2a2a', size: 60 });
    pBtn(P, 176, y, W - 190, H - y - 14, PHONE.ask === 'code' ? 'TOUCH AGAIN' : 'JOIN', phoneAsk('code', () => { if (PHONE.code) switchRoom(PHONE.code); P.app = 'ROOM'; }), { bg: PHONE.ask === 'code' ? '#c87a10' : '#2a8a4a', size: 52 });
  }
  if (app === 'SETTINGS') {
    let y = y0 + 10; const row = (label, val, fn) => { pBtn(P, 14, y, W - 28, 118, label + ': ' + val, fn, { bg: '#2c3560', al: 'left', size: 36 }); y += 132; };
    row('TURNING', turnMode === 'snap' ? 'SNAP ' + snapDeg + '°' : turnMode === 'smooth' ? 'SMOOTH' : 'OFF', () => { turnMode = turnMode === 'snap' ? (snapDeg === 45 ? 'smooth' : (snapDeg = 45, store('cc_snap', '45'), 'snap')) : turnMode === 'smooth' ? 'none' : (snapDeg = 30, store('cc_snap', '30'), 'snap'); store('cc_turn', turnMode); });
    row('VOICE CHAT', micWanted ? (micStream ? (micMuted ? 'MUTED' : 'ON') : micError || 'STARTING') : 'OFF', () => setMicWanted(!micWanted));
    row('VOLUME', Math.round((master?.gain.value ?? 0.9)*100) + '%', () => { if (!master) return; let v = master.gain.value + 0.2; if (v > 1.05) v = 0.2; master.gain.value = v; store('cc_vol', String(v)); });
    row('TIME OF DAY', timeMode.toUpperCase(), () => { timeMode = timeMode === 'live' ? 'day' : timeMode === 'day' ? 'night' : 'live'; store('cc_time', timeMode); forceShadow(); });
    row('NAME', myName, () => { myName = NAMES[(NAMES.indexOf(myName) + 1) % NAMES.length] || NAMES[0]; store('cc_name', myName); netProfile?.(); });
    pText(P, 'METAHUMAN ' + BUILD, W/2, H - 30, 20, '#6a7090', 'center');
  }
  P.tex.needsUpdate = true;
}
// going home is two taps (so you don't by accident)
let homeArm = 0; function goHomeAsk() { if (performance.now() < homeArm) { homeArm = 0; goHome(); notify('You went home.', 'home'); } else { homeArm = performance.now() + 2500; notify('Touch GO HOME again to go home.', 'home'); } }
// ----- THE COMPUTER: the old phone's screen, now a tall monitor on the desk in your room (see the house). Touch it with either forefinger -----
const _hp = new V3(), _hd = new V3(), _hf = new V3(), _hr = new V3();
// ----- YOUR PHONE: the same screen, in a case the colour of your hero, worn in a pocket on your left hip. Put a hand there and hold
// the grip: it comes out and stays in that hand for as long as you hold on. Let go and it's back in your pocket. The screen only ever
// answers a finger while it's in your hand, and a hand that's busy with the phone doesn't set off your powers -----
const CELL = (() => {
  const w = 0.185, h = w*PHONE.H/PHONE.W, g = new THREE.Group(), caseM = new THREE.MeshLambertMaterial({ color: '#2a5ad8' });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: PHONE.tex, toneMapped: false, fog: false }));
  const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.016, h + 0.016, 0.012).translate(0, 0, -0.0068), caseM); g.add(back, face); g.visible = false; scene.add(g);
  return { g, face, caseM, w, h, W: PHONE.W, H: PHONE.H, cool: 0, held: -1, pend: -1, pendT: 0, near: false, get spots() { return PHONE.spots; }, set dirty(v) { PHONE.dirty = v; }, get dirty() { return PHONE.dirty; } };
})();
const _cp = new V3(), _cq = new Q4(), _co = new THREE.Object3D(), POCKET_K = 0.42;
function pocketAt(out) {   // your left hip, a little in front (it goes with your body, not with where you look up or down)
  headWorld(out); const up = rigUp(_hr); lookDir(_hf); _hf.addScaledVector(up, -_hf.dot(up)); if (_hf.lengthSq() < 0.01) _hf.set(0, 0, -1).applyQuaternion(rig.quaternion); _hf.normalize();
  const k = rig.scale.y; out.addScaledVector(up, -0.56*k).addScaledVector(_hf, 0.1*k); _hf.cross(up); return out.addScaledVector(_hf, -0.2*k);   // (_hf is now your right)
}
function cellTick(dt) {
  const C = CELL; if (!started || !mode || ME.ko) { C.held = C.pend = -1; C.g.visible = false; for (const h of hands) h.mute = false; return; }
  pocketAt(_cp);
  if (mode === 'desk') { if (deskPress('KeyP')) { C.held = C.held < 0 ? 0 : -1; C.fresh = true; } }
  else {
    if (C.held >= 0) { const h = hands[C.held]; if (!h.ctrl || h.lost || h.rawGrip < 0.3) { C.held = -1; sfx('off', h.pos, 0.6); } }
    if (C.pend >= 0) { const h = hands[C.pend], o = hands[1 - C.pend]; C.pendT += dt; if (h.rawGrip < 0.4 || o.rawGrip > 0.4) C.pend = -1; else if (C.pendT > 0.09) { C.held = C.pend; C.pend = -1; C.fresh = true; PHONE.dirty = true; sfx('on', h.pos, 0.7); pulse(h, 0.7, 50); } }
    let near = false; if (C.held < 0 && C.pend < 0) for (const h of hands) { if (!h.ctrl || h.lost || PW.held[h.i] || PW.line[h.i] || PW.grab?.[h.i]) continue;
      const on = h.pos.distanceTo(_cp) < 0.16*rig.scale.y; if (on) { near = true; if (!C.near) pulse(h, 0.25, 15); if (h.rawGrip > 0.6 && !(h.prevRaw > 0.6) && hands[1 - h.i].rawGrip < 0.4) { C.pend = h.i; C.pendT = 0; break; } } }
    C.near = near;
    for (const h of hands) { h.prevRaw = h.rawGrip; const tap = C.held >= 0 && h.i !== C.held && !PW.line[h.i] && !PW.held[h.i] && h.pos.distanceTo(C.g.position) < 0.36*rig.scale.y;
      if (h.i === C.held || h.i === C.pend || tap) h.mute = true; else if (h.mute && !(h.rawGrip > 0.3) && !(h.rawTrig > 0.3)) h.mute = false;
      if (h.mute) { h.grip = 0; h.trig = 0; } }
  }
  cellPlace(dt);
}
function cellPlace(dt) {
  const C = CELL, k = rig.scale.x; C.g.visible = true; C.caseM.color.set(ME.suited ? HERO_BY[ME.hero].col : '#2a2e3a');
  if (C.held >= 0) {   // out: it stands up out of your fist and turns to face you, whichever way your wrist is
    const h = hands[C.held]; _co.up.copy(rigUp(_hr)); headWorld(_hd); _co.position.copy(h.pos).addScaledVector(_hr, 0.185*k); if (mode === 'desk') { lookDir(_hf); _co.position.copy(_hd).addScaledVector(_hf, 0.36); } _co.lookAt(_hd);
    C.g.position.copy(_co.position); if (C.fresh) { C.g.quaternion.copy(_co.quaternion); C.fresh = false; } else C.g.quaternion.slerp(_co.quaternion, 1 - Math.exp(-9*dt)); C.g.scale.setScalar(k);
  } else { pocketAt(_cp); C.g.position.copy(_cp); _co.up.copy(rigUp(_hr)); _co.position.copy(_cp); _co.lookAt(_hd.copy(_cp).addScaledVector(_hf, -1)); C.g.quaternion.copy(_co.quaternion); C.g.scale.setScalar(POCKET_K*k*(C.near ? 1.15 : 1)); }
  C.g.updateMatrixWorld(true);
}
onTick(5, cellTick);
PHONE.held = -1;
function phoneTick(dt) {
  const comp = !!HOME_UI?.g.visible && PHONE.g.parent === HOME_UI.g; PHONE.g.visible = comp; if (!comp && PHONE.dot) PHONE.dot.visible = PHONE.hi.visible = false;
  headWorld(_hp); const near = comp && _hp.distanceTo(PHONE.g.getWorldPosition(_hd)) < 4, held = CELL.held, on = near || held >= 0; PHONE.open = on;
  PHONE.redrawT = (PHONE.redrawT || 0) - dt;
  if (on && (PHONE.dirty || phoneDirty || PHONE.redrawT <= 0)) { phoneDirty = false; PHONE.redrawT = PHONE.app === 'MAP' ? 0.2 : 1; drawPhone(); }
  // the computer: (whichever forefinger is nearer the screen does the touching)
  if (near) panelTick(PHONE, dt, mode === 'vr' && tipW[0].distanceTo(_hd) < tipW[1].distanceTo(_hd) ? 0 : 1); else if (PHONE.dot) PHONE.dot.visible = PHONE.hi.visible = false;
  // the phone: only while it's in your hand, only your other hand's finger, and only a finger that's tapping (an arm swinging past is running)
  if (held >= 0) { const o = hands[1 - held], swing = _hf.copy(o.vel).sub(hands[held].vel).length() > 1.8; panelTick(CELL, dt, 1 - held); if (swing) { CELL.armed = false; CELL.lastZ = -1; } }
  else if (CELL.dot) { CELL.dot.visible = CELL.hi.visible = false; CELL.lastZ = -1; CELL.armed = false; }
}
onTick(61, phoneTick);
// ----- MESSAGES as they come in: a small card that pops up low in front of you for a few seconds (out in the city there's no screen) -----
const TOAST = makePanel(0.46, 0.15, 920); TOAST.t = 0;
function showToast(m) {
  const P = TOAST, X = P.x, W = P.W, H = P.H, col = { em: '#ff7a6a', id: '#ffb0d0', level: '#ffd040', xp: '#ffd040', bad: '#ff8a7a', home: '#9ae8ff', hero: '#9ae8ff', net: '#9aa6d0' }[m.k] || '#ffffff';
  X.clearRect(0, 0, W, H); X.fillStyle = '#0d1018e0'; X.beginPath(); X.roundRect(0, 0, W, H, 30); X.fill(); X.fillStyle = col; X.fillRect(0, 0, 14, H);
  wrapText(P, m.t, 34, 38, W - 60, 27, '#ffffff', 1.2, 6); P.tex.needsUpdate = true; P.t = Math.min(9, 3.5 + m.t.length/40); P.place = true;
}
onTick(63, dt => {
  const P = TOAST; if (P.t <= 0) { P.g.visible = false; return; } P.t -= dt;
  headWorld(_hp); lookDir(_hf); _hf.y = 0; if (_hf.lengthSq() < 1e-4) _hf.set(0, 0, -1); _hf.normalize();
  _hd.copy(_hp).addScaledVector(_hf, 0.8).setY(_hp.y - 0.32); if (P.place) { P.g.position.copy(_hd); P.place = false; } else P.g.position.lerp(_hd, 1 - Math.exp(-4*dt));
  P.g.lookAt(_hp); P.g.visible = !ME.ko;
});
// ----- the POWER GUIDE: a card that floats in front of you when you become a hero or suit up (the first few times), and on your phone -----
const GUIDE = makePanel(0.56, 0.5, 700); GUIDE.t = 0; GUIDE.hero = null;
function drawGuide() {
  const P = GUIDE, X = P.x, W = P.W, Hh = HERO_BY[ME.hero]; P.dirty = false; P.spots = [];
  X.fillStyle = '#0d1018ee'; X.fillRect(0, 0, W, P.H); X.fillStyle = Hh.col; X.fillRect(0, 0, W, 14);
  pText(P, Hh.name, 30, 62, 58, Hh.col, 'left', W - 260, '{s}px Bangers, Impact, sans-serif'); pText(P, 'POWER GUIDE', W - 30, 62, 30, '#9aa6d0', 'right', 220, '{s}px Bangers, Impact, sans-serif');
  const L = Hh.how || [], rh = Math.min(104, (P.H - 150)/Math.max(1, L.length)); let y = 108;
  for (const [doIt, get] of L) { X.fillStyle = '#1e2440'; X.beginPath(); X.roundRect(20, y, W - 40, rh - 10, 16); X.fill(); pText(P, doIt, 40, y + rh*0.3, 26, '#cfd8ff', 'left', W - 80); pText(P, '→ ' + get, 40, y + rh*0.66, 32, '#fff', 'left', W - 80, '900 {s}px Nunito, sans-serif'); y += rh; }
  pText(P, 'It\'s on your phone too (the HERO app)', W/2, P.H - 22, 20, '#7a86b0', 'center', W - 40); P.tex.needsUpdate = true;
}
function showGuide(force) {
  const k = 'cc_guide_' + ME.hero, n = +(stored(k) || 0); if (!force && n >= 3) return; store(k, String(n + 1));
  GUIDE.t = 14; GUIDE.hero = null; GUIDE.place = true;
}
onTick(62, (dt) => {
  if (GUIDE.t <= 0) { GUIDE.g.visible = false; return; } GUIDE.t -= dt;
  if (GUIDE.hero !== ME.hero) { GUIDE.hero = ME.hero; drawGuide(); }
  // floats a little below eye level, about an arm and a half ahead; it drifts to stay in front of you as you turn
  headWorld(_hp); lookDir(_hf); _hf.y = 0; if (_hf.lengthSq() < 1e-4) _hf.set(0, 0, -1); _hf.normalize();
  _hd.copy(_hp).addScaledVector(_hf, 0.95).setY(_hp.y - 0.12);
  if (GUIDE.place) { GUIDE.g.position.copy(_hd); GUIDE.place = false; } else GUIDE.g.position.lerp(_hd, 1 - Math.exp(-2*dt));
  GUIDE.g.lookAt(_hp); GUIDE.g.visible = !ME.ko; GUIDE.face.material.opacity = 1;
});
// your phone buzzes when something comes in
onNotify = m => { phoneDirty = true; if (started) { showToast(m); pulse(hands[1], m.k === 'em' || m.k === 'bad' ? 0.9 : 0.4, m.k === 'em' ? 160 : 60); if (m.k !== 'xp') sfx('buzz', null, 0.6); } };
// ----- the way to an emergency: a column of light in the world, not an arrow on your face -----
const BEACON = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 400, 12, 1, true).translate(0, 200, 0), new THREE.MeshBasicMaterial({ color: '#ff3a2a', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
BEACON.visible = false; scene.add(BEACON);
// ----- THE WAY HOME: a yellow column of light over Calloway House whenever you're out (GO HOME is on your phone; desk: H twice) -----
const HOME_BEACON = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 400, 12, 1, true).translate(0, 200, 0), new THREE.MeshBasicMaterial({ color: '#ffd800', transparent: true, opacity: 0.4, toneMapped: false, depthWrite: false, side: THREE.DoubleSide, fog: false }));
HOME_BEACON.visible = false; scene.add(HOME_BEACON);
const homeDoorAt = out => { const H = myHome() || HOMES[0]; if (!H) return null; const F = homeFrame(H.B), [x, z] = F.at(F.mid, -1.5); return out.set(x, 0, z); };
const _wd = new V3(), _wb = new V3();
onTick(35, (dt, at) => {
  const door = homeDoorAt(_wb); const out = !!door && started && !ME.atHome;
  HOME_BEACON.visible = out && door.distanceTo(_wd.set(at.x, 0, at.z)) > 25; if (HOME_BEACON.visible) { HOME_BEACON.position.copy(door); const s = Math.max(1, _wd.distanceTo(door)/90); HOME_BEACON.scale.set(s, 1, s); HOME_BEACON.material.opacity = 0.4 + Math.sin(performance.now()/450)*0.06; }
  if (mode === 'desk' && deskPress('KeyH') && started && !ME.ko) goHomeAsk();
});
// (the nearest emergency always has its column of light, unless you picked one on your phone)
onTick(34, (dt, at) => { if (WAYPOINT && (WAYPOINT.done || !EMS.list.includes(WAYPOINT))) WAYPOINT = null; let WP = WAYPOINT; if (!WP) { let bd = 1e9; for (const e of EMS.list) if (!e.done) { const d = e.p.distanceTo(at); if (d < bd) { bd = d; WP = e; } } } BEACON.visible = !!WP && WP.p.distanceTo(at) > 12; if (WP) { BEACON.position.copy(WP.p).setY(0); BEACON.material.opacity = 0.16 + Math.sin(performance.now()/300)*0.06; } });
// ----- you, in your own body. In first person you see your own arms and hands, exactly where your controllers are (your hands stop
// at walls, like they do for everyone else); your head and body would only get in your eyes, so they're drawn just in the mirror -----
const SELF_P = { head: new V3(), hq: new Q4(), hand: [new V3(), new V3()], handQ: [new Q4(), new Q4()], grip: [0, 0], trig: [0, 0], vel: new V3(), fly: 0, claws: false };
onTick(60, (dt, at) => {
  if (!SELF) return; const P = SELF_P; P.head.copy(at); P.big = (rig.scale.x - 1)/(GIANT - 1); camera.getWorldQuaternion(P.hq); P.vel.copy(vel); P.fly = PW.fly ? 1 : 0; P.claws = !!PW.claws;
  for (const i of [0, 1]) { const h = hands[i], live = mode === 'vr' && h.ctrl && !h.lost;
    P.hand[i].copy(live ? h.last : h.pos); if (live) h.ctrl.getWorldQuaternion(P.handQ[i]); else P.handQ[i].copy(P.hq);
    P.grip[i] = mode === 'vr' ? (CELL.held === i ? 0.55 : h.rawGrip || 0) : 0.85; P.trig[i] = mode === 'vr' ? (CELL.held === i ? 0.35 : h.rawTrig || 0) : 0.6; }
  P.T = FLIP.tilt ? FLIP.q : null;
  posePlayer(SELF, P, dt);
  showPlayer(SELF, false, !!mode && !ME.ko);
});
