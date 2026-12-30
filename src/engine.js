// The stage: valley, van, light, camera and the frame loop. Everything else asks this for what it needs.
import * as THREE from 'three';
import { buildMap } from './world/map.js';
import { Sky, U } from './world/sky.js';
import { Land } from './world/land.js';
import { Plants, Grass } from './world/plants.js';
import { Water } from './world/water.js';
import { Post } from './world/post.js';
import { Studio } from './world/studio.js';
import { Props } from './world/props.js';
import { Van, LINES, PICK } from './van/van.js';

export const TIERS = {
  high: { name: 'high', shadow: 2048, trees: 1, near: 85, nearMax: 420, shrubs: 500, grass: 42000, grassR: 42, reflect: .5, msaa: 4, lod: 1, ratio: 2, van: 'van.glb', canvas: 'canvas.bin' },
  mid: { name: 'mid', shadow: 2048, trees: 1, near: 60, nearMax: 260, shrubs: 300, grass: 20000, grassR: 32, reflect: .35, msaa: 4, lod: .8, ratio: 1.5, van: 'van.glb', canvas: 'canvas.bin' },
  phone: { name: 'phone', shadow: 2048, trees: .7, near: 42, nearMax: 130, shrubs: 120, grass: 13500, grassR: 30, blades: 6, reflect: .35, msaa: 4, lod: .5, ratio: 2, best: 2.5, van: 'van-lite.glb', canvas: 'canvas.bin' },
};
export function pickTier() {
  const q = new URLSearchParams(location.search).get('q'); if (TIERS[q]) return TIERS[q];
  const touch = matchMedia('(pointer: coarse)').matches, small = Math.min(screen.width, screen.height) < 600, mem = navigator.deviceMemory || 8;
  if (small || (touch && mem <= 4)) return TIERS.phone; return touch || mem <= 4 || (navigator.hardwareConcurrency || 8) <= 4 ? TIERS.mid : TIERS.high;
}
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const V3 = THREE.Vector3, UP = new V3(0, 1, 0), breathe = () => new Promise(r => setTimeout(r));

