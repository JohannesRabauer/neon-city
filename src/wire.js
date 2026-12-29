// Spielerzustände als kompakte Bytes: 22 Byte pro Spieler statt rund 150 als Text. Beim Lesen wird alles geprüft.
import { VEHICLES } from './logic.js';
import { HATS, WEAPONS } from './data.js';
const V = Object.keys(VEHICLES), H = Object.keys(HATS), W = Object.keys(WEAPONS), S = 45, SIZE = 22, TAU = Math.PI * 2;
const lim = v => Math.max(-32767, Math.min(32767, Math.round(v * S)));
export const FLAG = { fire: 1, air: 2, pvp: 4, water: 8 };

// list: [[Platznummer, Zustand], …]
export function encode(seq, list) {
  const b = new ArrayBuffer(2 + list.length * SIZE), d = new DataView(b); d.setUint16(0, seq & 0xffff); let o = 2;
  const c3 = (p, c) => { d.setUint8(p, c >> 16 & 255); d.setUint16(p + 1, c & 0xffff); };
  for (const [slot, s] of list) {
    d.setUint8(o, slot); d.setInt16(o + 1, lim(s.x)); d.setInt16(o + 3, lim(s.y)); d.setInt16(o + 5, lim(s.z)); d.setUint8(o + 7, Math.round((s.h % TAU + TAU) % TAU / TAU * 256) & 255);
    d.setUint8(o + 8, V.indexOf(s.v) + 1); c3(o + 9, s.vc || 0); c3(o + 12, s.c || 0); d.setUint8(o + 15, Math.max(0, H.indexOf(s.k)) << 4 | Math.max(0, W.indexOf(s.g)));
    d.setUint8(o + 16, (s.w || 0) << 4 | (s.e || 0)); d.setUint8(o + 17, s.f || 0); d.setUint8(o + 18, Math.max(0, Math.min(100, Math.round(s.hp ?? 100)))); d.setUint8(o + 19, s.r || 0); d.setUint8(o + 20, s.d || 0); d.setUint8(o + 21, s.q || 0); o += SIZE;
  }
  return b;
}
export function decode(b) {
  const u = b instanceof ArrayBuffer ? new Uint8Array(b) : ArrayBuffer.isView(b) ? new Uint8Array(b.buffer, b.byteOffset, b.byteLength) : null;
  if (!u || u.length < 2 || u.length > 2 + 64 * SIZE || (u.length - 2) % SIZE) return null;
  const d = new DataView(u.buffer, u.byteOffset, u.byteLength), list = [], c3 = p => d.getUint8(p) << 16 | d.getUint16(p + 1);
  for (let o = 2; o < u.length; o += SIZE) {
    const hw = d.getUint8(o + 15), we = d.getUint8(o + 16);
    list.push([d.getUint8(o), { x: d.getInt16(o + 1) / S, y: d.getInt16(o + 3) / S, z: d.getInt16(o + 5) / S, h: d.getUint8(o + 7) / 256 * TAU, v: V[d.getUint8(o + 8) - 1] || null, vc: c3(o + 9), c: c3(o + 12), k: H[hw >> 4] || 'none', g: W[hw & 15] || 'bat', w: Math.min(5, we >> 4), e: we & 15, f: d.getUint8(o + 17), hp: Math.min(100, d.getUint8(o + 18)), r: d.getUint8(o + 19), d: Math.min(4, d.getUint8(o + 20)), q: d.getUint8(o + 21) }]);
  }
  return { seq: d.getUint16(0), list };
}
export const newer = (a, b) => b === null || ((a - b) & 0xffff) < 0x8000 && a !== b;
