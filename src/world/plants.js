// Trees, shrubs, rocks and grass. Close trees are leaf cards; far ones are flat pictures of the same trees.
import * as THREE from 'three';
import { HALF, STEP, N, clamp, lerp, smooth, noise, fbm, rng, lakeMask, PLACES } from './map.js';
import { woods } from './land.js';
import { U, atmos } from './sky.js';

const R = rng(77), rr = (a, b) => a + (b - a) * R();

// ---------------------------------------------------------------- one drawn sheet: leaves, needles, bark (brightness + cut-out)
function atlas() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); const v = l => `rgb(${l * 255 | 0},${l * 255 | 0},${l * 255 | 0})`;
  const cell = (x, y, w, h, f) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); };
  // aspen leaves: small round leaves in a loose cluster
  cell(0, 0, 512, 512, () => { for (let i = 0; i < 560; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * 226 * (.78 + .22 * Math.sin(a * 5 + 1)), x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d, s = rr(9, 17); g.save(); g.translate(x, y); g.rotate(R() * 6.283); g.scale(1, rr(.55, 1)); g.fillStyle = v(rr(.52, .74) + i / 560 * .26); g.beginPath(); g.moveTo(0, -s * 1.15); g.quadraticCurveTo(s * 1.15, -s * .3, s * .6, s * .65); g.quadraticCurveTo(0, s * 1.15, -s * .6, s * .65); g.quadraticCurveTo(-s * 1.15, -s * .3, 0, -s * 1.15); g.fill(); g.restore(); } });
  // spruce bough, stem at the left, needles sweeping right
  cell(512, 0, 512, 512, () => { const twig = (x, y, a, L, w) => { const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L; for (let i = 0; i < L / 1.15; i++) { const t = R(), px = lerp(x, ex, t), py = lerp(y, ey, t), s = i & 1 ? 1 : -1, l = w * rr(.6, 1.05) * (1 - t * .45), na = a + s * rr(.45, .95); g.strokeStyle = v(rr(.42, 1)); g.lineWidth = rr(2.4, 4.2); g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(na) * l, py + Math.sin(na) * l); g.stroke(); } };
    for (let i = 0; i < 15; i++) { const t = i / 15, x = 14 + t * 400, L = (1 - t) * 205 + 46; twig(x, 256, .92 - t * .3, L, 30); twig(x, 256, -.92 + t * .3, L, 30); } twig(8, 256, 0, 480, 34); });
  // aspen bark: pale, with dark eyes and scars
  cell(0, 512, 256, 512, (w, h) => { g.fillStyle = v(.86); g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R() < .5 ? '255,255,255' : '120,120,110'},.10)`; g.fillRect(R() * w, R() * h, rr(6, 46), rr(1, 3)); } for (let i = 0; i < 34; i++) { const x = R() * w, y = R() * h, a = rr(6, 26); g.fillStyle = v(.10); g.beginPath(); g.ellipse(x, y, a, rr(2, 6), 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - a * 1.5, y - 4); g.quadraticCurveTo(x, y + 10, x + a * 1.5, y - 4); g.lineTo(x, y + 2); g.fill(); } });
  cell(256, 512, 256, 512, (w, h) => { g.fillStyle = v(.55); g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { g.fillStyle = v(rr(.22, .9)); g.globalAlpha = .5; g.fillRect(R() * w, R() * h, rr(4, 14), rr(6, 22)); } g.globalAlpha = 1; });
  // shrub sprig
  cell(512, 512, 512, 512, () => { for (let k = 0; k < 30; k++) { const a = -Math.PI / 2 + rr(-1.05, 1.05), L = rr(240, 470), x0 = 256 + rr(-30, 30), bend = rr(-.4, .4); g.strokeStyle = v(.3); g.lineWidth = 3; g.beginPath(); let x = x0, y = 508; g.moveTo(x, y); for (let t = 0; t < 1; t += .04) { const q = a + bend * t; x += Math.cos(q) * L * .04; y += Math.sin(q) * L * .04; g.lineTo(x, y); if (t > .18) for (const s of [-1, 1]) { g.save(); g.translate(x, y); g.rotate(q + s * rr(.4, 1)); g.fillStyle = v(rr(.5, 1)); g.beginPath(); g.ellipse(13, 0, rr(9, 16), rr(3.5, 6.5), 0, 0, 7); g.fill(); g.restore(); } } g.stroke(); } });
  const d = g.getImageData(0, 0, S, S).data, o = new Uint8Array(S * S * 4); for (let i = 0; i < S * S; i++) { const a = d[i * 4 + 3], l = a > 8 ? d[i * 4] : 165; o[i * 4] = l; o[i * 4 + 1] = o[i * 4 + 2] = l; o[i * 4 + 3] = a; }
  const t = new THREE.DataTexture(o, S, S); t.flipY = false; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const CELL = { leaf: [.004, .004, .492, .492], bough: [.504, .004, .492, .492], barkA: [0, .5, .25, .5], barkS: [.25, .5, .25, .5], sprig: [.504, .504, .492, .492] };

// ---------------------------------------------------------------- tree shapes
class Build {
  constructor() { this.p = []; this.n = []; this.u = []; this.k = []; this.i = []; } // k: leaf amount, darkness, sway
  v(p, n, u, k) { this.p.push(...p); this.n.push(...n); this.u.push(...u); this.k.push(...k); return this.p.length / 3 - 1; }
  tube(pts, rad, cell, rep = 3, seg = 6, ao = 1) { const [cu, cv, cw, ch] = cell; let base = -1; pts.forEach((p, i) => { const b = this.p.length / 3; for (let s = 0; s <= seg; s++) { const a = s / seg * 6.283; this.v([p[0] + Math.cos(a) * rad[i], p[1], p[2] + Math.sin(a) * rad[i]], [Math.cos(a), .1, Math.sin(a)], [cu + cw * s / seg, cv + ch * ((i / (pts.length - 1) * rep) % 1.0001)], [0, ao, p[1] * .006]); } if (i) for (let s = 0; s < seg; s++) this.i.push(base + s, b + s, base + s + 1, base + s + 1, b + s, b + s + 1); base = b; }); }
  card(c, X, Y, cell, nf, k, two = 1) { const [cu, cv, cw, ch] = cell, b = this.p.length / 3; for (const [a, d] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = [0, 1, 2].map(q => c[q] + X[q] * a + Y[q] * d); this.v(p, nf(p), [cu + cw * (a + 1) / 2, cv + ch * (1 - (d + 1) / 2)], typeof k === 'function' ? k(p) : k); } this.i.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('leaf', new THREE.Float32BufferAttribute(this.k, 3)); g.setIndex(this.i); return g; }
}
const nz = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function aspen(seed, H, rx, ry, cy, cards) {
  const B = new Build(), q = rng(seed), f = (a, b) => a + (b - a) * q(), bend = f(-.35, .35), P = [], Rd = []; for (let i = 0; i <= 7; i++) { const t = i / 7; P.push([Math.sin(t * 2.2) * bend, t * H * .93 - .3, Math.cos(t * 1.7) * bend * .6 - bend * .6]); Rd.push(.135 * (1 - t * .86) + (i === 0 ? .06 : 0)); } B.tube(P, Rd, CELL.barkA, 4);
  for (let i = 0; i < 7; i++) { const y = f(cy - ry * .7, cy + ry * .5), a = f(0, 6.28), L = f(.7, 1.2) * rx * .8; B.tube([[0, y, 0], [Math.cos(a) * L * .5, y + L * .42, Math.sin(a) * L * .5], [Math.cos(a) * L, y + L * .95, Math.sin(a) * L]], [.04, .028, .01], CELL.barkA, 1, 4, .7); }
  const lobes = [[0, cy, 0, .74, .70]]; for (let i = 0; i < 6; i++) { const a = i * 2.4 + f(-.4, .4), t = i / 5; lobes.push([Math.cos(a) * rx * lerp(.62, .22, t), cy + ry * lerp(-.55, .72, t), Math.sin(a) * rx * lerp(.62, .22, t), f(.40, .56), f(.26, .36)]); }
  let made = 0; for (const [lx, ly, lz, lr, lh] of lobes) { const n = Math.round(cards * (made ? .115 : .34)); made++; for (let i = 0; i < n; i++) { const a = i * 2.39996 + f(-.4, .4), w = 1 - 2 * (i + .5) / n, sn = Math.sqrt(1 - w * w), d = f(.68, 1.04), o = [Math.cos(a) * sn, w, Math.sin(a) * sn], c = [lx + o[0] * rx * lr * d, ly + o[1] * ry * lh * d * (made > 1 ? 1.1 : 1), lz + o[2] * rx * lr * d];
    const m = nz([o[0] + f(-.8, .8), o[1] + f(-.4, .8), o[2] + f(-.8, .8)]), X = nz(crs(m, [f(-.4, .4), 1, f(-.4, .4)])), Y = nz(crs(X, m)), z = f(.50, .84), nn = p => { const g = [p[0] / rx, (p[1] - cy) / ry + .2, p[2] / rx], l = [p[0] - lx, (p[1] - ly) * .8 + .15, p[2] - lz], G = nz(g), L = nz(l); return nz([G[0] + L[0] * .9, G[1] + L[1] * .9, G[2] + L[2] * .9]); };
    B.card(c, X.map(k => k * z), Y.map(k => k * z), CELL.leaf, nn, p => { const e = Math.hypot(p[0] / rx, (p[1] - cy) / ry, p[2] / rx), l = Math.hypot(p[0] - lx, p[1] - ly, p[2] - lz) / (rx * lr); return [1, clamp(.34 + .34 * e + .26 * Math.min(1.2, l) + (p[1] - cy) / ry * .16, .28, 1.08), .02 + .05 * e]; }); } }
  return B.geo();
}
function spruce(seed, H, W, tiers) {
  const B = new Build(), q = rng(seed), f = (a, b) => a + (b - a) * q(); B.tube([[0, -.3, 0], [0, H * .35, 0], [0, H * .98, 0]], [.20, .13, .02], CELL.barkS, 3, 6, .6);
  for (let t = 0; t < tiers; t++) { const k = t / (tiers - 1), y = H * (.07 + .87 * Math.pow(k, .9)), L = W * (1 - k) ** .8 * f(.84, 1.14) + .30, n = Math.max(4, Math.round(8 - 3 * k)), a0 = f(0, 6.28), dr = lerp(.62, .10, k);
    for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.283 + f(-.22, .22), l = L * f(.80, 1.12), ca = Math.cos(a), sa = Math.sin(a), sl = dr + f(-.1, .1), X = nz([ca, -sl, sa]).map(v => v * l / 2), ro = f(-.35, .35), sd = [-sa * Math.cos(ro), Math.sin(ro), ca * Math.cos(ro)], c = [X[0], y + X[1], X[2]]; B.card(c, X, sd.map(v => v * l * .50), CELL.bough, p => nz([p[0] / L * 1.1, .55, p[2] / L * 1.1]), p => { const e = Math.hypot(p[0], p[2]) / L; return [1, clamp(.26 + .70 * e + k * .14, .22, 1.05), .012 + .02 * k]; }); } }
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI; B.card([0, H * .955, 0], [0, H * .085, 0], [Math.cos(a) * .30, 0, Math.sin(a) * .30], CELL.bough, () => [0, 1, 0], [1, .9, .03]); } return B.geo();
}
function shrub(seed) { const B = new Build(), q = rng(seed), f = (a, b) => a + (b - a) * q(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + f(-.3, .3), t = i % 3 ? f(.25, .6) : f(0, .2), X = [-Math.sin(a), 0, Math.cos(a)], o = [Math.cos(a) * t, 0, Math.sin(a) * t], Y = nz([o[0] * .9, 1, o[2] * .9]), h = f(.42, .6), c = [o[0] * .35 + Y[0] * h, h * .94, o[2] * .35 + Y[2] * h]; B.card(c, X.map(v => v * .55), Y.map(v => v * h), CELL.sprig, p => nz([p[0], .8, p[2]]), p => [1, clamp(.35 + p[1] * .75, .3, 1), .05 * p[1]]); } return B.geo(); }
function rockGeo(seed) { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const d = .78 + .36 * noise(x * 1.1 + seed, y * 1.1 + z * .9) + .16 * noise(x * 2.7 - seed, z * 2.7 + y); const c = Math.min(1, .62 / Math.max(.01, Math.abs(x * .6 + y * .7 + z * .35))); p.setXYZ(i, x * d * c * 1.15, y * d * .72 * c, z * d * c); } const q = g.toNonIndexed ? g : g; q.computeVertexNormals(); return q; }

// ---------------------------------------------------------------- drawn-near lists
class Near { // keeps an InstancedMesh filled with the items around the camera
  constructor(items, cellSize) { this.items = items; this.cs = cellSize; this.grid = new Map(); items.forEach((t, i) => { const k = this.key(t.x, t.z); (this.grid.get(k) || this.grid.set(k, []).get(k)).push(i); }); }
  key(x, z) { return (Math.floor(x / this.cs) + 500) * 1000 + Math.floor(z / this.cs) + 500; }
  each(x, z, r, f) { const c = this.cs, r2 = r * r; for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++) for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++) { const L = this.grid.get((i + 500) * 1000 + j + 500); if (L) for (const k of L) { const t = this.items[k], d = (t.x - x) ** 2 + (t.z - z) ** 2; if (d < r2) f(t, d); } } }
}
// a tree between the chase camera and the van thins out, so it never hides the road
const THIN = 'if (uVan.w > 0.) { vec3 ca = uVan.xyz - cameraPosition, pc = vW - cameraPosition; float t = dot(pc, ca) / dot(ca, ca); if (t < .86 && smoothstep(1.3, 2.9, length(pc - ca * t)) < fract(52.983 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))))) discard; }';
const TREE_FRAG = `${THIN} vec4 tx = texture2D(uAtlas, vUv2); float mip = max(0., log2(max(length(dFdx(vUv2)), length(dFdy(vUv2))) * 1024.)); if (tx.a * (1. + mip * .22) < .42) discard;
  diffuseColor.rgb = mix(uBark, vTint, vLeaf.x) * tx.r * vLeaf.y;`;

export class Plants {
  constructor(M, renderer, tier) {
    this.M = M; this.tier = tier; this.group = new THREE.Group(); const tex = atlas(); this.tex = tex;
    const KIND = this.KIND = [
      { g: aspen(5, 9.6, 1.85, 3.1, 6.2, 100), bark: [.62, .60, .53], w: 3.1, h: 10.2, r: .22 }, { g: aspen(9, 8.4, 2.1, 2.7, 5.4, 100), bark: [.62, .60, .53], w: 3.5, h: 9.2, r: .22 },
      { g: spruce(3, 12.5, 2.5, 21), bark: [.17, .12, .09], w: 3.2, h: 13.6, r: .3 }, { g: spruce(8, 10, 1.85, 18), bark: [.17, .12, .09], w: 2.5, h: 11, r: .28 },
      { g: shrub(4), bark: [.2, .13, .08], w: 1.15, h: 1.3, r: 0 },
    ];
    // ---- plant them
    const P = KIND.map(() => []), dens = tier.trees, W = HALF - 14, sp = 5.4, H = M.H;
    for (let z = -W; z < W; z += sp) for (let x = -W; x < W; x += sp) {
      const X = x + rr(-2.4, 2.4), Z = z + rr(-2.4, 2.4), h = M.ground(X, Z); if (h < .8) continue; const e = 2, sx = M.ground(X + e, Z) - M.ground(X - e, Z), sz = M.ground(X, Z + e) - M.ground(X, Z - e), ny = 1 / Math.hypot(sx / 4, sz / 4, 1), u = R(), v = R();
      let bad = false; for (const k in PLACES) { const p = PLACES[k], d = Math.hypot(X - p.x, Z - p.z); if (d < p.r * (k === 'pass' ? 2.2 : 1.12)) bad = true; } if (bad) continue; if (M.creekDist(X, Z) < 7) continue;
      const [a, s] = woods(M, X, Z, h, ny), inner = Math.hypot(X, Z) < 640 ? 1 : .55; 
      // keep the view over the lake open from the camp
      const viewCut = X > -120 && X < 30 && Z > 150 && Z < 214 ? .0 : 1;
      if (u < a * .62 * dens * viewCut) { const gr = noise(X * .013 + 7, Z * .013), c = clamp(.5 + gr * 1.1 + rr(-.16, .16)); const t = c < .16 ? [.80, .66, .07] : c < .62 ? [lerp(.98, 1, R()), rr(.60, .74), rr(.05, .13)] : c < .88 ? [1, rr(.47, .60), .055] : [.93, rr(.29, .38), .045]; P[R() < .5 ? 0 : 1].push({ x: X, y: h, z: Z, s: rr(.72, 1.28), a: R() * 6.28, c: t }); }
      else if (v < s * .60 * dens * inner * viewCut) { const b = R(); P[R() < .55 ? 2 : 3].push({ x: X, y: h, z: Z, s: rr(.62, 1.34), a: R() * 6.28, c: [lerp(.085, .150, b), lerp(.165, .230, b), lerp(.090, .135, R())] }); }
      else if (R() < (.10 + .5 * smooth(34, 10, M.creekDist(X, Z)) + .25 * smooth(.0, .02, lakeMask(X, Z))) * dens && M.roadDist(X, Z) > 6.5 && ny > .75 && h < 130) { const wet = M.creekDist(X, Z) < 32; P[4].push({ x: X, y: h - .05, z: Z, s: rr(.75, 1.7) * (wet ? 1.35 : 1), a: R() * 6.28, c: wet ? [rr(.55, .8), rr(.16, .32), .06] : R() < .35 ? [.78, .55, .08] : [rr(.25, .34), rr(.28, .34), rr(.17, .21)] }); }
    }
    this.count = P.map(p => p.length); this.sets = P.map(p => new Near(p, 32)); this.solid = new Near(P.slice(0, 4).flatMap((L, k) => L.map(t => ({ x: t.x, z: t.z, y: t.y, r: KIND[k].r * t.s }))), 16);
    const uC = this.uC = { value: new THREE.Vector4(1e5, 0, 0, tier.near) };
    // ---- near trees
    this.near = KIND.map((K, k) => {
      const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), un = { uAtlas: { value: tex }, uBark: { value: new THREE.Color(...K.bark) } }; mat.userData.uniforms = un;
      const VH = 'attribute vec3 leaf; varying vec3 vLeaf, vTint; varying vec2 vUv2;', V = `vLeaf = leaf; vUv2 = uv; vTint = instanceColor; { vec3 o = instanceMatrix[3].xyz; float ph = o.x * .21 + o.z * .17; vec3 q = position; float g = sin(uTime * .9 + ph) * .6 + sin(uTime * 2.3 + ph * 2. + q.y * .5) * .3; transformed.xz += leaf.z * position.y * .22 * g * uWind; transformed += leaf.x * .035 * uWind * sin(vec3(5.1, 4.3, 5.7) * uTime + q.zxy * 3.1 + ph); }`;
      atmos(mat, { vertHead: VH, vert: V, fragHead: 'uniform vec4 uVan; uniform sampler2D uAtlas; uniform vec3 uBark; varying vec3 vLeaf, vTint; varying vec2 vUv2;', frag: TREE_FRAG, light: `outgoingLight += diffuseColor.rgb * uSunCol * vLeaf.x * ${k > 1 ? '.35' : '1.25'} * pow(max(dot(normalize(vW - cameraPosition), uSun), 0.), 3.) * (1. - uNight);` });
      // leaves face every way; keep their light soft rather than flipping on the back
      const pv = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => { pv(s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;'); };
      const m = new THREE.InstancedMesh(K.g, mat, k === 4 ? tier.shrubs : tier.nearMax); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.count * 3), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = tier.shadow > 1024 && k !== 4;
      const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); dm.onBeforeCompile = s => { s.uniforms.uAtlas = un.uAtlas; s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vUv2; void main() { vUv2 = uv;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform sampler2D uAtlas; varying vec2 vUv2; void main() { if (texture2D(uAtlas, vUv2).a < .4) discard;'); }; m.customDepthMaterial = dm;
      this.group.add(m); return m;
    });
    this.bake(renderer, KIND, tex); this.farTrees(P, KIND, uC); this.rocks(M, tier); this.last = new THREE.Vector3(1e5, 0, 0);
  }
  // photograph each kind of tree once for the distance: r brightness, g leaf amount, a cut-out
  bake(renderer, KIND, tex) {
    const w = 256, h = 512, rt = this.sheet = new THREE.WebGLRenderTarget(w * KIND.length, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); const sc = new THREE.Scene();
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uAtlas: { value: tex } }, vertexShader: 'attribute vec3 leaf; varying vec3 vL; varying vec2 vU; varying float vZ; void main(){ vL = leaf; vU = uv; vZ = normal.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform sampler2D uAtlas; varying vec3 vL; varying vec2 vU; varying float vZ; void main(){ vec4 t = texture2D(uAtlas, vU); if (t.a < .4) discard; gl_FragColor = vec4(t.r * vL.y, vL.x, .5 + .5 * vZ, 1.); }' });
    const cam = new THREE.OrthographicCamera(-1, 1, 1, 0, -20, 20), old = renderer.getRenderTarget(), cc = new THREE.Color(), ca = renderer.getClearAlpha(), ac = renderer.autoClear; renderer.getClearColor(cc); renderer.setRenderTarget(rt); renderer.setClearColor(new THREE.Color(.45, 1, .75), 0); renderer.clear(); renderer.autoClear = false;
    KIND.forEach((K, i) => { const m = new THREE.Mesh(K.g, mat); sc.add(m); cam.left = -K.w; cam.right = K.w; cam.bottom = 0; cam.top = K.h; cam.updateProjectionMatrix(); rt.viewport.set(w * i, 0, w, h); rt.scissor.set(w * i, 0, w, h); rt.scissorTest = true; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam); sc.remove(m); });
    rt.viewport.set(0, 0, w * KIND.length, h); rt.scissorTest = false; renderer.setRenderTarget(old); renderer.setClearColor(cc, ca); renderer.autoClear = ac;
  }
  farTrees(P, KIND, uC) {
    const n = P.reduce((a, p) => a + p.length, 0), A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Float32Array(n * 3); let i = 0; const dim = KIND.map(K => new THREE.Vector2(K.w, K.h)), bk = KIND.map(K => new THREE.Color(...K.bark));
    P.forEach((L, k) => L.forEach(t => { A.set([t.x, t.y, t.z, t.s], i * 4); B.set(t.c, i * 4); B[i * 4 + 3] = k; i++; }));
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n;
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); mat.userData.uniforms = { uSheet: { value: this.sheet.texture }, uDim: { value: dim }, uBk: { value: bk }, uC };
    atmos(mat, { vertHead: `attribute vec4 iA, iB; uniform vec2 uDim[${KIND.length}]; uniform vec4 uC; varying vec2 vUv2; varying vec4 vTint; varying float vHide;`, vert: `{ int k = int(iB.w + .5); vec2 d = uDim[k] * iA.w; vec3 to = cameraPosition - iA.xyz; to.y = 0.; float L = length(to); to /= max(L, .01); vec3 rt = vec3(to.z, 0., -to.x); transformed = iA.xyz + rt * position.x * d.x + vec3(0., position.y * d.y, 0.);
        vUv2 = vec2((float(k) + clamp(position.x * .5 + .5, .01, .99)) / ${KIND.length}., position.y); vTint = iB; float dn = distance(iA.xz, uC.xy); vHide = k == 4 ? smoothstep(uC.w * .62, uC.w * .72, dn) * (1. - smoothstep(uC.w * 2.2, uC.w * 3., dn)) : smoothstep(uC.w * .86, uC.w * .99, dn); if (vHide <= 0.) transformed = vec3(0., -900., 0.); }`,
      fragHead: `uniform sampler2D uSheet; uniform vec3 uBk[${KIND.length}]; varying vec2 vUv2; varying vec4 vTint; varying float vHide; float hs(vec2 p){ return fract(sin(dot(floor(p), vec2(12.99, 78.23))) * 43758.5); }`,
      frag: `vec4 tx = texture2D(uSheet, vUv2); tx.rgb /= max(tx.a, .02); float mip = max(0., log2(length(fwidth(vUv2 * vec2(${KIND.length * 256}., 512.))))); if (tx.a * (1. + mip * .28) < .45 || vHide < hs(gl_FragCoord.xy)) discard; diffuseColor.rgb = mix(uBk[int(vTint.w + .5)], vTint.rgb, tx.g) * tx.r;`,
      light: `outgoingLight += diffuseColor.rgb * uSunCol * tx.g * (vTint.w > 1.5 ? .3 : 1.1) * pow(max(dot(normalize(vW - cameraPosition), uSun), 0.), 3.) * (1. - uNight);` });
    const pv = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => { pv(s, r); s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 tc = cameraPosition - iA.xyz; tc.y = 0.; tc = normalize(tc); vec3 objectNormal = normalize(tc * .55 + vec3(tc.z, 0., -tc.x) * position.x * .95 + vec3(0., .25 + .65 * position.y, 0.));'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;'); };
    const m = this.farMesh = new THREE.Mesh(g, mat); m.frustumCulled = false; m.layers.enable(1); this.group.add(m); this.total = n;
  }
  rocks(M, tier) {
    const G = [rockGeo(1), rockGeo(23), rockGeo(51)], L = G.map(() => []); let made = 0;
    for (let i = 0; i < 26000 && made < 2600; i++) { const x = rr(-HALF + 20, HALF - 20), z = rr(-HALF + 20, HALF - 20), h = M.ground(x, z), rd = M.roadDist(x, z); if (rd < 6.2) continue; const sx = M.ground(x + 2, z) - M.ground(x - 2, z), sz = M.ground(x, z + 2) - M.ground(x, z - 2), ny = 1 / Math.hypot(sx / 4, sz / 4, 1), shore = h > -.7 && h < 1.4 && lakeMask(x, z) > .01, cr = M.creekDist(x, z) < 8; let p = .02 + .35 * smooth(.93, .75, ny) + (shore ? .9 : 0) + (cr ? .9 : 0) + .1 * smooth(90, 150, h); if (h < -1) p = 0; for (const k in PLACES) { const q = PLACES[k]; if (Math.hypot(x - q.x, z - q.z) < q.r * 1.05) p = 0; } if (R() > p) continue;
      const s = shore || cr ? rr(.18, .8) : Math.pow(R(), 2.2) * 2.6 + .3, t = rr(.8, 1.15); L[i % 3].push({ x, y: h - s * .12, z, s, a: R() * 6.28, b: rr(-.3, .3), c: [.34 * t, .305 * t, .265 * t] }); made++; }
    this.rockSets = L.map(l => new Near(l, 48)); this.rockMeshes = G.map(g => { const mat = new THREE.MeshLambertMaterial({}); atmos(mat, { vertHead: 'varying vec3 vP; varying vec3 vT;', vert: 'vP = position; vT = instanceColor;', fragHead: 'varying vec3 vP; varying vec3 vT;', frag: 'vec4 n = texture2D(uNoise, vP.xz * .35 + vP.y * .2), m = texture2D(uNoise, vP.xy * 1.3); diffuseColor.rgb = vT * (.45 + .5 * n.r + .35 * m.b); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30, .32, .12), smoothstep(.62, .75, n.g) * smoothstep(.1, .5, vP.y) * .6);' }); const m = new THREE.InstancedMesh(g, mat, 420); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(420 * 3), 3); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.group.add(m); return m; });
    this.solidRocks = new Near(L.flatMap(l => l.filter(t => t.s > .55).map(t => ({ x: t.x, y: t.y, z: t.z, r: t.s * .85 }))), 16);
  }
  update(c, force) {
    if (!force && Math.hypot(c.x - this.last.x, c.z - this.last.z) < 5) return; this.last.copy(c); const m4 = this._m ??= new THREE.Matrix4(), q = this._q ??= new THREE.Quaternion(), up = this._u ??= new THREE.Vector3(0, 1, 0), p = this._p ??= new THREE.Vector3(), s = this._s ??= new THREE.Vector3();
    const fill = (set, mesh, r) => { let n = 0; const max = mesh.instanceMatrix.count; const L = this._L ??= []; L.length = 0; set.each(c.x, c.z, r, (t, d) => { t.d = d; L.push(t); }); if (L.length > max) { L.sort((a, b) => a.d - b.d); L.length = max; } for (const t of L) { q.setFromAxisAngle(up, t.a); m4.compose(p.set(t.x, t.y, t.z), q, s.setScalar(t.s)); m4.toArray(mesh.instanceMatrix.array, n * 16); mesh.instanceColor.array.set(t.c, n * 3); n++; } mesh.count = n; mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true; mesh.visible = n > 0; return n; };
    const r = this.tier.near; this.near.forEach((m, k) => fill(this.sets[k], m, k === 4 ? r * .75 : r)); this.uC.value.set(c.x, c.z, 0, r); this.rockMeshes.forEach((m, k) => fill(this.rockSets[k], m, 210));
  }
}

// ---------------------------------------------------------------- grass that follows the camera
export class Grass {
  constructor(land, tier) {
    const n = tier.grass, size = this.size = tier.grassR * 2, B = tier.blades || 9, pos = [], idx = [], q = rng(12); // a tuft of curved blades
    for (let b = 0; b < B; b++) { const a = b / B * 6.283 + q(), h = .5 + .55 * q(), w = (.0075 + .006 * q()) * 9 / B, ox = Math.cos(a) * .24 * q(), oz = Math.sin(a) * .24 * q(), lean = .15 + .4 * q(), dx = Math.cos(a), dz = Math.sin(a), s = pos.length / 3; for (const [t, k] of [[0, 1], [.5, .8], [1, 0]]) { const X = ox + dx * lean * t * t * h, Z = oz + dz * lean * t * t * h; if (t < 1) { pos.push(X - dz * w * k, t * h, Z + dx * w * k, X + dz * w * k, t * h, Z - dx * w * k); } else pos.push(X, h, Z); } idx.push(s, s + 1, s + 2, s + 2, s + 1, s + 3, s + 2, s + 3, s + 4); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx);
    const O = new Float32Array(n * 4); for (let i = 0; i < n; i++) O.set([q() * size, q() * size, q(), q()], i * 4); g.setAttribute('iO', new THREE.InstancedBufferAttribute(O, 4)); g.instanceCount = n;
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); mat.userData.uniforms = this.u = { uH: { value: land.height }, uI: { value: land.info }, uCam: { value: new THREE.Vector3() }, uPush: { value: new THREE.Vector4(0, 0, 0, 0) } };
    atmos(mat, { vertHead: `attribute vec4 iO; uniform highp sampler2D uH; uniform sampler2D uI; uniform vec3 uCam; uniform vec4 uPush; varying vec4 vG;
      float hAt(vec2 p){ vec2 q = clamp((p + ${HALF}.) / ${STEP}., 0., ${N - 1.001}); ivec2 i = ivec2(q); vec2 f = fract(q); float a = texelFetch(uH, i, 0).r, b = texelFetch(uH, i + ivec2(1, 0), 0).r, c = texelFetch(uH, i + ivec2(0, 1), 0).r, d = texelFetch(uH, i + ivec2(1, 1), 0).r; return f.x + f.y <= 1. ? a + (b - a) * f.x + (c - a) * f.y : d + (c - d) * (1. - f.x) + (b - d) * (1. - f.y); }`,
      vert: `{ float S = ${size.toFixed(1)} * (iO.z * 97. - floor(iO.z * 97.) < .58 ? .36 : 1.); vec2 o = mod(iO.xy - uCam.xz, S) - S * .5 + uCam.xz; vec4 I = texture2D(uI, (o + ${HALF}. + 2.) / ${(N * STEP).toFixed(1)}); float D = distance(o, uCam.xz) / (S * .5); float road = I.a * 16.; float k = step(iO.z, I.r * 1.05 + .25) * smoothstep(4.2, 6., road + iO.w * 1.4) * (1. - smoothstep(.72, .98, D)); float hh = (.30 + .62 * I.g) * (.6 + .7 * iO.w) * mix(.42, 1., smoothstep(5., 11., road)) * k; if (o.x < -870. || o.x > 870. || o.y < -870. || o.y > 870.) hh = 0.;
        float c = cos(iO.w * 50.), s = sin(iO.w * 50.); vec3 p = position; p.xz = mat2(c, -s, s, c) * p.xz; p *= vec3(.7 + .5 * hh, hh, .7 + .5 * hh) * (hh > .03 ? 1. : 0.); float w = sin(uTime * 1.5 + o.x * .16 + o.y * .11) * .5 + sin(uTime * 3.1 + o.x * .5 - o.y * .3) * .22; p.xz += vec2(.8, .35) * (w + .35) * .30 * uWind * position.y * position.y * hh;
        vec2 ps = o - uPush.xy; float pd = length(ps); p.xz += ps / max(pd, .1) * (1. - smoothstep(uPush.z * .5, uPush.z, pd)) * p.y * .9; p.y *= mix(.25, 1., smoothstep(uPush.z * .35, uPush.z, pd)); transformed = vec3(o.x, hAt(o) - .02, o.y) + p; vG = vec4(position.y, I.b, iO.w, I.g); }`,
      fragHead: 'varying vec4 vG;', frag: `vec3 a = mix(vec3(.45, .335, .125), vec3(.60, .47, .215), vG.z); a = mix(a, vec3(.20, .25, .075), clamp(vG.y * 1.1 - vG.z * .25, 0., 1.)); a = mix(a, vec3(.46, .29, .13), step(.86, vG.z) * .5); diffuseColor.rgb = a * mix(.48, 1.05, smoothstep(0., .75, vG.x));`,
      light: `outgoingLight += diffuseColor.rgb * uSunCol * .95 * vG.x * pow(max(dot(normalize(vW - cameraPosition), uSun), 0.), 3.) * (1. - uNight);` });
    const pv = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => { pv(s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;'); };
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.receiveShadow = tier.shadow >= 2048;
  }
  update(c) { this.u.uCam.value.copy(c); }
}
