// Time of day: one set of colours that drives the sky, the haze, the sun and the ambient light.
import * as THREE from 'three';
import { noise } from './map.js';

const C = h => new THREE.Color(h);
//        hour  zenith     horizon    haze       glow (toward the sun)  sun      power  sky fill   ground     fill  expo  stars
const KEYS = [
  [0.0,  '#070c1d', '#131d38', '#0d1529', '#1a2747', '#a9bdec', .85, '#2c4076', '#10151f', .92, 1.72, 1],
  [4.6,  '#0a1128', '#1b2747', '#141f39', '#33375c', '#a9bdec', .80, '#304680', '#10151f', .95, 1.72, 1],
  [5.7,  '#1c2c55', '#6d5a78', '#3f4567', '#d98a66', '#ffb58a', .25, '#53629a', '#1d1c28', 1.0, 1.42, .45],
  [6.35, '#3a5a90', '#f0ae86', '#948a96', '#ff9a52', '#ff9d5c', 2.0, '#8390bf', '#39302f', 1.05, 1.08, .05],
  [7.2,  '#3f73b5', '#f6cda0', '#b9a9a6', '#ffbe78', '#ffc58c', 3.6, '#96b0d8', '#57483a', 1.10, 1.0, 0],
  [9.0,  '#2f74c4', '#c6dcea', '#a9bfd0', '#f2e2c4', '#ffe6c4', 4.3, '#9ec4ea', '#6a5c44', 1.10, .96, 0],
  [12.5, '#2468bd', '#bcd8ec', '#a3bfd4', '#dfe8ea', '#fff3df', 4.6, '#a4cbf0', '#6f6249', 1.10, .92, 0],
  [15.8, '#2b6ab8', '#d2dcdc', '#b0bfc7', '#f6ddb0', '#ffe3b4', 4.4, '#9fc2e6', '#6f5c40', 1.08, .95, 0],
  [17.2, '#3a6cb2', '#f2d9b2', '#c0b2a2', '#ffcf8c', '#ffcd92', 4.3, '#97b3da', '#67523c', 1.06, 1.0, 0],
  [18.2, '#4069a8', '#f6c896', '#b8a096', '#ffb468', '#ffb273', 3.9, '#94a8d2', '#5c4a3b', 1.08, 1.04, 0],
  [18.95,'#35528a', '#ea9f78', '#857a8c', '#ff9558', '#ff8c52', 1.3, '#788cbc', '#3c342f', 1.0, 1.14, .08],
  [19.7, '#17244c', '#574d73', '#2d3355', '#a35c58', '#7d8fd0', .22, '#42528c', '#191b2b', .95, 1.42, .5],
  [20.8, '#0a1129', '#1c2747', '#121b34', '#232c50', '#a9bdec', .72, '#2f457c', '#10151f', .92, 1.68, 1],
  [24.0, '#070c1d', '#131d38', '#0d1529', '#1a2747', '#a9bdec', .85, '#2c4076', '#10151f', .92, 1.72, 1],
].map(k => k.map((v, i) => typeof v === 'string' ? C(v) : v));

// uniforms every material shares
export const U = {
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: C('#fff') }, uZen: { value: C('#fff') }, uHor: { value: C('#fff') },
  uHaze: { value: C('#fff') }, uGlow: { value: C('#fff') }, uFog: { value: new THREE.Vector3(.00052, .012, 2) }, uStars: { value: 0 }, uMoon: { value: new THREE.Vector3(0, 1, 0) }, uNight: { value: 0 },
  uNoise: { value: null }, uWind: { value: 1 }, uMist: { value: new THREE.Vector4(0, 0, 0, 0) }, uMistCol: { value: C('#d8d2c8') }, uClouds: { value: .5 }, uVan: { value: new THREE.Vector4() }, // uVan: where the chase camera looks, w 1 while it follows
};

