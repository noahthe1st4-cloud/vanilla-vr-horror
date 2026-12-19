// =====================================================================================================================
// ---------- CAPE CALLOWAY: the whole city, worked out from one seed, the same on every headset ----------
// This one function is used twice: in the game, for the layout (where everything is, what you bump into from afar, and
// the plain far-away view), and in a background worker, which builds the close-up detail of one block at a time so the
// city can stream in round you without stalling a frame. So it can't touch three.js or the page: numbers in, numbers out.
// =====================================================================================================================
function CITYGEN(WORKER) {
  const P = 80, RD = 5, BH = 35, LOT = 32, SEA_Z = 475;      // grid pitch, half a road, half a block with its pavements, half the buildable part
  const BI0 = -7, BI1 = 6, BJ0 = -7, BJ1 = 5;
  // CALLOWAY HOUSE: three floors (the top of each floor), and the open window on the first floor up (a across the front, y up)
  const HOUSE_H = 10.8, HOUSE_F = [0.15, 3.75, 7.35], houseWin = W => [W*0.82 - 0.75, W*0.82 + 0.75, 4.35, 6.25];
  const hash = (a, b = 0, c = 0) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1440662683)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0)/4294967296; };
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0)/4294967296; };
  // texture layers (see the city material for how big each one is)
  const L = { asph: 0, pave: 1, brick: 2, ashlar: 3, stucco: 4, conc: 5, block: 6, painted: 7, roof: 8, tile: 9, parquet: 10, carpet: 11, lino: 12, ctile: 13, panel: 14, corr: 15, damask: 16, stripe: 17, epoxy: 18, grass: 19, wood: 20, metal: 21, dirt: 22, plain: 23, cobble: 24, marble: 25 };

  // ------------------------------------------------ building blocks for geometry ------------------------------------------------
  // every vertex: position, normal, colour (rgb tint, a = how much sky reaches it), m (texture layer, window style, a random number,
  // glow: 1-127 only at night, 128-255 always), uv (metres along the wall from its corner, and up from the building's foot)
  const GB = () => ({ p: [], n: [], c: [], m: [], u: [] });
  const rgb = h => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
  function vtx(G, x, y, z, nx, ny, nz, c, a, m, u, v) { G.p.push(x, y, z); G.n.push(nx, ny, nz); G.c.push(c[0], c[1], c[2], a); G.m.push(m[0], m[1], m[2], m[3]); G.u.push(u, v); }
  // a flat four-cornered face (corners in order round it), facing n
  function quad(G, A, B, C, D, n, c, m, uv, ao = [255, 255, 255, 255]) {
    const V = [A, B, C, D]; for (const i of [0, 1, 2, 0, 2, 3]) vtx(G, V[i][0], V[i][1], V[i][2], n[0], n[1], n[2], c, ao[i], m, uv[i][0], uv[i][1]);
  }
  // an upright box. o: { c: colour, l: layer, w: window style, s: random 0-255, e: glow, top/bot: {c, l}, skip: faces left out
  // (1 -x, 2 +x, 4 bottom, 8 top, 16 -z, 32 +z), v0: where the wall's uv starts, g: how dark its foot is }
  function box(G, x0, y0, z0, x1, y1, z1, o = {}) {
    const c = rgb(o.c ?? 0xcccccc), l = o.l ?? L.plain, s = o.s ?? 0, e = o.e ?? 0, w = o.w ?? 0, sk = o.skip ?? 0, v0 = o.v0 ?? y0, g = o.g ?? 1;
    const lo = Math.round(255*Math.max(0.35, Math.min(1, 1 - g*0.45*Math.max(0, 1 - (y0 - (o.gy ?? y0))/3)))), hi = 255;
    const wall = (ax, sgn, bit) => {
      if (sk & bit) return;
      let A, B, C, D, n;
      if (ax === 0) { const x = sgn > 0 ? x1 : x0; n = [sgn, 0, 0]; if (sgn > 0) { A = [x, y0, z1]; B = [x, y0, z0]; C = [x, y1, z0]; D = [x, y1, z1]; } else { A = [x, y0, z0]; B = [x, y0, z1]; C = [x, y1, z1]; D = [x, y1, z0]; } }
      else { const z = sgn > 0 ? z1 : z0; n = [0, 0, sgn]; if (sgn > 0) { A = [x0, y0, z]; B = [x1, y0, z]; C = [x1, y1, z]; D = [x0, y1, z]; } else { A = [x1, y0, z]; B = [x0, y0, z]; C = [x0, y1, z]; D = [x1, y1, z]; } }
      const len = ax === 0 ? z1 - z0 : x1 - x0, a = y0 - v0, b = y1 - v0;
      quad(G, A, B, C, D, n, c, [l, w, s, e], [[0, a], [len, a], [len, b], [0, b]], [lo, lo, hi, hi]);
    };
    wall(0, -1, 1); wall(0, 1, 2); wall(2, -1, 16); wall(2, 1, 32);
    if (!(sk & 8)) { const t = o.top || o, tc = rgb(t.c ?? o.c ?? 0xcccccc); quad(G, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], tc, [t.l ?? l, 0, s, t.e ?? e], [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]); }
    if (!(sk & 4)) { const t = o.bot || o, tc = rgb(t.c ?? o.c ?? 0xcccccc); quad(G, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], tc, [t.l ?? l, 0, s, t.e ?? e], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], [200, 200, 200, 200]); }
  }
  // round things: made once at unit size, then placed, stretched and turned
  const SHAPE = (() => {
    const S = {}, tri = (A, a, b, c) => { A.push(a, b, c); };
    { const T = [], N = 10; for (let i = 0; i < N; i++) { const a0 = i/N*Math.PI*2, a1 = (i + 1)/N*Math.PI*2, p = a => [Math.cos(a), Math.sin(a)];   // cylinder r 1, y 0..1
        const [c0, s0] = p(a0), [c1, s1] = p(a1); tri(T, [c0, 0, s0, c0, 0, s0], [c1, 1, s1, c1, 0, s1], [c1, 0, s1, c1, 0, s1]); tri(T, [c0, 0, s0, c0, 0, s0], [c0, 1, s0, c0, 0, s0], [c1, 1, s1, c1, 0, s1]); tri(T, [0, 1, 0, 0, 1, 0], [c1, 1, s1, 0, 1, 0], [c0, 1, s0, 0, 1, 0]); }
      S.cyl = T; }
    { const T = [], N = 10; for (let i = 0; i < N; i++) { const a0 = i/N*Math.PI*2, a1 = (i + 1)/N*Math.PI*2, k = Math.SQRT1_2;   // cone r 1 at y 0, point at y 1
        tri(T, [Math.cos(a0), 0, Math.sin(a0), Math.cos(a0)*k, k, Math.sin(a0)*k], [0, 1, 0, Math.cos((a0 + a1)/2)*k, k, Math.sin((a0 + a1)/2)*k], [Math.cos(a1), 0, Math.sin(a1), Math.cos(a1)*k, k, Math.sin(a1)*k]); }
      S.cone = T; }
    { const t = (1 + Math.sqrt(5))/2; let V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(v => { const l = Math.hypot(...v); return v.map(q => q/l); });
      let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
      const F2 = [], mid = (a, b) => { const v = [0, 1, 2].map(i => (V[a][i] + V[b][i])/2), l = Math.hypot(...v); V.push(v.map(q => q/l)); return V.length - 1; };
      for (const [a, b, c] of F) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); F2.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
      const T = []; for (const f of F2) tri(T, ...f.map(i => [...V[i], ...V[i]])); S.ball = T; }
    return S;
  })();
  // a tree: trunk, a few limbs, and a crown of overlapping lumps in slightly different greens (the lower ones darker)
  function tree(G, x, y, z, s, seed, pal = [0x4a7a34, 0x5a8a3a, 0x3e6a30, 0x6a8a3c, 0x557a2e]) {
    const r = rng(seed*7 + 3), th = 2.2 + s*0.5;
    prim(G, 'cyl', x, y, z, 0.12 + s*0.03, th, 0.12 + s*0.03, 0, 0x4a3a2c, L.wood);
    for (let i = 0; i < 3; i++) { const a = r()*6.28; rbox(G, x + Math.cos(a)*0.4, y + th*0.7, z + Math.sin(a)*0.4, 0.12, s*0.5, 0.12, a, 0x4a3a2c, L.wood); }
    const n = 5 + Math.floor(r()*3), base = pal[Math.floor(r()*pal.length)];
    for (let i = 0; i < n; i++) { const a = i/n*6.28 + r(), d = i ? s*0.55 : 0, hy = th + s*0.55 + (i ? (r() - 0.3)*s*0.6 : s*0.25), k = s*(i ? 0.55 + r()*0.25 : 0.75);
      const kx = k*(0.78 + r()*0.44), ky = k*(0.62 + r()*0.4), kz = k*(0.78 + r()*0.44);   // (lumpy, never a perfect ball)
      prim(G, 'ball', x + Math.cos(a)*d*(0.85 + r()*0.4), y + hy, z + Math.sin(a)*d*(0.85 + r()*0.4), kx, ky, kz, r()*6, shade(base, 0.82 + (hy - th)/s*0.25 + r()*0.12), L.grass, 0, 0, hy > th + s*0.5 ? 235 : 170); }
  }
  function prim(G, sh, x, y, z, sx, sy, sz, ry, col, l = L.plain, e = 0, s = 0, ao = 255) {
    const T = SHAPE[sh], c = rgb(col), cs = Math.cos(ry), sn = Math.sin(ry);
    for (const v of T) { const px = v[0]*sx, pz = v[2]*sz, nx = v[3]/sx, nz = v[5]/sz, ny = v[4]/sy, nl = Math.hypot(nx, ny, nz) || 1;
      vtx(G, x + px*cs - pz*sn, y + v[1]*sy, z + px*sn + pz*cs, (nx*cs - nz*sn)/nl, ny/nl, (nx*sn + nz*cs)/nl, c, ao, [l, 0, s, e], x + px, y + v[1]*sy); }
  }
  // a box turned about y (for things that don't sit square to the streets)
  function rbox(G, x, y, z, sx, sy, sz, ry, col, l = L.plain, e = 0) {
    const c = rgb(col), cs = Math.cos(ry), sn = Math.sin(ry), P2 = (a, b, h) => [x + a*cs - b*sn, y + h, z + a*sn + b*cs], hx = sx/2, hz = sz/2;
    const F = [[[-hx, -hz], [hx, -hz], [0, -1]], [[hx, -hz], [hx, hz], [1, 0]], [[hx, hz], [-hx, hz], [0, 1]], [[-hx, hz], [-hx, -hz], [-1, 0]]];
    for (const [a, b, n] of F) { const nx = n[0]*cs - n[1]*sn, nz = n[0]*sn + n[1]*cs; quad(G, P2(a[0], a[1], 0), P2(b[0], b[1], 0), P2(b[0], b[1], sy), P2(a[0], a[1], sy), [nx, 0, nz], c, [l, 0, 0, e], [[0, 0], [1, 0], [1, sy], [0, sy]], [200, 200, 255, 255]); }
    quad(G, P2(-hx, hz, sy), P2(hx, hz, sy), P2(hx, -hz, sy), P2(-hx, -hz, sy), [0, 1, 0], c, [l, 0, 0, e], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }

  // ------------------------------------------------ the plan ------------------------------------------------
  const blocks = [], byKey = new Map(), buildings = [], shops = [], homes = [], landmarks = [], stations = [], holes = [], names = [], nameIx = new Map();
  const nameOf = t => { if (!nameIx.has(t)) { nameIx.set(t, names.length); names.push(t); } return nameIx.get(t); };
  const ON = (bi, bj) => byKey.get(bi*100 + bj);
  function district(bi, bj) {
    if (bj === 5) return 'dock';
    if (bi >= -4 && bi <= -3 && bj >= -3 && bj <= -2) return 'park';
    if (bi >= -2 && bi <= 1 && bj >= -4 && bj <= 0) return 'down';
    if (bj === 4 && bi >= 2) return 'ware';
    if (bi >= 4 && bj <= 3) return 'ind';
    if (bi <= -3) return 'old';
    if (bj <= -6) return 'north';
    return 'mid';
  }
  const SPECIAL = { '0,-2': 'spire', '-1,1': 'hall', '2,-1': 'police', '-2,2': 'fire', '1,1': 'bank', '-2,-3': 'museum', '2,2': 'cinema', '-6,-2': 'clock', '6,2': 'power', '5,-5': 'stadium', '-5,0': 'homes', '-5,1': 'homes', '0,-6': 'hospital', '-6,3': 'market', '3,-4': 'hotel', '-3,-6': 'school', '1,3': 'garage' };
  for (let bi = BI0; bi <= BI1; bi++) for (let bj = BJ0; bj <= BJ1; bj++) { const b = { bi, bj, id: blocks.length, cx: (bi + 0.5)*P, cz: (bj + 0.5)*P, d: district(bi, bj), sp: SPECIAL[bi + ',' + bj] || null, bs: [] }; blocks.push(b); byKey.set(bi*100 + bj, b); }

  // what a building looks like from outside. w: the window style (see the city material); c: colours to pick from
  const STY = {
    brick: { l: L.brick, w: 1, c: [0xc27a5a, 0xa85a44, 0xb98a6a, 0x9a5040, 0xd09070], top: 0x8a7a6a },
    brownstone: { l: L.ashlar, w: 2, c: [0x9a6a54, 0x8a5c48, 0xa87a60, 0x7a5444], top: 0x6a5a4e },
    ashlar: { l: L.ashlar, w: 1, c: [0xe8dcc2, 0xd8ccb0, 0xf0e6d0, 0xc8bca4], top: 0x9a948a },
    stucco: { l: L.stucco, w: 7, c: [0xf0d8a8, 0xe8c0a0, 0xd8e0c8, 0xf0e8d8, 0xc8d8e0, 0xe8b898], top: 0xa09888 },
    office: { l: L.conc, w: 3, c: [0xd8d4cc, 0xc8ccd0, 0xb8b4aa, 0xe0dcd4], top: 0x8a8a88 },
    glass: { l: L.metal, w: 4, c: [0x9ab4cc, 0x8aa0b0, 0xa8c0c8, 0x7a98b8, 0xb0c4d0], top: 0x6a7078 },
    deco: { l: L.ashlar, w: 5, c: [0xe8d8b8, 0xd8c8a0, 0xc8b898], top: 0x8a7a68 },
    painted: { l: L.painted, w: 7, c: [0xe0e4e8, 0xd8c8b8, 0xc8d4c0, 0xe8d0d0], top: 0x8a8a8a },
    block: { l: L.block, w: 7, c: [0xd8d0c4, 0xc8c0b4, 0xb8bcc0], top: 0x7a7a78 },
    ware: { l: L.corr, w: 9, c: [0x8a9aa8, 0xa86a4a, 0x6a8a7a, 0xb8b0a0, 0x9a7a5a], top: 0x6a6a6a },
    factory: { l: L.brick, w: 6, c: [0x9a5a44, 0x8a6a5a, 0xa8907a], top: 0x5a5a58 },
  };
  const pick = (r, a) => a[Math.floor(r()*a.length) % a.length];
  const SHOP_T = ['diner', 'coffee', 'pizza', 'bodega', 'comics', 'books', 'records', 'electronics', 'pharmacy', 'florist', 'barber', 'laundry', 'gym', 'arcade', 'hardware', 'jewelry', 'bakery', 'tailor', 'toys', 'pawn', 'noodles', 'bank'];
  const SHOP_NAME = {
    diner: ['STARLITE DINER', 'BLUE PLATE', 'MOONGLOW DINER', 'THE ROCKET DINER', 'SUNNY SIDE'], coffee: ['DRIFTWOOD COFFEE', 'GRIND HOUSE', 'COPPER KETTLE', 'BEAN THERE'], pizza: ['TONY BIANCO PIZZA', 'SLICE OF HEAVEN', 'NINO\'S', 'CRUSTWORTHY'], bodega: ['CORNER MART', 'QUICK STOP', 'FRESH 24', 'LUCKY GROCERY'],
    comics: ['PANEL & PAGE', 'MIGHTY COMICS', 'INKWELL COMICS'], books: ['DOG EAR BOOKS', 'THE PAPER LANTERN', 'MARGINALIA'], records: ['SPIN CYCLE RECORDS', 'GROOVE VAULT', 'NEEDLE DROP'], electronics: ['VOLTAGE', 'CIRCUIT CITY SURPLUS', 'PIXEL & PLUG'],
    pharmacy: ['WELLNESS RX', 'HARBOR PHARMACY', 'GREEN CROSS'], florist: ['PETAL PUSHERS', 'BLOOM & STEM'], barber: ['SHARP CUTS', 'THE CLIPPER', 'SAL\'S BARBERS'], laundry: ['SUDS CITY', 'SPIN & FOLD'], gym: ['IRON TEMPLE GYM', 'KNOCKOUT BOXING'], arcade: ['NEON ZONE ARCADE', 'PLAYER ONE'],
    hardware: ['NUTS & BOLTS', 'TOOLBOX HARDWARE'], jewelry: ['GOLDLEAF JEWELERS', 'DIAMOND ROW'], bakery: ['RISE & SHINE BAKERY', 'FLOUR POWER'], tailor: ['FINE THREADS', 'STITCH IN TIME'], toys: ['TOY CHEST', 'WIND-UP WONDERS'], pawn: ['SECOND CHANCE PAWN', 'TOP DOLLAR PAWN'], noodles: ['GOLDEN NOODLE', 'HAPPY BOWL'], bank: ['CALLOWAY SAVINGS', 'HARBOR TRUST BANK']
  };
  // each block: who's on it
  function plan(b) {
    const r = rng(b.id*7919 + 13), x0 = b.cx - LOT, x1 = b.cx + LOT, z0 = b.cz - LOT, z1 = b.cz + LOT, add = o => { if (!o.f) { const e = [[o.x0 - x0, [-1, 0]], [x1 - o.x1, [1, 0]], [o.z0 - z0, [0, -1]], [z1 - o.z1, [0, 1]]].sort((a, c) => a[0] - c[0]); o.f = e[0][1]; } o.id = buildings.length; o.blk = b.id; o.seed = Math.floor(r()*255); buildings.push(o); b.bs.push(o); return o; };
    const sp = b.sp;
    if (b.d === 'park' || sp === 'clock' || sp === 'hall' || sp === 'stadium' || sp === 'market') {
      if (sp === 'hall') { add({ x0: b.cx - 22, x1: b.cx + 22, z0: b.cz - 30, z1: b.cz - 2, h: 22, sty: 'ashlar', col: 0xf0e8d8, kind: 'hall', crown: 'dome' }); landmarks.push({ n: 'CITY HALL', x: b.cx, z: b.cz - 16, y: 40 }); }
      if (sp === 'clock') { add({ x0: b.cx - 5, x1: b.cx + 5, z0: b.cz - 5, z1: b.cz + 5, h: 42, sty: 'brick', col: 0xa86048, kind: 'clock', crown: 'clock' }); landmarks.push({ n: 'OLD TOWN CLOCK', x: b.cx, z: b.cz, y: 48 }); }
      if (sp === 'market') { add({ x0: b.cx - 26, x1: b.cx + 26, z0: b.cz - 16, z1: b.cz + 16, h: 11, sty: 'brick', col: 0xb87050, kind: 'market', enter: 1 }); landmarks.push({ n: 'HARBOR MARKET', x: b.cx, z: b.cz, y: 16 }); }
      if (sp === 'stadium') { add({ x0: b.cx - 30, x1: b.cx + 30, z0: b.cz - 30, z1: b.cz + 30, h: 18, sty: 'conc', col: 0xd0ccc4, kind: 'stadium' }); landmarks.push({ n: 'CALLOWAY FIELD', x: b.cx, z: b.cz, y: 26 }); }
      return;
    }
    if (sp === 'homes') {   // CALLOWAY ROW: two blocks, each with a row of five brownstones along its north and south streets (twenty homes, one for
      // each player). Between the rows of each block is their shared garden, open to the side streets
      // (one home for everybody now: CALLOWAY HOUSE, three brownstones wide and three floors tall, in the middle of the first row. The rest
      // of the row are neighbours' houses you can't go into)
      const W = 12.8, D = 16, first = !homes.length;
      for (const side of [0, 2]) for (let k = 0; k < 5; k++) {
        if (first && side === 0 && (k === 2 || k === 3)) continue;
        const o = side === 0 ? { x0: x0 + k*W, x1: x0 + (k + 1)*W, z0: z0, z1: z0 + D, f: [0, -1] } : { x0: x1 - (k + 1)*W, x1: x1 - k*W, z0: z1 - D, z1: z1, f: [0, 1] };
        if (first && side === 0 && k === 1) { const h = add({ ...o, x1: x0 + 4*W, h: 17, sty: 'brownstone', col: STY.brownstone.c[0], kind: 'home', home: 0, house: 1, enter: 1 }); homes.push({ n: 0, b: h }); continue; }
        add({ ...o, h: 13 + Math.floor(r()*3), sty: 'brownstone', col: pick(r, STY.brownstone.c) }); }
      if (!landmarks.some(l => l.n === 'CALLOWAY ROW')) landmarks.push({ n: 'CALLOWAY ROW', x: b.cx, z: b.cz + P/2, y: 20 });
      return;
    }
    if (b.d === 'down' || sp === 'spire' || sp === 'hotel') {
      if (sp === 'spire') { add({ x0: b.cx - 16, x1: b.cx + 16, z0: b.cz - 16, z1: b.cz + 16, h: 236, sty: 'glass', col: 0x9ab8d0, kind: 'spire', tiers: [[1, 0], [0.82, 120], [0.62, 180], [0.42, 214]], crown: 'needle', enter: 1 }); landmarks.push({ n: 'MERIDIAN SPIRE', x: b.cx, z: b.cz, y: 300 }); return; }
      const n = sp === 'hotel' ? 1 : 1 + Math.floor(r()*3);
      const slots = n === 1 ? [[0, 0, 44, 44]] : n === 2 ? [[-15, -2, 30, 54], [17, 4, 26, 40]] : [[-16, -14, 28, 30], [16, -12, 26, 34], [0, 17, 44, 26]];
      for (const [ox, oz, w, d] of slots) {
        const sty = pick(r, ['glass', 'glass', 'office', 'deco', 'ashlar', 'glass']), hh = sp === 'hotel' ? 96 : (n === 1 ? 110 : 55) + r()*(n === 1 ? 110 : 90);
        const tiers = sty === 'deco' ? [[1, 0], [0.8, hh*0.55], [0.6, hh*0.8]] : r() < 0.5 ? [[1, 0], [0.78, hh*(0.6 + r()*0.2)]] : [[1, 0]];
        add({ x0: b.cx + ox - w/2, x1: b.cx + ox + w/2, z0: b.cz + oz - d/2, z1: b.cz + oz + d/2, h: Math.round(hh/3.8)*3.8, sty, col: pick(r, STY[sty].c), kind: sp === 'hotel' ? 'hotel' : 'tower', tiers, crown: pick(r, ['none', 'pyramid', 'flat', 'antenna', 'crown']), enter: 1 });
      }
      if (sp === 'hotel') landmarks.push({ n: 'THE GRAND MERIDIAN', x: b.cx, z: b.cz, y: 110 });
      return;
    }
    if (b.d === 'dock') {
      add({ x0: b.cx - 28, x1: b.cx + 4, z0: b.cz - 30, z1: b.cz + 12, h: 13 + r()*5, sty: 'ware', col: pick(r, STY.ware.c), kind: 'ware' });
      return;
    }
    if (b.d === 'ware' || b.d === 'ind' || sp === 'power') {
      if (sp === 'power') { add({ x0: b.cx - 26, x1: b.cx + 20, z0: b.cz - 24, z1: b.cz + 10, h: 30, sty: 'factory', col: 0x9a6a54, kind: 'power', crown: 'stacks' }); landmarks.push({ n: 'POWER STATION', x: b.cx, z: b.cz, y: 90 }); return; }
      const big = b.d === 'ware'; add({ x0: b.cx - 30, x1: b.cx + (big ? 30 : 8), z0: b.cz - 30, z1: b.cz + (big ? 6 : 26), h: 12 + r()*10, sty: big ? 'ware' : 'factory', col: pick(r, STY[big ? 'ware' : 'factory'].c), kind: big ? 'ware' : 'factory', crown: big ? 'none' : 'chimney' });
      return;
    }
    // everything else: a row of buildings along each of the block's long sides, a service alley down the middle
    const alongX = (b.bi + b.bj) % 2 === 0, old = b.d === 'old', north = b.d === 'north';
    const stys = old ? ['brownstone', 'brick', 'brick', 'stucco', 'painted', 'ashlar'] : north ? ['block', 'brick', 'stucco', 'painted', 'office'] : ['brick', 'office', 'ashlar', 'stucco', 'deco', 'painted', 'office', 'glass'];
    for (const side of [-1, 1]) {
      let t = -LOT; const depth = LOT - 3.5;
      while (t < LOT - 4) {
        let w = old ? 7 + r()*7 : 10 + r()*12; if (LOT - t - w < 7) w = LOT - t; w = Math.round(w*2)/2; if (t + w > LOT) w = LOT - t;
        const sty = sp && sp !== 'garage' ? 'ashlar' : pick(r, stys), hgt = old ? 10 + r()*12 : north ? 14 + r()*28 : 12 + r()*40;
        let o;
        if (alongX) o = { x0: b.cx + t, x1: b.cx + t + w, z0: side < 0 ? z0 : b.cz + 3.5, z1: side < 0 ? b.cz - 3.5 : z1, f: [0, side] };
        else o = { x0: side < 0 ? x0 : b.cx + 3.5, x1: side < 0 ? b.cx - 3.5 : x1, z0: b.cz + t, z1: b.cz + t + w, f: [side, 0] };
        o.h = Math.max(9, Math.round(hgt/3.4)*3.4); o.sty = sty; o.col = pick(r, STY[sty].c); o.kind = 'lot'; o.crown = old && r() < 0.5 ? 'tank' : r() < 0.25 ? 'billboard' : 'none';
        if (sp && t <= -LOT + 1 && side < 0) { o.kind = sp; o.enter = 1; o.h = Math.max(o.h, 16); }
        else if (w >= 7) { const st = sp === 'garage' ? null : pick(r, SHOP_T); if (st) { o.shop = st; o.enter = 1; o.name = nameOf(pick(r, SHOP_NAME[st])); } }
        add(o); t += w;
      }
    }
    if (sp === 'garage') landmarks.push({ n: 'PARKING', x: b.cx, z: b.cz, y: 20 });
  }
  for (const b of blocks) plan(b);
  // every building that has an inside you can walk into: its doorway, and the room behind it
  for (const B of buildings) {
    if (!B.enter) continue;
    const f = B.f || [0, -1]; B.f = f;
    if (B.kind === 'home' || B.shop || B.kind === 'police' || B.kind === 'fire' || B.kind === 'bank' || B.kind === 'museum' || B.kind === 'cinema' || B.kind === 'hospital' || B.kind === 'school' || B.kind === 'tower' || B.kind === 'hotel' || B.kind === 'spire' || B.kind === 'market') {
      const W = f[0] ? B.z1 - B.z0 : B.x1 - B.x0, Dp = f[0] ? B.x1 - B.x0 : B.z1 - B.z0, big = ['tower', 'hotel', 'spire', 'museum', 'market', 'hospital'].includes(B.kind);
      B.room = { w: Math.min(W - 0.8, big || B.house ? 30 : 22), d: Math.min(Dp - 1.2, B.kind === 'home' ? 14 : big ? 22 : 13), h: big ? 6 : B.house ? HOUSE_H : B.kind === 'home' ? 3.6 : 4.4 };
      if (B.shop || ['police', 'fire', 'bank', 'museum', 'cinema', 'hospital', 'school'].includes(B.kind)) shops.push(B);
    }
  }
  // the subway: one line under the avenue, three stations, and stairs down to each from the pavements
  for (const [z, n] of [[-360, 'NORTHSIDE'], [-40, 'SPIRE SQUARE'], [280, 'HARBOR']]) { stations.push({ z, n }); for (const s of [-1, 1]) holes.push({ x0: s < 0 ? -12.4 : 9.4, x1: s < 0 ? -9.4 : 12.4, z0: z - 7, z1: z + 7, s }); }
  const SUB = { x0: -7, x1: 7, z0: -470, z1: 400, y0: -9, y1: -2.6, hall: 64, hw: 13 };
  const inHole = (x, z) => { for (const h of holes) if (x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1) return h; return null; };
  // the ground's height: roads at 0, pavements and blocks 15 cm up, the sea below, the cape and the hills round the edge
  function ground(x, z) {
    if (z > SEA_Z + 2 && !(x > 560 && x < 760 && z < 720) && !(x > -300 && x < -180 && z > 700 && z < 880)) return -14;
    const ax = Math.abs(x - Math.round(x/P)*P), az = Math.abs(z - Math.round(z/P)*P);
    return ax < RD || az < RD ? 0 : 0.15;
  }

  // ------------------------------------------------ shapes of buildings ------------------------------------------------
  // the shell: what every building looks like from anywhere (walls with windows, setbacks, a roof). near: with its ledges and trim
  // TRIM: how far a cornice stands out. Less than the width of your head, so sliding down or climbing a wall never catches under one
  // (LIP: how much of that is solid. A lip over 4 cm would hold your head up like a shelf on the way down)
  const TRIM = 0.07, LIP = 0.04, PARA = 0.5;
  // ...and all of that trim is solid: exactly what's drawn
  function trimCols(C, B) {
    const S = STY[B.sty] || STY.brick, tiers = B.tiers || [[1, 0]], cx = (B.x0 + B.x1)/2, cz = (B.z0 + B.z1)/2, hw = (B.x1 - B.x0)/2, hd = (B.z1 - B.z0)/2, ch = B.h > 40 ? 1.2 : 0.7, t = LIP, p = 0.3;
    for (let i = 0; i < tiers.length; i++) {
      const y1 = i + 1 < tiers.length ? tiers[i + 1][1] : B.h, ex = hw*tiers[i][0], ez = hd*tiers[i][0];
      sb(C, cx - ex - t, y1 - ch, cz - ez - t, cx + ex + t, y1 + 0.025, cz + ez + t);
      if (!i && B.h > 14 && S.w !== 4 && !B.house) sb(C, cx - ex - t, 4.4, cz - ez - t, cx + ex + t, 4.79, cz + ez + t);
      if (i === tiers.length - 1) { sb(C, cx - ex, y1, cz - ez, cx + ex, y1 + PARA, cz - ez + p); sb(C, cx - ex, y1, cz + ez - p, cx + ex, y1 + PARA, cz + ez); sb(C, cx - ex, y1, cz - ez + p, cx - ex + p, y1 + PARA, cz + ez - p); sb(C, cx + ex - p, y1, cz - ez + p, cx + ex, y1 + PARA, cz + ez - p); }
    }
  }
  function shell(G, B, near) {
    const S = STY[B.sty] || STY.brick, w = S.w, base = 0.15, s = B.seed, tiers = B.tiers || [[1, 0]], top = S.top;
    const cx = (B.x0 + B.x1)/2, cz = (B.z0 + B.z1)/2, hw = (B.x1 - B.x0)/2, hd = (B.z1 - B.z0)/2;
    for (let i = 0; i < tiers.length; i++) {
      const [k, y0] = tiers[i], y1 = i + 1 < tiers.length ? tiers[i + 1][1] : B.h, ex = hw*k, ez = hd*k, yb = i ? y0 : base;
      const shopFloor = !i && B.room ? B.room.h : 0, fb = B.f ? (B.f[0] < 0 ? 1 : B.f[0] > 0 ? 2 : B.f[1] < 0 ? 16 : 32) : 0;
      if (shopFloor) box(G, cx - ex, yb, cz - ez, cx + ex, shopFloor, cz + ez, { c: B.col, l: S.l, w: near ? 0 : B.kind === 'home' ? 7 : 8, s, skip: 12 | (near ? fb : 0), gy: base });
      box(G, cx - ex, shopFloor ? (near ? shopFloor : shopFloor) : yb, cz - ez, cx + ex, y1, cz + ez, { c: B.col, l: S.l, w: B.kind === 'home' ? 7 : w, s, v0: base, top: { c: top, l: L.roof }, skip: 4, gy: base });
      if (near) {   // a ledge at each setback and a cornice on top, so a wall ends like a real one
        const t = TRIM, ch = B.h > 40 ? 1.2 : 0.7;
        box(G, cx - ex - t, y1 - ch, cz - ez - t, cx + ex + t, y1 + 0.025, cz + ez + t, {   // (2.5 cm proud of the roof, so the two tops never flicker)
           c: shade(B.col, 0.92), l: S.l === L.metal ? L.conc : S.l, s, top: { c: top, l: L.roof } });
        if (!i && B.h > 14 && S.w !== 4 && !B.house) box(G, cx - ex - TRIM, 4.4, cz - ez - TRIM, cx + ex + TRIM, 4.79, cz + ez + TRIM, { c: shade(B.col, 0.85), l: S.l, s });
        // parapet round the roof
        if (i === tiers.length - 1) { const p = 0.3, ph = PARA; for (const [a, b2, c2, d2] of [[-ex, -ez, ex, -ez + p], [-ex, ez - p, ex, ez], [-ex, -ez + p, -ex + p, ez - p], [ex - p, -ez + p, ex, ez - p]]) box(G, cx + a, y1, cz + b2, cx + c2, y1 + ph, cz + d2, { c: shade(B.col, 0.9), l: S.l === L.metal ? L.conc : S.l, s, skip: 4 }); }
      }
    }
    crown(G, B, near);
  }
  const shade = (h, k) => { const c = rgb(h); return (Math.min(255, c[0]*k) << 16) | (Math.min(255, c[1]*k) << 8) | Math.min(255, c[2]*k); };
  // the solid parts of a crown (so you land on a dome or a water tank instead of falling through it)
  function crownCols(C, B) {
    const cx = (B.x0 + B.x1)/2, cz = (B.z0 + B.z1)/2, tiers = B.tiers || [[1, 0]], k = tiers[tiers.length - 1][0], ex = (B.x1 - B.x0)/2*k, ez = (B.z1 - B.z0)/2*k, H = B.h;
    switch (B.crown) {
      case 'needle': sb(C, cx - ex*0.6, H, cz - ez*0.6, cx + ex*0.6, H + 8, cz + ez*0.6); sb(C, cx - 2.2, H + 8, cz - 2.2, cx + 2.2, H + 22, cz + 2.2); sb(C, cx - 0.8, H + 22, cz - 0.8, cx + 0.8, H + 60, cz + 0.8); break;
      case 'pyramid': { const m = Math.min(ex, ez)*0.95, h = Math.min(ex, ez)*1.1; for (let i = 0; i < 4; i++) { const t = m*(1 - i/4); sb(C, cx - t, H + i*h/4, cz - t, cx + t, H + (i + 1)*h/4, cz + t); } break; }
      case 'crown': for (let i = 0; i < 4; i++) { const t = (i + 1)*0.18; sb(C, cx - ex*(1 - t), H + i*3, cz - ez*(1 - t), cx + ex*(1 - t), H + i*3 + 3, cz + ez*(1 - t)); } break;
      case 'antenna': sb(C, cx - 4, H, cz - 4, cx + 4, H + 4, cz + 4); for (const [a, b] of [[-0.4, -0.3], [0.3, 0.4]]) sb(C, cx + ex*a - 0.25, H, cz + ez*b - 0.25, cx + ex*a + 0.25, H + 18 + (B.seed % 12), cz + ez*b + 0.25); break;
      case 'flat': sb(C, cx - ex*0.7, H, cz - ez*0.7, cx + ex*0.7, H + 5, cz + ez*0.7); break;
      case 'dome': sb(C, cx - 9, H, cz - 9, cx + 9, H + 6, cz + 9); sb(C, cx - 7.5, H + 6, cz - 7.5, cx + 7.5, H + 9.5, cz + 7.5); sb(C, cx - 4.5, H + 9.5, cz - 4.5, cx + 4.5, H + 12.5, cz + 4.5); sb(C, cx - 1.2, H + 12.5, cz - 1.2, cx + 1.2, H + 20, cz + 1.2); break;
      case 'clock': for (let i = 0; i < 4; i++) { const t = 5.2*(1 - i/4); sb(C, cx - t, H + i*2.5, cz - t, cx + t, H + (i + 1)*2.5, cz + t); } break;
      case 'stacks': for (let i = 0; i < 3; i++) sb(C, B.x0 + 8 + i*12 - 3, H, B.z1 - 9, B.x0 + 8 + i*12 + 3, H + 52, B.z1 - 3); break;
      case 'chimney': sb(C, B.x1 - 7.8, H, B.z0 + 4.2, B.x1 - 4.2, H + 26, B.z0 + 7.8); break;
      case 'tank': { const x = cx + (B.seed % 5 - 2), z = cz + ((B.seed >> 3) % 5 - 2); sb(C, x - 2.2, H + 4, z - 2.2, x + 2.2, H + 8.5, z + 2.2); break; }
      case 'billboard': { const fx = B.f ? B.f[0] : 0; if (fx) sb(C, cx - 0.2, H + 3, cz - 6, cx + 0.2, H + 9, cz + 6); else sb(C, cx - 6, H + 3, cz - 0.2, cx + 6, H + 9, cz + 0.2); for (const a of [-4, 4]) sb(C, cx + (fx ? 0 : a) - 0.15, H, cz + (fx ? a : 0) - 0.15, cx + (fx ? 0 : a) + 0.15, H + 3, cz + (fx ? a : 0) + 0.15); break; }
    }
  }
  function crown(G, B, near) {
    const cx = (B.x0 + B.x1)/2, cz = (B.z0 + B.z1)/2, tiers = B.tiers || [[1, 0]], k = tiers[tiers.length - 1][0], ex = (B.x1 - B.x0)/2*k, ez = (B.z1 - B.z0)/2*k, H = B.h;
    switch (B.crown) {
      case 'needle': box(G, cx - ex*0.6, H, cz - ez*0.6, cx + ex*0.6, H + 8, cz + ez*0.6, { c: 0xc8d0d8, l: L.metal, w: 4 }); prim(G, 'cyl', cx, H + 8, cz, 2.2, 14, 2.2, 0, 0xd8dce0, L.metal); prim(G, 'cone', cx, H + 22, cz, 1.4, 46, 1.4, 0, 0xe8ecf0, L.metal); prim(G, 'ball', cx, H + 68, cz, 0.7, 0.7, 0.7, 0, 0xff3030, L.plain, 200); break;
      case 'pyramid': prim(G, 'cone', cx, H, cz, Math.min(ex, ez)*1.35, Math.min(ex, ez)*1.1, Math.min(ex, ez)*1.35, Math.PI/4, 0x8aa0a8, L.metal); break;
      case 'crown': for (let i = 0; i < 4; i++) { const t = (i + 1)*0.18; box(G, cx - ex*(1 - t), H + i*3, cz - ez*(1 - t), cx + ex*(1 - t), H + i*3 + 3, cz + ez*(1 - t), { c: 0xe8dcc0, l: L.ashlar, e: 40 }); } prim(G, 'cyl', cx, H + 12, cz, 0.3, 14, 0.3, 0, 0xc0c0c0, L.metal); break;
      case 'antenna': for (const [a, b] of [[-0.4, -0.3], [0.3, 0.4]]) prim(G, 'cyl', cx + ex*a, H, cz + ez*b, 0.25, 18 + (B.seed % 12), 0.25, 0, 0xb0b4b8, L.metal); box(G, cx - 4, H, cz - 4, cx + 4, H + 4, cz + 4, { c: 0x9a9a98, l: L.conc }); break;
      case 'flat': box(G, cx - ex*0.7, H, cz - ez*0.7, cx + ex*0.7, H + 5, cz + ez*0.7, { c: 0x8a8e92, l: L.corr }); break;
      case 'dome': prim(G, 'cyl', cx, H, cz, 9, 6, 9, 0, 0xf0e8d8, L.ashlar); prim(G, 'ball', cx, H + 6, cz, 8.5, 7, 8.5, 0, 0x7aa890, L.metal); prim(G, 'cyl', cx, H + 13, cz, 1.2, 4, 1.2, 0, 0xf0e8d8, L.ashlar); prim(G, 'cone', cx, H + 17, cz, 1.4, 3, 1.4, 0, 0xd8b048, L.metal, 0, 0, 255); break;
      case 'clock': prim(G, 'cone', cx, H, cz, 7.4, 10, 7.4, Math.PI/4, 0x4a6a5a, L.metal); break;
      case 'stacks': for (let i = 0; i < 3; i++) { prim(G, 'cyl', B.x0 + 8 + i*12, H, B.z1 - 6, 3, 52, 3, 0, 0xb8b0a8, L.conc); for (const y of [40, 46]) prim(G, 'cyl', B.x0 + 8 + i*12, H + y, B.z1 - 6, 3.08, 1.2, 3.08, 0, 0xc83020, L.plain); } break;
      case 'chimney': prim(G, 'cyl', B.x1 - 6, H, B.z0 + 6, 1.8, 26, 1.8, 0, 0x8a4a3a, L.brick); break;
      case 'tank': if (near || true) { const x = cx + (B.seed % 5 - 2), z = cz + ((B.seed >> 3) % 5 - 2); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) prim(G, 'cyl', x + a*1.3, H + 1, z + b*1.3, 0.12, 3, 0.12, 0, 0x4a4040, L.metal); prim(G, 'cyl', x, H + 4, z, 2.2, 3.6, 2.2, 0, 0x8a6a4a, L.wood); prim(G, 'cone', x, H + 7.6, z, 2.4, 1.4, 2.4, 0, 0x5a5048, L.metal); } break;
      case 'billboard': { const fz = B.f ? B.f[1] : 1, fx = B.f ? B.f[0] : 0; if (fx) box(G, cx - 0.2, H + 3, cz - 6, cx + 0.2, H + 9, cz + 6, { c: 0xffffff, l: L.plain, e: 30 }); else box(G, cx - 6, H + 3, cz - 0.2, cx + 6, H + 9, cz + 0.2, { c: 0xffffff, l: L.plain, e: 30 }); for (const a of [-4, 4]) prim(G, 'cyl', cx + (fx ? 0 : a), H, cz + (fx ? a : 0), 0.15, 3, 0.15, 0, 0x5a5a5a, L.metal); break; }
    }
  }
  // what stops you, building by building: a solid lump, or (if it has an inside) walls round a room with a doorway in front
  function shellBoxes(B, C) {
    const tiers = B.tiers || [[1, 0]], cx = (B.x0 + B.x1)/2, cz = (B.z0 + B.z1)/2, hw = (B.x1 - B.x0)/2, hd = (B.z1 - B.z0)/2;
    for (let i = 0; i < tiers.length; i++) { const [k, y0] = tiers[i], y1 = i + 1 < tiers.length ? tiers[i + 1][1] : B.h; if (i === 0 && B.room) continue; C.push(cx - hw*k, i ? y0 : 0, cz - hd*k, cx + hw*k, y1, cz + hd*k); }
    if (B.room) {
      const y1 = tiers.length > 1 ? tiers[1][1] : B.h, R = B.room, f = B.f, t = 0.3, dw = B.kind === 'home' ? 1.4 : 2.2, dh = B.kind === 'home' ? 2.5 : 2.8;
      // in the building's own frame: across the front (a), into it (b). Front wall at b=0
      const W = f[0] ? B.z1 - B.z0 : B.x1 - B.x0, Dp = f[0] ? B.x1 - B.x0 : B.z1 - B.z0, ra = (W - R.w)/2, rb = Dp - R.d - t;
      const toW = (a0, b0, a1, b1, y0, yy1) => { // a: along the front (left to right seen from outside), b: inward from the front
        let X0, X1, Z0, Z1;
        if (f[1] === -1) { X0 = B.x0 + a0; X1 = B.x0 + a1; Z0 = B.z0 + b0; Z1 = B.z0 + b1; }
        else if (f[1] === 1) { X0 = B.x1 - a1; X1 = B.x1 - a0; Z0 = B.z1 - b1; Z1 = B.z1 - b0; }
        else if (f[0] === 1) { X0 = B.x1 - b1; X1 = B.x1 - b0; Z0 = B.z0 + a0; Z1 = B.z0 + a1; }
        else { X0 = B.x0 + b0; X1 = B.x0 + b1; Z0 = B.z1 - a1; Z1 = B.z1 - a0; }
        C.push(X0, y0, Z0, X1, yy1, Z1);
      };
      const top = R.h, mid = W/2;
      toW(0, 0, W, Dp, top, y1);                                   // everything above the room
      if (rb > 0.01) toW(0, R.d + t, W, Dp, 0, top);                // everything behind it
      toW(0, 0, ra + t, R.d + t, 0, top); toW(W - ra - t, 0, W, R.d + t, 0, top);   // the side walls (as thick as the room's own walls inside)
      toW(ra, R.d, W - ra, R.d + t, 0, top);                        // the back wall
      if (B.house) { const [wa0, wa1, wy0, wy1] = houseWin(W); toW(ra, 0, mid - dw/2, t, 0, top); toW(mid + dw/2, 0, wa0, t, 0, top); toW(wa1, 0, W - ra, t, 0, top); toW(wa0, 0, wa1, t, 0, wy0); toW(wa0, 0, wa1, t, wy1, top); toW(mid - dw/2, 0, mid + dw/2, t, dh, top); toW(wa0 - 0.2, -0.45, wa1 + 0.2, 0, wy0 - 0.12, wy0); }
      else { toW(ra, 0, mid - dw/2, t, 0, top); toW(mid + dw/2, 0, W - ra, t, 0, top); toW(mid - dw/2, 0, mid + dw/2, t, dh, top); }   // the front, round the doorway
      if (B.kind === 'home') toW(ra, -2.4, W - ra, -0.0001, -1, 0.15);   // (the stoop's landing)
    }
  }

  // ------------------------------------------------ the far view: the whole city, plain ------------------------------------------------
  // in 16 pieces (a few blocks each), and every building marked with its block, so the close-up version can take its place
  function farMesh(part) {
    const G = GB(), [pi, pj] = [part % 4, Math.floor(part/4)];
    const inP = b => Math.floor((b.bi - BI0)/3.5) === pi && Math.floor((b.bj - BJ0)/3.25) === pj;
    for (const b of blocks) if (inP(b)) {
      const mark = G.p.length;
      slab(G, b);
      for (const B of b.bs) shell(G, B, false);
      if (b.d === 'park') park(G, b, false);
      G.blk = G.blk || []; G.blk.push([mark/3, G.p.length/3, b.id]);
    }
    return pack(G, true);
  }
  function slab(G, b) {
    const top = b.d === 'park' ? { c: 0x6a9a48, l: L.grass } : { c: b.d === 'old' || b.sp === 'homes' ? 0xc8b8a8 : b.d === 'dock' ? 0xb8b4ac : 0xd8d4cc, l: b.d === 'dock' ? L.conc : L.pave };
    const parts = [[b.cx - BH, b.cz - BH, b.cx + BH, b.cz + BH]];
    for (const h of holes) for (let i = parts.length - 1; i >= 0; i--) { const [a, c, d, e] = parts[i]; if (h.x1 <= a || h.x0 >= d || h.z1 <= c || h.z0 >= e) continue; parts.splice(i, 1); if (h.x0 > a) parts.push([a, c, h.x0, e]); if (h.x1 < d) parts.push([h.x1, c, d, e]); if (h.z0 > c) parts.push([Math.max(a, h.x0), c, Math.min(d, h.x1), h.z0]); if (h.z1 < e) parts.push([Math.max(a, h.x0), h.z1, Math.min(d, h.x1), e]); }
    for (const [a, c, d, e] of parts) box(G, a, -0.6, c, d, 0.15, e, { c: 0xb8b4ac, l: L.conc, top, skip: 4 });
  }
  function park(G, b, near, C) {
    const r = rng(b.id*31 + 5);
    if (b.bi === -4 && b.bj === -3) { prim(G, 'cyl', b.cx + 40, -0.4, b.cz + 40, 26, 0.5, 18, 0.3, 0x5a7a68, L.dirt); }   // the pond's bed (the water is drawn by itself)
    for (let i = 0; i < (near ? 26 : 12); i++) { const x = b.cx + (r() - 0.5)*62, z = b.cz + (r() - 0.5)*62, s = 3 + r()*3; if (b.bi === -4 && b.bj === -3 && Math.hypot((x - b.cx - 40)/26, (z - b.cz - 40)/18) < 1.2) continue;
      tree(G, x, 0.15, z, s*0.8, b.id*100 + i); if (C) sb(C, x - 0.2, 0, z - 0.2, x + 0.2, 3.5, z + 0.2); }
  }
  // typed arrays, ready for the screen
  function pack(G, far) {
    const n = G.p.length/3, o = { n, p: new Float32Array(G.p), q: new Int8Array(G.n.map(v => Math.round(v*127))), c: new Uint8Array(G.c), m: new Uint8Array(G.m), u: new Float32Array(G.u) };
    if (far) { const k = new Uint8Array(n).fill(255); for (const [a, b, id] of G.blk || []) k.fill(Math.min(254, id), a, b); o.k = k; }
    return o;
  }
  // the roads, the sea wall and everything that's never close-up only
  function roads() {
    const G = GB(), xs = [], zs = []; for (let i = BI0; i <= BI1 + 1; i++) xs.push(i*P); for (let j = BJ0; j <= BJ1; j++) zs.push(j*P);
    const zA = BJ0*P - BH - 2, zB = SEA_Z, xA = BI0*P - BH, xB = (BI1 + 1)*P + BH;
    quad(G, [xA - 400, 0, zB], [xB + 400, 0, zB], [xB + 400, 0, zA - 400], [xA - 400, 0, zA - 400], [0, 1, 0], [86, 86, 90], [L.asph, 20, 0, 0], [[0, 0], [0, 0], [0, 0], [0, 0]]);
    // the quay along the sea
    box(G, xA - 400, -14, SEA_Z, xB + 400, 0.15, SEA_Z + 3, { c: 0xb0aca4, l: L.conc, top: { c: 0xc8c0b0, l: L.conc } });
    return pack(G, false);
  }

  // ------------------------------------------------ close up: one block, everything in it ------------------------------------------------
  function nearChunk(id) {
    const b = blocks[id], G = GB(), GL = GB(), GI = GB(), SG = [], C = [], spots = [], r = rng(id*104729 + 7);
    slab(G, b);
    for (const B of b.bs) { shell(G, B, true); trimCols(C, B); if (B.room) interior(GI, GL, SG, C, B, spots, r); shellDetail(G, GL, SG, C, B, r); }
    streetProps(G, C, b, r, spots, GL);
    if (b.d === 'park') { park(G, b, true, C); parkProps(G, C, b, r); }
    if (b.sp === 'clock' || b.sp === 'hall' || b.sp === 'market' || b.sp === 'stadium') plaza(G, C, b, r);
    if (b.d === 'down') downPlaza(G, C, b, r);
    if (b.d === 'dock') docks(G, C, b, r);
    if (b.d === 'ind' || b.d === 'ware') yard(G, C, b, r);
    if (b.d !== 'park' && b.d !== 'down' && b.d !== 'dock' && !b.sp) alley(G, C, b, r);
    for (const h of holes) if (Math.abs((h.x0 + h.x1)/2 - b.cx) < BH + 1 && Math.abs((h.z0 + h.z1)/2 - b.cz) < BH + 1) stairsDown(G, C, h);
    return { id, g: pack(G, false), gl: pack(GL, false), gi: pack(GI, false), signs: SG, boxes: new Float32Array(C), spots };
  }
  const sb = (C, x0, y0, z0, x1, y1, z1) => C.push(x0, y0, z0, x1, y1, z1);
  // something round: four overlapping boxes that hug a circle (one square box round it leaves its corners solid air)
  const sbCyl = (C, x, y0, z, r, y1) => { r *= 0.97; for (const [a, c] of [[1, 0.42], [0.42, 1], [0.9, 0.64], [0.64, 0.9]]) C.push(x - a*r, y0, z - c*r, x + a*r, y1, z + c*r); };
  // ---- in a building's own frame: a across its front (left to right seen from the street), b in from the front wall, y up ----
  function frame(B) {
    const f = B.f, W = f[0] ? B.z1 - B.z0 : B.x1 - B.x0, Dp = f[0] ? B.x1 - B.x0 : B.z1 - B.z0;
    const at = (a, b) => f[1] === -1 ? [B.x0 + a, B.z0 + b] : f[1] === 1 ? [B.x1 - a, B.z1 - b] : f[0] === 1 ? [B.x1 - b, B.z0 + a] : [B.x0 + b, B.z1 - a];
    const rot = f[1] === -1 ? 0 : f[1] === 1 ? Math.PI : f[0] === 1 ? Math.PI/2 : -Math.PI/2;   // turning a thing made facing -z (the street) to face out of this building
    const bx = (G, a0, y0, b0, a1, y1, b1, o) => { const [p, q] = at(a0, b0), [s, t] = at(a1, b1); box(G, Math.min(p, s), y0, Math.min(q, t), Math.max(p, s), y1, Math.max(q, t), o); };
    const col = (C, a0, y0, b0, a1, y1, b1) => { const [p, q] = at(a0, b0), [s, t] = at(a1, b1); C.push(Math.min(p, s), y0, Math.min(q, t), Math.max(p, s), y1, Math.max(q, t)); };
    const pr = (G, sh, a, y, b, sx, sy, sz, ry, c, l, e) => { const [x, z] = at(a, b); prim(G, sh, x, y, z, sx, sy, sz, ry + rot, c, l, e); };
    return { W, Dp, at, bx, col, pr, rot, out: [f[0], f[1]] };
  }
  // ---- the street side of a building: the shop front, its sign and awning, the stoop of a home ----
  function shellDetail(G, GL, SG, C, B, r) {
    const F = frame(B), S = STY[B.sty] || STY.brick;
    if (B.room) {
      const R = B.room, W = F.W, ra = (W - R.w)/2, mid = W/2, t = 0.3, top = R.h, dw = B.kind === 'home' ? 1.4 : 2.2, dh = B.kind === 'home' ? 2.5 : 2.8, y0 = 0.15;
      const fc = B.shop ? [0x2a3a34, 0x5a2a24, 0x24304a, 0x3a2a1a, 0x1e1e22, 0x6a4a20][B.seed % 6] : 0x3a3430;
      if (B.kind === 'home') {
        // the front wall of the parlour floor, the door frame, the stoop up to it
        if (B.house) {   // CALLOWAY HOUSE: the front wall with the doorway, and a window on the first floor up that's always open (the way in nobody sees)
          const [wa0, wa1, wy0, wy1] = houseWin(W), wc = { c: B.col, l: S.l, s: B.seed };
          F.bx(G, 0, y0, -0.02, mid - dw/2, top, t, wc); F.bx(G, mid + dw/2, y0, -0.02, wa0, top, t, wc); F.bx(G, wa1, y0, -0.02, W, top, t, wc); F.bx(G, wa0, y0, -0.02, wa1, wy0, t, wc); F.bx(G, wa0, wy1, -0.02, wa1, top, t, wc); F.bx(G, mid - dw/2, dh, -0.02, mid + dw/2, top, t, wc);
          F.bx(G, wa0 - 0.12, wy0 - 0.12, -0.45, wa1 + 0.12, wy0, 0.0, { c: 0xe8e0d0, l: L.wood }); for (const a of [wa0 - 0.1, wa1]) F.bx(G, a, wy0, -0.08, a + 0.1, wy1, 0.0, { c: 0xe8e0d0, l: L.wood }); F.bx(G, wa0 - 0.1, wy1, -0.08, wa1 + 0.1, wy1 + 0.12, 0.0, { c: 0xe8e0d0, l: L.wood });
          // (a drainpipe up beside it: something to climb)
          F.bx(G, wa0 - 0.5, 0, -0.16, wa0 - 0.36, top, -0.02, { c: 0x2a2a2a, l: L.metal }); F.col(C, wa0 - 0.5, 0, -0.16, wa0 - 0.36, top, -0.02);
          for (const yy of [HOUSE_F[1] + 0.9, HOUSE_F[2] + 0.9]) for (const a of [W*0.12, W*0.3, W*0.5, W*0.68, W*0.82, W*0.92]) { if (yy < 7 && a === W*0.82) continue; F.bx(G, a - 0.6, yy, -0.06, a + 0.6, yy + 1.9, 0.0, { c: 0xe8e0d0, l: L.wood }); F.bx(GL, a - 0.5, yy + 0.1, -0.08, a + 0.5, yy + 1.8, -0.06, { c: 0xc8dce4 }); }
        } else { F.bx(G, 0, y0, -0.02, mid - dw/2, top, t, { c: B.col, l: S.l, s: B.seed }); F.bx(G, mid + dw/2, y0, -0.02, W, top, t, { c: B.col, l: S.l, s: B.seed }); F.bx(G, mid - dw/2, dh, -0.02, mid + dw/2, top, t, { c: B.col, l: S.l, s: B.seed }); }
        for (const a of [W*0.18, W*0.82]) { F.bx(G, a - 0.6, 0.9, -0.06, a + 0.6, 2.9, 0.0, { c: 0xe8e0d0, l: L.wood }); F.bx(GL, a - 0.5, 1.0, -0.08, a + 0.5, 2.8, -0.06, { c: 0xc8dce4 }); }
        F.bx(G, mid - dw/2 - 0.2, y0, -0.1, mid + dw/2 + 0.2, dh + 0.4, 0.02, { c: 0x2a2220, l: L.wood });
        // the stoop: a flat landing level with the floor inside, and one low step down to the pavement (nothing to trip on in the doorway)
        F.bx(G, mid - 1.4, -0.3, -2.4, mid + 1.4, 0.15, 0, { c: 0x9a8070, l: L.ashlar }); F.bx(G, mid - 1.4, -0.3, -2.8, mid + 1.4, 0.075, -2.4, { c: 0x9a8070, l: L.ashlar });
        F.col(C, mid - 1.4, -0.3, -2.8, mid + 1.4, 0.075, -2.4);
        for (const s of [-1, 1]) { F.bx(G, mid + s*1.45 - 0.08, y0, -2.4, mid + s*1.45 + 0.08, 1.2, 0, { c: 0x1a1a1a, l: L.metal }); }
        F.bx(G, mid - 0.9, 2.62, -0.25, mid + 0.9, 2.72, 0.0, { c: 0x1a1a1a, l: L.metal });
        SG.push({ t: B.house ? 'CALLOWAY HOUSE' : 'NO. ' + (B.home + 1), a: 0, at: F.at(mid, -0.05), y: 3.0, w: B.house ? 2.6 : 0.9, h: B.house ? 0.42 : 0.3, ry: F.rot, bg: '#1a1a1a', fg: '#e8d8a8' });
        return;
      }
      F.bx(G, 0, y0, -0.02, ra, top, t, { c: B.col, l: S.l, s: B.seed }); F.bx(G, W - ra, y0, -0.02, W, top, t, { c: B.col, l: S.l, s: B.seed });
      // the shop front: a dark frame, plate glass either side of the door, a sign band, an awning
      F.bx(G, ra - 0.15, y0, -0.12, ra + 0.25, top - 0.01, t - 0.02, { c: fc, l: L.wood }); F.bx(G, W - ra - 0.25, y0, -0.12, W - ra + 0.15, top - 0.01, t - 0.02, { c: fc, l: L.wood });   // (just inside the wall's own faces: no two faces in one place)
      for (const [p, q] of [[ra, mid - dw/2], [mid + dw/2, W - ra]]) F.bx(G, p, y0, -0.08, q, 0.75, t, { c: fc, l: L.wood });   // the stall riser under the windows (not across the door)
      F.bx(G, ra, dh + 0.25, -0.1, W - ra, top, t, { c: fc, l: L.wood });   // over the windows
      F.bx(G, mid - dw/2 - 0.12, y0, -0.12, mid - dw/2, dh + 0.25, t, { c: fc, l: L.wood }); F.bx(G, mid + dw/2, y0, -0.12, mid + dw/2 + 0.12, dh + 0.25, t, { c: fc, l: L.wood });
      F.bx(GL, ra + 0.25, 0.75, 0.12, mid - dw/2 - 0.12, dh + 0.25, 0.16, { c: 0xb8d0d8, l: L.plain }); F.bx(GL, mid + dw/2 + 0.12, 0.75, 0.12, W - ra - 0.25, dh + 0.25, 0.16, { c: 0xb8d0d8, l: L.plain });
      SG.push({ t: B.shop ? names[B.name] : ({ police: 'POLICE PRECINCT 9', fire: 'ENGINE COMPANY 4', bank: 'FIRST CALLOWAY BANK', museum: 'MUSEUM OF NATURAL HISTORY', cinema: 'THE ORPHEUM', hospital: 'ST. BRIGID HOSPITAL', school: 'CALLOWAY HIGH', tower: 'LOBBY', hotel: 'THE GRAND MERIDIAN', spire: 'MERIDIAN SPIRE', market: 'HARBOR MARKET' }[B.kind] || ''), at: F.at(mid, -0.14), y: dh + 0.9, w: Math.min(W - 2*ra - 0.6, 8), h: 0.9, ry: F.rot, bg: '#' + fc.toString(16).padStart(6, '0'), fg: ['#f0e0b0', '#ffffff', '#ffd040', '#9ae0ff', '#ff9a7a'][B.seed % 5], lit: 1 });
      if (B.shop && B.seed % 3 !== 0) { const aw = [0xc83a2a, 0x2a6a4a, 0x2a4a8a, 0xd8a020, 0x6a2a5a, 0xe8e0d0][B.seed % 6]; F.bx(G, ra, dh + 0.55, -1.6, W - ra, dh + 0.7, 0, { c: aw, l: L.stripe }); F.bx(G, ra, dh + 0.25, -1.6, W - ra, dh + 0.55, -1.5, { c: aw, l: L.stripe }); F.col(C, ra, dh + 0.55, -1.6, W - ra, dh + 0.7, 0); F.col(C, ra, dh + 0.25, -1.6, W - ra, dh + 0.55, -1.5); }
      // (the shop front's frame is solid too)
      F.col(C, ra - 0.15, 0, -LIP, ra + 0.25, top, t); F.col(C, W - ra - 0.25, 0, -LIP, W - ra + 0.15, top, t); F.col(C, ra, dh + 0.25, -LIP, W - ra, top, t);
      F.col(C, ra, 0, -0.02, mid - dw/2, 0.75, t); F.col(C, mid + dw/2, 0, -0.02, W - ra, 0.75, t); F.col(C, ra + 0.25, 0.75, 0.1, mid - dw/2, dh + 0.25, 0.2); F.col(C, mid + dw/2, 0.75, 0.1, W - ra - 0.25, dh + 0.25, 0.2);
    }
    // the side or alley wall of an old building: a fire escape you can climb
    if ((B.sty === 'brick' || B.sty === 'brownstone') && B.h > 12 && B.kind === 'lot') {
      const back = -1, fl = 3.4, W = F.W, a0 = W*0.25, a1 = Math.min(W - 1, a0 + 5);
      for (let y = 4.6; y < B.h - 2; y += fl) {
        F.bx(G, a0, y, F.Dp, a1, y + 0.1, F.Dp + 1.3, { c: 0x2a2a2a, l: L.metal }); F.col(C, a0, y, F.Dp, a1, y + 0.12, F.Dp + 1.3);
        F.bx(G, a0, y + 1.0, F.Dp + 1.25, a1, y + 1.05, F.Dp + 1.3, { c: 0x2a2a2a, l: L.metal });
        for (let k = 0; k < 6; k++) { const a = a0 + 0.4 + k*0.45, yy = y + 0.1 + k*0.55; F.bx(G, a, yy, F.Dp + 0.2, a + 0.45, yy + 0.06, F.Dp + 1.1, { c: 0x333333, l: L.metal }); F.col(C, a, yy, F.Dp + 0.2, a + 0.45, yy + 0.08, F.Dp + 1.1); }
      }
      void back;
    }
    roofProps(G, C, B, r);
  }
  // ---- on the roofs: what keeps a building running, and where people go to be alone ----
  function roofProps(G, C, B, r) {
    crownCols(C, B);
    if (B.kind === 'home' || B.kind === 'spire') return;
    const tiers = B.tiers || [[1, 0]], k = tiers[tiers.length - 1][0], cx = (B.x0 + B.x1)/2, cz = (B.z0 + B.z1)/2, ex = (B.x1 - B.x0)/2*k - 1.5, ez = (B.z1 - B.z0)/2*k - 1.5, H = B.h;
    if (ex < 2 || ez < 2) return;
    const n = 2 + Math.floor(r()*4);
    for (let i = 0; i < n; i++) {
      const x = cx + (r()*2 - 1)*ex*0.8, z = cz + (r()*2 - 1)*ez*0.8, t = r();
      if (t < 0.35) { box(G, x - 1.2, H, z - 0.8, x + 1.2, H + 1.3, z + 0.8, { c: 0xb8bcc0, l: L.metal }); prim(G, 'cyl', x + 0.4, H + 1.3, z, 0.5, 0.15, 0.5, 0, 0x5a5e62, L.metal); sb(C, x - 1.2, H, z - 0.8, x + 1.2, H + 1.3, z + 0.8); }
      else if (t < 0.55) { box(G, x - 1.6, H, z - 1.6, x + 1.6, H + 2.6, z + 1.6, { c: 0xa0a0a0, l: L.conc, w: 0 }); box(G, x - 0.5, H, z - 1.62, x + 0.5, H + 2.1, z - 1.6, { c: 0x4a4a4a, l: L.metal }); sb(C, x - 1.6, H, z - 1.6, x + 1.6, H + 2.6, z + 1.6); }
      else if (t < 0.7) { prim(G, 'cyl', x, H, z, 0.35, 1.6, 0.35, 0, 0x8a8a8a, L.metal); prim(G, 'ball', x, H + 1.9, z, 0.9, 0.25, 0.9, r()*6, 0xe0e0e0, L.plain); sb(C, x - 0.35, H, z - 0.35, x + 0.35, H + 2.1, z + 0.35); }
      else if (t < 0.85) { for (let j = 0; j < 3; j++) box(G, x - 1 + j*0.7, H, z - 0.3, x - 0.5 + j*0.7, H + 0.5, z + 0.3, { c: 0x6a8a4a, l: L.grass }); box(G, x - 1.2, H, z - 0.4, x + 1, H + 0.35, z + 0.4, { c: 0x8a5a3a, l: L.wood }); sb(C, x - 1.2, H, z - 0.4, x + 1, H + 0.5, z + 0.4); }
      else { box(G, x - 1.5, H, z - 1, x + 1.5, H + 0.25, z + 1, { c: 0x9ab8c8, l: L.plain, e: 0 }); sb(C, x - 1.5, H, z - 1, x + 1.5, H + 0.25, z + 1); }
    }
  }
  // ---- inside: every room is made for what it is ----
  function interior(G, GL, SG, C, B, spots, r) {
    const F = frame(B), R = B.room, W = F.W, ra = (W - R.w)/2, t = 0.3, a0 = ra + t, a1 = W - ra - t, b0 = t, b1 = R.d, h = R.h, y0 = 0.15, mid = W/2;
    const kind = B.shop || B.kind, pal = { floor: [L.tile, 0xd8d0c0], wall: [L.painted, 0xe8e0d0] };
    const FL = { diner: [L.ctile, 0xe8e0d8, L.stripe, 0xf0e0c0], coffee: [L.parquet, 0xc89a70, L.brick, 0xb87858], pizza: [L.ctile, 0xd8c8b8, L.tile, 0xf0e8e0], bodega: [L.lino, 0xd8d8d0, L.painted, 0xe8ecf0], comics: [L.carpet, 0x5a4a7a, L.painted, 0xf0e0a0], books: [L.parquet, 0xa87850, L.damask, 0x6a3a30], records: [L.lino, 0x3a3a40, L.brick, 0xa86a50],
      electronics: [L.epoxy, 0xc8ccd0, L.painted, 0xd8e0e8], pharmacy: [L.lino, 0xe8ecec, L.tile, 0xf0f4f4], florist: [L.tile, 0xc8b8a0, L.painted, 0xd8e8d0], barber: [L.ctile, 0xe0e0e0, L.tile, 0xd0e8e8], laundry: [L.lino, 0xd0d4c8, L.tile, 0xe8e8d8], gym: [L.epoxy, 0x3a3a3a, L.brick, 0x9a6a50], arcade: [L.carpet, 0x2a1a4a, L.painted, 0x2a2a3a],
      hardware: [L.conc, 0xb0aca4, L.panel, 0xc8a878], jewelry: [L.marble, 0xf0ece4, L.damask, 0x3a2a4a], bakery: [L.ctile, 0xf0e0d0, L.tile, 0xf8f0e0], tailor: [L.parquet, 0x9a6a48, L.stripe, 0xd8c8a8], toys: [L.carpet, 0xd85a5a, L.painted, 0xf0e8a0], pawn: [L.lino, 0xa8a090, L.panel, 0xa88a60], noodles: [L.tile, 0xc83a2a, L.painted, 0xf0e0c0], bank: [L.marble, 0xe8e0d0, L.ashlar, 0xe0d8c0],
      police: [L.lino, 0xb8bcb0, L.painted, 0xc8d0d8], fire: [L.epoxy, 0x8a2a24, L.brick, 0xb07050], museum: [L.marble, 0xe0d8c8, L.ashlar, 0xe8e0d0], cinema: [L.carpet, 0x7a1a2a, L.damask, 0x6a1a24], hospital: [L.lino, 0xe0e8e8, L.painted, 0xe8f0f0], school: [L.lino, 0xc8c0a8, L.painted, 0xe0d8a8], tower: [L.marble, 0xe0dcd4, L.marble, 0xd8d0c0], hotel: [L.marble, 0xe8dcc8, L.damask, 0xa87048], spire: [L.marble, 0xd8dce0, L.metal, 0xc0c8d0], market: [L.cobble, 0xa8a098, L.brick, 0xb87050], home: [L.parquet, 0xb08058, L.painted, 0xe6d8c0] }[kind] || [L.tile, 0xd8d0c0, L.painted, 0xe8e0d0];
    // floor, ceiling, the inside faces of the walls
    F.bx(G, a0, 0.12, b0, a1, y0 + 0.02, b1, { c: FL[1], l: FL[0], skip: 4, top: { c: FL[1], l: FL[0] } });   // (2 cm proud of the pavement under it, so the two never flicker, even far off)
    F.bx(G, a0, h - 0.05, b0, a1, h, b1, { c: 0xe8e4dc, l: L.plain, skip: 8, bot: { c: 0xe8e4dc, l: kind === 'home' ? L.plain : L.panel } });
    for (const [p0, q0, p1, q1] of [[a0 - 0.01, b0, a0, b1], [a1, b0, a1 + 0.01, b1], [a0, b1, a1, b1 + 0.01]]) F.bx(G, p0, y0, q0, p1, h, q1, { c: FL[3], l: FL[2], s: B.seed });
    // the front wall from inside has the door and windows cut in it: (we leave it out, the shell's front pieces do the job)
    // lights in the ceiling: glow always (the room's own light)
    for (let a = a0 + 2; a < a1 - 1; a += 3.5) for (let bb = b0 + 2; bb < b1 - 1; bb += 3.5) F.bx(G, a - 0.5, h - 0.1, bb - 0.25, a + 0.5, h - 0.05, bb + 0.25, { c: 0xfff4e0, l: L.plain, e: 255 });
    const S = { G, GL, SG, C, F, r, a0, a1, b0, b1, h, y0, mid, B, spots };
    (ROOMS[kind] || ROOMS.shopGeneric)(S);
    spots.push({ k: 'door', at: F.at(mid, -1.2), out: F.out, b: B.id, kind });
  }
  // furniture, made to measure. Each piece both looks like itself and stops you (where it's big enough to matter)
  const FURN = {
    counter(S, a0, b0, a1, b1, c = 0x8a5a3a, top = 0xe8e0d0, hh = 1.0) { S.F.bx(S.G, a0, S.y0, b0, a1, hh - 0.05, b1, { c, l: L.wood }); S.F.bx(S.G, a0 - 0.05, hh - 0.05, b0 - 0.05, a1 + 0.05, hh, b1 + 0.05, { c: top, l: L.marble }); S.F.col(S.C, a0, 0, b0, a1, hh, b1); },
    shelf(S, a0, b0, a1, b1, hh = 2.0, rows = 4, goods = [0xd84a3a, 0x3a7ad8, 0xe8c040, 0x4ab86a, 0xf0f0f0, 0x8a4ab8]) {
      S.F.bx(S.G, a0, S.y0, b0, a1, hh, b1, { c: 0x6a5a4a, l: L.wood, skip: 0 }); S.F.col(S.C, a0, 0, b0, a1, hh, b1);
      const along = Math.abs(a1 - a0) > Math.abs(b1 - b0), L2 = along ? a1 - a0 : b1 - b0, front = along ? (b0 < (S.b0 + S.b1)/2 ? b1 : b0) : (a0 < S.mid ? a1 : a0), dir = along ? (b0 < (S.b0 + S.b1)/2 ? 1 : -1) : (a0 < S.mid ? 1 : -1);
      for (let k = 0; k < rows; k++) { const y = S.y0 + 0.35 + k*(hh - 0.5)/rows; for (let x = 0.1, st = 0; x < L2 - 0.2; x += st) { st = 0.22 + S.r()*0.18; const w = Math.min(0.12 + S.r()*0.1, st - 0.03),   // (a gap between each: no two packets share a face)
           g = goods[Math.floor(S.r()*goods.length)], gh = 0.15 + S.r()*0.22;
        if (along) S.F.bx(S.G, a0 + x, y, front + dir*0.0 - (dir > 0 ? 0.3 : -0.02), a0 + x + w, y + gh, front + (dir > 0 ? 0.02 : 0.3), { c: g, l: L.plain }); else S.F.bx(S.G, front - (dir > 0 ? 0.3 : -0.02), y, b0 + x, front + (dir > 0 ? 0.02 : 0.3), y + gh, b0 + x + w, { c: g, l: L.plain }); } }
    },
    table(S, a, b, r0 = 0.45, c = 0xe8e0d0, chairs = 2, cc = 0xc83a2a) { const [x, z] = S.F.at(a, b); prim(S.G, 'cyl', x, S.y0, z, 0.06, 0.72, 0.06, 0, 0x3a3a3a, L.metal); prim(S.G, 'cyl', x, S.y0 + 0.72, z, r0, 0.04, r0, 0, c, L.marble); S.F.col(S.C, a - r0*0.8, 0, b - r0*0.8, a + r0*0.8, 0.76, b + r0*0.8);
      for (let i = 0; i < chairs; i++) { const ang = i/chairs*Math.PI*2 + 0.4, ca = a + Math.cos(ang)*(r0 + 0.35), cb = b + Math.sin(ang)*(r0 + 0.35); FURN.chair(S, ca, cb, cc); } },
    chair(S, a, b, c = 0xc83a2a) { S.F.bx(S.G, a - 0.2, S.y0 + 0.42, b - 0.2, a + 0.2, S.y0 + 0.47, b + 0.2, { c, l: L.plain }); for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) S.F.bx(S.G, a + p*0.17 - 0.02, S.y0, b + q*0.17 - 0.02, a + p*0.17 + 0.02, S.y0 + 0.42, b + q*0.17 + 0.02, { c: 0x2a2a2a, l: L.metal }); S.F.col(S.C, a - 0.2, 0, b - 0.2, a + 0.2, 0.47 + S.y0, b + 0.2); },
    stool(S, a, b, c = 0xd83a2a) { const [x, z] = S.F.at(a, b); prim(S.G, 'cyl', x, S.y0, z, 0.04, 0.7, 0.04, 0, 0xb0b0b0, L.metal); prim(S.G, 'cyl', x, S.y0 + 0.7, z, 0.2, 0.08, 0.2, 0, c, L.plain); S.F.col(S.C, a - 0.17, 0, b - 0.17, a + 0.17, S.y0 + 0.78, b + 0.17); },
    booth(S, a0, b0, a1, c = 0xc83a2a) { const m = (a0 + a1)/2; for (const s of [-1, 1]) { S.F.bx(S.G, m + s*0.95 - 0.3, S.y0, b0, m + s*0.95 + 0.3, S.y0 + 0.45, b0 + 1.2, { c, l: L.plain }); S.F.bx(S.G, m + s*1.2 - 0.06, S.y0, b0, m + s*1.2 + 0.06, S.y0 + 1.1, b0 + 1.2, { c, l: L.plain }); S.F.col(S.C, m + s*0.95 - 0.3, 0, b0, m + s*0.95 + 0.3, S.y0 + 0.45, b0 + 1.2); S.F.col(S.C, m + s*1.2 - 0.06, 0, b0, m + s*1.2 + 0.06, S.y0 + 1.1, b0 + 1.2); } FURN.counter(S, m - 0.45, b0 + 0.1, m + 0.45, b0 + 1.1, 0x5a5a5a, 0xf0ece0, 0.75); },
    rack(S, a0, b, a1, cols) { S.F.bx(S.G, a0, S.y0 + 1.5, b - 0.02, a1, S.y0 + 1.54, b + 0.02, { c: 0xc0c0c0, l: L.metal }); for (const a of [a0, a1]) S.F.bx(S.G, a - 0.02, S.y0, b - 0.02, a + 0.02, S.y0 + 1.54, b + 0.02, { c: 0xc0c0c0, l: L.metal });
      for (let x = a0 + 0.1; x < a1 - 0.1; x += 0.12) { const c = cols[Math.floor(S.r()*cols.length)], l = 0.7 + S.r()*0.5; S.F.bx(S.G, x, S.y0 + 1.5 - l, b - 0.22, x + 0.07, S.y0 + 1.48, b + 0.22, { c, l: L.stripe }); } S.F.col(S.C, a0, 0, b - 0.25, a1, 1.6, b + 0.25); },
    machine(S, a, b, w, d, hh, c, screen) { S.F.bx(S.G, a - w/2, S.y0, b - d/2, a + w/2, S.y0 + hh, b + d/2, { c, l: L.plain }); if (screen) S.F.bx(S.G, a - w*0.38, S.y0 + hh*0.6, b - d/2 - 0.01, a + w*0.38, S.y0 + hh*0.85, b - d/2, { c: screen, l: L.plain, e: 255 }); S.F.col(S.C, a - w/2, 0, b - d/2, a + w/2, hh, b + d/2); },
    case(S, a0, b0, a1, b1, goods) { S.F.bx(S.G, a0, S.y0, b0, a1, S.y0 + 0.85, b1, { c: 0x3a2a24, l: L.wood }); S.F.bx(S.GL, a0, S.y0 + 0.85, b0, a1, S.y0 + 1.15, b1, { c: 0xd0e0e8, l: L.plain }); for (let x = a0 + 0.15; x < a1 - 0.1; x += 0.3) S.F.bx(S.G, x, S.y0 + 0.86, (b0 + b1)/2 - 0.05, x + 0.1, S.y0 + 0.92, (b0 + b1)/2 + 0.05, { c: goods[Math.floor(S.r()*goods.length)], l: L.plain, e: 30 }); S.F.col(S.C, a0, 0, b0, a1, 1.15, b1); },
    plant(S, a, b, s = 1) { const [x, z] = S.F.at(a, b); prim(S.G, 'cyl', x, S.y0, z, 0.22*s, 0.4*s, 0.22*s, 0, 0xa85a3a, L.plain); prim(S.G, 'ball', x, S.y0 + 0.7*s, z, 0.4*s, 0.55*s, 0.4*s, 0, 0x4a8a3a, L.grass); S.F.col(S.C, a - 0.22*s, 0, b - 0.22*s, a + 0.22*s, S.y0 + 0.4*s, b + 0.22*s); S.F.col(S.C, a - 0.3*s, S.y0 + 0.4*s, b - 0.3*s, a + 0.3*s, S.y0 + 1.1*s, b + 0.3*s); },
    rug(S, a0, b0, a1, b1, c) { S.F.bx(S.G, a0, S.y0, b0, a1, S.y0 + 0.035, b1, { c, l: L.carpet, skip: 4 }); },
    poster(S, a, b, y, c) { S.F.bx(S.G, a - 0.35, y - 0.5, b, a + 0.35, y + 0.5, b + 0.02, { c, l: L.plain, e: 20 }); },
  };
  const ROOMS = {
    shopGeneric(S) { FURN.counter(S, S.a0 + 0.5, S.b1 - 3, S.a0 + 3, S.b1 - 2.3); FURN.shelf(S, S.a1 - 0.6, S.b0 + 2, S.a1 - 0.1, S.b1 - 1.5); S.spots.push({ k: 'clerk', at: S.F.at(S.a0 + 1.7, S.b1 - 1.6) }); },
    diner(S) { FURN.counter(S, S.a0 + 0.6, S.b1 - 3.2, S.a1 - 0.6, S.b1 - 2.4, 0xd8d8d8, 0xe84a3a); for (let a = S.a0 + 1; a < S.a1 - 0.8; a += 1.0) FURN.stool(S, a, S.b1 - 3.7); for (let b = S.b0 + 1.6; b < S.b1 - 5; b += 2.2) FURN.booth(S, S.a1 - 3, b, S.a1 - 0.2, 0xd8383a); S.F.bx(S.G, S.a0 + 0.5, S.y0 + 1.6, S.b1 - 0.6, S.a1 - 0.5, S.y0 + 1.7, S.b1 - 0.3, { c: 0xb0b0b0, l: L.metal }); FURN.machine(S, S.a0 + 1.2, S.b1 - 1.2, 1, 0.8, 1.6, 0xe8e0c8, 0); S.spots.push({ k: 'clerk', at: S.F.at(S.mid, S.b1 - 1.6) }); for (let a = S.a0 + 1.5; a < S.a1 - 4; a += 2.5) FURN.table(S, a, S.b0 + 2.5, 0.4, 0xe8e0d0, 2, 0xd83a2a); },
    coffee(S) { FURN.counter(S, S.a0 + 1, S.b1 - 2.6, S.a1 - 2, S.b1 - 1.9, 0x5a3a2a, 0x3a2a24); FURN.machine(S, S.a0 + 2, S.b1 - 2.3, 0.7, 0.5, 1.5, 0xc0c0c0, 0); for (let a = S.a0 + 1.4; a < S.a1 - 1; a += 2.2) for (let b = S.b0 + 1.6; b < S.b1 - 4; b += 2.4) FURN.table(S, a, b, 0.38, 0x5a3a2a, 2, 0x2a4a3a); FURN.plant(S, S.a1 - 0.7, S.b0 + 0.8, 1.4); S.spots.push({ k: 'clerk', at: S.F.at(S.mid, S.b1 - 1.3) }); },
    pizza(S) { FURN.counter(S, S.a0 + 0.6, S.b1 - 2.8, S.a1 - 0.6, S.b1 - 2.1, 0xe8e0d0, 0x8a2a24); const [x, z] = S.F.at(S.mid, S.b1 - 0.9); box(S.G, x - 1.2, S.y0, z - 0.6, x + 1.2, S.y0 + 2.2, z + 0.6, { c: 0xb05a3a, l: L.brick }); sb(S.C, x - 1.2, 0, z - 0.6, x + 1.2, S.y0 + 2.2, z + 0.6); box(S.G, x - 0.5, S.y0 + 0.9, z - 0.62, x + 0.5, S.y0 + 1.4, z - 0.6, { c: 0xff8a2a, l: L.plain, e: 255 }); for (let a = S.a0 + 1.4; a < S.a1 - 1; a += 2.4) FURN.table(S, a, S.b0 + 2.5, 0.45, 0xd8483a, 3, 0x2a2a2a); S.spots.push({ k: 'clerk', at: S.F.at(S.mid + 1.5, S.b1 - 1.5) }); },
    bodega(S) { for (let a = S.a0 + 1.2; a < S.a1 - 1.6; a += 2.2) FURN.shelf(S, a, S.b0 + 1.6, a + 0.7, S.b1 - 3, 1.6, 4); FURN.counter(S, S.a0 + 0.4, S.b0 + 0.6, S.a0 + 1.0, S.b0 + 2.6); FURN.machine(S, S.a1 - 0.6, S.b1 - 1.5, 0.9, 0.7, 2.0, 0xe8ecf0, 0x9ad8ff); S.spots.push({ k: 'clerk', at: S.F.at(S.a0 + 0.7, S.b0 + 3.1) }); },
    comics(S) { for (const b of [S.b0 + 1.8, S.b0 + 4.2, S.b0 + 6.6]) if (b < S.b1 - 2) FURN.case(S, S.mid - 2, b, S.mid + 2, b + 0.8, [0xe84a3a, 0x3a8ae8, 0xf0d040, 0x40c060]); FURN.shelf(S, S.a0 + 0.1, S.b0 + 1, S.a0 + 0.5, S.b1 - 1, 2.2, 5); FURN.shelf(S, S.a1 - 0.5, S.b0 + 1, S.a1 - 0.1, S.b1 - 1, 2.2, 5); for (let a = S.a0 + 1; a < S.a1 - 0.5; a += 1.1) FURN.poster(S, a, S.b1 - 0.02, 2.4, [0xe84a3a, 0x3a6ad8, 0xf0c030, 0x8a3ad8][Math.floor(S.r()*4)]); FURN.counter(S, S.mid - 1.2, S.b1 - 2, S.mid + 1.2, S.b1 - 1.4); S.spots.push({ k: 'clerk', at: S.F.at(S.mid, S.b1 - 0.9) }); },
    books(S) { for (let b = S.b0 + 1.5; b < S.b1 - 2; b += 2.0) { FURN.shelf(S, S.a0 + 0.8, b, S.mid - 0.8, b + 0.45, 2.3, 6, [0x6a2a24, 0x2a3a5a, 0x3a5a3a, 0x8a6a3a, 0xd8c8a8]); FURN.shelf(S, S.mid + 0.8, b, S.a1 - 0.8, b + 0.45, 2.3, 6, [0x6a2a24, 0x2a3a5a, 0x3a5a3a, 0x8a6a3a, 0xd8c8a8]); } FURN.rug(S, S.mid - 0.8, S.b0 + 0.5, S.mid + 0.8, S.b1 - 0.5, 0x8a2a2a); S.spots.push({ k: 'clerk', at: S.F.at(S.mid, S.b1 - 1) }); },
    records(S) { for (let b = S.b0 + 1.6; b < S.b1 - 2; b += 2.2) FURN.counter(S, S.mid - 2.4, b, S.mid + 2.4, b + 0.8, 0x3a2a24, 0x2a2a2a, 0.9); for (let a = S.a0 + 0.8; a < S.a1 - 0.5; a += 0.9) FURN.poster(S, a, S.b1 - 0.02, 2.5, [0x2a2a2a, 0xe8d040, 0xd83a3a, 0x4a8ad8][Math.floor(S.r()*4)]); S.spots.push({ k: 'clerk', at: S.F.at(S.a1 - 1.2, S.b1 - 1.2) }); },
    electronics(S) { for (let a = S.a0 + 0.5; a < S.a1 - 0.6; a += 1.3) FURN.machine(S, a + 0.5, S.b1 - 0.4, 1.1, 0.12, 2.2, 0x1a1a1a, [0x4ab8ff, 0xff5a8a, 0x5aff8a, 0xffd04a][Math.floor(S.r()*4)]); for (let b = S.b0 + 1.8; b < S.b1 - 2.5; b += 2.2) FURN.case(S, S.mid - 1.6, b, S.mid + 1.6, b + 0.8, [0x1a1a1a, 0xc0c0c0, 0x3a3a3a]); S.spots.push({ k: 'clerk', at: S.F.at(S.a0 + 1, S.b0 + 1.5) }); },
    pharmacy(S) { for (let a = S.a0 + 1.2; a < S.a1 - 1.5; a += 2.3) FURN.shelf(S, a, S.b0 + 1.5, a + 0.6, S.b1 - 3.2, 1.7, 5, [0xffffff, 0xe84a4a, 0x4a8ae8, 0x5ac878]); FURN.counter(S, S.a0 + 0.6, S.b1 - 2.4, S.a1 - 0.6, S.b1 - 1.8, 0xf0f0f0, 0x3aa86a); S.spots.push({ k: 'clerk', at: S.F.at(S.mid, S.b1 - 1.2) }); },
    florist(S) { for (let i = 0; i < 14; i++) FURN.plant(S, S.a0 + 0.8 + S.r()*(S.a1 - S.a0 - 1.6), S.b0 + 1 + S.r()*(S.b1 - S.b0 - 3), 0.7 + S.r()*0.8); FURN.counter(S, S.mid - 1.5, S.b1 - 1.8, S.mid + 1.5, S.b1 - 1.2, 0x8a6a4a); S.spots.push({ k: 'clerk', at: S.F.at(S.mid, S.b1 - 0.8) }); },
    barber(S) { for (let a = S.a0 + 1; a < S.a1 - 1; a += 1.8) { FURN.machine(S, a, S.b1 - 1.2, 0.7, 0.7, 1.1, 0xc83a2a, 0); S.F.bx(S.G, a - 0.5, S.y0 + 1.2, S.b1 - 0.05, a + 0.5, S.y0 + 2.2, S.b1, { c: 0xd0e8f0, l: L.plain, e: 60 }); } for (let a = S.a0 + 1; a < S.a1 - 1; a += 1.2) FURN.chair(S, a, S.b0 + 1.2, 0x2a2a2a); S.spots.push({ k: 'clerk', at: S.F.at(S.mid, S.b1 - 2) }); },
    laundry(S) { for (let a = S.a0 + 0.6; a < S.a1 - 0.6; a += 0.75) { FURN.machine(S, a + 0.35, S.b1 - 0.5, 0.7, 0.7, 0.9, 0xf0f0f0, 0); const [x, z] = S.F.at(a + 0.35, S.b1 - 0.86); prim(S.G, 'cyl', x, S.y0 + 0.45, z, 0.22, 0.02, 0.22, 0, 0x6a7a8a, L.plain); } for (let a = S.a0 + 1; a < S.a1 - 1; a += 1.5) FURN.chair(S, a, S.b0 + 1.2, 0xd8c040); FURN.counter(S, S.mid - 1.5, S.b0 + 3, S.mid + 1.5, S.b0 + 3.8, 0xe8e0d0); S.spots.push({ k: 'clerk', at: S.F.at(S.mid, S.b0 + 4.4) }); },
    gym(S) { const [x, z] = S.F.at(S.mid, (S.b0 + S.b1)/2); box(S.G, x - 2.6, S.y0, z - 2.6, x + 2.6, S.y0 + 0.5, z + 2.6, { c: 0x2a4a8a, l: L.plain }); for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) prim(S.G, 'cyl', x + p*2.5, S.y0 + 0.5, z + q*2.5, 0.07, 1.3, 0.07, 0, 0xd8d8d8, L.metal); for (const y of [1.0, 1.4]) { box(S.G, x - 2.5, S.y0 + y, z - 2.52, x + 2.5, S.y0 + y + 0.03, z - 2.48, { c: 0xd83a3a }); box(S.G, x - 2.5, S.y0 + y, z + 2.48, x + 2.5, S.y0 + y + 0.03, z + 2.52, { c: 0xd83a3a }); box(S.G, x - 2.52, S.y0 + y, z - 2.5, x - 2.48, S.y0 + y + 0.03, z + 2.5, { c: 0xd83a3a }); box(S.G, x + 2.48, S.y0 + y, z - 2.5, x + 2.52, S.y0 + y + 0.03, z + 2.5, { c: 0xd83a3a }); } sb(S.C, x - 2.6, 0, z - 2.6, x + 2.6, S.y0 + 0.5, z + 2.6);
      for (let a = S.a0 + 1; a < S.a1 - 1; a += 2) { const [px, pz] = S.F.at(a, S.b1 - 1); prim(S.G, 'cyl', px, S.y0 + 0.7, pz, 0.25, 1.2, 0.25, 0, 0x8a2a24, L.plain); box(S.G, px - 0.03, S.y0 + 1.9, pz - 0.03, px + 0.03, S.h, pz + 0.03, { c: 0x2a2a2a, l: L.metal }); } },
    arcade(S) { for (let a = S.a0 + 0.6; a < S.a1 - 0.6; a += 1.0) { FURN.machine(S, a + 0.4, S.b1 - 0.5, 0.75, 0.8, 1.85, [0x2a2aa8, 0xc82a5a, 0x1a8a5a, 0x8a2ac8][Math.floor(S.r()*4)], [0x5affff, 0xffff5a, 0xff5aff, 0x5aff5a][Math.floor(S.r()*4)]); } for (let a = S.a0 + 0.6; a < S.a1 - 0.6; a += 1.0) FURN.machine(S, a + 0.4, S.b0 + 3, 0.75, 0.8, 1.85, 0x2a2a3a, 0xff8a3a); S.spots.push({ k: 'clerk', at: S.F.at(S.a0 + 1, S.b0 + 1.2) }); },
    hardware(S) { for (let a = S.a0 + 1; a < S.a1 - 1.2; a += 2.0) FURN.shelf(S, a, S.b0 + 1.4, a + 0.8, S.b1 - 1.5, 2.4, 5, [0x8a8a8a, 0xd8a030, 0xc83a2a, 0x3a6a3a, 0x6a4a2a]); S.spots.push({ k: 'clerk', at: S.F.at(S.a0 + 0.8, S.b0 + 0.9) }); },
    jewelry(S) { FURN.case(S, S.a0 + 0.6, S.b0 + 1.5, S.a0 + 1.3, S.b1 - 1.5, [0xffd040, 0xe8e8ff, 0x4af0ff, 0xff4a8a]); FURN.case(S, S.a1 - 1.3, S.b0 + 1.5, S.a1 - 0.6, S.b1 - 1.5, [0xffd040, 0xe8e8ff, 0x4af0ff, 0xff4a8a]); FURN.case(S, S.mid - 1.5, S.b1 - 2, S.mid + 1.5, S.b1 - 1.3, [0xffd040, 0xe8e8ff]); FURN.rug(S, S.mid - 1, S.b0 + 0.5, S.mid + 1, S.b1 - 2.5, 0x3a1a4a); S.spots.push({ k: 'clerk', at: S.F.at(S.mid, S.b1 - 0.8) }); },
    bakery(S) { FURN.case(S, S.a0 + 0.6, S.b1 - 2.4, S.a1 - 0.6, S.b1 - 1.6, [0xd89a5a, 0xc8803a, 0xf0d8a8, 0xa86a3a]); FURN.shelf(S, S.a0 + 0.6, S.b1 - 0.6, S.a1 - 0.6, S.b1 - 0.1, 2.0, 4, [0xd89a5a, 0xc8803a, 0xf0d8a8]); for (let a = S.a0 + 1.4; a < S.a1 - 1; a += 2.4) FURN.table(S, a, S.b0 + 1.8, 0.4, 0xf0e8e0, 2, 0x5a8ab8); S.spots.push({ k: 'clerk', at: S.F.at(S.mid, S.b1 - 1.1) }); },
    tailor(S) { for (let b = S.b0 + 1.5; b < S.b1 - 2; b += 1.8) { FURN.rack(S, S.a0 + 0.8, b, S.mid - 0.6, [0x2a2a3a, 0x3a3a4a, 0x6a5a4a, 0x1a1a1a, 0x8a2a2a]); FURN.rack(S, S.mid + 0.6, b, S.a1 - 0.8, [0x2a3a5a, 0xd8d0c0, 0x4a4a4a]); } S.spots.push({ k: 'clerk', at: S.F.at(S.mid, S.b1 - 1) }); },
    toys(S) { for (let a = S.a0 + 1; a < S.a1 - 1.2; a += 2.2) FURN.shelf(S, a, S.b0 + 1.5, a + 0.8, S.b1 - 2, 1.8, 4, [0xff4a4a, 0x4aa8ff, 0xffd84a, 0x4ad86a, 0xff8ad8]); const [x, z] = S.F.at(S.mid, S.b1 - 1.2); prim(S.G, 'ball', x, S.y0 + 0.7, z, 0.7, 0.7, 0.7, 0, 0xa86a3a, L.carpet); prim(S.G, 'ball', x, S.y0 + 1.7, z, 0.45, 0.45, 0.45, 0, 0xa86a3a, L.carpet); sb(S.C, x - 0.55, 0, z - 0.55, x + 0.55, S.y0 + 1.3, z + 0.55); sb(S.C, x - 0.35, S.y0 + 1.3, z - 0.35, x + 0.35, S.y0 + 2.1, z + 0.35); S.spots.push({ k: 'clerk', at: S.F.at(S.a0 + 1, S.b1 - 1) }); },
    pawn(S) { FURN.case(S, S.a0 + 0.6, S.b1 - 2.2, S.a1 - 0.6, S.b1 - 1.5, [0xffd040, 0xc0c0c0, 0x2a2a2a]); FURN.shelf(S, S.a0 + 0.1, S.b0 + 1, S.a0 + 0.5, S.b1 - 3, 2.4, 4, [0x8a6a4a, 0x3a3a3a, 0xc0c0c0, 0xd8a030]); for (let a = S.a0 + 1; a < S.a1 - 1; a += 1.4) FURN.poster(S, a, S.b1 - 0.02, 2.6, 0x8a6a3a); S.spots.push({ k: 'clerk', at: S.F.at(S.mid, S.b1 - 1.0) }); },
    noodles(S) { FURN.counter(S, S.a0 + 0.6, S.b1 - 2.6, S.a1 - 0.6, S.b1 - 2.0, 0x3a2a24, 0xd8b878); for (let a = S.a0 + 1; a < S.a1 - 0.8; a += 0.9) FURN.stool(S, a, S.b1 - 3.1, 0x2a2a2a); for (let a = S.a0 + 1; a < S.a1 - 0.5; a += 1.5) { const [x, z] = S.F.at(a, S.b0 + 1); prim(S.G, 'ball', x, S.h - 0.9, z, 0.28, 0.35, 0.28, 0, 0xff3a2a, L.plain, 255); } S.spots.push({ k: 'clerk', at: S.F.at(S.mid, S.b1 - 1.3) }); },
    bank(S) { FURN.counter(S, S.a0 + 0.8, S.b1 - 3.4, S.a1 - 0.8, S.b1 - 2.6, 0x6a4a30, 0xf0e8d8, 1.15); S.F.bx(S.GL, S.a0 + 0.8, S.y0 + 1.15, S.b1 - 3.05, S.a1 - 0.8, S.y0 + 2.2, S.b1 - 2.95, { c: 0xd0e0e8 }); S.F.col(S.C, S.a0 + 0.8, S.y0 + 1.15, S.b1 - 3.05, S.a1 - 0.8, S.y0 + 2.2, S.b1 - 2.95); const [x, z] = S.F.at(S.mid, S.b1 - 0.3); prim(S.G, 'cyl', x, S.y0 + 1.4, z - 0.0, 1.2, 0.25, 1.2, 0, 0xb8b8b0, L.metal); for (const a of [S.a0 + 1.4, S.a1 - 1.4]) { const [px, pz] = S.F.at(a, S.b0 + 2.5); prim(S.G, 'cyl', px, S.y0, pz, 0.35, S.h - 0.3, 0.35, 0, 0xf0e8d8, L.marble); sb(S.C, px - 0.35, 0, pz - 0.35, px + 0.35, S.h, pz + 0.35); } FURN.rug(S, S.mid - 1.2, S.b0 + 0.6, S.mid + 1.2, S.b1 - 3.6, 0x8a2a2a); S.spots.push({ k: 'clerk', at: S.F.at(S.mid, S.b1 - 2) }, { k: 'vault', at: S.F.at(S.mid, S.b1 - 0.8) }); },
    police(S) { FURN.counter(S, S.mid - 2.5, S.b1 - 3, S.mid + 2.5, S.b1 - 2.2, 0x5a5a5a, 0x3a4a6a, 1.2); for (let a = S.a0 + 1; a < S.a1 - 1; a += 1.0) FURN.chair(S, a, S.b0 + 1, 0x3a4a6a); FURN.poster(S, S.mid, S.b1 - 0.02, 2.4, 0x2a3a6a); S.spots.push({ k: 'clerk', at: S.F.at(S.mid, S.b1 - 1.4) }); },
    fire(S) { const [x, z] = S.F.at(S.mid, (S.b0 + S.b1)/2); box(S.G, x - 1.3, S.y0 + 0.4, z - 4, x + 1.3, S.y0 + 2.9, z + 4, { c: 0xd8282a, l: L.plain }); for (const s of [-1, 1]) for (const q of [-2.6, 2.6]) prim(S.G, 'cyl', x + s*1.3, S.y0 + 0.5, z + q, 0.5, 0.35, 0.5, 0, 0x1a1a1a, L.plain); box(S.G, x - 1.2, S.y0 + 2.9, z - 3.5, x + 1.2, S.y0 + 3.1, z + 3.5, { c: 0xc0c0c0, l: L.metal }); sb(S.C, x - 1.3, 0, z - 4, x + 1.3, 3.1, z + 4); },
    museum(S) { const [x, z] = S.F.at(S.mid, (S.b0 + S.b1)/2 + 1); box(S.G, x - 3, S.y0, z - 1.5, x + 3, S.y0 + 0.5, z + 1.5, { c: 0x5a4a3a, l: L.marble }); sb(S.C, x - 3, 0, z - 1.5, x + 3, 0.65, z + 1.5);
      // a dinosaur, all bones
      for (let i = 0; i < 16; i++) { const t = i/15, px = x - 3.2 + t*6.4, py = S.y0 + 2.4 + Math.sin(t*Math.PI)*0.9 - (t > 0.85 ? (t - 0.85)*6 : 0); prim(S.G, 'ball', px, py, z, 0.22, 0.18, 0.18, 0, 0xe8dcc0, L.plain); if (i > 3 && i < 12) prim(S.G, 'cyl', px, py - 1.0, z - 0.4, 0.03, 1.0, 0.03, 0.2, 0xe8dcc0, L.plain), prim(S.G, 'cyl', px, py - 1.0, z + 0.4, 0.03, 1.0, 0.03, -0.2, 0xe8dcc0, L.plain); }
      prim(S.G, 'ball', x + 3.6, S.y0 + 3.2, z, 0.6, 0.4, 0.35, 0, 0xe8dcc0, L.plain); for (const s of [-1, 1]) for (const q of [-1.4, 1.4]) prim(S.G, 'cyl', x + q, S.y0 + 0.5, z + s*0.4, 0.1, 1.6, 0.1, 0, 0xe8dcc0, L.plain);
      for (const a of [S.a0 + 1, S.a1 - 1]) for (let b = S.b0 + 2; b < S.b1 - 2; b += 4) FURN.case(S, a - 0.5, b, a + 0.5, b + 1.2, [0xd8c8a0, 0x8a6a4a, 0xc0a060]); },
    cinema(S) { FURN.counter(S, S.a0 + 0.6, S.b1 - 2.4, S.mid + 1, S.b1 - 1.6, 0x6a1a24, 0xd8b048); FURN.machine(S, S.a0 + 1.4, S.b1 - 0.6, 1.0, 0.8, 1.8, 0xf0d040, 0xfff0b0); for (let a = S.a0 + 1; a < S.a1 - 0.8; a += 1.3) FURN.poster(S, a, S.b0 + 0.32, 2.0, [0xd83a3a, 0x2a3a8a, 0xe8c040, 0x3a8a5a][Math.floor(S.r()*4)]); FURN.rug(S, S.mid - 1.5, S.b0 + 0.6, S.mid + 1.5, S.b1 - 0.6, 0xa81a2a); S.spots.push({ k: 'clerk', at: S.F.at(S.a0 + 1.6, S.b1 - 1.1) }); },
    hospital(S) { FURN.counter(S, S.mid - 3, S.b1 - 3, S.mid + 3, S.b1 - 2.3, 0xe8ecec, 0x3a8ab8, 1.1); for (let a = S.a0 + 1; a < S.a1 - 1; a += 0.9) FURN.chair(S, a, S.b0 + 1.4, 0x3a8ab8); for (let a = S.a0 + 1; a < S.a1 - 1; a += 0.9) FURN.chair(S, a, S.b0 + 2.6, 0x3a8ab8); S.spots.push({ k: 'clerk', at: S.F.at(S.mid, S.b1 - 1.6) }); },
    school(S) { for (let a = S.a0 + 1.4; a < S.a1 - 1; a += 1.6) for (let b = S.b0 + 1.6; b < S.b1 - 3; b += 1.6) { FURN.counter(S, a - 0.4, b - 0.3, a + 0.4, b + 0.3, 0x9a8a6a, 0xd8c8a0, 0.75); FURN.chair(S, a, b + 0.6, 0x3a5a8a); } S.F.bx(S.G, S.mid - 2.5, S.y0 + 0.9, S.b1 - 0.05, S.mid + 2.5, S.y0 + 2.3, S.b1, { c: 0x2a4a3a }); },
    tower(S) { FURN.counter(S, S.mid - 3, S.b1 - 4, S.mid + 3, S.b1 - 3.2, 0x3a3a3a, 0x1a1a1a, 1.1); for (const a of [S.a0 + 3, S.a1 - 3]) FURN.plant(S, a, S.b0 + 2, 1.8); for (let a = S.a0 + 2; a < S.a1 - 2; a += 3) { const [x, z] = S.F.at(a, S.b1 - 0.4); box(S.G, x - 0.8, S.y0, z - 0.1, x + 0.8, S.y0 + 2.6, z + 0.1, { c: 0xc8b070, l: L.metal, e: 30 }); sb(S.C, x - 0.8, 0, z - 0.1, x + 0.8, S.y0 + 2.6, z + 0.1); } S.spots.push({ k: 'clerk', at: S.F.at(S.mid, S.b1 - 2.6) }, { k: 'lift', at: S.F.at(S.mid, S.b1 - 1) }); },
    hotel(S) { ROOMS.tower(S); FURN.rug(S, S.mid - 2, S.b0 + 0.6, S.mid + 2, S.b1 - 5, 0x6a1a24); for (let a = S.a0 + 2; a < S.a1 - 2; a += 4) { FURN.chair(S, a, S.b0 + 3, 0x6a2a3a); FURN.chair(S, a + 1, S.b0 + 3, 0x6a2a3a); } },
    spire(S) { ROOMS.tower(S); const [x, z] = S.F.at(S.mid, (S.b0 + S.b1)/2 - 1); prim(S.G, 'cyl', x, S.y0, z, 1.6, 0.6, 1.6, 0, 0xc0c8d0, L.metal); prim(S.G, 'cone', x, S.y0 + 0.6, z, 0.6, 4, 0.6, 0, 0xd8e0e8, L.metal, 60); sb(S.C, x - 1.6, 0, z - 1.6, x + 1.6, 0.8, z + 1.6); },
    market(S) { for (let a = S.a0 + 2; a < S.a1 - 2; a += 4.5) for (let b = S.b0 + 2.5; b < S.b1 - 2; b += 4.5) { FURN.counter(S, a - 1.4, b - 0.6, a + 1.4, b + 0.6, 0x7a5a3a, 0x9a7a4a, 0.9); for (let k = 0; k < 8; k++) { const [x, z] = S.F.at(a - 1.2 + k*0.34, b); prim(S.G, 'ball', x, S.y0 + 1.0, z, 0.14, 0.12, 0.3, 0, [0xd83a2a, 0xf0c030, 0x6ab83a, 0xe88a2a][Math.floor(S.r()*4)], L.plain); } S.F.bx(S.G, a - 1.6, S.y0 + 2.4, b - 0.9, a + 1.6, S.y0 + 2.5, b + 0.9, { c: [0xd83a2a, 0x2a7a4a, 0xf0e0c0][Math.floor(S.r()*3)], l: L.stripe }); } S.spots.push({ k: 'clerk', at: S.F.at(S.mid, S.b0 + 3) }); },
    home(S) { /* a home's inside is the player's own: the game builds it (see THE HOMES) */ S.spots.push({ k: 'home', at: S.F.at(S.mid, (S.b0 + S.b1)/2), home: S.B.home }); },
  };
  // ---- the pavements: lamps, trees, benches, hydrants, bins, newspaper boxes and the lights at the corners ----
  function streetProps(G, C, b, r, spots, GL) {
    const e = BH - 1.1;   // a strip a metre in from the kerb
    for (const [ax, s] of [[0, -1], [0, 1], [1, -1], [1, 1]]) {
      for (let t = -BH + 4; t <= BH - 4; t += 2) {
        const x = ax ? b.cx + s*e : b.cx + t, z = ax ? b.cz + t : b.cz + s*e;
        if (holes.some(h => x > h.x0 - 1 && x < h.x1 + 1 && z > h.z0 - 1 && z < h.z1 + 1)) continue;
        if (b.d === 'park' && (t + 100) % 12 !== 4) continue;
        const k = ((t + BH) % 24 + 24) % 24, h0 = hash(Math.round(x), Math.round(z), 3);
        const LB = (u0, y0, v0, u1, y1, v1, o, col, gm = G) => { const X0 = ax ? x + s*v0 : x + u0, X1 = ax ? x + s*v1 : x + u1, Z0 = ax ? z + u0 : z + s*v0, Z1 = ax ? z + u1 : z + s*v1;
          const a = [Math.min(X0, X1), y0, Math.min(Z0, Z1), Math.max(X0, X1), y1, Math.max(Z0, Z1)]; if (o) box(gm, a[0], a[1], a[2], a[3], a[4], a[5], o); if (col) sb(C, a[0], a[1], a[2], a[3], a[4], a[5]); };
        if (k === 4) {   // a street lamp: a curved arm over the road. Its pool of light is drawn by the ground itself
          const ox = ax ? s*0.6 : 0, oz = ax ? 0 : s*0.6;
          prim(G, 'cyl', x, 0.15, z, 0.09, 6.2, 0.09, 0, 0x2a3034, L.metal); prim(G, 'cyl', x, 0.15, z, 0.16, 0.6, 0.16, 0, 0x2a3034, L.metal);
          box(G, x + Math.min(0, ox*2.6) - 0.05, 6.25, z + Math.min(0, oz*2.6) - 0.05, x + Math.max(0, ox*2.6) + 0.05, 6.35, z + Math.max(0, oz*2.6) + 0.05, { c: 0x2a3034, l: L.metal });
          box(G, x + ox*2.6 - 0.35, 6.05, z + oz*2.6 - 0.35, x + ox*2.6 + 0.35, 6.3, z + oz*2.6 + 0.35, { c: 0x2a3034, l: L.metal, bot: { c: 0xfff0c8, l: L.plain, e: 120 } });
          sb(C, x - 0.12, 0, z - 0.12, x + 0.12, 6.3, z + 0.12);
        } else if (k === 12 && b.d !== 'dock' && b.d !== 'ind' && h0 < 0.85) {   // a tree in an iron grate
          const sz = 1.6 + h0*1.4; box(G, x - 0.7, 0.15, z - 0.7, x + 0.7, 0.17, z + 0.7, { c: 0x2a2a2a, l: L.metal });
          tree(G, x, 0.15, z, sz, Math.floor(h0*1e6)); sb(C, x - 0.15, 0, z - 0.15, x + 0.15, 3.4, z + 0.15);
        } else if (k === 18) {
          const t2 = Math.floor(h0*7);
          if (t2 === 0) { prim(G, 'cyl', x, 0.15, z, 0.18, 0.6, 0.18, 0, 0xd8a020, L.metal); prim(G, 'ball', x, 0.75, z, 0.18, 0.14, 0.18, 0, 0xd8a020, L.metal); sb(C, x - 0.2, 0, z - 0.2, x + 0.2, 0.85, z + 0.2); }   // hydrant
          else if (t2 === 1) { box(G, x - 0.3, 0.15, z - 0.3, x + 0.3, 1.05, z + 0.3, { c: 0x2a5a3a, l: L.metal }); sb(C, x - 0.3, 0, z - 0.3, x + 0.3, 1.05, z + 0.3); }   // a bin
          else if (t2 === 2) {   // a bench, facing the road: slatted seat and back on two iron frames
            const wd = { c: 0x6a4a2a, l: L.wood }, ir = { c: 0x1c1c1e, l: L.metal };
            for (const v of [-0.4, -0.2, 0.0, 0.2]) LB(-0.9, 0.5, v, 0.9, 0.55, v + 0.17, wd);
            for (const y of [0.66, 0.84]) LB(-0.9, y, -0.46, 0.9, y + 0.14, -0.4, wd);
            for (const u of [-0.76, 0.71]) { LB(u, 0.15, -0.42, u + 0.05, 0.5, 0.36, ir); LB(u, 0.5, -0.48, u + 0.05, 1.0, -0.42, ir); }
            LB(-0.9, 0, -0.46, 0.9, 0.55, 0.37, null, true); LB(-0.9, 0.55, -0.48, 0.9, 1.0, -0.38, null, true); }
          else if (t2 === 3) { box(G, x - 0.25, 0.15, z - 0.22, x + 0.25, 1.15, z + 0.22, { c: [0xd83a2a, 0x2a5ad8, 0xe8c030][Math.floor(h0*30) % 3], l: L.metal }); box(G, x - 0.2, 0.9, z - 0.23, x + 0.2, 1.1, z + 0.23, { c: 0xe8e8e0, l: L.plain }); sb(C, x - 0.25, 0, z - 0.22, x + 0.25, 1.15, z + 0.22); spots.push({ k: 'paper', at: [x, z] }); }   // a newspaper box
          else if (t2 === 4) { prim(G, 'cyl', x, 0.15, z, 0.04, 1.2, 0.04, 0, 0x3a3a3a, L.metal); box(G, x - 0.1, 1.2, z - 0.08, x + 0.1, 1.5, z + 0.08, { c: 0x5a5a5a, l: L.metal }); sb(C, x - 0.1, 0, z - 0.1, x + 0.1, 1.5, z + 0.1); }   // a parking meter
          else if (t2 === 5) { box(G, x - 0.25, 0.15, z - 0.25, x + 0.25, 1.1, z + 0.25, { c: 0x2a4a8a, l: L.metal }); box(G, x - 0.28, 1.1, z - 0.28, x + 0.28, 1.25, z + 0.28, { c: 0x2a4a8a, l: L.metal }); sb(C, x - 0.25, 0, z - 0.25, x + 0.25, 1.25, z + 0.25); }   // a mailbox
          else {   // a bus shelter: a roof on four posts, frosted panes behind and at the ends, a lit advert, a bench inside. Open to the road
            const fr = { c: 0x2a3034, l: L.metal }, pane = { c: 0xc8dce4 };
            LB(-1.6, 2.3, -1.0, 1.6, 2.42, 1.0, { c: 0x2a3a3a, l: L.metal, top: { c: 0x4a5a5a, l: L.metal } }, true);
            LB(-1.52, 0.25, -1.0, 1.52, 2.3, -0.96, pane, true, GL); LB(-1.6, 0.25, -0.94, -1.56, 2.3, 0.35, pane, true, GL); LB(1.56, 0.25, -0.94, 1.6, 2.3, 0.35, pane, true, GL);
            for (const u of [-1.6, 1.54]) for (const v of [-1.0, 0.94]) LB(u, 0.15, v, u + 0.06, 2.3, v + 0.06, fr);
            LB(1.55, 0.7, -0.85, 1.555, 1.95, 0.2, { c: 0xf0e4c8, l: L.plain, e: 150 });
            LB(-1.2, 0.45, -0.92, 1.2, 0.5, -0.55, fr); LB(-1.2, 0, -0.92, 1.2, 0.5, -0.55, null, true);
            spots.push({ k: 'stop', at: [x, z] }); }
        }
      }
    }
    // traffic lights at this block's north-west corner; the corners' kerb ramps
    { const x = b.cx - BH + 0.8, z = b.cz - BH + 0.8; prim(G, 'cyl', x, 0.15, z, 0.1, 5.4, 0.1, 0, 0x2a2e30, L.metal); box(G, x - 0.05, 5.3, z - 0.05, x + 4.2, 5.45, z + 0.05, { c: 0x2a2e30, l: L.metal });
      box(G, x + 3.2, 4.4, z - 0.22, x + 3.6, 5.4, z + 0.22, { c: 0x1a1c1e, l: L.metal }); for (const [y, c] of [[5.15, 0xff3a2a], [4.85, 0xffc030], [4.55, 0x3aff7a]]) box(G, x + 3.18, y - 0.1, z - 0.1, x + 3.2, y + 0.1, z + 0.1, { c, l: L.plain, e: 200 });
      sb(C, x - 0.12, 0, z - 0.12, x + 0.12, 5.4, z + 0.12); }
  }
  function alley(G, C, b, r) {   // the service alley through the middle of the block: bins, crates, a puddle of lamp light
    const alongX = (b.bi + b.bj) % 2 === 0;
    for (let i = 0; i < 6; i++) { const t = -LOT + 6 + r()*(2*LOT - 12), [x, z] = alongX ? [b.cx + t, b.cz + (r() < 0.5 ? -2 : 2)] : [b.cx + (r() < 0.5 ? -2 : 2), b.cz + t], k = r();
      if (k < 0.4) { const w = alongX ? 1.8 : 1.1, d = alongX ? 1.1 : 1.8; box(G, x - w/2, 0.15, z - d/2, x + w/2, 1.3, z + d/2, { c: [0x2a5a3a, 0x3a4a6a, 0x5a3a2a][Math.floor(r()*3)], l: L.metal }); box(G, x - w/2 - 0.05, 1.3, z - d/2 - 0.05, x + w/2 + 0.05, 1.38, z + d/2 + 0.05, { c: 0x1a1a1a, l: L.metal }); sb(C, x - w/2, 0, z - d/2, x + w/2, 1.38, z + d/2); }
      else if (k < 0.75) { for (let j = 0; j < 1 + Math.floor(r()*3); j++) { const s = 0.5 + r()*0.4, y = 0.15 + j*0.55; box(G, x - s/2 + j*0.1, y, z - s/2, x + s/2 + j*0.1, y + 0.55, z + s/2, { c: 0x9a7a4a, l: L.wood }); sb(C, x - s/2 + j*0.1, 0, z - s/2, x + s/2 + j*0.1, y + 0.55, z + s/2); } }
      else { prim(G, 'ball', x, 0.15, z, 0.4, 0.45, 0.4, r()*6, 0x1a1a1a, L.plain); sb(C, x - 0.35, 0, z - 0.35, x + 0.35, 0.55, z + 0.35); }
    }
  }
  function plaza(G, C, b, r) {   // squares: paving, a fountain or a statue, benches round it
    const x = b.cx, z = b.cz + (b.sp === 'hall' ? 16 : 0);
    if (b.sp === 'stadium') return stadium(G, C, b);
    box(G, x - 26, 0.15, z - 26, x + 26, 0.17, z + 26, { c: 0xd8ccb8, l: L.cobble, skip: 4 });
    if (b.sp !== 'clock') { prim(G, 'cyl', x, 0.15, z, 5, 0.7, 5, 0, 0xd8d0c0, L.ashlar); prim(G, 'cyl', x, 0.3, z, 4.6, 0.5, 4.6, 0, 0x5a8aa8, L.plain, 0); prim(G, 'cyl', x, 0.15, z, 0.8, 2.6, 0.8, 0, 0xd8d0c0, L.ashlar); prim(G, 'ball', x, 2.9, z, 0.9, 0.5, 0.9, 0, 0xd8d0c0, L.ashlar); sb(C, x - 5, 0, z - 5, x + 5, 0.85, z + 5); }
    for (let i = 0; i < 8; i++) { const a = i/8*Math.PI*2, bx2 = x + Math.cos(a)*12, bz2 = z + Math.sin(a)*12; rbox(G, bx2, 0.15, bz2, 2, 0.5, 0.6, -a, 0x6a4a2a, L.wood); sb(C, bx2 - 0.7, 0, bz2 - 0.7, bx2 + 0.7, 0.65, bz2 + 0.7); }
    for (let i = 0; i < 4; i++) { const a = i/4*Math.PI*2 + 0.4, tx = x + Math.cos(a)*19, tz = z + Math.sin(a)*19; tree(G, tx, 0.15, tz, 2.4, i + b.id*10); sb(C, tx - 0.2, 0, tz - 0.2, tx + 0.2, 3.6, tz + 0.2); }
    if (b.sp === 'hall') { // a hero's statue in front of city hall. Nobody remembers who
      box(G, x - 1.6, 0.15, z - 1.6 - 12, x + 1.6, 2.6, z + 1.6 - 12, { c: 0xd8d0c0, l: L.ashlar }); const sz = z - 12; prim(G, 'cyl', x, 2.6, sz, 0.35, 2.0, 0.35, 0, 0x5a8a7a, L.metal); prim(G, 'ball', x, 4.9, sz, 0.32, 0.38, 0.32, 0, 0x5a8a7a, L.metal); prim(G, 'cyl', x - 0.55, 4.0, sz, 0.12, 1.4, 0.12, 0, 0x5a8a7a, L.metal); prim(G, 'cone', x, 2.8, sz + 0.25, 0.9, 2.2, 0.2, 0, 0x4a7a6a, L.metal); sb(C, x - 1.6, 0, sz - 1.6, x + 1.6, 5.3, sz + 1.6);
      for (let i = 0; i < 9; i++) box(G, x - 12 + i*0.01, 0.15 + i*0.18, z - 30 + 2 - i*0.45, x + 12, 0.33 + i*0.18, z - 30 + 2.45 - i*0.45 + 0.4, { c: 0xe8e0d0, l: L.ashlar }); for (let i = 0; i < 9; i++) sb(C, x - 12, 0, z - 28 - i*0.45, x + 12, 0.33 + i*0.18, z - 27.55 - i*0.45);
      for (let i = 0; i < 6; i++) { const px = x - 15 + i*6; prim(G, 'cyl', px, 1.8, b.cz - 3, 0.8, 18, 0.8, 0, 0xf0ece0, L.marble); sb(C, px - 0.8, 0, b.cz - 3.8, px + 0.8, 20, b.cz - 2.2); } }
  }
  function stadium(G, C, b) {
    const x = b.cx, z = b.cz;
    box(G, x - 24, 0.15, z - 16, x + 24, 0.2, z + 16, { c: 0x4a9a3a, l: L.grass, skip: 4 });
    for (let i = 0; i < 10; i++) { const y = 0.6 + i*1.6, o = 25 + i*0.5; for (const [a, c2, d, e] of [[-o, -17 - i*0.5, o, -17 - i*0.5 + 0.8], [-o, 16.2 + i*0.5, o, 17 + i*0.5], [-o, -17, -o + 0.8, 17], [o - 0.8, -17, o, 17]]) { box(G, x + a, 0.15, z + c2, x + d, y, z + e, { c: i % 2 ? 0x2a5ab8 : 0xd8d8d8, l: L.conc }); sb(C, x + a, 0, z + c2, x + d, y, z + e); } }
    for (const [p, q] of [[-28, -20], [28, -20], [28, 20], [-28, 20]]) { prim(G, 'cyl', x + p, 0.15, z + q, 0.4, 30, 0.4, 0, 0xb0b0b0, L.metal); box(G, x + p - 2, 30, z + q - 0.4, x + p + 2, 32.5, z + q + 0.4, { c: 0x3a3a3a, l: L.metal, bot: { c: 0xffffff, l: L.plain, e: 140 } }); sb(C, x + p - 0.4, 0, z + q - 0.4, x + p + 0.4, 30, z + q + 0.4); sb(C, x + p - 2, 30, z + q - 0.4, x + p + 2, 32.5, z + q + 0.4); }
  }
  function downPlaza(G, C, b, r) {   // round the towers: granite paving, planters, a sculpture, benches
    for (let i = 0; i < 6; i++) { const x = b.cx + (r() - 0.5)*56, z = b.cz + (r() - 0.5)*56; if (b.bs.some(B => x > B.x0 - 2 && x < B.x1 + 2 && z > B.z0 - 2 && z < B.z1 + 2)) continue;
      const k = r(); if (k < 0.5) { box(G, x - 1.5, 0.15, z - 1.5, x + 1.5, 0.75, z + 1.5, { c: 0x8a8a88, l: L.marble }); prim(G, 'ball', x, 0.75, z, 1.3, 0.8, 1.3, 0, 0x4a8a3a, L.grass); tree(G, x, 0.75, z, 1.5, Math.floor(x*31 + z)); sb(C, x - 1.5, 0, z - 1.5, x + 1.5, 0.75, z + 1.5); }
      else if (k < 0.75) { rbox(G, x, 0.15, z, 2.4, 0.45, 0.7, r()*3, 0x8a8a88, L.marble); sb(C, x - 1.2, 0, z - 1.2, x + 1.2, 0.6, z + 1.2); }
      else { prim(G, 'ball', x, 2.5, z, 1.6, 1.6, 1.6, r()*3, [0xd83a2a, 0x2a6ad8, 0xe8c030][Math.floor(r()*3)], L.metal); prim(G, 'cyl', x, 0.15, z, 0.4, 1.2, 0.4, 0, 0x3a3a3a, L.metal); sb(C, x - 1.6, 0, z - 1.6, x + 1.6, 4.1, z + 1.6); } }
  }
  function parkProps(G, C, b, r) {
    for (let i = 0; i < 8; i++) { const x = b.cx + (r() - 0.5)*56, z = b.cz + (r() - 0.5)*56; rbox(G, x, 0.15, z, 2, 0.5, 0.6, r()*6, 0x6a4a2a, L.wood); sb(C, x - 0.7, 0, z - 0.7, x + 0.7, 0.65, z + 0.7); }
    // gravel paths crossing the park
    box(G, b.cx - BH, 0.15, b.cz - 1.5, b.cx + BH, 0.17, b.cz + 1.5, { c: 0xc8b898, l: L.dirt, skip: 4 }); box(G, b.cx - 1.5, 0.15, b.cz - BH, b.cx + 1.5, 0.17, b.cz + BH, { c: 0xc8b898, l: L.dirt, skip: 4 });
    if (b.bi === -3 && b.bj === -2) { // the bandstand
      const x = b.cx - 36, z = b.cz - 36; prim(G, 'cyl', x, 0.15, z, 6, 0.8, 6, 0, 0xe8e0d0, L.ashlar); for (let i = 0; i < 8; i++) { const a = i/8*Math.PI*2; prim(G, 'cyl', x + Math.cos(a)*5.4, 0.95, z + Math.sin(a)*5.4, 0.15, 3.4, 0.15, 0, 0xf0ece0, L.plain); sb(C, x + Math.cos(a)*5.4 - 0.15, 0, z + Math.sin(a)*5.4 - 0.15, x + Math.cos(a)*5.4 + 0.15, 4.3, z + Math.sin(a)*5.4 + 0.15); }
      prim(G, 'cone', x, 4.3, z, 6.6, 2.8, 6.6, 0, 0x3a6a5a, L.metal); sb(C, x - 6, 0, z - 6, x + 6, 0.95, z + 6); sb(C, x - 6.2, 4.3, z - 6.2, x + 6.2, 5.2, z + 6.2); sb(C, x - 3, 5.2, z - 3, x + 3, 6.4, z + 3); landmarks.push({ n: 'BANDSTAND', x, z, y: 9 }); }
  }
  function docks(G, C, b, r) {
    // a pier out into the bay: planks on piles. One of them carries the big wheel
    const x = b.cx + 14, z0 = SEA_Z, z1 = SEA_Z + (b.bi === -2 ? 90 : 46), w = b.bi === -2 ? 30 : 10;
    box(G, x - w/2, -0.6, z0, x + w/2, 0.15, z1, { c: 0x8a6a4a, l: L.wood, top: { c: 0x9a7a5a, l: L.wood } }); sb(C, x - w/2, -0.6, z0, x + w/2, 0.15, z1);
    for (let zz = z0 + 4; zz < z1; zz += 6) for (const s of [-1, 1]) prim(G, 'cyl', x + s*(w/2 - 0.3), -14, zz, 0.3, 14.2, 0.3, 0, 0x4a3a2a, L.wood);
    for (let zz = z0 + 2; zz < z1; zz += 3) for (const s of [-1, 1]) { prim(G, 'cyl', x + s*(w/2 - 0.15), 0.15, zz, 0.05, 1.0, 0.05, 0, 0xe8e8e0, L.plain); }
    for (const s of [-1, 1]) { box(G, x + s*(w/2 - 0.15) - 0.04, 1.0, z0, x + s*(w/2 - 0.15) + 0.04, 1.08, z1, { c: 0xe8e8e0, l: L.plain }); sb(C, x + s*(w/2 - 0.15) - 0.05, 0, z0, x + s*(w/2 - 0.15) + 0.05, 1.08, z1); }
    if (b.bi === -2) { // the wheel: forty metres of lights over the water
      const cz = z1 - 18, cy = 23; for (let i = 0; i < 24; i++) { const a = i/24*Math.PI*2, a2 = (i + 1)/24*Math.PI*2; const p = [x + 0, cy + Math.sin(a)*20, cz + Math.cos(a)*20], q = [x, cy + Math.sin(a2)*20, cz + Math.cos(a2)*20];
          const m = [(p[0] + q[0])/2, (p[1] + q[1])/2, (p[2] + q[2])/2], L2 = Math.hypot(q[1] - p[1], q[2] - p[2]); rboxX(G, m, L2, Math.atan2(q[1] - p[1], q[2] - p[2]), 0xe8e8f0);
          prim(G, 'cyl', x - 0.4, cy, cz, 0.06, 0.1, 0.06, 0, 0xffffff); prim(G, 'ball', p[0], p[1], p[2], 0.25, 0.25, 0.25, 0, [0xff4a4a, 0xffd84a, 0x4ad8ff, 0xff8ad8][i % 4], L.plain, 255);
          if (i % 3 === 0) { box(G, p[0] - 1.2, p[1] - 2.6, p[2] - 1, p[0] + 1.2, p[1] - 0.6, p[2] + 1, { c: [0xd83a3a, 0x3a8ad8, 0xe8c030, 0x3ab86a][i/3 % 4], l: L.metal }); } }
        for (const s of [-1, 1]) { rboxX(G, [x + s*2, cy/2, cz - 10], 24, Math.atan2(cy, 10), 0xd8d8e0); rboxX(G, [x + s*2, cy/2, cz + 10], 24, Math.atan2(cy, -10), 0xd8d8e0); }
        prim(G, 'cyl', x - 2.5, cy - 0.6, cz, 0.6, 1.2, 0.6, 0, 0xd8d8e0, L.metal); sb(C, x - 3, 0, cz - 11, x + 3, 2, cz + 11);
        landmarks.push({ n: 'THE BIG WHEEL', x, z: cz, y: 46 }); }
    // containers and a crane on the quay
    for (let i = 0; i < 5; i++) { const cx = b.cx - 30 + r()*20, cz = b.cz + 18 + r()*10, c = [0xc83a2a, 0x2a5a9a, 0x3a8a4a, 0xd8a030, 0x6a6a6a][Math.floor(r()*5)], st = 1 + Math.floor(r()*3); for (let k = 0; k < st; k++) { box(G, cx - 6, 0.15 + k*2.6, cz - 1.2, cx + 6, 0.15 + (k + 1)*2.6, cz + 1.2, { c, l: L.corr }); } sb(C, cx - 6, 0, cz - 1.2, cx + 6, 0.15 + st*2.6, cz + 1.2); }
    if (b.bi % 3 === 0) { const cx = b.cx + 25, cz = SEA_Z - 6; for (const [p, q] of [[-4, -4], [4, -4], [4, 4], [-4, 4]]) { box(G, cx + p - 0.4, 0.15, cz + q - 0.4, cx + p + 0.4, 28, cz + q + 0.4, { c: 0xe8b020, l: L.metal }); sb(C, cx + p - 0.4, 0, cz + q - 0.4, cx + p + 0.4, 28, cz + q + 0.4); } box(G, cx - 5, 28, cz - 26, cx + 5, 31, cz + 40, { c: 0xe8b020, l: L.metal }); box(G, cx - 3, 31, cz - 8, cx + 3, 35, cz + 2, { c: 0xd8d8d0, l: L.metal, w: 0 }); sb(C, cx - 5, 28, cz - 26, cx + 5, 31, cz + 40); }
  }
  function rboxX(G, m, len, ang, col) {   // a beam in the y-z plane, at angle ang from the z axis
    const c = rgb(col), ca = Math.cos(ang), sa = Math.sin(ang), hw = 0.18, P2 = (x, t, s) => [m[0] + x, m[1] + t*sa + s*ca, m[2] + t*ca - s*sa];
    const hl = len/2; for (const [a, b2, n] of [[[-hw, -hw], [-hw, hw], [-1, 0, 0]], [[hw, hw], [hw, -hw], [1, 0, 0]], [[-hw, hw], [hw, hw], [0, ca, -sa]], [[hw, -hw], [-hw, -hw], [0, -ca, sa]]]) quad(G, P2(a[0], -hl, a[1]), P2(b2[0], -hl, b2[1]), P2(b2[0], hl, b2[1]), P2(a[0], hl, a[1]), n, c, [L.metal, 0, 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  function yard(G, C, b, r) {   // the yards of the works: tanks, pipes, pallets
    for (let i = 0; i < 3; i++) { const x = b.cx + 14 + r()*14, z = b.cz - 20 + i*14, s = 3 + r()*2, th = 6 + r()*6; prim(G, 'cyl', x, 0.15, z, s, th, s, 0, [0xd8d8d0, 0xb8c0c8, 0xc8b8a0][Math.floor(r()*3)], L.metal); sbCyl(C, x, 0, z, s, th + 0.15); }
    box(G, b.cx - 30, 4, b.cz + 28, b.cx + 30, 4.6, b.cz + 28.6, { c: 0x8a8a88, l: L.metal }); sb(C, b.cx - 30, 4, b.cz + 28, b.cx + 30, 4.6, b.cz + 28.6);
  }
  // ---- stairs down to the subway, under their own little roof ----
  function stairsDown(G, C, h) {
    const n = 24, run = (h.z1 - h.z0)/n, drop = (0.15 - SUB.y0)/n;   // 24 steps from the pavement to the platform
    for (let i = 0; i < n; i++) { const z0 = h.z0 + i*run, y = 0.15 - (i + 1)*drop; box(G, h.x0, y - 0.3, z0, h.x1, y, z0 + run + 0.02, { c: 0xb8b4ac, l: L.conc, top: { c: 0xd8d4cc, l: L.tile } }); sb(C, h.x0, y - 0.3, z0, h.x1, y, z0 + run); }
    for (const x of [h.x0 - 0.2, h.x1]) { box(G, x, SUB.y0, h.z0 - 0.2, x + 0.2, 1.1, h.z1, { c: 0x2a4a3a, l: L.tile }); sb(C, x, SUB.y0, h.z0 - 0.2, x + 0.2, 1.1, h.z1); }
    box(G, h.x0 - 0.2, -2.6, h.z0 - 0.2, h.x1 + 0.2, 1.1, h.z0, { c: 0x2a4a3a, l: L.tile }); sb(C, h.x0 - 0.2, -0.4, h.z0 - 0.2, h.x1 + 0.2, 1.1, h.z0);
    // the green iron entrance arch and its globe lamps
    for (const x of [h.x0 - 0.1, h.x1 + 0.1]) { prim(G, 'cyl', x, 0.15, h.z0, 0.08, 2.6, 0.08, 0, 0x2a5a3a, L.metal); prim(G, 'ball', x, 2.85, h.z0, 0.22, 0.22, 0.22, 0, 0x8aff9a, L.plain, 255); sb(C, x - 0.1, 0, h.z0 - 0.1, x + 0.1, 3.05, h.z0 + 0.1); }
  }
  // ---- the subway itself: built once, it isn't a block ----
  function subway() {
    const G = GB(), C = [], { x0, x1, z0, z1, y0, y1, hall, hw } = SUB;
    const walls = (a, b, half) => { box(G, -half - 0.4, y0, a, -half, y1, b, { c: 0xd8d0b8, l: L.tile }); box(G, half, y0, a, half + 0.4, y1, b, { c: 0xd8d0b8, l: L.tile }); sb(C, -half - 0.4, y0, a, -half, y1, b); sb(C, half, y0, a, half + 0.4, y1, b); };
    let z = z0; const st = stations.map(s => [s.z - hall/2, s.z + hall/2, s]);
    for (const [a, b, s] of st) {
      // the tunnel up to this station
      if (a > z) { walls(z, a, (x1 - x0)/2); box(G, -7, y0 - 0.4, z, 7, y0, a, { c: 0x5a5650, l: L.conc }); sb(C, -7, y0 - 0.4, z, 7, y0, a); box(G, -7, y1, z, 7, y1 + 0.4, a, { c: 0x6a6660, l: L.conc, skip: 8 }); sb(C, -7, y1, z, 7, y1 + 0.4, a); }
      // the station hall: two platforms with the tracks between, tiled walls with the station's name on them
      walls(a, b, hw); box(G, -hw, y0 - 0.4, a, hw, y0, b, { c: 0x5a5650, l: L.conc }); sb(C, -hw, y0 - 0.4, a, hw, y0, b);
      for (const sx of [-1, 1]) { box(G, sx < 0 ? -hw : 4.6, y0, a, sx < 0 ? -4.6 : hw, y0 + 1.1, b, { c: 0xc8c0b0, l: L.conc, top: { c: 0xb8b0a0, l: L.tile } }); sb(C, sx < 0 ? -hw : 4.6, y0, a, sx < 0 ? -4.6 : hw, y0 + 1.1, b); box(G, sx < 0 ? -4.9 : 4.6, y0 + 1.1, a, sx < 0 ? -4.6 : 4.9, y0 + 1.11, b, { c: 0xf0d030, l: L.plain }); }
      const ceil = []; ceil.push([-hw, a, hw, b]);
      for (const h of holes) if (Math.abs((h.z0 + h.z1)/2 - s.z) < 1) for (let i = ceil.length - 1; i >= 0; i--) { const [p, q, r2, t] = ceil[i]; if (h.x1 <= p || h.x0 >= r2) continue; ceil.splice(i, 1); if (h.x0 > p) ceil.push([p, q, h.x0, t]); if (h.x1 < r2) ceil.push([h.x1, q, r2, t]); ceil.push([Math.max(p, h.x0), q, Math.min(r2, h.x1), h.z0]); ceil.push([Math.max(p, h.x0), h.z1, Math.min(r2, h.x1), t]); }
      for (const [p, q, r2, t] of ceil) { box(G, p, y1, q, r2, y1 + 0.4, t, { c: 0xe8e4d8, l: L.plain, skip: 8, bot: { c: 0xe8e4d8, l: L.panel } }); sb(C, p, y1, q, r2, y1 + 0.4, t); }
      for (let zz = a + 4; zz < b - 2; zz += 8) for (const sx of [-1, 1]) { box(G, sx*8.8 - 0.2, y1 - 0.1, zz - 1.5, sx*8.8 + 0.2, y1 - 0.02, zz + 1.5, { c: 0xffffff, l: L.plain, e: 255 }); prim(G, 'cyl', sx*7, y0 + 1.1, zz + 4, 0.25, y1 - y0 - 1.1, 0.25, 0, 0x2a5a3a, L.metal); sb(C, sx*7 - 0.25, y0, zz + 3.75, sx*7 + 0.25, y1, zz + 4.25); }
      s.sign = [a, b]; z = b;
    }
    if (z1 > z) { walls(z, z1, (x1 - x0)/2); box(G, -7, y0 - 0.4, z, 7, y0, z1, { c: 0x5a5650, l: L.conc }); sb(C, -7, y0 - 0.4, z, 7, y0, z1); box(G, -7, y1, z, 7, y1 + 0.4, z1, { c: 0x6a6660, l: L.conc, skip: 8 }); sb(C, -7, y1, z, 7, y1 + 0.4, z1); }
    box(G, -7, y0, z0 - 0.4, 7, y1, z0, { c: 0x5a5650, l: L.conc }); sb(C, -7, y0, z0 - 0.4, 7, y1, z0); box(G, -7, y0, z1, 7, y1, z1 + 0.4, { c: 0x5a5650, l: L.conc }); sb(C, -7, y0, z1, 7, y1, z1 + 0.4);
    // the rails, and lamps along the tunnel walls
    for (const tx of [-2.3, 2.3]) for (const o of [-0.72, 0.72]) box(G, tx + o - 0.04, y0, z0, tx + o + 0.04, y0 + 0.16, z1, { c: 0x8a8a8a, l: L.metal });
    for (let zz = z0 + 10; zz < z1; zz += 20) for (const sx of [-1, 1]) box(G, sx*6.95 - 0.05, y1 - 1.4, zz - 0.3, sx*6.95 + 0.05, y1 - 1.2, zz + 0.3, { c: 0xffe8b0, l: L.plain, e: 255 });
    return { g: pack(G, false), boxes: new Float32Array(C) };
  }
  // ---- the big things out of town: the bridge, the cape and its lighthouse, the hills ----
  function outskirts() {
    const G = GB(), C = [];
    // the cape: a rocky headland east of the docks, and the lighthouse at its end
    box(G, 560, -14, SEA_Z, 760, 0.6, 720, { c: 0x8a8a7a, l: L.dirt, top: { c: 0x7a9a5a, l: L.grass } }); sb(C, 560, -14, SEA_Z, 760, 0.6, 720);
    { const x = 700, z = 660; prim(G, 'cyl', x, 0.6, z, 5, 26, 5, 0, 0xf0ece4, L.stucco); for (const y of [6, 14, 22]) prim(G, 'cyl', x, 0.6 + y, z, 5.05, 3, 5.05, 0, 0xc82a24, L.plain); prim(G, 'cyl', x, 26.6, z, 3.4, 3, 3.4, 0, 0xfff4c0, L.plain, 255); prim(G, 'cone', x, 29.6, z, 3.8, 3, 3.8, 0, 0x2a2a2a, L.metal); box(G, x - 5.5, 26.4, z - 5.5, x + 5.5, 26.6, z + 5.5, { c: 0x2a2a2a, l: L.metal }); sb(C, x - 4, 0, z - 4, x + 4, 26.6, z + 4); sb(C, x - 5.5, 26.4, z - 5.5, x + 5.5, 26.6, z + 5.5); landmarks.push({ n: 'CAPE LIGHT', x, z, y: 36 });
      box(G, x - 14, 0.6, z - 6, x - 6, 5, z + 2, { c: 0xf0ece4, l: L.stucco, w: 7 }); sb(C, x - 14, 0, z - 6, x - 6, 5, z + 2); prim(G, 'cone', x - 10, 5, z - 2, 5.6, 2.4, 4.4, Math.PI/4, 0x6a3a2a, L.roof); }
    // Fort Kestrel: an old star fort on an island in the bay, joined to town by the bridge
    box(G, -300, -14, 700, -180, 1.5, 880, { c: 0x8a8a7a, l: L.dirt, top: { c: 0x7a9a5a, l: L.grass } }); sb(C, -300, -14, 700, -180, 1.5, 880);
    { const fx = -240, fz = 800; for (const [a, b2, c2, d] of [[-30, -30, 30, -26], [-30, 26, 30, 30], [-30, -30, -26, 30], [26, -30, 30, 30]]) { box(G, fx + a, 1.5, fz + b2, fx + c2, 9, fz + d, { c: 0xa8a090, l: L.ashlar }); sb(C, fx + a, 1.5, fz + b2, fx + c2, 9, fz + d); }
      for (const [p, q] of [[-30, -30], [30, -30], [30, 30], [-30, 30]]) { prim(G, 'cyl', fx + p, 1.5, fz + q, 6, 10, 6, 0, 0xa8a090, L.ashlar); sb(C, fx + p - 5, 1.5, fz + q - 5, fx + p + 5, 11.5, fz + q + 5); }
      landmarks.push({ n: 'FORT KESTREL', x: fx, z: fz, y: 20 }); }
    // the bridge: a suspension bridge from the end of the avenue at the docks to the fort
    { const x = -240, za = SEA_Z, zb = 700, dy = 12; box(G, x - 9, dy - 1.2, za, x + 9, dy, zb, { c: 0x8a8a8a, l: L.conc, top: { c: 0x5a5a5a, l: L.asph } }); sb(C, x - 9, dy - 1.2, za, x + 9, dy, zb);
      for (const s of [-1, 1]) { box(G, x + s*8.6 - 0.2, dy, za, x + s*8.6 + 0.2, dy + 1.2, zb, { c: 0xc83a2a, l: L.metal }); sb(C, x + s*8.6 - 0.2, dy, za, x + s*8.6 + 0.2, dy + 1.2, zb); }
      const towers = [za + 60, zb - 60]; for (const tz of towers) for (const s of [-1, 1]) { box(G, x + s*9 - 1.2, -14, tz - 1.6, x + s*9 + 1.2, 72, tz + 1.6, { c: 0xc83a2a, l: L.metal }); sb(C, x + s*9 - 1.2, -14, tz - 1.6, x + s*9 + 1.2, 72, tz + 1.6); }
      for (const tz of towers) box(G, x - 9, 62, tz - 1.2, x + 9, 65, tz + 1.2, { c: 0xc83a2a, l: L.metal });
      // the cables: a sag between the towers, hangers down to the deck
      for (const s of [-1, 1]) { const pts = []; for (let i = 0; i <= 40; i++) { const t = i/40, zz = towers[0] + (towers[1] - towers[0])*t, y = 72 - 56*4*t*(1 - t); pts.push([x + s*9, y, zz]); }
        pts.unshift([x + s*9, dy + 1, za]); pts.push([x + s*9, dy + 1, zb]);
        for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1], m = [(p[0] + q[0])/2, (p[1] + q[1])/2, (p[2] + q[2])/2]; rboxX(G, m, Math.hypot(q[1] - p[1], q[2] - p[2]), Math.atan2(q[1] - p[1], q[2] - p[2]), 0xc83a2a); if (i > 0 && i < pts.length - 2 && i % 2) box(G, p[0] - 0.05, dy, p[2] - 0.05, p[0] + 0.05, p[1], p[2] + 0.05, { c: 0xa83020, l: L.metal }); } }
      // the ramp down to the quay
      landmarks.push({ n: 'KESTREL BRIDGE', x, z: (za + zb)/2, y: 80 }); }
    // round the city: a low wooded ridge, so the edge of the world is hills, not nothing
    const r = rng(99);
    for (let i = 0; i < 90; i++) { const a = i/90*Math.PI*2, R = 900 + r()*260, x = Math.cos(a)*R*1.05, z = Math.sin(a)*R - 60; if (z > SEA_Z - 30) continue; const s = 90 + r()*130; prim(G, 'ball', x, -s*0.55, z, s*1.4, s, s*1.2, r()*6, [0x3e5634, 0x4a5c38, 0x55603e, 0x46583a][i % 4], L.grass, 0, 0, 200); }
    return { g: pack(G, false), boxes: new Float32Array(C) };
  }
  // the coarse solid shapes of the whole city, for everything you can bump into before its block has loaded
  function coarseBoxes() {
    const C = [];
    for (const B of buildings) shellBoxes(B, C);
    for (const b of blocks) { const parts = [[b.cx - BH, b.cz - BH, b.cx + BH, b.cz + BH]]; for (const h of holes) for (let i = parts.length - 1; i >= 0; i--) { const [a, c, d, e] = parts[i]; if (h.x1 <= a || h.x0 >= d || h.z1 <= c || h.z0 >= e) continue; parts.splice(i, 1); if (h.x0 > a) parts.push([a, c, h.x0, e]); if (h.x1 < d) parts.push([h.x1, c, d, e]); if (h.z0 > c) parts.push([Math.max(a, h.x0), c, Math.min(d, h.x1), h.z0]); if (h.z1 < e) parts.push([Math.max(a, h.x0), h.z1, Math.min(d, h.x1), e]); } for (const [a, c, d, e] of parts) C.push(a, -0.6, c, d, 0.15, e); }
    C.push(BI0*P - BH - 400, -14, SEA_Z, (BI1 + 1)*P + BH + 400, 0.15, SEA_Z + 3);
    return new Float32Array(C);
  }

  const API = { HOUSE_H, HOUSE_F, houseWin, P, RD, BH, LOT, SEA_Z, BI0, BI1, BJ0, BJ1, L, blocks, buildings, shops, homes, landmarks, stations, holes, names, SUB, ground, inHole, farMesh, roads, nearChunk, subway, outskirts, coarseBoxes, hash, rng, STY, ON };
  if (WORKER) WORKER.onmessage = e => { const c = nearChunk(e.data); const T = [c.boxes.buffer]; for (const g of [c.g, c.gl, c.gi]) T.push(g.p.buffer, g.q.buffer, g.c.buffer, g.m.buffer, g.u.buffer); WORKER.postMessage(c, T); };
  return API;
}
