import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { R, toVec, toLngLat, smooth } from './geo.js';
import { createEarth } from './earth.js';
import { createSky } from './sky.js';
import { createLocal } from './local.js';
import { createSanta } from './santa3d.js';
import { createSparkles, createRush, createGifts, createShadow } from './fx.js';
import { out } from './noise.glsl.js';
import { sunPosition } from '../route.js';

const BULBS = ['#ff5a4e', '#ffc542', '#54d08a', '#ff9ec4'];
const V = () => new THREE.Vector3();
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (2 - 2 * x) ** 3 / 2);
// yaw 0 looks from behind; pitch is how far above; dist is in scene units
const SHOTS = [
  { yaw: 0.62, pitch: 0.3, dist: 4.3, spin: 0.012 }, { yaw: 1.62, pitch: 0.1, dist: 3.1, spin: 0.02 }, { yaw: 2.55, pitch: 0.17, dist: 3.5, spin: -0.02 },
  { yaw: 3.7, pitch: 0.62, dist: 6.4, spin: 0.015 }, { yaw: 4.75, pitch: 0.16, dist: 3.3, spin: 0.018 }, { yaw: 5.85, pitch: 0.24, dist: 3.5, spin: 0.022 },
];
const SHOT_SECONDS = 11, S = 0.2;

