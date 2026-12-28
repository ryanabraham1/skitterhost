// All game content: castes, bosses, the vine (upgrade tree), and every battle.
export const W = 1600, H = 1100;
// Battles are written as (forward, across) on a 1600 x 1000 plan, forward being the way the player marches.
// The field itself has the player along the bottom edge and the enemy at the top.
const FWD = H / 1600, ACR = W / 1000;
export const turn = (f, a) => [a * ACR, H - f * FWD];

// range = reach beyond body radii. cost = nectar. cap = how many the starting nest can hold.
export const UNITS = {
  ant:     { name: 'Militia', hp: 30, dmg: 6, cd: .7, range: 4, speed: 42, r: 5, cost: 1, cap: 150, blurb: 'Cheap, brave and never alone. The body of every army.', good: 'Mortars, grenadiers', bad: 'Greatswords, blasts' },
  pill:    { name: 'Shieldbearer', hp: 115, dmg: 5, cd: .9, range: 4, speed: 27, r: 7, cost: 4, cap: 50, blurb: 'Armoured from the front. Stops charges and shrugs off firepots.', good: 'Riders, grenadiers', bad: 'Flanks, greatswords' },
  bomb:    { name: 'Grenadier', hp: 22, dmg: 10, cd: 1.8, range: 175, speed: 32, r: 5.5, cost: 4, cap: 40, ranged: 1, proj: 'acid', blurb: 'Lobs firepots over the front line. Folds if touched.', good: 'Greatswords, gliders', bad: 'Riders, shieldbearers' },
  strider: { name: 'Marsh Rider', hp: 48, dmg: 8, cd: .7, range: 5, speed: 96, r: 6.5, cost: 6, cap: 30, charge: 3, skate: 1, blurb: 'Hits hardest on the first blow. Gallops through water as if it were road.', good: 'Grenadiers, mortars', bad: 'Shieldbearers' },
  wasp:    { name: 'Glider', hp: 40, dmg: 10, cd: .65, range: 5, speed: 82, r: 6, cost: 12, cap: 25, fly: 1, hunts: 1, blurb: 'Sails over walls and water on canvas wings to strike the back line.', good: 'Anything ranged', bad: 'Grenadiers in numbers' },
  spider:  { name: 'Netcaster', hp: 95, dmg: 9, cd: 2.3, range: 135, speed: 30, r: 8, cost: 18, cap: 15, ranged: 1, proj: 'web', splash: 32, slow: .5, blurb: 'Throws weighted nets that tangle a whole knot of enemies.', good: 'Riders, crowds', bad: 'Gliders' },
  firefly: { name: 'Field Medic', hp: 38, dmg: 0, cd: 1, range: 75, speed: 44, r: 5.5, cost: 15, cap: 10, heal: 9, blurb: 'Patches up to five nearby friends every second.', good: 'Long fights', bad: 'Being noticed' },
  mantis:  { name: 'Greatsword', hp: 330, dmg: 36, cd: 1, range: 13, speed: 44, r: 11, cost: 35, cap: 10, cleave: 30, blurb: 'Each swing cuts down everything in front of it.', good: 'Militia, shieldbearers', bad: 'Grenadiers' },
  cicada:  { name: 'Drummer', hp: 130, dmg: 4, cd: 1, range: 4, speed: 30, r: 9, cost: 40, cap: 3, aura: 115, blurb: 'The beat quickens every friend in earshot.', good: 'Big formations', bad: 'Fighting alone' },
  snail:   { name: 'Mortar Crew', hp: 260, dmg: 42, cd: 4.6, range: 430, min: 90, speed: 14, r: 12, cost: 60, cap: 5, ranged: 1, proj: 'shell', splash: 36, blurb: 'Outranges everything, reloads at leisure.', good: 'Packed blocks', bad: 'Anything close' },
  // Bosses
  stag:    { name: 'The Iron Baron', boss: 1, hp: 640, dmg: 26, cd: 1.3, range: 16, speed: 30, r: 26, cost: 60, cleave: 46, knock: 26, blurb: 'Clears a lane with every sweep of the hammer.' },
  moth:    { name: 'The Sky Marshal', boss: 1, hp: 5200, dmg: 20, cd: 1.6, range: 120, speed: 36, r: 30, cost: 200, fly: 1, ranged: 1, proj: 'dust', splash: 46, slow: .6, blurb: 'An airship that rains choking smoke.' },
  puff:    { name: 'The War Wagon', boss: 1, hp: 15000, dmg: 30, cd: 3.2, range: 300, speed: 7, r: 38, cost: 500, ranged: 1, proj: 'spore', splash: 55, spawn: 5, blurb: 'A rolling barracks. Every few moments more soldiers climb out.' },
  toad:    { name: 'The Old Engine', boss: 1, hp: 20000, dmg: 95, cd: 1.7, range: 60, speed: 17, r: 52, cost: 1500, cleave: 90, knock: 34, tongue: 260, blurb: 'A siege machine nobody remembers building. Its hook drags in anyone it likes.' },
};
export const ROSTER = ['ant', 'pill', 'bomb', 'strider', 'wasp', 'spider', 'firefly', 'mantis', 'cicada', 'snail'];

