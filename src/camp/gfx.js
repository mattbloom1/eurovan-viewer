// How everything in camp is drawn: one shaded material with little bones for whoever moves, and one card system each for sparks, marks on the ground and bolts.
import * as THREE from 'three'
import { U, atmos } from '../world/sky.js'
const { min, max, cos, sin, hypot } = Math

// up to seven pretend lamps, cheap enough for a phone: fire, you, cooler, gear, flashes, a boss
export const GLOWS = 7
export const K = { uGl: { value: Array.from({ length: GLOWS }, () => new THREE.Vector4(0, 0, 0, 1)) }, uGc: { value: Array.from({ length: GLOWS }, () => new THREE.Vector3()) } }
const BONES = `attribute vec3 aB; attribute vec4 iA, iB, iC; uniform vec3 uPiv[9]; mat3 cR; vec3 cP;
  mat3 rX(float a){ float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); } mat3 rY(float a){ float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); } mat3 rZ(float a){ float c = cos(a), s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
  void pose(float T){ int b = int(aB.y + .5); float w = aB.z; cR = mat3(1.); cP = vec3(0.); if (b == 0) return; cP = uPiv[b];
    if (b < 5) cR = rX(sin(iA.x + (b == 1 || b == 4 ? 0. : 3.1416)) * iA.y * w);
    else if (b == 5) cR = rX(iA.z * w);
    else if (b == 6) cR = rY(sin(T * 5. + iA.x) * .35 * w) * rX(-iA.y * .25 * w);
    else cR = rZ((b == 7 ? 1. : -1.) * iA.w * w); }`
// iA: step, stride, head, wings.  iB: white flash, wet (below zero: frost, -2: frozen solid), burning, how brightly the glowing bits glow.  iC: sticky, dazed, shown, seen through the van
export function skin(pivots = {}) {
  const P = Array.from({ length: 9 }, (_, i) => new THREE.Vector3(...(pivots[i] || [0, 0, 0]))), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: 0 })
  m.userData.uniforms = { uPiv: { value: P }, ...K }
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'pose(uTime); vec3 objectNormal = cR * normal;') }
  return atmos(m, { key: 'camp', vertHead: BONES + 'varying float vGlow; varying vec4 vB, vC;', vert: 'transformed = cP + cR * (position - cP); vGlow = aB.x * iB.w; vB = iB; vC = iC;',
    fragHead: `varying float vGlow; varying vec4 vB, vC; uniform vec4 uGl[${GLOWS}]; uniform vec3 uGc[${GLOWS}];`,
    frag: 'if (vC.z < .995 && vC.z < fract(52.983 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))))) discard; vec3 base = diffuseColor.rgb; diffuseColor.rgb *= 1. - .42 * max(vB.y, 0.);',
    norm: 'vec3 nW = inverseTransformDirection(normal, viewMatrix); if (vC.x > .01) { float s = smoothstep(.25, .7, nW.y * .6 + texture2D(uNoise, vW.xz * 1.3 + vW.y).r * .7 - .1 + (vC.x - 1.) * .6); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .86, .84), s); } if (vB.y < -.02) { float c = min(-vB.y, 1.), s = smoothstep(1. - c, 1.25 - c, nW.y * .3 + texture2D(uNoise, vW.xz * 1.1 + vW.y * .7).r * .8 + .1); diffuseColor.rgb = mix(diffuseColor.rgb, vB.y < -1.5 ? vec3(.42, .70, .92) : vec3(.80, .89, .97), s * (vB.y < -1.5 ? .92 : .8)); }',
    light: `vec3 vv = normalize(cameraPosition - vW); float rim = pow(1. - max(dot(nW, vv), 0.), 3.);
      float own = 1. - min(vGlow, 1.); // a thing that burns is not lit by itself
      for (int i = 0; i < ${GLOWS}; i++) { vec3 d = uGl[i].xyz - vW; float l = length(d), f = max(1. - l / uGl[i].w, 0.); outgoingLight += diffuseColor.rgb * uGc[i] * f * f * own * mix(.3, 1., smoothstep(.2, 1.9, l)) * (max(dot(nW, d / max(l, .01)), 0.) * .85 + .15); }
      outgoingLight += (diffuseColor.rgb * .5 + .12) * rim * mix(vec3(.5), vec3(.40, .52, .85), uNight) * .55; outgoingLight += base * vGlow;
      if (vB.y > .01) outgoingLight += vec3(.5, .7, 1.) * pow(max(dot(reflect(-vv, nW), normalize(vec3(.3, .9, .2))), 0.), 24.) * vB.y * .5;
      if (vB.y < -1.5) outgoingLight += vec3(.35, .75, 1.2) * (rim * 1.1 + pow(max(dot(reflect(-vv, nW), normalize(vec3(.3, .9, .2))), 0.), 14.) * .7);
      if (vB.z > .01) { float n = texture2D(uNoise, vW.xz * .9 + vec2(vW.y - uTime * 1.6, uTime * .4)).r; outgoingLight += vec3(2.2, .62, .1) * smoothstep(.45, .75, n + rim * .3) * vB.z; }
      if (vC.y > .01) outgoingLight += vec3(1., .9, .45) * rim * .8 * vC.y;
      outgoingLight = mix(outgoingLight, vec3(1.5, 1.35, 1.15), vB.x);` })
}
const ghost = P => new THREE.ShaderMaterial({ depthWrite: false, depthFunc: THREE.GreaterDepth, uniforms: { uPiv: { value: P }, uTime: U.uTime },
  vertexShader: `uniform float uTime; ${BONES} varying float v; void main(){ pose(uTime); vec3 t = cP + cR * (position - cP); v = iC.w; vec4 q = viewMatrix * modelMatrix * instanceMatrix * vec4(t, 1.); gl_Position = projectionMatrix * q; vec4 n = projectionMatrix * (q + vec4(0., 0., .5, 0.)); gl_Position.z = n.z / n.w * gl_Position.w; if (iC.w < .01) gl_Position = vec4(2., 2., 2., 1.); }`,
  fragmentShader: 'varying float v; void main(){ gl_FragColor = vec4(v > 1.5 ? vec3(.92, .25, .08) : vec3(.62, .58, .47), 1.); }' })

