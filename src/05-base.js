const BUILD = 'b100';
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
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation?.(1); renderer.xr.setFramebufferScaleFactor?.(1.0);
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, innerWidth/innerHeight, 0.05, 6000);
const rig = new THREE.Group(); rig.add(camera); scene.add(rig);
addEventListener('resize', () => { camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const headWorld = out => out.copy(camera.position).applyMatrix4(rig.matrixWorld);

// ---------- the sky, the sun and the time of day ----------
// One day in Cape Calloway lasts half an hour and is the same on every headset (it runs off the clock): twenty minutes of daylight,
// ten of night. 6 is sunrise, 18 sunset.
const SKY = { h: 12, sun: new V3(), night: 0, dusk: 0, col: new THREE.Color(), fog: new THREE.Color(), amb: new THREE.Color() };
function clockHour() {
  if (timeMode === 'day') return 11.5; if (timeMode === 'night') return 23.5;
  const p = (Date.now()/1000 % 1800)/1800; return p < 0.66 ? 6 + p/0.66*12 : (18 + (p - 0.66)/0.34*12) % 24;
}
const sunLight = new THREE.DirectionalLight(0xffffff, 2.0); sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048); sunLight.shadow.bias = -0.0006; sunLight.shadow.normalBias = 0.04;
{ const c = sunLight.shadow.camera; c.left = -90; c.right = 90; c.top = 90; c.bottom = -90; c.near = 1; c.far = 600; }
scene.add(sunLight, sunLight.target);
const hemi = new THREE.HemisphereLight(0xbcd8ff, 0x8a7a68, 1.0); scene.add(hemi);
scene.fog = new THREE.FogExp2(0xbcd0e0, 0.0011);
const skyMat = new THREE.ShaderMaterial({
  uniforms: { uSun: { value: SKY.sun }, uNight: { value: 0 }, uT: { value: 0 }, uFog: { value: new THREE.Color() } },
  vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position = p.xyww; }`,
  fragmentShader: `uniform vec3 uSun; uniform float uNight, uT; uniform vec3 uFog; varying vec3 vD;
  float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x), mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x), f.y); }
  void main(){
    vec3 d = normalize(vD); float y = d.y, s = dot(d, uSun), sy = uSun.y;
    float day = smoothstep(-0.18, 0.12, sy), dusk = (1.0 - smoothstep(0.0, 0.35, abs(sy + 0.02)))*smoothstep(-0.3, 0.0, sy);
    vec3 zen = mix(vec3(0.012,0.02,0.05), vec3(0.18,0.42,0.86), day), hor = mix(vec3(0.05,0.07,0.13), vec3(0.66,0.8,0.95), day);
    hor = mix(hor, vec3(1.0,0.52,0.28), dusk*pow(max(0.0, 0.5 + 0.5*dot(normalize(d.xz + 1e-4), normalize(uSun.xz + 1e-4))), 2.0));
    vec3 c = mix(hor, zen, pow(clamp(y, 0.0, 1.0), 0.55));
    c = mix(c, uFog, smoothstep(0.12, -0.04, y));
    c += vec3(1.0,0.85,0.6)*pow(max(s, 0.0), 300.0)*6.0*day + vec3(1.0,0.7,0.4)*pow(max(s, 0.0), 8.0)*0.35*(day*0.6 + dusk);
    // clouds: two layers of drifting noise, lit by the sun from behind, dark at night
    if (y > 0.0) { vec2 q = d.xz/(y + 0.08)*1.6 + vec2(uT*0.004, uT*0.0015); float cl = n2(q)*0.6 + n2(q*2.3 + 7.0)*0.3 + n2(q*5.1)*0.1; cl = smoothstep(0.52, 0.8, cl)*smoothstep(0.0, 0.25, y);
      vec3 cc = mix(vec3(0.07,0.08,0.12), mix(vec3(1.0,0.62,0.45), vec3(1.0), smoothstep(0.0, 0.3, sy)), day) + vec3(1.0,0.8,0.6)*pow(max(s,0.0),6.0)*0.5*day; c = mix(c, cc, cl*0.85); }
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
  sunLight.intensity = moon ? 0.35*SKY.night : 2.1*smooth(clamp(sy/0.25, 0, 1)) + 0.1;
  sunLight.color.setRGB(moon ? 0.55 : 1, moon ? 0.65 : lerp(0.62, 0.96, smooth(clamp(sy/0.4, 0, 1))), moon ? 0.95 : lerp(0.42, 0.9, smooth(clamp(sy/0.4, 0, 1))));
  hemi.intensity = lerp(0.45, 1.0, day); hemi.color.setRGB(lerp(0.25, 0.72, day), lerp(0.3, 0.83, day), lerp(0.5, 1.0, day)); hemi.groundColor.setRGB(lerp(0.12, 0.5, day), lerp(0.1, 0.45, day), lerp(0.1, 0.4, day));
  // the shadow map is only drawn again when you've moved a fair way or the sun has
  const snap = 10;
  if (at.distanceToSquared(shadowAt) > snap*snap || L.distanceToSquared(shadowSun) > 0.0004 || forceShadow) {
    shadowAt.set(Math.round(at.x/snap)*snap, 0, Math.round(at.z/snap)*snap); shadowSun.copy(L); forceShadow = false;
    sunLight.target.position.copy(shadowAt); sunLight.position.copy(shadowAt).addScaledVector(L, 300); sunLight.target.updateMatrixWorld(); sunLight.updateMatrixWorld();
    renderer.shadowMap.needsUpdate = true;
  }
}
let forceShadow = true; const tA0 = new V3();
