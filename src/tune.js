// The song on the van's radio: sixteen bars for a picked guitar, a lead, a bass and a brush, worked out note by note.
// It is made in slices, so the picture keeps moving while it comes together. Every note may ring past the end, back into the beginning, so it goes round without a seam.
export const BEAT = 60 / 96, LENGTH = 64 * BEAT;
const hz = m => 440 * 2 ** ((m - 69) / 12);
// chords: two bass notes, one in the middle, two on top
const G = [43, 50, 55, 59, 67], DF = [42, 50, 57, 62, 66], EM = [40, 47, 55, 59, 64], C = [48, 43, 55, 60, 64], AM = [45, 52, 57, 60, 64], D = [50, 45, 57, 62, 66];
const BARS = [G, DF, EM, C, G, DF, C, D, AM, C, G, DF, EM, C, D, G], PICKED = [[0, 1], [3, .55], [2, .6], [4, .7], [1, .9], [3, .5], [2, .6], [4, .6]];
// the lead: [beat, how long, note], bar by bar
const LEAD = [
  [[1, 1, 71], [2, 1, 74], [3, .5, 76], [3.5, .5, 74]], [[0, 2.5, 69], [3, .5, 71], [3.5, .5, 69]], [[0, 1, 67], [1, 1, 71], [2, 1.5, 76], [3.5, .5, 74]], [[0, 1, 76], [1, .5, 74], [1.5, .5, 72], [2, 2, 67]],
  [[1, 1, 71], [2, 1, 74], [3, 1, 79]], [[0, 1.5, 78], [1.5, .5, 76], [2, 2, 74]], [[0, 1, 76], [1, .5, 74], [1.5, .5, 76], [2, 1, 72], [3, 1, 74]], [[0, 3, 74]],
  [[0, 1, 72], [1, 1, 76], [2, .5, 76], [2.5, .5, 74], [3, 1, 72]], [[0, 1.5, 76], [1.5, .5, 79], [2, 2, 76]], [[0, 1, 74], [1, 1, 71], [2, 1, 67], [3, 1, 69]], [[0, 3, 69]],
  [[0, 1, 71], [1, 1, 76], [2, 1, 79], [3, 1, 76]], [[0, 1, 76], [1, .5, 74], [1.5, .5, 72], [2, .5, 74], [2.5, 1.5, 76]], [[0, 1, 74], [1, 1, 69], [2, .5, 71], [2.5, .5, 69], [3, 1, 66]], [[0, 3, 67]],
];
export function* tune(sr) {
  const n = Math.round(LENGTH * sr), out = new Float32Array(n); let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; };
  // a string: its bent shape going round a loop as long as the note, a little duller each time. The last bit of the loop's length is an allpass, which keeps high notes in tune
  const pluck = (m, at, len, v, bright, ring) => {
    const f = hz(m), P = sr / f - .5, L = Math.floor(P - .2), d = P - L, a = (1 - d) / (1 + d), q = new Float32Array(L), keep = 10 ** (-3 / (f * ring)), s0 = Math.round(at * sr), N = Math.round((len + .25) * sr), off = Math.round(len * sr), pick = Math.max(1, L * .18 | 0); let lp = 0, mean = 0;
    const bent = i => i < pick ? i / pick : (L - i) / (L - pick); for (let i = 0; i < L; i++) { lp += (rnd() - lp) * bright; q[i] = bent(i) + lp * .45; mean += q[i] / L; } let top = 0; for (let i = 0; i < L; i++) { q[i] -= mean; top = Math.max(top, Math.abs(q[i])); } for (let i = 0; i < L; i++) q[i] /= top; // the string pulled aside at the pick, and the scrape of it
    let j = 0, was = 0, x1 = 0, y1 = 0; for (let i = 0; i < N; i++) { const x = q[j], y = (x + was) * .5 * keep; was = x; const z = a * y + x1 - a * y1; x1 = y; y1 = z; q[j] = z; if (++j === L) j = 0; out[(s0 + i) % n] += x * v * Math.min(1, i / 40) * (i > off ? 1 - (i - off) / (N - off) : 1); }
  };
  const bass = (m, at, len, v) => { const w = 2 * Math.PI * hz(m) / sr, s0 = Math.round(at * sr), N = Math.round(len * sr); for (let i = 0; i < N; i++) { const t = i / sr, e = Math.min(1, t / .012) * Math.exp(-t * 2.4) * Math.min(1, (N - i) / (.05 * sr)); out[(s0 + i) % n] += v * e * (Math.sin(w * i) + .45 * Math.sin(2 * w * i) * Math.exp(-t * 4) + .16 * Math.sin(3 * w * i) * Math.exp(-t * 7)); } };
  const brush = (at, len, v) => { const s0 = Math.round(at * sr), N = Math.round(len * sr); let a = 0, b = 0; for (let i = 0; i < N; i++) { const x = rnd(); a += (x - a) * .45; b += (a - b) * .2; const k = i / N; out[(s0 + i) % n] += v * (a - b) * Math.min(1, k * 7) * (1 - k) ** 2; } };
  for (let b = 0; b < 16; b++) {
    const c = BARS[b], t = b * 4 * BEAT, last = b === 15; bass(c[0], t, 1.9 * BEAT, .34); bass(c[1], t + 2 * BEAT, 1.8 * BEAT, .27);
    for (let i = 0; i < 8; i++) { const at = t + (i / 2 + (i % 2 ? .035 : 0)) * BEAT + (rnd() + 1) * .004, [k, v] = PICKED[i]; pluck(c[k], at, k < 2 ? 2 * BEAT : 1.6 * BEAT, .30 * v * (.92 + .08 * rnd()), k < 2 ? .28 : .42, k < 2 ? 3.2 : 2.4); if (!i) pluck(c[4], at + .012, 2 * BEAT, .17, .4, 2.4); brush(at, i % 4 === 2 ? .15 : .06, i % 4 === 2 ? .20 : .07); if (last && i === 5) break; }
    yield; for (const [at, len, m] of LEAD[b]) pluck(m, t + at * BEAT + .006, len * BEAT, .48, .62, 2.8); yield;
  }
  let top = 0; for (const x of out) top = Math.max(top, Math.abs(x)); for (let i = 0; i < n; i++) out[i] *= .92 / top; return out;
}
