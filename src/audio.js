// Kleine synthetische Geräusche, keine Audiodateien nötig.
let ac, engine, siren; export let muted = localStorage.getItem('neon-mute') === '1';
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
export const sfx = {
  cash() { tone(880, .08); tone(1320, .16, 'square', .05, 1320, .08); }, click() { tone(520, .05, 'square', .03); }, jump() { tone(260, .15, 'sine', .08, 520); },
  build() { tone(180, .08, 'triangle', .15, 120); }, bad() { tone(220, .3, 'sawtooth', .05, 90); }, crash() { tone(120, .2, 'sawtooth', .09, 40); },
  alarm() { for (let i = 0; i < 3; i++) tone(900, .12, 'square', .05, 650, i * .16); }, pet() { tone(600, .1, 'triangle', .1, 900); }, horn() { tone(330, .3, 'square', .05); },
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
