// =====================================================================================================================
// ---------- the city on screen ----------
// =====================================================================================================================
const CITY = CITYGEN(null), CL = CITY.L;
// ----- the surfaces: one stack of pictures, every material in the city is a layer of it -----
// (most come from tex/; the rest are painted here). Each layer: how many metres one picture covers
const LAYERS = [['asph', 'asphalt', 2.6], ['pave', 'paving', 3], ['brick', 'brick', 2.6], ['ashlar', 'ashlar', 3.2], ['stucco', 'stucco', 3], ['conc', 'conc', 3], ['block', 'block', 2.4], ['painted', null, 3], ['roof', 'roof', 4], ['tile', 'tile', 1.6],
  ['parquet', 'parquet', 2], ['carpet', 'carpet', 2], ['lino', 'lino', 2], ['ctile', 'ctile', 1.2], ['panel', 'panel', 1.2], ['corr', 'corr', 2], ['damask', 'damask', 1.5], ['stripe', 'stripe', 1.6], ['epoxy', 'epoxy', 3], ['grass', null, 3.5],
  ['wood', null, 1.6], ['metal', null, 2.5], ['dirt', null, 3], ['plain', null, 2], ['cobble', null, 2.2], ['marble', null, 2.8]];
const TEXN = 512, TEX_ARR = new THREE.DataArrayTexture(new Uint8Array(TEXN*TEXN*4*LAYERS.length).fill(160), TEXN, TEXN, LAYERS.length);
TEX_ARR.format = THREE.RGBAFormat; TEX_ARR.wrapS = TEX_ARR.wrapT = THREE.RepeatWrapping; TEX_ARR.generateMipmaps = true; TEX_ARR.minFilter = THREE.LinearMipmapLinearFilter; TEX_ARR.magFilter = THREE.LinearFilter; TEX_ARR.anisotropy = 4; TEX_ARR.colorSpace = THREE.SRGBColorSpace; TEX_ARR.needsUpdate = true;
const TEX_AVG = LAYERS.map(() => new V3(0.6, 0.6, 0.6)), TEX_SC = LAYERS.map(l => l[2]);
// painted surfaces: a seeded noise painter, so the made-up ones have the same grain as the photographed ones
function paintLayer(name, x, N) {
  const R = CITY.rng(name.length*977 + name.charCodeAt(0)), img = x.createImageData(N, N), d = img.data;
  const vn = (() => { const G = 64, g = new Float32Array(G*G).map(() => R()); return (u, v, f) => { u = u*f; v = v*f; const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a*a*(3 - 2*a), t = b*b*(3 - 2*b), at = (p, q) => g[((p % G + G) % G) + ((q % G + G) % G)*G]; return lerp(lerp(at(i, j), at(i + 1, j), s), lerp(at(i, j + 1), at(i + 1, j + 1), s), t); }; })();
  const fbm = (u, v, f) => vn(u, v, f)*0.5 + vn(u, v, f*2)*0.25 + vn(u, v, f*4)*0.15 + vn(u, v, f*8)*0.1;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i/N, v = j/N, n = fbm(u, v, 8), k = (j*N + i)*4; let r, g, b;
    switch (name) {
      case 'grass': { const bl = vn(u*3, v*40, 8); const s = 0.55 + n*0.5 + (bl - 0.5)*0.25; r = 70*s; g = 120*s + vn(u, v, 4)*30; b = 50*s; break; }
      case 'wood': { const w = Math.sin((v*6 + fbm(u, v, 4)*1.6)*Math.PI*2*3)*0.5 + 0.5, plank = Math.floor(u*4), seam = (u*4 % 1) < 0.02 ? 0.55 : 1; const s = (0.75 + w*0.18 + vn(plank, 0, 1)*0.2 + (n - 0.5)*0.2)*seam; r = 168*s; g = 120*s; b = 82*s; break; }
      case 'metal': { const s = 0.78 + (vn(u*0.5, v*40, 8) - 0.5)*0.14 + (n - 0.5)*0.12; r = g = b = 180*s; b += 6; break; }
      case 'dirt': { const p = vn(u, v, 48) > 0.72 ? 0.8 : 1; const s = (0.7 + n*0.5)*p; r = 150*s; g = 128*s; b = 96*s; break; }
      case 'painted': { const tr = vn(u*2, v*2, 6), sk = Math.abs(vn(u, v*0.3, 24) - 0.5) < 0.012 ? 0.97 : 1; const s = (0.9 + (n - 0.5)*0.07 + (tr - 0.5)*0.05)*sk; r = 226*s; g = 222*s; b = 214*s; break; }   // smooth painted plaster
      case 'plain': { const s = 0.92 + (n - 0.5)*0.1; r = g = b = 210*s; break; }
      case 'cobble': { const cu = u*6, cv = v*6 + (Math.floor(u*6) % 2)*0.5, fu = cu % 1, fv = cv % 1, e = Math.min(fu, 1 - fu, fv, 1 - fv); const st = vn(Math.floor(cu), Math.floor(cv), 1); const s = e < 0.07 ? 0.45 : (0.72 + st*0.3 + (n - 0.5)*0.25)*(0.85 + Math.min(e*3, 0.15)); r = 165*s; g = 155*s; b = 145*s; break; }
      case 'marble': { const vein = Math.pow(Math.abs(Math.sin((u*3 + v*2 + fbm(u, v, 3)*3)*Math.PI)), 12); const tile = (u*2 % 1) < 0.006 || (v*2 % 1) < 0.006 ? 0.8 : 1; const s = (0.9 + (n - 0.5)*0.1 - vein*0.25)*tile; r = 232*s; g = 228*s; b = 220*s; break; }
    }
    d[k] = clamp(r, 0, 255); d[k + 1] = clamp(g, 0, 255); d[k + 2] = clamp(b, 0, 255); d[k + 3] = 255;
  }
  return img;
}
const texReady = (async () => {
  const c = document.createElement('canvas'); c.width = c.height = TEXN; const x = c.getContext('2d', { willReadFrequently: true });
  const put = (img, i) => { TEX_ARR.image.data.set(img.data, i*TEXN*TEXN*4); let r = 0, g = 0, b = 0; const D = img.data; for (let k = 0; k < D.length; k += 4*97) { r += D[k]; g += D[k + 1]; b += D[k + 2]; } const n = D.length/(4*97); TEX_AVG[i].set(r/n/255, g/n/255, b/n/255).multiplyScalar(1); };
  await Promise.all(LAYERS.map(async ([n, f], i) => {
    if (!f) { put(paintLayer(n, x, TEXN), i); return; }
    try { const bm = await createImageBitmap(await (await fetch('tex/m-' + f + '.webp')).blob()); x.drawImage(bm, 0, 0, TEXN, TEXN); put(x.getImageData(0, 0, TEXN, TEXN), i); }
    catch (e) { console.warn('texture', f, e); x.fillStyle = '#999'; x.fillRect(0, 0, TEXN, TEXN); put(x.getImageData(0, 0, TEXN, TEXN), i); }
  }));
  // (in linear light, the way the shader multiplies them)
  for (const v of TEX_AVG) v.set(Math.pow(v.x, 2.2), Math.pow(v.y, 2.2), Math.pow(v.z, 2.2));
  TEX_ARR.needsUpdate = true;
})();

