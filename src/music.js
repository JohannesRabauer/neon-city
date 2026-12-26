// Radio: drei Sender mit live erzeugter Synthwave-Musik, ganz ohne Audiodateien.
import { tr } from './i18n.js';
import { ac, muted } from './audio.js';
export const STATIONS = [tr('Radio aus'), 'Sunset FM', 'Neon Drive', 'Pulse 140'];
const hz = n => 440 * 2 ** ((n - 69) / 12);
const S = [null,
  { bpm: 88, ch: [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 66]], bass: 'x...x...x..xx...', arp: 'x..x..x...x.x...', kick: 'x.....x...x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', lead: [76, 0, 0, 74, 0, 72, 0, 0, 71, 0, 72, 0, 67, 0, 0, 0], cut: 900 },
  { bpm: 112, ch: [[57, 60, 64, 69], [53, 57, 60, 65], [60, 64, 67, 72], [55, 59, 62, 67]], bass: 'xxxxxxxxxxxxxxxx', arp: 'x.xx.xx.x.xx.xx.', kick: 'x...x...x...x...', snare: '....x.......x..x', hat: '..x...x...x...x.', lead: [81, 0, 79, 0, 76, 0, 0, 0, 74, 0, 76, 0, 79, 0, 76, 0], cut: 1500 },
  { bpm: 140, ch: [[52, 55, 59, 64], [52, 55, 59, 62], [48, 52, 55, 60], [50, 54, 57, 62]], bass: '..xx..xx..xx..xx', arp: 'x.x.xx.xx.x.xx.x', kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...xx', lead: [0, 0, 76, 0, 0, 76, 0, 74, 0, 0, 71, 0, 0, 67, 0, 69], cut: 2300 },
];
let station = 0, step = 0, next = 0, out = null, noise = null, delay = null, vol = .5;
export const bpm = () => S[station]?.bpm || 112;
export function setStation(n) { station = n; step = 0; if (ac) next = ac.currentTime + .08; }
function setup() {
  if (out || !ac) return; out = ac.createGain(); out.gain.value = 0; const comp = ac.createDynamicsCompressor(); out.connect(comp).connect(ac.destination);
  delay = ac.createDelay(1); delay.delayTime.value = .33; const fb = ac.createGain(); fb.gain.value = .34; delay.connect(fb).connect(delay); fb.connect(out); noise = ac.createBuffer(1, ac.sampleRate * .3, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; next = ac.currentTime + .1;
}
function osc(type, f, t, len, v, cut, echo) { const o = ac.createOscillator(), g = ac.createGain(), l = ac.createBiquadFilter(); o.type = type; o.frequency.value = f; l.type = 'lowpass'; l.frequency.setValueAtTime(cut, t); l.frequency.exponentialRampToValueAtTime(Math.max(120, cut * .35), t + len); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(l).connect(g).connect(out); if (echo) g.connect(delay); o.start(t); o.stop(t + len + .02); }
function hit(t, len, v, type, f) { const b = ac.createBufferSource(), g = ac.createGain(), l = ac.createBiquadFilter(); b.buffer = noise; l.type = type; l.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); b.connect(l).connect(g).connect(out); b.start(t); b.stop(t + len); }
function tick() {
  if (!ac || ac.state !== 'running') return; setup(); out.gain.setTargetAtTime(muted || !station ? 0 : vol, ac.currentTime, .15); const s = S[station]; if (!s || muted) { next = ac.currentTime + .1; return; } if (next < ac.currentTime - .3) next = ac.currentTime + .05; const L = 60 / s.bpm / 4; delay.delayTime.value = L * 3;
  while (next < ac.currentTime + .16) {
    const i = step % 16, bar = step >> 4, c = s.ch[(bar >> 1) % 4], t = next, sec = (bar >> 3) % 4;
    if (s.bass[i] === 'x' && !(sec === 3 && bar % 8 > 5)) osc('sawtooth', hz(c[0] - 24 + (i % 8 === 6 ? 12 : 0)), t, L * 1.5, .3, 620);
    if (s.arp[i] === 'x' && sec > 0) osc('square', hz(c[step % 4] + (i > 7 ? 12 : 0)), t, L * 1.6, .06, s.cut, true); if (i === 0 && !(bar % 2)) for (const n of c) { osc('sawtooth', hz(n) * 1.003, t, L * 30, .045, s.cut); osc('sawtooth', hz(n) * .997, t, L * 30, .045, s.cut); }
    if (s.lead[i] && sec > 1 && (bar % 4 < 3)) osc('sawtooth', hz(s.lead[(i + (bar % 2) * 2) % 16] || s.lead[i]), t, L * 2.6, .075, 2600, true);
    if (s.kick[i] === 'x') { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .13); g.gain.setValueAtTime(.62, t); g.gain.exponentialRampToValueAtTime(.0001, t + .24); o.connect(g).connect(out); o.start(t); o.stop(t + .25); } if (s.snare[i] === 'x') hit(t, .19, .3, 'highpass', 1300); if (s.hat[i] === 'x') hit(t, .045, .1, 'highpass', 7500);
    next += L; step++;
  }
}
setInterval(tick, 40);
export const setVolume = v => { vol = v; };
