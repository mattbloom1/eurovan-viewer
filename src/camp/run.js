// A trip: seven nights, what is in the cooler and on the van, and the choices between nights. No pictures here either.
import { TOP, GEAR, SNACKS, TUNES, KITS, SITES, TWISTS, CRITTERS, BOSSES } from './data.js'
import { Night, rand, EDGE, COOLER } from './sim.js'
const { cos, sin, hypot, min, max, floor, PI } = Math

export const NIGHTS = 7, SLOTS = 8
const first = new Set(['mallow', 'lights', 'stove', 'speaker', 'press', 'pad', 'skis'])
const firstSnacks = new Set(['coldbrew', 'jerky', 'crackers', 'partymix', 'trailmix', 'hotsauce', 'gels', 'cheese', 'granola', 'ramen', 'pickles', 'syrup', 'ketchup', 'burrito'])
// what a trip can unlock, in order. Each has a bumper sticker.
export const STICKERS = [
  { id: 'n2', name: 'Night one', goal: 'Make it to night 2.', on: s => s.best >= 2, gear: ['shower', 'line'], snacks: ['seltzer'] },
  { id: 'smore', name: 'S’mores', goal: 'Set off 10 s’more bursts in one trip.', on: (s, r) => r.tally.smores >= 10, gear: [], snacks: ['chili', 'icecream'] },
  { id: 'lid', name: 'Trash can lid', goal: 'Scare off the night 3 boss.', on: s => s.bosses >= 1, gear: ['decoy', 'dog'], snacks: ['sushi', 'scraps'], kit: 'dogs' },
  { id: 'bowl', name: '300 game', goal: 'Get 12 in a row off one swing.', on: (s, r) => r.tally.best >= 12, gear: ['pig'], snacks: ['popcorn', 'beans'], kit: 'cook' },
  { id: 'watts', name: '80 percent', goal: 'Win a night with the battery above 80%.', on: s => s.watts, gear: ['power'], snacks: ['candy'], kit: 'electric' },
  { id: 'pow', name: 'Gone skiing', goal: 'Reach night 4.', on: s => s.best >= 4, gear: ['snow'], snacks: ['slush'], kit: 'skibum' },
  { id: 'n5', name: 'Yield to moose', goal: 'Scare off the night 5 boss.', on: s => s.bosses >= 2, gear: ['candles'], snacks: ['beansx', 'eggs'] },
  { id: 'poor', name: 'Repeat offender', goal: 'Finish a trip, win or lose, 5 times.', on: s => s.trips >= 5, gear: ['chair'], snacks: ['rootbeer', 'cookie', 'cake'] },
  { id: 'win', name: 'Seven nights', goal: 'Finish night 7.', on: s => s.wins >= 1, gear: [], snacks: [], hard: 1 },
]
export const blank = () => ({ v: 1, trips: 0, wins: 0, best: 0, bosses: 0, watts: 0, hard: 0, got: [], taught: {} })
export const open = save => {
  const gear = new Set(first), snacks = new Set(firstSnacks), kits = new Set(['weekend', 'dirtbag'])
  for (const s of STICKERS) if (save.got.includes(s.id)) { s.gear.forEach(g => gear.add(g)); s.snacks.forEach(g => snacks.add(g)); if (s.kit) kits.add(s.kit) }
  return { gear, snacks, kits, hard: save.hard }
}

