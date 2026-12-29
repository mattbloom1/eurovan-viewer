// The van: one model, every moving part, and its materials.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { U, atmos } from '../world/sky.js';
import { Canvas } from './canvas.js';
import { OUTSIDE, pictures, tiled } from './looks.js';
import { Plate, PLATES } from './plate.js';

const D = Math.PI / 180, ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, c01 = t => Math.max(0, Math.min(1, t)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const PAINTS = [ // name, colour, second colour (lower body), stripes
  { id: 'silver', name: 'Reflex Silver', a: '#b4b8bc', metal: .72 }, { id: 'white', name: 'Candy White', a: '#ebe8df', metal: 0 }, { id: 'racing', name: 'Racing Green', a: '#173a2b', metal: .45 }, { id: 'indigo', name: 'Indigo Blue', a: '#1b2a4c', metal: .5 }, { id: 'red', name: 'Colorado Red', a: '#7c1a1c', metal: .45 }, { id: 'beige', name: 'Mojave Beige', a: '#b5a17e', metal: .5 }, { id: 'black', name: 'Black Magic', a: '#101114', metal: .5 },
  { id: 'taiga', name: 'Taiga two-tone', a: '#ece6d6', b: '#4d6a4a', metal: 0 }, { id: 'marino', name: 'Marino two-tone', a: '#ece6d6', b: '#c9a227', metal: 0 }, { id: 'brilliant', name: 'Brilliant two-tone', a: '#eee7da', b: '#c2542c', metal: 0 }, { id: 'sky', name: 'Niagara two-tone', a: '#eee9dd', b: '#4f86a0', metal: 0 }, { id: 'sunset', name: 'Sunset stripes', a: '#e9dfc8', s: ['#d9a441', '#c8642d', '#7a2e22'], metal: 0 }, { id: 'pine', name: 'Pine stripes', a: '#b4b8bc', s: ['#8fa27a', '#4f6e52', '#22392d'], metal: .72 },
];
// Light that only skims a panel fades out before the shadow map runs out of detail, so it never hatches
// a plate throws light back at whoever looks at it. In the shade that comes from over the left shoulder, so the letters stand out; in the sun it is lost
const SHEET = 'float dim = 1. - smoothstep(.45, 1.3, dot(totalDiffuse / max(diffuseColor.rgb, vec3(.02)), vec3(.33))); vec3 L0 = normalize(vec3(-.5, .65, .55)); outgoingLight += vec3(1., .965, .9) * uSheet * dim * (diffuseColor.rgb * (.15 + 1.2 * max(dot(normal, L0), 0.)) + .3 * pow(max(dot(normal, normalize(L0 + vec3(0., 0., 1.))), 0.), 30.));';
const GRAZE = THREE.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight', 'directLight.color *= smoothstep(.02, .20, dot(geometryNormal, directLight.direction)); RE_Direct( directLight');
export const LINES = 5, PICK = 6; // camera layers: the line drawing, and the map of what is under the pointer
const WHOLE = { value: 9 }, SHELL = /^(Body|Door_|Slider|Tailgate|Pop|Headliner)/;
export const PIECES = { // which parts belong together, and where they float to when the van is pulled apart
  bed: { n: /^B_(bed|shelf|covers)/, off: [0, .25, -2.5] }, lights: { n: /^B_lights/, off: [0, 0, 0] }, kitchen: { n: /^B_kitchen/, off: [-1.95, .05, .5] }, fridge: { n: /^B_fridge/, off: [-1.95, .05, 1.35] },
  power: { n: /^B_power/, off: [-1.95, .05, -.05] }, heat: { n: /^B_heat/, off: [-1.75, 0, .25] }, storage: { n: /^B_(storage|pads)/, off: [-1.95, .05, -.75] }, desk: { n: /^B_desk/, off: [-.1, 1.2, .7] }, floor: { n: /^B_floor/, off: [0, 0, 0] }, carrier: { n: /^B_carrier/, off: [0, -.1, -2.6] },
};
// Things that can't be open together: the bed slides out across the front of the counter, and the fridge lid needs the drawer above it shut
const CLASH = { bed: ['water', 'drawer', 'fridge', 'fridgelid', 'power', 'battery'], drawer: ['fridgelid'] }, NEEDS = { fridgelid: 'fridge' };
const TIME = { Door_L: .9, Door_R: .9, Slider: 1.5, Tailgate: 1.3, PopTop: 2.6, Seat: 1.8, water: .8, drawer: .9, fridge: 1, fridgelid: .8, desk: 2.8, closet1: .8, closet2: .8, closet3: .8, power: .8, battery: .8, bed: 3.4, shelf: 1.5, tap: .3 };
// how far each one gives when the pointer rests on it
const GIVE = { Door_L: .27, Door_R: .27, Slider: .17, Tailgate: .22, PopTop: .07, Seat: .10, water: .24, drawer: .22, fridge: .22, fridgelid: .16, closet1: .24, closet2: .24, closet3: .24, power: .22, battery: .24, shelf: .12, tap: .2 };
const smooth = k => k * k * (3 - 2 * k), SEE = /Glass|LensClear|FogLens|Bulb|^(clear|canw|mesh)$/;

export class Van {
  static async load(url, tier, onProgress, data) {
    const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder); await MeshoptDecoder.ready; const cloth = fetch(url + tier.canvas).then(r => { if (!r.ok) throw new Error('canvas ' + r.status); return r.arrayBuffer(); });
    const g = data ? await L.parseAsync(data, '') : await new Promise((ok, no) => L.load(url + tier.van, ok, e => onProgress?.(e.loaded, e.total), no)); let van = g.scene; g.scene.traverse(o => { if (o.userData.pivots) van = o; });
    return new Van(van, await pictures(url, van.userData.look, tier.name === 'phone' ? 4 : 8), new Canvas(await cloth), tier);
  }
  constructor(van, pics, canvas, tier) {
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); // body = everything that leans; wheels stay on the ground
    const X = van.userData; this.n = {}; this.pivots = X.pivots; this.moves = X.moves; this.roof = X.roof; this.look = { ...OUTSIDE, ...X.look }; this.look.canvas.c = '#504e4b'; this.look.canvasd.c = '#413f3c'; /* a touch warm, so blue sky does not turn the grey cloth navy */ this.pics = pics; this.canvas = canvas; this.tier = tier; this.sweep = { value: 9 }; this.sweepV = { value: 9 };
    this.k = { paintA: { value: new THREE.Color() }, paintB: { value: new THREE.Color() }, s0: { value: new THREE.Color() }, s1: { value: new THREE.Color() }, s2: { value: new THREE.Color() }, mode: { value: 0 }, sheet: { value: 0 }, lift: Object.fromEntries(Object.keys(PIECES).map(p => [p, { value: 0 }])), inv: { value: new THREE.Matrix4() }, sweep: this.sweep, sweepV: this.sweepV };
    this.piece = {}; for (const p in PIECES) this.body.add(this.piece[p] = new THREE.Group());
    for (const o of [...van.children]) { this.n[o.name] = o; const p = Object.keys(PIECES).find(k => PIECES[k].n.test(o.name)); (/^(Wheel|Upright)/.test(o.name) ? this.root : p ? this.piece[p] : this.body).add(o); }
    const cl = this.n.Pop_Canvas = new THREE.Group(); this.body.add(cl); canvas.pose(0); for (const p of canvas.parts) { const m = new THREE.Mesh(p.geo, new THREE.MeshBasicMaterial({ name: p.mat })); m.frustumCulled = false; cl.add(m); }
    this.plate = new Plate(tier.name === 'phone' ? 1024 : 1536, tier.name === 'phone' ? 4 : 8); pics.plate = this.plate.map; for (const p of PLATES) { let blank; this.n[p.on].traverse(m => { if (m.material?.name === 'VW_PlateWhite') blank = m; }); this.plate.fix(this.n[p.on], blank, p); }
    this.mats = {}; this.emit = { led: 0, dash: 0, disp: 0 };
    for (const [name, o] of Object.entries(this.n)) { const sh = SHELL.test(name); o.traverse(m => { if (!m.isMesh) return; m.userData.mat = m.material.name; m.userData.part = name; m.castShadow = !SEE.test(m.userData.mat); m.receiveShadow = true; m.layers.enable(1); m.material = this.material(m.userData.mat, sh, /^B_/.test(name) && (Object.keys(PIECES).find(k => PIECES[k].n.test(name)) || 'in')); }); }
    this.mats['plate|s'].normalMap = this.plate.relief;
    for (const n of [...Object.keys(this.moves), ...Object.keys(this.roof)]) if (this.n[n]) this.n[n].matrixAutoUpdate = false; // these get their whole placement worked out in apply()
    for (const w of ['FL', 'FR', 'RL', 'RR']) this.n['Wheel_' + w].rotation.order = 'YXZ';
    this.open = Object.fromEntries(Object.keys(TIME).map(k => [k, 0])); this.goal = { ...this.open }; this.shown = { ...this.open }; this.give = {}; this.over = null; this.steer = 0; this.spin = 0;
    this.makeLights(); this.makeContact(); this.makeLines(); this.n.B_covers.visible = false; this.setPaint('silver'); this.setRims(false); this.vis(); this.apply();
  }
  material(name, shell, piece) {
    const key = name + (shell ? '|s' : piece ? '|' + piece : ''); if (this.mats[key]) return this.mats[key]; const k = this.k, X = this.pics, L = this.look[name] || (name === 'plain' || name === 'VW_Paint' ? { c: '#ffffff', r: 1, m: 1 } : (console.warn('[van] no material for', name), { c: '#888888', r: .7, m: 0 })), paint = name === 'VW_Paint', plain = name === 'plain'; let m;
    if (paint) m = new THREE.MeshPhysicalMaterial({ color: '#fff', metalness: .7, roughness: .34, clearcoat: 1, clearcoatRoughness: .04 });
    else {
      m = new THREE.MeshStandardMaterial({ color: L.c, roughness: L.r, metalness: L.m || 0, envMapIntensity: L.env || 1 }); if (L.map) m.map = L.atlas ? X[L.map] : tiled(X[L.map], ...L.tile); if (L.n) { m.normalMap = tiled(X[L.n], L.ntile); m.normalScale.setScalar(L.nk || .5); }
      if (L.e) { m.emissive.set(L.e === 'map' ? '#ffffff' : L.e); if (L.e === 'map') m.emissiveMap = X[L.map]; m.emissiveIntensity = 0; m.userData.ek = L.ek; }
      if (L.glass) { m.transparent = true; m.opacity = L.glass; m.depthWrite = false; m.side = THREE.DoubleSide; m.userData.glass = true; } if (L.a) { m.transparent = true; m.opacity = L.a; m.depthWrite = L.a > .5; } if (L.alpha) { m.transparent = true; m.alphaTest = .08; m.depthWrite = false; }
      if (L.two || L.cloth || /^(liner|headl|seal|print|shellin|quilt)$/.test(name)) m.side = THREE.DoubleSide; if (/^canvas/.test(name)) { m.emissive.set('#ff9d4d'); m.emissiveIntensity = 0; m.userData.glow = true; }
    }
    m.name = name; m.userData.uniforms = { uInv: k.inv, uInvF: k.inv, uSweep: shell ? k.sweep : k.sweepV, uPA: k.paintA, uPB: k.paintB, uS0: k.s0, uS1: k.s1, uS2: k.s2, uMode: k.mode, uSheet: k.sheet, uLift: k.lift[piece] || { value: 0 } };
    atmos(m, { key: 'van' + (m.isMeshPhysicalMaterial ? 'p' : ''), vertHead: `attribute vec4 _ao; varying vec4 vAo; varying vec3 vLoc, vNl; uniform mat4 uInv; ${plain ? 'attribute vec4 _rgb; varying vec3 vRgb;' : ''}`, vert: `vAo = _ao; vLoc = (uInv * modelMatrix * vec4(transformed, 1.)).xyz; vNl = mat3(uInv) * mat3(modelMatrix) * normal; ${plain ? 'vRgb = _rgb.rgb;' : ''}`,
      fragHead: `uniform mat4 uInvF; varying vec4 vAo; varying vec3 vLoc, vNl; uniform float uSweep, uMode, uLift, uSheet; uniform vec3 uPA, uPB, uS0, uS1, uS2; ${plain ? 'varying vec3 vRgb;' : ''}`,
      frag: `${piece ? '' : 'if (vLoc.z > uSweep) discard;'} ${plain ? 'diffuseColor.rgb = vRgb * vRgb;' : ''}
        ${paint ? `vec3 pc = uPA; if (uMode > .5 && uMode < 1.5) { float ln = 1.03 + .012 * vLoc.z; float w = fwidth(vLoc.y) + .001; pc = mix(uPB, uPA, smoothstep(ln - w, ln + w, vLoc.y)); }
          if (uMode > 1.5) { float rise = smoothstep(-.2, -1.9, vLoc.z); float y = vLoc.y - (.74 + .02 * vLoc.z + rise * rise * .62), b = .085 * (1. - .12 * rise), w = fwidth(y) + .0005; float side = smoothstep(.35, .55, abs(vNl.x)); float a0 = smoothstep(-w, w, y) * smoothstep(b + w, b - w, y), a1 = smoothstep(b * 1.18 - w, b * 1.18 + w, y) * smoothstep(b * 2.18 + w, b * 2.18 - w, y), a2 = smoothstep(b * 2.36 - w, b * 2.36 + w, y) * smoothstep(b * 3.36 + w, b * 3.36 - w, y); pc = mix(pc, uS2, a0 * side); pc = mix(pc, uS1, a1 * side); pc = mix(pc, uS0, a2 * side); }
          diffuseColor.rgb = pc;` : ''}`,
      // the clamp: a mirror-bright pixel on a hairline edge would otherwise break up into white dots
      light: m.userData.glass || L.a ? 'diffuseColor.a = clamp(diffuseColor.a + max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b)) * 1.1, 0., 1.); outgoingLight = totalDiffuse * .6 + min(totalSpecular, vec3(5.));' : `${L.cloth ? '{ float rim = 1. - abs(dot(normalize(vViewPosition), normal)); outgoingLight += totalDiffuse * .45 * rim * rim * rim; }' : ''} ${L.sheet ? SHEET : ''} outgoingLight = min(outgoingLight, vec3(5.));` });
    const pv = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { pv(s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', GRAZE).replace('#include <aomap_fragment>', `${m.userData.glass ? '// a clear pane has no baked shade: seen from outside it holds the whole sky, from inside only the cabin\nvec3 gv = (uInvF * vec4(cameraPosition - vW, 0.)).xyz; float ao = mix(.41, 1., step(0., dot(gv, vNl) * dot(vNl, vLoc - vec3(0., 1.1, -.2))));' : m.userData.glow ? 'float ao = clamp(vAo.x, 0., 1.) * (gl_FrontFacing ? 1. : .6);' : 'float ao = clamp(vAo.x, 0., 1.); ao = mix(ao, .35 + .65 * sqrt(ao), uLift);'} reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * ao;\n#ifdef USE_CLEARCOAT\n clearcoatSpecularIndirect *= smoothstep(.05, .75, ao);\n#endif`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${plain ? 'roughnessFactor = max(vAo.y, .05);' : ''}`).replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${plain ? 'metalnessFactor = vAo.z;' : ''}`); };
    const id = m.customProgramCacheKey(); m.customProgramCacheKey = () => id + (plain ? 'c' : '') + (m.userData.glass ? 'g' : '') + (m.userData.glow ? 'w' : ''); return this.mats[key] = m;
  }
  setPaint(id) { const p = PAINTS.find(q => q.id === id) || PAINTS[0]; this.paint = p.id; const k = this.k; k.paintA.value.set(p.a); if (p.b) k.paintB.value.set(p.b); if (p.s) p.s.forEach((c, i) => k['s' + i].value.set(c)); k.mode.value = p.b ? 1 : p.s ? 2 : 0; for (const q of ['VW_Paint', 'VW_Paint|s']) if (this.mats[q]) { this.mats[q].metalness = p.metal; this.mats[q].roughness = p.metal ? .34 : .42; } }
  setRims(black) { this.black = black; const m = this.mats.VW_RimAlloy; if (m) { m.color.set(black ? '#17181a' : '#b6babd'); m.metalness = black ? .35 : .95; m.roughness = black ? .42 : .26; } }
  // which camper pieces are in; null = all
  setPieces(set) { this.pieces = set; this.vis(); }
  has(p) { return !this.pieces || this.pieces.has(p); }
  // bedding and the laptop only show once the bed or the desk under them is where it should be
  vis() { const N = this.n, o = this.shown; for (const p in PIECES) this.piece[p].visible = this.has(p); N.B_bed_day.visible = o.bed < .02; N.B_bed_night.visible = o.bed > .985; N.B_desk_use.visible = o.desk > .985; }
  // where a piece floats: vec = offset in the van's own frame. null puts it back in its place
  float(p, vec) { // out in the open the neighbours no longer shade it
    this.k.lift[p].value = Math.max(this.air || 0, vec ? Math.min(1, vec.length() / .7) : 0);
    const g = this.piece[p], h = (this.home ??= {})[p] ??= (() => { const b = new THREE.Box3(), t = new THREE.Box3(), M = new THREE.Matrix4(); g.traverse(q => { if (q.isMesh && !q.userData.line) { q.geometry.computeBoundingBox(); M.identity(); for (let o = q; o !== g; o = o.parent) { if (o.matrixAutoUpdate) o.updateMatrix(); M.premultiply(o.matrix); } b.union(t.copy(q.geometry.boundingBox).applyMatrix4(M)); } }); return { c: b.getCenter(new THREE.Vector3()), size: b.getSize(new THREE.Vector3()), box: b }; })();
    if (vec) g.position.copy(vec); else g.position.set(0, 0, 0); return h;
  }
  // pull every piece out of the van by k (0..1)
  explode(k) { this.ex = k; const e = ease(c01(k)), v = this._ev ??= new THREE.Vector3(); for (const [p, d] of Object.entries(PIECES)) this.float(p, e > 0 ? v.fromArray(d.off).multiplyScalar(e) : null); }
  // small inside parts are left out while the van is far away or shut
  detail(full) { if (this.full === full) return; this.full = full; for (const [n, o] of Object.entries(this.n)) if (/^(B_|Cabin|Dash|Seat|Headliner|Steering)/.test(n)) o.traverse(m => { if (m.isMesh && !m.userData.line) { m.castShadow = full && !SEE.test(m.userData.mat); if (full) m.layers.enable(1); else m.layers.disable(1); } }); }
  // what a tap on a part moves: a door, the roof, a drawer
  control(part) { if (/^(Door_|Slider|Tailgate)/.test(part)) return part; if (/^Pop/.test(part)) return 'PopTop'; if (part === 'Seat_P') return 'Seat'; if (/^B_bed_(day|night)/.test(part)) return 'bed'; if (part === 'B_desk_use') return 'desk'; const c = this.moves[part]?.ctl; return c === 'steer' ? null : c || null; }
  set(part, v) {
    this.goal[part] = v ? 1 : 0; if (v) { for (const [a, l] of Object.entries(CLASH)) { if (a === part) for (const b of l) this.goal[b] = 0; else if (l.includes(part)) this.goal[a] = 0; } if (NEEDS[part]) this.set(NEEDS[part], 1); } else for (const [a, b] of Object.entries(NEEDS)) if (b === part) this.goal[a] = 0;
  }
  toggle(part) { this.set(part, !(this.goal[part] > .5)); return this.goal[part] > .5; }
  shutInside() { for (const k in TIME) if (!/^(Door|Slider|Tailgate|PopTop)/.test(k)) this.set(k, 0); }
  snap() { Object.assign(this.open, this.goal); this.give = {}; Object.assign(this.shown, this.open); this.apply(); }
  // may this one move on now, or is something still in its way
  clear(k, g) { const o = this.open; if (g > o[k]) { for (const [a, l] of Object.entries(CLASH)) { if (a === k && l.some(b => o[b] > .004)) return false; if (l.includes(k) && o[a] > .004) return false; } return !NEEDS[k] || o[NEEDS[k]] > .995; } for (const [a, b] of Object.entries(NEEDS)) if (b === k && o[a] > .004) return false; return true; }
  // one camper part's own move, worked out the way it is hinged: a turn about a pin, a slide, or a path
  move(n, out) {
    const p = this.moves[n], T = this._m1 ??= new THREE.Matrix4(), R = this._m2 ??= new THREE.Matrix4(), v = this._mv ??= new THREE.Vector3(), f = p.ctl === 'swivel' ? this.shown.Seat : this.shown[p.ctl]; out.identity();
    if (p.path) { const K = p.path; let i = 0; while (i < K.length - 2 && f > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], t = c01((f - a[0]) / (b[0] - a[0])), q = j => a[j] + (b[j] - a[j]) * t; return out.makeTranslation(q(1) + p.pos[0], q(2) + p.pos[1], p.pos[2]).multiply(R.makeRotationZ(-q(3) * D)).multiply(T.makeTranslation(-p.pos[0], -p.pos[1], -p.pos[2])); }
    const [a, b] = p.t || [0, 1], k = smooth(c01((f - a) / (b - a))); if (p.ang) out.makeTranslation(...p.pos).multiply(R.makeRotationAxis(v.fromArray(p.axis).normalize(), p.ang * D * k)).multiply(T.makeTranslation(-p.pos[0], -p.pos[1], -p.pos[2])); if (p.slide) out.premultiply(T.makeTranslation(p.slide[0] * k, p.slide[1] * k, p.slide[2] * k)); return out;
  }
  apply() {
    const N = this.n, P = this.pivots, o = this.shown, q = (n, a, ax) => N[n].quaternion.setFromAxisAngle((this._a ??= new THREE.Vector3()).fromArray(ax).normalize(), a);
    q('Door_L', -64 * D * ease(o.Door_L), P.Door_L.axis); q('Door_R', 64 * D * ease(o.Door_R), P.Door_R.axis); q('Tailgate', 84 * D * ease(o.Tailgate), P.Tailgate.axis);
    N.Slider.position.set(-.115 * ease(c01(o.Slider / .3)), 0, -1.0 * ease(c01((o.Slider - .2) / .8)));
    // gas struts follow the tailgate
    for (const s of ['L', 'R']) { const c = N[`Strut_${s}_Cyl`], p = P[`Strut_${s}_Cyl`]; const to = (this._t ??= new THREE.Vector3()).fromArray(p.to).sub(N.Tailgate.position).applyQuaternion(N.Tailgate.quaternion).add(N.Tailgate.position), d0 = (this._d ??= new THREE.Vector3()).fromArray(p.to).sub(c.position).normalize(); c.quaternion.setFromUnitVectors(d0, to.sub(c.position).normalize()); }
    // the camper's own doors, drawers and leaves, each riding on what it is fixed to
    const M = this._m ??= new THREE.Matrix4(); for (const n in this.moves) { if (n === 'SteeringWheel' || !N[n]) continue; const w = N[n].matrix; this.move(n, w); for (let p = this.moves[n].parent; p && this.moves[p]; p = this.moves[p].parent) w.premultiply(this.move(p, M)); N[n].matrixWorldNeedsUpdate = true; }
    // roof: the lid, its links, arms and gas springs were worked out together beforehand; here they are only read off
    const e = o.PopTop, R = this.roof, n = R.PopTop.length - 1, i = Math.min(n - 1, Math.floor(e * n)), f = e * n - i, at = (T, j) => T[i][j] + (T[i + 1][j] - T[i][j]) * f;
    for (const k in R) { const m = N[k].matrix, T = R[k]; if (k === 'Pop_Strap') { const z = (this._z ??= new THREE.Vector3()).set(at(T, 3), at(T, 4), at(T, 5)), l = z.length(); z.divideScalar(l); const x = (this._x ??= new THREE.Vector3()).set(1, 0, 0), y = (this._y ??= new THREE.Vector3()).crossVectors(z, x).normalize(); x.crossVectors(y, z); m.makeBasis(x, z.clone().multiplyScalar(l), y.clone().negate()).setPosition(at(T, 0), at(T, 1), at(T, 2)); } else m.makeRotationX(at(T, 0)).setPosition(0, at(T, 1), at(T, 2)); N[k].matrixWorldNeedsUpdate = true; }
    this.canvas.pose(e); this.vis();
  }
  update(dt) {
    let mv = false; for (const k in this.open) { const g = this.goal[k]; if (this.open[k] !== g && this.clear(k, g)) { const s = dt / TIME[k]; this.open[k] = g > this.open[k] ? Math.min(g, this.open[k] + s) : Math.max(g, this.open[k] - s); mv = true; } }
    for (const k in GIVE) { const on = this.over === k && this.goal[k] === this.open[k] && this.clear(k, this.open[k] ? 0 : 1), was = this.give[k] || 0, w = on ? 1 : 0; if (was !== w) { const n = damp(was, w, 9, dt); this.give[k] = Math.abs(n - w) < .002 ? w : n; mv = true; } }
    if (mv) { for (const k in this.open) this.shown[k] = c01(this.open[k] + (this.give[k] || 0) * (GIVE[k] || 0) * (this.open[k] > .5 ? -1 : 1)); this.apply(); }
    // wheels and steering
    const N = this.n; for (const w of ['FL', 'FR', 'RL', 'RR']) { const o = N['Wheel_' + w], f = w[0] === 'F'; o.rotation.set(this.spin, f ? this.steer : 0, 0); N['Upright_' + w].rotation.y = f ? this.steer : 0; } this.wheel();
    // lamps
    const L = this.lamps, e = this.emit; for (const k of ['head', 'led']) L.now[k] = damp(L.now[k], L[k], 9, dt); const led = L.now.led * (this.has('lights') ? 1 : 0);
    for (const m of Object.values(this.mats)) { const k = m.userData.ek; if (k) m.emissiveIntensity = k === 'led' ? led * 5 : k === 'disp' ? .35 + .8 * U.uNight.value : L.now.head * 1.2; }
    L.spot.intensity = L.now.head * (70 + 300 * U.uNight.value); L.cab.intensity = led * 2.6; for (const m of Object.values(this.mats)) if (m.userData.glow) m.emissiveIntensity = led * U.uNight.value * .16 * c01(this.open.PopTop * 2); L.flare.forEach((f, i) => { f.material.opacity = i < 2 ? L.now.head * .9 : L.now.head * .22; f.visible = f.material.opacity > .01; });
    // the hazard lights: a relay that clicks over, and bulbs that take a moment to warm and to fade
    L.beat += dt; const lit = !!L.hazard && L.beat % .70 < .37; if (lit !== L.lit) { L.lit = lit; L.tick = lit ? 1 : -1; } L.blink = lit || L.blink > .004 ? damp(L.blink, lit ? 1 : 0, lit ? 30 : 20, dt) : 0; const am = this.mats['VW_AmberLens|s']; if (am) { am.emissive.set('#ff7a10'); am.emissiveIntensity = L.blink * 2.6; } for (const f of L.amber) { f.material.opacity = L.blink * (.42 + .3 * U.uNight.value); f.visible = L.blink > .02; }
    const t = this.mats['VW_TailLens|s']; if (t) { t.emissive.set('#ff1408'); t.emissiveIntensity = L.now.head * .35; } const rf = this.mats['VW_Reflector|s']; if (rf) { rf.emissive.set('#fff1d8'); rf.emissiveIntensity = L.now.head * 1.6; }
    this.root.updateMatrixWorld(); this.k.inv.value.copy(this.body.matrixWorld).invert();
  }
  makeLights() {
    const spot = new THREE.SpotLight('#ffe9c8', 0, 95, .62, .85, 1.5); spot.position.set(0, .78, 2.2); spot.target.position.set(0, -.6, 16); this.body.add(spot, spot.target); const cab = new THREE.PointLight('#ffb866', 0, 3.4, 1.4); cab.position.set(-.1, 1.62, -.9); this.body.add(cab); spot.layers.enableAll(); cab.layers.enableAll();
    const S = 64, d = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const r = Math.hypot(x - 31.5, y - 31.5) / 32, a = Math.max(0, 1 - r), i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = 255 * (a ** 3.2 * .6 + a ** 14 * .6); } const t = new THREE.DataTexture(d, S, S); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    const fl = (c, x, y, z, s) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); o.position.set(x, y, z); o.scale.setScalar(s); o.material.color.multiplyScalar(3); this.body.add(o); o.layers.enable(1); return o; };
    this.lamps = { hazard: 0, beat: 0, blink: 0, lit: false, tick: 0, amber: [[.83, .905, 2.15], [-.83, .905, 2.15], [.84, .71, -2.36], [-.84, .71, -2.36]].map(p => fl('#ff8416', ...p, .55)), head: 0, led: 0, now: { head: 0, led: 0 }, spot, cab, flare: [fl('#ffe2b0', .62, .80, 2.31, .95), fl('#ffe2b0', -.62, .80, 2.31, .95), fl('#ff2010', .80, 1.02, -2.36, .6), fl('#ff2010', -.80, 1.02, -2.36, .6)] };
  }
  // soft dark where the van meets the ground
  makeContact() {
    const g = new THREE.PlaneGeometry(4.2, 7.2); g.rotateX(-Math.PI / 2); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { k: this.contact = { value: 1 } }, vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 p; uniform float k; void main(){ vec2 q = abs(p - vec2(0., .02)) - vec2(.62, 1.95); float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.); float a = (1. - smoothstep(-.55, .75, d)) * .62; vec2 w = vec2(abs(p.x) - .785, p.y > 0. ? p.y - 1.447 : p.y + 1.473); a = 1. - (1. - a) * (1. - .75 * exp(-dot(w * vec2(5.5, 4.2), w * vec2(5.5, 4.2)))); gl_FragColor = vec4(.02, .018, .016, a * k); }' });
    const o = new THREE.Mesh(g, m); o.position.y = .03; o.renderOrder = 3; this.root.add(o);
  }
  wheel() { if (this.steer === this._st) return; this._st = this.steer; const p = this.moves.SteeringWheel, o = this.n.SteeringWheel, a = (this._sa ??= new THREE.Vector3()).fromArray(p.axis).normalize(); o.matrix.makeTranslation(...p.pos).multiply((this._sm ??= new THREE.Matrix4()).makeRotationAxis(a, -this.steer * 9)).multiply(this._sm.makeTranslation(-p.pos[0], -p.pos[1], -p.pos[2])); o.matrixWorldNeedsUpdate = true; }
  // The part of the van the X-ray has passed becomes a drawing. Every solid surface writes its direction and distance
  // into a small side picture; post.js finds the edges in it and inks them.
  makeLines() {
    const mat = (sweep) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uSweep: sweep, uInv: this.k.inv }, vertexShader: 'varying vec3 vN, vV; varying float vZ; uniform mat4 uInv; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vZ = (uInv * w).z; vec4 v = viewMatrix * w; vV = v.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * v; }',
      fragmentShader: 'varying vec3 vN, vV; varying float vZ; uniform float uSweep; void main(){ vec3 n = normalize(vN); if (dot(n, vV) > 0.) n = -n; float on = step(uSweep, vZ); gl_FragColor = vec4(n.xy * on, length(vV) * .1, on > .5 ? 1. : .25); }' });
    const M = { shell: mat(this.sweep), van: mat(this.sweepV), piece: mat(WHOLE) }; this.lines = [];
    for (const [name, o] of Object.entries(this.n)) { const list = []; o.traverse(m => { if (m.isMesh && !m.userData.line && !SEE.test(m.userData.mat)) list.push(m); }); for (const m of list) { const g = new THREE.Mesh(m.geometry, /^B_/.test(name) ? M.piece : SHELL.test(name) ? M.shell : M.van); g.matrixAutoUpdate = false; g.layers.set(LINES); g.userData.line = true; g.userData.part = name; g.frustumCulled = m.frustumCulled; m.add(g); this.lines.push(g); } }
  }
  sweepOf(name) { return /^B_/.test(name) ? WHOLE : SHELL.test(name) ? this.sweep : this.sweepV; } // how far back a part is cut away
  get drawn() { return this.sweep.value < 2.6 || this.sweepV.value < 2.6; }
}