export class Engine {
  constructor(canvas, tier, context) {
    this.tier = tier; this.canvas = canvas; this.listeners = []; this.late = []; this.hour = 18.25; this.hourGoal = null; this.cam = new THREE.PerspectiveCamera(32, 1, .12, 6000); this.cam.layers.enableAll(); this.cam.layers.disable(LINES); this.cam.layers.disable(PICK);
    const r = this.r = new THREE.WebGLRenderer({ canvas, context, antialias: false, powerPreference: 'high-performance', stencil: false }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false; r.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene(); this.pose = { p: new V3(0, 5, 20), t: new V3(), fov: 32 }; this.shot = null; this.blend = null; this.scale = 1; this.slow = 0; this.fade = 0; this.fadeGoal = 0; this.seen = true;
  }
  async build(onStep, url, data) {
    const step = async (k, t) => { onStep?.(k, t); await breathe(); }, S = this.scene, T = this.tier, r = this.r;
    this.url = url; let got = 0; const load = Van.load(url, T, (a, b) => { got = b ? a / b : Math.min(1, a / (T.name === 'phone' ? 4e6 : 8e6)); onStep?.(null, null, got); }, data);
    await step(.05, 'Raising the mountains'); this.M = buildMap(); await step(.2, 'Hanging the sky'); this.sky = new Sky(S, r, T); this.land = new Land(this.M, T); S.add(this.land.group);
    await step(.35, 'Planting aspens'); this.plants = new Plants(this.M, r, T); S.add(this.plants.group); await step(.55, 'Letting the grass grow'); this.grass = new Grass(this.land, T); S.add(this.grass.mesh);
    await step(.62, 'Filling the lake'); this.water = new Water(this.M, this.land, T); S.add(this.water.group); this.props = new Props(this.M, T); S.add(this.props.group, this.props.fireLight); this.post = new Post(r, T); this.studio = new Studio(this);
    await step(.7, 'Rolling out the van'); this.van = await load; S.add(this.van.root); await step(.88, 'Waiting for the light');
    this.sky.setHour(this.hour); this.sky.env(true); this.resize();
    this.plants.update(this.cam.position, true); await this.warm();
  }
  // get every material ready, also of things that only turn up when something is pressed (`later`). They are told apart by what they draw into, so the picture they end up in has to be the one that is set
  async warm() { const { r } = this; if (!r.compileAsync) return; const was = r.getRenderTarget(); r.setRenderTarget(this.post.hdr); const away = []; this.scene.traverse(o => { if (o.userData.later && !o.visible) { away.push(o); o.visible = true; } }); const p = r.compileAsync(this.scene, this.cam); for (const o of away) o.visible = false; r.setRenderTarget(was); await Promise.race([p.catch(() => {}), new Promise(k => setTimeout(k, 6000))]); }
  park(x, z, a) { // set the van down on the ground, level with it
    const n = this.M.normal(x, z, 1.5), R = this.van.root; R.position.set(x, this.M.height(x, z), z); R.quaternion.setFromUnitVectors(UP, new V3(...n)).multiply(new THREE.Quaternion().setFromAxisAngle(UP, a)); this.van.body.position.set(0, 0, 0); this.van.body.rotation.set(0, 0, 0); for (const w of ['FL', 'FR', 'RL', 'RR']) this.van.n['Wheel_' + w].position.y = this.van.n['Upright_' + w].position.y = this.van.pivots['Wheel_' + w].pos[1]; this.van.steer = 0; R.updateMatrixWorld(true); this.yaw = a;
  }
  // point given in the van's own frame -> world
  at(x, y, z) { return this.van.root.localToWorld(new V3(x, y, z)); }
  // ---- camera: a shot is a function that fills {p, t, fov}; changing shot glides from where the camera is
  setShot(f, time = 1.6) { this.blend = this.shot && time > 0 ? { p: this.pose.p.clone(), t: this.pose.t.clone(), fov: this.pose.fov, k: 0, time } : null; this.shot = f; }
  resize() {
    const w = this.w = innerWidth, h = this.h = innerHeight, d = devicePixelRatio || 1, pr = Math.min(d, this.tier.ratio) * this.scale; this.W = Math.round(w * pr); this.H = Math.round(h * pr); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }
  // Giving a canvas a new size wipes it, so that only happens right before a frame is drawn. The canvas keeps the screen's own size and just the picture behind it gets finer or coarser
  fit() {
    const { r, w, h, W, H } = this, d = devicePixelRatio || 1, pr = Math.min(d, this.tier.best || this.tier.ratio), k = `${w} ${h} ${pr}`; if (k !== this.fitted) { this.fitted = k; r.setPixelRatio(pr); r.setSize(w, h, false); }
    if (this.post.hdr.width !== W || this.post.hdr.height !== H) this.post.size(W, H);
  }
  on(f) { this.listeners.push(f); }
  off(f) { const i = this.listeners.indexOf(f); if (i >= 0) this.listeners.splice(i, 1); }
  frame(dt) {
    dt = clamp(dt, 0, .1); // a first frame can be stamped from before the clock was started, and time running backwards throws the camera out of the world
    const { cam, pose, sky, van, M } = this; this.t = (this.t || 0) + dt; U.uTime.value += dt;
    this._dt = dt; for (const f of [...this.listeners]) f(dt);
    if (this.hourGoal !== null) { let d = this.hourGoal - this.hour; this.hour = Math.abs(d) < .004 ? this.hourGoal : this.hour + d * (1 - Math.exp(-(this.hourK || 1.6) * dt)); }
    sky.setHour(this.hour); if (this.studio.on) this.studio.light(); else sky.env(); van.update(dt);
    if (this.shot) { const q = this._s ??= { p: new V3(), t: new V3(), fov: 32 }; this.shot(q, dt); if (this.blend) { const b = this.blend; b.k = Math.min(1, b.k + dt / b.time); const e = ease(b.k); // swing around the subject instead of cutting through it
        const a = b.p.clone().sub(b.t), c = q.p.clone().sub(q.t), la = a.length(), lc = c.length(), t = b.t.clone().lerp(q.t, e); a.normalize(); c.normalize(); const ang = a.angleTo(c), d = ang > .02 && ang < 3.0 ? a.multiplyScalar(Math.sin((1 - e) * ang)).add(c.multiplyScalar(Math.sin(e * ang))).divideScalar(Math.sin(ang)) : a.lerp(c, e).normalize(); pose.p.copy(t).addScaledVector(d, lerp(la, lc, e)); pose.t.copy(t); pose.fov = lerp(b.fov, q.fov, e); if (b.k >= 1) this.blend = null; } else { pose.p.copy(q.p); pose.t.copy(q.t); pose.fov = q.fov; } }
    if (this.studio.on) { const g = van.root.position.y + .12; if (pose.p.y < g) pose.p.y = g; } else { const g = M.height(pose.p.x, pose.p.z) + .38; if (pose.p.y < g) pose.p.y = g; }
    cam.position.copy(pose.p);
    // a tall screen needs a wider lens to hold the same width
    const f = pose.fov, asp = this.w / this.h, want = asp < 1.25 ? 2 * Math.atan(Math.tan(f * Math.PI / 360) * Math.min(2.1, 1.25 / asp) ** .8) * 180 / Math.PI : f; if (Math.abs(cam.fov - want) > .01) { cam.fov = want; }
    cam.lookAt(pose.t); if (this.offset) { cam.setViewOffset(this.w, this.h, this.offset[0] * this.w, this.offset[1] * this.h, this.w, this.h); } else if (cam.view) cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); for (const f of this.late) f(dt); // the camera is where it will be drawn from
    const focus = van.root.position, d = cam.position.distanceTo(focus); van.detail(d < 16); sky.setShadow(d < 16 ? 9 : d < 45 ? 26 : 60); sky.place(d > 80 ? cam.position : focus);
    if (!this.studio.on) { this.land.update(cam.position); this.plants.update(cam.position); this.grass.update(cam.position); } this.grass.u.uPush.value.set(focus.x, focus.z, 3, 0); this.props.update(dt, cam.position);
    this.fade = damp(this.fade, this.fadeGoal, 5, dt); if (Math.abs(this.fade - this.fadeGoal) < .004) this.fade = this.fadeGoal; const o = this.post.out.uniforms; o.uFade.value = this.fade; o.uE.value = sky.exposure; o.uLine.value = van.drawn ? 1 : 0; o.uT.value = this.t % 10;
    this.fit(); this.r.info.reset(); if (this.tier.reflect && this.tier.name !== 'phone' && !this.noReflect && !this.studio.on) this.water.reflect(this.r, this.scene, cam, this.W, this.H); else this.water.u.uHasRef.value = 0; this.post.render(this.scene, cam); this.governor(dt);
  }
  // Keep it smooth. When frames come slowly, try fewer pixels; if that doesn't speed them up then pixels weren't the trouble (a phone
  // saving its battery is held to 30 a second whatever it draws), so give them straight back. With time to spare, try more.
  governor(dt) {
    if (document.hidden || this.hold2) return; const G = this.gov ??= { ms: 16.7, t: 0, wait: 3, slow: 20, top: 9, rest: 5, was: null }, m = dt * 1000; G.ms = damp(G.ms, m, 2, dt); G.t += dt; if (G.t < G.wait) return
    const T = this.tier, d = devicePixelRatio || 1, max = Math.min(d, T.best || T.ratio) / Math.min(d, T.ratio), go = (k, wait) => { this.scale = k; G.t = 0; G.wait = wait; this.resize() }, w = G.was; G.was = null
    if (w?.up) { if (G.ms > Math.max(w.ms * 1.1, 18)) { G.rest = Math.min(90, G.rest * 3); go(w.scale, G.rest) } else G.wait = 0; return }
    // screens show a frame at 60 or 30 a second and nothing between, so one small step can look like no help. Try a second before giving up
    if (w && !w.more && G.ms > w.ms * .93 && this.scale > .55) { G.was = { ...w, more: true }; go(Math.max(.5, this.scale * .8), 1.6); return }
    if (w && G.ms > w.ms * .93) { G.slow = w.ms * 1.25; go(w.scale, 4); return }
    if (G.ms > G.slow && this.scale > .5) { G.was = { scale: this.scale, ms: G.ms }; go(Math.max(.5, this.scale * (G.ms > 40 ? .72 : .85)), 1.6); if (this.scale < .75) this.noReflect = true; return }
    if (G.ms < 17.6 && this.scale < max - .01) { if (G.t < G.wait + G.rest) return; G.was = { up: true, scale: this.scale, ms: G.ms }; go(Math.min(max, this.scale * 1.15), 1.6) }
  }
  start() { let last = performance.now(); const loop = n => { if (this.dead) return; requestAnimationFrame(loop); const dt = (n - last) / 1000; last = n; if (!document.hidden && this.seen) { this.hold2 = dt > .6 && last > 0 ? 3 : Math.max(0, (this.hold2 || 0) - 1); this.frame(dt); } }; requestAnimationFrame(loop); }
}

