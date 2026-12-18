// =====================================================================================================================
// ---------- EMERGENCIES: things go wrong all over the city, all the time. Everyone in the room sees the same ones ----------
//   ROBBERY: crooks at a shop, armed. Stop them all (knock them down, net them, stun them and then tag them).
//   FIRE: a building burning, people trapped on the roof. Grab them (squeeze the grip by them) and carry them down to the street.
//   STRANDED: a window cleaner's platform has snapped, and they're hanging on the side of a tower. Same: bring them down.
//   RUNAWAY BUS: brakes gone, flying down the avenue. Hit it until it stops (a strong hero can stand in front of it).
//   BRUISER: a super-strong villain smashing up the bank, with a crew. Stay out of reach of the ground pound.
//   HOSTAGES: a supervillain and their crew hold people in a shop. Beat them, then carry the hostages out to the street.
//   SUPERVILLAIN: a named villain tears up a crossroads, throwing energy bolts and leaping at you. Take them down.
// Everyone in them is the same legless gorilla as the players and the people in the street.
// =====================================================================================================================
const EM_TYPES = {
  robbery: { title: 'ROBBERY', xp: 80, n: 25 },
  fire: { title: 'FIRE', xp: 110, n: 20 },
  stranded: { title: 'STRANDED', xp: 90, n: 15 },
  runaway: { title: 'RUNAWAY BUS', xp: 100, n: 15 },
  bruiser: { title: 'BRUISER AT THE BANK', xp: 260, n: 6 },
  hostage: { title: 'HOSTAGES', xp: 220, n: 10 },
  villain: { title: 'SUPERVILLAIN', xp: 320, n: 8 },
};
const CROOK_LOOKS = [
  { suit: false, fur: '#3a3a3e', top: 0, c1: '#26262c', c2: '#efebe2', c3: '#c8c8c8', hat: 'beanie', hatC: '#111114', glasses: 'shades' },
  { suit: false, fur: '#5a3a24', top: 2, c1: '#4a1c1c', c2: '#202024', c3: '#c8c8c8', hat: 'cap', hatC: '#1a1a1e', glasses: 'shades' },
  { suit: false, fur: '#6a6a70', top: 5, c1: '#2a3a2a', c2: '#efebe2', c3: '#111111', hat: 'beanie', hatC: '#3a1a1a', glasses: '' },
];
// the villains: all original. v1 is heavy armour with glowing chevrons, v2 a long hooded coat with a glowing sigil (SUIT_PAINT 11 and 12)
const BRUISER_LOOK = { suit: true, hero: 'v1', c1: '#5a5a62', c2: '#2a2a2e', c3: '#d86a1a', c4: '#ff7a20' };
const VILLAINS = [
  { n: 'RUSTJAW', look: { suit: true, hero: 'v1', c1: '#4a4440', c2: '#2a2422', c3: '#8a6a4a', c4: '#ff4a1a' }, col: '#ff4a1a' },
  { n: 'HEXWIRE', look: { suit: true, hero: 'v2', c1: '#2a1a3a', c2: '#120a1a', c3: '#5a4a6a', c4: '#7aff3a', cape: '#120a1a', capeIn: '#2a1a3a' }, col: '#7aff3a' },
  { n: 'GLOOMCASTER', look: { suit: true, hero: 'v2', c1: '#141a2a', c2: '#0a0c14', c3: '#3a4a6a', c4: '#3ac8ff', cape: '#0a0c14', capeIn: '#1a2a40' }, col: '#3ac8ff' },
  { n: 'MORDANT', look: { suit: true, hero: 'v1', c1: '#3a3a20', c2: '#1a1a10', c3: '#a8a060', c4: '#d8ff2a' }, col: '#d8ff2a' },
];
const VICTIM_LOOK = (r) => { const L = civLook({ top: Math.floor(r()*10), hat: r() < 0.4 ? 1 + Math.floor(r()*4) : 0, hatC: Math.floor(r()*7), glasses: r() < 0.3 ? 1 : 0, fur: Math.floor(r()*8) }); L.c1 = ['#3a4a6a', '#7a2a2a', '#e8e4da', '#c8a040', '#1a6a4a', '#e86a4a', '#8a5a9a', '#2a7a8a'][Math.floor(r()*8)]; return L; };
const EMS = { list: [], byId: new Map(), next: 0, active: null };
// ----- a person in an emergency: crook, villain or someone to save. A posed avatar with a little mind -----
function emPerson(E, k, look, at, role, V) {
  const A = makePlayer(); dressPlayer(A, look);
  const P = { head: new V3(), hq: new Q4(), hand: [new V3(), new V3()], handQ: [new Q4(), new Q4()], grip: [0.9, 0.9], trig: [0.9, 0.9], vel: new V3(), ground: true, fly: 0, gy: at.y };
  const o = { E, k, A, P, role, p: at.clone().setY(at.y + 1.0), feet: at.clone(), r: 0.5, hp: role === 'boss' ? 700 : 60, alive: true, stun: 0, v: new V3(), yaw: Math.random()*6, cool: 1 + Math.random()*2, state: 'idle', carry: -1, t: 0, big: role === 'boss' ? (V ? 1.25 : 1.45) : 1, V };
  if (V) o.hp = 900;
  A.k = o.big; A.root.scale.setScalar(o.big);
  o.onHit = (dmg, push, kind, stunS) => emHit(E, k, dmg, push, kind, stunS, true);
  if (role !== 'victim') TARGETS.add(o);
  return o;
}
function emHit(E, k, dmg, push, kind, stunS, mine) {
  const o = E.people[k]; if (!o || !o.alive) return;
  if (mine) { netEm?.('hit', { id: E.id, k, d: Math.round(dmg), v: [push.x, push.y, push.z], s: stunS || 0, kd: kind }); E.helped = true; }
  // stunned or netted crooks go down to any hit
  if (o.stun > 0 && o.role === 'crook' && dmg > 0) dmg = 999;
  o.hp -= dmg; if (stunS) { o.stun = Math.max(o.stun, stunS); o.netted = kind === 'net'; }
  if (o.v) { o.v.addScaledVector(push, 1/(o.big || 1)); if (push.y > 2) o.air = true; }   // (the runaway bus has no velocity of its own)
  burst(o.p, '#ffe6a0', 6, 3, 0.05, 0.3, 4);
  if (o.hp <= 0) { o.alive = false; o.state = 'down'; TARGETS.delete(o); sfx('ko', o.p); if (mine) missionStep('ko'); if (mine) gainXP(o.role === 'boss' ? 120 : 12, null); emCheck(E); }
}
// ----- start one: the leader picks, everyone builds the same one from its seed -----
function emPick(seed) {
  const r = CITY.rng(seed), roll = r();
  const kinds = Object.keys(EM_TYPES), w = kinds.map(k => EM_TYPES[k].n), tot = w.reduce((a, b) => a + b); let x = roll*tot, kind = kinds[0]; for (let i = 0; i < kinds.length; i++) { x -= w[i]; if (x < 0) { kind = kinds[i]; break; } }
  if ((kind === 'bruiser' || kind === 'villain' || kind === 'hostage') && EMS.list.some(e => e.kind === kind)) kind = 'robbery';
  return kind;
}
function emStart(D) {   // D: { id, kind, seed, t0 }
  if (EMS.byId.has(D.id)) return; const r = CITY.rng(D.seed*31 + 7), E = { ...D, people: [], fx: [], done: false, r };
  const shopsOpen = CITY.shops.filter(B => B.shop || B.kind === 'bank');
  if (E.kind === 'robbery') { const B = shopsOpen[Math.floor(r()*shopsOpen.length)]; E.B = B; emFront(E, B); E.where = (typeof B.name === 'number' ? CITY.names[B.name] : B.name) || B.kind.toUpperCase(); E.title = 'ROBBERY'; const n = 3 + Math.floor(r()*2); for (let k = 0; k < n; k++) E.people.push(emPerson(E, k, CROOK_LOOKS[k % 3], E.door.clone().addScaledVector(E.out, 2 + r()*4).addScaledVector(E.side, (r() - 0.5)*8), 'crook')); }
  if (E.kind === 'bruiser') { const B = CITY.buildings.find(b => b.kind === 'bank'); E.B = B; emFront(E, B); E.where = 'FIRST CALLOWAY BANK'; E.title = 'BRUISER'; E.people.push(emPerson(E, 0, BRUISER_LOOK, E.door.clone().addScaledVector(E.out, 6), 'boss')); for (let k = 1; k < 4; k++) E.people.push(emPerson(E, k, CROOK_LOOKS[k % 3], E.door.clone().addScaledVector(E.out, 3).addScaledVector(E.side, (k - 2)*4), 'crook')); }
  if (E.kind === 'hostage') {   // a villain and two of their crew at the door; three people held inside
    const B = shopsOpen[Math.floor(r()*shopsOpen.length)]; E.B = B; emFront(E, B); E.where = (typeof B.name === 'number' ? CITY.names[B.name] : B.name) || B.kind.toUpperCase();
    const V = VILLAINS[Math.floor(r()*VILLAINS.length)]; E.villain = V; E.title = 'HOSTAGES · ' + V.n;
    E.people.push(emPerson(E, 0, V.look, E.door.clone().addScaledVector(E.out, 2.5), 'boss', V));
    for (let k = 1; k < 3; k++) E.people.push(emPerson(E, k, CROOK_LOOKS[k % 3], E.door.clone().addScaledVector(E.out, 4).addScaledVector(E.side, (k*2 - 3)*3), 'crook'));
    for (let k = 3; k < 6; k++) { const o = emPerson(E, k, VICTIM_LOOK(r), E.door.clone().addScaledVector(E.out, -3 - r()*1.5).addScaledVector(E.side, (k - 4)*1.4), 'victim'); o.bound = true; E.people.push(o); }
  }
  if (E.kind === 'villain') {   // out in the open, at a crossroads
    const bl = CITY.blocks.filter(b => b.d !== 'park' && b.d !== 'dock' && b.sp !== 'homes'), b = bl[Math.floor(r()*bl.length)];
    const V = VILLAINS[Math.floor(r()*VILLAINS.length)]; E.villain = V; E.title = V.n + ' ATTACKS'; E.where = districtName(b.d);
    const at = new V3(b.cx + 40, 0.0, b.cz + 40); at.y = groundAt(at.x, at.z); E.door = at.clone(); E.out = new V3(0, 0, 1); E.side = new V3(1, 0, 0);
    E.people.push(emPerson(E, 0, V.look, at.clone(), 'boss', V)); E.people[0].hp = 1100;
    for (let k = 1; k < 3; k++) E.people.push(emPerson(E, k, CROOK_LOOKS[k % 3], at.clone().addScaledVector(E.side, (k*2 - 3)*5), 'crook'));
  }
  if (E.kind === 'fire' || E.kind === 'stranded') {
    const tall = CITY.buildings.filter(b => b.kind === 'lot' && (E.kind === 'fire' ? b.h > 14 && b.h < 45 : b.h > 50) && Math.abs(b.x1 - b.x0) > 8 && Math.abs(b.z1 - b.z0) > 8);
    const B = tall[Math.floor(r()*tall.length)]; E.B = B; emFront(E, B); E.where = CITY.names[B.blk % CITY.names.length] ? 'BLOCK ' + (B.blk + 1) : ''; E.title = E.kind === 'fire' ? 'FIRE' : 'STRANDED';
    E.where = (E.kind === 'fire' ? 'APARTMENTS, ' : 'TOWER, ') + districtName(CITY.blocks[B.blk].d);
    if (E.kind === 'fire') { const n = 2 + Math.floor(r()*2); for (let k = 0; k < n; k++) E.people.push(emPerson(E, k, VICTIM_LOOK(r), new V3(lerp(B.x0 + 2, B.x1 - 2, r()), B.h, lerp(B.z0 + 2, B.z1 - 2, r())), 'victim')); emFire(E); }
    else { const y = Math.floor(B.h*(0.45 + r()*0.3)); const p = E.door.clone().addScaledVector(E.out, 0.8).setY(y); E.people.push(emPerson(E, 0, VICTIM_LOOK(r), p, 'victim')); E.people[0].hang = true; E.cradle = emCradle(p, E); }
  }
  if (E.kind === 'runaway') {
    const axis = r() < 0.5 ? 'x' : 'z', k = axis === 'x' ? CITY.BJ0 + 1 + Math.floor(r()*(CITY.BJ1 - CITY.BJ0 - 1)) : CITY.BI0 + 1 + Math.floor(r()*(CITY.BI1 - CITY.BI0 - 1)), dir = r() < 0.5 ? 1 : -1;
    const fixed = k*80 + (axis === 'x' ? dir*2.3 : -dir*2.3), start = (axis === 'x' ? CITY.BI0*80 : CITY.BJ0*80)*0.9*dir*-1;
    const bus = PROPS.make('bus', axis === 'x' ? new V3(start, 0, fixed) : new V3(fixed, 0, start), axis === 'x' ? (dir > 0 ? -Math.PI/2 : Math.PI/2) : (dir > 0 ? Math.PI : 0), '#d8382a');
    bus.runaway = { axis, dir, sp: 24, fixed }; E.bus = bus; E.where = (axis === 'x' ? 'CROSSTOWN ' : 'NORTH-SOUTH ') + 'AVENUE ' + (Math.abs(k) + 1); E.title = 'RUNAWAY BUS';
    const T = { E, p: bus.p.clone(), r: 3.2, alive: true, hp: 260 + 0, onHit: (dmg, push, kind) => emHit(E, 0, dmg, push, kind, 0, true), role: 'bus' }; E.people.push(T); TARGETS.add(T);
  }
  E.p = E.door ? E.door.clone() : E.bus.p.clone(); E.title = E.title || EM_TYPES[E.kind].title;
  EMS.list.push(E); EMS.byId.set(E.id, E);
  if (performance.now() > 15000) { notify(E.title + ' · ' + E.where, 'em'); sfx('alert'); }
  homeBoards(); phoneDirty = true;
}
const districtName = d => ({ down: 'DOWNTOWN', old: 'OLD TOWN', north: 'NORTHSIDE', mid: 'MIDTOWN', ind: 'THE WORKS', ware: 'WAREHOUSE ROW', dock: 'THE DOCKS', park: 'THE PARK' })[d] || 'THE CITY';
function emFront(E, B) { const f = B.f || [0, -1]; E.out = new V3(f[0], 0, f[1]); E.side = new V3(-f[1], 0, f[0]); E.door = new V3(f[0] ? (f[0] > 0 ? B.x1 : B.x0) : (B.x0 + B.x1)/2, 0.15, f[1] ? (f[1] > 0 ? B.z1 : B.z0) : (B.z0 + B.z1)/2).addScaledVector(E.out, 0.5); }
// the fire: flames and smoke from the windows, a red flicker, heat that hurts if you stand in it
// (one light for whichever fire is nearest, always in the scene: adding and removing lights makes every material recompile)
const FIRE_LIGHT = new THREE.PointLight('#ff6a20', 0, 45, 1.6); scene.add(FIRE_LIGHT);
function emFire(E) { E.lightAt = E.door.clone().setY(E.B.h*0.5).addScaledVector(E.out, 4); E.fire = 1; }
// the snapped platform: a plank hanging from one rope
function emCradle(p, E) { const g = new THREE.Group(); const plank = new THREE.Mesh(new THREE.BoxGeometry(3, 0.1, 0.7), new THREE.MeshLambertMaterial({ color: '#8a8a90' })); plank.position.set(1.4, -1.2, 0); plank.rotation.z = -1.2; g.add(plank); const rope = makeBeam('#d8d0b8', 0.015, false); g.add(rope); g.position.copy(p).setY(p.y + 2.2); g.lookAt(_v.copy(g.position).add(E.side)); scene.add(g); E.fx.push(g); return g; }
// ----- finishing one -----
function emCheck(E) {
  if (E.done) return;
  const left = E.people.filter(o => o.role === 'victim' ? !o.safe : o.alive).length;
  if (!left) emDone(E, true);
}
function emDone(E, won, remote) {
  if (E.done) return; E.done = true;
  if (won) { const near = HEAD.distanceTo(E.p) < 120 || E.helped; if (near && E.helped) { gainXP(EM_TYPES[E.kind].xp*(0.8 + myLevel()*0.03), E.title + ' STOPPED'); ME.saves += E.kind === 'fire' || E.kind === 'stranded' ? E.people.length : 1; store('cc_saves', String(ME.saves)); sfx('win'); PEOPLE.scare?.(E.p, 0.1, 0.1); }
    if (near && E.helped) missionStep(E.kind);
    if (!remote) netEm?.('done', { id: E.id }); newsItem(headline(E), 'em', false); }
  setTimeout(() => emClear(E), won ? 8000 : 0);
}
function headline(E) {
  const H = HERO_BY[ME.hero].name, who = E.helped ? (ME.suited ? H : 'A MYSTERY HERO') : 'HEROES';
  return ({ robbery: who + ' FOILS ROBBERY AT ' + E.where, bruiser: 'BRUISER BEATEN! ' + who + ' SAVES THE BANK', fire: who + ' PULLS FAMILY FROM BLAZING ' + E.where, stranded: 'WINDOW WASHER SAVED BY ' + who, runaway: who + ' STOPS RUNAWAY BUS ON ' + E.where, hostage: who + ' FREES HOSTAGES HELD BY ' + (E.villain?.n || 'A VILLAIN'), villain: (E.villain?.n || 'SUPERVILLAIN') + ' DEFEATED BY ' + who + ' IN ' + E.where })[E.kind];
}
function emClear(E) {
  for (const o of E.people) { if (o.A) disposePlayer(o.A); TARGETS.delete(o); if (EMS.carry === o) EMS.carry = null; }
  for (const f of E.fx) { scene.remove(f); f.dispose?.(); } if (E.bus) PROPS.kill(E.bus);
  EMS.list.splice(EMS.list.indexOf(E), 1); EMS.byId.delete(E.id); homeBoards(); phoneDirty = true;
}
// ----- every frame: crooks think, fires burn, people wait to be saved -----
const crookShotCol = '#ffd27a';
function emTick(dt, at) {
  // the leader starts new ones (more if more players are in the room)
  if (amLeader()) { EMS.next -= dt; const want = Math.min(5, 2 + Math.floor(peers.size/2)); if (EMS.next <= 0 && EMS.list.filter(e => !e.done).length < want) { EMS.next = 25 + Math.random()*35; const D = { id: (Date.now() % 1e9) + Math.floor(Math.random()*1000), seed: Math.floor(Math.random()*1e6), t0: Date.now() }; D.kind = emPick(D.seed); emStart(D); netEm?.('start', D); } }
  FIRE_LIGHT.intensity = 0; let fireD = 1e9;
  for (const E of EMS.list) {
    if (E.done && !E.people.length) continue;
    const near = at.distanceTo(E.p) < 160; E.t = (E.t || 0) + dt;
    // fires burn for good until everyone's out, and go out on their own after
    if (E.fire) { const vis = near && E.fire > 0; if (E.done) E.fire = Math.max(0, E.fire - dt*0.2); const fd = at.distanceTo(E.lightAt); if (vis && fd < fireD) { fireD = fd; FIRE_LIGHT.position.copy(E.lightAt); FIRE_LIGHT.intensity = (40 + Math.sin(E.t*13)*10 + Math.random()*10)*E.fire; }
      if (vis) { const B = E.B; for (let q = 0; q < 2; q++) { const y = 3 + Math.random()*(B.h - 4), s = (Math.random() - 0.5)*Math.abs(E.side.x*(B.x1 - B.x0) + E.side.z*(B.z1 - B.z0))*0.9; const p = _v.copy(E.door).setY(y).addScaledVector(E.side, s).addScaledVector(E.out, 0.4); spark(p, _fxv.set(0, 2 + Math.random()*2, 0).addScaledVector(E.out, 1), Math.random() < 0.5 ? '#ff8a20' : '#ffd040', 0.4*E.fire, 0.7, -2); if (Math.random() < 0.4) puff(p.setY(y + 1), _fxv.set(0, 3, 0).addScaledVector(E.out, 0.6), '#2a2622', 2, 5, 0.6*E.fire, 2.5); }
        if (at.distanceTo(_v.copy(E.door).setY(at.y)) < 4 && at.y < E.B.h && !ME.atHome) { ME.fireT = (ME.fireT || 0) + dt; if (ME.fireT > 0.5) { ME.fireT = 0; hurtMe(6, E.door); } } } }
    if (E.cradle) { const rope = E.cradle.children[1]; rope.visible = near; if (near) setBeam(rope, _v.set(0, 0, 0).add(E.cradle.position).setY(E.B.h), E.cradle.position); }
    for (const o of E.people) {
      if (o.role === 'bus') { emBus(E, o, dt, at); continue; }
      const vis = near && !(!o.alive && o.role !== 'victim' && (o.downT || 0) > 12); if (vis !== o.shown) { showPlayer(o.A, vis, vis); o.shown = vis; } if (!near) continue;
      o.t += dt; o.stun = Math.max(0, o.stun - dt);
      if (o.role === 'victim') emVictim(E, o, dt, at); else if (o.alive) emCrook(E, o, dt, at); else emDown(o, dt);
      emPose(o, dt);
    }
  }
}
onTick(40, emTick);
const amLeader = () => { for (const p of peers.values()) if (p.has && (p.joinT < MY_JOIN || (p.joinT === MY_JOIN && p.id < selfId))) return false; return true; };
// a crook: hang about, see a hero, run or fight (shoot from cover, then close in). The boss stomps toward you and slams
function emCrook(E, o, dt, at) {
  const me = at, d = _v.copy(me).sub(o.p), dist = d.length(); d.y = 0; d.normalize();
  const g = groundAt(o.p.x, o.p.z);
  if (o.stun > 0) { o.v.multiplyScalar(0.9); if (o.netted && Math.random() < 0.1) spark(o.p, _fxv.set(0, 0, 0), '#ffffff', 0.05, 0.3); }
  else if (dist < 45 && !ME.atHome) {
    const boss = o.role === 'boss', wantD = boss ? 2.5 : 9 + (o.k % 3)*2;
    const want = dist > wantD + 2 ? 1 : dist < wantD - 2 ? -0.6 : 0, side = Math.sin(o.t*0.7 + o.k)*0.6;
    const sp = boss ? 3.8 : 3; o.v.x = lerp(o.v.x, (d.x*want - d.z*side)*sp, 1 - Math.exp(-4*dt)); o.v.z = lerp(o.v.z, (d.z*want + d.x*side)*sp, 1 - Math.exp(-4*dt));
    o.yaw = Math.atan2(-d.x, -d.z); o.cool -= dt;
    if (!boss && o.cool <= 0 && dist < 30) { o.cool = 1.4 + Math.random()*1.6; const from = o.p.clone().setY(o.p.y + 0.4), aim = _v2.copy(me).setY(me.y - 0.3).sub(from).normalize(); aim.x += (Math.random() - 0.5)*0.08; aim.y += (Math.random() - 0.5)*0.06; aim.normalize(); if (!rayCast(from, aim, dist - 1)) { shoot({ kind: 'crook', o: from, v: aim.multiplyScalar(38), col: crookShotCol, size: 0.04, dmg: 7, life: 1.5 }); sfx('shot', from); flashAt(from, '#ffd080', 0.15); } o.aimT = 0.4; }
    if (boss && o.cool <= 0 && dist < 6) { o.cool = 3.5; o.slamT = 0.9; sfx('roar', o.p); }
    if (o.V && o.cool <= 0 && dist >= 6 && dist < 40) { o.cool = 1.3 + Math.random()*0.8; const from = o.p.clone().setY(o.p.y + 0.5), aim = _v2.copy(me).setY(me.y - 0.3).sub(from).normalize(); aim.x += (Math.random() - 0.5)*0.05; aim.normalize();
      if (!rayCast(from, aim, dist - 1)) { shoot({ kind: 'crook', o: from, v: aim.multiplyScalar(30), col: o.V.col, size: 0.13, dmg: 9, life: 2 }); sfx('beam', from); o.aimT = 0.4; } }
    if (o.V && dist > 14 && dist < 45 && !o.air && Math.random() < dt*0.3) { o.v.addScaledVector(d, 9); o.v.y = 8; o.air = true; sfx('leap', o.p); }
    if (o.slamT > 0) { o.slamT -= dt; if (o.slamT <= 0) { dustRing(o.feet, 6, 40); burst(o.feet, '#ffb050', 20, 6); sfx('slam', o.feet); rumble(0.8, 200); if (dist < 7 && me.y - o.feet.y < 2.5 && !ME.atHome) { hurtMe(30, o.p); vel.addScaledVector(d, 9); vel.y += 6; } } }
  } else { o.v.multiplyScalar(Math.exp(-3*dt)); o.yaw += Math.sin(o.t*0.3 + o.k)*dt*0.4; }
  emPhys(o, dt, g);
}
function emDown(o, dt) { emPhys(o, dt, groundAt(o.p.x, o.p.z)); o.downT = (o.downT || 0) + dt; }
function emPhys(o, dt, g) {
  o.v.y -= 9.8*dt; o.p.addScaledVector(o.v, dt); const floor = Math.max(g, o.floor ?? -99);
  if (o.p.y - 1.0*o.big < floor) { o.p.y = floor + 1.0*o.big; if (o.v.y < -8) { dustRing(_v.copy(o.p).setY(floor), 1.5, 12); } o.v.y = 0; o.v.x *= o.alive ? 1 : 0.85; o.v.z *= o.alive ? 1 : 0.85; o.air = false; }
  const c = _v2.copy(o.p); const n = pushOut(c, 0.35, 0.35); if (n) { o.p.copy(c); const into = o.v.dot(n); if (into < 0) o.v.addScaledVector(n, -into); }
  o.feet.copy(o.p).setY(o.p.y - 1.0*o.big);
}
// someone to save: they wave, they call out. Squeeze your grip by them (E on a computer) to pick them up. Put them down on the street.
function emVictim(E, o, dt, at) {
  if (o.safe) { o.v.set(0, -1, 0); emPhys(o, dt, groundAt(o.p.x, o.p.z)); o.cheer = true; return; }
  if (o.carriedBy !== undefined && o.carriedBy !== selfId) { const p = peers.get(o.carriedBy); if (p?.has) { o.p.copy(p.head).setY(p.head.y - 0.5).add(_v.set(0.3, 0, 0)); o.feet.copy(o.p).setY(o.p.y - 1); } return; }
  if (EMS.carry === o) {   // you're carrying them: they hang on your arm
    const h = hands[o.carryHand]; o.p.copy(h.pos).setY(h.pos.y - 0.25); o.feet.copy(o.p).setY(o.p.y - 1.0); o.yaw = rig.rotation.y;
    const still = mode === 'vr' ? h.grip > 0.3 : !deskPress('KeyE');
    if (!still) { EMS.carry = null; const g = groundAt(o.p.x, o.p.z), onStreet = o.p.y - g < 2.2 && (!E.B || !inside(o.p, E.B, 3)) && (!E.fire || o.p.distanceTo(E.door) > 6);
      if (onStreet) { o.safe = true; netEm?.('safe', { id: E.id, k: o.k }); E.helped = true; missionStep('save'); gainXP(25, 'SAVED A LIFE'); sfx('thanks', o.p); notify('"Thank you! Thank you!"', 'em'); emCheck(E); }
      else { o.carriedBy = undefined; o.floor = o.p.y - 1.0; netEm?.('drop', { id: E.id, k: o.k, p: [o.p.x, o.p.y, o.p.z] }); } }
    return;
  }
  if (o.bound && !E.people.some(q => q.role !== 'victim' && q.alive)) { o.bound = false; o.t = 0; }
  o.v.set(0, 0, 0); if (!o.hang) emPhys(o, dt, Math.max(groundAt(o.p.x, o.p.z), E.kind === 'fire' && E.B && inside(o.p, E.B, 0) ? E.B.h + 0.15 : E.B && inside(o.p, E.B, 0) ? E.B.y0 ?? 0.15 : -99));
  if (o.bound) { if (at.distanceTo(o.p) < 3 && !(E.toldT > performance.now())) { E.toldT = performance.now() + 8000; notify('"Get us out! But ' + (E.villain?.n || 'they') + '\'s crew are still out there!" Stop them first.', 'em'); } if (Math.random() < dt*0.15 && at.distanceTo(o.p) < 40) sfx('help', o.p); return; }
  o.yaw = Math.atan2(-(at.x - o.p.x), -(at.z - o.p.z)); o.wave = true;
  if (Math.random() < dt*0.25 && at.distanceTo(o.p) < 50) sfx('help', o.p);
  // grab them
  for (const h of hands) { const reach = mode === 'vr' ? 0.7 : 2.6; if (!EMS.carry && h.pos.distanceTo(o.p) < reach && (mode === 'vr' ? pressed(h, 'grip') : deskPress('KeyE'))) { EMS.carry = o; o.carryHand = h.i; o.carriedBy = selfId; o.hang = false; o.floor = undefined; netEm?.('carry', { id: E.id, k: o.k }); sfx('lift', o.p); reveal('power'); break; } }
}
const inside = (p, B, m) => p.x > B.x0 - m && p.x < B.x1 + m && p.z > B.z0 - m && p.z < B.z1 + m;
// the runaway bus: it keeps going, through everything, until it's been hit enough
function emBus(E, T, dt, at) {
  const bus = E.bus; if (!bus || !bus.runaway) return; const R = bus.runaway;
  if (!T.alive) { R.sp = Math.max(0, R.sp - dt*14); if (R.sp === 0 && !E.done) emCheck(E); }
  else if (bus.held >= 0) { T.alive = false; TARGETS.delete(T); emHit(E, 0, 999, new V3(), 'lift', 0, true); }
  // a strong hero standing in its way stops it (and gets shoved back)
  const ahead = _v.set(R.axis === 'x' ? R.dir : 0, 0, R.axis === 'z' ? R.dir : 0), rel = _v2.copy(at).sub(bus.p); const fwd = rel.dot(ahead), lat = Math.abs(R.axis === 'x' ? rel.z : rel.x);
  if (fwd > 0 && fwd < 6.5 && lat < 1.6 && at.y < 3.5 && R.sp > 1) { if (ME.hero === 'cs' && ME.suited) { T.onHit(R.sp*3, ahead.clone(), 'stop'); sfx('crash', bus.p); vel.addScaledVector(ahead, 4); rumble(1, 200); } else { hurtMe(25, bus.p); vel.addScaledVector(ahead, R.sp*0.9); vel.y += 4; } }
  if (bus.held < 0) { if (R.axis === 'x') bus.p.x += R.dir*R.sp*dt; else bus.p.z += R.dir*R.sp*dt; bus.p.y = 0; bus.mesh.rotation.z = Math.sin(E.t*7)*0.02*R.sp/24; PROPS.setBox(bus); }
  const lim = R.axis === 'x' ? [CITY.BI0*80 - 30, (CITY.BI1 + 1)*80 + 30] : [CITY.BJ0*80 - 30, CITY.SEA_Z - 15]; const along = R.axis === 'x' ? bus.p.x : bus.p.z;
  if ((along < lim[0] && R.dir < 0) || (along > lim[1] && R.dir > 0)) { R.dir = -R.dir; bus.yaw += Math.PI; bus.mesh.rotation.y = bus.yaw; if (R.axis === 'x') bus.p.z = R.fixed = -R.fixed + 2*Math.round(R.fixed/80)*80; else bus.p.x = R.fixed = -R.fixed + 2*Math.round(R.fixed/80)*80; }
  T.p.copy(bus.p).setY(1.5); E.p.copy(bus.p);
  if (R.sp > 5 && at.distanceTo(bus.p) < 80) { for (const c of TRAFFIC.cars) if (c.p.distanceTo(bus.p) < 7) { TRAFFIC.release(c); c.v.copy(ahead).multiplyScalar(R.sp*0.8).add(_v3.set(0, 6, 0)); c.rest = false; c.thrown = 1; c.spin = 3; sfx('crash', c.p); } if (Math.random() < dt*0.6) sfx('horn', bus.p); }
}
// posing them: walking, aiming, waving for help, being carried, lying flat
function emPose(o, dt) {
  const P = o.P, A = o.A, s = o.big; P.vel.copy(o.v); P.ground = !o.air;
  const q = P.hq.setFromAxisAngle(Y_UP, o.yaw); P.head.copy(o.feet).setY(o.feet.y + 1.15*s); let dn = true;
  const fwd = _v.set(0, 0, -1).applyQuaternion(q), right = _v2.set(1, 0, 0).applyQuaternion(q);
  if (!o.alive && o.role !== 'victim') {   // down: flat on their back
    P.head.copy(o.feet).addScaledVector(fwd, -1.5*s).setY(o.feet.y + 0.25); P.hq.setFromEuler(_e.set(1.4, o.yaw, 0, 'YXZ'));
    for (const i of [0, 1]) { P.hand[i].copy(P.head).addScaledVector(right, (i ? 0.6 : -0.6)*s).addScaledVector(fwd, 0.4); P.handQ[i].copy(P.hq); }

  } else if (o.bound) {   // kneeling, hands behind their back
    P.head.y -= 0.3; P.hq.setFromEuler(_e.set(-0.35 + Math.sin(o.t*1.3)*0.1, o.yaw + Math.sin(o.t*0.7)*0.3, 0, 'YXZ'));
    for (const i of [0, 1]) { P.hand[i].copy(P.head).setY(P.head.y - 0.55).addScaledVector(right, (i ? 0.08 : -0.08)).addScaledVector(fwd, -0.28); P.handQ[i].copy(q); }
  } else if (EMS.carry === o || o.carriedBy !== undefined && !o.safe) { dn = false;
    for (const i of [0, 1]) { P.hand[i].copy(P.head).setY(P.head.y + 0.35).addScaledVector(right, (i ? 0.15 : -0.15)); P.handQ[i].copy(q); }
  } else if (o.wave || o.cheer) { dn = false;
    const w = Math.sin(o.t*(o.cheer ? 9 : 6))*0.25;
    for (const i of [0, 1]) { P.hand[i].copy(P.head).setY(P.head.y + 0.3 + (i ? w : -w)*0.3).addScaledVector(right, (i ? 0.45 + w : -0.45 + w)); P.handQ[i].copy(q); }
    if (o.hang) { P.hand[0].copy(P.head).setY(P.head.y + 0.55).addScaledVector(fwd, -0.25); P.hand[1].copy(P.hand[0]).addScaledVector(right, 0.2); }
  } else if (o.stun > 0) { dn = false;
    for (const i of [0, 1]) { P.hand[i].copy(P.head).setY(P.head.y - 0.05).addScaledVector(right, (i ? 0.18 : -0.18)).addScaledVector(fwd, 0.15); P.handQ[i].copy(q); }
  } else if (o.role === 'boss' && o.V) {   // a supervillain: floating a little off the ground, upright, both fists up and crackling with power
    const up = o.slamT > 0 ? clamp(o.slamT/0.9, 0, 1) : 0, aim = o.aimT > 0; o.aimT = (o.aimT || 0) - dt; dn = false;
    P.head.y += 0.3 + Math.sin(o.t*2)*0.07; P.hq.setFromEuler(_e.set(-0.12, o.yaw, 0, 'YXZ'));
    for (const i of [0, 1]) { P.hand[i].copy(P.head).addScaledVector(right, (i ? 0.3 : -0.3)*s).addScaledVector(fwd, 0.28*s).setY(P.head.y - 0.42*s + up*0.75*s + Math.sin(o.t*3 + i)*0.03); P.handQ[i].copy(q); }
    if (aim) { P.hand[1].copy(P.head).addScaledVector(fwd, 0.7*s).addScaledVector(right, 0.08).setY(P.head.y - 0.08); }
    if (Math.random() < 0.5) spark(P.hand[Math.random() < 0.5 ? 0 : 1], _fxv.set(0, 0.6, 0), o.V.col, 0.05, 0.3);
    if (Math.random() < 0.25) spark(_fxw.copy(o.feet).add(_r3().multiplyScalar(0.4)), _fxv.set(0, 1.5, 0), o.V.col, 0.07, 0.5);
  } else if (o.role === 'boss') {
    const up = o.slamT > 0 ? clamp(o.slamT/0.9, 0, 1) : 0;
    const aim = o.aimT > 0; o.aimT = (o.aimT || 0) - dt;
    for (const i of [0, 1]) { P.hand[i].copy(P.head).setY(o.feet.y + 0.1*s + up*2.0*s).addScaledVector(right, (i ? 0.4 : -0.4)*s).addScaledVector(fwd, 0.3*s); P.handQ[i].copy(q); }
    if (aim) { P.hand[1].copy(P.head).addScaledVector(fwd, 0.6*s).addScaledVector(right, 0.1).setY(P.head.y - 0.1); dn = false; }
  } else {
    const aim = o.aimT > 0; o.aimT = (o.aimT || 0) - dt; const mv = Math.min(1, Math.hypot(o.v.x, o.v.z)/2), ph = o.t*8;
    for (const i of [0, 1]) { const c = i ? Math.PI : 0; P.hand[i].copy(o.feet).addScaledVector(right, (i ? 0.3 : -0.3)).addScaledVector(fwd, 0.08 + Math.sin(ph + c)*0.24*mv).setY(o.feet.y + 0.07 + Math.max(0, Math.cos(ph + c))*0.1*mv); P.handQ[i].copy(q); }
    if (aim) { P.hand[1].copy(P.head).setY(P.head.y - 0.2).addScaledVector(right, 0.15).addScaledVector(fwd, 0.55); }
  }
  if (dn) for (const i of [0, 1]) P.handQ[i].multiply(EM_DN);
  posePlayer(A, P, dt);
}
const EM_DN = new Q4().setFromAxisAngle(new V3(1, 0, 0), -1.4);
// =====================================================================================================================
// MISSIONS: three goals at a time on your phone (stop robberies, save people, beat a supervillain...). Finish one for renown and a new one
// takes its place
// =====================================================================================================================
const MISSION_POOL = [
  { k: 'robbery', t: 'Stop 3 robberies', n: 3, xp: 160 }, { k: 'save', t: 'Save 5 people', n: 5, xp: 160 }, { k: 'villain', t: 'Defeat a supervillain', n: 1, xp: 260 },
  { k: 'hostage', t: 'Free hostages twice', n: 2, xp: 240 }, { k: 'runaway', t: 'Stop a runaway bus', n: 1, xp: 120 }, { k: 'fire', t: 'Rescue people from 2 fires', n: 2, xp: 170 },
  { k: 'ko', t: 'Knock out 10 crooks', n: 10, xp: 150 }, { k: 'bruiser', t: 'Beat the Bruiser at the bank', n: 1, xp: 220 }, { k: 'stranded', t: 'Bring down a stranded window washer', n: 1, xp: 120 },
];
let MISSIONS = (() => { try { const a = JSON.parse(stored('cc_missions') || '[]'); if (Array.isArray(a) && a.length === 3 && a.every(m => MISSION_POOL.some(q => q.k === m.k))) return a; } catch (e) {} return []; })();
function missionNew() { const free = MISSION_POOL.filter(q => !MISSIONS.some(m => m.k === q.k)); const q = free[Math.floor(Math.random()*free.length)]; return { k: q.k, t: q.t, n: q.n, xp: q.xp, p: 0 }; }
while (MISSIONS.length < 3) MISSIONS.push(missionNew());
const saveMissions = () => store('cc_missions', JSON.stringify(MISSIONS));
function missionStep(k) {
  for (let i = 0; i < MISSIONS.length; i++) { const m = MISSIONS[i]; if (m.k !== k || m.p >= m.n) continue; m.p++;
    if (m.p >= m.n) { notify('MISSION COMPLETE: ' + m.t + ' (+' + m.xp + ')', 'level'); gainXP(m.xp, 'MISSION COMPLETE'); sfx('win'); setTimeout(() => { const j = MISSIONS.indexOf(m); if (j >= 0) { MISSIONS[j] = missionNew(); saveMissions(); phoneDirty = true; } }, 6000); } }
  saveMissions(); phoneDirty = true;
}
// ----- the network: everyone keeps the same emergencies -----
let netEm = null;
function emNet(kind, D, from) {
  if (kind === 'start') { if (!EMS.byId.has(D.id)) emStart(D); return; }
  const E = EMS.byId.get(D.id); if (!E) return;
  if (kind === 'hit') { emHit(E, D.k, D.d, new V3(...D.v), D.kd, D.s, false); E.others = true; }
  if (kind === 'done') emDone(E, true, true);
  if (kind === 'carry') { const o = E.people[D.k]; if (o) { if (EMS.carry === o) EMS.carry = null; o.carriedBy = from; o.hang = false; } }
  if (kind === 'drop') { const o = E.people[D.k]; if (o) { o.carriedBy = undefined; o.p.set(...D.p); o.floor = o.p.y - 1.0; } }
  if (kind === 'safe') { const o = E.people[D.k]; if (o) { o.safe = true; o.carriedBy = undefined; emCheck(E); } }
}
// someone new joins: tell them what's going on
function emSnapshot() { return EMS.list.filter(e => !e.done).map(e => ({ id: e.id, kind: e.kind, seed: e.seed, t0: e.t0 })); }
// ----- on a computer: click to punch -----
function deskPunch() {
  headWorld(tA); lookDir(tB); for (const T of TARGETS) { if (!T.alive) continue; _v.copy(T.p).sub(tA); const d = _v.length(); if (d < T.r + 2.2 && _v.normalize().dot(tB) > 0.7) { const k = ME.hero === 'cs' ? 3 : 1; T.onHit(30*k*powerK(), tB.clone().multiplyScalar(8*k), 'punch'); sfx('punch', T.p); burst(T.p, '#ffe6a0', 10, 3); reveal('power'); return true; } } return false;
}
