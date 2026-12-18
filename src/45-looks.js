// =====================================================================================================================
// ---------- the heroes of Cape Calloway, their suits, and everyone's street clothes ----------
// Ten heroes, each with three suits (lv: the renown level that unlocks it). c1 the main colour, c2 the second, c3 trim, c4 what glows.
// How each suit is painted onto the body is in 42-player.js (SUIT_PAINT).
// =====================================================================================================================
const HEROES = [
  { id: 'ms', name: 'MILLISECOND', power: 'SUPER SPEED', col: '#e8342a', blurb: 'Your arm pushes fling you further and faster than anyone: push off the ground and walls at a speed nobody can follow. Punch both fists forward (grips held) to DASH.',
    suits: [{ n: 'SCARLET', lv: 1, c1: '#b81c22', c2: '#2a0608', c3: '#f2c21b' }, { n: 'NIGHT SHIFT', lv: 4, c1: '#1a1c22', c2: '#0a0a10', c3: '#2be0ff' }, { n: 'GOLDRUSH', lv: 8, c1: '#d8a016', c2: '#5a1010', c3: '#c41e26' }] },
  { id: 'tj', name: 'SKYTHREAD', power: 'SWING LINES', col: '#d6283a', blurb: 'Point a hand and pull the trigger to shoot a line. Hold it to swing; squeeze the grip as well to reel in. Flick both open palms forward to throw a NET.',
    suits: [{ n: 'CLASSIC', lv: 1, c1: '#c8202c', c2: '#1a3a9a', c3: '#141418' }, { n: 'SHADOW SILK', lv: 4, c1: '#1a1a1e', c2: '#1a1a1e', c3: '#e8e8e8' }, { n: 'CRIMSON GOLD', lv: 8, c1: '#8a0e1a', c2: '#d8a020', c3: '#f0d060' }] },
  { id: 'hn', name: 'HIGHNOON', power: 'FLIGHT & HEAT VISION', col: '#2a5ad8', blurb: 'Hold both triggers and push your fists the way you want to fly. Squeeze both grips with your hands down at your sides and look at something: HEAT VISION. Cup both hands at your mouth: FREEZE BREATH. Clap: a blinding FLASH.',
    suits: [{ n: 'DAYSTAR', lv: 1, c1: '#1f4fbf', c2: '#c8202a', c3: '#141418', cape: '#b3201c', capeIn: '#8a1814' }, { n: 'MIDNIGHT SUN', lv: 4, c1: '#17181e', c2: '#9a9aa4', c3: '#141418', cape: '#141418', capeIn: '#2a2a30' }, { n: 'SOLAR FLARE', lv: 8, c1: '#f2efe6', c2: '#e2a412', c3: '#d8b060', cape: '#e2a412', capeIn: '#f2efe6' }] },
  { id: 'bp', name: 'LUMEN', power: 'LIGHT CONSTRUCTS', col: '#2ad06a', blurb: 'Hold the trigger and draw in the air: let go and it is built from solid light. A straight line is a BRIDGE, an upward stroke a rising PLATFORM, a downward stroke a WALL, a circle a SHIELD, a zigzag a HAMMER, a quick jab a flying FIST.',
    suits: [{ n: 'EMERALD', lv: 1, c1: '#12a04a', c2: '#101412', c3: '#2a1a10', c4: '#d8ffe4', g: '#3aff8a' }, { n: 'AMBER WATCH', lv: 4, c1: '#e09a12', c2: '#141010', c3: '#2a1a10', c4: '#fff0b0', g: '#ffb020' }, { n: 'VIOLET', lv: 8, c1: '#7a2ad8', c2: '#120a1c', c3: '#d8d0e8', c4: '#f0d8ff', g: '#b060ff' }] },
  { id: 'cs', name: 'BRUTEFORCE', power: 'SUPER STRENGTH', col: '#4aa83a', blurb: 'Squeeze the grip on anything heavy (a car, a dumpster, a girder) to lift it, and throw it. Raise both fists and bring them down to SLAM the ground. Crouch and spring up for a SUPER LEAP. Clap for a THUNDERCLAP.',
    suits: [{ n: 'GAMMA', lv: 1, c1: '#5aa83a', c2: '#5a2a7a', c3: '#1a2a14' }, { n: 'GREYSTONE', lv: 4, c1: '#8a8a8e', c2: '#2a2a30', c3: '#202024' }, { n: 'CRIMSON RAGE', lv: 8, c1: '#c8403a', c2: '#2a2a2a', c3: '#2a0a0a' }] },
  { id: 'rx', name: 'REACTOR', power: 'ARMOUR & REPULSORS', col: '#d8a020', blurb: 'Hold both triggers and push your hands the way you want to fly on your thrusters. Hold one open hand out and pull its trigger: a REPULSOR blast from your palm. Squeeze both grips with your fists at your chest: CHEST BEAM.',
    suits: [{ n: 'CRIMSON MK I', lv: 1, c1: '#a8141c', c2: '#d8a020', c3: '#d0d0d0', c4: '#c8f4ff' }, { n: 'STEALTH MK II', lv: 4, c1: '#2a2e36', c2: '#5a6070', c3: '#808890', c4: '#ff5030' }, { n: 'SILVER MK III', lv: 8, c1: '#b8bcc4', c2: '#3a4a8a', c3: '#e0e0e0', c4: '#ffffff' }] },
  { id: 'sw', name: 'STORMWARDEN', power: 'HAMMER & LIGHTNING', col: '#6ab0ff', blurb: 'Squeeze the right grip to call your HAMMER to your hand. Swing hard and let go to THROW it; squeeze again and it flies back. Raise it above your head and pull the trigger to call LIGHTNING down where you look. Hold the trigger with the hammer out in front and it pulls you through the air.',
    suits: [{ n: 'THUNDERHEAD', lv: 1, c1: '#1c2230', c2: '#b3201c', c3: '#c8ccd4', cape: '#b3201c', capeIn: '#7a1410' }, { n: 'TEMPEST', lv: 4, c1: '#3a3f48', c2: '#1a1a1a', c3: '#d8b040', cape: '#1a1a1a', capeIn: '#3a3f48' }, { n: 'AURORA', lv: 8, c1: '#e8eaf0', c2: '#2a6a5a', c3: '#8ae0ff', cape: '#2a6a5a', capeIn: '#1a4a3a' }] },
  { id: 'cx', name: 'CINDERSKULL', power: 'HELLFIRE', col: '#ff6a1a', blurb: 'Your head is a burning skull. Pull a trigger and swing that arm to lash out with a flaming CHAIN. Hold an open hand out and squeeze its grip to pour out HELLFIRE.',
    suits: [{ n: 'ROADBURN', lv: 1, c1: '#141414', c2: '#2a2a2a', c3: '#c8ccd4', c4: '#ff7a1a' }, { n: 'BLUEFLAME', lv: 4, c1: '#101828', c2: '#1a2a40', c3: '#9aa8c0', c4: '#40a0ff' }, { n: 'BRIMSTONE', lv: 8, c1: '#3a1a10', c2: '#5a2a14', c3: '#d8a040', c4: '#ff2a10' }] },
  { id: 'fb', name: 'FERALBLADE', power: 'CLAWS & HEALING', col: '#f0c020', blurb: 'Squeeze a grip and your CLAWS come out: punches slash for three times the damage. You HEAL faster than anyone. Raise both clawed fists above your head and ROAR: everyone near you is stunned, and you hit twice as hard for a while.',
    suits: [{ n: 'WILDCAT', lv: 1, c1: '#e8b818', c2: '#1a2a6a', c3: '#c8202a' }, { n: 'TIMBER', lv: 4, c1: '#8a5a2a', c2: '#3a2410', c3: '#d8b060' }, { n: 'WINTER', lv: 8, c1: '#d8dde4', c2: '#1a1c22', c3: '#6ad0ff' }] },
  { id: 'sl', name: 'SIGHTLINE', power: 'OPTIC BLASTS', col: '#e8203a', blurb: 'Touch the side of your visor with a hand and pull that trigger: an OPTIC BLAST shoots where you look and bounces off what it hits. Both hands at your visor and both triggers: a WIDE BLAST. Blast the ground under you to launch yourself up.',
    suits: [{ n: 'VANGUARD', lv: 1, c1: '#1a2a6a', c3: '#e8c020', c4: '#ff2030' }, { n: 'SENTRY', lv: 4, c1: '#2a2a2e', c3: '#d8d8d8', c4: '#ff2030' }, { n: 'DAWN', lv: 8, c1: '#e8e4da', c3: '#1a2a6a', c4: '#ff5020' }] },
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