// ----- the city material: what every wall, floor, window and road is drawn with -----
// Windows aren't modelled: the shader works them out from where on the wall it is (the wall's own metres along and up), and looks
// into a room behind each one (a box with a floor, ceiling and back wall, its own colour and its own light), so every window has a
// room behind it at the cost of a few sums. The roads paint their own lines and crossings, and the street lamps light pools on the ground.
// how each surface behaves under light: roughness (0 mirror .. 1 chalk), relief (how deep its grain looks), and whether its picture
// can be broken up by a second turned copy (only the ones with no lines in them: bricks and tiles have to stay in their rows)
const SURF = { asph: [0.82, 0.7, 1], pave: [0.78, 0.9, 0], brick: [0.88, 1.5, 0], ashlar: [0.74, 1.2, 0], stucco: [0.9, 0.7, 1], conc: [0.84, 0.6, 1], block: [0.84, 1.1, 0], painted: [0.68, 0.18, 1],
  roof: [0.8, 1.0, 0], tile: [0.3, 0.5, 0], parquet: [0.42, 0.35, 0], carpet: [1, 0.45, 1], lino: [0.38, 0.12, 1], ctile: [0.24, 0.45, 0], panel: [0.58, 0.5, 0], corr: [0.45, 1.0, 0], damask: [0.9, 0.2, 0],
  stripe: [0.8, 0.12, 0], epoxy: [0.32, 0.12, 1], grass: [0.95, 1.3, 1], wood: [0.58, 0.6, 0], metal: [0.32, 0.25, 1], dirt: [1, 1.0, 1], plain: [0.6, 0.1, 1], cobble: [0.68, 1.5, 0], marble: [0.14, 0.15, 0] };
