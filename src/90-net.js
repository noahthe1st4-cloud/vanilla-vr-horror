// =====================================================================================================================
// ---------- multiplayer: peer to peer over WebRTC (trystero), the same way as before: relays, passing messages on for players who
// can't reach each other, public lobbies of 20, private room codes, and voice chat ----------
// =====================================================================================================================
const MAX_PLAYERS = 20;
const peers = new Map();
let selfId = 'me-' + Math.random().toString(36).slice(2, 10);
let room = null, sendPose = null, sendProf = null, sendFx = null, sendEm = null, sendNews = null;
const RELAYS = ['wss://nos.lol', 'wss://relay.primal.net', 'wss://relay.snort.social', 'wss://offchain.pub', 'wss://nostr.bitcoiner.social', 'wss://relay.nostr.net', 'wss://nostr.oxtr.dev', 'wss://strfry.shock.network'];
const TURN_SERVERS = [];
const NET_CFG = () => ({ appId: 'cape-calloway-2026', relayUrls: RELAYS, relayRedundancy: RELAYS.length,
  rtcConfig: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, ...TURN_SERVERS] } });
const TRYSTERO = 'https://cdn.jsdelivr.net/npm/trystero@0.25.4/+esm';
// ---------- who can hear whom (everybody says who they can hear; anybody who can't hear somebody gets them passed on) ----------
const NET = { run: 0, dir: new Map(), ros: new Map(), virt: new Map(), need: new Map(), via: new Map(), recv: {}, raw: null, rosRaw: null, n: 0, quota: new Map() };
const NET_QUIET = 7000;
function netReset() { NET.run++; for (const k of ['dir', 'ros', 'virt', 'need', 'via', 'quota']) NET[k].clear(); NET.recv = {}; NET.raw = NET.rosRaw = null; NET.join = null; }
const netHears = (id, ms = NET_QUIET) => performance.now() - (NET.dir.get(id) ?? -1e9) < ms;
const netLinked = id => NET.dir.has(id) || NET.virt.has(id);
const netHash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
function netPassed(d, id) {
  if (!d || typeof d.n !== 'string') return; const now = performance.now();
  if (typeof d.t === 'string') {
    if (d.t === id || d.t === selfId || !NET.dir.has(d.t)) return;
    const q = NET.quota.get(id) || { t: now, n: 0 }; if (now - q.t > 1000) { q.t = now; q.n = 0; } q.n++; NET.quota.set(id, q); if (q.n > 400) return;
    NET.raw?.({ f: id, n: d.n, d: d.d }, d.t); return;
  }
  const f = d.f; if (typeof f !== 'string' || f === selfId || !NET.recv[d.n]) return;
  NET.need.set(f, now); if (netHears(f, 3000)) return;
  NET.virt.set(f, now); if (!NET.via.has(f)) NET.via.set(f, id);
  if (!peers.has(f)) NET.join?.(f);
  NET.recv[d.n](d.d, f);
}
function netWatch(run) {
  if (run !== NET.run || !room) return; const now = performance.now();
  let L = null; try { L = room.getPeers?.(); } catch (e) {}
  if (L) { const ids = Array.isArray(L) ? L : Object.keys(L); for (const id of ids) if (!NET.dir.has(id) || !peers.has(id)) { if (!NET.dir.has(id)) NET.dir.set(id, now); NET.join?.(id); } for (const id of [...NET.dir.keys()]) if (!ids.includes(id)) NET.dir.delete(id); }
  if ((NET.n++ & 1) === 0) NET.rosRaw?.({ h: [...NET.dir.keys()].filter(id => netHears(id)).slice(0, 40) });
  const want = new Set(); for (const [c, r] of NET.ros) { if (!netHears(c) || now - r.t > NET_QUIET) continue; for (const id of r.h) if (id !== selfId && (!netHears(id) || now - (NET.need.get(id) ?? -1e9) < NET_QUIET)) want.add(id); }
  NET.via.clear();
  for (const id of want) { let best = null, bs = Infinity; const key = [selfId, id].sort().join('|'); for (const [c, r] of NET.ros) if (c !== id && netHears(c) && now - r.t < NET_QUIET && r.h.includes(id)) { const h = netHash(c + key); if (h < bs) { bs = h; best = c; } } if (best) { NET.via.set(id, best); if (!NET.dir.has(id) && !NET.greeted?.has(id)) { (NET.greeted ||= new Set()).add(id); NET.join?.(id); } } }
  for (const id of NET.greeted || []) if (!NET.via.has(id)) NET.greeted.delete(id);
  for (const [id, t] of NET.virt) if (now - t > 9000) NET.virt.delete(id);
  for (const id of [...peers.keys()]) if (!netLinked(id) && !NET.via.has(id)) removePeer(id);
}
// ---------- other players ----------
function addPeer(id) {
  if (peers.has(id)) return peers.get(id);
  const A = makePlayer();
  const p = { id, A, name: 'Player', hero: 'ms', suit: 0, suited: false, civ: civDefault(), level: 1, known: false, home: -1, joinT: Infinity,
    head: new V3(0, -50, 0), tHead: new V3(0, -50, 0), hq: new Q4(), tHq: new Q4(), hand: [new V3(), new V3()], tHand: [new V3(), new V3()], handQ: [new Q4(), new Q4()], tHandQ: [new Q4(), new Q4()],
    vel: new V3(), last: new V3(), has: false, flags: 0, fx: { line: [null, null, null], beam: false, fly: false } };
  p.P = { head: p.head, hq: p.hq, hand: p.hand, handQ: p.handQ, grip: [0, 0], trig: [0, 0], vel: p.vel, fly: 0, claws: false };
  p.lines = [makeBeam('#eaf6ff', 0.012, false), makeBeam('#eaf6ff', 0.012, false), makeBeam('#2a2a2a', 0.015, false)]; p.beam = makeBeam('#ffd060', 0.09); p.beam2 = makeBeam('#ffd060', 0.09); p.chain = [makeChain('#ff8a30'), makeChain('#ff8a30')]; p.ham = makeHammer();
  p.tag = makeTag(); scene.add(p.tag);
  peers.set(id, p); dressPeer(p); return p;
}
function removePeer(id) {
  const p = peers.get(id); if (!p) return;
  disposePlayer(p.A); scene.remove(p.tag, p.ham); for (const m of [p.bubbleM, p.bikeM, p.cell]) if (m) scene.remove(m); for (const l of [...p.lines, p.beam, p.beam2]) l.visible = false; for (const c of p.chain) { chainTick(c, null, 0, false); for (const m of c.seg) scene.remove(m); }
  detachVoice(p); peers.delete(id);
  phoneDirty = true; claimHome();
}
function dressPeer(p) { dressPlayer(p.A, p.suited ? heroLook(p.hero, p.suit) : civLook(p.civ)); drawTag(p); }
// the name over their head: their hero name in a suit, their own name out of it. If their secret's out, both
function makeTag() { const t = canvasTex(512, 128, () => {}); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true })); s.scale.set(0.9, 0.225, 1); s.userData.t = t; return s; }
function drawTag(p) {
  const H = HERO_BY[p.hero] || HEROES[0], top = p.suited ? H.name : p.name, sub = p.suited && p.known ? '(' + p.name + ')' : !p.suited && p.known ? '(' + H.name + ')' : '', col = p.owner ? '#ffd34a' : p.admin ? '#6ad0ff' : p.suited ? H.col : '#ffffff';
  redraw(p.tag.userData.t, (x, W, Hh) => { x.clearRect(0, 0, W, Hh); x.fillStyle = 'rgba(10,12,18,.55)'; x.beginPath(); x.roundRect(20, 10, W - 40, sub ? 108 : 70, 30); x.fill();
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = col; fitText(x, (p.owner ? '★ ' : p.admin ? '◆ ' : '') + top, W - 70, 52, p.suited ? '{s}px Bangers, Impact, sans-serif' : '900 {s}px Nunito, sans-serif'); x.fillText((p.owner ? '★ ' : p.admin ? '◆ ' : '') + top, W/2, 46);
    if (sub) { x.fillStyle = '#ffb0a0'; x.font = '800 30px Nunito, sans-serif'; x.fillText(sub, W/2, 92); } });
}
const relabel = p => drawTag(p);
function myProf() { return { n: myName, h: ME.hero, s: suitOf(ME.hero), c: ME.civ, su: ME.suited ? 1 : 0, l: myLevel(), k: ME.known ? 1 : 0, ho: ME.home, j: MY_JOIN, t: Date.now(), b: BUILD, p: peers.size + 1 }; }
netProfile = () => sendProf?.(myProf());
function onProf(d, id) {
  if (!d || typeof d !== 'object') return; const p = addPeer(id);
  p.name = String(d.n || 'Player').slice(0, 14); p.hero = HERO_BY[d.h] ? d.h : 'ms'; p.suit = clamp(d.s | 0, 0, 2); p.suited = !!d.su; p.level = clamp(d.l | 0, 1, MAX_LEVEL); p.known = !!d.k; p.seen = Math.min(99, +d.p || 0);
  if (d.c && typeof d.c === 'object') { const c = {}; for (const k of ['top', 'hat', 'hatC', 'glasses', 'fur']) c[k] = Math.max(0, d.c[k] | 0); p.civ = c; }
  const ho = Number.isInteger(d.ho) ? d.ho : -1, jt = +d.j || Infinity; if (p.home !== ho || p.joinT !== jt) { p.home = ho; p.joinT = jt; claimHome(); }
  if (Number.isFinite(d.t)) { p.clk = Math.max(p.clk ?? -Infinity, d.t - Date.now()); clockSync(); }
  if (/^[0-9a-f]{64}$/.test(d.dk || '')) p.devPub = d.dk;
  dressPeer(p); phoneDirty = true; if (buildNum(d.b) > buildNum(BUILD)) checkUpdate();
}
// everyone's clock follows whoever has been in the room longest (the best guess is the message that took the least time to arrive)
function clockSync() { let L = null; for (const p of peers.values()) if (Number.isFinite(p.joinT) && p.clk !== undefined && (p.joinT < MY_JOIN || (p.joinT === MY_JOIN && p.id < selfId)) && (!L || p.joinT < L.joinT || (p.joinT === L.joinT && p.id < L.id))) L = p; const o = L ? clamp(L.clk, -9e7, 9e7) : 0; if (Math.abs(o - NETT.off) > 60) NETT.off = o; }
// ----- where you are, 20 times a second -----
const r3 = v => Math.round(v*1000)/1000, r2 = v => Math.round(v*100)/100;
let poseTimer = 0;
const _pq = new Q4(), _pe = new THREE.Euler();
function poseMsg() {
  headWorld(tA); camera.getWorldQuaternion(_pq); const out = [r3(tA.x), r3(tA.y), r3(tA.z), r3(_pq.x), r3(_pq.y), r3(_pq.z), r3(_pq.w)];
  for (const i of [0, 1]) { const P = SELF_P.hand[i], q = SELF_P.handQ[i]; out.push(r3(P.x), r3(P.y), r3(P.z), r3(q.x), r3(q.y), r3(q.z), r3(q.w)); }
  out.push(r2(SELF_P.grip[0]), r2(SELF_P.grip[1]), (PW.fly ? 1 : 0) | (ME.ko ? 4 : 0) | (ME.atHome ? 8 : 0) | (PW.claws ? 16 : 0) | (PW.ham === 'hand' ? 32 : 0) | (CELL.held === 0 ? 64 : 0) | (CELL.held === 1 ? 128 : 0), r2(vel.x), r2(vel.y), r2(vel.z), r2(SELF_P.trig[0]), r2(SELF_P.trig[1])); if (FLIP.tilt) out.push(r3(FLIP.q.x), r3(FLIP.q.y), r3(FLIP.q.z), r3(FLIP.q.w));
  return out;
}
function onPose(d, id) {
  if (!Array.isArray(d) || d.length < 27 || !d.slice(0, 27).every(Number.isFinite)) return; const p = addPeer(id);
  p.tHead.set(d[0], d[1], d[2]); p.tHq.set(d[3], d[4], d[5], d[6]).normalize();
  for (const i of [0, 1]) { const o = 7 + i*7; p.tHand[i].set(d[o], d[o + 1], d[o + 2]); p.tHandQ[i].set(d[o + 3], d[o + 4], d[o + 5], d[o + 6]).normalize(); }
  p.P.grip[0] = d[21]; p.P.grip[1] = d[22]; p.flags = d[23] | 0; p.vel.set(d[24], d[25], d[26]); p.P.trig[0] = +d[27] || 0; p.P.trig[1] = +d[28] || 0; p.P.claws = !!(p.flags & 16);
  if (d.length >= 33 && d.slice(29, 33).every(Number.isFinite)) { const was = !!p.tT; p.qT ||= new Q4(); p.tTq ||= new Q4(); p.tT = p.tTq.set(d[29], d[30], d[31], d[32]).normalize(); if (!was) p.qT.copy(p.tT); } else p.tT = null;
  if (!p.has || p.head.distanceTo(p.tHead) > 8) { p.head.copy(p.tHead); p.hq.copy(p.tHq); for (const i of [0, 1]) { p.hand[i].copy(p.tHand[i]); p.handQ[i].copy(p.tHandQ[i]); } }
  p.has = true; p.seenAt = performance.now();
}
function netTick(dt) {
  poseTimer += dt;
  if (sendPose && started && poseTimer > (peers.size > 10 ? 0.07 : 0.05) && peers.size) { poseTimer = 0; sendPose(poseMsg()); }
  const k = 1 - Math.exp(-15*dt);
  headWorld(tA);
  for (const p of peers.values()) {
    if (!p.has) { showPlayer(p.A, false, false); p.tag.visible = false; continue; }
    p.head.lerp(p.tHead, k); p.hq.slerp(p.tHq, k); for (const i of [0, 1]) { p.hand[i].lerp(p.tHand[i], k); p.handQ[i].slerp(p.tHandQ[i], k); }
    const far = p.head.distanceTo(tA); const vis = far < 260; showPlayer(p.A, vis, vis && far < 70);
    p.tag.visible = vis && far < 60; p.tag.position.copy(p.head).setY(p.head.y + 0.42);
    if (p.tT) { p.qT.slerp(p.tT, k); p.P.T = p.qT; } else p.P.T = null;
    if (vis) { p.P.fly = p.flags & 1 ? 1 : 0; p.P.big = p.flags & 8 ? 0 : 1; if (far < 90 || (frameN & 3) === 0) posePlayer(p.A, p.P, far < 90 ? dt : dt*4); }
    peerPowerTick(p, dt, vis, far);
    // their powers, as everyone sees them
    for (const i of [0, 1, 2]) { const a = p.fx.line[i]; if (a && vis) setBeam(p.lines[i], p.hand[i === 2 ? 1 : i], a); else p.lines[i].visible = false; }
    if ((p.flags & 1) && vis && Math.random() < 0.4) spark(_v.copy(p.head).setY(p.head.y - 1), _fxv.set(0, 0, 0), '#fff0c0', 0.06, 0.4);
  }
}
onTick(80, netTick);
const netKey = k => typeof k === 'string' && /^[cpq][0-9]+_[0-9]+(_[0-9]+)?$/.test(k) ? k : '', netCol = c => /^#[0-9a-f]{6}$/i.test(c) ? c : null;
// ----- their powers: what they did, so you see it too -----
fxOut = (k, d) => sendFx?.({ k, ...d });
function onFx(d, id) {
  const p = peers.get(id); if (!p || !d || typeof d.k !== 'string') return; const V = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite) ? new V3(...a) : null;
  switch (d.k) {
    case 'line': { const i = clamp(d.i | 0, 0, 2); p.fx.line[i] = V(d.a); if (p.fx.line[i]) sfx('thwip', p.hand[i === 2 ? 1 : i]); break; }
    case 'beam': p.fx.beam = d.on ? { o: ['h0', 'h1', 'eyes', 'chest'].includes(d.o) ? d.o : 'h1', c: /^#[0-9a-f]{6}$/i.test(d.c) ? d.c : '#ffd060', w: clamp(+d.w || 0.08, 0.02, 1.5), b: !!d.b } : null; if (d.on) sfx('beam', p.head); break;
    case 'chain': { const i = clamp(d.i | 0, 0, 1); p.fx.chain = p.fx.chain || [0, 0]; p.fx.chain[i] = d.on ? 1 : 0; if (d.on) sfx('grapple', p.hand[i]); break; }
    case 'fire': { const i = clamp(d.i | 0, 0, 1); p.fx.fire = p.fx.fire || [0, 0]; p.fx.fire[i] = d.on ? 1 : 0; break; }
    case 'frost': frostCone(p.head.clone(), _v.set(0, 0, -1).applyQuaternion(p.hq).clone(), true); break;
    case 'bolt': { const at = V(d.p); if (at) lightningAt(at, true); break; }
    case 'roar': roarFx(p.head.clone(), true); break;
    case 'fly': p.fx.fly = !!d.on; if (d.on) sfx('takeoff', p.head); break;
    case 'dash': burst(p.head, HERO_BY[p.hero].col, 20, 6); sfx('dash', p.head); break;
    case 'suit': burst(_v.copy(p.head).setY(p.head.y - 0.6), HERO_BY[p.hero].col, 40, 3, 0.07, 0.9, 0); flashAt(p.head, HERO_BY[p.hero].col, 0.25); sfx(d.on ? 'suitup' : 'suitdown', p.head); break;
    case 'flash': flashAt(p.head, '#fff6d0', 1.4); sfx('flash', p.head); break;
    case 'slam': { const at = V(d.p); if (at) { dustRing(at, 5, 36); burst(at, '#ffcf80', 30, 8, 0.1, 0.6, 9); sfx('slam', at); } break; }
    case 'clap': sfx('thunder', p.head); break;
    case 'smoke': { const at = V(d.p); if (at) smokeCloud(at, true); break; }
    case 'con': { const o = V(d.o), dir = V(d.d), f = V(d.f); if (o && dir && f && typeof d.kind === 'string') { const c = buildConstruct(d.kind, d.i | 0, o, dir, { col: /^#[0-9a-f]{6}$/i.test(d.col) ? d.col : '#3ad0ff', f: [f.x, f.y, f.z] }); if (c) { c.remote = id; if (c.hand !== undefined) { c.follow = p; } } } break; }
    case 'boom': sonicBoomFx(p.head, p.vel); PEOPLE.scare?.(p.head, 14, 2); break;
    case 'bubble': p.fx.bubble = !!d.on; sfx(d.on ? 'takeoff' : 'off', p.head); break;
    case 'bike': p.fx.bike = !!d.on; sfx(d.on ? 'takeoff' : 'off', p.head); burst(p.head, HERO_BY[p.hero].col, 20, 4, 0.08, 0.6); break;
    case 'ham': { const at = V(d.p); p.fx.ham = d.s === 'stuck' && at ? 'stuck' : d.s === 'back' ? 'back' : null; if (p.fx.ham === 'stuck') { p.ham.position.copy(at); burst(at, '#cfe8ff', 20, 5); dustRing(at, 1.5, 12); sfx('slam', at); } else if (d.s === 'back') sfx('glide', p.ham.position); break; }
    case 'hold': { const at = V(d.p); if (!at || !CAR_KINDS[d.kk]) break; const o = PROPS.remote({ key: netKey(d.key), kk: d.kk, c: netCol(d.c), y: +d.y || 0 }, at, null); nkE.setFromQuaternion(p.hq, 'YXZ'); o.rem = { p, i: d.i ? 1 : 0, y: o.yaw - nkE.y, off: p.hand[d.i ? 1 : 0].clone().sub(at).clampLength(0, 8).applyAxisAngle(Y_UP, -o.yaw) }; o.held = 2; o.rest = false; o.box.off = true; for (const i of [0, 1]) if (PW.held[i] === o) PW.held[i] = null; sfx('lift', at); break; }
    case 'car': { const at = V(d.p), v = V(d.v); if (!at || !v || !CAR_KINDS[d.kk]) break; const o = PROPS.remote({ key: netKey(d.key), kk: d.kk, c: netCol(d.c), y: +d.y || 0 }, at, v.clampLength(0, 60)), go = !d.r; for (const i of [0, 1]) if (PW.held[i] === o) PW.held[i] = null; o.rest = !go; o.spin = go ? clamp(+d.s || 0, -6, 6) : 0; o.thrown = go ? 2 : 0; o.t = 0; if (v.length() > 8) sfx('throw', at); break; }
    case 'cshot': { const o = V(d.o), v = V(d.v); if (o && v && SHOTS.length < 60) { shoot({ kind: 'crook', o, v: v.clampLength(0, 60), col: netCol(d.c) || '#ffd27a', size: clamp(+d.z || 0.04, 0.02, 0.3), dmg: clamp(+d.d || 0, 0, 12), life: clamp(+d.l || 1.5, 0.2, 3) }); sfx('shot', o); flashAt(o, '#ffd080', 0.15); } break; }
    case 'bslam': { const at = V(d.p); if (at) bossSlam(at, true); break; }
    case 'shot': { const o = V(d.o), v = V(d.v); if (o && v && ['net', 'fist', 'smoke', 'repulsor', 'hammer'].includes(d.kk)) shoot({ kind: d.kk, o, v, col: /^#[0-9a-f]{6}$/i.test(d.c) ? d.c : '#ffffff', size: clamp(+d.z || 0.2, 0.02, 0.5), grav: +d.g || 0, life: clamp(+d.l || 3, 0.2, 4), fake: true }); break; }
  }
}
// ----- emergencies and the news, shared -----
netEm = (k, d) => sendEm?.({ ...d, k, n: d.k });   // (n: which person it's about. Their number used to overwrite the kind of message, and every hit was thrown away)
let netNews = t => sendNews?.({ t });
// ----- connecting -----
async function connect(roomKeyName) {
  setStatus('Connecting…');
  try {
    const T = await import(TRYSTERO);
    selfId = T.selfId; room = T.joinRoom(NET_CFG(), roomKeyName);
    room.__key = roomKeyName; netReset(); const run = NET.run, live = () => run === NET.run && !!room;
    let oldApi = false;
    const action = name => {
      const a = room.makeAction(name); const old = Array.isArray(a); if (old) oldApi = true;
      const raw = (d, to) => { try { const q = old ? a[0](d, to) : a.send(d, to ? { target: to } : undefined); q?.catch?.(() => {}); return q; } catch (e) {} };
      let n = 0;
      const send = (d, to) => {
        if (!live()) return;
        if (to) { if (NET.dir.has(to)) raw(d, to); if (NET.via.has(to)) NET.raw?.({ t: to, n: name, d }, NET.via.get(to)); return; }
        if (NET.dir.size) raw(d);
        if (NET.via.size && (name !== 'pose' || (n++ & 1) === 0)) for (const [id, c] of NET.via) NET.raw?.({ t: id, n: name, d }, c);
      };
      const on = fn => { NET.recv[name] = fn; const got = (d, id) => { if (!live()) return; NET.dir.set(id, performance.now()); if (!peers.has(id)) NET.join?.(id); try { fn(d, id); } catch (e) { console.warn('net ' + name, e); } }; if (old) a[1](got); else a.onMessage = (d, meta) => got(d, meta?.peerId ?? meta); };
      return [send, on, raw];
    };
    const roomEvent = (name, fn) => { if (oldApi) room[name](fn); else room[name] = fn; };
    { const [, on, raw] = action('rly'); NET.raw = raw; on(netPassed); } delete NET.recv.rly;
    { const [, on, raw] = action('ros'); NET.rosRaw = raw; on((d, id) => { if (Array.isArray(d?.h)) NET.ros.set(id, { t: performance.now(), h: d.h.filter(q => typeof q === 'string').slice(0, 40) }); }); } delete NET.recv.ros;
    let on;
    [sendPose, on] = action('pose'); on(onPose);
    [sendProf, on] = action('prof'); on(onProf);
    [sendFx, on] = action('fx'); on(onFx);
    [sendEm, on] = action('em'); on((d, id) => { if (d && typeof d.k === 'string' && Number.isFinite(d.id)) emNet(d.k, d.k === 'start' ? d : { ...d, k: d.n }, id); });
    [sendNews, on] = action('news'); on(d => { if (typeof d?.t === 'string') newsItem(d.t.slice(0, 120), 'news', false); });
    addStreamTo = (s, id) => oldApi ? room.addStream(s, id) : room.addStream(s, id ? { target: id } : {});
    removeStreamAll = s => room.removeStream(s);
    roomEvent('onPeerStream', (stream, id) => { if (live()) attachVoice(id, stream); });
    if (micStream) quiet(() => addStreamTo(micStream));
    const greet = NET.join = id => {
      if (!live() || id === selfId) return; addPeer(id);
      sendProf(myProf(), id); poseTimer = 9;
      for (const e of emSnapshot()) sendEm({ k: 'start', ...e }, id);
      phoneDirty = true;
    };
    roomEvent('onPeerJoin', id => { if (!live()) return; NET.dir.set(id, performance.now()); greet(id); if (micStream) quiet(() => addStreamTo(micStream, id)); });
    roomEvent('onPeerLeave', id => { if (!live()) return; NET.dir.delete(id); NET.ros.delete(id); NET.virt.delete(id); removePeer(id); });
    { const iv = setInterval(() => { if (!live()) clearInterval(iv); else netWatch(run); }, 1000); }
    setStatus('');
  } catch (e) { console.warn(e); notify('Multiplayer could not connect. Playing solo for now.', 'net'); }
  phoneDirty = true;
}
// ----- rooms: public lobbies of 20, or a private code -----
let emResend = 0, roomName = '', joinedAt = 0, roomChain = Promise.resolve(), matchRun = 0, matching = false, pubNow = 0;
const waitMs = ms => new Promise(r => setTimeout(r, ms));
function goRoom(key, shown) { roomChain = roomChain.then(() => goRoomNow(key, shown)).catch(() => {}); return roomChain; }
async function goRoomNow(key, shown) {
  const old = room; room = null; netReset();
  sendPose = sendProf = sendFx = sendEm = sendNews = null; addStreamTo = removeStreamAll = null;
  try { await old?.leave?.(); } catch (e) {}
  for (const id of [...peers.keys()]) removePeer(id);
  for (const E of [...EMS.list]) emClear(E);
  roomName = shown; joinedAt = Date.now();
  await connect(key);
  if (room) room.__key = key; else setTimeout(() => { if (!room && roomName === shown) goRoom(key, shown); }, 6000);
  claimHome(); phoneDirty = true; if (started) goHome();   // (everyone in a lobby starts in the house)
}
const pubKey = i => 'pub-' + i, pubName = i => 'PUBLIC ' + i;
function crowd() { let n = peers.size + 1; for (const p of peers.values()) n = Math.max(n, p.seen || 0); return n; }
async function joinPublic(from = 1) {
  if (banLeft()) return toJail();
  const run = ++matchRun; matching = true;
  for (let i = from; i <= from + 60; i++) {
    pubNow = i; if (kickedFrom(pubKey(i))) continue;
    await goRoom(pubKey(i), pubName(i)); await waitMs(4500); if (run !== matchRun) return;
    if (crowd() <= MAX_PLAYERS) break;
  }
  if (run === matchRun) matching = false; phoneDirty = true;
}
setInterval(() => {
  if (!room || !sendProf) return; sendProf(myProf());
  if (amLeader() && (++emResend % 3) === 0) for (const e of emSnapshot()) sendEm?.({ k: 'start', ...e });   // (so nobody misses one)
  if (matching || !String(roomName).startsWith('PUBLIC') || crowd() <= MAX_PLAYERS || Date.now() - joinedAt < 6000) return;
  if ([...peers.values()].every(p => !p.joinT || p.joinT < MY_JOIN)) { notify(roomName + ' is full. Moving you to the next lobby.', 'net'); joinPublic(pubNow + 1); }
}, 2000);
async function switchRoom(code) {
  code = cleanRoom(code); if (banLeft()) return toJail();
  if (!code) { joinPublic(); return; }
  if (code === roomName && room) return;
  if (kickedFrom(code.toLowerCase())) { notify('You were kicked from ' + code + '. Try again later.', 'net'); return; }
  const run = ++matchRun; matching = false; await goRoom(code.toLowerCase(), code);
  for (let w = 0; w < 8000; w += 500) { await waitMs(500); if (run !== matchRun) return; if (peers.size + 1 > MAX_PLAYERS) { notify('Room ' + code + ' is full. Finding a public lobby.', 'net'); joinPublic(); return; } }
}
// (no owner, admins, kicks or bans: everyone in a room is just a player)
const kickedFrom = () => false, banLeft = () => 0, toJail = () => {};
// =====================================================================================================================
// ---------- voice chat: your mic goes to everyone in the room, and you hear each player from where they are ----------
// =====================================================================================================================
let micStream = null, micMuted = false, addStreamTo = null, removeStreamAll = null, micBusy = false, micError = '';
let micWanted = stored('cc_mic') !== '0';
const quiet = r => { try { const x = r(); if (Array.isArray(x)) x.forEach(y => y?.catch?.(() => {})); else x?.catch?.(() => {}); } catch (e) {} };
async function enableMic() {
  if (micStream) return true; if (micBusy) return false; micBusy = true;
  if (!navigator.mediaDevices?.getUserMedia) { micBusy = false; micError = 'No microphone in this browser'; return false; }
  try { micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
  catch (e) { micError = 'Mic blocked: allow it in the browser'; return false; } finally { micBusy = false; }
  micError = ''; micStream.getAudioTracks().forEach(t => t.enabled = !micMuted); if (addStreamTo) quiet(() => addStreamTo(micStream)); phoneDirty = true; return true;
}
function disableMic() { if (!micStream) return; if (removeStreamAll) quiet(() => removeStreamAll(micStream)); micStream.getTracks().forEach(t => t.stop()); micStream = null; phoneDirty = true; }
function setMicWanted(on) { micWanted = on; store('cc_mic', on ? '1' : '0'); if (on) enableMic(); else disableMic(); }
function toggleMute() { if (!micStream) return; micMuted = !micMuted; micStream.getAudioTracks().forEach(t => t.enabled = !micMuted); sfx(micMuted ? 'off' : 'on'); watchDirty = true; }
function attachVoice(id, stream) {
  const p = addPeer(id); detachVoice(p); startAudio(); if (!ac) return;
  const el = new Audio(); el.srcObject = stream; el.muted = true; el.play().catch(() => {});
  const src = ac.createMediaStreamSource(stream), pan = ac.createPanner(); pan.panningModel = 'HRTF'; pan.distanceModel = 'inverse'; pan.refDistance = 1.2; pan.maxDistance = 40; pan.rolloffFactor = 1.1;
  const g = ac.createGain(); g.gain.value = 1.8; const an = ac.createAnalyser(); an.fftSize = 256;
  src.connect(an); src.connect(pan).connect(g).connect(ac.destination); p.voice = { el, src, pan, g, an, buf: new Uint8Array(256), level: 0 };
}
function detachVoice(p) { if (!p.voice) return; try { p.voice.src.disconnect(); p.voice.pan.disconnect(); p.voice.g.disconnect(); } catch (e) {} p.voice.el.srcObject = null; p.voice = null; }
let awayAt = 0;
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') awayAt ||= performance.now(); else { const a = awayAt; awayAt = 0; if (a && ac?.state !== 'running') ac?.resume?.().catch(() => {}); for (const p of peers.values()) if (p.voice?.el.paused) p.voice.el.play().catch(() => {}); } });
let muteBtnPrev = false;
onTick(82, () => {
  const mb = mode === 'vr' && !!hands[0].gp?.buttons?.[3]?.pressed; if (mb && !muteBtnPrev) toggleMute(); muteBtnPrev = mb;   // (left thumbstick click)
  if (!ac) return;
  for (const p of peers.values()) { const v = p.voice; if (!v) continue; v.g.gain.value = !p.has ? 0 : 1.8; setAudioPos(v.pan, p.head.x, p.head.y, p.head.z);
    v.an.getByteTimeDomainData(v.buf); let s = 0; for (let i = 0; i < v.buf.length; i++) { const q = (v.buf[i] - 128)/128; s += q*q; } v.level = Math.max(Math.sqrt(s/v.buf.length), v.level*0.9); p.tag.material.color.set(v.level > 0.03 ? '#8cff9a' : '#ffffff'); }
});
// ---------- self-update: if the live page is newer, reload (or, in VR, buzz your phone and reload when you leave VR) ----------
let updateReady = false;
const buildNum = b => parseInt(String(b || '').slice(1)) || 0;
async function checkUpdate() {
  if (updateReady || (document.hidden && !renderer.xr.isPresenting) || location.protocol === 'file:' || location.hostname === 'localhost') return;
  try { const t = await (await fetch(location.pathname + '?u=' + Date.now(), { cache: 'no-store' })).text(); const m = t.match(/const BUILD = '([^']+)'/); if (!m || m[1] === BUILD) return;
    updateReady = true; if (renderer.xr.isPresenting) { notify('UPDATE READY: quit the game and open it again to get the new version.', 'bad'); renderer.xr.getSession()?.addEventListener('end', () => location.reload()); } else location.reload(); } catch (e) {}
}
setTimeout(checkUpdate, 5000); setInterval(checkUpdate, 45000);
