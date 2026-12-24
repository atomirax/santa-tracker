import '@fontsource-variable/fredoka/wdth.css';
import './style.css';
import stops from './data/stops.json';
import { buildRoute, withPlace, locate, christmasYear, knownOffset, HOUR, km } from './route.js';
import { setSound } from './sound.js';

const BULBS = ['#ff5a4e', '#ffc542', '#54d08a', '#ff9ec4'];

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

// ---- clock: corrected by the server; ?t=2026-12-25T06:00Z previews another moment
let skew = 0;
const preview = Date.parse(new URLSearchParams(location.search).get('t') ?? '');
if (!Number.isNaN(preview)) skew = preview - Date.now();
const now = () => Date.now() + skew;

const show = (locale, opts) => (t, tz) => { const o = tz ? knownOffset(tz, t) : null; return new Intl.DateTimeFormat(locale, { ...opts, timeZone: o === null ? tz : 'UTC' }).format(t + (o ?? 0)); };
const clock = show(undefined, { hour: 'numeric', minute: '2-digit' });
const day = show('en', { weekday: 'long' });
const date = show('en-GB', { day: 'numeric', month: 'long' });
const dayKey = show('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' });
const name = (s) => (s.home ? 'the North Pole' : s.city === s.country ? s.city : `${s.city}, ${s.country}`);

// ---- state
let year = christmasYear(now());
let base = buildRoute(stops, year);
let place = null, route = base, mineAt = -1;
let showAll = false, lastListKey = '', routeId = 0;

// ---- time travel: the globe can show another moment while the countdown stays live
let travel = null;
const vnow = () => (travel ? Math.min(route.at(-1).arrive + 1000, travel.from + (Date.now() - travel.since) * travel.rate) : now());

function setPlace(p, remember) {
  place = p;
  ({ route, index: mineAt } = withPlace(base, p, year));
  if (remember) try { localStorage.setItem('santa-place', JSON.stringify(p)); } catch {}
  lastListKey = ''; routeId++; measure();
  renderCompare(); tick();
}

