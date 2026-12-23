// The valley: heights, roads, places. Plain maths, no three.js, so it can run anywhere.
// Metres. +x east, +z south, +y up. The lake surface is y = 0.

export const HALF = 880, STEP = 4, N = 2 * HALF / STEP + 1;

// ---------------------------------------------------------------- noise
const PERM = new Uint8Array(512);
{ let s = 1973; const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; }
const G2 = Float32Array.from({ length: 512 }, (_, i) => (i & 1 ? Math.sin : Math.cos)((i >> 1) / 256 * Math.PI * 2));
export function noise(x, y) {
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, a = X & 255, b = Y & 255;
  const g = (i, j, dx, dy) => { const h = PERM[PERM[(a + i) & 255] + ((b + j) & 255)] * 2; return G2[h] * dx + G2[h + 1] * dy; };
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const n0 = g(0, 0, fx, fy), n1 = g(1, 0, fx - 1, fy), n2 = g(0, 1, fx, fy - 1), n3 = g(1, 1, fx - 1, fy - 1);
  return (n0 + (n1 - n0) * u + (n2 - n0) * v + (n0 - n1 - n2 + n3) * u * v) * 1.5;
}
export function fbm(x, y, o = 4) { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; a *= .5; } return s; }
export function ridge(x, y, o = 4) { let s = 0, a = .5, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(noise(x, y)); n *= n * w; w = Math.min(1, n * 1.6); s += a * n; x = x * 2.05 + 31; y = y * 2.05 + 11; a *= .5; } return s; }
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- roads
export const ROAD_DEFS = [
  { id: 'loop', kind: 'asphalt', half: 3.7, closed: true, pts: [[380, 430], [290, 352], [205, 338], [118, 344], [30, 296], [-66, 312], [-170, 306], [-268, 246], [-352, 246], [-440, 178], [-452, 95], [-418, 2], [-438, -92], [-398, -186], [-312, -226], [-216, -222], [-125, -268], [-28, -268], [55, -222], [118, -168], [205, -150], [325, -92], [392, -84], [468, 0], [494, 92], [556, 160], [560, 252], [500, 330], [466, 420]] },
  { id: 'pass', kind: 'gravel', half: 3.2, pts: [[-125, -268], [-40, -312], [70, -346], [190, -362], [262, -382], [280, -420], [240, -452], [150, -458], [30, -460], [-90, -470], [-168, -486], [-186, -524], [-146, -556], [-50, -562], [70, -566], [190, -574], [262, -590], [284, -628], [244, -660], [150, -668], [40, -676], [-50, -700], [-120, -738]] },
  { id: 'camp1', kind: 'dirt', half: 2.2, pts: [[30, 296], [8, 262], [-22, 238], [-46, 222]] },
  { id: 'camp2', rise: 9, kind: 'dirt', half: 2.2, pts: [[325, -92], [372, -138], [398, -196], [440, -236]] },
  { id: 'barn', rise: 5, kind: 'dirt', half: 2.2, pts: [[-452, 95], [-506, 78], [-556, 60]] },
  { id: 'springs', rise: 4, kind: 'dirt', half: 2.2, pts: [[-170, 306], [-206, 352], [-262, 384], [-300, 418]] },
  { id: 'mill', rise: 5, kind: 'dirt', half: 2.2, pts: [[205, 338], [176, 392], [142, 430], [108, 462]] },
  { id: 'overlook', rise: 17, kind: 'dirt', half: 2.2, pts: [[556, 160], [618, 170], [662, 200], [700, 238]] },
  { id: 'cabin', rise: 13, kind: 'dirt', half: 2.2, pts: [[-438, -92], [-494, -138], [-520, -196], [-548, -246]] },
];
// flat clearings: x, z, radius
export const PLACES = {
  store: { x: 398, z: 462, r: 26, name: 'Switchback Supply' },
  camp1: { x: -56, z: 217, r: 17, name: 'Mirror Lake' },
  camp2: { x: 456, z: -250, r: 20, name: 'Aspen Meadow' },
  barn: { x: -576, z: 54, r: 22, name: 'The old barn' },
  springs: { x: -314, z: 432, r: 20, name: 'Hot springs' },
  mill: { x: 96, z: 474, r: 20, name: 'Windmill field' },
  overlook: { x: 716, z: 250, r: 18, name: 'East Overlook' },
  cabin: { x: -560, z: -264, r: 20, name: 'Ranger cabin' },
  pass: { x: -146, z: -752, r: 24, name: 'Weekender Pass' },
};
export const LAKE = { x: -128, z: 44, rx: 222, rz: 150 };
export const CREEK = [[520, -470], [440, -392], [356, -330], [318, -250], [286, -176], [246, -118], [196, -70], [128, -28], [40, 6]];

