// The license plates. What they say is drawn here, letter by letter, the way a plate is pressed: one stroke width, raised out of
// the metal. Both plates share one picture, so typing changes them together.
import * as THREE from 'three';

export const START = 'R4TS', MOST = 7;
const W = 304.8, H = 152.4, GREEN = '#0c4431', WHITE = '#e9ece8', BAR = 8.4; // millimetres
// Each letter is the middle line of its strokes in a box 24 wide and 60 tall. A third number rounds that corner; 'o' joins the ends
const r = 12, O = [[0, 30], [0, 0, r], [24, 0, r], [24, 60, r], [0, 60, r], 'o'], P = [[0, 60], [0, 0], [24, 0, r], [24, 33, r], [0, 33]];
const DIES = {
  0: [O], 1: [[[0, 10], [11, 0], [11, 60]]], 2: [[[0, 15], [0, 0, r], [24, 0, r], [24, 25, 9], [0, 60], [24, 60]]], 3: [[[0, 13], [0, 0, r], [24, 0, r], [24, 28, 10], [9, 28]], [[9, 28], [24, 28, 10], [24, 60, r], [0, 60, r], [0, 47]]], 4: [[[17, 60], [17, 0], [0, 42], [25, 42]]],
  5: [[[23, 0], [1, 0], [1, 25], [24, 25, r], [24, 60, r], [0, 60, r], [0, 47]]], 6: [[[24, 14], [24, 0, r], [0, 0, r], [0, 60, r], [24, 60, r], [24, 26, r], [0, 26, r], [0, 38]]], 7: [[[0, 0], [24, 0], [8, 60]]], 8: [[[1, 14], [1, 0, 11], [23, 0, 11], [23, 28, 11], [1, 28, 11], 'o'], [[0, 44], [0, 28, r], [24, 28, r], [24, 60, r], [0, 60, r], 'o']], 9: [[[0, 46], [0, 60, r], [24, 60, r], [24, 0, r], [0, 0, r], [0, 34, r], [24, 34, r], [24, 22]]],
  A: [[[0, 60], [12, 0], [24, 60]], [[5, 42], [19, 42]]], B: [[[0, 28], [23, 28, 11], [23, 0, 11], [0, 0], [0, 60], [24, 60, r], [24, 28, r], [0, 28]]], C: [[[24, 15], [24, 0, r], [0, 0, r], [0, 60, r], [24, 60, r], [24, 45]]], D: [[[0, 30], [0, 0], [24, 0, r], [24, 60, r], [0, 60], 'o']], E: [[[23, 0], [0, 0], [0, 60], [23, 60]], [[0, 29], [18, 29]]], F: [[[23, 0], [0, 0], [0, 60]], [[0, 30], [18, 30]]],
  G: [[[24, 15], [24, 0, r], [0, 0, r], [0, 60, r], [24, 60, r], [24, 34], [15, 34]]], H: [[[0, 0], [0, 60]], [[24, 0], [24, 60]], [[0, 29], [24, 29]]], I: [[[0, 0], [0, 60]]], J: [[[24, 0], [24, 60, r], [0, 60, r], [0, 45]]], K: [[[0, 0], [0, 60]], [[24, 0], [2, 34]], [[10, 25], [24, 60]]], L: [[[0, 0], [0, 60], [22, 60]]], M: [[[0, 60], [0, 0], [13, 36], [26, 0], [26, 60]]],
  N: [[[0, 60], [0, 0], [24, 60], [24, 0]]], O: [O], P: [P], Q: [O, [[14, 46], [25, 62]]], R: [P, [[13, 37], [24, 60]]], S: [[[24, 14], [24, 0, r], [0, 0, r], [0, 29, r], [24, 29, r], [24, 60, r], [0, 60, r], [0, 46]]], T: [[[0, 0], [25, 0]], [[12.5, 0], [12.5, 60]]], U: [[[0, 0], [0, 60, r], [24, 60, r], [24, 0]]], V: [[[0, 0], [12, 60], [24, 0]]], W: [[[0, 0], [6.5, 60], [14, 18], [21.5, 60], [28, 0]]],
  X: [[[0, 0], [24, 60]], [[24, 0], [0, 60]]], Y: [[[0, 0], [12, 32], [24, 0]], [[12, 32], [12, 60]]], Z: [[[0, 0], [24, 0], [0, 60], [24, 60]]], '-': [[[0, 30], [.01, 30]]],
};
const wide = k => k === ' ' ? 9 : k === '-' ? 0 : Math.max(...DIES[k].flat().filter(Array.isArray).map(p => p[0])), GAP = 14.6;
// what can be pressed into a plate
export const pressable = s => s.normalize('NFD').toUpperCase().replace(/[^A-Z0-9 -]/g, '').replace(/^ +/, '').slice(0, MOST);

