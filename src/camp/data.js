// Last Campsite: every number and every word that describes a thing. No code that runs the night lives here.

export const HERO = { speed: 5.4, r: .32, dmg: 11, reach: 2.2, arc: 2.2, cd: .26, full: .46, window: .17, slow: .5, tap: 8, send: 20, lunge: .9, dash: 4.2, dashT: .2, dashCd: 2.6, dashDmg: 12, pick: 1.0, magnet: 3.2 }
export const VAN = { charge: 100, beamT: 2.4, beamLen: 13, beamHalf: .42, beamStun: 1.5, hornCost: 18, hornCd: 9, hornR: 7, hornPush: 7 }

// nerve: what it takes to scare one off. w: weight, up to 1.5 can be sent flying. cost: share of a night's budget.
export const CRITTERS = {
  raccoon:   { name: 'Raccoon', many: 'Raccoons', nerve: 27, speed: 2.5, r: .38, w: 1, cost: 3, caps: 1 },
  chipmunk:  { name: 'Chipmunks', many: 'Chipmunks', nerve: 8, speed: 3.6, r: .2, w: .45, cost: 1, caps: .34, pack: 7 },
  moth:      { name: 'Moths', many: 'Moths', nerve: 13, speed: 2.9, r: .22, w: .3, cost: 1.3, caps: .4, fly: 1.5, pack: 4 },
  porcupine: { name: 'Porcupine', many: 'Porcupines', nerve: 78, speed: 1.45, r: .42, w: 1.3, cost: 5, caps: 2 },
  skunk:     { name: 'Skunk', many: 'Skunks', nerve: 46, speed: 1.75, r: .34, w: .9, cost: 4, caps: 1.6 },
  marmot:    { name: 'Marmot', many: 'Marmots', nerve: 40, speed: 2.6, r: .34, w: 1, cost: 4, caps: 1.6 },
  goose:     { name: 'Goose', many: 'Geese', nerve: 68, speed: 3.3, r: .36, w: 1.2, cost: 6, caps: 2.4 },
  elk:       { name: 'Elk', many: 'Elk', nerve: 150, speed: 2.2, r: .8, w: 5, cost: 9, caps: 4 },
  bear:      { name: 'Bear', many: 'Bears', nerve: 300, speed: 1.6, r: .85, w: 8, cost: 15, caps: 7 },
}
export const BOSSES = {
  lid:   { name: 'Lid', line: 'Raccoon. Brought a trash can lid.', nerve: 520, speed: 2.0, r: .75, w: 6, caps: 30 },
  honk:  { name: 'Gander', line: 'Lead goose. Bites.', nerve: 470, speed: 3.0, r: .6, w: 5, caps: 30 },
  moose: { name: 'Bull moose', line: 'Thinks the van is another moose.', nerve: 1150, speed: 2.0, r: 1.05, w: 12, caps: 40 },
  naps:  { name: 'Bear 12', line: 'Tagged twice. Knows what a cooler is.', nerve: 2300, speed: 1.75, r: 1.15, w: 14, caps: 60 },
}

