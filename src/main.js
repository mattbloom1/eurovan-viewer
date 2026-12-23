import { Engine, Orbit, pickTier, wrap, clamp } from './engine.js';
import { Sound } from './game/audio.js';
import { Weekender } from './game/weekender.js';
import { Explore } from './ui/explore.js';
import { Build } from './ui/build.js';
import { PlayUI } from './ui/play.js';
import { $, $$, press } from './ui/dom.js';

const canvas = $('#stage'), body = document.body, Q = new URLSearchParams(location.search), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sorry = t => { $('#nogl').hidden = false; $('#load').hidden = true; if (t) $('#nogl p').textContent = t; };
const app = { canvas, mode: 'load' };
const HOME = { yaw: -1, pitch: .02, d: 9.6, t: [0, 2, 0], fov: 36 }, HOUR = 15.6;

function camp() { // the van at the lake, roof up, door open
  const { E } = app, c = E.M.places.camp1, v = E.van; E.park(c.x - 6, c.z - 2, 1.6); E.focus = null; v.setPieces(null); v.explode(0); v.bedMode('day'); v.shutInside(); for (const p of ['Door_L', 'Door_R', 'Tailgate']) v.set(p, 0); v.set('PopTop', 1); v.set('Slider', 1); v.snap(); v.steer = 0; v.lamps.head = 0; v.lamps.led = 1; v.lamps.brake = 0; E.hour = HOUR; E.hourGoal = null; E.inside = false; E.keepLens = false;
}
const lens = m => { const narrow = innerWidth < 761; return m === 'home' ? narrow ? [0, .10 + .6 * clamp(innerWidth / innerHeight - .46, 0, .14)] : [-.142, .015] : m === 'build' ? narrow ? [0, .16] : [-.14 - .13 * clamp(1.75 * innerHeight / innerWidth - 1, 0, .6), 0] : m === 'explore' ? [0, narrow ? .03 : .035] : null; };
const wait = ms => new Promise(r => setTimeout(r, ms));

app.go = async (mode, first) => {
  const { E, orbit, game, explore, build, play } = app, was = app.mode; if (mode === was || app.busy) return; app.busy = true; try {
    if (mode === 'play') { if (was === 'explore') explore.leave(); if (was === 'build') build.leave(); app.mode = 'home'; body.dataset.mode = 'home'; mark('play'); E.offsetGoal = lens('home'); play.start(); return; }
    if (was === 'play') { play.unphoto(); game.leave(); E.fadeGoal = 1; await wait(520); play.card(); play.polaroid(); camp(); orbit.look(HOME, true); E.shot = null; E.fade = 1; E.fadeGoal = 0; } if (was === 'explore') explore.leave(); if (was === 'build') build.leave();
    app.mode = mode; body.dataset.mode = mode; mark(mode); if (!first) history.replaceState(null, '', mode === 'home' ? location.pathname + location.search : '#' + mode); orbit.on = mode !== 'home'; orbit.drift = mode === 'home' && !calm ? .010 : 0; E.offsetGoal = lens(mode); if (first || !E.shot) { E.offset = [...E.offsetGoal]; E.setShot(orbit.shot(E), 0); }
    const v = E.van; if (mode === 'home') { orbit.look(HOME, first); v.set('PopTop', 1); v.set('Slider', 1); v.lamps.led = 1; v.lamps.head = 0; E.hourGoal = HOUR; E.hourK = 2.4; } if (mode === 'explore') { orbit.look({ yaw: -.78, pitch: .16, d: innerWidth < 761 ? 9.4 : 9.7, t: [0, innerWidth < 761 ? 1.1 : 1.32, 0], fov: 32 }, first); if (was === 'build') { v.set('PopTop', 1); v.set('Slider', 1); E.hourGoal = HOUR; } explore.enter(); } if (mode === 'build') build.enter();
  } finally { app.busy = false; }
};
app.drive = async again => { const { E, game, orbit } = app; app.busy = true; orbit.on = false; app.sound.start(); E.fadeGoal = 1; await wait(620); app.mode = 'play'; body.dataset.mode = 'play'; E.offsetGoal = null; E.offset = null; E.shot = null; game.begin(again); E.fade = 1; E.fadeGoal = 0; app.busy = false; };
const mark = m => { for (const b of $$('#top nav button')) if (b.dataset.go === m) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); };