// drag to look around, pinch or scroll to move closer
export class Orbit {
  constructor(el, framed) { // framed: shown inside another page, which keeps its own scrolling
    this.el = el; this.on = false; this.goal = { yaw: .6, pitch: .16, d: 8, t: new V3(0, .95, 0) }; this.now = { yaw: .6, pitch: .16, d: 8, t: new V3(0, .95, 0) }; this.lim = { d: [2.6, 14], pitch: [-.04, 1.35] }; this.fov = 32; this.drift = 0; this.idle = 0; const P = this.ptr = new Map(); let pinch = 0, moved = 0;
    el.addEventListener('pointerdown', e => { if (!this.on) return; try { el.setPointerCapture(e.pointerId); } catch {} P.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; pinch = 0; this.idle = 0; el.classList.add('grab'); });
    el.addEventListener('pointermove', e => { if (!this.on || !P.has(e.pointerId)) return; const a = P.get(e.pointerId), dx = e.clientX - a[0], dy = e.clientY - a[1]; P.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy); this.idle = 0; if (this.seat && P.size === 1) { const s = this.seat, k = 2.6 / Math.min(1100, innerWidth + 300); s.gy += dx * k; s.gp = clamp(s.gp + dy * k, -.9, 1.1); } else if (P.size === 1) { const k = 5.2 / Math.min(1100, innerWidth + 300); this.goal.yaw -= dx * k; this.goal.pitch = clamp(this.goal.pitch + dy * k, ...this.lim.pitch); } else { const [p, q] = [...P.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pinch) this.zoom(pinch / d); pinch = d; } });
    const up = e => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId); pinch = 0; if (!P.size) el.classList.remove('grab'); if (this.on && moved < 8 && e.type === 'pointerup') this.tap?.(e.clientX, e.clientY, e.pointerType); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    if (!framed) el.addEventListener('wheel', e => { if (!this.on) return; e.preventDefault(); this.idle = 0; this.zoom(Math.exp(clamp(e.deltaY, -120, 120) * .0016)); }, { passive: false });
  }
  zoom(k) { if (this.seat) { this.seat.fov = clamp(this.seat.fov * k, 34, 82); return; } this.goal.d = clamp(this.goal.d * k, this.lim.d[0], Math.max(this.lim.d[1], this.goal.d)); }
  look(o, now) { const g = this.goal; if (o.yaw !== undefined) { g.yaw = this.now.yaw + wrap(o.yaw - this.now.yaw); } if (o.pitch !== undefined) g.pitch = o.pitch; if (o.d) g.d = o.d; if (o.t) g.t.set(...o.t); if (o.fov) this.fov = o.fov; if (now) { this.now.yaw = g.yaw; this.now.pitch = g.pitch; this.now.d = g.d; this.now.t.copy(g.t); } }
  // sit somewhere inside: eye in the van's own frame, yaw 0 looks out of the windscreen
  sit(s) { this.seat = s ? { eye: new V3(...s.eye), y: s.yaw, gy: s.yaw, p: s.pitch, gp: s.pitch, fov: s.fov } : null; }
  // the van's frame moves with it, so views stay put on slopes
  shot(E) { return (q, dt) => { const n = this.now, g = this.goal; this.idle += dt; const s = this.seat; if (s) { s.y = damp(s.y, s.gy, 12, dt); s.p = damp(s.p, s.gp, 12, dt); const c = Math.cos(s.p); q.p.copy(s.eye); q.t.set(s.eye.x + Math.sin(s.y) * c, s.eye.y - Math.sin(s.p), s.eye.z + Math.cos(s.y) * c); E.van.root.localToWorld(q.p); E.van.root.localToWorld(q.t); q.fov = s.fov; return; } if (this.drift && this.idle > 5 && !this.ptr.size) g.yaw += this.drift * dt * Math.min(1, (this.idle - 5) / 3); n.yaw = damp(n.yaw, g.yaw, 7, dt); n.pitch = damp(n.pitch, g.pitch, 7, dt); n.d = damp(n.d, g.d, 7, dt); n.t.x = damp(n.t.x, g.t.x, 5, dt); n.t.y = damp(n.t.y, g.t.y, 5, dt); n.t.z = damp(n.t.z, g.t.z, 5, dt);
    const c = Math.cos(n.pitch); q.t.copy(n.t); E.van.root.localToWorld(q.t); const a = n.yaw + (E.yaw || 0); q.p.set(q.t.x + Math.sin(a) * c * n.d, q.t.y + Math.sin(n.pitch) * n.d, q.t.z + Math.cos(a) * c * n.d); q.fov = this.fov; }; }
}
