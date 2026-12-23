// The guidebook map: contours, water and roads, printed in brown, blue and black. Everything is worked out dot by dot from the ground itself.
const { abs, min, max, hypot, floor, round } = Math, STEP = 10, INK = [24, 26, 28], BROWN = [176, 134, 92], BLUE = [58, 122, 160], clamp = x => min(1, max(0, x))
// o: { been: [[x, z]] places slept so far, last one is here; pins: [{ n, at, name }] }
export function topo(cv, M, o) {
  const w = cv.width, h = cv.height, x = cv.getContext('2d'), all = [...o.been.slice(-1), ...o.pins.map(p => p.at)], X = all.map(a => a[0]), Z = all.map(a => a[1]), cx = (min(...X) + max(...X)) / 2, cz = (min(...Z) + max(...Z)) / 2
  const span = min(1650, max(620, (max(...X) - min(...X)) * 1.6, (max(...Z) - min(...Z)) * 1.6 * w / h)), k = w / span, U = v => w / 2 + (v - cx) * k, V = v => h / 2 + (v - cz) * k
  const C = 5, gw = floor(w / C) + 3, gh = floor(h / C) + 3, H = new Float32Array(gw * gh); for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) H[j * gw + i] = M.ground(cx + ((i - 1) * C - w / 2) / k, cz + ((j - 1) * C - h / 2) / k)
  const im = x.createImageData(w, h), D = im.data; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const fx = i / C + 1, fy = j / C + 1, a = floor(fx), b = floor(fy), u = fx - a, v = fy - b, q = b * gw + a, h0 = H[q], h1 = H[q + 1], h2 = H[q + gw], h3 = H[q + gw + 1], z = (h0 * (1 - u) + h1 * u) * (1 - v) + (h2 * (1 - u) + h3 * u) * v, gx = ((h1 - h0) * (1 - v) + (h3 - h2) * v) / C, gy = ((h2 - h0) * (1 - u) + (h3 - h1) * u) / C, g = max(.004, hypot(gx, gy))
    let r = 255, G = 255, B = 255; const ink = (c, k) => { r += (c[0] - r) * k; G += (c[1] - G) * k; B += (c[2] - B) * k }
    const wet = clamp(.5 - z / g); if (wet) ink([196, 221, 232], wet); if (z > STEP / 2) { const n = round(z / STEP), d = abs(z - n * STEP) / g, big = n % 5 === 0; ink(BROWN, clamp((big ? 1.7 : 1) - d) * (big ? 1 : .7) * clamp(1.6 - g / STEP * 2.6)) } ink(BLUE, clamp(1.9 - abs(z) / g))
    const p = (j * w + i) * 4; D[p] = r; D[p + 1] = G; D[p + 2] = B; D[p + 3] = 255
  } x.putImageData(im, 0, 0)
  x.lineCap = x.lineJoin = 'round'; const css = c => `rgb(${c})`, trace = R => { x.beginPath(); for (let i = 0; i < R.n; i += 2) x[i ? 'lineTo' : 'moveTo'](U(R.x[i]), V(R.z[i])) }
  for (const R of M.roads) { trace(R); const main = R.id === 'loop'; x.strokeStyle = css(INK); x.lineWidth = main ? 7 : 3; if (!main) x.setLineDash([12, 7]); x.stroke(); x.setLineDash([]); if (main) { x.strokeStyle = '#fff'; x.lineWidth = 3.6; x.stroke() } }
  const pin = (u, v) => [min(w - 40, max(40, u)), min(h - 40, max(40, v))]
  if (o.been.length > 1) { x.strokeStyle = '#c4271f'; x.lineWidth = 3; x.setLineDash([2, 9]); x.beginPath(); o.been.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](U(p[0]), V(p[1]))); x.stroke(); x.setLineDash([]) }
  o.been.forEach((p, i) => { const here = i === o.been.length - 1, s = here ? 17 : 10, u = U(p[0]), v = V(p[1]); x.beginPath(); x.moveTo(u, v - s); x.lineTo(u + s, v + s * .7); x.lineTo(u - s, v + s * .7); x.closePath(); x.lineWidth = 5; x.strokeStyle = '#fff'; x.stroke(); x.fillStyle = '#c4271f'; x.fill() })
  for (const p of o.pins) {
    const [u, v] = pin(U(p.at[0]), V(p.at[1])), left = u > w * .68; x.beginPath(); x.arc(u, v, 21, 0, 7); x.lineWidth = 6; x.strokeStyle = '#fff'; x.stroke(); x.fillStyle = css(INK); x.fill()
    x.font = '700 27px "National Park", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(p.n, u, v + 1); x.textAlign = left ? 'right' : 'left'; x.font = '700 26px "National Park", sans-serif'; x.lineWidth = 7; x.strokeStyle = '#fff'; const tx = u + (left ? -31 : 31); x.strokeText(p.name, tx, v + 1); x.fillStyle = css(INK); x.fillText(p.name, tx, v + 1)
  }
}
