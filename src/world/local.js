// The toy landscape around Santa: forests, palms, peaks and towns. Only the patch near
// him exists at any time, but each grid cell always grows the same thing.
import * as THREE from 'three';
import { R, toVec, toLngLat, standAt, hash, smooth, part, merge } from './geo.js';

const pine = () => merge([
  part(new THREE.CylinderGeometry(0.05, 0.07, 0.25, 5), '#5b3b26', [0, 0.1, 0]),
  part(new THREE.ConeGeometry(0.36, 0.5, 7), '#1f6b4c', [0, 0.42, 0]), part(new THREE.ConeGeometry(0.3, 0.28, 7), '#f2f8ff', [0, 0.56, 0]),
  part(new THREE.ConeGeometry(0.27, 0.42, 7), '#267a57', [0, 0.72, 0]), part(new THREE.ConeGeometry(0.2, 0.26, 7), '#ffffff', [0, 0.86, 0])]);
const leafy = () => merge([part(new THREE.CylinderGeometry(0.04, 0.07, 0.6, 5), '#6b4a2f', [0, 0.3, 0]),
  part(new THREE.IcosahedronGeometry(0.3, 0), '#3d9a5b', [0, 0.72, 0]), part(new THREE.IcosahedronGeometry(0.2, 0), '#55b56c', [0.18, 0.58, 0.05])]);
const palm = () => merge([part(new THREE.CylinderGeometry(0.03, 0.06, 0.85, 5), '#8a6642', [0, 0.42, 0], [0, 0, 0]),
  ...[0, 1, 2, 3, 4, 5].map((i) => { const g = new THREE.ConeGeometry(0.07, 0.5, 4); g.scale(1, 1, 0.35); g.rotateZ(-1.95); g.translate(0.24, -0.02, 0); g.rotateY((i * Math.PI) / 3); return part(g, i % 2 ? '#37a05c' : '#2f8d50', [0, 0.87, 0]); })]);
const peak = () => {
  const body = new THREE.ConeGeometry(0.75, 1, 7, 3), p = body.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = hash(Math.round(p.getX(i) * 50), Math.round(p.getY(i) * 50), Math.round(p.getZ(i) * 50)); if (p.getY(i) < 0.45) p.setXYZ(i, p.getX(i) * (0.78 + k * 0.5), p.getY(i), p.getZ(i) * (0.78 + (1 - k) * 0.5)); }
  const g = part(body, '#5f7196', [0, 0.45, 0]), q = g.attributes.position, c = g.attributes.color;
  for (let i = 0; i < q.count; i += 3) if ((q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3 > 0.42) for (let j = 0; j < 3; j++) c.setXYZ(i + j, 0.95, 0.98, 1);
  return g;
};
const house = () => merge([part(new THREE.BoxGeometry(0.5, 0.34, 0.4), '#c98d6a', [0, 0.17, 0]),
  part(new THREE.CylinderGeometry(0.001, 0.36, 0.26, 4), '#f6faff', [0, 0.46, 0], [0, Math.PI / 4, 0], [1.1, 1, 0.92]),
  part(new THREE.BoxGeometry(0.08, 0.2, 0.08), '#8d4c42', [0.14, 0.52, 0.05])]);
const windows = () => merge([[-0.12, 0.16, 0.203], [0.12, 0.16, 0.203], [-0.12, 0.16, -0.203], [0.12, 0.16, -0.203]].map((p) => part(new THREE.BoxGeometry(0.11, 0.12, 0.01), '#ffc061', p))
  .concat([[0.253, 0.17, 0], [-0.253, 0.17, 0]].map((p) => part(new THREE.BoxGeometry(0.01, 0.12, 0.12), '#ffc061', p))));
const baubles = () => merge(Array.from({ length: 26 }, (_, i) => { const h = i / 26, a = i * 2.4, r = 0.36 * (1 - h) + 0.03;
  return part(new THREE.OctahedronGeometry(0.032, 0), ['#ff4d42', '#ffc542', '#46e08c', '#ff8ac0', '#6bc4ff'][i % 5], [Math.cos(a) * r, 0.25 + h * 0.72, Math.sin(a) * r]); })
  .concat(part(new THREE.OctahedronGeometry(0.085, 0), '#ffe27a', [0, 1.06, 0])));

