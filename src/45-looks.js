// =====================================================================================================================
// ---------- the heroes of Cape Calloway, their suits, and everyone's street clothes ----------
// =====================================================================================================================
// lv: the renown level that unlocks a suit
const HEROES = [
  { id: 'ms', name: 'MILLISECOND', power: 'SUPER SPEED', col: '#e8342a', blurb: 'Your arm pushes fling you further and faster than anyone: push off the ground and walls like a gorilla, at a speed nobody can follow. Punch both fists forward (grips held) to DASH.',
    suits: [
      { n: 'REDLINE', lv: 1, c1: '#c41e26', c2: '#f2c21b', c3: '#f2c21b', pat: 3, emblem: 'bolt', embC: '#f2c21b', embBg: '#7a0e12', head: 'cowl', mask: 2, maskC: '#c41e26', gloves: 1, boots: 1, belt: 1, beltC: '#f2c21b' },
      { n: 'NIGHT SHIFT', lv: 4, c1: '#15171c', c2: '#2be0ff', c3: '#2be0ff', pat: 4, patGlow: 0.9, emblem: 'bolt', embC: '#2be0ff', embGlow: 1, head: 'cowl', mask: 2, maskC: '#15171c', gloves: 1, boots: 1, lensC: '#2be0ff' },
      { n: 'RETRO RACER', lv: 8, c1: '#f4efe4', c2: '#ef7a1a', c3: '#3a3a3a', pat: 2, emblem: 'bolt', embC: '#ef7a1a', head: 'goggle', hair: 'S', hairC: '#3a2312', lensC: '#ffb040', gloves: 1, boots: 1, belt: 1 } ] },
  { id: 'tj', name: 'TETHERJACK', power: 'SWING LINES', col: '#1f8fd6', blurb: 'Point a hand and pull the trigger to fire a line. Hold it to swing; pull the grip as well to reel in. Flick both palms forward to fire a NET.',
    suits: [
      { n: 'HARBOR BLUE', lv: 1, c1: '#0f3f8a', c2: '#20c0c8', c3: '#0b2350', pat: 1, emblem: 'hook', embC: '#20c0c8', head: 'helm', gearC: '#0f3f8a', lensC: '#e8fbff', gloves: 1, boots: 1, gaunt: 1 },
      { n: 'RIGGER', lv: 4, c1: '#e0761c', c2: '#3a3f44', c3: '#24282c', pat: 5, emblem: 'hook', embC: '#24282c', head: 'goggle', hair: 'B', hairC: '#1a1210', lensC: '#9ae8ff', gloves: 1, boots: 1, gaunt: 1, belt: 1, pads: 1, gearC: '#3a3f44' },
      { n: 'MIDNIGHT LINE', lv: 8, c1: '#2a1450', c2: '#d23cff', c3: '#120a22', pat: 4, patGlow: 0.6, emblem: 'hook', embC: '#d23cff', embGlow: 1, head: 'helm', gearC: '#120a22', lensC: '#d23cff', gloves: 1, boots: 1, gaunt: 1 } ] },
  { id: 'hn', name: 'HIGHNOON', power: 'FLIGHT', col: '#f0b020', blurb: 'Hold both triggers and push your fists the way you want to fly. Hold one palm out and squeeze the grip for a SOLAR BEAM. Clap for a blinding FLASH.',
    suits: [
      { n: 'DAYBREAK', lv: 1, c1: '#f5f1e6', c2: '#e2a412', c3: '#e2a412', pat: 3, emblem: 'sun', embC: '#e2a412', embBg: '#8a1a14', cape: '#b3201c', capeIn: '#e2a412', hair: 'S', hairC: '#d8b060', boots: 1, belt: 1, beltC: '#e2a412' },
      { n: 'ECLIPSE', lv: 4, c1: '#121212', c2: '#ff7a14', c3: '#ff7a14', pat: 4, patGlow: 0.8, emblem: 'sun', embC: '#ff7a14', embGlow: 1.2, cape: '#141414', capeIn: '#ff7a14', mask: 1, maskC: '#121212', hair: 'S', hairC: '#121212', boots: 1 },
      { n: 'SOLSTICE', lv: 8, c1: '#8ed0ff', c2: '#ffffff', c3: '#f0c040', pat: 5, emblem: 'sun', embC: '#f0c040', cape: '#ffffff', capeIn: '#8ed0ff', hair: 'L', hairC: '#f0d890', boots: 1, gloves: 1 } ] },
  { id: 'bp', name: 'BLUEPRINT', power: 'HARD-LIGHT CONSTRUCTS', col: '#2aa0ff', blurb: 'Hold the trigger and draw in the air: let go and it is built from solid light. A straight line is a BRIDGE, an upward stroke a rising PLATFORM, a downward stroke a WALL, a circle a SHIELD, a zigzag a HAMMER, a quick jab a flying FIST.',
    suits: [
      { n: 'DRAFTING', lv: 1, c1: '#123a7a', c2: '#3ad0ff', c3: '#0a1c3c', pat: 4, patGlow: 1, emblem: 'cube', embC: '#3ad0ff', embGlow: 1.4, mask: 1, maskC: '#0a1c3c', hair: 'S', hairC: '#2a1a10', gloves: 1, boots: 1, lensC: '#3ad0ff' },
      { n: 'GREENLIGHT', lv: 4, c1: '#0d2a18', c2: '#3aff8a', c3: '#0a1a10', pat: 4, patGlow: 1, emblem: 'cube', embC: '#3aff8a', embGlow: 1.4, mask: 1, maskC: '#0a1a10', hair: 'B', hairC: '#0e0a08', gloves: 1, boots: 1, lensC: '#3aff8a' },
      { n: 'ULTRAVIOLET', lv: 8, c1: '#f0eef8', c2: '#8a3aff', c3: '#2a1050', pat: 4, patGlow: 1, emblem: 'cube', embC: '#8a3aff', embGlow: 1.4, head: 'helm', gearC: '#f0eef8', lensC: '#b080ff', gloves: 1, boots: 1 } ] },
  { id: 'cs', name: 'CORNERSTONE', power: 'SUPER STRENGTH', col: '#a8743a', blurb: 'Squeeze the grip on anything heavy (a car, a dumpster, a girder) to lift it, and throw it. Raise both fists and bring them down to SLAM the ground. Crouch and spring up for a SUPER LEAP. Clap for a THUNDERCLAP.',
    suits: [
      { n: 'BEDROCK', lv: 1, c1: '#6a5a4a', c2: '#d88a2a', c3: '#3a3028', pat: 5, emblem: 'stone', embC: '#d88a2a', head: '', hair: 'S', hairC: '#1a1410', mask: 1, maskC: '#3a3028', gloves: 1, boots: 1, gaunt: 1, pads: 1, belt: 1, gearC: '#3a3028' },
      { n: 'GRANITE', lv: 4, c1: '#2e3238', c2: '#ff5a1a', c3: '#1a1c20', pat: 4, patGlow: 0.7, emblem: 'stone', embC: '#ff5a1a', embGlow: 1, head: 'helm', gearC: '#2e3238', lensC: '#ff7a3a', gloves: 1, boots: 1, gaunt: 1, pads: 1 },
      { n: 'MONUMENT', lv: 8, c1: '#ece6da', c2: '#c8a040', c3: '#8a7040', pat: 3, emblem: 'stone', embC: '#c8a040', cape: '#5a1a1a', capeIn: '#c8a040', hair: 'S', hairC: '#ece6da', gloves: 1, boots: 1, gaunt: 1, pads: 1, belt: 1, beltC: '#c8a040' } ] },
  { id: 'hw', name: 'HUSHWING', power: 'GLIDE & GADGETS', col: '#5a6470', blurb: 'Jump off anything high and spread your arms to GLIDE (tilt to steer, dive to speed up). Pull the trigger to fire a GRAPPLE that yanks you to where it lands. Throw a SMOKE pellet with a flick of the grip hand.',
    suits: [
      { n: 'NOCTURNE', lv: 1, c1: '#2a2d33', c2: '#16181c', c3: '#16181c', pat: 5, emblem: 'wing', embC: '#d8dde4', head: 'cowl', mask: 2, maskC: '#2a2d33', cape: '#16181c', capeIn: '#2a2d33', gloves: 1, boots: 1, gaunt: 1, belt: 1, beltC: '#c8a030' },
      { n: 'ASH', lv: 4, c1: '#8a8e94', c2: '#2a2c30', c3: '#2a2c30', pat: 1, emblem: 'wing', embC: '#f0d040', embBg: '#2a2c30', head: 'cowl', mask: 2, maskC: '#8a8e94', cape: '#2a2c30', capeIn: '#2a2c30', gloves: 1, boots: 1, gaunt: 1, belt: 1, beltC: '#f0d040' },
      { n: 'CRIMSON NIGHT', lv: 8, c1: '#5a0e14', c2: '#120a0a', c3: '#120a0a', pat: 2, emblem: 'wing', embC: '#ff3a2a', embGlow: 0.8, head: 'cowl', mask: 2, maskC: '#5a0e14', cape: '#120a0a', capeIn: '#5a0e14', gloves: 1, boots: 1, gaunt: 1, lensC: '#ff3a2a' } ] },
];
const HERO_BY = Object.fromEntries(HEROES.map(h => [h.id, h]));
// ----- street clothes: put together at the wardrobe, piece by piece -----
const WARD = {
  skin: ['#f1c9a5', '#e0ac7e', '#c68a62', '#a4683f', '#7a4a2a', '#53321e'],
  hair: [['S', 'SHORT'], ['L', 'LONG'], ['B', 'BUN'], ['', 'BUZZ'], ['cap', 'CAP']],
  hairC: ['#1a1210', '#3a2312', '#6a4020', '#b8823a', '#e0c070', '#9a9a9a', '#b03a2a', '#2a4ab0'],
  top: [['HOODIE', '#3a4a6a'], ['HOODIE', '#7a2a2a'], ['TEE', '#e8e4da'], ['TEE', '#2a2a2a'], ['JACKET', '#5a3a24'], ['DENIM', '#4a6a9a'], ['BLAZER', '#22262e'], ['TRACK TOP', '#1a6a4a'], ['SWEATER', '#c8a040'], ['TANK', '#e86a4a']],
  legs: [['JEANS', '#3a4a6a'], ['CHINOS', '#b8a070'], ['BLACK JEANS', '#202024'], ['SLACKS', '#3a3a40'], ['SHORTS', '#6a7a4a'], ['TRACK PANTS', '#1a1a1a']],
  shoes: ['#e8e8e8', '#202020', '#7a4a2a', '#c83a2a', '#3a6ad0'],
};
const civDefault = () => ({ skin: Math.floor(Math.random()*WARD.skin.length), hair: Math.floor(Math.random()*4), hairC: Math.floor(Math.random()*5), top: Math.floor(Math.random()*WARD.top.length), legs: Math.floor(Math.random()*4), shoes: Math.floor(Math.random()*WARD.shoes.length) });
function civLook(c) {
  const t = WARD.top[c.top % WARD.top.length], l = WARD.legs[c.legs % WARD.legs.length], h = WARD.hair[c.hair % WARD.hair.length];
  return { suit: false, skin: WARD.skin[c.skin % WARD.skin.length], hair: h[0] === 'cap' ? 'S' : h[0], head: h[0] === 'cap' ? 'cap' : '', gearC: t[1], hairC: WARD.hairC[c.hairC % WARD.hairC.length],
    c1: t[1], c2: l[1], c3: WARD.shoes[c.shoes % WARD.shoes.length], sleeves: t[0] === 'TEE' ? 'short' : t[0] === 'TANK' ? false : true, shorts: l[0] === 'SHORTS', pat: t[0] === 'TRACK TOP' ? 3 : t[0] === 'DENIM' ? 0 : 0, c2b: '#e8e8e8' };
}
function heroLook(heroId, suitIx, skin) {
  const H = HERO_BY[heroId] || HEROES[0], S = H.suits[suitIx] || H.suits[0];
  return { suit: true, skin: skin || '#c68a62', ...S, c2b: S.c2 };
}
