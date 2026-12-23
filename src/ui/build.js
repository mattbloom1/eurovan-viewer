// What is inside: the shell as a drawing, the camper as real things you can pull out.
import { Vector3 } from 'three';
import { PIECES } from '../van/van.js';
import { U } from '../world/sky.js';
import { $, el, press } from './dom.js';
import { clamp, damp, ease } from '../engine.js';
const INK = '#1f1b14', PARTS = {
  bed: ['The bed', '1892 × 1172 mm', 'Two foam halves on a slatted deck. By day they stack into a bench with backrests.', { yaw: -2.0, pitch: .34, d: 5.4 }], kitchen: ['The kitchen', 'Sink, 300 × 250 × 160 mm', 'A small steel sink over three 12 litre cans. Two carry fresh water, one catches grey.', { yaw: -1.15, pitch: .26, d: 4.4 }], fridge: ['The fridge', '569 × 420 × 342 mm', 'A Dometic CFX3 25. It holds 25 litres and runs from the house battery.', { yaw: -1.25, pitch: .2, d: 4.0 }],
  power: ['The power', '206 Ah, 12 volt', 'One lithium battery with an inverter, a fuse block, a wall charger and a charger that runs off the engine.', { yaw: 1.1, pitch: .3, d: 5.2 }], heat: ['The heater', '2 kW, diesel', 'It sips from the fuel tank and keeps a cold night out.', { yaw: -2.0, pitch: .2, d: 4.6 }], storage: ['The cupboards', 'Birch ply', 'Overhead lockers and a tall closet behind the driver.', { yaw: -1.2, pitch: .16, d: 5.6 }],
  desk: ['The desk', 'Folds away', 'Turn the passenger seat around, lift the leaf, and it is an office.', { yaw: -.9, pitch: .34, d: 5.0 }], lights: ['The lights', 'Warm LED', 'Strips along both walls, with small lamps for reading.', { yaw: -1.3, pitch: .2, d: 6.0 }], floor: ['The floor', '2479 × 1450 mm', 'Oak-look vinyl plank, 7 mm thick.', { yaw: -1.1, pitch: .8, d: 6.0 }], carrier: ['The hitch tray', '1500 × 300 mm', 'Muddy boots and firewood stay outside.', { yaw: 2.6, pitch: .25, d: 5.2 }],
};
export class Build {
  constructor(app) {
    this.app = app; this.van = app.E.van; this.k = 0; this.goal = 0; this.cur = null; this.out = {}; this.amt = 0; const ul = $('#build .parts'); this.b = {};
    for (const [k, p] of Object.entries(PARTS)) { const b = this.b[k] = el('button', { textContent: p[0].replace('The ', '').replace(/^./, c => c.toUpperCase()), on: { click: () => { app.sound.play('click'); this.pick(this.cur === k ? null : k); } } }); press(b, false); ul.append(el('li', {}, b)); }
    this.r = $('#pull'); this.r.addEventListener('input', () => { this.goal = +this.r.value; this.touched = true; }); this.e = $('#empty'); this.e.addEventListener('click', () => { app.sound.play('click'); this.empty(!this.bare); }); app.E.on(dt => this.tick(dt));
  }
  text(k) { const p = PARTS[k]; $('#build h2').textContent = p ? p[0] : this.bare ? 'Empty' : 'The build'; $('#build .size').textContent = p ? p[1] : this.bare ? 'Before any of it' : 'Ten pieces'; $('#build .what').textContent = p ? p[2] : this.bare ? 'A bare van, and all the room there is to work with.' : 'Everything that turns the van into a camper. Pick one, or slide them back into place.'; }
  pick(k) {
    if (k && this.bare) this.empty(false); this.cur = k; for (const [n, b] of Object.entries(this.b)) press(b, n === k); this.text(k); const o = this.app.orbit, narrow = innerWidth < 761; if (k) { this.b[k].scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); const p = PARTS[k][3], h = this.van.float(k, null); this.app.sound.play('get'); this.at = h.c.clone().add(new Vector3(...PIECES[k].off).multiplyScalar(.85)); o.look({ yaw: p.yaw, pitch: p.pitch, d: p.d * 1.14 * this.fit() ** .6, t: this.at.toArray() }); } else o.look(this.rest());
  }
  fit() { return innerWidth < 761 ? 1 : clamp(1.75 / (innerWidth / innerHeight), 1, 2.4); } // squarer windows step back
  rest() { const n = innerWidth < 761; return { yaw: -.95, pitch: .34, d: n ? 11.4 * clamp(.57 * innerHeight / innerWidth, 1, 1.3) : 8.6 * this.fit(), t: n ? [0, 1.5, -1] : [0, 1.15, -.2] }; }
  empty(on) { this.bare = on; press(this.e, on); this.e.textContent = on ? 'Put it all back' : 'Show it empty'; if (on && this.cur) { this.cur = null; for (const b of Object.values(this.b)) press(b, false); this.app.orbit.look(this.rest()); } this.goal = on ? 0 : +this.r.value; if (!on) this.van.setPieces(null); this.text(this.cur); }
  enter() {
    const { E, orbit } = this.app, v = this.van; this.on = true; this.bare = false; this.cur = null; for (const b of Object.values(this.b)) press(b, false); this.k = 0; this.goal = 1; this.r.value = 1; press(this.e, false); this.e.textContent = 'Show it empty'; this.text(null); for (const p of ['Door_L', 'Door_R', 'Slider', 'Tailgate', 'PopTop', 'Seat']) v.set(p, 0); this.lens = E.offset; orbit.lim.d = [2.4, 14]; orbit.look(this.rest());
    v.lamps.head = 0; v.lamps.led = 1; E.props.quiet = true;
  }
  leave() { const { E, orbit } = this.app, v = this.van; this.on = false; this.cur = null; v.setPieces(null); orbit.lim.d = [2.6, 14]; E.props.quiet = false; }
  // paper closes in, the valley goes, and the van is left as a drawing with the real camper inside it
  tick(dt) {
    const v = this.van, { E } = this.app, S = E.studio, o = E.post.out.uniforms, M = U.uMist.value; if (!this.on && !this.dirty) return; this.dirty = true;
    this.w = clamp((this.w || 0) + dt * (this.on === S.on ? -1.7 : 2.6)); if (this.w >= 1 && this.on !== S.on) { S.set(this.on); E.props.group.visible = !this.on; v.explode(this.k = 0); this.amt = 0; o.uLineC.value.set(INK); o.uFillC.value.set('#8d8069'); o.uFill.value = .13; }
    const r = v.root.position, c = 1 - this.w; U.uMistCol.value.copy(S.paper); M.set(r.x, r.z, S.on ? .001 + 60 * c * c : .001 + 50 * c * c, this.w <= 0 ? 0 : S.on ? 1 - c * c : clamp(this.w * 4));
    if (!this.on && !S.on && this.w <= 0) { this.dirty = false; M.w = 0; v.explode(0); for (const p in this.out) this.out[p] = 0; return; }
    this.amt = damp(this.amt, S.on && this.on ? 1 : 0, 2.2, dt); const a = ease(clamp(this.amt * 1.04)); v.sweep.value = v.sweepV.value = S.on ? 2.7 - a * 5.8 : 9; this.k = damp(this.k, S.on && this.on && this.amt > .5 ? this.goal : 0, 3.6, dt); if (this.bare && this.k < .03 && S.on && v.has('bed')) v.setPieces(new Set());
    const t = this._v ??= new Vector3(); for (const [p, d] of Object.entries(PIECES)) { const want = this.on && this.cur ? (p === this.cur ? 1 : 0) : this.k; const o = this.out[p] = damp(this.out[p] || 0, want, 5, dt); v.float(p, o > .002 ? t.fromArray(d.off).multiplyScalar(ease(clamp(o))) : null); }
  }
}
