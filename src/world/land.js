// The ground: valley chunks in three levels of detail, far peaks, and the roads laid on top.
import * as THREE from 'three';
import { HALF, STEP, N, clamp, lerp, smooth, noise, fbm, ridge, lakeMask, rng, PLACES, eastGap } from './map.js';
import { U, atmos } from './sky.js';

// ---------------------------------------------------------------- what grows where
// returns [aspen, spruce] chance at a point
export function woods(M, x, z, h, ny) {
  const rd = M.roadDist(x, z), clear = smooth(6.5, 12, rd);
  let a = smooth(.08, .30, fbm(x * .0085 + 11, z * .0085 + 4, 2)) * smooth(130, 80, h), s = smooth(.02, .30, fbm(x * .0070 - 30, z * .0070 + 60, 2));
  s = Math.max(s, smooth(28, 70, h) * .85) * smooth(205, 150, h); s = Math.max(s, .75 * smooth(150, 70, Math.hypot(x + 660, z + 330))); a *= 1 - s * .55; // the last term: a wood on the hill behind the cabin
  const k = clear * smooth(.55, .8, ny) * (1 - smooth(.02, .10, lakeMask(x, z))) * (h > .9 ? 1 : 0); return [a * k, s * k];
}
export function landColors(M) {
  // colour (rgb) and bare rock (a) per grid point; plus a small map the grass reads
  const col = new Uint8Array(N * N * 4), info = new Uint8Array(N * N * 4), nrm = new Float32Array(N * N * 3), H = M.H;
  const P = { gold: [.42, .315, .125], straw: [.52, .41, .19], sage: [.265, .285, .135], green: [.17, .235, .075], litter: [.44, .265, .06], duff: [.13, .105, .055], sand: [.45, .395, .30], dirt: [.285, .232, .168], mud: [.16, .13, .09] };
  const mix = (a, b, t) => { a[0] += (b[0] - a[0]) * t; a[1] += (b[1] - a[1]) * t; a[2] += (b[2] - a[2]) * t; };
  const creek = M.creek, cd = new Float32Array(N * N).fill(99);
  creek.x.forEach((cx, k) => { const ci = Math.round((cx + HALF) / STEP), cj = Math.round((creek.z[k] + HALF) / STEP); for (let j = cj - 9; j <= cj + 9; j++) for (let i = ci - 9; i <= ci + 9; i++) if (i >= 0 && j >= 0 && i < N && j < N) { const d = Math.hypot(i * STEP - HALF - cx, j * STEP - HALF - creek.z[k]); if (d < cd[j * N + i]) cd[j * N + i] = d; } });
  M.creekDist = (x, z) => cd[Math.round(clamp((z + HALF) / STEP, 0, N - 1)) * N + Math.round(clamp((x + HALF) / STEP, 0, N - 1))];
  const pl = Object.values(PLACES);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const g = j * N + i, x = i * STEP - HALF, z = j * STEP - HALF, h = H[g];
    const dx = (H[g + (i < N - 1 ? 1 : 0)] - H[g - (i > 0 ? 1 : 0)]) / (2 * STEP), dz = (H[g + (j < N - 1 ? N : 0)] - H[g - (j > 0 ? N : 0)]) / (2 * STEP), l = Math.hypot(dx, 1, dz), ny = 1 / l;
    nrm[g * 3] = -dx / l; nrm[g * 3 + 1] = ny; nrm[g * 3 + 2] = -dz / l;
    const n1 = fbm(x * .012, z * .012, 3), n2 = noise(x * .05 + 9, z * .05), lk = lakeMask(x, z), wet = Math.max(smooth(26, 5, cd[g]), smooth(.0, .07, lk) * smooth(5, 1.5, h));
    const c = [...P.gold]; mix(c, P.straw, smooth(-.1, .35, n1 + n2 * .3)); mix(c, P.sage, smooth(.05, .4, fbm(x * .017 + 50, z * .017, 2)) * .8); mix(c, P.green, wet * .8);
    const [a, s] = woods(M, x, z, h, ny); mix(c, P.litter, clamp(a * 1.1) * .75); mix(c, P.duff, clamp(s * 1.1) * .72); const under = 1 - .30 * clamp(a + s); c[0] *= under; c[1] *= under; c[2] *= under;
    const beach = lk > .01 ? smooth(1.9, .7, h) : 0; mix(c, P.sand, beach); if (h < 0) mix(c, P.mud, smooth(0, -2.5, h)); if (cd[g] < 6) mix(c, P.mud, .6);
    let bare = 0; for (const p of pl) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r * 1.3) { const t = smooth(p.r * 1.05, p.r * .55, d + n2 * 5) * (p === PLACES.camp2 ? .45 : .85); mix(c, P.dirt, t); bare = Math.max(bare, t); } }
    const rd = M.dist[g]; if (rd < 14) mix(c, P.dirt, smooth(9, 5, rd) * .55);
    const rock = clamp(smooth(lerp(.62, .80, smooth(15, 60, h)), lerp(.42, .60, smooth(15, 60, h)), ny + n2 * .09) + smooth(120, 200, h + n1 * 60) * .5);
    for (let k = 0; k < 3; k++) col[g * 4 + k] = 255 * Math.sqrt(clamp(c[k])); col[g * 4 + 3] = 255 * rock;
    // grass: how thick, how tall, how green, and distance to the road
    const thick = (1 - rock) * (1 - beach) * (1 - bare) * (h > .5 ? 1 : 0) * (1 - .75 * clamp(s * 1.3)) * (cd[g] < 5 ? 0 : 1) * smooth(175, 135, h);
    info[g * 4] = 255 * thick; info[g * 4 + 1] = 255 * clamp(.45 + .6 * n1 + .35 * n2 + wet * .3); info[g * 4 + 2] = 255 * clamp(wet * .9 + (c[1] > c[0] ? .35 : 0)); info[g * 4 + 3] = 255 * clamp(rd / 16);
  }
  M.col = col; M.info = info; M.nrm = nrm;
}

