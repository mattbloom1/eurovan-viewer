// What the outside of the van is made of. The inside and the roof bring their own list with the model (what each surface is, and which picture it uses).
import * as THREE from 'three';
const m = (c, r, mt = 0, o = {}) => ({ c, r, m: mt, ...o });
export const OUTSIDE = {
  VW_Glass: m('#0b0f0f', .03, 0, { glass: .20 }), VW_GlassTint: m('#07090a', .03, 0, { glass: .58 }), VW_GlassDoor: m('#0b0f0f', .03, 0, { glass: .22 }), VW_LensClearExt: m('#dfe6ea', .04, 0, { glass: .10 }), VW_FogLens: m('#dfe6ea', .1, 0, { glass: .25 }), VW_BulbGlass: m('#ffffff', .1, 0, { glass: .3 }),
  VW_TailLens: m('#7d0507', .10, 0, { env: 1.2 }), VW_AmberLens: m('#d2590a', .12), VW_Reflector: m('#f1f3f5', .10, 1), VW_HousingDark: m('#222426', .5), VW_RimAlloy: m('#b6babd', .26, .95), VW_Chrome: m('#e6e8ea', .07, 1), VW_BlackPlastic: m('#1a1b1c', .62), VW_JambDark: m('#26282a', .6), VW_ShutLineDark: m('#050505', 1), VW_WindowRubber: m('#0b0b0c', .72), VW_WindowSatin: m('#121314', .34), VW_Rubber: m('#131313', .93), VW_BrakeDisc: m('#8c8f92', .32, .9), VW_SteelZinc: m('#a8adb0', .36, .85), VW_SteelBlack: m('#17181a', .5, .3), VW_Underbody: m('#1a1b1c', .95), VW_Alu: m('#b8bcbf', .4, .9), VW_ExhaustSteel: m('#7d776f', .5, .8), VW_RadiatorCore: m('#0f1011', .8), plate: m('#ffffff', .42, 0, { map: 'plate', atlas: true, sheet: true }), VW_Mirror: m('#eef1f3', .02, 1),
};
// the pictures: timber faces, weaves, grain. The bumps are stored as directions, so only the colour ones are read as colour
const COLOUR = new Set(['atlas', 'birch', 'oak', 'ply', 'floor', 'seat', 'velour', 'perf', 'net', 'plaid', 'flannel', 'cloth', 'wool']);
export async function pictures(url, looks, sharp) {
  const names = new Set(Object.values(looks).flatMap(l => [l.map, l.n]).filter(Boolean)), L = new THREE.TextureLoader(), out = {};
  await Promise.all([...names].map(async n => { const t = await L.loadAsync(`${url}tex/${n}.webp`); t.wrapS = t.wrapT = n === 'atlas' ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = sharp; if (COLOUR.has(n)) t.colorSpace = THREE.SRGBColorSpace; out[n] = t; })); return out;
}
// 20 metres of surface fit in one unit of the stored coordinates, with 0 in the middle
export const tiled = (t, u, v = u) => { const c = t.clone(); c.repeat.set(20 / u, 20 / v); c.offset.set(-10 / u, -10 / v); c.needsUpdate = true; return c; };
