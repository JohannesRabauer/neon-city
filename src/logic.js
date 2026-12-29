// Reine Spielregeln und Stadtplan - ohne Grafik, damit alles testbar bleibt.
import { tr, lang } from './i18n.js';
import * as D from './data.js';
import { cleanLots, cleanView } from './lots.js';
import { cleanLook, cleanWear, dressed, packLook } from './looks.js';
export const P = 50, ROAD = 12, BLOCK = 38, COLS = 9, ROWS = 5;
export const WORLD = { x0: -660, x1: 660, z0: -560, z1: 690 }, START = { x: 0, z: 136 }, MAX_PLAYERS = 20, MAX_BUILDS = 500;
export const blockX = c => (c - 4) * P, blockZ = r => (r - 2) * P;
export const roadX = i => (i - 4.5) * P, roadZ = j => (j - 2.5) * P;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
export const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));

// Landflächen als Rechtecke [x0,x1,z0,z1]; alles andere ist Wasser.
export const LAND = [[-248, 248, -148, 186], [66, 84, 186, 240], [52, 98, 236, 272], [-32, -18, 186, 285], [-130, 80, 285, 420], [-113, -105, 186, 206], [200, 222, 290, 312], [-290, -268, 20, 42], [-206, -184, 329, 351], [119, 141, -198, -176],
  [-200, 200, -530, -225], [332, 640, -170, 170], [-640, -334, -150, 60], [-640, -560, 60, 190], [-480, -334, 60, 190], [252, 540, 380, 660]];
