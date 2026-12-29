// Gemeinsame Aktivitäten: zehn Runden, die man als Team schafft. Der Gastgeber rechnet, alle anderen zeigen den Stand an.
// Der Stand steckt komplett in der Runde (ob = Objekte [Art, x, y, z, Leben, Maximum, Richtung], v = Zähler). So kann nach einem Umzug jeder weiterrechnen.
import { tr, num } from './i18n.js';
import * as THREE from 'three';
import { PLACES } from './data.js';
import { CHESTS } from './regions.js';
import { Geo, group, makeVehicle } from './models.js';
import { roll } from './cars.js';
import { VEHICLES, FLOOR, SEA, clamp, dist, isLand, dry, terrain, nearestNode, onRoad, roadX, roadZ, wrapAngle } from './logic.js';
import { sfx } from './audio.js';

export const K = { ring: 0, chest: 1, zone: 2, fire: 3, pylon: 4, robot: 5, truck: 6, wall: 7, ball: 8, gate: 9, core: 10, disco: 11 };
export const ICON = ['⭕', '💎', '🔷', '🔥', '🔋', '🤖', '🚚', '🚧', '⚽', '🥅', '🛡️', '🪩'];
const rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], mix = a => a.map(v => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map(q => q[1]), R1 = v => Math.round(v * 10) / 10;
const NODE = (i, j) => [(i - 4.5) * 50, (j - 2.5) * 50];
export const ROUTE = [NODE(2, 3), NODE(5, 3), NODE(5, 2), NODE(8, 2), NODE(8, 3), NODE(9, 3), [340, 25], [430, 25]];
const LEN = ROUTE.slice(1).reduce((s, p, i) => s + dist(...p, ...ROUTE[i]), 0);
export function along(u) { let i = 1; while (i < ROUTE.length - 1 && u > dist(...ROUTE[i], ...ROUTE[i - 1])) { u -= dist(...ROUTE[i], ...ROUTE[i - 1]); i++; } const [a, b] = [ROUTE[i - 1], ROUTE[i]], l = dist(...a, ...b), k = clamp(u / l, 0, 1); return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, h: Math.atan2(b[0] - a[0], b[1] - a[1]) }; }
const PITCH = [504, 588, -18, 145]; // Spielfeld auf der Startbahn
const FORTS = ['hangar', 'goldpark', 'rostpark', 'lodge', 'junglein', 'ignislab'], AWAY = ['runway', 'lodge', 'junglein', 'court'];

// --- Hilfen für den Gastgeber ---
const team = P => P.r.js.map(p => ({ p, s: P.at(p) })).filter(q => q.s.x < 9999), many = P => Math.max(1, P.r.js.length);
const near = (P, o, R, H = 6) => team(P).filter(({ s }) => dist(s.x, s.z, o[1], o[3]) < R && Math.abs(s.y - o[2]) < H);
const score = (P, p, n = 1) => { P.r.sc[p] = (P.r.sc[p] || 0) + n; };
const walks = (P, p) => (p === P.g.pid ? !P.g.car && !P.g.pass : !P.at(p).v && !P.at(p).r), gest = (P, p) => (p === P.g.pid ? P.g.emote?.k || 0 : P.at(p).e || 0);
// Freier, trockener Platz in der Nähe, möglichst abseits der Straße
export function free(g, x, z, r = 1.4, road = false) {
  for (let i = 0; i < 90; i++) { const q = i ? 3 + i * .5 : 0, a = i * 2.4, X = x + Math.sin(a) * q, Z = z + Math.cos(a) * q, y = terrain(X, Z); if (!isLand(X, Z) || y < 0 || [[r, 0], [-r, 0], [0, r], [0, -r]].some(o => !isLand(X + o[0], Z + o[1]) || Math.abs(terrain(X + o[0], Z + o[1]) - y) > .5) || (!road && onRoad(X, Z)) || g.world.inside(X, y, Z) || g.world.col.push({ x: X, z: Z }, r, y + .5, y + 1.9)) continue; return { x: R1(X), y: R1(y), z: R1(Z) }; }
  return { x, y: Math.max(0, terrain(x, z)), z };
}
const put = (P, k, x, z, hp, r) => { const q = free(P.g, x, z, r); return [k, q.x, q.y, q.z, hp, hp]; };
const city = (x, z) => Math.abs(x) < 230 && Math.abs(z) < 132;
const ringSpot = P => { for (let i = 0; i < 60; i++) { const a = rand(0, 6.283), R = rand(45, 230), x = R1(clamp(P.r.at[0] + Math.sin(a) * R, -640, 640)), z = R1(clamp(P.r.at[1] + Math.cos(a) * R, -540, 670)), y = R1(Math.max(0, terrain(x, z)) + pick([2.5, 9, 16, 26, 38])); if (!P.g.world.col.push({ x, z }, 6, y - 5, y + 5)) return [K.ring, x, y, z, 1, 1, R1(rand(0, 3.1))]; } return [K.ring, P.r.at[0], 60, P.r.at[1], 1, 1, 0]; };
const syncZones = P => { const n = clamp(many(P), 1, 5), R = Math.min(120, 28 + P.r.st * 9), a = rand(0, 6.283); return Array.from({ length: n }, (_, i) => { const b = a + i / n * 6.283, o = put(P, K.zone, P.r.at[0] + Math.sin(b) * R, P.r.at[1] + Math.cos(b) * R, 0, 1.6); o[5] = 1; return o; }); };
const fires = P => { const w = P.g.world, [x, z] = P.r.at, l = mix(w.buildings.filter(b => dist(b.x, b.z, x, z) < 95 + P.r.st * 12)), n = clamp(Math.round(2 + P.r.st + many(P) * .8), 3, 14), o = []; for (const b of l) { if (o.length >= n) break; const q = { x: b.door.x, z: b.z + b.f * (b.d / 2 + 3) }; if (o.every(p => dist(p[1], p[3], q.x, q.z) > 11)) o.push([K.fire, R1(q.x), 0, R1(q.z), 1, 1]); } return o; };
const gateAt = st => { const e = [[504, 60], [588, 100], [546, -18], [588, 10], [546, 145], [504, 110]][st % 6]; return [K.gate, e[0], 0, e[1], 1, 1]; };