// tileable noise: r,g smooth at two scales, b fine grain, a ridges
export function makeNoise(size = 256) {
  const d = new Uint8Array(size * size * 4), T = Math.PI * 2;
  const per = (x, y, f, s) => { let v = 0, a = .5; for (let o = 0; o < 4; o++) { const F = f * (1 << o), X = x / size * F, Y = y / size * F, u = x / size, w = y / size; // blend the four wrapped copies
    const q = (n0, n1, t) => n0 + (n1 - n0) * t; v += a * q(q(noise(X + s, Y + s), noise(X - F + s, Y + s), u), q(noise(X + s, Y - F + s), noise(X - F + s, Y - F + s), u), w); a *= .5; } return v; };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = (y * size + x) * 4, a = per(x, y, 4, 3), b = per(x, y, 9, 70), c = per(x, y, 32, 140);
    d[i] = 128 + 175 * a; d[i + 1] = 128 + 175 * b; d[i + 2] = 128 + 190 * c; d[i + 3] = 255 * Math.min(1, Math.max(0, 1 - 3.2 * Math.abs(a))); }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export const ATMOS = /* glsl */`
uniform vec3 uSun, uSunCol, uZen, uHor, uHaze, uGlow, uFog, uMistCol; uniform vec4 uMist; uniform float uTime, uNight; uniform sampler2D uNoise;
vec3 hazeColor(vec3 d){ float s = max(dot(d, uSun), 0.); return mix(uHaze, uGlow, clamp(pow(s, 4.) * .55 + pow(s, 24.) * .35, 0., 1.)); }
vec3 skyBase(vec3 d){
  float y = max(d.y, 0.), s = max(dot(d, uSun), 0.);
  vec3 c = mix(uHor, uZen, 1. - exp(-y * 4.2)); c = mix(hazeColor(d), c, smoothstep(-.01, .11, d.y));
  c += uGlow * (pow(s, 7.) * .16 + pow(s, 90.) * .45) * (1. - uNight); return c; }
vec3 atmosphere(vec3 col, vec3 w){
  vec3 v = w - cameraPosition; float L = length(v); vec3 d = v / max(L, 1e-3);
  float k = v.y * uFog.y, h = uFog.x * exp(-max(cameraPosition.y - uFog.z, 0.) * uFog.y) * (abs(k) > 1e-3 ? (1. - exp(-k)) / k : 1.);
  float f = 1. - exp(-h * L); col = mix(col, hazeColor(d), clamp(f, 0., 1.));
  if (uMist.w > 0.) { float r = distance(w.xz, uMist.xy); col = mix(col, uMistCol, smoothstep(uMist.z, uMist.z * 2.6, r) * uMist.w); }
  return col; }
`;
// put the haze, plus optional extras, into any built-in material
export function atmos(m, { vert = '', vertHead = '', frag = '', fragHead = '', back = 0, light = '', norm = '', key = '' } = {}) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    prev?.call(m, s, r); Object.assign(s.uniforms, U, m.userData.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform float uTime, uWind; ${vertHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vert}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 q = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n q = instanceMatrix * q;\n#endif\n vW = (modelMatrix * q).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;\n${ATMOS}\n${fragHead}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${frag}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${norm}`)
      .replace('#include <opaque_fragment>', `${back ? `outgoingLight += diffuseColor.rgb * uSunCol * ${back.toFixed(2)} * pow(max(dot(normalize(vW - cameraPosition), uSun), 0.), 3.) * (1. - uNight);` : ''}\n${light}\n#include <opaque_fragment>\ngl_FragColor.rgb = atmosphere(gl_FragColor.rgb, vW);`);
  };
  m.fog = false; const id = key + back + vert + vertHead + frag + fragHead + light + norm; m.customProgramCacheKey = () => id; return m;
}

