// One night at camp. Pure rules: no pictures, no sound, runs in node. The view reads its lists and drains `events`.
// Ground is x (screen right) and z (toward the camera). The van sits at 0,0; the cooler in front of its slider.
import { HERO, VAN, CRITTERS, BOSSES, GEAR, COST, TOP, SNACKS, TUNES } from './data.js'

export const rand = seed => { let s = seed >>> 0 || 1; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
const { hypot, min, max, PI, cos, sin, atan2, abs, floor, sqrt } = Math
const TAU = PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v
const turn = (a, b) => { let d = (b - a) % TAU; return d > PI ? d - TAU : d < -PI ? d + TAU : d }

export const TUNE = { b0: 50, b1: 30, b2: 3.5, h1: .2, h2: .03, run: 1.5, open: .7, nerve: 2, load: [1.35, 1.6, 1.1, 1.5, 1.3, 1.4, .85], bear: .7 }
export const EDGE = 17, COOLER = { x: 0, z: 3.1 }
const CELL = .8, G = 46, HALF = CELL * G / 2

const SMASH = new Set(['pan', 'dash', 'skis', 'pig', 'bowl', 'pad'])   // what breaks ice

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
    this.hero = { x: 1.6, z: 4.6, vx: 0, vz: 0, a: PI / 2, swing: 0, cd: 0, combo: 0, comboT: 0, dash: 0, dashCd: 0, down: 0, safe: 0, spins: 0 }
    this.gear = (o.gear || []).map(g => this.newGear(g))
    this.critters = []; this.drops = []; this.coins = []; this.shots = []; this.clouds = []; this.blasts = []; this.chalk = []; this.bumps = 0; this.spot = null
    const store = this.gear.reduce((a, g) => a + (g.id === 'power' ? GEAR.power.store[g.lv - 1] : 0), 0)
    this.full = VAN.charge + this.p.charge + store; this.power = this.full * (this.twist === 'cold' ? .66 : 1); this.dark = false
    this.beam = 0; this.beamCd = 0; this.hornCd = 0; this.tooth = this.p.tooth
    this.stats = { scared: 0, grabs: 0, came: 0, stolen: 0, saved: 0, smores: 0, bowled: 0, dealt: {}, lost: [], bags: 0, clean: 0 }
    this.grid(); this.schedule()
  }

  perks() {
    const p = { speed: 0, panBurn: 0, spin: 0, smore: 0, sick: 0, beans: 0, chain: 0, dashCd: 0, pop: 0, fire: 0, wet: 0, splash: 0, dawn: 0, tooth: 0, cheese: 0, panSticky: 0, rate: 0, stun: 0, caps: 0, cards: 0, cake: 0, pan: 0, chili: 0, hornCheap: 0, hornStun: 0, nose: 0, charge: 0, regen: 0, beamWide: 0, beamStun: 0, hornR: 0, hornPush: 0, hornDmg: 0, reach: 0, magnet: 0, latch: 0, mat: 0, cheap: 0, desperate: 0, heft: 0, scraps: 0, slush: 0, dashFar: 0, dashHit: 0, helmet: 0, chalk: 0 }
    for (const s of this.special) for (const [k, v] of Object.entries(SNACKS[s].mod)) p[k] += v
    for (const s of this.tunes) for (const [k, v] of Object.entries(TUNES[s].mod)) p[k] += v
    this.p = p
  }
  get mad() { return this.p.desperate && this.food <= 4 ? this.p.desperate : 0 }
  get food() { return this.plain + this.special.length }
  ev(e, o) { this.events.push({ e, ...o }) }
  newGear(g) { return { id: g.id, lv: g.lv || 1, x: g.x, z: g.z, a: g.a || PI / 2, cd: this.rnd() * .5, on: true, off: 0, down: 0, fix: 0, fired: 0, hold: GEAR[g.id].hold?.[(g.lv || 1) - 1] || 0, uid: g.uid, ...(g.id === 'dog' ? { px: g.x, pz: g.z, pa: 0, run: 0, carry: null, bark: 0 } : {}) } }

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
    let budget = (TUNE.b0 + TUNE.b1 * (n - 1) + TUNE.b2 * (n - 1) ** 2) * (1 + .16 * this.hard) * (moon ? 1.3 : 1) * (this.o.rough ? 1.25 : 1) * (this.o.boss ? .75 : 1.2) * (TUNE.load[n - 1] ?? 1)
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
      const T = floor(rnd() * this.trails.length)
      groups.forEach(([id, many], i) => {
        const f = groups.length > 1 ? i / (groups.length - 1) : 0, at = start[w] + len[w] * (f < .55 ? f : .55 + (f - .55) * .3 + .3) + rnd() * 1.2, trail = rnd() < .35 ? T : floor(rnd() * this.trails.length)   // each push ends in a rush
        for (let m = 0; m < many; m++) list.push({ t: at + m * .28, id, trail, w })
      })
      list.push({ t: start[w] - 2, wave: w })
    }
    if (this.o.boss) list.push({ t: 40, boss: this.o.boss, trail: floor(rnd() * this.trails.length) })
    list.sort((a, b) => a.t - b.t); this.next = 0; this.length = list[list.length - 1].t
    // who comes down which trail in each push, for the signs at the ends of the trails
    this.pushes = start.map(() => this.trails.map(() => ({}))); let w = 0; for (const s of list) if (s.wave !== undefined) w = s.wave; else { const p = this.pushes[s.w ?? w][s.trail], k = s.boss || s.id; p[k] = (p[k] || 0) + 1 }
  }
  // Rustle the chip bag: the next push comes now, on top of whatever is still in camp, and the time you gave up is paid in caps
  get early() { const s = this.plan[this.next]; return !this.over && s?.wave > 0 && s.t - this.clock > .8 ? s.t + 2 - this.clock : 0 }
  get bribe() { const e = this.early; return e ? Math.ceil(e * .55 * min(1.6, .85 + .1 * this.n)) : 0 }
  rustle() {
    const n = this.bribe; if (!n) return false
    this.clock = this.plan[this.next].t; this.stats.bags++; const h = this.hero
    for (let i = 0; i < n; i++) { const a = this.rnd() * TAU, s = 1.5 + this.rnd() * 2; this.coins.push({ x: h.x, z: h.z, y: 1, vx: cos(a) * s, vz: sin(a) * s, vy: 4 + this.rnd() * 2, t: 0 }) }
    this.ev('rustle', { x: h.x, z: h.z, n }); return true
  }
  spawn(id, trail, more = {}) {
    const boss = BOSSES[id], C = boss || CRITTERS[id], e = this.exits[trail % this.exits.length], a = this.rnd() * TAU, r = this.rnd() * 1.2
    const nv = C.nerve * (boss ? (1 + .14 * this.hard) * (id === 'naps' ? TUNE.bear : 1) : this.nerve)
    const c = { id, uid: this.id++, C, boss: !!boss, x: e.x + cos(a) * r, z: e.z + sin(a) * r, y: C.fly || 0, vx: 0, vz: 0, kx: 0, kz: 0, a: atan2(-e.z, -e.x), nerve: nv, full: nv, r: C.r, w: C.w,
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
    c.nerve -= dmg; c.hot = .16; const s = o.src || 'pan'; this.stats.dealt[s] = (this.stats.dealt[s] || 0) + min(dmg, c.nerve + dmg)
    this.ev('hit', { x: c.x, z: c.z, y: c.y + c.r, dmg, c, el: o.el || '', big: !!o.big })
    if (c.ice > 0 && (o.big || SMASH.has(s))) this.shatter(c)
    const k = (o.knock || 0) / max(.7, c.w) * (c.st === 'charge' ? .1 : 1)
    if (k && o.x !== undefined) { const dx = c.x - o.x, dz = c.z - o.z, l = hypot(dx, dz) || 1; c.kx += dx / l * k * 3.2; c.kz += dz / l * k * 3.2 }
    if (c.nerve <= 0) return this.scare(c, o)
    if (o.launch && c.w <= 1.5) this.launch(c, o.x, o.z, o.launch)
  }
  drop(c) { for (const k of c.carry) { const a = this.rnd() * TAU; this.drops.push({ k, x: c.x, z: c.z, y: .8, vx: cos(a) * 1.4, vz: sin(a) * 1.4, vy: 2.6, t: 0 }); this.ev('drop', { k, x: c.x, z: c.z }) } c.carry = [] }
  scare(c, o = {}) {
    const from = { x: o.x ?? 0, z: o.z ?? 0 }
    this.drop(c); this.stats.scared++; if (this.p.scraps && this.stats.scared % this.p.scraps === 0) { this.drops.push({ k: 'plain', x: c.x, z: c.z, y: .8, vx: 0, vz: 0, vy: 2.6, t: 0 }); this.ev('scrap', { x: c.x, z: c.z }) }
    if (c.duty) c.duty.off = c.duty.off
    c.st = 'flee'; c.t = 0; c.burn = 0; c.stun = 0
    let n = c.C.caps * (1 + this.p.caps) * (c.boss ? 1 : this.capK); n = floor(n) + (this.rnd() < n % 1 ? 1 : 0)
    for (let i = 0; i < n; i++) { const a = this.rnd() * TAU, s = 1 + this.rnd() * 2.2; this.coins.push({ x: c.x, z: c.z, y: .4, vx: cos(a) * s, vz: sin(a) * s, vy: 3 + this.rnd() * 2, t: 0 }) }
    this.ev(c.boss ? 'bossdown' : 'scared', { c, x: c.x, z: c.z, el: o.el })
    if (c.w <= 1.5 && (o.launch || o.big)) this.launch(c, from.x, from.z, max(o.launch || 0, 8), true)
    if (c.boss) for (const q of this.critters) if (q !== c && this.live(q)) { q.nerve *= .5; q.stun = max(q.stun, 1.5) }
  }
  launch(c, x, z, v, bye) {
    const dx = c.x - x, dz = c.z - z, l = hypot(dx, dz) || 1, k = v * (1 + this.p.heft) / sqrt(max(.6, c.w))
    if (!bye) { this.drop(c); c.back = 'come' }
    c.air = { vx: dx / l * k, vz: dz / l * k, vy: 3.4 + k * .28, hit: new Set([c.uid]) }; c.kx = c.kz = 0
    this.ev('launch', { c, x: c.x, z: c.z, v: k })
  }
  stun(c, t) { if (!this.live(c)) return; t *= 1 + this.p.stun; if (c.boss) t *= .6; if (t > c.stun) c.stun = t; if (c.st === 'charge') { c.st = 'rest'; c.t = 0 } this.ev('stun', { c }) }
  around(x, z, r, f) { for (const c of [...this.critters]) if (this.live(c) && hypot(c.x - x, c.z - z) < r + c.r * .6) f(c, hypot(c.x - x, c.z - z)) }
  splash(x, z, r, dmg, o) { this.around(x, z, r, (c, d) => { if (!(c.y > .9 && o.ground)) this.hit(c, dmg * (1 - .4 * clamp(d / r, 0, 1)), { x, z, ...o }); if (o.wet) this.soak(c, o.wet); if (o.stun) this.stun(c, o.stun); if (o.burn) this.ignite(c, o.burn, 2.5) }) }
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
  soak(c, t) { c.wet = max(c.wet, t * (1 + this.p.wet)); c.burn = 0; c.burnT = 0 }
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
  boom(x, z, r, dmg, o = {}) { this.ev('boom', { x, z, r, kind: o.kind }); this.splash(x, z, r, dmg, { src: o.src || 'boom', el: 'fire', knock: 2.4, big: 1, stun: o.stun, burn: 4 }); for (const q of [...this.clouds]) if (hypot(q.x - x, q.z - z) < r + q.r * .6) this.pop(q) }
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
    h.safe -= dt; h.cd -= dt; h.dashCd -= dt; h.comboT -= dt
    let sp = HERO.speed * (1 + p.speed), stink = false
    if (!p.nose) for (const q of this.clouds) if (hypot(q.x - h.x, q.z - h.z) < q.r) stink = true
    if (stink) sp *= .6; if (this.twist === 'powder') sp *= .92; if (this.mad) sp *= 1.1
    if (h.leap) { const l = h.leap; l.t += dt; const k = min(1, l.t / l.T); h.x = l.x + l.dx * k; h.z = l.z + l.dz * k; h.y = 9 * k * (1 - k); h.vx = l.dx * 1.4; h.vz = l.dz * 1.4
      if (k >= 1) { h.leap = null; h.y = 0; this.push(h, HERO.r); this.ev('slam', { x: h.x, z: h.z, r: 2.4 }); this.around(h.x, h.z, 2.4, c => { this.drop(c); this.hit(c, l.dmg * (1 + p.pan), { x: h.x, z: h.z, launch: 8, knock: 3, src: 'pad', big: 1 }); this.stun(c, .5) }) } return }
    if (h.down > 0) { h.down -= dt; h.x += h.vx * dt; h.z += h.vz * dt; h.vx *= 1 - 6 * dt; h.vz *= 1 - 6 * dt }
    else if (h.dash > 0) {
      h.dash -= dt; const v = HERO.dash * (1 + p.dashFar) / HERO.dashT; h.x += h.dx * v * dt; h.z += h.dz * v * dt; h.vx = h.dx * sp; h.vz = h.dz * sp
      this.around(h.x, h.z, 1.05, c => { if (h.struck.has(c.uid)) return; h.struck.add(c.uid); this.drop(c); this.hit(c, HERO.dashDmg * (1 + p.dashHit) * (1 + p.pan), { x: h.x - h.dx * .5, z: h.z - h.dz * .5, launch: 6.5, src: 'dash', knock: 2, big: 1 }); if (c.w > 1.5) this.stun(c, .35); else c.stun = max(c.stun, .3) })
      for (const g of this.gear) if (g.id === 'pad' && this.works(g) && hypot(g.x - h.x, g.z - h.z) < GEAR.pad.range[g.lv - 1] + .1) {
        const d = 5.2; let x = h.x + h.dx * d, z = h.z + h.dz * d; const e = hypot(x, z - 1), m = EDGE - 2; if (e > m) { x *= m / e; z = 1 + (z - 1) * m / e } const to = { x, z }; this.push(to, HERO.r + .1)
        h.dash = 0; h.leap = { x: h.x, z: h.z, dx: to.x - h.x, dz: to.z - h.z, t: 0, T: .55, dmg: GEAR.pad.leap[g.lv - 1] * (1 + .055 * (this.n - 1)) }; g.fired = .3; this.ev('leap', { x: h.x, z: h.z }); break
      }
    } else {
      const m = hypot(i.x || 0, i.z || 0), k = m > 1 ? 1 / m : 1, tx = (i.x || 0) * k * sp, tz = (i.z || 0) * k * sp, a = 1 - Math.exp(-dt * 16)
      h.vx += (tx - h.vx) * a; h.vz += (tz - h.vz) * a; h.x += h.vx * dt; h.z += h.vz * dt
      if (m > .1 && !(h.swing > 0)) h.a += turn(h.a, atan2(h.vz, h.vx)) * (1 - Math.exp(-dt * 14))
      if (i.dash && h.dashCd <= 0) {
        const l = m > .1 ? hypot(i.x, i.z) : 1; h.dx = m > .1 ? i.x / l : cos(h.a); h.dz = m > .1 ? i.z / l : sin(h.a)
        h.dash = HERO.dashT; h.dashCd = HERO.dashCd * (1 - p.dashCd); h.struck = new Set(); h.a = atan2(h.dz, h.dx); this.ev('dash', { x: h.x, z: h.z, a: h.a })
        if (p.beans) { this.ev('beans', { x: h.x, z: h.z }); this.splash(h.x, h.z, 3, 7, { knock: 5.5, src: 'beans', el: 'stink' }) }
      }
    }
    const e = hypot(h.x, h.z - 1); if (e > EDGE - 1.5) { h.x *= (EDGE - 1.5) / e; h.z = 1 + (h.z - 1) * (EDGE - 1.5) / e }
    this.push(h, HERO.r)
    // the pan swings itself at whoever is in reach
    const reach = HERO.reach * (1 + p.reach)
    if (h.swing > 0) {
      h.swing -= dt
      if (!h.landed && h.swing < .13) {
        h.landed = true; const full = h.spin, heavy = h.combo === 3, dmg = HERO.dmg * (1 + p.pan) * (heavy ? HERO.heavy : 1) * (full ? 2 : 1) * (1 + this.mad) * (1 + .055 * (this.n - 1)); let any = 0
        this.around(h.x, h.z, reach * (full ? 1.25 : 1), c => {
          if (c.y > 2.2 || (!full && abs(turn(h.a, atan2(c.z - h.z, c.x - h.x))) > HERO.arc / 2 + .35)) return
          any++; this.drop(c); const stunned = c.stun > 0
          this.hit(c, dmg * (stunned ? 1.35 : 1), { x: h.x, z: h.z, knock: heavy ? HERO.knock * 1.6 : HERO.knock, launch: stunned ? 12 : heavy ? 7.5 : 0, big: heavy || stunned || full, src: 'pan' })
          if (p.panBurn) this.ignite(c, p.panBurn, 3); if (p.panSticky) this.stick(c, p.panSticky, .4)
        })
        if (heavy && p.chalk) { this.chalk.push({ x: h.x + cos(h.a) * 1.3, z: h.z + sin(h.a) * 1.3, r: 1.7, t: 3.2 }); this.ev('chalk', { x: h.x + cos(h.a) * 1.3, z: h.z + sin(h.a) * 1.3 }) }
        this.ev('swing', { any, heavy, full, x: h.x, z: h.z, a: h.a }); if (p.panBurn) this.flame(h.x + cos(h.a), h.z + sin(h.a), .8)
      }
    } else if (h.cd <= 0 && h.down <= 0 && h.dash <= 0) {
      let best = null, bd = 1e9
      this.around(h.x, h.z, reach * .94, (c, d) => { if (c.id === 'porcupine' && !(c.stun > 0)) return; if (c.y > 2.2 || c.air) return; const v = d - (c.carry.length ? 2 : 0); if (v < bd) { bd = v; best = c } })
      if (best) { h.combo = h.comboT > 0 ? h.combo % 3 + 1 : 1; h.comboT = 1.5; h.spin = p.spin && ++h.spins % 4 === 0; h.a = atan2(best.z - h.z, best.x - h.x); h.swing = .2; h.landed = false; h.cd = HERO.cd * (h.combo === 3 ? 1.25 : 1); this.ev('windup', { combo: h.combo }) }
    }
    if (h.down <= 0) this.around(h.x, h.z, .55, c => { if (c.id === 'porcupine' && !(c.stun > 0) && !c.air) this.knock(.7, c.x, c.z, 'quills') })
  }
  horn() {
    const p = this.p, cost = VAN.hornCost * (1 - p.hornCheap); if (this.hornCd > 0 || this.power < cost || this.dark) { this.ev('nope'); return false }
    this.power -= cost; this.hornCd = VAN.hornCd; const r = VAN.hornR * (1 + p.hornR); this.ev('horn', { r })
    this.around(COOLER.x * .5, COOLER.z * .5, r, c => {
      if (c.id === 'goose' || c.id === 'honk') { c.cross = 1; return }
      if (c.st === 'nap') { c.woke = 1e9; return }
      this.drop(c); const l = hypot(c.x, c.z - 1.5) || 1, k = VAN.hornPush * (1 + p.hornPush) / max(1, sqrt(c.w)); c.kx += c.x / l * k * 1.6; c.kz += (c.z - 1.5) / l * k * 1.6; if (c.st === 'open') c.st = 'come'
      if (p.hornDmg) this.hit(c, p.hornDmg, { src: 'horn' }); this.stun(c, .35 + p.hornStun)
    }); return true
  }
  beams() { if (this.beamCd > 0 || this.power < VAN.beamCost || this.dark) { this.ev('nope'); return false } this.power -= VAN.beamCost; this.beamCd = VAN.beamCd + VAN.beamT; this.beam = VAN.beamT; this.lit = new Set(); this.ev('beams'); return true }
  inBeam(c) { const nx = cos(this.vanYaw), nz = sin(this.vanYaw), x = c.x - nx * 1.6, z = c.z - nz * 1.6, d = hypot(x, z); return d < VAN.beamLen && abs(turn(this.vanYaw, atan2(z, x))) < VAN.beamHalf * (1 + this.p.beamWide) + c.r / max(1, d) }
  cost(g) { return g.lv >= TOP ? Infinity : Math.round(COST[g.lv - 1] * (1 - this.p.cheap)) }
  upgrade(g) { const c = this.cost(g); if (this.caps < c) return false; this.caps -= c; g.lv++; const D = GEAR[g.id]; if (D.hold) g.hold += D.hold[g.lv - 1] - D.hold[g.lv - 2] + 1; if (D.store) { const m = D.store[g.lv - 1] - D.store[g.lv - 2]; this.full += m; this.power += m } this.ev('upgrade', { g }); return true }

  // ---- gear -----------------------------------------------------------------------------------------------------------
  works(g) { return g.on && !g.off && g.down <= 0 && !(GEAR[g.id].e && this.dark) && !g.stink }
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
      if (g.off && near) { g.off = 0; this.ev('plug', { g }) }
      if (g.id === 'dog') { this.stepDog(g, D, L, dt); continue }
      if (!this.works(g)) continue
      let rate = 1 + p.rate + this.mad; for (const q of this.gear) if (q.id === 'power' && q !== g && this.works(q) && hypot(q.x - g.x, q.z - g.z) < GEAR.power.range[q.lv - 1] + .3) rate += GEAR.power.boost[q.lv - 1]
      g.rate = rate; g.cd -= dt * rate; if (g.cd > 0) continue
      const use = () => { if (D.use) { this.power -= D.use * (1 + .25 * L); if (this.power <= 0) { this.power = 0; this.dark = true; this.ev('dark') } } g.cd = D.cd[L]; g.fired = .3 }
      if (g.id === 'lights') {
        const c = this.pick(g, R, 0, 1); if (!c) { g.cd = .1; continue } use()
        const hop = new Set(), pts = [[g.x, 1.7, g.z]]; let q = c, left = D.chain[L] + p.chain, dmg = D.dmg[L]
        while (q && left-- > 0) { const wet = q.wet > 0; hop.add(q.uid); pts.push([q.x, q.y + q.r, q.z]); this.hit(q, dmg * (wet ? 2 : 1), { x: g.x, z: g.z, src: 'lights', el: 'zap', big: wet }); if (wet && this.live(q)) this.stun(q, .25); dmg *= .85
          let b = null, bd = wet ? 4.6 : 2.7; for (const c2 of this.critters) if (this.live(c2) && !hop.has(c2.uid)) { const d = hypot(c2.x - q.x, c2.z - q.z) * (c2.wet > 0 ? .7 : 1); if (d < bd) { bd = d; b = c2 } } if (wet && b) left += .5; q = b }
        this.ev('zap', { pts, wet: c.wet > 0 })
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
  // a slackline runs across the way to the cooler
  ends(g) { const a = atan2(g.z - COOLER.z, g.x - COOLER.x) + PI / 2, l = GEAR.line.range[g.lv - 1], c = cos(a) * l, s = sin(a) * l; return [g.x - c, g.z - s, g.x + c, g.z + s] }
  // off the crash pad and into somebody else, or at least away from the food
  bounce(g, c, v, dmg) {
    let to = null, bd = 8; for (const q of this.critters) if (q !== c && this.live(q) && !q.air) { const d = hypot(q.x - c.x, q.z - c.z); if (d > .8 && d < bd && hypot(q.x - COOLER.x, q.z - COOLER.z) > hypot(c.x - COOLER.x, c.z - COOLER.z) - 1.5) { bd = d; to = q } }
    const ax = to ? to.x - c.x : c.x - COOLER.x, az = to ? to.z - c.z : c.z - COOLER.z, l = hypot(ax, az) || 1; this.hit(c, dmg, { x: c.x - ax / l, z: c.z - az / l, launch: v, src: 'pad', big: 1 })
  }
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
          else { this.boom(s.tx, s.tz, s.r, s.dmg, { src: 'candles', stun: GEAR.candles.stun, kind: 'rocket' }) } }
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
  stepAir(c, dt) {
    const a = c.air; c.x += a.vx * dt; c.z += a.vz * dt; c.y += a.vy * dt; a.vy -= 13 * dt; c.spin = (c.spin || 0) + dt * 13
    if (c.st !== 'flee' || c.y < 2.2) for (const q of this.critters) if (this.live(q) && !a.hit.has(q.uid) && !q.air && hypot(q.x - c.x, q.z - c.z) < c.r + q.r + .35 && abs(q.y - c.y) < 1.6) {
      a.hit.add(q.uid); this.stats.bowled++; this.drop(q); this.hit(q, (16 + 3 * this.n) * (1 + this.p.heft), { x: c.x - a.vx, z: c.z - a.vz, src: 'bowl', launch: q.w < 1.1 ? 5.5 : 0, knock: 2.6, big: 1 }); this.ev('bowl', { x: q.x, z: q.z })
    }
    if (c.y <= (c.C.fly || 0) && a.vy < 0) {
      c.y = c.C.fly || 0; c.air = null; c.spin = 0; this.ev('land', { x: c.x, z: c.z })
      if (this.p.pop) { this.ev('popcorn', { x: c.x, z: c.z }); this.splash(c.x, c.z, 1.9, this.p.pop + 2 * this.n, { src: 'pop', el: 'fire', knock: 1 }) }
      for (const g of this.gear) if (g.id === 'pad' && this.live(c) && this.works(g) && (c.hops || 0) < 3 && hypot(g.x - c.x, g.z - c.z) < GEAR.pad.range[g.lv - 1] + .55) { c.hops = (c.hops || 0) + 1; g.fired = .3; this.ev('boing', { g, x: c.x, z: c.z }); return this.bounce(g, c, GEAR.pad.fling[g.lv - 1], GEAR.pad.dmg[g.lv - 1] * 1.6) }
      if (this.live(c)) { c.hops = 0; c.stun = max(c.stun, .5); this.hit(c, 6, { src: 'fall' }) }
    }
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
    if (!c.boss && c.st === 'come') for (const q of this.chalk) if (hypot(q.x - c.x, q.z - c.z) < q.r) { c.lost = .5; c.lostA ??= this.rnd() * TAU } if (c.lost > 0) { c.lost -= dt; c.lostA += (this.rnd() - .5) * 9 * dt; this.move(c, cos(c.lostA), sin(c.lostA), c.speed * .55, dt); if (!c.C.fly) this.push(c, c.r * .8); return }
    if (c.boss) this[c.id](c, dt)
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
    let to = null, bd = 1e9; for (const g of this.gear) if (GEAR[g.id].e && g.on && g.down <= 0 && !g.off && !this.dark) { const d = hypot(g.x - c.x, g.z - c.z); if (d < bd) { bd = d; to = g } }
    if (this.beam > 0) to = { x: cos(this.vanYaw) * 6, z: sin(this.vanYaw) * 6 }
    to = to || { x: COOLER.x * .5 - 1.3, z: 1.4 }; const w = c.uid * 1.7 + this.t * 2.4, x = to.x + cos(w) * .8, z = to.z + sin(w * 1.3) * .8, d = this.seek(c, x, z, dt)
    c.y = 1.5 + sin(w * 1.6) * .35; c.sip = d < 1.3 && this.beam <= 0; if (c.sip) { this.power = max(0, this.power - .62 * dt); if (this.power <= 0 && !this.dark) { this.dark = true; this.ev('dark') }
      if (this.dark) { c.fed = (c.fed || 0) + dt; if (c.fed > 7) c.st = 'flee' } }
  }
  marmot(c, dt) {
    let to = null, bd = 1e9; for (const g of this.gear) if (GEAR[g.id].e || g.id === 'power') if (!g.off && g.down <= 0) { const d = hypot(g.x - c.x, g.z - c.z); if (d < bd) { bd = d; to = g } }
    if (!to || c.n >= 2) return this.thief(c, dt)
    if (this.seek(c, to.x, to.z, dt) < .85) { c.chew = (c.chew || 0) + dt; c.vx = c.vz = 0; if (c.chew > .9) { c.chew = 0; c.n++; to.off = 1; this.ev('unplug', { g: to, x: to.x, z: to.z }) } } else c.chew = 0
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
    if (!busy && nx && nx.t > this.clock + 1.2 && !this.drops.length) this.clock += dt * 5; else if (!(this.critters.length > 48)) this.clock += dt
    while (this.next < this.plan.length && this.plan[this.next].t <= this.clock) { const s = this.plan[this.next++]; if (s.wave !== undefined) { this.wave = s.wave; this.ev('wave', { n: s.wave }) } else this.spawn(s.boss || s.id, s.trail) }
    if (input.horn) this.horn(); if (input.beams) this.beams(); if (input.rustle) this.rustle()
    this.hornCd -= dt; this.beamCd -= dt; if (this.beam > 0) { this.beam -= dt; for (const c of this.critters) if (this.live(c) && !this.lit.has(c.uid) && !c.C.fly && this.inBeam(c)) { this.lit.add(c.uid); this.stun(c, (c.id === 'elk' || c.id === 'moose' ? 3.6 : VAN.beamStun) * (1 + this.p.beamStun)); this.drop(c) } }
    if (this.next >= this.plan.length && this.critters.some(c => c.boss && this.live(c))) { this.more = (this.more ?? 16) - dt; if (this.more <= 0) { this.more = 17; for (let i = 0; i < 1 + (this.n > 4); i++) this.spawn('raccoon', floor(this.rnd() * 9)) } }
    if (this.p.regen) this.power = min(this.full, this.power + this.p.regen * dt); if (this.dark) { this.power = min(this.full, this.power + .9 * dt); if (this.power > 14) { this.dark = false; this.ev('bright') } }
    this.stepHero(dt, input); this.stepSpot(dt); for (let i = this.chalk.length; i--;) if ((this.chalk[i].t -= dt) <= 0) this.chalk.splice(i, 1); this.stepGear(dt); this.stepShots(dt)
    for (const c of [...this.critters]) this.stepCritter(c, dt)
    const L = this.critters
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.air || b.air || !!a.C.fly !== !!b.C.fly) continue; const dx = b.x - a.x, dz = b.z - a.z, m = (a.r + b.r) * .85, d2 = dx * dx + dz * dz; if (d2 < m * m && d2 > 1e-6) { const d = sqrt(d2), k = (m - d) * .5 * min(1, dt * 12), wa = b.w / (a.w + b.w); a.x -= dx / d * k * 2 * wa; a.z -= dz / d * k * 2 * wa; b.x += dx / d * k * 2 * (1 - wa); b.z += dz / d * k * 2 * (1 - wa) } }
    this.critters = L.filter(c => c.st !== 'gone')
    this.stepBlasts(dt)
    for (let i = this.clouds.length; i--;) { const q = this.clouds[i]; q.t -= dt; if (q.t <= 0) this.clouds.splice(i, 1) }
    const h = this.hero, fly = (d, g) => { if (d.y > 0 || d.vy > 0) { d.x += d.vx * dt; d.z += d.vz * dt; d.y += d.vy * dt; d.vy -= 14 * dt; if (d.y <= 0) { d.y = 0; d.vy = d.vy < -3 ? -d.vy * .35 : 0; d.vx *= .5; d.vz *= .5 } } d.t += dt }
    for (let i = this.drops.length; i--;) { const d = this.drops[i]; fly(d); { const e = hypot(d.x, d.z - 1), m = EDGE - 2; if (e > m) { d.x *= m / e; d.z = 1 + (d.z - 1) * m / e } } if (d.t > .25 && h.down <= 0 && hypot(d.x - h.x, d.z - h.z) < HERO.pick) { this.drops.splice(i, 1); this.ev('pickup', { k: d.k, x: d.x, z: d.z }); this.back(d.k) } }
    for (let i = this.coins.length; i--;) { const d = this.coins[i]; fly(d); const dx = h.x - d.x, dz = h.z - d.z, l = hypot(dx, dz); if (d.t > .35 && l < HERO.magnet + this.p.magnet) { d.x += dx / l * dt * (14 - l * 2); d.z += dz / l * dt * (14 - l * 2); if (l < .5) { this.coins.splice(i, 1); this.caps++; this.ev('cap', { x: d.x, z: d.z }) } } }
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
