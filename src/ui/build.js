// What is inside: the shell as a drawing, the camper as real things you can pull out.
import { Vector3 } from 'three';
import { PIECES } from '../van/van.js';
import { U } from '../world/sky.js';
import { $, el, press, narrow } from './dom.js';
import { clamp, damp, ease } from '../engine.js';
const smooth = t => t * t * (3 - 2 * t);
const INK = '#1f1b14', PARTS = {
  bed: ['The bed', '1885 × 1175 mm', 'A bench under the window by day. At night the deck slides out and the backrests drop in to fill it.', { yaw: -2.0, pitch: .34 }, ['bed', 'Make the bed', 'Back to a bench']], kitchen: ['The kitchen', 'Sink, 300 × 250 × 150 mm', 'A steel sink over three 12 litre cans, two fresh and one grey. One deep drawer holds the pots. Red linoleum on birch ply.', { yaw: -1.15, pitch: .30 }, ['drawer', 'Open the drawer', 'Shut the drawer']],
  fridge: ['The fridge', '569 × 420 × 342 mm', 'A 25 litre Dometic CFX3 on a slide, low down and facing the side door.', { yaw: -1.25, pitch: .34 }, ['fridgelid', 'Open it', 'Shut it']], power: ['The power', '200 Ah, 12 volt', 'One lithium battery, a fuse block and an inverter, with chargers for a wall plug and for the engine.', { yaw: -1.1, pitch: .22, near: .78 }, ['power', 'Open the panel', 'Shut the panel']],
  heat: ['The heater', '2 kW, gasoline', 'It runs off the van\u2019s own tank and lives under the bench.', { yaw: -1.2, pitch: .3 }], storage: ['The closets', 'Birch ply, three doors', 'Jackets in the first, shelves in the second. The tall one at the back takes shoes, laundry and rope.', { yaw: -1.2, pitch: .16 }, ['closets', 'Open the doors', 'Shut the doors']],
  desk: ['The desk', 'Two oak leaves', 'It folds out of the counter. Turn the passenger seat around and sit down.', { yaw: -.9, pitch: .34 }, ['desk', 'Fold it out', 'Fold it away']], lights: ['The lights', 'Warm LED', 'Strips along both walls and two small lamps to read by.', { yaw: -1.3, pitch: .2 }],
  floor: ['The floor', '2440 × 1670 mm', 'Vinyl plank over foam and birch ply, cut round the wheel arches.', { yaw: -1.1, pitch: .8 }], carrier: ['The ski rack', 'Fits the hitch', 'Skis stand on the back and swing aside for the tailgate.', { yaw: 2.6, pitch: .25 }],
};
export class Build {
  constructor(app) {
    this.app = app; this.van = app.E.van; this.k = 0; this.goal = 0; this.cur = null; this.out = {}; this.amt = 0; const ul = $('#build .parts'); this.b = {};
    for (const [k, p] of Object.entries(PARTS)) { const b = this.b[k] = el('button', { textContent: p[0].replace('The ', '').replace(/^./, c => c.toUpperCase()), on: { click: () => { app.sound.play('click'); this.pick(this.cur === k ? null : k); } } }); press(b, false); ul.append(el('li', {}, b)); }
    this.words = $('#build .about'); this.r = $('#pull'); this.r.addEventListener('input', () => { this.goal = +this.r.value; this.touched = true; }); this.e = $('#empty'); this.e.addEventListener('click', () => { app.sound.play('click'); if (this.cur) this.pick(null); else this.empty(!this.bare); }); this.o = $('#open'); this.o.addEventListener('click', () => { const a = PARTS[this.cur]?.[4]; if (!a) return; const on = !this.isOpen(a[0]); app.sound.play(/drawer|bed|lid/.test(a[0]) ? 'slide' : 'door'); for (const c of this.ctl(a[0])) this.van.set(c, on); if (a[0] === 'fridgelid' && !on) this.van.set('fridge', 0); this.say(); }); app.E.on(dt => this.tick(dt));
  }
  ctl(a) { return a === 'closets' ? ['closet1', 'closet2', 'closet3'] : [a]; }
  isOpen(a) { return this.van.goal[this.ctl(a)[0]] > .5; }
  say() { const a = PARTS[this.cur]?.[4]; this.o.hidden = !a; if (a) this.o.textContent = a[this.isOpen(a[0]) ? 2 : 1]; }
  text(k) { this.cur === k && this.say(); const p = PARTS[k]; $('#build').classList.toggle('one', !!p); this.e.textContent = p ? 'See them all' : this.bare ? 'Put it all back' : 'Show it empty'; $('#build h2').textContent = p ? p[0] : this.bare ? 'Empty' : 'The camper'; $('#build .size').textContent = p ? p[1] : this.bare ? 'Before any of it' : 'Ten pieces'; $('#build .what').textContent = p ? p[2] : this.bare ? 'A bare van, and all the room there is to work with.' : 'Everything that turns a plain van into somewhere to live.'; this.app.frame(); }
  pick(k) {
    if (k && this.bare) this.empty(false); if (k !== this.cur) this.van.shutInside(); this.cur = k; for (const [n, b] of Object.entries(this.b)) press(b, n === k); this.text(k); const o = this.app.orbit; if (k) { this.b[k].scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); const p = PARTS[k][3], h = this.van.float(k, null); this.at = h.c.clone().add(new Vector3(...PIECES[k].off)); o.look({ yaw: p.yaw, pitch: p.pitch, d: this.dist(h.size, p), t: this.at.toArray() }); } else o.look(this.rest());
  }
  // pointing at a piece in the picture marks its name in the list; a press picks it, and once picked, works its doors and drawers
  hint(k) { if (k === this.hinted) return; this.b[this.hinted]?.classList.remove('hint'); this.b[k]?.classList.add('hint'); this.hinted = k; }
  tap(p) { const k = p?.piece || null; if (k && k === this.cur) { if (p.act) { this.app.view.press(p.act); this.say(); } } else if (k || this.cur) { this.app.sound.play('click'); this.pick(k); } }
  // on a phone the words sit under the picture, and the picture has what is left above them
  top() { return this.words.getBoundingClientRect().top; }
  // stand back far enough that the piece fills about three fifths of the free part of the screen
  dist(b, p) { const n = narrow(), asp = innerWidth / innerHeight, T = Math.tan(16 * Math.PI / 180) * (asp < 1.25 ? Math.min(2.1, 1.25 / asp) ** .8 : 1), w = b.x * Math.abs(Math.cos(p.yaw)) + b.z * Math.abs(Math.sin(p.yaw)), t = b.x * Math.abs(Math.sin(p.yaw)) + b.z * Math.abs(Math.cos(p.yaw)); return clamp(Math.max(b.y / (n ? clamp((this.top() - 60) / innerHeight, .25, .6) : .85), w / (n ? .92 : .70) / asp) / (2 * T * .60) * (p.near || 1) + t / 2, n ? 3.3 : 3.5, 9); }
  fit() { return narrow() ? 1 : clamp(1.75 / (innerWidth / innerHeight), 1, 2.4); } // squarer windows step back
  rest() { const n = narrow(); return { yaw: -.95, pitch: .34, d: n ? 11.4 * clamp(.64 * innerHeight / innerWidth, 1, 1.4) : 9.3 * this.fit(), t: n ? [0, 1.5, -1] : [0, 1.15, -.2] }; }
  empty(on) { this.van.shutInside(); this.bare = on; if (on && this.cur) { this.cur = null; for (const b of Object.values(this.b)) press(b, false); this.app.orbit.look(this.rest()); } this.goal = on ? 0 : +this.r.value; if (!on) this.van.setPieces(null); this.text(this.cur); }
  // draw all of it once behind the loading screen, so that coming here later has nothing left to build
  async rehearse() {
    const { E, orbit } = this.app, v = this.van, S = E.studio; S.set(true); v.air = .8; v.explode(1); v.sweep.value = v.sweepV.value = -3.1; orbit.look(this.rest(), true); await E.warm(); E.frame(0);
    S.set(false); v.air = 0; v.explode(0); v.sweep.value = v.sweepV.value = 9; E.post.lrt.dispose(); E.post.lrt = null;
  }
  // seated: coming from a seat inside, so the camera moves behind the paper. now: the page opens here, on paper already
  enter(seated, now) {
    const { E, orbit } = this.app, v = this.van; this.on = true; this.seated = seated; if (now) { this.w = 1; this.sheet = 9; orbit.look(this.rest(), true); } this.bare = false; this.cur = null; for (const b of Object.values(this.b)) press(b, false); this.k = 0; this.goal = 1; this.r.value = 1; this.text(null); for (const p of ['Door_L', 'Door_R', 'Slider', 'Tailgate', 'PopTop']) v.set(p, 0); v.shutInside(); this.lens = E.offset; orbit.lim.d = [2.4, 14]; orbit.look(this.rest());
    v.lamps.head = v.lamps.hazard = 0; v.lamps.led = 1;
  }
  leave() { const { E, orbit } = this.app, v = this.van; this.on = false; this.cur = null; v.shutInside(); v.setPieces(null); orbit.lim.d = [2.6, 14]; }
  // a sheet of paper closes in, the valley is swapped for the studio behind it, and it lifts off a drawing of the van with the real camper inside.
  // the swap can hold the screen up for a moment, so it waits until the whole sheet has been seen, and the sheet stays until the studio has been drawn
  tick(dt) {
    const v = this.van, { E } = this.app, S = E.studio, o = E.post.out.uniforms, M = U.uMist.value; if (!this.on && !this.dirty) return; this.dirty = true;
    const there = this.on === S.on; if (there && this.sheet > 0) this.sheet--; else this.w = clamp((this.w || 0) + dt * (there ? -1.6 : 1.9));
    if (!there && this.w >= 1 && (this.sheet = (this.sheet || 0) + 1) > 2) { this.sheet = 3; S.set(this.on); if (this.seated) { this.app.orbit.sit(null); this.app.orbit.look(this.rest(), true); E.setShot(this.app.orbit.shot(E), 0); E.offset = [...E.offsetGoal]; this.seated = false; } v.explode(this.k = 0); this.amt = 0; o.uLineC.value.set(INK); o.uFillC.value.set('#8d8069'); o.uFill.value = .13; }
    const r = v.root.position, c = 1 - this.w, near = S.on || this.seated, fire = E.props, from = near ? 0 : .35; o.uWash.value = smooth(clamp((this.w - from) / (1 - from))); U.uMistCol.value.copy(S.paper).multiplyScalar(.86 / E.sky.exposure); M.set(r.x, r.z, .001 + 50 * c * c, near ? 0 : clamp(this.w * 4));
    v.contact.value = S.on ? 1 : clamp(1 - this.w * 1.6); for (const q of [fire.flame, fire.embers]) q.material.uniforms.uOn.value = clamp(1 - this.w * 2.2); // the mist can't reach these
    if (!this.on && !S.on && this.w <= 0) { this.dirty = false; M.w = 0; v.air = 0; v.explode(0); for (const p in this.out) this.out[p] = 0; return; }
    v.air = S.on ? .8 : 0; // with the shell only drawn, daylight reaches everything
    this.amt = damp(this.amt, S.on && this.on ? 1 : 0, 2.2, dt); const a = ease(clamp(this.amt * 1.04)); v.sweep.value = v.sweepV.value = S.on ? 2.7 - a * 5.8 : 9; this.k = damp(this.k, S.on && this.on && this.amt > .5 ? this.goal : 0, 3.6, dt); if (this.bare && this.k < .03 && S.on && v.has('bed')) v.setPieces(new Set());
    const t = this._v ??= new Vector3(); for (const [p, d] of Object.entries(PIECES)) { const want = this.on && this.cur ? (p === this.cur ? 1 : 0) : this.k; const o = this.out[p] = damp(this.out[p] || 0, want, 5, dt); v.float(p, o > .002 ? t.fromArray(d.off).multiplyScalar(ease(clamp(o))) : null); }
  }
}
