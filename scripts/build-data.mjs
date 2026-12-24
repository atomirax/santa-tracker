// Rebuilds the place data from GeoNames (CC BY 4.0, via all-the-cities) and assigns each
// place the time zone whose real-world boundary contains it (via geo-tz).
//   public/cities.json   every town the search and the location lookup know
//   src/data/stops.json  Santa's route: positions are checked, time zones and populations refreshed
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const all = require('all-the-cities'), { find } = require('geo-tz/all');

const RENAME = { 'New York City': 'New York', 'Ulan Bator': 'Ulaanbaatar', 'Juárez': 'Ciudad Juárez', 'Panamá': 'Panama City', 'Rostov-na-Donu': 'Rostov-on-Don' };
const rad = Math.PI / 180;
const km = (a, b) => 12742 * Math.asin(Math.sqrt(Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2));
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
const offsetName = (tz) => new Intl.DateTimeFormat('en', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(Date.UTC(2026, 11, 25)).find((p) => p.type === 'timeZoneName').value;

const towns = all.filter((c) => !['PPLH', 'PPLQ', 'PPLW'].includes(c.featureCode))
  .map((c) => ({ city: RENAME[c.name] ?? c.name, cc: c.country, admin: c.adminCode, pop: c.population, lat: c.loc.coordinates[1], lng: c.loc.coordinates[0] }));

// ---- search list
const kept = towns.filter((c) => c.pop >= 15000 || (c.cc === 'SI' && c.pop >= 1000)).sort((a, b) => b.pop - a.pop);
const tzs = [], idx = new Map();
const rows = kept.flatMap((c) => {
  const tz = find(c.lat, c.lng)[0]; if (!tz || tz.startsWith('Etc/')) return [];
  if (!idx.has(tz)) { idx.set(tz, tzs.length); tzs.push(tz); }
  return [[c.city, c.cc, +c.lat.toFixed(3), +c.lng.toFixed(3), idx.get(tz), c.pop, ...(c.cc === 'US' ? [c.admin] : [])]];
});
writeFileSync('public/cities.json', JSON.stringify({ tzs, cities: rows }));

// ---- route
// Route names that were outdated or ambiguous, and the GeoNames entry each one means.
const NAME = { 'København': 'Copenhagen', Kuwait: 'Kuwait City', Guatemala: 'Guatemala City', Agana: 'Hagåtña', Andorra: 'Andorra la Vella', Ujungpandang: 'Makassar', Vishakhapatnam: 'Visakhapatnam', Raurkela: 'Rourkela', Rostov: 'Rostov-on-Don', Banghazi: 'Benghazi', Niyala: 'Nyala', Qaraghandy: 'Karaganda', 'Sao Tome': 'São Tomé', Belem: 'Belém' };
const SAME = { 'Santa Cruz': 'Santa Cruz de la Sierra', 'Tel Aviv-Yafo': 'Tel Aviv', Santiago: 'Santiago de los Caballeros', Rarotonga: 'Avarua', 'Las Palmas': 'Las Palmas de Gran Canaria', Karaganda: 'Karagandy', 'Grand Turk': 'Cockburn Town' };
const FIX = { 'Vila Velha|Brazil': { lat: -20.33, lng: -40.292 } };
const stops = JSON.parse(readFileSync('src/data/stops.json')).map((s) => {
  const t = { ...s, ...FIX[`${s.city}|${s.country}`] };
  if (s.city !== 'Kuwait' || s.country === 'Kuwait') t.city = NAME[s.city] ?? s.city;
  const tz = find(t.lat, t.lng)[0];
  if (tz && !tz.startsWith('Etc/') && offsetName(tz) !== offsetName(t.tz)) { console.log('time zone corrected:', t.city, t.tz, '->', tz); t.tz = tz; }
  const near = towns.filter((c) => Math.abs(c.lat - t.lat) < 0.4 && km(c, t) < 30);
  const same = near.filter((c) => fold(c.city) === fold(t.city) || c.city === SAME[t.city]).sort((a, b) => b.pop - a.pop)[0];
  if (!same) console.log('no exact name match:', t.city, '/', t.country, '-> population left out; nearest is', near.sort((a, b) => km(a, t) - km(b, t))[0]?.city);
  t.pop = same?.pop ?? 0;
  return t;
});
writeFileSync('src/data/stops.json', JSON.stringify(stops));

// ---- UTC offsets on Christmas Eve, so an out-of-date browser can't show the wrong hour
// (parts of Canada changed their clock rules during 2026).
const YEAR = 2026, mins = (tz) => { const m = offsetName(tz).match(/([+-])(\d+):(\d+)/); return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) : 0; };
writeFileSync('src/data/offsets.json', JSON.stringify({ year: YEAR, tzdb: process.versions.tz, minutes: Object.fromEntries([...new Set([...tzs, ...stops.map((s) => s.tz)])].sort().map((z) => [z, mins(z)])) }));

copyFileSync('node_modules/world-atlas/countries-50m.json', 'public/world-50m.json');
console.log(rows.length, 'towns,', tzs.length, 'time zones,', stops.length, 'stops,', stops.reduce((a, s) => a + s.pop, 0), 'people at the stops');