// Neue Gebiete: Kennung -> Name, Mitte und Fläche. Beim ersten Besuch gibt es einen großen Moment.
export const REGIONS = {
  volt: { name: 'Volt Island', icon: '⚡', r: [-130, 80, 285, 420] }, pier: { name: tr('Neon-Pier'), icon: '🎡', r: [52, 98, 190, 272] },
  peaks: { name: tr('Kristallberge'), icon: '🏔️', r: [-200, 200, -530, -225] }, airport: { name: 'Nova Airport', icon: '✈️', r: [332, 640, -170, 170] },
  jungle: { name: tr('Smaragddschungel'), icon: '🌴', r: [-640, -334, -150, 190] }, volcano: { name: tr('Vulkaninsel Ignis'), icon: '🌋', r: [252, 540, 380, 660] },
};
// Hochbrücken: ax = Fahrtrichtung, c = feste Koordinate, a..b = Länge, h = Höhe, r = Rampenlänge. Boote fahren darunter durch.
export const BRIDGES = [
  { ax: 'z', c: -25, a: -225, b: -148, h: 5, r: 28 }, { ax: 'x', c: 25, a: 248, b: 332, h: 5, r: 30 }, { ax: 'x', c: -25, a: -334, b: -248, h: 5, r: 30 },
  { ax: 'x', c: 392, a: 80, b: 252, h: 7, r: 40 }, { ax: 'z', c: 430, a: 170, b: 380, h: 8, r: 44 },
];
export const BW = 14;
export function bridgeAt(x, z, m = 0) { for (const b of BRIDGES) { const u = b.ax === 'x' ? x : z, v = b.ax === 'x' ? z : x; if (u >= b.a && u <= b.b && Math.abs(v - b.c) <= BW / 2 + m) return Math.min(b.h, Math.min(u - b.a, b.b - u) / b.r * b.h); } return null; }
// Felsstufen [x0,x1,z0,z1,Oberkante] und Auffahrten [x,z,Richtung,Breite,Länge,Fußhöhe,Anstieg]
export const TERRACES = [
  [-130, 150, -500, -290, 8], [-90, 120, -490, -325, 16], [-50, 80, -480, -360, 24], [-15, 50, -465, -395, 32],
  [-540, -460, -50, 30, 4], [-532, -468, -42, 22, 8], [-524, -476, -34, 14, 12], [-516, -484, -26, 6, 16], [-558, -515, 38, 60, 9],
  [320, 490, 440, 620, 9], [355, 455, 480, 580, 18], [362, 385, 512, 575, 27], [425, 448, 512, 575, 27], [385, 425, 512, 527, 27], [385, 425, 563, 575, 27],
  [68, 112, -290, -284, 8], [-42, 2, -325, -313, 16], [8, 52, -360, -347, 24], // Vorplätze: Platz zum Abbiegen auf die Rampen
];
export const SLOPES = [
  [-60, -270, 2, 14, 40, 0, 8], [90, -310, 2, 12, 30, 8, 8], [-20, -345, 2, 12, 30, 16, 8], [30, -380, 2, 12, 30, 24, 8],
  [-500, 33.5, 2, 10, 7, 0, 4], [-500, 25.5, 2, 10, 7, 4, 4], [-500, 17.5, 2, 10, 7, 8, 4], [-500, 9.5, 2, 10, 7, 12, 4], [-566, 49, 1, 10, 16, 0, 9],
  [345, 422, 0, 14, 36, 0, 9], [440, 463, 0, 12, 34, 9, 9], [373, 498, 0, 12, 28, 18, 9],
];
export const LAVA = [[385, 425, 527, 563, 20.4], [502, 528, 535, 580, .5]]; // letzte Zahl: Oberfläche
export const ICE = [95, 185, -283, -238];
export const onIce = (x, z, y) => y < 1 && x > ICE[0] && x < ICE[1] && z > ICE[2] && z < ICE[3];
export const lavaAt = (x, z, y) => LAVA.some(l => x > l[0] && x < l[1] && z > l[2] && z < l[3] && y < l[4] && y > l[4] - 4);
// Höhe des Geländes ohne Häuser: Brücke, Fels, Boden oder Meeresgrund
export function terrain(x, z) {
  const b = bridgeAt(x, z); if (b !== null) return b; if (!isLand(x, z)) return FLOOR; let y = 0; for (const t of TERRACES) if (x >= t[0] && x <= t[1] && z >= t[2] && z <= t[3] && t[4] > y) y = t[4];
  for (const [sx, sz, d, w, l, y0, h] of SLOPES) { const u = d % 2 ? x - sx : z - sz, v = d % 2 ? z - sz : x - sx; if (Math.abs(u) <= l / 2 && Math.abs(v) <= w / 2) y = Math.max(y, y0 + h * (.5 + (d === 0 || d === 1 ? u : -u) / l)); } return y;
}
export const SEA = -.9, FLOOR = -7; // Wasserspiegel und Meeresgrund
export const isLand = (x, z) => LAND.some(r => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3]);
export const baseHeight = (x, z) => (isLand(x, z) ? 0 : FLOOR);
export const dry = (x, z) => isLand(x, z) || bridgeAt(x, z) !== null;
export function onRoad(x, z, margin = 0) {
  const half = ROAD / 2 + margin;
  if (Math.abs(x) > 225 + half || Math.abs(z) > 125 + half) return false;
  for (let i = 0; i <= COLS; i++) if (Math.abs(x - roadX(i)) < half) return true;
  for (let j = 0; j <= ROWS; j++) if (Math.abs(z - roadZ(j)) < half) return true;
  return false;
}
export function districtName(x, z) {
  if (z > 285 && z < 421 && x > -131 && x < 81) return 'Volt Island';
  if (z > 186 && x > 50 && x < 100 && z < 273) return tr('Neon-Pier');
  if (z > 186 && x > -33 && x < -17 && z < 286) return 'Sunset Bridge';
  for (const k in REGIONS) { const r = REGIONS[k].r; if (isLand(x, z) && x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3]) return REGIONS[k].name; } if (bridgeAt(x, z) !== null) return tr('Hochbrücke');
  if (!isLand(x, z)) return tr('Neonmeer'); if (z > 131 && z < 187) return 'Ocean Drive';
  if (Math.abs(x) > 231 || Math.abs(z) > 131) return tr('Küste');
  return x < -75 ? tr('Rostviertel') : x < 75 ? tr('Stadtzentrum') : tr('Goldhügel');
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
  city:   { name: tr('Stadtflitzer'), price: 900,   max: 22, acc: 12, turn: 2.1, r: 1.15, len: 1.3 },
  bike:   { name: 'Hoverbike',    price: 1400, lvl: 2,  max: 31, acc: 20, turn: 2.6, r: 0.7,  len: 0.7, mass: .5, hover: true },
  van:    { name: tr('Cargo-Van'),    price: 1800, lvl: 2,  max: 19, acc: 9,  turn: 1.7, r: 1.3,  len: 1.7, mass: 1.6 },
  sport:  { name: 'Neon GT',      price: 6000, lvl: 5,  max: 39, acc: 24, turn: 2.2, r: 1.15, len: 1.4 },
  limo:   { name: 'Royal 4000',   price: 9000, lvl: 8,  max: 32, acc: 16, turn: 1.7, r: 1.25, len: 2.1, mass: 1.4 },
  flyer:  { name: tr('Skyglider (fliegt!)'), price: 16000, lvl: 10, max: 36, acc: 18, turn: 2.0, r: 1.4, len: 1.4, fly: true },
  buggy:  { name: tr('Strandbuggy'),  price: 3200, lvl: 3,  max: 30, acc: 21, turn: 2.5, r: 1.1,  len: 1.1 },
  truck:  { name: tr('Titan-Truck'),  price: 24000, lvl: 12, max: 27, acc: 15, turn: 1.6, r: 1.5,  len: 2,   tough: .35, mass: 2.6 },
  dozer:  { name: tr('Bulldozer „Bertha“'), price: 14000, lvl: 6, max: 15, acc: 13, turn: 1.9, r: 1.65, len: 1.5, tough: .14, mass: 5 },
  hyper:  { name: 'Hyperion X',   price: 65000, lvl: 20, max: 50, acc: 34, turn: 2.3, r: 1.15, len: 1.5 },
  jet:    { name: tr('Jetski'),       price: 2200, lvl: 3,  max: 19, acc: 11, turn: 2.4, r: .8,   len: .8,  boat: true },
  boat:   { name: tr('Speedboot'),    price: 12000, lvl: 7, max: 26, acc: 12, turn: 1.7, r: 1.4,  len: 2.2, boat: true },
  police: { name: tr('Polizeiwagen'), price: 0,     max: 31, acc: 18, turn: 2.3, r: 1.2,  len: 1.4, mass: 1.2 },
  phantom: { name: 'Phantom',     price: 90000, max: 54, acc: 38, turn: 2.45, r: 1.15, len: 1.5, secret: true }, // nur als Preis der Unterwelt
};
export const ITEMS = {
  shoes:  { name: tr('Turbo-Schuhe'),   price: 400,  desc: tr('Du rennst 25 % schneller.') },
  jump:   { name: tr('Sprungfedern'),   price: 650,  desc: tr('Du springst doppelt so hoch.') },
  bag:    { name: tr('Großer Rucksack'), price: 500, desc: tr('Platz für 15 statt 6 Beutestücke.') },
  hacker: { name: tr('Hacker-Tool'),    price: 1200, desc: tr('Schneller knacken, oft ohne Alarm.') },
  scuba:  { name: tr('Taucherflasche'), price: 450,  desc: tr('Du kannst dreimal so lange tauchen.') },
  emp:    { name: tr('EMP-Blitz'),      price: 150,  desc: tr('Legt nahe Polizei 8 s lahm. Taste Q.'), stack: true },
};
export const LOOT = [
  { name: tr('Holo-Gemälde'), value: 160, time: 1.6 },
  { name: tr('Goldstatue'),   value: 220, time: 2 },
  { name: tr('Diamantkette'), value: 300, time: 2.2 },
  { name: tr('Quantenkonsole'), value: 120, time: 1.2 },
  { name: tr('Tresorinhalt'), value: 650, time: 4.5 },
];
export const PROJECT = [
  { cost: 400,  name: tr('Frische Farbe'),      desc: tr('Häuser reparieren und bunt streichen'), rep: 10 },
  { cost: 900,  name: tr('Grüner Treffpunkt'),  desc: tr('Bäume, Blumen, Bänke und Licht'), rep: 20 },
  { cost: 2000, name: tr('Zukunfts-Upgrade'),   desc: tr('Solardächer, Neonlicht und Spielplatz'), rep: 40 },
];
// w/d/h: Grundfläche und Höhe eines Bauteils in Metern.
export const PIECES = {
  block: { name: 'Block', icon: '🟦', cost: 10, w: 2, d: 2, h: 1 },
  wall:  { name: tr('Wand'), icon: '🧱', cost: 15, w: 4, d: 0.4, h: 3 },
  door:  { name: tr('Türwand'), icon: '🚪', cost: 20, w: 4, d: 0.4, h: 3 },
  floor: { name: tr('Platte'), icon: '⬜', cost: 20, w: 4, d: 4, h: 0.3 },
  stairs:{ name: tr('Treppe'), icon: '🪜', cost: 25, w: 2, d: 4, h: 3 },
  hut:   { name: tr('Hütte'), icon: '🏠', cost: 250, w: 6, d: 6, h: 3.3 },
  tree:  { name: tr('Baum'), icon: '🌳', cost: 30, w: 1, d: 1, h: 4 },
  lamp:  { name: tr('Neonlampe'), icon: '💡', cost: 25, w: 0.5, d: 0.5, h: 3.4 },
  bench: { name: tr('Bank'), icon: '🪑', cost: 20, w: 2, d: 0.8, h: 0.6 },
  sofa:  { name: 'Sofa', icon: '🛋️', cost: 60, w: 2.4, d: 1, h: 0.7 },
  fence: { name: tr('Zaun'), icon: '🚧', cost: 8, w: 4, d: 0.3, h: 1.1 },
  statue:{ name: 'Statue', icon: '🗿', cost: 200, w: 1.4, d: 1.4, h: 3.4 },
};
export const MAX_CARS = 20;
export const bagSize = s => (s.items.bag ? 15 : 6) + (s.skills?.thief || 0) * 2;
export const lootValue = bag => bag.reduce((s, i) => s + LOOT[i].value, 0);
export const housePrice = b => (b.kind === 'villa' ? 9000 + (b.n % 5) * 1500 : 600 + (b.n % 6) * 80);
export const houseRent = b => (b.kind === 'villa' ? 180 : 25);
export const sellPrice = p => Math.floor(p * 0.7);
export const fine = (stars, money) => Math.min(money, 100 * stars);
export const jobPay = d => Math.round((60 + d * 0.9) / 5) * 5;
export function title(rep) {
  if (rep >= 400) return tr('Legende der Stadt'); if (rep >= 150) return tr('Volksheld');
  if (rep >= 60) return tr('Held des Rostviertels');
  if (rep >= 15) return tr('Guter Nachbar');
  if (rep > -15) return tr('Unbekannt');
  if (rep > -60) return tr('Gauner');
  return tr('Meisterdieb');
}