// Gear. e: runs on the van's battery, use: battery per shot. Each list is levels 1, 2, 3.
export const GEAR = {
  lights:  { name: 'String lights', tag: 'Zap', e: 1, use: .55, range: [4.2, 4.6, 5], dmg: [11, 16, 23], cd: [1.15, 1.05, .9], chain: [2, 3, 5], say: 'Zaps whoever wanders in, two at a time. Knock one into it and it arcs across the lot of them.' },
  mallow:  { name: 'Marshmallow slingshot', tag: 'Sticky', range: [7.5, 8.2, 9], dmg: [8, 12, 17], cd: [1.05, .9, .72], sticky: [2.6, 3, 3.6], air: 1, say: 'Glues them down from a long way off. Whoever you hit through it sticks to everyone in the way.' },
  press:   { name: 'French press', tag: 'Wet', min: 3, range: [11, 12, 13], dmg: [20, 30, 44], cd: [2.9, 2.6, 2.2], splash: [1.7, 2, 2.4], say: 'Lobs hot coffee. Knock it over with somebody and it goes everywhere.' },
  stove:   { name: 'Two-burner stove', tag: 'Fire', range: [3, 3.4, 3.8], dmg: [4.5, 6.5, 9.5], cd: [.25, .25, .25], burn: [4, 6, 9], say: 'Burns close up. Whoever flies through it keeps going, on fire.' },
  speaker: { name: 'Speaker', tag: 'Push', e: 1, use: 1.1, range: [3.6, 4.1, 4.7], dmg: [6, 9, 14], cd: [2.4, 2.2, 1.9], push: [5, 6, 7.2], say: 'Shoves them back. Hit it with one and it blows the whole crowd over.' },
  shower:  { name: 'Solar shower', tag: 'Wet', range: [3.6, 4.1, 4.7], dmg: [1.6, 2.6, 4], cd: [.25, .25, .25], slow: [.3, .36, .42], say: 'Slows them down and soaks them. Wet ones conduct.' },
  chair:   { name: 'Broken camp chair', tag: 'Fling', range: [1, 1.15, 1.3], dmg: [26, 38, 55], cd: [4.6, 3.8, 2.9], fling: [9, 10, 11.5], say: 'Folds up on whoever steps in it and throws them at the biggest crowd.' },
  decoy:   { name: 'Decoy cooler', tag: 'Lure', range: [6, 7, 8], hold: [3, 5, 7], cd: [1, 1, 1], dmg: [0, 0, 0], say: 'Full of celery. Thieves take it and leave.' },
  power:   { name: 'Power station', tag: 'Boost', range: [3.4, 3.9, 4.4], boost: [.22, .32, .45], store: [30, 45, 65], cd: [1, 1, 1], dmg: [0, 0, 0], say: 'More battery, and gear beside it works faster. Bounce one off it for a charge.' },
  candles: { name: 'Roman candles', tag: 'Blast', range: [15, 16, 17], dmg: [46, 66, 95], cd: [8.5, 7.5, 6.2], splash: [2.6, 3, 3.4], stun: .9, air: 1, say: 'One big shot every eight seconds. Hit it and it lets off a few at once.' },
  pad:     { name: 'Crash pad', tag: 'Bounce', range: [.95, 1.1, 1.25], dmg: [9, 14, 21], cd: [1.5, 1.2, .9], fling: [7.5, 8.5, 10], leap: [24, 36, 54], say: 'Whoever lands on it bounces straight at somebody else. You can dash onto it too.' },
  line:    { name: 'Slackline', tag: 'Trip', range: [1.7, 2.1, 2.6], dmg: [15, 22, 32], cd: [.35, .28, .2], stun: [1, 1.2, 1.5], say: 'Trips whoever crosses it. Knock them into it and they come back twice as fast.' },
  skis:    { name: 'Rock skis', tag: 'Pierce', range: [9, 10, 11.5], dmg: [21, 31, 45], cd: [2.5, 2.2, 1.8], air: 1, say: 'Fires a ski through a whole line. Whoever you hit through it stops for nobody.' },
  snow:    { name: 'Snow gun', tag: 'Cold', e: 1, use: .3, range: [3.7, 4.2, 4.9], dmg: [1.2, 1.9, 3], cd: [.25, .25, .25], chill: [.13, .17, .22], say: 'Freezes them. Whoever you hit through it rolls into a snowball.' },
  pig:     { name: 'Haul bag', tag: 'Wreck', range: [2.2, 2.5, 2.9], dmg: [17, 25, 37], cd: [.05, .05, .05], spin: [2.7, 3.1, 3.6], fling: [7, 8, 9.5], say: 'Ninety pounds on a rope. It bats them back harder than you do.' },
  dog:     { name: 'Biscuit', tag: 'Good dog', range: [8, 9.5, 11], dmg: [7, 10, 15], cd: [1.2, 1.1, 1], speed: [4, 4.5, 5.1], stun: .4, say: 'Stops thieves and brings snacks back. Eats every third one.' },
}
export const COST = [14, 30, 62], TOP = 4   // caps to reach level 2, 3 and 4
for (const G of Object.values(GEAR)) for (const k in G) if (Array.isArray(G[k]) && G[k].length === 3) { const [, b, c] = G[k]; G[k].push(k === 'chain' || k === 'hold' ? c + 2 : b ? +(k === 'range' ? c * 1.06 : c * c / b).toFixed(2) : c) }

