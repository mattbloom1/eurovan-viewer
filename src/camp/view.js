// Draws a night: critters, you, the gear, and everything that flies, glows or bursts. Reads the night, never changes it.
import * as THREE from 'three'
import { U, atmos } from '../world/sky.js'
import { Troupe, Sparks, Marks, Bolts, K, DOT, BALL, STREAK, STAR, PUFF, HEART, RING, NOTE, FEATHER } from './gfx.js'
import { thing } from './gear.js'
import { dress } from './sets.js'
import { GEAR, VAN, HERO } from './data.js'
import { COOLER, EDGE } from './sim.js'
const { sin, cos, PI, min, max, hypot, abs, floor, atan2, exp, random } = Math, TAU = PI * 2
const c01 = x => x < 0 ? 0 : x > 1 ? 1 : x, lerp = (a, b, t) => a + (b - a) * t, damp = (a, b, k, dt) => a + (b - a) * (1 - exp(-k * dt))
const rnd = (a = 1, b) => b === undefined ? (random() * 2 - 1) * a : a + random() * (b - a)

// how big each critter is drawn, how long its step is, how many can be on screen
const LOOK = {
  raccoon: { s: 1.18, step: 4.6, cap: 36 }, chipmunk: { s: 1.15, step: 8, cap: 60 }, moth: { s: 1.25, step: 0, cap: 44, fly: 1 }, porcupine: { s: 1.1, step: 5, cap: 16 }, skunk: { s: 1.1, step: 5, cap: 16 }, marmot: { s: 1.2, step: 5.4, cap: 16 }, goose: { s: 1.05, step: 5, cap: 20, bird: 1 },
  elk: { s: 1, step: 2.1, cap: 6 }, bear: { s: 1.42, step: 2.4, cap: 5 }, lid: { s: 1.95, step: 2.7, cap: 1 }, honk: { s: 1.65, step: 3.2, cap: 1, bird: 1 }, moose: { s: 1.12, step: 1.9, cap: 1 }, naps: { s: 1.9, step: 1.7, cap: 1 },
}
const PLAIN = ['chips', 'can', 'sandwich', 'dogs'], GEARS = Object.keys(GEAR).filter(k => k !== 'dog')
const FIRE = [2.6, .95, .28], WARM = [1.5, .8, .32], ZAP = [1.1, 1.7, 3], BLUE = [.35, .6, 1.2], GOLD = [2, 1.35, .35], RED = [1.7, .32, .12], GREEN = [.42, .62, .16], CREAM = [1, .92, .74], COFFEE = [.10, .052, .028], DUST = [.32, .27, .2], ICE = [.75, 1.25, 1.8], SNOW = [.78, .86, 1], CHALK = [.95, .94, .9], TAPE = [.95, .74, .12]
const SNACKC = { jerky: [1.7, .3, .1], hotsauce: [1.8, .25, .08], chili: [1.8, .4, .1], coldbrew: [.5, .7, 1.5], seltzer: [.3, 1.1, 1.6], pickles: [.6, 1.5, .3], rootbeer: [1.2, .6, .25], candy: [1.6, .4, 1.1], cake: [1.6, .7, 1], cookie: [1.6, 1.2, .5] }

// sculpts once, in a worker where there is one
export class Clay {
  constructor(q) { this.q = q; this.got = {}; this.wait = {}; try { this.w = new Worker(new URL('./clay.worker.js', import.meta.url), { type: 'module' }); this.w.onmessage = e => this.done(...e.data); this.w.onerror = () => { this.w = null; for (const id in this.wait) this.here(id) } } catch { this.w = null } }
  done(id, d) { this.got[id] = d; const w = this.wait[id]; delete this.wait[id]; w?.ok(d) }
  async here(id) { const { make } = await import('./critters.js'); await new Promise(r => setTimeout(r)); if (!this.got[id]) this.done(id, make(id, this.q)) }
  get(id) { if (this.got[id]) return Promise.resolve(this.got[id]); if (this.wait[id]) return this.wait[id].p; const o = this.wait[id] = {}; o.p = new Promise(ok => { o.ok = ok }); this.w ? this.w.postMessage([id, this.q]) : this.here(id); return o.p }
}

const M = new THREE.Matrix4(), A = new THREE.Matrix4(), B = new THREE.Matrix4(), R = new THREE.Matrix4(), e = new THREE.Euler(), V = new THREE.Vector3()
const move = (x, y, z) => B.makeTranslation(x, y, z), turn = (x, y, z, o = 'YXZ') => R.makeRotationFromEuler(e.set(x, y, z, o))

// the one at the ski lot
const board = () => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 512; c.height = 336; const draw = () => { g.fillStyle = '#e8e2d2'; g.fillRect(0, 0, 512, 336); g.strokeStyle = g.fillStyle = '#9c2b20'; g.lineWidth = 7; g.strokeRect(14, 14, 484, 308); g.textAlign = 'center'; g.font = "700 82px 'National Park', sans-serif"; g.fillText('NO', 256, 98); g.fillText('OVERNIGHT', 256, 178); g.fillText('PARKING', 256, 256); g.font = "600 27px 'National Park', sans-serif"; g.fillText('10 PM TO 6 AM', 256, 298) }
  draw(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; document.fonts.load("700 82px 'National Park'").then(() => { draw(); t.needsUpdate = true }); return new THREE.Mesh(new THREE.PlaneGeometry(1.24, .8), atmos(new THREE.MeshStandardMaterial({ map: t, roughness: .7 }), { key: 'campsign' })) }

