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
import { Van, LINES } from './van/van.js';

export const TIERS = {
  high: { name: 'high', shadow: 2048, trees: 1, near: 85, nearMax: 420, shrubs: 500, grass: 42000, grassR: 42, reflect: .5, msaa: 4, lod: 1, ratio: 2, van: 'van.glb' },
  mid: { name: 'mid', shadow: 2048, trees: 1, near: 60, nearMax: 260, shrubs: 300, grass: 20000, grassR: 32, reflect: .35, msaa: 4, lod: .8, ratio: 1.5, van: 'van.glb' },
  phone: { name: 'phone', shadow: 1024, trees: .7, near: 42, nearMax: 130, shrubs: 120, grass: 9000, grassR: 22, reflect: 0, msaa: 2, lod: .5, ratio: 2, van: 'van-lite.glb' },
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
    this.tier = tier; this.canvas = canvas; this.listeners = []; this.hour = 18.25; this.hourGoal = null; this.cam = new THREE.PerspectiveCamera(32, 1, .12, 6000); this.cam.layers.enableAll(); this.cam.layers.disable(LINES);
    const r = this.r = new THREE.WebGLRenderer({ canvas, context, antialias: false, powerPreference: 'high-performance', stencil: false }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false; r.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene(); this.pose = { p: new V3(0, 5, 20), t: new V3(), fov: 32 }; this.shot = null; this.blend = null; this.scale = 1; this.slow = 0; this.fade = 0; this.fadeGoal = 0; this.shake = 0; this.wet = 0;
  }
  async build(onStep, url, data) {
    const step = async (k, t) => { onStep?.(k, t); await breathe(); }, S = this.scene, T = this.tier, r = this.r;
    let got = 0; const load = Van.load(url + T.van, (a, b) => { got = b ? a / b : Math.min(1, a / 3.2e6); onStep?.(null, null, got); }, data);
    await step(.05, 'Raising the mountains'); this.M = buildMap(); await step(.2, 'Hanging the sky'); this.sky = new Sky(S, r, T); this.land = new Land(this.M, T); S.add(this.land.group);
    await step(.35, 'Planting aspens'); this.plants = new Plants(this.M, r, T); S.add(this.plants.group); await step(.55, 'Letting the grass grow'); this.grass = new Grass(this.land, T); S.add(this.grass.mesh);
    await step(.62, 'Filling the lake'); this.water = new Water(this.M, this.land, T); S.add(this.water.group); this.props = new Props(this.M, T); S.add(this.props.group); this.post = new Post(r, T); this.studio = new Studio(this);
    await step(.7, 'Rolling out the van'); this.van = await load; S.add(this.van.root); await step(.88, 'Waiting for the light');
    this.sky.setHour(this.hour); this.sky.env(true); this.resize();
    // compile everything before the curtain goes up
    this.plants.update(this.cam.position, true); if (r.compileAsync) await Promise.race([r.compileAsync(S, this.cam).catch(() => {}), new Promise(k => setTimeout(k, 6000))]); await step(1, '');
  }
  park(x, z, a) { // set the van down on the ground, level with it
    const n = this.M.normal(x, z, 1.5), R = this.van.root; R.position.set(x, this.M.height(x, z), z); R.quaternion.setFromUnitVectors(UP, new V3(...n)).multiply(new THREE.Quaternion().setFromAxisAngle(UP, a)); this.van.body.position.set(0, 0, 0); this.van.body.rotation.set(0, 0, 0); for (const w of ['FL', 'FR', 'RL', 'RR']) this.van.n['Wheel_' + w].position.y = this.van.n['Upright_' + w].position.y = this.van.pivots['Wheel_' + w].pos[1]; this.van.steer = 0; R.updateMatrixWorld(true); this.yaw = a;
  }
  // point given in the van's own frame -> world
  at(x, y, z) { return this.van.root.localToWorld(new V3(x, y, z)); }
  // ---- camera: a shot is a function that fills {p, t, fov}; changing shot glides from where the camera is
  setShot(f, time = 1.6) { this.blend = this.shot && time > 0 ? { p: this.pose.p.clone(), t: this.pose.t.clone(), fov: this.pose.fov, k: 0, time } : null; this.shot = f; }
  resize() {
    this.due = 1; const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, this.tier.ratio) * this.scale; this.w = w; this.h = h; this.r.setPixelRatio(pr); this.r.setSize(w, h, false); const W = Math.round(w * pr), H = Math.round(h * pr); this.post.size(W, H); this.W = W; this.H = H; this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }
  on(f) { this.listeners.push(f); }
  off(f) { const i = this.listeners.indexOf(f); if (i >= 0) this.listeners.splice(i, 1); }
  frame(dt) {
    U.uVan.value.w = 0;
    dt = Math.min(dt, .1); const { cam, pose, sky, van, M } = this; this.t = (this.t || 0) + dt; U.uTime.value += dt;
    this._dt = dt; for (const f of [...this.listeners]) f(dt); if (this.still && !this.due) return; this.due = 0; // a page covers the view: keep the last picture
    if (this.hourGoal !== null) { let d = this.hourGoal - this.hour; this.hour = Math.abs(d) < .004 ? this.hourGoal : this.hour + d * (1 - Math.exp(-(this.hourK || 1.6) * dt)); }
    sky.setHour(this.hour); if (this.studio.on) this.studio.light(); else sky.env(); van.update(dt);
    if (this.shot) { const q = this._s ??= { p: new V3(), t: new V3(), fov: 32 }; this.shot(q, dt); if (this.blend) { const b = this.blend; b.k = Math.min(1, b.k + dt / b.time); const e = ease(b.k); // swing around the subject instead of cutting through it
        const a = b.p.clone().sub(b.t), c = q.p.clone().sub(q.t), la = a.length(), lc = c.length(), t = b.t.clone().lerp(q.t, e); a.normalize(); c.normalize(); const ang = a.angleTo(c), d = ang > .02 && ang < 3.0 ? a.multiplyScalar(Math.sin((1 - e) * ang)).add(c.multiplyScalar(Math.sin(e * ang))).divideScalar(Math.sin(ang)) : a.lerp(c, e).normalize(); pose.p.copy(t).addScaledVector(d, lerp(la, lc, e)); pose.t.copy(t); pose.fov = lerp(b.fov, q.fov, e); if (b.k >= 1) this.blend = null; } else { pose.p.copy(q.p); pose.t.copy(q.t); pose.fov = q.fov; } }
    if (this.studio.on) { const g = van.root.position.y + .12; if (pose.p.y < g) pose.p.y = g; } else if (!this.inside) { const g = M.height(pose.p.x, pose.p.z) + .38; if (pose.p.y < g) pose.p.y = g; }
    cam.position.copy(pose.p); if (this.shake > .001) { this.shake *= Math.exp(-6 * dt); const s = this.shake; cam.position.x += Math.sin(this.t * 71) * s * .12; cam.position.y += Math.sin(this.t * 83 + 1) * s * .12; }
    // a tall screen needs a wider lens to hold the same width
    const f = pose.fov, asp = this.w / this.h, want = asp < 1.25 && !this.keepLens ? 2 * Math.atan(Math.tan(f * Math.PI / 360) * Math.min(2.1, 1.25 / asp) ** .8) * 180 / Math.PI : f; if (Math.abs(cam.fov - want) > .01) { cam.fov = want; }
    cam.lookAt(pose.t); if (this.offset) { cam.setViewOffset(this.w, this.h, this.offset[0] * this.w, this.offset[1] * this.h, this.w, this.h); } else if (cam.view) cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = this.focus || van.root.position, d = cam.position.distanceTo(focus); van.detail(d < 16); sky.setShadow(d < 16 ? 9 : d < 45 ? 26 : 60); sky.place(d > 80 ? cam.position : focus);
    if (!this.studio.on) { this.land.update(cam.position); this.plants.update(cam.position); this.grass.update(cam.position); } { const g = this.trample || [van.root.position.x, van.root.position.z, 3]; this.grass.u.uPush.value.set(g[0], g[1], g[2], 0); } this.props.update(dt, cam.position);
    this.fade = damp(this.fade, this.fadeGoal, 5, dt); if (Math.abs(this.fade - this.fadeGoal) < .004) this.fade = this.fadeGoal; const o = this.post.out.uniforms; o.uFade.value = this.fade; o.uE.value = sky.exposure; o.uLine.value = van.drawn ? 1 : 0; o.uT.value = this.t % 10; o.uFlash.value = Math.max(0, o.uFlash.value - dt * 2.2);
    this.r.info.reset(); if (this.tier.reflect && !this.noReflect && !this.studio.on) this.water.reflect(this.r, this.scene, cam, this.W, this.H); else this.water.u.uHasRef.value = 0; this.post.render(this.scene, cam); this.governor(dt);
  }
  // keep it smooth: trade pixels for frames, a step at a time. A covered window ticks about once a second; that says nothing about speed
  governor(dt) {
    if (document.hidden || this.t < 4 || this.hold || this.hold2) return; this.ms = damp(this.ms || 16, dt * 1000, 1.2, dt); this.since = (this.since || 0) + dt; if (this.since < 2.2) return;
    if (this.ms > 25 && this.scale > .5) { this.scale = Math.max(.5, this.scale * (this.ms > 40 ? .72 : .86)); this.since = 0; this.resize(); if (this.scale < .75 && !this.noReflect) this.noReflect = true; }
    else if (this.ms < 13 && this.scale < 1 && (this.ups || 0) < 3) { this.ups = (this.ups || 0) + 1; this.scale = Math.min(1, this.scale * 1.15); this.since = -4; this.resize(); }
  }
  start() { let last = performance.now(); const loop = n => { if (this.dead) return; requestAnimationFrame(loop); const dt = (n - last) / 1000; last = n; if (!document.hidden) { this.hold2 = dt > .6 && last > 0 ? 3 : Math.max(0, (this.hold2 || 0) - 1); this.frame(dt); } }; requestAnimationFrame(loop); }
  // a real photo of what the camera sees
  photo(w = 960, h = 640, q = .86) {
    const { r, post, cam } = this, old = { asp: cam.aspect, view: this.offset }; if (!this.shotT || this.shotT.width !== w || this.shotT.height !== h) { this.shotT?.dispose(); this.shotT = new THREE.WebGLRenderTarget(w, h); } cam.clearViewOffset(); cam.aspect = w / h; cam.fov = this.pose.fov; cam.updateProjectionMatrix(); post.size(w, h); post.out.uniforms.uFade.value = 0; post.out.uniforms.uFlash.value = 0; post.render(this.scene, cam, this.shotT);
    const b = new Uint8Array(w * h * 4); r.readRenderTargetPixels(this.shotT, 0, 0, w, h, b); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h); for (let y = 0; y < h; y++) im.data.set(b.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; x.putImageData(im, 0, 0);
    cam.aspect = old.asp; cam.updateProjectionMatrix(); post.size(this.W, this.H); return c;
  }
}