export const newWorldState = () => ({ builds: [], owners: {}, levels: {} });
export const newPlayer = () => ({
  pid: Math.random().toString(36).slice(2, 12).padEnd(8, '0'), name: 'Spieler', money: 250, rep: 0,
  bag: [], items: {}, cars: [], esc: [], done: [], pet: null, shirt: 0x00b8d9, look: null, wear: [], x: START.x, z: START.z,
  btn: 1, xp: 0, skills: {}, weapons: { bat: 1 }, weapon: 'bat', stats: {}, ach: {}, miss: {}, races: {}, best: {}, turfs: {}, biz: {}, lots: {}, chips: [], fish: {}, hi: {}, goals: [], seen: [], ug: { f: 0, s: 0, r: 0, p: 0, h: 0, t: [0, 0, 0], b: {} }, scrap: 0, ins: 0, tut: 0, hat: 'none', hats: [], tod: 17.6, arena: 0, station: 1, gfx: null, perf: 0, res: 0, auto: null, full: 0, daily: '',
});

// --- Prüfung von Netzwerkdaten: nur gültige, begrenzte Werte kommen ins Spiel. ---
const num = (v, lim = 1000) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= lim;
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const id = v => typeof v === 'string' && /^[\w-]{1,24}$/.test(v);
const house = v => typeof v === 'string' && /^h\d{1,3}$/.test(v), block = v => typeof v === 'string' && /^\d,\d$/.test(v);
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
export const cleanName = v => String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) || NONAME[lang === 'en' ? 1 : 0];
export const NONAME = ['Spieler', 'Player'];
export const cleanCar = c => ({ type: c.type, color: c.color, turbo: !!c.turbo, ram: int(c.ram, 1, 3) ? c.ram : 0, hp: num(c.hp, 100) ? Math.max(0, c.hp) : 100 });
const okCar = c => c && has(VEHICLES, c.type) && int(c.color, 0, 0xffffff);
// Ware beim Schenken und Tauschen: Geld, Schrott, EMP-Blitze, Beute und Autos
export const cleanGoods = o => (o && int(o.m, 0, 1e9) && int(o.s, 0, 1e6) && int(o.e, 0, 99) && Array.isArray(o.b) && o.b.length <= 25 && o.b.every(i => int(i, 0, 4)) && Array.isArray(o.c) && o.c.length <= MAX_CARS && o.c.every(c => okCar(c) && VEHICLES[c.type].price > 0)
  ? { m: o.m, s: o.s, e: o.e, b: [...o.b], c: o.c.map(cleanCar) } : null);
