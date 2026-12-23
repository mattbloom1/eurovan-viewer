// The guidebook map: contours, water and roads, printed in brown, blue and black. Everything is worked out dot by dot from the ground itself.
import { HALF } from '../world/map.js'
const { abs, min, max, hypot, floor, round } = Math, STEP = 10, INK = [24, 26, 28], BROWN = [176, 134, 92], BLUE = [58, 122, 160], clamp = x => min(1, max(0, x))
// o: { been: [[x, z]] places slept so far, last one is here; pins: [{ n, at, name }] }
export function topo(cv, M, o) {
  const w = cv.width, h = cv.height, x = cv.getContext('2d'), all = [...o.been.slice(-1), ...o.pins.map(p => p.at)], X = all.map(a => a[0]), Z = all.map(a => a[1]), span = min(1650, max(620, (max(...X) - min(...X)) * 1.6, (max(...Z) - min(...Z)) * 1.6 * w / h)), k = w / span
  // the sheet stops where the survey does, or the contours run off in straight lines
  const mid = (A, half) => { const m = (min(...A) + max(...A)) / 2, r = max(0, HALF - half - 6); return min(r, max(-r, m)) }, cx = mid(X, span / 2), cz = mid(Z, span / 2 * h / w), U = v => w / 2 + (v - cx) * k, V = v => h / 2 + (v - cz) * k
  const C = 5, gw = floor(w / C) + 3, gh = floor(h / C) + 3, H = new Float32Array(gw * gh); for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) H[j * gw + i] = M.ground(cx + ((i - 1) * C - w / 2) / k, cz + ((j - 1) * C - h / 2) / k)
  const im = x.createImageData(w, h), D = im.data; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const fx = i / C + 1, fy = j / C + 1, a = floor(fx), b = floor(fy), u = fx - a, v = fy - b, q = b * gw + a, h0 = H[q], h1 = H[q + 1], h2 = H[q + gw], h3 = H[q + gw + 1], z = (h0 * (1 - u) + h1 * u) * (1 - v) + (h2 * (1 - u) + h3 * u) * v, gx = ((h1 - h0) * (1 - v) + (h3 - h2) * v) / C, gy = ((h2 - h0) * (1 - u) + (h3 - h1) * u) / C, g = max(.004, hypot(gx, gy))
    let r = 255, G = 255, B = 255; const ink = (c, k) => { r += (c[0] - r) * k; G += (c[1] - G) * k; B += (c[2] - B) * k }
    const wet = clamp(.5 - z / g); if (wet) ink([196, 221, 232], wet); if (z > STEP / 2) { const n = round(z / STEP), d = abs(z - n * STEP) / g, big = n % 5 === 0; ink(BROWN, clamp((big ? 1.7 : 1) - d) * (big ? 1 : .7) * clamp(1.6 - g / STEP * 2.6)) } ink(BLUE, clamp(1.9 - abs(z) / g))
    const p = (j * w + i) * 4; D[p] = r; D[p + 1] = G; D[p + 2] = B; D[p + 3] = 255
  } x.putImageData(im, 0, 0)
  x.lineCap = x.lineJoin = 'round'; const css = c => `rgb(${c})`, trace = R => { x.beginPath(); for (let i = 0; i < R.n; i += 2) x[i ? 'lineTo' : 'moveTo'](U(R.x[i]), V(R.z[i])) }
  for (const R of M.roads) { trace(R); const main = R.id === 'loop'; x.strokeStyle = css(INK); x.lineWidth = main ? 7 : 3; if (!main) x.setLineDash([12, 7]); x.stroke(); x.setLineDash([]); if (main) { x.strokeStyle = '#fff'; x.lineWidth = 3.6; x.stroke() } }
  // the page crops the sheet to its own shape, so names stay inside what shows
  const box = cv.getBoundingClientRect?.(), f = box?.width ? max(box.width / w, box.height / h) : 1, vw = box?.width ? box.width / f : w, vh = box?.width ? box.height / f : h, view = [(w - vw) / 2 + 14, (w + vw) / 2 - 14, (h - vh) / 2 + 14, (h + vh) / 2 - 14]
  const pin = (u, v) => [min(view[1] - 26, max(view[0] + 26, u)), min(view[3] - 26, max(view[2] + 26, v))]
  if (o.been.length > 1) { x.strokeStyle = '#c4271f'; x.lineWidth = 3; x.setLineDash([2, 9]); x.beginPath(); o.been.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](U(p[0]), V(p[1]))); x.stroke(); x.setLineDash([]) }
  o.been.forEach((p, i) => { const here = i === o.been.length - 1, s = here ? 17 : 10, u = U(p[0]), v = V(p[1]); x.beginPath(); x.moveTo(u, v - s); x.lineTo(u + s, v + s * .7); x.lineTo(u - s, v + s * .7); x.closePath(); x.lineWidth = 5; x.strokeStyle = '#fff'; x.stroke(); x.fillStyle = '#c4271f'; x.fill() })
  // names sit beside, over or under their numbers, and all of them are tried together so no two land on each other
  const spots = o.pins.map(p => pin(U(p.at[0]), V(p.at[1]))), here = o.been.at(-1), full = [...spots, ...(here ? [[U(here[0]), V(here[1])]] : [])].map(([u, v]) => [u - 24, v - 24, u + 24, v + 24]), over = (a, b) => max(0, min(a[2], b[2]) - max(a[0], b[0])) * max(0, min(a[3], b[3]) - max(a[1], b[1]))
  x.font = '700 28px "National Park", sans-serif'; x.textBaseline = 'middle'
  const ways = o.pins.map((p, i) => {
    const [u, v] = spots[i], t = x.measureText(p.name).width
    return [[u + 31, v + 1], [u - 31 - t, v + 1], [u - t / 2, v - 40], [u - t / 2, v + 42], [u + 22 - t, v - 40], [u + 22 - t, v + 42], [u - 22, v - 40], [u - 22, v + 42]].map(([a, b], n) => {
      const B = [a, b - 17, a + t, b + 17], out = max(0, view[0] - a) + max(0, a + t - view[1]) + max(0, view[2] - B[1]) + max(0, B[3] - view[3])
      return { a, b, B, bad: n + out * 60 + full.reduce((q, f) => q + over(B, f), 0) }
    })
  })
  let best = [], least = Infinity
  const tryAll = (i, got, bad) => { if (bad >= least) return; if (i === ways.length) { least = bad; best = got; return } for (const w of ways[i]) tryAll(i + 1, [...got, w], bad + w.bad + got.reduce((q, g) => q + over(w.B, g.B) * 3, 0)) }
  tryAll(0, [], 0)
  o.pins.forEach((p, i) => {
    const [u, v] = spots[i], at = best[i]
    x.beginPath(); x.arc(u, v, 21, 0, 7); x.lineWidth = 6; x.strokeStyle = '#fff'; x.stroke(); x.fillStyle = css(INK); x.fill()
    x.textAlign = 'center'; x.fillStyle = '#fff'; x.fillText(p.n, u, v + 1); x.textAlign = 'left'; x.lineWidth = 7; x.strokeText(p.name, at.a, at.b); x.fillStyle = css(INK); x.fillText(p.name, at.a, at.b)
  })
}