// data from clay.js or a Kit -> a mesh that draws many
export const geo = d => { const g = new THREE.InstancedBufferGeometry(), n = d.p.length / 3, c = new Float32Array(n * 3), b = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = d.c[i * 4]; c[i * 3 + 1] = d.c[i * 4 + 1]; c[i * 3 + 2] = d.c[i * 4 + 2]; b[i * 3] = d.c[i * 4 + 3]; b[i * 3 + 1] = d.r[i * 2]; b[i * 3 + 2] = d.r[i * 2 + 1] } g.setAttribute('position', new THREE.BufferAttribute(d.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(d.n, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aB', new THREE.BufferAttribute(b, 3)); g.setIndex(new THREE.BufferAttribute(d.i, 1)); if (d.shade) g.setDrawRange(0, d.shade); return g }
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(), EU = new THREE.Euler()
export class Troupe {
  constructor(data, cap, parent, { shadow = true, ghosts = true } = {}) {
    this.data = data; this.cap = cap; const g = geo(data); for (const k of ['iA', 'iB', 'iC']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); this[k] = a.array }
    const m = this.mesh = new THREE.InstancedMesh(g, skin(data.pivots), cap); m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; m.count = 0; m.layers.enable(1); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); parent.add(m)
    if (data.shade) { const all = data.i.length; m.onBeforeShadow = () => g.setDrawRange(data.shade, all - data.shade); m.onAfterShadow = () => g.setDrawRange(0, data.shade) }
    if (ghosts) { const x = this.ghost = new THREE.InstancedMesh(g, ghost(m.material.userData.uniforms.uPiv.value), 1); x.instanceMatrix = m.instanceMatrix; x.frustumCulled = false; x.renderOrder = 4; x.count = 0; parent.add(x) } this.n = 0
  }
  begin() { this.n = 0; this.seen = 0 }
  // where, turned how, how big; then the three bundles above
  put(x, y, z, yaw = 0, s = 1, a, b, c, tilt = 0, roll = 0, sy = s) { if (this.n >= this.cap) return; Q.setFromEuler(EU.set(tilt, yaw, roll, 'YXZ')); M4.compose(P3.set(x, y, z), Q, S3.set(s, sy, s)); this.add(M4, a, b, c) }
  add(m4, a, b, c) { const i = this.n; if (i >= this.cap) return; this.n++; m4.toArray(this.mesh.instanceMatrix.array, i * 16); const q = i * 4; this.iA[q] = a?.[0] || 0; this.iA[q + 1] = a?.[1] || 0; this.iA[q + 2] = a?.[2] || 0; this.iA[q + 3] = a?.[3] || 0; this.iB[q] = b?.[0] || 0; this.iB[q + 1] = b?.[1] || 0; this.iB[q + 2] = b?.[2] || 0; this.iB[q + 3] = b?.[3] ?? 1; this.iC[q] = c?.[0] || 0; this.iC[q + 1] = c?.[1] || 0; this.iC[q + 2] = c?.[2] ?? 1; this.iC[q + 3] = c?.[3] || 0; if (c?.[3]) this.seen = 1 }
  end() { const m = this.mesh, g = m.geometry; m.count = this.n; m.visible = this.n > 0; if (this.ghost) { this.ghost.count = this.n; this.ghost.visible = this.n > 0 && !!this.seen } if (!this.n) return; for (const a of [m.instanceMatrix, g.attributes.iA, g.attributes.iB, g.attributes.iC]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true } }
  free() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); this.ghost?.material.dispose(); this.ghost?.removeFromParent() }
}

