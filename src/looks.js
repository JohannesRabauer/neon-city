// Aussehen der Spielfigur: was man frei wählt und was es nur im STYLE-SHOP gibt. Nur Zahlen, damit es klein bleibt und überall geprüft werden kann.
import { tr } from './i18n.js';

export const SKINS = [0xffe0c2, 0xffd1a4, 0xf5c08a, 0xe0a070, 0xc68652, 0xa86b42, 0x7a4a2c, 0x54331f];
export const HAIRC = [0xf2c14e, 0x8a4b20, 0x3b2417, 0x111122, 0xb5402a, 0xe8733a, 0xd9d2c8, 0xff4fa3, 0x7c4dff, 0x37c8ff, 0x37e09a, 0xffffff];
export const SHIRTS = [0x00b8d9, 0xff3da5, 0xffd84d, 0x37e09a, 0x9b5cff, 0xff5c3a, 0xffffff, 0x2b3358, 0xe02a3c, 0x7a4a2c, 0x8fb58f, 0x15152a];
export const PANTS = [0x27304f, 0x15152a, 0x3a6b8c, 0x5b3fa8, 0x7a6a55, 0xc9b48a, 0x8a4a4a, 0xf4f6ff];
export const SHOES = [0xffd84d, 0xf4f6ff, 0x15152a, 0x3a2a20, 0xff5c7a, 0x37c8ff];
export const HAIRS = [tr('Kurz'), tr('Lang'), tr('Locken'), tr('Dutt'), tr('Tolle'), tr('Pferdeschwanz'), tr('Zöpfe'), 'Afro', tr('Stoppeln'), tr('Glatze')];
export const BEARDS = [tr('Ohne'), tr('Vollbart'), tr('Schnurrbart')], GLASSES = [tr('Ohne'), tr('Brille'), tr('Sonnenbrille')], SLEEVES = [tr('Lange Ärmel'), tr('Kurze Ärmel')];
export const TOPS = [tr('Einfarbig'), tr('Streifen'), tr('Offene Jacke'), 'Emblem', tr('Aufdruck')];
// Besonderes: [Name, Symbol, Preis]. Nur zu kaufen, der erste Eintrag heißt „nichts davon“
export const OUTFITS = [[tr('Ohne'), '👕', 0], [tr('Hawaiihemd'), '🌺', 450], [tr('Neon-Hoodie'), '🌃', 900], [tr('Trainingsanzug'), '🏃', 1400], [tr('Lederjacke'), '🧥', 2200], [tr('Maßanzug'), '🤵', 3800], [tr('Schattenanzug'), '🥷', 5500], [tr('Raumanzug'), '🧑‍🚀', 8000], [tr('Superheld'), '🦸', 12000], [tr('Goldanzug'), '🏆', 30000]];
export const BACKS = [[tr('Ohne'), '🚫', 0], [tr('Rucksack'), '🎒', 350], [tr('E-Gitarre'), '🎸', 1600], [tr('Umhang'), '🧣', 2800], [tr('Raketenrucksack'), '🚀', 9000], [tr('Neonflügel'), '🪽', 16000]];
export const KICKS = [[tr('Ohne'), '👟', 0], [tr('Neon-Sneaker'), '✨', 800], [tr('Cowboystiefel'), '🥾', 950], [tr('Rollschuhe'), '🛼', 1500], [tr('Goldschuhe'), '🥇', 6000]];
export const WEAR = { ou: OUTFITS, ba: BACKS, ki: KICKS };

const SIZE = { sk: SKINS, hs: HAIRS, hc: HAIRC, be: BEARDS, gl: GLASSES, tp: TOPS, sl: SLEEVES, pa: PANTS, sh: SHOES, ou: OUTFITS, ba: BACKS, ki: KICKS }, KEYS = Object.keys(SIZE);
export const START_LOOK = { sk: 2, hs: 0, hc: 1, be: 0, gl: 0, tp: 3, sl: 0, pa: 0, sh: 0, ou: 0, ba: 0, ki: 0 };
const ok = (k, v) => Number.isInteger(v) && v >= 0 && v < SIZE[k].length;
// Nimmt die gespeicherte Form ({...}) oder die Kurzform aus dem Netz ([...]) und macht daraus immer etwas Gültiges
export function cleanLook(v) { if (!v || typeof v !== 'object') return null; const a = Array.isArray(v), o = {}; KEYS.forEach((k, i) => { const q = a ? v[i] : v[k]; o[k] = ok(k, q) ? q : START_LOOK[k]; }); return o; }
export const packLook = l => KEYS.map(k => l[k]);
export const cleanWear = v => (Array.isArray(v) ? [...new Set(v)].filter(w => typeof w === 'string' && /^(ou|ba|ki)\d$/.test(w) && +w[2] > 0 && ok(w.slice(0, 2), +w[2])) : []);
export const owns = (me, k, i) => !i || me.wear.includes(k + i);
// Nur tragen, was man besitzt
export function dressed(l, me) { if (!l) return l; for (const k in WEAR) if (!owns(me, k, l[k])) l[k] = 0; return l; }
export function randomLook(l, rnd = Math.random) { const o = { ...l }; for (const k of KEYS) if (!WEAR[k]) o[k] = Math.floor(rnd() * SIZE[k].length); if (rnd() < .5) o.be = 0; if (rnd() < .5) o.gl = 0; return o; }
