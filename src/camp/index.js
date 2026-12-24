// Last Campsite: runs a trip. It takes what you press, moves the rules forward, points the camera and tells the screens what happened.
import * as THREE from 'three'
import { U } from '../world/sky.js'
import { SITES, GEAR, CRITTERS } from './data.js'
import { Run, blank, path, place, good, NIGHTS } from './run.js'
import { site } from './site.js'
import { Camp } from './view.js'
import { Camper } from './camper.js'
import { CampSound } from './sounds.js'
import { Bot } from './bot.js'
const { cos, sin, hypot, atan2, PI, min, max, abs, exp, round, tan } = Math
const STEP = 1 / 60, KEY = 'ev-camp', V3 = THREE.Vector3, damp = (a, b, k, dt) => a + (b - a) * (1 - exp(-k * dt)), clamp = (x, a, b) => min(b, max(a, x)), wait = s => new Promise(r => setTimeout(r, s * 1000))
const DIRS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }
const ACTS = { Space: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash', KeyE: 'horn', KeyQ: 'horn', KeyF: 'horn' }
const BUZZ = { down: 60, steal: 20, horn: 35, boom: 30, homer: 35, parry: 45, bat: 25, bossdown: [40, 50, 90], lost: 120 }   // felt in the hand, on phones that can
const DUSK = 18.75, LIT = 19.6, DARK = 20.9, LATE = 29.3, DAWN = 30.45   // hours, counted on past midnight

export class Game {
  constructor(E, ui, sound) {
    this.E = E; this.ui = ui; this.sound = new CampSound(sound); this.stage = ''; this.keys = {}; this.want = {}; this.stick = this.pan = null; this.mouse = null; this.paused = false; this.focus = new V3(); this.eye = { x: 0, z: 1.5, d: 0 }; this.tick = dt => this.frame(dt); this.load()
  }
  // ---- the save
  load() { try { const d = JSON.parse(localStorage.getItem(KEY)) || {}; this.save = { ...blank(), ...d.save }; this.kept = d.run || null; this.lv = d } catch { this.save = blank(); this.kept = null } }
  store() { try { localStorage.setItem(KEY, JSON.stringify({ save: this.save, run: this.kept })) } catch { /* private window: play on without a save */ } }
  keep() { if (this.stage === 'night' && !this.paused) this.ui.pause() }
  // ---- a trip
  async begin({ kit = 'weekend', hard = 0, resume = false, seed } = {}) {
    const E = this.E; this.camp ??= new Camp(E); this.was = { ref: E.noReflect, fire: [...E.props.fireOn] }
    this.run = resume && this.kept ? Run.unpack(this.kept, this.save) : new Run(kit, { seed: seed ?? (Math.random() * 1e9 | 0), hard, save: this.save })
    this.keys = {}; this.want = {}; this.stick = this.pan = this.mouse = null; this.paused = false; E.on(this.tick); E.keepLens = true
    if (this.run.stage === 'cards' || (this.run.stage === 'map' && this.run.night > 1)) await this.arrive(true); else { if (this.run.stage === 'map') this.run.go(0); await this.arrive() }
  }
  leave() {
    const E = this.E; E.off(this.tick); this.stage = ''; this.camp?.show(false); this.camper?.swap(false); E.busy = false; E.fresh(); E.trample = null; E.sky.lift = 0; E.sky.hour = -1; E.keepLens = false; E.noReflect = this.was?.ref; E.focus = null; E.focusL = null; E.shake = 0; E.shot = null; U.uVan.value.w = 0; this.S = null; this.N = null; this.sound.stop(); this.ui.clear()
    const F = E.props; F.setFire(F.fires.length - 1, 0, -60, 0, 0); this.was?.fire.forEach((k, i) => { if (i < F.fires.length - 1) { const p = F.fires[i]; F.setFire(i, p[0], p[1], p[2], 1) } F.fireOn[i] = k })
  }
  // drive to the next place: a quiet look around (map) or set up camp
  async arrive(quiet) {
    const { E, run } = this, id = quiet ? run.been[run.been.length - 1] || 'camp1' : run.stop.site, S = site(id, E), F = E.props, trip = run
    const N = quiet ? null : run.make(S, 0)
    const ids = new Set(); if (N) { for (const p of N.plan) { if (p.id) ids.add(p.id); if (p.boss) ids.add(p.boss) } for (const c of ['raccoon', ...(run.stop.likes || [])]) ids.add(c); if (ids.has('honk')) ids.add('goose') } await Promise.all([this.camp.load([...ids]), (this.rig ??= Camper.load(E)).then(c => { this.camper = c })]); if (this.run !== trip || !E.listeners.includes(this.tick)) return
    this.S = S; this.N = N; this.vanYaw = 0; this.aim = null // only now: the old place keeps drawing while the new one loads
    this.camp.at(S); this.camp.show(!!N); this.camper.swap(true); this.parkVan(); E.fresh(); this.camp.warm(); this.fireI = S.own ? F.fires.findIndex((p, i) => { const l = S.into(p[0], p[2]); return i < F.fires.length - 1 && hypot(l[0] - S.fire.x, l[1] - S.fire.z) < 2 }) : F.fires.length - 1; F.fireOn.fill(0); this.fireAt = null; this.flame = 0; this.burn(0)
    const [x, z] = S.out(0, 1); this.focus.set(x, S.base, z); E.focus = this.focus; E.trample = [x, z, 7]; E.sky.lift = N?.twist === 'moon' ? 1.35 : 1; E.focusL = { x: 0, z: 1.5 }
    this.h = quiet ? DAWN : DUSK; E.hour = this.h % 24; E.hourGoal = null; this.eye.x = 0; this.eye.z = 1.5; this.eye.d = 0; this.slow = 0; this.halt = 0; this.acc = 0; this.held = null; this.sel = null; this.bot = this.auto ? new Bot(N, this.auto) : null
    if (quiet) { E.setShot(this.look([8.5, 2.4, 10], [0, 1.3, 0], 34), 0); this.stage = run.stage; if (run.stage === 'cards') this.ui.dawn(run); else this.ui.map(run); return }
    place(N); this.ways(); this.stage = 'setup'; this.stageT = 0; this.kept = run.pack(); this.store(); E.setShot(this.look([7.2, 1.7, 9.4], [.3, 1.35, 0], 34), 0); this.ui.arrive(run, N); this.sound.scene('setup'); this.lookT = 1.7
  }
  parkVan() { const { E, S } = this, v = E.van, [x, z] = S.out(0, 0), a = S.yaw + PI / 2 - this.vanYaw; E.park(x, z, a); v.setPieces(null); v.explode(0); v.bedMode('day'); v.shutInside(); for (const p of ['Door_L', 'Door_R', 'Tailgate']) v.set(p, 0); v.set('PopTop', 1); v.set('Slider', 1); v.snap(); v.steer = 0; v.lamps.head = 0; v.lamps.brake = 0; v.lamps.led = 1 }
  burn(k) { if (abs(k - (this.fireAt ?? -1)) < .01) return; this.fireAt = k; const { S, E } = this, f = S.fire, [x, z] = S.out(f.x, f.z), p = E.props.fires[this.fireI]; if (S.own) E.props.setFire(this.fireI, p[0], p[1], p[2], k); else E.props.setFire(this.fireI, x, S.h(f.x, f.z) + .12, z, k) }
  ways() { const N = this.N; this.paths = N.trails.map((_, i) => { const p = path(N, i); return p.filter((_, k) => k % 3 === 1 && k < p.length - 1).map(([x, z], k) => { const q = p[k * 3 + 2] || p[p.length - 1], b = p[k * 3 + 1]; return [x, z, atan2(b[1] - q[1], b[0] - q[0])] }) }) }
  turn() { if (this.stage !== 'setup') return; const N = this.N; N.vanYaw = this.vanYaw = (this.vanYaw + PI / 4) % (PI * 2); N.grid(); this.parkVan(); const off = N.gear.filter(g => !good(N, g.x, g.z, g)); if (off.length) place(N, off); this.ways(); this.sound.play('turn') }
  light() { if (this.stage !== 'setup') return; this.stage = 'light'; this.held = this.sel = null; this.stageT = 0; this.sound.play('match'); this.sound.scene('night'); this.ui.night(this.run, this.N) }
  over() {
    const { run, N } = this; this.stage = 'after'; this.stageT = 0; run.finish(N); this.stick = this.pan = null; const lost = N.over === 'lost'; this.ui.over(N, lost); this.sound.scene(lost ? 'lost' : 'dawn')
    const T = lost ? 2.6 : 3.4; clearTimeout(this.later); this.later = setTimeout(() => this.results(), T * 1000)
  }
  results() { const { run } = this; if (!this.stage) return; if (run.stage === 'cards') { this.stage = 'cards'; this.kept = run.pack(); this.store(); this.ui.dawn(run) } else { const fresh = run.settle(this.save); this.kept = null; this.store(); this.stage = 'end'; this.ui.end(run, fresh, this.save) } }
  take(i) { const { run } = this, ok = run.take(i); if (ok) { this.sound.play('card'); this.carded() } return ok }
  skip() { this.run.next(); this.carded() }
  carded() { const { run } = this; this.kept = run.pack(); this.store(); if (run.stage === 'map') { this.stage = 'map'; this.ui.map(run) } else this.ui.dawn(run) }
  async go(i) { const { E, run } = this; if (this.busy) return; this.busy = true; run.go(i); this.sound.play('drive'); E.fadeGoal = 1; await wait(.7); this.ui.close(); await this.arrive(); E.fade = 1; E.fadeGoal = 0; this.busy = false }
  // ---- what you press
  key(e, down) {
    const c = e.code; if (!down) { this.keys[c] = false; return } if (e.metaKey || e.ctrlKey || e.altKey) return
    if (this.ui.blocked()) { if ((c === 'Escape' || c === 'KeyP') && this.paused) { e.preventDefault(); this.ui.resume() } return }
    if (DIRS[c]) { this.keys[c] = true; e.preventDefault(); return } if (e.repeat) return
    if (ACTS[c] && this.stage === 'night') { this.want[ACTS[c]] = true; e.preventDefault() } else if (c === 'Escape' || c === 'KeyP') { e.preventDefault(); this.ui.pause() }
    else if (c === 'KeyR') this.best(); else if (this.stage === 'setup') { if (c === 'Enter' || c === 'Space') { e.preventDefault(); this.light() } if (c === 'KeyT') this.turn() }
  }
  tap(act) { if (this.stage === 'night') this.want[act] = true }
  // the gear the upgrade button is for: the closest one you can pay for, or the closest one while you save up. It holds on a little so it doesn't flip under a thumb
  near() {
    const { N } = this, h = N.hero, d = g => hypot(g.x - h.x, g.z - h.z) - (g === this.aim ? 1.3 : 0), l = N.gear.filter(g => N.cost(g) < Infinity), can = l.filter(g => N.cost(g) <= N.caps)
    return this.aim = (can.length ? can : l).reduce((a, b) => !a || d(b) < d(a) ? b : a, null)
  }
  best() { const { N } = this; if (!N || !this.playing()) return; const g = this.near(); if (g && !this.buy(g)) this.sound.play('no') }
  buy(g) { if (this.N?.upgrade(g)) { if (this.stage === 'setup') this.drain(); return true } return false }
  playing() { return this.stage === 'night' || this.stage === 'setup' || this.stage === 'light' }
  // the ground under a finger, in camp meters
  ground(px, py) {
    const { E, S } = this, c = E.cam, o = c.position, d = new V3(px / E.w * 2 - 1, 1 - py / E.h * 2, .5).unproject(c).sub(o).normalize(); let y = S.base, l = [0, 0]; if (d.y > -.02) return null
    for (let i = 0; i < 3; i++) { const t = (y - o.y) / d.y; l = S.into(o.x + d.x * t, o.z + d.z * t); y = S.h(l[0], l[1]) } return l
  }
  project(x, y, z) { const { E, S } = this, [X, Z] = S.out(x, z), v = this._v ??= new V3(); v.set(X, y, Z).project(E.cam); return { x: (v.x + 1) / 2 * E.w, y: (1 - v.y) / 2 * E.h, off: v.z > 1 } }
  down(e) {
    if (this.ui.blocked()) return; const touch = e.pointerType !== 'mouse', id = e.pointerId, x = e.clientX, y = e.clientY
    if (this.stage === 'setup') { const r = touch ? 46 : 38; let b = null, bs = r; for (const g of this.N.gear) { const p = this.project(g.x, this.camp.h(g.x, g.z) + .6, g.z), d = hypot(p.x - x, p.y - y); if (d < bs) { bs = d; b = g } } this.sel = b; if (b) { const l = this.ground(x, y); this.held = { g: b, id, x0: b.x, z0: b.z, dx: b.x - l[0], dz: b.z - l[1], touch, moved: false, sx: x, sy: y }; this.sound.play('lift') } this.ui.gear(b); return }
    if (this.stage !== 'night') return
    // left thumb walks, right thumb is the pan: press to wind up, drag to aim, let go to swing. With a mouse the pan points at the cursor
    if (touch) { if (x < this.E.w * .5) this.stick ??= { id, x0: x, y0: y, x, y }; else this.pan ??= { id, x0: x, y0: y, x, y, t: performance.now() } } else if (e.button === 2) this.want.dash = true; else this.pan = { id, mouse: 1, t: performance.now() }
  }
  move(e) {
    const id = e.pointerId, x = e.clientX, y = e.clientY, h = this.held
    if (h && h.id === id) { if (!h.moved && hypot(x - h.sx, y - h.sy) < 7) return; h.moved = true; if (h.touch) h.up = min(48, (h.up || 0) + 6); const l = this.ground(x, y - (h.up || 0)); if (!l) return; h.g.x = l[0] + h.dx; h.g.z = l[1] + h.dz; h.bad = !good(this.N, h.g.x, h.g.z, h.g); if (h.g.id === 'dog') { h.g.px = h.g.x; h.g.pz = h.g.z } return }
    const s = this.stick; if (s && s.id === id) { s.x = x; s.y = y; const d = hypot(x - s.x0, y - s.y0), R = 58; if (d > R) { s.x0 = x - (x - s.x0) / d * R; s.y0 = y - (y - s.y0) / d * R } } const q = this.pan; if (q && q.id === id && !q.mouse) { q.x = x; q.y = y; const d = hypot(x - q.x0, y - q.y0), R = 64; if (d > R) { q.x0 = x - (x - q.x0) / d * R; q.y0 = y - (y - q.y0) / d * R } } if (e.pointerType === 'mouse') this.mouse = { x, y }
  }
  up(e) {
    const id = e.pointerId, h = this.held; if (h && h.id === id) { if (h.bad) { h.g.x = h.x0; h.g.z = h.z0; if (h.g.id === 'dog') { h.g.px = h.g.x; h.g.pz = h.g.z } this.sound.play('no') } else if (h.moved) this.sound.play('set'); this.held = null; return }
    if (this.stick?.id === id) this.stick = null; if (this.pan?.id === id) { if (!this.pan.seen) this.want.tap = true; this.pan = null }
  }
  input() {
    const { N, want } = this, o = { x: 0, z: 0, ...want }; this.want = {}
    if (this.bot) return this.bot.input(STEP)
    for (const k in DIRS) if (this.keys[k]) { o.x += DIRS[k][0]; o.z += DIRS[k][1] }
    const s = this.stick, q = this.pan, m = this.mouse; if (s) { const dx = s.x - s.x0, dy = s.y - s.y0, d = hypot(dx, dy); if (d > 7) { const k = min(1, (d - 7) / 26); o.x += dx / d * k; o.z += dy / d * k } }
    if (q) { q.seen = 1; o.hold = true } else if (this.keys.KeyJ) o.hold = true
    if (q && !q.mouse) { const dx = q.x - q.x0, dy = q.y - q.y0, d = hypot(dx, dy); if (d > 14) { o.ax = dx / d; o.az = dy / d; this.last = [o.ax, o.az] } else this.last = null }
    else if (this.last && !m) { [o.ax, o.az] = this.last; this.last = null }
    else if (m && !this.keys.KeyJ) { const l = this.ground(m.x, m.y); if (l) { o.ax = l[0] - N.hero.x; o.az = l[1] - N.hero.z } }
    const l = hypot(o.x, o.z); if (l > 1) { o.x /= l; o.z /= l } return o
  }
  // ---- things that happened
  drain() {
    const { N, camp } = this, list = N.events.splice(0); for (const v of list) {
      camp.event(v, N); this.sound.event(v, N); this.ui.event(v, N); if (BUZZ[v.e] && matchMedia('(pointer: coarse)').matches) navigator.vibrate?.(BUZZ[v.e])
      if (v.e === 'swing' && v.any) this.halt = max(this.halt, .02 + .05 * v.k + (v.just ? .03 : 0)); if (v.e === 'swing' && v.any > 2 && v.k > .5) this.slow = max(this.slow, .22); if (v.e === 'parry') { this.halt = .11; this.slow = max(this.slow, .25) } if (v.e === 'boom') { this.halt = max(this.halt, v.kind === 'tank' ? .09 : .05); if (v.kind === 'tank') this.slow = max(this.slow, .35) } if (v.e === 'chain' && v.n >= 5) this.slow = max(this.slow, v.n % 5 ? 0 : .16); if (v.e === 'bossdown') { this.slow = 1.5; this.halt = .12 } if (v.e === 'down') this.halt = .09; if (v.e === 'dawn') this.slow = .8
      if (v.e === 'boss') this.ui.meet(v.c.id)
    }
  }
  frame(dt) {
    const { E, N, S, camp } = this; if (!S) return; const still = this.paused; E.busy = this.stage === 'night' && !still; this.stageT = (this.stageT || 0) + dt; let run = 0
    if (E.tier.name !== 'high') E.noReflect = this.stage === 'night' || this.stage === 'light' || (this.stage === 'setup' && this.stageT > 5) // the lake only mirrors while there is time to look at it
    if (this.stage === 'light') { this.flame = min(1, this.stageT / 1.1); if (this.stageT > 1.5) { this.stage = 'night'; this.stageT = 0; this.acc = 0; this.want = {} } }
    if (this.stage === 'night' && !still) {
      let k = 1; if (this.halt > 0) { this.halt -= dt; k = .06 } if (this.slow > 0) { this.slow -= dt; k *= .32 }
      // the world holds its breath while you take aim, as long as there is somebody to aim at
      const w = N.hero.wind, by = w > 0 && w < N.full1 + .3 && N.critters.some(c => N.live(c) && c.y < 2.2 && hypot(c.x - N.hero.x, c.z - N.hero.z) < 5); this.calm = damp(this.calm || 0, by ? 1 : 0, by ? 16 : 30, dt); k *= 1 - .45 * this.calm; run = dt * k; this.acc = min(this.acc + run, STEP * 5)
      while (this.acc >= STEP) { this.acc -= STEP; N.step(STEP, this.input()); if (N.over) break } this.drain(); if (N.over) this.over()
    } else if (N && this.stage === 'after') this.slow = 0
    // the night goes by in the sky
    const u = N ? clamp(N.clock / (N.length + 8), 0, 1) : 0, goal = this.stage === 'setup' ? DUSK : this.stage === 'light' ? LIT : this.stage === 'night' ? DARK + (LATE - DARK) * u : N && N.over === 'lost' ? this.h : DAWN; this.h = damp(this.h, goal, this.stage === 'night' ? .9 : 1.3, still ? 0 : dt); E.hour = this.h % 24
    if (this.stage === 'after' || this.stage === 'cards') this.flame = damp(this.flame, N?.over === 'lost' ? .12 : .3, .8, dt); this.burn(round(this.flame * 50) / 50)
    if (!N) return
    if (this.lookT > 0) { this.lookT -= dt; if (this.lookT <= 0) E.setShot((q, d) => this.shot(q, d), this.fast ? 0 : 2.1) }
    const v = E.van; v.lamps.head = N.beam > 0 ? 1 : 0; v.lamps.led = N.dark ? 0 : 1; camp.nudge = damp(camp.nudge || 0, 0, 5, dt); camp.rock = max(0, (camp.rock || 0) - dt * .7); const r = this.rock = max(damp(this.rock || 0, camp.rock ? 1 : 0, 9, dt), camp.nudge * .55); v.body.rotation.x = sin(E.t * 17) * .035 * r; v.body.position.y = abs(sin(E.t * 17)) * .03 * r
    const h = N.hero, [hx, hz] = S.out(h.x, h.z), vu = U.uVan.value; vu.set(hx, camp.h(h.x, h.z) + 1, hz, 1)
    const g = this.held?.g, a = this.stage === 'after' ? dt : run; camp.draw(N, still ? 0 : this.stage === 'night' ? a : dt, { setup: this.stage === 'setup', held: g, ring: g || this.sel, bad: this.held?.bad, paths: this.stage === 'setup' ? this.paths : null, fire: this.flame, peek: this.stage === 'after' && N.over === 'lost' })
    this.sound.update(dt, this); this.ui.frame(dt, this)
  }
  // ---- the camera. Shots are given in camp meters
  put(q, p, t, fov) { const { S } = this, a = S.out(p[0], p[2]), b = S.out(t[0], t[2]); q.p.set(a[0], S.base + p[1], a[1]); q.t.set(b[0], S.base + t[1], b[1]); q.fov = fov }
  look(p, t, fov) { let k = 0; const tall = innerHeight > innerWidth; return (q, dt) => { k += dt; const a = k * .02; this.put(q, [(p[0] * cos(a) - p[2] * sin(a)) * (tall ? 1.35 : 1), p[1] * (tall ? 1.5 : 1), (p[2] * cos(a) + p[0] * sin(a)) * (tall ? 1.35 : 1)], [t[0], t[1] + (tall ? .6 : 0), t[2]], fov * (tall ? 1.35 : 1)) } }
  shot(q, dt) {
    const { E, N, S, eye } = this, asp = E.w / E.h, tall = clamp((1.15 - asp) / .55, 0, 1), h = N.hero, set = this.stage === 'setup' || this.stage === 'light', end = this.stage === 'after' || this.stage === 'cards' || this.stage === 'map' || this.stage === 'end'
    const W = h.wind > 0, lk = W && !set ? min(1, h.wind / N.full1) : 0, L = this.lead ??= { x: 0, z: 0, t: 0 }; if (W) { L.t = .75; L.x = cos(h.aim); L.z = sin(h.aim) } else if (dt && !still(this)) L.t -= dt; const lead = !set && L.t > 0 ? 1.2 + 1.5 * tall : 0
    const kx = set ? 0 : .5 + .44 * tall, kz = set ? 0 : .42 + .42 * tall, D = (20.5 + 4.2 * tall) * (1 + .05 * lk) * (set ? 1.04 + .3 * tall : end ? .72 + .2 * tall : 1), P = end ? .5 : .87 - .05 * tall, fov = 34 + 9 * tall
    const tx = end ? 0 : h.x * kx + (set ? 0 : h.vx * .34 + L.x * lead), tz = end ? .8 : 1.1 + (h.z - 1.1) * kz + (set ? 0 : h.vz * .15 + L.z * lead * .8) + (set ? .6 + 2.4 * tall : end ? 0 : 1.5 * tall), k = still(this) ? 0 : dt
    eye.d = eye.d ? damp(eye.d, D, 1.4, k) : D; eye.p = eye.p && !this.fast ? damp(eye.p, P, 1.4, k) : P; eye.x = damp(eye.x, tx, 3.4, k); eye.z = damp(eye.z, tz, 3.4, k); eye.y = damp(eye.y ?? 0, S.h(eye.x, eye.z) - S.base, 3, k)
    this.E.focusL.x = eye.x; this.E.focusL.z = eye.z; this.put(q, [eye.x, eye.y + .8 + sin(eye.p) * eye.d, eye.z + cos(eye.p) * eye.d], [eye.x, eye.y + .8, eye.z], fov)
  }
  // ---- for tests: play ahead without drawing. skill 0 to 1, or an input function
  advance(sec, skill = .8, until) {
    const N = this.N; if (this.stage === 'setup') { this.stage = 'night'; this.flame = 1; this.stageT = 0; this.ui.night(this.run, N) } if (this.lookT > 0) { this.lookT = 0; this.E.setShot((q, d) => this.shot(q, d), 0) }
    const bot = typeof skill === 'function' ? { input: skill } : this._bot?.N === N ? this._bot : this._bot = new Bot(N, skill), n = sec * 60 | 0; let stop = false; this.fast = true
    for (let i = 0; i < n && !N.over && !stop; i++) { N.step(STEP, bot.input(STEP)); stop = until?.(N); if (i < n - 45 && !stop) { for (const v of N.events) this.ui.event(v, N, true); N.events.length = 0 } else { this.drain(); this.camp.draw(N, STEP, { fire: 1 }) } }
    const u = clamp(N.clock / (N.length + 8), 0, 1); this.h = DARK + (LATE - DARK) * u; for (let i = 0; i < 60; i++) this.shot({ p: new V3(), t: new V3() }, .05); this.halt = this.slow = 0; if (N.over && this.stage === 'night') { this.drain(); this.over() } this.fast = false; return { t: N.t, clock: N.clock, over: N.over, food: N.food, critters: N.critters.length, caps: N.caps, power: N.power }
  }
}
const still = g => g.paused