const rgb = (r, g, b) => new THREE.Color().setRGB(r, g, b), MOON = rgb(.31, .445, .84), DUSKY = rgb(.055, .092, .25), UNDER = rgb(.018, .02, .035);
export class Sky {
  constructor(scene, renderer, tier) {
    U.uNoise.value = makeNoise(256);
    this.scene = scene; this.renderer = renderer; this.hour = -1; this.exposure = 1;
    const mat = this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...U, uDisc: { value: 1 } },
      vertexShader: 'varying vec3 vD; void main(){ vD = (modelMatrix * vec4(position, 0.)).xyz; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * vD, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 vD; ${ATMOS} uniform float uStars, uDisc, uClouds; uniform vec3 uMoon;
        float h13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        float cl(vec2 p){ vec4 a = texture2D(uNoise, p * .35 + uTime * .0006), b = texture2D(uNoise, p * 1.1 - uTime * .0009); return a.r * .62 + b.g * .28 + texture2D(uNoise, p * 3.7).b * .10; }
        void main(){ vec3 d = normalize(vD); vec3 c = skyBase(d); float s = max(dot(d, uSun), 0.);
          if (uStars > .01 && d.y > -.02) { vec3 g = d * 210., i = floor(g); float r = h13(i); vec3 o = fract(g) - .5; float tw = .7 + .3 * sin(uTime * 2. + r * 400.);
            float st = smoothstep(.9965, 1., r) * smoothstep(.34, .02, length(o)) * tw; vec3 g2 = d * 95., i2 = floor(g2); float r2 = h13(i2 + 7.); st += smoothstep(.9976, 1., r2) * smoothstep(.24, .0, length(fract(g2) - .5)) * 2.4 * tw;
            float band = exp(-pow(abs(dot(d, normalize(vec3(.55, .35, .76)))) * 3.2, 2.)); float mw = band * texture2D(uNoise, d.xz * 1.6 + d.y).r; st += band * smoothstep(.986, 1., r) * smoothstep(.4, .0, length(o)) * .35;
            c += (vec3(.85, .92, 1.) * st * 1.6 + vec3(.20, .22, .34) * mw * mw * .55) * uStars * smoothstep(-.02, .18, d.y); }
          float m = dot(d, uMoon); c += vec3(.95, .97, 1.) * (smoothstep(.99986, .99991, m) * 1.8 + pow(max(m, 0.), 700.) * .10) * uNight * uDisc;
          c += uSunCol * smoothstep(.99975, .99990, s) * 7. * (1. - uNight) * uDisc;
          if (d.y > .015) { vec2 p = d.xz / (d.y + .16) * .42; float n = cl(p), q = cl(p + uSun.xz * .035); float a = smoothstep(1. - uClouds, 1.18 - uClouds, n) * smoothstep(.015, .16, d.y);
            float lit = clamp(.55 + (n - q) * 5., 0., 1.); vec3 hi = mix(uHor, uGlow, .45) * 1.12 + uSunCol * .05, lo = mix(uHaze, uZen, .35) * .92; vec3 cc = mix(lo, hi, lit); cc += uGlow * pow(s, 8.) * .5 * (1. - a * .6);
            c = mix(c, cc, a * mix(.88, .30, uNight)); }
          if (uMist.w > 0.) c = mix(c, uMistCol, uMist.w * (1. - smoothstep(.05, .75, d.y) * .45));
          gl_FragColor = vec4(c, 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
 }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = -10; scene.add(this.mesh); this.mesh.layers.enable(1);
    this.sun = new THREE.DirectionalLight('#fff', 1); this.sun.castShadow = tier.shadow > 0; this.sun.shadow.mapSize.set(tier.shadow || 512, tier.shadow || 512); this.sun.shadow.radius = 1.6; this.sun.shadow.normalBias = .03; this.sun.shadow.bias = -.00006;
    this.fill = new THREE.HemisphereLight('#fff', '#000', 1); scene.add(this.sun, this.sun.target, this.fill); this.setShadow(14);
    for (const l of [this.sun, this.fill]) l.layers.enableAll();
    // what the paint and glass reflect: the sky, over a dark ground with a tree line
    this.envScene = new THREE.Scene(); const e = this.envMat = mat.clone(); e.uniforms = { ...U, uDisc: { value: 1 }, uGround: { value: C('#3a3322') } };
    e.fragmentShader = e.fragmentShader.replace('void main(){', 'uniform vec3 uGround; void main(){').replace('gl_FragColor = vec4(c, 1.);', `float a = atan(d.z, d.x), tl = .035 + .075 * texture2D(uNoise, vec2(a * .5, .3)).r + .03 * texture2D(uNoise, vec2(a * 3., .7)).g; c = min(c, vec3(9.)); c = mix(uGround, c, smoothstep(tl - .012, tl + .012, d.y)); gl_FragColor = vec4(c, 1.);`);
    const em = new THREE.Mesh(this.mesh.geometry, e); em.frustumCulled = false; this.envScene.add(em); this.pmrem = new THREE.PMREMGenerator(renderer); this.envHour = -9;
  }
  setShadow(r) { const c = this.sun.shadow.camera; if (this.sr === r) return; this.sr = r; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 260; c.updateProjectionMatrix(); this.sun.shadow.normalBias = r / 300; }
  setHour(h) {
    h = ((h % 24) + 24) % 24; if (Math.abs(h - this.hour) < .0008) return; this.hour = h;
    let i = 1; while (KEYS[i][0] < h) i++; const a = KEYS[i - 1], b = KEYS[i], t = (h - a[0]) / (b[0] - a[0]);
    const col = (o, k) => o.lerpColors(a[k], b[k], t), num = k => a[k] + (b[k] - a[k]) * t;
    col(U.uZen.value, 1); col(U.uHor.value, 2); col(U.uHaze.value, 3); col(U.uGlow.value, 4); col(U.uSunCol.value, 5);
    // sun rises 6:20 in the east, crosses the south, sets 18:55 in the west
    const p = (h - 6.33) / 12.6, day = h > 6.0 && h < 19.35, az = Math.PI * (.52 + p * .96), el = Math.sin(Math.PI * p) * .82, S = U.uSun.value;
    if (day) S.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    const mp = ((h - 19 + 24) % 24) / 11, ma = Math.PI * (.55 + mp * .7), me = .35 + .5 * Math.sin(Math.PI * Math.min(1, mp)); U.uMoon.value.set(Math.sin(ma) * Math.cos(me), Math.sin(me), -Math.cos(ma) * Math.cos(me));
    const night = U.uNight.value = h < 12 ? 1 - THREE.MathUtils.smoothstep(h, 5.9, 6.3) : THREE.MathUtils.smoothstep(h, 18.95, 19.5);
    if (!day) S.set(h < 12 ? .985 : -.96, -.12, .17).normalize();
    const moonlit = !day || (night > .5); this.dir = (moonlit ? U.uMoon.value : S).clone(); if (this.dir.y < .055) { this.dir.y = .055; this.dir.normalize(); }
    this.sun.color.copy(U.uSunCol.value); this.sun.intensity = num(6); this.fill.color.copy(col(this._f ??= C('#fff'), 7)); this.fill.groundColor.copy(col(this._g ??= C('#fff'), 8)); this.fill.intensity = num(9) * 1.15;
    if (this.lift) { // the game is played at night, so its moon is a real key light: bright enough to throw shadows and show the grass. It fades in after the sun hands over
      const k = THREE.MathUtils.smoothstep(night, .5, 1); this.sun.color.lerp(MOON, k); this.sun.intensity += (3 * this.lift - this.sun.intensity) * k; this.fill.color.lerp(DUSKY, k); this.fill.groundColor.lerp(UNDER, k); this.fill.intensity += (1.95 - this.fill.intensity) * k; }
    this.exposure = num(10); U.uStars.value = num(11);
    this.envMat.uniforms.uGround.value.copy(this.fill.groundColor).multiplyScalar(.5 + .5 * Math.min(1, this.sun.intensity / 3));
    this.place(this.focus || new THREE.Vector3());
  }
  place(f) { // keep the shadow box on the action, stepped by whole texels so edges don't crawl
    this.focus = f; const s = this.sun, st = 2 * this.sr / s.shadow.mapSize.x, q = this._q ??= new THREE.Matrix4(), v = this._v ??= new THREE.Vector3();
    q.lookAt(this.dir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); v.copy(f).applyMatrix4(q.clone().transpose()); v.x = Math.round(v.x / st) * st; v.y = Math.round(v.y / st) * st; v.applyMatrix4(q);
    s.target.position.copy(v); s.position.copy(v).addScaledVector(this.dir, 130); s.target.updateMatrixWorld();
  }
  env(force) { const far = Math.abs(this.hour - this.envHour); if (!force && far < (U.uNight.value > .99 ? .8 : .12)) return; // the night sky hardly changes, and each of these is a hitch
     this.envHour = this.hour; const m = U.uMist.value.w; U.uMist.value.w = 0; const t = this.pmrem.fromScene(this.envScene, 0, .1, 10); U.uMist.value.w = m; this.rt?.dispose(); this.rt = t; this.scene.environment = t.texture; }
}
