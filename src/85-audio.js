// =====================================================================================================================
// ---------- sound: every sound is a recording from Kenney's CC0 packs or a public-domain / CC0 file from Wikimedia Commons
// (see CREDITS.txt). Nothing is synthesised. Sounds come from where they happen in the world ----------
// =====================================================================================================================
let ac = null, master = null, sfxBus = null, ambBus = null, musBus = null;
const BUF = new Map(), LOADING = new Map();
// what each sound is made of: [files], volume, pitch wobble
const SND = {
  click: [['click'], 0.5], on: [['on'], 0.5], off: [['off'], 0.5], select: [['select'], 0.5], buzz: [['buzz'], 0.5],
  punch: [['punch0', 'punch1', 'punch2'], 0.9, 0.12], smash: [['punch2', 'crash1'], 1, 0.1], hurt: [['hurt'], 0.8, 0.1], ko: [['ko'], 0.9],
  crash: [['crash0', 'crash1'], 1, 0.15], crate: [['crate'], 0.9, 0.1], lift: [['lift'], 0.7], throw: [['throw'], 0.7, 0.2], leap: [['leap'], 0.9],
  slam: [['slam', 'boom'], 1.2, 0.06], thunder: [['thunder'], 1.2], dash: [['dash'], 0.9, 0.1], takeoff: [['takeoff'], 0.8],
  thwip: [['thwip'], 0.6, 0.15], release: [['release'], 0.4], miss: [['miss'], 0.4], grapple: [['grapple'], 0.7], netHit: [['net'], 0.8],
  beam: [['beam'], 0.8], flash: [['flash'], 1], construct: [['construct'], 0.7, 0.1], block: [['block'], 0.8], smoke: [['smoke'], 0.8], glide: [['glide'], 0.4],
  suitup: [['suitup', 'suit'], 0.8], suitdown: [['suitdown'], 0.7], level: [['level'], 0.9], win: [['win'], 0.8], alert: [['buzz'], 0.7], sleep: [['sleep'], 0.6],
  gasp: [['gasp'], 0.8], thanks: [['cheer'], 0.6], cheer: [['cheer'], 0.7], help: [[], 0], horn: [['horn'], 0.7, 0.05], shot: [['shot'], 0.7, 0.15], roar: [['roar'], 1, 0],
  doorOpen: [['door'], 0.5], doorClose: [['door'], 0.6], tap: [['tap0', 'step0', 'step1'], 0.35, 0.15], grass: [['grass'], 0.35, 0.15], wood: [['wood'], 0.35, 0.15],
};
const AMB = { city: 'city', gulls: 'gulls', train: 'train', siren: 'siren', alarm: 'alarm', wind: 'wind', heli: 'heli' };
function startAudio() {
  if (ac) { if (ac.state !== 'running') ac.resume?.().catch(() => {}); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = ac.createGain(); master.connect(ac.destination); master.gain.value = +stored('cc_vol') || 0.9;
  sfxBus = ac.createGain(); ambBus = ac.createGain(); musBus = ac.createGain(); sfxBus.connect(master); ambBus.connect(master); musBus.connect(master); musBus.gain.value = 0.5;
  for (const k in SND) for (const f of SND[k][0]) loadBuf(f);
  for (const k in AMB) loadBuf(AMB[k]);
}
function loadBuf(name) {
  if (BUF.has(name) || LOADING.has(name) || !ac) return LOADING.get(name);
  const ext = name === 'horn' ? '.wav' : name === 'music2' ? '.mp3' : '.ogg';
  const p = fetch('sfx/' + name + ext).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(b => { BUF.set(name, b); return b; }).catch(e => { console.warn('sound ' + name, e); });
  LOADING.set(name, p); return p;
}
function setAudioPos(node, x, y, z) { if (node.positionX) { node.positionX.value = x; node.positionY.value = y; node.positionZ.value = z; } else node.setPosition(x, y, z); }
const _lq = new Q4(), _lf = new V3(), _lu = new V3(), _lp = new V3();
// play one: at a place in the world (or in your head if no place)
function sfx(name, at, vol = 1) {
  if (!ac || !started) return; const S = SND[name]; if (!S || !S[0].length) return;
  const f = S[0][Math.floor(Math.random()*S[0].length)], b = BUF.get(f); if (!b) return;
  if (at) { headWorld(_lp); const d = _lp.distanceTo(at); if (d > 90) return; }
  const src = ac.createBufferSource(); src.buffer = b; src.playbackRate.value = 1 + (Math.random()*2 - 1)*(S[2] || 0.04);
  const g = ac.createGain(); g.gain.value = S[1]*vol; src.connect(g);
  if (at) { const p = ac.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 2; p.maxDistance = 90; p.rolloffFactor = 1.2; setAudioPos(p, at.x, at.y, at.z); g.connect(p).connect(sfxBus); }
  else g.connect(sfxBus);
  src.start(); return src;
}
// ----- loops that fade with where you are: the city's hum, gulls by the water, trains underground, sirens near trouble, wind when you're fast -----
const LOOPS = {};
function loop(name, vol, at) {
  let L = LOOPS[name];
  if (!L) { const b = BUF.get(AMB[name]); if (!b) return; const src = ac.createBufferSource(); src.buffer = b; src.loop = true; const g = ac.createGain(); g.gain.value = 0; src.connect(g);
    let p = null; if (at !== undefined) { p = ac.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 8; p.maxDistance = 200; p.rolloffFactor = 1; g.connect(p).connect(ambBus); } else g.connect(ambBus);
    src.start(0, Math.random()*b.duration); L = LOOPS[name] = { src, g, p }; }
  L.g.gain.setTargetAtTime(vol, ac.currentTime, 0.4); if (L.p && at) setAudioPos(L.p, at.x, at.y, at.z);
}
function audioTick(dt, at) {
  if (!ac) return; const Lr = ac.listener;
  camera.getWorldQuaternion(_lq); _lf.set(0, 0, -1).applyQuaternion(_lq); _lu.set(0, 1, 0).applyQuaternion(_lq);
  if (Lr.positionX) { Lr.positionX.value = at.x; Lr.positionY.value = at.y; Lr.positionZ.value = at.z; Lr.forwardX.value = _lf.x; Lr.forwardY.value = _lf.y; Lr.forwardZ.value = _lf.z; Lr.upX.value = _lu.x; Lr.upY.value = _lu.y; Lr.upZ.value = _lu.z; }
  else { Lr.setPosition(at.x, at.y, at.z); Lr.setOrientation(_lf.x, _lf.y, _lf.z, _lu.x, _lu.y, _lu.z); }
  if (!started) return;
  const under = at.y < -1.5, inside = ME.atHome, high = clamp((at.y - 20)/120, 0, 1), night = CITY_U.uNight?.value || 0;
  loop('city', under ? 0.05 : inside ? 0.06 : 0.35*(1 - high*0.7)*(1 - night*0.4));
  loop('gulls', !under && at.z > CITY.SEA_Z - 140 ? clamp((at.z - (CITY.SEA_Z - 140))/100, 0, 1)*0.35 : 0);
  loop('train', under ? 0.3 : 0, new V3(0, -6, at.z + Math.sin(performance.now()/9000)*120));
  loop('wind', clamp((vel.length() - 6)/30, 0, 1)*0.5 + high*0.15);
  // the nearest emergency: sirens heading for it, the fire alarm at a fire
  let near = null, nd = 1e9; for (const E of EMS.list) if (!E.done) { const d = E.p.distanceTo(at); if (d < nd) { nd = d; near = E; } }
  loop('siren', near && nd < 150 && near.kind !== 'runaway' ? 0.5 : 0, near ? near.p.clone().setY(3) : at);
  loop('alarm', near && near.fire && nd < 80 ? 0.4 : 0, near?.door ? near.door.clone().setY(4) : at);
}
onTick(85, audioTick);
// gorilla taps: your hands slapping what you push off
MOVE.onTouch = (h, sp, p) => sfx(p.y > 0.5 || p.y < -1 ? 'tap' : CITY.ground(p.x, p.z) > -5 && groundKind(p) === 'grass' ? 'grass' : 'tap', p, clamp(sp/4, 0.3, 1));
const groundKind = p => { const b = CITY.blocks.find(b => Math.abs(p.x - b.cx) < 35 && Math.abs(p.z - b.cz) < 35); return b?.d === 'park' ? 'grass' : 'pave'; };
// ----- the radio at home: two public-domain recordings by the U.S. Air Force Band -----
const RADIO = { on: false, src: null, k: 0 };
async function radioToggle() {
  startAudio(); if (!ac) return;
  if (RADIO.src) { RADIO.src.stop(); RADIO.src = null; RADIO.on = false; return; }
  const name = ['music1', 'music2'][RADIO.k++ % 2]; const b = BUF.get(name) || await loadBuf(name); if (!b) return;
  const src = ac.createBufferSource(); src.buffer = b; src.loop = true; src.connect(musBus); src.start(); RADIO.src = src; RADIO.on = true;
}
onTick(86, () => { if (RADIO.src) musBus.gain.value = ME.atHome ? 0.5 : 0; });
