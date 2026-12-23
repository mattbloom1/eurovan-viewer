// Turns a handful of soft blobs into one smooth skin, with colors, bones and glow per point. Pure numbers.
const { hypot, min, max, floor, sqrt, abs, exp } = Math
const hex = h => { const n = parseInt(h.slice(1), 16), f = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }; return [f(n >> 16), f(n >> 8 & 255), f(n & 255)] }

export class Clay {
  constructor(k = .05) { this.k = k; this.b = []; this.pivots = {}; this.spots = []; this.coat = null; this.extra = { p: [], n: [], c: [], r: [], i: [] } }
  // ellipsoid; o: { bone, k (softness of the join), glow, two (mirror) , rx (tilt) }
  egg(x, y, z, rx, ry, rz, col, o = {}) { const f = s => this.b.push({ t: 0, x: x * s, y, z, rx, ry, rz, c: hex(col), k: o.k ?? this.k, bone: s < 0 && o.bone2 !== undefined ? o.bone2 : o.bone || 0, f: o.fur ?? 1, a: o.tilt || 0, ca: Math.cos(o.tilt || 0), sa: Math.sin(o.tilt || 0), R: max(rx, ry, rz) }); f(1); if (o.two) f(-1); return this }
  // tapered capsule
  rod(ax, ay, az, bx, by, bz, ra, rb, col, o = {}) { const f = s => this.b.push({ t: 1, ax: ax * s, ay, az, dx: (bx - ax) * s, dy: by - ay, dz: bz - az, l2: (bx - ax) ** 2 + (by - ay) ** 2 + (bz - az) ** 2, ra, rb, f: o.fur ?? 1, c: hex(col), k: o.k ?? this.k, bone: s < 0 && o.bone2 !== undefined ? o.bone2 : o.bone || 0 }); f(1); if (o.two) f(-1); return this }
  // len, w: size of a tuft, n: how many on a square meter, lift: how far it stands off, back and down: which way it lies
  fur(len, w, n, o = {}) { this.coat = { len, w, n, lift: .5, back: 1, down: .45, ...o }; return this }
  bone(i, x, y, z) { this.pivots[i] = [x, y, z]; return this }
  one(b, x, y, z) {
    if (b.t) { x -= b.ax; y -= b.ay; z -= b.az; const h = min(1, max(0, (x * b.dx + y * b.dy + z * b.dz) / b.l2)); return hypot(x - b.dx * h, y - b.dy * h, z - b.dz * h) - b.ra - (b.rb - b.ra) * h }
    x -= b.x; y -= b.y; z -= b.z; if (b.a) { const u = y * b.ca - z * b.sa; z = y * b.sa + z * b.ca; y = u }
    const X = x / b.rx, Y = y / b.ry, Z = z / b.rz, k0 = sqrt(X * X + Y * Y + Z * Z), k1 = sqrt((X / b.rx) ** 2 + (Y / b.ry) ** 2 + (Z / b.rz) ** 2); return k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -min(b.rx, b.ry, b.rz)
  }
  dist(x, y, z) { let d = 1e9; for (const b of this.b) { const e = this.one(b, x, y, z), k = b.k; if (k > 0) { const h = max(k - abs(d - e), 0) / k; d = min(d, e) - h * h * k * .25 } else d = min(d, e) } return d }
  // little hard parts that keep a crisp edge: eyes, noses, quills
  ball(x, y, z, r, col, o = {}) { this.spots.push([x, y, z, r * 1.25]); if (o.two) this.spots.push([-x, y, z, r * 1.25]); const S = o.seg || 7, f = s => { const P = this.extra, b = P.p.length / 3, c = hex(col); for (let j = 0; j <= S; j++) for (let i = 0; i <= S * 2; i++) { const a = j / S * Math.PI, t = i / S * Math.PI, nx = Math.sin(a) * Math.cos(t), ny = Math.cos(a), nz = Math.sin(a) * Math.sin(t); P.p.push(x * s + nx * r * (o.sx || 1), y + ny * r * (o.sy || 1), z + nz * r * (o.sz || 1)); P.n.push(nx, ny, nz); P.c.push(...c, o.glow || 0); P.r.push(o.bone || 0, 1) } const w = S * 2 + 1; for (let j = 0; j < S; j++) for (let i = 0; i < S * 2; i++) { const q = b + j * w + i; P.i.push(q, q + 1, q + w, q + 1, q + w + 1, q + w) } }; f(1); if (o.two) f(-1); return this }
  cone(x, y, z, dx, dy, dz, r, col, tip, bone = 0) { const P = this.extra, b = P.p.length / 3, c = hex(col), t = hex(tip || col), l = hypot(dx, dy, dz), n = [dx / l, dy / l, dz / l], u = abs(n[1]) < .9 ? [n[2], 0, -n[0]] : [1, 0, 0], ul = hypot(...u); u.forEach((_, i) => u[i] /= ul); const v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283, q = [0, 1, 2].map(k => u[k] * Math.cos(a) + v[k] * Math.sin(a)); P.p.push(x + q[0] * r, y + q[1] * r, z + q[2] * r); P.n.push(...q); P.c.push(...c, 0); P.r.push(bone, 1) } P.p.push(x + dx, y + dy, z + dz); P.n.push(...n); P.c.push(...t, 0); P.r.push(bone, 1); for (let i = 0; i < 4; i++) P.i.push(b + i, b + 4, b + (i + 1) % 4); return this }

  // a run of tapered tube through points [x, y, z, r], for antlers and straps that are thinner than the clay
  tube(pts, col, o = {}) { const S = 6, one = s => { const P = this.extra, b0 = P.p.length / 3, c = hex(col); pts.forEach(([x, y, z, r], j) => { const a = pts[max(0, j - 1)], b = pts[min(pts.length - 1, j + 1)]; let d = [(b[0] - a[0]) * s, b[1] - a[1], b[2] - a[2]]; const l = hypot(...d) || 1; d = d.map(v => v / l); let u = abs(d[1]) < .8 ? [d[2], 0, -d[0]] : [0, -d[2], d[1]]; const ul = hypot(...u); u = u.map(v => v / ul); const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]
      for (let i = 0; i < S; i++) { const t = i / S * 6.2832, q = [0, 1, 2].map(k => u[k] * Math.cos(t) + v[k] * Math.sin(t)); P.p.push(x * s + q[0] * r, y + q[1] * r * (o.flat || 1), z + q[2] * r); P.n.push(...q); P.c.push(...c, 0); P.r.push(o.bone || 0, 1) } })
      for (let j = 0; j < pts.length - 1; j++) for (let i = 0; i < S; i++) { const a = b0 + j * S + i, b = b0 + j * S + (i + 1) % S; P.i.push(a, b, a + S, b, b + S, a + S) } }; one(1); if (o.two) one(-1); return this }

  // fur and feathers: loose blades that lie along the skin, take its color and break up its edge, the way the grass does the ground
  tufts(P, NN, C, R, I, FU) {
    const { len, w, n, lift, back, down } = this.coat, T = I.length; let s = 7, due = 0; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647
    for (let t = 0; t < T; t += 3) {
      const a = I[t], b = I[t + 1], c = I[t + 2], A = a * 3, B = b * 3, D = c * 3, ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[D] - P[A], vy = P[D + 1] - P[A + 1], vz = P[D + 2] - P[A + 2]
      due += hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2 * n
      while (due > rnd()) {
        due--; let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v } const q = 1 - u - v, f = FU[a] * q + FU[b] * u + FU[c] * v; if (f < .3) continue
        const x = P[A] + ux * u + vx * v, y = P[A + 1] + uy * u + vy * v, z = P[A + 2] + uz * u + vz * v; let nx = NN[A] * q + NN[B] * u + NN[D] * v, ny = NN[A + 1] * q + NN[B + 1] * u + NN[D + 1] * v, nz = NN[A + 2] * q + NN[B + 2] * u + NN[D + 2] * v; const nl = hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl
        const L = len * f * (.65 + rnd() * .7), W = w * (.75 + rnd() * .5) * .5; if (this.spots.some(o => hypot(o[0] - x, o[1] - y, o[2] - z) < o[3] + L * .5)) continue
        const up = R[a * 2] === 6 ? 1.5 : 0; let dx = (rnd() - .5) * .7, dy = up - down + (rnd() - .5) * .35, dz = -back + (rnd() - .5) * .5; const dn = dx * nx + dy * ny + dz * nz; dx -= nx * dn; dy -= ny * dn; dz -= nz * dn; const dl = hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl
        const sx = ny * dz - nz * dy, sy = nz * dx - nx * dz, sz = nx * dy - ny * dx, o = P.length / 3, m = q > u && q > v ? a : u > v ? b : c, sh = .86 + rnd() * .3, M = m * 4, h = .006
        P.push(x + sx * W - nx * h, y + sy * W - ny * h, z + sz * W - nz * h, x - sx * W - nx * h, y - sy * W - ny * h, z - sz * W - nz * h, x + dx * L + nx * L * lift, y + dy * L + ny * L * lift, z + dz * L + nz * L * lift)
        NN.push(nx, ny, nz, nx, ny, nz, nx * .8 + dx * .6, ny * .8 + dy * .6, nz * .8 + dz * .6); for (const e of [.74, .74, 1.22]) C.push(min(1, C[M] * e * sh), min(1, C[M + 1] * e * sh), min(1, C[M + 2] * e * sh), C[M + 3]); for (let i = 0; i < 3; i++) R.push(R[m * 2], R[m * 2 + 1]); I.push(o, o + 1, o + 2, o, o + 2, o + 1)
      }
    }
  }
  // cloth: rows of points, seen from both sides
  sheet(rows, col, o = {}) { const P = this.extra, m = rows[0].length, c = hex(col), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; for (const side of [1, -1]) { const b = P.p.length / 3; rows.forEach((r, j) => r.forEach((q, i) => { const u = sub(r[min(m - 1, i + 1)], r[max(0, i - 1)]), v = sub(rows[min(rows.length - 1, j + 1)][i], rows[max(0, j - 1)][i]); let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = hypot(...n) || 1; n = n.map(e => e / l * side); P.p.push(q[0] + n[0] * .004, q[1] + n[1] * .004, q[2] + n[2] * .004); P.n.push(...n); P.c.push(...c, 0); P.r.push(o.bone || 0, 1) }))
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < m - 1; i++) { const a = b + j * m + i, d = a + m; side > 0 ? P.i.push(a, a + 1, d, a + 1, d + 1, d) : P.i.push(a, d, a + 1, a + 1, d, d + 1) } } return this }
  mesh(cell = .035) {
    // box around everything
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], grow = (x, y, z, r) => { [x, y, z].forEach((v, i) => { lo[i] = min(lo[i], v - r); hi[i] = max(hi[i], v + r) }) }
    for (const b of this.b) if (b.t) { grow(b.ax, b.ay, b.az, b.ra); grow(b.ax + b.dx, b.ay + b.dy, b.az + b.dz, b.rb) } else grow(b.x, b.y, b.z, b.R)
    const N = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 4), O = lo.map(v => v - cell * 1.5), [nx, ny, nz] = N, F = new Float32Array(nx * ny * nz), at = (i, j, k) => (k * ny + j) * nx + i
    // coarse blocks first, so empty space costs little
    const B = 4; for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
      const c = this.dist(O[0] + (i + B / 2) * cell, O[1] + (j + B / 2) * cell, O[2] + (k + B / 2) * cell), far = abs(c) > cell * B * 1.25
      for (let c2 = k; c2 < min(nz, k + B); c2++) for (let b2 = j; b2 < min(ny, j + B); b2++) for (let a2 = i; a2 < min(nx, i + B); a2++) F[at(a2, b2, c2)] = far ? c : this.dist(O[0] + a2 * cell, O[1] + b2 * cell, O[2] + c2 * cell)
    }
    const id = new Int32Array(nx * ny * nz).fill(-1), P = [], NN = [], C = [], R = [], I = [], FU = []
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let m = 0, sx = 0, sy = 0, sz = 0, n = 0; const v = []; for (let q = 0; q < 8; q++) { const f = F[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; v.push(f); if (f < 0) m |= 1 << q }
      if (!m || m === 255) continue
      for (const [a, b] of EDGES) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++ }
      let x = O[0] + (i + sx / n) * cell, y = O[1] + (j + sy / n) * cell, z = O[2] + (k + sz / n) * cell; const e = cell * .3; let gx, gy, gz, l
      for (let s = 0; s < 2; s++) { const d = this.dist(x, y, z); gx = this.dist(x + e, y, z) - this.dist(x - e, y, z); gy = this.dist(x, y + e, z) - this.dist(x, y - e, z); gz = this.dist(x, y, z + e) - this.dist(x, y, z - e); l = hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; const mv = max(-cell * .5, min(cell * .5, d)); x -= gx * mv; y -= gy * mv; z -= gz * mv }
      id[at(i, j, k)] = P.length / 3; P.push(x, y, z); NN.push(gx, gy, gz)
      // color and bone follow the nearest blobs
      let w = 0, c0 = 0, c1 = 0, c2 = 0, fu = 0; const bw = {}, D = this.b.map(b => this.one(b, x, y, z)); this.b.forEach((b, q) => { const a = exp(-max(0, D[q] + .004) * 95), h = exp(-max(0, D[q]) * 24); w += a; c0 += b.c[0] * a; c1 += b.c[1] * a; c2 += b.c[2] * a; fu += b.f * a; bw[b.bone] = (bw[b.bone] || 0) + h })
      c0 /= w; c1 /= w; c2 /= w; fu /= w; this.b.forEach((b, q) => { let t = min(1, max(0, (.011 - D[q]) / .009)); if (!t) return; t *= t * (3 - 2 * t); c0 += (b.c[0] - c0) * t; c1 += (b.c[1] - c1) * t; c2 += (b.c[2] - c2) * t; fu += (b.f - fu) * t })   // later blobs are painted over earlier ones
      C.push(c0, c1, c2, 0); FU.push(fu); let bb = 0, bv = 0, tot = 0; for (const q in bw) { tot += bw[q]; if (+q && bw[q] > bv) { bv = bw[q]; bb = +q } } R.push(bb, bb ? min(1, bv / tot * 1.25) : 0)
    }
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const f = F[at(i, j, k)] < 0, quad = (a, b, c, d, s) => { a = id[a]; b = id[b]; c = id[c]; d = id[d]; if (a < 0 || b < 0 || c < 0 || d < 0) return; s ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c) }
      if (f !== F[at(i + 1, j, k)] < 0) quad(at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k), f)
      if (f !== F[at(i, j + 1, k)] < 0) quad(at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1), f)
      if (f !== F[at(i, j, k + 1)] < 0) quad(at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k), f)
    }
    if (this.coat) this.tufts(P, NN, C, R, I, FU)
    const X = this.extra, b = P.length / 3; P.push(...X.p); NN.push(...X.n); C.push(...X.c); R.push(...X.r); for (const i of X.i) I.push(i + b)
    return { p: new Float32Array(P), n: new Float32Array(NN), c: new Float32Array(C), r: new Float32Array(R), i: P.length / 3 > 65535 ? new Uint32Array(I) : new Uint16Array(I), pivots: this.pivots }
  }
}
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
