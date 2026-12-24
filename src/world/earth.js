import * as THREE from 'three';
import { geoEquirectangular, geoPath } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import { R, toVec } from './geo.js';
import { noise, out } from './noise.glsl.js';

const image = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
function flat(w, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = w / 2;
  const x = c.getContext('2d', { willReadFrequently: w <= 2048 }); draw(x, w, w / 2); return c;
}
function sampler(canvas) {
  const w = canvas.width, h = canvas.height, d = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  return (lng, lat, ch = 0) => {
    const x = Math.min(w - 1, Math.floor((((lng + 540) % 360) / 360) * w)), y = Math.max(0, Math.min(h - 1, Math.floor(((90 - lat) / 180) * h)));
    return d[(y * w + x) * 4 + ch] / 255;
  };
}

export async function createEarth({ high, maxTexture }) {
  const [topo, day, night, height] = await Promise.all([
    fetch('/world-50m.json').then((r) => r.json()), image('/earth/day.jpg'), image('/earth/night.jpg'), image('/earth/height.jpg')]);
  const landShape = feature(topo, topo.objects.land);
  const drawLand = (x, w, h) => {
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.beginPath();
    geoPath(geoEquirectangular().scale(w / (2 * Math.PI)).translate([w / 2, h / 2]).precision(0.05), x)(landShape); x.fill();
  };
  const tex = (src, srgb, format) => {
    const t = new THREE.Texture(src); t.anisotropy = high ? 8 : 2; t.wrapS = THREE.RepeatWrapping;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (format) t.format = format; t.needsUpdate = true; return t;
  };
  const u = {
    uLand: { value: tex(flat(Math.min(high ? 8192 : 4096, maxTexture), drawLand), false, THREE.RedFormat) },
    uTopo: { value: tex(height) }, uDay: { value: tex(day, true) }, uNight: { value: tex(night, true) },
    uSun: { value: new THREE.Vector3(1, 0, 0) }, uKey: { value: new THREE.Vector3(0, 1, 0) }, uTime: { value: 0 }, uDrift: { value: new THREE.Vector3() },
    uSanta: { value: new THREE.Vector3() }, uGlow: { value: 1 },
  };
  const defines = { OCT: high ? 5 : 3 };
  const vertexShader = 'varying vec3 vPos; varying vec2 vUv; void main(){ vPos=position; vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';

  const group = new THREE.Group();
  const ground = new THREE.Mesh(new THREE.SphereGeometry(R, 384, 192), new THREE.ShaderMaterial({ defines, uniforms: u, vertexShader, fragmentShader: /* glsl */`
    varying vec3 vPos; varying vec2 vUv;
    uniform sampler2D uLand,uTopo,uDay,uNight; uniform vec3 uSun,uKey,uSanta; uniform float uTime,uGlow;
    ${noise}
    void main(){
      vec3 N=normalize(vPos), V=normalize(cameraPosition-vPos);
      float d=distance(cameraPosition,vPos), alt=length(cameraPosition)-${R}.;
      float near=1.-smoothstep(14.,70.,d), close=1.-smoothstep(4.,16.,d);
      float lat=degrees(asin(clamp(N.y,-1.,1.)));
      float n1=fbm(vPos*.3), n2=near>0.?mix(.5,fbm(vPos*1.9),near):.5, n3=close>0.?mix(.5,vnoise(vPos*17.),close):.5;
      vec2 uv=vUv+(vec2(n2,n1)-.5)*.0007*near;
      float m=texture2D(uLand,uv).r, w=clamp(fwidth(m),.04,.5), land=smoothstep(.5-w,.5+w,m);
      vec2 tx=vec2(.5/2048.,.5/1024.)*1.3; float elev=(texture2D(uTopo,uv+tx).r+texture2D(uTopo,uv-tx).r+texture2D(uTopo,uv+vec2(tx.x,-tx.y)).r+texture2D(uTopo,uv+vec2(-tx.x,tx.y)).r)*.25;

      vec3 marble=texture2D(uDay,uv).rgb;
      marble=pow(marble,vec3(.8))*1.35;
      float snowy=smoothstep(30.,46.,lat+(n1-.5)*22.+elev*30.)+smoothstep(-58.,-64.,lat)+smoothstep(.42,.6,elev+(n2-.5)*.25);
      snowy=clamp(snowy,0.,1.);
      vec3 snow=mix(vec3(.72,.82,.96),vec3(.97,.99,1.),n2*.7+n3*.45);
      float woods=smoothstep(.02,.1,marble.g-marble.r*.82)*smoothstep(.42,.62,n2+.08);
      vec3 landC=mix(marble*(.75+.5*n2),snow,snowy*.92);
      landC=mix(landC,mix(vec3(.07,.2,.13),vec3(.3,.45,.45),snowy),woods*.5*near);

      // pack ice, open water and a frozen shoreline
      float ice=smoothstep(74.,80.,lat+(n1-.5)*16.)+smoothstep(-66.,-71.,lat+(n1-.5)*8.); ice=clamp(ice,0.,1.);
      float shore=smoothstep(.06,.5,m)*(1.-land)*near;
      vec3 sea=mix(vec3(.015,.1,.26),vec3(.03,.2,.42),n1*.8+shore);
      float cracks=smoothstep(.47,.5,n2)*smoothstep(.55,.5,n2);
      sea=mix(sea,mix(vec3(.8,.9,1.),vec3(.2,.45,.7),cracks*.7*near),ice);
      vec3 base=mix(sea,landC,land);

      // relief from the height map plus fine procedural bumps
      float hgt=land*(elev*mix(2.6,1.5,near)+(n2-.5)*(.12+elev*1.5)+(n3-.5)*.035)+(1.-land)*(1.-ice)*(vnoise(vPos*7.+uTime*.35)-.5)*.05*close;
      vec3 px=dFdx(vPos),py=dFdy(vPos),r1=cross(py,N),r2=cross(N,px); float det=dot(px,r1);
      vec3 g=sign(det)*(dFdx(hgt)*r1+dFdy(hgt)*r2), n=normalize(abs(det)*N-g*1.1);

      float sd=dot(N,uSun), dayF=smoothstep(-.14,.16,sd);
      vec3 nightL=vec3(.13,.21,.44)+vec3(.36,.5,.86)*max(dot(n,uKey),0.);
      vec3 dayL=vec3(.16,.2,.3)+vec3(1.12,1.04,.92)*max(dot(n,uSun)*1.2,0.);
      vec3 c=base*mix(nightL,dayL,dayF);
      c+=vec3(1.,.42,.16)*exp(-pow((sd-.01)/.07,2.))*.16;

      float spec=pow(max(dot(reflect(-mix(uKey,uSun,dayF),n),V),0.),90.)*(1.-land)*(1.-ice);
      c+=vec3(.6,.76,1.)*spec*.7;

      vec3 city=texture2D(uNight,uv).rgb; float lum=max(0.,max(city.r,city.g)-.09);
      float speck=mix(1.,smoothstep(.45,.85,vnoise(vPos*22.))*2.4,close);
      c+=vec3(1.,.66,.28)*lum*2.6*speck*(1.-dayF)*uGlow;

      // Santa's own light on the ground below him
      float sl=distance(vPos,uSanta); c+=base*vec3(1.,.62,.28)*exp(-sl*sl*.22)*.9;

      float f=pow(clamp(1.-dot(N,V),0.,1.),3.);
      float haze=f*max(smoothstep(alt*2.,alt*9.+4.,d),smoothstep(20.,90.,alt)*.85);
      c=mix(c,mix(mix(vec3(.05,.13,.38),vec3(.12,.27,.62),smoothstep(10.,90.,alt)),vec3(.5,.74,1.),dayF),clamp(haze,0.,.9));
      gl_FragColor=vec4(c,1.); ${out}
    }` }));
  group.add(ground);

  const clouds = new THREE.Mesh(new THREE.SphereGeometry(R + 0.85, 256, 128), new THREE.ShaderMaterial({ defines, uniforms: u, vertexShader, transparent: true, depthWrite: false, fragmentShader: /* glsl */`
    varying vec3 vPos; uniform vec3 uSun,uDrift,uKey; uniform float uTime;
    ${noise}
    void main(){
      vec3 N=normalize(vPos), V=normalize(cameraPosition-vPos); float d=distance(cameraPosition,vPos), alt=length(cameraPosition)-${R}.;
      float big=fbm(vPos*.075+vec3(uTime*.004,0.,3.));
      float near=1.-smoothstep(25.,80.,d);
      float fine=mix(fbm(vPos*.32+uTime*.01),fbm(vPos*.62-uDrift*.62),near);
      float a=smoothstep(.5,.78,big*.62+fine*.48);
      a*=mix(.62,.36,near)*smoothstep(.4,2.6,d);
      float g=max(dot(N,V),0.); a*=mix(1.,smoothstep(.02,.25,g),near);
      float dayF=smoothstep(-.14,.16,dot(N,uSun));
      vec3 c=mix(vec3(.34,.47,.82)*(.5+.6*fine),vec3(1.),dayF);
      gl_FragColor=vec4(c,a); ${out}
    }` }));
  clouds.renderOrder = 2;
  group.add(clouds);

  const air = new THREE.Mesh(new THREE.SphereGeometry(R * 1.3, 96, 64), new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader, fragmentShader: /* glsl */`
    varying vec3 vPos; uniform vec3 uSun;
    void main(){
      vec3 dir=normalize(vPos-cameraPosition); float t=-dot(cameraPosition,dir), l=length(cameraPosition);
      float b=t>0.?sqrt(max(l*l-t*t,0.)):l; vec3 q=normalize(t>0.?cameraPosition+dir*t:cameraPosition);
      float far=smoothstep(10.,120.,l-${R}.);
      float g=exp(-max(b-${R}.,0.)/mix(5.,4.2,far)); float day=smoothstep(-.35,.4,dot(q,uSun));
      gl_FragColor=vec4(mix(mix(vec3(.05,.12,.36),vec3(.12,.27,.62),far),vec3(.42,.7,1.),day)*g*mix(1.,.85,far),1.); ${out}
    }` }));
  air.renderOrder = -1;
  group.add(air);

  // country borders as crisp hairlines at any zoom
  const bp = [];
  const a = new THREE.Vector3();
  for (const line of mesh(topo, topo.objects.countries, (x, y) => x !== y).coordinates)
    for (let i = 1; i < line.length; i++) { bp.push(...toVec(...line[i - 1], R + 0.03, a).toArray(), ...toVec(...line[i], R + 0.03, a).toArray()); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
  const borders = new THREE.LineSegments(bg, new THREE.LineBasicMaterial({ color: '#8fb4ff', transparent: true, opacity: 0.3, depthWrite: false, fog: false }));
  group.add(borders);

  return {
    group, uniforms: u, borders,
    land: sampler(flat(2048, drawLand)),
    height: sampler(flat(1024, (x, w, h) => x.drawImage(height, 0, 0, w, h))),
    day: sampler(flat(1024, (x, w, h) => x.drawImage(day, 0, 0, w, h))),
  };
}