// Cards. Color is laid on so that alpha 0 adds light and alpha 1 covers.
const quad = (cap, names) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0; const o = {}; for (const n of names) { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); o[n] = a } return [g, o] }
const blend = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation }
const flush = (g, o, n) => { g.instanceCount = n; for (const a of Object.values(o)) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = n > 0 } }

// SHAPES: 0 soft dot, 1 hard dot, 2 streak, 3 ragged burst, 4 smoke, 5 heart, 6 ring, 7 note, 8 feather
export const DOT = 0, BALL = 1, STREAK = 2, STAR = 3, PUFF = 4, HEART = 5, RING = 6, NOTE = 7, FEATHER = 8
export class Sparks {
  constructor(parent, cap) {
    this.cap = cap; this.list = []; const [g, o] = quad(cap, ['sP', 'sC', 'sE']); this.g = g; this.o = o
    const m = new THREE.ShaderMaterial({ ...blend, uniforms: { uNoise: U.uNoise, uTime: U.uTime }, vertexShader: 'attribute vec4 sP, sC, sE; varying vec2 q; varying vec4 vC, vE; void main(){ q = position.xy; vC = sC; vE = sE; float c = cos(sE.x), s = sin(sE.x); vec2 p = mat2(c, s, -s, c) * (position.xy * vec2(sE.z, 1.)); vec4 v = modelViewMatrix * vec4(sP.xyz, 1.); v.xy += p * sP.w; gl_Position = projectionMatrix * v; }',
      fragmentShader: `varying vec2 q; varying vec4 vC, vE; uniform sampler2D uNoise; uniform float uTime; void main(){ float d = length(q), a = 0.; int k = int(vE.y + .5); vec3 c = vC.rgb;
        if (k == 0) a = pow(max(1. - d, 0.), 2.); else if (k == 1) { a = smoothstep(1., .82, d); c *= .75 + .5 * smoothstep(-.6, .8, q.y - q.x * .4); } else if (k == 2) a = max(1. - abs(q.y), 0.) * smoothstep(1., .3, abs(q.x));
        else if (k == 3) { float t = atan(q.y, q.x); float w = vE.w * 40.; a = smoothstep(.05, -.03, d - .34 - .62 * pow(abs(cos(t * 3.5 + w)), 5.) * (.55 + .45 * sin(t * 2. + w * 1.7))); } else if (k == 4) { float n = texture2D(uNoise, q * .17 + vE.w * 7.).r; a = smoothstep(1., .15, d + (n - .5) * 1.2) * .8; c *= .8 + .5 * n; }
        else if (k == 5) { vec2 p = q * vec2(1.15, 1.05) + vec2(0., .12); p.x = abs(p.x); a = smoothstep(.06, -.04, length(p - vec2(.36, .28)) - .42) + smoothstep(.06, -.04, p.x + max(-p.y, 0.) * 1.05 - .74) * step(p.y, .2) * step(-.82, p.y); a = min(a, 1.); } else if (k == 6) a = smoothstep(.14, 0., abs(d - .84));
        else if (k == 7) { a = max(smoothstep(.05, 0., length((q - vec2(-.25, -.55)) * vec2(.8, 1.1)) - .3), max(step(abs(q.x - .1), .09) * step(-.55, q.y) * step(q.y, .85), step(abs(q.y - .72 + q.x * .35), .14) * step(.05, q.x) * step(q.x, .62))); }
        else { a = smoothstep(.05, 0., abs(q.y) - .34 * (1. - q.x * q.x)) * (abs(q.y) < .05 ? .6 : 1.); } if (a < .004) discard; gl_FragColor = vec4(c * a, a * vC.a); }` })
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; parent.add(this.mesh)
  }
  // o: x y z, vx vy vz, s size, g growth, c [r,g,b], a cover, t life, k shape, r turn, vr, d drag, w gravity, l stretch, f floor height
  add(o) { if (this.list.length >= this.cap) this.list.shift(); o.T = o.t; o.sd = Math.random(); this.list.push(o) }
  update(dt) {
    const { sP, sC, sE } = this.o, L = this.list; let n = 0
    for (let i = 0; i < L.length; i++) { const p = L[i]; p.t -= dt; if (p.t <= 0) continue; if (p.wait > 0) { p.wait -= dt; p.t += dt; L[n] = p; sP.array[n * 4 + 3] = 0; n++; continue }
      const D = Math.exp(-(p.d || 0) * dt); p.vx = (p.vx || 0) * D; p.vy = (p.vy || 0) * D - (p.w || 0) * dt; p.vz = (p.vz || 0) * D; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.f !== undefined && p.y < p.f) { p.y = p.f; p.vy *= -.35; p.vx *= .6; p.vz *= .6 } p.r = (p.r || 0) + (p.vr || 0) * dt; p.s += (p.g || 0) * dt
      const u = p.t / p.T, f = p.k === PUFF ? Math.sin(min(1, (1 - u) * 5) * 1.571) * u : min(1, u * 2.2), q = n * 4; sP.array.set([p.x, p.y, p.z, max(0, p.s)], q); sC.array.set([p.c[0] * f, p.c[1] * f, p.c[2] * f, (p.a || 0) * 1], q); if (p.a) sC.array[q + 3] = p.a * (p.k === PUFF ? 1 : 1); sE.array.set([p.r, p.k || 0, p.l || 1, p.sd], q); if (p.a) { sC.array[q] = p.c[0]; sC.array[q + 1] = p.c[1]; sC.array[q + 2] = p.c[2]; if (f < 1) { sC.array[q] *= f; sC.array[q + 1] *= f; sC.array[q + 2] *= f; sC.array[q + 3] *= f } } L[n++] = p }
    L.length = n; flush(this.g, this.o, n)
  }
}

