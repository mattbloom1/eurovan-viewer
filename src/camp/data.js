// Last Campsite: every number and every word that describes a thing. No code that runs the night lives here.

export const HERO = { speed: 5.4, r: .32, dmg: 14, reach: 2.05, arc: 1.9, cd: .46, knock: 2.6, heavy: 1.7, dash: 4.2, dashT: .2, dashCd: 2.6, dashDmg: 12, pick: 1.0, magnet: 2.4 }
export const VAN = { charge: 100, beamCost: 16, beamT: 2.4, beamCd: 5, beamLen: 13, beamHalf: .42, beamStun: 1.5, hornCost: 12, hornCd: 7, hornR: 8, hornPush: 7 }

// nerve: what it takes to scare one off. w: weight, up to 1.5 can be sent flying. cost: share of a night's budget.
export const CRITTERS = {
  raccoon:   { name: 'Raccoon', nerve: 27, speed: 2.5, r: .38, w: 1, cost: 3, caps: 1, tip: 'Grabs a snack and bolts for the trees.' },
  chipmunk:  { name: 'Chipmunks', nerve: 8, speed: 3.6, r: .2, w: .45, cost: 1, caps: .34, pack: 7, tip: 'Small, fast, and never alone.' },
  moth:      { name: 'Moths', nerve: 13, speed: 2.9, r: .22, w: .3, cost: 1.3, caps: .4, fly: 1.5, pack: 4, tip: 'Swarm anything electric and drain the van.' },
  porcupine: { name: 'Porcupine', nerve: 78, speed: 1.45, r: .42, w: 1.3, cost: 5, caps: 2, tip: 'Do not touch. Let your gear handle it, or stun it first.' },
  skunk:     { name: 'Skunk', nerve: 46, speed: 1.75, r: .34, w: .9, cost: 4, caps: 1.6, tip: 'Its cloud shuts your gear down. Fire makes the cloud go off.' },
  marmot:    { name: 'Marmot', nerve: 40, speed: 2.6, r: .34, w: 1, cost: 4, caps: 1.6, tip: 'Unplugs your electric gear. Run over to plug it back in.' },
  goose:     { name: 'Goose', nerve: 68, speed: 3.3, r: .36, w: 1.2, cost: 6, caps: 2.4, tip: 'Does not want snacks. Wants you. Not scared of the horn.' },
  elk:       { name: 'Elk', nerve: 150, speed: 2.2, r: .8, w: 5, cost: 9, caps: 4, tip: 'Charges straight through camp. High beams freeze it.' },
  bear:      { name: 'Bear', nerve: 300, speed: 1.6, r: .85, w: 8, cost: 15, caps: 7, tip: 'Slow and stubborn. Takes three snacks at once.' },
}
export const BOSSES = {
  lid:   { name: 'Big Lid', line: 'He brought his own garbage can lid.', nerve: 620, speed: 2.0, r: .75, w: 6, caps: 30, tip: 'The lid blocks hits from the front. Get behind him, or blind him.' },
  honk:  { name: 'Sergeant Honk', line: 'The whole flock answers to him.', nerve: 560, speed: 3.0, r: .6, w: 5, caps: 30, tip: 'Watch for the flyover, then hit him while he catches his breath.' },
  moose: { name: 'The Moose', line: 'He thinks your van is another moose.', nerve: 1150, speed: 2.0, r: 1.05, w: 12, caps: 40, tip: 'Freeze the charge with your high beams.' },
  naps:  { name: 'Old Two Naps', line: 'He slept through the first six nights.', nerve: 2300, speed: 1.75, r: 1.15, w: 14, caps: 60, tip: 'He heals when he naps. Wake him up.' },
}

