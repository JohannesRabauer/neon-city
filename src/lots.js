// Eigene Läden: Bauplätze, Preise, Lager und Verkauf. Reine Regeln ohne Grafik, damit Tests sie prüfen können.
import { tr } from './i18n.js';

export const LOTS = [-215, -140, 5, 100, 160, 226], LOT = { w: 22, front: 140.6, back: 154, z: 150.5, d: 6.6 }; // alle am Ocean Drive, Eingang zur Straße
export const BUILDER = [-13, 137.6];
// cap: Platz je Stufe, up: Preis der Ausbauten
export const STORES = {
  cars:   { name: tr('Autoladen'),   icon: '🚗', color: 0xff3da5, price: 2500, up: [5000, 14000, 36000, 90000], cap: [2, 4, 6, 9, 12] },
  garage: { name: tr('Werkstatt'),   icon: '🔧', color: 0xff8a1f, price: 2000, up: [4000, 11000, 28000, 70000], cap: [200, 500, 1200, 2500, 5000] },
  art:    { name: tr('Kunsthandel'), icon: '💎', color: 0x9b5cff, price: 1500, up: [3000, 8000, 20000, 50000],  cap: [6, 12, 20, 30, 45] },
};
export const MAX_STORE = 5, TIERS = [[.95, 1.7], [1.15, 1], [1.4, .5]]; // Preisstufen: Faktor auf den Preis, Faktor aufs Tempo
export const HOT = .45, OWN = .8; // Anteil am Neupreis: geklaut oder gebraucht. Unter 1, damit Suchen lohnt und nicht Neukaufen
export const storeCost = (t, l) => (l ? STORES[t].up[l - 1] : STORES[t].price), buildTime = l => 20 + l * 10; // l = aktuelle Stufe
export const room = lot => STORES[lot.t].cap[Math.max(1, lot.l) - 1];
export const filled = lot => (lot.t === 'garage' ? lot.s : lot.s.length);
export const newLot = t => ({ t, l: 0, b: buildTime(0), p: 1, w: 0, s: t === 'garage' ? 0 : [], sum: 0 });

// Was der nächste Kunde nimmt, was er zahlt und wie lange das dauert. price: Fahrzeugpreise, loot: Beutewerte
const kg = lot => Math.min(lot.s, 20 + 10 * lot.l);
export const carWorth = (c, price) => price(c.type) * (c.hot ? HOT : OWN) * (.5 + c.hp / 200) * (c.turbo ? 1.1 : 1);
export const payFor = (lot, item, V) => Math.round((lot.t === 'cars' ? carWorth(item, V.price) : lot.t === 'art' ? V.loot(item) * 1.5 : item * 3) * TIERS[lot.p][0]);
export const nextItem = lot => (lot.t === 'garage' ? kg(lot) || undefined : lot.s[0]);
export const saleTime = (lot, V) => (lot.t === 'cars' ? 40 + Math.min(160, V.price(lot.s[0].type) / 400) : 25) / TIERS[lot.p][1] / (1 + .25 * (lot.l - 1));
// Lässt Zeit vergehen. Rückgabe: { done: Ausbau fertig, sales: [[Ware, Betrag], …] }
export function advance(lot, dt, V) {
  const out = { done: false, sales: [] };
  if (lot.b > 0) { if (lot.b > dt) { lot.b -= dt; return out; } dt -= lot.b; lot.b = 0; lot.l++; lot.w = 0; out.done = true; }
  for (let i = 0; i < 500 && dt > 0 && nextItem(lot) !== undefined; i++) {
    if (!(lot.w > 0)) lot.w = saleTime(lot, V); if (lot.w > dt) { lot.w -= dt; break; } dt -= lot.w; lot.w = 0;
    const item = nextItem(lot), pay = payFor(lot, item, V); if (lot.t === 'garage') lot.s -= item; else lot.s.shift(); lot.sum += pay; out.sales.push([item, pay]);
  }
  return out;
}
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, num = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
// Spielstand prüfen. car: prüft und säubert ein Auto
export function cleanLots(o, car) {
  const out = {}; if (!o || typeof o !== 'object') return out;
  for (let k = 0; k < LOTS.length; k++) {
    const q = o[k]; if (!q || typeof q.t !== 'string' || !Object.hasOwn(STORES, q.t) || !int(q.l, 0, MAX_STORE)) continue; const lot = { ...newLot(q.t), l: q.l, b: num(q.b, 0, 100) ? q.b : 0 };
    if (!lot.l && !lot.b) lot.b = 1; if (lot.l === MAX_STORE) lot.b = 0; const n = room(lot); if (int(q.p, 0, 2)) lot.p = q.p; if (num(q.w, 0, 1000)) lot.w = q.w; if (num(q.sum, 0, 1e12)) lot.sum = q.sum;
    if (q.t === 'garage') lot.s = num(q.s, 0, n) ? Math.floor(q.s) : 0; else if (Array.isArray(q.s)) lot.s = (q.t === 'art' ? q.s.filter(i => int(i, 0, 4)) : q.s.map(c => { const v = car(c); return v && { ...v, ...(c.hot === true && { hot: true }) }; }).filter(Boolean)).slice(0, n); out[k] = lot;
  }
  return out;
}
// Was Mitspieler sehen: [Platz, Art, Stufe, wird gebaut, Ware]
export const packLots = lots => Object.entries(lots).map(([k, q]) => [+k, q.t, q.l, q.b > 0 ? 1 : 0, q.t === 'cars' ? q.s.map(c => [c.type, c.color]) : q.t === 'art' ? q.s.slice(0, 12) : [Math.ceil(q.s / room(q) * 4)]]);
export function cleanView(a, okCar) {
  if (!Array.isArray(a)) return null; const out = [], seen = new Set();
  for (const q of a.slice(0, LOTS.length)) { if (!Array.isArray(q) || !int(q[0], 0, LOTS.length - 1) || seen.has(q[0]) || typeof q[1] !== 'string' || !Object.hasOwn(STORES, q[1]) || !int(q[2], 0, MAX_STORE) || !Array.isArray(q[4])) continue; seen.add(q[0]);
    out.push([q[0], q[1], q[2], q[3] ? 1 : 0, q[1] === 'cars' ? q[4].slice(0, 12).filter(c => Array.isArray(c) && okCar({ type: c[0], color: c[1] })).map(c => [c[0], c[1]]) : q[4].slice(0, 12).filter(i => int(i, 0, 4))]); }
  return out;
}