export const POWERS = {
  sun:    { name: 'Fire Barrage', key: 'Q', cd: 28, r: 62, desc: 'Burn an area for 3 seconds.' },
  rain:   { name: 'Thunderclap', key: 'W', cd: 24, r: 78, desc: 'A blast flattens and slows a crowd.' },
  pollen: { name: 'Field Rations', key: 'E', cd: 32, r: 95, desc: 'Heal every friend in the area by 40%.' },
};

/* The vine. eff: {t: caste|'all', stat: multiplier}; flag: named behaviour used by the sim. */
const N = (id, parent, icon, name, cost, desc, eff = {}, jelly = 0) => ({ id, parent, icon, name, cost, desc, jelly, ...eff });
const U = (t, cost, jelly = 0, parent) => N(t, parent, t, UNITS[t].name, cost, 'New unit. ' + UNITS[t].blurb, { unlock: t }, jelly);
const S = (t, o) => ({ eff: { t, ...o } });
export const VINE = [
  N('root', null, 'ant', 'The Camp', 0, 'Where every army begins.', { unlock: 'ant' }),
  // Foragers
  N('ant1', 'root', 'hp', 'Padded Coats', 12, 'Militia have 30% more health.', S('ant', { hp: 1.3 })),
  N('ant2', 'ant1', 'dmg', 'Sharpened Spears', 40, 'Militia hit 30% harder.', S('ant', { dmg: 1.3 })),
  N('ant3', 'ant2', 'swarm', 'Shoulder to Shoulder', 160, 'Militia gain 4% damage for each militia beside them, up to 32%.', { flag: 'swarm' }, 1),
  N('ant4', 'ant3', 'boom', 'Last Stand', 480, 'Fallen militia drop a lit powder flask.', { flag: 'lastbite' }, 2),
  N('ant5', 'ant2', 'speed', 'Quick Step', 120, 'Militia move 20% faster.', S('ant', { speed: 1.2 })),
  // Pillbugs
  U('pill', 20, 0, 'root'),
  N('pill1', 'pill', 'hp', 'Heavy Plate', 60, 'Shieldbearers have 35% more health.', S('pill', { hp: 1.35 })),
  N('pill2', 'pill1', 'shield', 'Brace', 170, 'Below 35% health, shieldbearers take 60% less damage.', { flag: 'curl' }, 1),
  N('pill3', 'pill1', 'thorn', 'Spiked Shields', 210, 'Attackers take back 35% of the melee damage they deal.', { flag: 'thorns' }, 1),
  N('pill4', 'pill3', 'speed', 'Shield Rush', 420, 'Shieldbearers run 60% faster until their first blow.', { flag: 'roll' }, 1),
  // Bombardiers
  U('bomb', 26, 0, 'root'),
  N('bomb1', 'bomb', 'range', 'Long Slings', 70, 'Grenadiers reach 20% farther.', S('bomb', { range: 1.2 })),
  N('bomb2', 'bomb1', 'speed', 'Short Fuses', 180, 'Grenadiers throw 25% faster.', S('bomb', { cd: .8 })),
  N('bomb3', 'bomb1', 'boom', 'Wide Burst', 260, 'Firepots splash everything they land beside.', { flag: 'spray' }, 1),
  N('bomb4', 'bomb3', 'drop', 'Burning Pitch', 520, 'Firepots soften targets: they take 25% more damage for 4 seconds.', { flag: 'corrode' }, 2),
  // Striders
  U('strider', 60, 0, 'pill'),
  N('strider1', 'strider', 'dmg', 'Couched Lances', 140, 'Rider charges hit 60% harder.', S('strider', { charge: 1.6 })),
  N('strider2', 'strider', 'hp', 'Barding', 150, 'Riders have 35% more health.', S('strider', { hp: 1.35 })),
  N('strider3', 'strider1', 'loop', 'Wheel and Return', 440, 'A kill readies the next charge.', { flag: 'recharge' }, 2),
  // Wasps
  U('wasp', 170, 1, 'bomb'),
  N('wasp1', 'wasp', 'drop', 'Poisoned Darts', 320, 'Glider hits poison for 12 damage over 3 seconds.', { flag: 'venom' }, 1),
  N('wasp2', 'wasp', 'hp', 'Waxed Canvas', 300, 'Gliders have 40% more health.', S('wasp', { hp: 1.4 })),
  N('wasp3', 'wasp1', 'speed', 'Dive Drill', 640, 'Gliders strike 30% faster.', S('wasp', { cd: .77 }), 1),
  // Weavers
  U('spider', 200, 1, 'strider'),
  N('spider1', 'spider', 'web', 'Tarred Rope', 330, 'Nets slow by 70% rather than 50%.', { flag: 'sticky' }),
  N('spider2', 'spider', 'range', 'Wide Nets', 360, 'Nets cover 40% more ground.', S('spider', { splash: 1.4 }), 1),
  N('spider3', 'spider1', 'dmg', 'Barbed Weights', 620, 'Nets deal double damage.', S('spider', { dmg: 2 }), 1),
  // Mantises
  U('mantis', 340, 2, 'strider1'),
  N('mantis1', 'mantis', 'hp', 'Full Harness', 520, 'Greatswords have 30% more health.', S('mantis', { hp: 1.3 })),
  N('mantis2', 'mantis', 'dmg', 'Long Blades', 700, 'Greatsword swings reach 45% wider.', S('mantis', { cleave: 1.45 }), 1),
  N('mantis3', 'mantis2', 'star', 'Finishing Blow', 1100, 'Greatswords finish anything below 25% health.', { flag: 'execute' }, 2),
  N('mantis4', 'mantis1', 'boom', 'Opening Strike', 850, 'The first swing of a battle hits three times as hard.', { flag: 'ambush' }, 1),
  // Lamp flies
  U('firefly', 240, 1, 'wasp'),
  N('firefly1', 'firefly', 'heal', 'Clean Bandages', 420, 'Medics heal 50% more.', S('firefly', { heal: 1.5 })),
  N('firefly2', 'firefly', 'range', 'Long Rounds', 400, 'Medics reach 40% farther.', S('firefly', { range: 1.4 })),
  N('firefly3', 'firefly1', 'star', 'Second Wind', 900, 'Healed friends deal 20% more damage for 3 seconds.', { flag: 'afterglow' }, 2),
  // Cicadas
  U('cicada', 420, 2, 'ant3'),
  N('cicada1', 'cicada', 'range', 'Deep Drums', 560, 'The beat carries 35% farther.', S('cicada', { aura: 1.35 })),
  N('cicada2', 'cicada', 'song', 'Double Time', 900, 'The beat quickens attacks by 45% rather than 25%.', { flag: 'crescendo' }, 2),
  N('cicada3', 'cicada1', 'web', 'Dread Beat', 980, 'Enemies in earshot attack 20% slower.', { flag: 'dirge' }, 1),
  // Snails
  U('snail', 480, 2, 'bomb2'),
  N('snail1', 'snail', 'boom', 'Heavy Shells', 700, 'Shells burst 35% wider.', S('snail', { splash: 1.35 })),
  N('snail2', 'snail', 'speed', 'Practised Crew', 820, 'Mortars reload 25% faster.', S('snail', { cd: .75 }), 1),
  N('snail3', 'snail1', 'web', 'Shell Shock', 900, 'Shells leave survivors slowed.', { flag: 'slime' }, 1),
  // Nest: capacity, nectar, powers
  N('nest1', 'root', 'nest', 'More Tents', 30, 'The camp holds twice as many of every unit.', { cap: 2 }),
  N('nest2', 'nest1', 'nest', 'Barracks', 200, 'The camp holds 3 times its first size.', { cap: 3 }),
  N('nest3', 'nest2', 'nest', 'Garrison', 750, 'The camp holds 4.5 times its first size.', { cap: 4.5 }, 1),
  N('nest4', 'nest3', 'nest', 'Fortress', 2000, 'The camp holds 6 times its first size.', { cap: 6 }, 3),
  N('gold1', 'nest1', 'nectar', 'War Chest', 45, 'Battles yield 25% more gold.', { gold: .25 }),
  N('gold2', 'gold1', 'nectar', 'Supply Lines', 220, 'Battles yield another 35% gold.', { gold: .35 }),
  N('gold3', 'gold2', 'nectar', 'Royal Mint', 800, 'Battles yield another 50% gold.', { gold: .5 }, 1),
  N('salvage', 'gold1', 'loop', 'Nothing Wasted', 90, 'Lost battles yield 40% more gold.', { flag: 'salvage' }),
  N('zone', 'nest1', 'range', 'Forward Camp', 130, 'Deploy much closer to the enemy.', { flag: 'zone' }),
  N('trail', 'zone', 'trail', 'Marked Roads', 180, 'Squads on a route move 30% faster.', { flag: 'scent' }),
  N('reserve', 'zone', 'swarm', 'Reserves', 260, 'Troops you leave out can join mid-battle: up to a quarter of your army, from 10 seconds in.', { flag: 'reserve' }, 1),
  N('sun', 'nest2', 'sun', 'Fire Barrage', 150, 'Battle power. ' + POWERS.sun.desc, { power: 'sun' }, 1),
  N('rain', 'sun', 'drop', 'Thunderclap', 300, 'Battle power. ' + POWERS.rain.desc, { power: 'rain' }, 1),
  N('pollen', 'sun', 'heal', 'Field Rations', 340, 'Battle power. ' + POWERS.pollen.desc, { power: 'pollen' }, 1),
  N('weather', 'rain', 'star', 'Signal Corps', 950, 'All battle powers return 35% sooner.', { flag: 'weather' }, 2),
  N('vet1', 'trail', 'hp', 'Veterans', 420, 'Every unit has 12% more health.', S('all', { hp: 1.12 }), 1),
  N('vet2', 'vet1', 'dmg', 'Hardened Ranks', 900, 'Every unit deals 12% more damage.', S('all', { dmg: 1.12 }), 2),
  N('vet3', 'vet2', 'star', 'Royal Guard', 2200, 'Every unit gains 15% health and damage.', S('all', { dmg: 1.15, hp: 1.15 }), 3),
];
export const VINE_BY_ID = Object.fromEntries(VINE.map(n => [n.id, n]));

