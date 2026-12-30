// What is under the pointer. The van is drawn once more, small, with a flat colour for every part, and read back in the
// background. Asking which door sits at a point is then a lookup, however many triangles the door has.
import * as THREE from 'three';
import { PICK, PIECES } from './van.js';
import { spots } from '../touch.js';

const VERT = 'varying vec3 vN, vV; varying vec3 vP; uniform mat4 uInv; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = (uInv * w).xyz; vec4 v = viewMatrix * w; vV = v.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * v; }';
const LENS = /LensClear|FogLens|Reflector/;

export class Pick {
  constructor(E) {
    const van = this.van = E.van; this.E = E; this.parts = [null]; this.next = 0; this.key = '';
    this.rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.dot = new THREE.WebGLRenderTarget(1, 1);
    this.lit = { value: 0 }; this.exp = { value: 1 }; this.shown = null; this.lamp = { value: 0 }; const ids = {}; // the whole headlight answers, glass and all
    const flat = (name, sweep, id) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uSweep: sweep, uInv: van.k.inv, id: { value: id / 255 }, lamp: name === 'Body' ? this.lamp : { value: id / 255 } }, vertexShader: VERT, fragmentShader: 'varying vec3 vP; uniform float uSweep, id, lamp; void main(){ if (vP.z > uSweep) discard; float x = abs(vP.x); gl_FragColor = vec4(vP.z > 2.03 && x > .47 && x < .75 && vP.y > .81 && vP.y < .99 ? lamp : id, 0., 0., 1.); }' });
    const lit = sweep => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, uniforms: { uSweep: sweep, uInv: van.k.inv, k: this.lit, e: this.exp }, vertexShader: VERT, fragmentShader: 'varying vec3 vN, vV; varying vec3 vP; uniform float uSweep, k, e; void main(){ if (vP.z > uSweep) discard; float f = 1. - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vec3(1., .90, .72) * (.085 + .8 * f * f * f) * k / e, 1.); }' });
    for (const [name, o] of Object.entries(van.n)) {
      const list = []; o.traverse(m => { if (m.isMesh && !m.userData.line) list.push(m); }); const sweep = van.sweepOf(name), piece = Object.keys(PIECES).find(p => PIECES[p].n.test(name));
      for (const m of list) {
        const lamp = name === 'Body' && LENS.test(m.userData.mat), plate = m.userData.mat === 'plate', k = lamp ? 'lamps' : plate ? 'plate' : name;
        const id = ids[k] ??= this.parts.push({ name, piece, act: lamp ? 'lamps' : plate ? 'plate' : /^Wheel/.test(name) ? 'wheels' : name === 'SteeringWheel' ? 'horn' : name === 'B_lights' ? 'led' : van.control(name), meshes: [], mat: flat(name, sweep, this.parts.length), glow: lit(sweep) }) - 1;
        const p = this.parts[id], g = new THREE.Mesh(m.geometry, p.mat); g.matrixAutoUpdate = false; g.layers.set(PICK); g.userData.line = true; g.frustumCulled = m.frustumCulled; m.add(g); p.meshes.push(m);
      }
    }
    // small things that are not parts of their own: only this map sees the shapes
    for (const s of spots()) { const sweep = van.sweepOf(s.name), p = { name: s.name, piece: s.piece, act: s.act, meshes: [], mat: flat(s.name, sweep, this.parts.length), glow: lit(sweep) }; this.parts.push(p); for (const geo of s.geo) { const g = new THREE.Mesh(geo, p.mat); g.layers.set(PICK); g.userData.line = true; (s.piece ? van.piece[s.piece] : van.body).add(g); } for (const geo of s.shine || []) { const g = new THREE.Mesh(geo, p.mat); g.layers.set(PICK); g.userData.line = true; van.body.add(g); p.meshes.push(g); } }
    const first = new THREE.Mesh(new THREE.PlaneGeometry(.01, .01), lit(van.sweep)); first.visible = false; first.userData.line = first.userData.later = true; van.body.add(first); // so the glow is ready before the first thing is pointed at
    this.lamp.value = ids.lamps / 255;
  }
  draw(target) {
    const { r, cam, van } = this.E, mask = cam.layers.mask, sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; cam.layers.set(PICK); r.setClearColor(0, 0); r.setRenderTarget(target); r.clear(); r.render(van.root, cam); r.setRenderTarget(null); cam.layers.mask = mask; r.shadowMap.autoUpdate = sh;
  }
  // redraw the map when something has moved, a few times a second at most, and on a phone mostly once it has come to rest. `done` hears about each new one
  tick(dt, done) {
    if ((this.next -= dt) > 0 || this.wait) return; const E = this.E, w = Math.max(8, E.w / 3 | 0), h = Math.max(8, E.h / 3 | 0), key = [w, h, ...E.cam.matrixWorld.elements.map(x => x.toFixed(3)), E.cam.fov.toFixed(2), ...Object.values(this.van.open).map(x => x.toFixed(2)), this.van.sweep.value.toFixed(2), this.stir || 0].join(); if (key === this.key) { this.late = 0; return; } const phone = E.tier.name === 'phone'; this.next = phone ? .22 : .14; if (phone && key !== this.last && (this.late = (this.late || 0) + 1) < 6) { this.last = key; return; } this.last = this.key = key; this.late = 0;
    if (this.rt.width !== w || this.rt.height !== h) { this.rt.setSize(w, h); this.map = null; } this.draw(this.rt); const buf = this.spare?.length === w * h * 4 ? this.spare : new Uint8Array(w * h * 4), told = done(); this.wait = true;
    E.r.readRenderTargetPixelsAsync(this.rt, 0, 0, w, h, buf).then(() => { this.spare = this.map; this.map = buf; this.mw = w; this.mh = h; told(); }, () => {}).finally(() => { this.wait = false; });
  }
  // the part at a point on the screen, from the last map
  look(x, y) { if (!this.map) return null; const E = this.E, i = Math.floor(x / E.w * this.mw), j = this.mh - 1 - Math.floor(y / E.h * this.mh); return i < 0 || j < 0 || i >= this.mw || j >= this.mh ? null : this.parts[this.map[(j * this.mw + i) * 4]]; }
  // the same, drawn there and then, to the pixel
  at(x, y) { const E = this.E, c = E.cam, o = E.offset || [0, 0], b = this.one ??= new Uint8Array(4); c.setViewOffset(E.w, E.h, o[0] * E.w + x, o[1] * E.h + y, 1, 1); c.updateProjectionMatrix(); this.draw(this.dot); E.r.readRenderTargetPixels(this.dot, 0, 0, 1, 1, b); c.setViewOffset(E.w, E.h, o[0] * E.w, o[1] * E.h, E.w, E.h); c.updateProjectionMatrix(); return this.parts[b[0]]; }
  // light up the parts that `is` says yes to; key names the choice, so the same one is not done twice
  light(key, is, dt) {
    this.exp.value = this.E.sky.exposure; const k = this.lit, on = key !== null; if (on && key !== this.shown) { this.shown = key; k.value *= .4; for (const p of this.parts) if (p) { const yes = is(p); if (yes && !p.over) p.over = p.meshes.map(m => { const g = new THREE.Mesh(m.geometry, p.glow); g.matrixAutoUpdate = false; g.userData.line = true; g.renderOrder = 5; g.frustumCulled = m.frustumCulled; m.add(g); return g; }); p.over?.forEach(g => { g.visible = yes; }); } }
    k.value += ((on ? 1 : 0) - k.value) * (1 - Math.exp(-14 * dt)); if (!on && k.value < .01 && this.shown !== null) { this.shown = null; k.value = 0; for (const p of this.parts) p?.over?.forEach(g => { g.visible = false; }); }
  }
}
