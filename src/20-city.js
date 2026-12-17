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
const CITY_U = { uTex: { value: TEX_ARR }, uAvg: { value: TEX_AVG }, uSc: { value: TEX_SC }, uNight: { value: 0 }, uHor: { value: new THREE.Color() }, uZen: { value: new THREE.Color() }, uMask: { value: null }, uTime: { value: 0 }, uHeat: { value: new THREE.Vector4(0, -100, 0, 0) } };
const MASK = new THREE.DataTexture(new Uint8Array(256*4), 256, 1, THREE.RGBAFormat); MASK.needsUpdate = true; CITY_U.uMask.value = MASK;
const CITY_GLSL = `
uniform highp sampler2DArray uTex; uniform vec3 uAvg[${LAYERS.length}]; uniform float uSc[${LAYERS.length}]; uniform float uNight, uTime; uniform vec3 uHor, uZen; uniform vec4 uHeat;
varying vec4 vCol; varying vec4 vM; varying vec2 vUv2; varying vec3 vWP; varying vec3 vWN;
float ch1(vec3 p) { p = fract(p*0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y)*p.z); }
float cn2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f); float a = ch1(vec3(i, 7.0)), b = ch1(vec3(i + vec2(1, 0), 7.0)), c = ch1(vec3(i + vec2(0, 1), 7.0)), d = ch1(vec3(i + vec2(1, 1), 7.0)); return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
// the reflection of the sky in glass
vec3 skyRef(vec3 r) { float y = clamp(r.y, -0.2, 1.0); vec3 s = mix(uHor, uZen, pow(max(y, 0.0), 0.6)); return y < 0.0 ? mix(uHor*0.55, uHor, 1.0 + y*5.0) : s; }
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
vec3 tx = texture(uTex, vec3(tuv/uSc[L], float(L))).rgb/max(uAvg[L], vec3(0.04));
// big slow patches of weathering, so no two walls of the same stuff look the same
float mac = cn2(vWP.xz*0.045 + vWP.y*0.07 + sd*40.0)*0.6 + cn2(vWP.xz*0.21 + vWP.y*0.3)*0.4;
vec3 base = vCol.rgb*clamp(tx, 0.0, 2.5)*(0.84 + 0.32*mac);
base *= mix(0.6, 1.0, vCol.a);                                           // the foot of a wall, in its own shade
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
}
// ---- the street lamps' pools of light (and their glow up the nearest walls) ----
if (uNight > 0.01 && vWP.y < 10.0 && vWP.y > -0.5) {
  vec2 m = mod(vWP.xz, 80.0); float pool = 0.0;
  for (int a = 0; a < 2; a++) {
    float across = a == 0 ? m.x : m.y, along = a == 0 ? m.y : m.x;
    float dl = min(abs(across - 4.54), abs(across - 75.46));
    float t1 = min(min(abs(along - 9.0), abs(along - 33.0)), min(abs(along - 57.0), abs(along - 89.0))); t1 = min(t1, abs(along + 15.0));
    float d2 = dl*dl + t1*t1, hy = max(vWP.y, 0.0);
    pool += exp(-d2*0.06)*(1.0 + 0.0*hy)*exp(-hy*0.25);
  }
  cEm += base*vec3(1.0, 0.78, 0.48)*pool*uNight*1.6;
}
// ---- the heat glow round a hero's power (scorch marks, a burning building) ----
if (uHeat.w > 0.0) { float hd = length(vWP - uHeat.xyz); cEm += vec3(1.0, 0.45, 0.12)*uHeat.w*exp(-hd*hd*0.02); }
diffuseColor.rgb = base;
`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += cEm;');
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
  const m = new THREE.MeshLambertMaterial({ color: 0x1e4a5a, transparent: true, opacity: 0.94 });
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, CITY_U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP2 = (modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP2; uniform float uNight, uTime; uniform vec3 uHor, uZen;\nfloat wv(vec2 p){ return sin(p.x)*sin(p.y*1.3 + p.x*0.4); }').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec2 p = vWP2.xz; float t = uTime; vec3 n = normalize(vec3(wv(p*0.35 + t*0.6)*0.12 + wv(p*1.3 - t)*0.05 + wv(p*3.7 + t*1.7)*0.02, 1.0, wv(p.yx*0.31 - t*0.5)*0.12 + wv(p.yx*1.7 + t*1.2)*0.05));
      vec3 V = normalize(vWP2 - cameraPosition), r = reflect(V, n); float fr = 0.02 + 0.98*pow(1.0 - max(dot(-V, n), 0.0), 5.0);
      vec3 sk = mix(uHor, uZen, pow(max(r.y, 0.0), 0.6));
      totalEmissiveRadiance += sk*fr*0.9 + vec3(1.0, 0.8, 0.5)*pow(max(dot(r, normalize(vec3(0.3, 0.5, -0.8))), 0.0), 200.0)*(1.0 - uNight)*2.0;`); };
  const s = new THREE.Mesh(g, m); s.renderOrder = 1; scene.add(s); return s;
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
  const day = 1 - SKY.night; CITY_U.uHor.value.copy(SKY.fog); CITY_U.uZen.value.setRGB(lerp(0.02, 0.22, day), lerp(0.03, 0.42, day), lerp(0.07, 0.82, day));
}
