// The lake and the creek.
import * as THREE from 'three';
import { HALF, STEP, N, LAKE } from './map.js';
import { U, ATMOS } from './sky.js';

const FRAG = `varying vec3 vW; varying vec2 vF; varying vec4 vR; ${ATMOS}
uniform highp sampler2D uH; uniform sampler2D uRef; uniform float uHasRef, uFlow; uniform vec3 uRipple;
float depthAt(vec2 p){ vec2 q = (p + ${HALF}.) / ${STEP}.; ivec2 i = ivec2(q); vec2 f = fract(q); float a = texelFetch(uH, i, 0).r, b = texelFetch(uH, i + ivec2(1, 0), 0).r, c = texelFetch(uH, i + ivec2(0, 1), 0).r, d = texelFetch(uH, i + ivec2(1, 1), 0).r; return vW.y - mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
void main(){
  vec3 V = normalize(vW - cameraPosition); float L = length(vW - cameraPosition), t = uTime; vec2 p = vW.xz;
  vec2 w; if (uFlow > .5) { vec2 q = vec2(vF.x, vF.y - t * 1.9); w = (texture2D(uNoise, q * vec2(.16, .07)).rg - .5) * 1.3 + (texture2D(uNoise, q * vec2(.5, .22) + .3).rg - .5) * .8; }
  else { w = (texture2D(uNoise, p * .013 + t * vec2(.0035, .002)).rg - .5) * .8 + (texture2D(uNoise, p * .047 - t * vec2(.006, -.004)).rg - .5) * .6 + (texture2D(uNoise, p * .19 + t * vec2(.014, .011)).rg - .5) * .45 * (1. - smoothstep(20., 160., L)); w *= .10 + .22 * smoothstep(.35, .75, texture2D(uNoise, p * .0045 + t * .0008).r); }
  float D = depthAt(p); vec3 n = normalize(vec3(-w.x, 1.6, -w.y)); float fr = .025 + .975 * pow(1. - max(dot(-V, n), 0.), 5.);
  vec3 r = reflect(V, n); r.y = abs(r.y) + .01; vec3 sky = skyBase(normalize(r)); if (uHasRef > .5) { vec2 uv = vR.xy / vR.w * .5 + .5; vec4 c = texture2D(uRef, clamp(uv + n.xz * vec2(.16, .30) / (1. + L * .012), .002, .998)); sky = c.rgb; }
  vec3 deep = mix(vec3(.010, .052, .066), uHaze * .12, .22) * (.25 + .75 * clamp(uSunCol.r * .8 * (1. - uNight) + .12, 0., 1.)), sh = mix(vec3(.16, .15, .085), vec3(.05, .17, .15), smoothstep(.2, 1.4, D)) * mix(.12, 1., 1. - uNight);
  vec3 c = mix(sh, deep, 1. - exp(-max(D, 0.) * .75)); c = mix(c, sky, clamp(fr, 0., 1.));
  float sp = pow(max(dot(normalize(reflect(V, normalize(vec3(-w.x * 1.8, 1.6, -w.y * 1.8)))), uSun), 0.), 420.); c += uSunCol * sp * 9. * (1. - uNight);
  float e = D + (texture2D(uNoise, p * .11 + t * .01).r - .5) * .28; float foam = uFlow > .5 ? smoothstep(.62, .82, texture2D(uNoise, vec2(vF.x * .3, vF.y * .12 - t * .24)).r + smoothstep(.35, .02, D) * .35) * .55 : smoothstep(.12, .02, abs(e - .10)) * .22; c = mix(c, (uHor * .8 + uSunCol * .25) * mix(1., .2, uNight), foam);
  gl_FragColor = vec4(atmosphere(c, vW), smoothstep(.0, .16, D));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const VERT = 'attribute vec2 flow; varying vec3 vW; varying vec2 vF; varying vec4 vR; uniform mat4 uRefM; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vF = flow; vR = uRefM * w; gl_Position = projectionMatrix * viewMatrix * w; }';

export class Water {
  constructor(M, land, tier) {
    this.group = new THREE.Group(); this.u = { uH: { value: land.height }, uRef: { value: null }, uHasRef: { value: 0 }, uRefM: { value: new THREE.Matrix4() }, uRipple: { value: new THREE.Vector3() } };
    const mk = f => new THREE.ShaderMaterial({ transparent: true, uniforms: { ...U, ...this.u, uFlow: { value: f }, uHasRef: f ? { value: 0 } : this.u.uHasRef }, vertexShader: VERT, fragmentShader: FRAG });
    const g = new THREE.PlaneGeometry(620, 440, 1, 1).rotateX(-Math.PI / 2); g.setAttribute('flow', new THREE.BufferAttribute(new Float32Array(8), 2)); this.lake = new THREE.Mesh(g, mk(0)); this.lake.position.set(LAKE.x + 20, 0, LAKE.z); this.lake.renderOrder = 3; this.group.add(this.lake);
    const C = M.creek, p = [], f = [], ix = []; let s = 0; for (let i = 0; i < C.x.length; i++) { const a = Math.max(0, i - 1), b = Math.min(C.x.length - 1, i + 1), dx = C.x[b] - C.x[a], dz = C.z[b] - C.z[a], l = Math.hypot(dx, dz); if (i) s += Math.hypot(C.x[i] - C.x[i - 1], C.z[i] - C.z[i - 1]); for (const o of [-6, 0, 6]) { p.push(C.x[i] - dz / l * o, C.y[i] - .42 * (C.y[i] > .5 ? 1 : 0), C.z[i] + dx / l * o); f.push(o, s); } if (i) for (let k = 0; k < 2; k++) { const q = (i - 1) * 3 + k; ix.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); } }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); cg.setAttribute('flow', new THREE.Float32BufferAttribute(f, 2)); cg.setIndex(ix); const cm = mk(1); cm.side = THREE.DoubleSide; this.creek = new THREE.Mesh(cg, cm); this.creek.renderOrder = 3; this.group.add(this.creek);
    if (tier.reflect) { this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 }); this.cam = new THREE.PerspectiveCamera(); this.cam.layers.set(1); this.u.uRef.value = this.rt.texture; this.scale = tier.reflect; this.box = new THREE.Box3(new THREE.Vector3(-380, -1, -130), new THREE.Vector3(140, 1, 215)); this.fr = new THREE.Frustum(); this.m = new THREE.Matrix4(); }
  }
  reflect(renderer, scene, cam, w, h) {
    if (!this.rt) return; const c = this.cam; this.u.uHasRef.value = 0; this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.m); if (cam.position.y < .2 || !this.fr.intersectsBox(this.box) || this.box.distanceToPoint(cam.position) > 420) return;
    const W = Math.max(2, w * this.scale | 0), H = Math.max(2, h * this.scale | 0); if (this.rt.width !== W || this.rt.height !== H) this.rt.setSize(W, H);
    // mirror the camera in the plane y = 0, and clip everything under it
    const e = cam.matrixWorld.elements, X = new THREE.Vector3(e[0], -e[1], e[2]), Y = new THREE.Vector3(-e[4], e[5], -e[6]), Z = new THREE.Vector3(e[8], -e[9], e[10]);
    c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false; X.negate(); c.matrixWorld.makeBasis(X, Y.negate().multiplyScalar(-1), Z); { const y = new THREE.Vector3().crossVectors(Z, X); c.matrixWorld.makeBasis(X, y, Z); } c.matrixWorld.setPosition(cam.position.x, -cam.position.y, cam.position.z); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrix.elements[8] *= -1; /* the mirror flips left and right, so an off-centre lens flips too */ c.near = cam.near; c.far = cam.far;
    this.u.uRefM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    const P = new THREE.Plane(new THREE.Vector3(0, 1, 0), .12).applyMatrix4(c.matrixWorldInverse), v = new THREE.Vector4(P.normal.x, P.normal.y, P.normal.z, P.constant), pe = c.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(v.x) + pe[8]) / pe[0], (Math.sign(v.y) + pe[9]) / pe[5], -1, (1 + pe[10]) / pe[14]); v.multiplyScalar(2 / v.dot(q)); pe[2] = v.x; pe[6] = v.y; pe[10] = v.z + 1; pe[14] = v.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const vis = this.group.visible, sh = renderer.shadowMap.autoUpdate; this.group.visible = false; renderer.shadowMap.autoUpdate = false; const old = renderer.getRenderTarget(); renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(old); this.group.visible = vis; renderer.shadowMap.autoUpdate = sh; this.u.uHasRef.value = 1;
  }
}