// Special snacks. While one sits in the cooler its power is on; if a thief gets away with it, it is gone.
export const SNACKS = {
  coldbrew: { name: 'Cold brew', say: 'You run 18% faster, and winding up doesn’t slow you down.', mod: { speed: .18, smooth: 1 } },
  jerky:    { name: 'Hot jerky', say: 'Whoever you hit catches fire, and lights up whoever they hit.', mod: { panBurn: 6 } },
  partymix: { name: 'Party mix', say: 'Let go on the flash and your pan goes all the way around.', mod: { spin: 1 } },
  crackers: { name: 'Graham crackers', say: 'S’mores go off twice as big.', mod: { smore: .7 } },
  sushi:    { name: 'Gas station sushi', say: 'Thieves get sick and run 35% slower.', mod: { sick: .35 } },
  beans:    { name: 'Canned beans', say: 'Your dash blows them back.', mod: { beans: 1 } },
  pickles:  { name: 'Jar of pickles', say: 'Zaps jump to 2 more.', mod: { chain: 2 } },
  gels:     { name: 'Energy gels', say: 'Dash 40% more often.', mod: { dashCd: .4 } },
  popcorn:  { name: 'Popping corn', say: 'They burst every time they bounce.', mod: { pop: 14 } },
  hotsauce: { name: 'Hot sauce', say: 'Fire hurts twice as much.', mod: { fire: 1 } },
  seltzer:  { name: 'Warm seltzer', say: 'When one stops rolling it shoots off again at somebody else. Once.', mod: { again: 1 } },
  trailmix: { name: 'Trail mix', say: '2 extra snacks every morning.', mod: { dawn: 2 } },
  granola:  { name: 'Old granola bar', say: 'The first 2 thieves each night break a tooth and drop everything.', mod: { tooth: 2 } },
  cheese:   { name: 'Old cheese', say: 'Thieves take this first, and it slows them down.', mod: { cheese: 1 } },
  syrup:    { name: 'Maple syrup', say: 'Whoever you hit picks up everyone they run into.', mod: { panSticky: 2 } },
  beansx:   { name: 'Espresso beans', say: 'Gear works 15% faster.', mod: { rate: .15 } },
  icecream: { name: 'Freeze-dried ice cream', say: 'Stuns last 60% longer.', mod: { stun: .6 } },
  rootbeer: { name: 'Root beer', say: 'Half again as many bottle caps.', mod: { caps: .5 } },
  cookie:   { name: 'Fortune cookie', say: 'One more thing to pick from every morning.', mod: { cards: 1 } },
  cake:     { name: 'Birthday cake', say: 'If the cooler runs out you eat this and keep going. Once.', mod: { cake: 1 } },
  ramen:    { name: 'Dry ramen brick', say: 'Your pan hits 30% harder.', mod: { pan: .3 } },
  chili:    { name: 'Chili', say: 'The campfire flares up and burns anyone who passes.', mod: { chili: 1 } },
  candy:    { name: 'Halloween candy', say: 'The horn costs half and stuns.', mod: { hornCheap: .5, hornStun: 1.1 } },
  ketchup:  { name: 'Ketchup soup', say: 'With 4 snacks or fewer left, your gear works 35% faster.', mod: { desperate: .35 } },
  burrito:  { name: 'Gas station burrito', say: 'Everyone you hit flies further and lands harder.', mod: { heft: .35 } },
  scraps:   { name: 'Cafeteria scraps', say: 'Every 12th one you scare off leaves a snack.', mod: { scraps: 12 } },
  slush:    { name: 'Slush', say: 'Frozen ones burst twice as wide and freeze whoever is close.', mod: { slush: 1 } },
  eggs:     { name: 'Hard-boiled eggs', say: 'Skunks do not bother you or your gear.', mod: { nose: 1 } },
}

// Things bolted to the van or worn. They cannot be stolen.
export const TUNES = {
  battery: { name: 'Bigger battery', say: '45 more charge every night.', mod: { charge: 45 } },
  solar:   { name: 'Solar blanket', say: 'The battery refills slowly, even at night.', mod: { regen: .55 } },
  lightbar:{ name: 'New bulbs', say: 'The headlights come on with the horn. Now they light up twice as much and hold them longer.', mod: { beamWide: .45, beamStun: .7 } },
  train:   { name: 'Train horn', say: 'The horn reaches further, throws harder and hurts.', mod: { hornR: .4, hornPush: .5, hornDmg: 18 } },
  iron:    { name: 'Cast iron pan', say: 'Hits 60% harder. Takes a little longer to wind up.', mod: { pan: .6, heavy: .22 } },
  skillet: { name: 'Paella pan', say: 'A third longer and a lot wider.', mod: { reach: .35 } },
  boots:   { name: 'Approach shoes', say: 'You run 12% faster and pick up caps from further away.', mod: { speed: .12, magnet: 1.2 } },
  latch:   { name: 'Cooler latch', say: 'The lid takes thieves twice as long.', mod: { latch: 1 } },
  mat:     { name: 'Welcome mat', say: 'They stop to wipe their feet by the cooler.', mod: { mat: .4 } },
  wax:     { name: 'Ski wax', say: 'Your dash goes half again as far and hits three times as hard.', mod: { dashFar: .5, dashHit: 2 } },
  helmet:  { name: 'Helmet', say: 'The first two knockdowns each night do nothing.', mod: { helmet: 2 } },
  chalk:   { name: 'Chalk', say: 'The flash on your pan lasts twice as long.', mod: { window: 1 } },
  tools:   { name: 'Duct tape', say: 'Upgrades cost a third less.', mod: { cheap: .33 } },
}

