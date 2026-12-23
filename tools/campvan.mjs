// Makes assets/van-camp.bin, the van as the game draws it: parked with the roof up and the slider open, seen from
// above and from a good way off. The full van is some 300 separate meshes, which was most of a phone's time in every frame.
// Here they are folded into a dozen, nothing the game's camera can't see is kept, and the rest is thinned to within a few millimetres.
// Run it again whenever assets/van.glb, assets/canvas.bin or src/van/looks.js change (tests/budget.mjs says so if it is forgotten):
//   npm install --no-save meshoptimizer sharp && node tools/campvan.mjs
import fs from 'node:fs'
import { register } from 'node:module'
import { createHash } from 'node:crypto'
const home = new URL('../', import.meta.url), at = p => new URL(p, home), read = p => { const b = fs.readFileSync(at(p)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }
export const SOURCES = ['assets/van.glb', 'assets/canvas.bin', 'src/van/looks.js']
export const stamp = () => { const h = createHash('sha256'); for (const f of SOURCES) h.update(fs.readFileSync(at(f))); return h.digest('hex').slice(0, 16) }
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) await make()

async function make() {
  register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: '${at('vendor/three/three.module.js')}', shortCircuit: true }; if (s.startsWith('three/addons/')) return { url: '${at('vendor/three/addons/')}' + s.slice(13), shortCircuit: true }; return n(s, c) }`))
  globalThis.window = globalThis.self = globalThis; globalThis.document = { querySelector: () => null, createElement: () => ({ getContext: () => null }) }
  const THREE = await import('three'), { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js'), { Van } = await import(at('src/van/van.js')), { Canvas } = await import(at('src/van/canvas.js'))
  const { MeshoptSimplifier: Thin, MeshoptEncoder: Enc } = await import('meshoptimizer'), sharp = (await import('sharp')).default; await Promise.all([MeshoptDecoder.ready, Thin.ready, Enc.ready])
  // ---- the van, parked the way the game parks it
  const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder); const g = await L.parseAsync(read('assets/van.glb'), ''); let raw = g.scene; g.scene.traverse(o => { if (o.userData.pivots) raw = o })
  const v = new Van(raw, new Proxy({}, { get: () => new THREE.Texture() }), new Canvas(read('assets/canvas.bin')), { name: 'high' }); v.bedMode('day'); v.set('PopTop', 1); v.set('Slider', 1); v.snap(); v.update(.016)
  // ---- pictures, as colours: the mean of a repeating one, the spot itself for the atlas
  const lin = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, pics = {}
  const pic = async n => { const { data, info } = await sharp(fs.readFileSync(at(`assets/tex/${n}.webp`))).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const m = [0, 0, 0]; for (let i = 0; i < data.length; i += 4) for (let k = 0; k < 3; k++) m[k] += lin(data[i + k] / 255); return { data, w: info.width, h: info.height, mean: m.map(q => q / (data.length / 4)) } }
  for (const l of Object.values(v.look)) if (l.map) pics[l.map] ??= await pic(l.map)
  const spot = (p, u, w) => { const c = [0, 0, 0]; let n = 0; for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) { const x = Math.min(p.w - 1, Math.max(0, Math.floor(u * p.w) + i)), y = Math.min(p.h - 1, Math.max(0, Math.floor(w * p.h) + j)), o = (y * p.w + x) * 4; for (let k = 0; k < 3; k++) c[k] += lin(p.data[o + k] / 255); n++ } return c.map(q => q / n) }
  // ---- fold: which of the few remaining materials each surface goes to
  const AS = { VW_GlassDoor: 'VW_Glass', VW_BulbGlass: 'VW_LensClearExt', VW_FogLens: 'VW_LensClearExt', lens: 'glow', dash: 'screen', needle: 'glow' }, OWN = new Set(['VW_Paint', 'canvas', 'canvasd', 'plaid', 'glow', 'screen', 'VW_Glass', 'VW_GlassTint', 'VW_LensClearExt', 'canw', 'mesh']), UV = new Set(['canvas', 'canvasd', 'plaid', 'screen', 'mesh']), CLEAR = new Set(['VW_Glass', 'VW_GlassTint', 'VW_LensClearExt', 'canw', 'mesh'])
  const heap = {}, all = [], P = new THREE.Vector3(), N = new THREE.Vector3(), NM = new THREE.Matrix3(), M = new THREE.Matrix4(), inv = v.root.matrixWorld.clone().invert(), C = new THREE.Color(); let before = 0
  for (const [part, o] of Object.entries(v.n)) o.traverse(m => {
    if (!m.isMesh || m.userData.line) return; for (let q = m; q; q = q.parent) if (!q.visible) return
    const name = m.userData.mat; if (name === 'clear') return; const to = AS[name] || name, own = OWN.has(to), still = /^(Wheel|Upright)/.test(part), look = v.look[name] || {}, key = (name === 'VW_RimAlloy' ? name : still ? 'still' : own ? to : m.material.side === THREE.DoubleSide ? 'both' : 'one'), H = heap[key] ??= { pos: [], nor: [], ao: [], rgb: [], uv: [], idx: [] }
    const G = m.geometry, a = G.attributes, base = H.pos.length / 3, n = a.position.count; M.multiplyMatrices(inv, m.matrixWorld); NM.getNormalMatrix(M); C.set(look.c || '#ffffff'); const flip = M.determinant() < 0
    for (let i = 0; i < n; i++) {
      P.fromBufferAttribute(a.position, i).applyMatrix4(M); N.fromBufferAttribute(a.normal, i).applyMatrix3(NM).normalize(); H.pos.push(P.x, P.y, P.z); H.nor.push(N.x, N.y, N.z)
      const A = a._ao ? [a._ao.getX(i), a._ao.getY(i), a._ao.getZ(i)] : [1, 1, 0]; let c
      if (name === 'plain') c = [a._rgb.getX(i), a._rgb.getY(i), a._rgb.getZ(i)]; else { c = [C.r, C.g, C.b]; if (look.map && !own) { const q = look.atlas ? spot(pics[look.map], a.uv.getX(i), a.uv.getY(i)) : pics[look.map].mean; c = c.map((x, k) => x * q[k]) } c = c.map(Math.sqrt); A[1] = look.r ?? A[1]; A[2] = look.m || 0 }
      H.ao.push(...A); H.rgb.push(...c); H.uv.push(a.uv ? a.uv.getX(i) : 0, a.uv ? a.uv.getY(i) : 0)
    }
    const I = G.index, t = (I ? I.count : n) / 3; before += t; for (let i = 0; i < t; i++) { const q = [0, 1, 2].map(k => base + (I ? I.getX(i * 3 + k) : i * 3 + k)); H.idx.push(q[0], q[flip ? 2 : 1], q[flip ? 1 : 2]) }
  })
  // ---- what can be seen from where the game's camera stands: all round, from the low look on arrival to nearly overhead
  const keys = Object.keys(heap), first = {}; let tris = 0; for (const k of keys) { first[k] = tris; tris += heap[k].idx.length / 3 } const seen = new Uint8Array(tris), R = 1500, S = R / 7, zb = new Float32Array(R * R), ib = new Int32Array(R * R)
  for (const up of [9, 25, 40, 55, 78]) for (let az = 0; az < 360; az += 20) {
    const a = (az + up) * Math.PI / 180, e = up * Math.PI / 180, r = [Math.cos(a), 0, -Math.sin(a)], f = [-Math.sin(a) * Math.cos(e), -Math.sin(e), -Math.cos(a) * Math.cos(e)], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]; zb.fill(1e9); ib.fill(-1)
    const cast = (k, write) => { const { pos: p, idx: x } = heap[k], q = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { const X = p[i], Y = p[i + 1] - 1.2, Z = p[i + 2]; q[i] = (X * r[0] + Z * r[2]) * S + R / 2; q[i + 1] = (X * u[0] + Y * u[1] + Z * u[2]) * S + R / 2; q[i + 2] = X * f[0] + Y * f[1] + Z * f[2] }
      for (let t = 0; t < x.length; t += 3) { const A = x[t] * 3, B = x[t + 1] * 3, D = x[t + 2] * 3, x0 = q[A], y0 = q[A + 1], x1 = q[B], y1 = q[B + 1], x2 = q[D], y2 = q[D + 1], ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(ar) < 1e-9) continue
        const X0 = Math.max(0, Math.floor(Math.min(x0, x1, x2))), X1 = Math.min(R - 1, Math.ceil(Math.max(x0, x1, x2))), Y0 = Math.max(0, Math.floor(Math.min(y0, y1, y2))), Y1 = Math.min(R - 1, Math.ceil(Math.max(y0, y1, y2)))
        for (let y = Y0; y <= Y1; y++) for (let X = X0; X <= X1; X++) { const w1 = ((X - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) / ar, w2 = ((x1 - x0) * (y - y0) - (X - x0) * (y1 - y0)) / ar; if (w1 < -.001 || w2 < -.001 || w1 + w2 > 1.001) continue; const z = q[A + 2] + w1 * (q[B + 2] - q[A + 2]) + w2 * (q[D + 2] - q[A + 2]), i = y * R + X; if (z < zb[i]) { if (write) { zb[i] = z; ib[i] = first[k] + t / 3 } else seen[first[k] + t / 3] = 1 } } } }
    for (const k of keys) if (!CLEAR.has(k)) cast(k, true); for (let i = 0; i < ib.length; i++) if (ib[i] >= 0) seen[ib[i]] = 1; for (const k of keys) if (CLEAR.has(k)) cast(k, false)
  }
  // a triangle too thin to be hit stays if it touches one that was, so no pinholes open up
  for (const k of keys) { const H = heap[k], x = H.idx, id = new Map(), w = new Int32Array(H.pos.length / 3); for (let i = 0; i < w.length; i++) { const q = [0, 1, 2].map(j => Math.round(H.pos[i * 3 + j] * 5000)).join(); if (!id.has(q)) id.set(q, id.size); w[i] = id.get(q) }
    for (let ring = 0; ring < 2; ring++) { const hot = new Uint8Array(id.size); for (let t = 0; t < x.length / 3; t++) if (seen[first[k] + t]) for (let j = 0; j < 3; j++) hot[w[x[t * 3 + j]]] = 1; for (let t = 0; t < x.length / 3; t++) if (hot[w[x[t * 3]]] || hot[w[x[t * 3 + 1]]] || hot[w[x[t * 3 + 2]]]) seen[first[k] + t] = 1 }
    H.all = Uint32Array.from(x); H.idx = Uint32Array.from(x.filter((_, i) => seen[first[k] + Math.floor(i / 3)])) }
  // ---- thin and pack
  const head = { from: stamp(), scale: 3.2, parts: [] }, body = []; let size = 0, after = 0; const add = b => { const o = [size, b.length]; body.push(b); size += b.length; const pad = -size & 3; if (pad) { body.push(new Uint8Array(pad)); size += pad } return o }
  const weld = (H, idx, uv) => { const seenV = new Map(), out = { pos: [], nor: [], ao: [], rgb: [], uv: [] }, re = new Uint32Array(idx.length); idx.forEach((i, n) => { const q = [...H.pos.slice(i * 3, i * 3 + 3).map(z => Math.round(z * 1e4)), ...H.nor.slice(i * 3, i * 3 + 3).map(z => Math.round(z * 50)), ...H.rgb.slice(i * 3, i * 3 + 3).map(z => Math.round(z * 100)), ...H.ao.slice(i * 3, i * 3 + 3).map(z => Math.round(z * 40)), ...(uv ? H.uv.slice(i * 2, i * 2 + 2).map(z => Math.round(z * 3e4)) : [])].join(); let j = seenV.get(q); if (j === undefined) { j = seenV.size; seenV.set(q, j); for (const a in out) { const w = a === 'uv' ? 2 : 3; for (let k = 0; k < w; k++) out[a].push(H[a][i * w + k]) } } re[n] = j }); return [out, re] }
  const say = [], solid = []
  for (const k of keys) {
    const uv = UV.has(k), [V, idx] = weld(heap[k], heap[k].idx, uv), n = V.pos.length / 3, att = new Float32Array(n * 11), w = [.35, .35, .35, .5, .5, .5, .25, .1, .1, uv ? 3 : 0, uv ? 3 : 0]
    for (let i = 0; i < n; i++) att.set([V.nor[i * 3], V.nor[i * 3 + 1], V.nor[i * 3 + 2], V.rgb[i * 3], V.rgb[i * 3 + 1], V.rgb[i * 3 + 2], V.ao[i * 3], V.ao[i * 3 + 1], V.ao[i * 3 + 2], V.uv[i * 2], V.uv[i * 2 + 1]], i * 11)
    const [thin] = Thin.simplifyWithAttributes(idx, Float32Array.from(V.pos), 3, att, 11, w, null, 0, uv || k === 'VW_Paint' ? .004 : .007, ['ErrorAbsolute', 'Prune', 'Permissive']), [re, count] = Enc.reorderMesh(thin.slice(), true, true)
    const vb = new ArrayBuffer(count * (uv ? 28 : 20)), st = uv ? 28 : 20, dv = new DataView(vb), i8 = (o, x) => dv.setInt8(o, Math.round(Math.max(-1, Math.min(1, x)) * 127)), u8 = (o, x) => dv.setUint8(o, Math.round(Math.max(0, Math.min(1, x)) * 255)), ix = thin.map(i => re[i]); if (!ix.length) continue; if (!CLEAR.has(k)) solid.push([V.pos, thin])
    for (let i = 0; i < n; i++) { const j = re[i]; if (j === 0xffffffff) continue; const o = j * st; for (let q = 0; q < 3; q++) { dv.setInt16(o + q * 2, Math.round(V.pos[i * 3 + q] / head.scale * 32767), true); i8(o + 8 + q, V.nor[i * 3 + q]); u8(o + 12 + q, V.ao[i * 3 + q]); u8(o + 16 + q, V.rgb[i * 3 + q]) } if (uv) { dv.setFloat32(o + 20, V.uv[i * 2], true); dv.setFloat32(o + 24, V.uv[i * 2 + 1], true) } }
    head.parts.push({ k, n: count, t: ix.length / 3, st, v: add(Enc.encodeVertexBuffer(new Uint8Array(vb), count, st)), i: add(Enc.encodeIndexBuffer(new Uint8Array(ix.buffer, ix.byteOffset, ix.byteLength), ix.length, 4)) }); after += ix.length / 3; say.push(`${k} ${Math.round(heap[k].all.length / 3)} ${idx.length / 3} ${ix.length / 3}`)
  }
  // ---- the shape that throws the shadow: the thinned solids as one bare mesh, thinned again. It has to stay under the skin, or it shades it
  { const pos = [], idx = []; for (const [P3, I3] of solid) { const b = pos.length / 3; for (const q of P3) pos.push(q); for (const i of I3) idx.push(i + b) } const F = Float32Array.from(pos), rm = Thin.generatePositionRemap(F, 3), [ix0] = Thin.simplify(Uint32Array.from(idx, i => rm[i]), F, 3, 0, .014, ['ErrorAbsolute', 'Prune', 'Permissive']), [re, count] = Enc.reorderMesh(ix0.slice(), true, true), vb = new Int16Array(count * 4), ix = ix0.map(i => re[i]); for (let i = 0; i < re.length; i++) if (re[i] !== 0xffffffff) for (let q = 0; q < 3; q++) vb[re[i] * 4 + q] = Math.round(F[i * 3 + q] / head.scale * 32767)
    head.shade = { n: count, t: ix.length / 3, st: 8, v: add(Enc.encodeVertexBuffer(new Uint8Array(vb.buffer), count, 8)), i: add(Enc.encodeIndexBuffer(new Uint8Array(ix.buffer, ix.byteOffset, ix.byteLength), ix.length, 4)) } }
  let h = Buffer.from(JSON.stringify(head)); while ((4 + h.length) % 4) h = Buffer.concat([h, Buffer.from(' ')]); const n = Buffer.alloc(4); n.writeUInt32LE(h.length); const out = Buffer.concat([n, h, ...body]); fs.writeFileSync(at('assets/van-camp.bin'), out)
  console.log(say.join('\n')); console.log(`${before} triangles in, ${after} out, shadow ${head.shade.t}, ${head.parts.length} parts, ${(out.length / 1024).toFixed(0)} KB`)
}
