// Light spill, film response and a gentle grade.
import * as THREE from 'three';
import { LINES } from '../van/van.js';
const V = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const quad = f => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 u; uniform sampler2D a; uniform vec2 px;' + f, uniforms: { a: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, depthTest: false, depthWrite: false });
export class Post {
  constructor(r, tier) {
    this.r = r; this.hdr = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: tier.msaa }); this.L = [0, 1, 2, 3, 4, 5].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.mesh.frustumCulled = false; this.scene.add(this.mesh);
    this.down = quad(`uniform float k; void main(){ vec3 c = texture2D(a, u).rgb * 4.; c += texture2D(a, u + px).rgb + texture2D(a, u - px).rgb + texture2D(a, u + vec2(px.x, -px.y)).rgb + texture2D(a, u + vec2(-px.x, px.y)).rgb; c /= 8.; c = min(max(c, vec3(0.)), vec3(24.)); if (k > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.75, 1.9, l); c /= 1. + l * .06; } gl_FragColor = vec4(c, 1.); }`);
    this.up = quad(`uniform sampler2D b; void main(){ vec3 c = texture2D(a, u + vec2(px.x, 0.)).rgb + texture2D(a, u - vec2(px.x, 0.)).rgb + texture2D(a, u + vec2(0., px.y)).rgb + texture2D(a, u - vec2(0., px.y)).rgb; c = c * 2. + texture2D(a, u + px).rgb + texture2D(a, u - px).rgb + texture2D(a, u + vec2(px.x, -px.y)).rgb + texture2D(a, u + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(c / 12. * .92 + texture2D(b, u).rgb, 1.); }`);
    this.out = new THREE.ShaderMaterial({ vertexShader: V, depthTest: false, depthWrite: false, uniforms: { a: { value: null }, b: { value: null }, uE: { value: 1 }, uB: { value: .055 }, uV: { value: .30 }, uT: { value: 0 }, uFade: { value: 0 }, uAsp: { value: 1.7 }, ln: { value: null }, lpx: { value: new THREE.Vector2() }, uLine: { value: 0 }, uLineC: { value: new THREE.Color('#dff0ff') }, uFillC: { value: new THREE.Color('#9fc4de') }, uFill: { value: .10 }, uWash: { value: 0 }, uPaper: { value: new THREE.Color() } },
      fragmentShader: `varying vec2 u; uniform sampler2D a, b; uniform float uE, uB, uV, uT, uFade, uAsp, uLine, uFill; uniform sampler2D ln; uniform vec2 lpx; uniform vec3 uLineC, uFillC, uPaper; uniform float uWash;
        // how sharply the surface turns or drops away across this point
        float bend(vec4 p, vec4 q){ if (q.a < .1) return p.a > .9 ? 1. : 0.; if (p.a < .9 && q.a < .9) return 0.; if (min(p.a, q.a) < .9) return p.a > .9 ? smoothstep(.0, .004, q.z - p.z) : 0.; vec2 d = p.xy - q.xy; return clamp(smoothstep(.16, .62, length(d)) + smoothstep(1., 2.2, abs(p.z - q.z) / max(p.z, .05) / (.005 + .05 * pow(1. - sqrt(max(0., 1. - dot(p.xy, p.xy))), 2.))), 0., 1.); }
        vec2 inked(vec2 p){ vec4 c = texture2D(ln, p); float e = 0.; vec2 o = lpx * .5; e = max(e, bend(c, texture2D(ln, p + vec2(o.x, 0.)))); e = max(e, bend(c, texture2D(ln, p - vec2(o.x, 0.)))); e = max(e, bend(c, texture2D(ln, p + vec2(0., o.y)))); e = max(e, bend(c, texture2D(ln, p - vec2(0., o.y))));
          float face = c.a > .9 ? 1. - sqrt(max(0., 1. - dot(c.xy, c.xy))) : 0.; return vec2(e, c.a > .9 ? .35 + .65 * face * face : 0.); }
        vec3 agx(vec3 v){ v = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104) * v; v = clamp((log2(max(v, vec3(1e-7))) + 12.47393) / 16.5, 0., 1.); vec3 x2 = v * v, x4 = x2 * x2; v = 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + .4298 * x2 + .1191 * v - .00232;
          float l = dot(v, vec3(.2126, .7152, .0722)); v = pow(max(v, vec3(0.)), vec3(1.26)) * 1.03; v = l * 0. + mix(vec3(dot(v, vec3(.2126, .7152, .0722))), v, 1.34);
          return mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116) * v; }
        vec3 grade(vec3 c){ c = clamp(agx(c), 0., 1.); c = mix(c, c * c * (3. - 2. * c), .36); return c + mix(vec3(.004, .002, .014), vec3(.012, .005, -.010), dot(c, vec3(.3, .6, .1))); }
        void main(){ vec3 c = texture2D(a, u).rgb + texture2D(b, u).rgb * uB; vec2 q = (u - .5) * vec2(min(1., uAsp), min(1., 1. / uAsp)); float edge = smoothstep(.12, .62, dot(q, q) * 1.6); c = grade(c * (1. - uV * edge) * uE);
          if (uLine > .001) { vec2 h = lpx * .25, k = (inked(u + h) + inked(u - h) + inked(u + vec2(h.x, -h.y)) + inked(u + vec2(-h.x, h.y))) * .25; c = mix(c, uFillC, k.y * uFill * uLine); c = mix(c, uLineC, k.x * uLine); }
          if (uWash > 0.) c = mix(c, grade(uPaper * (1. - .06 * edge)), uWash); // a sheet of the studio's own paper over everything
          c += (fract(sin(dot(gl_FragCoord.xy + uT, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 170.; c = mix(c, vec3(.065, .058, .052), uFade); gl_FragColor = vec4(c, 1.); }` });
  }
  size(w, h) { this.hdr.setSize(w, h); let W = w, H = h; for (const t of this.L) { W = Math.max(2, W >> 1); H = Math.max(2, H >> 1); t.setSize(W, H); } this.out.uniforms.uAsp.value = w / h; }
  pass(m, t) { this.mesh.material = m; this.r.setRenderTarget(t); this.r.render(this.scene, this.cam); }
  render(scene, cam, target = null) {
    const r = this.r, L = this.L, on = this.out.uniforms.uLine.value > .001;
    if (on) { // the drawing layer, see Van.makeLines
      const w = this.hdr.width, h = this.hdr.height; this.lrt ??= new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); const k = w * h < 2.6e6 ? 2 : 1; if (this.lrt.width !== w * k || this.lrt.height !== h * k) this.lrt.setSize(w * k, h * k); const mask = cam.layers.mask, sh = r.shadowMap.autoUpdate, bg = scene.background; r.shadowMap.autoUpdate = false; scene.background = null; cam.layers.set(LINES); r.setClearColor(0, 0); r.setRenderTarget(this.lrt); r.clear(); r.render(scene, cam); cam.layers.mask = mask; r.shadowMap.autoUpdate = sh; scene.background = bg; this.out.uniforms.ln.value = this.lrt.texture; this.out.uniforms.lpx.value.set(1 / w, 1 / h);
    }
    r.setRenderTarget(this.hdr); r.clear(); r.render(scene, cam); let s = this.hdr;
    L.forEach((t, i) => { const u = this.down.uniforms; u.a.value = s.texture; u.px.value.set(1 / s.width, 1 / s.height); u.k.value = i ? 0 : 1; this.pass(this.down, t); s = t; });
    // walk back up, adding each step into a spare target of the same size
    this.U ??= L.slice(0, -1).map(t => new THREE.WebGLRenderTarget(t.width, t.height, { type: THREE.HalfFloatType, depthBuffer: false })); this.U.forEach((t, i) => { if (t.width !== L[i].width || t.height !== L[i].height) t.setSize(L[i].width, L[i].height); });
    let up = L[L.length - 1]; for (let i = L.length - 2; i >= 0; i--) { const u = this.up.uniforms; u.a.value = up.texture; u.b.value = L[i].texture; u.px.value.set(1 / up.width, 1 / up.height); this.pass(this.up, this.U[i]); up = this.U[i]; }
    const o = this.out.uniforms; o.a.value = this.hdr.texture; o.b.value = up.texture; this.pass(this.out, target); r.setRenderTarget(null);
  }
}