function cleanDeal(e) {
  if (!id(e.to) || !id(e.id)) return null; const o = { k: 'deal', to: e.to, id: e.id, a: e.a }, g = cleanGoods(e.g);
  if (['ask', 'yes', 'got', 'back', 'done'].includes(e.a)) return o; if (e.a === 'no') return ['busy', 'no', 'full', 'end'].includes(e.w) ? { ...o, w: e.w } : null;
  if (e.a === 'gift') return g && { ...o, g }; if (e.a === 'offer') return g && int(e.n, 1, 1e6) ? { ...o, n: e.n, g } : null;
  return ['ok', 'go'].includes(e.a) && int(e.n, 0, 1e6) && int(e.m, 0, 1e6) ? { ...o, n: e.n, m: e.m, ...(e.a === 'ok' ? { on: !!e.on } : {}) } : null;
}
export const cleanPiece = p => (p && id(p.id) && has(PIECES, p.t) && num(p.x) && num(p.z) && isLand(p.x, p.z) && num(p.y, 60) && p.y >= 0
  && int(p.r, 0, 3) && int(p.c, 0, 0xffffff) && id(p.o))
  ? { id: p.id, t: p.t, x: p.x, y: p.y, z: p.z, r: p.r, c: p.c, o: p.o } : null;

