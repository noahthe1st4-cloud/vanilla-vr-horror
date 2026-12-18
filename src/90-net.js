// =====================================================================================================================
// ---------- multiplayer: peer to peer over WebRTC (trystero), the same way as before: relays, passing messages on for players who
// can't reach each other, public lobbies of 20, private room codes, voice chat, and the owner's and admins' signed powers ----------
// =====================================================================================================================
const MAX_PLAYERS = 20;
const peers = new Map();
let selfId = 'me-' + Math.random().toString(36).slice(2, 10);
let room = null, sendPose = null, sendProf = null, sendFx = null, sendEm = null, sendNews = null, sendOwn = null, sendAdm = null, sendStaff = null, sendRevk = null;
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
  disposePlayer(p.A); scene.remove(p.tag, p.ham); for (const l of [...p.lines, p.beam, p.beam2]) l.visible = false; for (const c of p.chain) { chainTick(c, null, 0, false); for (const m of c.seg) scene.remove(m); }
  detachVoice(p); peers.delete(id);
  if ((p.owner || p.admin) && !isOwner && !isAdmin && ![...peers.values()].some(q => q.owner || q.admin)) ownerGone();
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
function myProf() { return { n: myName, h: ME.hero, s: suitOf(ME.hero), c: ME.civ, su: ME.suited ? 1 : 0, l: myLevel(), k: ME.known ? 1 : 0, ho: ME.home, j: MY_JOIN, b: BUILD, dk: devPub, p: peers.size + 1 }; }
netProfile = () => sendProf?.(myProf());
function onProf(d, id) {
  if (!d || typeof d !== 'object') return; const p = addPeer(id);
  p.name = String(d.n || 'Player').slice(0, 14); p.hero = HERO_BY[d.h] ? d.h : 'ms'; p.suit = clamp(d.s | 0, 0, 2); p.suited = !!d.su; p.level = clamp(d.l | 0, 1, MAX_LEVEL); p.known = !!d.k; p.seen = Math.min(99, +d.p || 0);
  if (d.c && typeof d.c === 'object') { const c = {}; for (const k of ['top', 'hat', 'hatC', 'glasses', 'fur']) c[k] = Math.max(0, d.c[k] | 0); p.civ = c; }
  const ho = Number.isInteger(d.ho) ? d.ho : -1, jt = +d.j || Infinity; if (p.home !== ho || p.joinT !== jt) { p.home = ho; p.joinT = jt; claimHome(); }
  if (/^[0-9a-f]{64}$/.test(d.dk || '')) p.devPub = d.dk;
  dressPeer(p); phoneDirty = true; if (buildNum(d.b) > buildNum(BUILD)) checkUpdate();
}
// ----- where you are, 20 times a second -----
const r3 = v => Math.round(v*1000)/1000, r2 = v => Math.round(v*100)/100;
let poseTimer = 0;
const _pq = new Q4(), _pe = new THREE.Euler();
function poseMsg() {
  headWorld(tA); camera.getWorldQuaternion(_pq); const out = [r3(tA.x), r3(tA.y), r3(tA.z), r3(_pq.x), r3(_pq.y), r3(_pq.z), r3(_pq.w)];
  for (const i of [0, 1]) { const P = SELF_P.hand[i], q = SELF_P.handQ[i]; out.push(r3(P.x), r3(P.y), r3(P.z), r3(q.x), r3(q.y), r3(q.z), r3(q.w)); }
  out.push(r2(SELF_P.grip[0]), r2(SELF_P.grip[1]), (PW.fly ? 1 : 0) | (ME.ko ? 4 : 0) | (ME.atHome ? 8 : 0) | (PW.claws ? 16 : 0) | (PW.ham === 'hand' ? 32 : 0), r2(vel.x), r2(vel.y), r2(vel.z), r2(SELF_P.trig[0]), r2(SELF_P.trig[1]));
  return out;
}
function onPose(d, id) {
  if (!Array.isArray(d) || d.length < 27 || !d.slice(0, 27).every(Number.isFinite)) return; const p = addPeer(id);
  p.tHead.set(d[0], d[1], d[2]); p.tHq.set(d[3], d[4], d[5], d[6]).normalize();
  for (const i of [0, 1]) { const o = 7 + i*7; p.tHand[i].set(d[o], d[o + 1], d[o + 2]); p.tHandQ[i].set(d[o + 3], d[o + 4], d[o + 5], d[o + 6]).normalize(); }
  p.P.grip[0] = d[21]; p.P.grip[1] = d[22]; p.flags = d[23] | 0; p.vel.set(d[24], d[25], d[26]); p.P.trig[0] = +d[27] || 0; p.P.trig[1] = +d[28] || 0; p.P.claws = !!(p.flags & 16);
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
    if (vis) { p.P.fly = p.flags & 1 ? 1 : 0; if (far < 90 || (frameN & 3) === 0) posePlayer(p.A, p.P, far < 90 ? dt : dt*4); }
    peerPowerTick(p, dt, vis, far);
    // their powers, as everyone sees them
    for (const i of [0, 1, 2]) { const a = p.fx.line[i]; if (a && vis) setBeam(p.lines[i], p.hand[i === 2 ? 1 : i], a); else p.lines[i].visible = false; }
    if ((p.flags & 1) && vis && Math.random() < 0.4) spark(_v.copy(p.head).setY(p.head.y - 1), _fxv.set(0, 0, 0), '#fff0c0', 0.06, 0.4);
  }
}
onTick(80, netTick);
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
    case 'slam': { const at = V(d.p); if (at) { dustRing(at, 5, 36); burst(at, '#ffcf80', 30, 8, 0.1, 0.6, 9); sfx('slam', at); PROPS.blast(at, 10, 16); } break; }
    case 'clap': sfx('thunder', p.head); break;
    case 'smoke': { const at = V(d.p); if (at) smokeCloud(at, true); break; }
    case 'con': { const o = V(d.o), dir = V(d.d), f = V(d.f); if (o && dir && f && typeof d.kind === 'string') { const c = buildConstruct(d.kind, d.i | 0, o, dir, { col: /^#[0-9a-f]{6}$/i.test(d.col) ? d.col : '#3ad0ff', f: [f.x, f.y, f.z] }); if (c) { c.remote = id; if (c.hand !== undefined) { c.follow = p; } } } break; }
    case 'shot': { const o = V(d.o), v = V(d.v); if (o && v && ['net', 'fist', 'smoke', 'repulsor', 'hammer'].includes(d.kk)) shoot({ kind: d.kk, o, v, col: /^#[0-9a-f]{6}$/i.test(d.c) ? d.c : '#ffffff', size: clamp(+d.z || 0.2, 0.02, 0.5), grav: +d.g || 0, life: clamp(+d.l || 3, 0.2, 4), fake: true }); break; }
    case 'throw': { const at = V(d.p), v = V(d.v); if (at && v && CAR_KINDS[d.kk]) { const o = PROPS.make(d.kk, at, 0, /^#[0-9a-f]{6}$/i.test(d.c) ? d.c : null); o.v.copy(v); o.rest = false; o.thrown = 2; o.temp = true; o.t = 0; o.spin = 2; } break; }
  }
}
// ----- emergencies and the news, shared -----
netEm = (k, d) => sendEm?.({ k, ...d });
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
    [sendEm, on] = action('em'); on((d, id) => { if (d && typeof d.k === 'string' && Number.isFinite(d.id)) emNet(d.k, d, id); });
    [sendNews, on] = action('news'); on(d => { if (typeof d?.t === 'string') newsItem(d.t.slice(0, 120), 'news', false); });
    [sendOwn, on] = action('own'); on(onOwn);
    [sendAdm, on] = action('adm'); on(onAdm);
    [sendStaff, on] = action('staff'); on(onStaff);
    [sendRevk, on] = action('revk'); on(d => onRevk(d));
    addStreamTo = (s, id) => oldApi ? room.addStream(s, id) : room.addStream(s, id ? { target: id } : {});
    removeStreamAll = s => room.removeStream(s);
    roomEvent('onPeerStream', (stream, id) => { if (live()) attachVoice(id, stream); });
    if (micStream) quiet(() => addStreamTo(micStream));
    const greet = NET.join = id => {
      if (!live() || id === selfId) return; addPeer(id);
      sendProf(myProf(), id); poseTimer = 9;
      for (const e of emSnapshot()) sendEm({ k: 'start', ...e }, id);
      if (isOwner || isAdmin) staffHello(id);
      if (revokes.size) sendRevk?.(revList(), id);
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
  sendPose = sendProf = sendFx = sendEm = sendNews = sendOwn = sendAdm = sendStaff = sendRevk = null; addStreamTo = removeStreamAll = null;
  ADM.frozen.clear(); ADM.muted.clear(); adminFrozen = false;
  try { await old?.leave?.(); } catch (e) {}
  for (const id of [...peers.keys()]) removePeer(id);
  for (const E of [...EMS.list]) emClear(E);
  roomName = shown; joinedAt = Date.now();
  await connect(key);
  if (room) room.__key = key; else setTimeout(() => { if (!room && roomName === shown) goRoom(key, shown); }, 6000);
  claimHome(); phoneDirty = true;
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
// =====================================================================================================================
// ---------- the owner and admins (signed with Ed25519: nobody can fake a command) ----------
// =====================================================================================================================
const OWNER_PUB = 'fcd7f7b3b0226f50e8b232a715fe304eb38129dba9bcc45a38b67c428bc6d4c9';
let edLib = null;
const loadEd = () => edLib || (edLib = import('https://cdn.jsdelivr.net/npm/@noble/ed25519@2.1.0/+esm'));
const toHex = u => [...u].map(b => b.toString(16).padStart(2, '0')).join('');
const fromHex = h => new Uint8Array((String(h).match(/../g) || []).map(b => parseInt(b, 16)));
const enc = t => new TextEncoder().encode(t);
let ownerSeed = null;
async function ownerKeyFrom(pass) {
  const km = await crypto.subtle.importKey('raw', enc(String(pass).trim().toLowerCase()), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc('vanilla-owner-v1'), iterations: 150000 }, km, 256));
}
async function becomeOwner(seed) { const ed = await loadEd(); if (toHex(await ed.getPublicKeyAsync(seed)) !== OWNER_PUB) return false; ownerSeed = seed; isOwner = true; store('cc_owner', toHex(seed)); announceOwner(); phoneDirty = true; return true; }
async function ownerLogin(pass) { try { return await becomeOwner(await ownerKeyFrom(pass)); } catch (e) { return false; } }
if (stored('cc_owner')) becomeOwner(fromHex(stored('cc_owner'))).catch(() => {});
const ownerSign = async t => toHex(await (await loadEd()).signAsync(enc(t), ownerSeed));
async function ownerCheck(t, sig) { try { return typeof sig === 'string' && await (await loadEd()).verifyAsync(fromHex(sig), enc(t), fromHex(OWNER_PUB)); } catch (e) { return false; } }
const roomKey = () => room?.__key || '';
async function announceOwner(to) { if (!isOwner || !sendOwn) return; const t = Date.now(); sendOwn({ t, s: await ownerSign('own|' + selfId + '|' + roomKey() + '|' + t) }, to); }
async function onOwn(d, id) { if (!d || !Number.isFinite(d.t) || Math.abs(Date.now() - d.t) > 600000) return; if (!await ownerCheck('own|' + id + '|' + roomKey() + '|' + d.t, d.s)) return; const p = peers.get(id); if (!p || p.owner) return; p.owner = true; relabel(p); phoneDirty = true; }
const ADM = { frozen: new Set(), muted: new Set() };
const admSeen = new Set();
async function adm(c, v = '*', a = '', to) {
  if (!isOwner && !isAdmin) return; const t = Date.now(), n = Math.random().toString(36).slice(2, 10);
  if (!to) applyAdm({ c, v, a, t }, selfId, isOwner ? 'owner' : 'admin');
  if (!sendAdm) return; const txt = ['adm', selfId, roomKey(), c, v, a, t, n].join('|');
  if (isOwner) sendAdm({ c, v, a, t, n, s: await ownerSign(txt) }, to);
  else if (adminCert) sendAdm({ c, v, a, t, n, k: devPub, e: adminCert.e, cs: adminCert.cs, s: await devSign(txt) }, to);
}
async function onAdm(d, id) {
  if (!d || typeof d.c !== 'string' || typeof d.v !== 'string' || typeof d.a !== 'string' || !Number.isFinite(d.t) || typeof d.n !== 'string') return;
  if (Math.abs(Date.now() - d.t) > 300000 || admSeen.has(d.n)) return;
  const txt = ['adm', id, roomKey(), d.c, d.v, d.a, d.t, d.n].join('|'); let rank = null;
  if (d.k) { if (await certOk(d.k, d.e, d.cs) && await keyCheck(d.k, txt, d.s)) rank = 'admin'; } else if (await ownerCheck(txt, d.s)) rank = 'owner';
  if (!rank || admSeen.has(d.n)) return; admSeen.add(d.n);
  const p = peers.get(id); if (!p) return;
  if (rank === 'owner' && !p.owner) { p.owner = true; relabel(p); }
  if (rank === 'admin') noteAdmin(d.k, p.name, d.e);
  if (rank === 'admin' && !p.admin) { p.admin = true; p.adminPub = d.k; p.adminE = +d.e; relabel(p); }
  applyAdm(d, id, rank);
}
function applyAdm(d, from, rank = 'owner') {
  const me = d.v === selfId, all = d.v === '*', on = d.a === '1', fromOther = from !== selfId, who = rank === 'admin' ? 'An admin' : 'The owner';
  const tp = peers.get(d.v), targetStaff = me ? (isOwner || isAdmin) : !!(tp && (tp.owner || tp.admin));
  if (rank === 'admin' && !all && targetStaff) return;
  switch (d.c) {
    case 'freeze': if (on) ADM.frozen.add(d.v); else ADM.frozen.delete(d.v); if (me) { adminFrozen = on; notify(on ? who + ' froze you.' : who + ' unfroze you.', 'staff'); } break;
    case 'mute': if (on) ADM.muted.add(d.v); else ADM.muted.delete(d.v); if (me) notify(on ? who + ' muted you.' : who + ' unmuted you.', 'staff'); break;
    case 'home': if ((me || all) && fromOther && !(all && rank === 'admin' && (isOwner || isAdmin))) { goHome(); notify(who + ' sent you home.', 'staff'); } break;
    case 'bring': if (me) { const P = d.a.split(',').map(Number); if (P.length === 3 && P.every(Number.isFinite)) { teleportHead(P[0], P[1], P[2]); notify(who + ' brought you to them.', 'staff'); } } break;
    case 'kick': if (me) beKicked(who); break;
    case 'ban': if (me) { if (!isOwner) beBanned(who, d.t, rank); } else if (tp) noteBan(tp, d.t, from); break;
    case 'em': if (fromOther || true) { if (all && d.a && EM_TYPES[d.a] && amLeader()) { const D = { id: (Date.now() % 1e9) + Math.floor(Math.random()*1000), seed: Math.floor(Math.random()*1e6), t0: Date.now(), kind: d.a }; emStart(D); netEm('start', D); } } break;
    case 'grant': {
      if (rank !== 'owner') break; const [k, e, cs] = d.a.split('.'), E = +e; if (!/^[0-9a-f]{64}$/.test(k || '')) break;
      revoked.delete(k); saveRevoked(); if (tp) { tp.admin = true; tp.adminPub = k; tp.adminE = E; relabel(tp); }
      if (k === devPub && !isOwner) certOk(k, E, cs).then(ok => { if (!ok) return; adminCert = { e: E, cs }; store('cc_admin', JSON.stringify(adminCert)); isAdmin = true; announceStaff(); notify('The owner made you an ADMIN! Press Y to open the staff tablet on your hand.', 'staff'); });
      break; }
    case 'ungrant': {
      if (rank !== 'owner' || !/^[0-9a-f]{64}$/.test(d.a)) break; revoked.add(d.a); saveRevoked();
      for (const q of peers.values()) if (q.adminPub === d.a && q.admin) { q.admin = false; relabel(q); }
      if (d.a === devPub && isAdmin) { isAdmin = false; adminCert = null; store('cc_admin', ''); STAFF.close(); notify('The owner took away your admin powers.', 'staff'); }
      break; }
  }
  phoneDirty = true; STAFF.dirty = true;
}
function ownerGone() { ADM.frozen.clear(); ADM.muted.clear(); adminFrozen = false; }
function staffHello(id) {
  announceStaff(id);
  if (isOwner) for (const k of [...revoked].slice(-20)) adm('ungrant', '*', k, id);
  for (const v of ADM.frozen) adm('freeze', v, '1', id);
  for (const v of ADM.muted) adm('mute', v, '1', id);
}
// kicked: off to another lobby, and not back into this room for 10 minutes. Banned: 24 hours alone
const kickedFrom = key => { try { return (JSON.parse(stored('cc_kick') || '{}')[key] || 0) > Date.now(); } catch (e) { return false; } };
function beKicked(who = 'The owner') {
  let k = {}; try { k = JSON.parse(stored('cc_kick') || '{}'); } catch (e) {} for (const key in k) if (k[key] < Date.now()) delete k[key];
  k[roomKey()] = Date.now() + 10*60000; store('cc_kick', JSON.stringify(k)); notify(who + ' kicked you from this room.', 'staff');
  joinPublic(String(roomName).startsWith('PUBLIC') ? pubNow + 1 : 1);
}
const banLeft = () => Math.max(0, (+stored('cc_ban') || 0) - Date.now());
function beBanned(who = 'The owner', t = Date.now(), rank = 'owner') { store('cc_ban', String(Date.now() + 24*3600000)); store('cc_banat', String(t)); store('cc_banby', rank); notify(who + ' BANNED you for 24 hours.', 'staff'); toJail(); }
function toJail() { ++matchRun; matching = false; goRoom('jail-' + String(selfId).slice(0, 12), 'BANNED').then(paroleSync); }
var bans = (() => { try { const a = JSON.parse(stored('cc_bans') || '[]'); return Array.isArray(a) ? a.filter(b => b && typeof b.n === 'string' && Number.isFinite(b.t) && b.e > Date.now()) : []; } catch (e) { return []; } })();
const saveBans = () => { bans = bans.filter(b => b.e > Date.now()).slice(-100); store('cc_bans', JSON.stringify(bans)); };
function noteBan(p, t, from) { if (from !== selfId && !isOwner) return; const k = /^[0-9a-f]{64}$/.test(p.devPub || '') ? p.devPub : ''; t = +t || Date.now(); if (k) bans = bans.filter(b => b.k !== k); bans.push({ k, n: String(p.name).slice(0, 20), t, e: Date.now() + 24*3600000 }); saveBans(); }
const pardText = (k, t) => 'pardon|' + k + '|' + t;
async function unban(b) {
  if (!b.k || b.p || !(isOwner || isAdmin && adminCert)) return; const t = Math.max(Date.now(), b.t + 1), x = pardText(b.k, t);
  b.p = isOwner ? { k: b.k, t, s: await ownerSign(x) } : { k: b.k, t, s: await devSign(x), a: devPub, e: adminCert.e, cs: adminCert.cs };
  saveBans(); notify('Unbanned ' + b.n + '. It reaches them as soon as you\'re both playing.', 'staff'); sendPard?.([b.p]); paroleSync(); STAFF.dirty = true;
}
var parole = null, paroleBusy = false, paroleStay = 0, sendPard = null;
const pardWait = () => isOwner || isAdmin ? bans.filter(b => b.p && b.e > Date.now()).map(b => b.p) : [];
async function paroleSync() {
  if (paroleBusy) return; const want = !!room && (banLeft() > 0 || pardWait().length > 0 || Date.now() < paroleStay);
  if (want === !!parole) return; paroleBusy = true;
  try {
    if (!want) { const o = parole; parole = null; sendPard = null; await o.leave?.(); }
    else { const T = await import(TRYSTERO), R = T.joinRoom(NET_CFG(), 'parole'), a = R.makeAction('pard'), old = Array.isArray(a);
      sendPard = old ? (d, to) => a[0](d, to) : (d, to) => a.send(d, to ? { target: to } : undefined);
      if (old) a[1]((d, id) => onPard(d, id)); else a.onMessage = (d, meta) => onPard(d, meta?.peerId ?? meta);
      const joined = id => { const L = pardWait(); if (L.length) sendPard?.(L, id); }; if (old) R.onPeerJoin(joined); else R.onPeerJoin = joined; parole = R; }
  } catch (e) {}
  paroleBusy = false;
}
setInterval(paroleSync, 4000);
async function onPard(d, id) {
  if (!Array.isArray(d)) return;
  for (const r of d.slice(0, 100)) {
    if (!r || typeof r.k !== 'string' || !Number.isFinite(r.t) || typeof r.s !== 'string') continue;
    if (r.ok) { const b = bans.find(b => b.k === r.k && b.p?.t === r.t); if (!b || !await keyCheck(r.k, 'pardoned|' + r.k + '|' + r.t, r.s)) continue; bans = bans.filter(q => q !== b); saveBans(); notify(b.n + ' is unbanned and can play again.', 'staff'); continue; }
    if (r.k !== devPub || !banLeft() || r.t > Date.now() + 864e5) continue;
    const at = +stored('cc_banat') || (+stored('cc_ban') - 24*3600000); if (r.t < at) continue;
    const x = pardText(r.k, r.t), good = r.a ? stored('cc_banby') === 'admin' && await certOk(r.a, r.e, r.cs) && await keyCheck(r.a, x, r.s) : await ownerCheck(x, r.s);
    if (!good || !banLeft()) continue;
    store('cc_ban', ''); paroleStay = Date.now() + 6000; sendPard?.([{ ok: 1, k: r.k, t: r.t, s: await devSign('pardoned|' + r.k + '|' + r.t) }], id);
    notify('You\'ve been UNBANNED! Finding you a lobby.', 'staff'); joinPublic();
  }
}
// ----- admins: the owner signs a player's device key with an expiry date -----
const ADMIN_DAYS = 60;
let devSeed = null, devPub = '', adminCert = null;
{ let h = stored('cc_dev'); if (!/^[0-9a-f]{64}$/.test(h || '')) { h = toHex(crypto.getRandomValues(new Uint8Array(32))); store('cc_dev', h); } devSeed = fromHex(h); }
const revoked = new Set((() => { try { const a = JSON.parse(stored('cc_revoked') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } })());
const saveRevoked = () => store('cc_revoked', JSON.stringify([...revoked].slice(-100)));
var revokes = new Map((() => { try { const a = JSON.parse(stored('cc_revokes') || '[]'); return Array.isArray(a) ? a.filter(r => r && /^[0-9a-f]{64}$/.test(r.k) && Number.isFinite(r.t) && typeof r.s === 'string').map(r => [r.k, r]) : []; } catch (e) { return []; } })());
const saveRevokes = () => store('cc_revokes', JSON.stringify([...revokes.values()].slice(-200)));
const revList = () => [...revokes.values()].slice(-200);
const revokedCert = (k, e) => { const r = revokes.get(k); return !!r && r.t >= +e - ADMIN_DAYS*864e5; };
async function onRevk(d) {
  if (!Array.isArray(d)) return; let changed = false;
  for (const r of d.slice(0, 200)) { if (!r || !/^[0-9a-f]{64}$/.test(r.k) || !Number.isFinite(r.t) || r.t > Date.now() + 864e5 || typeof r.s !== 'string') continue; const old = revokes.get(r.k); if (old && old.t >= r.t) continue; if (!await ownerCheck('revoke|' + r.k + '|' + r.t, r.s)) continue; revokes.set(r.k, { k: r.k, t: r.t, s: r.s }); changed = true; applyRevoke(r.k); }
  if (changed) saveRevokes();
}
function applyRevoke(k) {
  for (const q of peers.values()) if (q.admin && q.adminPub === k && (!Number.isFinite(q.adminE) || revokedCert(k, q.adminE))) { q.admin = false; relabel(q); }
  if (k === devPub && isAdmin && adminCert && revokedCert(k, adminCert.e)) { isAdmin = false; adminCert = null; store('cc_admin', ''); STAFF.close(); notify('The owner took away your admin powers.', 'staff'); }
  const i = adminList.findIndex(a => a.k === k); if (i >= 0 && revokedCert(k, adminList[i].e || 0)) { adminList.splice(i, 1); saveAdminList(); }
  STAFF.dirty = true;
}
var adminList = (() => { try { const a = JSON.parse(stored('cc_admins') || '[]'); return Array.isArray(a) ? a.filter(r => r && /^[0-9a-f]{64}$/.test(r.k)) : []; } catch (e) { return []; } })();
const saveAdminList = () => store('cc_admins', JSON.stringify(adminList.slice(-100)));
function noteAdmin(k, name, e) { if (!isOwner || !/^[0-9a-f]{64}$/.test(k || '') || !Number.isFinite(+e) || revokedCert(k, e)) return; let r = adminList.find(a => a.k === k); if (!r) { r = { k }; adminList.push(r); } if (name && name !== 'Player') r.n = String(name).slice(0, 20); r.e = Math.max(+e, r.e || 0); saveAdminList(); }
async function revokeAdmin(k) {
  if (!isOwner || !/^[0-9a-f]{64}$/.test(k || '')) return; const t = Date.now(), s = await ownerSign('revoke|' + k + '|' + t);
  revokes.set(k, { k, t, s }); saveRevokes(); const i = adminList.findIndex(a => a.k === k); if (i >= 0) { adminList.splice(i, 1); saveAdminList(); }
  applyRevoke(k); sendRevk?.([{ k, t, s }]); adm('ungrant', '*', k);
}
const certText = (k, e) => 'admin|' + k + '|' + e;
async function certOk(k, e, cs) { return typeof k === 'string' && /^[0-9a-f]{64}$/.test(k) && Number.isFinite(+e) && +e > Date.now() && !revoked.has(k) && !revokedCert(k, e) && await ownerCheck(certText(k, +e), cs); }
async function keyCheck(k, t, sig) { try { return typeof sig === 'string' && await (await loadEd()).verifyAsync(fromHex(sig), enc(t), fromHex(k)); } catch (e) { return false; } }
const devSign = async t => toHex(await (await loadEd()).signAsync(enc(t), devSeed));
loadEd().then(async ed => {
  devPub = toHex(await ed.getPublicKeyAsync(devSeed));
  let c = null; try { c = JSON.parse(stored('cc_admin') || 'null'); } catch (e) {}
  if (c && await certOk(devPub, c.e, c.cs)) { adminCert = c; isAdmin = true; announceStaff(); }
  sendProf?.(myProf());
}).catch(() => {});
async function announceStaff(to) { if (isOwner) return announceOwner(to); if (!isAdmin || !adminCert || !sendStaff) return; const t = Date.now(); sendStaff({ k: devPub, e: adminCert.e, cs: adminCert.cs, t, s: await devSign('staff|' + selfId + '|' + roomKey() + '|' + t) }, to); }
async function onStaff(d, id) {
  if (!d || !Number.isFinite(d.t) || Math.abs(Date.now() - d.t) > 600000) return;
  if (!await certOk(d.k, d.e, d.cs) || !await keyCheck(d.k, 'staff|' + id + '|' + roomKey() + '|' + d.t, d.s)) return;
  const p = peers.get(id); if (!p) return; noteAdmin(d.k, p.name, d.e); if (p.admin) return; p.admin = true; p.adminPub = d.k; p.adminE = +d.e; relabel(p);
}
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
  for (const p of peers.values()) { const v = p.voice; if (!v) continue; v.g.gain.value = ADM.muted.has(p.id) || !p.has ? 0 : 1.8; setAudioPos(v.pan, p.head.x, p.head.y, p.head.z);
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