// Ways to pack for the trip.
export const KITS = {
  weekend:  { name: 'Weekender', say: 'Marshmallow slingshot and string lights.', gear: ['mallow', 'lights'], snacks: [], food: 9, caps: 0 },
  cook:     { name: 'Cook', say: 'Stove and hot jerky.', gear: ['stove'], snacks: ['jerky'], food: 9, caps: 6 },
  electric: { name: 'Electrician', say: 'Speaker, power station, a lot of cables.', gear: ['speaker', 'power'], snacks: [], food: 9, caps: 12 },
  dirtbag:  { name: 'Dirtbag', say: 'Crash pad, slackline, ketchup soup. Less food.', gear: ['pad', 'line'], snacks: ['ketchup'], food: 6, caps: 10 },
  skibum:   { name: 'Ski bum', say: 'Rock skis and a borrowed snow gun.', gear: ['skis', 'snow'], snacks: [], food: 7, caps: 0 },
  dogs:     { name: 'Dog person', say: 'You, Biscuit and cold brew.', gear: ['dog'], snacks: ['coldbrew'], food: 7, caps: 0 },
}

// The places. trails: directions critters come from, in turns of a circle seen from above (0 is screen right, .25 is toward you).
export const SITES = {
  camp1:   { name: 'Mirror Lake', trails: 2, likes: ['raccoon', 'chipmunk', 'goose'] },
  camp2:   { name: 'Aspen Meadow', trails: 3, likes: ['elk', 'chipmunk', 'porcupine'] },
  barn:    { name: 'The old barn', trails: 3, likes: ['raccoon', 'skunk', 'moth'] },
  springs: { name: 'The hot springs', trails: 2, likes: ['moth', 'skunk', 'elk'] },
  mill:    { name: 'The mill', trails: 3, likes: ['marmot', 'raccoon', 'goose'] },
  overlook:{ name: 'The crag', trails: 2, likes: ['marmot', 'chipmunk', 'porcupine'] },
  cabin:   { name: 'The empty cabin', trails: 3, likes: ['bear', 'raccoon', 'skunk'] },
  store:   { name: 'Switchback Supply', trails: 3, likes: ['raccoon', 'moth', 'marmot'] },
  pass:    { name: 'The ski lot', trails: 4, likes: ['raccoon', 'elk', 'chipmunk'] },
}
export const TWISTS = {
  fog:   { name: 'Fog', say: 'You only see them up close.' },
  wind:  { name: 'Windy', say: 'Fire spreads.' },
  rain:  { name: 'Rain', say: 'Everything is wet. Fire fizzles.' },
  cold:  { name: 'Cold snap', say: 'The battery starts at two thirds.' },
  moon:  { name: 'Full moon', say: 'More of them, more caps.' },
  powder:{ name: 'Powder', say: 'Everyone wades. The cold gets into them.' },
  patrol:{ name: 'No overnight parking', say: 'Security drives through. Stay out of the spotlight.' },
  hungry:{ name: 'Neighbors are grilling', say: 'They come in faster.' },
}
export const REWARDS = {
  gear:  { name: 'Free box', say: 'Take one thing.' },
  snack: { name: 'Gas station', say: 'Take one thing.' },
  tune:  { name: 'Van day', say: 'Time for one job.' },
  food:  { name: 'Leftovers', say: 'Take one thing.' },
  shop:  { name: 'Gear shop', say: 'Takes bottle caps.' },
  left:  { name: 'Left behind', say: 'Take one thing.' },
}