const TEX_SURF = LAYERS.map(l => new THREE.Vector3(...(SURF[l[0]] || [0.8, 0.5, 0])));
// ground shade: how much of the sky each bit of pavement loses to the buildings beside it (a blurred map of the city from above,
// worked out once). It's the darkening along the foot of every wall that makes a street look like it's standing on the ground
const AO_MAP = (() => {
  const N = 1024, P = CITY.P, BH = CITY.BH, x0 = CITY.BI0*P - BH - 40, x1 = (CITY.BI1 + 1)*P + BH + 40, z0 = CITY.BJ0*P - BH - 40, z1 = CITY.BJ1*P + BH + 40, S = Math.max(x1 - x0, z1 - z0);
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }), k = N/S;
  x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.fillStyle = '#fff'; for (const B of CITY.buildings) x.fillRect((B.x0 - x0)*k, (B.z0 - z0)*k, (B.x1 - B.x0)*k, (B.z1 - B.z0)*k);
  const solid = x.getImageData(0, 0, N, N).data; x.filter = 'blur(' + Math.max(1.5, 2.2*k) + 'px)'; x.drawImage(c, 0, 0); x.filter = 'none';
  const img = x.getImageData(0, 0, N, N), d = img.data, out = new Uint8Array(N*N*4);
  for (let i = 0; i < d.length; i += 4) out[i] = solid[i] > 127 ? 0 : d[i];   // (only outside the walls: inside, the floor is a room's)
  const T = new THREE.DataTexture(out, N, N, THREE.RGBAFormat); T.magFilter = T.minFilter = THREE.LinearFilter; T.needsUpdate = true;
  return { T, r: new THREE.Vector3(x0, z0, 1/S) };
})();
const CITY_U = { uTex: { value: TEX_ARR }, uAvg: { value: TEX_AVG }, uSc: { value: TEX_SC }, uSurf: { value: TEX_SURF }, uAO: { value: AO_MAP.T }, uAOr: { value: AO_MAP.r }, uSunD: { value: new V3(0, 1, 0) }, uSunC: { value: new THREE.Color() }, uNight: { value: 0 }, uHor: { value: new THREE.Color() }, uZen: { value: new THREE.Color() }, uMask: { value: null }, uTime: { value: 0 }, uHeat: { value: new THREE.Vector4(0, -100, 0, 0) } };
const MASK = new THREE.DataTexture(new Uint8Array(256*4), 256, 1, THREE.RGBAFormat); MASK.needsUpdate = true; CITY_U.uMask.value = MASK;
const CITY_GLSL = `
uniform highp sampler2DArray uTex; uniform vec3 uAvg[${LAYERS.length}]; uniform float uSc[${LAYERS.length}]; uniform vec3 uSurf[${LAYERS.length}]; uniform float uNight, uTime; uniform vec3 uHor, uZen; uniform vec4 uHeat;
uniform sampler2D uAO; uniform vec3 uAOr, uSunD, uSunC;
float gRough = 0.9, gAO = 1.0, gH = 0.0, gBmp = 0.0;
varying vec4 vCol; varying vec4 vM; varying vec2 vUv2; varying vec3 vWP; varying vec3 vWN;
float ch1(vec3 p) { p = fract(p*0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y)*p.z); }
float cn2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f); float a = ch1(vec3(i, 7.0)), b = ch1(vec3(i + vec2(1, 0), 7.0)), c = ch1(vec3(i + vec2(0, 1), 7.0)), d = ch1(vec3(i + vec2(1, 1), 7.0)); return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
// the reflection of the sky in glass
vec3 skyRef(vec3 r) { float y = clamp(r.y, -0.2, 1.0); vec3 s = mix(uHor, uZen, pow(max(y, 0.0), 0.6)); s = y < 0.0 ? mix(uHor*0.55, uHor, 1.0 + y*5.0) : s;
  float a = atan(r.z, r.x)*9.0, sk = (floor(cn2(vec2(a, 1.3))*6.0)/6.0)*0.22 + cn2(vec2(a*3.7, 5.1))*0.05 - 0.02;
  if (y < sk) { float w = step(0.55, fract(a*4.0))*step(0.5, fract(y*40.0)); vec3 b = mix(uHor*0.42, vec3(0.05, 0.055, 0.07), uNight*0.7); s = b + vec3(1.0, 0.78, 0.5)*w*uNight*step(0.6, ch1(vec3(floor(a*4.0), floor(y*40.0), 3.0)))*0.6; }
  return s; }
// a room behind a window: p is where on the window (0-1 across, 0-1 up), v the view ray in the wall's own frame (across, up, into)
vec3 room(vec2 p, vec3 v, vec2 size, float rnd, float lit, out float light) {
  vec3 d = vec3(v.x/size.x, v.y/size.y, v.z/2.8), o = vec3(p, 0.0);
  vec3 tt = (step(0.0, d) - o)/(d + sign(d)*1e-5 + vec3(1e-6)); float t = min(min(tt.x, tt.y), tt.z); vec3 h = o + d*t;
  vec3 wall = mix(vec3(0.75, 0.7, 0.62), vec3(0.55, 0.62, 0.7), rnd)*mix(0.9, 1.15, fract(rnd*7.3));
  vec3 c = tt.z <= t + 1e-4 ? wall*0.95 : (tt.y <= t + 1e-4 ? (d.y < 0.0 ? vec3(0.42, 0.33, 0.26)*mix(0.7, 1.2, fract(rnd*13.1)) : vec3(0.92)) : wall*0.82);
  // some furniture: a dark shape on the back wall, or a shelf
  if (tt.z <= t + 1e-4) { float f = step(0.25, h.x)*step(h.x, 0.25 + 0.4*fract(rnd*3.1))*step(h.y, 0.35 + 0.3*fract(rnd*5.7)); c = mix(c, vec3(0.2, 0.18, 0.17)*mix(0.6, 1.6, fract(rnd*9.1)), f*0.85); }
  float ceil = 1.0 - clamp(h.y, 0.0, 1.0); light = lit*(0.55 + 0.45*(1.0 - ceil*0.6))*(0.7 + 0.3*(1.0 - h.z));
  return c;
}
`;
// a window style for every w code: [window width, window height, spacing across, floor height, sill height]
const WIN_GLSL = `
vec4 winStyle(float w) {
  if (w < 1.5) return vec4(1.1, 1.7, 2.6, 3.4);        // 1 brick: punched windows
  if (w < 2.5) return vec4(1.0, 2.1, 2.4, 3.6);        // 2 brownstone: tall
  if (w < 3.5) return vec4(2.9, 1.8, 3.0, 3.8);        // 3 office: ribbons
  if (w < 4.5) return vec4(1.48, 3.2, 1.5, 3.8);       // 4 curtain glass
  if (w < 5.5) return vec4(1.2, 2.6, 2.2, 3.8);        // 5 deco: tall narrow
  if (w < 6.5) return vec4(2.6, 2.4, 3.6, 4.6);        // 6 factory: big panes
  if (w < 7.5) return vec4(1.0, 1.4, 2.4, 3.2);        // 7 small homes
  if (w < 8.5) return vec4(3.4, 2.6, 3.6, 30.0);       // 8 shop fronts (ground floor only)
  return vec4(2.2, 0.8, 3.2, 30.0);                    // 9 warehouse: a strip up high
}
`;
const CITY_LIGHT = `varying vec3 vViewPosition;
struct LambertMaterial { vec3 diffuseColor; float specularStrength; };
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
  vec3 irradiance = dotNL * directLight.color;
  reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
  vec3 H = normalize( directLight.direction + geometryViewDir ); float a = max( gRough*gRough, 0.004 ), a2 = a*a, nh = saturate( dot( geometryNormal, H ) ), dd = nh*nh*( a2 - 1.0 ) + 1.0;
  float F = 0.04 + 0.96*pow( 1.0 - saturate( dot( geometryViewDir, H ) ), 5.0 );
  reflectedLight.directDiffuse += irradiance * min( a2/( 3.14159*dd*dd ), 60.0 ) * F * 0.25;
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct RE_Direct_Lambert
#define RE_IndirectDiffuse RE_IndirectDiffuse_Lambert`;
const CITY_MATS = new Set();
function cityMat(opts = {}) {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: !!opts.glass, opacity: opts.glass ? 0.38 : 1, depthWrite: !opts.glass, side: opts.side ?? THREE.FrontSide });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, CITY_U);
    if (opts.far) sh.defines = { ...(sh.defines || {}), FAR: 1 };
    if (opts.glass) sh.defines = { ...(sh.defines || {}), GLASS: 1 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aCol; attribute vec4 aM; varying vec4 vCol; varying vec4 vM; varying vec2 vUv2; varying vec3 vWP; varying vec3 vWN;
#ifdef FAR
attribute float aK; uniform sampler2D uMask;
#endif`).replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef FAR
if (aK < 254.5 && texture2D(uMask, vec2((aK + 0.5)/256.0, 0.5)).r > 0.5) transformed = vec3(0.0, -500.0, 0.0);
#endif
vCol = aCol; vM = aM; vUv2 = uv; vWP = (modelMatrix*vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix)*objectNormal);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + CITY_GLSL + WIN_GLSL).replace('#include <map_fragment>', `
vec3 N = normalize(vWN), V = normalize(vWP - cameraPosition); int L = int(vM.x + 0.5); float wt = vM.y, sd = vM.z/255.0, em = vM.w;
vec2 tuv = abs(N.y) > 0.5 ? vWP.xz : vUv2;
vec3 SF = uSurf[L]; vec2 uvA = tuv/uSc[L]; vec3 traw = texture(uTex, vec3(uvA, float(L))).rgb;
if (SF.z > 0.5) { float bl = smoothstep(0.3, 0.7, cn2(vWP.xz*0.11 + vWP.y*0.09 + 4.0)); traw = mix(traw, texture(uTex, vec3(mat2(0.8, -0.6, 0.6, 0.8)*uvA*0.57 + 0.31, float(L))).rgb, bl); }
vec3 tx = traw/max(uAvg[L], vec3(0.04));
gRough = SF.x; gH = dot(tx, vec3(0.333)); gBmp = SF.y*0.011*smoothstep(70.0, 15.0, length(vWP - cameraPosition));
// big slow patches of weathering, so no two walls of the same stuff look the same
float mac = cn2(vWP.xz*0.045 + vWP.y*0.07 + sd*40.0)*0.6 + cn2(vWP.xz*0.21 + vWP.y*0.3)*0.4;
vec3 base = vCol.rgb*clamp(tx, 0.0, 2.5)*(0.84 + 0.32*mac);
base *= mix(0.86, 1.0, vCol.a); gAO = mix(0.42, 1.0, vCol.a);              // the foot of a wall, in its own shade (mostly from the sky's light)
if (N.y > 0.5 && vWP.y < 1.2) { float o = texture2D(uAO, (vWP.xz - uAOr.xy)*uAOr.z).r; gAO *= 1.0 - o*0.75; base *= 1.0 - o*0.22; }
// rain streaks down the walls and a band of grime along the bottom: old buildings are never one clean colour
if (abs(N.y) < 0.5 && wt < 19.5) { float stk = cn2(vec2(vUv2.x*2.6 + sd*31.0, vUv2.y*0.09)); base *= 1.0 - 0.16*smoothstep(0.58, 0.9, stk)*smoothstep(0.0, 6.0, vUv2.y); base *= 1.0 - 0.18*exp(-max(vUv2.y, 0.0)*1.4); }
vec3 cEm = vec3(0.0);
if (em > 0.5) cEm = base*(em > 127.5 ? (em - 127.5)/64.0 : em/127.0*uNight*2.0);
#ifdef GLASS
base = mix(base*0.35, skyRef(reflect(V, N)), 0.55); cEm += skyRef(reflect(V, N))*0.25*(1.0 - uNight*0.8);
#endif
// ---- windows ----
if (wt > 0.5 && wt < 19.5 && abs(N.y) < 0.5) {
  vec4 S = winStyle(wt); float fh = S.w, gf = wt > 7.5 ? 4.6 : 0.0;
  float u = vUv2.x, v = vUv2.y, fl = floor(v/fh), cell = floor(u/S.z);
  vec2 q = vec2(fract(u/S.z)*S.z - (S.z - S.x)*0.5, v - fl*fh - (fh - S.y)*(wt > 3.5 && wt < 4.5 ? 0.1 : 0.45));
  if (wt > 7.5) { q.y = v - 0.8; if (wt > 8.5) q.y = v - 7.0; }
  bool inW = q.x > 0.0 && q.x < S.x && q.y > 0.0 && q.y < S.y && (wt < 7.5 ? v > 1.0 : true);
  if (wt > 7.5 && wt < 8.5 && v > 4.4) inW = false;
  if (inW) {
    vec2 p = q/S.xy; float rnd = ch1(vec3(cell, fl, sd*97.0));
    // frame bars across the glass
    float bar = 0.0; if (wt < 2.5 || wt > 5.5) bar = step(abs(p.x - 0.5), 0.02*1.1/S.x) + (wt < 2.5 ? step(abs(p.y - 0.55), 0.025) : 0.0);
    if (wt > 3.5 && wt < 4.5) bar = step(1.0 - 0.02/S.x*2.0, p.x) + step(p.y, 0.02) ;
    vec3 T = vec3(N.z, 0.0, -N.x); vec3 vv = vec3(dot(V, T), V.y, -dot(V, N));
    float lit = step(rnd, mix(0.14, 0.58, uNight)), Lr; vec3 rc = room(p, vv, S.xy, rnd, lit, Lr);
    vec3 warm = mix(vec3(1.0, 0.78, 0.5), vec3(0.85, 0.92, 1.0), step(0.7, fract(rnd*5.3)));
    // blinds and curtains: some drawn, some half way
    float cur = fract(rnd*11.7); if (cur > 0.6) { float k = step(p.y, 1.0 - (cur - 0.6)*2.0) * 0.0 + step(1.0 - (cur - 0.6)*2.0, p.y); rc = mix(rc, vec3(0.75, 0.7, 0.6)*mix(0.6, 1.1, rnd), k*0.9); }
    float rev = mix(0.5, 1.0, smoothstep(0.0, 0.14, 1.0 - p.y))*mix(0.72, 1.0, smoothstep(0.0, 0.07, min(p.x, 1.0 - p.x)));
    rc *= rev; gRough = 0.08;
    float fr = pow(1.0 - clamp(abs(dot(V, N)), 0.0, 1.0), 4.0)*0.85 + 0.08;
    vec3 refl = skyRef(reflect(V, N));
    vec3 inside = rc*(0.05 + 0.25*(1.0 - uNight));
    base = mix(inside, refl*0.9, fr*(1.0 - uNight*0.55));
    cEm = rc*warm*Lr*(0.25 + 0.95*uNight) + refl*fr*0.25*(1.0 - uNight);
    if (bar > 0.5) { base = vec3(0.18, 0.17, 0.16); cEm = vec3(0.0); }
  } else if (wt < 7.5 && wt != 4.0) {
    // sills and lintels round each window
    if (q.x > -0.12 && q.x < S.x + 0.12 && ((q.y > -0.14 && q.y < 0.0) || (q.y > S.y && q.y < S.y + 0.18)) && v > 1.0) base *= wt < 2.5 ? vec3(1.25, 1.2, 1.1) : vec3(0.82);
  }
  if (wt > 3.5 && wt < 4.5 && !inW) base = mix(base, vec3(0.3, 0.33, 0.36), 0.6);   // (spandrels between the floors of a glass tower)
}
// ---- the roads: lines, crossings, manholes ----
if (wt > 19.5 && N.y > 0.5) {
  vec2 f = mod(vWP.xz + 40.0, 80.0) - 40.0; f = vec2(40.0) - abs(f);   // distance to the nearest road's middle (in each direction)
  float rx = f.x, rz = f.y; vec3 paint = vec3(0.0); float pk = 0.0;
  bool alongZ = rx < 5.0, alongX = rz < 5.0;
  if (alongZ && !alongX) { if (abs(rx - 0.15) < 0.1 && fract(vWP.z*0.5) < 1.0) { paint = vec3(0.95, 0.72, 0.15); pk = 1.0; } if (abs(rx - 4.0) < 0.08) { paint = vec3(0.92); pk = 1.0; } if (rz < 9.0 && rx < 4.6 && fract(vWP.x*1.0) < 0.5) { paint = vec3(0.93); pk = 1.0; } if (rz > 9.0 && rz < 9.4 && rx < 4.2) { paint = vec3(0.93); pk = 1.0; } }
  if (alongX && !alongZ) { if (abs(rz - 0.15) < 0.1) { paint = vec3(0.95, 0.72, 0.15); pk = 1.0; } if (abs(rz - 4.0) < 0.08) { paint = vec3(0.92); pk = 1.0; } if (rx < 9.0 && rz < 4.6 && fract(vWP.z*1.0) < 0.5) { paint = vec3(0.93); pk = 1.0; } if (rx > 9.0 && rx < 9.4 && rz < 4.2) { paint = vec3(0.93); pk = 1.0; } }
  float wear = cn2(vWP.xz*1.7)*0.5 + cn2(vWP.xz*7.0)*0.5;
  base = mix(base, paint*(0.65 + 0.35*tx.r), pk*smoothstep(0.25, 0.55, wear));
  float mh = length(mod(vWP.xz + vec2(17.0, 29.0), vec2(80.0, 37.0)) - vec2(2.5, 18.0)); if (mh < 0.42) base = vec3(0.12)*(0.7 + 0.5*step(0.5, fract(mh*12.0)));
  base *= 0.85 + 0.3*cn2(vWP.xz*0.15);
  // oil darkens the middle of each lane; rain stands in the dips (glossy, and they mirror the sky and the street)
  float pud = cn2(vWP.xz*0.23 + 11.0)*0.7 + cn2(vWP.xz*0.9)*0.3; float pk2 = smoothstep(0.68, 0.74, pud);
  base *= mix(1.0, 0.5, pk2); gRough = mix(gRough, 0.12, pk2); gBmp *= 1.0 - pk2;
}
if (N.y > 0.5 && wt < 19.5 && vWP.y < 0.4 && (L == 1 || L == 24)) { float pud = cn2(vWP.xz*0.31 + 5.0); float pk2 = smoothstep(0.72, 0.78, pud); base *= mix(1.0, 0.7, pk2); gRough = mix(gRough, 0.1, pk2); }
// roofs: tar patches, old repairs and soot, darker than they'd be new; lawns: worn, sun-bleached and lush patches
if (N.y > 0.5 && vWP.y > 2.5 && wt < 19.5 && L != 19) { float rf = cn2(vWP.xz*0.07 + sd*13.0); base *= mix(0.42, 0.78, rf)*(0.8 + 0.2*cn2(vWP.xz*0.8 + 3.0)); gRough = min(1.0, gRough + 0.1); }
if (N.y > 0.5 && (L == 1 || L == 5)) base *= 0.84 + 0.12*cn2(vWP.xz*0.13 + 7.0);
if (L == 19 && vCol.a > 0.99) { float g1 = cn2(vWP.xz*0.045 + 2.0), g2 = cn2(vWP.xz*0.21); base *= mix(vec3(0.6, 0.66, 0.5), vec3(0.92, 0.84, 0.62), g1)*(0.72 + 0.28*g2); }
// the leaves of the trees: clumps of light and dark, and the sun shining through them from behind
if (L == 19 && vWP.y > 1.6) { float lf = cn2(vWP.xz*3.1 + vWP.y*2.7)*0.6 + cn2(vWP.xz*9.0 + vWP.y*7.0)*0.4; base *= (0.55 + lf*0.5)*vec3(0.78, 0.86, 0.66); gBmp *= 2.2; cEm += base*uSunC*0.05*pow(max(dot(V, uSunD), 0.0), 3.0); }
// ---- the street lamps' pools of light (and their glow up the nearest walls) ----
if (uNight > 0.01 && vWP.y < 10.0 && vWP.y > -0.5) {
  vec2 m = mod(vWP.xz, 80.0); float pool = 0.0;
  for (int a = 0; a < 2; a++) {
    float across = a == 0 ? m.x : m.y, along = a == 0 ? m.y : m.x;
    float dl = abs(across - 4.54) < abs(across - 75.46) ? across - 4.54 : across - 75.46;
    float t1 = along - 9.0; for (int c = 1; c < 5; c++) { float q = along - (c == 1 ? 33.0 : c == 2 ? 57.0 : c == 3 ? 89.0 : -15.0); if (abs(q) < abs(t1)) t1 = q; }
    float hh = 6.05 - vWP.y, d2 = dl*dl + t1*t1 + hh*hh;
    vec3 toL = (a == 0 ? vec3(-dl, hh, -t1) : vec3(-t1, hh, -dl))/sqrt(d2);
    pool += 48.0*max(dot(N, toL), 0.0)*smoothstep(0.15, 0.75, toL.y)/(d2 + 3.0)*smoothstep(24.0, 7.0, sqrt(d2));   // (shielded: it only throws light down)
  }
  cEm += base*vec3(1.0, 0.71, 0.42)*pool*uNight*1.15;
  float spl = pool*uNight*(1.0 - gRough)*(1.0 - gRough); cEm += vec3(1.0, 0.75, 0.5)*spl*0.35*step(0.5, N.y);
}
// ---- the heat glow round a hero's power (scorch marks, a burning building) ----
if (uHeat.w > 0.0) { float hd = length(vWP - uHeat.xyz); cEm += vec3(1.0, 0.45, 0.12)*uHeat.w*exp(-hd*hd*0.02); }
if (!(wt > 0.5 && wt < 19.5 && abs(N.y) < 0.5) || gRough > 0.1) { float fe = 0.04 + 0.96*pow(1.0 - clamp(abs(dot(V, N)), 0.0, 1.0), 5.0); float gl = (1.0 - gRough)*(1.0 - gRough);
  cEm += skyRef(reflect(V, N))*fe*gl*mix(0.25, 1.0, gAO)*(1.0 - uNight*0.75)*0.6; }
diffuseColor.rgb = base;
`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += cEm;')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); vec2 dH = vec2(dFdx(gH), dFdy(gH))*gBmp; vec3 R1 = cross(dpy, normal), R2 = cross(normal, dpx); float det = dot(dpx, R1)*faceDirection;
  if (gBmp > 0.0) normal = normalize(abs(det)*normal - sign(det)*(dH.x*R1 + dH.y*R2)); }`)
    .replace('#include <lights_lambert_pars_fragment>', CITY_LIGHT)
    .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= gAO;');
  };
  m.customProgramCacheKey = () => 'city' + (opts.far ? 'F' : '') + (opts.glass ? 'G' : '');
  CITY_MATS.add(m);
  return m;
}
const MAT_NEAR = cityMat(), MAT_FAR = cityMat({ far: true }), MAT_GLASS = cityMat({ glass: true });

// typed arrays from the generator -> geometry
function geoFrom(g, far) {
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.BufferAttribute(g.p, 3));
  G.setAttribute('normal', new THREE.BufferAttribute(g.q, 3, true));
  G.setAttribute('aCol', new THREE.BufferAttribute(g.c, 4, true));
  G.setAttribute('aM', new THREE.BufferAttribute(g.m, 4, false));
  G.setAttribute('uv', new THREE.BufferAttribute(g.u, 2));
  if (far) G.setAttribute('aK', new THREE.BufferAttribute(g.k, 1, false));
  G.computeBoundingSphere(); G.computeBoundingBox();
  return G;
}

// ---------- what you bump into ----------
// Every solid thing is a box [x0 y0 z0 x1 y1 z1]. They're filed in 8 m squares (each in every square it comes within 1.5 m of).
const GRID = new Map(), NO_BOXES = [];
const gkey = (i, j) => i*8192 + j;
function addBox(b) { b.cells = []; for (let i = Math.floor((b[0] - 1.5)/8); i <= Math.floor((b[3] + 1.5)/8); i++) for (let j = Math.floor((b[2] - 1.5)/8); j <= Math.floor((b[5] + 1.5)/8); j++) { const k = gkey(i, j); let c = GRID.get(k); if (!c) GRID.set(k, c = []); c.push(b); b.cells.push(k); } return b; }
function removeBox(b) { for (const k of b.cells || []) { const c = GRID.get(k); if (!c) continue; const i = c.indexOf(b); if (i >= 0) { c[i] = c[c.length - 1]; c.pop(); } } b.cells = null; }
function addBoxes(F, tag) { const out = []; for (let i = 0; i < F.length; i += 6) { const b = [F[i], F[i + 1], F[i + 2], F[i + 3], F[i + 4], F[i + 5]]; b.tag = tag; out.push(addBox(b)); } return out; }
const boxesNear = (x, z) => GRID.get(gkey(Math.floor(x/8), Math.floor(z/8))) || NO_BOXES;
// the ground under everything, which isn't a box: the roads at 0, the sea (you float), nothing over the subway stairs
const WATER_Y = -0.9;
function groundAt(x, z) { if (CITY.inHole(x, z)) return -99; const g = CITY.ground(x, z); return g < -5 ? WATER_Y - 0.25 : 0; }

// ---------- building the city ----------
const cityRoot = new THREE.Group(); scene.add(cityRoot);
const FAR = [];
const sea = (() => {
  const g = new THREE.PlaneGeometry(9000, 9000, 1, 1).rotateX(-Math.PI/2); g.translate(0, WATER_Y, 4500 + CITY.SEA_Z + 3);
  const m = new THREE.MeshLambertMaterial({ color: 0x0c2630, transparent: true, opacity: 0.96 });
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, CITY_U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP2 = (modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP2; uniform float uNight, uTime; uniform vec3 uHor, uZen;\nuniform vec3 uSunD, uSunC;\nvec2 wg(vec2 p, vec2 d, float k, float t){ float ph = dot(p, d)*k + t; return d*cos(ph)*k; }').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec2 p = vWP2.xz; float t = uTime, dist = length(vWP2 - cameraPosition), fd = exp(-dist*0.004), fd2 = exp(-dist*0.02);
      vec2 g = wg(p, vec2(0.96, 0.28), 0.21, t*0.9)*0.5 + wg(p, vec2(-0.6, 0.8), 0.33, t*1.15)*0.35 + wg(p, vec2(0.2, -0.98), 0.47, t*1.4)*0.25
             + (wg(p, vec2(0.83, -0.56), 1.13, t*2.1)*0.12 + wg(p, vec2(-0.93, -0.37), 1.71, t*2.6)*0.08)*fd + (wg(p, vec2(0.45, 0.89), 3.9, t*4.0)*0.03 + wg(p, vec2(-0.7, 0.71), 5.3, t*4.6)*0.02)*fd2;
      vec3 n = normalize(vec3(-g.x*0.35*fd, 1.0, -g.y*0.35*fd));
      vec3 V = normalize(vWP2 - cameraPosition), r = reflect(V, n); float fr = 0.02 + 0.98*pow(1.0 - max(dot(-V, n), 0.0), 5.0);
      vec3 sk = mix(uHor, uZen, pow(max(r.y, 0.0), 0.6));
      vec3 deep = vec3(0.012, 0.05, 0.065)*(1.0 - uNight*0.8);
      totalEmissiveRadiance += deep*(1.0 - fr) + sk*fr*0.85 + uSunC*pow(max(dot(r, uSunD), 0.0), 380.0)*1.6;`); };
  const s = new THREE.Mesh(g, m); s.renderOrder = 1; scene.add(s); return s;
})();
// ----- the street lamps at night: a soft glow round every lamp head in the city (one draw for all of them; far off they're the
// strings of lights along the avenues) -----
const LAMP_GLOW = (() => {
  const P = [], BH = CITY.BH, e = BH - 1.1;
  for (const b of CITY.blocks) for (const [ax, s] of [[0, -1], [0, 1], [1, -1], [1, 1]]) for (let t = -BH + 4; t <= BH - 4; t += 2) {
    const x = ax ? b.cx + s*e : b.cx + t, z = ax ? b.cz + t : b.cz + s*e;
    if (CITY.holes.some(h => x > h.x0 - 1 && x < h.x1 + 1 && z > h.z0 - 1 && z < h.z1 + 1)) continue;
    if (b.d === 'park' && (t + 100) % 12 !== 4) continue;
    if (((t + BH) % 24 + 24) % 24 !== 4) continue;
    P.push(x + (ax ? s*0.6 : 0)*2.6, 6.0, z + (ax ? 0 : s*0.6)*2.6);
  }
  const n = P.length/3, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(P), 3)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ uniforms: { uNight: CITY_U.uNight }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `attribute vec3 aP; varying vec2 vQ; varying float vK; uniform float uNight;
      void main(){ vec4 c = viewMatrix*vec4(aP, 1.0); float d = -c.z; vQ = position.xy; vK = uNight*clamp(1.4 - d*0.0016, 0.25, 1.0);
        float sz = 0.75 + d*0.004; c.xy += position.xy*sz; gl_Position = projectionMatrix*c; if (uNight < 0.02) gl_Position = vec4(0.0, 0.0, -2.0, 1.0); }`,
    fragmentShader: `varying vec2 vQ; varying float vK; void main(){ float r = dot(vQ, vQ); float a = exp(-r*5.0)*0.9 + exp(-r*28.0)*1.4; gl_FragColor = vec4(vec3(1.0, 0.74, 0.45)*a*vK, 1.0); }` });
  const M = new THREE.Mesh(g, m); M.frustumCulled = false; M.renderOrder = 3; scene.add(M); return M;
})();
let cityBuilt = false;
async function buildCity() {
  setStatus('Building the skyline…');
  for (let i = 0; i < 16; i++) { const g = CITY.farMesh(i); if (!g.n) continue; const m = new THREE.Mesh(geoFrom(g, true), MAT_FAR); m.castShadow = m.receiveShadow = true; cityRoot.add(m); FAR.push(m); setBar(0.1 + i/16*0.35); await new Promise(r => setTimeout(r, 0)); }
  { const m = new THREE.Mesh(geoFrom(CITY.roads()), MAT_NEAR); m.receiveShadow = true; cityRoot.add(m); }
  { const S = CITY.subway(); const m = new THREE.Mesh(geoFrom(S.g), MAT_NEAR); m.receiveShadow = true; cityRoot.add(m); addBoxes(S.boxes, 'sub'); }
  { const O = CITY.outskirts(); const m = new THREE.Mesh(geoFrom(O.g), MAT_NEAR); m.castShadow = m.receiveShadow = true; cityRoot.add(m); addBoxes(O.boxes, 'out'); }
  addBoxes(CITY.coarseBoxes(), 'coarse');
  setBar(0.5); cityBuilt = true;
}

