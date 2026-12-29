// The small things that work: water in the sink, the radio, the hazard lights, a fire that takes another log and a lake for skipping stones.
import * as THREE from 'three';
import { atmos } from './world/sky.js';
import { tune } from './tune.js';
import { damp } from './engine.js';

const V3 = THREE.Vector3, RATE = 22050, TUNED = 92.9;
// in the van's own frame: the mouth of the tap, the floor of the sink under it, and the way the water runs to the drain
const MOUTH = [.6665, 1.379, -.677], FLOOR = 1.1165, FALL = MOUTH[1] - FLOOR, DRAIN = [-.0665, -.041];
// the dash leans eight degrees: across it, up it, out of it
const lean = 8 * Math.PI / 180; export const dash = (u, v, w) => [-u, 1.285 + v * Math.cos(lean) + w * Math.sin(lean), 1.255 + v * Math.sin(lean) - w * Math.cos(lean)];
const face = (m, u, v, w) => { m.position.set(...dash(u, v, w)); m.rotation.set(-lean, Math.PI, 0, 'YXZ'); return m; };

// what can be pressed though it is not a part of its own. Pick draws these and nobody else does
export function spots() {
  const box = (w, h, d, x, y, z, ry = 0) => new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), flat = (w, h, u, v, k) => { const m = face(new THREE.Object3D(), u, v, k); m.updateMatrix(); return new THREE.PlaneGeometry(w, h).applyMatrix4(m.matrix); }, tri = (r, k) => { const m = face(new THREE.Object3D(), -.169, -.0403, k); m.updateMatrix(); return new THREE.CircleGeometry(r, 3, Math.PI / 2).scale(.94, 1, 1).applyMatrix4(m.matrix); };
  return [
    { name: 'B_tap', act: 'tap', piece: 'kitchen', geo: [box(.05, .21, .12, .772, 1.37, -.585), box(.14, .10, .035, .717, 1.425, -.640, -.63), new THREE.PlaneGeometry(.25, .30).rotateX(-Math.PI / 2).translate(.600, 1.2665, -.718)] },
    { name: 'Dash_radio', act: 'radio', geo: [flat(.183, .056, .064, -.10125, .0113), flat(.022, .050, -.012, -.1025, .0236)], shine: [flat(.0989, .0157, .0618, -.1017, .0111)] }, { name: 'Dash_hazard', act: 'hazard', geo: [flat(.040, .036, -.169, -.0355, .0116)], shine: [tri(.0190, .0113)] },
  ];
}

