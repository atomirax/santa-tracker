// Snow drifts against Santa's direction so he always looks like he is moving.
export function createSnow(canvas) {
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, flakes = [], last = 0;
  return {
    resize(W, H) {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = W; h = H; canvas.width = w * dpr; canvas.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      flakes = Array.from({ length: Math.round(Math.min(130, (w * h) / 9000)) }, () => ({
        x: Math.random() * w, y: Math.random() * h, z: 0.3 + Math.random() * 0.7, p: Math.random() * 7 }));
    },
    draw(ms, wind) {
      const dt = Math.min(0.05, (ms - last) / 1000); last = ms;
      ctx.clearRect(0, 0, w, h); ctx.fillStyle = '#fff';
      for (const f of flakes) {
        f.x += (wind * 85 * f.z + Math.sin(ms / 1400 + f.p) * 12) * dt; f.y += 36 * f.z * dt;
        if (f.y > h + 4) f.y = -4; if (f.x > w + 4) f.x = -4; if (f.x < -4) f.x = w + 4;
        ctx.globalAlpha = 0.25 + f.z * 0.5; ctx.beginPath(); ctx.arc(f.x, f.y, f.z * 2.3, 0, 7); ctx.fill();
      }
    },
  };
}
