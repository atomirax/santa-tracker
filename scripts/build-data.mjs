// Regenerates src/data/*.json from the city-timezones package (MIT).
// stops.json  = the fixed route's places (every country plus the big, well-spaced cities)
// public/cities.json = everything the place search can find
import { writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { geoDistance } from 'd3-geo';
const { cityMapping } = createRequire(import.meta.url)('city-timezones');

const COUNTRY = {
  Macedonia: 'North Macedonia', Swaziland: 'Eswatini', 'United States of America': 'United States',
  'Hong Kong S.A.R.': 'Hong Kong', 'Macau S.A.R': 'Macau', 'Vatican (Holy Sea)': 'Vatican City',
  'Czech Republic': 'Czechia', 'Congo (Brazzaville)': 'Republic of the Congo', 'Congo (Kinshasa)': 'DR Congo',
  'Federated States of Micronesia': 'Micronesia', 'The Bahamas': 'Bahamas', 'The Gambia': 'Gambia',
  Curacao: 'Curaçao', Aland: 'Åland', 'Svalbard and Jan Mayen Islands': 'Svalbard',
  'South Georgia and the Islands': 'South Georgia', 'United States Virgin Islands': 'US Virgin Islands',
  'East Timor': 'Timor-Leste', 'Guinea Bissau': 'Guinea-Bissau',
};
const CITY = { Kiev: 'Kyiv', Bombay: 'Mumbai', Calcutta: 'Kolkata', Rangoon: 'Yangon' };
const si = (city, lat, lng, pop) => ({ city, lat, lng, pop, country: 'Slovenia', tz: 'Europe/Ljubljana' });
const extra = [
  { city: 'Kiritimati', lat: 1.87, lng: -157.43, pop: 7000, country: 'Kiribati', tz: 'Pacific/Kiritimati', must: true },
  { city: 'Waitangi', lat: -43.95, lng: -176.56, pop: 200, country: 'New Zealand', tz: 'Pacific/Chatham', must: true },
  { city: 'Pago Pago', lat: -14.28, lng: -170.7, pop: 4000, country: 'American Samoa', tz: 'Pacific/Pago_Pago', must: true },
  { city: 'Alofi', lat: -19.06, lng: -169.92, pop: 600, country: 'Niue', tz: 'Pacific/Niue', must: true },
  { city: 'Taiohae', lat: -8.91, lng: -140.1, pop: 2200, country: 'French Polynesia', tz: 'Pacific/Marquesas', must: true },
  { city: 'Lord Howe Island', lat: -31.55, lng: 159.08, pop: 400, country: 'Australia', tz: 'Australia/Lord_Howe', must: true },
  { city: 'Eucla', lat: -31.68, lng: 128.88, pop: 50, country: 'Australia', tz: 'Australia/Eucla', must: true },
  si('Celje', 46.231, 15.26, 37000), si('Kranj', 46.239, 14.356, 37000), si('Koper', 45.548, 13.73, 25000),
  si('Velenje', 46.359, 15.11, 25000), si('Novo mesto', 45.804, 15.169, 23000), si('Ptuj', 46.42, 15.87, 17000),
  si('Murska Sobota', 46.662, 16.166, 11000), si('Nova Gorica', 45.956, 13.648, 13000), si('Kamnik', 46.226, 14.612, 13000),
  si('Domžale', 46.138, 14.594, 13000), si('Jesenice', 46.437, 14.053, 13000), si('Škofja Loka', 46.165, 14.306, 12000),
  si('Postojna', 45.774, 14.215, 9000), si('Bled', 46.369, 14.114, 5000),
];

let cities = cityMapping
  .filter((c) => c.timezone && c.country !== 'Antarctica' && Number.isFinite(c.lat))
  .map((c) => ({ city: CITY[c.city] ?? c.city, lat: c.lat, lng: c.lng, pop: Math.round(c.pop || 0),
    country: COUNTRY[c.country] ?? c.country, tz: c.timezone,
    region: ['US', 'CA', 'AU', 'BR', 'IN', 'MX'].includes(c.iso2) ? c.province : undefined }))
  .filter((c) => !extra.some((e) => e.city === c.city && e.country === c.country))
  .concat(extra);
const seen = new Set();
cities = cities.sort((a, b) => b.pop - a.pop).filter((c) => {
  const k = [c.city, c.country, c.region].join('|');
  return seen.has(k) ? false : seen.add(k);
});

const km = (a, b) => geoDistance([a.lng, a.lat], [b.lng, b.lat]) * 6371;
const stops = [];
const countries = new Set();
const prefer = { Slovenia: 'Ljubljana', Switzerland: 'Zürich' };
for (const c of cities) {
  if (c.must) { stops.push(c); countries.add(c.country); continue; }
  if (!countries.has(c.country) && (!prefer[c.country] || prefer[c.country] === c.city)) { stops.push(c); countries.add(c.country); }
}
for (const c of cities) {
  if (stops.length >= 330) break;
  if (c.pop > 250000 && stops.every((s) => km(s, c) > 520)) stops.push(c);
}

const tzs = [...new Set(cities.map((c) => c.tz))].sort();
const round = (n) => Math.round(n * 1000) / 1000;
const row = (c) => [c.city, c.country, round(c.lat), round(c.lng), tzs.indexOf(c.tz), ...(c.region ? [c.region] : [])];
mkdirSync('src/data', { recursive: true });
writeFileSync('src/data/stops.json', JSON.stringify(stops.map((c) => ({ city: c.city, country: c.country, lat: round(c.lat), lng: round(c.lng), tz: c.tz }))));
writeFileSync('public/cities.json', JSON.stringify({ tzs, cities: cities.map(row) }));
copyFileSync('node_modules/world-atlas/countries-50m.json', 'public/world-50m.json');
copyFileSync('node_modules/world-atlas/land-110m.json', 'public/world-110m.json');
console.log(stops.length, 'stops', cities.length, 'cities', tzs.length, 'time zones');
