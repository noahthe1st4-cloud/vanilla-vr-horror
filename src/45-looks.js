// =====================================================================================================================
// ---------- the heroes of Cape Calloway, their suits, and everyone's street clothes ----------
// Ten heroes, each with one suit (in the closet at home). c1 the main colour, c2 the second, c3 trim, c4 what glows.
// Each hero's first suit wears the classic colours of the kind of hero they are, in a shade of their own; the second turns them inside out.
// how: the power guide (do this -> get that), shown on your phone, at the pods and when you suit up.
// How each suit is painted onto the body is in 42-player.js (SUIT_PAINT).
// =====================================================================================================================
const HEROES = [
  { id: 'ms', name: 'MILLISECOND', power: 'SUPER SPEED', col: '#e8481c', blurb: 'Your arm pushes fling you further and faster than anyone: push off the ground and walls at a speed nobody can follow. Punch both fists forward together (grips held) to DASH.',
    how: [['Push off the ground and walls with your arms', 'RUN at super speed'], ['Both fists (grips) punched forward together, side by side', 'DASH ahead'], ['Run flat out (over 60 km/h)', 'break the sound barrier: SONIC BOOM'], ['Dash into crooks', 'knock them flat']],
    suits: [{ n: 'AFTERBURN', lv: 1, c1: '#d8381c', c2: '#ffc22a', c3: '#fff0a8', c4: '#ffd23a' }] },
  { id: 'tj', name: 'SKYTHREAD', power: 'SWING LINES', col: '#d02a40', blurb: 'Point a hand and pull the trigger to shoot a line. Hold it to swing; squeeze the grip as well to reel in, or yank your hand back to pull yourself along. Let go to fling. Wrists together, open hands flicked forward: a NET.',
    how: [['Point a hand: the white dot shows where it sticks', 'pull the trigger (hold it) to SWING'], ['Squeeze that hand\'s grip as well', 'REEL in'], ['Yank the line hand back towards you', 'PULL yourself along it'], ['Let go of the trigger mid-swing', 'FLING off it'], ['Wrists together, open hands flicked forward', 'throw a NET']],
    suits: [{ n: 'REDLINE', lv: 1, c1: '#b8202e', c2: '#1c3a94', c3: '#e8e8f2', c4: '#ff6a78' }] },
  { id: 'hn', name: 'HIGHNOON', power: 'FLIGHT & HEAT VISION', col: '#3a7ae0', how: [['Hold both triggers, push your fists the way to go', 'FLY (further out = faster)'], ['Both grips, hands down at your sides', 'HEAT VISION where you look'], ['Both hands cupped at your mouth', 'FREEZE BREATH'], ['Clap your hands', 'a blinding FLASH']], blurb: 'Hold both triggers and push your fists the way you want to fly. Squeeze both grips with your hands down at your sides and look at something: HEAT VISION. Cup both hands at your mouth: FREEZE BREATH. Clap: a blinding FLASH.',
    suits: [{ n: 'MERIDIAN', lv: 1, c1: '#3a7ad8', c2: '#d8342a', c3: '#ffd23a', c4: '#ff5a2a', cape: '#c82e26', capeIn: '#8a1a14' }] },
  { id: 'bp', name: 'LUMEN', power: 'LIGHT CONSTRUCTS', col: '#2ad86a', how: [['Hold the trigger and draw in the air, then let go', 'build it from solid LIGHT'], ['A straight line / an upward stroke / a downward stroke', 'BRIDGE / PLATFORM / WALL'], ['A circle / a zigzag / a quick jab', 'SHIELD / HAMMER / flying FIST'], ['Press A or X', 'a BUBBLE: right hand out from your chest flies it']], blurb: 'Hold the trigger and draw in the air: let go and it is built from solid light. A straight line is a BRIDGE, an upward stroke a rising PLATFORM, a downward stroke a WALL, a circle a SHIELD, a zigzag a HAMMER, a quick jab a flying FIST.',
    suits: [{ n: 'EMERALD', lv: 1, c1: '#16a058', c2: '#0a120e', c3: '#e8f0e8', c4: '#7aff9a', g: '#4aff7a' }] },
  { id: 'cs', name: 'BRUTEFORCE', power: 'SUPER STRENGTH', col: '#5ab03a', how: [['Squeeze the grip on a car, dumpster or girder', 'LIFT it; swing and let go to THROW'], ['Both fists up high, then bring them down hard', 'SLAM the ground'], ['Hold A or X, then let go', 'charged SUPER JUMP (longer hold, higher)'], ['Crouch down, then spring up', 'a quick LEAP'], ['Clap your hands', 'THUNDERCLAP'], ['Clap with your fingers pointing at the ground', 'THUNDER LAUNCH: blast up into the sky (clap again to fly on)'], ['Punch', 'three times as hard as anyone']], blurb: 'Squeeze the grip on anything heavy (a car, a dumpster, a girder) to lift it, and throw it. Raise both fists and bring them down to SLAM the ground. Crouch and spring up for a SUPER LEAP. Clap for a THUNDERCLAP, or clap with your fingers pointing at the ground to blast yourself into the sky and keep clapping to fly. In his suit, out in the city, he stands a giant.',
    suits: [{ n: 'JADE', lv: 1, c1: '#4a8a36', c2: '#5a2a7e', c3: '#2a1a3a', c4: '#c8ff5a' }] },
  { id: 'rx', name: 'REACTOR', power: 'ARMOUR & REPULSORS', col: '#c8342a', how: [['Hold both triggers, palms facing the ground', 'FLY on your thrusters'], ['Turn your palms back (or to a side)', 'fly the other way'], ['One open hand out, pull its trigger', 'REPULSOR blast'], ['Both grips, fists at your chest', 'CHEST BEAM (it overheats)']], blurb: 'Hold both triggers and push your hands the way you want to fly on your thrusters. Hold one open hand out and pull its trigger: a REPULSOR blast from your palm. Squeeze both grips with your fists at your chest: CHEST BEAM.',
    suits: [{ n: 'CRIMSON MK I', lv: 1, c1: '#b0302a', c2: '#e0b040', c3: '#3a2620', c4: '#a8f0ff' }] },
  { id: 'sw', name: 'STORMWARDEN', power: 'HAMMER & LIGHTNING', col: '#7a9ad8', blurb: 'Squeeze the right grip to call your HAMMER to your hand. Swing hard and let go to THROW it; squeeze again and it flies back. Hold the right trigger with your arm out and the hammer flies you the way your arm points. Raise your LEFT hand above your head and pull its trigger: LIGHTNING where you look.',
    how: [['Squeeze the RIGHT grip', 'your HAMMER flies to your hand'], ['Swing hard and let go', 'THROW it (grip again: it comes back)'], ['Hold the RIGHT trigger, arm out the way to go', 'FLY (point up to climb)'], ['LEFT hand above your head, pull its trigger', 'LIGHTNING where you look']],
    suits: [{ n: 'THUNDERHEAD', lv: 1, c1: '#26324a', c2: '#d0d8e8', c3: '#a8b0c0', c4: '#cfe8ff', cape: '#b0242c', capeIn: '#6a1418' }] },
  { id: 'cx', name: 'CINDERSKULL', power: 'HELLFIRE', col: '#ff6a1a', how: [['Hold a trigger and swing that arm', 'a flaming CHAIN lashes out'], ['An open hand held out, squeeze its grip', 'pour out HELLFIRE'], ['Press A or X', 'your HELLCYCLE (press again: gone)'], ['On it: right trigger / left trigger', 'GO / BRAKE; twist the handlebars to steer']], blurb: 'Your head burns with hellfire. Pull a trigger and swing that arm to lash out with a flaming CHAIN. Hold an open hand out and squeeze its grip to pour out HELLFIRE.',
    suits: [{ n: 'EMBER', lv: 1, c1: '#1e1a1a', c2: '#3a2418', c3: '#b0b0b0', c4: '#ff6a1a' }] },
  { id: 'fb', name: 'FERALBLADE', power: 'CLAWS & HEALING', col: '#e0a020', how: [['Hold a hand\'s TRIGGER and GRIP together', 'CLAWS out (slashes hit 3x as hard)'], ['Press A or X (or punch both clawed fists forward)', 'POUNCE where you look'], ['Both clawed fists raised above your head', 'ROAR: stuns everyone near you'], ['Take a hit and keep going', 'you HEAL faster than anyone']], blurb: 'Hold a hand\'s TRIGGER and GRIP together and its CLAWS come out: punches slash for three times the damage. You HEAL faster than anyone. Raise both clawed fists above your head and ROAR: everyone near you is stunned, and you hit twice as hard for a while.',
    suits: [{ n: 'AMBER', lv: 1, c1: '#d8981a', c2: '#24306a', c3: '#141418' }] },
  { id: 'sl', name: 'SIGHTLINE', power: 'OPTIC BLASTS', col: '#e8303a', how: [['Touch the side of your goggles, pull that trigger', 'OPTIC BLAST (bounces once)'], ['Both hands at your goggles, both triggers', 'WIDE BLAST'], ['Keep blasting the ground below you', 'FLY on your blasts (stop: you drop)']], blurb: 'Touch the side of your goggles with a hand and pull that trigger: an OPTIC BLAST shoots where you look and bounces off what it hits. Both hands at your visor and both triggers: a WIDE BLAST. Blast the ground under you to launch yourself up.',
    suits: [{ n: 'RUBYSIGHT', lv: 1, c1: '#24346a', c2: '#e8c040', c3: '#e82a3a', c4: '#ff3a3a' }] },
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
