// Reine Spielregeln und Stadtplan - ohne Grafik, damit alles testbar bleibt.
export const P = 50, ROAD = 12, BLOCK = 38, COLS = 9, ROWS = 5;
export const LIMIT_X = 243, LIMIT_Z = 143, MAX_PLAYERS = 5, MAX_BUILDS = 300;
export const blockX = c => (c - 4) * P, blockZ = r => (r - 2) * P;
export const roadX = i => (i - 4.5) * P, roadZ = j => (j - 2.5) * P;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
export const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));

export function onRoad(x, z, margin = 0) {
  const half = ROAD / 2 + margin;
  if (Math.abs(x) > 225 + half || Math.abs(z) > 125 + half) return false;
  for (let i = 0; i <= COLS; i++) if (Math.abs(x - roadX(i)) < half) return true;
  for (let j = 0; j <= ROWS; j++) if (Math.abs(z - roadZ(j)) < half) return true;
  return false;
}
export function districtName(x, z) {
  if (Math.abs(x) > 231 || Math.abs(z) > 131) return 'Küste';
  return x < -75 ? 'Rostviertel' : x < 75 ? 'Stadtzentrum' : 'Goldhügel';
}
export const nearestNode = (x, z) => ({
  i: clamp(Math.round(x / P + 4.5), 0, COLS), j: clamp(Math.round(z / P + 2.5), 0, ROWS),
});
// Nächste Kreuzung auf dem Weg von a nach b (Straßenraster).
export function nextNode(a, b) {
  const di = b.i - a.i, dj = b.j - a.j;
  if (!di && !dj) return a;
  return Math.abs(di) >= Math.abs(dj) ? { i: a.i + Math.sign(di), j: a.j } : { i: a.i, j: a.j + Math.sign(dj) };
}
export function rng(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const VEHICLES = {
  city:   { name: 'Stadtflitzer', price: 900,   max: 22, acc: 12, turn: 2.1, r: 1.15, len: 1.3 },
  bike:   { name: 'Hoverbike',    price: 1400,  max: 31, acc: 20, turn: 2.6, r: 0.7,  len: 0.7 },
  van:    { name: 'Cargo-Van',    price: 1800,  max: 19, acc: 9,  turn: 1.7, r: 1.3,  len: 1.7 },
  sport:  { name: 'Neon GT',      price: 6000,  max: 39, acc: 24, turn: 2.2, r: 1.15, len: 1.4 },
  limo:   { name: 'Royal 4000',   price: 9000,  max: 32, acc: 16, turn: 1.7, r: 1.25, len: 2.1 },
  flyer:  { name: 'Skyglider (fliegt!)', price: 16000, max: 36, acc: 18, turn: 2.0, r: 1.4, len: 1.4, fly: true },
  police: { name: 'Polizeiwagen', price: 0,     max: 31, acc: 18, turn: 2.3, r: 1.2,  len: 1.4 },
};
export const ITEMS = {
  shoes:  { name: 'Turbo-Schuhe',   price: 400,  desc: 'Du rennst 25 % schneller.' },
  jump:   { name: 'Sprungfedern',   price: 650,  desc: 'Du springst doppelt so hoch.' },
  bag:    { name: 'Großer Rucksack', price: 500, desc: 'Platz für 15 statt 6 Beutestücke.' },
  hacker: { name: 'Hacker-Tool',    price: 1200, desc: 'Schneller knacken, oft ohne Alarm.' },
  emp:    { name: 'EMP-Blitz',      price: 150,  desc: 'Legt nahe Polizei 8 s lahm. Taste Q.', stack: true },
};
export const LOOT = [
  { name: 'Holo-Gemälde', value: 420, time: 1.6 },
  { name: 'Goldstatue',   value: 550, time: 2 },
  { name: 'Diamantkette', value: 700, time: 2.2 },
  { name: 'Quantenkonsole', value: 320, time: 1.2 },
  { name: 'Tresorinhalt', value: 1300, time: 4.5 },
];
export const PROJECT = [
  { cost: 400,  name: 'Frische Farbe',      desc: 'Häuser reparieren und bunt streichen', rep: 10 },
  { cost: 900,  name: 'Grüner Treffpunkt',  desc: 'Bäume, Blumen, Bänke und Licht', rep: 20 },
  { cost: 2000, name: 'Zukunfts-Upgrade',   desc: 'Solardächer, Neonlicht und Spielplatz', rep: 40 },
];
// w/d/h: Grundfläche und Höhe eines Bauteils in Metern.
export const PIECES = {
  block: { name: 'Block', icon: '🟦', cost: 10, w: 2, d: 2, h: 1 },
  wall:  { name: 'Wand', icon: '🧱', cost: 15, w: 4, d: 0.4, h: 3 },
  door:  { name: 'Türwand', icon: '🚪', cost: 20, w: 4, d: 0.4, h: 3 },
  floor: { name: 'Platte', icon: '⬜', cost: 20, w: 4, d: 4, h: 0.3 },
  stairs:{ name: 'Treppe', icon: '🪜', cost: 25, w: 2, d: 4, h: 3 },
  hut:   { name: 'Hütte', icon: '🏠', cost: 250, w: 6, d: 6, h: 3.3 },
  tree:  { name: 'Baum', icon: '🌳', cost: 30, w: 1, d: 1, h: 4 },
  lamp:  { name: 'Neonlampe', icon: '💡', cost: 25, w: 0.5, d: 0.5, h: 3.4 },
  bench: { name: 'Bank', icon: '🪑', cost: 20, w: 2, d: 0.8, h: 0.6 },
  sofa:  { name: 'Sofa', icon: '🛋️', cost: 60, w: 2.4, d: 1, h: 0.7 },
  fence: { name: 'Zaun', icon: '🚧', cost: 8, w: 4, d: 0.3, h: 1.1 },
  statue:{ name: 'Statue', icon: '🗿', cost: 200, w: 1.4, d: 1.4, h: 3.4 },
};
export const bagSize = s => (s.items.bag ? 15 : 6);
export const lootValue = bag => bag.reduce((s, i) => s + LOOT[i].value, 0);
export const housePrice = b => (b.kind === 'villa' ? 9000 + (b.n % 5) * 1500 : 600 + (b.n % 6) * 80);
export const houseRent = b => (b.kind === 'villa' ? 180 : 25);
export const sellPrice = p => Math.floor(p * 0.7);
export const fine = (stars, money) => Math.min(money, 100 * stars);
export const jobPay = d => Math.round((60 + d * 0.9) / 5) * 5;
export function title(rep) {
  if (rep >= 150) return 'Legende der Stadt';
  if (rep >= 60) return 'Held des Rostviertels';
  if (rep >= 15) return 'Guter Nachbar';
  if (rep > -15) return 'Unbekannt';
  if (rep > -60) return 'Gauner';
  return 'Meisterdieb';
}

export const newWorldState = () => ({ builds: [], owners: {}, levels: {} });
export const newPlayer = () => ({
  pid: Math.random().toString(36).slice(2, 12).padEnd(8, '0'), name: 'Spieler', money: 250, rep: 0,
  bag: [], items: {}, cars: [], pet: null, shirt: 0x00b8d9, x: 0, z: 14,
});

// --- Prüfung von Netzwerkdaten: nur gültige, begrenzte Werte kommen ins Spiel. ---
const num = (v, lim = 1000) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= lim;
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const id = v => typeof v === 'string' && /^[\w-]{1,24}$/.test(v);
const house = v => typeof v === 'string' && /^h\d{1,3}$/.test(v), block = v => typeof v === 'string' && /^\d,\d$/.test(v);
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
export const cleanName = v => String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) || 'Spieler';
export const cleanPiece = p => (p && id(p.id) && has(PIECES, p.t) && num(p.x, LIMIT_X) && num(p.y, 60) && p.y >= 0
  && num(p.z, LIMIT_Z) && int(p.r, 0, 3) && int(p.c, 0, 0xffffff) && id(p.o))
  ? { id: p.id, t: p.t, x: p.x, y: p.y, z: p.z, r: p.r, c: p.c, o: p.o } : null;

