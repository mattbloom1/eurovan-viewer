// The van from outside and from inside: what can be pressed, the small marks that sit on it, and the paint, time and X-ray trays.
import { Vector3, Object3D } from 'three';
import { PAINTS } from '../van/van.js';
import { Pick } from '../van/pick.js';
import { Fly } from '../fly.js';
import { Typing } from './typing.js';
import { clamp } from '../engine.js';
import { dash } from '../touch.js';
import { $, el, press, narrow } from './dom.js';

const NOISE = { Slider: 'slide', PopTop: 'roof', drawer: 'slide', fridge: 'slide', bed: 'slide', Seat: 'slide', tap: 'click' }, WITHIN = /^(B_|Cabin|Dash|Seat|Headliner|Steering|Pop_Canvas)/;
// where to be inside: eye in the van's own frame, which way to look (yaw 0 is the windscreen), and the way there from the side door
const SPOTS = {
  front: { name: 'Front', eye: [.44, 1.55, .50], get yaw() { return narrow() ? -.17 : -.04; }, // an upright screen is turned a little to the right, or the radio falls off its edge
    pitch: .20, fov: 68, via: [[-.12, 1.56, -.10], [.03, 1.60, .15], [.03, 1.60, .60]] },
  middle: { name: 'Middle', eye: [-.42, 1.58, -.05], yaw: 2.12, pitch: .30, fov: 70, via: [] },
  back: { name: 'Back', eye: [-.02, 1.56, -1.45], yaw: .14, pitch: .22, fov: 66, via: [[-.10, 1.57, -.20], [.10, 1.57, -.80]] },
};
// a mark: what it moves, its name, the part it rides on, where it sits and which way it faces (van's own frame, everything shut)
const both = (k, n, a, b, p, d) => [[k, n, a, p, d], [k, n, b, [-p[0], p[1], p[2]], [-d[0], d[1], d[2]]]];
const OUTSIDE = [
  ...both('PopTop', 'Roof', 'PopTop', 'PopTop', [.71, 1.90, -.45], [1, .25, 0]), ['Door_L', 'Driver door', 'Door_L', [.90, 1.07, .48], [1, 0, 0]], ['Door_R', 'Passenger door', 'Door_R', [-.90, 1.07, .48], [-1, 0, 0]], ['Slider', 'Slider', 'Slider', [-.92, 1.07, -.55], [-1, 0, 0]], ['Tailgate', 'Tailgate', 'Tailgate', [0, 1.13, -2.37], [0, 0, -1]],
  ...both('lamps', 'Headlights', 'Body', 'Body', [.59, .895, 2.19], [.45, 0, .9]), ...both('wheels', 'Wheels', 'Wheel_FL', 'Wheel_FR', [.89, .34, 1.447], [1, 0, 0]), ['in', 'Step in', 'Body', [-.80, 1.22, -.42], [-1, 0, 0]],
  ['plate', 'License plate', 'Body', [.150, .610, 2.3865], [0, 0, 1]], ['plate', 'License plate', 'Tailgate', [-.150, .783, -2.3433], [0, 0, -1]], // on a corner, clear of the letters
], INSIDE = [
  ['tap', 'Faucet', 'B_kitchen', [.757, 1.33, -.60], [-1, 0, .3]], ['radio', 'Radio', 'Dash', dash(.064, -.113, .014), [0, .14, -.99]], ['hazard', 'Hazard lights', 'Dash', dash(-.169, -.049, .014), [0, .14, -.99]],
  ['drawer', 'Drawer', 'B_kitchen_drawer', [.395, 1.13, -.21], [-1, 0, 0]], ['water', 'Water', 'B_kitchen_door', [.395, .92, -.72], [-1, 0, 0]], ['fridge', 'Fridge', 'B_fridge_tray', [.395, .78, -.21], [-1, 0, 0]], ['fridgelid', 'Fridge lid', 'B_fridge_lid', [.58, 1.01, -.21], [-.3, 1, 0]], ['desk', 'Desk', 'B_desk_b', [.60, 1.305, -.14], [-.4, 1, 0]],
  ['closet1', 'Closet', 'B_storage_door1', [.395, 1.36, -1.18], [-1, 0, 0]], ['closet2', 'Closet', 'B_storage_door2', [.395, 1.36, -1.62], [-1, 0, 0]], ['closet3', 'Closet', 'B_storage_door3', [.395, 1.36, -1.98], [-1, 0, 0]], ['power', 'Power', 'B_power_panel', [.395, .72, -1.18], [-1, 0, 0]], ['battery', 'Battery', 'B_bed_hatch', [-.195, .67, -.67], [1, 0, 0]],
  ['bed', 'Bed', 'B_bed_slide', [-.185, .80, -1.45], [1, .4, 0]], ['shelf', 'Shelf', 'B_shelf_leaf', [-.46, .80, -.345], [0, 0, 1]], ['Seat', 'Seat', 'Seat_P', [-.38, 1.30, .17], null], ['horn', 'Horn', 'SteeringWheel', [.42, 1.105, 1.07], [0, .3, -1]], ['PopTop', 'Roof', 'PopTop', [0, 1.82, -.10], [0, -1, 0]], ['Slider', 'Slider', 'Slider', [-.70, .98, -.45], [1, 0, 0]],
  ['Door_L', 'Driver door', 'Door_L', [.70, .95, .72], [-1, 0, 0]], ['Door_R', 'Passenger door', 'Door_R', [-.70, .95, .72], [1, 0, 0]],
];

