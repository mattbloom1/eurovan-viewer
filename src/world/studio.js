// A paper-white studio for looking at the build: no valley, no ground, just the van, a soft light and its shadow.
import * as THREE from 'three';
import { U } from './sky.js';
const V3 = THREE.Vector3, UP = new V3(0, 1, 0);
export class Studio {
  constructor(E) { this.E = E; this.on = false; this.paper = new THREE.Color(3.1, 2.86, 2.42); E.post.out.uniforms.uPaper.value.copy(this.paper).multiplyScalar(1.05); } // with the little glow the empty studio gives itself
  make() {
    const E = this.E, dome = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { c: { value: this.paper } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 d; uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.); }' })); dome.renderOrder = -9; dome.frustumCulled = false;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 48).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: '#4a3a22', opacity: .34 })); floor.receiveShadow = true; floor.position.y = .004; floor.renderOrder = 1;
    this.group = new THREE.Group(); this.group.add(dome, floor); E.scene.add(this.group);
    // big soft boxes above and either side, over a pale floor: this is what the steel and glass see
    const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 d; float box(vec2 p, vec2 b, float s){ vec2 q = abs(p) - b; return 1. - smoothstep(0., s, max(q.x, q.y)); }
      void main(){ vec3 n = normalize(d); vec3 c = mix(vec3(.62, .57, .48), vec3(1.05, 1.03, .98), smoothstep(-.25, .5, n.y)); if (n.y > .1) { vec2 p = n.xz / n.y; c += vec3(3.2, 3.1, 2.9) * box(p - vec2(.5, .0), vec2(.34, 1.7), .22) + vec3(1.9, 1.95, 2.05) * box(p + vec2(.95, .1), vec2(.26, 1.5), .22); } c *= 1. - .35 * smoothstep(.55, 1., abs(n.z)) ; gl_FragColor = vec4(c, 1.); }` })));
    this.rt = E.sky.pmrem.fromScene(s, 0, .1, 20); this.group.visible = false;
  }
  set(on) {
    if (this.on === on) return; const E = this.E, R = E.van.root; if (!this.group) this.make(); this.on = on; this.group.visible = on; for (const o of [E.land.group, E.plants.group, E.grass.mesh, E.water.group, E.props.group, E.sky.mesh]) { if (on) { o.userData.was = o.visible; o.visible = false; } else o.visible = o.userData.was; }
    if (on) { this.q = R.quaternion.clone(); R.quaternion.setFromAxisAngle(UP, E.yaw || 0); R.updateMatrixWorld(true); this.group.position.copy(R.position); E.scene.environment = this.rt.texture; this.dir = new V3(-.62, 1.25, .55).normalize().applyQuaternion(R.quaternion); this.uB = E.post.out.uniforms.uB.value; E.post.out.uniforms.uB.value = .012; E.post.out.uniforms.uV.value = .06; }
    else { R.quaternion.copy(this.q); R.updateMatrixWorld(true); E.post.out.uniforms.uB.value = this.uB; E.post.out.uniforms.uV.value = .30; E.sky.hour = -1; E.sky.setHour(E.hour); E.sky.env(true); }
  }
  // the lights, set after the sky has had its say
  light() { const s = this.E.sky; s.dir = this.dir; s.sun.color.setRGB(1, .955, .87); s.sun.intensity = 2.5; s.fill.color.setRGB(1, .985, .95); s.fill.groundColor.setRGB(.62, .55, .44); s.fill.intensity = .7; s.exposure = 1; U.uNight.value = 0; s.hour = -1; }
}