// marks on the ground. SHAPES: 0 light pool, 1 range ring, 2 shock ring, 3 paw, 4 splat, 5 strip (a charge), 6 fan (high beams), 7 dashed ring, 8 disc (danger), 9 soft dark, 10 strip of tape, 11 pan swoosh
export class Marks {
  constructor(parent, cap) {
    this.cap = cap; this.list = []; const [g, o] = quad(cap, ['mP', 'mC', 'mE']); this.g = g; this.o = o; this.n = 0
    const m = new THREE.ShaderMaterial({ ...blend, side: THREE.DoubleSide, uniforms: { uNoise: U.uNoise, uTime: U.uTime }, vertexShader: 'attribute vec4 mP, mC, mE; varying vec2 q; varying vec4 vC, vE; void main(){ q = position.xy; vC = mC; vE = mE; float c = cos(mE.x), s = sin(mE.x); vec2 p = position.xy * vec2(mP.w, mE.z); p = vec2(p.x * c - p.y * s, p.x * s + p.y * c); vec4 v = modelViewMatrix * vec4(mP.x + p.x, mP.y, mP.z + p.y, 1.); gl_Position = projectionMatrix * v; vec4 n = projectionMatrix * (v + vec4(0., 0., .34, 0.)); gl_Position.z = n.z / n.w * gl_Position.w; }',
      fragmentShader: `varying vec2 q; varying vec4 vC, vE; uniform sampler2D uNoise; uniform float uTime; float el(vec2 p, vec2 c, vec2 r){ return smoothstep(1.12, .88, length((p - c) / r)); }
      void main(){ float d = length(q), a = 0.; int k = int(vE.y + .5); float w = fwidth(d) * 1.5;
        if (k == 0) a = pow(max(1. - d, 0.), 1.7); else if (k == 1) { a = smoothstep(1., 1. - w, d) * (.10 + .5 * smoothstep(.93 - w, .97, d) + .10 * d * d * d); } else if (k == 2) a = smoothstep(1., .96, d) * smoothstep(.70, .97, d);
        else if (k == 3) { a = el(q, vec2(-.28, 0.), vec2(.40, .46)); a = max(a, el(q, vec2(.22, -.58), vec2(.20, .16))); a = max(a, el(q, vec2(.52, -.22), vec2(.22, .15))); a = max(a, el(q, vec2(.52, .22), vec2(.22, .15))); a = max(a, el(q, vec2(.22, .58), vec2(.20, .16))); }
        else if (k == 4) { float n = texture2D(uNoise, vec2(atan(q.y, q.x) * .32, vE.w * 3.)).r; a = smoothstep(.03, -.03, d - .45 - .55 * n * n * 1.6); } else if (k == 5) { float e = max(abs(q.x), abs(q.y)); float s = fract(q.x * vE.w - uTime * 1.8 + abs(q.y) * .5); a = smoothstep(1., .9, abs(q.y)) * smoothstep(1., .92, abs(q.x)) * (.05 + .30 * smoothstep(.86, .89, s) + .75 * smoothstep(.945, .96, abs(q.y))) * (1.2 - .7 * (q.x * .5 + .5)); }
        else if (k == 6) { vec2 p = vec2(q.x * .5 + .5, q.y * vE.w); float r = p.x, t = abs(atan(p.y, max(p.x, .001))); a = smoothstep(vE.w * 1.02, vE.w * .55, tan(t)) * smoothstep(1., .55, length(p)) * smoothstep(0., .04, r) * (1.4 - r); } else if (k == 7) a = smoothstep(1., 1. - w, d) * smoothstep(.92 - w, .93, d) * step(.45, fract(atan(q.y, q.x) * 3.82 + uTime * .25));
        else if (k == 8) a = smoothstep(1., 1. - w, d) * (.16 + .5 * smoothstep(.90 - w, .95, d) + .4 * smoothstep(.03, 0., abs(d - vE.w))); else if (k == 9) a = smoothstep(1., .25, d);
        else if (k == 11) { float t = abs(atan(q.y, q.x)) / vE.w; a = smoothstep(1., .96, d) * smoothstep(.45, .95, d) * smoothstep(1., .3, t); }
        else if (k == 12) { // ground that people keep camping on: packed bare in the middle, gravel and scuffs, all of it only ever darker
          vec2 p = q * vE.z + vE.w * 7.; float n1 = texture2D(uNoise, p * .021).r, n2 = texture2D(uNoise, p * .083 + .3).g, n3 = texture2D(uNoise, p * .31).b, n4 = texture2D(uNoise, p * vec2(.9, .74)).r, rim = smoothstep(1., .5, d + (n1 - .5) * .7);
          a = rim * (smoothstep(.42, .66, n2 * .65 + n1 * .35) * .42 + smoothstep(.56, .70, n3) * .22 + smoothstep(.69, .74, n4) * .55) + smoothstep(.03, 0., abs(d + (n1 - .5) * .5 - .78)) * .16; }
        else if (k == 13) { // where the van backed in
          float X = (q.x * .5 + .5), c = q.y * vE.z - X * X * 2.3, s = abs(c) - .8, m = q.x * 6.; float wide = smoothstep(.17, .13, abs(s)), lug = smoothstep(.35, .5, abs(fract(m * 3.1 + abs(s) * 5. * sign(s)) - .5)), n = texture2D(uNoise, vec2(m, c) * .11).r;
          a = wide * (.45 + .55 * lug) * smoothstep(0., .12, X) * smoothstep(1., .55, X) * smoothstep(.25, .6, n); }
        else a = smoothstep(1.05, .8, abs(q.x)) * smoothstep(1.02, .94, abs(q.y));
        if (a < .004) discard; gl_FragColor = vec4(vC.rgb * a, a * vC.a); }` })
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; parent.add(this.mesh)
  }
  begin() { this.n = 0 }
  put(x, y, z, r, k, c, a = 0, turn = 0, r2 = r, extra = 0) { const n = this.n; if (n >= this.cap) return; this.n++; const q = n * 4, { mP, mC, mE } = this.o; mP.array.set([x, y, z, r], q); mC.array.set([c[0], c[1], c[2], a], q); mE.array.set([turn, k, r2, extra], q) }
  // marks that live for a while: fade out, may grow
  add(o) { if (this.list.length > this.cap * .5) this.list.shift(); o.T = o.t; this.list.push(o) }
  end(dt) { let n = 0; for (const p of this.list) { p.t -= dt; if (p.t <= 0) continue; p.r += (p.g || 0) * dt; const f = min(1, p.t / p.T * (p.hold || 1)); this.put(p.x, p.y, p.z, p.r, p.k, [p.c[0] * f, p.c[1] * f, p.c[2] * f], (p.a || 0) * f, p.turn || 0, p.r2 || p.r, p.e || 0); this.list[n++] = p } this.list.length = n; flush(this.g, this.o, this.n) }
}