export function buildMods(owned) {
  const m = { stat: {}, flags: {}, unlock: {}, powers: {}, cap: 1, gold: 1 };
  for (const t in UNITS) m.stat[t] = {};
  for (const n of VINE) {
    if (n.id !== 'root' && !owned[n.id]) continue;
    if (n.unlock) m.unlock[n.unlock] = 1;
    if (n.flag) m.flags[n.flag] = 1;
    if (n.power) m.powers[n.power] = 1;
    if (n.cap) m.cap = Math.max(m.cap, n.cap);
    if (n.gold) m.gold += n.gold;
    if (n.eff) for (const t of n.eff.t === 'all' ? ROSTER : [n.eff.t]) for (const k in n.eff) if (k !== 't') m.stat[t][k] = (m.stat[t][k] || 1) * n.eff[k];
  }
  return m;
}
export const fullMods = () => buildMods(Object.fromEntries(VINE.map(n => [n.id, 1])));

/* ---- Battles ----
 g(type, forward, across, ranks, files, order) — a block of units facing the player.
 order: 0 advance, 1 guard (waits until approached or 25s), n>1 waits n seconds.
 Terrain: circles {k,x,y,r}, strips {k,path,w}, boxes {k,x,y,w,h}.  k: water (deep), ford (shallow), grass, mud, stone, wood */
