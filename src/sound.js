// A little music box playing Jingle Bells (James Lord Pierpont, 1857) over sleigh bells.
const NOTES = 'E4 1 E4 1 E4 2 E4 1 E4 1 E4 2 E4 1 G4 1 C4 1.5 D4 .5 E4 4 F4 1 F4 1 F4 1.5 F4 .5 F4 1 E4 1 E4 1 E4 .5 E4 .5 E4 1 D4 1 D4 1 E4 1 D4 2 G4 2 E4 1 E4 1 E4 2 E4 1 E4 1 E4 2 E4 1 G4 1 C4 1.5 D4 .5 E4 4 F4 1 F4 1 F4 1.5 F4 .5 F4 1 E4 1 E4 1 E4 .5 E4 .5 G4 1 G4 1 F4 1 D4 1 C4 4 R 4'.split(' ');
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, BEAT = 0.33;
let ctx = null, gain, timer, at = 0, i = 0, beatAt = 0, beat = 0, noise;
function chime(f, t, v) { for (const [m, a, d] of [[1, 1, 1.5], [3.01, 0.22, 0.6], [5.4, 0.08, 0.25]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(gain); o.start(t); o.stop(t + d); } }
function shake(t, v) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = 7600; f.Q.value = 5; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11); s.connect(f).connect(g).connect(gain); s.start(t); s.stop(t + 0.12); }
function schedule() {
  while (at < ctx.currentTime + 0.5) { const n = NOTES[i], d = +NOTES[i + 1] * BEAT; if (n !== 'R') chime(261.63 * 2 ** (SEMI[n[0]] / 12 + 1), at, 0.16); at += d; i = (i + 2) % NOTES.length; }
  while (beatAt < ctx.currentTime + 0.5) { shake(beatAt, beat++ % 2 ? 0.16 : 0.34); beatAt += BEAT / 2; }
}
export async function setSound(on) {
  if (on) {
    if (!ctx) { ctx = new AudioContext(); gain = ctx.createGain(); gain.gain.value = 0.55; gain.connect(ctx.destination); noise = ctx.createBuffer(1, ctx.sampleRate / 5, ctx.sampleRate); const d = noise.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1; }
    await ctx.resume(); at = beatAt = ctx.currentTime + 0.1; i = 0; timer = setInterval(schedule, 150); schedule();
  } else { clearInterval(timer); await ctx?.suspend(); }
}
