// The van as the game draws it. The one you walk around on the front page is some 300 separate meshes; seen from across a campsite
// that is wasted work, so for the night it steps aside for assets/van-camp.bin, the same van folded into a dozen (tools/campvan.mjs).
// It wears the big van's own materials, so paint, lamps and strip lights still answer to the same switches.
import * as THREE from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
const CLEAR = /Glass|LensClear|canw|glow|screen/, LOW = /^(still|VW_RimAlloy)$/

export class Camper {
  static async load(E) {
    const r = await fetch(E.url + 'van-camp.bin'); if (!r.ok) throw new Error('van-camp ' + r.status); const b = await r.arrayBuffer(); await MeshoptDecoder.ready; return new Camper(E.van, b)
  }
  constructor(van, b) {
    const n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), at = 4 + n
    const geo = p => {
      const v = new Uint8Array(p.n * p.st), i = new Uint32Array(p.t * 3); MeshoptDecoder.decodeVertexBuffer(v, p.n, p.st, new Uint8Array(b, at + p.v[0], p.v[1])); MeshoptDecoder.decodeIndexBuffer(new Uint8Array(i.buffer), i.length, 4, new Uint8Array(b, at + p.i[0], p.i[1]))
      // unpicked into one tidy buffer each: four to a corner, which is how phones like to read them
      const g = new THREE.BufferGeometry(), pick = (T, from, w) => { const o = new T(p.n * w), q = new T(v.buffer), st = p.st / T.BYTES_PER_ELEMENT, f = from / T.BYTES_PER_ELEMENT; for (let k = 0; k < p.n; k++) for (let j = 0; j < w; j++) o[k * w + j] = q[k * st + f + j]; return o }, set = (name, T, from, w, norm) => g.setAttribute(name, new THREE.BufferAttribute(pick(T, from, w), w, norm))
      g.setIndex(new THREE.BufferAttribute(p.n < 65536 ? Uint16Array.from(i) : i, 1)); set('position', Int16Array, 0, 4, true); if (p.st > 8) { set('normal', Int8Array, 8, 4, true); set('_ao', Uint8Array, 12, 4, true); set('_rgb', Uint8Array, 16, 4, true) } if (p.st > 20) set('uv', Float32Array, 20, 2, false); return g
    }
    this.van = van; this.parts = []; this.attic = null
    const add = (g, m, low) => { const o = new THREE.Mesh(g, m); o.scale.setScalar(H.scale); o.frustumCulled = false; o.receiveShadow = true; o.layers.enable(1); this.parts.push([o, low]); return o }
    for (const p of H.parts) add(geo(p), this.coat(p.k), LOW.test(p.k)).renderOrder = CLEAR.test(p.k) ? 1 : 0
    // one plain shape throws the shadow for all of them
    const s = add(geo(H.shade), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); s.castShadow = true; s.receiveShadow = false; s.renderOrder = -1
  }
  coat(k) {
    const M = this.van.mats, old = M['plain|s']; if (k === 'one' || k === 'still') return this.van.material('plain', true)
    if (k === 'both') { delete M['plain|s']; const m = this.van.material('plain', true); m.side = THREE.DoubleSide; M['plain|d'] = m; if (old) M['plain|s'] = old; else delete M['plain|s']; return m }
    return M[k + '|s'] || M[k] || Object.entries(M).find(([q]) => q.split('|')[0] === k)?.[1] || this.van.material(k, true)
  }
  // trade places with the big van: it leaves the scene whole, so nothing in it is drawn, sorted or moved until it is back
  swap(on) {
    if (on === !!this.attic) return; const v = this.van
    if (on) { const away = [...Object.values(v.n), ...Object.values(v.piece)], home = new Set([v.root, v.body]); this.attic = away.filter(o => home.has(o.parent)).map(o => [o, o.parent]); for (const [o, p] of this.attic) p.remove(o); for (const [o, low] of this.parts) (low ? v.root : v.body).add(o) }
    else { for (const [o] of this.parts) o.removeFromParent(); for (const [o, p] of this.attic) p.add(o); this.attic = null; v.root.updateMatrixWorld(true) }
  }
}
