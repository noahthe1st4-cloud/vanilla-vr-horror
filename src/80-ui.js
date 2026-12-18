// =====================================================================================================================
// ---------- no pop-ups, no HUD. You've got a watch on your left wrist, and a phone: raise your wrist and look at it and the phone
// comes up above it. Tap it with your right index finger. On a computer: TAB takes the phone out, click to tap ----------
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
function panelTick(P, dt) {
  P.cool -= dt; if (!P.dot) { P.dot = new THREE.Mesh(DOT_GEO, DOT_MAT); P.dot.renderOrder = 10; P.g.add(P.dot); P.lastZ = 1; P.armed = true; }
  P.dot.visible = false; if (!P.g.visible || mode !== 'vr' || !hands[1].ctrl) { P.lastZ = 1; return; }
  _pm.copy(P.face.matrixWorld).invert(); _pl.copy(tipW[1]).applyMatrix4(_pm);
  const inside = Math.abs(_pl.x) < P.w/2 && Math.abs(_pl.y) < P.h/2, z = _pl.z;
  if (!inside || z > 0.015) P.armed = true;                                   // (lifted off: ready to press again)
  if (inside && z < 0.06 && z > -0.03) { P.dot.visible = true; P.dot.position.set(_pl.x, _pl.y, 0.0015); P.dot.scale.setScalar(z > 0 ? 1 + z*25 : 1); }
  if (inside && P.armed && P.cool <= 0 && z < 0.004 && z > -0.03 && P.lastZ >= 0.004) {
    P.armed = false; P.cool = 0.25; pulse(hands[1], 0.5, 25); panelHit(P, (_pl.x/P.w + 0.5)*P.W, (0.5 - _pl.y/P.h)*P.H); }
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
const APPS = [['DISPATCH', '#d83a2a', '🚨'], ['MAP', '#2a8a5a', '🗺'], ['HERO', '#2a5ad8', '🦸'], ['NEWS', '#c8a020', '📰'], ['MESSAGES', '#7a3ad8', '💬'], ['ROOM', '#2a9ab8', '👥'], ['SETTINGS', '#5a5a6a', '⚙'], ['HOME', '#8a5a3a', '🏠']];
let WAYPOINT = null;
function drawPhone() {
  const P = PHONE, X = P.x, W = P.W, H = P.H; P.spots = []; P.dirty = false;
  X.fillStyle = '#0d1018'; X.fillRect(0, 0, W, H);
  const g = X.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1c2440'); g.addColorStop(1, '#0d1018'); X.fillStyle = g; X.fillRect(0, 0, W, H);
  // the status bar
  const d = new Date(); pText(P, d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0'), 30, 30, 26, '#cfd8ff');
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
    if (!L.length) wrapText(P, 'All quiet in Cape Calloway. Emergencies come up all the time; this buzzes when one does.', 30, y0 + 40, W - 60, 28, '#cfd8ff');
    L.slice(0, 5).forEach((e, i) => { const y = y0 + 10 + i*150, d = Math.round(e.p.distanceTo(HEAD)), on = WAYPOINT === e;
      X.fillStyle = on ? '#4a1a1a' : '#1e2440'; X.beginPath(); X.roundRect(20, y, W - 40, 136, 20); X.fill();
      pText(P, e.title, 40, y + 32, 34, '#ff7a6a', 'left', W - 200, '{s}px Bangers, Impact, sans-serif'); pText(P, d + ' m', W - 40, y + 32, 26, '#fff', 'right');
      pText(P, e.where, 40, y + 72, 22, '#cfd8ff', 'left', W - 80);
      pBtn(P, 40, y + 92, W - 80, 36, on ? 'GUIDING YOU THERE ✓' : 'SHOW ME THE WAY', () => { WAYPOINT = on ? null : e; }, { bg: on ? '#2a8a4a' : '#3a4a8a', size: 22, r: 14 }); });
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
    const n = wrapText(P, H0.blurb, 30, y0 + 230, W - 60, 22, '#e8ecff', 1.3, 8);
    wrapText(P, 'SUIT UP: grip both hands at your chest, then pull them apart (like tearing your shirt open). Change at home or out of sight, or people work out who you are. Pick heroes and suits in the pods at home.', 30, y0 + 250 + n*29, W - 60, 20, '#9aa6d0', 1.3, 8);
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
    pText(P, 'CAPE CALLOWAY ' + BUILD, W/2, H - 30, 20, '#6a7090', 'center');
  }
  P.tex.needsUpdate = true;
}
// going home is two taps (so you don't by accident)
let homeArm = 0; function goHomeAsk() { if (performance.now() < homeArm) { homeArm = 0; goHome(); notify('You went home.', 'home'); } else { homeArm = performance.now() + 2500; notify('Touch GO HOME again to go home.', 'home'); } }
// ----- holding it: raise your left wrist and look at it -----
const _hp = new V3(), _hd = new V3();
function phoneTick(dt) {
  let want = false;
  if (mode === 'vr' && hands[0].ctrl) { headWorld(_hp); _hd.copy(hands[0].pos).sub(_hp); const d = _hd.length(); lookDir(tB); want = d < 0.55 && d > 0.15 && _hd.normalize().dot(tB) > 0.82 && hands[0].pos.y > _hp.y - 0.5 && !PW.fly && !PW.glide; }
  else if (mode === 'desk') want = PHONE.deskOpen;
  PHONE.t = want ? Math.min(1, PHONE.t + dt*4) : Math.max(0, PHONE.t - dt*6);
  const show = PHONE.t > 0.6 || (PHONE.open && PHONE.t > 0.2); if (show !== PHONE.open) { PHONE.open = show; if (show) { sfx('select'); PHONE.dirty = true; } }
  PHONE.g.visible = PHONE.open;
  if (PHONE.open) {
    headWorld(_hp);
    if (mode === 'vr') { PHONE.g.position.copy(hands[0].pos).add(_v.set(0, 0.16, 0)); _v.copy(_hp).sub(PHONE.g.position).normalize(); PHONE.g.position.addScaledVector(_v, 0.03); PHONE.g.lookAt(_hp); }
    else { PHONE.g.position.set(0, -0.02, -0.38).applyMatrix4(camera.matrixWorld); PHONE.g.quaternion.copy(camera.getWorldQuaternion(_q)); }
    PHONE.redrawT = (PHONE.redrawT || 0) - dt; if (PHONE.dirty || phoneDirty || PHONE.redrawT <= 0) { phoneDirty = false; PHONE.redrawT = PHONE.app === 'MAP' ? 0.15 : 1; drawPhone(); }
    panelTick(PHONE, dt);
  }
}
onTick(32, phoneTick);
// =====================================================================================================================
// THE WATCH: always on your left wrist, like a real one: on the back of your forearm just above the hand, strapped round the arm, so you
// read it the way you'd read a watch (raise your arm, back of the wrist towards you). Health, renown, how much the city suspects you,
// and a light when your phone has news
// =====================================================================================================================
const WATCH = makePanel(0.046, 0.046, 192);
WATCH.g.children[0].geometry = mergeGeometries([new THREE.CylinderGeometry(0.0235, 0.0245, 0.009, 28).rotateX(Math.PI/2).translate(0, 0, -0.0045),   // the case
  new THREE.BoxGeometry(0.004, 0.003, 0.004).translate(0.0255, 0, -0.002)]);                                                                    // the crown
WATCH.g.children[0].material.color.set('#8a8e96');
WATCH.face.geometry = new THREE.CircleGeometry(0.0205, 28);
const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0018, 6, 28), new THREE.MeshLambertMaterial({ color: '#c8ccd4' })); bezel.position.z = 0.0005; WATCH.g.add(bezel);
const strap = new THREE.Mesh(new THREE.TorusGeometry(1, 0.17, 6, 28), new THREE.MeshLambertMaterial({ color: '#1e1e24' })); WATCH.strap = strap; scene.add(strap);
const _wA = new V3(), _wB = new V3(), _wN = new V3(), _wX = new V3(), _wM = new THREE.Matrix4();
// where it sits: 12% of the way up the forearm from the wrist, on the side the back of your hand faces
function placeWatch() {
  const arm = SELF.arms[0], fore = arm.fore, hand = SELF.hands[0]; fore.updateMatrixWorld();
  fore.localToWorld(_wA.set(0, 0.88, 0)); fore.localToWorld(_wB.set(0, 1, 0)); const ax = _wB.sub(_wA).normalize();   // (along the arm, towards the hand)
  _wN.set(-1, 0, 0).applyQuaternion(hand.quaternion); _wN.addScaledVector(ax, -_wN.dot(ax)); if (_wN.lengthSq() < 1e-6) _wN.set(0, 1, 0); _wN.normalize();
  const r = 0.033*arm.thick;   // (the forearm's radius there, fur and all)
  WATCH.g.position.copy(_wA).addScaledVector(_wN, r + 0.009);
  _wX.crossVectors(ax, _wN); _wM.makeBasis(_wX, ax, _wN); WATCH.g.quaternion.setFromRotationMatrix(_wM);   // (12 o'clock towards your fingers)
  strap.position.copy(_wA); strap.quaternion.setFromRotationMatrix(_wM.makeBasis(_wX, _wN, ax)); strap.scale.set(r + 0.004, r + 0.004, 0.07);   // (a band 2 cm wide)
}
function drawWatch() {
  const X = WATCH.x, S = 192, c = S/2; X.fillStyle = '#0a0c12'; X.fillRect(0, 0, S, S);
  const ring = (r, f, col, w = 12) => { X.lineWidth = w; X.strokeStyle = '#ffffff18'; X.beginPath(); X.arc(c, c, r, 0, 7); X.stroke(); X.strokeStyle = col; X.beginPath(); X.arc(c, c, r, -Math.PI/2, -Math.PI/2 + Math.PI*2*clamp(f, 0, 1)); X.stroke(); };
  const L = myLevel(), into = ME.xp - xpFor(L), need = L >= MAX_LEVEL ? 1 : xpFor(L + 1) - xpFor(L);
  ring(86, ME.hp/100, ME.hp > 35 ? '#3ad06a' : '#ff3a2a'); ring(70, into/need, '#ffd040', 9); ring(57, ME.heat/100, ME.known ? '#ff2a5a' : '#ff8a2a', 7);
  const d = new Date(); X.fillStyle = '#fff'; X.textAlign = 'center'; X.textBaseline = 'middle'; X.font = '900 34px Nunito, sans-serif'; X.fillText(d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0'), c, c - 6);
  X.font = '800 18px Nunito, sans-serif'; X.fillStyle = '#ffd040'; X.fillText('LV ' + L, c, c + 24);
  if (micStream && micMuted) { X.fillStyle = '#ff5a4a'; X.fillText('MIC OFF', c, c + 44); }
  const unread = INBOX.filter(m => !m.read).length; if (unread) { X.fillStyle = '#ff3a2a'; X.beginPath(); X.arc(c + 46, c - 46, 12, 0, 7); X.fill(); }
  WATCH.tex.needsUpdate = true;
}
let watchT = 0;
onTick(61, dt => {   // (after your arms are posed, so it never lags behind them)
  const on = mode === 'vr' && !!hands[0].ctrl && !!SELF; WATCH.g.visible = strap.visible = on;
  if (!on) return; placeWatch();
  watchT -= dt; if (watchDirty || watchT <= 0) { watchDirty = false; watchT = 5; drawWatch(); }
});
// your phone buzzes when something comes in: in your left hand, and a light on the watch
onNotify = m => { watchDirty = true; phoneDirty = true; if (started) { pulse(hands[0], m.k === 'em' || m.k === 'bad' ? 0.9 : 0.4, m.k === 'em' ? 160 : 60); if (m.k !== 'xp') sfx('buzz', null, 0.6); } };
// ----- the way to an emergency: a column of light in the world, not an arrow on your face -----
const BEACON = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 400, 12, 1, true).translate(0, 200, 0), new THREE.MeshBasicMaterial({ color: '#ff3a2a', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
BEACON.visible = false; scene.add(BEACON);
onTick(34, (dt, at) => { if (WAYPOINT && (WAYPOINT.done || !EMS.list.includes(WAYPOINT))) WAYPOINT = null; BEACON.visible = !!WAYPOINT && WAYPOINT.p.distanceTo(at) > 12; if (WAYPOINT) { BEACON.position.copy(WAYPOINT.p).setY(0); BEACON.material.opacity = 0.16 + Math.sin(performance.now()/300)*0.06; } });
// =====================================================================================================================
// THE STAFF TABLET (owner and admins): press Y and it's in your left palm. Pages of powers; tap with your right finger
// =====================================================================================================================
const STAFF = makePanel(0.2, 0.26, 600);
Object.assign(STAFF, { open: false, cat: 'SPEED', sub: 0, sel: null, arm: null, armT: 0 });
STAFF.close = () => { STAFF.open = false; STAFF.g.visible = false; };
const TELEPORTS = () => [['HOME', null], ...CITY.landmarks.slice(0, 14).map(l => [l.n, l]), ['SUBWAY', { x: 0, z: -40, y: -8 }]];
function staffPages() {
  const P = [], page = (cat, rows) => { const n = Math.max(1, Math.ceil(rows.length/6)); for (let i = 0; i < n; i++) P.push({ cat, sub: i, n, rows: rows.slice(i*6, i*6 + 6) }); };
  const say = t => notify(t, 'staff'), list = [...peers.values()].sort((a, b) => String(a.name).localeCompare(String(b.name)));
  page('SPEED', [...[[1, 'NORMAL'], [1.5, 'FAST'], [2, 'FASTER'], [3, 'INSANE']].map(([k, t]) => ({ t: t + ' SPEED', sel: mySpeed === k, f: () => { mySpeed = k; BODY.armK = k; } })),
    { t: 'FLY', on: ownerFly === 1, f: () => { ownerFly = ownerFly === 1 ? 0 : 1; } }, { t: 'NO-CLIP', on: ownerFly === 2, f: () => { ownerFly = ownerFly === 2 ? 0 : 2; } }]);
  page('TELEPORT', TELEPORTS().map(([n, l]) => ({ t: n, f: () => { if (!l) goHome(); else teleportHead(l.x + 6, l.y < 0 ? l.y : groundAt(l.x + 6, l.z + 6) + 1.7, l.z + 6); } })));
  const p = STAFF.sel && peers.get(STAFF.sel);
  if (!p) page('PLAYERS', list.length ? list.map(q => ({ t: q.name + (q.owner ? ' ★' : q.admin ? ' ◆' : '') + (ADM.frozen.has(q.id) ? ' ❄' : '') + (ADM.muted.has(q.id) ? ' (muted)' : ''), f: () => { STAFF.sel = q.id; STAFF.sub = 0; } })) : [{ t: 'Nobody else is here.', note: 1 }]);
  else { const back = { t: '◀ ALL PLAYERS', f: () => { STAFF.sel = null; } }, fr = ADM.frozen.has(p.id), mu = ADM.muted.has(p.id), armed = STAFF.arm === p.id && performance.now() < STAFF.armT;
    if (!isOwner && (p.owner || p.admin)) page('PLAYERS', [back, { t: p.name, note: 1 }, { t: 'Admin powers don\'t work on staff.', note: 1 }]);
    else page('PLAYERS', [back, { t: p.name + ' · ' + (p.suited ? HERO_BY[p.hero].name : 'civilian'), note: 1 },
      [{ t: 'GO TO', f: () => { if (p.has) teleportHead(p.head.x + 1, p.head.y, p.head.z); } }, { t: 'BRING', f: () => { headWorld(tA); lookDir(tB); tB.y = 0; tB.setLength(1); adm('bring', p.id, [tA.x + tB.x, tA.y, tA.z + tB.z].map(r3).join(',')); } }],
      [{ t: 'FREEZE', on: fr, f: () => adm('freeze', p.id, fr ? '0' : '1') }, { t: 'MUTE', on: mu, f: () => adm('mute', p.id, mu ? '0' : '1') }],
      [{ t: 'SEND HOME', f: () => adm('home', p.id) }, isOwner ? { t: 'ADMIN', on: !!p.admin, f: () => {
        if (p.admin) { revokeAdmin(p.adminPub || p.devPub || ''); say(p.name + ' is no longer an admin.'); return; }
        if (!p.devPub) { say(p.name + '\'s game needs to update first.'); return; } const k = p.devPub, e = Date.now() + ADMIN_DAYS*864e5;
        ownerSign(certText(k, e)).then(cs => { adm('grant', p.id, k + '.' + e + '.' + cs); noteAdmin(k, p.name, e); say(p.name + ' is now an admin.'); }); } } : { t: '', note: 1 }],
      [{ t: armed === 'k' ? 'AGAIN TO KICK' : 'KICK', hot: 1, f: () => { if (STAFF.arm === p.id && STAFF.armK === 'k' && performance.now() < STAFF.armT) { adm('kick', p.id); say('Kicked ' + p.name + '.'); STAFF.sel = null; } else { STAFF.arm = p.id; STAFF.armK = 'k'; STAFF.armT = performance.now() + 3000; } } },
       { t: 'BAN 24H', hot: 1, f: () => { if (STAFF.arm === p.id && STAFF.armK === 'b' && performance.now() < STAFF.armT) { adm('ban', p.id); say('Banned ' + p.name + ' for 24 hours.'); STAFF.sel = null; } else { STAFF.arm = p.id; STAFF.armK = 'b'; STAFF.armT = performance.now() + 3000; say('Touch BAN again to ban ' + p.name + '.'); } } }]]); }
  page('BANS', bans.some(b => b.e > Date.now()) ? bans.filter(b => b.e > Date.now()).map(b => b.p ? { t: b.n + ': unbanned, waiting', note: 1 } : b.k ? { t: 'UNBAN ' + b.n, f: () => unban(b) } : { t: b.n + ': can\'t unban', note: 1 }) : [{ t: 'Nobody is banned.', note: 1 }]);
  page('EVERYONE', [{ t: 'SEND EVERYONE HOME', f: () => { adm('home'); say('Sent everyone home.'); } }, ...Object.keys(EM_TYPES).map(k => ({ t: 'START: ' + EM_TYPES[k].title, f: () => { adm('em', '*', k); say('Started a ' + EM_TYPES[k].title + '.'); } }))]);
  page('LEVELS', [{ t: 'YOUR LEVEL: ' + myLevel(), note: 1 }, { t: '+1 LEVEL', f: () => giveLevels(1) }, { t: '+5 LEVELS', f: () => giveLevels(5) }, { t: 'MAX LEVEL', f: () => giveLevels(MAX_LEVEL) }]);
  if (isOwner) page('ADMINS', adminList.length ? adminList.map(a => ({ t: 'REMOVE ' + String(a.n || 'UNKNOWN').slice(0, 14), hot: 1, f: () => { revokeAdmin(a.k); say((a.n || 'That player') + ' is no longer an admin.'); } })) : [{ t: 'No admins yet.', note: 1 }]);
  return P;
}
function giveLevels(k) { const L = myLevel(); if (L >= MAX_LEVEL) return; gainXP(xpFor(Math.min(MAX_LEVEL, L + k)) - ME.xp + 1, isOwner ? 'OWNER POWERS' : 'ADMIN POWERS'); }
function drawStaff() {
  const P = STAFF, X = P.x, W = P.W, H = P.H, pages = staffPages(); P.spots = []; P.dirty = false;
  let at = pages.findIndex(p => p.cat === P.cat && p.sub === P.sub); if (at < 0) at = Math.max(0, pages.findIndex(p => p.cat === P.cat)); const pg = pages[at]; P.cat = pg.cat; P.sub = pg.sub;
  X.fillStyle = '#14161c'; X.fillRect(0, 0, W, H); X.fillStyle = isOwner ? '#5a4410' : '#103a5a'; X.fillRect(0, 0, W, 96);
  pText(P, (isOwner ? '★ OWNER' : '◆ ADMIN') + ' TABLET', 24, 28, 24, isOwner ? '#ffd34a' : '#6ad0ff'); pText(P, pg.cat + (pg.n > 1 ? ' ' + (pg.sub + 1) : ''), 24, 68, 44, '#fff', 'left', W - 140, '{s}px Bangers, Impact, sans-serif');
  pBtn(P, W - 96, 14, 76, 68, '✕', () => STAFF.close(), { bg: '#6a1a1a' });
  const row = (b, x, y, w) => { if (!b) return; if (b.note) { pText(P, b.t, x + 12, y + 40, 26, '#b8c0e0', 'left', w - 24); return; } pBtn(P, x, y, w, 80, b.t + (typeof b.on === 'boolean' ? (b.on ? '  ● ON' : '  ○ OFF') : ''), b.f, { bg: b.sel ? '#b8860e' : b.hot ? '#8a1f24' : b.on ? '#2a7a4a' : '#3a3270', size: 28 }); };
  pg.rows.forEach((b, i) => { const y = 112 + i*92; if (Array.isArray(b)) b.forEach((q, j) => row(q, 16 + j*((W - 40)/2 + 8), y, (W - 40)/2)); else row(b, 16, y, W - 32); });
  const go = d => () => { const q = pages[(at + d + pages.length) % pages.length]; P.cat = q.cat; P.sub = q.sub; if (q.cat !== 'PLAYERS') P.sel = null; };
  pBtn(P, 16, H - 96, 150, 80, '◀', go(-1), { bg: '#c4392e' }); pBtn(P, W - 166, H - 96, 150, 80, '▶', go(1), { bg: '#c4392e' }); pText(P, (at + 1) + ' / ' + pages.length, W/2, H - 56, 28, '#b8c0e0', 'center');
  P.tex.needsUpdate = true;
}
let yPrev = false;
onTick(35, dt => {
  const staff = isOwner || isAdmin; if (!staff) { if (STAFF.open) STAFF.close(); return; }
  const y = mode === 'vr' && !!hands[0].gp?.buttons?.[5]?.pressed; if (y && !yPrev) { STAFF.open = !STAFF.open; STAFF.dirty = true; sfx(STAFF.open ? 'on' : 'off'); } yPrev = y;
  STAFF.g.visible = STAFF.open; if (!STAFF.open) return;
  if (mode === 'vr' && hands[0].ctrl) { headWorld(_hp); STAFF.g.position.copy(hands[0].pos).add(_v.set(0, 0.12, 0)); STAFF.g.lookAt(_hp); }
  else { STAFF.g.position.set(0.05, 0, -0.42).applyMatrix4(camera.matrixWorld); STAFF.g.quaternion.copy(camera.getWorldQuaternion(_q)); }
  STAFF.redrawT = (STAFF.redrawT || 0) - dt; if (STAFF.dirty || STAFF.redrawT <= 0) { STAFF.redrawT = 1; drawStaff(); }
  panelTick(STAFF, dt);
});
// ----- you, in your own body. In first person you see your own arms and hands, exactly where your controllers are (your hands stop
// at walls, like they do for everyone else); your head and body would only get in your eyes, so they're drawn just in the mirror -----
const SELF_P = { head: new V3(), hq: new Q4(), hand: [new V3(), new V3()], handQ: [new Q4(), new Q4()], grip: [0, 0], trig: [0, 0], vel: new V3(), fly: 0, claws: false };
onTick(60, (dt, at) => {
  if (!SELF) return; const P = SELF_P; P.head.copy(at); camera.getWorldQuaternion(P.hq); P.vel.copy(vel); P.fly = PW.fly ? 1 : 0; P.claws = !!PW.claws;
  for (const i of [0, 1]) { const h = hands[i], live = mode === 'vr' && h.ctrl && !h.lost;
    P.hand[i].copy(live ? h.last : h.pos); if (live) h.ctrl.getWorldQuaternion(P.handQ[i]); else P.handQ[i].copy(P.hq);
    P.grip[i] = mode === 'vr' ? h.grip || 0 : 0.85; P.trig[i] = mode === 'vr' ? h.trig || 0 : 0.6; }
  posePlayer(SELF, P, dt);
  showPlayer(SELF, false, !!mode && !ME.ko);
});