export function cleanEvent(e) {
  if (!e || typeof e !== 'object') return null;
  switch (e.k) {
    case 'build': { const p = cleanPiece(e.p); return p && { k: 'build', p }; }
    case 'unbuild': return id(e.id) ? { k: 'unbuild', id: e.id } : null;
    case 'own': return house(e.h) && (e.pid === null || id(e.pid)) ? { k: 'own', h: e.h, pid: e.pid, name: cleanName(e.name) } : null;
    case 'level': return block(e.b) && int(e.l, 1, 3) ? { k: 'level', b: e.b, l: e.l } : null;
    case 'loot': return house(e.h) && int(e.i, 0, 4) ? { k: 'loot', h: e.h, i: e.i } : null;
    case 'chat': { const text = String(e.text ?? '').slice(0, 120).trim(); return text ? { k: 'chat', name: cleanName(e.name), text } : null; }
    case 'give': return id(e.to) && int(e.amt, 1, 1000) ? { k: 'give', to: e.to, amt: e.amt, name: cleanName(e.name) } : null;
    default: return null;
  }
}
export function cleanState(s) {
  if (!s || !num(s.x) || !num(s.y) || !num(s.z) || !num(s.h)) return null;
  return {
    x: s.x, y: s.y, z: s.z, h: s.h, w: int(s.w, 0, 5) ? s.w : 0, c: int(s.c, 0, 0xffffff) ? s.c : 0x00b8d9,
    v: has(VEHICLES, s.v) ? s.v : null, vc: int(s.vc, 0, 0xffffff) ? s.vc : 0xffffff,
  };
}
export function cleanWorld(w) {
  const out = newWorldState();
  if (!w || typeof w !== 'object') return out;
  if (Array.isArray(w.builds)) out.builds = w.builds.slice(0, MAX_BUILDS).map(cleanPiece).filter(Boolean);
  for (const [h, o] of Object.entries(w.owners || {})) if (house(h) && o && id(o.pid)) out.owners[h] = { pid: o.pid, name: cleanName(o.name) };
  for (const [b, l] of Object.entries(w.levels || {})) if (block(b) && int(l, 1, 3)) out.levels[b] = l;
  return out;
}
export function cleanPlayer(p) {
  const d = newPlayer();
  if (!p || typeof p !== 'object') return d;
  if (id(p.pid)) d.pid = p.pid;
  d.name = cleanName(p.name);
  if (num(p.money, 1e12)) d.money = Math.max(0, Math.floor(p.money));
  if (num(p.rep, 1e9)) d.rep = p.rep;
  if (Array.isArray(p.bag)) d.bag = p.bag.filter(i => int(i, 0, 4)).slice(0, 15);
  for (const k of Object.keys(ITEMS)) if (int(p.items?.[k], 1, 99)) d.items[k] = p.items[k];
  if (Array.isArray(p.cars)) d.cars = p.cars.filter(c => c && has(VEHICLES, c.type) && int(c.color, 0, 0xffffff)).slice(0, 20)
    .map(c => ({ type: c.type, color: c.color, turbo: !!c.turbo, hp: num(c.hp, 100) ? Math.max(0, c.hp) : 100 }));
  if (['dog', 'cat', 'robo'].includes(p.pet)) d.pet = p.pet;
  if (int(p.shirt, 0, 0xffffff)) d.shirt = p.shirt;
  if (num(p.x, LIMIT_X) && num(p.z, LIMIT_Z)) { d.x = p.x; d.z = p.z; }
  return d;
}
