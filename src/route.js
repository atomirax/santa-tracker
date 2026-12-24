// Santa follows midnight around the world. Every place gets its visit in the hour
// after its own clock strikes 00:00 on December 25, so arrival depends on time zone.
import { geoDistance, geoInterpolate } from 'd3-geo';
import offsets from './data/offsets.json' with { type: 'json' };

export const MIN = 60_000, HOUR = 60 * MIN;
export const NORTH_POLE = { city: 'North Pole', country: 'Home', lat: 89.5, lng: 0, tz: 'UTC', home: true };
const EARTH_KM = 6371;
const pt = (p) => [p.lng, p.lat];
export const km = (a, b) => geoDistance(pt(a), pt(b)) * EARTH_KM;

const fmts = new Map();
const XMAS = Date.UTC(offsets.year, 11, 25), HALF_DAY = 12 * HOUR;
/** Checked UTC offset for a zone around Christmas Eve, or null when the browser has to decide. */
export const knownOffset = (tz, t) => (Math.abs(t - XMAS) < 4 * HALF_DAY && tz in offsets.minutes ? offsets.minutes[tz] * MIN : null);
function offsetAt(tz, t) {
  const known = knownOffset(tz, t); if (known !== null) return known;
  if (!fmts.has(tz)) fmts.set(tz, new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23',
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }));
  const p = Object.fromEntries(fmts.get(tz).formatToParts(t).map((x) => [x.type, +x.value]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / 1000) * 1000;
}
/** UTC instant at which December 25 begins in a time zone. */
export function christmasMidnight(tz, year) {
  const wall = Date.UTC(year, 11, 25);
  return wall - offsetAt(tz, wall - offsetAt(tz, wall));
}

/** Short open path through a set of stops: nearest neighbour, then 2-opt. */
function orderStops(from, stops) {
  const left = [...stops], path = [from];
  while (left.length) {
    const last = path[path.length - 1];
    let best = 0;
    for (let i = 1; i < left.length; i++) if (km(last, left[i]) < km(last, left[best])) best = i;
    path.push(left.splice(best, 1)[0]);
  }
  for (let pass = 0, improved = true; improved && pass < 30; pass++) {
    improved = false;
    for (let i = 1; i < path.length - 1; i++) for (let j = i + 1; j < path.length; j++) {
      const before = km(path[i - 1], path[i]) + (path[j + 1] ? km(path[j], path[j + 1]) : 0);
      const after = km(path[i - 1], path[j]) + (path[j + 1] ? km(path[i], path[j + 1]) : 0);
      if (after < before - 0.01) { path.splice(i, j - i + 1, ...path.slice(i, j + 1).reverse()); improved = true; }
    }
  }
  return path.slice(1);
}

/** The shared route. Every visitor sees the same times for the same city. */
export function buildRoute(places, year) {
  const groups = new Map();
  for (const p of places) {
    const m = christmasMidnight(p.tz, year);
    if (!groups.has(m)) groups.set(m, []);
    groups.get(m).push(p);
  }
  const mids = [...groups.keys()].sort((a, b) => a - b);
  const ordered = [];
  let prev = NORTH_POLE;
  for (const m of mids) {
    const o = orderStops(prev, groups.get(m));
    ordered.push(o);
    prev = o[o.length - 1];
  }
  const start = mids[0] - HOUR;
  const route = [{ ...NORTH_POLE, arrive: -Infinity, depart: start }];
  mids.forEach((m, g) => {
    const group = ordered[g];
    const windowMs = Math.min((mids[g + 1] ?? m + HOUR) - m, HOUR);
    const nextFirst = ordered[g + 1]?.[0] ?? NORTH_POLE;
    const legs = group.map((s, i) => km(s, group[i + 1] ?? nextFirst) + 150);
    const total = legs.reduce((a, b) => a + b, 0);
    const dwell = Math.min((windowMs / group.length) * 0.4, 4 * MIN);
    const flying = windowMs - dwell * group.length;
    let t = m;
    group.forEach((s, i) => {
      route.push({ ...s, arrive: t, depart: t + dwell });
      t += dwell + flying * (legs[i] / total);
    });
  });
  route.push({ ...NORTH_POLE, arrive: mids[mids.length - 1] + 2 * HOUR, depart: Infinity });
  return route;
}

/**
 * Adds the visitor's own place. The stops on either side keep their times, so only
 * that one hop bends and everybody else's schedule stays identical.
 */
export function withPlace(route, place, year) {
  const near = route.findIndex((s) => !s.home && s.tz === place.tz && km(s, place) < 25);
  if (near > 0) return { route: route.map((s, i) => (i === near ? { ...s, city: place.city, country: place.country, mine: true } : s)), index: near };
  const mid = christmasMidnight(place.tz, year);
  let best = -1, bestCost = Infinity;
  for (let i = 1; i < route.length - 2; i++) {
    const a = route[i], b = route[i + 1];
    if (a.arrive < mid || b.arrive > mid + HOUR + 1000) continue;
    const cost = km(a, place) + km(place, b) - km(a, b);
    if (cost < bestCost) { best = i; bestCost = cost; }
  }
  // Last stop of the night, or an unusual offset nobody else on the route shares.
  if (best < 0) best = Math.max(1, route.findLastIndex((s) => !s.home && s.arrive <= mid));
  const a = route[best], b = route[best + 1];
  const gap = b.arrive - a.depart, dwell = gap * 0.2;
  const d1 = km(a, place), d2 = km(place, b);
  const arrive = Math.max(a.depart + (gap - dwell) * (d1 / (d1 + d2 || 1)), Math.min(mid, b.arrive - dwell - 1000));
  const stop = { ...place, arrive, depart: arrive + dwell, mine: true };
  return { route: [...route.slice(0, best + 1), stop, ...route.slice(best + 1)], index: best + 1 };
}

const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2);

/** Where Santa is at instant t. */
export function locate(route, t) {
  const last = route.length - 1;
  if (t < route[0].depart) return { phase: 'before', at: 0, next: 1, pos: pt(route[0]), left: 0 };
  if (t >= route[last].arrive) return { phase: 'after', at: last, next: null, pos: pt(route[last]), left: 0 };
  let lo = 0, hi = last;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; route[m].arrive <= t ? (lo = m) : (hi = m - 1); }
  const a = route[lo], b = route[lo + 1];
  if (t < a.depart) return { phase: 'landed', at: lo, next: lo + 1, pos: pt(a), left: 0 };
  const f = ease((t - a.depart) / (b.arrive - a.depart));
  return { phase: 'flying', at: lo, next: lo + 1, pos: geoInterpolate(pt(a), pt(b))(f), left: km(a, b) * (1 - f) };
}

/** The Christmas a visitor cares about: this year's until December 28, then the next. */
export function christmasYear(t) {
  const y = new Date(t).getUTCFullYear();
  return t > Date.UTC(y, 11, 28) ? y + 1 : y;
}

/** Subsolar point, for the day and night shading. */
export function sunPosition(t) {
  const d = new Date(t), day = (t - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5;
  const g = ((2 * Math.PI) / 365.25) * (day - 81);
  const eot = 9.87 * Math.sin(2 * g) - 7.53 * Math.cos(g) - 1.5 * Math.sin(g);
  const hours = (t % 864e5) / HOUR;
  return [-(hours - 12 + eot / 60) * 15, 23.44 * Math.sin(g)];
}