const g = (t, f, a, c, r, o = 0) => { const [x, y] = turn(f, a); return { t, x, y, c, r, o }; };
const C = (k, f, a, r) => { const [x, y] = turn(f, a); return { k, x, y, r: r * .92 }; };
const P = (k, w, ...path) => ({ k, w: w * .85, path: path.map(p => turn(...p)) });
const B = (k, f, a, d, l) => { const [x, y] = turn(f + d / 2, a), h = Math.max(36, d * FWD); return { k, x, y: y - h / 2, w: l * ACR, h }; };
const Z = (f, a, d, l) => { const [x, y] = turn(f + d, a); return [x, y, l * ACR, d * FWD]; };
const scatter = (k, seed, n, x0, y0, x1, y1, r0, r1) => { const o = []; let s = seed; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) o.push(C(k, x0 + R() * (x1 - x0), y0 + R() * (y1 - y0), r0 + R() * (r1 - r0))); return o; };
export const REGIONS = [
  { id: 'patch', name: 'The Farmlands', note: 'Spring. Ploughed fields and the first raids.' },
  { id: 'pond', name: 'River Country', note: 'Summer. Deep water stops everyone but riders and gliders.' },
  { id: 'compost', name: 'The Mudlands', note: 'Autumn. Rain, ruts and long roads.' },
  { id: 'glass', name: 'Winter Citadel', note: 'Snow on the flagstones, and something old in the yard.' },
];
const L = (name, region, tip, groups, terrain = [], o = {}) => ({ name, region, tip, groups, terrain, ...o });
export const LEVELS = [
  L('First Furrow', 0, 'Drag across the bottom of the field to place militia, then press Fight. You keep gold even when you lose.', [g('ant', 1150, 500, 3, 6)]),
  L('Two Hedges', 0, 'A wide line can wrap around a narrow one.', [g('ant', 1080, 350, 3, 6), g('ant', 1080, 650, 3, 6)], [C('grass', 800, 180, 110), C('grass', 800, 830, 120)]),
  L('The Broken Fence', 0, 'The gap is narrow. Hold behind it and let them come to you.', [g('ant', 1200, 500, 4, 10), g('bomb', 1300, 500, 1, 5)], [B('wood', 780, 0, 40, 425), B('wood', 780, 575, 40, 425)]),
  L('Millstone', 0, 'Shieldbearers are strong in front and soft behind. Draw a route around the stone.', [g('ant', 1160, 400, 3, 12), g('pill', 1080, 520, 2, 6), g('bomb', 1260, 520, 1, 7)], [C('stone', 800, 500, 120), C('grass', 800, 120, 90), C('grass', 800, 880, 90)]),
  L('Standing Stones', 0, 'Riders win or lose on their first hit. Meet them with shieldbearers.', [g('ant', 1200, 500, 4, 14), g('strider', 1100, 160, 3, 4), g('strider', 1100, 840, 3, 4)], [600, 760, 920].flatMap(x => [200, 400, 600, 800].map(y => C('stone', x, y, 24)))),
  L('The Iron Baron', 0, 'Spread out. The Baron hits everything in front of him at once.', [g('stag', 1150, 500, 1, 1), g('ant', 1260, 300, 3, 12), g('ant', 1260, 700, 3, 12), g('bomb', 1360, 500, 2, 6)], [C('stone', 780, 160, 70), C('stone', 780, 840, 70), C('grass', 700, 500, 70)], { boss: 1 }),

  L('Three Ponds', 1, 'Only riders can cross deep water. Let the ponds split them up.', [g('ant', 1200, 500, 6, 18), g('pill', 1090, 500, 2, 12), g('bomb', 1310, 500, 2, 10)], [C('water', 800, 480, 170), C('water', 860, 200, 80), C('water', 760, 830, 90)], { depth: 1.2 }),
  L('Two Fords', 1, 'The river is too deep to wade. Two crossings, two squads.', [g('ant', 1160, 250, 5, 14), g('ant', 1160, 750, 5, 14), g('bomb', 1270, 500, 3, 12), g('strider', 1330, 500, 3, 8, 6)], [P('water', 90, [800, -20], [780, 170]), P('water', 90, [790, 330], [810, 670]), P('water', 90, [800, 830], [780, 1020])]),
  L('Lake Shore', 1, 'Their riders cross the lake as if it were not there.', [g('strider', 1050, 500, 4, 16), g('pill', 1200, 250, 3, 12), g('pill', 1200, 750, 3, 12), g('bomb', 1330, 500, 3, 16)], [C('water', 800, 500, 230), C('water', 700, 420, 120), C('grass', 980, 130, 110), C('grass', 980, 870, 110)]),
  L('The Thicket', 1, 'Woods halve the harm from anything thrown.', [g('bomb', 1250, 300, 4, 14), g('bomb', 1250, 700, 4, 14), g('ant', 1100, 500, 5, 24), g('wasp', 1400, 500, 2, 7, 5)], [...scatter('grass', 77, 12, 560, 80, 980, 920, 60, 105), P('water', 60, [1000, -20], [980, 300])]),
  L('The Island', 1, 'They come from both banks. Guard your grenadiers on every side.', [g('ant', 1380, 500, 6, 22), g('ant', 220, 500, 5, 18), g('strider', 1400, 160, 4, 6), g('bomb', 1480, 500, 2, 14), g('pill', 1290, 500, 2, 14)], [P('water', 90, [540, 200], [480, 500], [540, 800]), P('water', 90, [1060, 200], [1120, 500], [1060, 800])], { zone: Z(590, 220, 420, 560) }),
  L('The Sky Marshal', 1, 'Only gliders, greatswords and firepots reach the airship well. Bring grenadiers.', [g('moth', 1250, 500, 1, 1), g('wasp', 1300, 250, 3, 6), g('wasp', 1300, 750, 3, 6), g('ant', 1130, 500, 6, 26), g('spider', 1360, 500, 1, 5)], [P('water', 130, [820, -20], [760, 330]), P('water', 130, [760, 670], [820, 1020]), C('grass', 960, 500, 90)], { boss: 1 }),

  L('Wheel Ruts', 2, 'Mud slows everyone, gliders excepted.', [g('ant', 1150, 500, 8, 32), g('pill', 1040, 500, 3, 22), g('bomb', 1290, 500, 4, 18), g('firefly', 1220, 500, 1, 6)], [...scatter('mud', 31, 9, 580, 80, 980, 920, 60, 120)]),
  L('Boulder Pass', 2, 'Mortars outrange you. Something fast should visit them.', [g('ant', 1140, 500, 8, 30), g('snail', 1460, 500, 1, 6, 1), g('bomb', 1300, 300, 4, 10), g('bomb', 1300, 700, 4, 10)], [C('stone', 760, 270, 100), C('stone', 800, 730, 110), C('mud', 780, 500, 90)]),
  L('Tight Ranks', 2, 'A block that stands close together dies together.', [g('mantis', 1080, 500, 2, 7), g('ant', 1200, 280, 7, 24), g('ant', 1200, 720, 7, 24), g('spider', 1330, 500, 2, 8)], [C('mud', 700, 200, 120), C('mud', 700, 800, 120), ...scatter('stone', 53, 7, 780, 100, 960, 900, 20, 45)]),
  L('Ambush at Crow Hill', 2, 'They wait in the woods on your flanks.', [g('ant', 1220, 500, 8, 34), g('strider', 700, 70, 14, 3, 7), g('strider', 700, 930, 14, 3, 7), g('pill', 1090, 500, 4, 24), g('cicada', 1330, 500, 1, 3), g('bomb', 1390, 500, 3, 22)], [C('grass', 700, 80, 130), C('grass', 700, 920, 130), C('stone', 850, 500, 90)]),
  L('The Shield Ring', 2, 'Break the ring of shields in one place, not everywhere.', [g('pill', 1000, 500, 4, 34), g('pill', 1160, 250, 14, 3), g('pill', 1160, 750, 14, 3), g('snail', 1240, 500, 2, 6, 1), g('bomb', 1140, 500, 6, 22), g('firefly', 1330, 500, 2, 8), g('wasp', 1440, 500, 3, 14, 8)], [P('mud', 110, [640, -20], [720, 500], [640, 1020])]),
  L('The War Wagon', 2, 'It never stops unloading soldiers. Get to it quickly.', [g('puff', 1360, 500, 1, 1), g('ant', 1120, 500, 10, 38), g('mantis', 1040, 260, 2, 4), g('mantis', 1040, 740, 2, 4), g('spider', 1240, 500, 2, 10), g('bomb', 1230, 200, 5, 8), g('bomb', 1230, 800, 5, 8)], [C('mud', 760, 500, 170), C('stone', 820, 170, 80), C('stone', 820, 830, 80)], { boss: 1 }),

  L('Narrow Lanes', 3, 'Tight lanes favour greatswords.', [g('ant', 1200, 500, 10, 44), g('mantis', 1060, 500, 3, 12), g('bomb', 1360, 500, 5, 28), g('cicada', 1290, 500, 1, 4)], [250, 500, 750].map(y => B('wood', 640, y - 20, 300, 40))),
  L('The Gatehouse', 3, 'Mortars love a crowd stuck in a doorway.', [g('snail', 1470, 500, 2, 9, 1), g('pill', 1090, 500, 5, 36), g('ant', 1220, 500, 9, 40), g('wasp', 1380, 200, 5, 9, 4), g('wasp', 1380, 800, 5, 9, 4), g('firefly', 1310, 500, 2, 8)], [B('wood', 720, 0, 50, 200), B('wood', 720, 290, 50, 170), B('wood', 720, 540, 50, 170), B('wood', 720, 800, 50, 200)]),
  L('The Flooded Yard', 3, 'The whole yard is awash. Riders were made for this.', [g('strider', 1080, 500, 8, 36), g('spider', 1220, 500, 3, 14), g('bomb', 1330, 500, 6, 34), g('mantis', 1160, 170, 3, 5), g('mantis', 1160, 830, 3, 5)], [P('ford', 150, [620, -20], [800, 350], [700, 700], [900, 1020]), P('ford', 110, [800, 350], [1010, 500]), C('water', 960, 160, 90)]),
  L('Surrounded', 3, 'Four sides, one camp.', [g('ant', 200, 500, 8, 40), g('ant', 1400, 500, 8, 40), g('ant', 800, 70, 44, 5), g('ant', 800, 930, 44, 5), g('mantis', 1300, 500, 2, 10), g('mantis', 300, 500, 2, 10), g('snail', 1520, 500, 1, 8), g('strider', 1500, 120, 5, 6, 8)], [C('stone', 500, 220, 60), C('stone', 1100, 220, 60), C('stone', 500, 780, 60), C('stone', 1100, 780, 60)], { zone: Z(560, 260, 480, 480), depth: 1.4 }),
  L('The Long Line', 3, 'Everything they have, in one line.', [g('pill', 1000, 500, 6, 50), g('ant', 1130, 500, 10, 60), g('mantis', 1230, 500, 3, 20), g('bomb', 1330, 500, 7, 46), g('snail', 1500, 500, 1, 8, 1), g('cicada', 1270, 500, 1, 7), g('firefly', 1410, 500, 2, 16), g('wasp', 1540, 500, 3, 24, 6)], [C('grass', 760, 150, 130), C('grass', 760, 850, 130)], { depth: 1.15 }),
  L('The Old Engine', 3, 'Bring everyone.', [g('toad', 1230, 500, 1, 1), g('ant', 1100, 200, 14, 24), g('ant', 1100, 800, 14, 24), g('mantis', 1040, 500, 2, 10), g('bomb', 1380, 250, 7, 20), g('bomb', 1380, 750, 7, 20), g('snail', 1510, 500, 1, 4, 1), g('spider', 1400, 500, 3, 12)], [C('ford', 1230, 500, 110), C('stone', 760, 200, 85), C('stone', 760, 800, 85), C('grass', 700, 500, 110)], { boss: 1, depth: 1.6 }),
];

