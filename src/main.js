import '@fontsource-variable/fredoka/wdth.css';
import './style.css';
import stops from './data/stops.json';
import { buildRoute, withPlace, locate, christmasYear, HOUR } from './route.js';
import { createGlobe, BULBS } from './globe.js';
import { createSnow } from './snow.js';
import { sleigh } from './sleigh.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

// ---- clock: corrected by the server; ?t=2026-12-25T06:00Z previews another moment
let skew = 0;
const preview = Date.parse(new URLSearchParams(location.search).get('t') ?? '');
if (!Number.isNaN(preview)) skew = preview - Date.now();
const now = () => Date.now() + skew;

const clock = (t, tz) => new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(t);
const day = (t, tz) => new Intl.DateTimeFormat('en', { weekday: 'long', timeZone: tz }).format(t);
const date = (t, tz) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: tz }).format(t);
const dayKey = (t, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(t);
const name = (s) => (s.home ? 'the North Pole' : s.city === s.country ? s.city : `${s.city}, ${s.country}`);

// ---- state
let year = christmasYear(now());
let base = buildRoute(stops, year);
let place = null, route = base, mineAt = -1;
let view = 'santa', showAll = false, lastListKey = '';

function setPlace(p, remember) {
  place = p;
  ({ route, index: mineAt } = withPlace(base, p, year));
  if (remember) try { localStorage.setItem('santa-place', JSON.stringify(p)); } catch {}
  lastListKey = ''; globe.dirty = true;
  renderCompare(); tick();
}

// ---- finding the visitor
let citiesPromise;
const loadCities = () => (citiesPromise ??= fetch('/cities.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(({ tzs, cities }) => cities.map(([city, country, lat, lng, z, region]) => ({ city, country, lat, lng, tz: tzs[z], region })))
  .catch((e) => { citiesPromise = null; throw e; }));
const offset = (tz) => new Intl.DateTimeFormat('en', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(now()).find((x) => x.type === 'timeZoneName').value;

async function findPlace() {
  try { const s = JSON.parse(localStorage.getItem('santa-place')); if (s?.tz && Number.isFinite(s.lat)) { offset(s.tz); fetchWhere().catch(() => {}); return s; } } catch {}
  try {
    const w = await fetchWhere();
    // If the connection and the device disagree about the time it is probably a VPN: trust the device.
    if (w.tz && w.lat != null && w.lng != null && offset(w.tz) === offset(browserTz)) {
      const country = w.country ? new Intl.DisplayNames('en', { type: 'region' }).of(w.country) : '';
      return { city: w.city || country, country, lat: w.lat, lng: w.lng, tz: w.tz };
    }
  } catch {}
  const all = await loadCities().catch(() => stops);
  const tail = browserTz.split('/').pop().replaceAll('_', ' ');
  return all.find((c) => c.tz === browserTz && c.city === tail) ?? all.find((c) => c.tz === browserTz)
    ?? all.find((c) => offset(c.tz) === offset(browserTz)) ?? stops.find((s) => s.city === 'London');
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
  const t = now(), L = locate(route, t);
  if (christmasYear(t) !== year) { year = christmasYear(t); base = buildRoute(stops, year); if (place) return setPlace(place); route = base; }

  if (place) {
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
  text('tag', L.phase === 'flying' ? `Next: ${b.home ? 'North Pole' : b.city}` : a.home ? 'North Pole' : a.city);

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

// ---- globe
const sky = $('sky'), canvas = $('globe'), santa = $('santa'), tag = $('tag');
santa.innerHTML = `<div class="flip"><div class="tilt">${sleigh}</div></div>`;
const flip = santa.firstChild, tilt = flip.firstChild;
const globe = createGlobe(canvas), snow = createSnow($('snow'));
let cam = null, drag = null, wind = 1, facing = -1, lastDraw = 0, drawnAt = -1, movingUntil = 0, wide = true;

function resize() {
  const w = sky.clientWidth, h = sky.clientHeight;
  wide = matchMedia('(min-width: 900px)').matches;
  if (wide) { const r = Math.min(h * 0.62, w * 0.36); globe.resize(w, h, w * 0.69, h * 0.6, r); }
  else { const r = Math.min(w * 0.62, h * 0.62); globe.resize(w, h, w / 2, h * 0.66, r); }
  snow.resize(w, h);
}
new ResizeObserver(() => { resize(); paint(performance.now()); }).observe(sky);

const wrap = (d) => ((d + 540) % 360) - 180;
function setView(v) {
  view = v;
  $('view-santa').setAttribute('aria-pressed', v === 'santa'); $('view-me').setAttribute('aria-pressed', v === 'me');
}
$('view-santa').onclick = () => setView('santa');
$('view-me').onclick = () => (place ? setView('me') : openPicker());
canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, cam: [...cam] }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const k = 57.3 / globe.radius(), dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (view !== 'free' && Math.hypot(dx, dy) < 5) return;
  if (view !== 'free') setView('free');
  cam = [wrap(drag.cam[0] - dx * k), Math.max(-75, Math.min(75, drag.cam[1] + dy * k))];
  movingUntil = performance.now() + 140; globe.dirty = true;
});
for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, () => { drag = null; });

function paint(ms) {
  const t = now(), L = locate(route, t);
  const target = view === 'me' && place ? [place.lng, place.lat] : view === 'santa' ? L.pos : null;
  if (target) {
    const goal = [target[0], Math.max(-62, Math.min(62, target[1] - 6))];
    cam ??= goal;
    const dx = wrap(goal[0] - cam[0]), dy = goal[1] - cam[1], far = Math.hypot(dx, dy);
    if (far > 0.12 || view === 'me' && far > 0.001) {
      const k = calm.matches || far < 0.3 ? 1 : 0.075;
      cam = [wrap(cam[0] + dx * k), cam[1] + dy * k];
      if (far > 1) movingUntil = ms + 140;
      globe.dirty = true;
    }
  }
  const moving = ms < movingUntil;
  if (!moving && movingUntil) { movingUntil = 0; globe.dirty = true; }
  globe.proj.rotate([-cam[0], -cam[1]]);
  if (globe.dirty || L.at !== drawnAt || ms - lastDraw > 4000) {
    lastDraw = ms; drawnAt = L.at; globe.draw({ route, at: L.at, santa: L.pos, mine: place, t, moving });
  }

  const p = globe.point(L.pos);
  santa.hidden = tag.hidden = !p;
  if (p) {
    let ang = 0;
    if (L.phase === 'flying') {
      const b = route[L.next]; const hd = globe.heading(L.pos, [b.lng, b.lat]);
      const c = Math.cos((hd * Math.PI) / 180);
      if (Math.abs(c) > 0.12) facing = c < 0 ? -1 : 1;
      ang = Math.max(-24, Math.min(24, Math.asin(Math.sin((hd * Math.PI) / 180)) * 57.3 * 0.45));
    }
    santa.classList.toggle('flying', L.phase === 'flying');
    santa.style.transform = `translate(${p[0]}px, ${p[1]}px)`;
    flip.style.transform = `scaleX(${facing})`; tilt.style.transform = `rotate(${ang}deg)`;
    tag.style.transform = `translate(${p[0]}px, ${p[1]}px) translate(-50%, 16px)`;
  }
  wind += ((L.phase === 'flying' ? -facing : 0.15) - wind) * 0.02;
  if (!calm.matches) snow.draw(ms, wind);
}
function frame(ms) { requestAnimationFrame(frame); paint(ms); }

// ---- place picker
const picker = $('picker'), q = $('q');
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
async function search() {
  const list = $('results');
  let all;
  try { all = await loadCities(); } catch { list.replaceChildren(); $('picker-note').textContent = 'The list of places didn’t load. Check your connection and type again.'; return; }
  const s = fold(q.value.trim());
  const hit = s ? all.filter((c) => fold(c.city).startsWith(s)).concat(all.filter((c) => !fold(c.city).startsWith(s) && (fold(c.country).startsWith(s) || fold(c.region ?? '').startsWith(s) || fold(c.city).includes(s)))).slice(0, 8)
    : ['Ljubljana', 'London', 'New York', 'Los Angeles', 'Tokyo', 'Sydney'].map((n) => all.find((c) => c.city === n)).filter(Boolean);
  $('picker-note').textContent = s && !hit.length ? 'No match. Try the nearest bigger town.' : '';
  list.replaceChildren(...hit.map((c) => {
    const li = el('li'), b = el('button'); b.type = 'button';
    b.append(el('b', '', c.city), el('span', '', [c.region, c.country].filter(Boolean).join(', ')));
    b.onclick = () => { setPlace(c, true); picker.close(); setView('me'); scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); };
    li.append(b); return li;
  }));
}
function openPicker() { q.value = ''; picker.showModal(); q.focus(); search(); }
q.addEventListener('input', search);
q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('results').querySelector('button')?.click(); } });
picker.addEventListener('click', (e) => { if (e.target === picker) picker.close(); });
$('change').onclick = $('change2').onclick = openPicker;
$('all').onclick = () => { showAll = !showAll; $('all').textContent = showAll ? 'Show fewer stops' : 'Show the whole route'; $('all').setAttribute('aria-expanded', showAll); tick(); };

resize(); renderCompare(); tick(); setInterval(tick, 250); requestAnimationFrame(frame);
findPlace().then((p) => { if (!place) setPlace(p); });
