// One night at camp. Pure rules: no pictures, no sound, runs in node. The view reads its lists and drains `events`.
// Ground is x (screen right) and z (toward the camera). The van sits at 0,0; the cooler in front of its slider.
import { HERO, VAN, CRITTERS, BOSSES, GEAR, COST, TOP, SNACKS, TUNES } from './data.js'

export const rand = seed => { let s = seed >>> 0 || 1; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
const { hypot, min, max, PI, cos, sin, atan2, abs, floor, sqrt } = Math
const TAU = PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v
const turn = (a, b) => { let d = (b - a) % TAU; return d > PI ? d - TAU : d < -PI ? d + TAU : d }

export const TUNE = { b0: 50, b1: 30, b2: 3.5, h1: .3, h2: .05, run: 1.5, open: .7, nerve: 2.1, load: [1.35, 1.6, 1.1, 1.5, 1.3, 1.4, .85], bear: .7, auto: .6, chain: 1 }   // auto: what gear does by itself, next to what it does to anything you bat into it
export const EDGE = 17, COOLER = { x: 0, z: 3.1 }
const CELL = .8, G = 46, HALF = CELL * G / 2

const GATE = new Set(['mallow', 'press', 'shower', 'stove', 'snow', 'skis', 'line'])   // things fly through these and come out changed; everything else they bounce off
const SMASH = new Set(['pan', 'dash', 'skis', 'pig', 'bowl', 'pad', 'rock'])   // what breaks ice

export class Night {
  constructor(o) {
    this.o = o; this.rnd = rand(o.seed || 1); this.n = o.night || 1; this.hard = o.hard || 0
    this.events = []; this.t = 0; this.clock = 0; this.id = 1; this.over = null
    // perks: snacks count only while they are in the cooler, tunes always
    this.tunes = o.tunes || []
    this.plain = o.plain ?? 10; this.special = [...(o.special || [])]; this.used = new Set()
    this.caps = o.caps || 0; this.perks()
    this.vanYaw = o.vanYaw || 0
    this.solids = o.solids || []; this.fire = o.fire || { x: 4.4, z: 3.4 }
    this.trails = o.trails || [.6, .9]; this.exits = this.trails.map(a => ({ x: cos(a * TAU) * EDGE, z: sin(a * TAU) * EDGE + 1 }))
    this.twist = o.twist || ''
    this.hero = { x: 1.6, z: 4.6, vx: 0, vz: 0, a: PI / 2, swing: 0, cd: 0, side: 1, dash: 0, dashCd: 0, down: 0, safe: 0, wind: 0, aim: PI / 2, k: 0, buf: 0, held: false, lunge: 0 }
    this.gear = (o.gear || []).map(g => this.newGear(g))
    this.critters = []; this.drops = []; this.coins = []; this.shots = []; this.clouds = []; this.blasts = []; this.toys = []; this.runs = []; this.bumps = 0; this.spot = null
    const store = this.gear.reduce((a, g) => a + (g.id === 'power' ? GEAR.power.store[g.lv - 1] : 0), 0)
    this.full = VAN.charge + this.p.charge + store; this.power = this.full * (this.twist === 'cold' ? .66 : 1); this.dark = false
    this.beam = 0; this.hornCd = 0; this.tooth = this.p.tooth
    this.stats = { scared: 0, grabs: 0, came: 0, stolen: 0, saved: 0, smores: 0, bowled: 0, dealt: {}, lost: [], best: 0, out: 0, clean: 0 }
    this.grid(); this.schedule()
  }

  perks() {
    const p = { speed: 0, panBurn: 0, spin: 0, smore: 0, sick: 0, smooth: 0, again: 0, heavy: 0, window: 0, beans: 0, chain: 0, dashCd: 0, pop: 0, fire: 0, splash: 0, dawn: 0, tooth: 0, cheese: 0, panSticky: 0, rate: 0, stun: 0, caps: 0, cards: 0, cake: 0, pan: 0, chili: 0, hornCheap: 0, hornStun: 0, nose: 0, charge: 0, regen: 0, beamWide: 0, beamStun: 0, hornR: 0, hornPush: 0, hornDmg: 0, reach: 0, magnet: 0, latch: 0, mat: 0, cheap: 0, desperate: 0, heft: 0, scraps: 0, slush: 0, dashFar: 0, dashHit: 0, helmet: 0 }
    for (const s of this.special) for (const [k, v] of Object.entries(SNACKS[s].mod)) p[k] += v
    for (const s of this.tunes) for (const [k, v] of Object.entries(TUNES[s].mod)) p[k] += v
    this.p = p
  }
  get mad() { return this.p.desperate && this.food <= 4 ? this.p.desperate : 0 }
  get food() { return this.plain + this.special.length }
  ev(e, o) { this.events.push({ e, ...o }) }
  newGear(g) { return { id: g.id, lv: g.lv || 1, x: g.x, z: g.z, a: g.a || PI / 2, cd: this.rnd() * .5, down: 0, fix: 0, fired: 0, hold: GEAR[g.id].hold?.[(g.lv || 1) - 1] || 0, uid: g.uid, ...(g.id === 'dog' ? { px: g.x, pz: g.z, pa: 0, run: 0, carry: null, bark: 0 } : {}) } }

  // ---- finding a way through camp ------------------------------------------------------------------------------
  cell(x, z) { return [clamp(floor((x + HALF) / CELL), 0, G - 1), clamp(floor((z - 1 + HALF) / CELL), 0, G - 1)] }
  vanDist(x, z, pad = 0) {   // distance outside the van's box, negative inside
    const c = cos(this.vanYaw), s = sin(this.vanYaw), u = x * c + z * s, v = -x * s + z * c
    const dx = abs(u) - 2.42 - pad, dz = abs(v) - .96 - pad
    return dx > 0 && dz > 0 ? hypot(dx, dz) : max(dx, dz)
  }
  grid() {
    const block = this.block = new Uint8Array(G * G)
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const x = (i + .5) * CELL - HALF, z = (j + .5) * CELL - HALF + 1
      if (this.vanDist(x, z) < .4 || hypot(x - this.fire.x, z - this.fire.z) < .8) { block[j * G + i] = 1; continue }
      for (const [sx, sz, r] of this.solids) if (hypot(x - sx, z - sz) < r + .3) { block[j * G + i] = 1; break }
    }
    this.toFood = this.field([COOLER]); this.toExit = this.field(this.exits)
  }
  field(goals) {
    const d = new Float32Array(G * G).fill(1e6), q = []
    for (const g of goals) { const [i, j] = this.cell(g.x, g.z); d[j * G + i] = 0; q.push(j * G + i) }
    for (let h = 0; h < q.length; h++) {   // relax until steady: small grid, cheap enough
      const k = q[h], i = k % G, j = (k - i) / G
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if (!a && !b) continue
        const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= G || v >= G) continue
        const m = v * G + u, w = d[k] + (a && b ? 1.414 : 1) * (this.block[m] ? 12 : 1)
        if (w < d[m] - 1e-4) { d[m] = w; q.push(m) }
      }
    }
    return d
  }
  way(f, x, z) {
    const gx = (x + HALF) / CELL - .5, gz = (z - 1 + HALF) / CELL - .5
    const at = (a, b) => { const i = clamp(a, 0, G - 1.001), j = clamp(b, 0, G - 1.001), u = floor(i), v = floor(j), p = i - u, q = j - v, k = v * G + u
      return (f[k] * (1 - p) + f[k + 1] * p) * (1 - q) + (f[k + G] * (1 - p) + f[k + G + 1] * p) * q }
    const dx = at(gx - .7, gz) - at(gx + .7, gz), dz = at(gx, gz - .7) - at(gx, gz + .7), l = hypot(dx, dz) || 1
    return [dx / l, dz / l]
  }
  push(o, r) {   // keep a body out of the van, the trees and the fire
    const d = this.vanDist(o.x, o.z)
    if (d < r) {
      const c = cos(this.vanYaw), s = sin(this.vanYaw); let u = o.x * c + o.z * s, v = -o.x * s + o.z * c
      const du = 2.42 + r - abs(u), dv = .96 + r - abs(v)
      if (dv < du) v += (v < 0 ? -1 : 1) * dv; else u += (u < 0 ? -1 : 1) * du
      o.x = u * c - v * s; o.z = u * s + v * c
    }
    for (const [sx, sz, sr] of this.solids) { const dx = o.x - sx, dz = o.z - sz, l = hypot(dx, dz), m = sr + r; if (l < m && l > 1e-3) { o.x = sx + dx / l * m; o.z = sz + dz / l * m } }
    const dx = o.x - this.fire.x, dz = o.z - this.fire.z, l = hypot(dx, dz); if (l < .75 + r && l > 1e-3) { o.x = this.fire.x + dx / l * (.75 + r); o.z = this.fire.z + dz / l * (.75 + r) }
  }

  // ---- who comes, and when ---------------------------------------------------------------------------------------
  schedule() {
    const { n, rnd } = this, moon = this.twist === 'moon', list = this.plan = []
    let budget = (TUNE.b0 + TUNE.b1 * (n - 1) + TUNE.b2 * (n - 1) ** 2) * (1 + .16 * this.hard) * (moon ? 1.3 : 1) * (this.o.rough ? 1.25 : 1) * (this.o.boss ? .85 : 1.35) * (TUNE.load[n - 1] ?? 1)
    this.capK = min(1, (22 + 8 * n) / (budget * .36)) * (moon ? 1.3 : 1)
    this.nerve = TUNE.nerve * (1 + TUNE.h1 * (n - 1) + TUNE.h2 * (n - 1) ** 2) * (1 + .1 * this.hard)
    const likes = this.o.likes || ['raccoon', 'chipmunk'], share = [.24, .33, .43], start = [2.5, 32, 64], len = [18, 20, 24]
    const heavy = n <= 1 ? ['raccoon', 'chipmunk'] : likes
    if (n === 1) { budget *= 1.75; this.nerve *= .82; share.splice(0, 3, .22, .33, .45); start.splice(0, 3, 1.5, 24, 50); len.splice(0, 3, 15, 18, 22) }   // the first night is a brawl with small fry
    for (let w = 0; w < 3; w++) {
      let left = budget * share[w], k = 0; const groups = []
      while (left > .5 && k++ < 120) {
        const f = rnd(); let id = f < .42 ? heavy[0] : f < .72 ? heavy[1] || heavy[0] : f < .88 ? heavy[2] || heavy[0] : 'raccoon'
        const C = CRITTERS[id]
        if ((id === 'bear' && (n < 3 || w === 0)) || (id === 'elk' && n < 2) || C.cost > left + 2.5) id = left >= 3 ? 'raccoon' : 'chipmunk'
        const c = CRITTERS[id], many = c.pack ? min(c.pack, max(2, floor(left / c.cost))) : 1
        groups.push([id, many]); left -= c.cost * many
      }
      const T = floor(rnd() * this.trails.length), U = floor(rnd() * this.trails.length)
      groups.forEach(([id, many], i) => {
        const f = groups.length > 1 ? i / (groups.length - 1) : 0, at = start[w] + len[w] * (f < .55 ? f : .55 + (f - .55) * .3 + .3) + rnd() * 1.2, trail = rnd() < .55 ? T : rnd() < .5 ? U : floor(rnd() * this.trails.length)   // each push ends in a rush, and most of it comes one way, so there is a crowd to hit
        for (let m = 0; m < many; m++) list.push({ t: at + m * (many > 1 ? .13 : .28), id, trail, w, ...(n === 1 && w === 0 && i < 2 ? { near: 1 } : {}) })
      })
      list.push({ t: start[w] - 2, wave: w })
    }
    if (this.o.boss) list.push({ t: 40, boss: this.o.boss, trail: floor(rnd() * this.trails.length) })
    list.sort((a, b) => a.t - b.t); this.next = 0; this.length = list[list.length - 1].t
    // one night in two somebody else's raccoon cuts through with a sack of caps, and there is always junk lying around worth hitting
    if (n > 1 && rnd() < .6) { list.push({ t: 14 + rnd() * 40, sack: 1, trail: floor(rnd() * this.trails.length) }); list.sort((a, b) => a.t - b.t) }
    const junk = n === 1 ? ['tank', 'tank'] : ['tank', 'tank', ['bowl', 'beach', 'tank'][floor(rnd() * 3)]]; if (this.o.boss) junk.push('bowl', 'tank')
    for (const k of junk) this.toy(k)
  }
  // a spot next to the way in from a trail, so what lies there is in the thick of it
  beside(trail, far, off) {
    let { x, z } = this.exits[trail], a = 0, b = 0; for (let i = 0; i < 140 && hypot(x - COOLER.x, z - COOLER.z) > far; i++) { [a, b] = this.way(this.toFood, x, z); x += a * .4; z += b * .4 } return [x - b * off, z + a * off]
  }
  // something to bat around: a propane tank, a bowling ball, a beach ball
  toy(k) {
    let x = 0, z = 0; for (let i = 0; i < 40; i++) { const far = 3.6 + this.rnd() * 4.4, side = this.rnd() < .5 ? -1 : 1; [x, z] = this.beside((this.toys.length + (i / 10 | 0)) % this.trails.length, far, side * (.5 + this.rnd() * 1.1)); if (this.vanDist(x, z) > 1 && hypot(x - this.fire.x, z - this.fire.z) > 2 && this.solids.every(([sx, sz, r]) => hypot(x - sx, z - sz) > r + .9) && this.gear.every(g => hypot(g.x - x, g.z - z) > 1.3) && this.toys.every(g => hypot(g.x - x, g.z - z) > 2)) break }
    const T = { tank: [.34, 1.2], bowl: [.26, 1.3], beach: [.46, .5] }[k], q = { toy: k, uid: this.id++, C: {}, x, z, y: 0, r: T[0], w: T[1], a: this.rnd() * TAU, air: null, t: 0 }; this.toys.push(q); return q
  }
  spawn(id, trail, more = {}) {
    const boss = BOSSES[id], C = boss || CRITTERS[id], e = this.exits[trail % this.exits.length], a = this.rnd() * TAU, r = this.rnd() * 1.2
    const nv = C.nerve * (boss ? (1 + .14 * this.hard) * (id === 'naps' ? TUNE.bear : 1) : this.nerve)
    const f = more.near ? .55 : 1, c = { id, uid: this.id++, C, boss: !!boss, x: e.x * f + cos(a) * r, z: e.z * f + sin(a) * r, y: C.fly || 0, vx: 0, vz: 0, kx: 0, kz: 0, a: atan2(-e.z, -e.x), nerve: nv, full: nv, r: C.r, w: C.w,
      st: 'come', t: 0, stun: 0, wet: this.twist === 'rain' ? 1e9 : 0, sticky: 0, stickyK: 0, burn: 0, burnT: 0, carry: [], hot: 0, trail, gait: this.rnd() * 9, speed: C.speed * (.92 + this.rnd() * .16) * (this.twist === 'hungry' ? 1.18 : 1) * (boss ? 1 : 1 + .025 * (this.n - 1)), n: 0, ...more }
    this.stats.came++; this.critters.push(c); this.ev(boss ? 'boss' : 'spawn', { c }); return c
  }

  // ---- hurting, scaring, sending flying ---------------------------------------------------------------------------
  live(c) { return c.st !== 'flee' && c.st !== 'gone' && c.st !== 'duped' }
  hit(c, dmg, o = {}) {
    if (!this.live(c)) return
    if (c.id === 'lid' && c.lid && !(c.stun > 0) && o.x !== undefined && !o.pierce) {
      if (abs(turn(c.a, atan2(o.z - c.z, o.x - c.x))) < 1.15) { dmg *= .12; o = { ...o, launch: 0, knock: 0 }; this.ev('clang', { x: c.x, z: c.z }) }
    }
    if (c.st === 'nap') { c.woke = (c.woke || 0) + dmg }
    const s = o.src || 'pan'; if (GEAR[s] && !o.bump) dmg *= TUNE.auto
    c.nerve -= dmg; c.hot = .16; this.stats.dealt[s] = (this.stats.dealt[s] || 0) + min(dmg, c.nerve + dmg)
    this.ev('hit', { x: c.x, z: c.z, y: c.y + c.r, dmg, c, el: o.el || '', big: !!o.big })
    if (c.ice > 0 && (o.big || SMASH.has(s))) this.shatter(c)
    const k = (o.knock || 0) / max(.7, c.w) * (c.st === 'charge' ? .1 : 1)
    if (k && o.x !== undefined) { const dx = c.x - o.x, dz = c.z - o.z, l = hypot(dx, dz) || 1; c.kx += dx / l * k * 3.2; c.kz += dz / l * k * 3.2 }
    if (c.sack > 0 && dmg > 3) { c.sack--; this.pay(c.x, c.z, 3); this.ev('spill', { x: c.x, z: c.z }) }
    if (c.nerve <= 0) return this.scare(c, o)
    if (o.launch && c.w <= 1.5) this.toss(c, o)
  }
  drop(c) { for (const k of c.carry) { const a = this.rnd() * TAU; this.drops.push({ k, x: c.x, z: c.z, y: .8, vx: cos(a) * 1.4, vz: sin(a) * 1.4, vy: 2.6, t: 0 }); this.ev('drop', { k, x: c.x, z: c.z }) } c.carry = [] }
  scare(c, o = {}) {
    const from = { x: o.x ?? 0, z: o.z ?? 0 }
    this.drop(c); this.stats.scared++; if (this.p.scraps && this.stats.scared % this.p.scraps === 0) { this.drops.push({ k: 'plain', x: c.x, z: c.z, y: .8, vx: 0, vz: 0, vy: 2.6, t: 0 }); this.ev('scrap', { x: c.x, z: c.z }) }
    c.st = 'flee'; c.t = 0; c.burn = 0; c.stun = 0
    let n = c.C.caps * (1 + this.p.caps) * (c.boss ? 1 : this.capK); n = floor(n) + (this.rnd() < n % 1 ? 1 : 0)
    for (let i = 0; i < n; i++) { const a = this.rnd() * TAU, s = 1 + this.rnd() * 2.2; this.coins.push({ x: c.x, z: c.z, y: .4, vx: cos(a) * s, vz: sin(a) * s, vy: 3 + this.rnd() * 2, t: 0 }) }
    this.ev(c.boss ? 'bossdown' : 'scared', { c, x: c.x, z: c.z, el: o.el })
    if (c.w <= 1.5 && (o.launch || o.big)) this.toss(c, { ...from, ...o, launch: max(o.launch || 0, 9) }, true)
    if (c.boss) for (const q of this.critters) if (q !== c && this.live(q)) { q.nerve *= .5; q.stun = max(q.stun, 1.5) }
  }
  // Send one flying. o.dir says which way, or else it is straight away from o.x, o.z. A run is everything that comes out of one swing
  toss(c, o, bye) {
    let [dx, dz] = o.dir || [c.x - (o.x ?? c.x - 1), c.z - (o.z ?? c.z)]; const l = hypot(dx, dz) || 1, v = min(34, o.launch * (1 + (c.toy ? 0 : this.p.heft)) / max(.5, c.w) ** .3), was = c.air; dx /= l; dz /= l
    if (!bye && !c.toy) { this.drop(c); c.back = 'come' }
    const run = o.run || this.chain(c.x, c.z)
    c.air = { vx: dx * v, vz: dz * v, vy: 2.2 + v * .09 + (o.lift || 0), hit: new Set([c.uid, ...(o.by ? [o.by] : [])]), gear: new Map(), run, t: 0, slide: false, pops: 0, fire: o.fire || was?.fire || 0, goo: o.goo || was?.goo || 0, snow: was?.snow || 0, slick: c.toy === 'bowl' || was?.slick || 0, wet: was?.wet || 0, again: was?.again || 0 }
    c.y = max(c.y, .15); c.kx = c.kz = 0; this.ev('launch', { c, x: c.x, z: c.z, v })
  }
  chain(x, z) { const r = { n: 0, x, z, t: this.t }; this.runs.push(r); return r }
  link(r, x, z, c) { if (!r) return; r.n++; r.x = x; r.z = z; r.t = this.t; if (r.n > this.stats.best) this.stats.best = r.n; if (r.n > 1) this.ev('chain', { n: r.n, x, z, c }) }
  stepRuns() {
    for (let i = this.runs.length; i--;) { const r = this.runs[i]; if (this.t - r.t < .3 || this.critters.some(c => c.air?.run === r) || this.toys.some(c => c.air?.run === r) || this.shots.some(s => s.run === r)) continue
      this.runs.splice(i, 1); const pay = r.n < 3 ? 0 : floor(sqrt(r.n - 2) * TUNE.chain * (1 + this.p.caps)); if (pay) { this.pay(r.x, r.z, pay); this.ev('paid', { n: r.n, pay, x: r.x, z: r.z }) } }
  }
  pay(x, z, n) { for (let i = 0; i < n; i++) { const a = this.rnd() * TAU, s = 1.5 + this.rnd() * 2.5; this.coins.push({ x, z, y: .8, vx: cos(a) * s, vz: sin(a) * s, vy: 4 + this.rnd() * 2.5, t: 0, home: 1 }) } }
  stun(c, t) { if (!this.live(c)) return; t *= 1 + this.p.stun; if (c.boss) t *= .6; if (t > c.stun) c.stun = t; if (c.st === 'charge') { c.st = 'rest'; c.t = 0 } this.ev('stun', { c }) }
  around(x, z, r, f) { for (const c of [...this.critters]) if (this.live(c) && hypot(c.x - x, c.z - z) < r + c.r * .6) f(c, hypot(c.x - x, c.z - z)) }
  splash(x, z, r, dmg, o) { this.around(x, z, r, (c, d) => { if (!(c.y > .9 && o.ground)) { if (o.link) this.link(o.run, c.x, c.z, c); this.hit(c, dmg * (1 - .4 * clamp(d / r, 0, 1)), { x, z, ...o }) } if (o.wet) this.soak(c, o.wet); if (o.stun) this.stun(c, o.stun); if (o.burn) this.ignite(c, o.burn, 2.5) }) }
  // cold builds up; past the top a critter is frozen solid, and the next hard hit shatters it over its neighbors
  chill(c, k) {
    if (!this.live(c) || c.ice > 0) return; if (c.burnT > 0) { c.burnT = 0; c.burn = 0 }
    c.chill = min(1, (c.chill || 0) + k * (c.wet > 0 ? 2.2 : 1) / sqrt(max(1, c.w * (c.boss ? 1.6 : 1))))
    if (c.chill >= 1) { c.chill = c.boss ? .2 : 0; c.ice = c.boss ? 1.1 : 2.6 * (1 + this.p.stun); this.stun(c, c.ice / (c.boss ? .6 : 1 + this.p.stun)); this.ev('freeze', { c, x: c.x, z: c.z }) }
  }
  shatter(c) {
    c.ice = 0; const r = 1.6 * (1 + this.p.slush), dmg = 13 + 4 * this.n; c.nerve -= dmg; this.stats.dealt.snow = (this.stats.dealt.snow || 0) + dmg; this.ev('shatter', { x: c.x, z: c.z, r })
    this.around(c.x, c.z, r, q => { if (q !== c) { this.hit(q, dmg * .7, { x: c.x, z: c.z, src: 'snow', el: 'cold', knock: 1.4 }); this.chill(q, this.p.slush ? 1.2 : .35) } })
  }
  soak(c, t) { c.wet = max(c.wet, t); c.burn = 0; c.burnT = 0 }
  stick(c, t, k) { c.sticky = max(c.sticky, t); c.stickyK = max(c.stickyK, k); if (c.burnT > 0) this.smore(c) }
  ignite(c, dps, t) {
    if (!this.live(c)) return
    if (c.ice > 0) { c.ice = 0; c.stun = min(c.stun, .3); this.soak(c, 2.5); return } c.chill = 0
    if (c.sticky > 0) return this.smore(c)
    if (c.wet > 0) return
    if (!(c.burnT > 0)) this.ev('burn', { c }); c.burn = max(c.burn, dps * (1 + this.p.fire)); c.burnT = max(c.burnT, t)
  }
  smore(c) {
    if (c.smoreT > this.t) return
    c.sticky = 0; c.smoreT = this.t + .5; const k = 1 + this.p.smore, r = 1.55 * k, dmg = (15 + 4.5 * this.n) * k * (1 + this.p.fire * .4)
    this.stats.smores++; this.ev('smore', { x: c.x, z: c.z, r }); const x = c.x, z = c.z
    this.splash(x, z, r, dmg, { src: 'smore', el: 'fire', knock: 1.2, big: 1, burn: 3 })
  }
  boom(x, z, r, dmg, o = {}) { this.ev('boom', { x, z, r, kind: o.kind }); this.splash(x, z, r, dmg, { src: o.src || 'boom', el: 'fire', knock: 2.4, big: 1, stun: o.stun, burn: 4, run: o.run, bump: o.bump, link: o.run ? 1 : 0, launch: o.throw }); for (const q of [...this.clouds]) if (hypot(q.x - x, q.z - z) < r + q.r * .6) this.pop(q) }
  pop(q) { if (q.dead) return; q.dead = 1; this.clouds.splice(this.clouds.indexOf(q), 1); this.boom(q.x, q.z, q.r * 1.25, 34 + 6 * this.n, { src: 'cloud', kind: 'stink' }) }
  flame(x, z, r) { for (const q of [...this.clouds]) if (hypot(q.x - x, q.z - z) < q.r + r) this.pop(q) }

  // ---- the player ---------------------------------------------------------------------------------------------------
  knock(t, x, z, why) {
    const h = this.hero; if (h.down > 0 || h.safe > 0 || h.dash > 0 || h.leap) return false
    if (this.bumps < this.p.helmet) { this.bumps++; h.safe = 1.2; this.ev('bonk', { x: h.x, z: h.z }); return false }
    const dx = h.x - x, dz = h.z - z, l = hypot(dx, dz) || 1; h.down = t; h.safe = t + 1.3; h.vx = dx / l * 6; h.vz = dz / l * 6; this.ev('down', { x: h.x, z: h.z, why }); return true
  }
  stepHero(dt, i) {
    const h = this.hero, p = this.p
    h.safe -= dt; h.cd -= dt; h.dashCd -= dt;
    let sp = HERO.speed * (1 + p.speed), stink = false
    if (!p.nose) for (const q of this.clouds) if (hypot(q.x - h.x, q.z - h.z) < q.r) stink = true
    if (stink) sp *= .6; if (this.twist === 'powder') sp *= .92; if (this.mad) sp *= 1.1
    if (h.leap) { const l = h.leap; l.t += dt; const k = min(1, l.t / l.T); h.x = l.x + l.dx * k; h.z = l.z + l.dz * k; h.y = 9 * k * (1 - k); h.vx = l.dx * 1.4; h.vz = l.dz * 1.4
      if (k >= 1) { h.leap = null; h.y = 0; this.push(h, HERO.r); this.ev('slam', { x: h.x, z: h.z, r: 2.4 }); this.around(h.x, h.z, 2.4, c => { this.drop(c); this.hit(c, l.dmg * (1 + p.pan), { x: h.x, z: h.z, launch: 8, knock: 3, src: 'pad', big: 1 }); this.stun(c, .5) }) } return }
    if (h.down > 0) { h.down -= dt; h.x += h.vx * dt; h.z += h.vz * dt; h.vx *= 1 - 6 * dt; h.vz *= 1 - 6 * dt }
    else if (h.dash > 0) {
      h.dash -= dt; const v = HERO.dash * (1 + p.dashFar) / HERO.dashT; h.x += h.dx * v * dt; h.z += h.dz * v * dt; h.vx = h.dx * sp; h.vz = h.dz * sp
      this.around(h.x, h.z, 1.05, c => { if (h.struck.has(c.uid)) return; h.struck.add(c.uid); this.drop(c); h.run ??= this.chain(h.x, h.z); this.link(h.run, c.x, c.z, c); this.hit(c, HERO.dashDmg * (1 + p.dashHit) * (1 + p.pan), { x: h.x - h.dx * .5, z: h.z - h.dz * .5, dir: [h.dx, h.dz], run: h.run, launch: 9, src: 'dash', knock: 2, big: 1 }); if (c.w > 1.5) this.stun(c, .35); else c.stun = max(c.stun, .3) })
      for (const g of this.gear) if (g.id === 'pad' && this.works(g) && hypot(g.x - h.x, g.z - h.z) < GEAR.pad.range[g.lv - 1] + .1) {
        const d = 5.2; let x = h.x + h.dx * d, z = h.z + h.dz * d; const e = hypot(x, z - 1), m = EDGE - 2; if (e > m) { x *= m / e; z = 1 + (z - 1) * m / e } const to = { x, z }; this.push(to, HERO.r + .1)
        h.dash = 0; h.leap = { x: h.x, z: h.z, dx: to.x - h.x, dz: to.z - h.z, t: 0, T: .55, dmg: GEAR.pad.leap[g.lv - 1] * (1 + .055 * (this.n - 1)) }; g.fired = .3; this.ev('leap', { x: h.x, z: h.z }); break
      }
    } else {
      const m = hypot(i.x || 0, i.z || 0), k = m > 1 ? 1 / m : 1, slow = h.wind > .1 && !p.smooth ? HERO.slow : 1, tx = (i.x || 0) * k * sp * slow, tz = (i.z || 0) * k * sp * slow, a = 1 - Math.exp(-dt * 16)
      h.vx += (tx - h.vx) * a; h.vz += (tz - h.vz) * a; h.x += h.vx * dt; h.z += h.vz * dt
      if (m > .1 && !(h.swing > 0) && !h.wind) h.a += turn(h.a, atan2(h.vz, h.vx)) * (1 - Math.exp(-dt * 14))
      if (i.dash && h.dashCd <= 0) {
        const l = m > .1 ? hypot(i.x, i.z) : 1; h.dx = m > .1 ? i.x / l : cos(h.a); h.dz = m > .1 ? i.z / l : sin(h.a)
        h.dash = HERO.dashT; h.dashCd = HERO.dashCd * (1 - p.dashCd); h.struck = new Set(); h.run = null; if (!h.wind) h.a = atan2(h.dz, h.dx); this.ev('dash', { x: h.x, z: h.z, a: h.a })
        if (p.beans) { this.ev('beans', { x: h.x, z: h.z }); this.splash(h.x, h.z, 3, 7, { knock: 5.5, src: 'beans', el: 'stink' }) }
      }
    }
    const e = hypot(h.x, h.z - 1); if (e > EDGE - 1.5) { h.x *= (EDGE - 1.5) / e; h.z = 1 + (h.z - 1) * (EDGE - 1.5) / e }
    this.push(h, HERO.r)
    this.swing(dt, i)
    if (h.down <= 0) this.around(h.x, h.z, .55, c => { if (c.id === 'porcupine' && !(c.stun > 0) && !c.air) this.knock(.7, c.x, c.z, 'quills') })
  }
  // ---- the pan. Hold to wind up, let go to swing: whoever is in front of you flies where you point
  get full1() { return HERO.full * (1 + this.p.heavy) }
  ahead(a = this.hero.aim, k = min(1, this.hero.wind / this.full1), round = false) {
    const h = this.hero, R = HERO.reach * (1 + this.p.reach) + HERO.lunge * k * .8, W = HERO.arc / 2 * (1 + this.p.reach * .5) * (1 + .5 * k), l = []
    for (const c of [...this.critters, ...this.toys]) { if (!c.toy && !this.live(c) || c.y > 2.2) continue; const d = hypot(c.x - h.x, c.z - h.z); if (d < R + c.r * .6 && (round || d < 1.1 || abs(turn(a, atan2(c.z - h.z, c.x - h.x))) < W + c.r / max(.6, d) * .5)) l.push([d, c]) }
    return l.sort((p, q) => p[0] - q[0]).map(q => q[1])
  }
  // no aim given: whoever is closest, thieves first
  guess() {
    const h = this.hero; let b = null, bd = HERO.reach * (1 + this.p.reach) + 2.2; for (const c of this.critters) if (this.live(c) && c.y < 2.2) { const d = hypot(c.x - h.x, c.z - h.z) - (c.carry.length ? 1.2 : 0) + (c.air ? 1 : 0); if (d < bd) { bd = d; b = c } }
    return b ? atan2(b.z - h.z, b.x - h.x) : null
  }
  // a thumb is not a cue stick: when a shot nearly lines up with somebody, it does
  assist(x, z, a, skip) {
    let b = 0, bs = .3; for (const c of this.critters) if (this.live(c) && !c.air && !skip.includes(c)) { const d = hypot(c.x - x, c.z - z); if (d < 1 || d > 11) continue; const t = turn(a, atan2(c.z - z, c.x - x)), s = abs(t) + d * .008; if (s < bs) { bs = s; b = t } }
    return a + b * .85
  }
  swing(dt, i) {
    const h = this.hero, T = this.full1; h.buf -= dt; h.swing -= dt; if (h.swing < 0) h.swing = 0
    if (h.lunge > 0) { h.lunge -= dt; h.x += cos(h.a) * h.lv * dt; h.z += sin(h.a) * h.lv * dt; this.push(h, HERO.r) }
    const m = hypot(i.ax || 0, i.az || 0), hold = !!i.hold && h.down <= 0
    if (hold || i.tap || h.buf > 0) { if (m > .05) h.aim = atan2(i.az, i.ax); else { const g = this.guess(); h.aim = g ?? (hypot(h.vx, h.vz) > .8 ? atan2(h.vz, h.vx) : h.aim) } }
    if (h.down > 0) { h.wind = 0; h.held = false; h.buf = 0; return }
    if (hold && h.cd <= 0) { const w = h.wind; h.wind += dt; h.a += turn(h.a, h.aim) * (1 - Math.exp(-dt * 22)); if (!w) this.ev('windup', {}); if (w < T && h.wind >= T) this.ev('ready', { x: h.x, z: h.z }) }
    if ((h.held && !hold && !h.wind) || i.tap) h.buf = .28
    if (!hold && h.cd <= 0 && (h.wind > 0 || h.buf > 0)) this.strike()
    h.held = hold
  }
  strike() {
    const h = this.hero, p = this.p, T = this.full1, k = clamp((h.wind - .1) / (T - .1), 0, 1), just = h.wind > T - .05 && h.wind < T + HERO.window * (1 + p.window), round = just && p.spin > 0, a = h.a = h.aim
    const n = 1 + .11 * (this.n - 1), dmg = HERO.dmg * (1 + 2.7 * k) * (just ? 1.35 : 1) * (1 + p.pan) * (1 + this.mad) * n, v = (HERO.tap + (HERO.send - HERO.tap) * k) * (just ? 1.22 : 1)
    const got = this.ahead(a, k, round), run = this.chain(h.x, h.z); h.wind = 0; h.buf = 0; h.k = k; h.just = just; h.spin = round; h.side = -h.side; h.swing = .24; h.cd = HERO.cd + .1 * k; if (k > .3) { h.lunge = .09; h.lv = HERO.lunge * k / .09 }
    for (const c of got) {
      const away = atan2(c.z - h.z, c.x - h.x), to = round ? this.assist(c.x, c.z, away, []) : this.assist(c.x, c.z, a + turn(a, away) * (got.length > 1 ? .3 : .1), got), dir = [cos(to), sin(to)]
      if (c.toy) { this.link(run, c.x, c.z, c); this.toss(c, { dir, launch: v, run }); continue }
      const meet = c.st === 'charge' && k > .95; this.drop(c); this.link(run, c.x, c.z, c)
      if (meet) { h.safe = .7; this.ev('parry', { c, x: c.x, z: c.z }) }
      this.hit(c, dmg * (c.stun > 0 ? 1.25 : 1) * (meet ? 2.2 : 1), { x: h.x, z: h.z, dir, launch: v, run, knock: 2 + 2 * k, big: k > .7, src: 'pan', fire: p.panBurn, goo: p.panSticky })
      if (meet) this.stun(c, c.boss ? 3 : 2.6); if (p.panBurn) this.ignite(c, p.panBurn, 3); if (p.panSticky) this.stick(c, p.panSticky, .4)
    }
    for (const s of this.shots) if (s.k === 'rock' && !s.back) { const d = hypot(s.x - h.x, s.z - h.z); if (d < HERO.reach + .7 && abs(turn(a, atan2(s.z - h.z, s.x - h.x))) < 1.5) { const t = s.from && this.live(s.from) && abs(turn(a, atan2(s.from.z - s.z, s.from.x - s.x))) < .8 ? atan2(s.from.z - s.z, s.from.x - s.x) : this.assist(s.x, s.z, a, []); s.back = 1; s.dx = cos(t); s.dz = sin(t); s.v = 14 + 10 * k; s.t = 0; s.run = run; s.hit = new Set(); this.link(run, s.x, s.z); this.ev('bat', { x: s.x, z: s.z }) } }
    this.ev('swing', { any: got.length, k, just, full: round, x: h.x, z: h.z, a }); if (p.panBurn) this.flame(h.x + cos(a), h.z + sin(a), .8)
  }
  // where a shot would go: the line on the ground while you wind up
  lane() {
    const h = this.hero, k = min(1, h.wind / this.full1), got = this.ahead(h.aim, k), c = got[0], x = c ? c.x : h.x, z = c ? c.z : h.z, a = c ? this.assist(x, z, h.aim + turn(h.aim, atan2(z - h.z, x - h.x)) * (got.length > 1 ? .3 : .1), got) : h.aim
    return { got, pts: this.trace(x, z, cos(a), sin(a), 3 + 11 * k, c?.r || .35, got) }
  }
  trace(x, z, dx, dz, left, r, skip) {
    const pts = [[x, z]], S = .3; let turns = 0, last = null
    while (left > 0 && turns < 3) {
      x += dx * S; z += dz * S; left -= S; let n = null
      if (this.vanDist(x, z) < r) n = this.vanSide(x, z)
      else for (const [sx, sz, sr] of this.solids) if (hypot(x - sx, z - sz) < sr + r) { const l = hypot(x - sx, z - sz) || 1; n = [(x - sx) / l, (z - sz) / l]; break }
      if (n && dx * n[0] + dz * n[1] < 0) { const q = 2 * (dx * n[0] + dz * n[1]); dx -= q * n[0]; dz -= q * n[1]; pts.push([x, z]); turns++; left *= .75; last = null; continue }
      for (const g of this.gear) if (g !== last && g.id !== 'dog' && this.works(g) && this.touches(g, x, z, r)) { last = g; pts.push([x, z, g]); if (!GATE.has(g.id)) return pts }
      for (const c of this.critters) if (this.live(c) && !c.air && !skip.includes(c) && hypot(c.x - x, c.z - z) < c.r + r) { pts.push([c.x, c.z, c]); return pts }
      if (hypot(x, z - 1) > EDGE) { pts.push([x, z, 'out']); return pts }
    }
    pts.push([x, z]); return pts
  }
  horn() {   // the van yells: the horn throws everyone back and the high beams freeze whatever they land on
    const p = this.p, cost = VAN.hornCost * (1 - p.hornCheap); if (this.hornCd > 0 || this.power < cost || this.dark) { this.ev('nope'); return false }
    this.power -= cost; this.hornCd = VAN.hornCd; const r = VAN.hornR * (1 + p.hornR), run = this.chain(0, 2), v = 11 * (1 + p.hornPush); this.beam = VAN.beamT; this.lit = new Set(); this.ev('horn', { r })
    this.around(COOLER.x * .5, COOLER.z * .5, r, c => {
      if (c.st === 'nap') { c.woke = 1e9; return }
      this.drop(c); const l = hypot(c.x, c.z - 1.5) || 1, k = VAN.hornPush * (1 + p.hornPush) / max(1, sqrt(c.w)); if (c.st === 'open') c.st = 'come'
      if (c.w > 1.5) { c.kx += c.x / l * k * 1.6; c.kz += (c.z - 1.5) / l * k * 1.6 }
      this.hit(c, 4 + p.hornDmg, { src: 'horn', x: 0, z: 1.5, dir: [c.x / l, (c.z - 1.5) / l], launch: v, run }); this.stun(c, .35 + p.hornStun)
    }); return true
  }
  inBeam(c) { const nx = cos(this.vanYaw), nz = sin(this.vanYaw), x = c.x - nx * 1.6, z = c.z - nz * 1.6, d = hypot(x, z); return d < VAN.beamLen && abs(turn(this.vanYaw, atan2(z, x))) < VAN.beamHalf * (1 + this.p.beamWide) + c.r / max(1, d) }
  cost(g) { return g.lv >= TOP ? Infinity : Math.round(COST[g.lv - 1] * (1 - this.p.cheap)) }
  upgrade(g) { const c = this.cost(g); if (this.caps < c) return false; this.caps -= c; g.lv++; const D = GEAR[g.id]; if (D.hold) g.hold += D.hold[g.lv - 1] - D.hold[g.lv - 2] + 1; if (D.store) { const m = D.store[g.lv - 1] - D.store[g.lv - 2]; this.full += m; this.power += m } this.ev('upgrade', { g }); return true }

  // ---- gear -----------------------------------------------------------------------------------------------------------
  works(g) { return g.down <= 0 && !(GEAR[g.id].e && this.dark) && !g.stink }
  pick(g, r, air, near = 0) {
    let best = null, bs = -1e9
    for (const c of this.critters) {
      if (!this.live(c) || c.air || (c.y > .9 && !air && !near) || (c.st === 'come' && hypot(c.x, c.z - 1) > EDGE - 1)) continue
      const d = hypot(c.x - g.x, c.z - g.z); if (d > r + c.r * .5 || d < (GEAR[g.id].min || 0)) continue
      if (this.twist === 'fog' && d > 6.5 && !(c.wet > 0)) continue
      const s = (c.carry.length ? 30 : 0) - hypot(c.x - COOLER.x, c.z - COOLER.z) - d * .3; if (s > bs) { bs = s; best = c }
    } return best
  }
  stepGear(dt) {
    const p = this.p, h = this.hero
    let idle = 0
    for (const g of this.gear) {
      const D = GEAR[g.id], L = g.lv - 1, R = D.range[L]
      g.fired -= dt; g.stink = false; if (!p.nose) for (const q of this.clouds) if (hypot(q.x - g.x, q.z - g.z) < q.r) g.stink = true
      const near = h.down <= 0 && hypot(h.x - g.x, h.z - g.z) < 1.35
      if (g.down > 0) { if (near) { g.fix += dt; if (g.fix > .45) { g.down = 0; g.fix = 0; this.ev('fixed', { g }) } } else g.fix = 0; if (g.id !== 'dog') continue }
      if (g.id === 'dog') { this.stepDog(g, D, L, dt); continue }
      if (!this.works(g)) continue
      let rate = 1 + p.rate + this.mad; for (const q of this.gear) if (q.id === 'power' && q !== g && this.works(q) && hypot(q.x - g.x, q.z - g.z) < GEAR.power.range[q.lv - 1] + .3) rate += GEAR.power.boost[q.lv - 1]
      g.rate = rate; g.cd -= dt * rate; if (g.cd > 0) continue
      const use = () => { if (D.use) { this.power -= D.use * (1 + .25 * L); if (this.power <= 0) { this.power = 0; this.dark = true; this.ev('dark') } } g.cd = D.cd[L]; g.fired = .3 }
      if (g.id === 'lights') {
        const c = this.pick(g, R, 0, 1); if (!c) { g.cd = .1; continue } use()
        this.zap(g, c, D.chain[L] + p.chain, D.dmg[L], { src: 'lights' })
      } else if (g.id === 'mallow') {
        const c = this.pick(g, R, 1); if (!c) { g.cd = .1; continue } use(); g.a = atan2(c.z - g.z, c.x - g.x)
        this.shots.push({ k: 'mallow', x: g.x, z: g.z, y: .9, c, v: 13, dmg: D.dmg[L], st: D.sticky[L], g }); this.ev('shoot', { g, k: 'mallow' })
      } else if (g.id === 'press') {
        const c = this.pick(g, R, 0); if (!c) { g.cd = .15; continue } use(); const T = .95; const lead = c.stun > 0 ? 0 : T * .8
        const x = c.x + (c.vx || 0) * lead, z = c.z + (c.vz || 0) * lead; g.a = atan2(z - g.z, x - g.x)
        this.shots.push({ k: 'coffee', x0: g.x, z0: g.z, x: g.x, z: g.z, tx: x, tz: z, y: .9, t: 0, T, dmg: D.dmg[L], r: D.splash[L] * (1 + p.splash), g }); this.ev('shoot', { g, k: 'coffee', x, z })
      } else if (g.id === 'candles') {
        const c = this.pick(g, R, 1); if (!c) { g.cd = .2; continue } use(); g.a = atan2(c.z - g.z, c.x - g.x)
        this.shots.push({ k: 'rocket', x0: g.x, z0: g.z, x: g.x, z: g.z, tx: c.x + (c.vx || 0) * .5, tz: c.z + (c.vz || 0) * .5, y: .9, t: 0, T: .7, dmg: D.dmg[L], r: D.splash[L] * (1 + p.splash), g }); this.ev('shoot', { g, k: 'rocket' })
      } else if (g.id === 'stove') {
        const c = this.pick(g, R, 0, 1); if (!c) { g.cd = .1; continue } use(); g.a += turn(g.a, atan2(c.z - g.z, c.x - g.x)) * .7; g.fired = .35
        this.around(g.x, g.z, R, q => { if (abs(turn(g.a, atan2(q.z - g.z, q.x - g.x))) < .55) { const wet = q.wet > 0 ? .5 : 1; this.hit(q, D.dmg[L] * (1 + p.fire) * wet, { x: g.x, z: g.z, src: 'stove', el: 'fire', knock: .12 }); this.ignite(q, D.burn[L], 2.2) } })
        this.flame(g.x + cos(g.a) * R * .6, g.z + sin(g.a) * R * .6, R * .3)
      } else if (g.id === 'shower') {
        const c = this.pick(g, R, 0); if (!c) { g.cd = .1; continue } use(); g.a += turn(g.a, atan2(c.z - g.z, c.x - g.x)) * .7; g.fired = .35
        this.around(g.x, g.z, R, q => { if (abs(turn(g.a, atan2(q.z - g.z, q.x - g.x))) < .75) { this.soak(q, 3); q.slowT = .5; q.slowK = D.slow[L]; this.hit(q, D.dmg[L], { x: g.x, z: g.z, src: 'shower', el: 'wet', knock: .06 }) } })
      } else if (g.id === 'speaker') {
        const c = this.pick(g, R * .9, 0, 1); if (!c) { g.cd = .1; continue } use(); this.ev('bass', { g, r: R })
        this.around(g.x, g.z, R, q => { this.hit(q, D.dmg[L], { x: g.x, z: g.z, src: 'speaker', el: 'bass', knock: D.push[L] * (.6 + .4 * (1 - hypot(q.x - g.x, q.z - g.z) / R)) }) })
      } else if (g.id === 'chair') {
        const c = this.pick(g, R, 0); if (!c) { g.cd = .05; continue } use()
        let to = null, bd = 9; for (const q of this.critters) if (q !== c && this.live(q)) { const d = hypot(q.x - c.x, q.z - c.z); if (d < bd && hypot(q.x, q.z - 3) > hypot(c.x, c.z - 3) - 2) { bd = d; to = q } }
        const ax = to ? to.x - c.x : c.x - COOLER.x, az = to ? to.z - c.z : c.z - COOLER.z, l = hypot(ax, az) || 1
        this.ev('snap', { g }); this.hit(c, D.dmg[L], { x: c.x - ax / l, z: c.z - az / l, launch: D.fling[L] * 1.15, knock: 2, src: 'chair', big: 1 })
      } else if (g.id === 'pad') {
        const c = this.pick(g, R, 0); if (!c) { g.cd = .05; continue } if (c.w > 1.5) { g.cd = .3; this.hit(c, D.dmg[L] * .5, { x: g.x, z: g.z, src: 'pad', knock: 1 }); this.stun(c, .3); g.fired = .3; continue } use()
        this.ev('boing', { g, x: g.x, z: g.z }); this.bounce(g, c, D.fling[L], D.dmg[L])
      } else if (g.id === 'line') {
        g.cd = .03; const [ax, az, bx, bz] = this.ends(g); g.trip ??= new Map(); let live = null; for (const q of this.gear) if (q.id === 'lights' && this.works(q) && hypot(q.x - g.x, q.z - g.z) < R + 1.6) live = q; g.live = !!live
        for (const c of [...this.critters]) {
          if (!this.live(c) || c.air || c.y > .9 || (g.trip.get(c.uid) || 0) > this.t) continue
          const k = clamp(((c.x - ax) * (bx - ax) + (c.z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1), d = hypot(c.x - ax - (bx - ax) * k, c.z - az - (bz - az) * k); if (d > .2 + c.r * .45) continue
          g.trip.set(c.uid, this.t + 2.6); g.fired = .3; g.cd = D.cd[L] / rate; this.drop(c); this.ev('twang', { g, x: c.x, z: c.z, k })
          this.hit(c, D.dmg[L] * (live ? 1.6 : 1), { x: c.x + (c.vx || 0) * .3, z: c.z + (c.vz || 0) * .3, src: 'line', el: live ? 'zap' : '', knock: 1.6 }); this.stun(c, D.stun[L]); break
        }
      } else if (g.id === 'skis') {
        const c = this.pick(g, R, 1); if (!c) { g.cd = .1; continue } use(); const T = hypot(c.x - g.x, c.z - g.z) / 17, x = c.x + (c.vx || 0) * T, z = c.z + (c.vz || 0) * T, l = hypot(x - g.x, z - g.z) || 1; g.a = atan2(z - g.z, x - g.x)
        this.shots.push({ k: 'ski', x: g.x, z: g.z, y: .55, dx: (x - g.x) / l, dz: (z - g.z) / l, v: 17, left: R + 3, dmg: D.dmg[L], hit: new Set(), g }); this.ev('shoot', { g, k: 'ski' })
      } else if (g.id === 'snow') {
        const c = this.pick(g, R, 0, 1); if (!c) { g.cd = .1; continue } use(); g.a += turn(g.a, atan2(c.z - g.z, c.x - g.x)) * .6; g.fired = .35
        this.around(g.x, g.z, R, q => { if (abs(turn(g.a, atan2(q.z - g.z, q.x - g.x))) < .5) { this.hit(q, D.dmg[L], { x: g.x, z: g.z, src: 'snow', el: 'cold', knock: .04 }); this.chill(q, D.chill[L]) } })
      } else if (g.id === 'pig') {
        const busy = this.critters.some(c => this.live(c) && !c.air && hypot(c.x - g.x, c.z - g.z) < R + 1.6); g.v = (g.v || 0) + ((busy ? D.spin[L] * rate : .5) - (g.v || 0)) * .16; g.a += g.v * .05; g.cd = .05 * rate; g.trip ??= new Map()
        if (g.v > 1.4) this.around(g.x, g.z, R + .3, (c, d) => { if (d < .5 || c.air || c.y > 1.8 || (g.trip.get(c.uid) || 0) > this.t || abs(turn(g.a, atan2(c.z - g.z, c.x - g.x))) > .3) return
          g.trip.set(c.uid, this.t + 1.1); g.fired = .3; this.drop(c); const tx = -sin(g.a), tz = cos(g.a), ox = cos(g.a), oz = sin(g.a); this.ev('thud', { x: c.x, z: c.z }); this.hit(c, D.dmg[L], { x: c.x - tx - ox * .5, z: c.z - tz - oz * .5, launch: D.fling[L], knock: 2.4, src: 'pig', big: 1 }) })
      } else { g.cd = .2; g.fired = .3 }
    }
    if (p.chili) { this.chiliT = (this.chiliT || 0) - dt; if (this.chiliT <= 0) { this.chiliT = .3; let any = 0; this.around(this.fire.x, this.fire.z, 2.7, c => { any = 1; this.hit(c, 3.5 * (1 + p.fire), { x: this.fire.x, z: this.fire.z, src: 'chili', el: 'fire' }); this.ignite(c, 6, 2.5) }); if (any) { this.ev('flare'); this.flame(this.fire.x, this.fire.z, 2) } } }
  }
  // ---- something flies into a piece of gear
  touches(g, x, z, r) { const R = r + (g.id === 'pad' ? GEAR.pad.range[g.lv - 1] * .8 : g.id === 'pig' ? 1.3 : .55); if (g.id !== 'line') return hypot(g.x - x, g.z - z) < R; const [ax, az, bx, bz] = this.ends(g), k = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1); return hypot(x - ax - (bx - ax) * k, z - az - (bz - az) * k) < r + .25 }
  near(c, from = c, far = 10) { let b = null, bs = far; for (const q of this.critters) if (q !== c && this.live(q) && !q.air && !c.air?.hit.has(q.uid)) { const d = hypot(q.x - from.x, q.z - from.z); if (d > .5 && d < bs) { bs = d; b = q } } return b }
  crowd(c, far = 9) { let b = null, bn = 0; for (const q of this.critters) if (q !== c && this.live(q) && !q.air && hypot(q.x - c.x, q.z - c.z) < far) { let n = 0; for (const w of this.critters) if (this.live(w) && hypot(w.x - q.x, w.z - q.z) < 1.8) n++; if (n > bn) { bn = n; b = q } } return b }
  steer(c, to, v, lift = 1.2) { const a = c.air, dx = to.x - c.x, dz = to.z - c.z, l = hypot(dx, dz) || 1; v = min(34, v); a.vx = dx / l * v; a.vz = dz / l * v; a.vy = max(a.vy, lift + v * .06); a.slide = false; c.y = max(c.y, .1) }
  bump(g, c) {
    const a = c.air, D = GEAR[g.id], L = g.lv - 1, d = D.dmg[L], v = hypot(a.vx, a.vz), run = a.run, at = { x: g.x, z: g.z, src: g.id, bump: 1, run }; a.gear.set(g, this.t + .7); g.fired = .35; g.bump = .35; this.link(run, g.x, g.z, g); this.ev('bump', { g, x: g.x, z: g.z, v, id: g.id })
    const nx = c.x - g.x, nz = c.z - g.z, nl = hypot(nx, nz) || 1, back = (k, low = 9) => { const n = (a.vx * nx + a.vz * nz) / nl; if (n < 0) { a.vx -= 2 * n * nx / nl; a.vz -= 2 * n * nz / nl } const w = hypot(a.vx, a.vz) || 1, u = max(low, v * k); a.vx *= u / w; a.vz *= u / w; a.vy = max(a.vy, 2.4); a.slide = false }, ow = (k, o) => { if (!c.toy) this.hit(c, d * k, { ...at, ...o }) }
    if (g.id === 'lights') { back(1); ow(1.5, { el: 'zap' }); const b = this.near(c, g, 6); if (b) this.zap(g, b, D.chain[L] + this.p.chain + 1, d * 1.6, { ...at, src: 'lights' }) }
    else if (g.id === 'mallow') { a.goo = D.sticky[L]; ow(1.5, { el: 'sticky' }); this.ev('splat', { x: c.x, z: c.z }) }
    else if (g.id === 'press') { a.wet = 1; if (!c.toy) this.soak(c, 5); this.ev('coffee', { x: g.x, z: g.z, r: D.splash[L] }); this.splash(g.x, g.z, D.splash[L] * (1 + this.p.splash) * 1.3, d, { ...at, src: 'press', el: 'wet', wet: 4, knock: 1 }) }
    else if (g.id === 'shower') { a.wet = 1; if (!c.toy) this.soak(c, 5) }
    else if (g.id === 'stove') { a.fire = max(a.fire, D.burn[L] * 1.5); if (!c.toy) this.ignite(c, D.burn[L], 3); this.ev('light', { x: c.x, z: c.z }) }
    else if (g.id === 'snow') { a.snow += 1 + L; a.fire = 0; if (!c.toy) this.chill(c, .5); this.ev('roll', { x: c.x, z: c.z }) }
    else if (g.id === 'skis') { a.slick = 1; const k = min(32, max(16, v * 1.3)) / (v || 1); a.vx *= k; a.vz *= k; this.ev('slick', { x: c.x, z: c.z }) }
    else if (g.id === 'line') { const k = min(32, max(14, v * 1.5)) / (v || 1); const [ax, az, bx, bz] = this.ends(g), l = hypot(bx - ax, bz - az) || 1, ux = -(bz - az) / l, uz = (bx - ax) / l, n = a.vx * ux + a.vz * uz; a.vx = (a.vx - 2 * n * ux) * k; a.vz = (a.vz - 2 * n * uz) * k; a.vy = max(a.vy, 2.6); a.slide = false; this.ev('twang', { g, x: c.x, z: c.z, k: .5 }); ow(1); if (g.live) { const b = this.near(c, g, 6); if (b) this.zap(g, b, 4, d, { ...at, src: 'line' }) } }
    else if (g.id === 'speaker') { back(1.15, 17); this.ev('bass', { g, r: D.range[L] }); this.around(g.x, g.z, D.range[L], q => { if (q !== c && !q.air) { this.link(run, q.x, q.z, q); this.hit(q, d * 2, { ...at, el: 'bass', launch: D.push[L] * 1.7, knock: 2 }) } }) }
    else if (g.id === 'chair') { const b = this.crowd(c); this.ev('snap', { g }); ow(1); if (b) this.steer(c, b, max(v, D.fling[L] * 1.9)); else back(1.1, 14) }
    else if (g.id === 'pad') { const b = this.near(c); this.ev('boing', { g, x: g.x, z: g.z }); ow(1); if (b) this.steer(c, b, max(v * 1.12, D.fling[L] * 1.6), 2.4); else back(1.12, 13) }
    else if (g.id === 'pig') { const b = this.crowd(c, 12); this.ev('thud', { x: c.x, z: c.z }); ow(1.5, { big: 1 }); if (b) this.steer(c, b, max(v * 1.2, 20)); else back(1.2, 20) }
    else if (g.id === 'candles') { back(1); const l = [...this.critters].filter(q => this.live(q) && q !== c && !q.air && hypot(q.x - g.x, q.z - g.z) < 12).sort((p, q) => hypot(p.x - g.x, p.z - g.z) - hypot(q.x - g.x, q.z - g.z)).slice(0, 2 + L); for (const q of l) this.shots.push({ k: 'rocket', x0: g.x, z0: g.z, x: g.x, z: g.z, tx: q.x, tz: q.z, y: .9, t: 0, T: .55, dmg: d * .8, r: D.splash[L] * (1 + this.p.splash), g, run, bump: 1 }); if (l.length) this.ev('shoot', { g, k: 'rocket' }) }
    else if (g.id === 'power') { back(1.05); this.power = min(this.full, this.power + 5 + 3 * L); for (const q of this.gear) if (q !== g && hypot(q.x - g.x, q.z - g.z) < D.range[L] + .3) q.cd = 0; this.ev('spark', { x: g.x, z: g.z }) }
    else if (g.id === 'decoy') { back(1); g.hold = max(g.hold, 1); for (const q of this.critters) if (this.live(q) && !q.boss && q.st === 'come' && hypot(q.x - g.x, q.z - g.z) < D.range[L] + 2) q.lure = g }
    else back(1)
  }
  zap(g, c, left, dmg, o) {
    const hop = new Set(), pts = [[g.x, 1.7, g.z]], wet0 = c.wet > 0; let q = c
    while (q && left-- > 0) { const wet = q.wet > 0; hop.add(q.uid); pts.push([q.x, q.y + q.r, q.z]); if (o.run) this.link(o.run, q.x, q.z, q); this.hit(q, dmg * (wet ? 2 : 1), { ...o, x: g.x, z: g.z, el: 'zap', big: wet }); if (wet && this.live(q)) this.stun(q, .25); dmg *= .85
      let b = null, bd = wet ? 4.6 : 2.7; for (const c2 of this.critters) if (this.live(c2) && !hop.has(c2.uid)) { const d = hypot(c2.x - q.x, c2.z - q.z) * (c2.wet > 0 ? .7 : 1); if (d < bd) { bd = d; b = c2 } } if (wet && b) left += .5; q = b }
    this.ev('zap', { pts, wet: wet0 })
  }
  // a slackline runs across the way to the cooler
  ends(g) { const a = atan2(g.z - COOLER.z, g.x - COOLER.x) + PI / 2, l = GEAR.line.range[g.lv - 1], c = cos(a) * l, s = sin(a) * l; return [g.x - c, g.z - s, g.x + c, g.z + s] }
  bounce(g, c, v, dmg) { const to = this.near(c) , ax = to ? to.x - c.x : c.x - COOLER.x, az = to ? to.z - c.z : c.z - COOLER.z; this.hit(c, dmg, { x: c.x - ax, z: c.z - az, dir: [ax, az], launch: v * 1.3, src: 'pad', big: 1 }) }
  stepDog(g, D, L, dt) {
    const p = this.p, sp = D.speed[L] * (1 + p.speed * .5); g.bark -= dt; let tx = g.x, tz = g.z, goal = null
    if (g.carry) { tx = COOLER.x; tz = COOLER.z; if (hypot(g.px - tx, g.pz - tz) < 1) { if (g.carry === 'plain' && (g.ate = (g.ate || 0) + 1) % 3 === 0) { this.stats.stolen++; this.stats.lost.push(['plain', 'dog']); this.ev('ate', { x: g.px, z: g.pz }) } else this.back(g.carry); g.carry = null } }
    else {
      let bd = 1e9; for (const d of this.drops) { const m = hypot(d.x - g.px, d.z - g.pz) + (hypot(d.x - this.hero.x, d.z - this.hero.z) < 2.5 ? 50 : 0); if (m < bd && hypot(d.x - g.x, d.z - g.z) < D.range[L] + 3) { bd = m; goal = d } }
      let foe = null, fd = 1e9; for (const c of this.critters) if (this.live(c) && !c.air && c.y < 1 && c.id !== 'porcupine') { const m = hypot(c.x - g.px, c.z - g.pz) - (c.carry.length ? 14 : 0); if (m < fd && hypot(c.x - g.x, c.z - g.z) < D.range[L]) { fd = m; foe = c } }
      if (goal && !(foe && foe.carry.length)) { tx = goal.x; tz = goal.z; if (bd < .7) { this.drops.splice(this.drops.indexOf(goal), 1); g.carry = goal.k; this.ev('fetch', { k: goal.k }) } }
      else if (foe) { tx = foe.x; tz = foe.z; if (hypot(foe.x - g.px, foe.z - g.pz) < 1.2 + foe.r && g.bark <= 0) { g.bark = D.cd[L]; g.fired = .3; this.ev('bark', { x: g.px, z: g.pz }); this.drop(foe); this.stun(foe, D.stun); this.hit(foe, D.dmg[L], { x: g.px, z: g.pz, src: 'dog', knock: 1.1 }) } }
    }
    const far = hypot(tx - g.px, tz - g.pz), [rx, rz] = this.round(g.px, g.pz, tx, tz, .3), dx = rx - g.px, dz = rz - g.pz, l = hypot(dx, dz) || 1; g.run = 0
    if (far > .8) { const q = { x: g.px + dx / l * sp * dt, z: g.pz + dz / l * sp * dt }; this.push(q, .3); g.px = q.x; g.pz = q.z; g.pa += turn(g.pa, atan2(dz, dx)) * min(1, dt * 12); g.run = sp }
  }
  stepShots(dt) {
    for (let i = this.shots.length; i--;) {
      const s = this.shots[i]
      if (s.k === 'rock') {   // a marmot threw it at you; a pan sends it anywhere you like
        const m = s.v * dt, h = this.hero; s.x += s.dx * m; s.z += s.dz * m; s.t += dt; s.y = s.back ? .7 : .7 + 1.1 * sin(min(1, s.t / 1.3) * PI)
        if (s.t > 2.4 || this.vanDist(s.x, s.z) < .1 || this.solids.some(([sx, sz, r]) => hypot(s.x - sx, s.z - sz) < r)) { this.shots.splice(i, 1); this.ev('tock', { x: s.x, z: s.z }); continue }
        if (!s.back) { if (hypot(h.x - s.x, h.z - s.z) < .5 && s.y < 1.6) { this.shots.splice(i, 1); if (this.knock(.55, s.x - s.dx, s.z - s.dz, 'rock')) this.ev('tock', { x: s.x, z: s.z }) } continue }
        for (const c of [...this.critters]) if (this.live(c) && !s.hit.has(c.uid) && hypot(c.x - s.x, c.z - s.z) < c.r + .35) { s.hit.add(c.uid); this.link(s.run, c.x, c.z, c); this.drop(c); this.hit(c, (22 + 6 * this.n), { x: s.x - s.dx, z: s.z - s.dz, dir: [s.dx, s.dz], src: 'rock', run: s.run, launch: s.v * .6, knock: 2.5, big: 1 }) }
        continue
      }
      if (s.k === 'mallow') {
        const c = s.c, dx = c.x - s.x, dz = c.z - s.z, dy = c.y + c.r - s.y, l = hypot(dx, dz, dy)
        if (l < s.v * dt + .25) { this.shots.splice(i, 1); if (this.live(c)) { this.ev('splat', { x: c.x, z: c.z }); this.hit(c, s.dmg, { x: s.g.x, z: s.g.z, src: 'mallow', el: 'sticky' }); if (this.live(c)) this.stick(c, s.st, .45) } }
        else { s.x += dx / l * s.v * dt; s.z += dz / l * s.v * dt; s.y += dy / l * s.v * dt }
      } else if (s.k === 'ski') {
        const m = s.v * dt; s.x += s.dx * m; s.z += s.dz * m; s.left -= m; if (s.left <= 0 || this.vanDist(s.x, s.z) < .1) { this.shots.splice(i, 1); this.ev('stuck', { x: s.x, z: s.z }); continue }
        for (const c of [...this.critters]) if (this.live(c) && !s.hit.has(c.uid) && hypot(c.x - s.x, c.z - s.z) < c.r + .42) { s.hit.add(c.uid); this.hit(c, s.dmg, { x: s.x - s.dx, z: s.z - s.dz, src: 'skis', knock: 1.3, big: s.hit.size > 2 }) }
      } else {
        s.t += dt; const k = s.t / s.T; s.x = s.x0 + (s.tx - s.x0) * k; s.z = s.z0 + (s.tz - s.z0) * k; s.y = .9 * (1 - k) + 4 * k * (1 - k) * (s.k === 'rocket' ? 2 : 3.6)
        if (k >= 1) { this.shots.splice(i, 1)
          if (s.k === 'coffee') { this.ev('coffee', { x: s.tx, z: s.tz, r: s.r }); this.splash(s.tx, s.tz, s.r, s.dmg, { src: 'press', el: 'wet', wet: 3.2, knock: .8 }) }
          else { this.boom(s.tx, s.tz, s.r, s.dmg, { src: 'candles', stun: GEAR.candles.stun, kind: 'rocket', run: s.run, bump: s.bump }) } }
      }
    }
  }

  // ---- the critters ----------------------------------------------------------------------------------------------------
  take(c, n) {
    const got = []
    for (let i = 0; i < n && this.food > 0; i++) {
      const ch = this.special.indexOf('cheese'); let k = 'plain'
      if (this.p.cheese && ch >= 0) { this.special.splice(ch, 1); k = 'cheese' }
      else if (this.special.length && (!this.plain || this.rnd() < this.special.length * .33 / (this.plain * .33 + this.special.length * .33) * .8)) k = this.special.splice(floor(this.rnd() * this.special.length), 1)[0]
      else this.plain--
      got.push(k); this.stats.grabs++; this.ev('steal', { k, c })
    } this.perks(); return got
  }
  back(k) { if (k === 'plain') this.plain++; else this.special.push(k); this.perks(); this.stats.saved++; this.ev('back', { k }) }
  move(c, dx, dz, sp, dt) {
    const e = hypot(c.x, c.z - 1); if (e > EDGE && c.st !== 'flee' && c.st !== 'carry' && c.st !== 'duped' && !c.C.fly) { dx = -c.x / e; dz = (1 - c.z) / e }
    let k = 1; if (c.sticky > 0) k *= 1 - c.stickyK; if (c.slowT > 0) k *= 1 - c.slowK; if (c.chill > 0) k *= 1 - .45 * c.chill; if (this.twist === 'powder' && !c.C.fly) k *= .8
    if (this.p.mat && c.st === 'come' && hypot(c.x - COOLER.x, c.z - COOLER.z) < 3) k *= 1 - this.p.mat
    const v = sp * k, a = 1 - Math.exp(-dt * 9); c.vx += (dx * v - c.vx) * a; c.vz += (dz * v - c.vz) * a; c.x += c.vx * dt; c.z += c.vz * dt
    if (v > .1 && hypot(c.vx, c.vz) > .2) c.a += turn(c.a, atan2(c.vz, c.vx)) * min(1, dt * 9); c.gait += hypot(c.vx, c.vz) * dt
  }
  blocked(ax, az, bx, bz, pad) {   // does the straight line cross the van?
    for (let i = 1; i < 12; i++) { const k = i / 12; if (this.vanDist(ax + (bx - ax) * k, az + (bz - az) * k) < pad) return true } return false
  }
  round(ax, az, x, z, r) {   // go by way of a corner of the van when it is in the way
    if (!this.blocked(ax, az, x, z, r)) return [x, z]
    const c = cos(this.vanYaw), s = sin(this.vanYaw); let best = [x, z], bd = 1e9
    for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const u = i * (2.42 + r + .35), v = j * (.96 + r + .35), px = u * c - v * s, pz = u * s + v * c, d = hypot(px - ax, pz - az)
      if (d < .3) continue; const m = d + hypot(px - x, pz - z) + (this.blocked(ax, az, px, pz, r * .7) ? 20 : 0) + (this.blocked(px, pz, x, z, r * .7) ? 6 : 0); if (m < bd) { bd = m; best = [px, pz] } }
    return best
  }
  seek(c, x, z, dt, sp = c.speed) { const L = hypot(x - c.x, z - c.z); if (!c.C.fly) [x, z] = this.round(c.x, c.z, x, z, c.r); let dx = x - c.x, dz = z - c.z; const l = hypot(dx, dz) || 1; this.move(c, dx / l, dz / l, sp, dt); return L }
  // which way the closest side of the van faces
  vanSide(x, z) { const c = cos(this.vanYaw), s = sin(this.vanYaw), u = x * c + z * s, v = -x * s + z * c, du = abs(u) - 2.42, dv = abs(v) - .96; const [p, q] = du > dv ? [u < 0 ? -1 : 1, 0] : [0, v < 0 ? -1 : 1]; return [p * c - q * s, p * s + q * c] }
  // One that has been hit flies low and flat, skips, slides, and takes everybody in its way along. Trees, the van and gear are the cushions of the table
  stepAir(c, dt) {
    const a = c.air, lo = c.C.fly || 0, toy = c.toy; a.t += dt; c.x += a.vx * dt; c.z += a.vz * dt; c.spin = (c.spin || 0) + dt * min(20, hypot(a.vx, a.vz) * .9)
    if (!a.slide) { c.y += a.vy * dt; a.vy -= 13 * dt }
    let v = hypot(a.vx, a.vz); const flying = c.st !== 'flee' || !c.C.fly
    // people in the way
    if (v > 3 && flying) for (const q of [...this.critters, ...this.toys]) if (q !== c && !a.hit.has(q.uid) && (q.toy ? !q.air : this.live(q) && !q.air) && hypot(q.x - c.x, q.z - c.z) < c.r * (1 + .3 * a.snow) + q.r + .18 && abs(q.y - c.y) < 1.7) { this.bowl(c, q, a, v); if (!c.air) return; v = hypot(a.vx, a.vz) }
    for (const g of this.gear) if (g.id !== 'dog' && this.works(g) && c.y < 2 && !((a.gear.get(g) || 0) > this.t) && this.touches(g, c.x, c.z, c.r)) { this.bump(g, c); if (!c.air) return; if (toy === 'tank') return this.burst(c) }
    // the campfire lights whatever goes through it
    if (!a.fire && !a.wet && c.y < 1.4 && hypot(c.x - this.fire.x, c.z - this.fire.z) < .75 + c.r) { a.fire = 6; this.link(a.run, c.x, c.z, c); if (!toy) this.ignite(c, 6, 3); this.ev('light', { x: c.x, z: c.z }); if (toy === 'tank') return this.burst(c) }
    // walls
    let n = null; if (c.y < 2.3 && this.vanDist(c.x, c.z) < c.r * .8) n = this.vanSide(c.x, c.z)
    else for (const [sx, sz, r] of this.solids) { const l = hypot(c.x - sx, c.z - sz); if (l < r + c.r * .8) { n = [(c.x - sx) / (l || 1), (c.z - sz) / (l || 1)]; break } }
    if (n) { const d = a.vx * n[0] + a.vz * n[1]; if (d < 0) { a.vx -= 1.9 * d * n[0]; a.vz -= 1.9 * d * n[1]; if (-d > 4) { this.ev('wall', { x: c.x, z: c.z, v: -d, van: this.vanDist(c.x, c.z) < 1 }); if (!toy) this.hit(c, (4 + .5 * -d) * (1 + .08 * (this.n - 1)), { src: 'wall' }); this.crackle(c, a); if (toy === 'tank' && -d > 7) return this.burst(c) } if (!a.slide) a.vy = max(a.vy, 1.4) } c.x += n[0] * .05; c.z += n[1] * .05 }
    // over the edge of camp is out of the park
    const e = hypot(c.x, c.z - 1); if (e > EDGE - .3) { if (toy) { const d = (a.vx * c.x + a.vz * (c.z - 1)) / e; if (d > 0) { a.vx -= 1.8 * d * c.x / e; a.vz -= 1.8 * d * (c.z - 1) / e } } else if (v > 5 || c.st === 'flee') return this.homer(c) }
    if (!a.slide && c.y <= lo && a.vy < 0) {
      c.y = lo; if (a.vy < -2.2 && v > 6 && !lo) { a.vy *= toy === 'beach' ? -.75 : -.42; a.vx *= .86; a.vz *= .86; this.ev('skip', { x: c.x, z: c.z, v }) } else { a.slide = true; a.vy = 0 } this.crackle(c, a)
    }
    if (a.slide) { const f = lo ? 30 : toy === 'beach' ? 4 : a.slick || a.snow ? 5 : 15, w = max(0, v - f * dt); a.vx *= w / (v || 1); a.vz *= w / (v || 1); if (w < 2.2) this.rest(c, a) }
  }
  crackle(c, a) { if (this.p.pop && !c.toy && a.pops++ < 4) { this.ev('popcorn', { x: c.x, z: c.z }); this.splash(c.x, c.z, 1.7, this.p.pop + 3 * this.n, { src: 'pop', el: 'fire', knock: 1 }) } }
  rest(c, a) {
    if (this.p.again && !c.toy && !a.again) { const q = this.near(c, c, 9); if (q) { a.again = 1; a.hit = new Set([c.uid]); this.ev('fizz', { x: c.x, z: c.z }); this.steer(c, q, 15, 2); return } }
    c.air = null; c.spin = 0; c.y = c.C.fly || 0; if (c.toy) return; this.ev('land', { x: c.x, z: c.z })
    if (c.id === 'skunk') { this.clouds.push({ x: c.x, z: c.z, r: 2.3, t: 6 }); this.ev('stink', { x: c.x, z: c.z }); c.puff = 6 }
    if (this.live(c)) { c.stun = max(c.stun, .8); this.hit(c, 4, { src: 'fall' }) }
  }
  homer(c) { this.stats.out++; this.link(c.air.run, c.x, c.z, c); if (this.live(c)) this.scare(c, {}); this.ev('homer', { x: c.x, z: c.z, c }); c.air = null; c.st = 'gone' }
  burst(c) { const i = this.toys.indexOf(c); if (i < 0) return; this.toys.splice(i, 1); this.boom(c.x, c.z, 4, 45 + 16 * this.n, { src: 'tank', kind: 'tank', run: c.air?.run, throw: 14, stun: .8 }) }
  // a flying one meets a standing one
  bowl(c, q, a, v) {
    a.hit.add(q.uid); this.stats.bowled++; this.link(a.run, q.x, q.z, q); let nx = q.x - c.x, nz = q.z - c.z; const l = hypot(nx, nz) || 1, toy = c.toy; nx /= l; nz /= l
    if (toy === 'tank' || q.toy === 'tank') { if (toy !== 'tank') q.air = { run: a.run }; this.burst(toy === 'tank' ? c : q); if (toy === 'tank') { c.air = null; return } }
    const dir = [a.vx / v * .6 + nx * .7, a.vz / v * .6 + nz * .7], through = a.slick || a.goo || a.snow
    if (q.toy) { if (this.toys.includes(q)) this.toss(q, { dir, launch: v * .9, run: a.run, by: c.uid }) }
    else {
      const dmg = (6 + v) * (1 + .11 * (this.n - 1)) * (1 + this.p.heft) * (toy === 'bowl' ? 2 : toy === 'beach' ? .5 : 1) * (c.id === 'porcupine' ? 1.6 : 1) * (1 + .25 * a.snow), heavy = q.w > 1.5; this.drop(q); this.ev('bowl', { x: q.x, z: q.z, v, n: a.run?.n || 1 })
      this.hit(q, dmg * (heavy ? 2 : 1), { x: c.x - a.vx, z: c.z - a.vz, dir, run: a.run, by: c.uid, src: 'bowl', launch: heavy ? 0 : max(6.5, v * (a.goo ? 1 : .8)), knock: 2.6, big: 1, goo: a.goo })
      if (heavy) { this.stun(q, .35); const d = a.vx * nx + a.vz * nz; if (d > 0) { a.vx -= 1.7 * d * nx; a.vz -= 1.7 * d * nz } a.vy = max(a.vy, 2.5); a.slide = false }
      if (a.wet) this.soak(q, 4); if (a.snow) { this.chill(q, 1); a.snow = min(6, a.snow + 1) }
      if (a.goo) this.stick(q, 2, .5); if (a.fire) { this.ignite(q, a.fire, 3); this.ev('puff', { x: q.x, z: q.z }); this.splash(q.x, q.z, 1.7, (8 + 3 * this.n) * (1 + this.p.fire), { src: 'burn', el: 'fire', burn: a.fire * .6, knock: 1 }) }
      if (heavy) return
    }
    if (!through) { const d = (a.vx * nx + a.vz * nz) * .45; a.vx = (a.vx - d * nx) * .9; a.vz = (a.vz - d * nz) * .9 }
  }
  stepCritter(c, dt) {
    const p = this.p, h = this.hero
    c.hot -= dt; c.wet -= dt; c.sticky -= dt; c.slowT = (c.slowT || 0) - dt; if (c.ice > 0) c.ice -= dt; c.chill = max(this.twist === 'powder' && !c.boss ? .45 : 0, (c.chill || 0) - dt * .14)
    if (c.burnT > 0) { c.burnT -= dt; c.tick = (c.tick || 0) - dt; if (c.tick <= 0) { c.tick = .5; this.hit(c, c.burn * .5, { src: 'burn', el: 'fire' }); this.flame(c.x, c.z, .3)
      if (this.twist === 'wind') this.around(c.x, c.z, 1.7, q => { if (q !== c && !(q.burnT > 0)) this.ignite(q, c.burn * .8, 2.2) }) } if (!this.live(c)) return }
    if (c.air) return this.stepAir(c, dt)
    c.x += c.kx * dt; c.z += c.kz * dt; const kd = Math.exp(-dt * 5.5); c.kx *= kd; c.kz *= kd
    if (c.stun > 0) { c.stun -= dt; c.vx *= kd; c.vz *= kd; if (!c.C.fly) this.push(c, c.r * .8); return }
    c.t += dt
    if (c.boss) this[c.id](c, dt)
    else if (c.sack && c.st === 'come') { const e = this.exits[(c.trail + 1) % this.exits.length], x = c.t < 2.6 ? 2.5 * c.side : e.x, z = c.t < 2.6 ? 6 : e.z; if (this.seek(c, x, z, dt, 5) < 1.2 && c.t > 2.6) c.st = 'gone' }
    else if (c.st === 'flee' || c.st === 'duped') { const [dx, dz] = this.way(this.toExit, c.x, c.z); this.move(c, dx, dz, c.st === 'flee' ? max(4.4, c.speed * 1.9) : c.speed, dt); if (hypot(c.x, c.z - 1) > EDGE - .4) c.st = 'gone' }
    else if (c.id === 'moth') this.moth(c, dt)
    else if (c.id === 'goose') this.goose(c, dt)
    else if (c.id === 'elk') this.elk(c, dt)
    else if (c.id === 'marmot' && c.st === 'come') this.marmot(c, dt)
    else this.thief(c, dt)
    if (!c.C.fly && c.st !== 'charge') this.push(c, c.r * .8)
  }
  thief(c, dt) {
    const p = this.p
    if (c.st === 'come') {
      if (c.id === 'skunk') { c.puff = (c.puff ?? 5 + this.rnd() * 3) - dt; if (c.puff <= 0 || (c.nerve < c.full * .5 && !c.puffed)) { c.puffed = 1; c.puff = 9; this.clouds.push({ x: c.x, z: c.z, r: 2.3, t: 7 }); this.ev('stink', { x: c.x, z: c.z }) } }
      if (c.id !== 'bear' && !c.lure) for (const g of this.gear) if (g.id === 'decoy' && g.hold > 0 && this.works(g) && hypot(g.x - c.x, g.z - c.z) < GEAR.decoy.range[g.lv - 1]) c.lure = g
      if (c.lure) { if (c.lure.hold <= 0 || c.lure.down > 0) c.lure = null; else if (this.seek(c, c.lure.x, c.lure.z, dt) < .8) { c.lure.hold--; c.lure.fired = .3; c.st = 'duped'; c.celery = 1; this.ev('duped', { c, x: c.x, z: c.z }) } return }
      let bait = null, bd = this.food > 0 ? 2.6 : 40; for (const d of this.drops) if (d.t > .8) { const m = hypot(d.x - c.x, d.z - c.z); if (m < bd) { bd = m; bait = d } }
      if (bait && bd > .5) { this.seek(c, bait.x, bait.z, dt); return }
      if (bait) { const d = bait; this.drops.splice(this.drops.indexOf(d), 1); c.carry.push(d.k); c.st = 'carry'; this.ev('steal', { k: d.k, c, again: 1 }); return }
      if (hypot(c.x - COOLER.x, c.z - COOLER.z) < .75 + c.r) { c.st = 'open'; c.t = 0; this.ev('open', { c }); return }
      const [dx, dz] = this.way(this.toFood, c.x, c.z); this.move(c, dx, dz, c.speed, dt)
    } else if (c.st === 'open') {
      c.vx = c.vz = 0; c.a = atan2(COOLER.z - c.z, COOLER.x - c.x); if (hypot(c.x - COOLER.x, c.z - COOLER.z) > 1.5 + c.r) { c.st = 'come'; return }
      if (c.t > (c.id === 'bear' ? 1.5 : c.id === 'chipmunk' ? TUNE.open * .6 : TUNE.open) * (1 + p.latch)) { c.carry = this.take(c, c.id === 'bear' ? 3 : 1); if (!c.carry.length) { c.t = 0; c.st = 'come'; if (!this.drops.length) c.st = 'flee'; return } c.st = 'carry'
        if (this.tooth > 0) { this.tooth--; this.ev('tooth', { c }); this.drop(c); this.stun(c, 1.5); c.st = 'come' } }
    } else if (c.st === 'carry') {
      if (!c.carry.length) { c.st = 'come'; return }
      const [dx, dz] = this.way(this.toExit, c.x, c.z); let sp = c.speed * (c.id === 'chipmunk' ? TUNE.run * .85 : c.id === 'bear' ? 1 : TUNE.run) * (1 - p.sick); if (c.carry.includes('cheese')) sp *= .55
      this.move(c, dx, dz, sp, dt)
      if (hypot(c.x, c.z - 1) > EDGE - .5) { this.stats.stolen += c.carry.length; for (const k of c.carry) { this.stats.lost.push([k, c.id]); this.ev('escaped', { k, c, x: c.x, z: c.z }) } c.carry = []; c.st = 'gone' }
    }
  }
  moth(c, dt) {
    let to = null, bd = 1e9; for (const g of this.gear) if (GEAR[g.id].e && g.down <= 0 && !this.dark) { const d = hypot(g.x - c.x, g.z - c.z); if (d < bd) { bd = d; to = g } }
    if (this.beam > 0) to = { x: cos(this.vanYaw) * 6, z: sin(this.vanYaw) * 6 }
    to = to || { x: COOLER.x * .5 - 1.3, z: 1.4 }; const w = c.uid * 1.7 + this.t * 2.4, x = to.x + cos(w) * .8, z = to.z + sin(w * 1.3) * .8, d = this.seek(c, x, z, dt)
    c.y = 1.5 + sin(w * 1.6) * .35; c.sip = d < 1.3 && this.beam <= 0; if (c.sip) { this.power = max(0, this.power - .62 * dt); if (this.power <= 0 && !this.dark) { this.dark = true; this.ev('dark') }
      if (this.dark) { c.fed = (c.fed || 0) + dt; if (c.fed > 7) c.st = 'flee' } }
  }
  marmot(c, dt) {   // stops at a distance and throws
    const h = this.hero, d = hypot(h.x - c.x, h.z - c.z); if (c.n >= 3) return this.thief(c, dt); if (d > 7.5 || this.blocked(c.x, c.z, h.x, h.z, .1)) { this.seek(c, h.x, h.z, dt); return }
    c.vx *= .8; c.vz *= .8; c.a += turn(c.a, atan2(h.z - c.z, h.x - c.x)) * min(1, dt * 9); c.chew = (c.chew || 0) + dt; if (c.chew > 1.5) { c.chew = 0; c.n++; const T = d / 7.5, x = h.x + h.vx * T * .5 - c.x, z = h.z + h.vz * T * .5 - c.z, l = hypot(x, z) || 1; this.shots.push({ k: 'rock', x: c.x, z: c.z, y: .7, dx: x / l, dz: z / l, v: 7.5, t: 0, from: c }); this.ev('throw', { x: c.x, z: c.z }) }
  }
  goose(c, dt) {
    const h = this.hero, d = hypot(h.x - c.x, h.z - c.z)
    if (c.st === 'rest') { c.vx *= .9; c.vz *= .9; if (c.t > 1.6) { c.st = 'come'; c.t = 0 } return }
    this.seek(c, h.x, h.z, dt, c.speed * (c.cross ? 1.3 : 1) * (d < 5 ? 1.15 : 1)); if (d < .85 && this.knock(.75, c.x, c.z, 'goose')) { c.st = 'rest'; c.t = 0; this.ev('honk', { x: c.x, z: c.z }) }
  }
  run(c, dt, v, far) {   // a straight charge; bowls over whatever is on the line
    c.x += c.dx * v * dt; c.z += c.dz * v * dt; c.vx = c.dx * v; c.vz = c.dz * v; c.gait += v * dt; c.a = atan2(c.dz, c.dx)
    for (const g of this.gear) if (g.down <= 0 && g.id !== 'dog' && hypot(g.x - c.x, g.z - c.z) < c.r + .5) { g.down = 1; g.fix = 0; this.ev('topple', { g, x: g.x, z: g.z }) }
    if (hypot(this.hero.x - c.x, this.hero.z - c.z) < c.r + .45) this.knock(1.1, c.x - c.dx, c.z - c.dz, c.id)
    for (const q of this.critters) if (q !== c && this.live(q) && !q.air && q.w <= 1.5 && hypot(q.x - c.x, q.z - c.z) < c.r + q.r + .1) { this.hit(q, 20, { x: c.x - c.dx, z: c.z - c.dz, launch: 9, src: 'trampled', big: 1 }) }
    if (this.vanDist(c.x, c.z) < c.r * .7) { this.ev('slam', { c, x: c.x, z: c.z }); return 'van' }
    if (hypot(c.x, c.z - 1) > far && c.x * c.dx + (c.z - 1) * c.dz > 0) return 'out'
  }
  aim(c, x, z, T, v) { const dx = x - c.x, dz = z - c.z, l = hypot(dx, dz) || 1; c.dx = dx / l; c.dz = dz / l; c.st = 'aim'; c.t = 0; c.aimT = T; c.a = atan2(dz, dx); this.ev('aim', { c, x: c.x, z: c.z, dx: c.dx, dz: c.dz, T, r: c.r }) }
  elk(c, dt) {
    if (c.st === 'come') { const [dx, dz] = this.way(this.toFood, c.x, c.z); this.move(c, dx, dz, c.speed, dt); if (hypot(c.x, c.z - 1) < 12.5 || c.t > 6) { const g = this.gear.filter(g => g.down <= 0), t = this.rnd() < .5 && g.length ? g[floor(this.rnd() * g.length)] : this.hero; this.aim(c, t.x, t.z, 1.15) } }
    else if (c.st === 'aim') { c.vx = c.vz = 0; if (c.t > c.aimT) { c.st = 'charge'; this.ev('charge', { c }) } }
    else if (c.st === 'charge') { const r = this.run(c, dt, 9.5, 11.5); if (r === 'van') { this.stun(c, 2.6); this.hit(c, 25, { src: 'van' }); this.power = max(0, this.power - 5) } else if (r) { c.st = 'rest'; c.t = 0; c.n++ } }
    else if (c.st === 'rest') { c.vx *= .9; c.vz *= .9; if (c.t > 1.5) { if (c.n >= 3) { c.st = 'flee'; return } const t = this.hero; this.aim(c, t.x, t.z, 1.1) } }
  }
  // ---- bosses ------------------------------------------------------------------------------------------------------------
  bossOut(c, dt) { const [dx, dz] = this.way(this.toExit, c.x, c.z); this.move(c, dx, dz, 4.2, dt); if (hypot(c.x, c.z - 1) > EDGE - .4) c.st = 'gone'; return true }
  eat(c, dt, every) { c.vx = c.vz = 0; c.a = atan2(COOLER.z - c.z, COOLER.x - c.x); c.bite = (c.bite || 0) + dt; if (c.bite > every * (1 + this.p.latch * .5)) { c.bite = 0; const k = this.take(c, 1); for (const q of k) { this.stats.stolen++; this.stats.lost.push([q, c.id]); this.ev('eaten', { k: q, c }) } } }
  lid(c, dt) {
    if (c.st === 'flee') return this.bossOut(c, dt); if (c.lid === undefined) { c.lid = true; c.toss = 6 }
    c.toss -= dt
    if (c.toss <= 0 && c.lid && c.st !== 'aim') { const g = this.gear.filter(g => g.down <= 0 && g.id !== 'dog'); c.st = 'aim'; c.t = 0; c.targets = [this.hero, ...g.sort(() => this.rnd() - .5).slice(0, 2)]; this.ev('tell', { c, x: c.x, z: c.z }) }
    if (c.st === 'aim') { c.vx = c.vz = 0; const t = c.targets[0]; c.a += turn(c.a, atan2(t.z - c.z, t.x - c.x)) * min(1, dt * 8); if (c.t > .8) { c.st = 'come'; c.lid = false; c.toss = 9; this.blasts.push({ k: 'lid', x: c.x, z: c.z, c, q: c.targets.map(t => ({ x: t.x, z: t.z })), i: 0 }); this.ev('toss', { x: c.x, z: c.z }) } return }
    const d = hypot(c.x - COOLER.x, c.z - COOLER.z); if (d < 1.45) this.eat(c, dt, 2.6); else { const [dx, dz] = this.way(this.toFood, c.x, c.z); this.move(c, dx, dz, c.speed * (c.lid ? .8 : 1), dt) }
    if (c.nerve < c.full * .5 && !c.half) { c.half = 1; this.ev('call', { c }); for (let i = 0; i < 3; i++) this.spawn('raccoon', i) }
  }
  honk(c, dt) {
    if (c.st === 'flee') return this.bossOut(c, dt); const h = this.hero; if (c.st === 'come') { c.st = 'rest'; c.t = 1 }
    if (c.st === 'rest') { const l = this.seek(c, COOLER.x + cos(c.uid + this.t * .2) * 5, COOLER.z + 1 + sin(c.uid + this.t * .2) * 4, dt, c.speed * .7); if (c.t > (c.tired ? 5.2 : 2.4)) { c.st = 'aim'; c.t = 0; c.n = 0; c.tired = 0; this.flock(c) } }
    else if (c.st === 'aim') { c.vx = c.vz = 0; if (c.t > 1.25) { c.t = 0; if (++c.n < 3) this.flock(c); else { c.st = 'hunt'; c.t = 0 } } }
    else if (c.st === 'hunt') { if (hypot(h.x - c.x, h.z - c.z) < 1.15 && this.knock(.8, c.x, c.z, 'honk')) c.t += 2; this.seek(c, h.x, h.z, dt, 4.3); if (c.t > 6) { c.st = 'rest'; c.t = 0; c.tired = 1; this.ev('tired', { c }) } }
    const q = c.nerve / c.full; if ((q < .66 && !c.a1) || (q < .33 && !c.a2)) { q < .33 ? c.a2 = 1 : c.a1 = 1; c.a1 = 1; this.ev('call', { c }); this.spawn('goose', 0); this.spawn('goose', 1) }
  }
  flock(c) { const h = this.hero, a = this.rnd() * PI, g = this.gear.filter(g => g.down <= 0), t = c.n === 1 && g.length ? g[floor(this.rnd() * g.length)] : h; const dx = cos(a), dz = sin(a); this.blasts.push({ k: 'flock', x: t.x - dx * 20, z: t.z - dz * 20, dx, dz, wait: 1.1, t: 0, w: 1.5, hit: new Set() }); this.ev('line', { x: t.x, z: t.z, dx, dz, w: 1.5, T: 1.1 }) }
  moose(c, dt) {
    if (c.st === 'flee') return this.bossOut(c, dt); const h = this.hero
    if (c.st === 'come') { const [dx, dz] = this.way(this.toFood, c.x, c.z); this.move(c, dx, dz, 2.6, dt); if (hypot(c.x, c.z - 1) < 12) this.aim(c, 0, 0, 1.6) }
    else if (c.st === 'aim') { c.vx = c.vz = 0; if (c.t > c.aimT) { c.st = 'charge'; this.ev('charge', { c }) } }
    else if (c.st === 'charge') { const r = this.run(c, dt, 10.5, 12.5)
      if (r === 'van') { this.power = max(0, this.power - 12); for (let i = 0; i < 2 && this.food > 0; i++) for (const k of this.take(c, 1)) { const a = this.rnd() * TAU; this.drops.push({ k, x: COOLER.x, z: COOLER.z, y: 1, vx: cos(a) * 3.4, vz: 1.5 + abs(sin(a)) * 3, vy: 5, t: 0 }) } c.kx = -c.dx * 5; c.kz = -c.dz * 5; c.st = 'rest'; c.t = 0; c.long = 1; this.ev('rock', {}) }
      else if (r) { c.st = 'rest'; c.t = 0; c.long = 0 } }
    else if (c.st === 'rest') { c.vx *= .9; c.vz *= .9; if (c.t > (c.long ? 3.4 : 1.9) - (c.nerve < c.full * .4 ? .8 : 0)) {
      if (c.long) { const a = atan2(c.z - 1, c.x), x = cos(a) * 12, z = 1 + sin(a) * 12; if (this.seek(c, x, z, dt, 3.4) < 1 || c.t > 8) c.long = 0; return }
      c.n++; const van = c.n % 3 !== 2; this.aim(c, van ? 0 : h.x, van ? 0 : h.z, van ? 1.5 : 1.1) } }
  }
  naps(c, dt) {
    if (c.st === 'flee') return this.bossOut(c, dt); const h = this.hero, q = c.nerve / c.full
    if (c.st !== 'nap' && c.st !== 'aim' && c.st !== 'charge' && ((q < .68 && !c.a1) || (q < .36 && !c.a2))) { q < .36 ? c.a2 = 1 : 0; c.a1 = 1; c.st = 'nap'; c.t = 0; c.woke = 0; this.ev('nap', { c }); for (let i = 0; i < 4; i++) this.spawn(i % 2 ? 'raccoon' : 'chipmunk', i); return }
    if (c.st === 'nap') { c.vx = c.vz = 0; c.nerve = min(c.full * .8, c.nerve + c.full * .022 * dt); if (c.woke > 130 || c.t > 11) { this.ev('roar', { c, x: c.x, z: c.z }); for (const g of this.gear) if (hypot(g.x - c.x, g.z - c.z) < 5.5 && g.id !== 'dog') { g.down = 1; this.ev('topple', { g, x: g.x, z: g.z }) } if (hypot(h.x - c.x, h.z - c.z) < 5) this.knock(.9, c.x, c.z, 'roar'); c.n = 0; this.aim(c, h.x, h.z, 1.1) } return }
    if (c.st === 'aim') { c.vx = c.vz = 0; if (c.t > c.aimT) { c.st = 'charge'; this.ev('charge', { c }) } return }
    if (c.st === 'charge') { const r = this.run(c, dt, 8.6, 11.5); if (r === 'van') { this.stun(c, 2); this.ev('rock', {}); this.power = max(0, this.power - 6); c.st = 'come'; c.t = 0 } else if (r) { if (++c.n < 2) this.aim(c, h.x, h.z, .9); else { c.st = 'come'; c.t = 0 } } return }
    const d = hypot(c.x - COOLER.x, c.z - COOLER.z); c.swipe = (c.swipe ?? 3) - dt
    if (hypot(h.x - c.x, h.z - c.z) < 2.1 && c.swipe <= 0) { c.swipe = 3.6; c.st = 'swat'; c.t = 0; this.ev('swat', { c, x: c.x, z: c.z }) }
    if (c.st === 'swat') { c.vx = c.vz = 0; if (c.t > .55) { if (hypot(h.x - c.x, h.z - c.z) < 2.5) this.knock(.9, c.x, c.z, 'swat'); c.st = 'come' } return }
    if (d < 1.9) this.eat(c, dt, 2.7); else { const [dx, dz] = this.way(this.toFood, c.x, c.z); this.move(c, dx, dz, c.speed, dt) }
  }
  stepBlasts(dt) {
    for (let i = this.blasts.length; i--;) {
      const b = this.blasts[i]
      if (b.k === 'lid') {
        const last = b.i >= b.q.length, t = last ? b.c : b.q[b.i], dx = t.x - b.x, dz = t.z - b.z, l = hypot(dx, dz) || 1, v = 13 * dt
        if (hypot(this.hero.x - b.x, this.hero.z - b.z) < .8) this.knock(.7, b.x - dx / l, b.z - dz / l, 'lid')
        for (const g of this.gear) if (g.down <= 0 && g.id !== 'dog' && hypot(g.x - b.x, g.z - b.z) < .6) { g.down = 1; this.ev('topple', { g, x: g.x, z: g.z }) }
        if (l < v + .3) { b.i++; this.ev('clang', { x: b.x, z: b.z }); if (last) { this.blasts.splice(i, 1); b.c.lid = true } } else { b.x += dx / l * v; b.z += dz / l * v }
        if (!this.live(b.c)) this.blasts.splice(i, 1)
      } else {
        b.t += dt; if (b.t < b.wait) continue; const v = 19 * dt; b.x += b.dx * v; b.z += b.dz * v
        const on = (x, z) => { const u = x - b.x, w = z - b.z; return abs(u * b.dx + w * b.dz) < 1.2 && abs(-u * b.dz + w * b.dx) < b.w }
        if (on(this.hero.x, this.hero.z)) this.knock(1, this.hero.x - b.dx, this.hero.z - b.dz, 'flock')
        for (const g of this.gear) if (g.down <= 0 && g.id !== 'dog' && on(g.x, g.z)) { g.down = 1; this.ev('topple', { g, x: g.x, z: g.z }) }
        if (b.t > b.wait + 2.4) this.blasts.splice(i, 1)
      }
    }
  }

  // ---- one tick -----------------------------------------------------------------------------------------------------------
  // security takes a slow look around. Being seen costs caps and a chat; critters just freeze in the light
  stepSpot(dt) {
    if (this.twist !== 'patrol' || this.over) return; this.spotN ??= 0; const at = [16, 44, 74][this.spotN]
    if (!this.spot) { if (at !== undefined && this.clock > at) { this.spotN++; const s = this.rnd() < .5 ? -1 : 1; this.spot = { t: -2.4, s, w: this.rnd() * 3, r: 2.5, x: -99, z: 0 }; this.ev('patrol', { s }) } return }
    const q = this.spot, h = this.hero; q.t += dt; if (q.t < 0) return; if (q.t > 7.5) { this.spot = null; return }
    const k = q.t / 7.5; q.x = q.s * (13 - 26 * k); q.z = 3.6 + sin(k * PI * 2 + q.w) * 3.4
    for (const c of this.critters) if (this.live(c) && !c.air && hypot(c.x - q.x, c.z - q.z) < q.r && !(c.stun > .2)) this.stun(c, .5)
    if (!q.got && !h.leap && hypot(h.x - q.x, h.z - q.z) < q.r - .2) { q.got = 1; const n = min(floor(this.caps), 6 + this.n); this.caps -= n; h.down = 1.1; h.safe = 2.4; h.vx = h.vz = 0; this.ev('caught', { x: h.x, z: h.z, n }) }
  }
  step(dt, input = {}) {
    if (this.over) return
    this.t += dt; const busy = this.critters.some(c => this.live(c)), nx = this.plan[this.next]
    if (!busy && nx && nx.t > this.clock + 1.2 && !this.drops.length) this.clock += dt * 9; else if (!(this.critters.length > 48)) this.clock += dt
    while (this.next < this.plan.length && this.plan[this.next].t <= this.clock) { const s = this.plan[this.next++]; if (s.wave !== undefined) { this.wave = s.wave; this.ev('wave', { n: s.wave }) } else if (s.sack) this.spawn('raccoon', s.trail, { sack: 5, side: this.rnd() < .5 ? -1 : 1, nerve: 60 * this.nerve, speed: 5 }); else this.spawn(s.boss || s.id, s.trail, s.near ? { near: 1 } : {}) }
    if (input.horn) this.horn()
    this.hornCd -= dt; if (this.beam > 0) { this.beam -= dt; for (const c of this.critters) if (this.live(c) && !this.lit.has(c.uid) && !c.C.fly && this.inBeam(c)) { this.lit.add(c.uid); this.stun(c, (c.id === 'elk' || c.id === 'moose' ? 3.6 : VAN.beamStun) * (1 + this.p.beamStun)); this.drop(c) } }
    if (this.next >= this.plan.length && this.critters.some(c => c.boss && this.live(c))) { this.more = (this.more ?? 16) - dt; if (this.more <= 0) { this.more = 9; for (let i = 0; i < 1 + (this.n > 4); i++) this.spawn('raccoon', floor(this.rnd() * 9)) } }
    if (this.p.regen) this.power = min(this.full, this.power + this.p.regen * dt); if (this.dark) { this.power = min(this.full, this.power + .9 * dt); if (this.power > 14) { this.dark = false; this.ev('bright') } }
    this.stepHero(dt, input); this.stepSpot(dt); this.stepGear(dt); this.stepShots(dt)
    for (const c of [...this.critters]) this.stepCritter(c, dt)
    for (const q of [...this.toys]) { q.t += dt; if (q.air) this.stepAir(q, dt) } this.stepRuns()
    const L = this.critters
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.air || b.air || !!a.C.fly !== !!b.C.fly) continue; const dx = b.x - a.x, dz = b.z - a.z, m = (a.r + b.r) * .85, d2 = dx * dx + dz * dz; if (d2 < m * m && d2 > 1e-6) { const d = sqrt(d2), k = (m - d) * .5 * min(1, dt * 12), wa = b.w / (a.w + b.w); a.x -= dx / d * k * 2 * wa; a.z -= dz / d * k * 2 * wa; b.x += dx / d * k * 2 * (1 - wa); b.z += dz / d * k * 2 * (1 - wa) } }
    this.critters = L.filter(c => c.st !== 'gone')
    this.stepBlasts(dt)
    for (let i = this.clouds.length; i--;) { const q = this.clouds[i]; q.t -= dt; if (q.t <= 0) this.clouds.splice(i, 1) }
    const h = this.hero, fly = (d, g) => { if (d.y > 0 || d.vy > 0) { d.x += d.vx * dt; d.z += d.vz * dt; d.y += d.vy * dt; d.vy -= 14 * dt; if (d.y <= 0) { d.y = 0; d.vy = d.vy < -3 ? -d.vy * .35 : 0; d.vx *= .5; d.vz *= .5 } } d.t += dt }, near = d => { const e = hypot(d.x, d.z - 1), m = EDGE - 2; if (e > m) { d.x *= m / e; d.z = 1 + (d.z - 1) * m / e } } // nothing lands where you can't walk
    for (let i = this.drops.length; i--;) { const d = this.drops[i]; fly(d); near(d); if (d.t > .25 && h.down <= 0 && hypot(d.x - h.x, d.z - h.z) < HERO.pick) { this.drops.splice(i, 1); this.ev('pickup', { k: d.k, x: d.x, z: d.z }); this.back(d.k) } }
    for (let i = this.coins.length; i--;) { const d = this.coins[i]; fly(d); near(d); const dx = h.x - d.x, dz = h.z - d.z, l = hypot(dx, dz); if (d.t > (d.home ? .55 : .35) && (d.home || l < HERO.magnet + this.p.magnet)) { const q = min(l, dt * (d.home ? 9 + 14 * d.t : max(4, 14 - l * 2))); d.x += dx / l * q; d.z += dz / l * q; if (l < .5) { this.coins.splice(i, 1); this.caps++; this.ev('cap', { x: d.x, z: d.z }) } } }
    if (this.food <= 0 && !this.drops.length && !this.critters.some(c => c.carry.length) && !this.gear.some(g => g.carry)) {
      if (this.ate) { this.over = 'lost'; this.ev('lost') }
    }
    if (this.food <= 0 && !this.over) this.lastGasp()
    if (this.next >= this.plan.length && !this.critters.some(c => this.live(c) || c.st === 'duped') && !this.over) {
      for (const d of this.drops) this.back(d.k); this.drops = []; for (const g of this.gear) if (g.carry) { this.back(g.carry); g.carry = null } this.caps += this.coins.length; this.coins = []
      this.over = this.food > 0 ? 'dawn' : 'lost'; if (this.over === 'dawn' && !this.stats.stolen) this.caps += this.stats.clean = 4 + this.n; this.ev(this.over)
    }
  }
  lastGasp() {   // the cake is eaten from the hand, so it works even once it has been carried off
    if (this.ate) return; this.ate = true
    if (!this.o.cake || this.o.cake.used) return
    this.o.cake.used = true; this.plain += 4; this.ate = false; this.ev('cake')
    for (const c of this.critters) if (this.live(c)) { if (c.boss) this.stun(c, 4); else { this.drop(c); this.scare(c) } }
  }
}