// Gear. e: runs on the van's battery, use: battery per shot. Each list is levels 1, 2, 3.
export const GEAR = {
  lights:  { name: 'String lights', tag: 'Zap', e: 1, use: .55, range: [4.2, 4.6, 5], dmg: [11, 16, 23], cd: [1.15, 1.05, .9], chain: [2, 3, 5], say: 'Zaps critters in a chain. Wet ones take double.' },
  mallow:  { name: 'Marshmallow slinger', tag: 'Sticky', range: [7.5, 8.2, 9], dmg: [8, 12, 17], cd: [1.05, .9, .72], sticky: [2.6, 3, 3.6], air: 1, say: 'Long range. Sticky critters are slow, and go up like s’mores near fire.' },
  press:   { name: 'French press mortar', tag: 'Wet', min: 3, range: [11, 12, 13], dmg: [17, 26, 38], cd: [3, 2.7, 2.3], splash: [1.7, 2, 2.4], say: 'Lobs hot coffee. Splashes a group and soaks them.' },
  stove:   { name: 'Two-burner stove', tag: 'Fire', range: [3, 3.4, 3.8], dmg: [4.5, 6.5, 9.5], cd: [.25, .25, .25], burn: [4, 6, 9], say: 'Short jets of flame. Sets critters on edge, and on fire.' },
  speaker: { name: 'Bluetooth speaker', tag: 'Push', e: 1, use: 1.1, range: [3.6, 4.1, 4.7], dmg: [6, 9, 14], cd: [2.4, 2.2, 1.9], push: [5, 6, 7.2], say: 'Drops the bass and shoves everything back.' },
  shower:  { name: 'Solar shower', tag: 'Wet', range: [3.6, 4.1, 4.7], dmg: [1.6, 2.6, 4], cd: [.25, .25, .25], slow: [.3, .36, .42], say: 'A steady spray. Soaked critters are slow and conduct very well.' },
  chair:   { name: 'Trick camp chair', tag: 'Fling', range: [1, 1.15, 1.3], dmg: [26, 38, 55], cd: [4.6, 3.8, 2.9], fling: [9, 10, 11.5], say: 'Collapses on whoever sits down, like the real one. Flings them into the others.' },
  decoy:   { name: 'Decoy cooler', tag: 'Lure', range: [6, 7, 8], hold: [3, 5, 7], cd: [1, 1, 1], dmg: [0, 0, 0], say: 'Full of celery. Thieves carry it off and never come back.' },
  power:   { name: 'Power station', tag: 'Boost', range: [3.4, 3.9, 4.4], boost: [.22, .32, .45], store: [30, 45, 65], cd: [1, 1, 1], dmg: [0, 0, 0], say: 'More battery for the night, and gear close to it works faster.' },
  candles: { name: 'Roman candles', tag: 'Blast', range: [15, 16, 17], dmg: [46, 66, 95], cd: [8.5, 7.5, 6.2], splash: [2.6, 3, 3.4], stun: .9, air: 1, say: 'One big, very illegal blast at a time.' },
  dog:     { name: 'Biscuit', tag: 'Good dog', range: [9, 11, 13], dmg: [9, 13, 19], cd: [.9, .8, .7], speed: [4.4, 5, 5.7], stun: .45, say: 'Barks thieves to a stop and fetches dropped snacks. Mostly gives them back.' },
}
export const COST = [14, 30]               // caps to reach level 2, level 3

// Special snacks. While one sits in the cooler its power is on; if a thief gets away with it, it is gone.
export const SNACKS = {
  coldbrew: { name: 'Cold brew', say: 'You run 18% faster.', mod: { speed: .18 } },
  jerky:    { name: 'Ghost pepper jerky', say: 'Your pan sets critters on fire.', mod: { panBurn: 6 } },
  partymix: { name: 'Party mix', say: 'Every fourth swing goes all the way around, twice as hard.', mod: { spin: 1 } },
  crackers: { name: 'Graham crackers', say: 'S’more bursts are twice as big and hit harder.', mod: { smore: .7 } },
  sushi:    { name: 'Gas station sushi', say: 'Anyone who steals from you feels unwell. Thieves run 35% slower.', mod: { sick: .35 } },
  beans:    { name: 'Canned beans', say: 'Your dash leaves a gust that blows critters back.', mod: { beans: 1 } },
  pickles:  { name: 'Jar of pickles', say: 'Pickles conduct. Zaps jump to 2 more critters.', mod: { chain: 2 } },
  gels:     { name: 'Energy gels', say: 'You can dash 40% more often.', mod: { dashCd: .4 } },
  popcorn:  { name: 'Popping corn', say: 'Critters you send flying burst where they land.', mod: { pop: 16 } },
  hotsauce: { name: 'Hot sauce', say: 'Fire hurts twice as much.', mod: { fire: 1 } },
  seltzer:  { name: 'Warm seltzer', say: 'Splashes are 30% wider and critters stay wet twice as long.', mod: { wet: 1, splash: .3 } },
  trailmix: { name: 'Trail mix', say: 'Find 2 extra snacks every morning.', mod: { dawn: 2 } },
  granola:  { name: 'Ancient granola bar', say: 'The first 2 thieves each night chip a tooth and drop everything.', mod: { tooth: 2 } },
  cheese:   { name: 'Very old cheese', say: 'Thieves always grab this first, and struggle with it.', mod: { cheese: 1 } },
  syrup:    { name: 'Maple syrup', say: 'Your pan makes critters sticky.', mod: { panSticky: 2 } },
  beansx:   { name: 'Chocolate espresso beans', say: 'Gear works 15% faster.', mod: { rate: .15 } },
  icecream: { name: 'Freeze-dried ice cream', say: 'Stuns last 60% longer.', mod: { stun: .6 } },
  rootbeer: { name: 'Root beer', say: 'Critters drop half again as many bottle caps.', mod: { caps: .5 } },
  cookie:   { name: 'Fortune cookie', say: 'One more card to choose from every morning.', mod: { cards: 1 } },
  cake:     { name: 'Emergency birthday cake', say: 'If the cooler runs out, you eat this and everyone in camp panics. Once.', mod: { cake: 1 } },
  ramen:    { name: 'Dry ramen brick', say: 'Your pan hits 30% harder.', mod: { pan: .3 } },
  chili:    { name: 'Four-alarm chili', say: 'The campfire flares up and burns anyone who passes.', mod: { chili: 1 } },
  candy:    { name: 'Fun-size candy', say: 'The horn costs half and stuns.', mod: { hornCheap: .5, hornStun: 1.1 } },
  eggs:     { name: 'Hard-boiled eggs', say: 'Skunk clouds do not bother you or your gear.', mod: { nose: 1 } },
}

