// Santa, the sleigh and nine reindeer, built from simple shapes. Forward is +z.
import * as THREE from 'three';
import { part, merge } from './geo.js';

const cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
const ball = (r, n = 16) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));
const tube = (pts, r, n = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, 7);
const FUR = '#8a5533', DARK = '#5c3621', CREAM = '#f1dcc0', RED = '#d3262f', GOLD = '#ffc23d', WHITE = '#ffffff';

function deerBody(lead) {
  const P = [
    part(new THREE.CapsuleGeometry(0.25, 0.72, 6, 14), FUR, [0, 1.02, 0], [Math.PI / 2, 0, 0], [1, 1.05, 1]),
    part(ball(0.27), FUR, [0, 1.08, 0.36]), part(ball(0.2), CREAM, [0, 0.95, 0.44], [0, 0, 0], [0.9, 1.1, 1]),
    part(cyl(0.12, 0.21, 0.6), FUR, [0, 1.4, 0.58], [0.6, 0, 0]),
    part(ball(0.19), FUR, [0, 1.7, 0.78], [0, 0, 0], [0.9, 0.95, 1.1]), part(cyl(0.09, 0.14, 0.3), '#a26c46', [0, 1.64, 0.99], [1.45, 0, 0]),
    part(ball(0.11, 10), CREAM, [0, 1.2, -0.62], [0, 0, 0], [0.8, 1.1, 0.9]),
    part(new THREE.TorusGeometry(0.2, 0.045, 8, 20), RED, [0, 1.3, 0.5], [2.15, 0, 0]),
    part(new THREE.TorusGeometry(0.275, 0.04, 8, 22), RED, [0, 1.03, 0.05]), part(cyl(0.3, 0.3, 0.42, 18), RED, [0, 1.06, -0.18], [Math.PI / 2, 0, 0], [0.95, 0.98, 1]),
    part(new THREE.TorusGeometry(0.29, 0.025, 8, 22), GOLD, [0, 1.06, 0.03]), part(new THREE.TorusGeometry(0.29, 0.025, 8, 22), GOLD, [0, 1.06, -0.39]),
    part(ball(0.065, 10), GOLD, [0, 1.12, 0.68]), part(ball(0.05, 10), GOLD, [0.14, 1.2, 0.62]), part(ball(0.05, 10), GOLD, [-0.14, 1.2, 0.62]),
  ];
  for (const s of [-1, 1]) {
    P.push(part(new THREE.ConeGeometry(0.06, 0.24, 8), FUR, [0.21 * s, 1.8, 0.7], [0.1, 0, -1.15 * s]), part(ball(0.032, 8), '#160c07', [0.13 * s, 1.74, 0.91]));
    P.push(part(tube([[0.07 * s, 1.85, 0.72], [0.2 * s, 2.1, 0.62], [0.33 * s, 2.33, 0.68], [0.3 * s, 2.55, 0.82]], 0.028, 12), CREAM),
      part(tube([[0.19 * s, 2.08, 0.62], [0.17 * s, 2.24, 0.78], [0.18 * s, 2.36, 0.86]], 0.022, 7), CREAM),
      part(tube([[0.3 * s, 2.27, 0.65], [0.42 * s, 2.4, 0.58], [0.45 * s, 2.54, 0.6]], 0.022, 7), CREAM));
  }
  if (!lead) P.push(part(ball(0.06, 10), '#22130c', [0, 1.65, 1.16]));
  return merge(P);
}
const leg = (front) => merge(front
  ? [part(cyl(0.085, 0.06, 0.44, 8), FUR, [0, -0.2, 0.03], [-0.12, 0, 0]), part(cyl(0.05, 0.04, 0.44, 8), DARK, [0, -0.58, 0], [0.22, 0, 0]), part(cyl(0.05, 0.065, 0.1, 8), '#24150d', [0, -0.8, -0.04])]
  : [part(cyl(0.12, 0.065, 0.46, 8), FUR, [0, -0.18, -0.03], [0.22, 0, 0]), part(cyl(0.05, 0.04, 0.46, 8), DARK, [0, -0.58, -0.05], [-0.18, 0, 0]), part(cyl(0.05, 0.065, 0.1, 8), '#24150d', [0, -0.81, -0.01])]);

