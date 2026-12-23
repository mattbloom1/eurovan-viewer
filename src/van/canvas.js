// The pop top's canvas. The file holds ten poses of one woven sheet and, in that sheet's own coordinates, everything sewn on it:
// seams, hems, window, tapes. Each frame the sheet takes its pose and every stitch rides along.
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const cr = f => [-.5 * f + f * f - .5 * f ** 3, 1 - 2.5 * f * f + 1.5 * f ** 3, .5 * f + 2 * f * f - 1.5 * f ** 3, -.5 * f * f + .5 * f ** 3], dcr = f => [-.5 + 2 * f - 1.5 * f * f, -5 * f + 4.5 * f * f, .5 + 4 * f - 4.5 * f * f, -f + 1.5 * f * f];
export class Canvas {
  constructor(buf) {
    const n = new DataView(buf).getUint32(0, true), H = this.H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), at = 4 + n, bytes = ([o, l]) => new Uint8Array(buf, at + o, l), { NS, NT } = H, np = H.ES.length, st = np * 6;
    const g = new Uint8Array(NS * NT * st); MeshoptDecoder.decodeVertexBuffer(g, NS * NT, st, bytes(H.grid)); const q = new Uint16Array(g.buffer), W = NT + 2; this.W = W; this.poses = [];
    // one extra row above and below, so the curve through the cloth runs on past its edges
    for (let p = 0; p < np; p++) { const a = new Float32Array(NS * W * 3); for (let s = 0; s < NS; s++) { for (let t = 0; t < NT; t++) for (let k = 0; k < 3; k++) a[(s * W + t + 1) * 3 + k] = H.lo[k] + (H.hi[k] - H.lo[k]) * q[(s * NT + t) * np * 3 + p * 3 + k] / 65535; for (let k = 0; k < 3; k++) { const o = s * W * 3 + k; a[o] = 2 * a[o + 3] - a[o + 6]; a[o + (W - 1) * 3] = 2 * a[o + (W - 2) * 3] - a[o + (W - 3) * 3]; } } this.poses.push(a); }
    this.G = new Float32Array(NS * W * 3); this.parts = H.parts.map(p => {
      const v = new Uint8Array(p.nv * 16), d = new DataView(v.buffer), i = new Uint8Array(p.ni * 4); MeshoptDecoder.decodeVertexBuffer(v, p.nv, 16, bytes(p.v)); MeshoptDecoder.decodeIndexBuffer(i, p.ni, 4, bytes(p.i));
      const C = new Float32Array(p.nv * 20), I = new Uint32Array(p.nv * 5), uv = new Float32Array(p.nv * 2), ao = new Uint8Array(p.nv * 4).fill(255), geo = new THREE.BufferGeometry();
      for (let k = 0; k < p.nv; k++) { const o = k * 16, S = d.getUint16(o, true) / 280 - 12, T = d.getUint16(o + 2, true) / 3000, s = Math.floor(S), t = Math.max(0, Math.min(NT - 2, Math.floor(T))), fs = S - s, ft = T - t; C.set([...cr(fs), ...dcr(fs), ...cr(ft), ...dcr(ft), d.getInt16(o + 4, true) / 1e6, d.getInt8(o + 8) / 127, d.getInt8(o + 9) / 127, d.getInt8(o + 10) / 127], k * 20); for (let j = 0; j < 4; j++) I[k * 5 + j] = ((s + j - 1 + NS * 2) % NS) * W * 3; I[k * 5 + 4] = t * 3; uv[k * 2] = d.getInt16(o + 12, true) / 4000; uv[k * 2 + 1] = d.getInt16(o + 14, true) / 4000; ao[k * 4] = 255 * (.62 + .38 * Math.min(1, Math.min(T + .6, (NT - .2 - T) * 1.4) / 4)); }
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.nv * 3), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(p.nv * 3), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('_ao', new THREE.BufferAttribute(ao, 4, true)); geo.setIndex(new THREE.BufferAttribute(p.nv < 65536 ? new Uint16Array(new Uint32Array(i.buffer)) : new Uint32Array(i.buffer), 1)); return { mat: p.mat, geo, C, I, n: p.nv };
    });
    this.e = -1;
  }
  pose(e) {
    if (e === this.e) return; this.e = e; const { ES } = this.H, G = this.G; let i = 0; while (i < ES.length - 2 && e > ES[i + 1]) i++; const f = (e - ES[i]) / (ES[i + 1] - ES[i]), A = this.poses[i], B = this.poses[i + 1]; for (let k = 0; k < G.length; k++) G[k] = A[k] + (B[k] - A[k]) * f;
    for (const p of this.parts) {
      const { C, I, n, geo } = p, P = geo.attributes.position.array, N = geo.attributes.normal.array;
      for (let v = 0; v < n; v++) {
        const c = v * 20, o = v * 5, r = I[o + 4]; let x = 0, y = 0, z = 0, ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0;
        for (let s = 0; s < 4; s++) { const w = C[c + s], dw = C[c + 4 + s], g = I[o + s] + r; let px = 0, py = 0, pz = 0, tx = 0, ty = 0, tz = 0; for (let t = 0; t < 4; t++) { const q = g + t * 3, u = C[c + 8 + t], du = C[c + 12 + t]; px += u * G[q]; py += u * G[q + 1]; pz += u * G[q + 2]; tx += du * G[q]; ty += du * G[q + 1]; tz += du * G[q + 2]; } x += w * px; y += w * py; z += w * pz; ax += dw * px; ay += dw * py; az += dw * pz; bx += w * tx; by += w * ty; bz += w * tz; }
        let l = 1 / (Math.hypot(ax, ay, az) || 1); ax *= l; ay *= l; az *= l; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; l = 1 / (Math.hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l; const vx = ny * az - nz * ay, vy = nz * ax - nx * az, vz = nx * ay - ny * ax, h = C[c + 16], a = C[c + 17], b = C[c + 18], d = C[c + 19], k = v * 3;
        P[k] = x + nx * h; P[k + 1] = y + ny * h; P[k + 2] = z + nz * h; N[k] = ax * a + vx * b + nx * d; N[k + 1] = ay * a + vy * b + ny * d; N[k + 2] = az * a + vz * b + nz * d;
      }
      geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
    }
  }
}
