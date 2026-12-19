// =====================================================================================================================
// ---------- starting up, and every frame ----------
// =====================================================================================================================
const clock = new THREE.Clock();
let started = false, xrOK = false, frameN = 0;
const SPAWN = new V3(-392, 0.15, 4);
function placeAt(p, yaw = 0) { FLIP.on = FLIP.tilt = false; FLIP.w[0] = FLIP.w[1] = 0; FLIP.q.identity(); rig.position.copy(p); rig.rotation.set(0, yaw, 0); rig.updateMatrixWorld(true); vel.set(0, 0, 0); resyncBody(); }
(async () => {
  try {
    setStatus('Painting the city…'); setBar(0.05);
    await texReady; setBar(0.1);
    await buildCity();
    placeAt(SPAWN, Math.PI);
    setStatus('Bringing the streets in…');
    for (let i = 0; i < 80 && CH.live.size < 6; i++) { chunkTick(headWorld(tA)); await new Promise(r => setTimeout(r, 30)); setBar(0.5 + CH.live.size/12); }
    xrOK = !!(navigator.xr && await navigator.xr.isSessionSupported('immersive-vr').catch(() => false));
    setBar(1); setStatus(xrOK ? 'TAP TO ENTER VR' : NO_VR); $('status').classList.add('ready');
    $('ver').textContent = 'Version ' + BUILD;
    window.__ready = true;
  } catch (e) { console.error(e); setStatus('Something went wrong loading the city: ' + (e.message || e)); }
})();
// VR only: on a computer or phone the game doesn't start. (window.__dev is only ever set by the local test server)
const NO_VR = 'METAHUMAN IS A VR GAME. OPEN THIS PAGE IN THE BROWSER ON A META QUEST HEADSET TO PLAY.';
async function start() {
  if (started || !window.__ready) return;
  if (!xrOK && !window.__dev) { setStatus(NO_VR); return; }
  started = true;
  $('splash').classList.add('gone'); for (const e of document.querySelectorAll('.credit')) e.style.display = 'none';
  if (xrOK) {
    try {
      const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking', 'layers'] });
      await renderer.xr.setSession(s); mode = 'vr';
      s.addEventListener('visibilitychange', () => { xrPaused = s.visibilityState !== 'visible'; });
      s.addEventListener('end', () => { mode = 'desk'; started = false; $('splash').classList.remove('gone'); for (const e of document.querySelectorAll('.credit')) e.style.display = ''; setStatus('TAP TO GO BACK INTO VR'); });
    } catch (e) { console.warn(e); started = false; setStatus('Could not start VR: ' + (e.message || e) + '. Tap to try again.'); return; }
  } else mode = 'desk';   // (the test server only)
  onStart?.();
}
// the first time in: sound on, dressed, at home, and into a lobby (or the room in the link: ?room=CODE)
let onStart = () => {
  startAudio(); dressSelf(); if (firstStart) return; firstStart = true;
  claimHome(); goHome(); notify('Welcome to METAHUMAN. This is Calloway House, the safe house for everyone: nobody can hurt you here. Your room is upstairs: the suit closet, the computer and an open window. Your phone is in your left hip pocket: hold your grip there to take it out. Your aunt lives downstairs, and she must never see you in a suit.', 'home');
  const code = new URLSearchParams(location.search).get('room'); if (code) switchRoom(code); else joinPublic();
  if (micWanted) enableMic();
};
let firstStart = false;
$('splash').addEventListener('click', start);
$('splash').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') start(); });
const HEAD = new V3();
const PERF = { draws: 0, tris: 0, ms: 0 };
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05); frameN++;
  const t0 = performance.now();
  try {
    readPads(dt);
    if (mode === 'vr') { stepVR(dt); turnTick(dt); flipTick(dt); }
    else if (mode === 'desk' || !mode) { if (mode) { stepDesk(dt); flipTick(dt); } else { camera.position.set(0, 1.6, 0); camera.rotation.set(-0.05, frameN*0.0006, 0, 'YXZ'); } }
    const head = headWorld(HEAD);
    skyTick(dt, head); cityTick(dt); if ((frameN & 3) === 0) chunkTick(head);
    if (started) for (const [, f] of TICKS) f(dt, head); else fxTick?.(dt);
  } catch (e) { if (!window.__err) { window.__err = 1; console.error(e); } }
  renderer.render(scene, camera);
  PERF.draws = renderer.info.render.calls; PERF.tris = renderer.info.render.triangles; PERF.ms = performance.now() - t0;
});