function catmull(P, closed, spacing) {
  const n = P.length, out = [], seg = closed ? n : n - 1, at = i => closed ? P[(i + n) % n] : P[clamp(i, 0, n - 1)];
  const raw = [];
  for (let i = 0; i < seg; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    // centripetal, so hairpins stay round
    const d = (a, b) => Math.max(1e-4, Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1])));
    const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
    for (let k = 0; k < 40; k++) {
      const t = lerp(t1, t2, k / 40), q = [0, 1].map(c => {
        const A1 = p0 === p1 ? p1[c] : ((t1 - t) * p0[c] + (t - t0) * p1[c]) / (t1 - t0), A2 = ((t2 - t) * p1[c] + (t - t1) * p2[c]) / (t2 - t1), A3 = p2 === p3 ? p2[c] : ((t3 - t) * p2[c] + (t - t2) * p3[c]) / (t3 - t2);
        const B1 = ((t2 - t) * A1 + (t - t0) * A2) / (t2 - t0), B2 = ((t3 - t) * A2 + (t - t1) * A3) / (t3 - t1);
        return ((t2 - t) * B1 + (t - t1) * B2) / (t2 - t1);
      });
      raw.push(q);
    }
  }
  raw.push(closed ? raw[0] : P[n - 1]);
  let L = 0; const cum = [0]; for (let i = 1; i < raw.length; i++) cum.push(L += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const m = Math.round(L / spacing); let j = 0;
  for (let i = 0; i <= m; i++) { const s = L * i / m; while (j < raw.length - 2 && cum[j + 1] < s) j++; const f = (s - cum[j]) / (cum[j + 1] - cum[j] || 1); out.push([lerp(raw[j][0], raw[j + 1][0], f), lerp(raw[j][1], raw[j + 1][1], f)]); }
  return { pts: out, len: L };
}
const segDist = (x, z, P) => { let b = 1e9, k = 0; for (let i = 0; i < P.length - 1; i++) { const ax = P[i][0], az = P[i][1], dx = P[i + 1][0] - ax, dz = P[i + 1][1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); const d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < b) { b = d; k = i + t; } } return [b, k / (P.length - 1)]; };

// ---------------------------------------------------------------- land before the roads are cut
export function lakeMask(x, z) {
  const a = Math.atan2(z - LAKE.z, x - LAKE.x), w = 1 + .16 * Math.sin(a * 3 + .6) + .09 * Math.sin(a * 5 + 2.1) + .10 * noise(x * .011, z * .011);
  let r = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) / w;
  // the camp sits on a small point that reaches into the water
  r += .34 * Math.exp(-(((x + 56) / 34) ** 2 + ((z - 206) / 40) ** 2));
  return 1 - smooth(.8, 1.12, r);
}
// the valley wall opens to the east, below the overlook: 0 closed, 1 open
export function eastGap(x, z) { if (x < 200) return 0; const a = (Math.atan2(z - 190, x - 200) - .10) / .52; return Math.exp(-a * a * a * a) * smooth(330, 560, x); }
function land(x, z) {
  let h = 9 + 24 * fbm(x * .0040 + 3, z * .0040, 3) + 1.3 * fbm(x * .024, z * .024, 3);
  const r = Math.hypot(x / 800, z / 790);
  const gap = eastGap(x, z), cab = Math.exp(-(((x + 600) / 150) ** 2 + ((z + 290) / 150) ** 2));
  const wall = smooth(.66, 1.12, r + .10 * fbm(x * .004, z * .004 + 40, 3)) * (1 - .97 * gap) * (1 - .55 * cab);
  h += wall * (50 + 190 * ridge(x * .0026 + 5, z * .0026 + 2, 4));
  // the climb to the pass, on the north side
  const up = Math.max(0, -z - 285), side = 1 - smooth(300, 560, Math.abs(x - 40));
  const slope = up * .325 - 40 * smooth(430, 640, up) + 16 * fbm(x * .0075 + 9, z * .0075, 3) * smooth(0, 90, up);
  h = lerp(h, Math.max(h * .25 + 6, 8 + slope + 3 * fbm(x * .03, z * .03, 3)), side * smooth(0, 60, up));
  // knolls
  h += 26 * Math.exp(-(((x - 716) / 95) ** 2 + ((z - 250) / 95) ** 2));
  h -= gap * 52 * smooth(728, 828, x);
  h = h < 7 ? 3 + 4 * Math.exp((h - 7) / 4) : h;
  const lk = lakeMask(x, z); h = lerp(h, 1.4, smooth(0, .25, lk) * .75); h = lerp(h, -9, smooth(.22, .95, lk));
  return h;
}

