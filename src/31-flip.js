// =====================================================================================================================
// ---------- FREE FLIP: click the right thumbstick, then push it any way to flip and roll your whole body in the air. Forward and
// back: front and back flips. Left and right: side flips. Let go and the spin dies away. Touch down with the stick centred, or click it
// again, and you come back upright on your feet. (Turning with the stick waits while it's on) ----------
// =====================================================================================================================
const FLIP = { on: false, tilt: false, q: new Q4(), w: [0, 0], told: +stored('cc_flip') || 0, RATE: 6.4 };
rig.rotation.order = 'YXZ';   // (so rig.rotation.y is always which way you face, even mid-flip)
const _fh = new V3(), _fu = new V3(), _fp = new V3(), _fb = new V3(), _fax = new V3(), _ffw = new V3(), _fdq = new Q4(), _fy = new V3();
const rigUp = out => FLIP.tilt ? out.set(0, 1, 0).applyQuaternion(rig.quaternion) : out.set(0, 1, 0);
const feetY = () => FLIP.tilt ? headWorld(_fy).y - 1.5*rig.scale.y : rig.position.y;   // (upside down, the floor of your play space is over your head)
// turn all of you round the middle of your body. Your hands keep step, and none of it counts as moving or punching
function rotateRig(axis, ang) {
  headWorld(_fh); rigUp(_fu); _fp.copy(_fh).addScaledVector(_fu, -0.35*rig.scale.y); _fdq.setFromAxisAngle(axis, ang); _fb.copy(rig.position);
  rig.quaternion.premultiply(_fdq).normalize(); FLIP.q.premultiply(_fdq).normalize(); rig.position.sub(_fp).applyQuaternion(_fdq).add(_fp); rig.updateMatrixWorld(true);
  lastRigPos.add(rig.position).sub(_fb);
  for (const h of hands) { if (h.wasTouch) continue; h.last.sub(_fp).applyQuaternion(_fdq).add(_fp); h.prev.sub(_fp).applyQuaternion(_fdq).add(_fp); }
}
// upright again, exactly (your head stays where it is)
function flipLevel() {
  FLIP.w[0] = FLIP.w[1] = 0; if (!FLIP.tilt) return; headWorld(_fh); _fb.copy(rig.position); const y = rig.rotation.y;
  FLIP.tilt = false; FLIP.q.identity(); rig.rotation.set(0, y, 0); rig.updateMatrixWorld(true); headWorld(_fp); rig.position.add(_fh).sub(_fp); rig.updateMatrixWorld(true); lastRigPos.add(rig.position).sub(_fb);
}
function flipSet(on) {
  if (FLIP.on === on) return; FLIP.on = on; sfx(on ? 'dash' : 'off', null, 0.5); pulse(hands[1], 0.6, 50);
  if (on && FLIP.told < 3) { FLIP.told++; store('cc_flip', String(FLIP.told)); notify('FREE FLIP is on: push the right stick any way to flip. Click it again to come back upright.', 'hero'); }
}
function flipTick(dt) {
  const h = hands[1], desk = mode === 'desk'; if (!started || !mode) return;
  if (ME.atHome || ME.ko || PW.bike || xrPaused || xrHold > 0.5) { if (FLIP.on) FLIP.on = false; flipLevel(); if (!desk && pressed(h, 'stick') && ME.atHome) notify('Go outside to flip.', 'info'); return; }
  if (desk ? deskPress('KeyX') : pressed(h, 'stick')) flipSet(!FLIP.on);
  if (!FLIP.on && !FLIP.tilt) return;
  const K = DESK.keys, dz = v => Math.abs(v) < 0.2 ? 0 : (v - Math.sign(v)*0.2)/0.8;
  const sx = !FLIP.on ? 0 : desk ? (K.has('ArrowRight') ? 1 : 0) - (K.has('ArrowLeft') ? 1 : 0) : dz(h.stick[0]), sy = !FLIP.on ? 0 : desk ? (K.has('ArrowDown') ? 1 : 0) - (K.has('ArrowUp') ? 1 : 0) : dz(h.stick[1]);
  const idle = !sx && !sy, touch = grounded || hands.some(q => q.wasTouch), level = !FLIP.on || (touch && idle);
  // the spin has weight: it builds quickly, and carries on turning for a moment after you let go
  const k = 1 - Math.exp(-(level ? 12 : idle ? 1.8 : 9)*dt); FLIP.w[0] += (sy*FLIP.RATE - FLIP.w[0])*k; FLIP.w[1] += (sx*FLIP.RATE - FLIP.w[1])*k;
  // round which way you're looking (level with your own body, not with the ground)
  _ffw.set(0, 0, -1).applyQuaternion(camera.quaternion); _ffw.y = 0; if (_ffw.lengthSq() < 0.02) _ffw.set(0, 0, -1); _ffw.normalize(); _fax.set(-_ffw.z, 0, _ffw.x).applyQuaternion(rig.quaternion); _ffw.applyQuaternion(rig.quaternion);
  const spin = Math.hypot(FLIP.w[0], FLIP.w[1]);
  if (spin > 0.04) { if (!FLIP.tilt) { FLIP.tilt = true; FLIP.q.identity(); } const a = FLIP.w[0]*dt, b = FLIP.w[1]*dt; rotateRig(_fax, a); rotateRig(_ffw, b); }
  if (level && FLIP.tilt) {
    rigUp(_fu); const ang = Math.acos(clamp(_fu.y, -1, 1)); if (ang < 0.02) { flipLevel(); return; }
    const ax = _fu.cross(Y_UP); if (ax.lengthSq() < 1e-5) ax.copy(_fax); const axis = _fax.copy(ax).normalize(); rotateRig(axis, Math.min(ang, (3 + ang*5)*dt));
  }
  if (FLIP.tilt) { pushHead(); pushBody(); }
}