export class Camp {
  constructor(E) {
    this.E = E; this.lite = E.tier.name === 'phone'; this.root = new THREE.Group(); this.root.visible = false; E.scene.add(this.root); this.clay = new Clay(this.lite ? 1.6 : 1.25)
    this.t = 0; this.troupes = {}; this.flash = { x: 0, y: 0, z: 0, r: 1, k: 0, c: ZAP }; this.lid = 0; this.heroGait = 0; this.stride = 0; this.pop = []
    this.marks = new Marks(this.root, 420); this.sparks = new Sparks(this.root, this.lite ? 420 : 900); this.bolts = new Bolts(this.root, 90)
  }
  // everything that every night needs, then the critters of this one
  async load(ids) {
    const T = (id, d, cap, o) => { this.troupes[id] ??= new Troupe(d, cap, this.root, o) }, S = !this.lite
    if (!this.kit) { this.kit = true; for (const id of GEARS) T(id, thing(id), 9, { ghosts: false }); T('cooler', thing('cooler'), 1, { ghosts: false }); for (const id of PLAIN) T(id, thing(id), 40, { shadow: S, ghosts: false }); T('special', thing('special'), 24, { shadow: false, ghosts: false }); T('cap', thing('cap'), 90, { shadow: false, ghosts: false }); T('pan', thing('pan'), 1, {}); T('garbagelid', thing('garbagelid'), 2, { ghosts: false }); T('rocket', thing('rocket'), 8, { shadow: false, ghosts: false }); T('puff', thing('puff'), 40, { shadow: false, ghosts: false }); T('blob', thing('blob'), 12, { shadow: false, ghosts: false }); T('logs', thing('logs'), 1, { ghosts: false }); for (const id of ['flame', 'flame2']) T(id, thing(id), 7, { shadow: false, ghosts: false }); T('web', thing('web'), 9, { ghosts: false }); T('ski', thing('ski'), 12, { ghosts: false }); T('tank', thing('tank'), 5, {}); T('bowlball', thing('bowlball'), 3, {}); T('beach', thing('beach'), 3, {}); T('rock', thing('rock'), 12, { shadow: false, ghosts: false }); T('sack', thing('sack'), 3, { shadow: S, ghosts: false }) }
    const want = ['hero.body', 'hero.head', 'hero.arm', 'hero.leg', 'dog', ...ids]; await Promise.all(want.map(async id => { if (this.troupes[id]) return; const d = await this.clay.get(id), L = LOOK[id]; T(id, d, L ? L.cap : id === 'dog' ? 8 : 2, {}) }))
  }
  // draw one of everything once while the screen is dark, so nothing has to be made ready the moment it first walks in
  warm() {
    const E = this.E, r = E.r, on = this.root.visible, T = Object.values(this.troupes).filter(q => !q.warm); if (!T.length) return; this.root.visible = true
    for (const q of T) { q.warm = true; for (const m of [q.mesh, q.ghost]) if (m) { m.visible = true; m.count = 1; m.setMatrixAt(0, M.makeScale(.001, .001, .001).setPosition(0, -50, 0)); m.instanceMatrix.needsUpdate = true } }
    for (const q of [this.marks, this.sparks, this.bolts]) q.mesh && (q.mesh.visible = true); r.setRenderTarget(E.post.hdr); r.render(E.scene, E.cam); r.setRenderTarget(null); for (const q of T) { q.mesh.count = 0; if (q.ghost) q.ghost.count = 0 } this.root.visible = on
  }
  at(S) { this.S = S; this.root.position.set(S.ox, 0, S.oz); this.root.rotation.y = S.yaw; this.root.updateMatrixWorld(true); this.sparks.list.length = this.marks.list.length = this.bolts.list.length = 0; this.look = {}; this.trail = null; this.rock = this.nudge = 0; this.rain = 0; this.dogs = {}
    if (this.set) this.set.free(); this.board?.removeFromParent(); const d = dress(S, this.lite); if (!d) { this.set = null; return } const s = this.set = new Troupe(d, 1, this.root, { ghosts: false }); s.begin(); s.put(0, 0, 0, 0, 1, null, [0, 0, 0, 0]); s.end()
    if (d.sign) { const b = this.board ??= board(), [x, y, z, a] = d.sign; b.position.set(x + sin(a) * .02, y + 1.6, z + cos(a) * .02); b.rotation.y = a; this.root.add(b) } }
  show(on) { this.root.visible = on; if (!on) for (const g of K.uGc.value) g.set(0, 0, 0) }
  glow(i, x, y, z, r, c, k) { const [X, Z] = this.S.out(x, z); K.uGl.value[i].set(X, y, Z, r); K.uGc.value[i].set(c[0] * k, c[1] * k, c[2] * k) }
  h(x, z) { return this.S.h(x, z) }
  // ---- one frame. o: setup, held gear, choice, trails to show, how many fires
  draw(N, dt, o = {}) {
    if (!this.S) return; this.t += dt; const T = this.troupes, t = this.t, mk = this.marks; for (const k in T) T[k].begin(); mk.begin()
    const S = this.S, eye = this.E.cam.position; this.cam = S.into(eye.x, eye.z); this.camY = eye.y; this.yaw = N.vanYaw; const f = S.fire, fl = 1 + .10 * sin(t * 11) + .07 * sin(t * 17.3 + 1), lit = o.fire ?? 1, night = U.uNight.value; this.lit = lit
    // light the fire throws on the ground and on fur
    this.glow(0, f.x, this.h(f.x, f.z) + .7, f.z, 11, FIRE, lit * fl * 1.15); mk.put(f.x, this.h(f.x, f.z) + .03, f.z, 6.4, 0, [.46 * fl * lit * night, .165 * fl * lit * night, .04 * fl * lit * night]); if (!S.own) T.logs?.put(f.x, this.h(f.x, f.z), f.z, .4, 1, null, [0, 0, 0, max(.12, lit)])
    if (lit > .02) this.fire(f, t, min(1.5, lit), night)
    mk.put(0, this.h(0, 0) + .012, 1.5, 11, 12, [0, 0, 0], .5, 0, 11, S.id.length * .37); { const y = N.vanYaw, X = 7.6 * cos(y), Z = -7.6 * sin(y); mk.put(X, this.h(X, Z) + .015, Z, 6, 13, [0, 0, 0], .5, -y, 3.2) }
    this.cooler(N, dt, o); this.food(N, dt); this.gearIn(N, dt, o); this.critters(N, dt); this.you(N, dt, o); this.air(N, dt, o); if (N.twist === 'rain') this.drizzle(dt); if (N.twist === 'powder') this.flurry(dt); this.extras(N, dt)
    if (!N.critters.some(c => c.boss && c.st !== 'gone')) K.uGc.value[6].set(0, 0, 0); this.flash.k = damp(this.flash.k, 0, 9, dt); const q = this.flash; this.glow(5, q.x, q.y, q.z, q.r, q.c, q.k)
    for (const k in T) T[k].end(); mk.end(dt); this.sparks.update(dt); this.bolts.update(dt)
  }
  // tongues of flame, each on its own beat, leaning together when the wind moves
  fire(f, t, k, night) {
    const T = this.troupes, y = this.h(f.x, f.z) + .1, wind = .12 * sin(t * .9) + .08 * sin(t * 2.3), g = [0, 0, 0, .55 + .45 * night]
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + .3, r = i ? .17 : 0, b = .72 + .2 * sin(t * (6.1 + i * .7) + i * 2.1) + .16 * sin(t * (10.7 + i * 1.3) + i), s = (i ? 1.05 : 1.45) * k; T.flame?.put(f.x + cos(a) * r, y, f.z + sin(a) * r, a + t * .6, s, null, g, null, wind + .16 * sin(a), wind - .16 * cos(a), s * b); if (i < 4) T.flame2?.put(f.x + cos(a) * r * .8 + .02, y + .02, f.z + sin(a) * r * .8 + .06, a - t, s * .92, null, g, null, wind, wind, s * b * .95) }
  }
  lightUp(x, y, z, r, c, k) { Object.assign(this.flash, { x, y, z, r, c, k }) }
  ground(x, z, r, a = .5) { this.marks.put(x, this.h(x, z) + .02, z, r, 9, [0, 0, 0], a) }
  cooler(N, dt, o) {
    const { x, z } = COOLER, y = this.h(x, z), open = N.critters.some(c => c.st === 'open') || o.peek; this.lid = damp(this.lid, open ? 1 : 0, 12, dt); this.wob = max(0, (this.wob || 0) - dt * 3)
    this.ground(x, z, .95, .55); this.troupes.cooler.put(x, y, z, 0, 1.12, [0, 0, -1.25 * this.lid, 0], [this.wob * .25, 0, 0, 1], null, 0, sin(this.wob * 20) * .06 * this.wob); this.glow(2, x, y + 1.1, z + .5, 3.4, WARM, .55 + .4 * this.lid); this.marks.put(x, y + .03, z, 2.1, 0, [.20, .12, .05])
    // plain snacks sit around it, so what is left can be counted at a glance
    const n = N.plain ?? 0; for (let i = 0; i < n; i++) { const row = floor(i / 7), a = (i % 7 - 3) * .36 + (row % 2) * .18 + PI / 2, r = 1.0 + row * .42, X = x + cos(a) * r * 1.15, Z = z + sin(a) * r * .8, s = (i * 7) % 4; this.troupes[PLAIN[s]].put(X, this.h(X, Z), Z, i * 2.1, 1.1) }
    N.special.forEach((k, i) => { const a = -PI / 2 + (i % 2 ? 1 : -1) * (.65 + floor(i / 2) * .42), X = x + cos(a) * 1.12, Z = z + sin(a) * .62, c = SNACKC[k] || GOLD; this.troupes.special.put(X, this.h(X, Z) + .02, Z, i, 1.15, null, [0, 0, 0, 1 + .25 * sin(t9(this.t, i))]); this.marks.put(X, this.h(X, Z) + .04, Z, .6, 0, [c[0] * .5, c[1] * .5, c[2] * .5]) })
  }
  snack(k, x, y, z, yaw, s = 1) { const sp = k !== 'plain', id = sp ? 'special' : PLAIN[floor(abs(x * 3.1 + z * 7.7)) % 4]; this.troupes[id].put(x, y, z, yaw, s) }
  food(N, dt) {
    for (const d of N.drops) { const y = this.h(d.x, d.z), b = d.y > .02 ? d.y : .06 + abs(sin(d.t * 4)) * .1, c = d.k === 'plain' ? [.55, .42, .2] : SNACKC[d.k] || GOLD, id = d.k === 'plain' ? (d.uidS ??= PLAIN[floor(random() * 4)]) : 'special', p = .8 + .25 * sin(d.t * 6); this.troupes[id].put(d.x, y + b, d.z, d.t * 2, 1.35); this.marks.put(d.x, y + .05, d.z, .95, 0, [c[0] * p, c[1] * p, c[2] * p]) }
    for (const d of N.coins) { this.troupes.cap.put(d.x, this.h(d.x, d.z) + .16 + d.y, d.z, d.t * 5, 1.5, null, null, null, .5) }
  }
  // is it behind the van, a trunk or a boulder from where the camera stands
  hidden(x, z, y) {
    const [cx, cz] = this.cam, cy = this.camY; let dx = cx - x, dz = cz - z; const l = hypot(dx, dz); if (l < 1) return 0; dx /= l; dz /= l; const up = (cy - y) / l, c = cos(this.yaw), s = sin(this.yaw)
    for (let i = 1; i < 9; i++) { const r = i * .45, X = x + dx * r, Z = z + dz * r, Y = y + up * r; if (Y > 2.7) break; if (abs(X * c + Z * s) < 2.35 && abs(Z * c - X * s) < .95) return 1 }
    for (const [a, b, r] of this.S.solids) { const u = (a - x) * dx + (b - z) * dz; if (u < .2 || u > 6 || y + up * u > 3) continue; if (abs((a - x) * dz - (b - z) * dx) < r * .9) return 1 } return 0
  }
  gearIn(N, dt, o) {
    const t = this.t; let slot = 3; const near = N.gear.filter(g => GEAR[g.id].e && N.works(g)).slice(0, 2)
    for (const g of near) this.glow(slot++, g.x, this.h(g.x, g.z) + 1.2, g.z, 5, g.id === 'lights' ? WARM : BLUE, .7)
    while (slot < 5) K.uGc.value[slot++].set(0, 0, 0)
    for (const g of N.gear) {
      if (g.id === 'dog') { this.dog(g, N, dt); continue } if (g.id === 'line') { this.slack(g, N, dt, o); continue }
      const y = this.h(g.x, g.z), G = GEAR[g.id], L = this.look[g.uid] ??= { s: 1, k: 0, lv: g.lv, down: 0 }, ok = o.setup || N.works(g), s = (1 + .08 * (g.lv - 1)); if (L.lv !== g.lv) { L.lv = g.lv; L.s = 1.45 } L.s = damp(L.s, 1, 7, dt); L.down = damp(L.down, g.down > 0 ? 1 : 0, 9, dt)
      const kick = g.fired > 0 ? min(1, g.fired / .3) : 0, jolt = g.bump > 0 ? sin((1 - g.bump / .35) * 11) * g.bump / .35 : 0, held = o.held === g, up = held ? .35 + .05 * sin(t * 5) : 0; let yaw = PI / 2 - g.a, sy = s * L.s, sx = s * L.s, a = null, tilt = -kick * .16, roll = L.down * 1.35 + jolt * .3; sy *= 1 - jolt * .28; sx *= 1 + jolt * .2
      if (g.id === 'lights') yaw = 0; if (g.id === 'speaker') { const b = 1 + kick * .16; sx *= b; sy *= 2 - b } if (g.id === 'mallow') a = [0, 0, kick * .5, 0]; if (g.id === 'press') { sy *= 1 - kick * .22; tilt = 0; a = [0, 0, 0, 0] } if (g.id === 'chair') { tilt = -kick * 1.3 } if (g.id === 'shower' || g.id === 'stove') tilt = 0; if (g.id === 'decoy') { yaw = g.uid; roll += kick * sin(t * 40) * .12 }
      if (g.id === 'pad') { yaw = PI / 2 - (g.uid * .7 + .3); tilt = 0; sx *= G.range[g.lv - 1] / .72; sy = s * L.s * (1 + kick * .9) }
      if (g.id === 'skis') { tilt = -kick * .05; a = [0, 0, 0, 0] } if (g.id === 'snow') tilt = kick * .03 * sin(t * 60)
      if (g.id === 'pig') { yaw = -g.a; const v = held ? 0 : min(1, (g.v || 0) / 3); tilt = 0; roll += v * .06; sx *= G.range[g.lv - 1] * .8; sy = s * L.s; if (v > .7 && !o.setup) { const A = g.a - .12, r = G.range[g.lv - 1]; sh0(this, g.x + cos(A) * r, y + .5, g.z + sin(A) * r) } }
      const sh = this.marks, bright = G.e || g.id === 'power' ? (o.setup ? 1 : ok ? 1 + kick * 1.6 + jolt : N.dark ? .04 : .6) : 1
      this.ground(g.x, g.z, .72 * s, .5); this.troupes[g.id]?.put(g.x, y + up, g.z, yaw, sx, a, [kick * .12, 0, 0, bright], null, tilt, roll, sy)
      if (g.id === 'lights' && ok) sh.put(g.x, y + .03, g.z, 2.6, 0, [.34, .2, .07])
      for (let i = 0; i < g.lv && g.lv > 1; i++) sh.put(g.x + (i - (g.lv - 1) / 2) * .2, y + .05, g.z + .85, .05, 10, TAPE, 1, .12, .17)
      if (!o.setup && g.down > 0) { const f = c01(g.fix / .45); if (hypot(g.x - N.hero.x, g.z - N.hero.z) < 4) sh.put(g.x, y + .06, g.z, 1.1, 1, [.9, .8, .6], .05); if (f > 0) sh.put(g.x, y + .07, g.z, 1.1 * f, 8, [.3, 1.1, .4], .2) }
      if (g.stink > 0 && random() < dt * 6) this.sparks.add({ x: g.x + rnd(.4), y: y + .5, z: g.z + rnd(.4), vy: .6, s: .3, g: .3, c: GREEN, a: .5, k: PUFF, t: 1 })
      if (g.id === 'shower' && ok && !o.setup && N.critters.some(c => N.live(c) && hypot(c.x - g.x, c.z - g.z) < G.range[g.lv - 1])) for (let i = 0; i < 2; i++) { const w = g.a + rnd(.35), v = rnd(2.4, 4.6); this.sparks.add({ x: g.x + cos(g.a) * .3, y: y + 1.75, z: g.z + sin(g.a) * .3, vx: cos(w) * v, vz: sin(w) * v, vy: .4, w: 6, s: .05, l: 2.2, r: 1.3, c: [.5, .75, 1.1], a: .5, k: BALL, t: .7, f: y + .03 }) }
      if (g.id === 'snow' && g.fired > 0 && !o.setup) for (let i = 0; i < 3; i++) { const w = g.a + rnd(.42), v = rnd(3.4, 6.4); this.sparks.add({ x: g.x + cos(g.a) * .4, y: y + .85, z: g.z + sin(g.a) * .4, vx: cos(w) * v, vz: sin(w) * v, vy: rnd(.7), w: .8, s: i ? .05 : .2, g: i ? 0 : .8, d: 1.8, c: SNOW, a: i ? 1 : .34, k: i ? DOT : PUFF, t: .62 }) }
      if (g.id === 'stove' && g.fired > 0 && !o.setup) for (let i = 0; i < 2; i++) { const w = g.a + rnd(.3), v = rnd(3.5, 6.5); this.sparks.add({ x: g.x + cos(g.a) * .4, y: y + .75, z: g.z + sin(g.a) * .4, vx: cos(w) * v, vz: sin(w) * v, vy: rnd(.6), s: .16, g: .7, d: 2.4, c: [2.4, .85, .18], k: PUFF, t: .42 }); this.lightUp(g.x + cos(g.a), y + .8, g.z + sin(g.a), 4.5, FIRE, .8) }
    }
    if (o.ring) { const g = o.ring, G = GEAR[g.id], bad = o.bad, y = this.h(g.x, g.z) + .09; this.marks.put(g.x, y, g.z, G.range[g.lv - 1], 1, bad ? [1.5, .22, .1] : [.75, .62, .34], .12); if (G.min) this.marks.put(g.x, y, g.z, G.min, 7, [.8, .4, .2]) }
    for (const p of o.paths || []) p.forEach(([x, z, a], i) => { if (i % 2) return; const q = o.ring, far = q && hypot(x - q.x, z - q.z) > GEAR[q.id].range[q.lv - 1], w = far ? -.05 : q ? 1.35 : .5 + .5 * sin(t * 3 - i * .35); this.marks.put(x + sin(i) * .14, this.h(x, z) + .06, z, .19, 3, [1.1 * w + .25, .85 * w + .2, .4 * w + .1], .25, a || 0) })
  }
  // two trestles and the line between them, which hums and dips when somebody walks into it
  slack(g, N, dt, o) {
    const [ax, az, bx, bz] = N.ends(g), T = this.troupes, t = this.t, l = hypot(bx - ax, bz - az), an = atan2(bz - az, bx - ax), held = o.held === g, up = held ? .35 + .05 * sin(t * 5) : 0, L = this.look[g.uid] ??= { s: 1, lv: g.lv, w: 0, down: 0 }
    if (L.lv !== g.lv) { L.lv = g.lv; L.s = 1.45 } L.s = damp(L.s, 1, 7, dt); L.w = g.fired > .25 || g.bump > .3 ? 1 : damp(L.w, 0, 3.2, dt); L.down = damp(L.down, g.down > 0 ? 1 : 0, 9, dt); const ya = this.h(ax, az), yb = this.h(bx, bz), S = 1.05 * L.s
    T.line.put(ax, ya + up, az, -an + PI / 2, S, null, null, null, L.down * 1.2); T.line.put(bx, yb + up, bz, -an - PI / 2, S, null, null, null, L.down * 1.2); this.ground(ax, az, .5, .5); this.ground(bx, bz, .5, .5)
    const dip = (.05 + L.w * .16 * sin(t * 42)) + L.down * .5, H = .67 * S, mid = [(ax + bx) / 2, (ya + yb) / 2 + H - dip + up, (az + bz) / 2]   // two straight halves are enough of a sag
    for (const [x, y, z, q] of [[ax, ya + H + up, az, 1], [bx, yb + H + up, bz, -1]]) { const dx = (mid[0] - x) * q, dy = (mid[1] - y) * q, dz = (mid[2] - z) * q, len = hypot(dx, dy, dz); M.makeTranslation((x + mid[0]) / 2, (y + mid[1]) / 2, (z + mid[2]) / 2).multiply(turn(0, -an, Math.asin(dy / len))).scale(V.set(len, 1, 1)); T.web.add(M, null, [L.w * .3, 0, 0, 1], null) }
    if (g.live && !o.setup) { if (random() < dt * 14) { const k = random(), x = lerp(ax, bx, k), z = lerp(az, bz, k), y = this.h(x, z) + H; this.bolts.zap([[x, y, z], [x + rnd(.4), y + rnd(.3), z + rnd(.4)]], [1.2, 1.7, 2.6], .05, .12) } this.marks.put(g.x, this.h(g.x, g.z) + .05, g.z, l / 2, 6, [.14, .2, .4], 0, an, .5) }
    for (let i = 0; i < g.lv && g.lv > 1; i++) this.marks.put(g.x + (i - (g.lv - 1) / 2) * .2, this.h(g.x, g.z) + .05, g.z + .5, .05, 10, TAPE, 1, .12, .17)
    if (!o.setup && g.down > 0) { const f = c01(g.fix / .45), y = this.h(g.x, g.z); if (hypot(g.x - N.hero.x, g.z - N.hero.z) < 4) this.marks.put(g.x, y + .06, g.z, 1.1, 1, [.9, .8, .6], .05); if (f > 0) this.marks.put(g.x, y + .07, g.z, 1.1 * f, 8, [.3, 1.1, .4], .2) }
  }
  // security having a look
  extras(N, dt) {
    const q = N.spot; if (q && q.t >= 0) { const y = this.h(q.x, q.z), k = q.got ? 1.3 : 1; this.marks.put(q.x, y + .08, q.z, q.r, 1, [1.5 * k, 1.6 * k, 1.75 * k], .55); this.marks.put(q.x, y + .07, q.z, q.r * 1.5, 0, [.5, .53, .6]); this.lightUp(q.x, y + 2.5, q.z, 5, [1.2, 1.3, 1.5], .9) }
  }
  flurry(dt) { const C = this.E.focusL || { x: 0, z: 2 }; for (let i = 0; i < (this.lite ? 1 : 3); i++) { const x = C.x + rnd(13), z = C.z + rnd(11), y = this.h(x, z); this.sparks.add({ x, y: y + rnd(2, 7), z, vx: rnd(.5) + .5, vy: -1.5, vz: rnd(.4), s: rnd(.03, .055), c: SNOW, a: .9, k: DOT, t: 3, f: y + .02 }) } }
  dog(g, N, dt) {
    const y = this.h(g.px, g.pz), D = this.dogs[g.uid] ??= { g: 0 }; D.g += (g.run || 0) * dt; const b = g.bark > 0 ? 1 : 0; this.ground(g.px, g.pz, .5, .5); this.troupes.dog?.put(g.px, y + abs(sin(D.g * 4)) * .06, g.pz, PI / 2 - g.pa, 1.2 + .06 * (g.lv - 1), [D.g * 4.6, c01((g.run || 0) / 3), b * -.45, 0], [0, 0, 0, 1], [0, 0, 1, 1]); if (g.carry) this.snack(g.carry, g.px + cos(g.pa) * .6, y + .45, g.pz + sin(g.pa) * .6, 0, 1)
  }
  critters(N, dt) {
    const t = this.t
    for (const c of N.critters) {
      if (c.st === 'gone') continue; const L = LOOK[c.id], T = this.troupes[c.id]; if (!T) continue; const v = hypot(c.vx || 0, c.vz || 0), y0 = this.h(c.x, c.z), D = this.look[c.uid] ??= { g: c.uid, st: 0, sq: 0, hot: 0, yaw: c.a }; const fear = c.st === 'flee' || c.st === 'duped'
      D.g += v * dt * L.step; D.st = damp(D.st, c01(v / 1.6), 10, dt); const hot = c01((c.hot || 0) / .16); if (hot > D.hot + .2) D.sq = 1; D.hot = hot; D.sq = damp(D.sq, 0, 11, dt); let da = atan2(sin(c.a - D.yaw), cos(c.a - D.yaw)); D.yaw += da * (1 - exp(-16 * dt))
      const r = hypot(c.x, c.z - 1), shown = c01((EDGE + 1.5 - r) / 2) * (N.twist === 'fog' ? c01((11.5 - hypot(c.x - N.hero.x, c.z - N.hero.z)) / 2.5 + (c.hot > 0 ? 1 : 0)) : 1); let s = L.s * (c.boss ? 1 : .94 + ((c.uid * 37) % 13) / 100), sy = s * (1 - .16 * D.sq), pitch = 0, w = 0, y = y0 + c.y, tilt = c.spin || 0, roll = 0, k = c.air ? .5 : 1; s *= 1 + .12 * D.sq
      if (L.fly) { y += .1 * sin(t * 5 + c.uid); w = sin(t * 26 + c.uid) * .85 } else if (!c.air) y += abs(sin(D.g * .5)) * .05 * D.st * s
      if (L.bird) w = c.st === 'aim' || c.st === 'hunt' || c.st === 'flee' || c.air ? 1.1 + .5 * sin(t * 22) : .0; if (c.st === 'open') pitch = .35 + .25 * sin(t * 14); if (c.st === 'aim') { pitch = .45; y += abs(sin(t * 16)) * .05; roll = sin(t * 40) * .02 } if (c.st === 'charge') pitch = .55; if (c.st === 'nap') { sy *= .72 + .03 * sin(t * 2); pitch = .5; tilt = 0 } if (c.st === 'swat') tilt = -.55 * sin(c01(c.t / .55) * PI); if (c.st === 'rest' && c.boss) pitch = .35 + .1 * sin(t * 6); if (c.id === 'bear' && c.st === 'open') tilt = -.35
      if (c.stun > 0) roll = sin(t * 9 + c.uid) * .10; if (tilt && c.air) y += .3 * s
      const see = this.hidden(c.x, c.z, y + c.r) * (c.carry.length ? 2 : 1); T.put(c.x, y, c.z, PI / 2 - D.yaw, s, [D.g, D.st * (fear ? 1.25 : 1), pitch, w], [hot * .55, c.ice > 0 ? -2 : c.wet > 0 ? 1 : -(c.chill || 0) * 1.2, c.burnT > 0 ? 1 : 0, 1 + 1.2 * (c.st === 'aim' ? 1 : 0)], [c.sticky > 0 ? 1 : 0, c.stun > 0 ? 1 : 0, shown, see], tilt, roll, sy)
      if (shown > .3) this.ground(c.x, c.z, max(.42, c.r * 1.7) * (c.y > .5 ? .7 : 1), .62 * shown * k)
      if (c.sack) this.troupes.sack.put(c.x - cos(D.yaw) * .12, y + c.r * 1.5 + .12, c.z - sin(D.yaw) * .12, D.yaw, 1.25, null, null, [0, 0, shown, see], tilt, .12 * sin(D.g * .5) + roll)
      if (c.air) this.coat(c, c.x, y + c.r, c.z, dt)
      // what it stole rides on its back
      c.carry.forEach((f, i) => { const u = L.fly ? 0 : -.12 - i * .28 * (s / 1.4), X = c.x + cos(D.yaw) * u * s, Z = c.z + sin(D.yaw) * u * s; this.snack2(f, c, X, y + (c.r * 1.15 + .34) * (c.boss || c.id === 'bear' ? 1.35 : 1) + .04 * sin(t * 13 + i), Z, D.yaw) })
      if (c.carry.length) this.marks.put(c.x, y0 + .06, c.z, max(1, c.r * 2.6), 0, [.95, .26, .05])
      if (c.boss) { this.glow(6, c.x + .8, y0 + 3.6, c.z + 2.6, 6.5, [1, .93, .82], 1.5 * shown); this.ground(c.x, c.z, c.r * 3.4, .55 * shown) }
      if (c.burnT > 0 && random() < dt * 16) this.sparks.add({ x: c.x + rnd(c.r), y: y + c.r * rnd(.5, 1.6), z: c.z + rnd(c.r), vy: rnd(1, 2), s: .16, g: -.1, c: [2.6, .9, .2], k: PUFF, t: .45 })
      if (c.wet > 0 && random() < dt * 3) this.sparks.add({ x: c.x + rnd(c.r), y: y + c.r, z: c.z + rnd(c.r), vy: .2, w: 7, s: .045, c: [.5, .75, 1.1], a: .6, k: BALL, t: .5, f: y0 })
      if (c.stun > 0 && !(c.ice > 0)) for (let i = 0; i < 3; i++) { const a = t * 5 + i * TAU / 3; this.star(c.x + cos(a) * (c.r + .12), y + c.r * 2.2 + .35, c.z + sin(a) * (c.r + .12), .12, dt) }
      if (fear && v > 2 && random() < dt * 9) this.sparks.add({ x: c.x, y: y0 + .1, z: c.z, vy: .5, s: .18, g: .5, c: DUST, a: .35, k: PUFF, t: .5 })
      if (c.st === 'nap' && random() < dt * 1.6) this.pop.push({ say: 'z', x: c.x, y: y + 1.8, z: c.z, k: 'soft' })
      if (c.st === 'aim' && c.dx !== undefined && (c.id === 'elk' || c.id === 'moose' || c.id === 'naps')) { const len = 11, q = c01(c.t / c.aimT); this.marks.put(c.x + c.dx * len / 2, y0 + .08, c.z + c.dz * len / 2, len / 2, 5, [1.15, .16 + .3 * q, .07], .6, atan2(c.dz, c.dx), c.r * 1.05, 6) }
      if (c.boss && c.lid !== undefined && c.lid) this.troupes.garbagelid.put(c.x + cos(D.yaw) * 1.05, y + .75 + .04 * sin(D.g), c.z + sin(D.yaw) * 1.05, PI / 2 - D.yaw, 1.15, null, null, null, 0)
    }
  }
  // what a thing in the air leaves behind it, by what it went through on the way
  coat(c, x, y, z, dt) {
    const a = c.air, v = hypot(a.vx, a.vz), S = this.sparks; if (v < 2.5) return; const L = this.lite ? .6 : 1
    if (a.fire) { if (random() < dt * 60 * L) S.add({ x: x + rnd(.2), y: y + rnd(.2), z: z + rnd(.2), vy: rnd(.4, 1.2), s: .28, g: -.35, c: random() < .5 ? [3, 1.1, .25] : [2.4, .5, .12], k: PUFF, t: .42 }); this.lightUp(x, y + .5, z, 5, FIRE, 1.1) }
    else if (a.goo) { if (random() < dt * 40 * L) S.add({ x, y, z, vx: rnd(.6), vy: rnd(.6), vz: rnd(.6), w: 4, s: .09, c: [1, .93, .86], a: 1, k: BALL, t: .5 }) }
    else if (a.snow) { if (random() < dt * 50 * L) S.add({ x: x + rnd(.3), y: y + rnd(.3), z: z + rnd(.3), s: rnd(.1, .24), g: .4, c: SNOW, a: .6, k: PUFF, t: .5 }) }
    else if (a.wet) { if (random() < dt * 45 * L) S.add({ x, y, z, vx: rnd(1), vy: rnd(1), vz: rnd(1), w: 7, s: .05, c: [.5, .8, 1.2], a: .6, k: BALL, t: .45 }) }
    else if (a.slick) { if (random() < dt * 40 * L) S.add({ x, y: y - .1, z, s: .1, g: .1, c: [.16, .09, .05], a: .9, k: BALL, w: 3, t: .5 }) }
    if (v > 6) { const h = this.trail ??= new Map(), k = c.uid, p = h.get(k); if (p && this.t - p[3] < .12) this.bolts.add({ a: [p[0], p[1], p[2]], b: [x, y, z], c: a.fire ? [2, .7, .15] : [.62, .55, .42], w: .09 + .012 * min(10, v), t: .16 }); h.set(k, [x, y, z, this.t]) }
  }
  snack2(k, c, x, y, z, yaw) { this.troupes[k === 'plain' ? PLAIN[c.uid % 4] : 'special'].put(x, y, z, yaw, 1.25, null, null, [0, 0, 1, 2], .2) }
  star(x, y, z, s, dt) { this.sparks.add({ x, y, z, s, c: [1.9, 1.5, .5], a: .3, k: STAR, t: dt * 1.5 + .001, r: this.t * 3 }) }
  you(N, dt, o) {
    const h = N.hero, T = this.troupes; if (!T['hero.body']) return; const v = hypot(h.vx, h.vz), g0 = this.h(h.x, h.z), y0 = g0 + (h.y || 0), t = this.t, d = h.down > 0; this.stride = damp(this.stride, d ? 0 : c01(v / 4.4), 14, dt); this.heroGait += v * dt * 2.45; this.lie = damp(this.lie || 0, d ? 1 : 0, d ? 16 : 9, dt); this.ha ??= h.a; let da = atan2(sin(h.a - this.ha), cos(h.a - this.ha)); this.ha += da * (1 - exp(-22 * dt)); this.hurt = max(0, (this.hurt || 0) - dt * 4)
    const g = this.heroGait, st = this.stride, sw = h.swing > 0 ? 1 - h.swing / .24 : -1, wd = c01(h.wind / N.full1), full = h.spin && sw >= 0; let yaw = PI / 2 - this.ha, twist = 0, phi = 0, raise = 0
    if (sw >= 0) { const u = c01(sw * 1.5), q = 1 - (1 - u) ** 3, w = .55 + .45 * h.k; phi = h.side * lerp(-1.75 * w, 1.7 * w, q); raise = 1; twist = h.side * lerp(-.75 * w, .7 * w, q); if (full) yaw += q * TAU * h.side; this.sweep = .2; this.sw0 = [phi, twist] }
    else if (h.wind > 0) { const q = 1 - (1 - wd) ** 2, sh = wd >= 1 ? sin(t * 60) * .035 : 0; phi = h.side * (.35 + 1.5 * q) + sh; twist = h.side * (.15 + .75 * q); raise = min(1, h.wind * 9); this.sweep = 0 } else this.sweep = max(0, (this.sweep || 0) - dt)
    const after = sw < 0 && !(h.wind > 0) ? c01(this.sweep / .2) : 0; if (after > 0) { phi = this.sw0[0]; raise = after ** .6; twist = this.sw0[1] * after }
    const dash = h.dash > 0 || h.leap, lean = dash ? .55 : sw >= 0 ? .1 + .22 * h.k : .16 * st - .1 * wd * (h.wind > 0 ? 1 : 0), bob = abs(sin(g)) * .07 * st + (o.setup ? 0 : .012 * sin(t * 2.4)), s = 1.12; const blink = h.safe > 0 && !d && sin(t * 34) > .2 ? .35 : 0, b = [this.hurt * .8 + blink * .4, 0, 0, 1], c = [0, d ? 1 : 0, 1, this.hidden(h.x, h.z, y0 + .7)]
    // root: lean about the feet, fall on the back when knocked over
    M.makeTranslation(h.x, y0 + bob + this.lie * .18, h.z).multiply(turn(lean - this.lie * 1.5, yaw, 0)).scale(V.set(s, s, s))
    const put = (id, m) => T[id].add(m, null, b, c), hip = PI / 2
    A.copy(M).multiply(turn(0, twist * .7, 0)); put('hero.body', A); const top = A.clone(); A.multiply(move(0, 1.3, 0)).multiply(turn(-lean * .6 + (d ? .3 : 0), -twist * .5, 0)).scale(V.set(1.12, 1.12, 1.12)); put('hero.head', A)
    for (const i of [-1, 1]) { const a = dash ? i * .9 : sin(g) * i * .85 * st + this.lie * -.4; A.copy(M).multiply(move(.095 * i, .78, 0)).multiply(turn(a, 0, .085 * i * (1 - st * .6))); put('hero.leg', A) }
    // left arm swings with the step, right arm has the pan
    A.copy(top).multiply(move(.215, 1.18, 0)).multiply(turn(-sin(g) * .8 * st - .22 - this.lie * 2.2, 0, .2 + this.lie * .5)); put('hero.arm', A)
    const rest = sin(g) * .35 * st - .75; if (raise > 0) A.copy(top).multiply(move(-.215, 1.18, 0)).multiply(turn(lerp(rest, -PI / 2 - .05, min(1, raise)), phi * raise, 0)); else A.copy(top).multiply(move(-.215, 1.18, 0)).multiply(turn(rest - this.lie * 1.8, 0, -.14)); put('hero.arm', A)
    A.multiply(move(0, -.92, .1)).multiply(turn(-PI / 2, 0, 0)).scale(V.set(1.12, 1.12, 1.12)); T.pan?.add(A, null, b, c)
    this.ground(h.x, h.z, .72 - .1 * (h.y || 0), .62 - .1 * (h.y || 0)); const fx = cos(this.ha), fz = sin(this.ha), hl = o.setup ? .3 : 1; this.glow(1, h.x + fx * 2, y0 + 1.7, h.z + fz * 2, 6.5, [1, .94, .78], (d ? .2 : .85) * hl)
    if (!d) this.marks.put(h.x + fx * 3.0, g0 + .05, h.z + fz * 3.0, 3.1, 6, [.62 * hl, .56 * hl, .42 * hl], 0, this.ha, 2.4, .5); this.marks.put(h.x, g0 + .05, h.z, 1.5, 0, [.26, .22, .15])
    if (!d && h.wind > .07 && !o.setup) this.aimAt(N, h, wd, g0)
    if (d) for (let i = 0; i < 4; i++) { const a = t * 6 + i * TAU / 4; this.star(h.x - fx * .9 + cos(a) * .35, y0 + .75, h.z - fz * .9 + sin(a) * .35, .12, dt) }
    if (dash) this.sparks.add({ x: h.x + rnd(.2), y: y0 + rnd(.3, 1.4), z: h.z + rnd(.2), s: .06, l: 7, r: 0, c: [.8, .75, .6], k: STREAK, t: .16 })
    if (st > .8 && !h.leap && random() < dt * 7) this.sparks.add({ x: h.x, y: y0 + .06, z: h.z, vy: .35, s: .1, g: .4, c: DUST, a: .28, k: PUFF, t: .4 })
  }
  // where the shot is going: chevrons along the ground, a mark at every bank, a ring on whoever is next
  aimAt(N, h, k, y0) {
    const mk = this.marks, t = this.t, over = h.wind - N.full1, just = over > -.05 && over < HERO.window * (1 + N.p.window), c = just ? [2.4, 2.2, 1.5] : k >= 1 ? [1.5, .85, .2] : [.95, .8, .5], L = N.lane()
    mk.put(h.x, y0 + .07, h.z, .62, 8, just ? [2.6, 2.3, 1.4] : c, .12, 0, .62, k); if (just) mk.put(h.x, y0 + .08, h.z, .62 + over * 3.2, 2, [2.2, 1.9, 1.1])
    for (const q of L.got) { const y = this.h(q.x, q.z); mk.put(q.x, y + .07, q.z, q.r * 1.5 + .16, 2, [c[0], c[1], c[2]]) }
    let d = .75, run = 0; const P = L.pts, w = .5 + .5 * k
    for (let i = 0; i < P.length - 1; i++) {
      const [x, z] = P[i], [X, Z, tag] = P[i + 1], l = hypot(X - x, Z - z); if (l < .01) continue; const a = atan2(Z - z, X - x), ux = (X - x) / l, uz = (Z - z) / l
      for (; d < l - (tag && tag !== 'out' && !tag.id ? tag.r : 0); d += .62) { const f = max(.12, 1 - (run + d) / 15) * w, wv = .75 + .35 * sin((run + d) * 1.6 - t * 14), Q = x + ux * d, W = z + uz * d; mk.put(Q, this.h(Q, W) + .07, W, .17 + .05 * k, 3, [c[0] * f * wv, c[1] * f * wv, c[2] * f * wv], .1, a) }
      d -= l; run += l; if (d < .3) d = .3; const y = this.h(X, Z)
      if (!tag) mk.put(X, y + .08, Z, .22, 2, [c[0] * .8, c[1] * .8, c[2] * .8])
      else if (tag === 'out') mk.put(X, y + .08, Z, .55, 2, [2.2, 1.5, .4])
      else if (GEAR[tag.id]) { mk.put(tag.x, y + .08, tag.z, 1.02 + .06 * sin(t * 12), 2, [2.1, 1.3, .3]); mk.put(tag.x, y + .06, tag.z, 1.7, 0, [.6, .34, .08]) }
      else mk.put(tag.x, y + .08, tag.z, tag.r * 1.5 + .2 + .04 * sin(t * 12), 2, [1.9, .75, .3])
    }
  }
  toys(N, dt) {
    for (const q of N.toys) {
      const id = q.toy === 'bowl' ? 'bowlball' : q.toy, y = this.h(q.x, q.z), a = q.air, D = this.look[q.uid] ??= { r: 0, a: q.a }, v = a ? hypot(a.vx, a.vz) : 0; if (v > .3) { D.a = atan2(a.vx, a.vz); D.r += v * dt / (q.r * 1.3) }
      const hiss = q.toy === 'tank' && a ? .4 + .3 * sin(this.t * 40) : 0, bob = q.toy === 'beach' && !a ? abs(sin(this.t * 1.7 + q.uid)) * .03 : 0
      this.troupes[id].put(q.x, y + q.y + q.r * (q.toy === 'tank' && !a ? .78 : 1) + bob, q.z, D.a, 1.15, null, [hiss, 0, 0, 1], [0, 0, 1, this.hidden(q.x, q.z, y + .4)], a ? D.r : 0); this.ground(q.x, q.z, q.r * 1.7, .55)
      if (!a && hypot(q.x - N.hero.x, q.z - N.hero.z) < 5) this.marks.put(q.x, y + .05, q.z, q.r * 2.3, 0, [.34, .25, .1]); if (a) this.coat(q, q.x, y + q.y + q.r, q.z, dt)
    }
  }
  air(N, dt, o) {
    const T = this.troupes, t = this.t; this.toys(N, dt)
    for (const s of N.shots) { const y = this.h(s.x, s.z) + s.y; if (s.k === 'mallow') { T.puff.put(s.x, y, s.z, t * 9, 1.5, null, [0, 0, 0, 1.3], null, t * 12); if (random() < .5) this.sparks.add({ x: s.x, y, z: s.z, s: .07, c: [1, .9, .8], k: DOT, t: .2 }) }
      else if (s.k === 'ski') { T.ski.put(s.x, y, s.z, PI / 2 - atan2(s.dz, s.dx), 1.15, null, null, null, 0, t * 16); this.sparks.add({ x: s.x - s.dx * .8, y, z: s.z - s.dz * .8, s: .09, g: .5, c: [1.4, .7, .5], a: .2, k: DOT, t: .2 }) }
      else if (s.k === 'rock') { T.rock.put(s.x, y, s.z, t * 8, 1.15, null, [s.back ? .5 : 0, 0, 0, 1], null, t * 13); this.ground(s.x, s.z, .34, .5); if (s.back) this.bolts.add({ a: [s.x, y, s.z], b: [s.x - s.dx * .8, y, s.z - s.dz * .8], c: [1.6, 1.1, .4], w: .1, t: .1 }) }
      else if (s.k === 'coffee') { T.blob.put(s.x, y, s.z, t * 6, 1.35, null, null, null, t * 7); const q = c01(s.t / s.T); this.marks.put(s.tx, this.h(s.tx, s.tz) + .07, s.tz, s.r, 8, [.55, .32, .14], .15, 0, s.r, q); if (random() < .6) this.sparks.add({ x: s.x, y, z: s.z, s: .1, g: .25, c: [.5, .42, .36], a: .2, k: PUFF, t: .4 }) }
      else { const a = atan2(s.tz - s.z0, s.tx - s.x0), q = c01(s.t / s.T); T.rocket.put(s.x, y, s.z, PI / 2 - a, 1.5, null, null, null, lerp(-.9, .9, q)); for (let i = 0; i < 3; i++) this.sparks.add({ x: s.x + rnd(.08), y: y + rnd(.08), z: s.z + rnd(.08), vx: rnd(.7), vy: rnd(.7), vz: rnd(.7), s: .12, g: -.15, c: [3, 1.2, .3], k: DOT, t: .4 }); this.lightUp(s.x, y, s.z, 5, FIRE, 1) } }
    for (const c of N.clouds) { const y = this.h(c.x, c.z), p = c01(c.t * 1.2); this.marks.put(c.x, y + .06, c.z, c.r, 1, [.42 * p, .62 * p, .12 * p], .3); if (random() < dt * 14) { const a = rnd(PI), r = c.r * Math.sqrt(random()) * .85; this.sparks.add({ x: c.x + cos(a) * r, y: y + rnd(.2, .7), z: c.z + sin(a) * r, vx: rnd(.3), vy: .25, vz: rnd(.3), s: .45, g: .35, c: GREEN, a: .34, k: PUFF, t: 1.3 }) } }
    for (const b of N.blasts) { if (b.k === 'lid') { T.garbagelid.put(b.x, this.h(b.x, b.z) + .8, b.z, t * 22, 1.2, null, null, null, PI / 2 * .92); this.marks.put(b.x, this.h(b.x, b.z) + .06, b.z, .9, 0, [.5, .5, .55]) }
      else if (b.wait <= 0) { const G = T.goose; if (!G) continue; for (let i = 0; i < 9; i++) { const k = i ? (floor((i + 1) / 2)) : 0, sd = i % 2 ? 1 : -1, bk = -k * .75, of = k * sd * .62, X = b.x + b.dx * bk - b.dz * of, Z = b.z + b.dz * bk + b.dx * of; if (hypot(X, Z) > EDGE + 9) continue; G.put(X, this.h(X, Z) + .75 + .1 * sin(t * 9 + i), Z, PI / 2 - atan2(b.dz, b.dx), 1, [t * 20, .4, .1, 1.2 * sin(t * 24 + i)], null, null, .15); if (random() < dt * 3) this.sparks.add({ x: X, y: this.h(X, Z) + 1, z: Z, vx: rnd(1), vy: .6, vz: rnd(1), w: 1.2, d: 1.5, s: .11, r: rnd(3), vr: rnd(5), c: [.8, .78, .72], a: 1, k: FEATHER, t: 1.2 }) } } }
    // high beams: a wide warm fan out of the nose of the van
    if (N.beam > 0) { const a = N.vanYaw, w = VAN.beamHalf * (1 + N.p.beamWide), L = VAN.beamLen, nx = cos(a) * 2.3, nz = sin(a) * 2.3, k = min(1, N.beam * 4); this.marks.put(nx + cos(a) * L / 2, this.h(nx, nz) + .1, nz + sin(a) * L / 2, L / 2, 6, [2.3 * k, 1.9 * k, 1.25 * k], 0, a, L * Math.tan(w) * .98, Math.tan(w)) }
    if (o.arrow) { const { x, z, a } = o.arrow; this.marks.put(x, this.h(x, z) + .08, z, .5, 2, GOLD, .2) }
  }
  drizzle(dt) { const h = this.look, C = this.E.focusL || { x: 0, z: 2 }; for (let i = 0; i < (this.lite ? 2 : 5); i++) { const x = C.x + rnd(13), z = C.z + rnd(11), y = this.h(x, z); this.sparks.add({ x, y: y + 7, z, vy: -20, s: .012, l: 26, r: PI / 2, c: [.4, .5, .7], k: STREAK, t: .34 }); if (i % 2) this.marks.add({ x: x + 1, y: y + .04, z, r: .05, g: .7, k: 2, c: [.25, .32, .45], t: .3 }) } }
  burst(x, y, z, n, o) { for (let i = 0; i < n; i++) { const a = rnd(PI), v = rnd(o.v * .4, o.v), u = rnd(o.up ?? 1, (o.up ?? 1) * 2.4); this.sparks.add({ x, y, z, vx: cos(a) * v, vz: sin(a) * v, vy: u, w: 7, d: 1.4, s: .08, t: rnd(.3, .7), k: DOT, ...o.p, r: rnd(3), vr: rnd(6), ...(o.each?.(i) || {}) }) } }
  // ---- something happened
  event(v, N) {
    const S = this.sparks, m = this.marks, y = v.x !== undefined ? this.h(v.x, v.z) : 0, say = (s, k, u = 1.4) => this.pop.push({ say: s, x: v.x, y: y + u, z: v.z, k })
    switch (v.e) {
      case 'hit': { const big = v.big, c = { zap: ZAP, fire: FIRE, wet: [.6, .8, 1.2], sticky: [1.4, 1, .9], bass: BLUE, stink: GREEN, cold: ICE }[v.el] || CREAM; if (v.el === 'fire' || v.el === 'wet' || v.el === 'cold') { if (v.dmg < 4) return } const Y = y + (v.y || .5); S.add({ x: v.x, y: Y + .2, z: v.z, s: big ? .75 : .42, g: 1.6, c: [c[0] * 1.5, c[1] * 1.5, c[2] * 1.5], a: .35, k: STAR, r: rnd(3), t: big ? .2 : .13 }); this.burst(v.x, Y, v.z, big ? 9 : 4, { v: big ? 7 : 4, up: 1.5, p: { c, s: .07 } }); if (!v.el && v.c.id !== 'moth') this.burst(v.x, Y, v.z, big ? 5 : 2, { v: 2.4, up: 1, p: { c: DUST, a: .5, k: PUFF, s: .1, g: .3, w: 1 } }); break }
      case 'clang': S.add({ x: v.x, y: y + 1, z: v.z, s: .6, g: 2, c: [1.6, 1.6, 1.9], k: RING, t: .22 }); this.burst(v.x, y + 1, v.z, 8, { v: 6, up: 2, p: { c: [2, 1.6, .9], s: .05 } }); break
      case 'scared': { const boss = v.c.boss; S.add({ x: v.x, y: y + v.c.r * 2 + .5, z: v.z, vy: 1.2, s: .16, c: CREAM, a: .8, k: STAR, t: .5 }); this.burst(v.x, y + .4, v.z, 6, { v: 2.6, up: .8, p: { c: DUST, a: .5, k: PUFF, s: .2, g: .6, w: .5, t: .6 } }); break }
      case 'bossdown': m.add({ x: v.x, y: y + .08, z: v.z, r: .5, g: 16, k: 2, c: GOLD, t: .7 }); this.burst(v.x, y + 1, v.z, 40, { v: 9, up: 4, p: { c: GOLD, a: .5, k: STAR, s: .16, t: 1.3 } }); this.lightUp(v.x, y + 2, v.z, 14, GOLD, 3); this.E.shake = max(this.E.shake, 1.3); break
      case 'launch': m.add({ x: v.x, y: y + .07, z: v.z, r: .3, g: 7, k: 2, c: [.8, .7, .5], t: .25 }); this.burst(v.x, y + .1, v.z, 5, { v: 3, up: 1, p: { c: DUST, a: .5, k: PUFF, s: .16, g: .5, w: 1 } }); break
      case 'land': this.burst(v.x, y + .1, v.z, 4, { v: 2, up: .5, p: { c: DUST, a: .5, k: PUFF, s: .16, g: .5, w: 1 } }); break
      case 'bowl': S.add({ x: v.x, y: y + .8, z: v.z, s: .6, g: 2, c: GOLD, a: .3, k: STAR, t: .18, r: rnd(3) }); break
      case 'smore': m.add({ x: v.x, y: y + .08, z: v.z, r: .4, g: v.r * 5, k: 2, c: FIRE, t: .22 }); m.add({ x: v.x, y: y + .05, z: v.z, r: v.r * .8, k: 4, c: [.12, .06, .04], a: .7, t: 5, e: random() }); this.burst(v.x, y + .5, v.z, 18, { v: v.r * 4, up: 3, p: { c: [2.6, 1, .25], s: .12 } }); this.burst(v.x, y + .5, v.z, 8, { v: v.r * 3, up: 3, p: { c: [.95, .88, .84], a: 1, k: BALL, s: .09, f: y + .05, t: .9 } }); this.lightUp(v.x, y + 1, v.z, 8, FIRE, 2.4); this.E.shake = max(this.E.shake, .4); break
      case 'boom': { const st = v.kind === 'stink', c = st ? [.9, 1.6, .3] : FIRE; m.add({ x: v.x, y: y + .08, z: v.z, r: .5, g: v.r * 4.5, k: 2, c, t: .28 }); m.add({ x: v.x, y: y + .05, z: v.z, r: v.r * .8, k: 9, c: [0, 0, 0], a: .6, t: 6 }); this.burst(v.x, y + .5, v.z, 26, { v: v.r * 5, up: 4, each: i => ({ c: st ? c : [[2.6, 1, .25], [2.2, .4, .9], [.4, 1.2, 2.4], [1.8, 1.7, .5]][i % 4] }), p: { s: .12, l: 1, t: .8 } }); for (let i = 0; i < 6; i++) S.add({ x: v.x + rnd(v.r * .5), y: y + rnd(.3, 1.2), z: v.z + rnd(v.r * .5), vy: .8, s: .5, g: 1.4, c: st ? GREEN : [.5, .28, .16], a: .45, k: PUFF, t: .8 }); this.lightUp(v.x, y + 1.5, v.z, 12, c, 3); this.E.shake = max(this.E.shake, .8)
        if (v.kind === 'tank') { // the big one: a ball of fire that rolls up and turns to smoke
          for (let i = 0; i < 26; i++) { const a = i * 2.4, q = (i / 26) ** .5, w = rnd(3, 7) * q; S.add({ x: v.x + cos(a) * q, y: y + .5 + (1 - q) * 1.4, z: v.z + sin(a) * q, vx: cos(a) * w, vz: sin(a) * w, vy: 2 + (1 - q) * 5, d: 2.6, s: .6, g: 1.4, c: i % 3 ? [2.6, .72, .12] : [2.8, 1.6, .4], a: .35, k: PUFF, t: rnd(.45, .8) }) }
          for (let i = 0; i < 9; i++) S.add({ x: v.x + rnd(1.2), y: y + 1 + rnd(.6), z: v.z + rnd(1.2), vy: rnd(1.6, 2.8), s: .8, g: 1.1, c: [.13, .12, .14], a: .5, k: PUFF, t: rnd(1, 1.7), wait: .22 }); this.lightUp(v.x, y + 2, v.z, 20, FIRE, 6); this.E.shake = max(this.E.shake, 1.2)
        } break }
      case 'swing': { const k = v.k, c = v.just ? [2.6, 2.2, 1.2] : [1 + k * .7, .92 + .2 * k, .72 - .3 * k], r = HERO.reach * (1.02 + .22 * k) * (1 + N.p.reach); if (v.full) m.add({ x: v.x, y: y + .7, z: v.z, r: r * 1.15, k: 2, c, t: .22 }); else m.add({ x: v.x, y: y + .75, z: v.z, r, k: 11, c, t: .14 + .06 * k, turn: v.a, e: 1.2, hold: 1 }); if (k > .5) this.burst(v.x - cos(v.a) * .4, y + .1, v.z - sin(v.a) * .4, 5, { v: 3, up: .6, p: { c: DUST, a: .5, k: PUFF, s: .16, g: .5, w: .6 } }); if (v.any) { this.E.shake = max(this.E.shake, .08 + .3 * k + (v.just ? .14 : 0)); const X = v.x + cos(v.a) * 1.4, Z = v.z + sin(v.a) * 1.4; S.add({ x: X, y: y + .8, z: Z, s: .5 + .7 * k, g: 2, c: v.just ? [3, 2.6, 1.6] : [2, 1.7, 1.1], a: .3, k: STAR, r: rnd(3), t: .12 + .06 * k }); this.lightUp(X, y + 1, Z, 4 + 3 * k, WARM, .8 + 1.4 * k); if (v.just) { m.add({ x: X, y: y + .1, z: Z, r: .5, g: 12, k: 2, c: [2, 1.6, .8], t: .25 }); this.burst(X, y + .8, Z, 12, { v: 9, up: 2, p: { c: GOLD, k: STREAK, l: 3, s: .05, t: .35 } }) } } break }
      case 'ready': S.add({ x: v.x, y: y + 1.5, z: v.z, s: .3, g: 2.4, c: [2.6, 2.3, 1.5], a: .2, k: STAR, t: .14 }); break
      // the count climbs with the chain, and so does everything about it
      case 'chain': { const n = v.n; if (n < 2) break; this.pop.push({ say: n, x: v.x, y: y + 1.3, z: v.z, k: n >= 10 ? 'chain c3' : n >= 5 ? 'chain c2' : 'chain', n }); m.add({ x: v.x, y: y + .09, z: v.z, r: .3, g: 4 + min(n, 12), k: 2, c: n >= 5 ? GOLD : [1.3, 1.05, .6], t: .2 }); this.E.shake = max(this.E.shake, min(.6, .06 + .045 * n)); break }
      case 'paid': { const n = v.n; if (n < 3) break; this.pop.push({ say: `${n} in a row`, x: v.x, y: y + 2.1, z: v.z, k: n >= 8 ? 'paid big' : 'paid' }); if (n >= 8) { this.lightUp(v.x, y + 2, v.z, 11, GOLD, 2.4); this.burst(v.x, y + .8, v.z, 24, { v: 7, up: 4, p: { c: GOLD, a: .4, k: STAR, s: .12, t: 1 } }) } break }
      case 'bump': { this.burst(v.x, y + .8, v.z, 6, { v: 4.5, up: 1.6, p: { c: CREAM, s: .06 } }); m.add({ x: v.x, y: y + .08, z: v.z, r: .6, g: 5, k: 2, c: [1.2, .95, .55], t: .18 }); break }
      case 'light': this.burst(v.x, y + .5, v.z, 10, { v: 3, up: 2, p: { c: FIRE, s: .1 } }); this.lightUp(v.x, y + 1, v.z, 6, FIRE, 2); break
      case 'roll': this.burst(v.x, y + .5, v.z, 10, { v: 3, up: 1.4, p: { c: SNOW, a: .6, k: PUFF, s: .2, g: .6, w: .6 } }); break
      case 'slick': case 'spill': this.burst(v.x, y + .4, v.z, 7, { v: 3, up: 1.6, p: { c: [.13, .07, .04], a: 1, k: BALL, s: .07, f: y + .04, t: .7 } }); break
      case 'skip': m.add({ x: v.x, y: y + .06, z: v.z, r: .15, g: 2.4, k: 2, c: [.55, .48, .36], t: .2 }); if (v.v > 4) this.burst(v.x, y + .06, v.z, 3, { v: 1.8, up: .5, p: { c: DUST, a: .45, k: PUFF, s: .13, g: .5, w: .8 } }); break
      case 'wall': { this.burst(v.x, y + .6, v.z, 7, { v: 4, up: 1.4, p: { c: DUST, a: .5, k: PUFF, s: .15, g: .6, w: 1 } }); S.add({ x: v.x, y: y + .7, z: v.z, s: .35, g: 2, c: [1.5, 1.3, 1], k: RING, t: .18 }); if (v.van) { this.nudge = min(1, (this.nudge || 0) + v.v / 16); this.E.shake = max(this.E.shake, min(.4, v.v * .025)) } break }
      case 'homer': { const a = atan2(v.z - 1, v.x); this.pop.push({ say: 'Gone', x: v.x * .9, y: y + 2.6, z: v.z * .9, k: 'gone' }); for (let i = 0; i < 3; i++) S.add({ x: v.x + cos(a) * i, y: y + 1.6 + i * 1.3, z: v.z + sin(a) * i, s: .9 - i * .2, g: 2, c: [2.2, 1.7, .7], a: .2, k: STAR, t: .24, wait: i * .07 }); this.burst(v.x, y + .6, v.z, 10, { v: 4, up: 4, p: { c: GOLD, a: .3, k: STAR, s: .1, t: .8 } }); break }
      case 'fizz': case 'puff': this.burst(v.x, y + .5, v.z, 7, { v: 1.8, up: 1.4, p: { c: v.e === 'fizz' ? [.6, .65, .7] : SNOW, a: .4, k: PUFF, s: .2, g: .8, w: -.6 } }); break
      case 'parry': { S.add({ x: v.x, y: y + 1, z: v.z, s: 1.5, g: 4, c: [3, 2.7, 2], a: .2, k: STAR, t: .22 }); m.add({ x: v.x, y: y + .1, z: v.z, r: .6, g: 20, k: 2, c: [2.2, 1.9, 1.1], t: .3 }); this.lightUp(v.x, y + 1.4, v.z, 10, GOLD, 3); this.E.shake = max(this.E.shake, .9); this.burst(v.x, y + 1, v.z, 20, { v: 10, up: 3, p: { c: GOLD, k: STREAK, l: 3, s: .06, t: .5 } }); break }
      case 'bat': S.add({ x: v.x, y: y + .8, z: v.z, s: .6, g: 2, c: [2, 1.8, 1.3], k: STAR, r: rnd(3), t: .14 }); break
      case 'throw': this.burst(v.x, y + .7, v.z, 4, { v: 2, up: .8, p: { c: DUST, a: .5, k: PUFF, s: .1, g: .4 } }); break
      case 'tock': this.burst(v.x, y + .6, v.z, 5, { v: 4, up: 1.4, p: { c: [.6, .55, .48], a: 1, k: BALL, s: .05, f: y + .04 } }); break
      case 'spark': this.burst(v.x, y + 1.2, v.z, 9, { v: 5, up: 1.4, p: { c: ZAP, s: .06, t: .3 } }); this.lightUp(v.x, y + 1.2, v.z, 5, ZAP, 1.3); break
      case 'dash': this.burst(v.x, y + .2, v.z, 7, { v: 2, up: .4, p: { c: DUST, a: .5, k: PUFF, s: .2, g: .7, w: .3 } }); break
      case 'beans': this.burst(v.x, y + .5, v.z, 9, { v: 5, up: .5, p: { c: [.5, .5, .2], a: .3, k: PUFF, s: .3, g: 1, w: 0 } }); break
      case 'down': this.hurt = 1; this.E.shake = max(this.E.shake, .9); this.burst(v.x, y + .8, v.z, 10, { v: 5, up: 2, p: { c: CREAM, s: .1 } }); if (v.why === 'quills') this.burst(v.x, y + .8, v.z, 10, { v: 5, up: 2, p: { c: [.8, .7, .5], a: 1, k: STREAK, s: .03, l: 7, t: .5 } }); break
      case 'horn': for (let i = 0; i < 3; i++) m.add({ x: 0, y: this.h(0, 0) + .1 + i * .01, z: .6, r: .5 + i * 1.2, g: v.r * 2.1, k: 2, c: [1.3 - i * .3, 1 - i * .2, .4], t: .42 }); this.E.shake = max(this.E.shake, .5); break
      case 'zap': { const p = v.pts.map(q => Array.isArray(q) ? [q[0], this.h(q[0], q[2] ?? q[1]) + (q.length > 2 ? q[1] : .5), q[2] ?? q[1]] : [q.x, this.h(q.x, q.z) + (q.y ?? .5), q.z]); this.bolts.zap(p, [1.6, 2.2, 3.4], .13, .24); for (const q of p.slice(1)) this.burst(q[0], q[1], q[2], 4, { v: 4, up: 1.5, p: { c: ZAP, s: .06, t: .3 } }); const q = p[1] || p[0]; this.lightUp(q[0], q[1] + .5, q[2], 6, ZAP, 1.5); break }
      case 'splat': this.burst(v.x, y + .5, v.z, 6, { v: 3, up: 1, p: { c: [.95, .88, .85], a: 1, k: BALL, s: .07, f: y + .04, t: .8 } }); break
      case 'coffee': m.add({ x: v.x, y: y + .05, z: v.z, r: v.r, k: 4, c: COFFEE, a: .75, t: 6, e: random() }); m.add({ x: v.x, y: y + .08, z: v.z, r: .3, g: v.r * 4.5, k: 2, c: [.7, .45, .25], t: .22 }); this.burst(v.x, y + .2, v.z, 16, { v: v.r * 3.2, up: 3.2, p: { c: [.13, .07, .04], a: 1, k: BALL, s: .08, f: y + .04, t: .8 } }); for (let i = 0; i < 4; i++) S.add({ x: v.x + rnd(v.r * .6), y: y + .3, z: v.z + rnd(v.r * .6), vy: .9, s: .35, g: .7, c: [.5, .45, .42], a: .25, k: PUFF, t: .9 }); break
      case 'bass': { const g = v.g, Y = this.h(g.x, g.z); for (let i = 0; i < 2; i++) m.add({ x: g.x, y: Y + .09, z: g.z, r: .4 + i * .7, g: v.r * 3.2, k: 2, c: [.45, .7, 1.5], t: .3 }); for (let i = 0; i < 3; i++) S.add({ x: g.x + rnd(.6), y: Y + .8, z: g.z, vx: rnd(1.2), vy: rnd(1.4, 2.2), vz: rnd(.6), s: .17, r: rnd(.4), c: [.6, .9, 1.7], a: .5, k: NOTE, t: .8 }); break }
      case 'topple': this.burst(v.x, y + .5, v.z, 8, { v: 4, up: 2, p: { c: DUST, s: .08 } }); say('Knocked over', 'bad', 1.9); break
      case 'fixed': case 'upgrade': { const g = v.g, Y = this.h(g.x, g.z), up = v.e === 'upgrade'; m.add({ x: g.x, y: Y + .08, z: g.z, r: .4, g: 6, k: 2, c: up ? GOLD : [.4, 1.3, .5], t: .4 }); this.burst(g.x, Y + .8, g.z, up ? 22 : 8, { v: 3.4, up: 2.5, p: { c: up ? GOLD : [.5, 1.6, .6], a: .3, k: up ? STAR : DOT, s: .1, t: .8 } }); if (up) this.pop.push({ say: `Level ${g.lv}`, x: g.x, y: Y + 2, z: g.z, k: 'gold' }); break }
      case 'steal': { const c = v.c; this.wob = 1; this.pop.push({ say: '-1', x: c.x, y: this.h(c.x, c.z) + 1.6, z: c.z, k: 'bad' }); this.burst(c.x, this.h(c.x, c.z) + .6, c.z, 6, { v: 3, up: 2, p: { c: RED, s: .08 } }); break }
      case 'pickup': this.burst(v.x, y + .5, v.z, 7, { v: 2, up: 2, p: { c: [.7, 1.5, .5], a: .3, k: STAR, s: .09, t: .6 } }); say('+1', 'good', 1.4); break
      case 'cap': S.add({ x: v.x, y: y + .7, z: v.z, vy: 1.4, s: .13, c: GOLD, a: .3, k: STAR, t: .35 }); break
      case 'honk': S.add({ x: v.x, y: y + 1.3, z: v.z, s: .3, g: 2, c: [.6, .5, .32], k: RING, t: .22 }); break
      case 'roar': this.E.shake = max(this.E.shake, 1.1); for (let i = 0; i < 3; i++) m.add({ x: v.x, y: y + .1, z: v.z, r: .5 + i, g: 14, k: 2, c: [1.2, .5, .2], t: .5 }); break
      case 'swat': m.add({ x: v.x, y: y + .08, z: v.z, r: 2.5, k: 8, c: RED, a: .1, t: .55, e: 1 }); break
      case 'freeze': S.add({ x: v.x, y: y + .7, z: v.z, s: .7, g: 1.6, c: ICE, a: .3, k: STAR, t: .22 }); m.add({ x: v.x, y: y + .06, z: v.z, r: .9, k: 0, c: [.3, .5, .75], t: 2 }); this.burst(v.x, y + .6, v.z, 8, { v: 2.4, up: 1, p: { c: ICE, k: STAR, s: .07 } }); break
      case 'shatter': m.add({ x: v.x, y: y + .08, z: v.z, r: .4, g: v.r * 5, k: 2, c: ICE, t: .24 }); this.burst(v.x, y + .6, v.z, 22, { v: v.r * 4.4, up: 3, each: i => ({ s: rnd(.05, .13) }), p: { c: [.8, 1.15, 1.45], a: .9, k: STREAK, l: 1.8, t: .7 } }); this.burst(v.x, y + .4, v.z, 8, { v: 3, up: 1, p: { c: SNOW, a: .5, k: PUFF, s: .25, g: .8, w: .5 } }); this.lightUp(v.x, y + 1, v.z, 7, ICE, 2); this.E.shake = max(this.E.shake, .4); break
      case 'scrap': S.add({ x: v.x, y: y + .8, z: v.z, s: .3, g: 1, c: [.7, 1.5, .5], k: RING, t: .3 }); say('+1', 'good', 1.5); break
      case 'bonk': S.add({ x: v.x, y: y + 1.9, z: v.z, s: .6, g: 2, c: GOLD, a: .3, k: STAR, t: .2 }); say('Helmet', 'good', 2.1); break
      case 'leap': this.burst(v.x, y + .2, v.z, 9, { v: 3, up: .8, p: { c: CHALK, a: .45, k: PUFF, s: .2, g: .6, w: .5 } }); break
      case 'boing': { const Y = y; m.add({ x: v.x, y: Y + .3, z: v.z, r: .4, g: 4, k: 2, c: [1.5, .6, .4], t: .22 }); break }
      case 'twang': S.add({ x: v.x, y: y + .6, z: v.z, s: .3, g: 2.4, c: [.5, 1.6, 1.5], k: RING, t: .22 }); break
      case 'thud': this.E.shake = max(this.E.shake, .22); this.burst(v.x, y + .5, v.z, 7, { v: 5, up: 1.6, p: { c: CHALK, a: .5, k: PUFF, s: .15, g: .6, w: 1 } }); break
      case 'stuck': this.burst(v.x, y + .3, v.z, 5, { v: 2, up: 1, p: { c: DUST, a: .5, k: PUFF, s: .15, g: .5, w: 1 } }); break
      case 'patrol': break
      case 'caught': this.hurt = .6; say(v.n ? `Ticket, ${v.n} caps` : 'Warning', 'bad', 2); break
      case 'slam': case 'toss': this.E.shake = max(this.E.shake, .5); this.burst(v.x, y + .1, v.z, 9, { v: 4, up: 1, p: { c: DUST, a: .5, k: PUFF, s: .25, g: .7, w: .5 } }); break
      case 'rock': this.E.shake = max(this.E.shake, 1.2); this.rock = 1; break
      case 'line': { const L = 34; m.add({ x: v.x + v.dx * 0, y: this.h(0, 0) + .1, z: v.z, r: L / 2, r2: v.w, k: 5, c: [1.5, .4, .12], a: .12, t: v.T + .25, turn: atan2(v.dz, v.dx), e: 12, hold: 4 }); break }
      case 'popcorn': this.burst(v.x, y + .4, v.z, 14, { v: 5, up: 3.4, p: { c: [1, .95, .8], a: 1, k: BALL, s: .08, f: y + .04, t: .9 } }); break
      case 'escaped': S.add({ x: v.x, y: y + .6, z: v.z, s: .5, g: 1, c: RED, k: RING, t: .4 }); break
      case 'bark': for (let i = 0; i < 2; i++) S.add({ x: v.x, y: y + .7, z: v.z, s: .2 + i * .2, g: 2.4, c: [1.2, 1.1, .8], k: RING, t: .22 }); break
      case 'snap': { const g = v.g; this.burst(g.x, this.h(g.x, g.z) + .4, g.z, 6, { v: 3, up: 2, p: { c: CREAM, s: .08 } }); break }
      case 'shoot': { const g = v.g, Y = this.h(g.x, g.z) + 1; this.burst(g.x + cos(g.a) * .4, Y, g.z + sin(g.a) * .4, 4, { v: 1.6, up: .8, p: { c: v.k === 'rocket' ? FIRE : [.8, .75, .7], k: v.k === 'rocket' ? DOT : PUFF, a: v.k === 'rocket' ? 0 : .4, s: .12, g: .3, t: .4 } }); break }
      case 'cake': this.lightUp(0, 2, 3, 20, GOLD, 4); this.burst(COOLER.x, this.h(0, 3) + 1, COOLER.z, 60, { v: 10, up: 5, each: i => ({ c: [[1.8, .5, .9], [.5, 1.4, 1.8], GOLD, [.7, 1.6, .5]][i % 4] }), p: { a: .8, k: BALL, s: .08, t: 1.6 } }); this.E.shake = 1; break
      case 'flare': { const f = this.S.fire; this.burst(f.x, this.h(f.x, f.z) + .6, f.z, 18, { v: 4, up: 3.6, p: { c: FIRE, s: .13, t: .8 } }); break }
    }
  }
}
// the wind off the haul bag
const sh0 = (v, x, y, z) => v.sparks.add({ x, y, z, s: .22, g: .3, c: CHALK, a: .13, k: PUFF, t: .28 })
const t9 = (t, i) => t * 3 + i * 1.7