// ---------------------------------------------------------------- build everything
export function buildMap() {
  const H = new Float32Array(N * N), base = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) base[j * N + i] = land(i * STEP - HALF, j * STEP - HALF);
  const samp = (A, x, z) => { const u = clamp((x + HALF) / STEP, 0, N - 1.001), v = clamp((z + HALF) / STEP, 0, N - 1.001), i = u | 0, j = v | 0, fu = u - i, fv = v - j, k = j * N + i; return lerp(lerp(A[k], A[k + 1], fu), lerp(A[k + N], A[k + N + 1], fu), fv); };

  const roads = [], byId = {};
  for (const d of ROAD_DEFS) {
    const { pts, len } = catmull(d.pts, d.closed, 2), n = pts.length, y = new Float32Array(n);
    for (let i = 0; i < n; i++) y[i] = Math.max(2.2, samp(base, pts[i][0], pts[i][1]));
    const R = { ...d, n, len, x: Float32Array.from(pts, p => p[0]), z: Float32Array.from(pts, p => p[1]), y };
    if (d.id === 'pass') { const a = roads[0], y0 = a.y[near(a, pts[0])]; for (let i = 0; i < n; i++) { const t = i / (n - 1); y[i] = y0 + 149 * (t * .94 + .06 * smooth(0, 1, t)); } }
    else if (d.rise) { const a = roads[0], y0 = a.y[near(a, pts[0])]; for (let i = 0; i < n; i++) y[i] = y0 + d.rise * smooth(-.15, 1, i / (n - 1)); }
    else if (d.id === 'camp1') { const y0 = roads[0].y[near(roads[0], pts[0])]; for (let i = 0; i < n; i++) y[i] = lerp(y0, 2.3, smooth(0, .95, i / (n - 1))); }
    // no steeper than about 8.5 percent on the loop, 10 on the spurs
    const cap = d.closed ? .17 : .2, m = d.closed ? n - 1 : n, turns = d.closed ? 3 : 1;
    for (let k = 1; k < m * turns; k++) { const i = k % m, q = (k - 1) % m; if (d.closed || i) y[i] = clamp(y[i], y[q] - cap, y[q] + cap); }
    for (let k = m * turns - 2; k >= 0; k--) { const i = k % m, q = (k + 1) % m; if (d.closed || q) y[i] = clamp(y[i], y[q] - cap, y[q] + cap); }
    if (d.closed) y[n - 1] = y[0];
    // smooth, then ease spurs onto the road they leave
    for (let it = 0; it < (d.id === 'loop' ? 260 : 120); it++) { const c = y.slice(); for (let i = 0; i < n; i++) { const a = d.closed ? c[(i - 1 + n - 1) % (n - 1)] : c[Math.max(0, i - 1)], b = d.closed ? c[(i + 1) % (n - 1)] : c[Math.min(n - 1, i + 1)]; y[i] = (a + 2 * c[i] + b) / 4; } if (d.closed) y[n - 1] = y[0]; }
    if (d.id !== 'loop') { const a = roads[0], y0 = a.y[near(a, pts[0])]; const dy = y0 - y[0]; for (let i = 0; i < n; i++) y[i] += dy * (1 - smooth(0, 26, i)); }
    // headings
    R.tx = new Float32Array(n); R.tz = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = d.closed ? (i - 1 + n - 1) % (n - 1) : Math.max(0, i - 1), b = d.closed ? (i + 1) % (n - 1) : Math.min(n - 1, i + 1), dx = R.x[b] - R.x[a], dz = R.z[b] - R.z[a], l = Math.hypot(dx, dz) || 1; R.tx[i] = dx / l; R.tz[i] = dz / l; }
    roads.push(R); byId[d.id] = R;
  }
  function near(R, p) { let b = 1e9, k = 0; for (let i = 0; i < R.n; i++) { const q = (R.x[i] - p[0]) ** 2 + (R.z[i] - p[1]) ** 2; if (q < b) { b = q; k = i; } } return k; }

  // which road sample is nearest each grid point, and a soft average of road heights around it
  const dist = new Float32Array(N * N).fill(1e3), idx = new Int32Array(N * N).fill(-1), wS = new Float32Array(N * N), hS = new Float32Array(N * N), RAD = 44, C = Math.ceil(RAD / STEP);
  const all = []; roads.forEach((R, r) => { for (let i = 0; i < R.n; i++) all.push([r, i]); });
  all.forEach(([r, i], a) => {
    const R = roads[r], cx = Math.round((R.x[i] + HALF) / STEP), cz = Math.round((R.z[i] + HALF) / STEP);
    for (let j = Math.max(0, cz - C); j <= Math.min(N - 1, cz + C); j++) for (let k = Math.max(0, cx - C); k <= Math.min(N - 1, cx + C); k++) {
      const q = (k * STEP - HALF - R.x[i]) ** 2 + (j * STEP - HALF - R.z[i]) ** 2; if (q > RAD * RAD) continue;
      const g = j * N + k, w = 1 / (q * q * q + 30); wS[g] += w; hS[g] += w * R.y[i]; const d = Math.sqrt(q); if (d < dist[g]) { dist[g] = d; idx[g] = a; }
    }
  });
  const kind = { asphalt: 0, gravel: 1, dirt: 2 }, pl = Object.values(PLACES);
  for (const p of pl) { p.y = NaN; }
  for (const [id, p] of Object.entries(PLACES)) { const R = byId[id]; p.y = R ? R.y[R.n - 1] : byId.loop.y[near(byId.loop, [p.x, p.z])] + .1; }

  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const g = j * N + i, x = i * STEP - HALF, z = j * STEP - HALF; let h = base[g];
    if (idx[g] >= 0) {
      const [r, k] = all[idx[g]], R = roads[r], d = dist[g], half = R.half, steep = R.id === 'pass' ? 24 : 34;
      const w = 1 - smooth(half + 4.5, steep + half, d), hr = hS[g] / wS[g];
      h = lerp(h, hr - .16, w);
      if (d < half + 5.7) h = Math.min(h, R.y[k] - .16);
    }
    for (const p of pl) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r * 2.8) { const near = idx[g] >= 0 && dist[g] < 7; if (!near) h = lerp(h, p.y - .02, 1 - smooth(p.r * .85, p.r * 2.8, d)); } }
    H[g] = h;
  }
  // the creek, cut last so it passes under the bridge
  const creek = { x: [], z: [], y: [] };
  { const { pts } = catmull(CREEK, false, 3); let y = 1e9; for (const p of pts) { y = Math.min(y, samp(H, p[0], p[1]) - .9); creek.x.push(p[0]); creek.z.push(p[1]); creek.y.push(Math.max(-.05, y)); }
    for (let it = 0; it < 30; it++) for (let i = 1; i < creek.y.length - 1; i++) creek.y[i] = Math.min(creek.y[i], (creek.y[i - 1] + creek.y[i + 1]) / 2 + .02);
    creek.x.forEach((cx, k) => { const ci = Math.round((cx + HALF) / STEP), cj = Math.round((creek.z[k] + HALF) / STEP); for (let j = cj - 6; j <= cj + 6; j++) for (let i = ci - 6; i <= ci + 6; i++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const d = Math.hypot(i * STEP - HALF - cx, j * STEP - HALF - creek.z[k]), g = j * N + i; const t = creek.y[k] - 1.1 + 2.6 * smooth(3.5, 15, d) + (d > 15 ? 99 : 0); if (H[g] > t) H[g] = t; } });
  }
  // open the bank between the first camp and the lake into a low beach
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * STEP - HALF, z = j * STEP - HALF, g = j * N + i; if (x < -190 || x > 60 || z < 120 || z > 262) continue; const t = 1 - smooth(48, 96, Math.abs(x + 72)), q = lerp(2.28, -2.4, smooth(204, 158, z)) + Math.max(0, Math.abs(x + 66) - 22) * .035 * smooth(170, 215, z) + .25 * noise(x * .06, z * .06); if (dist[g] > 5) H[g] = lerp(H[g], Math.min(H[g], q), t * smooth(236, 208, z)); }
  const M = { H, dist, idx, all, roads, byId, places: PLACES, creek };

  // exact height of the drawn triangles
  M.ground = (x, z) => { const u = clamp((x + HALF) / STEP, 0, N - 1.001), v = clamp((z + HALF) / STEP, 0, N - 1.001), i = u | 0, j = v | 0, fu = u - i, fv = v - j, k = j * N + i, a = H[k], b = H[k + 1], c = H[k + N], d = H[k + N + 1]; return fu + fv <= 1 ? a + (b - a) * fu + (c - a) * fv : d + (c - d) * (1 - fu) + (b - d) * (1 - fv); };
  // edge profile of the road ribbon: crown, shoulder, skirt
  M.edge = (half, off) => { const a = Math.abs(off); return a < half ? .05 * (1 - (a / half) ** 2) : a < half + .6 ? -.03 * (a - half) / .6 : -.03 - .55 * (a - half - .6) / 1.1; };
  // spurs start in the middle of the loop, tucked just under it
  M.junctions = roads.slice(1).map(R => ({ x: R.x[0], z: R.z[0], R })); M.tuck = i => -.07 * (1 - smooth(1, 4, i));
  const cand = (R, k0, x, z, o) => {
    let bd = 1e9, k = k0; const n = R.n, w = R.closed ? n - 1 : 0;
    for (let q = k0 - 5; q <= k0 + 5; q++) { const i = w ? (q + w) % w : q; if (i < 0 || i >= n) continue; const e = (R.x[i] - x) ** 2 + (R.z[i] - z) ** 2; if (e < bd) { bd = e; k = i; } }
    const dx = x - R.x[k], dz = z - R.z[k], along = dx * R.tx[k] + dz * R.tz[k], off = -dx * R.tz[k] + dz * R.tx[k];
    if (Math.abs(off) > R.half + 1.7 || Math.abs(along) > 5) return false;
    const k2 = w ? (k + (along > 0 ? 1 : -1) + w) % w : clamp(k + (along > 0 ? 1 : -1), 0, n - 1);
    o.off = off; o.road = R; o.s = k; o.tx = R.tx[k]; o.tz = R.tz[k]; o.y = lerp(R.y[k], R.y[k2], Math.min(1, Math.abs(along) / 2)) + M.edge(R.half, off) + (R.closed ? 0 : M.tuck(k)); return true;
  };
  const o1 = {}, o2 = {};
  // the road under a point: offset from its middle, surface height, heading. null when off it
  M.roadAt = (x, z) => {
    const a = idx[Math.round(clamp((z + HALF) / STEP, 0, N - 1)) * N + Math.round(clamp((x + HALF) / STEP, 0, N - 1))]; if (a < 0) return null;
    const [r, k] = all[a]; let hit = cand(roads[r], k, x, z, o1) ? o1 : null;
    for (const J of M.junctions) if (Math.abs(J.x - x) < 13 && Math.abs(J.z - z) < 13) {
      const other = r === 0 ? J.R : roads[0], k0 = r === 0 ? 3 : near(roads[0], [x, z]);
      if (cand(other, k0, x, z, o2) && (!hit || o2.y > hit.y)) hit = o2;
    }
    return hit;
  };
  M.height = (x, z) => { const g = M.ground(x, z), r = M.roadAt(x, z); return r && r.y > g ? r.y : g; };
  M.normal = (x, z, e = .7) => { const a = M.height(x - e, z), b = M.height(x + e, z), c = M.height(x, z - e), d = M.height(x, z + e), l = Math.hypot(a - b, 2 * e, c - d); return [(a - b) / l, 2 * e / l, (c - d) / l]; };
  M.roadDist = (x, z) => { const i = Math.round(clamp((x + HALF) / STEP, 0, N - 1)), j = Math.round(clamp((z + HALF) / STEP, 0, N - 1)); return dist[j * N + i]; };
  M.near = near;
  return M;
}