// ---------- close up: the blocks round you, built in the background as you move ----------
const CH = { live: new Map(), want: [], busy: 0, worker: null, R: 175, RI: 70, n: 0 };
try {
  const src = 'const lerp=(a,b,t)=>a+(b-a)*t, clamp=(v,a,b)=>v<a?a:v>b?b:v;\n' + CITYGEN.toString() + '\nCITYGEN(self);';
  CH.worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
  CH.worker.onmessage = e => { CH.busy--; chunkArrived(e.data); };
  CH.worker.onerror = e => { console.warn('city worker failed, building on the main thread', e); CH.worker = null; CH.busy = 0; };
} catch (e) { console.warn('no worker', e); }
function chunkArrived(c) {
  if (CH.live.has(c.id) || !CH.wanted?.has(c.id)) return;
  const o = { id: c.id, meshes: [], boxes: addBoxes(c.boxes, 'b' + c.id), spots: c.spots, signs: null, int: null };
  const add = (g, mat, shadow) => { if (!g.n) return null; const m = new THREE.Mesh(geoFrom(g), mat); m.receiveShadow = true; m.castShadow = !!shadow; cityRoot.add(m); o.meshes.push(m); return m; };
  add(c.g, MAT_NEAR, true); add(c.gl, MAT_GLASS); o.int = add(c.gi, MAT_NEAR);
  if (c.signs.length) { o.signs = signMesh(c.signs); cityRoot.add(o.signs); o.meshes.push(o.signs); }
  CH.live.set(c.id, o); MASK.image.data[c.id*4] = 255; MASK.needsUpdate = true; forceShadow = true;
  onChunk?.(o, true);
}
function chunkDrop(id) {
  const o = CH.live.get(id); if (!o) return;
  for (const m of o.meshes) { cityRoot.remove(m); m.geometry.dispose(); if (m.userData.tex) { m.userData.tex.dispose(); m.material.dispose(); } }
  for (const b of o.boxes) removeBox(b);
  CH.live.delete(id); MASK.image.data[id*4] = 0; MASK.needsUpdate = true;
  onChunk?.(o, false);
}
let onChunk = null;
function chunkTick(at) {
  // which blocks should be close-up: everything within CH.R of you, nearest first
  const want = [], R2 = CH.R*CH.R;
  for (const b of CITY.blocks) { const dx = Math.max(0, Math.abs(at.x - b.cx) - 35), dz = Math.max(0, Math.abs(at.z - b.cz) - 35), d2 = dx*dx + dz*dz; if (d2 < R2) want.push([d2, b.id]); }
  want.sort((a, b) => a[0] - b[0]); CH.wanted = new Set(want.map(w => w[1]));
  for (const id of [...CH.live.keys()]) { const b = CITY.blocks[id], dx = Math.max(0, Math.abs(at.x - b.cx) - 35), dz = Math.max(0, Math.abs(at.z - b.cz) - 35); if (dx*dx + dz*dz > (CH.R + 40)**2) chunkDrop(id); }
  for (const [, id] of want) {
    if (CH.live.has(id) || CH.pending?.has(id)) continue;
    if (CH.busy >= 2) break;
    (CH.pending ||= new Set()).add(id); CH.busy++;
    if (CH.worker) { CH.worker.postMessage(id); const done = CH.worker.onmessage; }
    else { const c = CITY.nearChunk(id); CH.busy--; chunkArrived(c); }
  }
  if (CH.pending) for (const id of CH.pending) if (CH.live.has(id) || !CH.wanted.has(id)) CH.pending.delete(id);
  // the insides of buildings only when you're near enough to see in
  for (const o of CH.live.values()) if (o.int) { const b = CITY.blocks[o.id], dx = Math.max(0, Math.abs(at.x - b.cx) - 35), dz = Math.max(0, Math.abs(at.z - b.cz) - 35); o.int.visible = dx*dx + dz*dz < CH.RI*CH.RI; }
}
if (CH.worker) CH.worker.onmessage = e => { CH.busy--; CH.pending?.delete(e.data.id); chunkArrived(e.data); };