const GROUND_FRAG = `
  float sl = vN2.y; vec4 n0 = texture2D(uNoise, vW.xz * .009), n1 = texture2D(uNoise, vW.xz * .061), n2 = texture2D(uNoise, vW.xz * .37); float dist = length(vW - cameraPosition);
  float fine = mix(n2.b, .5, smoothstep(20., 160., dist)); gG = max(abs(vW.x), abs(vW.z)) < ${HALF}. ? texture2D(uGround, ((vW.xz + ${HALF}.) / ${STEP}. + .5) / ${N}.) : vec4(vColor.rgb, vRock); vec3 g = gG.rgb * gG.rgb; float sp = mix(texture2D(uNoise, vW.xz * 1.31).b, .5, smoothstep(6., 34., dist)); g *= (.66 + .36 * n1.r + .30 * fine + .12 * n0.g) * (.55 + .9 * sp);
  g = mix(g, g * vec3(1.10, 1.02, .86), smoothstep(.45, .75, n1.g));
  float w = gG.a + ((n1.g - .5) * .55 + (n0.r - .5) * .3) * smoothstep(.02, .3, gG.a); w = smoothstep(.36, .60, w);
  vec3 tri = abs(vN2); float str = texture2D(uNoise, vec2(vW.x * .011 + vW.z * .009, vW.y * .055)).r * .6 + texture2D(uNoise, vec2(vW.x + vW.z, vW.y * 2.4) * .06).g * .4;
  vec3 rock = mix(vec3(.19, .155, .125), vec3(.41, .35, .285), str) * (.75 + .5 * mix(n2.r, .5, smoothstep(30., 220., dist))); rock = mix(rock, vec3(.36, .27, .2), smoothstep(.55, .8, n0.g) * .5);
  g = mix(g, rock, w);
  float sn = smoothstep(uSnow, uSnow + 60., vW.y + (n0.r - .5) * 110. + (n1.r - .5) * 26.) * smoothstep(.42, .70, sl + (n1.g - .5) * .25); g = mix(g, vec3(.80, .84, .92), sn);
  diffuseColor.rgb = g;`;
const BUMP = a => `{ float r = ${a} * clamp(smoothstep(.15, .6, gG.a) + smoothstep(uSnow - 20., uSnow + 60., vW.y), 0., 1.); vec2 q = vec2(vW.x * .8 + vW.y * .35, vW.z * .8 - vW.y * .3); vec4 a1 = texture2D(uNoise, q * .0042), a2 = texture2D(uNoise, q * .017), a3 = texture2D(uNoise, q * .07); vec3 w = vec3(a1.a - .55 + (a2.r - .5) * .9 + (a3.r - .5) * .5, 0., a1.r - .5 + (a2.g - .5) * 1.1 + (a3.g - .5) * .5); normal = normalize(normal + (viewMatrix * vec4(w, 0.)).xyz * r); }`;
const VHEAD = 'attribute float rock; varying float vRock; varying vec3 vN2;', VERT = 'vRock = rock; vN2 = normal;';

