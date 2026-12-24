import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildRoute, withPlace, locate, christmasMidnight, christmasYear, HOUR, km } from '../src/route.js';
const stops = JSON.parse(readFileSync(new URL('../src/data/stops.json', import.meta.url)));
const route = buildRoute(stops, 2026);
const place = (city, lat, lng, tz) => ({ city, country: 'x', lat, lng, tz });
const arrival = (p) => { const r = withPlace(route, p, 2026); return r.route[r.index].arrive; };

test('midnight is computed per time zone', () => {
  assert.equal(christmasMidnight('Europe/Ljubljana', 2026), Date.UTC(2026, 11, 24, 23));
  assert.equal(christmasMidnight('America/New_York', 2026), Date.UTC(2026, 11, 25, 5));
  assert.equal(christmasMidnight('Pacific/Kiritimati', 2026), Date.UTC(2026, 11, 24, 10));
  assert.equal(christmasMidnight('Asia/Kathmandu', 2026), Date.UTC(2026, 11, 24, 18, 15));
});
test('route runs forward and every stop is within an hour of local midnight', () => {
  for (let i = 1; i < route.length; i++) assert.ok(route[i].arrive >= route[i - 1].depart, route[i].city);
  for (const s of route) if (!s.home) {
    const d = s.arrive - christmasMidnight(s.tz, 2026);
    assert.ok(d >= 0 && d < HOUR, `${s.city} ${d / 60000}`);
  }
});
test('any place in the search gets a sensible arrival', () => {
  const { tzs, cities } = JSON.parse(readFileSync(new URL('../public/cities.json', import.meta.url)));
  for (const [city, country, lat, lng, z] of cities.filter((_, i) => i < 3000 || i % 7 === 0)) {
    const p = { city, country, lat, lng, tz: tzs[z] };
    const { route: r, index } = withPlace(route, p, 2026);
    const d = r[index].arrive - christmasMidnight(p.tz, 2026);
    assert.ok(d >= 0 && d <= HOUR, `${city}, ${country}: ${d / 60000} min`);
    assert.ok(r[index].arrive >= r[index - 1].depart && r[index].depart <= r[index + 1].arrive, city);
  }
});
test('Slovenia is visited hours before the US', () => {
  const mb = arrival(place('Maribor', 46.55, 15.65, 'Europe/Ljubljana'));
  const ny = arrival(place('New York', 40.7, -74, 'America/New_York'));
  const la = arrival(place('Los Angeles', 34, -118, 'America/Los_Angeles'));
  assert.ok(ny - mb > 5 * HOUR && la - ny > 2 * HOUR);
});
test('adding a place never moves the other stops', () => {
  const r = withPlace(route, place('Maribor', 46.55, 15.65, 'Europe/Ljubljana'), 2026).route.filter((s) => !s.mine);
  assert.deepEqual(r.map((s) => s.arrive), route.map((s) => s.arrive));
});
test('position is continuous and phases line up', () => {
  assert.equal(locate(route, Date.UTC(2026, 11, 1)).phase, 'before');
  assert.equal(locate(route, Date.UTC(2026, 11, 26)).phase, 'after');
  let p = null;
  for (let t = route[0].depart; t < route.at(-1).arrive; t += 2000) {
    const q = locate(route, t).pos;
    if (p) assert.ok(km({ lng: p[0], lat: p[1] }, { lng: q[0], lat: q[1] }) < 600);
    p = q;
  }
  assert.equal(christmasYear(Date.UTC(2026, 11, 26)), 2026);
  assert.equal(christmasYear(Date.UTC(2027, 0, 3)), 2027);
});

test('stops sit where GeoNames says they are, in the right time zone', async () => {
  const { createRequire } = await import('node:module'), require = createRequire(import.meta.url);
  const { find } = require('geo-tz/all'), offsets = JSON.parse(readFileSync(new URL('../src/data/offsets.json', import.meta.url))).minutes;
  for (const s of stops) { const z = find(s.lat, s.lng)[0]; if (z in offsets) assert.equal(offsets[z], offsets[s.tz], s.city); }
  const vv = stops.find((s) => s.city === 'Vila Velha'); assert.ok(Math.abs(vv.lat + 20.33) < 0.1);
});