function sleighBody() {
  const s = new THREE.Shape();
  s.moveTo(-1.38, 1.86); s.bezierCurveTo(-1.62, 1.2, -1.45, 0.42, -0.75, 0.36); s.lineTo(0.62, 0.36);
  s.bezierCurveTo(1.25, 0.36, 1.62, 0.85, 1.42, 1.5); s.bezierCurveTo(1.36, 1.68, 1.16, 1.62, 1.16, 1.45); s.bezierCurveTo(1.14, 1.12, 0.95, 0.98, 0.7, 0.98);
  s.lineTo(-0.5, 0.98); s.bezierCurveTo(-0.85, 1, -0.98, 1.5, -1.05, 1.86); s.quadraticCurveTo(-1.2, 1.98, -1.38, 1.86);
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.07, bevelSegments: 3, curveSegments: 16 });
  g.translate(0, 0, -0.6); g.rotateY(-Math.PI / 2);
  const P = [part(g, RED)];
  for (const x of [-0.69, 0.69]) {
    P.push(part(tube([[x, 1.86, -1.4], [x, 1.2, -1.5], [x, 0.62, -1.18], [x, 0.44, -0.6], [x, 0.44, 0.5], [x, 0.62, 1.12], [x, 1.1, 1.42], [x, 1.5, 1.4]], 0.035, 40), GOLD),
      part(tube([[x, 1.0, -0.72], [x, 0.78, -0.35], [x, 0.95, 0], [x, 0.78, 0.35], [x, 0.95, 0.72], [x, 1.2, 1.05]], 0.024, 30), GOLD),
      part(tube([[x * 0.88, 0.3, -1.75], [x * 0.88, 0.02, -1.45], [x * 0.88, 0, 0], [x * 0.88, 0, 1.2], [x * 0.88, 0.16, 1.85], [x * 0.88, 0.62, 2.02], [x * 0.88, 0.82, 1.75]], 0.045, 50), GOLD));
    for (const z of [-0.85, 0, 0.85]) P.push(part(cyl(0.03, 0.03, 0.42, 7), GOLD, [x * 0.88, 0.2, z]));
  }
  P.push(part(tube([[-0.68, 1.9, -1.24], [0, 1.94, -1.27], [0.68, 1.9, -1.24]], 0.07, 12), WHITE), part(tube([[-0.66, 1.62, 1.29], [0, 1.65, 1.3], [0.66, 1.62, 1.29]], 0.055, 12), WHITE));
  // the sack and the presents that don't fit in it
  P.push(part(ball(0.62, 18), '#2f8a5b', [0, 1.62, -0.72], [0, 0, 0], [1.02, 1.05, 0.82]), part(ball(0.4), '#2a7d52', [0.08, 2.15, -0.72], [0, 0, 0], [1, 0.8, 0.95]), part(new THREE.TorusGeometry(0.27, 0.05, 8, 18), GOLD, [0.08, 2.38, -0.72], [Math.PI / 2, 0, 0]));
  const gift = (c, r, p, k, turn) => P.push(part(new THREE.BoxGeometry(k, k, k), c, p, [0.2, turn, 0.15]), part(new THREE.BoxGeometry(k * 1.03, k * 1.03, k * 0.2), r, p, [0.2, turn, 0.15]), part(new THREE.BoxGeometry(k * 0.2, k * 1.04, k * 1.03), r, p, [0.2, turn, 0.15]));
  gift('#3f7fe0', WHITE, [0.32, 2.5, -0.7], 0.34, 0.5); gift('#ff8ac0', RED, [-0.14, 2.56, -0.82], 0.3, 0.2); gift(GOLD, RED, [-0.45, 2.02, -0.98], 0.34, 0.9); gift('#7a5be0', GOLD, [0.5, 1.95, -1.0], 0.3, 0.3);
  return merge(P);
}
const santaBody = () => merge([
  part(ball(0.5, 20), RED, [0, 1.42, 0], [0, 0, 0], [1, 1.12, 0.92]), part(new THREE.TorusGeometry(0.44, 0.085, 8, 22), WHITE, [0, 1.06, 0], [Math.PI / 2, 0, 0]),
  part(new THREE.TorusGeometry(0.475, 0.06, 8, 24), '#1d1410', [0, 1.33, 0], [Math.PI / 2, 0, 0], [1, 1, 1]), part(new THREE.BoxGeometry(0.17, 0.15, 0.05), GOLD, [0, 1.33, 0.52]),
  part(cyl(0.05, 0.05, 0.55), WHITE, [0, 1.62, 0.44], [-0.25, 0, 0]),
  part(cyl(0.13, 0.11, 0.5), RED, [-0.48, 1.55, 0.26], [1.15, 0, 0.3]), part(new THREE.TorusGeometry(0.105, 0.05, 7, 14), WHITE, [-0.41, 1.45, 0.5], [0.3, 0, 0]), part(ball(0.115), '#22442f', [-0.38, 1.42, 0.61]),
  part(cyl(0.16, 0.16, 0.6), RED, [-0.2, 1.0, 0.42], [1.35, 0, 0]), part(cyl(0.16, 0.16, 0.6), RED, [0.2, 1.0, 0.42], [1.35, 0, 0]), part(ball(0.18), '#1d1410', [-0.2, 1.04, 0.78]), part(ball(0.18), '#1d1410', [0.2, 1.04, 0.78]),
]);
const santaHead = () => merge([
  part(ball(0.29, 20), '#f3bd97', [0, 0.1, 0]), part(ball(0.065, 10), '#e88d72', [0, 0.1, 0.31]), part(ball(0.075, 10), '#ee9f86', [0.15, 0.05, 0.235]), part(ball(0.075, 10), '#ee9f86', [-0.15, 0.05, 0.235]),
  part(ball(0.03, 8), '#1b1009', [0.1, 0.17, 0.27]), part(ball(0.03, 8), '#1b1009', [-0.1, 0.17, 0.27]),
  part(ball(0.26), WHITE, [0, -0.14, 0.16], [0, 0, 0], [1.05, 1.05, 0.7]), part(ball(0.19), WHITE, [0, -0.35, 0.2], [0, 0, 0], [0.95, 1.1, 0.7]), part(ball(0.14), WHITE, [0.23, -0.05, 0.06]), part(ball(0.14), WHITE, [-0.23, -0.05, 0.06]),
  part(ball(0.09, 10), WHITE, [0.09, 0.015, 0.29], [0, 0, -0.3], [1.35, 0.7, 0.8]), part(ball(0.09, 10), WHITE, [-0.09, 0.015, 0.29], [0, 0, 0.3], [1.35, 0.7, 0.8]),
  part(ball(0.055, 8), WHITE, [0.1, 0.25, 0.26], [0, 0, 0], [1.3, 0.5, 0.6]), part(ball(0.055, 8), WHITE, [-0.1, 0.25, 0.26], [0, 0, 0], [1.3, 0.5, 0.6]),
  part(new THREE.TorusGeometry(0.27, 0.085, 10, 24), WHITE, [0, 0.29, -0.01], [Math.PI / 2, 0, 0]),
  part(cyl(0.18, 0.27, 0.26, 18), RED, [0, 0.42, -0.03], [-0.15, 0, 0]), part(cyl(0.1, 0.18, 0.26, 16), RED, [0, 0.62, -0.13], [-0.65, 0, 0]), part(cyl(0.05, 0.1, 0.26, 12), RED, [0, 0.71, -0.33], [-1.35, 0, 0]), part(ball(0.1, 12), WHITE, [0, 0.7, -0.5]),
]);