// glowing lines between two points: zaps, tracers, wires
export class Bolts {
  constructor(parent, cap) {
    this.cap = cap; this.list = []; const [g, o] = quad(cap, ['bA', 'bB', 'bC']); this.g = g; this.o = o
    const m = new THREE.ShaderMaterial({ ...blend, side: THREE.DoubleSide, vertexShader: 'attribute vec4 bA, bB, bC; varying vec2 q; varying vec4 vC; void main(){ q = position.xy; vC = bC; vec4 a = modelViewMatrix * vec4(bA.xyz, 1.), b = modelViewMatrix * vec4(bB.xyz, 1.); vec2 d = normalize(b.xy - a.xy + 1e-5); vec4 v = mix(a, b, position.x * .5 + .5); v.xy += vec2(-d.y, d.x) * position.y * bA.w; gl_Position = projectionMatrix * v; }', fragmentShader: 'varying vec2 q; varying vec4 vC; void main(){ float a = max(1. - abs(q.y), 0.); a = a * a * .6 + smoothstep(.72, .92, a) * 1.6; gl_FragColor = vec4(vC.rgb * a, 0.); }' })
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; parent.add(this.mesh)
  }
  // a crooked path through points
  zap(pts, c, w = .11, t = .2) { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = max(2, Math.round(l / .38)); let p = a; for (let k = 1; k <= n; k++) { const u = k / n, j = k < n ? .17 : 0, q = [a[0] + (b[0] - a[0]) * u + (Math.random() - .5) * 2 * j, a[1] + (b[1] - a[1]) * u + (Math.random() - .3) * 2 * j, a[2] + (b[2] - a[2]) * u + (Math.random() - .5) * 2 * j]; this.add({ a: p, b: q, c, w, t }); p = q } } }
  add(o) { if (this.list.length >= this.cap) this.list.shift(); o.T = o.t; this.list.push(o) }
  update(dt) { let n = 0; const { bA, bB, bC } = this.o; for (const p of this.list) { p.t -= dt; if (p.t <= 0) continue; const f = p.t / p.T, q = n * 4; bA.array.set([...p.a, p.w * (.4 + .6 * f)], q); bB.array.set([...p.b, 0], q); bC.array.set([p.c[0] * f, p.c[1] * f, p.c[2] * f, 0], q); this.list[n++] = p } this.list.length = n; flush(this.g, this.o, n) }
}
