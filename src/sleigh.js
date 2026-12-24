// Santa, drawn as cut paper. Faces right; the page mirrors him when he heads west.
const deer = (x, y, lead, delay) => `
<g transform="translate(${x} ${y})"><g class="deer" style="animation-delay:${delay}s">
  <g stroke="#7a4a2c" stroke-width="4.500" stroke-linecap="round" fill="none">
    <path class="leg back" d="M13 30l-9 12-7 3"/><path class="leg back b" d="M18 31l-3 14-7 5"/>
    <path class="leg front" d="M41 30l10 9 8-3"/><path class="leg front b" d="M37 31l7 13 8 2"/>
  </g>
  <path d="M8 25C6 15 16 13 26 14c8 1 13-2 16-9l7-1 3 9c-3 9-5 20-14 21-8 1-15 0-22 0-5 0-7-4-8-9z" fill="#9c6239"/>
  <path d="M9 19c-5-1-7-4-6-8 5 0 8 3 9 6z" fill="#f3dfc6"/>
  <path d="M42 8c0-7 5-11 11-10 6 0 10 4 13 7 2 3-1 6-5 6-5 0-9 2-12 4z" fill="#9c6239"/>
  <path d="M44 1c-5-1-8-4-8-7 5 0 9 2 11 5z" fill="#7a4a2c"/>
  <g stroke="#f3dfc6" stroke-width="2.600" stroke-linecap="round" fill="none"><path d="M49-2c-1-7-5-11-4-18M47-10l-7-3M53-2c2-7 0-12 4-17M54-10l7-3"/></g>
  <circle cx="56" cy="3" r="1.700" fill="#2b1a10"/>
  <circle cx="66" cy="7" r="${lead ? 4.6 : 2.6}" fill="${lead ? '#ff4a3d' : '#2b1a10'}"/>
  ${lead ? '<circle cx="66" cy="7" r="10" fill="#ff4a3d" opacity=".28"/>' : ''}
  <path d="M41 9c3 3 7 5 10 5" stroke="#e23b3b" stroke-width="4" fill="none" stroke-linecap="round"/>
  <circle cx="45" cy="15" r="2.400" fill="#ffc542"/>
</g></g>`;
export const sleigh = `<svg viewBox="-4 -28 372 140" xmlns="http://www.w3.org/2000/svg">
<path d="M84 44C130 58 150 32 192 40S262 30 330 28" stroke="#ffc542" stroke-width="2.200" fill="none"/>
${deer(130, 28, false, 0)}${deer(208, 22, false, -0.17)}${deer(286, 14, true, -0.34)}
<path d="M12 40C6 20 14 2 32 4c4-5 11-5 14 0 14 4 16 22 12 40z" fill="#3b9b6b"/>
<path d="M31 6c5 3 10 3 16 0" stroke="#ffc542" stroke-width="4" stroke-linecap="round" fill="none"/>
<g class="rider">
  <path d="M50 58c-3-18 3-32 18-33 14 0 21 14 20 33z" fill="#e23b3b"/>
  <path d="M69 34c10 2 17 7 23 12" stroke="#e23b3b" stroke-width="9" stroke-linecap="round"/><circle cx="94" cy="47" r="5.500" fill="#fff"/>
  <circle cx="71" cy="14" r="12" fill="#f6c9a5"/>
  <path d="M59 14c-2 14 4 24 14 24 9 0 14-9 12-20-4 2-8 0-11-2-5 2-11 2-15-2z" fill="#fff"/>
  <circle cx="83" cy="13" r="3" fill="#ee9c80"/><circle cx="77" cy="9" r="1.600" fill="#2b1a10"/>
  <path d="M58 4C56-12 50-18 34-14c8 2 8 9 11 16z" fill="#e23b3b"/><path d="M57 5C56-9 74-16 82 2z" fill="#e23b3b"/>
  <circle cx="34" cy="-13" r="5.500" fill="#fff"/><path d="M57 5C64 0 75-1 84 3" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"/>
</g>
<path d="M4 42C0 28 14 24 18 34c5 14 12 18 26 18h40c10 0 14-6 15-15 10 0 14 8 12 18-4 20-15 28-32 28H34C14 83 7 60 4 42z" fill="#c92c33"/>
<path d="M18 62c16 5 62 5 84-1" stroke="#ffc542" stroke-width="4" stroke-linecap="round" fill="none"/>
<path d="M34 83v12M80 83v12M12 96h92c12 0 17-8 13-17" stroke="#ffc542" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
</svg>`;