async function boot() {
  const tier = pickTier(); let gl = null; try { gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: true, stencil: false, powerPreference: 'high-performance', premultipliedAlpha: true, preserveDrawingBuffer: false }); } catch { /* no context */ } if (!gl) return sorry();
  const E = app.E = new Engine(canvas, tier, gl), bar = $('#load .bar i'), say = $('#load .step'); let a = 0, b = 0; await E.build((k, t, got) => { if (k !== null) a = k; if (t) say.textContent = t; if (got !== undefined) b = got; bar.style.transform = `scaleX(${Math.max(.03, a * .55 + b * .45)})`; }, 'assets/');
  const orbit = app.orbit = new Orbit(canvas); app.sound = new Sound(); app.explore = new Explore(app); app.build = new Build(app); const play = app.play = new PlayUI(app); play.init(); app.game = new Weekender(E, play, app.sound);
  // the picture slides over to make room for the words
  E.on(dt => { const g = E.offsetGoal; if (!g) return; const o = E.offset ??= [0, 0], k = 1 - Math.exp(-3.2 * dt); o[0] += (g[0] - o[0]) * k; o[1] += (g[1] - o[1]) * k; });
  const snd = $('#sound'); press(snd, app.sound.on); snd.addEventListener('click', () => press(snd, app.sound.toggle())); addEventListener('pointerdown', () => app.sound.start(), { capture: true });
  $$('[data-go]').forEach(q => q.addEventListener('click', () => { app.sound.play('click'); app.go(q.dataset.go); })); addEventListener('resize', () => { E.resize(); if (app.mode !== 'play') E.offsetGoal = lens(app.mode); }); addEventListener('visibilitychange', () => { if (document.hidden) { app.game.keep(); app.sound.c?.suspend(); } else app.sound.c?.resume(); }); addEventListener('pagehide', () => app.game.keep());
  addEventListener('keydown', e => { if (app.mode === 'play') play.key(e, true); else if (e.code === 'Escape' && !$('#menu').open) app.go(app.mode === 'explore' && app.explore.opened ? (app.explore.show(null), app.mode) : 'home'); }); addEventListener('keyup', e => { if (app.mode === 'play') play.key(e, false); }); addEventListener('blur', () => { app.game.keys = {}; });
  // look around while driving
  let at = null; canvas.addEventListener('pointerdown', e => { if (app.mode === 'play' && !orbit.on) { at = [e.pointerId, e.clientX, e.clientY]; try { canvas.setPointerCapture(e.pointerId); } catch {} } }); canvas.addEventListener('pointermove', e => { if (!at || at[0] !== e.pointerId) return; const f = app.game.free; f.yaw = wrap(f.yaw + (e.clientX - at[1]) * .005); f.pitch = clamp(f.pitch + (e.clientY - at[2]) * .004, -.2, .9); f.t = 0; at[1] = e.clientX; at[2] = e.clientY; }); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { at = null; });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); E.dead = true; app.game.keep(); sorry('The browser took the graphics away, which can happen when it runs low on memory. Reload the page to pick up where you were.'); });
  camp(); const want = location.hash.slice(1), h = +Q.get('hour'); if (h) E.hour = h; await app.go(['explore', 'build'].includes(want) ? want : 'home', true); if (h) E.hourGoal = h; E.fade = 1; E.fadeGoal = 0; E.start(); window.van = app; if (want === 'play') app.go('play');
}
boot().catch(e => { console.error(e); sorry('Something went wrong while the van was loading. Reloading the page usually fixes it.'); });
