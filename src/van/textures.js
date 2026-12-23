// Small procedural surfaces for the van: timber, ply edges, cloth, planks. One texture tile is 8 m of UV, so repeat = 8 / tile size.
import * as THREE from 'three';
import { noise } from '../world/map.js';
const T = 256;
function make(f, tile, srgb = true, size = T) {
  const d = new Uint8Array(size * size * 4); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const c = f(x / size, y / size), i = (y * size + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(8 / tile, 8 / tile); t.needsUpdate = true; return t;
}
// noise that repeats every fx, fy cells
const N = (u, v, fx, fy, s) => { const a = (x, y) => noise(x + s, y + s * 1.7), X = u * fx, Y = v * fy; return (a(X, Y) * (1 - u) + a(X - fx, Y) * u) * (1 - v) + (a(X, Y - fy) * (1 - u) + a(X - fx, Y - fy) * u) * v; };
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => a.map((v, i) => Math.max(0, Math.min(255, v + (b[i] - v) * t)));
export const wood = (base, dark, lines, warp, contrast, tile = .6) => { const A = hex(base), B = hex(dark); return make((u, v) => { let g = v * lines + N(u, v, 2, 4, 3) * warp * 4 + N(u, v, 3, 40, 9) * .3; g -= Math.floor(g); const l = Math.max(0, 1 - Math.abs(g - .5) * 2.2) ** 3, st = N(u, v, 2, 30, 21); return mix(A, B, l * contrast + st * contrast * .55 + N(u, v, 2, 3, 40) * .2); }, tile); };
export const plyEdge = (dir) => { const A = hex('#ecdcb8'), B = hex('#a98352'); return make((u, v) => { const a = (dir === 'v' ? v : u) * 40, k = Math.floor(a), f = a - k; return mix(A, B, (f < .16 ? .8 : 0) + (k % 2) * .28 + N(u, v, 5, 5, 7) * .2); }, .06); };
export const cloth = () => make((u, v) => { const a = u * 48, b = v * 48, o = (Math.floor(a) + Math.floor(b)) & 1, w = o ? Math.abs((a % 1) - .5) : Math.abs((b % 1) - .5), q = 232 - w * 95 + N(u, v, 40, 40, 5) * 60 + N(u, v, 5, 5, 15) * 26; return [q, q, q]; }, .12, true);
export const planks = () => { const A = hex('#c39a66'), B = hex('#82592f'); return make((u, v) => { const r = Math.floor(v * 6), o = (r * .37) % 1, k = Math.floor((u + o) * 2), h = Math.abs(Math.sin(r * 91.7 + k * 37.3)), fv = v * 6 % 1, fu = (u + o) * 2 % 1; if (fv < .025 || fu < .006) return mix(A, B, 1.35); let g = v * 60 + N(u, v, 3, 24, 5 + r) * 3; g -= Math.floor(g); return mix(A, B, h * .42 + (1 - Math.abs(g - .5) * 2) ** 3 * .28 + N(u, v, 4, 60, 8) * .3); }, 1.05); };
export const speck = () => make((u, v) => { const n = 128 + N(u, v, 90, 90, 2) * 190; return [n, n, n]; }, .16, false);
