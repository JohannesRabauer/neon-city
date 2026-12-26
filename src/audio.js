// Kleine synthetische Geräusche, keine Audiodateien nötig.
export let ac = null; let engine, siren; export let muted = localStorage.getItem('neon-mute') === '1';
const safe = f => { try { f(); } catch { /* Ton ist optional */ } };
export function unlock() { safe(() => { ac ??= new AudioContext(); if (ac.state === 'suspended') ac.resume(); }); }
export function toggleMute() { muted = !muted; localStorage.setItem('neon-mute', muted ? '1' : '0'); }
function tone(f, t = .12, type = 'square', v = .05, to = f, at = 0) {
  if (!ac || muted) return;
  safe(() => {
    const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + t);
    g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.0001, s + t); o.connect(g).connect(ac.destination); o.start(s); o.stop(s + t);
  });
}
let buf; // Rauschen für Krachen und Einstürze
function noise(t, v, f, to, type = 'lowpass') {
  if (!ac || muted) return;
  safe(() => {
    if (!buf) { buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(), n = ac.currentTime; s.buffer = buf; s.loop = true; q.type = type; q.frequency.setValueAtTime(f, n); q.frequency.exponentialRampToValueAtTime(to, n + t);
    g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0001, n + t); s.connect(q).connect(g).connect(ac.destination); s.start(n, Math.random() * .5); s.stop(n + t);
  });
}
export const sfx = {
  smash(v) { noise(.28 + v * .2, .1 + v * .14, 2600, 180); noise(.16, .05 * v, 6000, 3000, 'highpass'); tone(90, .16, 'triangle', .1 * v, 38); }, rumble() { noise(2.4, .3, 420, 60); tone(48, 2, 'triangle', .12, 24); }, scrap() { tone(1500 + Math.random() * 700, .06, 'triangle', .05, 2400); },
  cash() { tone(880, .08); tone(1320, .16, 'square', .05, 1320, .08); }, click() { tone(520, .05, 'square', .03); }, jump() { tone(260, .15, 'sine', .08, 520); },
  build() { tone(180, .08, 'triangle', .15, 120); }, bad() { tone(220, .3, 'sawtooth', .05, 90); }, crash() { tone(120, .2, 'sawtooth', .09, 40); },
  alarm() { for (let i = 0; i < 3; i++) tone(900, .12, 'square', .05, 650, i * .16); }, pet() { tone(600, .1, 'triangle', .1, 900); }, shoot(k) { const f = { blaster: 1100, smg: 1500, shot: 500, laser: 2200, boom: 260 }[k] || 900; tone(f, .11, 'sawtooth', .035, f * .3); }, zap(d) { tone(700, .1, 'square', Math.max(.004, .03 - d * .0008), 240); }, swing() { tone(300, .09, 'triangle', .07, 700); }, hit() { tone(170, .09, 'square', .07, 70); },
  hurt() { tone(260, .14, 'sawtooth', .06, 110); }, ko() { tone(500, .18, 'square', .05, 90); tone(900, .1, 'triangle', .05, 1500, .05); }, boom() { tone(90, .5, 'sawtooth', .13, 28); tone(60, .6, 'square', .08, 25); }, level() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .22, 'square', .05, f, i * .09)); }, splash() { tone(420, .35, 'triangle', .1, 90); }, tick() { tone(660, .09, 'square', .05); }, go() { tone(1320, .35, 'square', .06); },
  horn() { tone(330, .3, 'square', .05); },
};
function loop(ref, type) { if (ref || !ac) return ref; const o = ac.createOscillator(), g = ac.createGain(); o.type = type; g.gain.value = 0; o.connect(g).connect(ac.destination); o.start(); return { o, g }; }
export function hum(speed, police, t) {
  if (!ac) return;
  safe(() => {
    engine = loop(engine, 'triangle'); siren = loop(siren, 'square');
    engine.o.frequency.value = 60 + Math.abs(speed || 0) * 6; engine.g.gain.setTargetAtTime(speed === null || muted ? 0 : .045, ac.currentTime, .1);
    siren.o.frequency.value = 700 + Math.sin(t * 5) * 220; siren.g.gain.setTargetAtTime(muted ? 0 : police * .014, ac.currentTime, .1);
  });
}