// one letter with the top left of its middle line at x, y. kx and ky stretch the box, the stroke stays as wide as it is
function die(c, k, x, y, kx, ky, bar) {
  c.save(); c.beginPath(); c.rect(x - bar, y - bar / 2, 40 * kx + bar, 60 * ky + bar); c.clip(); c.lineWidth = bar; c.lineCap = 'square'; c.lineJoin = 'miter'; c.miterLimit = 12;
  for (const s of DIES[k]) {
    const ring = s.at(-1) === 'o', p = (ring ? s.slice(0, -1) : s).map(q => [x + q[0] * kx, y + q[1] * ky, q[2]]), n = p.length, len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); if (ring) p.push([...p[0]]);
    // a slanted stroke that ends at the top or the bottom runs on past it, and the box cuts it off flat
    if (!ring) for (const [e, q] of [[p[0], p[1]], [p.at(-1), p.at(-2)]]) { const l = len(e, q); if (e[0] !== q[0] && e[1] !== q[1] && (e[1] === y || e[1] === y + 60 * ky)) { const [ex, ey] = e; e[0] += (ex - q[0]) / l * bar; e[1] += (ey - q[1]) / l * bar; } }
    c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) { const q = p[i], to = p[i + 1]; if (q[2] && to) c.arcTo(q[0], q[1], to[0], to[1], Math.min(q[2] * Math.max(kx, ky), len(p[i - 1], q) / (p[i - 1][2] ? 2 : 1), len(q, to) / (to[2] ? 2 : 1))); else c.lineTo(q[0], q[1]); } if (ring) c.closePath(); c.stroke();
  }
  c.restore();
}
const box = (c, x, y, w, h, k) => { c.beginPath(); c.moveTo(x + w / 2, y); c.arcTo(x + w, y, x + w, y + h, k); c.arcTo(x + w, y + h, x, y + h, k); c.arcTo(x, y + h, x, y, k); c.arcTo(x, y, x + w, y, k); c.closePath(); }, panel = (c, inset, round) => box(c, inset, inset, W - inset * 2, H - inset * 2, round);

// everything that does not change: sky, mountains, the state's name, the slots for the bolts
const RIDGE = [[0, 47], [12, 41], [22, 35], [30, 32], [37, 35], [46, 30], [57, 28], [66, 24], [74, 19], [79, 16.5], [86, 21], [95, 24], [104, 30], [115, 33], [127, 31], [137, 34], [148, 36], [158, 32], [170, 29], [181, 25], [190, 19], [197, 17], [203, 14.5], [210, 20], [219, 22], [228, 28], [238, 33], [246, 31], [253, 25], [259, 22], [266, 27], [276, 34], [288, 39], [W, 48]];
function backdrop(c) {
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, ridge = x => { const i = Math.max(1, RIDGE.findIndex(p => p[0] >= x)), [a, b] = [RIDGE[i - 1], RIDGE[i]]; return [a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]), Math.sign(b[1] - a[1])]; };
  c.fillStyle = WHITE; c.fillRect(0, 0, W, H); c.save(); panel(c, 4.2, 9); c.clip();
  c.fillStyle = GREEN; c.beginPath(); c.moveTo(0, 0); for (const p of RIDGE) c.lineTo(...p); c.lineTo(W, 0); c.fill();
  // the far side of each top is in shade, and rock shows through the snow in gullies that run down and away from it
  RIDGE.forEach(([x, y], i) => { const n = RIDGE[i + 1], q = RIDGE[i - 1]; if (!n || !q || q[1] < y || n[1] < y) return; let far = i + 1; while (RIDGE[far + 1] && RIDGE[far + 1][1] >= RIDGE[far][1]) far++; const deep = (54 - y) * .9, g = c.createLinearGradient(0, y, 0, y + deep); g.addColorStop(0, 'rgba(74, 92, 88, .42)'); g.addColorStop(1, 'rgba(74, 92, 88, 0)'); c.fillStyle = g; c.beginPath(); c.moveTo(x, y); for (let j = i + 1; j <= far; j++) c.lineTo(...RIDGE[j]); c.lineTo(RIDGE[far][0] + 3, y + deep); c.lineTo(x + 4, y + deep); for (let d = .85; d > .1; d -= .15) c.lineTo(x + (rnd() - .35) * 7 * d + 1, y + deep * d); c.fill(); });
  for (let i = 0; i < 380; i++) { const x = 3 + rnd() * (W - 6), [y, side] = ridge(x), high = Math.max(0, 48 - y) / 32, drop = rnd() ** 1.4 * (8 + 22 * high), top = y + 1.6 + drop, len = (5 + 13 * rnd()) * (.45 + .75 * high), lean = side * (.3 + .35 * rnd()), w = .35 + 1.0 * rnd(), a = (.62 - drop / 52) * (.4 + .6 * rnd()); if (a <= .03) continue;
    c.fillStyle = `rgba(66, 84, 80, ${a.toFixed(3)})`; c.beginPath(); c.moveTo(x, top); c.lineTo(x + w + lean * len * .4, top + len * .45); c.lineTo(x + lean * len + side * w, top + len); c.lineTo(x - w * .5 + lean * len * .5, top + len * .5); c.fill(); }
  c.restore(); c.strokeStyle = GREEN; c.lineWidth = 1.5; panel(c, 4.9, 8.6); c.stroke();
  c.strokeStyle = GREEN; let x = 82.4; for (const k of 'COLORADO') { const w = k === 'L' ? 9 : k === 'O' ? 13.4 : 11.6; die(c, k, x, 126.4, w / (k === 'L' ? 22 : 24), 12.6 / 60, 3.2); x += w + (k === 'L' ? 5.1 : 6.5); }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const [w, h, k] of [[7.6, 4.4, '#c3c8c4'], [6.4, 3.3, '#1b1f1d']]) { c.fillStyle = k; box(c, W / 2 + sx * 88.9 - w, H / 2 + sy * 60 - h, w * 2, h * 2, h); c.fill(); }
}