export const COOP = {
  // Riesenroboter: läuft durch die Straßen, bei 66 % und 33 % schützen ihn Generatoren
  boss: {
    veh: 'truck', gun: 'boom', dur: 420, how: tr('Ein Riesenroboter stapft durch die Stadt. Schießt alle drauf! Sein Schild fällt erst, wenn die Generatoren zerstört sind.'), unit: 'dmg',
    init(P, a) { const n = nearestNode(clamp(a.x, -200, 200), clamp(a.z, -120, 120)), hp = Math.round(4200 * many(P) ** .85); P.r.at = [roadX(n.i), roadZ(n.j)]; P.r.ob = [[K.robot, roadX(n.i), 0, roadZ(n.j), hp, hp, 0]]; P.r.v = [clamp(n.i + 1, 1, 8), n.j, 0]; },
    tick(P, dt) {
      const r = P.r, o = r.ob[0], v = r.v, x = roadX(v[0]), z = roadZ(v[1]), d = dist(o[1], o[3], x, z), s = 3.6 * dt;
      if (d < s + .1) { const c = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(q => [v[0] + q[0], v[1] + q[1]]).filter(q => q[0] > 0 && q[0] < 9 && q[1] > 0 && q[1] < 5 && Math.abs(wrapAngle(Math.atan2(q[0] - v[0], q[1] - v[1]) - o[6])) < 2.4), q = pick(c.length ? c : [[clamp(v[0], 1, 8), clamp(v[1] ? v[1] - 1 : 1, 1, 4)]]); v[0] = q[0]; v[1] = q[1]; } else { o[1] += (x - o[1]) / d * s; o[3] += (z - o[3]) / d * s; o[6] = Math.atan2(x - o[1], z - o[3]); }
      const f = o[4] / o[5], w = f < .34 ? 2 : f < .67 ? 1 : 0; if (w > v[2] && o[4] > 0) { v[2] = w; r.st = w + 1; const n = clamp(1 + w + Math.floor(many(P) / 4), 2, 6), hp = Math.round(420 * many(P) ** .6), a = rand(0, 6); for (let i = 0; i < n; i++) r.ob.push(put(P, K.pylon, clamp(o[1] + Math.sin(a + i / n * 6.283) * 34, -225, 225), clamp(o[3] + Math.cos(a + i / n * 6.283) * 34, -128, 128), hp, 1.8)); P.push(); }
      if (o[4] <= 0) P.win();
    },
    work(P, i, n, from) { const r = P.r; if (!i && r.ob.some(o => o[0] === K.pylon && o[4] > 0)) return 0; return n; },
    shield: r => r.ob.some(o => o[0] === K.pylon && o[4] > 0),
    row: (P, r) => { const o = r.ob[0]; return [COOP.boss.shield(r) ? tr`Schild! Generatoren: ${r.ob.filter(q => q[0] === K.pylon && q[4] > 0).length}` : tr('Roboter'), `${Math.ceil(o[4] / o[5] * 100)} %`, o[4] / o[5]]; },
    target: (P, r) => close(P, r.ob.filter(o => o[0] === K.pylon && o[4] > 0)) || r.ob[0], prog: r => 1 - Math.max(0, r.ob[0][4]) / r.ob[0][5], won: tr('KOLOSS BESIEGT!'), lost: tr('DER KOLOSS ENTKOMMT'),
    stage: st => [tr('SCHILD AKTIV'), tr('Zerstört die Generatoren!')],
  },
  // Verfolgung von Zielpunkten in der ganzen Welt, auch unter Wasser und auf den Gipfeln
  hunt: {
    veh: 'flyer', dur: 420, how: tr('Schätze liegen überall: in der Stadt, auf Gipfeln und am Meeresgrund. Teilt euch auf und holt alle!'), unit: '💎',
    init(P, a) { const n = clamp(Math.round(4 + many(P) * 1.5), 5, 16), sea = mix(CHESTS).slice(0, clamp(Math.round(n / 5), 1, 4)).map(([x, z]) => [K.chest, x, FLOOR, z, 1, 1]), top = mix([[30, -440], [-500, 4], [-538, 45], [400, 460], [-20, -372], [345, 600]]).slice(0, clamp(Math.round(n / 4), 1, 4)).map(q => put(P, K.chest, ...q, 1, 1)), land = mix(Object.values(PLACES)).filter(p => isLand(...p)); P.r.at = [Math.round(a.x), Math.round(a.z)]; P.r.ob = [...sea, ...top]; for (const p of land) if (P.r.ob.length < n && P.r.ob.every(o => dist(o[1], o[3], ...p) > 70)) P.r.ob.push(put(P, K.chest, ...p, 1, 1)); },
    tick(P) { for (const o of P.r.ob) if (o[4] > 0) { const q = near(P, o, o[2] < -1 ? 4.5 : 5, 4)[0]; if (q) { o[4] = 0; score(P, q.p); P.push(); } } if (P.r.ob.every(o => o[4] <= 0)) P.win(); },
    row: (P, r) => { const n = r.ob.filter(o => o[4] <= 0).length; return [tr('Schätze'), `${n}/${r.ob.length}`, n / r.ob.length]; }, target: (P, r) => close(P, r.ob.filter(o => o[4] > 0)), prog: r => r.ob.filter(o => o[4] <= 0).length / r.ob.length, won: tr('ALLE SCHÄTZE GEFUNDEN!'), lost: tr('ZEIT ABGELAUFEN'),
  },
  // Bankraub in drei Akten
  heist: {
    veh: 'sport', gun: 'smg', dur: 200, how: tr('Erst drei Alarmkästen knacken, dann den Tresor leeren, dann gemeinsam fliehen. Stellt euch in die Kreise!'), unit: 's',
    init(P) { const w = P.g.world, b = w.shops.bank; P.r.at = [Math.round(b.door.x), Math.round(b.door.z)]; P.r.ob = ['dealer', 'courier', 'guns'].map(k => put(P, K.zone, w.shops[k].door.x, w.shops[k].z + w.shops[k].f * 17.5, 7, 1.2)); },
    tick(P, dt) {
      const r = P.r; if (r.st < 3) { for (const o of r.ob) if (o[4] > 0) for (const q of near(P, o, r.st > 1 ? 8 : 5)) { o[4] -= dt; score(P, q.p, dt); } if (r.ob.some(o => o[4] > 0)) return; r.st++; const b = P.g.world.shops.bank; if (r.st === 2) { r.ob = [put(P, K.zone, b.door.x, b.z + b.f * 17.5, Math.round(16 * many(P) ** .7), 1.2)]; r.left = Math.max(r.left, 110); } else { const p = PLACES[pick(AWAY)]; r.ob = [put(P, K.zone, ...p, 1, 1.4)]; r.left = 130; } P.push(); return; }
      const o = r.ob[0], l = near(P, o, 13, 9), t = team(P); r.v = [l.length, t.length]; if (l.length >= t.length || r.left < 1 && l.length >= t.length / 2) { for (const q of l) score(P, q.p, 10); P.win(); }
    },
    row: (P, r) => (r.st === 1 ? [tr('Alarmkästen'), `${r.ob.filter(o => o[4] <= 0).length}/3`, r.ob.reduce((s, o) => s + 1 - Math.max(0, o[4]) / o[5], 0) / 3] : r.st === 2 ? [tr('Tresor leeren'), `${Math.floor((1 - Math.max(0, r.ob[0][4]) / r.ob[0][5]) * 100)} %`, 1 - r.ob[0][4] / r.ob[0][5]] : [tr('Zum Treffpunkt'), `${r.v[0] || 0}/${r.v[1] || r.js.length}`, (r.v[0] || 0) / (r.v[1] || 1)]),
    target: (P, r) => close(P, r.ob.filter(o => o[4] > 0)), prog: r => (r.win ? 1 : (r.st - 1) / 3), won: tr('DER COUP IST GEGLÜCKT!'), lost: tr('COUP GEPLATZT'), stage: st => (st === 2 ? [tr('ALARM IST AUS'), tr('Jetzt zur Bank, Tresor leeren!')] : [tr('RAUS HIER!'), tr('Alle zum Treffpunkt. Nehmt Freunde mit!')]),
    guards: r => (r.st === 2 ? 3 : 0),
  },
  // Wellen gegen einen Reaktor, Abschüsse zählen gemeinsam
  wave: {
    gun: 'smg', dur: 480, how: tr('Beschützt den Reaktor! Sechs Wellen, alle Abschüsse zählen zusammen.'), unit: '💀',
    init(P, a) { const k = FORTS.map(k => [dist(...PLACES[k], a.x, a.z), k]).sort((p, q) => p[0] - q[0])[0][1], o = put(P, K.core, ...PLACES[k], 600, 2.4); P.r.at = [o[1], o[3]]; P.r.ob = [o]; P.r.v = [0, 6]; },
    tick(P, dt) { const r = P.r, v = r.v, o = r.ob[0]; if (o[4] <= 0) { r.left = 0; return; } if (v[1] > 0) { v[1] -= dt; if (v[1] <= 0) { v[1] = 0; v[0] = Math.round((4 + r.st * 2) * many(P) ** .85); P.push(); } } else if (v[0] <= 0) { if (r.st >= 6) { P.win(); return; } r.st++; v[1] = 6; o[4] = Math.min(o[5], o[4] + 80); P.push(); } },
    work(P, i, n, from) { const r = P.r; if (i === 1) { if (r.v[0] > 0) { r.v[0]--; score(P, from); } return 0; } r.ob[0][4] = Math.max(0, r.ob[0][4] - Math.min(60, n)); return 0; },
    row: (P, r) => [r.v[1] > 0 ? tr`Welle ${r.st} kommt …` : tr`Welle ${r.st}: noch ${r.v[0]}`, `🛡️ ${Math.ceil(r.ob[0][4] / 6)} %`, r.ob[0][4] / r.ob[0][5]], target: (P, r) => r.ob[0], prog: r => (r.win ? 1 : (r.st - 1) / 6), won: tr('REAKTOR GERETTET!'), lost: tr('REAKTOR ZERSTÖRT'), stage: st => [tr`WELLE ${st}`, tr('Der Reaktor erholt sich etwas')],
    guards: r => (r.v[1] > 0 ? 0 : Math.min(5, r.v[0])), hostile: 3,
  },
  // Goldtransport quer durch die Stadt und über die Hochbrücke zum Flughafen
  convoy: {
    veh: 'buggy', gun: 'smg', dur: 330, how: tr('Der Goldtransporter fährt nur, wenn ihr in seiner Nähe seid. Räumt Sperren weg und haltet Angreifer fern!'), unit: 'dmg',
    init(P) { const hp = Math.round(260 * many(P) ** .7), s = along(0); P.r.at = [Math.round(s.x), Math.round(s.z) + 14]; P.r.v = [0]; P.r.ob = [[K.truck, s.x, 0, s.z, 1000, 1000, s.h], ...[.2, .42, .62, .82].map(k => { const q = along(LEN * k); return [K.wall, R1(q.x), Math.max(0, terrain(q.x, q.z)), R1(q.z), hp, hp, q.h]; })]; },
    tick(P, dt) { const r = P.r, o = r.ob[0]; if (o[4] <= 0) { r.left = 0; return; } const n = near(P, o, 28, 12).length, wall = r.ob.slice(1).find(w => w[4] > 0), stop = wall && dist(o[1], o[3], wall[1], wall[3]) < 10; if (n && !stop) r.v[0] += (4.6 + Math.min(n, 6) * .7) * dt; const q = along(r.v[0]); o[1] = q.x; o[2] = Math.max(0, terrain(q.x, q.z)); o[3] = q.z; o[6] = q.h; r.at = [Math.round(q.x), Math.round(q.z)]; if (r.v[0] >= LEN - 1) P.win(); },
    work(P, i, n) { if (i) return n; P.r.ob[0][4] = Math.max(0, P.r.ob[0][4] - Math.min(60, n)); return 0; },
    row: (P, r) => [tr`Strecke ${Math.min(100, Math.floor(r.v[0] / LEN * 100))} %`, `🚚 ${Math.ceil(r.ob[0][4] / 10)} %`, r.v[0] / LEN], target: (P, r) => { const o = r.ob[0], w = r.ob.slice(1).find(q => q[4] > 0); return w && dist(o[1], o[3], w[1], w[3]) < 40 ? w : o; }, prog: r => (r.win ? 1 : r.v[0] / LEN), won: tr('GOLD ABGELIEFERT!'), lost: tr('TRANSPORT GESCHEITERT'), guards: () => 3, hostile: 7, slow: true,
  },
  // Ringe an Land, über dem Wasser und am Himmel
  rings: {
    veh: 'flyer', dur: 90, how: tr('Fliegt durch die Ringe! Jede Stufe bringt mehr Zeit. Wer sich aufteilt, schafft mehr.'), unit: '⭕',
    init(P, a) { P.r.at = [Math.round(clamp(a.x, -480, 480)), Math.round(clamp(a.z, -380, 500))]; P.r.v = [0]; P.r.ob = []; const n = clamp(7 + many(P), 8, 20); while (P.r.ob.length < n) P.r.ob.push(ringSpot(P)); },
    tick(P) { const r = P.r; P.trail ??= new Map(); let hit = false; for (const { p, s } of team(P)) { const o = P.trail.get(p) || s; P.trail.set(p, { x: s.x, y: s.y, z: s.z }); const n = Math.min(12, Math.ceil(dist(o.x, o.z, s.x, s.z) / 3) + 1); if (n > 11) continue; r.ob.forEach((q, i) => { for (let k = 0; k <= n; k++) if (Math.hypot(o.x + (s.x - o.x) * k / n - q[1], o.y + 1 + (s.y - o.y) * k / n - q[2], o.z + (s.z - o.z) * k / n - q[3]) < 5.4) { r.ob[i] = ringSpot(P); r.v[0]++; score(P, p); hit = true; return; } }); } while (r.v[0] >= this.goal(r, r.st)) { r.st++; r.left = Math.min(150, r.left + 28); } if (hit) P.push(); },
    goal: (r, st) => Math.round((6 + r.js.length * 2) * st * (1 + st * .08)),
    row: (P, r) => { const a = r.st > 1 ? COOP.rings.goal(r, r.st - 1) : 0, b = COOP.rings.goal(r, r.st); return [tr`Stufe ${r.st}`, `${r.v[0] - a}/${b - a} ⭕`, (r.v[0] - a) / (b - a)]; }, target: (P, r) => close(P, r.ob), prog: r => (r.st - 1) / 4, endless: true,
  },
  // Löschen: aussteigen und hinstellen, zu zweit geht es doppelt so schnell
  fire: {
    veh: 'sport', dur: 120, how: tr('Die Stadt brennt! Steigt aus und stellt euch an die Flammen. Zu zweit löscht ihr doppelt so schnell.'), unit: '🔥',
    init(P, a) { const n = nearestNode(clamp(a.x, -170, 170), clamp(a.z, -100, 100)); P.r.at = [roadX(n.i) + 8, roadZ(n.j) + 8]; P.r.ob = fires(P); },
    tick(P, dt) { const r = P.r; for (const o of r.ob) if (o[4] > 0) { const l = near(P, o, 7.5).filter(q => walks(P, q.p)); o[4] = l.length ? o[4] - dt * .34 * l.length : Math.min(1, o[4] + dt * .03); if (o[4] <= 0) { for (const q of l) score(P, q.p); P.push(); } } if (r.ob.every(o => o[4] <= 0)) { r.st++; r.left = Math.min(200, r.left + 40); r.ob = fires(P); P.push(); } },
    row: (P, r) => { const n = r.ob.filter(o => o[4] <= 0).length; return [tr`Einsatz ${r.st}`, `${n}/${r.ob.length} 🔥`, n / r.ob.length]; }, target: (P, r) => close(P, r.ob.filter(o => o[4] > 0)), prog: r => (r.st - 1) / 4, endless: true,
  },
  // Alle Schalter gleichzeitig besetzen
  sync: {
    dur: 80, how: tr('Besetzt alle leuchtenden Kreise gleichzeitig, jeder einen! Dann springen sie weiter.'), unit: '🔷',
    init(P, a) { const at = city(a.x, a.z) ? [a.x, a.z] : FORTS.map(k => PLACES[k]).sort((p, q) => dist(...p, a.x, a.z) - dist(...q, a.x, a.z))[0]; P.r.at = at.map(Math.round); P.r.v = [0]; P.r.ob = syncZones(P); },
    tick(P, dt) { const r = P.r; let all = true; const used = new Set(); for (const o of r.ob) { const q = near(P, o, 4.2).find(q => !used.has(q.p)); o[4] = q ? 1 : 0; if (q) used.add(q.p); else all = false; } if (r.ob.length > team(P).length) { r.ob.pop(); P.push(); return; } r.v[0] = clamp(r.v[0] + (all ? dt / 2 : -dt), 0, 1); if (r.v[0] >= 1) { for (const p of used) score(P, p); r.st++; r.v[0] = 0; r.left = Math.min(120, r.left + 15); r.ob = syncZones(P); P.push(); } },
    row: (P, r) => { const n = r.ob.filter(o => o[4] > 0).length; return [tr`Runde ${r.st}`, `${n}/${r.ob.length} 🔷`, r.v[0] || 0]; }, target: (P, r) => close(P, r.ob.filter(o => !o[4])) || close(P, r.ob), prog: r => (r.st - 1) / 6, endless: true, quiet: true,
  },
  // Riesenball auf der Startbahn
  ball: {
    veh: 'truck', dur: 150, how: tr('Schiebt den Riesenball zusammen ins leuchtende Tor! Jeder Treffer bringt mehr Zeit.'), unit: '⚽',
    init(P) { P.r.at = [546, 60]; P.r.v = [0, 0]; P.r.ob = [[K.ball, 546, 0, 60, 1, 1], gateAt(1)]; },
    tick(P, dt) {
      const r = P.r, b = r.ob[0], v = r.v, R = 4.5; P.trail ??= new Map(); for (const { p, s } of team(P)) { const o = P.trail.get(p) || s; const vx = clamp((s.x - o.x) / dt, -45, 45), vz = clamp((s.z - o.z) / dt, -45, 45); P.trail.set(p, { x: s.x, y: s.y, z: s.z }); const t = p === P.g.pid ? P.g.car?.type : s.v, rr = R + (t ? VEHICLES[t].len * .8 + 1 : .7), dx = b[1] - s.x, dz = b[3] - s.z, d = Math.hypot(dx, dz) || .01; if (d > rr || s.y > 8) continue; const nx = dx / d, nz = dz / d, hit = Math.max(2, (vx * nx + vz * nz) * (t ? 1.2 : 1)), cur = v[0] * nx + v[1] * nz; if (cur < hit) { v[0] += nx * (hit - cur); v[1] += nz * (hit - cur); } b[1] += nx * (rr - d) * .6; b[3] += nz * (rr - d) * .6; P.kick = p; }
      const k = Math.max(0, 1 - .35 * dt); v[0] = clamp(v[0] * k, -40, 40); v[1] = clamp(v[1] * k, -40, 40); b[1] += v[0] * dt; b[3] += v[1] * dt; const g = r.ob[1];
      if (dist(b[1], b[3], g[1], g[3]) < 9) { if (P.kick) score(P, P.kick); r.st++; r.left = Math.min(200, r.left + 32); v[0] = v[1] = 0; r.ob = [[K.ball, 546, 0, 60, 1, 1], gateAt(r.st)]; P.push(); return; }
      if (b[1] < PITCH[0] + 4 || b[1] > PITCH[1] - 4) { v[0] *= -.7; b[1] = clamp(b[1], PITCH[0] + 4, PITCH[1] - 4); } if (b[3] < PITCH[2] + 4 || b[3] > PITCH[3] - 4) { v[1] *= -.7; b[3] = clamp(b[3], PITCH[2] + 4, PITCH[3] - 4); }
    },
    row: (P, r) => [tr('Tore'), String(r.st - 1), null], target: (P, r) => (dist(P.g.pl.x, P.g.pl.z, r.ob[0][1], r.ob[0][3]) > 16 ? r.ob[0] : r.ob[1]), prog: r => (r.st - 1) / 5, endless: true, fast: true, goal: true,
  },
  // Alle machen dieselbe Geste
  dance: {
    dur: 75, how: tr('Alle zur Discokugel! Macht zusammen die Geste, die angezeigt wird. Je mehr mitmachen, desto schneller füllt sich der Balken.'), unit: '🎵',
    init(P, a) { const o = put(P, K.disco, clamp(a.x, -640, 640), clamp(a.z, -540, 670), 1, 2.4), l = isLand(o[1], o[3]) ? o : put(P, K.disco, ...PLACES.court, 1, 2.4); P.r.at = [Math.round(l[1]), Math.round(l[3])]; P.r.ob = [l]; P.r.v = [0, 2, 8]; },
    tick(P, dt) { const r = P.r, v = r.v, l = near(P, r.ob[0], 15).filter(q => walks(P, q.p) && gest(P, q.p) === v[1]), n = l.length, need = 7 * many(P) * (1 + r.st * .15); for (const q of l) score(P, q.p, dt * 10); v[0] += dt * n * (n >= many(P) && n > 1 ? 1.6 : 1) / need; if ((v[2] -= dt) <= 0) { v[1] = 1 + (v[1] + Math.floor(rand(0, 3))) % 4; v[2] = Math.max(4, 8 - r.st * .5); P.push(); } if (v[0] >= 1) { v[0] = 0; r.st++; r.left = Math.min(120, r.left + 20); P.push(); } },
    row: (P, r) => [tr`Alle zusammen: ${['', '👋', '🕺', '🙌', '🧘'][r.v[1]] || ''}`, `${Math.floor(clamp(r.v[0], 0, 1) * 100)} %`, r.v[0]], target: (P, r) => (dist(P.g.pl.x, P.g.pl.z, r.ob[0][1], r.ob[0][3]) > 14 ? r.ob[0] : null), prog: r => (r.st - 1) / 5, endless: true,
  },
};
function close(P, l) { let b = null, bd = 1e9; for (const o of l) { const d = dist(o[1], o[3], P.g.pl.x, P.g.pl.z); if (d < bd) { bd = d; b = o; } } return b; }
export const point = o => o && { x: o[1], y: o[2], z: o[3] };
export const unit = (c, n) => (c.unit === 'dmg' ? num(n) : `${n} ${c.unit}`);