export class View {
  constructor(app) {
    this.app = app; const { E, orbit, canvas } = app; this.van = E.van; this.x = 0; this.pick = new Pick(E); this.fly = new Fly(E, orbit); this.typing = new Typing(this); this.tray = $('#tray'); this.b = Object.fromEntries(['paint', 'time', 'xray'].map(k => [k, $('#' + k)]));
    for (const [k, b] of Object.entries(this.b)) b.addEventListener('click', () => { app.sound.play('click'); this.show(this.opened === k ? null : k); });
    this.spots = Object.entries(SPOTS).map(([id, s]) => { const b = el('button', { textContent: s.name, on: { click: () => { app.sound.play('click'); this.sit(id); } } }); $('#spots').append(b); return [id, b]; });
    // the marks: real buttons, so a keyboard reaches them too, but the canvas under them keeps the drag
    E.van.root.updateMatrixWorld(true); const R = E.van.root, box = $('#marks'), make = (list, where) => list.map(([act, name, node, p, d]) => { const o = E.van.n[node], q = new Vector3(...p), local = v => o.worldToLocal(R.localToWorld(v)), b = el('button', { className: act === 'in' ? 'step' : '', ariaLabel: name }, el('span', { textContent: name })), m = { act, name, where, o, b, p: local(q.clone()), n: d && local(q.clone().addScaledVector(new Vector3(...d).normalize(), .1)), x: 0, y: 0, on: false, hid: false }; b.addEventListener('click', () => this.press(act)); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) this.focus = m; }); b.addEventListener('blur', () => { if (this.focus === m) this.focus = null; }); box.append(b); return m; });
    const fire = new Object3D(); fire.position.fromArray(E.props.fires[0]).y += .42; E.scene.add(fire); fire.updateMatrixWorld(true); E.van.n.fire = fire; this.marks = [...make(OUTSIDE, 'outside'), ...make([['fire', 'Campfire', 'fire', R.worldToLocal(fire.position.clone()).toArray(), null]], 'outside'), ...make(INSIDE, 'inside')]; delete E.van.n.fire;
    orbit.tap = (x, y, type) => { this.tapped = this.last = [x, y, type]; }; canvas.addEventListener('pointerdown', () => { this.last = null; });
    canvas.addEventListener('pointermove', e => { this.mouse = e.pointerType === 'mouse' ? [e.clientX, e.clientY] : null; }); canvas.addEventListener('pointerleave', () => { this.mouse = null; });
    // a phone only brings its keyboard up from inside the press itself, so the plate can't wait for the next frame like the rest
    canvas.addEventListener('click', () => { const t = this.last; if (!t || !orbit.on || app.busy || app.mode !== 'outside') return; if (this.typing.on) return this.typing.focus(true); const [x, y, type] = t, m = this.near(x, y, type === 'mouse' ? 13 : 26); if ((m ? m.act : this.what(this.pick.look(x, y))) === 'plate') { this.tapped = null; this.typing.start(true); } });
    canvas.addEventListener('mousedown', e => { if (this.typing.on) e.preventDefault(); }); // the van can be turned without putting the keyboard away
    E.late.push(dt => this.tick(dt)); this.tint();
  }
  home() { const n = narrow(); return n ? { yaw: -.78, pitch: .12, d: 10.6, t: [0, 1.1, .32], fov: 32 } : { yaw: -.80, pitch: .065, d: 9.2, t: [0, 1.3, .1], fov: 32 }; }

  // ---- every frame: where the marks are, what is under the pointer, what lights up
  tick(dt) {
    const { E, orbit, mode, busy, canvas, build } = this.app, v = this.van, live = orbit.on && !busy, a = this._a ??= new Vector3(), n = this._n ??= new Vector3(), e = this._e ??= new Vector3(), c = E.cam;
    this.typing.tick(dt); const typing = this.typing.on;
    for (const m of this.marks) {
      let on = live && !typing && m.where === mode && !(this.x && mode === 'outside') && !(m.act === 'in' && v.open.Slider < .7) && !(m.act === 'fridgelid' && v.open.fridge < .9); if (on) {
        m.o.localToWorld(a.copy(m.p)); if (m.n) { m.o.localToWorld(n.copy(m.n)).sub(a).normalize(); on = n.dot(e.copy(c.position).sub(a).normalize()) > (m.on ? .16 : .24); }
        a.project(c); m.x = (a.x + 1) / 2 * E.w; m.y = (1 - a.y) / 2 * E.h; m.far = a.z > 1 || m.x < 8 || m.x > E.w - 8 || m.y < 70 || m.y > E.h - 20; on = on && !m.far; if (on || m.on) { m.b.style.transform = `translate(${m.x.toFixed(1)}px, ${m.y.toFixed(1)}px)`; const s = clamp(m.x, 74, E.w - 74) - m.x; if (s !== m.s) { m.s = s; m.b.style.setProperty('--s', s.toFixed(1) + 'px'); } }
      }
      on = on && !m.hid; if (on !== m.on) { m.on = on; m.b.classList.toggle('on', on); }
    }
    const [x, y] = this.mouse || [], point = live && this.mouse && !typing && !orbit.ptr.size; let act = null, mark = null, part = null; if (this.tapped) { const t = this.tapped; this.tapped = null; if (live) this.tap(...t); }
    if (point) { mark = this.near(x, y, 13); part = mark ? null : this.pick.look(x, y); act = mark ? mark.act : part ? this.what(part) : this.app.touch.world(x, y); } else if (live && this.focus?.on) { mark = this.focus; act = mark.act; }
    if (act && !mark) mark = this.marks.filter(m => m.on && m.act === act).sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y))[0] || null; if (act && act !== 'lake') orbit.idle = Math.min(orbit.idle, 4);
    const P = this.pulse; if (P && (P.t -= dt) < 0) this.pulse = null; if (!act && P) { act = P.act; mark = P.mark; }
    const piece = mode === 'pieces' && live && point && part?.piece && !(build.cur === part.piece && part.act) ? part.piece : null; if (mode === 'pieces' && !piece && !(part?.piece && part.piece === build.cur)) act = null; build.hint(piece);
    v.over = live && !P && !piece ? act : null; canvas.style.cursor = point && (act || piece) ? 'pointer' : ''; if (mark !== this.named) { this.named?.b.classList.remove('named'); mark?.b.classList.add('named'); this.named = mark; }
    if (piece) this.pick.light('p ' + piece, p => p.piece === piece, dt); else this.pick.light(act && act !== 'in' ? act : null, p => p.act === act, dt);
    if (live) this.pick.tick(dt, () => { const at = this.marks.filter(m => m.where === mode && !m.far).map(m => [m, m.x, m.y]); return () => { for (const [m, X, Y] of at) m.hid = ![[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]].some(([i, j]) => { const p = this.pick.look(X + i, Y + j); return m.act === 'in' ? !p || WITHIN.test(p.name) : m.act === 'fire' ? !p : p?.act === m.act || (m.act === 'plate' && p?.name === m.o.name); }); }; });
  }
  near(x, y, r) { let best = null; for (const m of this.marks) if (m.on) { const d = Math.hypot(m.x - x, m.y - y) - (m.act === 'in' ? 7 : 0); if (d < r) { r = d; best = m; } } return best; }
  // what pressing a part does. Through the open side door, from a few steps away, the inside is one thing: a way in
  what(p) { if (!p) return null; const out = this.app.mode === 'outside' && !this.x; if (out && WITHIN.test(p.name) && (!p.act || this.app.orbit.now.d > 6)) return p.name === 'Pop_Canvas' ? 'PopTop' : 'in'; return p.act; }
  tap(x, y, type) {
    if (this.typing.on) { if (this.pick.at(x, y)?.act !== 'plate') this.typing.done(); return; } const touch = type !== 'mouse', mark = this.near(x, y, touch ? 26 : 13), part = mark ? null : this.pick.at(x, y); if (this.app.mode === 'pieces') { this.app.build.tap(part); return; }
    const away = this.opened && !this.x && narrow(), act = mark ? mark.act : part || away ? this.what(part) : this.app.touch.world(x, y); if (!act) { if (away) this.show(null); return; }
    if (touch) this.pulse = { act, t: .9, mark: mark || this.marks.filter(m => m.on && m.act === act)[0] || null }; this.press(act);
  }
  press(act) {
    const v = this.van, { sound } = this.app; sound.start(); if (this.app.touch.press(act)) return; if (act === 'in') return this.app.go('inside'); if (act === 'horn') return sound.play('horn'); if (act === 'plate') return this.app.mode === 'outside' ? this.typing.start(!!window.event) : undefined; if (act === 'wheels') { v.setRims(!v.black); this.tint(); return sound.play('click'); }
    if (act === 'lamps' || act === 'led') { const k = act === 'led' ? 'led' : 'head'; v.lamps[k] = v.lamps[k] ? 0 : 1; this.byHand = true; this.lampChips?.(); return sound.play('click'); } this.toggle(act);
  }
  toggle(part, on) { const v = this.van; if (on === undefined) v.toggle(part); else if ((v.goal[part] > .5) !== on) v.set(part, on); else return; this.app.sound.play(NOISE[part] || 'door'); }

  // ---- in, out and about
  async cut(f) { const { E, wait } = this.app; E.fadeGoal = 1; await wait(.9); f(); E.setShot(this.app.orbit.shot(E), 0); E.fadeGoal = 0; }
  spotted(id) { this.spot = id; for (const [k, b] of this.spots) press(b, k === id); }
  async enter(now) {
    const v = this.van, { E, orbit, wait, calm } = this.app, s = SPOTS.middle; this.spotted('middle'); for (const p of ['Slider', 'PopTop']) this.toggle(p, true); this.lit(); if (now || calm) { const f = () => { v.snap(); orbit.sit(s); }; if (now) f(); else await this.cut(f); return; }
    if (v.open.Slider < .6) await wait(.7); await this.fly.in(s);
  }
  async leave() { const s = SPOTS[this.spot], { orbit, calm, wait } = this.app, v = this.van; this.spotted(null); this.lit(); v.set('tap', 0); if (v.goal.Slider < .5) { this.toggle('Slider', true); await wait(1.1); } if (calm) await this.cut(() => { orbit.sit(null); orbit.look(this.home(), true); }); else await this.fly.out(s); }
  async sit(id) { const { app } = this, was = this.spot; if (app.busy || app.mode !== 'inside') return; if (was === id) { app.orbit.seat.gy = app.orbit.seat.y + Math.atan2(Math.sin(SPOTS[id].yaw - app.orbit.seat.y), Math.cos(SPOTS[id].yaw - app.orbit.seat.y)); app.orbit.seat.gp = SPOTS[id].pitch; return; } app.busy = true; app.orbit.on = false; this.spotted(id); try { if (app.calm) await this.cut(() => app.orbit.sit(SPOTS[id])); else await this.fly.move(SPOTS[was], SPOTS[id]); } finally { app.free(); } }

  // ---- the trays
  show(k) {
    this.typing.done(); if (this.opened === 'xray' && k !== 'xray') this.glide(0); this.opened = k; this.lampChips = null; for (const [n, b] of Object.entries(this.b)) b.setAttribute('aria-expanded', n === k ? 'true' : 'false'); const t = this.tray; t.hidden = !k; t.replaceChildren(); this.app.frame(); if (!k) return; const { E, sound } = this.app, v = this.van;
    if (k === 'xray') { const r = this.r = el('input', { type: 'range', min: 0, max: 1, step: .001, ariaLabel: 'X-ray', value: this.x, on: { input: () => { this.to = null; this.xray(+r.value); } } }); t.append(el('div', { className: 'slide' }, r)); this.glide(.56); }
    if (k === 'time') {
      const out = el('b'), r = el('input', { type: 'range', min: 5, max: 23, step: .02, id: 'hour', ariaLabel: 'Time of day', value: E.hourGoal ?? E.hour, on: { input: () => { E.hourGoal = +r.value; E.hourK = 7; say(); this.lit(); } } }), say = () => { const m = Math.round(r.value * 60), h = m / 60 | 0; out.textContent = `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; r.setAttribute('aria-valuetext', out.textContent); }, L = v.lamps, chips = [['Headlights', 'lamps', 'head'], ['Inside lights', 'led', 'led']].map(([n, act, key]) => [el('button', { textContent: n, on: { click: () => this.press(act) } }), key]);
      say(); (this.lampChips = () => { for (const [b, key] of chips) press(b, L[key]); })(); t.append(el('div', { className: 'slide' }, r), el('div', { className: 'chips' }, out, ...chips.map(c => c[0])));
    }
    if (k === 'paint') {
      const cap = el('p', { className: 'cap' }), sw = PAINTS.map(p => { const b = el('button', { ariaLabel: p.name, title: p.name, on: { click: () => { v.setPaint(p.id); mark(); sound.play('click'); } } }, el('i', { style: `background:${this.look(p)}` })); return [p, b]; }), rim = el('button', { className: 'rim', ariaLabel: 'Black wheels', title: 'Black wheels', on: { click: () => { this.press('wheels'); mark(); } } }, el('i')), mark = () => { for (const [p, b] of sw) press(b, p.id === v.paint); press(rim, !!v.black); cap.textContent = PAINTS.find(p => p.id === v.paint).name; this.tint(); }; mark(); t.append(el('div', { className: 'sw' }, ...sw.map(q => q[1]), rim), cap);
    }
  }
  look(p) { return p.b ? `linear-gradient(${p.a} 50%, ${p.b} 50%)` : p.s ? `linear-gradient(180deg, ${p.a} 34%, ${p.s[0]} 34% 48%, ${p.s[1]} 48% 62%, ${p.s[2]} 62% 76%, ${p.a} 76%)` : p.a; }
  tint() { this.b.paint.firstElementChild.style.background = this.look(PAINTS.find(p => p.id === this.van.paint)); }
  // the lights look after themselves until somebody presses a switch
  lit() { if (this.byHand) return; const L = this.van.lamps, h = this.app.E.hourGoal ?? this.app.E.hour; L.led = this.spot || h > 18 || h < 6.6 ? 1 : 0; L.head = h > 19.2 || h < 6 ? 1 : 0; this.lampChips?.(); }
  xray(x) { this.x = x < .012 ? 0 : x; this.van.sweep.value = this.x ? 2.62 - x * 5.2 : 9; const o = this.app.E.post.out.uniforms; o.uLineC.value.set('#eaf4fb'); o.uFillC.value.set('#a9c6d8'); o.uFill.value = .12; }
  glide(to) { const E = this.app.E, from = this.x; if (from === to) return; let t = 0; this.to = to; const f = dt => { if (this.to !== to) return E.off(f); t = Math.min(1, t + dt / (to ? 1.5 : .7)); this.xray(from + (to - from) * (1 - (1 - t) ** 3)); if (this.r?.isConnected) this.r.value = this.x; if (t >= 1) { this.to = null; E.off(f); } }; E.on(f); }
}