const thing = v => int(v, 0, 9999) || typeof v === 'string' && /^p[\w-]{1,24}$/.test(v), MAXC = 20000; // Zellen kommen als Läufe [Start, Länge, …]
export function cleanCells(c) { const o = []; if (Array.isArray(c)) for (let i = 0; i + 1 < c.length && i < 8000 && o.length < MAXC; i += 2) if (int(c[i], 0, MAXC) && int(c[i + 1], 1, MAXC)) for (let k = 0; k < c[i + 1] && o.length < MAXC; k++) o.push(c[i] + k); return o; }
export function cleanBroken(o) {
  const out = {}; if (o && typeof o === 'object') for (const [k, c] of Object.entries(o).slice(0, 1500)) if (/^(\d{1,4}|p[\w-]{1,24})$/.test(k)) { if (Array.isArray(c) && c[0] === -1) { out[k] = 'all'; continue; } const q = cleanCells(c); if (q.length) out[k] = q; }
  return out;
}
export function cleanEvent(e) {
  if (!e || typeof e !== 'object') return null;
  switch (e.k) {
    case 'build': { const p = cleanPiece(e.p); return p && { k: 'build', p }; }
    case 'unbuild': return id(e.id) ? { k: 'unbuild', id: e.id } : null;
    case 'own': return house(e.h) && (e.pid === null || id(e.pid)) ? { k: 'own', h: e.h, pid: e.pid, name: cleanName(e.name) } : null;
    case 'level': return block(e.b) && int(e.l, 1, 3) ? { k: 'level', b: e.b, l: e.l } : null;
    case 'loot': return house(e.h) && int(e.i, 0, 4) ? { k: 'loot', h: e.h, i: e.i } : null;
    case 'smash': { const c = Array.isArray(e.c) ? e.c.slice(0, 8000).filter(i => int(i, 0, MAXC)) : []; return thing(e.s) && cleanCells(c).length ? { k: 'smash', s: e.s, c, ...(e.f === 1 && { f: 1 }) } : null; }
    case 'lots': { const l = cleanView(e.l, okCar); return l && { k: 'lots', l }; }
    case 'mend': return thing(e.s) ? { k: 'mend', s: e.s } : null;
    case 'chat': { const text = String(e.text ?? '').slice(0, 120).trim(); return text ? { k: 'chat', name: cleanName(e.name), text } : null; }
    case 'deal': return cleanDeal(e);
    case 'party': return ['start', 'join', 'leave'].includes(e.a) && (e.a !== 'start' || has(MODES, e.m)) ? { k: 'party', a: e.a, ...(e.a === 'start' ? { m: e.m, o: has(D.RACES, e.o) && D.RACES[e.o].kind === 'car' ? e.o : null } : {}) } : null;
    case 'pts': return int(e.n, 0, 1e8) ? { k: 'pts', n: e.n } : null;
    case 'work': return int(e.i, 0, 23) && int(e.n, 1, 20000) ? { k: 'work', i: e.i, n: e.n } : null;
    case 'ping': return num(e.x, 1000) && num(e.y, 200) && num(e.z, 1000) ? { k: 'ping', x: e.x, y: e.y, z: e.z, c: !!e.c, name: cleanName(e.name) } : null;
    case 'grab': return { k: 'grab' };
    case 'hit': return id(e.to) && int(e.dmg, 1, 100) ? { k: 'hit', to: e.to, dmg: e.dmg } : null;
    case 'ko': return id(e.by) ? { k: 'ko', by: e.by } : null;
    case 'hav': return int(e.n, 1, 1e7) ? { k: 'hav', n: e.n } : null;
    case 'sos': return ['bust', 'ko', 'ok'].includes(e.w) ? { k: 'sos', w: e.w } : null;
    case 'look': { const l = cleanLook(e.l); return l && { k: 'look', l: packLook(l) }; }
    case 'free': return id(e.to) ? { k: 'free', to: e.to, name: cleanName(e.name) } : null;
    case 'team': return int(e.amt, 0, 5000) && int(e.xp, 0, 5000) ? { k: 'team', amt: e.amt, xp: e.xp } : null;
    default: return null;
  }
}
// Gemeinsame Runden im Mehrspieler
export const MODES = {
  smash: { name: tr('Abriss-Party'), icon: '🧨', dur: 100, co: true, how: tr('Zerlegt zusammen die Stadt! Jede Stufe bringt mehr Zeit und mehr Geld.') },
  list:  { name: tr('Abrissliste'), icon: '🎯', dur: 270, co: true, how: tr('Bringt gemeinsam alle markierten Gebäude zum Einsturz, bevor die Zeit abläuft.') },
  boss:   { name: tr('Koloss-Alarm'), icon: '🤖', co: true, nu: true }, hunt: { name: tr('Schatzsuche'), icon: '💎', co: true, nu: true }, heist: { name: tr('Der große Coup'), icon: '🏦', co: true, nu: true }, wave: { name: tr('Reaktor-Wache'), icon: '🛡️', co: true, nu: true },
  convoy: { name: tr('Goldtransport'), icon: '🚚', co: true, nu: true }, rings: { name: tr('Ringjagd'), icon: '⭕', co: true, nu: true }, fire: { name: tr('Feueralarm'), icon: '🚒', co: true, nu: true }, sync: { name: tr('Synchron-Schalter'), icon: '🔷', co: true, nu: true }, ball: { name: tr('Riesenball'), icon: '⚽', co: true, nu: true }, dance: { name: tr('Tanz-Flashmob'), icon: '🪩', co: true, nu: true },
  crown: { name: tr('Kronenjagd'), icon: '👑', dur: 180, how: tr('Schnapp dir die Krone und behalte sie. Berühren klaut sie!') },
  duel:  { name: tr('Neon-Duell'), icon: '⚔️', dur: 180, how: tr('Jeder gegen jeden. Die meisten K. o. gewinnen.') },
  race:  { name: tr('Wettrennen'), icon: '🏁', dur: 300, how: tr('Gleiches Auto für alle. Wer zuerst im Ziel ist, gewinnt.') },
};
// Gemeinsames Schadensziel je Stufe. Mehr Spieler, höheres Ziel, aber nicht ganz im gleichen Maß.
export const smashGoal = (st, n) => Math.round(7000 * 1.5 ** (st - 1) * Math.max(1, n) ** .75 / 500) * 500;
export const chaosGoal = (l, n) => Math.round(5000 * 1.35 ** (Math.min(l, 20) - 1) * Math.max(1, n) ** .8 / 500) * 500;
export function cleanTeam(q) { const by = {}; if (q && typeof q === 'object') for (const [p, n] of Object.entries(q.by || {}).slice(0, 64)) if (id(p) && num(n, 1e9)) by[p] = n; return { l: int(q?.l, 1, 999) ? q.l : 1, s: num(q?.s, 1e9) ? Math.max(0, q.s) : 0, by }; }
export function cleanRound(r) {
  if (!r || typeof r !== 'object' || !has(MODES, r.m) || !['wait', 'run', 'end'].includes(r.ph) || !num(r.left, 1000) || !Array.isArray(r.js) || !Array.isArray(r.at) || !num(r.at[0]) || !num(r.at[1])) return null;
  const sc = {}; for (const [p, n] of Object.entries(r.sc || {}).slice(0, 64)) if (id(p) && num(n, 1e8)) sc[p] = n;
  return { m: r.m, o: has(D.RACES, r.o) ? r.o : null, by: id(r.by) ? r.by : '', ph: r.ph, left: r.left, js: r.js.filter(id).slice(0, 64), sc, hold: id(r.hold) ? r.hold : null, st: int(r.st, 1, 99) ? r.st : 1, ids: Array.isArray(r.ids) ? r.ids.filter(i => int(i, 0, 9999)).slice(0, 12) : [], win: !!r.win, v: Array.isArray(r.v) ? r.v.slice(0, 6).map(n => (num(n, 1e6) ? n : 0)) : [], ob: Array.isArray(r.ob) ? r.ob.slice(0, 24).filter(o => Array.isArray(o) && int(o[0], 0, 11) && o.length >= 6 && o.length <= 7 && o.every(n => num(n, 1e6))) : [], prot: num(r.prot, 10) ? r.prot : 0, at: [r.at[0], r.at[1]] };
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
  if (Array.isArray(p.bag)) d.bag = p.bag.filter(i => int(i, 0, 4)).slice(0, 25);
  for (const k of Object.keys(ITEMS)) if (int(p.items?.[k], 1, 99)) d.items[k] = p.items[k];
  if (Array.isArray(p.cars)) d.cars = p.cars.filter(okCar).slice(0, MAX_CARS).map(cleanCar);
  d.lots = cleanLots(p.lots, c => okCar(c) && !VEHICLES[c.type].boat && VEHICLES[c.type].price > 0 && cleanCar(c));
  if (Array.isArray(p.esc)) d.esc = p.esc.map(x => x && id(x.id) && id(x.to) && { id: x.id, to: x.to, give: cleanGoods(x.give) }).filter(x => x && x.give).slice(0, 50); if (Array.isArray(p.done)) d.done = p.done.filter(id).slice(-40);
  if (['dog', 'cat', 'robo'].includes(p.pet)) d.pet = p.pet;
  if (int(p.shirt, 0, 0xffffff)) d.shirt = p.shirt;
  if (num(p.x) && num(p.z) && isLand(p.x, p.z)) { d.x = p.x; d.z = p.z; }
  const nums = (src, keys, a, b, whole = true) => Object.fromEntries(keys.filter(k => src && Object.hasOwn(src, k) && num(src[k], 1e12) && src[k] >= a && src[k] <= b && (!whole || Number.isInteger(src[k]))).map(k => [k, src[k]]));
  if (num(p.xp, 1e9)) d.xp = Math.max(0, Math.floor(p.xp));
  d.skills = nums(p.skills, Object.keys(D.SKILLS), 1, 5); d.weapons = { bat: 1, ...nums(p.weapons, Object.keys(D.WEAPONS), 1, 5) }; if (d.weapons[p.weapon]) d.weapon = p.weapon;
  d.stats = nums(p.stats, Object.keys(D.ACH), 0, 1e12, false); d.ach = nums(p.ach, Object.keys(D.ACH), 1, 3); d.races = nums(p.races, Object.keys(D.RACES), 1, 3); d.best = nums(p.best, Object.keys(D.RACES), 1, 1e4, false);
  d.miss = nums(p.miss, Object.keys(D.MISSIONS), 0, 6); d.turfs = nums(p.turfs, Object.keys(D.TURFS), 1, 1); d.biz = nums(p.biz, Object.keys(D.BIZ), 1, 10); d.hi = nums(p.hi, ['snake', 'brick', 'stars', 'dance', 'rush'], 0, 1e9);
  d.fish = nums(p.fish, D.FISH.map(f => f[0]), 1, 1e6); if (Array.isArray(p.chips)) d.chips = [...new Set(p.chips.filter(i => int(i, 0, 79)))];
  if (Array.isArray(p.goals)) d.goals = p.goals.filter(g => g && D.GOALS.some(q => q[0] === g.k) && num(g.n, 1e9) && g.n > 0 && num(g.b, 1e12)).slice(0, 3).map(g => ({ k: g.k, n: g.n, b: g.b }));
  if (Array.isArray(p.seen)) d.seen = [...new Set(p.seen.filter(k => has(REGIONS, k)))]; if (num(p.scrap, 1e6)) d.scrap = Math.max(0, Math.floor(p.scrap)); if (int(p.ins, 0, 3)) d.ins = p.ins;
  if (p.ug && typeof p.ug === 'object') { const u = p.ug, o = d.ug; if (u.f === 1) o.f = 1; if (u.s === 1) o.s = 1; if (int(u.r, 0, D.DUELS.length)) o.r = u.r; if (int(u.p, 0, 999)) o.p = u.p; if (int(u.h, 0, 999) && o.r === D.DUELS.length) o.h = u.h; if (Array.isArray(u.t)) o.t = o.t.map((_, i) => (int(u.t[i], 0, 5) ? u.t[i] : 0)); o.b = nums(u.b, D.DUELS.map((_, i) => String(i)), 1, 1e4, false); }
  if (int(p.tut, 0, 99)) d.tut = p.tut; if (Array.isArray(p.hats)) d.hats = p.hats.filter(h => has(D.HATS, h)).slice(0, 20); if (has(D.HATS, p.hat)) d.hat = p.hat;
  d.wear = cleanWear(p.wear); d.look = dressed(cleanLook(p.look), d); if (d.hat !== 'none' && D.HATS[d.hat][1] && !d.hats.includes(d.hat)) d.hat = 'none';
  if (num(p.tod, 24) && p.tod >= 0) d.tod = p.tod; if (int(p.arena, 0, 9999)) d.arena = p.arena; if (int(p.station, 0, 3)) d.station = p.station; if (int(p.gfx, 0, 2)) d.gfx = p.gfx; if (int(p.perf, 0, 4)) d.perf = p.perf; if (int(p.res, 0, 2)) d.res = p.res; if (int(p.auto, 0, 5)) d.auto = p.auto; if (int(p.full, 0, 1)) d.full = p.full; if (int(p.btn, 0, 2)) d.btn = p.btn; if (typeof p.daily === 'string') d.daily = p.daily.slice(0, 10);
  return d;
}
