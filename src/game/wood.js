// Rough crate timber for the markers.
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