export function createLocal(earth, high) {
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true }); glow.color.setScalar(1.7);
  const inst = (geo, material, n) => { const m = new THREE.InstancedMesh(geo, material, n); m.frustumCulled = false; m.count = 0; group.add(m); return m; };
  const K = high ? 1 : 0.4;
  const M = { pine: inst(pine(), mat, 4200 * K), leafy: inst(leafy(), mat, 2200 * K), palm: inst(palm(), mat, 1200 * K), peak: inst(peak(), mat, 900 * K), house: inst(house(), mat, 1100 * K), win: inst(windows(), glow, 1100 * K) };
  const bigTree = inst(pine(), mat, 340), bigLights = inst(baubles(), glow, 340);
  const step = high ? 0.25 : 0.36, reach = high ? 9 : 7;
  const centre = new THREE.Vector3(), p = new THREE.Vector3(), m4 = new THREE.Matrix4();
  let towns = [];

  // Santa's village at the top of the world
  const pole = new THREE.Group();
  { const hs = house(), ws = windows();
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28, r = 0.75 + (i % 3) * 0.28; p.set(Math.cos(a) * r, R, Math.sin(a) * r);
      for (const [g, mt] of [[hs, mat], [ws, glow]]) { const x = new THREE.Mesh(g, mt); x.position.copy(p); x.rotation.y = -a + 1.57; x.scale.setScalar(0.5 + (i % 2) * 0.16); pole.add(x); } }
    for (const [g, mt] of [[pine(), mat], [baubles(), glow]]) { const x = new THREE.Mesh(g, mt); x.position.set(0.32, R, 0.1); x.scale.setScalar(0.95); pole.add(x); }
    const stripes = merge(Array.from({ length: 8 }, (_, i) => part(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 10), i % 2 ? '#ffffff' : '#e23b3b', [0, 0.05 + i * 0.1, 0])).concat(part(new THREE.SphereGeometry(0.09, 12, 8), '#ffc542', [0, 0.86, 0])));
    const x = new THREE.Mesh(stripes, mat); x.position.set(-0.2, R, -0.1); pole.add(x); }
  group.add(pole);

  function rebuild() {
    const n = { pine: 0, leafy: 0, palm: 0, peak: 0, house: 0 };
    const [lng0, lat0] = toLngLat(centre), unit = Math.PI * R / 180, max = reach * unit;
    const put = (k, turn, sx, sy) => { if (n[k] < M[k].instanceMatrix.count) M[k].setMatrixAt(n[k]++, standAt(p, turn, sx, sy, m4)); };
    const nearTowns = towns.filter((t) => t.v.distanceToSquared(centre) < max * max);
    for (let r = Math.ceil((lat0 - reach) / step); r <= (lat0 + reach) / step; r++) {
      const lat = r * step; if (Math.abs(lat) > 83) continue;
      const cells = Math.max(6, Math.round((360 * Math.cos((lat * Math.PI) / 180)) / step)), w = 360 / cells;
      const span = Math.min(180, reach / Math.max(0.05, Math.cos((lat * Math.PI) / 180)));
      for (let c = Math.ceil((lng0 - span) / w); c <= (lng0 + span) / w; c++) {
        const id = ((c % cells) + cells) % cells, h1 = hash(r, id, 1), h2 = hash(r, id, 2), h3 = hash(r, id, 3);
        const la = lat + (h1 - 0.5) * step, ln = (id + h2 - 0.5) * w;
        toVec(ln, la, R, p);
        const edge = 1 - smooth(max * 0.72, max, p.distanceTo(centre)); if (edge <= 0) continue;
        const L = ((ln + 540) % 360) - 180;
        if (earth.land(L, la) < 0.6) continue;
        const el = earth.height(L, la);
        if (el > 0.3 && h3 < (el - 0.22) * 1.5) { const s = (0.35 + el * 1.25) * (0.7 + h1 * 0.6) * edge; put('peak', h2 * 6.28, s, s * (0.85 + h2 * 0.5)); continue; }
        if (la < -62 || la > 74 || el > 0.55) continue;
        const red = earth.day(L, la, 0), gr = earth.day(L, la, 1);
        const lush = smooth(-0.03, 0.05, gr - red) * (red < 0.75 ? 1 : 0.3);
        const clump = 0.35 + 0.65 * smooth(0.3, 0.7, hash(Math.floor(r / 4), Math.floor(id / 4), 7));
        const snowy = la > 38 || la < -45, dens = Math.max(la > 44 && la < 70 ? 0.5 : 0.02, lush * 0.85) * clump;
        if (h3 > dens) continue;
        if (nearTowns.some((t) => t.v.distanceToSquared(p) < t.clear)) continue;
        const s = (0.24 + h1 * 0.2) * edge;
        put(snowy || el > 0.3 ? 'pine' : Math.abs(la) < 24 && h2 < 0.4 ? 'palm' : 'leafy', h2 * 6.28, s, s * (0.9 + h2 * 0.4));
      }
    }
    for (const t of nearTowns) {
      const edge = 1 - smooth(max * 0.72, max, t.v.distanceTo(centre)); if (edge <= 0) continue;
      for (let i = 0; i < t.n; i++) {
        const a = i * 2.4 + t.seed * 6, rr = 0.15 * Math.sqrt(i + 1.4);
        const la = t.lat + (Math.sin(a) * rr) / unit, ln = t.lng + (Math.cos(a) * rr) / unit / Math.max(0.1, Math.cos((t.lat * Math.PI) / 180));
        if (earth.land(ln, la) < 0.4 && i) continue;
        toVec(ln, la, R, p); const s = (0.18 + hash(i, t.seed * 1e4) * 0.13) * edge, tall = 1 + (t.n > 9 && i < 5 ? hash(i, t.seed * 1e4, 4) * 1.6 : 0);
        if (n.house < M.house.instanceMatrix.count) { M.win.setMatrixAt(n.house, standAt(p, a, s, s * tall, m4)); put('house', a, s, s * tall); }
      }
    }
    for (const k in n) { M[k].count = n[k]; M[k].instanceMatrix.needsUpdate = true; }
    M.win.count = n.house; M.win.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    setTowns(list) {
      towns = list.map((c, i) => { const n = Math.min(26, 3 + Math.round(Math.sqrt((c.pop || 40000) / 9000))); return { lng: c.lng, lat: c.lat, v: toVec(c.lng, c.lat), n, clear: 0.03 * (n + 3), seed: hash(i, 9) }; });
      centre.set(0, 0, 0);
    },
    setStops(route, at) {
      let n = 0, k = 0;
      route.forEach((s, i) => { if (s.home || n >= 340) return; toVec(s.lng, s.lat, R, p); standAt(p, i, 0.62, 0.72, m4); bigTree.setMatrixAt(n++, m4); if (i <= at) bigLights.setMatrixAt(k++, m4); });
      bigTree.count = n; bigLights.count = k; bigTree.instanceMatrix.needsUpdate = bigLights.instanceMatrix.needsUpdate = true;
    },
    follow(ground, visible) {
      for (const k in M) M[k].visible = visible;
      if (visible && centre.distanceTo(ground) > 1.4) { centre.copy(ground); rebuild(); }
    },
  };
}
