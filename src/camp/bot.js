// Plays by itself. Used to check the balance over thousands of nights, and to stage pictures.
// skill 0..1: how late it reacts, how far it looks, whether it winds up, aims at a crowd and uses the horn and the dash well.
import { COOLER } from './sim.js'
import { HERO } from './data.js'
const { hypot, cos, sin, PI, abs, atan2, min } = Math
export class Bot {
  constructor(N, skill = .6) { this.N = N; this.k = skill; this.t = 0; this.out = { x: 0, z: 0, ax: 0, az: 0, hold: false }; this.r = N.rnd }
  input(dt) {
    this.out.dash = this.out.horn = this.out.tap = false; const N = this.N, h = N.hero, k = this.k; if (k < .1) return this.out   // stands still
    this.pan(); this.t -= dt; if (this.t > 0) return this.out; this.t = .34 - .26 * k
    if (this.lag > 0) { this.lag--; return this.out } if (this.r() < .3 * (1 - k)) { this.lag = Math.ceil(3 * (1 - k)); if (this.r() < .5) this.out.x = this.out.z = 0; return this.out }   // looks at the wrong thing for a moment
    const live = N.critters.filter(c => N.live(c) && !c.air), out = this.out; let tx = COOLER.x + 1.2, tz = COOLER.z + 1.8, best = 1.2, foe = null
    const see = 7 + 12 * k, far = (o) => hypot(o.x - h.x, o.z - h.z)
    for (const c of live) {
      const d = far(c), home = hypot(c.x - COOLER.x, c.z - COOLER.z); if (d > see) continue
      if (c.id === 'moth' && d > 5) continue
      let v = c.carry.length ? 30 - d - (hypot(c.x, c.z - 1) > 14 ? 8 : 0) : c.st === 'open' ? 24 - d : 13 - d * .7 - home * .55; if (c.id === 'elk' && c.st !== 'rest' && !(c.stun > 0)) v = -1; if (c.boss) v = c.st === 'aim' || c.st === 'charge' || c.st === 'hunt' ? -1 : 14 - d * .4
      if (v > best) { best = v; tx = c.x + (c.vx || 0) * .25; tz = c.z + (c.vz || 0) * .25; foe = c }
    }
    for (const d of N.drops) { const v = 27 - far(d); if (v > best) { best = v; tx = d.x; tz = d.z; foe = null } }
    if (best < 7) { for (const g of N.gear) if (g.down > 0) { const v = 9 - far(g) * .4; if (v > best) { best = v; tx = g.x; tz = g.z; foe = null } }
      for (const d of N.coins) { const v = 6 - far(d) * .5; if (v > best) { best = v; tx = d.x; tz = d.z; foe = null } } }
    let dx = tx - h.x, dz = tz - h.z; const l = hypot(dx, dz) || 1; dx /= l; dz /= l; if (l < (foe ? 1.3 : .25)) dx = dz = 0
    if (foe && foe.boss && l < 1.7) { dx = dz = 0 }
    // get off the line of a charge or a flock
    for (const c of live) if ((c.st === 'aim' || c.st === 'charge') && c.dx !== undefined && this.r() < k + .2) { const u = h.x - c.x, w = h.z - c.z, al = u * c.dx + w * c.dz, si = -u * c.dz + w * c.dx; if (al > -1 && al < 18 && abs(si) < c.r + 1.3) { const s = si < 0 ? -1 : 1; dx = -c.dz * s; dz = c.dx * s; if (c.st === 'charge' && k > .5) out.dash = true } }
    for (const b of N.blasts) if (b.k === 'flock' && this.r() < k + .2) { const u = h.x - b.x, w = h.z - b.z, si = -u * b.dz + w * b.dx; if (abs(si) < b.w + .8) { const s = si < 0 ? -1 : 1; dx = -b.dz * s; dz = b.dx * s } }
    for (const c of live) if (c.id === 'porcupine' && !(c.stun > 0) && far(c) < 1.5) { dx += (h.x - c.x) * .8; dz += (h.z - c.z) * .8 }
    if (N.spot && N.spot.t > 0 && this.r() < k + .2) { const u = h.x - N.spot.x, w = h.z - N.spot.z, d = hypot(u, w); if (d < N.spot.r + 1.6) { dx = u / d; dz = w / d } }
    // round the van rather than into it
    if (N.vanDist(h.x + dx * .7, h.z + dz * .7) < .35 && l > 1.5) { const s = (h.x * cos(N.vanYaw) + h.z * sin(N.vanYaw)) < 0 ? -1 : 1; dx = cos(N.vanYaw) * s; dz = sin(N.vanYaw) * s }
    out.x = dx; out.z = dz
    const thieves = live.filter(c => c.carry.length), near = live.filter(c => hypot(c.x, c.z - 1.5) < 6 && c.id !== 'moth')
    if (foe && l > 2.2 && l < 5.2 && h.dashCd <= 0 && this.r() < k * .9) { out.dash = true; out.x = (tx - h.x) / l; out.z = (tz - h.z) / l }
    if (k > .3 && N.hornCd <= 0 && N.power > 25 && !N.dark && (thieves.filter(c => hypot(c.x, c.z - 1.5) < 7).length >= 2 || near.length >= 5 || live.some(c => c.st === 'nap')) && this.r() < k) out.horn = true
    for (const g of [...N.gear].sort((a, b) => a.lv - b.lv)) if (N.caps >= N.cost(g) && this.r() < .3 + k) { N.upgrade(g); break }
    return out
  }
  // wind up as somebody comes into reach, point at whatever makes the most of it, let go
  pan() {
    const N = this.N, h = N.hero, o = this.out, k = this.k, T = N.full1; if (h.down > 0) { o.hold = false; return }
    if (!o.hold) { if (h.cd > .1) return; const near = N.critters.some(c => N.live(c) && c.y < 2.2 && hypot(c.x - h.x, c.z - h.z) < 3.4 + (c.st === 'charge' ? 2 : 0)); if (near) { o.hold = true; this.go = this.r() < .25 + k * .7 ? T + (this.r() - .35) * (.5 - .42 * k) : .05; this.late = 0 } return }
    if (h.wind < this.go && !(k > .5 && h.wind > .25 && N.critters.some(c => N.live(c) && c.carry.length && hypot(c.x - h.x, c.z - h.z) < HERO.reach + .3))) return
    const at = N.guess(); if (at === null) { o.hold = false; return } if (!N.ahead(at).length && (this.late += 1) < 25) return
    // look around the first one for a way to send it into others
    let a = at, best = -1; const c = N.ahead(at)[0]; if (c && k > .2) for (let i = -4; i <= 4; i++) { const t = at + i * .22, got = N.ahead(t); if (!got.length) continue; let n = got.length * 1.5; for (const q of N.critters) if (N.live(q) && !got.includes(q)) { const x = q.x - c.x, z = q.z - c.z, d = hypot(x, z); if (d < 10 && x * cos(t) + z * sin(t) > .96 * d) n += 1 } for (const g of N.gear) { const x = g.x - c.x, z = g.z - c.z, d = hypot(x, z); if (d < 7 && x * cos(t) + z * sin(t) > .97 * d) n += .8 } n -= abs(i) * .12; if (n > best) { best = n; a = t } }
    a += (this.r() - .5) * .5 * (1 - k); o.ax = cos(a); o.az = sin(a); o.hold = false
  }
}
export function pickCard(run, r) { const v = c => (c.gone || (c.price && c.price > run.caps) ? -1 : 1 + r() + (c.kind === 'gear' ? .5 : 0)); let b = 0; run.cards.forEach((c, i) => { if (v(c) > v(run.cards[b])) b = i }); return b }
