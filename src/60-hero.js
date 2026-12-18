// =====================================================================================================================
// ---------- you: which hero you are, what you're wearing, how you're doing ----------
// =====================================================================================================================
const MAX_LEVEL = 20;
const xpFor = L => Math.round(120*Math.pow(L - 1, 1.45));   // renown needed to reach level L
const levelOf = xp => { let L = 1; while (L < MAX_LEVEL && xp >= xpFor(L + 1)) L++; return L; };
const ME = {
  hero: HERO_BY[stored('cc_hero')] ? stored('cc_hero') : 'ms',
  suits: storedJSON('cc_suits', {}),                // which suit each hero last wore
  civ: (c => c && 'fur' in c ? c : civDefault())(storedJSON('cc_civ', null)),
  suited: false, xp: +stored('cc_renown') || 0, hp: 100, hpT: 0, ko: 0,
  heat: +stored('cc_heat') || 0, known: stored('cc_known') === '1',   // how much the city suspects you, and whether your secret is out
  home: -1, stand: 1.6, saves: +stored('cc_saves') || 0,
};
store('cc_civ', JSON.stringify(ME.civ));
const myLevel = () => levelOf(ME.xp);
const suitOf = h => clamp(ME.suits[h] | 0, 0, 2);
const suitUnlocked = (h, i) => myLevel() >= HERO_BY[h].suits[i].lv || isOwner || isAdmin;
function myLook() { return ME.suited ? heroLook(ME.hero, suitOf(ME.hero)) : civLook(ME.civ); }
let SELF = null;   // your own body (see 42-player.js): in first person you see only its arms and hands
function dressSelf() { if (!SELF) SELF = makePlayer({ self: true }); dressPlayer(SELF, myLook()); netProfile?.(); }
function gainXP(n, why) {
  const L0 = myLevel(); ME.xp += Math.round(n); store('cc_renown', String(ME.xp)); const L1 = myLevel();
  notify('+' + Math.round(n) + ' RENOWN' + (why ? ' · ' + why : ''), 'xp');
  if (L1 > L0) { notify('RENOWN LEVEL ' + L1 + '! ' + levelPerk(L1), 'level'); sfx('level'); for (const H of HEROES) H.suits.forEach((s, i) => { if (s.lv > L0 && s.lv <= L1) notify('NEW SUIT UNLOCKED: ' + H.name + ' · ' + s.n + '. Try it on at home.', 'level'); }); netProfile?.(); }
  watchDirty = true;
}
const levelPerk = L => L % 4 === 0 ? 'A new suit for every hero is waiting in your suit pods.' : ['Your powers are stronger.', 'You recover faster.', 'Your powers reach further.'][L % 3];
const powerK = () => 1 + (myLevel() - 1)*0.045;   // everything a bit stronger every level
// ----- getting hurt, and getting back up -----
function hurtMe(n, from) {
  if (ME.ko || n <= 0 || ME.atHome) return; if (CON?.shieldBlocks?.(from)) return; if (ME.hero === 'fb' && ME.suited) n *= 0.6;   // (FERALBLADE shrugs a lot of it off)
  ME.hp = Math.max(0, ME.hp - n); ME.hpT = 0; rumble(0.8, 90); sfx('hurt'); watchDirty = true;
  if (ME.hp <= 0) knockedOut();
}
function knockedOut() {
  ME.ko = 3; notify('You were knocked out. You wake up at home.', 'bad'); sfx('ko');
  setTimeout(() => { ME.hp = 100; ME.ko = 0; goHome(); watchDirty = true; }, 2500);
}
onTick(20, dt => { ME.hpT += dt; const heal = ME.hero === 'fb' && ME.suited; if (ME.hpT > (heal ? 0.8 : 4) && ME.hp < 100) { ME.hp = Math.min(100, ME.hp + dt*(heal ? 30 : 6 + myLevel()*0.4)); if ((ME.hp | 0) % 10 === 0) watchDirty = true; } });
// ----- suiting up: grab your shirt with both hands at your chest and pull it open -----
const SU = { armed: 0, gap0: 0, t: 0, cool: 0 };
const chestPt = new V3(), headFwd = new V3(), headRight = new V3();
function suitToggle(force) {
  if (SU.cool > 0 && force === undefined) return; SU.cool = 1.2;
  const want = force ?? !ME.suited; if (want === ME.suited) return;
  ME.suited = want; dressSelf(); sfx(want ? 'suitup' : 'suitdown');
  const H = HERO_BY[ME.hero]; headWorld(tA); for (let i = 0; i < 40; i++) { const a = i/40*Math.PI*2; spark(_fxw.set(tA.x + Math.cos(a)*0.5, tA.y - 1.2 + i/40*1.4, tA.z + Math.sin(a)*0.5), _fxv.set(Math.cos(a), 1.2, Math.sin(a)), H.col, 0.07, 0.9, 0, 1); }
  flashAt(tA, H.col, 0.25); fxOut('suit', { on: want ? 1 : 0 });
  onSuitChange?.(want); if (want) showGuide(false);
}
let onSuitChange = null;
function suitGesture(dt) {
  SU.cool -= dt; if (mode !== 'vr' || !hands[0].ctrl || !hands[1].ctrl) return;
  const gp = hands[0].grip > 0.6 && hands[1].grip > 0.6, d0 = hands[0].pos.distanceTo(chestPt), d1 = hands[1].pos.distanceTo(chestPt), gap = hands[0].pos.distanceTo(hands[1].pos);
  if (gp && d0 < 0.28 && d1 < 0.28 && gap < 0.3) { SU.armed = 0.7; SU.gap0 = gap; }
  else if (SU.armed > 0) { SU.armed -= dt; if (!gp) SU.armed = 0; else if (gap > SU.gap0 + 0.55) { SU.armed = 0; suitToggle(); } }
  // (a faint glow between your hands while you hold the pose)
  if (SU.armed > 0 && Math.random() < 0.5) spark(_fxw.lerpVectors(hands[0].pos, hands[1].pos, Math.random()), _fxv.set(0, 0.3, 0), HERO_BY[ME.hero].col, 0.04, 0.4);
}
// ----- punching: a fist (grip held) hitting someone hard enough -----
const TARGETS = new Set();   // anything that can be hit: { p: centre, r, alive, onHit(dmg, dir, kind) }
const hitCool = new WeakMap();
function hurtArea(c, rad, dmg, push, kind = 'blast', except) {
  let n = 0;
  for (const T of TARGETS) { if (!T.alive || T === except) continue; const d = T.p.distanceTo(c); if (d < rad + T.r) { const k = 1 - d/(rad + T.r)*0.6; _v.copy(T.p).sub(c); _v.y = Math.max(_v.y, 0.3); _v.normalize(); T.onHit(dmg*k, _v.clone().multiplyScalar(push*k), kind); n++; } }
  PROPS?.blast?.(c, rad, push);
  return n;
}
function hurtRay(o, dir, len, rad, dmg, kind = 'beam') {
  let n = 0;
  for (const T of TARGETS) { if (!T.alive) continue; _v.copy(T.p).sub(o); const t = clamp(_v.dot(dir), 0, len); _v2.copy(o).addScaledVector(dir, t); if (_v2.distanceTo(T.p) < rad + T.r && !(hitCool.get(T) > performance.now())) { hitCool.set(T, performance.now() + 150); T.onHit(dmg, dir.clone().multiplyScalar(3), kind); n++; } }
  return n;
}
function punchTick() {
  for (const h of hands) {
    if (!(h.grip > 0.5) || !h.ctrl) continue; const sp = h.vel.length(); if (sp < 2.2) continue;
    for (const T of TARGETS) { if (!T.alive || hitCool.get(T) > performance.now()) continue; if (h.pos.distanceTo(T.p) < T.r + 0.18) {
      hitCool.set(T, performance.now() + 300); const claw = ME.hero === 'fb' && (PW.clawsH ? PW.clawsH[h.i] : PW.claws), k = (ME.hero === 'cs' ? 3 : claw ? 3 : 1)*(PW.berserk > 0 ? 2 : 1); T.onHit(sp*7*k*powerK(), h.vel.clone().setLength(Math.min(40, sp*2.2*Math.min(k, 3))), claw ? 'slash' : 'punch'); pulse(h, 1, 60); sfx('punch', h.pos); burst(h.pos, claw ? '#e8eef4' : '#ffe6a0', claw ? 18 : 10, claw ? 5 : 3, 0.05, 0.3, 4); reveal('power'); } }
  }
}