// ---------- shop signs: every sign in a block shares one picture ----------
const SIGN_FONTS = ['900 {s}px Nunito, sans-serif', '{s}px Bangers, Impact, sans-serif', 'italic 900 {s}px Georgia, serif', '800 {s}px "Trebuchet MS", sans-serif'];
const signMat0 = new THREE.MeshLambertMaterial({ color: 0xffffff });
function signMesh(list) {
  const W = 1024, rows = Math.ceil(list.length/2), RH = Math.min(128, Math.floor(1024/Math.max(1, rows))), c = document.createElement('canvas'); c.width = W; c.height = Math.max(64, rows*RH);
  const x = c.getContext('2d'), P = [], U = [], E = [];
  list.forEach((s, i) => {
    const cx = (i % 2)*512, cy = Math.floor(i/2)*RH, cw = 512, chh = RH;
    x.fillStyle = s.bg; x.fillRect(cx, cy, cw, chh); x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 4; x.strokeRect(cx + 4, cy + 4, cw - 8, chh - 8);
    const f = SIGN_FONTS[(s.t.length + i) % SIGN_FONTS.length]; let sz = chh*0.62; x.font = f.replace('{s}', sz); while (x.measureText(s.t).width > cw*0.9 && sz > 10) x.font = f.replace('{s}', --sz);
    x.fillStyle = s.fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = s.fg; x.shadowBlur = s.lit ? 10 : 0; x.fillText(s.t, cx + cw/2, cy + chh/2 + 2); x.shadowBlur = 0;
    // the sign's quad, facing out of its building
    const hw = s.w/2, hh = s.h/2, cs = Math.cos(s.ry), sn = Math.sin(s.ry), at = (a, y) => [s.at[0] + a*cs, s.y + y, s.at[1] + a*sn];
    // (made facing -z: across is +x... turned with the building)
    const q = [at(hw, -hh), at(-hw, -hh), at(-hw, hh), at(hw, hh)];
    const u0 = cx/W, u1 = (cx + cw)/W, v0 = 1 - (cy + chh)/c.height, v1 = 1 - cy/c.height;
    const uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (const k of [0, 1, 2, 0, 2, 3]) { P.push(...q[k]); U.push(...uv[k]); E.push(s.lit ? 1 : 0.25); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 1)); g.computeVertexNormals();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = signMat0.clone(); m.map = t; m.side = THREE.DoubleSide;
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, CITY_U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aE; varying float vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE = aE;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vE; uniform float uNight;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb*vE*(0.25 + uNight*1.4);'); };
  m.customProgramCacheKey = () => 'sign';
  const mesh = new THREE.Mesh(g, m); mesh.userData.tex = t; return mesh;
}
function cityTick(dt) {
  CITY_U.uNight.value = SKY.night; CITY_U.uTime.value = performance.now()/1000;
  CITY_U.uSunD.value.copy(sunLight.position).sub(sunLight.target.position).normalize(); CITY_U.uSunC.value.copy(sunLight.color).multiplyScalar(sunLight.intensity);
  const day = 1 - SKY.night; CITY_U.uHor.value.copy(SKY.fog); CITY_U.uZen.value.setRGB(lerp(0.02, 0.22, day), lerp(0.03, 0.42, day), lerp(0.07, 0.82, day));
}