export class Land {
  constructor(M, tier) {
    this.M = M; landColors(M); this.group = new THREE.Group(); const g = this.ground = new THREE.DataTexture(M.col, N, N); g.magFilter = THREE.LinearFilter; g.minFilter = THREE.LinearMipmapLinearFilter; g.generateMipmaps = true; g.anisotropy = 4; g.needsUpdate = true;
    // colour and rock are read per pixel, so distant, coarser ground keeps the same clean edges as near ground
    const u = { uSnow: { value: 168 }, uGround: { value: g } };
    const mat = this.mat = new THREE.MeshLambertMaterial({ vertexColors: true }); mat.userData.uniforms = u;
    atmos(mat, { vertHead: VHEAD, vert: VERT, fragHead: 'varying float vRock; varying vec3 vN2; uniform float uSnow; uniform sampler2D uGround; vec4 gG;', frag: GROUND_FRAG, norm: BUMP('1.0') });
    // three grids share every chunk's points; skirts hide the joins between them
    const C = 40, S = C + 1, mk = st => { const t = []; const id = (i, j) => j * S + i; for (let j = 0; j < C; j += st) for (let i = 0; i < C; i += st) t.push(id(i, j), id(i, j + st), id(i + st, j), id(i + st, j), id(i, j + st), id(i + st, j + st));
      const rim = []; for (let i = 0; i <= C; i++) rim.push([id(i, 0), S * S + i], [id(i, C), S * S + S + i], [id(0, i), S * S + 2 * S + i], [id(C, i), S * S + 3 * S + i]);
      for (let e = 0; e < 4; e++) for (let i = 0; i < C; i += st) { const a = rim[i * 4 + e], b = rim[(i + st) * 4 + e]; if (e === 0 || e === 3) t.push(a[0], b[0], a[1], b[0], b[1], a[1]); else t.push(b[0], a[0], b[1], a[0], a[1], b[1]); }
      return new THREE.BufferAttribute(new Uint16Array(t), 1); };
    const IDX = [mk(1), mk(2), mk(4)], n = (N - 1) / C; this.chunks = [];
    for (let cj = 0; cj < n; cj++) for (let ci = 0; ci < n; ci++) {
      const V = S * S + 4 * S, pos = new Float32Array(V * 3), nor = new Float32Array(V * 3), col = new Uint8Array(V * 3), rk = new Uint8Array(V); let lo = 1e9, hi = -1e9;
      const put = (v, i, j, d) => { const g = (cj * C + j) * N + ci * C + i, y = M.H[g]; pos[v * 3] = i * STEP; pos[v * 3 + 1] = y - d; pos[v * 3 + 2] = j * STEP; for (let k = 0; k < 3; k++) { nor[v * 3 + k] = M.nrm[g * 3 + k]; col[v * 3 + k] = M.col[g * 4 + k]; } rk[v] = M.col[g * 4 + 3]; if (y < lo) lo = y; if (y > hi) hi = y; };
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) put(j * S + i, i, j, 0);
      const edge = (c, m) => c === 0 || c === n - 1 ? 60 : 5;
      for (let i = 0; i < S; i++) { put(S * S + i, i, 0, cj === 0 ? 60 : 4); put(S * S + S + i, i, C, cj === n - 1 ? 60 : 4); put(S * S + 2 * S + i, 0, i, ci === 0 ? 60 : 4); put(S * S + 3 * S + i, C, i, ci === n - 1 ? 60 : 4); }
      const at = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 3), color: new THREE.BufferAttribute(col, 3, true), rock: new THREE.BufferAttribute(rk, 1, true) };
      const geo = IDX.map(ix => { const q = new THREE.BufferGeometry(); for (const k in at) q.setAttribute(k, at[k]); q.setIndex(ix); q.boundingBox = new THREE.Box3(new THREE.Vector3(0, lo - 4, 0), new THREE.Vector3(C * STEP, hi, C * STEP)); q.boundingSphere = q.boundingBox.getBoundingSphere(new THREE.Sphere()); return q; });
      const m = new THREE.Mesh(geo[0], mat); m.position.set(ci * C * STEP - HALF, 0, cj * C * STEP - HALF); m.receiveShadow = true; m.layers.enable(1); m.updateMatrix(); m.matrixAutoUpdate = false; m.userData = { geo, cx: m.position.x + 80, cz: m.position.z + 80 }; this.group.add(m); this.chunks.push(m);
    }
    this.far(M, u); this.group.add(roadMeshes(M));
    // height grid for the grass and the water
    const t = this.height = new THREE.DataTexture(M.H, N, N, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true;
    const q = this.info = new THREE.DataTexture(M.info, N, N); q.magFilter = q.minFilter = THREE.LinearFilter; q.needsUpdate = true;
    this.lod = tier.lod || 1;
  }
  far(M, u) {
    const F = 55, R = 64, S = 2 * R + 1, pos = new Float32Array(S * S * 3), rk = new Uint8Array(S * S), col = new Uint8Array(S * S * 3), idx = [];
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const v = j * S + i, x = (i - R) * F, z = (j - R) * F, r = Math.hypot(x, z), q = Math.max(Math.abs(x), Math.abs(z)); let y;
      const ex = clamp(x, -HALF, HALF), ez = clamp(z, -HALF, HALF), eh = M.ground(ex, ez), d = Math.hypot(x - ex, z - ez);
      const pk = 40 + 720 * smooth(980, 2500, r) * ridge(x * .00085 + 3, z * .00085 + 8, 6) + 150 * ridge(x * .0021, z * .0021, 4) + 120 * smooth(2600, 3900, r);
      // a gap in the eastern range, so the sun can come up through it on Sunday
      const gx = x - PLACES.pass.x, gz = z - PLACES.pass.z, ga = (Math.atan2(gz, gx) - .165) / .17, gap = 1 - .93 * Math.exp(-ga * ga * ga * ga) * (gx > 0 ? smooth(500, 1100, gx) : 0);
      const open = eastGap(x, z) * (1 - smooth(1500, 2700, r));
      y = lerp(eh, lerp(pk * gap, 4 + 30 * ridge(x * .0021, z * .0021, 3), open), smooth(0, 420, d)); if (q < HALF) y = -80; 
      pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z; const f = smooth(230, 120, y); rk[v] = 255 * (1 - f * .9); const c = [.13, .15, .075]; for (let k = 0; k < 3; k++) col[v * 3 + k] = 255 * Math.sqrt(c[k]);
      if (i < R * 2 && j < R * 2) { const inside = Math.max(Math.abs(x + F / 2), Math.abs(z + F / 2)) < HALF; if (!inside) idx.push(v, v + S, v + 1, v + 1, v + S, v + S + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3, true)); g.setAttribute('rock', new THREE.BufferAttribute(rk, 1, true)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.userData.uniforms = { uSnow: { value: 300 }, uGround: u.uGround };
    atmos(m, { vertHead: VHEAD, vert: VERT, fragHead: 'varying float vRock; varying vec3 vN2; uniform float uSnow; uniform sampler2D uGround; vec4 gG;', frag: GROUND_FRAG, norm: BUMP('1.5') }); const o = new THREE.Mesh(g, m); o.layers.enable(1); this.group.add(o);
  }
  update(c) { for (const m of this.chunks) { const d = Math.max(Math.abs(c.x - m.userData.cx), Math.abs(c.z - m.userData.cz)) - 80; m.geometry = m.userData.geo[d < 60 * this.lod ? 0 : d < 260 * this.lod ? 1 : 2]; } }
}

