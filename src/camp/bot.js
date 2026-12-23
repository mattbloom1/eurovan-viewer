// Plays by itself. Used to check the balance over thousands of nights, and to stage pictures.
// skill 0..1: how late it reacts, how far it looks, whether it uses the horn, the beams and the dash well.
import { COOLER } from './sim.js'
import { GEAR } from './data.js'
const { hypot, cos, sin, PI, abs } = Math
export class Bot {
  constructor(N, skill = .6, bags = 0) { this.N = N; this.bags = bags; this.k = skill; this.t = 0; this.out = { x: 0, z: 0 }; this.r = N.rnd }
  input(dt) {
    this.out.dash = this.out.horn = this.out.beams = this.out.rustle = false; this.t -= dt; if (this.t > 0) return this.out
    const N = this.N, h = N.hero, k = this.k; this.t = .34 - .26 * k
    if (k < .1) return this.out   // stands still
    if (this.lag > 0) { this.lag--; return this.out } if (this.r() < .3 * (1 - k)) { this.lag = Math.ceil(3 * (1 - k)); if (this.r() < .5) this.out.x = this.out.z = 0; return this.out }   // looks at the wrong thing for a moment
    const live = N.critters.filter(c => N.live(c) && !c.air), out = this.out; let tx = COOLER.x + 1.2, tz = COOLER.z + 1.8, best = 1.2, foe = null
    const see = 7 + 12 * k, far = (o) => hypot(o.x - h.x, o.z - h.z)
    for (const c of live) {
      const d = far(c), home = hypot(c.x - COOLER.x, c.z - COOLER.z); if (d > see) continue
      if (c.id === 'porcupine' && !(c.stun > 0)) continue; if (c.id === 'moth' && d > 5) continue
      let v = c.carry.length ? 30 - d - (hypot(c.x, c.z - 1) > 14 ? 8 : 0) : c.st === 'open' ? 24 - d : 13 - d * .7 - home * .55; if (c.id === 'elk' && c.st !== 'rest' && !(c.stun > 0)) v = -1; if (c.boss) v = c.st === 'aim' || c.st === 'charge' || c.st === 'hunt' ? -1 : 14 - d * .4
      if (v > best) { best = v; tx = c.x + (c.vx || 0) * .25; tz = c.z + (c.vz || 0) * .25; foe = c }
    }
    for (const d of N.drops) { const v = 27 - far(d); if (v > best) { best = v; tx = d.x; tz = d.z; foe = null } }
    if (best < 7) { for (const g of N.gear) if (g.off || g.down > 0) { const v = 9 - far(g) * .4; if (v > best) { best = v; tx = g.x; tz = g.z; foe = null } }
      for (const d of N.coins) { const v = 6 - far(d) * .5; if (v > best) { best = v; tx = d.x; tz = d.z; foe = null } } }
    let dx = tx - h.x, dz = tz - h.z; const l = hypot(dx, dz) || 1; dx /= l; dz /= l; if (l < (foe ? 1 : .25)) dx = dz = 0
    if (foe && foe.boss && l < 1.7) { dx = dz = 0 }
    // get off the line of a charge or a flock
    for (const c of live) if ((c.st === 'aim' || c.st === 'charge') && c.dx !== undefined && this.r() < k + .2) { const u = h.x - c.x, w = h.z - c.z, al = u * c.dx + w * c.dz, si = -u * c.dz + w * c.dx; if (al > -1 && al < 18 && abs(si) < c.r + 1.3) { const s = si < 0 ? -1 : 1; dx = -c.dz * s; dz = c.dx * s; if (c.st === 'charge' && k > .5) out.dash = true } }
    for (const b of N.blasts) if (b.k === 'flock' && this.r() < k + .2) { const u = h.x - b.x, w = h.z - b.z, si = -u * b.dz + w * b.dx; if (abs(si) < b.w + .8) { const s = si < 0 ? -1 : 1; dx = -b.dz * s; dz = b.dx * s } }
    for (const c of live) if (c.id === 'porcupine' && !(c.stun > 0) && far(c) < 1.5) { dx += (h.x - c.x) * .8; dz += (h.z - c.z) * .8 }
    if (N.spot && N.spot.t > 0 && this.r() < k + .2) { const u = h.x - N.spot.x, w = h.z - N.spot.z, d = hypot(u, w); if (d < N.spot.r + 1.6) { dx = u / d; dz = w / d } }
    // round the van rather than into it
    if (N.vanDist(h.x + dx * .7, h.z + dz * .7) < .35 && l > 1.5) { const s = (h.x * cos(N.vanYaw) + h.z * sin(N.vanYaw)) < 0 ? -1 : 1; dx = cos(N.vanYaw) * s; dz = sin(N.vanYaw) * s }
    out.x = dx; out.z = dz
    if (this.bags && N.early > 3 && live.length <= (this.bags > 1 ? 99 : 6)) out.rustle = true   // 1: when camp is nearly quiet, 2: every time
    const thieves = live.filter(c => c.carry.length), near = live.filter(c => hypot(c.x, c.z - 1.5) < 6 && c.id !== 'moth')
    if (foe && l > 2.2 && l < 5.2 && h.dashCd <= 0 && this.r() < k * .9) { out.dash = true; out.x = (tx - h.x) / l; out.z = (tz - h.z) / l }
    if (k > .3 && N.hornCd <= 0 && N.power > 25 && !N.dark && (thieves.filter(c => hypot(c.x, c.z - 1.5) < 7).length >= 2 || near.length >= 5 || live.some(c => c.st === 'nap')) && this.r() < k) out.horn = true
    if (k > .3 && N.beamCd <= 0 && N.power > 30 && !N.dark && this.r() < k) { const v = live.reduce((a, c) => a + (N.inBeam(c) ? (c.st === 'charge' || c.st === 'aim' ? 5 : c.boss ? 2 : 1) : 0), 0); if (v >= 3) out.beams = true }
    for (const g of [...N.gear].sort((a, b) => a.lv - b.lv)) if (N.caps >= N.cost(g) && this.r() < .3 + k) { N.upgrade(g); break }
    return out
  }
}
export function pickCard(run, r) { const v = c => (c.gone || (c.price && c.price > run.caps) ? -1 : 1 + r() + (c.kind === 'gear' ? .5 : 0)); let b = 0; run.cards.forEach((c, i) => { if (v(c) > v(run.cards[b])) b = i }); return b }