export async function createScene(canvas, labelsEl, { getState, onMode, calm }) {
  const small = matchMedia('(max-width: 899px), (pointer: coarse)').matches, high = !small;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !high, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.12; renderer.setClearColor('#050d24');
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#1f4596', 10, 40);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 2500);

  const earth = await createEarth({ high, maxTexture: renderer.capabilities.maxTextureSize });
  const U = earth.uniforms;
  const sky = createSky(U, high), local = createLocal(earth, high), santa = createSanta();
  const sparkles = createSparkles(high ? 900 : 350), snow = createRush(high ? 700 : 260, 0.075, 0.85, 0.32), mist = createRush(high ? 26 : 12, 7, 0.07, 0.42);
  const gifts = createGifts(), shadow = createShadow();
  santa.root.add(snow.points, mist.points);
  scene.add(earth.group, sky.group, local.group, santa.root, sparkles.points, gifts.group, shadow);
  scene.add(new THREE.HemisphereLight('#a9c2ff', '#3a4f9c', 1.55));
  const key = new THREE.DirectionalLight('#cfdcff', 2.1); scene.add(key, key.target);
  const rim = new THREE.DirectionalLight('#ffd9a8', 0.9); scene.add(rim, rim.target);

  // ---- post-processing: glow on bigger screens only
  let composer = null, bloom = null;
  if (high) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.55, 0.86);
    composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());
  }

  // ---- route
  const lineMat = (o) => new LineMaterial({ transparent: true, depthWrite: false, fog: false, ...o });
  const trailMat = lineMat({ color: '#ffd27a', linewidth: 2.2, opacity: 0.85 }), aheadMat = lineMat({ color: '#ffffff', linewidth: 2.4, opacity: 0.75, dashed: true, dashSize: 0.35, gapSize: 0.45 });
  let trail = null, ahead = null;
  const leg = new Line2(new LineGeometry(), trailMat); leg.frustumCulled = false; scene.add(leg);
  const arc = (a, b, outArr, lift = 0.34) => {
    const n = Math.max(1, Math.ceil(a.angleTo(b) / 0.03)), v = V(), ax = V().crossVectors(a, b); if (ax.lengthSq() < 1e-9) ax.set(0, 1, 0); ax.normalize(); const an = a.angleTo(b);
    for (let i = 0; i <= n; i++) { v.copy(a).applyAxisAngle(ax, (an * i) / n).setLength(R + lift); outArr.push(v.x, v.y, v.z); }
  };
  let bulbs = null, stopVec = [], drawn = '';
  function drawRoute(route, at, key) {
    drawn = key;
    stopVec = route.map((s) => toVec(s.lng, s.lat));
    for (const l of [trail, ahead]) if (l) { scene.remove(l); l.geometry.dispose(); }
    const make = (from, to, mat) => { const p = []; for (let i = from; i < to; i++) arc(stopVec[i], stopVec[i + 1], p); if (p.length < 6) return null; const l = new Line2(new LineGeometry().setPositions(p), mat); l.computeLineDistances(); l.frustumCulled = false; scene.add(l); return l; };
    trail = make(0, at, trailMat); ahead = make(at + 1, Math.min(route.length - 1, at + 9), aheadMat);
    local.setStops(route, at);
    if (bulbs) { scene.remove(bulbs); bulbs.geometry.dispose(); }
    const pos = [], col = [], lit = [], c = new THREE.Color(), v = V();
    route.forEach((s, i) => { if (s.home) return; v.copy(stopVec[i]).setLength(R + 0.86); pos.push(v.x, v.y, v.z); c.set(BULBS[i % 4]); col.push(c.r, c.g, c.b); lit.push(i <= at ? 1 : 0); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('lit', new THREE.Float32BufferAttribute(lit, 1));
    bulbs = new THREE.Points(g, bulbMat); bulbs.frustumCulled = false; bulbs.renderOrder = 4; scene.add(bulbs);
  }
  const bulbU = { uTime: U.uTime, uPx: { value: 1 }, uFar: { value: 0 } };
  const bulbMat = new THREE.ShaderMaterial({ uniforms: bulbU, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec3 color; attribute float lit; uniform float uTime,uPx,uFar; varying vec3 c; varying float l; void main(){ c=color*(.85+.3*sin(uTime*2.4+position.x*3.)); l=lit; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=(lit>.5?17.:6.5)*uPx*uFar; }',
    fragmentShader: `varying vec3 c; varying float l; void main(){ float d=length(gl_PointCoord-.5)*2.; if(l>.5){ float k=smoothstep(.36,.26,d); gl_FragColor=vec4(mix(c,vec3(1.),k*.35)*1.5,max(k,exp(-d*3.)*.55*(1.-d))); } else gl_FragColor=vec4(vec3(.82,.9,1.),smoothstep(1.,.75,d)*smoothstep(.4,.6,d)*.8); ${out} }` });

  // ---- labels
  const pool = Array.from({ length: 11 }, () => { const n = document.createElement('div'); n.className = 'label'; n.hidden = true; labelsEl.append(n); return n; });
  const pv = V(), cv = V();
  function drawLabels(st, W, H, mapness) {
    const { route, L, mine, mineAt } = st, want = [];
    if (mine) want.push([toVec(mine.lng, mine.lat, R, V()), mine.city, 'me']);
    if (L.next != null) want.push([stopVec[L.next], route[L.next].home ? 'North Pole' : route[L.next].city, 'next']);
    if (L.phase !== 'flying') want.push([stopVec[L.at], route[L.at].home ? 'North Pole' : route[L.at].city, 'here']);
    if (mapness < 0.5) { const near = []; stopVec.forEach((v, i) => { if (i !== L.next && i !== mineAt && !route[i].home) { const d = v.distanceTo(pos); if (d < 24) near.push([v, route[i].city, '', d]); } }); near.sort((a, b) => a[3] - b[3]); want.push(...near.slice(0, 8)); }
    else for (let i = L.at + 2; i < Math.min(route.length - 1, L.at + 5); i++) want.push([stopVec[i], route[i].city, '']);
    const taken = []; let n = 0;
    pv.copy(pos).project(camera); if (mapness < 0.5) taken.push([(pv.x / 2 + 0.5) * W - 150, (0.5 - pv.y / 2) * H - 70, 300, 120]);
    for (const [v, text, cls] of want) {
      if (n >= pool.length) break;
      cv.copy(v).setLength(R + (mapness < 0.5 ? 0.95 : 0.3));
      if (cv.dot(camera.position) < R * R * (mapness > 0.5 ? 1.02 : 0.998)) continue;
      pv.copy(cv).project(camera); if (pv.z > 1) continue;
      const x = (pv.x / 2 + 0.5) * W, y = (0.5 - pv.y / 2) * H, w = text.length * 9 + 24;
      if (x < 40 || x > W - 40 || y < 34 || y > H - (W < 900 ? 70 : 150) || (W >= 900 && (x < W * 0.42 || (x > W - 250 && y < 350)))) continue;
      const box = [x - w / 2, y - 36, w, 28]; if (taken.some((b) => box[0] < b[0] + b[2] && box[0] + w > b[0] && box[1] < b[1] + b[3] && box[1] + 28 > b[1])) continue;
      taken.push(box); const e = pool[n++]; e.hidden = false; if (e.textContent !== text) e.textContent = text; e.className = 'label ' + cls; e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-128%)`;
    }
    for (; n < pool.length; n++) pool[n].hidden = true;
  }

  // ---- motion
  const pos = V(), goal = V(), up = V(0, 1, 0), fwd = V(), want = V(), right = V(), tmp = V(), tmp2 = V(), ground = V(), basis = new THREE.Matrix4(), circle = V();
  let started = false, bank = 0, lift = 1.7, angle = 0, drop = 0, wasLanded = null;
  function fly(st, dt, clock) {
    const { L, route, speed } = st, landed = L.phase !== 'flying';
    toVec(L.pos[0], L.pos[1], R, ground);
    if (landed) {
      // he never hangs still: he circles the rooftops while the presents go down
      up.copy(ground).normalize(); if (wasLanded !== L.at) { tmp.copy(pos).addScaledVector(up, -pos.dot(up)); circle.copy(tmp.lengthSq() > 1e-4 ? tmp : tmp.set(1, 0.3, 0.2).cross(up)).normalize(); angle = 0; wasLanded = L.at; }
      angle += dt * 0.42;
      goal.copy(circle).applyAxisAngle(up, angle); goal.addScaledVector(up, -goal.dot(up)).normalize();
      want.crossVectors(up, goal).normalize(); goal.multiplyScalar(1.75).add(ground);
    } else {
      wasLanded = null; up.copy(ground).normalize(); toVec(route[L.next].lng, route[L.next].lat, R, tmp);
      want.copy(tmp).sub(ground); want.addScaledVector(up, -want.dot(up)); if (want.lengthSq() < 1e-8) want.copy(fwd); want.normalize();
      right.crossVectors(want, up); goal.copy(ground).addScaledVector(right, Math.sin(clock * 0.31) * 0.55); want.addScaledVector(right, Math.cos(clock * 0.31) * 0.22).normalize();
    }
    const hi = (landed ? 1.25 : 1.75) + Math.sin(clock * 0.47) * 0.16; lift += (hi - lift) * Math.min(1, dt * 0.8);
    goal.setLength(R + lift);
    const jump = !started || pos.distanceTo(goal) > 12;
    if (jump) { pos.copy(goal); fwd.copy(want); started = true; }
    else pos.lerp(goal, 1 - Math.exp(-dt * (speed > 1 ? 9 : 1.3)));
    up.copy(pos).normalize(); right.crossVectors(fwd, up);
    const turn = Math.atan2(want.dot(right), want.dot(fwd)), step = turn * (1 - Math.exp(-dt * (speed > 1 ? 6 : 1.5)));
    fwd.applyAxisAngle(up, -step).addScaledVector(up, -fwd.dot(up)).normalize();
    bank += (Math.max(-0.5, Math.min(0.5, (step / Math.max(dt, 0.004)) * 0.75)) - bank) * Math.min(1, dt * 2.5);
    if (landed && L.phase === 'landed' && speed === 1) { drop -= dt; if (drop < 0) { drop = 0.75; gifts.drop(tmp.copy(pos).addScaledVector(up, -0.05)); } }
    return landed;
  }

  // ---- camera
  let mode = calm() ? 'globe' : 'cinema', W = 1, H = 1, off = [0, 0];
  const ride = { ...SHOTS[0] }, map = { lng: 0, lat: 20, dist: 330, free: false };
  let shot = 0, shotT = 0, shotFrom = null, blend = 1; const fromP = V(), fromQ = new THREE.Quaternion(), fromUp = V(), camP = V(), camQ = new THREE.Quaternion(), look = V(), camUp = V();
  let mapDist = 330;
  function setMode(m) {
    if (m === mode && !map.free) return;
    if (m !== mode || map.free) { fromP.copy(camera.position); fromQ.copy(camera.quaternion); blend = 0; }
    if (m === 'ride' || m === 'cinema') { shotFrom = null; if (m === 'cinema') { shot = 0; shotT = 0; Object.assign(ride, SHOTS[0]); } }
    if (m === 'globe') mapDist = map.dist; if (m === 'home') mapDist = R + 17; map.free = false; mode = m; onMode(m);
  }
  const wrapA = (a) => ((((a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
  function place(st, dt) {
    if (mode === 'cinema') {
      shotT += dt; if (shotT > SHOT_SECONDS) { shotT = 0; shotFrom = { ...ride }; shot = (shot + 1) % SHOTS.length; }
      const T = SHOTS[shot], k = shotFrom ? ease(Math.min(1, shotT / 3.4)) : 1, y = T.yaw + T.spin * shotT * 2;
      const f = shotFrom ?? { yaw: y, pitch: T.pitch, dist: T.dist };
      ride.yaw = f.yaw + wrapA(y - f.yaw) * k; ride.pitch = f.pitch + (T.pitch - f.pitch) * k; ride.dist = f.dist + (T.dist - f.dist) * k;
    }
    if (mode === 'cinema' || mode === 'ride') {
      const zoom = W < 700 ? 1.45 : 1, d = ride.dist * zoom, cp = Math.cos(ride.pitch);
      right.crossVectors(fwd, up);
      camP.copy(pos).addScaledVector(fwd, -Math.cos(ride.yaw) * cp * d).addScaledVector(right, Math.sin(ride.yaw) * cp * d).addScaledVector(up, Math.sin(ride.pitch) * d + 0.12);
      if (camP.length() < R + 0.45) camP.setLength(R + 0.45);
      look.copy(pos).addScaledVector(up, 0.12); camUp.copy(up);
    } else {
      const target = mode === 'home' && st.mine ? [st.mine.lng, st.mine.lat] : toLngLat(pos);
      if (!map.free) { map.lng = target[0]; map.lat = Math.max(-60, Math.min(60, target[1] - (mode === 'globe' ? 8 : 0))); }
      const fit = mode === 'globe' ? Math.max(1, 1.05 / (W / H)) : 1;
      if (mode === 'home') { const h = mapDist - R; toVec(map.lng, map.lat - Math.min(13, 2 + h * 0.62), R + h * 0.8, camP); toVec(map.lng, map.lat, R, look); }
      else { toVec(map.lng, map.lat, R + (mapDist - R) * fit, camP); look.set(0, 0, 0); }
      camUp.set(0, 1, 0);
    }
    basis.lookAt(camP, look, camUp); camQ.setFromRotationMatrix(basis);
    if (blend < 1) {
      blend = Math.min(1, blend + dt / 2.2); const k = ease(blend), la = fromP.length() - R, lb = camP.length() - R;
      const an = fromP.angleTo(camP); tmp.crossVectors(fromP, camP); if (tmp.lengthSq() < 1e-6) tmp.set(0, 1, 0); tmp.normalize();
      const hop = Math.sin(Math.PI * k) * an * 40;
      tmp2.copy(fromP).applyAxisAngle(tmp, an * k).setLength(R + Math.exp(Math.log(Math.max(la, 0.3)) * (1 - k) + Math.log(Math.max(lb, 0.3)) * k) + hop);
      camera.position.copy(tmp2);
      // keep Santa or the globe framed on the way instead of swinging through space
      camera.quaternion.copy(fromQ).slerp(camQ, k);
    } else { camera.position.copy(camP); camera.quaternion.copy(camQ); }
    const alt = camera.position.length() - R, dist = camera.position.distanceTo(pos);
    camera.near = Math.max(0.04, Math.min(25, alt * 0.03)); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    return { alt, dist };
  }

  // ---- pointer: drag to look around, wheel or pinch to zoom
  const touches = new Map(); let pinch = 0;
  const zoomBy = (k) => {
    if (mode === 'cinema') { mode = 'ride'; onMode('ride'); }
    if (mode === 'ride') { ride.dist = Math.max(1.7, Math.min(26, ride.dist * k)); }
    else mapDist = Math.max(R + 9, Math.min(520, R + (mapDist - R) * k));
  };
  canvas.addEventListener('pointerdown', (e) => { touches.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); pinch = 0; });
  canvas.addEventListener('pointermove', (e) => {
    const was = touches.get(e.pointerId); if (!was) return; const dx = e.clientX - was[0], dy = e.clientY - was[1]; touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomBy(pinch / d); pinch = d; return; }
    if (mode === 'cinema') { if (Math.hypot(dx, dy) < 2) return; mode = 'ride'; onMode('ride'); }
    if (mode === 'ride') { ride.yaw -= dx * 0.006; ride.pitch = Math.max(-0.12, Math.min(1.45, ride.pitch + dy * 0.005)); }
    else { if (!map.free) { map.free = true; onMode('free'); } const k = (camera.position.length() - R) / H * 0.55; map.lng -= dx * k; map.lat = Math.max(-80, Math.min(80, map.lat + dy * k)); }
  });
  for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, (e) => { touches.delete(e.pointerId); pinch = 0; });
  canvas.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoomBy(Math.exp(e.deltaY * 0.01)); }, { passive: false });

  // ---- size and quality
  let ratio = Math.min(devicePixelRatio || 1, high ? 1.75 : 1.5), slow = 0, frames = 0, tried = null, settled = false;
  function resize() {
    W = canvas.clientWidth || 1; H = canvas.clientHeight || 1;
    renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); composer?.setPixelRatio(ratio); composer?.setSize(W, H);
    camera.aspect = W / H; off = W >= 900 ? [-W * 0.15, 0] : [0, 0];
    camera.setViewOffset(W, H, off[0], off[1], W, H);
    const h = (H * ratio) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    sparkles.u.uH.value = snow.u.uH.value = mist.u.uH.value = h; bulbU.uPx.value = ratio; sky.stars.material.uniforms.uPx.value = ratio;
  }
  new ResizeObserver(resize).observe(canvas); resize();
  let seen = true; new IntersectionObserver((e) => { seen = e[0].isIntersecting; }).observe(canvas);

  let last = performance.now(), clock = 0, dust = 0;
  function frame(ms) {
    requestAnimationFrame(frame);
    const raw = (ms - last) / 1000; last = ms; if (!seen || document.hidden) return;
    const dt = Math.min(0.1, Math.max(0.001, raw)); clock += dt;
    // Trade resolution, then glow, for smoothness, but only while that actually helps:
    // a browser capped at 30 fps (battery saver) should keep the full picture.
    if (raw < 0.25 && clock > 3 && !settled) {
      slow += raw;
      if (++frames === 60) {
        const avg = slow / 60; slow = frames = 0;
        if (tried && avg > tried.avg * 0.92) { ratio = tried.ratio; composer = tried.composer; settled = true; resize(); }
        else if (avg > 0.024) { tried = { avg, ratio, composer }; if (ratio > 1) ratio = Math.max(0.9, ratio * 0.72); else if (composer) composer = null; else settled = true; resize(); }
        else tried = null;
      }
    }
    const st = getState(), { L } = st;
    const k = [st.routeId, L.at].join(); if (k !== drawn) drawRoute(st.route, L.at, k);
    const landed = fly(st, dt, clock), { alt, dist } = place(st, dt), mapness = smooth(12, 60, alt);

    // Santa grows as the camera pulls back so he can always be found
    const grow = Math.max(1, Math.min(12, dist / (W < 700 ? 9 : 11))), sc = S * grow;
    right.crossVectors(up, fwd); basis.makeBasis(right, up, fwd); santa.root.quaternion.setFromRotationMatrix(basis);
    santa.root.position.copy(pos).addScaledVector(up, (grow - 1) * 0.9); santa.root.scale.setScalar(sc);
    santa.rig.rotation.z = bank; santa.rig.rotation.x = Math.sin(clock * 0.47 + 1.3) * -0.05;
    santa.animate(clock, st.speed > 1 ? 1.5 : 1, landed); santa.lamp.intensity = 2.6 * (1 - mapness);
    shadow.position.copy(up).multiplyScalar(R + 0.06); shadow.quaternion.copy(santa.root.quaternion).multiply(flatQ); shadow.scale.set(0.8, 3.2, 1); shadow.visible = mapness < 0.3;

    dust -= dt; while (dust < 0) { dust += high ? 0.0075 : 0.02; tmp.copy(santa.root.position).addScaledVector(fwd, -sc * (4.6 + Math.random() * 2)).addScaledVector(right, (Math.random() - 0.5) * sc * 1.6).addScaledVector(up, Math.random() * sc * 0.6);
      tmp2.copy(fwd).multiplyScalar(-1.5 * grow * (0.5 + Math.random())).addScaledVector(right, (Math.random() - 0.5) * 0.7 * grow).addScaledVector(up, (Math.random() - 0.62) * 0.5 * grow); sparkles.emit(tmp, tmp2, clock); }
    sparkles.u.uTime.value = snow.u.uTime.value = mist.u.uTime.value = U.uTime.value = clock;
    snow.u.uScale.value = mist.u.uScale.value = S; snow.points.visible = mist.points.visible = alt < 14; snow.u.uFade.value = mist.u.uFade.value = 1 - smooth(6, 14, alt);
    U.uDrift.value.addScaledVector(fwd, dt * (landed ? 0.35 : 0.85)); gifts.update(dt, grow);

    const [sl, sa] = sunPosition(st.t); toVec(sl, sa, 1, U.uSun.value);
    right.set(1, 0, 0).applyQuaternion(camera.quaternion); tmp.copy(camera.position).normalize();
    U.uKey.value.copy(tmp).multiplyScalar(0.72).addScaledVector(right, 0.62).normalize(); U.uSanta.value.copy(pos); U.uGlow.value = 1;
    key.target.position.copy(pos); key.position.copy(pos).addScaledVector(up, 6).addScaledVector(right, 5).addScaledVector(tmp2.set(0, 0, 1).applyQuaternion(camera.quaternion), 6);
    rim.target.position.copy(pos); rim.position.copy(pos).addScaledVector(up, 2).addScaledVector(right, -8).addScaledVector(tmp2, -4);
    // the full moon stays low ahead of him when riding along, and opposite the sun from afar
    if (mapness < 0.5) sky.moon.position.copy(camera.position).addScaledVector(tmp.copy(moonDir).addScaledVector(up, -moonDir.dot(up)).normalize().multiplyScalar(0.97).addScaledVector(up, 0.16), 800);
    else sky.moon.position.copy(U.uSun.value).multiplyScalar(-900);
    sky.moon.quaternion.copy(camera.quaternion); sky.stars.position.copy(camera.position);
    if (clock > moonNext) { moonNext = clock + 1e9; moonDir.copy(fwd).applyAxisAngle(up, 0.55); }
    scene.fog.near = 7 + alt * 2.2; scene.fog.far = 30 + alt * 7; scene.fog.color.set('#122a68');
    bulbU.uFar.value = 0.45 + 0.45 * mapness; earth.borders.material.opacity = 0.22 + 0.16 * mapness;
    trailMat.linewidth = 1.6 + 0.7 * mapness; aheadMat.dashSize = 0.3 + 1.1 * mapness; aheadMat.gapSize = 0.4 + 1.3 * mapness;

    ground.copy(up).multiplyScalar(R); if (mode === 'home' && st.mine) toVec(st.mine.lng, st.mine.lat, R, ground);
    if (mode === 'home' && map.free) toVec(map.lng, map.lat, R, ground);
    local.follow(ground, alt < 60);
    const p = []; tmp.copy(stopVec[L.at]); if (L.phase === 'flying' && tmp.distanceToSquared(pos) > 1e-3) { arc(tmp, pos, p, 0.34); leg.geometry.dispose(); leg.geometry = new LineGeometry().setPositions(p); leg.visible = true; } else leg.visible = false;

    camera.setViewOffset(W, H, off[0], off[1], W, H);
    composer ? composer.render(dt) : renderer.render(scene, camera);
    drawLabels(st, W, H, mapness);
    api.fps = api.fps * 0.95 + (1 / Math.max(raw, 0.001)) * 0.05;
  }
  const flatQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), moonDir = V().set(1, 0, 0); let moonNext = 0.5;

  const api = { setMode, zoomBy, setTowns: local.setTowns, fps: 60, info: () => ({ fps: Math.round(api.fps), ratio, bloom: !!composer, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, mode, W, H }), bench(n = 20) { const g = renderer.getContext(), b = new Uint8Array(4), go = () => { composer ? composer.render(0.016) : renderer.render(scene, camera); renderer.setRenderTarget(null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, b); }; go(); const t = performance.now(); for (let i = 0; i < n; i++) go(); return +((performance.now() - t) / n).toFixed(1); }, shot(i) { shot = i; shotT = 0; shotFrom = null; } };
  requestAnimationFrame((ms) => { last = ms; frame(ms); });
  return api;
}