// Things bolted to the van or worn. They cannot be stolen.
export const TUNES = {
  battery: { name: 'Bigger battery', say: '45 more charge every night.', mod: { charge: 45 } },
  solar:   { name: 'Solar blanket', say: 'The battery refills slowly, even by moonlight. Do not ask how.', mod: { regen: .55 } },
  lightbar:{ name: 'Brighter bulbs', say: 'High beams reach wider and stun longer.', mod: { beamWide: .45, beamStun: .7 } },
  train:   { name: 'Train horn', say: 'The horn reaches further, shoves harder and hurts.', mod: { hornR: .4, hornPush: .5, hornDmg: 18 } },
  iron:    { name: 'Cast iron pan', say: 'Your pan hits 35% harder.', mod: { pan: .35 } },
  skillet: { name: 'Paella pan', say: 'Your pan reaches 35% further.', mod: { reach: .35 } },
  boots:   { name: 'Trail runners', say: 'You run 12% faster and grab caps from further away.', mod: { speed: .12, magnet: 1.2 } },
  latch:   { name: 'Cooler latch', say: 'Thieves need twice as long to get the lid open.', mod: { latch: 1 } },
  mat:     { name: 'Welcome mat', say: 'Critters close to the cooler stop to wipe their feet.', mod: { mat: .4 } },
  tools:   { name: 'Zip ties', say: 'Upgrades cost a third less.', mod: { cheap: .33 } },
}

// Ways to pack for the trip.
export const KITS = {
  weekend:  { name: 'The weekender', say: 'Marshmallows and string lights. A bit of everything.', gear: ['mallow', 'lights'], snacks: [], food: 9, caps: 0 },
  cook:     { name: 'The camp cook', say: 'A stove and ghost pepper jerky. Everything is a kitchen.', gear: ['stove'], snacks: ['jerky'], food: 9, caps: 6 },
  electric: { name: 'The gadget person', say: 'Speaker, power station and a lot of cables.', gear: ['speaker', 'power'], snacks: [], food: 8, caps: 0 },
  dogs:     { name: 'The dog person', say: 'You and Biscuit against the forest.', gear: ['dog'], snacks: ['coldbrew'], food: 8, caps: 10 },
}

// The places. trails: directions critters come from, in turns of a circle seen from above (0 is screen right, .25 is toward you).
export const SITES = {
  camp1:   { name: 'Mirror Lake', trails: 2, likes: ['raccoon', 'chipmunk', 'goose'] },
  camp2:   { name: 'Aspen Meadow', trails: 3, likes: ['elk', 'chipmunk', 'porcupine'] },
  barn:    { name: 'The old barn', trails: 3, likes: ['raccoon', 'skunk', 'moth'] },
  springs: { name: 'The hot springs', trails: 2, likes: ['moth', 'skunk', 'elk'] },
  mill:    { name: 'The mill', trails: 3, likes: ['marmot', 'raccoon', 'goose'] },
  overlook:{ name: 'The overlook', trails: 2, likes: ['marmot', 'moth', 'porcupine'] },
  cabin:   { name: 'The empty cabin', trails: 3, likes: ['bear', 'raccoon', 'skunk'] },
  store:   { name: 'Switchback Supply', trails: 3, likes: ['raccoon', 'moth', 'marmot'] },
  pass:    { name: 'The pass', trails: 4, likes: ['raccoon', 'elk', 'chipmunk'] },
}
export const TWISTS = {
  fog:   { name: 'Fog', say: 'You only see them when they are close.' },
  wind:  { name: 'Windy', say: 'Fire spreads from critter to critter.' },
  rain:  { name: 'Drizzle', say: 'Everyone is wet. Fire fizzles.' },
  cold:  { name: 'Cold snap', say: 'The battery starts the night at two thirds.' },
  moon:  { name: 'Full moon', say: 'More critters, and more caps.' },
  hungry:{ name: 'Potluck next door', say: 'Everyone smelled it. They come in faster.' },
}
export const REWARDS = {
  gear:  { name: 'New gear', say: 'Pick one of three.' },
  snack: { name: 'Special snack', say: 'Pick one of three.' },
  tune:  { name: 'Van and kit', say: 'Pick one of three.' },
  food:  { name: 'Full cooler', say: '5 more plain snacks.' },
  shop:  { name: 'Shop', say: 'Spend your bottle caps.' },
}
