// The van: one model, every moving part, and its materials.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { U, atmos } from '../world/sky.js';
import * as X from './textures.js';

const D = Math.PI / 180, ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, c01 = t => Math.max(0, Math.min(1, t)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const PAINTS = [ // name, colour, second colour (lower body), stripes
  { id: 'silver', name: 'Reflex Silver', a: '#b4b8bc', metal: .72 }, { id: 'white', name: 'Candy White', a: '#ebe8df', metal: 0 }, { id: 'racing', name: 'Racing Green', a: '#173a2b', metal: .45 }, { id: 'indigo', name: 'Indigo Blue', a: '#1b2a4c', metal: .5 }, { id: 'red', name: 'Colorado Red', a: '#7c1a1c', metal: .45 }, { id: 'beige', name: 'Mojave Beige', a: '#b5a17e', metal: .5 }, { id: 'black', name: 'Black Magic', a: '#101114', metal: .5 },
  { id: 'taiga', name: 'Taiga two-tone', a: '#ece6d6', b: '#4d6a4a', metal: 0 }, { id: 'marino', name: 'Marino two-tone', a: '#ece6d6', b: '#c9a227', metal: 0 }, { id: 'brilliant', name: 'Brilliant two-tone', a: '#eee7da', b: '#c2542c', metal: 0 }, { id: 'sky', name: 'Niagara two-tone', a: '#eee9dd', b: '#4f86a0', metal: 0 }, { id: 'sunset', name: 'Sunset stripes', a: '#e9dfc8', s: ['#d9a441', '#c8642d', '#7a2e22'], metal: 0 }, { id: 'pine', name: 'Pine stripes', a: '#b4b8bc', s: ['#8fa27a', '#4f6e52', '#22392d'], metal: .72 },
];
// Light that only skims a panel fades out before the shadow map runs out of detail, so it never hatches
const GRAZE = THREE.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight', 'directLight.color *= smoothstep(.02, .20, dot(geometryNormal, directLight.direction)); RE_Direct( directLight');
export const LINES = 5; // the camera layer that holds the line drawing
const SHELL = ['Body', 'Door_L', 'Door_R', 'Slider', 'Tailgate', 'PopTop', 'Headliner'];
export const PIECES = {
  bed: { n: ['B_bed', 'B_bed_day', 'B_bed_night', 'B_covers'], off: [0, .25, -2.5] }, lights: { n: ['B_lights'], off: [0, .0, 0] }, kitchen: { n: ['B_kitchen'], off: [-1.95, .05, .5] }, fridge: { n: ['B_fridge'], off: [-1.9, .05, .25] },
  power: { n: ['B_power'], off: [1.6, .1, 0] }, heat: { n: ['B_heat'], off: [-1.35, .0, -.6] }, storage: { n: ['B_storage'], off: [0, 1.25, -.8] }, desk: { n: ['B_desk', 'B_desk_stow', 'B_desk_use'], off: [-.1, 1.05, .7] }, floor: { n: ['B_floor'], off: [0, -.0, 0] }, carrier: { n: ['B_carrier'], off: [0, -.1, -2.6] },
};

const LIB = () => {
  const birch = X.wood('#e6d3ac', '#c2a072', 9, .35, .34), oak = X.wood('#c79c64', '#8a6135', 7, .6, .6), eU = X.plyEdge('u'), eV = X.plyEdge('v'), cl = X.cloth(), pk = X.planks(), sp = X.speck();
  const m = (c, r, mt = 0, o = {}) => ({ c, r, m: mt, ...o }), wl = c => m(c, .96, 0, { map: cl, bump: cl, bs: 1.2 }), pl = c => m(c, .55);
  return {
    VW_Glass: m('#0b0f0f', .03, 0, { glass: .20 }), VW_GlassTint: m('#07090a', .03, 0, { glass: .58 }), VW_GlassDoor: m('#0b0f0f', .03, 0, { glass: .22 }), VW_LensClearExt: m('#dfe6ea', .04, 0, { glass: .10 }), VW_FogLens: m('#dfe6ea', .1, 0, { glass: .25 }), VW_BulbGlass: m('#ffffff', .1, 0, { glass: .3 }),
    VW_TailLens: m('#7d0507', .10, 0, { env: 1.2 }), VW_AmberLens: m('#d2590a', .12), VW_Reflector: m('#f1f3f5', .10, 1), VW_HousingDark: m('#222426', .5), VW_RimAlloy: m('#b6babd', .26, .95), VW_Chrome: m('#e6e8ea', .07, 1), VW_BlackPlastic: m('#1a1b1c', .62, 0, { bump: sp, bs: .25 }), VW_JambDark: m('#26282a', .6), VW_ShutLineDark: m('#050505', 1), VW_WindowRubber: m('#0b0b0c', .72), VW_WindowSatin: m('#121314', .34), VW_Rubber: m('#131313', .93, 0, { bump: sp, bs: .5 }), VW_BrakeDisc: m('#8c8f92', .32, .9), VW_SteelZinc: m('#a8adb0', .36, .85), VW_SteelBlack: m('#17181a', .5, .3), VW_Underbody: m('#1a1b1c', .95), VW_Alu: m('#b8bcbf', .4, .9), VW_ExhaustSteel: m('#7d776f', .5, .8), VW_RadiatorCore: m('#0f1011', .8), VW_PlateWhite: m('#e8e8e2', .5), VW_DecalGrey: m('#6d7175', .5),
    VW_DashPlastic: m('#2b2d30', .78, 0, { bump: sp, bs: .6 }), VW_DashLower: m('#3a3c40', .8, 0, { bump: sp, bs: .6 }), VW_GaugeFace: m('#0a0a0b', .4), VW_GaugeBlue: m('#3a66c8', .5, 0, { e: '#3a66c8', ek: 'dash' }), VW_GaugeRed: m('#c8281e', .5, 0, { e: '#ff3a26', ek: 'dash' }), VW_Velour: m('#5a5d63', .97, 0, { map: cl, bump: cl, bs: .8 }), VW_Carpet: m('#3b3d40', 1, 0, { bump: sp, bs: 1 }), VW_Headliner: m('#c9c6bf', .98, 0, { bump: sp, bs: .4 }), VW_TrimGrey: m('#83868a', .82, 0, { bump: sp, bs: .4 }), VW_TrimLight: m('#c4c2bc', .8, 0, { bump: sp, bs: .3 }), VW_SoftBlack: m('#1c1d1f', .82), VW_Speaker: m('#1a1b1c', .9), VW_Mirror: m('#eef1f3', .02, 1), VW_Webbing: m('#26282a', .9),
    BO_BirchPly_Veneer: m('#ffffff', .58, 0, { map: birch }), BO_BirchPly_Edge_X: m('#ffffff', .7, 0, { map: eU }), BO_BirchPly_Edge_Y: m('#ffffff', .7, 0, { map: eV }), BO_BirchPly_Edge_Z: m('#ffffff', .7, 0, { map: eV }), BO_Oak_Solid: m('#ffffff', .5, 0, { map: oak }), BO_Paint_ForestGreen: m('#2f4a37', .55), BO_Vinyl_Plank: m('#ffffff', .5, 0, { map: pk }), BO_Felt_Wall: m('#8a8783', 1, 0, { map: cl }),
    BO_Wool_Charcoal: wl('#3b3b3e'), BO_Wool_Mustard: wl('#c39a32'), BO_Wool_Rust: wl('#a3482a'), BO_Linen_Cream: wl('#e8e0cc'), BO_Duvet_Oat: wl('#d8ccb2'), BO_Pad_Orange: wl('#d2682a'), BO_Pad_Teal: wl('#2d7f82'), BO_Window_Cover_Quilt: m('#a9abab', .7, .25, { map: cl }), BO_Webbing: m('#26282a', .95), BO_LED_Emit: m('#fff3dc', .6, 0, { e: '#ffc983', ek: 'led' }), BO_LED_Warm: m('#fff3dc', .6, 0, { e: '#ffb866', ek: 'led' }), BO_Display_Blue: m('#0a1420', .2, 0, { e: '#58b7ff', ek: 'disp' }),
    BO_Aluminium: m('#c2c5c8', .34, .9), BO_Brass: m('#c39a4c', .26, .95), BO_Copper: m('#c0713f', .3, .95), BO_Stainless: m('#c9cccf', .26, .95), BO_Black_Steel: m('#17181a', .45, .5), BO_Black_Matte: m('#161718', .85), BO_Jerrycan_Fresh: m('#d7e3e8', .45), BO_Jerrycan_Grey: m('#77807f', .5), BO_Battery_Case: m('#23262a', .5), BO_Cable_Red: pl('#b3261e'), BO_Cable_Black: pl('#141414'), BO_Cable_AC: pl('#d9d3c2'), BO_Clear_Smoke: m('#20262a', .1, 0, { glass: .4 }), BO_Clip: pl('#d8d8d4'), BO_Device_Dark: pl('#26282b'), BO_Device_White: pl('#e7e7e3'), BO_White_Plastic: pl('#e9e8e2'), BO_Fuse_Green: pl('#3f9a4f'), BO_Fuse_Yellow: pl('#e0b52c'), BO_Red_Gloss: m('#b01c1a', .2), BO_Rubber: m('#151515', .95), BO_Victron_Blue: m('#1f5fa8', .45), BO_Heater_Grey: pl('#7d8286'), BO_Duct_Foil: m('#c7cacc', .35, .85), BO_Laptop_Grey: m('#8d9095', .4, .7),
  };
};

export class Van {
  static async load(url, onProgress, data) {
    const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder); await MeshoptDecoder.ready;
    const g = data ? await L.parseAsync(data, '') : await new Promise((ok, no) => L.load(url, ok, e => onProgress?.(e.loaded, e.total), no));
    return new Van(g.scene || g.scenes[0]);
  }
  constructor(root) {
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); // body = everything that leans; wheels stay on the ground
    this.n = {}; let van = root; root.traverse(o => { if (o.userData.pivots) van = o; }); const kids = [...van.children]; this.pivots = van.userData.pivots; this.sweep = { value: 9 }; this.sweepV = { value: 9 }; this.k = { paintA: { value: new THREE.Color() }, paintB: { value: new THREE.Color() }, s0: { value: new THREE.Color() }, s1: { value: new THREE.Color() }, s2: { value: new THREE.Color() }, mode: { value: 0 }, dust: { value: 0 }, inv: { value: new THREE.Matrix4() }, sweep: this.sweep, sweepV: this.sweepV, wet: { value: 0 } };
    for (const o of kids) { this.n[o.name] = o; (/^(Wheel|Upright)/.test(o.name) ? this.root : this.body).add(o); }
    this.lib = LIB(); this.mats = {}; this.shell = []; this.emit = { led: 0, dash: 0, disp: 0 };
    for (const [name, o] of Object.entries(this.n)) { const sh = SHELL.includes(name); o.traverse(m => { if (!m.isMesh) return; m.castShadow = !/^VW_(Glass|Lens|Fog|Bulb)/.test(m.material.name); m.receiveShadow = true; m.layers.enable(1); m.userData.mat = m.material.name; m.userData.part = name; m.material = this.material(m.material.name, sh, /^B_/.test(name)); if (sh) this.shell.push(m); }); }
    this.n.B_desk.traverse(m => { if (m.userData.mat === 'BO_Stainless') this.catches = m; }); if (this.catches) this.n.B_kitchen.attach(this.catches); // the desk leaf hooks into the kitchen's face, so its catches move with the kitchen
    for (const w of ['FL', 'FR', 'RL', 'RR']) this.n['Wheel_' + w].rotation.order = 'YXZ';
    this.box = new THREE.Box3(new THREE.Vector3(-.92, .1, -2.4), new THREE.Vector3(.92, 1.94, 2.38));
    this.open = { Door_L: 0, Door_R: 0, Slider: 0, Tailgate: 0, PopTop: 0, Seat: 0 }; this.goal = { ...this.open }; this.dur = { Door_L: .9, Door_R: .9, Slider: 1.5, Tailgate: 1.3, PopTop: 2.4, Seat: 1.6 }; this.steer = 0; this.spin = 0; this.fly = {};
    this.makeTent(); this.makeLights(); this.makeContact(); this.makeLines(); this.wheelAxis(); this.setPaint('silver'); this.setRims(false); this.bedMode('day'); this.apply();
  }
  material(name, shell, piece) {
    const key = name + (shell ? '|s' : piece && /^VW_/.test(name) ? '|b' : ''); if (this.mats[key]) return this.mats[key]; const k = this.k; let m;
    if (name === 'VW_Paint') { m = new THREE.MeshPhysicalMaterial({ color: '#fff', metalness: .7, roughness: .34, clearcoat: 1, clearcoatRoughness: .04 }); }
    else { const L = this.lib[name] || (console.warn('[van] no material for', name), { c: '#888888', r: .7, m: 0 }); m = new THREE.MeshStandardMaterial({ color: L.c, roughness: L.r, metalness: L.m, map: L.map || null, envMapIntensity: L.env || 1 }); if (L.bump) { m.bumpMap = L.bump; m.bumpScale = L.bs; } if (L.e) { m.emissive.set(L.e); m.emissiveIntensity = 0; m.userData.ek = L.ek; } if (L.glass) { m.transparent = true; m.opacity = L.glass; m.depthWrite = false; m.side = THREE.DoubleSide; m.userData.glass = true; } }
    m.name = name; m.userData.uniforms = { uInv: k.inv, uInvF: k.inv, uSweep: shell ? k.sweep : k.sweepV, uDust: k.dust, uPA: k.paintA, uPB: k.paintB, uS0: k.s0, uS1: k.s1, uS2: k.s2, uMode: k.mode };
    const paint = name === 'VW_Paint', ext = shell || /Rim|Rubber|Under|Steel/.test(name);
    atmos(m, { key: 'van', vertHead: 'attribute float _ao; varying float vAo; varying vec3 vLoc, vNl; uniform mat4 uInv;', vert: 'vAo = _ao; vLoc = (uInv * modelMatrix * vec4(transformed, 1.)).xyz; vNl = mat3(uInv) * mat3(modelMatrix) * normal;',
      fragHead: 'uniform mat4 uInvF; varying float vAo; varying vec3 vLoc, vNl; uniform float uSweep, uDust, uMode; uniform vec3 uPA, uPB, uS0, uS1, uS2;',
      frag: `${shell || (!piece && name.startsWith('VW_')) || name === 'BO_Felt_Wall' ? 'if (vLoc.z > uSweep) discard;' : ''}
        ${paint ? `vec3 pc = uPA; if (uMode > .5 && uMode < 1.5) { float ln = 1.03 + .012 * vLoc.z; float w = fwidth(vLoc.y) + .001; pc = mix(uPB, uPA, smoothstep(ln - w, ln + w, vLoc.y)); float tr = smoothstep(.016 + w, .016, abs(vLoc.y - ln)); pc = mix(pc, uPA * .92, tr * 0.); }
          if (uMode > 1.5) { float rise = smoothstep(-.2, -1.9, vLoc.z); float y = vLoc.y - (.74 + .02 * vLoc.z + rise * rise * .62), b = .085 * (1. - .12 * rise), w = fwidth(y) + .0005; float side = smoothstep(.35, .55, abs(vNl.x)); float a0 = smoothstep(-w, w, y) * smoothstep(b + w, b - w, y), a1 = smoothstep(b * 1.18 - w, b * 1.18 + w, y) * smoothstep(b * 2.18 + w, b * 2.18 - w, y), a2 = smoothstep(b * 2.36 - w, b * 2.36 + w, y) * smoothstep(b * 3.36 + w, b * 3.36 - w, y); pc = mix(pc, uS2, a0 * side); pc = mix(pc, uS1, a1 * side); pc = mix(pc, uS0, a2 * side); }
          diffuseColor.rgb = pc;` : ''}
        ${ext ? `float dn = texture2D(uNoise, vLoc.zy * .7 + vLoc.x).g * .6 + texture2D(uNoise, vLoc.zy * 3.1).b * .4; float du = uDust * smoothstep(.25, .85, (1. - smoothstep(.15, 1.35, vLoc.y)) * 1.15 + smoothstep(-1.6, -2.4, vLoc.z) * .35 + (dn - .5) * .7) * .8; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .285, .20), du);` : 'float du = 0.;'}`,
      light: m.userData.glass ? 'diffuseColor.a = clamp(diffuseColor.a + max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b)) * 1.1, 0., 1.); outgoingLight = totalDiffuse * .6 + min(totalSpecular, vec3(5.));' : 'outgoingLight = min(outgoingLight, vec3(5.));' });   // a mirror-bright pixel on a hairline edge would otherwise break up into white dots
    const pv = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { pv(s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', GRAZE).replace('#include <aomap_fragment>', `${m.userData.glass ? '// a clear pane has no baked shade: seen from outside it holds the whole sky, from inside only the cabin\nvec3 gv = (uInvF * vec4(cameraPosition - vW, 0.)).xyz; float ao = mix(.41, 1., step(0., dot(gv, vNl) * dot(vNl, vLoc - vec3(0., 1.1, -.2))));' : 'float ao = clamp(vAo, 0., 1.);'} reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * ao;\n#ifdef USE_CLEARCOAT\n clearcoatSpecularIndirect *= smoothstep(.05, .75, ao);\n#endif`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .95, du);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - du;').replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>'); if (m.isMeshPhysicalMaterial) s.fragmentShader = s.fragmentShader.replace('material.clearcoat = clearcoat;', 'material.clearcoat = clearcoat * (1. - du);'); };
    return this.mats[key] = m;
  }
  setPaint(id) { const p = PAINTS.find(q => q.id === id) || PAINTS[0]; this.paint = p.id; const k = this.k; k.paintA.value.set(p.a); if (p.b) k.paintB.value.set(p.b); if (p.s) p.s.forEach((c, i) => k['s' + i].value.set(c)); k.mode.value = p.b ? 1 : p.s ? 2 : 0; for (const q of ['VW_Paint', 'VW_Paint|s']) if (this.mats[q]) { this.mats[q].metalness = p.metal; this.mats[q].roughness = p.metal ? .34 : .42; } }
  setRims(black) { this.black = black; const m = this.mats.VW_RimAlloy; if (m) { m.color.set(black ? '#17181a' : '#b6babd'); m.metalness = black ? .35 : .95; m.roughness = black ? .42 : .26; } }
  bedMode(m) { this.bed = m; this.vis(); }
  // which camper pieces are in; null = all
  setPieces(set) { this.pieces = set; this.vis(); }
  has(p) { return !this.pieces || this.pieces.has(p); }
  vis() {
    for (const [p, d] of Object.entries(PIECES)) for (const n of d.n) if (this.n[n]) this.n[n].visible = this.has(p); const N = this.n; if (this.has('bed')) { N.B_bed_day.visible = this.bed === 'day'; N.B_bed_night.visible = this.bed === 'night'; if (N.B_covers) N.B_covers.visible = !!this.covers; }
    if (this.has('desk')) { const u = this.goal ? this.goal.Seat > .5 : false; N.B_desk_use.visible = u; N.B_desk_stow.visible = !u; }
    const empty = this.pieces && !this.pieces.has('floor'), f = this.mats.BO_Felt_Wall; if (f) f.color.set(empty ? '#6f7276' : '#8a8783');
  }
  // where a piece floats: vec = offset in the van's own frame, s = size. null puts it back in its place
  float(p, vec, s = 1, turn = 0) {
    this.home ??= {}; const h = this.home[p] ??= (() => { const b = new THREE.Box3(), t = new THREE.Box3(), m = new THREE.Matrix4(); const nodes = PIECES[p].n.map(n => this.n[n]).filter(Boolean); for (const o of nodes) { const keep = o.matrix.clone(); o.updateMatrix(); o.traverse(q => { if (!q.isMesh) return; m.identity(); for (let x = q; x !== o.parent; x = x.parent) { x.updateMatrix(); m.premultiply(x.matrix); } q.geometry.computeBoundingBox(); b.union(t.copy(q.geometry.boundingBox).applyMatrix4(m)); }); void keep; } return { nodes: nodes.map(o => [o, o.position.clone()]), c: b.getCenter(new THREE.Vector3()), size: b.getSize(new THREE.Vector3()), box: b.clone() }; })();
    const v = this._fv ??= new THREE.Vector3(), Y = this._fy ??= new THREE.Vector3(0, 1, 0); for (const [o, at] of h.nodes) { if (!vec) { o.position.copy(at); o.scale.setScalar(1); o.rotation.set(0, 0, 0); continue; } v.copy(at).sub(h.c).multiplyScalar(s).applyAxisAngle(Y, turn).add(h.c).add(vec); o.position.copy(v); o.scale.setScalar(s); o.quaternion.setFromAxisAngle(Y, turn); }
    return h;
  }
  // pull every piece out of the van by k (0..1)
  explode(k) { this.ex = k; const e = ease(c01(k)), v = this._ev ??= new THREE.Vector3(); for (const [p, d] of Object.entries(PIECES)) this.float(p, e > 0 ? v.fromArray(d.off).multiplyScalar(e) : null); }
  // small inside parts are left out while the van is far away or shut
  detail(full) { if (this.full === full) return; this.full = full; for (const [n, o] of Object.entries(this.n)) if (/^(B_|Cabin|Seat|Headliner|Steering)/.test(n)) o.traverse(m => { if (m.isMesh && !m.userData.line) { m.castShadow = full && !/^VW_(Glass|Lens)/.test(m.userData.mat); if (full) m.layers.enable(1); else m.layers.disable(1); } }); }
  set(part, v) { this.goal[part] = v ? 1 : 0; if (part === 'Seat') this.vis(); }
  toggle(part) { this.set(part, !(this.goal[part] > .5)); return this.goal[part] > .5; }
  snap() { Object.assign(this.open, this.goal); this.apply(); }
  apply() {
    const N = this.n, P = this.pivots, o = this.open, q = (n, a, ax) => N[n].quaternion.setFromAxisAngle(this._a ??= new THREE.Vector3(), 0).setFromAxisAngle(this._a.fromArray(ax).normalize(), a);
    q('Door_L', -64 * D * ease(o.Door_L), P.Door_L.axis); q('Door_R', 64 * D * ease(o.Door_R), P.Door_R.axis); q('Tailgate', 84 * D * ease(o.Tailgate), P.Tailgate.axis); q('PopTop', -27 * D * ease(o.PopTop), P.PopTop.axis); q('Seat_P', (P.Seat_P.swivel || 2.88) * ease(o.Seat), P.Seat_P.axis);
    N.Slider.position.set(-.115 * ease(c01(o.Slider / .3)), 0, -1.0 * ease(c01((o.Slider - .2) / .8)));
    // gas struts follow the tailgate
    for (const s of ['L', 'R']) { const c = N[`Strut_${s}_Cyl`], p = P[`Strut_${s}_Cyl`]; const to = (this._t ??= new THREE.Vector3()).fromArray(p.to).sub(N.Tailgate.position).applyQuaternion(N.Tailgate.quaternion).add(N.Tailgate.position), d0 = (this._d ??= new THREE.Vector3()).fromArray(p.to).sub(c.position).normalize(); c.quaternion.setFromUnitVectors(d0, to.sub(c.position).normalize()); }
    this.tentShape(27 * D * ease(o.PopTop));
  }
  update(dt) {
    let mv = false; for (const k in this.open) { const g = this.goal[k]; if (this.open[k] !== g) { const s = dt / this.dur[k]; this.open[k] = g > this.open[k] ? Math.min(g, this.open[k] + s) : Math.max(g, this.open[k] - s); mv = true; } } if (mv) this.apply();
    // wheels and steering
    const N = this.n; for (const w of ['FL', 'FR', 'RL', 'RR']) { const o = N['Wheel_' + w], f = w[0] === 'F'; o.rotation.set(this.spin, f ? this.steer : 0, 0); N['Upright_' + w].rotation.y = f ? this.steer : 0; } N.SteeringWheel.quaternion.setFromAxisAngle(this.sw, this.steer * 9);
    // lamps
    const L = this.lamps, e = this.emit; for (const k of ['head', 'led', 'brake', 'hazard']) L.now[k] = damp(L.now[k], L[k], k === 'brake' ? 25 : 9, dt); const led = L.now.led * (this.has('lights') ? 1 : 0);
    for (const m of Object.values(this.mats)) { const k = m.userData.ek; if (k) m.emissiveIntensity = k === 'led' ? led * 5 : k === 'disp' ? .35 + .8 * U.uNight.value : L.now.head * 1.2; }
    L.spot.intensity = L.now.head * 420; L.cab.intensity = led * 2.6; this.tentMat.emissiveIntensity = led * (.20 + .5 * U.uNight.value) * (this.open.PopTop > .02 ? 1 : 0); L.flare.forEach((f, i) => { f.material.opacity = i < 2 ? L.now.head * .9 : c01(L.now.head * .22 + L.now.brake * .85); f.visible = f.material.opacity > .01; });
    const t = this.mats['VW_TailLens|s']; if (t) { t.emissive.set('#ff1408'); t.emissiveIntensity = L.now.head * .35 + L.now.brake * 2.2; } const rf = this.mats['VW_Reflector|s']; if (rf) { rf.emissive.set('#fff1d8'); rf.emissiveIntensity = L.now.head * 1.6; }
    this.root.updateMatrixWorld(); this.k.inv.value.copy(this.body.matrixWorld).invert();
  }
  makeLights() {
    const spot = new THREE.SpotLight('#ffe9c8', 0, 95, .62, .85, 1.5); spot.position.set(0, .78, 2.2); spot.target.position.set(0, -.6, 16); this.body.add(spot, spot.target); const cab = new THREE.PointLight('#ffb866', 0, 3.4, 1.4); cab.position.set(-.1, 1.62, -.9); this.body.add(cab); spot.layers.enableAll(); cab.layers.enableAll();
    const S = 64, d = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const r = Math.hypot(x - 31.5, y - 31.5) / 32, a = Math.max(0, 1 - r), i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = 255 * (a ** 3.2 * .6 + a ** 14 * .6); } const t = new THREE.DataTexture(d, S, S); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    const fl = (c, x, y, z, s) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); o.position.set(x, y, z); o.scale.setScalar(s); o.material.color.multiplyScalar(3); this.body.add(o); o.layers.enable(1); return o; };
    this.lamps = { head: 0, led: 0, brake: 0, hazard: 0, now: { head: 0, led: 0, brake: 0, hazard: 0 }, spot, cab, flare: [fl('#ffe2b0', .62, .80, 2.31, .95), fl('#ffe2b0', -.62, .80, 2.31, .95), fl('#ff2010', .80, 1.02, -2.36, .6), fl('#ff2010', -.80, 1.02, -2.36, .6)] };
  }
  // soft dark where the van meets the ground
  makeContact() {
    const g = new THREE.PlaneGeometry(4.2, 7.2); g.rotateX(-Math.PI / 2); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { k: this.contact = { value: 1 } }, vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 p; uniform float k; void main(){ vec2 q = abs(p - vec2(0., .02)) - vec2(.62, 1.95); float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.); float a = (1. - smoothstep(-.55, .75, d)) * .62; vec2 w = vec2(abs(p.x) - .785, p.y > 0. ? p.y - 1.447 : p.y + 1.473); a = 1. - (1. - a) * (1. - .75 * exp(-dot(w * vec2(5.5, 4.2), w * vec2(5.5, 4.2)))); gl_FragColor = vec4(.02, .018, .016, a * k); }' });
    const o = new THREE.Mesh(g, m); o.position.y = .03; o.renderOrder = 3; this.root.add(o);
  }
  wheelAxis() { let b = 9, best = 0, g; this.n.SteeringWheel.traverse(m => { if (m.isMesh) g ??= m; }); const p = g.geometry.attributes.position, v = new THREE.Vector3(); g.updateMatrix(); for (let a = 0; a < 90; a += 2) { const y = Math.sin(a * D), z = -Math.cos(a * D); let s = 0, q = 0, n = 0; for (let i = 0; i < p.count; i += 7) { v.fromBufferAttribute(p, i).applyMatrix4(g.matrix); const d = v.y * y + v.z * z; s += d; q += d * d; n++; } const w = q / n - (s / n) ** 2; if (w < b) { b = w; best = a; } } this.sw = new THREE.Vector3(0, Math.sin(best * D), -Math.cos(best * D)); }
  // The part of the van the X-ray has passed becomes a drawing. Every solid surface writes its direction and distance
  // into a small side picture; post.js finds the edges in it and inks them.
  makeLines() {
    const mat = (sweep) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uSweep: sweep, uInv: this.k.inv }, vertexShader: 'varying vec3 vN, vV; varying float vZ; uniform mat4 uInv; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vZ = (uInv * w).z; vec4 v = viewMatrix * w; vV = v.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * v; }',
      fragmentShader: 'varying vec3 vN, vV; varying float vZ; uniform float uSweep; void main(){ vec3 n = normalize(vN); if (dot(n, vV) > 0.) n = -n; float on = step(uSweep, vZ); gl_FragColor = vec4(n.xy * on, length(vV) * .1, on > .5 ? 1. : .25); }' });
    const M = { shell: mat(this.sweep), van: mat(this.sweepV), piece: mat({ value: 9 }) }; this.lines = [];
    for (const [name, o] of Object.entries(this.n)) { const list = []; o.traverse(m => { if (m.isMesh && !m.userData.line && !/Glass|LensClear|FogLens/.test(m.userData.mat)) list.push(m); }); for (const m of list) { const g = new THREE.Mesh(m.geometry, m.userData.mat === 'BO_Felt_Wall' ? M.van : /^B_/.test(name) ? M.piece : SHELL.includes(name) ? M.shell : M.van); g.matrixAutoUpdate = false; g.layers.set(LINES); g.userData.line = true; g.userData.part = name; m.add(g); this.lines.push(g); } }
  }
  get drawn() { return this.sweep.value < 2.6 || this.sweepV.value < 2.6; }
  // canvas sides of the raised roof
  makeTent() {
    const N = this.n.PopTop, b = new THREE.Box3(), t = new THREE.Box3(); N.updateMatrixWorld(true); N.traverse(m => { if (m.isMesh && /Paint/.test(m.userData.mat)) { m.geometry.computeBoundingBox(); m.updateMatrix(); b.union(t.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld)); } }); b.applyMatrix4(new THREE.Matrix4().copy(N.parent.matrixWorld).invert()); b.min.sub(N.position); b.max.sub(N.position);
    const i = .075, x0 = b.min.x + i, x1 = b.max.x - i, z0 = Math.max(.02, b.min.z + i), z1 = b.max.z - i * 1.6, R = this.ring = [], seg = [14, 8, 14, 8], C = [[x1, z0], [x1, z1], [x0, z1], [x0, z0], [x1, z0]], I = [[-1, 0], [0, -1], [1, 0], [0, 1]]; let L = 0;
    for (let s = 0; s < 4; s++) { const l = Math.hypot(C[s + 1][0] - C[s][0], C[s + 1][1] - C[s][1]); for (let k = 0; k < seg[s]; k++) { const f = k / seg[s]; R.push({ x: C[s][0] + (C[s + 1][0] - C[s][0]) * f, z: C[s][1] + (C[s + 1][1] - C[s][1]) * f, u: L + l * f, s, f, n: I[s], e: Math.min(1, Math.sin(Math.PI * f) * 2.2) }); } L += l; } R.push({ ...R[0], u: L });
    const NV = this.nv = 9, nU = R.length, g = new THREE.BufferGeometry(), uv = [], ix = [], wn = []; for (let j = 0; j <= NV; j++) for (let k = 0; k < nU; k++) { uv.push(R[k].u, j / NV); wn.push(R[k].s, R[k].f); if (j < NV && k < nU - 1) { const a = j * nU + k; ix.push(a, a + nU, a + 1, a + 1, a + nU, a + nU + 1); } }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nU * (NV + 1) * 3), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('win', new THREE.Float32BufferAttribute(wn, 2)); g.setIndex(ix);
    const m = this.tentMat = new THREE.MeshStandardMaterial({ color: '#cfc3a6', roughness: .96, side: THREE.DoubleSide, emissive: '#ffae5c', emissiveIntensity: 0 });
    atmos(m, { vertHead: 'attribute vec2 win; varying vec2 vT, vWn;', vert: 'vT = uv; vWn = win;', fragHead: 'varying vec2 vT, vWn;', frag: `vec4 n = texture2D(uNoise, vT * vec2(1.4, .5)); diffuseColor.rgb *= .82 + .3 * n.b; float mw = vWn.x < .5 || (vWn.x > 1.5 && vWn.x < 2.5) ? 1. : 0.; float f = vWn.x > 1.5 ? 1. - vWn.y : vWn.y; vec2 q = vec2(f - .66, vT.y - .52); float h = max(abs(q.x) / .17, abs(q.y) / .27); float r = length(max(abs(q) / vec2(.17, .27) - .8, 0.)) / .2; float in_ = mw * step(h, 1.) * step(r, 1.); float seam = mw * smoothstep(1.0, .94, max(h, r)) ; float mesh = in_ * step(max(h, r), .92); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10, .095, .085), mesh * .82); float stitch = smoothstep(.012, .004, abs(vT.y - .06)) + smoothstep(.012, .004, abs(vT.y - .94)); diffuseColor.rgb *= 1. - .25 * clamp(stitch, 0., 1.);`, light: 'outgoingLight += diffuseColor.rgb * uSunCol * .10 * (1. - uNight);' });
    const o = this.tent = new THREE.Mesh(g, m); o.position.copy(N.position); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.visible = false; o.layers.enable(1); this.body.add(o); this.tentY = [-.02, .03];
  }
  tentShape(a) {
    const o = this.tent; o.visible = a > .01; if (!o.visible) return; const p = o.geometry.attributes.position.array, R = this.ring, nU = R.length, NV = this.nv, ca = Math.cos(-a), sa = Math.sin(-a), [y0, y1] = this.tentY;
    for (let j = 0; j <= NV; j++) { const f = j / NV; for (let k = 0; k < nU; k++) { const r = R[k], ty = y1 * ca - r.z * sa, tz = y1 * sa + r.z * ca, h = ty - y0, s = .055 * Math.sin(Math.PI * f) * Math.min(1, h) * r.e + .012 * Math.sin(r.u * 19 + f * 5) * Math.sin(Math.PI * f) * Math.min(1, h * 2) * r.e, i = (j * nU + k) * 3; p[i] = r.x + r.n[0] * s; p[i + 1] = y0 + h * f; p[i + 2] = r.z + (tz - r.z) * f + r.n[1] * s; } }
    o.geometry.attributes.position.needsUpdate = true; o.geometry.computeVertexNormals();
  }
}