// clear water: what it reflects, and little else
const water = (key, o) => atmos(new THREE.MeshStandardMaterial({ color: '#e9f1f1', roughness: .07, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), { key, ...o, vertHead: `uniform vec4 uTap; ${o.vertHead}`, fragHead: `uniform vec4 uTap; ${o.fragHead}`,
  light: `float film = 1.; ${o.light} vec3 shine = min(totalSpecular * .75, vec3(3.)); outgoingLight = totalDiffuse * .5 + shine; diffuseColor.a = clamp(film + max(shine.r, max(shine.g, shine.b)) * step(.001, film), 0., 1.);` });

class Tap {
  constructor(van) {
    this.van = van; this.u = { value: new THREE.Vector4(0, 0, 0, 0) }; this.t = 0; this.drops = []; // how far down the water has come, how far down it has stopped, the splash, the wet floor
    const g = this.g = new THREE.Group(), add = (geo, m, x, y, z) => { m.userData.uniforms = { uTap: this.u }; const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.userData.line = true; o.frustumCulled = false; o.renderOrder = 4; o.receiveShadow = true; o.visible = false; o.userData.later = true; g.add(o); return o; };
    // the stream draws in as it falls, and is never quite still
    this.stream = add(new THREE.CylinderGeometry(1, 1, 1, 14, 40, true), water('tap', { vertHead: 'varying float vF;',
      vert: `float f = mix(uTap.y, uTap.x, .5 - position.y), a = atan(position.z, position.x); vF = f; float r = mix(.0066, .0043, sqrt(f)) * (1. + (.09 * sin(f * 31. - uTime * 41.) + .06 * sin(f * 67. - uTime * 63. + a * 2.) + .05 * sin(a * 3. + uTime * 23. + f * 9.)) * smoothstep(0., .25, f)) * (1. - smoothstep(.985, 1., .5 - position.y) * (1. - step(.995, uTap.x)));
        transformed = vec3(position.x * r + .0011 * sin(uTime * 8.3 + f * 6.) * f, -f * ${FALL.toFixed(4)}, position.z * r + .0009 * sin(uTime * 6.1 + f * 8.) * f);`, fragHead: 'varying float vF;', norm: 'normal = normalize(normal + (texture2D(uNoise, vec2(vF * 1.7 - uTime * 1.9, vF * .4)).rgb - .5) * .7);', light: 'float edge = 1. - abs(dot(normalize(vViewPosition), normal)); film = .16 + .55 * edge * edge;' }), ...MOUTH);
    // where it lands: rings, and a film that runs off to the drain
    this.pool = add(new THREE.CircleGeometry(.085, 48).rotateX(-Math.PI / 2), water('pool', { vertHead: 'varying vec2 vQ;', vert: 'vQ = position.xz;', fragHead: 'varying vec2 vQ;', norm: 'float pr = length(vQ) + .0005; vec2 ps = vQ / pr * sin(pr * 620. - uTime * 48.) * exp(-pr * 42.) * .55 + (texture2D(uNoise, vQ * 5. - uTime * vec2(-.5, -.31)).rg - .5) * .55; normal = normalize(mat3(viewMatrix) * normalize(vec3(-ps.x, 1., -ps.y)));',
      light: `vec2 dv = vec2(${DRAIN}); float dk = clamp(dot(vQ, dv) / dot(dv, dv), 0., 1.), pn = (texture2D(uNoise, vQ * 9. + uTime * .21).r - .5) * .018, pd = length(vQ) + pn; film = max(smoothstep(.042 * (.3 + .7 * uTap.z), .012, pd) * uTap.z, smoothstep(.017, .006, length(vQ - dv * dk) + pn * .6) * uTap.w) * .30;` }), MOUTH[0], FLOOR + .0012, MOUTH[2]);
    // drops that jump
    const n = 18, P = [], N = [], A = [], ball = new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), bp = ball.attributes.position; for (let i = 0; i < n; i++) for (let j = 0; j < bp.count; j++) { P.push(bp.getX(j), bp.getY(j), bp.getZ(j)); N.push(bp.getX(j), bp.getY(j), bp.getZ(j)); A.push(i * 2.39996, (i * .618) % 1, .6 + .4 * ((i * .381) % 1), 1.6 + .9 * ((i * .73) % 1)); }
    const d = new THREE.BufferGeometry(); d.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); d.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); d.setAttribute('aD', new THREE.Float32BufferAttribute(A, 4));
    this.hop = add(d, water('hop', { vertHead: 'attribute vec4 aD;', vert: 'float k = uTime * aD.w * 2.1 + aD.y, a = aD.x + floor(k) * 2.4; k = fract(k); transformed = position * .0017 * aD.z * uTap.z * smoothstep(1., .8, k) + vec3(cos(a), 0., sin(a)) * (.006 + .034 * aD.z * k) + vec3(0., .1 * aD.z * aD.z * k * (1. - k), 0.);', fragHead: '', norm: '', light: 'film = .6;' }), MOUTH[0], FLOOR + .002, MOUTH[2]);
    this.drop = add(new THREE.SphereGeometry(.0034, 10, 8), water('drop', { vertHead: '', vert: '', fragHead: '', norm: '', light: 'film = .6;' }), ...MOUTH); van.piece.kitchen.add(g);
  }
  get on() { return this.van.open.tap > .45; }
  tick(dt, sound) {
    const q = this.u.value, on = this.on; if (on) { if (!this.was) { q.x = q.y = 0; this.v = .9; this.drops = []; } this.v += 9.8 * dt; q.x = Math.min(1, q.x + this.v * dt / FALL); } else { if (this.was) { this.v = .4; this.drops = [.55, 1.35, 2.9]; } if (q.x > q.y) { this.v += 9.8 * dt; q.x = Math.min(1, q.x + this.v * 2 * dt / FALL); q.y = Math.min(q.x, q.y + this.v * dt / FALL); } }
    this.was = on; const lands = q.x >= 1 && q.y < 1; q.z = damp(q.z, lands ? 1 : 0, lands ? 9 : 7, dt); q.w = damp(q.w, lands ? 1 : 0, lands ? 3 : 1.1, dt); if (q.w < .004) q.w = 0; if (q.z < .004) q.z = 0;
    this.stream.visible = q.x > q.y; this.pool.visible = q.w > 0 || q.z > 0; this.hop.visible = q.z > .05;
    // it drips a little after it is shut
    let y = null; this.drops = this.drops.filter(t => t > -1).map(t => { const n = t - dt, f = 4.9 * n * n; if (n < 0 && f < FALL) y = f; if (n < 0 && f >= FALL) { sound.drip(.5); q.w = Math.max(q.w, .5); return -2; } return n; }); this.drop.visible = y !== null; if (y !== null) this.drop.position.y = MOUTH[1] - y;
    sound.level('pump', on ? .05 : 0, .04); sound.level('stream', q.z > .02 ? .11 * q.z : 0, .05);
  }
}