/* Gambits: fixed army, no upgrades. Provisions: fixed purse. Command: live orders while the fight runs. */
export const GAMBITS = [
  L('Bottleneck', 0, 'Outnumbered, with one gap to defend.', [g('ant', 1150, 500, 6, 10)], [B('wood', 620, 0, 40, 480), B('wood', 620, 520, 40, 480)], { army: { ant: 38, pill: 10, bomb: 5 } }),
  L('The Anvil', 0, 'Hold with one hand, strike with the other.', [g('bomb', 1300, 500, 2, 14), g('ant', 1150, 500, 4, 14)], [C('stone', 800, 180, 80)], { army: { pill: 29, strider: 22 } }),
  L('Wading Party', 1, 'Fire on them while they wade.', [g('ant', 1200, 500, 7, 20)], [P('ford', 170, [760, -20], [760, 1020])], { army: { bomb: 57, pill: 22 } }),
  L('Tree Line', 1, 'Fewer grenadiers, better cover.', [g('bomb', 1200, 500, 4, 12)], [C('grass', 860, 500, 150), C('grass', 860, 300, 90), C('grass', 860, 700, 90)], { army: { ant: 38, bomb: 9 } }),
  L('Three Blades', 2, 'Three greatswords against a crowd. Do not let them be surrounded.', [g('ant', 1150, 500, 9, 24)], [C('stone', 700, 380, 80), C('stone', 700, 620, 80)], { army: { mantis: 3, firefly: 2 } }),
  L('House Call', 2, 'The mortars are the only thing that matters.', [g('snail', 1450, 500, 1, 6, 1), g('pill', 1100, 500, 3, 18)], [P('mud', 90, [780, 100], [780, 900])], { army: { ant: 130, wasp: 26, strider: 22 } }),
  L('Net Profit', 3, 'Tangle the charge before it lands.', [g('strider', 1200, 500, 6, 14)], [C('grass', 700, 500, 90)], { army: { spider: 8, bomb: 32, pill: 20 } }),
  L('Drum and Bandage', 3, 'A small company can outlast a crowd.', [g('ant', 1180, 500, 7, 20)], [], { army: { cicada: 2, firefly: 6, pill: 34, ant: 62 } }),
];
export const PROVISIONS = [
  L('Pocket Money', 0, 'A small purse and a bigger crowd.', [g('ant', 1150, 500, 4, 14)], [], { budget: 66, shop: ['ant', 'pill', 'bomb'] }),
  L('Horse Trading', 0, 'Shields or numbers?', [g('strider', 1150, 500, 4, 7)], [C('stone', 800, 500, 90)], { budget: 64, shop: ['ant', 'pill', 'strider'] }),
  L('Clear Skies', 1, 'What reaches a glider?', [g('wasp', 1200, 500, 3, 7)], [P('ford', 120, [800, -20], [800, 1020])], { budget: 105, shop: ['ant', 'pill', 'bomb', 'wasp'] }),
  L('Counterbattery', 2, 'Mortars across the mud, purse in your hand.', [g('snail', 1430, 500, 1, 5, 1), g('ant', 1150, 500, 6, 16)], [C('mud', 850, 500, 160)], { budget: 270, shop: ['ant', 'strider', 'wasp', 'snail', 'bomb'] }),
  L('Blade Market', 2, 'Quality against quality.', [g('mantis', 1150, 500, 2, 6)], [C('stone', 800, 300, 70), C('stone', 800, 700, 70)], { budget: 710, shop: ['ant', 'pill', 'bomb', 'spider', 'mantis'] }),
  L('Blank Cheque', 3, 'A heavy purse, and everything on the shelf.', [g('pill', 1050, 500, 2, 16), g('ant', 1150, 500, 5, 22), g('bomb', 1270, 500, 2, 16), g('mantis', 1200, 500, 1, 2)], [C('grass', 760, 500, 130)], { budget: 850, shop: ROSTER }),
];
export const COMMANDS = [
  L('Shepherding', 0, 'Pick a squad, then draw on the field to send it anywhere, at any time.', [g('ant', 1200, 200, 4, 10), g('ant', 1200, 800, 4, 10, 12)], [], { live: 1, army: { ant: 60, bomb: 10 } }),
  L('Three Doors', 1, 'They open one at a time.', [g('ant', 1250, 180, 5, 9), g('ant', 1250, 500, 5, 9, 14), g('ant', 1250, 820, 5, 9, 28)], [B('wood', 900, 320, 400, 30), B('wood', 900, 650, 400, 30)], { live: 1, army: { ant: 63, pill: 18, bomb: 14 } }),
  L('Firebreak', 2, 'Pull your grenadiers back when the riders wake.', [g('ant', 1150, 500, 5, 20), g('strider', 1300, 140, 4, 6, 10), g('strider', 1300, 860, 4, 6, 18)], [C('mud', 800, 500, 130)], { live: 1, army: { pill: 42, bomb: 48, strider: 11 } }),
  L('Walk the Baron', 3, 'Keep the Baron walking. He cannot be everywhere.', [g('stag', 1150, 500, 1, 1), g('ant', 1250, 500, 6, 20), g('bomb', 1360, 500, 2, 14, 1)], [C('stone', 760, 300, 80), C('stone', 760, 700, 80)], { live: 1, army: { ant: 104, bomb: 39, strider: 16, spider: 4 } }),
];
// The Long Night: endless waves against your own nest.
export function nightWave(n) {
  let s = 911 + n * 7919; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  let budget = 24 * Math.pow(1.24, n) + n * 8; const groups = [], total = budget;
  const pool = ROSTER.filter((t, i) => i <= 1 + n * .8); let slot = 0;
  while (budget > 1 && slot < 9) {
    const t = slot === 0 ? 'ant' : pool[Math.floor(R() * pool.length)], u = UNITS[t];
    let count = Math.min(u.cap * 5, Math.floor((slot === 0 ? total * .35 : budget * (slot > 6 ? 1 : .2 + R() * .4)) / u.cost));
    if (count >= 1) { const c = Math.max(1, Math.round(Math.sqrt(count / 3))); groups.push(g(t, (u.ranged ? 1330 : 1100) + R() * 140, 200 + R() * 600, c, Math.ceil(count / c), R() < .2 ? 6 + R() * 8 : 0)); budget -= count * u.cost; }
    slot++;
  }
  const ks = ['grass', 'stone', 'water', 'mud'], terrain = [];
  for (let i = 0; i < 5; i++) terrain.push(C(ks[Math.floor(R() * 4)], 600 + R() * 360, 80 + R() * 840, 45 + R() * 70));
  return L('Night ' + (n + 1), 3, 'Nothing survives the whole night. See how far you get.', groups, terrain, { night: n, power: 1 + n * .03 });
}
// Later regions field deeper blocks. Hand-tuned puzzle battles are left exactly as written.
const DEPTH = [1, 1.6, 2.1, 2.1];
export function expand(level) {
  if (level.enemies) return level.enemies;
  const out = [], placed = [], deep = level.army || level.budget || level.night >= 0 || level.custom ? 1 : level.depth || DEPTH[level.region];
  for (const g0 of [...level.groups].sort((a, b) => b.y - a.y)) {
    const u = UNITS[g0.t], sp = u.r * 2.35, k = u.boss ? 1 : deep, tall = g0.r >= g0.c;
    const n = (tall ? Math.round(g0.c * k) : g0.c) * (tall ? g0.r : Math.round(g0.r * k));
    // The field is wider than it is deep, so blocks are too: fewer ranks, more files.
    const ranks = Math.max(1, Math.round((tall ? g0.c * k : g0.c) * .66)), files = Math.ceil(n / ranks), hw = files * sp / 2, hh = ranks * sp / 2;
    // Blocks that would stand on top of each other close up behind the one in front.
    let gy = g0.y; if (gy < H / 2) for (const p of placed) if (Math.abs(p.x - g0.x) < p.hw + hw - 1 && Math.abs(p.y - gy) < p.hh + hh) gy = Math.max(hh + 8, p.y - p.hh - hh - 3);
    placed.push({ x: g0.x, y: gy, hw, hh });
    for (let i = 0; i < n; i++) {
      const row = i / files | 0, inRow = Math.min(files, n - row * files), x = g0.x + (i % files - (inRow - 1) / 2) * sp, y = gy - (row - (ranks - 1) / 2) * sp;
      out.push({ t: g0.t, x: Math.max(12, Math.min(W - 12, x)), y: Math.max(12, Math.min(H - 12, y)), o: g0.o });
    }
  }
  return out;
}
export const REGION_POWER = [1, 1.35, 2, 2.7];
// Nectar for a battle: a share of what fell, plus a purse for winning (smaller on a rematch).
export function payout(level, sim, mods, first) {
  const total = expand(level).reduce((s, e) => s + UNITS[e.t].cost, 0), won = sim.over === 1;
  let g = sim.gold * .24 + (won ? total * (first ? .21 : .08) + 10 : 0) + 2;
  if (!won && mods.flags.salvage) g *= 1.4;
  return Math.max(1, Math.round(g * mods.gold));
}
export const DEFAULT_ZONE = Z(40, 50, 480, 900);
