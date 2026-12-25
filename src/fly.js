// Moving between outside and inside without a cut: around the van, up to the side door and in through it.
import { CatmullRomCurve3, Vector3 } from 'three';
import { clamp, wrap } from './engine.js';

const V = (x, y, z) => new Vector3(x, y, z), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const DOOR = [V(-2.5, 1.52, -.08), V(-1.5, 1.50, -.08), V(-.85, 1.48, -.08)], ROOM = V(.5, 1.2, -.55);
const ahead = s => { const c = Math.cos(s.pitch); return V(s.eye[0] + Math.sin(s.yaw) * c, s.eye[1] - Math.sin(s.pitch), s.eye[2] + Math.cos(s.yaw) * c); };

// round the outside, wide enough to clear the bumpers
function around(from, to) {
  const a = Math.atan2(from.x, from.z), b = a + wrap(Math.atan2(to.x, to.z) - a), r0 = Math.hypot(from.x, from.z), r1 = Math.hypot(to.x, to.z), n = Math.ceil(Math.abs(b - a) / .35), out = [];
  for (let i = 1; i < n; i++) { const t = i / n, q = a + (b - a) * t, r = Math.max(r0 + (r1 - r0) * t, Math.hypot(1.9 * Math.sin(q), 3.4 * Math.cos(q))); out.push(V(Math.sin(q) * r, from.y + (to.y - from.y) * smooth(0, 1, t), Math.cos(q) * r)); } return out;
}

export class Fly {
  constructor(E, orbit) { this.E = E; this.orbit = orbit; }
  run(pts, look, fov, time) {
    const { E } = this, R = E.van.root, c = new CatmullRomCurve3(pts, false, 'centripetal'), f0 = E.pose.fov; c.arcLengthDivisions = 300; let t = 0;
    return new Promise(done => E.setShot((q, dt) => { t = Math.min(1, t + dt / time); const u = smooth(0, 1, t); c.getPointAt(u, q.p); look(u, q.t); R.localToWorld(q.p); R.localToWorld(q.t); q.fov = f0 + (fov - f0) * u; if (t >= 1 && !this.over) { this.over = true; done(); } }, 0)).finally(() => { this.over = false; });
  }
  here() { const R = this.E.van.root; return [R.worldToLocal(this.E.pose.p.clone()), R.worldToLocal(this.E.pose.t.clone())]; }
  length(p) { let l = 0; for (let i = 1; i < p.length; i++) l += p[i].distanceTo(p[i - 1]); return l; }
  end(spot) { this.orbit.sit(spot); this.E.setShot(this.orbit.shot(this.E), 0); }
  async in(spot) {
    const [p, t] = this.here(), pts = [p, ...around(p, DOOR[0]), ...DOOR, ...(spot.via || []).map(q => V(...q)), V(...spot.eye)], z = ahead(spot);
    await this.run(pts, (u, o) => o.copy(t).lerp(ROOM, smooth(0, .5, u)).lerp(z, smooth(.62, 1, u)), spot.fov, clamp(1.5 + this.length(pts) * .17, 2.4, 3.8)); this.end(spot);
  }
  async out(spot) { // back out, looking at the van the whole way
    const [p, t] = this.here(), o = this.orbit, g = o.goal, q = { p: V(0, 0, 0), t: V(0, 0, 0), fov: 0 }; o.sit(null); o.look({ yaw: g.yaw, pitch: g.pitch, d: g.d }, true); o.shot(this.E)(q, 0); const R = this.E.van.root, e = R.worldToLocal(q.p), z = R.worldToLocal(q.t);
    const pts = [p, ...(spot.via || []).map(k => V(...k)).reverse(), ...[...DOOR].reverse(), ...around(DOOR[0], e), e];
    await this.run(pts, (u, k) => k.copy(t).lerp(ROOM, smooth(0, .3, u)).lerp(z, smooth(.4, 1, u)), q.fov, clamp(1.5 + this.length(pts) * .17, 2.4, 3.8)); this.end(null);
  }
  async move(from, to) { // from one place inside to another
    const [p, t] = this.here(), pts = [p, ...(from.via || []).map(k => V(...k)).reverse(), ...(to.via || []).map(k => V(...k)), V(...to.eye)].filter((q, i, l) => !i || q.distanceTo(l[i - 1]) > .02), a = t.sub(p), y = Math.atan2(a.x, a.z), dy = wrap(to.yaw - y), h = -Math.asin(clamp(a.y / a.length(), -1, 1)); const q = V(0, 0, 0), c = new CatmullRomCurve3(pts, false, 'centripetal');
    await this.run(pts, (u, o) => { const s = smooth(.05, .95, u), Y = y + dy * s, P = h + (to.pitch - h) * s, C = Math.cos(P); c.getPointAt(u, q); o.set(q.x + Math.sin(Y) * C, q.y - Math.sin(P), q.z + Math.cos(Y) * C); }, to.fov, clamp(1 + this.length(pts) * .5 + Math.abs(dy) * .15, 1.4, 2.6)); this.end(to);
  }
}
