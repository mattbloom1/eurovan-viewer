// Where each night happens in the valley: the spot, which way the camera looks, what stands in the way and where the trails come in.
// Everything in camp works in local meters: x is screen right, z is toward the camera, y is the real height.
import { SITES } from './data.js'
import { feet } from './sets.js'
const { cos, sin, hypot, atan2, PI, min, max, floor, round } = Math
const TAU = PI * 2, R = 24
// at: middle of camp. yaw: how far the view is turned from north. fire: a ring that is already there, in local meters. first: where the first trail would rather be
export const SPOTS = {
  camp1: { at: [-61, 209], yaw: 0, fire: [-5, -1] }, camp2: { at: [454.9, -251.1], yaw: 3.0141, fire: [4.4, 3.4], first: .5 },
  store: { at: [380, 463] }, barn: { at: [-576, 58], first: .1 }, springs: { at: [-314, 436], first: .45 }, mill: { at: [96, 476] }, overlook: { at: [716, 250], first: .95 }, cabin: { at: [-560, -260], first: .4 }, pass: { at: [-146, -748] },
}
export function site(id, { M, props, plants }) {
  const S = SPOTS[id], [ox, oz] = S.at, near = []
  for (const [x, z, r] of props.solid) if (hypot(x - ox, z - oz) < R + r) near.push([x, z, r])
  let yaw = S.yaw
  if (yaw === undefined) {   // look toward whatever is worth looking at
    let x = 0, z = 0; for (const q of near) { const w = q[2]; x += (q[0] - ox) * w; z += (q[1] - oz) * w } yaw = near.length ? atan2(-x, -z) : 0
  }
  const c = cos(yaw), s = sin(yaw), things = feet(id), out = (x, z) => [ox + x * c + z * s, oz - x * s + z * c], into = (x, z) => [(x - ox) * c - (z - oz) * s, (x - ox) * s + (z - oz) * c]
  if (plants) { plants.solid?.each(ox, oz, R, t => { near.push([t.x, t.z, max(.3, t.r || .3)]) }); plants.solidRocks?.each(ox, oz, R, t => { near.push([t.x, t.z, t.r]) }) }
  const own = !!S.fire, fire = own ? { x: S.fire[0], z: S.fire[1] } : { x: 4.4, z: 3.4 }
  // keep the middle clear: whatever would stand inside the van, the cooler or the fire is left out of the rules
  const solids = near.map(([x, z, r]) => [...into(x, z), r]).concat(things).filter(([x, z, r]) => hypot(x, z) < R && !(Math.abs(x) < 2.6 + r && Math.abs(z) < 1.2 + r) && hypot(x, z - 3.1) > r + .9 && hypot(x - fire.x, z - fire.z) > r + .75)
  // heights once, then read quickly
  const G = 101, C = .5, H = new Float32Array(G * G), half = (G - 1) * C / 2
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) H[j * G + i] = M.height(...out(i * C - half, j * C - half))
  const h = (x, z) => { const a = min(G - 1.001, max(0, (x + half) / C)), b = min(G - 1.001, max(0, (z + half) / C)), i = floor(a), j = floor(b), u = a - i, v = b - j, k = j * G + i; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + G] * (1 - u) + H[k + G + 1] * u) * v }
  // trails: open ground all the way in, well apart
  const base = h(0, 0), ways = []
  for (let k = 0; k < 48; k++) {
    const t = k / 48, dx = cos(t * TAU), dz = sin(t * TAU); let bad = 0
    for (let r = 6; r <= 18; r += 1) { const x = dx * r, z = dz * r + 1, y = h(x, z); if (Math.abs(y - base) > .35 + r * .12) bad += 2; for (const q of solids) if (hypot(x - q[0], z - q[1]) < q[2] + .5) bad += 1 }
    if (dz > .75) bad += .8   // straight at the camera is the hardest to see
    ways.push([t, bad])
  }
  const want = SITES[id].trails, picks = []; const gap = (a, b) => { const d = Math.abs(a - b) % 1; return min(d, 1 - d) }
  while (picks.length < want) { let best = null, bs = -1e9; for (const [t, bad] of ways) { const d = picks.length ? min(...picks.map(p => gap(p, t))) : .3, v = min(d, 1 / want) * 14 - bad * 1.2 - (picks.length ? 0 : gap(t, S.first ?? .06) * 3); if (v > bs) { bs = v; best = t } } picks.push(best) }
  return { id, ox, oz, yaw, c, s, out, into, h, solids, fire, own, trails: picks, base, name: SITES[id].name }
}
