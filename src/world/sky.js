import * as THREE from 'three';
import { R, toVec } from './geo.js';
import { noise, out } from './noise.glsl.js';

export function createSky(uniforms, high) {
  const group = new THREE.Group();
  const n = high ? 5000 : 2200, p = new Float32Array(n * 3), s = new Float32Array(n), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { v.randomDirection().multiplyScalar(900).toArray(p, i * 3); s[i] = Math.random() ** 5 * 3.2 + 0.7; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('size', new THREE.BufferAttribute(s, 1));
  const stars = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uTime: uniforms.uTime, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float size; uniform float uTime,uPx; varying float a; void main(){ a=.6+.4*sin(uTime*(1.+size)+position.x); gl_PointSize=size*uPx*1.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.85,.92,1.)*a*smoothstep(.5,.1,d),1.); ${out} }` }));
  stars.renderOrder = -3; group.add(stars);

  const moon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ defines: { OCT: 4 }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 q; ${noise} void main(){ float r=length(q)*2.6; float disc=smoothstep(1.,.97,r);
      float z=sqrt(max(0.,1.-r*r)); vec3 n=vec3(q*2.6,z); float sea=smoothstep(.42,.62,fbm(n*1.7+4.)); float cr=fbm(n*7.);
      vec3 c=mix(vec3(1.,.97,.88),vec3(.62,.65,.74),sea*.7)*(.82+.32*cr); float glow=exp(-max(r-1.,0.)*3.2)*.42*(1.-smoothstep(1.8,2.6,r));
      gl_FragColor=vec4(mix(vec3(.66,.78,1.),c*1.25,disc),max(disc,glow)); ${out} }` }));
  moon.scale.setScalar(230); moon.renderOrder = -2; group.add(moon);

  // aurora: a few wavering curtains around the Arctic
  const pos = [], uv = [], idx = [], a = new THREE.Vector3();
  for (let c = 0; c < 3; c++) {
    const N = 260, base = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const l = (i / N) * 360 - 180, lat = 66 + c * 4.2 + Math.sin(i * 0.145 + c) * 2.4 + Math.sin(i * 0.34 + c * 2) * 0.9;
      for (const h of [0, 1]) { toVec(l, lat, R + 1.6 + h * (4.4 + c), a); pos.push(a.x, a.y, a.z); uv.push(i / N, h); }
      if (i < N) { const k = base + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
  }
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ag.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); ag.setIndex(idx);
  const aurora = new THREE.Mesh(ag, new THREE.ShaderMaterial({ defines: { OCT: 3 }, uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; varying vec3 vPos; void main(){ vUv=uv; vPos=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vUv; varying vec3 vPos; uniform float uTime; uniform vec3 uSun; ${noise}
      void main(){ float x=vUv.x*90.; float band=fbm(vec3(x*.35,uTime*.09,1.)); float ray=vnoise(vec3(x*7.,uTime*.5,2.));
      float a=smoothstep(.36,.7,band)*(.45+.75*ray)*smoothstep(0.,.07,vUv.y)*pow(clamp(1.-vUv.y,0.,1.),1.7);
      a*=1.-smoothstep(-.1,.2,dot(normalize(vPos),uSun)); a*=smoothstep(1.,6.,distance(vPos,cameraPosition));
      vec3 c=mix(vec3(.12,1.,.55),vec3(.6,.25,1.),smoothstep(.12,.75,vUv.y)); gl_FragColor=vec4(c*a*.95,1.); ${out} }` }));
  aurora.renderOrder = 3; aurora.frustumCulled = false; group.add(aurora);
  return { group, stars, moon };
}
