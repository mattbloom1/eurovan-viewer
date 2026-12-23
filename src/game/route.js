// The way there by road. Every spur leaves the loop, so a route is: spur, loop, spur.
export const spot = (M, id) => { const p = M.places[id]; return [p.x, p.z]; };
export function route(M, x, z, tx, tz, goalRoad) {
  const near = (px, pz) => { let b = 1e9, r; for (const R of M.roads) { const k = M.near(R, [px, pz]), d = Math.hypot(R.x[k] - px, R.z[k] - pz); if (d < b) { b = d; r = [R, k]; } } return r; }, L = M.byId.loop, n = L.n - 1, out = [], add = (R, i) => out.push([R.x[i], R.z[i]]);
  const [A, a] = near(x, z), [B, b] = goalRoad ? [M.byId[goalRoad], goalRoad === 'loop' ? M.near(L, [tx, tz]) : M.byId[goalRoad].n - 1] : near(tx, tz); if (A === B && A !== L) { for (let i = a; i !== b; i += Math.sign(b - a)) add(A, i); add(A, b); return out; }
  let s = a, e = b; if (A !== L) { for (let i = a; i >= 0; i--) add(A, i); s = M.near(L, [A.x[0], A.z[0]]); } if (B !== L) e = M.near(L, [B.x[0], B.z[0]]); const f = (e - s + n) % n, dir = f <= n - f ? 1 : -1, c = Math.min(f, n - f); for (let i = 0; i <= c; i++) add(L, (s + dir * i + n * 2) % n); if (B !== L) for (let i = 0; i <= b; i++) add(B, i); return out;
}