// ---------------------------------------------------------------- roads
function roadMeshes(M) {
  const G = new THREE.Group(), byKind = {};
  for (const R of M.roads) (byKind[R.kind] ??= []).push(R);
  for (const [kind, Rs] of Object.entries(byKind)) {
    const pos = [], nor = [], uv = [], idx = [], fin = [];
    for (const R of Rs) {
      const h = R.half, off = [-h - 1.7, -h - .6, -h, -h * .5, 0, h * .5, h, h + .6, h + 1.7], K = off.length, b = pos.length / 3; let s = 0;
      for (let i = 0; i < R.n; i++) {
        if (i) s += Math.hypot(R.x[i] - R.x[i - 1], R.z[i] - R.z[i - 1]); const px = -R.tz[i], pz = R.tx[i];
        for (const o of off) { const e = M.edge(h, o), d = (M.edge(h, o + .05) - M.edge(h, o - .05)) / .1, l = Math.hypot(d, 1); pos.push(R.x[i] + px * o, R.y[i] + e + (R.closed ? 0 : M.tuck(i)), R.z[i] + pz * o); nor.push(-px * d / l, 1 / l, -pz * d / l); uv.push(o, s); fin.push(R.closed ? 99 : R.len - s); }
        if (i) for (let k = 0; k < K - 1; k++) { const a = b + (i - 1) * K + k, c = a + K; idx.push(a, a + 1, c, a + 1, c + 1, c); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('fin', new THREE.Float32BufferAttribute(fin, 1)); g.setIndex(idx);
    const m = new THREE.MeshStandardMaterial({ roughness: kind === 'asphalt' ? .82 : 1, metalness: 0, transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, envMapIntensity: .6 });
    const half = Rs[0].half.toFixed(2);
    const F = kind === 'asphalt' ? `
      float a = abs(vR.x); vec4 n1 = texture2D(uNoise, vW.xz * .043), n2 = texture2D(uNoise, vW.xz * .41), n3 = texture2D(uNoise, vW.xz * 1.9); float near = 1. - smoothstep(14., 90., length(vW - cameraPosition));
      vec3 c = vec3(.088, .086, .088) * (.80 + .3 * n1.r + .34 * mix(.5, n3.b, near)); float tr = exp(-pow(abs(abs(a - 1.75) - .78) * 2.6, 2.)); c *= 1. - .16 * tr; c = mix(c, vec3(.05), smoothstep(.935, .97, n1.a * .5 + n2.a * .5) * .7 * near);
      float wear = smoothstep(.30, .62, n2.r * .6 + n3.g * .5), px = max(fwidth(vR.x), .004);
      float ln = 1. - smoothstep(.06 - px, .06 + px, abs(a - ${half} + .32)); float dash = step(fract(vR.y / 9.), .38), cl = (1. - smoothstep(.06 - px, .06 + px, abs(vR.x - .11))) * dash + (1. - smoothstep(.06 - px, .06 + px, abs(vR.x + .11)));
      c = mix(c, vec3(.62, .60, .55), ln * wear * .9); c = mix(c, vec3(.66, .42, .06), clamp(cl, 0., 1.) * wear * .9);
      vec3 sh = vec3(.30, .235, .165) * (.6 + .5 * n2.r + .35 * mix(.5, n3.b, near)); float e = smoothstep(${half} - .16, ${half} + .12, a + (n2.g - .5) * .5); c = mix(c, sh, e); diffuseColor.rgb = c;
      diffuseColor.a = 1. - smoothstep(${half} + .7, ${half} + 1.5, a + (n2.r - .5) * 1.1);` : `
      float a = abs(vR.x); vec4 n1 = texture2D(uNoise, vW.xz * .05), n2 = texture2D(uNoise, vW.xz * .43), n3 = texture2D(uNoise, vW.xz * 2.1); float near = 1. - smoothstep(12., 80., length(vW - cameraPosition));
      vec3 c = ${kind === 'gravel' ? 'vec3(.37, .315, .255)' : 'vec3(.300, .240, .170)'} * (.62 + .35 * n1.r + .3 * n2.g + .34 * mix(.5, n3.b, near)); float tr = exp(-pow(abs(a - .80 + (n2.r - .5) * .2) * 2.8, 2.)); c = mix(c, c * vec3(.80, .77, .74) * 1.0, tr);
      ${kind === 'dirt' ? 'float mid = exp(-pow(a * 2.4, 2.)) * smoothstep(.38, .6, n2.r + n1.g * .3); c = mix(c, vec3(.36, .29, .12), mid * .8);' : 'c = mix(c, vec3(.45, .40, .33), smoothstep(.6, .8, n3.g) * .35 * near);'}
      diffuseColor.rgb = c; diffuseColor.a = 1. - smoothstep(${half} - .35, ${half} + .75, a + (n2.r - .5) * 1.5); diffuseColor.a *= smoothstep(1., 9., vFin + (n1.g - .5) * 9. - a * 1.2);`;
    atmos(m, { vertHead: 'attribute float fin; varying float vFin; varying vec2 vR;', vert: 'vR = uv; vFin = fin;', fragHead: 'varying vec2 vR; varying float vFin;', frag: F });
    const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.renderOrder = kind === 'asphalt' ? 2 : 1; o.layers.enable(1); G.add(o);
  }
  return G;
}
