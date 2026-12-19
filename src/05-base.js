const BUILD = 'b103';
// one clock for everyone in a room (each headset's own clock is a little off): the traffic, the lights and the people all run on it
const NETT = { off: 0 }, netNow = () => Date.now() + NETT.off;
let netProfile = null, phoneDirty = true, watchDirty = true;   // (set later: tell the room about you; redraw the phone; redraw the watch)
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, $ = s => document.getElementById(s);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a)*t, smooth = t => t*t*(3 - 2*t);
const Y_UP = new V3(0, 1, 0);
const TICKS = [];   // every system's per-frame step: [order, fn]
const onTick = (o, f) => { TICKS.push([o, f]); TICKS.sort((a, b) => a[0] - b[0]); };

// ---------- movement: named as in GorillaLocomotion's Player.cs ----------
const HAND_R = 0.05, HEAD_R = 0.22, GRAVITY = 9.8, VEL_LIMIT = 0.3, JUMP_MULT = 1.15, MAX_JUMP = 6.5, PACE = 1, VEL_HIST = 5, MAX_ARM = 1.5, UNSTICK = 1.0, SLIDE = 0.03, PREC = 0.995;

// ---------- saved on this headset ----------
const store = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const stored = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const storedJSON = (k, d) => { try { const v = JSON.parse(stored(k) || 'null'); return v ?? d; } catch (e) { return d; } };
let isOwner = false, isAdmin = false;
const cleanRoom = r => String(r || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
const NAMES = ['NOVA', 'RIVET', 'SPARROW', 'JUNO', 'ATLAS', 'PIXEL', 'COMET', 'EMBER', 'ORBIT', 'MAPLE', 'TANGO', 'ZEPHYR'];
let myName = (stored('cc_name') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
if (!myName) { myName = NAMES[Math.floor(Math.random()*NAMES.length)] + Math.floor(Math.random()*90 + 10); store('cc_name', myName); }
let turnMode = ['snap', 'smooth', 'none'].includes(stored('cc_turn')) ? stored('cc_turn') : 'snap', snapDeg = 45, smoothSpeed = 120;
let timeMode = ['live', 'day', 'night'].includes(stored('cc_time')) ? stored('cc_time') : 'live';
const setStatus = t => { const s = $('status'); if (s) s.textContent = t; };
const setBar = k => { const b = document.querySelector('#bar i'); if (b) b.style.width = Math.round(clamp(k, 0, 1)*100) + '%'; };

// ---------- the renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight);
// the colour grade: ACES film response, with a gentle split tone (cool shadows, warm highlights), a touch more colour and a soft S-curve.
// It's done inside every material's own last step, so it costs no extra pass (on a Quest, a full-screen pass is what you can't afford)
{ const C = THREE.ShaderChunk, re = /vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/;
  if (re.test(C.tonemapping_pars_fragment)) C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(re, `vec3 CustomToneMapping( vec3 color ) {
    float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
    color *= mix( vec3( 0.95, 0.985, 1.06 ), vec3( 1.045, 1.0, 0.94 ), smoothstep( 0.03, 0.9, l ) );
    color = max( mix( vec3( l ), color, 1.1 ), 0.0 );
    color = ACESFilmicToneMapping( color );
    color = mix( color, color*color*( 3.0 - 2.0*color ), 0.14 );
    return color*0.985 + vec3( 0.004, 0.0045, 0.006 );
  }`); else console.warn('grade: tone mapping hook not found'); }
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation?.(1); renderer.xr.setFramebufferScaleFactor?.(1.0);
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, innerWidth/innerHeight, 0.05, 6000);
const rig = new THREE.Group(); rig.add(camera); scene.add(rig);
const GIANT = 1.4;   // how much bigger BRUTEFORCE stands in his suit, out in the city (the whole of you scales: eyes, reach, stride)
addEventListener('resize', () => { camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const headWorld = out => out.copy(camera.position).applyMatrix4(rig.matrixWorld);

// ---------- the sky, the sun and the time of day ----------
// One day in Cape Calloway lasts half an hour and is the same on every headset (it runs off the clock): twenty minutes of daylight,
// ten of night. 6 is sunrise, 18 sunset.
const SKY = { h: 12, sun: new V3(), night: 0, dusk: 0, col: new THREE.Color(), fog: new THREE.Color(), amb: new THREE.Color() };
function clockHour() {
  if (timeMode === 'day') return 11.5; if (timeMode === 'night') return 23.5;
  const p = (netNow()/1000 % 1800)/1800; return p < 0.66 ? 6 + p/0.66*12 : (18 + (p - 0.66)/0.34*12) % 24;
}
const sunLight = new THREE.DirectionalLight(0xffffff, 2.0); sunLight.castShadow = true;
// soft shadows: the same samples as before, spread wider (radius), so edges are a soft penumbra instead of a hard stair-step
sunLight.shadow.mapSize.set(2048, 2048); sunLight.shadow.bias = -0.0004; sunLight.shadow.normalBias = 0.05; sunLight.shadow.radius = 2.6;
{ const c = sunLight.shadow.camera; c.left = -80; c.right = 80; c.top = 80; c.bottom = -80; c.near = 1; c.far = 600; }
scene.add(sunLight, sunLight.target);
const hemi = new THREE.HemisphereLight(0xbcd8ff, 0x8a7a68, 0.6); scene.add(hemi);
scene.fog = new THREE.FogExp2(0xbcd0e0, 0.0011);
const skyMat = new THREE.ShaderMaterial({
  uniforms: { uSun: { value: SKY.sun }, uNight: { value: 0 }, uT: { value: 0 }, uFog: { value: new THREE.Color() } },
  vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position = p.xyww; }`,
  fragmentShader: `uniform vec3 uSun; uniform float uNight, uT; uniform vec3 uFog; varying vec3 vD;
  float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x), mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x), f.y); }
  void main(){
    vec3 d = normalize(vD); float y = d.y, s = dot(d, uSun), sy = uSun.y, yp = max(y, 0.0);
    float day = smoothstep(-0.18, 0.12, sy), dusk = (1.0 - smoothstep(0.0, 0.35, abs(sy + 0.02)))*smoothstep(-0.3, 0.0, sy);
    // the sky's own light: deep blue straight up, paler and hazier toward the horizon (thicker air), warm round the sun at dawn and dusk
    float air = 1.0/(yp*2.6 + 0.12);
    vec3 zen = mix(vec3(0.006,0.011,0.03), vec3(0.11,0.28,0.68), day), hor = mix(vec3(0.03,0.04,0.075), vec3(0.62,0.74,0.9), day);
    float toSun = pow(max(0.0, 0.5 + 0.5*dot(normalize(d.xz + 1e-4), normalize(uSun.xz + 1e-4))), 3.0);
    hor = mix(hor, vec3(1.0,0.48,0.22), dusk*toSun); zen = mix(zen, vec3(0.16,0.17,0.36), dusk*0.5);
    vec3 c = mix(hor, zen, clamp(1.0 - air*0.13, 0.0, 1.0)*smoothstep(0.0, 0.9, pow(yp, 0.45)));
    // the city's glow on the haze at night, low over the rooftops
    c += vec3(0.16,0.09,0.045)*(1.0 - day)*exp(-yp*9.0);
    c = mix(c, uFog, smoothstep(0.1, -0.05, y));
    // the sun: a sharp disc, a bright corona, and a wide soft glow (scattering in the haze)
    float sd = max(s, 0.0); c += vec3(1.0,0.88,0.7)*smoothstep(0.99955, 0.9997, s)*18.0*day + vec3(1.0,0.82,0.6)*(pow(sd, 400.0)*1.6 + pow(sd, 24.0)*0.22)*day + vec3(1.0,0.6,0.32)*pow(sd, 5.0)*0.28*(day*0.4 + dusk);
    // clouds: drifting fbm, shaded by looking a step toward the sun (thick parts darker underneath), with a silver edge against it
    if (y > 0.0) { vec2 q = d.xz/(y + 0.1)*1.4 + vec2(uT*0.004, uT*0.0015), w = vec2(n2(q*0.7 + 3.1), n2(q*0.7 + 9.7))*0.8;
      float cl = n2(q + w)*0.55 + n2(q*2.2 + w + 7.0)*0.28 + n2(q*5.3)*0.17; vec2 qs = q + normalize(uSun.xz + 1e-4)*0.18;
      float sh = n2(qs + w)*0.55 + n2(qs*2.2 + w + 7.0)*0.28 + 0.08; float cov = smoothstep(0.5, 0.82, cl)*smoothstep(0.0, 0.2, y);
      float lit = clamp(1.0 - (sh - cl)*2.2 - cl*0.35, 0.25, 1.15);
      vec3 cc = mix(vec3(0.045,0.05,0.07), mix(vec3(1.0,0.58,0.4), vec3(1.02,1.0,0.97), smoothstep(0.0, 0.3, sy)), day)*lit;
      cc = mix(cc, hor*0.9, 0.25) + vec3(1.0,0.85,0.65)*pow(sd, 6.0)*0.6*day*(1.0 - cov*0.6);
      c = mix(c, cc, cov*0.9); }
    // stars and the moon
    if (uNight > 0.01 && y > 0.0) { vec3 sd = d*420.0; float st = step(0.996, h1(floor(sd.xz + sd.y*1.7)))*smoothstep(0.0, 0.3, y); c += vec3(0.9,0.95,1.0)*st*uNight*0.9;
      vec3 m = normalize(vec3(-uSun.x, max(0.25, -uSun.y), -uSun.z)); float md = dot(d, m); c += vec3(0.85,0.9,1.0)*(smoothstep(0.9993, 0.9996, md)*1.4 + pow(max(md,0.0), 60.0)*0.08)*uNight; }
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`, side: THREE.BackSide, depthWrite: false, fog: false });
const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 32, 16), skyMat); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
let shadowAt = new V3(1e9, 0, 0), shadowSun = new V3();
function skyTick(dt, at) {
  const h = SKY.h = clockHour(), a = (h - 6)/24*Math.PI*2;
  SKY.sun.set(Math.cos(a)*0.75, Math.sin(a), Math.cos(a)*0.25 + 0.35).normalize();
  const sy = SKY.sun.y, day = smooth(clamp((sy + 0.12)/0.3, 0, 1)); SKY.night = 1 - day; SKY.dusk = clamp(1 - Math.abs(sy - 0.05)/0.3, 0, 1);
  skyMat.uniforms.uNight.value = SKY.night; skyMat.uniforms.uT.value = performance.now()/1000;
  SKY.fog.setRGB(lerp(0.035, 0.7, day), lerp(0.045, 0.79, day), lerp(0.08, 0.88, day)).lerp(new THREE.Color(0.95, 0.6, 0.42), SKY.dusk*0.45*day);
  scene.fog.color.copy(SKY.fog); scene.fog.density = lerp(0.0016, 0.0009, day); skyMat.uniforms.uFog.value.copy(SKY.fog);
  // the sun by day, the moon by night (bluer, dimmer, from the other side)
  const moon = sy < 0, L = moon ? tA0.set(-SKY.sun.x, Math.max(0.35, -sy), -SKY.sun.z).normalize() : tA0.copy(SKY.sun).setY(Math.max(0.08, sy)).normalize();
  // (the sun does the work by day, the sky fills the shade with blue, the ground bounces a little warm light back up; at night the
  // moon is faint and the street lamps and windows carry the city)
  const hi = smooth(clamp(sy/0.4, 0, 1));
  sunLight.intensity = moon ? 0.22*SKY.night : 3.1*smooth(clamp(sy/0.25, 0, 1)) + 0.08;
  sunLight.color.setRGB(moon ? 0.55 : 1, moon ? 0.66 : lerp(0.58, 0.94, hi), moon ? 0.95 : lerp(0.36, 0.84, hi));
  hemi.intensity = lerp(0.32, 0.62, day); hemi.color.setRGB(lerp(0.2, 0.6, day), lerp(0.26, 0.74, day), lerp(0.46, 1.0, day)); hemi.groundColor.setRGB(lerp(0.09, 0.46, day), lerp(0.08, 0.39, day), lerp(0.09, 0.31, day));
  // the shadow map is only drawn again when you've moved a fair way or the sun has
  const snap = 10;
  if (at.distanceToSquared(shadowAt) > snap*snap || L.distanceToSquared(shadowSun) > 0.0004 || forceShadow) {
    shadowAt.set(Math.round(at.x/snap)*snap, 0, Math.round(at.z/snap)*snap); shadowSun.copy(L); forceShadow = false;
    sunLight.target.position.copy(shadowAt); sunLight.position.copy(shadowAt).addScaledVector(L, 300); sunLight.target.updateMatrixWorld(); sunLight.updateMatrixWorld();
    renderer.shadowMap.needsUpdate = true;
  }
}
let forceShadow = true; const tA0 = new V3();
