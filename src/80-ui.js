// =====================================================================================================================
// ---------- no pop-ups, no HUD. You've got a phone in a holster on your right hip: grab it (squeeze the grip by your hip) and it's in
// your hand. Tap it with your other forefinger. On a computer: TAB takes the phone out, click to tap ----------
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
function panelHit(P, x, y) { for (const s of P.spots) if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) { sfx('click'); s.fn(); P.dirty = true; return true; } return false; }
// Touching a screen with your right forefinger: a dot shows where your finger is as it comes close, and it only counts as a press when the
// finger comes in from the front and touches the glass. Brushing past, or reaching through from behind, does nothing; to press again,
// lift your finger off first.
const DOT_GEO = new THREE.RingGeometry(0.0028, 0.0048, 20), DOT_MAT = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, fog: false, transparent: true, opacity: 0.9, depthTest: false });
function panelTick(P, dt, ti = 1) {
  P.cool -= dt; if (!P.dot) { P.dot = new THREE.Mesh(DOT_GEO, DOT_MAT); P.dot.renderOrder = 10; P.g.add(P.dot); P.lastZ = 1; P.armed = true; }
  P.dot.visible = false; if (!P.g.visible || mode !== 'vr' || !hands[ti].ctrl) { P.lastZ = 1; return; }
  _pm.copy(P.face.matrixWorld).invert(); _pl.copy(tipW[ti]).applyMatrix4(_pm); const k = P.g.scale.x;
  const inside = Math.abs(_pl.x) < P.w/2 && Math.abs(_pl.y) < P.h/2, z = _pl.z*k;
  if (!inside || z > 0.015) P.armed = true;                                   // (lifted off: ready to press again)
  if (inside && z < 0.06 && z > -0.03) { P.dot.visible = true; P.dot.position.set(_pl.x, _pl.y, 0.0015); P.dot.scale.setScalar((z > 0 ? 1 + z*25 : 1)/k); }
  if (inside && P.armed && P.cool <= 0 && z < 0.004 && z > -0.03 && P.lastZ >= 0.004) {
    P.armed = false; P.cool = 0.25; pulse(hands[ti], 0.5, 25); panelHit(P, (_pl.x/P.w + 0.5)*P.W, (0.5 - _pl.y/P.h)*P.H); }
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
const APPS = [['DISPATCH', '#d83a2a', '🚨'], ['MAP', '#2a8a5a', '🗺'], ['HERO', '#2a5ad8', '🦸'], ['NEWS', '#c8a020', '📰'], ['MESSAGES', '#7a3ad8', '💬'], ['ROOM', '#2a9ab8', '👥'], ['SETTINGS', '#5a5a6a', '⚙'], ['HOME', '#8a5a3a', '🏠'], ['MISSIONS', '#c86a2a', '⭐']];
let WAYPOINT = null;
function drawPhone() {
  const P = PHONE, X = P.x, W = P.W, H = P.H; P.spots = []; P.dirty = false;
  X.fillStyle = '#0d1018'; X.fillRect(0, 0, W, H);
  const g = X.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1c2440'); g.addColorStop(1, '#0d1018'); X.fillStyle = g; X.fillRect(0, 0, W, H);
  // the status bar
  const d = new Date(); pText(P, d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0'), 30, 30, 26, '#cfd8ff');
  pText(P, '♥ ' + Math.round(ME.hp), 150, 30, 26, ME.hp > 35 ? '#7aff9a' : '#ff6a5a');
  pText(P, (roomName || 'OFFLINE') + ' · ' + (peers.size + 1) + '/' + MAX_PLAYERS, W - 30, 30, 22, '#cfd8ff', 'right', 300);
  const app = P.app;
  if (app !== 'HOME') { pBtn(P, 16, 58, 110, 56, '◀', () => { P.app = 'HOME'; P.scroll = 0; }, { bg: '#2a3050' }); pText(P, app, W/2 + 40, 86, 40, '#fff', 'center', W - 200, '{s}px Bangers, Impact, sans-serif'); }
  const y0 = app === 'HOME' ? 70 : 130;
  if (app === 'HOME') {
    const H0 = HERO_BY[ME.hero]; X.fillStyle = ME.suited ? H0.col : '#3a4060'; X.beginPath(); X.roundRect(20, y0, W - 40, 150, 26); X.fill();
    pText(P, ME.suited ? H0.name : myName, 44, y0 + 46, 50, '#fff', 'left', W - 90, '{s}px Bangers, Impact, sans-serif');
    pText(P, (ME.suited ? 'ON DUTY' : 'OFF DUTY · ' + H0.name) + ' · LV ' + myLevel(), 44, y0 + 96, 24, '#ffffffcc', 'left', W - 90);
    pText(P, 'IDENTITY: ' + (ME.known ? 'EXPOSED' : ME.heat > 60 ? 'IN DANGER' : ME.heat > 25 ? 'RUMOURS' : 'SECRET'), 44, y0 + 128, 22, ME.known || ME.heat > 60 ? '#ffb0a0' : '#c0ffd0');
    APPS.forEach(([n, c, ic], i) => { const cx = 30 + (i % 3)*158, cy = y0 + 180 + Math.floor(i/3)*170; const unread = n === 'MESSAGES' ? INBOX.filter(m => !m.read).length : n === 'DISPATCH' ? EMS.list.filter(e => !e.done).length : 0;
      pBtn(P, cx, cy, 140, 120, ic, () => { P.app = n === 'HOME' ? (goHomeAsk(), 'HOME') : n; P.scroll = 0; if (n === 'MESSAGES') for (const m of INBOX) m.read = true; }, { bg: c, size: 64, font: '{s}px sans-serif', r: 30 });
      pText(P, n, cx + 70, cy + 140, 20, '#dfe6ff', 'center', 150); if (unread) { X.fillStyle = '#ff3a2a'; X.beginPath(); X.arc(cx + 130, cy + 8, 20, 0, 7); X.fill(); pText(P, String(unread), cx + 130, cy + 9, 24, '#fff', 'center'); } });
    pBtn(P, 20, H - 120, W - 40, 96, ME.suited ? 'SUIT OFF' : 'SUIT UP', () => suitToggle(), { bg: ME.suited ? '#3a3f55' : HERO_BY[ME.hero].col, size: 44, font: '{s}px Bangers, Impact, sans-serif' });
  }
  if (app === 'DISPATCH') {
    const L = EMS.list.filter(e => !e.done).sort((a, b) => a.p.distanceTo(HEAD) - b.p.distanceTo(HEAD));
    if (!L.length) wrapText(P, 'All quiet in the city. Emergencies come up all the time; this buzzes when one does.', 30, y0 + 40, W - 60, 28, '#cfd8ff');
    L.slice(0, 5).forEach((e, i) => { const y = y0 + 10 + i*150, d = Math.round(e.p.distanceTo(HEAD)), on = WAYPOINT === e;
      X.fillStyle = on ? '#4a1a1a' : '#1e2440'; X.beginPath(); X.roundRect(20, y, W - 40, 136, 20); X.fill();
      pText(P, e.title, 40, y + 32, 34, '#ff7a6a', 'left', W - 200, '{s}px Bangers, Impact, sans-serif'); pText(P, d + ' m', W - 40, y + 32, 26, '#fff', 'right');
      pText(P, e.where, 40, y + 72, 22, '#cfd8ff', 'left', W - 80);
      pBtn(P, 40, y + 92, W - 80, 36, on ? 'GUIDING YOU THERE ✓' : 'SHOW ME THE WAY', () => { WAYPOINT = on ? null : e; }, { bg: on ? '#2a8a4a' : '#3a4a8a', size: 22, r: 14 }); });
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
    X.restore(); pBtn(P, W - 130, y0 + 14, 50, 50, '+', () => { PHONE.zoom = Math.min(3, (PHONE.zoom || 0) + 1); }, { bg: '#000a' }); pBtn(P, W - 74, y0 + 14, 50, 50, '−', () => { PHONE.zoom = Math.max(0, (PHONE.zoom || 0) - 1); }, { bg: '#000a' });
  }
  if (app === 'HERO') {
    const H0 = HERO_BY[ME.hero], L = myLevel(), into = ME.xp - xpFor(L), need = L >= MAX_LEVEL ? 1 : xpFor(L + 1) - xpFor(L);
    pText(P, H0.name, 30, y0 + 30, 50, H0.col, 'left', W - 60, '{s}px Bangers, Impact, sans-serif'); pText(P, H0.power + ' · ' + H0.suits[suitOf(ME.hero)].n, 30, y0 + 74, 24, '#cfd8ff', 'left', W - 60);
    pText(P, 'RENOWN LEVEL ' + L, 30, y0 + 118, 30, '#fff'); X.fillStyle = '#2a3050'; X.fillRect(30, y0 + 140, W - 60, 18); X.fillStyle = '#ffd040'; X.fillRect(30, y0 + 140, (W - 60)*clamp(into/need, 0, 1), 18);
    pText(P, 'PEOPLE SAVED: ' + ME.saves, 30, y0 + 186, 24, '#cfd8ff');
    pText(P, 'HOW TO USE YOUR POWERS', 30, y0 + 226, 26, H0.col, 'left', W - 60, '{s}px Bangers, Impact, sans-serif'); let y = y0 + 250;
    for (const [doIt, get] of H0.how || []) { X.fillStyle = '#1e2440'; X.beginPath(); X.roundRect(20, y, W - 40, 78, 14); X.fill(); pText(P, doIt, 34, y + 24, 19, '#cfd8ff', 'left', W - 68); pText(P, '→ ' + get, 34, y + 56, 23, '#fff', 'left', W - 68); y += 86; }
    wrapText(P, 'SUIT UP: grip both hands at your chest, then pull them apart. Change out of sight, or people work out who you are.', 30, y + 14, W - 60, 18, '#9aa6d0', 1.25, 3);
    pBtn(P, 20, H - 84, W - 40, 64, 'SHOW THE GUIDE IN FRONT OF ME', () => showGuide(true), { bg: '#3a4a8a', size: 24, r: 16 });
  }
  if (app === 'NEWS') {
    pText(P, 'CALLOWAY 9 NEWS', 30, y0 + 24, 34, '#ff5a4a', 'left', 0, '{s}px Bangers, Impact, sans-serif'); let y = y0 + 70;
    if (!NEWS.length) wrapText(P, 'No news yet. Make some.', 30, y, W - 60, 26, '#cfd8ff');
    for (const n of NEWS.slice(0, 7)) { if (y > H - 60) break; X.fillStyle = n.k === 'id' ? '#3a1a2a' : '#1e2440'; const lines = Math.min(3, Math.ceil(X.measureText(n.t).width/(W - 90)) + 1); X.beginPath(); X.roundRect(20, y - 24, W - 40, lines*30 + 24, 14); X.fill(); wrapText(P, n.t, 36, y, W - 72, 24, '#fff', 1.25, 3); y += lines*30 + 36; }
  }
  if (app === 'MESSAGES') {
    let y = y0 + 20; if (!INBOX.length) wrapText(P, 'Nothing yet.', 30, y, W - 60, 26, '#cfd8ff');
    for (const m of INBOX.slice(PHONE.scroll, PHONE.scroll + 7)) { if (y > H - 100) break; const col = { em: '#ff7a6a', id: '#ffb0d0', level: '#ffd040', xp: '#ffd040', bad: '#ff8a7a', staff: '#ffd34a', home: '#c8e0a0' }[m.k] || '#cfd8ff'; const n = wrapText(P, m.t, 34, y, W - 68, 22, col, 1.25, 3); y += n*28 + 22; X.fillStyle = '#ffffff18'; X.fillRect(30, y - 14, W - 60, 2); }
    pBtn(P, 20, H - 90, (W - 50)/2, 70, '▲', () => { PHONE.scroll = Math.max(0, PHONE.scroll - 5); }, { bg: '#2a3050' }); pBtn(P, 30 + (W - 50)/2, H - 90, (W - 50)/2, 70, '▼', () => { PHONE.scroll = Math.min(Math.max(0, INBOX.length - 5), PHONE.scroll + 5); }, { bg: '#2a3050' });
  }
  if (app === 'ROOM') {
    pText(P, 'YOU ARE IN', 30, y0 + 20, 22, '#9aa6d0'); pText(P, roomName || 'NOT CONNECTED', 30, y0 + 58, 40, '#fff', 'left', W - 60, '{s}px Bangers, Impact, sans-serif');
    let y = y0 + 96; const list = [[myName + ' (you)', ME.suited ? HERO_BY[ME.hero].col : '#fff'], ...[...peers.values()].map(p => [(p.owner ? '★ ' : p.admin ? '◆ ' : '') + (p.suited ? HERO_BY[p.hero].name + (p.known ? ' (' + p.name + ')' : '') : p.name), p.suited ? HERO_BY[p.hero].col : '#fff'])];
    for (const [n, c] of list.slice(0, 8)) { pText(P, '• ' + n, 36, y, 22, c, 'left', W - 70); y += 30; } if (list.length > 8) pText(P, '+' + (list.length - 8) + ' more', 36, y, 20, '#9aa6d0'), y += 30;
    y = Math.max(y + 10, y0 + 360); pText(P, 'PRIVATE ROOM CODE: ' + (PHONE.code || '—'), 30, y, 24, '#ffd040', 'left', W - 60); y += 24;
    const keys = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'; for (let i = 0; i < keys.length; i++) { const kx = 20 + (i % 9)*53, ky = y + Math.floor(i/9)*50; pBtn(P, kx, ky, 48, 44, keys[i], () => { if (PHONE.code.length < 10) PHONE.code += keys[i]; }, { bg: '#2a3050', size: 24, r: 10 }); }
    y += 4*50 + 6; pBtn(P, 20, y, 150, 60, '⌫', () => { PHONE.code = PHONE.code.slice(0, -1); }, { bg: '#5a2a2a' });
    // leaving a room takes two touches (so a stray finger never throws you out), and you can always go back where you were
    const ask = (k, go) => () => { if (PHONE.ask === k && performance.now() < PHONE.askT) { PHONE.ask = null; PHONE.prev = { name: roomName, pub: matching || /^PUBLIC/i.test(roomName) ? pubNow : 0 }; go(); } else { PHONE.ask = k; PHONE.askT = performance.now() + 3000; setTimeout(() => { phoneDirty = true; }, 3100); } };
    pBtn(P, 180, y, W - 200, 60, PHONE.ask === 'code' ? 'TOUCH AGAIN TO JOIN' : 'JOIN CODE', ask('code', () => { if (PHONE.code) switchRoom(PHONE.code); }), { bg: PHONE.ask === 'code' ? '#c87a10' : '#2a8a4a', size: 30 });
    pBtn(P, 20, y + 70, W - 40, 60, PHONE.ask === 'pub' ? 'TOUCH AGAIN TO JOIN A PUBLIC LOBBY' : 'JOIN A PUBLIC LOBBY', ask('pub', () => joinPublic()), { bg: PHONE.ask === 'pub' ? '#c87a10' : '#2a5ad8', size: 28 });
    if (PHONE.prev && PHONE.prev.name && PHONE.prev.name !== roomName) pBtn(P, 20, y + 140, W - 40, 60, '◀ BACK TO ' + PHONE.prev.name, () => { const v = PHONE.prev; PHONE.prev = null; if (v.pub) joinPublic(v.pub); else switchRoom(v.name); }, { bg: '#5a3a8a', size: 26 });
  }
  if (app === 'SETTINGS') {
    let y = y0 + 10; const row = (label, val, fn) => { pBtn(P, 20, y, W - 40, 74, label + ': ' + val, fn, { bg: '#262c48', al: 'left', size: 28 }); y += 86; };
    row('TURNING', turnMode === 'snap' ? 'SNAP ' + snapDeg + '°' : turnMode === 'smooth' ? 'SMOOTH' : 'OFF', () => { turnMode = turnMode === 'snap' ? (snapDeg === 45 ? 'smooth' : (snapDeg = 45, store('cc_snap', '45'), 'snap')) : turnMode === 'smooth' ? 'off' : (snapDeg = 30, store('cc_snap', '30'), 'snap'); store('cc_turn', turnMode); });
    row('VOICE CHAT', micWanted ? (micStream ? (micMuted ? 'MUTED' : 'ON') : micError || 'STARTING') : 'OFF', () => setMicWanted(!micWanted));
    row('VOLUME', Math.round((master?.gain.value ?? 0.9)*100) + '%', () => { if (!master) return; let v = master.gain.value + 0.2; if (v > 1.05) v = 0.2; master.gain.value = v; store('cc_vol', String(v)); });
    row('TIME OF DAY', timeMode.toUpperCase(), () => { timeMode = timeMode === 'live' ? 'day' : timeMode === 'day' ? 'night' : 'live'; store('cc_time', timeMode); forceShadow(); });
    row('NAME', myName, () => { myName = NAMES[(NAMES.indexOf(myName) + 1) % NAMES.length] || NAMES[0]; store('cc_name', myName); netProfile?.(); });
    row('GO HOME', 'TOUCH TWICE', () => goHomeAsk());
    pText(P, 'METAHUMAN ' + BUILD, W/2, H - 30, 20, '#6a7090', 'center');
  }
  P.tex.needsUpdate = true;
}
// going home is two taps (so you don't by accident)
let homeArm = 0; function goHomeAsk() { if (performance.now() < homeArm) { homeArm = 0; goHome(); notify('You went home.', 'home'); } else { homeArm = performance.now() + 2500; notify('Touch GO HOME again to go home.', 'home'); } }
// ----- the phone lives in a holster on your right hip. Reach down and squeeze the grip by your hip (either hand) to pull it out; it stays
// in that hand wherever it goes. Tap it with your other hand's forefinger. Let go of the grip and it goes back on your hip.
// (While a hand holds the phone, that hand's grip and trigger do nothing else: no powers go off by accident) -----
const _hp = new V3(), _hd = new V3(), HIP = new V3(), _hf = new V3(), _hr = new V3(), _hm = new THREE.Matrix4();
PHONE.held = -1; PHONE.rawPrev = [0, 0];
const PHONE_HIP_K = 0.55, PHONE_HAND_K = 0.8;   // (smaller in the holster, phone-sized in your hand)
function hipSpot(out) {   // your right hip, from where your head is and which way you face
  headWorld(_hp); lookDir(_hf); _hf.y = 0; if (_hf.lengthSq() < 1e-4) _hf.set(0, 0, -1); _hf.normalize(); _hr.set(-_hf.z, 0, _hf.x);
  return out.copy(_hp).setY(_hp.y - 0.62).addScaledVector(_hr, 0.2).addScaledVector(_hf, 0.03);
}
onTick(5, () => {   // (before the powers look at your hands)
  if (mode !== 'vr') { PHONE.held = -1; return; }
  hipSpot(HIP);
  for (const h of hands) { const raw = h.grip || 0, was = PHONE.rawPrev[h.i]; PHONE.rawPrev[h.i] = raw;
    if (PHONE.held === h.i) { if (!h.ctrl || raw < 0.3) { PHONE.held = -1; sfx('off'); pulse(h, 0.3, 30); } else { h.grip = 0; h.trig = 0; h.pGrip = 0; h.pTrig = 0; } continue; }
    if (PHONE.held < 0 && h.ctrl && raw > 0.6 && was <= 0.6 && h.pos.distanceTo(HIP) < 0.25 && !ME.ko) { PHONE.held = h.i; PHONE.dirty = true; sfx('select'); pulse(h, 0.6, 40); h.grip = 0; h.trig = 0; h.pGrip = 0; h.pTrig = 0; }
  }
});
function phoneTick(dt) {
  if (mode === 'vr') {
    PHONE.open = PHONE.held >= 0; PHONE.g.visible = !ME.ko;
    if (PHONE.open) {   // in your hand, screen turned towards your eyes
      const h = hands[PHONE.held]; headWorld(_hp); h.ctrl.getWorldQuaternion(_q);
      PHONE.g.position.copy(h.last || h.pos).add(_hd.set(0, 0.05, -0.07).applyQuaternion(_q)); PHONE.g.scale.setScalar(PHONE_HAND_K); PHONE.g.lookAt(_hp);
    } else {   // on your hip: standing up, screen facing out to the side
      _hd.crossVectors(Y_UP, _hr); _hm.makeBasis(_hd, Y_UP, _hr); PHONE.g.position.copy(HIP); PHONE.g.quaternion.setFromRotationMatrix(_hm); PHONE.g.scale.setScalar(PHONE_HIP_K);
    }
  } else { PHONE.open = mode === 'desk' && PHONE.deskOpen; PHONE.g.visible = PHONE.open; PHONE.g.scale.setScalar(1);
    if (PHONE.open) { PHONE.g.position.set(0, -0.02, -0.38).applyMatrix4(camera.matrixWorld); PHONE.g.quaternion.copy(camera.getWorldQuaternion(_q)); } }
  if (!PHONE.g.visible) return;
  PHONE.redrawT = (PHONE.redrawT || 0) - dt;
  if (PHONE.dirty || (PHONE.open && phoneDirty) || PHONE.redrawT <= 0) { phoneDirty = false; PHONE.redrawT = !PHONE.open ? 3 : PHONE.app === 'MAP' ? 0.15 : 1; drawPhone(); }
  if (PHONE.open) panelTick(PHONE, dt, PHONE.held === 0 ? 1 : 0); else if (PHONE.dot) PHONE.dot.visible = false;
}
onTick(61, phoneTick);   // (after your arms are posed, so it never lags behind your hand)
// ----- the POWER GUIDE: a card that floats in front of you when you become a hero or suit up (the first few times), and on your phone -----
const GUIDE = makePanel(0.56, 0.5, 700); GUIDE.t = 0; GUIDE.hero = null;
function drawGuide() {
  const P = GUIDE, X = P.x, W = P.W, Hh = HERO_BY[ME.hero]; P.dirty = false; P.spots = [];
  X.fillStyle = '#0d1018ee'; X.fillRect(0, 0, W, P.H); X.fillStyle = Hh.col; X.fillRect(0, 0, W, 14);
  pText(P, Hh.name, 30, 62, 58, Hh.col, 'left', W - 260, '{s}px Bangers, Impact, sans-serif'); pText(P, 'POWER GUIDE', W - 30, 62, 30, '#9aa6d0', 'right', 220, '{s}px Bangers, Impact, sans-serif');
  const L = Hh.how || [], rh = Math.min(104, (P.H - 150)/Math.max(1, L.length)); let y = 108;
  for (const [doIt, get] of L) { X.fillStyle = '#1e2440'; X.beginPath(); X.roundRect(20, y, W - 40, rh - 10, 16); X.fill(); pText(P, doIt, 40, y + rh*0.3, 26, '#cfd8ff', 'left', W - 80); pText(P, '→ ' + get, 40, y + rh*0.66, 32, '#fff', 'left', W - 80, '900 {s}px Nunito, sans-serif'); y += rh; }
  pText(P, 'It\'s in your phone too (HERO app) · grab your phone from your right hip', W/2, P.H - 22, 20, '#7a86b0', 'center', W - 40);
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
onNotify = m => { phoneDirty = true; if (started) { pulse(hands[PHONE.held >= 0 ? PHONE.held : 1], m.k === 'em' || m.k === 'bad' ? 0.9 : 0.4, m.k === 'em' ? 160 : 60); if (m.k !== 'xp') sfx('buzz', null, 0.6); } };
// ----- the way to an emergency: a column of light in the world, not an arrow on your face -----
const BEACON = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 400, 12, 1, true).translate(0, 200, 0), new THREE.MeshBasicMaterial({ color: '#ff3a2a', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
BEACON.visible = false; scene.add(BEACON);
onTick(34, (dt, at) => { if (WAYPOINT && (WAYPOINT.done || !EMS.list.includes(WAYPOINT))) WAYPOINT = null; BEACON.visible = !!WAYPOINT && WAYPOINT.p.distanceTo(at) > 12; if (WAYPOINT) { BEACON.position.copy(WAYPOINT.p).setY(0); BEACON.material.opacity = 0.16 + Math.sin(performance.now()/300)*0.06; } });
// ----- you, in your own body. In first person you see your own arms and hands, exactly where your controllers are (your hands stop
// at walls, like they do for everyone else); your head and body would only get in your eyes, so they're drawn just in the mirror -----
const SELF_P = { head: new V3(), hq: new Q4(), hand: [new V3(), new V3()], handQ: [new Q4(), new Q4()], grip: [0, 0], trig: [0, 0], vel: new V3(), fly: 0, claws: false };
onTick(60, (dt, at) => {
  if (!SELF) return; const P = SELF_P; P.head.copy(at); camera.getWorldQuaternion(P.hq); P.vel.copy(vel); P.fly = PW.fly ? 1 : 0; P.claws = !!PW.claws;
  for (const i of [0, 1]) { const h = hands[i], live = mode === 'vr' && h.ctrl && !h.lost;
    P.hand[i].copy(live ? h.last : h.pos); if (live) h.ctrl.getWorldQuaternion(P.handQ[i]); else P.handQ[i].copy(P.hq);
    P.grip[i] = mode === 'vr' ? (PHONE.held === i ? 0.75 : h.grip || 0) : 0.85; P.trig[i] = mode === 'vr' ? h.trig || 0 : 0.6; }
  posePlayer(SELF, P, dt);
  showPlayer(SELF, false, !!mode && !ME.ko);
});
