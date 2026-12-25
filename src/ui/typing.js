// Press a license plate and type on it. What is typed stays on the plate until the page goes: nothing is kept or sent
import { START, PLATES, pressable } from '../van/plate.js';
import { $, narrow } from './dom.js';
import { U } from '../world/sky.js';
import { clamp, damp, lerp } from '../engine.js';

const NEAR = [.4, 2.4], WIDE = .3048, TURN = Math.PI * 2;
export class Typing {
  constructor(view) {
    this.view = view; this.app = view.app; this.plate = this.app.E.van.plate; this.on = false; this.lit = 0; const box = this.box = $('#type');
    box.addEventListener('input', () => {
      let t = box.value; if (this.fresh && t.length > this.had.length && t.startsWith(this.had)) t = t.slice(this.had.length); this.fresh = false; // the first letter starts a new plate, a backspace changes the one that is there
      t = pressable(t); if (box.value.toUpperCase() !== t) box.value = t; this.t = 0; if (t !== this.plate.text) { this.plate.write(t); this.app.sound.play('click'); }
    });
    box.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); this.done(); } if (/^(Arrow|Home|End|Page)/.test(e.key)) e.preventDefault(); }); // the caret stays at the end
    box.addEventListener('blur', () => { if (!this.again && document.activeElement !== box && !this.app.orbit.ptr.size) this.done(); }); // the keyboard was put away, or something else was pressed
    for (const e of ['resize', 'scroll']) window.visualViewport?.addEventListener(e, () => { if (this.on) this.app.frame(); });
  }
  // how far up the picture the plate sits. On a touch screen it stays in the top part, clear of any keyboard
  high() { const v = window.visualViewport, h = innerHeight, y = matchMedia('(pointer: coarse)').matches ? (v?.offsetTop || 0) + Math.min(.3 * h, (v?.height || h) / 2) : .47 * h; this.box.style.top = y + 'px'; return .5 - y / h; }
  // as close as fills most of a phone's width, or about half of a wide screen
  aim(now) { if (!this.on) return; const { E, orbit } = this.app, a = E.w / E.h, up = Math.tan(orbit.fov * Math.PI / 360) * (a < 1.25 ? Math.min(2.1, 1.25 / a) ** .8 : 1); orbit.look({ d: Math.max(WIDE / (narrow() ? .84 : .46) / a, WIDE / 2 / .34) / up / 2 }, now); }
  // a phone shows its keyboard only when the box is reached from inside a press, so one that came too late is let go and reached again
  focus(press) { const b = this.box; if (press && !this.pressed && document.activeElement === b) { this.again = true; b.blur(); this.again = false; } this.pressed ||= press; b.focus({ preventScroll: true }); b.setSelectionRange(b.value.length, b.value.length); }
  glide() { const { E, orbit, calm } = this.app; E.setShot(orbit.shot(E), calm ? 0 : 1.2); }
  // both plates say the same, but the ski rack hangs in front of the back one, so the front is where you type
  start(press) {
    if (this.on) return this.focus(press); const { app } = this, { orbit } = app, g = orbit.goal; this.view.show(null); this.on = true; this.pressed = false; this.was = { yaw: g.yaw, pitch: g.pitch, d: g.d, t: g.t.toArray() }; this.lim = orbit.lim.d; orbit.lim.d = NEAR; this.from = document.activeElement?.closest('#marks button');
    this.had = this.box.value = this.plate.text; this.fresh = true; this.t = 0; const yaw = orbit.now.yaw - TURN * Math.round(orbit.now.yaw / TURN); orbit.look({ yaw: clamp(yaw, -.3, .3) * (Math.abs(yaw) > 1.6 ? 1 : .5), pitch: .06, t: PLATES[0].at }, true); this.aim(true); this.glide(); app.frame(); this.focus(press); app.sound.play('click');
  }
  done() {
    if (!this.on) return; const { app } = this, { orbit } = app; this.on = false; this.plate.blink(false); if (!this.plate.text.trim()) this.plate.write(START); this.box.blur(); orbit.lim.d = this.lim; orbit.look(this.was, true); this.glide(); orbit.idle = 0; app.frame(); if (this.from) { this.from.classList.add('on'); this.from.focus(); }
  }
  tick(dt) {
    const { E } = this.app; this.lit = damp(this.lit, this.on ? 1 : 0, 4, dt); E.van.k.sheet.value = lerp(.35 * (1 - U.uNight.value), 1.6, this.lit) / E.sky.exposure;
    if (!this.on) return; this.app.orbit.idle = 0; this.t += dt; this.plate.blink(this.app.calm || this.t % 1.06 < .58);
  }
}