export class Run {
  constructor(kit = 'weekend', { seed = 1, hard = 0, save = blank() } = {}) {
    const K = KITS[kit]; Object.assign(this, { kit, seed, hard, night: 1, plain: K.food - (hard >= 3 ? 2 : 0), special: [...K.snacks], tunes: [], caps: K.caps, stop: null, been: [], stage: 'map', cake: null })
    this.gear = K.gear.map(id => ({ id, lv: 1 })); this.tally = { smores: 0, bowled: 0, scared: 0, stolen: 0, saved: 0, bosses: 0, dealt: {}, watts: 0 }
    this.rnd = rand(seed * 7919 + 13); this.open = open(save); for (const g of this.gear) this.open.gear.add(g.id)
    this.bosses = [this.rnd() < .5 ? 'lid' : 'honk', 'moose', 'naps']
    this.stops = this.choices()
  }
  // a trip as plain data and back, for the save
  pack() { const o = { ...this, open: 0, rnd: 0 }; delete o.open; delete o.rnd; return JSON.parse(JSON.stringify(o)) }
  static unpack(o, save) { const r = new Run(o.kit, { seed: o.seed, hard: o.hard, save }); Object.assign(r, JSON.parse(JSON.stringify(o))); for (const g of r.gear) r.open.gear.add(g.id); r.rnd = rand(o.seed * 7919 + 13 + o.night * 977 + (o.picks || 0)); return r }
  bossFor(n) { return n === 3 ? this.bosses[0] : n === 5 ? this.bosses[1] : n === 7 ? this.bosses[2] : '' }
  shuffle(a) { a = [...a]; for (let i = a.length; i-- > 1;) { const j = floor(this.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
  // two or three places to go next, each with its crowd, its twist and what you find there in the morning
  choices() {
    const n = this.night, boss = this.bossFor(n)
    if (n === 1) return [{ site: 'camp1', likes: ['raccoon', 'chipmunk', 'raccoon'], twist: '', reward: 'gear' }]
    if (n === NIGHTS) return [{ site: 'pass', likes: ['raccoon', 'chipmunk', 'elk'], twist: '', reward: 'win', boss }]
    const sites = this.shuffle(Object.keys(SITES).filter(s => s !== 'pass' && !this.been.slice(-3).includes(s))), out = []
    const rewards = this.shuffle(['snack', 'gear', 'tune', n % 2 ? 'food' : 'shop']); if (this.gear.length < 3 && !rewards.slice(0, 3).includes('gear')) rewards[0] = 'gear'
    const tw = this.shuffle(Object.keys(TWISTS))
    for (let i = 0; i < 3; i++) {
      const site = sites[i], likes = this.shuffle(SITES[site].likes).filter(c => !(c === 'bear' && n < 3) && !(c === 'elk' && n < 2)); while (likes.length < 3) likes.push('raccoon')
      const rough = !boss && i === 2, twist = this.rnd() < (n < 3 ? .3 : .62) || rough ? tw[i] : ''
      out.push({ site, likes, twist, reward: rewards[i], rough, boss })
    } return out
  }
  go(i) { this.stop = this.stops[i]; this.been.push(this.stop.site); this.stage = 'camp'; if (this.special.includes('cake') && !this.cake) this.cake = { used: false }; return this.stop }
  // ground: { solids, fire } from the place itself
  make(ground = {}, vanYaw = 0) {
    const s = this.stop, r = rand(this.seed * 31 + this.night * 101), k = SITES[s.site].trails, base = ground.trails || spread(k, r)
    return new Night({ seed: this.seed * 131 + this.night, night: this.night, hard: this.hard, trails: base, likes: s.likes, twist: s.twist, boss: s.boss, rough: s.rough, solids: ground.solids, fire: ground.fire, vanYaw,
      gear: this.gear.map((g, i) => ({ ...g, uid: i })), plain: this.plain, special: this.special, tunes: this.tunes, caps: this.caps, cake: this.cake })
  }
  finish(N) {
    this.plain = N.plain; this.special = [...N.special]; this.caps = N.caps; this.gear = N.gear.map(g => ({ id: g.id, lv: g.lv }))
    const t = this.tally, s = N.stats; for (const k of ['smores', 'bowled', 'scared', 'stolen', 'saved', 'out']) t[k] = (t[k] || 0) + s[k]; t.best = Math.max(t.best || 0, s.best); for (const k in s.dealt) t.dealt[k] = (t.dealt[k] || 0) + s.dealt[k]
    this.last = { scared: s.scared, lost: s.lost, clean: s.clean, best: s.best, out: s.out, dealt: { ...s.dealt } }; if (N.over === 'lost') { this.stage = 'lost'; return }
    if (N.power > N.full * .8) t.watts = 1
    if (this.stop.boss) t.bosses++
    if (this.night >= NIGHTS) { this.stage = 'won'; return }
    this.plain += N.p.dawn; this.stage = 'cards'; this.cards = this.deal(this.stop.reward, 3 + N.p.cards); this.picks = this.stop.rough ? 2 : 1
    if (this.stop.boss) this.bonus = true
  }
  deal(kind, n) {
    if (kind === 'food') { return [{ kind: 'food', n: 5 }, ...this.deal('snack', 1), ...this.deal('tune', 1)].slice(0, 3) }
    if (kind === 'shop') { const c = [...this.deal('gear', 2), ...this.deal('snack', 2), ...this.deal('tune', 1), { kind: 'food', n: 2 }]; for (const q of c) q.price = q.kind === 'food' ? 10 : q.kind === 'snack' ? 22 : q.kind === 'gear' ? (q.up ? 6 + q.up * 10 : 24) : 28; return c }
    let pool = []
    if (kind === 'gear') pool = this.shuffle([...this.open.gear]).map(id => { const g = this.gear.find(g => g.id === id); return g ? { kind, id, up: g.lv + 1 } : { kind, id } }).filter(c => (!c.up || c.up <= TOP) && (c.up || this.gear.length < SLOTS)).sort((a, b) => (a.up ? .4 : 0) - (b.up ? .4 : 0) + (this.rnd() - .5) * .5)
    if (kind === 'snack') pool = this.shuffle([...this.open.snacks]).filter(id => !this.special.includes(id) && !(id === 'cake' && this.cake)).map(id => ({ kind, id }))
    if (kind === 'tune') pool = this.shuffle(Object.keys(TUNES)).filter(id => !this.tunes.includes(id)).map(id => ({ kind, id }))
    return pool.slice(0, n)
  }
  take(i) {
    const c = this.cards[i]; if (!c || c.gone || (c.price && c.price > this.caps)) return false
    if (c.price) this.caps -= c.price
    if (c.kind === 'food') this.plain += c.n
    else if (c.kind === 'gear') { const g = this.gear.find(g => g.id === c.id); if (g) g.lv = min(TOP, g.lv + 1); else this.gear.push({ id: c.id, lv: 1 }) }
    else if (c.kind === 'snack') this.special.push(c.id); else this.tunes.push(c.id)
    c.gone = true; if (!c.price && --this.picks <= 0) this.next(); return true
  }
  next() {
    if (this.bonus) { this.bonus = false; this.picks = 1; this.cards = this.deal(this.stop.reward === 'snack' ? 'gear' : 'snack', 3); this.bossCards = true; return }
    this.bossCards = false; this.night++; this.cards = null; this.stage = 'map'; this.stops = this.choices()
  }
  // stickers earned by this trip; also moves the save forward
  settle(save) {
    const t = this.tally; save.trips += this.stage === 'lost' || this.stage === 'won' ? 1 : 0; save.best = max(save.best, this.night + (this.stage === 'won' ? 1 : 0)); save.bosses = max(save.bosses, t.bosses); if (t.watts) save.watts = 1
    if (this.stage === 'won') { save.wins++; save.hard = min(5, max(save.hard, this.hard + 1)) }
    const fresh = STICKERS.filter(s => !save.got.includes(s.id) && s.on(save, this)); save.got.push(...fresh.map(s => s.id)); return fresh
  }
}

// directions critters come from, well apart, kept off the camera's own side when there are few
export function spread(k, r) { const a = r(), out = []; for (let i = 0; i < k; i++) out.push(((a + (i + (r() - .5) * .45) / k) % 1 + 1) % 1); return out }

// the way in from a trail's end, as points every half meter from the cooler outward
export function path(N, trail) { const e = N.exits[trail], pts = []; let x = e.x, z = e.z; for (let i = 0; i < 140 && hypot(x - COOLER.x, z - COOLER.z) > .7; i++) { pts.push([x, z]); const [dx, dz] = N.way(N.toFood, x, z); x += dx * .4; z += dz * .4 } return pts.reverse() }

const SPOT = { lights: [3.4, .9], mallow: [2.6, 1.4], press: [1.7, -1.8], stove: [3, 1], speaker: [2.4, .9], shower: [4.2, -1.2], chair: [4.6, 0], decoy: [6.4, 1.1], power: [2.3, -1.1], candles: [1.6, 2], dog: [2, -2.2], pad: [3.4, 0], line: [4.4, 0], skis: [2.2, -.9], snow: [3.4, 1.1], pig: [3.2, 1.2] }
export function good(N, x, z, skip) {
  if (N.vanDist(x, z) < .5 || hypot(x - N.fire.x, z - N.fire.z) < 1.4 || hypot(x - COOLER.x, z - COOLER.z) < 1.2 || hypot(x, z - 1) > 11.5) return false
  for (const [a, b, r] of N.solids) if (hypot(x - a, z - b) < r + .5) return false
  for (const g of N.gear) if (g !== skip && g.set && hypot(x - g.x, z - g.z) < 1.15) return false
  return true
}
export function place(N, list = N.gear) {
  const ways = N.trails.map((_, i) => path(N, i)); for (const g of list) g.set = false
  list.forEach((g, i) => {
    const w = ways[i % ways.length], [d, side] = SPOT[g.id]; let done = false
    for (let k = 0; k < 60 && !done; k++) {
      const j = min(w.length - 2, max(0, Math.round((d + (k % 5 - 2) * .35 * floor(k / 5 + 1) * .5) / .4))), [x, z] = w[j], [x2, z2] = w[min(w.length - 1, j + 2)], l = hypot(x2 - x, z2 - z) || 1, s = side + (k > 5 ? (k % 3 - 1) * floor(k / 6) * .5 : 0)
      const px = x - (z2 - z) / l * s, pz = z + (x2 - x) / l * s; if (good(N, px, pz, g)) { g.x = px; g.z = pz; g.set = done = true }
    }
    for (let k = 0; k < 200 && !done; k++) { const a = k * 2.4, r = 2 + k * .045, x = COOLER.x + cos(a) * r, z = COOLER.z + sin(a) * r; if (good(N, x, z, g)) { g.x = x; g.z = z; g.set = done = true } }
    if (g.id === 'dog') { g.px = g.x; g.pz = g.z }
  }); return N
}