// --- Darstellung ---
const beamG = new THREE.CylinderGeometry(1, 1, 70, 10, 1, true).translate(0, 35, 0), beamM = {}, beam = (c, w = 1) => { const m = new THREE.Mesh(beamG, beamM[c] ??= new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false })); m.scale.set(w, 1, w); return m; };
const glow = c => new THREE.MeshBasicMaterial({ color: c }), torus = new THREE.TorusGeometry(5, .45, 8, 28), hoop = new THREE.TorusGeometry(1, .06, 6, 36).rotateX(Math.PI / 2);
function robot() {
  const o = new THREE.Group(), a = new Geo(), e = new Geo(); a.box(0, 8, 0, 6.4, 5.6, 4.6, 0xff5ca8).box(0, 7, 0, 5, 1.2, 4, 0x2b3358).box(0, 13.8, .3, 3.6, 2.8, 3.4, 0xffffff).box(0, 13.6, 0, 1.6, .5, 1.6, 0x2b3358).box(0, 16.6, .3, 4, .4, 3.8, 0xff5ca8).box(1.3, 17, 0, .24, 2, .24, 0x2b3358).box(0, 9.6, 2.3, 3.4, 2.6, .3, 0x2b3358).box(0, 9, -2.8, 4, 4, 1.4, 0x2b3358); for (const s of [-1, 1]) { a.box(s * 4.2, 11.4, 0, 2.6, 2.6, 3.2, 0xffd84d); e.box(s * .85, 14.8, 2.03, .9, .8, .1, 0x19f0ff).box(s * 1.2, 9.4, -3.6, 1, 1, .3, 0xff7a1f); } e.box(0, 10.2, 2.5, 2, 1.4, .1, 0xff2050).box(1.3, 19, 0, .6, .6, .6, 0xff2050).box(0, 13.4, 0, 6.6, .2, 4.7, 0x19f0ff); o.add(group(a, e));
  const limb = (x, y, f) => { const g = new Geo(), q = new Geo(); f(g, q); const m = group(g, q); m.position.set(x, y, 0); o.add(m); return m; }, leg = x => limb(x, 7.4, (g, q) => { g.box(0, -3.8, 0, 1.7, 3.8, 1.8, 0x2b3358).box(0, -6.4, 0, 2.3, 3, 2.4, 0xffffff).box(0, -7.4, .6, 3, 1.1, 4.2, 0xff5ca8); q.box(0, -3.9, 0, 1.9, .3, 2, 0x19f0ff); }), arm = x => limb(x, 12.4, (g, q) => { g.box(0, -3.6, 0, 1.4, 3.4, 1.5, 0x2b3358).box(0, -7.2, 0, 2, 3.8, 2.1, 0xffd84d); q.box(0, -7.5, 0, 1.4, .4, 1.5, 0xff2050); });
  o.userData.legs = [leg(-1.9), leg(1.9)]; o.userData.arms = [arm(-4.6), arm(4.6)]; const b = new THREE.Mesh(new THREE.SphereGeometry(11, 20, 14), new THREE.MeshBasicMaterial({ color: 0x19f0ff, transparent: true, opacity: .2, depthWrite: false })); b.position.y = 9; o.add(b); o.userData.shield = b; return o;
}
function build(k) {
  const o = new THREE.Group(), g = new Geo(), e = new Geo();
  if (k === K.ring) { const m = new THREE.Mesh(torus, glow(0xffd84d)); o.add(m); return o; } if (k === K.robot) return robot(); if (k === K.truck) { const v = makeVehicle('truck', 0xffd84d); v.scale.setScalar(1.5); g.box(0, 2.1, -2, 2.6, 1.3, 2.4, 0xffc23c).box(0, 3.4, -2, 2, .7, 1.8, 0xffe98a); o.add(v, group(g, null)); return o; }
  if (k === K.chest) { g.box(0, 0, 0, 1.8, .9, 1.2, 0x9b5cff).box(0, .9, 0, 1.9, .5, 1.3, 0xb48cff); e.box(0, .84, 0, 1.94, .12, 1.34, 0xffd84d).box(0, .5, .62, .4, .5, .1, 0xffd84d); o.add(group(g, e), beam(0xffd84d, .6)); }
  if (k === K.zone) { const m = new THREE.Mesh(hoop, glow(0x19f0ff)); m.position.y = .2; m.scale.setScalar(4.4); o.add(m, beam(0x19f0ff, 4.2)); o.userData.hoop = m; }
  if (k === K.fire) o.add(beam(0xff5c1a, 1.1)); if (k === K.pylon) { g.box(0, 0, 0, 3, 1, 3, 0x2b3358).box(0, 1, 0, 1.6, 4, 1.6, 0xffffff).box(0, 5, 0, 2.2, .5, 2.2, 0x2b3358); e.box(0, 2, 0, 1.7, .4, 1.7, 0x19f0ff).box(0, 3.6, 0, 1.7, .4, 1.7, 0xff3df2).box(0, 5.8, 0, 1.2, 1.2, 1.2, 0x19f0ff); o.add(group(g, e), beam(0x19f0ff, .7)); }
  if (k === K.wall) { for (let i = -2; i < 3; i++) { g.box(i * 2.6, 0, 0, 2.4, 2.4, 1.2, i % 2 ? 0xffffff : 0xff5c3a).tilt(i * 2.6, 2.6, 0, .4, 1.8, .4, 0x2b3358, 0, .6); } e.box(0, 1.5, .64, 13, .3, .06, 0xffd84d).box(0, 1.5, -.64, 13, .3, .06, 0xffd84d); o.add(group(g, e), beam(0xff5c3a, .6)); }
  if (k === K.ball) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(4.5, 2), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })), l = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(4.56, 1)), new THREE.LineBasicMaterial({ color: 0xff3df2 })); m.castShadow = true; m.add(l); m.position.y = 4.5; o.add(m); o.userData.roll = m; }
  if (k === K.gate) { for (const s of [-1, 1]) g.box(s * 7, 0, 0, 1.2, 9, 1.2, 0xffffff); g.box(0, 9, 0, 15.2, 1.2, 1.2, 0xffffff); e.box(0, 8.8, 0, 13, .3, .4, 0x37ff9f).box(0, .03, 0, 13, .06, 13, 0x37ff9f); o.add(group(g, e), beam(0x37ff9f, 6)); }
  if (k === K.core) { g.box(0, 0, 0, 5, .8, 5, 0x2b3358).box(0, 4.8, 0, 4, .6, 4, 0x2b3358); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * 1.8, .8, b * 1.8, .4, 4, .4, 0xffffff); const m = new THREE.Mesh(new THREE.OctahedronGeometry(1.5), glow(0x37ff9f)); m.position.y = 2.9; o.userData.spin = m; o.add(group(g, e), m, beam(0x37ff9f, 1.4)); }
  if (k === K.disco) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 2), new THREE.MeshLambertMaterial({ color: 0xe6ecff, flatShading: true, emissive: 0x5a6ae0 })); m.position.y = 7; o.userData.spin = m; const h = new THREE.Mesh(hoop, glow(0xff3df2)); h.scale.setScalar(15); h.position.y = .15; g.box(0, 0, 0, .3, 7, .3, 0xffffff); o.add(m, h, group(g, null), beam(0xff3df2, 1.6)); }
  return o;
}
// Anzeige und örtliche Folgen: Angriffe treffen immer nur den eigenen Spieler, Treffer gehen als Arbeit an den Gastgeber.
export class Stage {
  constructor(P) { this.P = P; this.l = []; this.acc = new Map(); this.t = 0; }
  clear() { for (const q of this.l) if (q) q.o.removeFromParent(); this.l = []; this.acc.clear(); this.P.g.fight.clear('p'); }
  add(i, n) { if (n > 0) this.acc.set(i, (this.acc.get(i) || 0) + n); }
  // Trifft ein Punkt etwas Zerstörbares? Rückgabe: Platz in der Liste oder -1
  at(x, y, z, r = 0) { const R = this.P.r; if (!this.P.live || !R.ob) return -1; return R.ob.findIndex((o, i) => { if (o[4] <= 0) return false; const q = this.l[i]?.o.position || { x: o[1], y: o[2], z: o[3] }, d = dist(x, z, q.x, q.z), h = y - q.y; return o[0] === K.robot ? d < 5 + r && h > -r && h < 18 + r : o[0] === K.pylon ? d < 1.9 + r && h > -r && h < 7.4 + r : o[0] === K.wall ? d < 5.5 + r && h > -r && h < 3.4 + r : false; }); }
  struck(x, y, z, dmg, r = 0) { const i = this.at(x, y, z, r); if (i < 0) return false; const R = this.P.r, o = R.ob[i], g = this.P.g; if (R.m === 'boss' && !i && COOP.boss.shield(R)) { g.fx.spark(x, y, z, 8, 0x19f0ff, 6, .4); if (!(this.say > g.time)) { this.say = g.time + 2.5; g.ui.combo(tr('SCHILD! Zerstört die Generatoren')); } return true; } this.add(i, dmg); g.fx.spark(x, y, z, 6, o[0] === K.robot ? 0xff3df2 : 0xffd84d, 6, .4); return true; }
  *aims() { const R = this.P.r; if (!this.P.live || !R.ob) return; const s = R.m === 'boss' && COOP.boss.shield(R); for (const [i, o] of R.ob.entries()) if (o[4] > 0 && (o[0] === K.pylon || o[0] === K.wall || o[0] === K.robot && !s)) { const q = this.l[i]?.o.position; if (q) yield { x: q.x, z: q.z, y: q.y + (o[0] === K.robot ? 9.5 : o[0] === K.pylon ? 3 : 1.4), wide: o[0] === K.robot ? 5 : 1.6 }; } }
  update(dt) {
    const P = this.P, r = P.r, g = P.g, { pl } = g, C = r && COOP[r.m]; if (!C || r.ph !== 'run' || !r.ob) { if (this.l.length) this.clear(); return; } while (this.l.length > r.ob.length) this.l.pop()?.o.removeFromParent();
    r.ob.forEach((o, i) => {
      let q = this.l[i]; const jump = q && (o[0] === K.ring || o[0] === K.zone || o[0] === K.gate || o[0] === K.fire) && dist(q.x, q.z, o[1], o[3]) > 1; if (q && (q.k !== o[0] || jump)) { if (jump && (o[0] === K.ring || o[0] === K.gate)) this.pop(q, i); q.o.removeFromParent(); q = null; }
      if (!q) { q = this.l[i] = { k: o[0], o: build(o[0]), x: o[1], y: o[2], z: o[3], hp: o[4], ph: 0 }; q.o.position.set(o[1], o[2], o[3]); g.scene.add(q.o); }
      if (q.hp > 0 && o[4] <= 0 && o[0] !== K.zone) this.pop(q, i); if (o[0] === K.zone && r.m === 'heist' && q.hp > 0 && o[4] <= 0) this.pop(q, i); q.hp = o[4]; const p = q.o.position, k = Math.min(1, dt * (o[0] === K.ball ? 11 : 5)), ox = p.x, oz = p.z; q.x = o[1]; q.z = o[3]; p.x += (o[1] - p.x) * k; p.y += (o[2] - p.y) * k; p.z += (o[3] - p.z) * k; const v = Math.hypot(p.x - ox, p.z - oz) / (dt || 1), u = q.o.userData;
      q.o.visible = (o[4] > 0 || o[0] === K.zone && r.m === 'sync') && dist(p.x, p.z, pl.x, pl.z) < 640; if (!q.o.visible) return;
      if (o[0] === K.ring) q.o.rotation.y = (o[6] || 0) + g.time * .5; if (u.spin) { u.spin.rotation.y = g.time * 1.4; if (o[0] === K.disco && Math.random() < dt * 14) g.fx.spark(p.x + rand(-9, 9), p.y + rand(1, 6), p.z + rand(-9, 9), 1, pick([0xff3df2, 0x19f0ff, 0xffd84d, 0x37ff9f]), 1, .8, 0); }
      if (u.hoop) { u.hoop.material.color.set(r.m === 'sync' && o[4] ? 0x37ff9f : 0x19f0ff); const s = r.m === 'heist' ? [0, 5, 8, 13][r.st] : 4.2; u.hoop.scale.setScalar(s * (1 + Math.sin(g.time * 4) * .03)); q.o.children[1].scale.set(s * .96, 1, s * .96); }
      if (o[0] === K.fire && dist(p.x, p.z, pl.x, pl.z) < 160) { for (let n = 0; n < 2; n++) g.fx.spark(p.x + rand(-2, 2), rand(.2, 3.4 * o[4] + .4), p.z + rand(-2, 2), 1, pick([0xff5c1a, 0xffb02a, 0xff8a1f]), 3, .9, -4); if (Math.random() < .12) g.wreck.puff(p.x + rand(-1, 1), 4, p.z, 1.3, 0x3a3644); if (!g.car && dist(p.x, p.z, pl.x, pl.z) < 7.5) { pl.h = Math.atan2(p.x - pl.x, p.z - pl.z); for (let n = 0; n < 3; n++) { const f = Math.random(); g.fx.spark(pl.x + (p.x - pl.x) * f, pl.y + 1.4 + Math.sin(f * 3.14), pl.z + (p.z - pl.z) * f, 1, 0x7fd8ff, 1.4, .35); } } }
      if (u.roll && v > .2) { const a = Math.atan2(p.x - ox, p.z - oz); u.roll.rotateOnWorldAxis(this.ax ??= new THREE.Vector3(), 0); this.ax.set(Math.cos(a), 0, -Math.sin(a)); u.roll.rotateOnWorldAxis(this.ax, v * dt / 4.5); }
      if (o[0] === K.truck) roll(q.o.children[0], p.x / 1.5, p.z / 1.5, q.o.rotation.y, dt); if (o[0] === K.truck || o[0] === K.wall) q.o.rotation.y += wrapAngle((o[6] || 0) - q.o.rotation.y) * Math.min(1, 5 * dt); if (u.legs) this.stomp(q, o, r, dt, v);
    });
    if (P.in) { this.ram(dt); this.enemies(C, r, dt); if ((this.t -= dt) <= 0) { this.t = .22; for (const [i, n] of this.acc) if (n >= 1) P.send({ k: 'work', i, n: Math.min(20000, Math.round(n)) }); this.acc.clear(); } }
  }
  pop(q, i) { const g = this.P.g, d = dist(q.x, q.z, g.pl.x, g.pl.z), p = q.o.position, c = { [K.chest]: 0xffd84d, [K.ring]: 0xffd84d, [K.fire]: 0x9be8ff, [K.gate]: 0x37ff9f }[q.k] || 0x19f0ff; g.fx.spark(p.x, Math.max(p.y, SEA) + 1.4, p.z, 60, c, 10, 1); if (d < 200) g.show.ring(p.x, p.y, p.z, c, 9, .7); if (d < 14) { sfx.level(); g.ui.combo({ [K.chest]: tr('SCHATZ GEFUNDEN!'), [K.ring]: tr('RING!'), [K.fire]: tr('GELÖSCHT!'), [K.gate]: tr('TOR!') }[q.k] || tr('GESCHAFFT!')); } else if (q.k === K.gate) { sfx.level(); g.ui.banner(tr('TOR!'), '', 'good'); } else if (q.k !== K.ring) sfx.click(); if ([K.pylon, K.wall, K.robot].includes(q.k)) { g.fx.spark(p.x, p.y + 3, p.z, 90, 0xff8a1f, 14, 1.1); g.fx.shake = Math.max(g.fx.shake, clamp(1 - d / 90, 0, .9)); sfx.boom(); } }
  // Rammen mit dem Auto
  ram() { const g = this.P.g, c = g.car; if (!c || Math.abs(c.v) < 7 || this.rt > g.time) return; const i = this.at(c.x + Math.sin(c.h) * 2 * Math.sign(c.v), c.y + 1, c.z + Math.cos(c.h) * 2 * Math.sign(c.v), .8); if (i < 0) return; this.rt = g.time + .6; const f = Math.abs(c.v); this.struck(c.x, c.y + 1, c.z, f * 6, 3); c.v *= -.3; g.damage(7); sfx.crash(); }
  // Gegner erscheinen bei jedem selbst, Abschüsse zählen fürs Team
  enemies(C, r, dt) {
    const g = this.P.g, { pl } = g, n = C.guards?.(r) || 0, l = g.fight.list.filter(e => e.own === 'p'), o = r.ob[0]; if (!n || !o || dist(o[1], o[3], pl.x, pl.z) > 75) { if (l.length && !n) g.fight.clear('p'); return; }
    if (l.length < n && (this.sp = (this.sp || 0) - dt) <= 0) { this.sp = C.slow ? 6 : 1.4; const a = rand(0, 6.283), R = C.hostile ? 26 : 18, t = 1 + g.level.l * .35 + r.st * .5; g.fight.spawn(pick(r.st > 3 ? ['grunt', 'gunner', 'ninja', 'drone', 'heavy'] : ['grunt', 'gunner', 'drone']), o[1] + Math.sin(a) * R, o[3] + Math.cos(a) * R, t, { own: 'p' }); }
    if (C.hostile) for (const e of l) if (dist(e.x, e.z, o[1], o[3]) < 17) { this.add(0, C.hostile * dt); if (Math.random() < dt * 2) g.fx.spark(o[1], o[2] + 2.5, o[3], 5, 0xff2050, 5, .4); } for (const e of l) if (dist(e.x, e.z, o[1], o[3]) > 90) g.fight.remove(e);
  }
  kill() { if (this.P.is('wave')) this.P.send({ k: 'work', i: 1, n: 1 }); }
  stomp(q, o, r, dt, v) {
    const g = this.P.g, { pl } = g, u = q.o.userData, p = q.o.position, d = dist(p.x, p.z, pl.x, pl.z); q.ph += dt * 1.9; const s = Math.sin(q.ph * 1.6); u.legs[0].rotation.x = s * .5; u.legs[1].rotation.x = -s * .5; u.arms[0].rotation.x = -s * .4; u.arms[1].rotation.x = s * .4; q.o.position.y = Math.abs(Math.cos(q.ph * 1.6)) * .5; q.o.rotation.y += wrapAngle((o[6] || 0) - q.o.rotation.y) * Math.min(1, 2 * dt); u.shield.visible = COOP.boss.shield(r); u.shield.material.opacity = .16 + Math.sin(g.time * 5) * .06;
    const sg = s > 0; if (sg !== q.sg) { q.sg = sg; const f = q.o.rotation.y, x = p.x + Math.cos(f) * (sg ? 1.9 : -1.9), z = p.z - Math.sin(f) * (sg ? 1.9 : -1.9); if (d < 170) { g.fx.shake = Math.max(g.fx.shake, clamp(.5 - d / 130, 0, .4)); for (let i = 0; i < 3; i++) g.wreck.puff(x + rand(-2, 2), .4, z + rand(-2, 2), 1.4, 0xb8b2c8); } if (d < 90) sfx.thud?.(.6); if (d < 13 && this.P.in) { g.show.ring(p.x, 0, p.z, 0xff2050, 13, .5); if (pl.y < 1.2) g.car ? g.hurtCar(9) : g.hurt(9); } }
    if (!this.P.in || d > 95 || g.hp <= 0) return; if ((q.gun = (q.gun ?? 4) - dt) <= 0) { q.gun = 3.6 - r.st * .5; const x = pl.x + (g.car ? Math.sin(g.car.mh) * g.car.v * .9 : rand(-2, 2)), z = pl.z + (g.car ? Math.cos(g.car.mh) * g.car.v * .9 : rand(-2, 2)); g.show.ring(x, pl.y, z, 0xff2050, 4, 1); g.fight.shoot(p.x, 14.5, p.z, x, pl.y + .2, z, 34, 9 + r.st * 2, 0xff2050, { boom: 3.4, life: 4 }); sfx.zap(d); }
  }
}
