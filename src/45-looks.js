// =====================================================================================================================
// ---------- the heroes of Cape Calloway, their suits, and everyone's street clothes ----------
// Ten heroes, each with three suits (lv: the renown level that unlocks it). c1 the main colour, c2 the second, c3 trim, c4 what glows.
// How each suit is painted onto the body is in 42-player.js (SUIT_PAINT).
// =====================================================================================================================
const HEROES = [
  { id: 'ms', name: 'MILLISECOND', power: 'SUPER SPEED', col: '#14a8a8', blurb: 'Your arm pushes fling you further and faster than anyone: push off the ground and walls at a speed nobody can follow. Punch both fists forward (grips held) to DASH.',
    suits: [{ n: 'TIDEWATER', lv: 1, c1: '#0f8a8a', c2: '#f2f4f0', c3: '#ff6a3a', c4: '#7afff0' }, { n: 'GRAPHITE', lv: 4, c1: '#2a2e34', c2: '#c8ccd2', c3: '#b6ff3a', c4: '#b6ff3a' }, { n: 'SUNSET', lv: 8, c1: '#e8642a', c2: '#2a1a3a', c3: '#ffd84a', c4: '#ffd84a' }] },
  { id: 'tj', name: 'SKYTHREAD', power: 'SWING LINES', col: '#7a4ad8', blurb: 'Point a hand and pull the trigger to shoot a line. Hold it to swing; squeeze the grip as well to reel in. Flick both open palms forward to throw a NET.',
    suits: [{ n: 'VIOLET KNOT', lv: 1, c1: '#4a2a8a', c2: '#1a1a24', c3: '#b8f040', c4: '#b8f040' }, { n: 'ASH', lv: 4, c1: '#6a6e76', c2: '#1a1c20', c3: '#ff8a2a', c4: '#ff8a2a' }, { n: 'REEF', lv: 8, c1: '#0e6a7a', c2: '#0a1a24', c3: '#ff7aa8', c4: '#ff7aa8' }] },
  { id: 'hn', name: 'HIGHNOON', power: 'FLIGHT & HEAT VISION', col: '#c86a30', blurb: 'Hold both triggers and push your fists the way you want to fly. Squeeze both grips with your hands down at your sides and look at something: HEAT VISION. Cup both hands at your mouth: FREEZE BREATH. Clap: a blinding FLASH.',
    suits: [{ n: 'SUNRISE', lv: 1, c1: '#e8e2d4', c2: '#b8562a', c3: '#2a2420', c4: '#ff5a2a', cape: '#b8562a', capeIn: '#7a3418' }, { n: 'ECLIPSE', lv: 4, c1: '#24222a', c2: '#c8a8e8', c3: '#141418', c4: '#ff5a2a', cape: '#3a2a5a', capeIn: '#1a1424' }, { n: 'HIGH DESERT', lv: 8, c1: '#d8b888', c2: '#2a6a6a', c3: '#3a2418', c4: '#ff5a2a', cape: '#2a6a6a', capeIn: '#1a4444' }] },
  { id: 'bp', name: 'LUMEN', power: 'LIGHT CONSTRUCTS', col: '#e83ac8', blurb: 'Hold the trigger and draw in the air: let go and it is built from solid light. A straight line is a BRIDGE, an upward stroke a rising PLATFORM, a downward stroke a WALL, a circle a SHIELD, a zigzag a HAMMER, a quick jab a flying FIST.',
    suits: [{ n: 'PRISM', lv: 1, c1: '#1a2050', c2: '#0a0c18', c3: '#2a1a10', c4: '#ff6ae0', g: '#ff4ad8' }, { n: 'SOLSTICE', lv: 4, c1: '#3a1a10', c2: '#140a08', c3: '#2a1a10', c4: '#ffb060', g: '#ff8a2a' }, { n: 'GLACIER', lv: 8, c1: '#e8eef4', c2: '#3a4a5a', c3: '#d8d0c0', c4: '#8af0ff', g: '#4ad8ff' }] },
  { id: 'cs', name: 'BRUTEFORCE', power: 'SUPER STRENGTH', col: '#e8742a', blurb: 'Squeeze the grip on anything heavy (a car, a dumpster, a girder) to lift it, and throw it. Raise both fists and bring them down to SLAM the ground. Crouch and spring up for a SUPER LEAP. Clap for a THUNDERCLAP.',
    suits: [{ n: 'MAGMA', lv: 1, c1: '#4a423c', c2: '#1e1a18', c3: '#141210', c4: '#ff7a20' }, { n: 'GLACIAL', lv: 4, c1: '#6a7a88', c2: '#1a2028', c3: '#101418', c4: '#7ae8ff' }, { n: 'QUARTZ', lv: 8, c1: '#d8ccd8', c2: '#3a2a4a', c3: '#2a2030', c4: '#ff5ad0' }] },
  { id: 'rx', name: 'REACTOR', power: 'ARMOUR & REPULSORS', col: '#2ac8c0', blurb: 'Hold both triggers and push your hands the way you want to fly on your thrusters. Hold one open hand out and pull its trigger: a REPULSOR blast from your palm. Squeeze both grips with your fists at your chest: CHEST BEAM.',
    suits: [{ n: 'TIDE MK I', lv: 1, c1: '#1e3a5a', c2: '#c8ccd0', c3: '#20262e', c4: '#7affd8' }, { n: 'BASALT MK II', lv: 4, c1: '#2a2a2e', c2: '#e8742a', c3: '#18181a', c4: '#ffb060' }, { n: 'PEARL MK III', lv: 8, c1: '#e8e4dc', c2: '#6a4a8a', c3: '#c8c0b0', c4: '#c8a0ff' }] },
  { id: 'sw', name: 'STORMWARDEN', power: 'HAMMER & LIGHTNING', col: '#e8c830', blurb: 'Squeeze the right grip to call your HAMMER to your hand. Swing hard and let go to THROW it; squeeze again and it flies back. Raise it above your head and pull the trigger to call LIGHTNING down where you look. Hold the trigger with the hammer out in front and it pulls you through the air.',
    suits: [{ n: 'SQUALL', lv: 1, c1: '#2a3a4a', c2: '#e8d040', c3: '#a8b8c8', c4: '#fff4a0', cape: '#3a5a7a', capeIn: '#22384c' }, { n: 'MONSOON', lv: 4, c1: '#1a3a2a', c2: '#8ae0ff', c3: '#c8d8d0', c4: '#c8f4ff', cape: '#2a5a4a', capeIn: '#143a2e' }, { n: 'HAILSTONE', lv: 8, c1: '#e4e8ee', c2: '#5a3ab8', c3: '#8a90a0', c4: '#d8c8ff', cape: '#5a3ab8', capeIn: '#3a2478' }] },
  { id: 'cx', name: 'CINDERSKULL', power: 'HELLFIRE', col: '#ff6a1a', blurb: 'Your head burns with hellfire. Pull a trigger and swing that arm to lash out with a flaming CHAIN. Hold an open hand out and squeeze its grip to pour out HELLFIRE.',
    suits: [{ n: 'EMBER', lv: 1, c1: '#2a2220', c2: '#4a2a1a', c3: '#8a8a8a', c4: '#ff6a1a' }, { n: 'COLDFIRE', lv: 4, c1: '#141a24', c2: '#1a2a3a', c3: '#7a8aa0', c4: '#3ad8ff' }, { n: 'VERDIGRIS', lv: 8, c1: '#1a2a24', c2: '#2a4a3a', c3: '#a8b890', c4: '#7aff5a' }] },
  { id: 'fb', name: 'FERALBLADE', power: 'CLAWS & HEALING', col: '#3a8a4a', blurb: 'Hold a hand\'s TRIGGER and GRIP together and its CLAWS come out: punches slash for three times the damage. You HEAL faster than anyone. Raise both clawed fists above your head and ROAR: everyone near you is stunned, and you hit twice as hard for a while.',
    suits: [{ n: 'THICKET', lv: 1, c1: '#2a5a3a', c2: '#e8e0c8', c3: '#c87a2a' }, { n: 'DUSK', lv: 4, c1: '#4a2a3a', c2: '#d8c8a8', c3: '#e8a040' }, { n: 'TUNDRA', lv: 8, c1: '#c8ccd0', c2: '#2a3038', c3: '#4ac8e8' }] },
  { id: 'sl', name: 'SIGHTLINE', power: 'OPTIC BLASTS', col: '#e84a8a', blurb: 'Touch the side of your goggles with a hand and pull that trigger: an OPTIC BLAST shoots where you look and bounces off what it hits. Both hands at your visor and both triggers: a WIDE BLAST. Blast the ground under you to launch yourself up.',
    suits: [{ n: 'ROSE', lv: 1, c1: '#e8e8ec', c2: '#2a2a30', c3: '#e84a8a', c4: '#ff3a8a' }, { n: 'NIGHTGLASS', lv: 4, c1: '#1a1c24', c2: '#5a5e6a', c3: '#4ae8c8', c4: '#3affd0' }, { n: 'MARIGOLD', lv: 8, c1: '#f0d8a0', c2: '#3a2a20', c3: '#d8501a', c4: '#ffa020' }] },
];
const HERO_BY = Object.fromEntries(HEROES.map(h => [h.id, h]));
// ----- street clothes: put together at the wardrobe, piece by piece. A top over your fur, a hat, glasses, and the colour of your fur -----
const WARD = {
  top: [['HOODIE', 0, '#3a4a6a'], ['HOODIE', 0, '#7a2a2a'], ['TEE', 1, '#e8e4da'], ['TEE', 1, '#2a2a2a'], ['JACKET', 2, '#5a3a24'], ['DENIM', 3, '#4a6a9a'], ['BLAZER', 4, '#22262e'], ['TRACK TOP', 5, '#1a6a4a'], ['SWEATER', 6, '#c8a040'], ['TANK', 7, '#e86a4a'], ['NO TOP', -1, '#000000']],
  hat: [['', 'NO HAT'], ['cap', 'CAP'], ['beanie', 'BEANIE'], ['phones', 'HEADPHONES'], ['bucket', 'BUCKET HAT']],
  hatC: ['#1a1a1e', '#c4392e', '#2a4ab0', '#e8e4da', '#2a6a3a', '#e0a020', '#7a3a8a'],
  glasses: [['', 'NO GLASSES'], ['glasses', 'GLASSES'], ['shades', 'SUNGLASSES']],
  fur: ['#6a6a70', '#7a4a2a', '#2a2224', '#b88a50', '#d8d4cc', '#c0602a', '#4a6a9a', '#8a3a8a'],
};
const civDefault = () => ({ top: Math.floor(Math.random()*10), hat: Math.floor(Math.random()*WARD.hat.length), hatC: Math.floor(Math.random()*WARD.hatC.length), glasses: Math.random() < 0.3 ? 1 + Math.floor(Math.random()*2) : 0, fur: Math.floor(Math.random()*4) });
const wardOf = (list, i) => list[((i | 0) % list.length + list.length) % list.length];
function civLook(c) {
  const t = wardOf(WARD.top, c.top);
  return { suit: false, fur: wardOf(WARD.fur, c.fur), top: t[1], c1: t[2], c2: '#efebe2', c3: '#c8c8c8', hat: wardOf(WARD.hat, c.hat)[0], hatC: wardOf(WARD.hatC, c.hatC), glasses: wardOf(WARD.glasses, c.glasses)[0] };
}
function heroLook(heroId, suitIx) {
  const H = HERO_BY[heroId] || HEROES[0], S = H.suits[suitIx] || H.suits[0];
  return { suit: true, hero: H.id, c1: S.c1, c2: S.c2 || S.c1, c3: S.c3 || '#dddddd', c4: S.c4 || '#ffffff', cape: S.cape || null, capeIn: S.capeIn || null };
}
// ----- the people of the city (not players): the crowd, the crooks, the people you rescue. Ordinary people, with legs -----
const HUMAN = {
  skin: ['#f1c9a5', '#e0ac7e', '#c68a62', '#a4683f', '#7a4a2a', '#53321e'],
  hair: [['S', 'SHORT'], ['L', 'LONG'], ['B', 'BUN'], ['', 'BUZZ'], ['cap', 'CAP']],
  hairC: ['#1a1210', '#3a2312', '#6a4020', '#b8823a', '#e0c070', '#9a9a9a', '#b03a2a', '#2a4ab0'],
  top: [['HOODIE', '#3a4a6a'], ['HOODIE', '#7a2a2a'], ['TEE', '#e8e4da'], ['TEE', '#2a2a2a'], ['JACKET', '#5a3a24'], ['DENIM', '#4a6a9a'], ['BLAZER', '#22262e'], ['TRACK TOP', '#1a6a4a'], ['SWEATER', '#c8a040'], ['TANK', '#e86a4a']],
  legs: [['JEANS', '#3a4a6a'], ['CHINOS', '#b8a070'], ['BLACK JEANS', '#202024'], ['SLACKS', '#3a3a40'], ['SHORTS', '#6a7a4a'], ['TRACK PANTS', '#1a1a1a']],
  shoes: ['#e8e8e8', '#202020', '#7a4a2a', '#c83a2a', '#3a6ad0'],
};
function humanLook(c) {
  const t = HUMAN.top[c.top % HUMAN.top.length], l = HUMAN.legs[c.legs % HUMAN.legs.length], h = HUMAN.hair[c.hair % HUMAN.hair.length];
  return { suit: false, skin: HUMAN.skin[c.skin % HUMAN.skin.length], hair: h[0] === 'cap' ? 'S' : h[0], head: h[0] === 'cap' ? 'cap' : '', gearC: t[1], hairC: HUMAN.hairC[c.hairC % HUMAN.hairC.length],
    c1: t[1], c2: l[1], c3: HUMAN.shoes[c.shoes % HUMAN.shoes.length], sleeves: t[0] === 'TEE' ? 'short' : t[0] === 'TANK' ? false : true, shorts: l[0] === 'SHORTS', pat: 0, c2b: '#e8e8e8' };
}
