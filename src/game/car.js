// How the van drives: heavy, a little soft, happy on gravel.
import * as THREE from 'three';
const G = 9.81, WB = 2.92, F = 1.447, R = -1.473, T = .785, H = 1 / 120, clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
const GRIP = { asphalt: [.92, 36, .010], gravel: [.62, 26, .028], dirt: [.66, 20, .035], grass: [.56, 14, .085] }; // grip, top speed, drag
const V3 = THREE.Vector3;
export class Car {
  constructor(E) {
    this.E = E; this.van = E.van; this.M = E.M; this.on = false; this.in = { gas: 0, brake: 0, steer: 0, hand: 0 }; this.x = 0; this.z = 0; this.y = 0; this.yaw = 0; this.vx = 0; this.vz = 0; this.vy = 0; this.r = 0; this.steer = 0; this.acc = 0; this.h = { y: 0, v: 0, p: 0, pv: 0, l: 0, lv: 0 }; this.wh = [0, 0, 0, 0]; this.surface = 'asphalt'; this.speed = 0; this.slip = 0; this.air = 0; this.dist = 0; this.gp = 0; this.gl = 0; this.safe = null; this.hit = 0; this.dust = 0; this.base = ['FL', 'FR', 'RL', 'RR'].map(w => this.van.pivots['Wheel_' + w].pos[1]);
    const g = new THREE.BufferGeometry(), n = this.N = 90; this.pp = new Float32Array(n * 3); this.pa = new Float32Array(n * 3); g.setAttribute('position', new THREE.BufferAttribute(this.pp, 3)); g.setAttribute('a', new THREE.BufferAttribute(this.pa, 3)); this.pt = Array.from({ length: n }, () => ({ t: 9, l: 1, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, s: 1, w: 0 })); this.pi = 0;
    this.puffU = { uC: { value: new THREE.Color() }, uH: { value: 800 } }; const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.puffU, vertexShader: 'attribute vec3 a; varying vec2 vA; uniform float uH; void main(){ vA = a.yz; vec4 v = modelViewMatrix * vec4(position, 1.); gl_PointSize = min(260., a.x * uH / -v.z); gl_Position = projectionMatrix * v; }', fragmentShader: 'varying vec2 vA; uniform vec3 uC; void main(){ vec2 p = gl_PointCoord - .5; float r = length(p) * 2.; float a = vA.x * smoothstep(1., .1, r); if (a < .004) discard; gl_FragColor = vec4(mix(uC, vec3(.75, .82, .86), vA.y), a); }' });
    this.puffs = new THREE.Points(g, m); this.puffs.frustumCulled = false; this.puffs.renderOrder = 8; E.scene.add(this.puffs);
  }
  place(x, z, yaw) { this.x = x; this.z = z; this.yaw = yaw; this.vx = this.vz = this.vy = this.r = this.steer = 0; Object.assign(this.h, { y: 0, v: 0, p: 0, pv: 0, l: 0, lv: 0 }); this.y = this.M.height(x, z); this.E.yaw = yaw; this.ground(); this.y = this.gy; this.pose(1); this.safe = [x, z, yaw]; }
  // back on the nearest road, facing the way it was going
  reset() { const M = this.M; let b = 1e9, best; for (const L of M.roads) { const k = M.near(L, [this.x, this.z]), d = Math.hypot(L.x[k] - this.x, L.z[k] - this.z); if (d < b) { b = d; best = [L, k]; } } const [L, k] = best, a = Math.atan2(L.tx[k], L.tz[k]), s = Math.cos(a - this.yaw) < 0 ? Math.PI : 0; this.place(L.x[k], L.z[k], a + s); }
  ground() {
    const M = this.M, s = Math.sin(this.yaw), c = Math.cos(this.yaw), w = this._w ??= [0, 0, 0, 0]; for (let i = 0; i < 4; i++) { const lz = i < 2 ? F : R, lx = i % 2 ? -T : T; w[i] = M.height(this.x + s * lz + c * lx, this.z + c * lz - s * lx); }
    const f = (w[0] + w[1]) / 2, b = (w[2] + w[3]) / 2, l = (w[0] + w[2]) / 2, r = (w[1] + w[3]) / 2; this.gy = lerp(b, f, -R / WB); this.gpT = Math.atan2(f - b, WB); this.glT = Math.atan2(l - r, 2 * T); return w;
  }
  step(dt) {
    const { M, in: I } = this, s = Math.sin(this.yaw), c = Math.cos(this.yaw); let u = this.vx * s + this.vz * c, w = this.vx * c - this.vz * s; const A = Math.abs(u);
    const road = M.roadAt(this.x, this.z), kind = road && Math.abs(road.off) < road.road.half + .4 ? road.road.kind : 'grass'; this.surface = kind; const [mu, top, drag] = GRIP[kind], grounded = this.y <= this.gy + .03; this.grounded = grounded;
    const lim = lerp(.60, .062, Math.pow(clamp(A / 34, 0, 1), .55)); this.steer += clamp(I.steer * lim - this.steer, -(1.5 - A * .022) * dt, (1.5 - A * .022) * dt);
    if (grounded) {
      const gas = I.gas, dir = u < -.4 && !gas ? -1 : 1; let a = 0;
      if (gas) a += gas * (u < -.3 ? 7 : 4.9 * Math.max(0, 1 - Math.pow(Math.max(0, u) / top, 1.6))); if (I.brake) a -= I.brake * (u > .4 ? 8.6 * Math.min(1, mu * 1.25) : 2.9 * Math.max(0, 1 + u / 6.5)); if (!gas && !I.brake) a -= clamp(u * 2, -1, 1) * .55; a -= u * drag * 6 * .2 + u * A * .0011; if (A > top) a -= (A - top) * Math.sign(u) * .9; if (I.hand) a -= clamp(u * 3, -1, 1) * 5.2 * mu; void dir;
      a -= G * Math.sin(this.gp); u += a * dt; if (!gas && !I.brake && Math.abs(u) < .25 && Math.abs(this.gp) < .5) u *= 1 - Math.min(1, 9 * dt); this.ax = a;
      let grip = mu * (I.hand ? .46 : 1); const want = u * Math.tan(this.steer) / WB, cap = mu * G * 1.08 / Math.max(Math.abs(u), 3); const rT = clamp(want, -cap, cap) * (I.hand && A > 4 ? 1.55 : 1); this.r += (rT - this.r) * (1 - Math.exp(-(kind === 'asphalt' ? 11 : 7.5) * dt));
      const side = -G * Math.sin(this.gl) * .25, q = clamp(-w * 11, -grip * G, grip * G); w += (q + side) * dt; this.slip = lerp(this.slip, Math.abs(w), .06); this.ay = this.r * u;
    } else { this.ax = 0; this.ay = 0; }
    this.vx = u * s + w * c; this.vz = u * c - w * s; this.yaw += this.r * dt; this.x += this.vx * dt; this.z += this.vz * dt; this.u = u; this.dist += Math.hypot(this.vx, this.vz) * dt;
    // height: rides the ground, flies off crests
    const old = this.gy; this.ground(); const rate = (this.gy - old) / dt; this.vy -= G * dt; let ny = this.y + this.vy * dt; if (ny <= this.gy) { const imp = clamp(rate, -9, 9) - this.vy; if (this.air > .12 && imp > 1.5) { this.h.v -= Math.min(2.2, imp * .5); this.land?.(imp); this.puff(10, .8); } ny = this.gy; this.vy = clamp(rate, -9, 9); this.air = 0; } else this.air += dt; this.y = ny;
    const k = grounded ? 1 - Math.exp(-14 * dt) : 1 - Math.exp(-1.2 * dt); this.gp += (this.gpT - this.gp) * k; this.gl += (this.glT - this.gl) * k;
    // the body on its springs
    const h = this.h, n = kind === 'asphalt' ? .10 : kind === 'grass' ? 1 : .6, d = this.dist, j = Math.min(1, A / 9) * n; const b1 = Math.sin(d * 2.9) + Math.sin(d * 5.3 + 1), b2 = Math.sin(d * 3.7 + 2) + Math.sin(d * 1.7);
    h.v += (-h.y * 105 - h.v * 10 + b1 * j * 1.25) * dt; h.pv += (-(h.p - clamp(this.ax, -9, 6) * .0062) * 80 - h.pv * 9.5 + b2 * j * .28) * dt; h.lv += (-(h.l - clamp(this.ay, -9, 9) * .0085) * 62 - h.lv * 8 + b1 * j * .22 * Math.sin(d * .9)) * dt; h.y = clamp(h.y + h.v * dt, -.11, .10); h.p = clamp(h.p + h.pv * dt, -.09, .09); h.l = clamp(h.l + h.lv * dt, -.11, .11);
    this.collide(dt); this.hit *= Math.exp(-5 * dt);
    // too deep, or off the map
    const deep = M.ground(this.x, this.z) < -.55 && !road; if (deep || Math.abs(this.x) > 868 || Math.abs(this.z) > 868) this.sunk?.(deep); else if (M.ground(this.x, this.z) < -.02 && !road) { this.vx *= 1 - 1.7 * dt; this.vz *= 1 - 1.7 * dt; if (A > 3) this.puff(1, .8, 1); }
  }
  bump(cx, cz, rad, off, soft) { // one circle of the van against one circle of the world
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), px = this.x + s * off, pz = this.z + c * off, dx = px - cx, dz = pz - cz, d = Math.hypot(dx, dz), m = rad + .93 - d; if (m <= 0 || d < .001) return; const nx = dx / d, nz = dz / d; this.x += nx * m; this.z += nz * m; const vn = this.vx * nx + this.vz * nz; if (vn < 0) { const hard = -vn; this.vx -= nx * vn * 1.22; this.vz -= nz * vn * 1.22; this.vx *= .94; this.vz *= .94; this.r += clamp((nx * c - nz * s) * off * hard * .16, -1.6, 1.6); if (hard > 1.2 && this.hit < .2) { this.hit = 1; this.E.shake = Math.min(1, hard * .09); this.h.lv += (nx * c - nz * s) * hard * .06; this.h.pv += hard * .05; this.crash?.(hard, soft); } }
  }
  collide() {
    const P = this.E.plants, S = this.E.props.solid, x = this.x, z = this.z; for (const o of [1.45, 0, -1.45]) { P.solid.each(x, z, 6, t => this.bump(t.x, t.z, Math.min(.5, t.r || .3), o)); P.solidRocks.each(x, z, 7, t => this.bump(t.x, t.z, t.r || .6, o)); }
    if ((this._c = (this._c || 0) + 1) % 30 === 1) this.closeBy = S.filter(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 < 900); for (const q of this.closeBy || []) for (const o of [1.45, 0, -1.45]) this.bump(q[0], q[1], q[2], o, q[3]);
  }
  update(dt) {
    if (!this.on) { this.puffStep(dt); return; } this.acc += dt; let n = 0; while (this.acc >= H && n++ < 14) { this.step(H); this.acc -= H; } if (n >= 14) this.acc = 0; this.speed = Math.hypot(this.vx, this.vz); this.pose(dt);
    const off = this.surface !== 'asphalt', sp = this.speed; if (off && this.grounded && sp > 3) { this._pf = (this._pf || 0) + dt * Math.min(34, sp * 1.5 + this.slip * 8); while (this._pf > 1) { this._pf--; this.puff(1, Math.min(1, sp / 14)); } } else if (this.slip > 2.4 && sp > 5) this.puff(1, .3); this.puffStep(dt);
    this.van.k.dust.value = clamp(this.van.k.dust.value + (off ? sp * dt * .0011 : -sp * dt * .0002), 0, this.maxDust ?? .75);
  }
  pose() {
    const { van, E } = this, q = this._q ??= new THREE.Quaternion(), e = this._e ??= new THREE.Euler(0, 0, 0, 'YXZ'); e.set(-this.gp, this.yaw, this.gl); q.setFromEuler(e); van.root.position.set(this.x, this.y, this.z); van.root.quaternion.copy(q); E.yaw = this.yaw;
    van.body.position.set(0, this.h.y, 0); van.body.rotation.set(-this.h.p, 0, this.h.l); van.steer = this.steer; van.spin = (van.spin + (this.u || 0) * (this.dt = E._dt || 1 / 60) / .338) % 6283.185; van.lamps.brake = !this.parked && (this.in.brake && this.u > .3 || this.in.hand) ? 1 : 0;
    const w = this._w; ['FL', 'FR', 'RL', 'RR'].forEach((n, i) => { const lz = i < 2 ? F : R, lx = i % 2 ? -T : T, pl = this.y + Math.tan(this.gp) * lz + Math.tan(this.gl) * lx; this.wh[i] = lerp(this.wh[i], clamp((this.air > .05 ? pl - .08 : w[i]) - pl, -.09, .075), .35); van.n['Wheel_' + n].position.y = van.n['Upright_' + n].position.y = this.base[i] + this.wh[i]; }); van.contact.value = clamp(1 - (this.y - this.gy) * 2, 0, 1);
  }
  puff(n, k, wet = 0) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); for (let i = 0; i < n; i++) { const p = this.pt[this.pi = (this.pi + 1) % this.N], side = Math.random() < .5 ? T : -T, rear = wet && Math.random() < .5 ? F : R; Object.assign(p, { t: 0, l: wet ? .7 : 1.3 + Math.random() * 1.2, x: this.x + s * rear + c * side, y: this.y + .15, z: this.z + c * rear - s * side, vx: this.vx * .22 + (Math.random() - .5) * 1.6, vy: wet ? 2.6 : .5 + Math.random() * .8, vz: this.vz * .22 + (Math.random() - .5) * 1.6, s: (.5 + Math.random() * .5) * (wet ? .6 : 1), k: k * (wet ? .4 : .30), w: wet }); } }
  puffStep(dt) { let any = false; this.pt.forEach((p, i) => { const o = i * 3; if (p.t < p.l) { p.t += dt; any = true; if (p.w) p.vy -= 7 * dt; else p.vy *= 1 - dt; p.vx *= 1 - 1.4 * dt; p.vz *= 1 - 1.4 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const t = Math.min(1, p.t / p.l); this.pp.set([p.x, p.y, p.z], o); this.pa.set([p.s * (1 + t * 3.4), p.k * Math.min(1, t * 9) * (1 - t) ** 1.4, p.w], o); } else this.pa[o + 1] = 0; }); this.puffs.visible = any; if (any) { const g = this.puffs.geometry.attributes; g.position.needsUpdate = g.a.needsUpdate = true; const U = this.E.sky.sunLight; const c = this.E.dustLight || [.5, .42, .32]; this.puffU.uC.value.setRGB(...c); void U; this.puffU.uH.value = this.E.H / (2 * Math.tan(this.E.cam.fov * Math.PI / 360)); } }
  // steer itself along a line of points: used for the opening shot and for checks
  auto(path, i, vmax) { let k = i; const n = path.length; let b = 1e9; for (let j = i; j < Math.min(n, i + 30); j++) { const d = (path[j][0] - this.x) ** 2 + (path[j][1] - this.z) ** 2; if (d < b) { b = d; k = j; } } const look = Math.min(n - 1, k + 3 + Math.round(this.speed * .42)), p = path[look], a = Math.atan2(p[0] - this.x, p[1] - this.z), e = Math.atan2(Math.sin(a - this.yaw), Math.cos(a - this.yaw)); const lim = lerp(.60, .062, Math.pow(clamp(this.speed / 34, 0, 1), .55)); this.in.steer = Math.abs(e) > 1.7 ? Math.sign(e) : clamp(Math.atan(2 * WB * Math.sin(e) / Math.max(2, Math.hypot(p[0] - this.x, p[1] - this.z))) / lim, -1, 1);
    let bend = 0; for (let j = k + 4; j < Math.min(n - 5, k + 34); j += 5) { const a1 = Math.atan2(path[j][0] - path[j - 4][0], path[j][1] - path[j - 4][1]), a2 = Math.atan2(path[j + 4][0] - path[j][0], path[j + 4][1] - path[j][1]); bend = Math.max(bend, Math.abs(Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1))) / 8); } const v = Math.min(vmax, Math.sqrt(GRIP[this.surface][0] * G * .55 / Math.max(.004, bend)), Math.sqrt(2 * 4 * Math.max(0, (n - 1 - k) * 2 - 3)) + .4); this.in.gas = this.speed < v ? 1 : 0; this.in.brake = this.speed > v + 1.5 ? Math.min(1, (this.speed - v) * .3) : 0; return k; }
}
