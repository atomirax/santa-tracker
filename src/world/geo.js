import { Vector3, Matrix4, Color, BufferAttribute } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const R = 100;                 // Earth's radius in scene units (1 unit is about 64 km)
const RAD = Math.PI / 180;

export function toVec(lng, lat, r = R, out = new Vector3()) {
  const c = Math.cos(lat * RAD);
  return out.set(c * Math.cos(lng * RAD) * r, Math.sin(lat * RAD) * r, -c * Math.sin(lng * RAD) * r);
}
export function toLngLat(v) {
  const l = v.length();
  return [Math.atan2(-v.z, v.x) / RAD, Math.asin(v.y / l) / RAD];
}
const e = new Vector3(), s = new Vector3(), Y = new Vector3(0, 1, 0), X = new Vector3(1, 0, 0);
/** Matrix that stands an object upright on the ground at p, spun by `turn`. */
export function standAt(p, turn, sx, sy, m = new Matrix4()) {
  const up = standAt.up ??= new Vector3();
  up.copy(p).normalize();
  e.crossVectors(Math.abs(up.y) > 0.999 ? X : Y, up).normalize();
  s.crossVectors(e, up);
  const c = Math.cos(turn), n = Math.sin(turn);
  const ax = e.x * c + s.x * n, ay = e.y * c + s.y * n, az = e.z * c + s.z * n;
  const bx = s.x * c - e.x * n, by = s.y * c - e.y * n, bz = s.z * c - e.z * n;
  return m.set(ax * sx, up.x * sy, bx * sx, p.x, ay * sx, up.y * sy, by * sx, p.y, az * sx, up.z * sy, bz * sx, p.z, 0, 0, 0, 1);
}
/** Repeatable random number for a grid cell. */
export function hash(a, b, c = 0) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const col = new Color();
/** Colours and places a geometry so many parts can be merged into one draw call. */
export function part(geo, color, p = [0, 0, 0], r = [0, 0, 0], sc = 1) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  Array.isArray(sc) ? g.scale(...sc) : g.scale(sc, sc, sc);
  g.rotateX(r[0]); g.rotateY(r[1]); g.rotateZ(r[2]); g.translate(...p);
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  col.set(color);
  for (let i = 0; i < n; i++) col.toArray(a, i * 3);
  g.setAttribute('color', new BufferAttribute(a, 3));
  return g;
}
export const merge = (parts) => mergeGeometries(parts);