// Where the two sit, in the van's own frame: the part each is bolted to, its middle, half its height, which way it faces, and how far
// the metal bends back: with the square of the distance from its middle, and with height
export const PLATES = [{ on: 'Body', at: [0, .539, 2.3883], tall: .0762, side: 1, bow: .164, lean: .0194 }, { on: 'Tailgate', at: [0, .7157, -2.3433], tall: .06985, side: -1, bow: 0, lean: 0 }];
const HALF = .1524, ROUND = .0095, EDGE = .0016;

export class Plate {
  constructor(size, sharp) {
    const sheet = (w, own) => { const e = document.createElement('canvas'); e.width = w; e.height = w / 2; const c = e.getContext('2d', own); c.scale(w / W, w / 2 / H); return c; };
    this.face = sheet(size); this.back = sheet(size); backdrop(this.back); this.rise = sheet(size / 2, { willReadFrequently: true });
    this.map = new THREE.CanvasTexture(this.face.canvas); this.map.colorSpace = THREE.SRGBColorSpace; const w = size / 2, h = size / 4; this.relief = new THREE.DataTexture(new Uint8Array(w * h * 4), w, h); this.relief.magFilter = THREE.LinearFilter; this.relief.minFilter = THREE.LinearMipmapLinearFilter; this.relief.generateMipmaps = true;
    this.map.anisotropy = this.relief.anisotropy = sharp; this.carets = []; this.write(START);
  }
  write(text) {
    this.text = text; const f = this.face, up = this.rise, all = [...text], span = all.reduce((s, k) => s + wide(k), 0) + GAP * Math.max(0, all.length - 1); f.drawImage(this.back.canvas, 0, 0, W, H); f.strokeStyle = GREEN; up.fillStyle = '#fff'; up.fillRect(0, 0, W, H); up.fillStyle = '#000'; panel(up, 3.4, 9.6); up.fill(); up.strokeStyle = '#fff';
    let x = (W - span) / 2; for (const k of all) { if (k !== ' ') for (const c of [f, up]) die(c, k, x, 53.4, 1, 1, BAR); x += wide(k) + GAP; } this.emboss(); this.map.needsUpdate = true;
    this.end = all.length ? (span + BAR) / 2000 + .006 : 0; for (const c of this.carets) c.position.x = this.end * c.userData.side;
  }
  // cut one out and bolt it on in place of the model's own blank, whose baked shade it takes over
  fix(node, blank, p) {
    const xs = [], cut = [0, .08, .22, .45, .72, 1].map(t => HALF - ROUND + ROUND * t); for (let i = -8; i <= 8; i++) xs.push(i / 8 * cut[0]); for (const t of cut.slice(1)) { xs.push(t); xs.unshift(-t); }
    const pos = [], uv = [], ix = [], n = xs.length, up = x => { const t = Math.max(0, Math.abs(x) - HALF + ROUND); return p.tall - ROUND + Math.sqrt(Math.max(0, ROUND * ROUND - t * t)); }, put = (x, y, back) => { pos.push(p.at[0] + x * p.side, p.at[1] + y, p.at[2] - p.side * (p.bow * x * x + p.lean * y + back)); uv.push(.5 + x / HALF / 2, .5 + y / p.tall / 2); };
    for (const row of [1, 0, -1]) for (const x of xs) put(x, up(x) * row, 0); for (let j = 0; j < 2; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + n; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    const rim = [...xs.map(x => [x, up(x)]), ...[...xs].reverse().map(x => [x, -up(x)])], o = pos.length / 3; for (const back of [0, EDGE]) for (const [x, y] of rim) put(x, y, back); for (let i = 0, m = rim.length; i < m; i++) { const a = o + i, b = o + (i + 1) % m; ix.push(a, b, a + m, b, b + m, a + m); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); node.updateMatrixWorld(true);
    const to = node.matrixWorld.clone().invert(), B = blank.geometry.attributes, v = new THREE.Vector3(), M = to.clone().multiply(blank.matrixWorld), pts = []; for (let i = 0; i < B.position.count; i++) pts.push(v.fromBufferAttribute(B.position, i).applyMatrix4(M).toArray()); g.translate(-node.position.x, -node.position.y, -node.position.z);
    const shade = (g, q) => { const P = g.attributes.position, out = []; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).add(q); let best = 0, d = 9; pts.forEach((t, j) => { const e = (t[0] - v.x) ** 2 + (t[1] - v.y) ** 2 + (t[2] - v.z) ** 2; if (e < d) { d = e; best = j; } }); out.push(B._ao.getX(best), B._ao.getY(best), B._ao.getZ(best), B._ao.getW(best)); } g.setAttribute('_ao', new THREE.Float32BufferAttribute(out, 4)); };
    shade(g, new THREE.Vector3()); const face = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ name: 'plate' })); blank.parent.remove(blank); node.add(face);
    // the caret, in the same green as the letters
    const k = new THREE.PlaneGeometry(.0032, 2 * p.tall * 69 / H); if (p.side < 0) k.rotateY(Math.PI); k.attributes.uv.array.fill(.5); for (let i = 1; i < 8; i += 2) k.attributes.uv.array[i] = .93; const c = new THREE.Mesh(k, new THREE.MeshBasicMaterial({ name: 'plate' })); c.position.set(this.end * p.side, p.at[1] - 2 * p.tall * 7.2 / H, p.at[2] + p.side * .0008).sub(node.position); shade(k, c.position); c.userData.side = p.side; c.visible = false; this.carets.push(c); node.add(c);
  }
  blink(on) { for (const c of this.carets) c.visible = on && this.text.length < MOST; }
  // which way each point of the metal faces, from how high it stands
  emboss() {
    const { width: w, height: h } = this.rise.canvas, px = this.rise.getImageData(0, 0, w, h).data, n = w * h, out = this.relief.image.data, R = Math.max(1, Math.round(w / 420)); let a = this.a ??= new Float32Array(n), b = this.b ??= new Float32Array(n); for (let i = 0; i < n; i++) a[i] = px[i * 4] / 255;
    const run = (from, to, len, step, lines, next) => { const k = 1 / (R * 2 + 1); for (let l = 0; l < lines; l++) { const o = l * next; let s = 0; for (let i = -R; i <= R; i++) s += from[o + Math.max(0, i) * step]; for (let i = 0; i < len; i++) { to[o + i * step] = s * k; s += from[o + Math.min(len - 1, i + R + 1) * step] - from[o + Math.max(0, i - R) * step]; } } };
    for (let i = 0; i < 2; i++) { run(a, b, w, 1, h, w); run(b, a, h, w, w, 1); }
    const k = w / W * 1.15; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, dx = (a[x < w - 1 ? i + 1 : i] - a[x ? i - 1 : i]) * k / 2 * 1.5, dy = (a[y < h - 1 ? i + w : i] - a[y ? i - w : i]) * k / 2 * 1.5, l = 127.5 / Math.hypot(dx, dy, 1), o = ((h - 1 - y) * w + x) * 4; out[o] = 127.5 - dx * l; out[o + 1] = 127.5 + dy * l; out[o + 2] = 127.5 + l; out[o + 3] = 255; }
    this.relief.needsUpdate = true;
  }
}
