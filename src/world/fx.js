import * as THREE from 'three';
import { R, part, merge } from './geo.js';
import { softDot } from './santa3d.js';
import { out } from './noise.glsl.js';

/** Gold dust that pours off the runners and hangs in the air. */
export function createSparkles(n) {
  const a = (k) => new THREE.BufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage);
  const g = new THREE.BufferGeometry(), pos = a(3), vel = a(3), info = a(2); info.array.fill(-99);
  g.setAttribute('position', pos); g.setAttribute('vel', vel); g.setAttribute('info', info);
  const u = { uTime: { value: 0 }, uH: { value: 800 } };
  const points = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 vel; attribute vec2 info; uniform float uTime,uH; varying float a; varying float k; void main(){ float age=(uTime-info.x)/3.2; k=info.y; a=age>0.&&age<1.?pow(1.-age,1.6)*(.55+.45*sin(uTime*18.+info.y*60.)):0.;
      vec4 p=modelViewMatrix*vec4(position+vel*age,1.); gl_Position=projectionMatrix*p; gl_PointSize=a>0.?clamp((.02+.045*k)*uH/-p.z,1.5,40.):0.; }`,
    fragmentShader: `varying float a; varying float k; void main(){ float d=length(gl_PointCoord-.5)*2.; float c=exp(-d*d*7.)*1.8+exp(-d*2.5)*.3*(1.-d); gl_FragColor=vec4(mix(vec3(1.,.45,.08),vec3(1.,.78,.36),k)*c*a*1.3,1.); ${out} }` }));
  points.frustumCulled = false; let i = 0;
  return { points, u, emit(p, v, t) { pos.setXYZ(i, p.x, p.y, p.z); vel.setXYZ(i, v.x, v.y, v.z); info.setXY(i, t, Math.random()); i = (i + 1) % n; pos.needsUpdate = vel.needsUpdate = info.needsUpdate = true; } };
}

/** Snow and mist rushing past, in Santa's own frame so it always streams backwards. */
export function createRush(n, size, alpha, speed) {
  const p = new Float32Array(n * 3); for (let i = 0; i < p.length; i++) p[i] = Math.random();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const u = { uTime: { value: 0 }, uH: { value: 800 }, uScale: { value: 1 }, uFade: { value: 1 } };
  const points = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime,uH,uScale; varying float a; void main(){ vec3 q=vec3((position.x-.5)*44.+sin(uTime+position.y*30.)*.5,fract(position.y-uTime*.035*(1.+position.x))*22.-8.,fract(position.z-uTime*${speed.toFixed(3)}*(.7+position.x*.6))*56.-28.);
      a=smoothstep(28.,18.,abs(q.z)); vec4 v=modelViewMatrix*vec4(q,1.); a*=smoothstep(.15,.9,-v.z); gl_Position=projectionMatrix*v; gl_PointSize=min(${size.toFixed(3)}*(.5+position.y)*uScale*uH/-v.z,300.); }`,
    fragmentShader: `uniform float uFade; varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(.88,.94,1.,a*uFade*${alpha.toFixed(3)}*smoothstep(1.,.1,d)); ${out} }` }));
  points.frustumCulled = false; return { points, u };
}

/** Presents on parachutes. */
export function createGifts() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide, fog: false });
  const kinds = [['#e8323a', '#ffffff'], ['#2fa466', '#ffc23d'], ['#3f7fe0', '#ffffff'], ['#ffc23d', '#e8323a']].map(([a, b]) => merge([
    part(new THREE.BoxGeometry(1, 1, 1), a), part(new THREE.BoxGeometry(1.03, 1.03, 0.2), b), part(new THREE.BoxGeometry(0.2, 1.03, 1.03), b),
    part(new THREE.TorusGeometry(0.2, 0.06, 6, 12), b, [0.17, 0.62, 0]), part(new THREE.TorusGeometry(0.2, 0.06, 6, 12), b, [-0.17, 0.62, 0]),
    ...Array.from({ length: 8 }, (_, i) => part(new THREE.SphereGeometry(1.35, 4, 7, (i * Math.PI) / 4, Math.PI / 4, 0, 1.35), i % 2 ? '#ffffff' : a, [0, 2.1, 0])),
    ...[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, z]) => { const g = new THREE.CylinderGeometry(0.02, 0.02, 2.25, 4); g.rotateZ(-0.27 * x); g.rotateX(0.27 * z); return part(g, '#ffffff', [0.66 * x, 1.45, 0.66 * z]); })]));
  const group = new THREE.Group(), pool = Array.from({ length: 16 }, (_, i) => { const m = new THREE.Mesh(kinds[i % 4], mat); m.visible = false; group.add(m); return m; });
  const up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(); let next = 0;
  return { group,
    drop(p) { const m = pool[next++ % pool.length]; m.t = 0; m.from = p.clone(); m.seed = Math.random() * 9; m.visible = true; },
    update(dt, scale) { for (const m of pool) if (m.visible) {
      m.t += dt; const r0 = m.from.length(), r = r0 - m.t * 0.36; up.copy(m.from).normalize();
      if (r < R + 0.05 || m.t > 9) { m.visible = false; continue; }
      m.position.copy(up).multiplyScalar(r); m.quaternion.setFromUnitVectors(Y, up).multiply(q.setFromAxisAngle(Y, m.seed + m.t * 0.7)).multiply(q.setFromAxisAngle(up.set(1, 0, 0), Math.sin(m.t * 2.6 + m.seed) * 0.22));
      m.scale.setScalar(0.105 * Math.min(1, m.t * 3, (r - R) * 6) * Math.min(scale, 3)); } } };
}

export function createShadow() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: softDot(), color: '#04102c', transparent: true, opacity: 0.5, depthWrite: false, fog: false }));
  m.renderOrder = 1; return m;
}