// ---- finding the visitor
let citiesPromise;
const loadCities = () => (citiesPromise ??= fetch('/cities.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(({ tzs, cities }) => { const names = new Intl.DisplayNames('en', { type: 'region' }); return cities.map(([city, cc, lat, lng, z, pop, region]) => ({ city, country: names.of(cc), lat, lng, tz: tzs[z], pop, region })); })
  .catch((e) => { citiesPromise = null; throw e; }));
const offset = (tz) => new Intl.DateTimeFormat('en', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(now()).find((x) => x.type === 'timeZoneName').value;

async function findPlace() {
  try { const s = JSON.parse(localStorage.getItem('santa-place')); if (s?.tz && Number.isFinite(s.lat)) { offset(s.tz); fetchWhere().catch(() => {}); return s; } } catch {}
  try {
    const w = await fetchWhere();
    // If the connection and the device disagree about the time it is probably a VPN: trust the device.
    if (w.tz && w.lat != null && w.lng != null && offset(w.tz) === offset(browserTz)) {
      const country = w.country ? new Intl.DisplayNames('en', { type: 'region' }).of(w.country) : '';
      return { city: w.city || country, country, lat: w.lat, lng: w.lng, tz: w.tz, source: 'connection' };
    }
  } catch {}
  const all = await loadCities().catch(() => stops);
  const tail = browserTz.split('/').pop().replaceAll('_', ' ');
  const guess = all.find((c) => c.tz === browserTz && c.city === tail) ?? all.find((c) => c.tz === browserTz)
    ?? all.find((c) => offset(c.tz) === offset(browserTz)) ?? stops.find((s) => s.city === 'London');
  return { ...guess, source: 'clock' };
}
/** The device's own position, matched to the nearest real town. It never leaves the device. */
async function locateDevice() {
  const where = await new Promise((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }));
  const { latitude: lat, longitude: lng } = where.coords, all = await loadCities();
  const town = all.reduce((a, c) => (km(c, { lat, lng }) < km(a, { lat, lng }) ? c : a));
  return { ...town, lat, lng, source: 'device' };
}
async function fetchWhere() {
  const t0 = Date.now(), r = await fetch('/api/where', { signal: AbortSignal.timeout(4000) });
  const w = await r.json();
  if (Number.isNaN(preview) && w.now) { const d = w.now - (t0 + Date.now()) / 2; if (Math.abs(d) > 3000) skew = d; }
  return w;
}

// ---- text
const timer = $('timer');
function setTimer(parts) {
  const key = parts.map((p) => p[1]).join();
  if (timer.dataset.key !== key) {
    timer.dataset.key = key;
    timer.replaceChildren(...parts.map(([v, unit]) => {
      const u = el('span', 'unit'), n = el('span', 'num');
      n.append(...String(v).split('').map((d) => el('span', 'd', d))); u.append(n);
      if (unit) u.append(el('span', 'lab', unit));
      return u;
    }));
  } else parts.forEach(([v], i) => {
    const n = timer.children[i].firstChild, s = String(v);
    if (n.textContent !== s) n.replaceChildren(...s.split('').map((d) => el('span', 'd', d)));
  });
}
const pad = (n) => String(n).padStart(2, '0');
function countdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
  return d ? [[d, d === 1 ? 'day' : 'days'], [pad(h), 'hours'], [pad(m), 'min'], [pad(s % 60), 'sec']]
    : [[pad(h), 'hours'], [pad(m), 'min'], [pad(s % 60), 'sec']];
}
const short = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor(s / 60) % 60} min` : s >= 60 ? `${Math.floor(s / 60)} min ${pad(s % 60)} s` : `${s} s`; };
const text = (id, v) => { if ($(id).textContent !== v) $(id).textContent = v; };

function tick() {
  let t = now();
  if (christmasYear(t) !== year) { year = christmasYear(t); base = buildRoute(stops, year); if (place) return setPlace(place); route = base; routeId++; measure(); }

  if (place) {
    text('source', { connection: 'Town estimated from your internet connection.', clock: 'Town guessed from your device’s time zone.', device: 'Using your device’s exact location.' }[place.source] ?? '');
    const me = route[mineAt], tz = place.tz;
    const elsewhere = offset(tz) !== offset(browserTz) ? ` That’s ${clock(me.arrive)} where you are.` : '';
    if (t < me.arrive) {
      text('headline', `Santa reaches ${place.city} in`);
      setTimer(countdown(me.arrive - t));
      text('when', `He lands on ${day(me.arrive, tz)}, ${date(me.arrive, tz)}, at ${clock(me.arrive, tz)}${elsewhere ? ' local time.' : '.'}${elsewhere}`);
    } else if (t < me.depart) {
      text('headline', `Santa is in ${place.city}`);
      setTimer([['Shhh!', '']]);
      text('when', 'He’s delivering presents right now. Eyes closed!');
    } else {
      text('headline', `Santa came to ${place.city} at`);
      setTimer([[clock(me.arrive, tz), '']]);
      text('when', `He landed on ${day(me.arrive, tz)}, ${date(me.arrive, tz)}.${elsewhere} Merry Christmas!`);
    }
  }

  t = vnow(); const L = locate(route, t);
  const a = route[L.at], b = L.next != null ? route[L.next] : null;
  if (L.phase === 'before') {
    text('now-main', 'Santa is at the North Pole');
    text('now-next', `He’s loading the sleigh and takes off in ${short(route[0].depart - t)}.`.replace(/in (\d+) h.*$/, (m, h) => (+h > 47 ? `in ${Math.floor(h / 24)} days.` : m)));
  } else if (L.phase === 'after') {
    text('now-main', 'Santa is home at the North Pole');
    text('now-next', `Every stop is done. He flies again on 24 December ${year + 1}.`);
  } else if (L.phase === 'landed') {
    text('now-main', `Santa is in ${name(a)}`);
    text('now-next', b.home ? `Last stop. He heads home in ${short(a.depart - t)}.` : `Next is ${name(b)}. He takes off in ${short(a.depart - t)}.`);
  } else {
    text('now-main', `Santa is flying to ${name(b)}`);
    text('now-next', `He left ${name(a)} and has ${Math.round(L.left).toLocaleString('en')} km to go. He lands in ${short(b.arrive - t)}.`);
  }
  renderLive(L, t);

  const label = [...timer.children].map((u) => [...u.children].map((c) => c.textContent).join(' ')).join(' ');
  timer.setAttribute('aria-label', label);

  const key = [L.at, L.phase, showAll, mineAt, year].join();
  if (key !== lastListKey) { lastListKey = key; renderStops(L); }
  document.documentElement.dataset.ready = '1';
}

function renderStops(L) {
  const total = route.length - 2, done = Math.min(total, L.phase === 'before' ? 0 : L.at);
  text('route-h', L.phase === 'after' ? 'Where he’s been' : 'Where he’s going next');
  text('route-sub', done === total ? `All ${total} stops are done.` : `${done} of ${total} stops done. Times are local to each place${place ? `, then in ${place.city} time` : ''}.`);
  const from = L.phase === 'after' ? route.length - 9 : Math.max(1, L.at - 1);
  const to = Math.min(route.length - 1, from + 8);
  let idx = showAll ? route.map((_, i) => i).slice(1, -1) : route.map((_, i) => i).slice(from, to);
  const here = L.phase === 'flying' ? L.next : L.at;
  if (mineAt > 0 && !idx.includes(mineAt)) mineAt < idx[0] ? idx.unshift(mineAt) : idx.push(mineAt);
  $('stops').replaceChildren(...idx.map((i, n) => {
    const s = route[i], lit = i <= L.at && L.phase !== 'before';
    const li = el('li', [lit && 'lit', i === mineAt && 'mine', i === here && L.phase !== 'before' && L.phase !== 'after' && 'current', n && idx[n - 1] !== i - 1 && 'gap'].filter(Boolean).join(' '));
    li.style.setProperty('--c', BULBS[i % BULBS.length]);
    const where = el('span', 'where'); where.append(el('b', '', s.city), el('span', '', s.city === s.country ? '' : s.country));
    if (i === mineAt) where.append(el('em', '', 'Your place'));
    else if (li.classList.contains('current')) where.append(el('em', '', L.phase === 'landed' ? 'He’s here' : 'On his way'));
    li.append(where, el('time', 'there', s.home ? '' : clock(s.arrive, s.tz)));
    if (place) {
      const cell = el('time', 'yours', clock(s.arrive, place.tz));
      const k = dayKey(s.arrive, place.tz);
      cell.title = `${date(s.arrive, place.tz)}, ${place.city} time`;
      if (k.endsWith('-24')) cell.append(el('small', '', ' 24 Dec')); else cell.append(el('small', '', ' 25 Dec'));
      li.append(cell);
    }
    return li;
  }));
}

function renderCompare() {
  const at = (p) => { const r = withPlace(base, p, year); return r.route[r.index].arrive; };
  const pick = [['Slovenia', 'Ljubljana', 46.055, 14.515, 'Europe/Ljubljana'], ['United Kingdom', 'London', 51.5, -0.117, 'Europe/London'],
    ['US East', 'New York', 40.75, -73.98, 'America/New_York'], ['US West', 'Los Angeles', 33.99, -118.18, 'America/Los_Angeles']]
    .map(([l, city, lat, lng, tz]) => ({ l, t: at({ city, country: l, lat, lng, tz }), city, tz }));
  const first = pick[0].t;
  $('compare').replaceChildren(...pick.flatMap((p) => {
    const h = Math.round((p.t - first) / HOUR);
    const dd = el('dd'); dd.append(el('b', '', clock(p.t, p.tz)), el('span', '', h < 1 ? 'local time' : `local time, about ${h} ${h === 1 ? 'hour' : 'hours'} after Slovenia`));
    const dt = el('dt'); dt.append(el('b', '', p.city), el('span', '', p.l));
    const row = el('div'); row.append(dt, dd); return [row];
  }));
}

// ---- live numbers and the time slider
let flown = [], reached = [], people = 0;
function measure() {
  let sum = 0; people = 0; reached = route.map((r) => (people += r.pop ?? 0)); flown = route.map((r, i) => (i ? (sum += km(route[i - 1], r)) : 0));
  const s = $('scrub'); s.min = route[0].depart; s.max = route.at(-1).arrive;
  if (mineAt > 0) { $('scrub-me').style.left = `${(((route[mineAt].arrive - s.min) / (s.max - s.min)) * 100).toFixed(2)}%`; $('scrub-me').hidden = false; }
}
const num = new Intl.NumberFormat('en');
function renderLive(L, t) {
  const a = route[L.at], b = route[L.next];
  // real population of every town he has reached so far
  text('s-people', num.format(reached[L.at]));
  text('s-km', `${num.format(Math.round(L.phase === 'before' ? 0 : L.phase === 'after' ? flown.at(-1) : flown[L.next] - (L.phase === 'landed' ? km(a, b) : L.left)))} km`);
  let speed = 0;
  if (L.phase === 'flying') speed = Math.max(0, locate(route, t - 1000).left - L.left) * 3600;
  text('s-speed', L.phase === 'flying' ? `${num.format(Math.round(speed / 100) * 100)} km/h` : L.phase === 'landed' ? 'Circling rooftops' : 'Parked');
  const here = L.phase === 'flying' ? b : a;
  text('s-clock', here.home ? 'Any time he likes' : clock(t, here.tz));

  const s = $('scrub'), v = Math.max(+s.min, Math.min(+s.max, t));
  if (!scrubbing) s.value = v;
  s.style.setProperty('--p', `${((v - s.min) / (s.max - s.min)) * 100}%`);
  const tz = place?.tz, label = `${clock(v, tz)}, ${date(v, tz)}`;
  s.setAttribute('aria-valuetext', label);
  text('scrub-now', travel ? `${travel.rate > 1 ? 'Fast forward' : 'Time travel'}: ${label}` : L.phase === 'before' ? 'He hasn’t taken off yet. Drag to see the plan.' : L.phase === 'after' ? 'Drag to replay the night' : `Live: ${clock(t, tz)}`);
  $('live').hidden = !travel; $('fast').setAttribute('aria-pressed', String((travel?.rate ?? 1) > 1));
}
let scrubbing = false;
function goTo(t, rate = 1) { travel = { from: t, since: Date.now(), rate }; tick(); }
$('scrub').addEventListener('input', (e) => { scrubbing = true; goTo(+e.target.value, travel?.rate ?? 1); });
$('scrub').addEventListener('change', () => { scrubbing = false; });
$('live').onclick = () => { travel = null; tick(); };
$('fast').onclick = () => { const on = (travel?.rate ?? 1) > 1; let t = vnow(); if (t >= route.at(-1).arrive || t < route[0].depart) t = route[0].depart; goTo(t, on ? 1 : 60); };

// ---- the 3D world, loaded after the countdown is already on screen
const views = [...document.querySelectorAll('[data-view]')];
const showMode = (m) => views.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === m)));
let world = null, pendingView = null;
const setView = (m) => { if (world) { world.setMode(m); showMode(m); } else pendingView = m; };
views.forEach((b) => { b.onclick = () => (b.dataset.view === 'home' && !place ? openPicker() : setView(b.dataset.view)); });
async function startWorld() {
  try {
    const { createScene } = await import('./world/scene.js');
    world = await createScene($('globe'), $('labels'), { calm: () => calm.matches, onMode: showMode,
      getState: () => { const t = vnow(); return { t, L: locate(route, t), route, routeId, mine: place, mineAt, speed: travel?.rate ?? 1 }; } });
    if (import.meta.env.DEV) window.world = world;
    showMode(calm.matches ? 'globe' : 'cinema'); if (pendingView) setView(pendingView);
    $('sky').classList.add('ready');
    loadCities().then((c) => world.setTowns(c.filter((x) => x.pop >= 40000 || x.country === 'Slovenia'))).catch(() => world.setTowns(stops));
  } catch (e) {
    console.error(e);
    $('sky').classList.add('failed');
  }
}
$('zoom-in').onclick = () => world?.zoomBy(0.75); $('zoom-out').onclick = () => world?.zoomBy(1.33);
let sound = false;
$('sound').onclick = async () => { sound = !sound; $('sound').setAttribute('aria-pressed', String(sound)); $('sound').querySelector('span').textContent = sound ? 'Music on' : 'Music off'; await setSound(sound); };
document.addEventListener('visibilitychange', () => { if (sound) setSound(!document.hidden); });

// ---- place picker
const picker = $('picker'), q = $('q');
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
async function search() {
  const list = $('results');
  let all;
  try { all = await loadCities(); } catch { list.replaceChildren(); $('picker-note').textContent = 'The list of places didn’t load. Check your connection and type again.'; return; }
  const s = fold(q.value.trim());
  const hit = s ? all.filter((c) => fold(c.city).startsWith(s)).concat(all.filter((c) => !fold(c.city).startsWith(s) && (fold(c.country).startsWith(s) || fold(c.region ?? '').startsWith(s) || fold(c.city).includes(s)))).slice(0, 24)
    : ['Ljubljana', 'London', 'New York', 'Los Angeles', 'Tokyo', 'Sydney'].map((n) => all.find((c) => c.city === n)).filter(Boolean);
  $('picker-note').textContent = s && !hit.length ? 'No match. Try the nearest bigger town.' : '';
  const once = new Set(), unique = hit.filter((c) => { const k = [c.city, c.country, c.region].join(); return !once.has(k) && once.add(k); }).slice(0, 8);
  list.replaceChildren(...unique.map((c) => {
    const li = el('li'), b = el('button'); b.type = 'button';
    b.append(el('b', '', c.city), el('span', '', [c.region, c.country].filter(Boolean).join(', ')));
    b.onclick = () => { setPlace(c, true); picker.close(); setView('home'); scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); };
    li.append(b); return li;
  }));
}
function openPicker() { q.value = ''; picker.showModal(); q.focus(); search(); }
q.addEventListener('input', search);
q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('results').querySelector('button')?.click(); } });
picker.addEventListener('click', (e) => { if (e.target === picker) picker.close(); });
$('gps').onclick = async () => {
  const note = $('picker-note'); note.textContent = 'Finding you. Allow location access if your browser asks.';
  try { setPlace(await locateDevice(), true); note.textContent = ''; picker.close(); setView('home'); }
  catch (e) { note.textContent = e.code === 1 ? 'Location access is blocked. Allow it in your browser’s settings, or type your town.' : 'Your device couldn’t find its location. Type your town instead.'; }
};
$('change').onclick = $('change2').onclick = openPicker;
$('all').onclick = () => { showAll = !showAll; $('all').textContent = showAll ? 'Show fewer stops' : 'Show the whole route'; $('all').setAttribute('aria-expanded', showAll); tick(); };

measure(); renderCompare(); tick(); setInterval(tick, 250); startWorld();
findPlace().then((p) => { if (!place) setPlace(p); });