class Radio {
  constructor(van) {
    this.on = false; const c = this.c = document.createElement('canvas'); c.width = 512; c.height = 80; this.g = c.getContext('2d'); this.map = new THREE.CanvasTexture(c); this.map.colorSpace = THREE.SRGBColorSpace; this.map.anisotropy = 8; this.say(TUNED);
    this.m = face(new THREE.Mesh(new THREE.PlaneGeometry(.0989, .0157), new THREE.MeshBasicMaterial({ map: this.map, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })), .0618, -.1017, .0109); this.m.visible = false; this.m.userData.later = true; van.body.add(this.m);
  }
  // the display with its lamp on: brighter in the middle, as they are
  say(f) { if (this.said === f) return; this.said = f; const g = this.g, l = g.createRadialGradient(256, 40, 30, 256, 40, 300); l.addColorStop(0, '#ffc474'); l.addColorStop(1, '#e58a36'); g.fillStyle = l; g.fillRect(0, 0, 512, 80); g.fillStyle = '#2a1205'; g.font = '500 43px "DM Mono", Menlo, monospace'; g.textBaseline = 'middle'; g.textAlign = 'right'; g.fillText('FM', 190, 43); g.fillText(f.toFixed(1), 374, 43); this.map.needsUpdate = true; }
  press(sound) { this.on = !this.on; this.t = 0; if (this.on) { sound.tuning(); this.say(88.1); } else { this.at = sound.song(null); sound.play('click'); } }
  tick(dt, sound) {
    if (!this.on) return; this.t += dt; const k = Math.min(1, this.t / .7); this.say(k < 1 ? (Math.round((88.1 + (TUNED - 88.1) * k * (2 - k)) * 5 - .5) * 2 + 1) / 10 : TUNED); if (!sound.c) return; if (!this.data) { this.work ??= tune(RATE); const t = performance.now(); let r; do r = this.work.next(); while (!r.done && performance.now() - t < 5); if (r.done) { this.data = r.value; this.work = null; } }
    if (this.t < .75 || !this.data) return; if (!sound.playing) { this.from = this.at || 0; sound.song(this.data, RATE, this.from); }
  }
}

