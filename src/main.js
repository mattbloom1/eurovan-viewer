import { Engine, Orbit, pickTier, clamp } from './engine.js';
import { Sound } from './sound.js';
import { View } from './ui/view.js';
import { Build } from './ui/build.js';
import { Touch } from './touch.js';
import { $, $$, press, narrow } from './ui/dom.js';

const canvas = $('#stage'), body = document.body, Q = new URLSearchParams(location.search), framed = window.self !== window.top && !Q.has('full'), HOUR = 15.6;
// framed: part of a page that scrolls, so a finger or a wheel moving up and down belongs to that page. ?full says that the frame is the whole page
const sorry = t => { $('#nogl').hidden = false; $('#load').hidden = true; if (t) $('#nogl p').textContent = t; };
const app = { canvas, mode: 'load', busy: false, calm: matchMedia('(prefers-reduced-motion: reduce)').matches };
const PLACES = { outside: 'outside', inside: 'inside', pieces: 'pieces', explore: 'outside', build: 'pieces' }, place = () => PLACES[location.hash.slice(1)] || 'outside'; // the last two are old addresses

// the picture slides over to make room for the words
const lens = m => { const n = narrow(), tray = app.view?.opened; if (app.view?.typing.on) return [0, app.view.typing.high()]; return m === 'pieces' ? n ? [0, .5 - (60 + app.build.top()) / 2 / innerHeight] : [-.14 - .13 * clamp(1.75 * innerHeight / innerWidth - 1, 0, .6), 0] : m === 'outside' ? [0, n ? tray ? .05 : -.045 : tray ? .07 : .02] : [0, 0]; }; app.frame = () => { app.E.offsetGoal = lens(app.mode); };
app.until = f => new Promise(ok => { const E = app.E, g = dt => { if (f(dt)) { E.off(g); ok(); } }; E.on(g); });
app.wait = s => app.until(dt => (s -= dt) <= 0);
app.free = () => { app.busy = false; app.orbit.on = true; app.orbit.idle = 0; const n = app.next; app.next = null; if (n && n !== app.mode) app.go(n); };
app.go = async (mode, first) => {
  const { E, orbit, view, build } = app, was = app.mode, v = E.van; view.typing.done(); if (app.busy) { app.next = mode; return; } if (mode === was) return; app.busy = true; orbit.on = false; try {
    view.show(null); app.mode = body.dataset.mode = mode; for (const b of $$('[data-go]')) if (b.dataset.go === mode) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); if (!first) try { history.replaceState(null, '', mode === 'outside' ? location.pathname + location.search : '#' + mode) } catch { /* framed pages may not allow it */ } E.offsetGoal = lens(mode); orbit.drift = mode === 'outside' && !app.calm ? .012 : 0;
    if (was === 'pieces') { build.leave(); orbit.look(view.home()); view.lit(); await app.until(() => !E.studio.on); v.set('PopTop', 1); v.set('Slider', 1); await app.wait(.8); }
    if (mode === 'inside') await view.enter(first); if (mode === 'outside' && was === 'inside') await view.leave();
    if (mode === 'pieces') { view.spotted(null); build.enter(was === 'inside', first); await app.until(() => E.studio.on); }
  } finally { app.free(); }
};

async function boot() {
  const tier = pickTier(); let gl = null; try { gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: true, stencil: false, powerPreference: 'high-performance', premultipliedAlpha: true, preserveDrawingBuffer: false }); } catch { /* no context */ } if (!gl) return sorry();
  body.classList.toggle('framed', framed); const E = app.E = new Engine(canvas, tier, gl), bar = $('#load .bar i'), say = $('#load .step'); let a = 0, b = 0; await E.build((k, t, got) => { if (k !== null) a = k; if (t) say.textContent = t; if (got !== undefined) b = got; bar.style.transform = `scaleX(${Math.max(.03, a * .55 + b * .45)})`; }, 'assets/');
  // the van by the lake, still shut
  const v = E.van, c = E.M.places.camp1, h = +Q.get('hour'); E.park(c.x - 6, c.z - 2, 1.6); E.hour = h || HOUR; v.snap();
  const orbit = app.orbit = new Orbit(canvas, framed); app.sound = new Sound(); const view = app.view = new View(app); app.build = new Build(app); app.touch = new Touch(app); view.lit();
  E.on(dt => { const g = E.offsetGoal, o = E.offset, k = 1 - Math.exp(-3.2 * dt); o[0] += (g[0] - o[0]) * k; o[1] += (g[1] - o[1]) * k; });
  const snd = $('#sound'); press(snd, app.sound.on); snd.addEventListener('click', () => press(snd, app.sound.toggle())); for (const t of ['pointerdown', 'pointerup', 'keydown']) addEventListener(t, () => app.sound.start(), { capture: true }); // a finger only counts once it is lifted
  const hush = () => { const c = app.sound.c; if (document.hidden || !E.seen) c?.suspend(); else c?.resume(); };
  for (const q of $$('[data-go]')) q.addEventListener('click', () => { app.sound.play('click'); app.go(q.dataset.go); }); addEventListener('hashchange', () => app.go(place()));
  addEventListener('resize', () => { E.resize(); view.typing.aim(); app.frame(); }); addEventListener('visibilitychange', hush);
  addEventListener('keydown', e => { if (e.code === 'Escape') { if (view.typing.on) view.typing.done(); else if (view.opened) view.show(null); else app.go('outside'); } const k = { ArrowLeft: 1, ArrowRight: -1 }[e.code]; if (k && orbit.on && !/INPUT/.test(e.target.tagName)) { orbit.idle = 0; if (orbit.seat) orbit.seat.gy += k * .25; else orbit.goal.yaw -= k * .25; } });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); E.dead = true; sorry('The browser took the graphics away, which can happen when it runs low on memory. Reload the page to bring the van back.'); });
  new IntersectionObserver(l => { E.seen = l.at(-1).isIntersecting; hush(); }).observe(canvas); // nothing is drawn while the page around it has scrolled it away

  const want = place(); E.offset = lens(want); E.offsetGoal = [...E.offset]; const shot = orbit.shot(E); E.setShot(shot, 0); await app.build.rehearse(); view.pick.draw(view.pick.rt); orbit.look(view.home(), true); E.frame(0); bar.style.transform = 'scaleX(1)';
  await app.go(want === 'inside' ? want : 'outside', true); E.fade = want === 'pieces' ? 0 : 1; E.fadeGoal = 0; window.van = app; if (want === 'pieces') { const there = app.go(want, true); for (let i = 0; i < 3; i++) E.frame(0); E.start(); return there; } // the studio is what comes out from under the loading screen, never the valley
  E.start(); if (want === 'inside') return E.setShot(shot, 0);
  // the camera comes in from a few steps back while the roof goes up and the side door slides open
  if (!app.calm) { const g = view.home(); orbit.look({ yaw: g.yaw - .42, pitch: .06, d: g.d * 1.32 }, true); shot(E.pose, 0); orbit.look(g, true); E.setShot(shot, 3.6); await app.wait(.8); } else { v.set('PopTop', 1); v.set('Slider', 1); v.snap(); }
  if (app.mode === 'outside') { v.set('PopTop', 1); v.set('Slider', 1); }
}
boot().catch(e => { console.error(e); sorry('Something went wrong while the van was loading. Reloading the page usually fixes it.'); });
