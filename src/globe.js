import { geoOrthographic, geoPath, geoCircle, geoDistance, geoGraticule10, geoInterpolate } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import { sunPosition } from './route.js';

export const BULBS = ['#ff5a4e', '#ffc542', '#54d08a', '#ff9ec4'];
const RAD = Math.PI / 180;

export function createGlobe(canvas) {
  const ctx = canvas.getContext('2d');
  const proj = geoOrthographic().clipAngle(90).precision(0.4);
  const path = geoPath(proj, ctx);
  let w = 0, h = 0, r = 100, coarse = null, fine = null, borders = null;

  fetch('/world-110m.json').then((x) => x.json()).then((t) => { coarse = feature(t, t.objects.land); api.dirty = true; });
  fetch('/world-50m.json').then((x) => x.json()).then((t) => {
    fine = feature(t, t.objects.land);
    borders = mesh(t, t.objects.countries, (a, b) => a !== b);
    api.dirty = true;
  }).catch(() => {});

  const visible = (p) => { const [l, f] = proj.rotate(); return geoDistance(p, [-l, -f]) < 1.55; };

  const api = {
    dirty: true, proj,
    radius: () => r,
    resize(cssW, cssH, cx, cy, radius) {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = cssW; h = cssH; r = radius;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      proj.translate([cx, cy]).scale(r);
      api.dirty = true;
    },
    point(p) { return visible(p) ? proj(p) : null; },
    draw({ route, at, santa, mine, t, moving }) {
      const [cx, cy] = proj.translate();
      ctx.clearRect(0, 0, w, h);
      const disc = () => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); };

      // a thin rim of air
      ctx.lineWidth = r * 0.035; ctx.strokeStyle = 'rgba(151,196,255,.22)';
      ctx.beginPath(); ctx.arc(cx, cy, r * 1.0175, 0, 7); ctx.stroke();
      disc(); ctx.fillStyle = '#2a61b0'; ctx.fill();
      ctx.beginPath(); path(geoGraticule10()); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.stroke();

      const land = moving ? coarse ?? fine : fine ?? coarse;
      if (land) { ctx.beginPath(); path(land); ctx.fillStyle = '#f4f8ff'; ctx.fill(); }
      if (borders && !moving) { ctx.beginPath(); path(borders); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(60,104,170,.42)'; ctx.stroke(); }

      // night, softened at the edge by stacking a few circles
      const [sl, sf] = sunPosition(t);
      for (const [a, o] of [[90, 0.2], [84, 0.2], [78, 0.24]]) {
        ctx.beginPath(); path(geoCircle().center([sl + 180, -sf]).radius(a).precision(3)());
        ctx.fillStyle = `rgba(20,62,150,${o})`; ctx.fill();
      }

      // the wire between bulbs: solid where he has been, dashed for the next few hops
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const line = (pts) => { ctx.beginPath(); path({ type: 'LineString', coordinates: pts }); };
      const done = route.slice(0, at + 1).map((s) => [s.lng, s.lat]);
      if (at > 0 || route[0].lat !== santa[1]) done.push(santa);
      if (done.length > 1) { line(done); ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(255,214,120,.75)'; ctx.stroke(); }
      const ahead = [santa, ...route.slice(at + 1, at + 7).map((s) => [s.lng, s.lat])];
      if (ahead.length > 1) { line(ahead); ctx.setLineDash([1, 7]); ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.stroke(); ctx.setLineDash([]); }

      const size = Math.max(2.4, Math.min(4.4, r / 130));
      route.forEach((s, i) => {
        if (s.home) return;
        const p = api.point([s.lng, s.lat]);
        if (!p || p[0] < -20 || p[0] > w + 20 || p[1] < -20 || p[1] > h + 20) return;
        const c = BULBS[i % BULBS.length];
        if (i <= at) {
          ctx.fillStyle = c; ctx.globalAlpha = 0.28; ctx.beginPath(); ctx.arc(p[0], p[1], size * 2.5, 0, 7); ctx.fill();
          ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(p[0], p[1], size, 0, 7); ctx.fill();
        } else {
          ctx.beginPath(); ctx.arc(p[0], p[1], size * 0.72, 0, 7); ctx.fillStyle = '#16346b'; ctx.fill();
          ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.stroke();
        }
      });

      const pole = api.point([0, 89.99]);
      if (pole) {
        ctx.fillStyle = '#ff5a4e'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(pole[0], pole[1]); ctx.lineTo(pole[0], pole[1] - 20); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(pole[0], pole[1] - 21); ctx.lineTo(pole[0] + 14, pole[1] - 16); ctx.lineTo(pole[0], pole[1] - 11); ctx.fill();
      }
      const me = mine && api.point([mine.lng, mine.lat]);
      if (me) {
        // a little house marks the visitor's place
        const [x, y] = me;
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y - 1, 15, 0, 7); ctx.fill();
        ctx.fillStyle = '#e23b3b'; ctx.beginPath(); ctx.moveTo(x - 9, y - 1); ctx.lineTo(x, y - 10); ctx.lineTo(x + 9, y - 1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#173a75'; ctx.fillRect(x - 6, y - 1, 12, 8);
        ctx.fillStyle = '#ffc542'; ctx.fillRect(x - 2, y + 1, 4, 6);
      }
      api.dirty = false;
    },
    /** Screen direction of travel at a point, or 0 when it can't be told. */
    heading(from, to) {
      const a = proj(from), b = proj(geoInterpolate(from, to)(Math.min(1, 0.02 / (geoDistance(from, to) || 1))));
      return Math.atan2(b[1] - a[1], b[0] - a[0]) / RAD;
    },
  };
  return api;
}