export class Touch {
  constructor(app) {
    this.app = app; const E = app.E, v = this.van = E.van; this.tap = new Tap(v); this.radio = new Radio(v); this.ray = new V3(); this.aim = new V3(); this.p = new V3();
    // the triangle on the button glows with the lamps
    this.tri = face(new THREE.Mesh(new THREE.RingGeometry(.0078, .0108, 3, 1, Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })), -.169, -.0404, .0112); this.tri.visible = false; this.tri.userData.later = true; v.body.add(this.tri);
    E.on(dt => this.tick(dt));
  }
  press(act) {
    const { E, sound } = this.app, v = this.van; if (act === 'radio') this.radio.press(sound); else if (act === 'hazard') { v.lamps.hazard = v.lamps.hazard ? 0 : 1; v.lamps.beat = 0; sound.play('click'); } else if (act === 'fire') { E.props.feed(E.cam.position); sound.play('throw'); } else if (act === 'lake') { if (E.water.skip(E.cam, this.aim, E.M)) sound.play('throw'); } else return false; return true;
  }
  // what of the valley is under a point on the screen, with nothing of the van in the way
  world(x, y) {
    const { E, mode, view } = this.app; if (mode !== 'outside' || view.x) return null; const o = E.cam.position, d = this.ray.set(x / E.w * 2 - 1, 1 - y / E.h * 2, .5).unproject(E.cam).sub(o).normalize(), f = E.props.fires[0], p = this.p.set(f[0], f[1] + .3, f[2]).sub(o), k = p.dot(d);
    if (k > 0 && k < 40 && p.addScaledVector(d, -k).length() < .62) return 'fire'; if (d.y > -.006) return null; const t = -o.y / d.y; if (t < 6 || t > 190) return null; const a = this.aim.copy(o).addScaledVector(d, t); if (!E.water.holds(a.x, a.z, E.M)) return null;
    for (let i = 1; i < 28; i++) { const s = t * i / 28; if (E.M.height(o.x + d.x * s, o.z + d.z * s) > o.y + d.y * s) return null; } return 'lake';
  }
  tick(dt) {
    const { E, sound, orbit } = this.app, v = this.van, o = v.open, L = v.lamps, bright = 1 / E.sky.exposure, whole = v.sweepV.value > 1.3; this.tap.tick(dt, sound); this.radio.tick(dt, sound);
    const m = this.radio.m; m.visible = this.radio.on && whole; m.material.color.setScalar(.95 * bright); this.tri.visible = L.blink > .02 && whole; this.tri.material.color.setRGB(2.2, .22, .06).multiplyScalar(bright * L.blink);
    if (L.tick) { sound.relay(L.tick > 0); L.tick = 0; }
    // everything inside the van is heard from where the camera is: clear in a seat, dull through shut doors
    const p = v.root.worldToLocal(this.p.copy(E.cam.position)), far = p.length(), within = !!orbit.seat || (Math.abs(p.x) < .85 && p.z > -2.3 && p.z < 1.5 && p.y < 2.5), open = E.studio.on ? .8 : Math.max(o.Door_L, o.Door_R, o.Slider, o.Tailgate * .8, o.PopTop * .4); if (within) sound.cabin(1, 14000); else sound.cabin((.14 + .56 * open) * Math.min(1, 4 / far), 420 + 3900 * open * open);
    E.water.tick(dt); const F = E.props, c = E.cam.position, fire = F.fires[0], near = Math.min(1, 6 / Math.hypot(c.x - fire[0], c.z - fire[2])) * (within ? .35 : 1) * (E.studio.on ? 0 : 1); sound.level('blaze', F.flare > .03 ? .16 * F.flare * near : 0, .15); for (const e of F.heard.splice(0)) if (near) sound.play(e, near); for (const [n, k] of E.water.heard.splice(0)) if (!E.studio.on) sound.play(n, k * (within ? .4 : 1));
  }
}