// drag to look around, pinch or scroll to move closer
export class Orbit {
  constructor(el) {
    this.el = el; this.on = false; this.goal = { yaw: .6, pitch: .16, d: 8, t: new V3(0, .95, 0) }; this.now = { yaw: .6, pitch: .16, d: 8, t: new V3(0, .95, 0) }; this.lim = { d: [2.6, 14], pitch: [-.04, 1.35] }; this.fov = 32; this.drift = 0; this.idle = 0; const P = this.ptr = new Map(); let pinch = 0, moved = 0;
    el.addEventListener('pointerdown', e => { if (!this.on) return; try { el.setPointerCapture(e.pointerId); } catch {} P.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; pinch = 0; this.idle = 0; el.classList.add('grab'); });
    el.addEventListener('pointermove', e => { if (!this.on || !P.has(e.pointerId)) return; const a = P.get(e.pointerId), dx = e.clientX - a[0], dy = e.clientY - a[1]; P.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy); this.idle = 0; if (this.seat && P.size === 1) { const s = this.seat, k = 2.6 / Math.min(1100, innerWidth + 300); s.gy += dx * k; s.gp = clamp(s.gp + dy * k, -.9, 1.1); } else if (P.size === 1) { const k = 5.2 / Math.min(1100, innerWidth + 300); this.goal.yaw -= dx * k; this.goal.pitch = clamp(this.goal.pitch + dy * k, ...this.lim.pitch); } else { const [p, q] = [...P.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pinch) this.zoom(pinch / d); pinch = d; } });
    const up = e => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId); pinch = 0; if (!P.size) el.classList.remove('grab'); if (this.on && moved < 8 && e.type === 'pointerup') this.tap?.(e.clientX, e.clientY); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { if (!this.on) return; e.preventDefault(); this.idle = 0; this.zoom(Math.exp(clamp(e.deltaY, -120, 120) * .0016)); }, { passive: false });
  }
  zoom(k) { if (this.seat) { this.seat.fov = clamp(this.seat.fov * k, 34, 82); return; } this.goal.d = clamp(this.goal.d * k, this.lim.d[0], Math.max(this.lim.d[1], this.goal.d)); }
  look(o, now) { const g = this.goal; if (o.yaw !== undefined) { g.yaw = this.now.yaw + wrap(o.yaw - this.now.yaw); } if (o.pitch !== undefined) g.pitch = o.pitch; if (o.d) g.d = o.d; if (o.t) g.t.set(...o.t); if (o.fov) this.fov = o.fov; if (now) { this.now.yaw = g.yaw; this.now.pitch = g.pitch; this.now.d = g.d; this.now.t.copy(g.t); } }
  // sit somewhere inside: eye in the van's own frame, yaw 0 looks out of the windscreen
  sit(s) { this.seat = s ? { eye: new V3(...s.eye), y: s.yaw, gy: s.yaw, p: s.pitch, gp: s.pitch, fov: s.fov } : null; }
  // the van's frame moves with it, so views stay put on slopes
  shot(E) { return (q, dt) => { const n = this.now, g = this.goal; this.idle += dt; const s = this.seat; if (s) { s.y = damp(s.y, s.gy, 12, dt); s.p = damp(s.p, s.gp, 12, dt); const c = Math.cos(s.p); q.p.copy(s.eye); q.t.set(s.eye.x + Math.sin(s.y) * c, s.eye.y - Math.sin(s.p), s.eye.z + Math.cos(s.y) * c); E.van.root.localToWorld(q.p); E.van.root.localToWorld(q.t); q.fov = s.fov; return; } if (this.drift && this.idle > 5 && !this.ptr.size) g.yaw += this.drift * dt * Math.min(1, (this.idle - 5) / 3); n.yaw = damp(n.yaw, g.yaw, 7, dt); n.pitch = damp(n.pitch, g.pitch, 7, dt); n.d = damp(n.d, g.d, 7, dt); n.t.x = damp(n.t.x, g.t.x, 5, dt); n.t.y = damp(n.t.y, g.t.y, 5, dt); n.t.z = damp(n.t.z, g.t.z, 5, dt);
    const c = Math.cos(n.pitch); q.t.copy(n.t); E.van.root.localToWorld(q.t); const a = n.yaw + (E.yaw || 0); q.p.set(q.t.x + Math.sin(a) * c * n.d, q.t.y + Math.sin(n.pitch) * n.d, q.t.z + Math.cos(a) * c * n.d); q.fov = this.fov; }; }
}