export function createSanta() {
  const root = new THREE.Group(), rig = new THREE.Group(); root.add(rig);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.04, fog: false });
  const glow = (c, k = 3) => { const m = new THREE.MeshBasicMaterial({ color: c, fog: false }); m.color.multiplyScalar(k); return m; };
  const mesh = (g, m = mat) => new THREE.Mesh(g, m);

  const sled = new THREE.Group(); sled.add(mesh(sleighBody())); rig.add(sled);
  const rider = new THREE.Group(); rider.add(mesh(santaBody())); sled.add(rider);
  const head = new THREE.Group(); head.position.set(0, 2.08, 0.02); head.add(mesh(santaHead())); rider.add(head);
  const arm = new THREE.Group(); arm.position.set(0.44, 1.72, 0.05);
  arm.add(mesh(merge([part(cyl(0.11, 0.13, 0.52), RED, [0, 0.25, 0]), part(new THREE.TorusGeometry(0.105, 0.05, 7, 14), WHITE, [0, 0.5, 0], [Math.PI / 2, 0, 0]), part(ball(0.125), '#22442f', [0, 0.63, 0])]))); rider.add(arm);

  // strings of coloured lights along the sleigh, twinkling in turn
  const strings = ['#ff4438', '#ffc23d', '#3be08a', '#ff7dbb'].map((c, k) => {
    const P = []; for (const x of [-0.72, 0.72]) for (let i = k; i < 16; i += 4) { const z = -1.1 + i * 0.145; P.push(part(ball(0.045, 8), WHITE, [x, 0.98 + Math.abs(Math.sin(i * 0.8)) * -0.1, z])); }
    const m = mesh(merge(P.map((g) => (g.deleteAttribute('color'), g))), glow(c)); sled.add(m); return m;
  });
  for (const x of [-0.5, 0.5]) { const l = mesh(ball(0.1, 12), glow('#ffb347', 4)); l.position.set(x, 1.78, 1.3); sled.add(l); }

  const body = deerBody(false), lead = deerBody(true), fl = leg(true), bl = leg(false);
  const deer = [];
  for (let i = 0; i < 9; i++) {
    const first = i === 8, row = first ? 4 : i >> 1, d = new THREE.Group();
    d.position.set(first ? 0 : i % 2 ? 0.52 : -0.52, 0, 3.15 + row * 1.95); d.add(mesh(first ? lead : body));
    d.legs = [[-0.14, 0.4, 1], [0.14, 0.4, 1], [-0.14, -0.42, 0], [0.14, -0.42, 0]].map(([x, z, f], j) => { const g = mesh(f ? fl : bl); g.position.set(x, 0.92, z); g.phase = f ? j * 0.55 : Math.PI + j * 0.55; d.add(g); return g; });
    d.beat = row * 0.9 + (i % 2) * 0.5; rig.add(d); deer.push(d);
  }
  const nose = mesh(ball(0.1, 12), glow('#ff2a1c', 5)); nose.position.set(0, 1.66, 1.2); deer[8].add(nose);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: '#ff3a28', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); halo.scale.setScalar(1.5); nose.add(halo);

  const rope = (pts, r = 0.018) => rig.add(mesh(part(tube(pts, r, 40), GOLD)));
  for (const x of [-1, 1]) {
    rope([[x * 0.36, 1.46, 0.6], [x * 0.5, 1.5, 1.9], [x * 0.62, 1.42, 3.6], [x * 0.82, 1.38, 5.6], [x * 0.82, 1.38, 7.5], [x * 0.8, 1.38, 9.5], [x * 0.2, 1.36, 11.5]]);
    rope([[x * 0.5, 0.75, 1.5], [x * 0.24, 0.95, 3], [x * 0.24, 0.98, 6], [x * 0.24, 0.98, 9], [x * 0.2, 1.05, 11]], 0.024);
  }
  rig.position.z = -4.4;

  const lamp = new THREE.PointLight('#ffb765', 3, 3, 1.6); root.add(lamp);
  return {
    root, rig, sled, lamp,
    animate(t, speed, landed) {
      for (const d of deer) {
        const w = t * 8.5 * speed + d.beat;
        d.position.y = Math.sin(w) * 0.11; d.rotation.x = Math.cos(w) * 0.055;
        for (const l of d.legs) l.rotation.x = Math.sin(w + l.phase) * 0.78 + (l.phase < 2 ? -0.18 : 0.12);
      }
      sled.position.y = Math.sin(t * 2.1) * 0.09 - 0.05; sled.rotation.x = Math.sin(t * 2.1 + 1) * 0.022;
      arm.rotation.z = landed ? -0.35 + Math.sin(t * 7) * 0.45 : -0.5 + Math.sin(t * 2.6) * 0.32; arm.rotation.x = landed ? 0.2 : 0.45;
      head.rotation.y = Math.sin(t * 0.6) * 0.5; head.rotation.x = Math.sin(t * 0.9) * 0.08;
      strings.forEach((m, i) => { m.visible = Math.sin(t * 5 - i * 1.57) > -0.45; });
      halo.material.opacity = 0.45 + Math.sin(t * 4) * 0.18;
    },
  };
}

let dot;
export function softDot() {
  if (dot) return dot;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return (dot = new THREE.CanvasTexture(c));
}
