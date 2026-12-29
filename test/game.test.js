import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import * as L from '../src/logic.js';
import { Colliders } from '../src/physics.js';
import { World, canBuildAt } from '../src/world.js';
import * as D from '../src/data.js';
import { encode, decode, newer } from '../src/wire.js';
import { CHESTS } from '../src/regions.js';
import { Geo, respray, sameColor } from '../src/models.js';

const world = new World(new THREE.Scene());
const free = (p, r = .4, y = 0) => { const q = { x: p.x, z: p.z }; return !world.col.push(q, r, y + .5, y + 1.8); };

test('Stadt enthält alle Viertel und Geschäfte', () => {
  const n = k => world.buildings.filter(b => b.kind === k).length;
  assert.equal(n('house'), 56); assert.equal(n('villa'), 14); assert.equal(n('shop'), 14);
});
test('jedes Gebäude ist durch die Tür begehbar', () => {
  for (const b of world.buildings) {
    const p = { x: b.door.x, z: b.door.z + b.f * 2 };
    for (let i = 0; i < 60; i++) { p.z -= b.f * .1; world.col.push(p, .45, .5, 1.8); }
    assert.equal(world.inside(p.x, 0, p.z), b, b.id);
  }
});
test('Interaktionspunkte sind frei und erreichbar', () => {
  for (const b of world.buildings) for (const p of [b.door, b.bed, b.help, b.desk, ...(b.loot || [])].filter(Boolean)) assert.ok(free(p), `${b.id} ${b.kind} ${p.x - b.x},${p.z - b.z}`);
});
test('Startpunkt, Polizeiausgang, Gehwege und Parkplätze sind frei', () => {
  assert.ok(free(L.START)); assert.ok(L.isLand(L.START.x, L.START.z)); assert.ok(free(world.shops.police.door));
  for (const v of world.parked) assert.ok(free(v, L.VEHICLES[v.type].r, v.y || 0), `${v.type} ${v.x},${v.z}`);
  for (let c = 0; c < L.COLS; c++) for (let r = 0; r < L.ROWS; r++) for (let k = -17; k <= 17; k++) for (const s of [-17.6, 17.6]) {
    assert.ok(free({ x: L.blockX(c) + k, z: L.blockZ(r) + s }, .3)); assert.ok(free({ x: L.blockX(c) + s, z: L.blockZ(r) + k }, .3));
  }
});
test('Straßen sind frei von Hindernissen', () => {
  for (let i = 0; i <= L.COLS; i++) for (let z = -125; z <= 125; z += 1) assert.ok(free({ x: L.roadX(i), z }, 5));
  for (let j = 0; j <= L.ROWS; j++) for (let x = -225; x <= 225; x += 1) assert.ok(free({ x, z: L.roadZ(j) }, 5));
});
test('Kollision, Boden und Sichtlinie', () => {
  const c = new Colliders(); const b = c.add(Colliders.box(0, 0, 0, 4, 2, 4)); const p = { x: 2.2, z: 0 };
  assert.ok(c.push(p, .5, 0, 1)); assert.equal(p.x, 2.5);
  assert.equal(c.ground(0, 0, .3, 3), 2); assert.equal(c.ground(0, 0, .3, 1), 0);
  assert.equal(c.ray(-6, 1, 0, 6, 1, 0), 1 / 3); c.remove(b); assert.equal(c.ray(-6, 1, 0, 6, 1, 0), 1);
});
test('Bauen: Stapeln, Drehen, Entfernen, keine Straße', () => {
  assert.equal(canBuildAt('block', L.roadX(3), 0, 0), false); assert.equal(canBuildAt('block', 0, 9, 0), true);
  const p = { id: 'a1', t: 'stairs', x: 0, y: 0, z: 10, r: 1, c: 255, o: 'me' };
  world.addPiece(p); assert.equal(world.col.ground(1.6, 10, .1, 9), 3); world.removePiece('a1'); assert.equal(world.col.ground(1.6, 10, .1, 9), 0);
});
test('Viertel verbessern und Weltzustand laden', () => {
  world.apply({ builds: [], owners: { h0: { pid: 'x', name: 'A' } }, levels: { '0,0': 3 } });
  assert.deepEqual(world.state().levels, { '0,0': 3 }); assert.equal(world.owners.h0.pid, 'x');
  world.apply(L.newWorldState()); assert.deepEqual(world.state(), L.newWorldState());
});
test('Netzwerkdaten werden geprüft', () => {
  assert.equal(L.cleanEvent({ k: 'build', p: { id: 'a', t: '__proto__', x: 0, y: 0, z: 0, r: 0, c: 1, o: 'b' } }), null);
  assert.equal(L.cleanEvent({ k: 'deal', to: 'abc', id: 'x', a: 'gift', g: { m: -5, s: 0, e: 0, b: [], c: [] } }), null); assert.equal(L.cleanEvent({ k: 'level', b: '0,0', l: 2 })?.l, 2);
  assert.equal(L.cleanName('<b>Max</b>'), 'bMax/b');
  assert.deepEqual(L.cleanPlayer(L.cleanPlayer({ money: -5, bag: [9, 1] })).bag, [1]);
});
test('Weg über das Straßenraster erreicht das Ziel', () => {
  let a = { i: 0, j: 0 }; const b = { i: 9, j: 5 }; let n = 0; while ((a.i !== b.i || a.j !== b.j) && n++ < 50) a = L.nextNode(a, b); assert.equal(n, 14);
});

// --- Inhalte ---
const spot = p => (Array.isArray(p) ? { x: p[0], z: p[1] } : p.startsWith('shop:') ? world.shops[p.slice(5)]?.door : D.PLACES[p] && { x: D.PLACES[p][0], z: D.PLACES[p][1] });
const steps = Object.entries(D.MISSIONS).flatMap(([id, m]) => m.flatMap((q, i) => q.s.map(s => [`${id}${i}`, s])));
test('Missionen verweisen nur auf vorhandene, begehbare Orte', () => {
  assert.equal(D.MISSION_COUNT, 35);
  for (const [n, s] of steps) {
    const at = s.go || s.at || s.kill; if (at) { const p = spot(at); assert.ok(p, `${n} ${at}`); assert.ok(L.isLand(p.x, p.z), `${n} ${at} im Wasser`); }
    for (const w of s.kill ? s.w : []) for (let i = 0; i < w.length; i += 2) { assert.ok(D.ENEMIES[w[i]], `${n} ${w[i]}`); assert.ok(w[i + 1] > 0); }
    for (const k of s.hold ? s.w : []) assert.ok(D.ENEMIES[k]); if (s.chase || s.steal) assert.ok(L.VEHICLES[s.chase || s.steal]); if (s.race) assert.ok(D.RACES[s.race]); assert.ok(s.say || s.t, `${n} ohne Text`);
  }
});
test('Orte, Kontakte und Firmen sind frei und nicht auf der Straße', () => {
  for (const [k, p] of [...Object.entries(D.PLACES), ...Object.entries(D.CONTACTS).map(([k, c]) => [k, c.at]), ...Object.entries(D.BIZ).map(([k, b]) => [k, b.at]), ...D.STATIONS.map(q => [q[0], [q[1], q[2]]])]) { assert.ok(free({ x: p[0], z: p[1] }, .45), k); assert.ok(L.isLand(...p), k); assert.ok(!L.onRoad(...p), k); }
  for (const t of Object.values(D.TURFS)) assert.ok(D.PLACES[t.at]);
});
test('Rennstrecken führen nicht durch Gebäude oder über Land', () => {
  for (const [k, r] of Object.entries(D.RACES)) for (let i = 1; i < r.pts.length; i++) {
    const [a, b] = [r.pts[i - 1], r.pts[i]], n = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 3); let bad = 0;
    for (let j = 0; j <= n; j++) { const t = j / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; if (r.kind === 'fly' ? world.col.ground(x, z, 1.5, 300) > a[2] + (b[2] - a[2]) * t : r.kind === 'boat' ? L.isLand(x, z) : !L.dry(x, z) || !free({ x, z }, 1, L.terrain(x, z) + .2)) bad++; } assert.ok(bad < 2, `${k} Abschnitt ${i}: ${bad}`);
  }
});
test('Stufen, Gegner und Kosten steigen', () => {
  assert.equal(D.levelOf(0).l, 1); assert.equal(D.levelOf(D.xpFor(1)).l, 2); assert.equal(D.levelOf(1e9).l, D.MAX_LEVEL);
  for (let l = 1; l < 9; l++) { assert.ok(D.xpFor(l + 1) > D.xpFor(l)); assert.ok(D.enemyScale(l + 1).hp > D.enemyScale(l).hp); for (const k in D.BIZ) assert.ok(D.bizCost(k, l + 1) > D.bizCost(k, l)); }
});
test('alte und beschädigte Spielstände werden übernommen', () => {
  const p = L.cleanPlayer({ name: 'Alt', money: 1234, cars: [{ type: 'city', color: 1 }], xp: 'x', weapons: { nix: 3 }, chips: [1, 1, 99], races: null }); assert.equal(p.money, 1234); assert.equal(p.cars.length, 1); assert.equal(p.xp, 0); assert.equal(p.weapons.nix, undefined); assert.ok(p.weapons.bat); assert.deepEqual(p.chips, [1]);
  const q = L.cleanPlayer({ xp: 500, skills: { hp: 5, nix: 2 }, turfs: { rostn: 1 }, miss: { mira: 3 }, biz: { [Object.keys(D.BIZ)[0]]: 4 } }); assert.deepEqual(q.skills, { hp: 5 }); assert.equal(q.miss.mira, 3); assert.equal(q.turfs.rostn, 1);
});

test('Spielerzustände überstehen den Weg durchs Netz', () => {
  const s = { x: -655.5, y: 12.25, z: 689.9, h: -1, v: 'police', vc: 0xff3da5, c: 0x19c8ff, k: 'crown', g: 'boom', w: 5, e: 4, f: 5, hp: 63, r: 20 }, q = decode(encode(70000, [[3, s], [19, { ...s, v: null }]]));
  assert.equal(q.seq, 70000 & 0xffff); assert.equal(q.list.length, 2); const [slot, d] = q.list[0]; assert.equal(slot, 3); for (const k of ['v', 'vc', 'c', 'k', 'g', 'w', 'e', 'f', 'hp', 'r']) assert.equal(d[k], s[k], k);
  for (const k of ['x', 'y', 'z']) assert.ok(Math.abs(d[k] - s[k]) < .02); assert.ok(Math.abs(Math.sin(d.h) - Math.sin(s.h)) < .03); assert.equal(q.list[1][1].v, null);
  assert.equal(encode(1, [[0, s]]).byteLength, 24); assert.equal(decode(new Uint8Array(7)), null); assert.equal(decode('x'), null); const junk = decode(new Uint8Array(24).fill(255)).list[0][1]; assert.equal(junk.v, null); assert.equal(junk.k, 'none'); assert.equal(junk.g, 'bat'); assert.equal(junk.hp, 100);
  assert.ok(newer(1, null) && newer(2, 65535) && !newer(5, 5) && !newer(65535, 2));
});
test('Runden und Kämpfe aus dem Netz werden geprüft', () => {
  assert.equal(L.cleanEvent({ k: 'hit', to: 'a', dmg: 9999 }), null); assert.equal(L.cleanEvent({ k: 'party', a: 'start', m: '__proto__' }), null); assert.equal(L.cleanEvent({ k: 'party', a: 'start', m: 'race', o: 'coast' }).o, null); assert.equal(L.cleanEvent({ k: 'pts', n: -1 }), null);
  assert.equal(L.cleanRound({ m: 'crown', ph: 'x' }), null); const r = L.cleanRound({ m: 'crown', ph: 'run', left: 9, js: ['a', '<b>'], sc: { a: 3, b: 'x' }, hold: 'a', at: [0, 15] }); assert.deepEqual(r.js, ['a']); assert.deepEqual(r.sc, { a: 3 }); assert.equal(r.hold, 'a');
});
test('kein Fahrzeug fährt schneller als erlaubt', async () => {
  const { Vehicle } = await import('../src/actors.js'), g = { scene: new THREE.Scene(), wreck: { ram: v => v.v } }, open = new Colliders();
  for (const [k, s] of Object.entries(L.VEHICLES)) { const v = new Vehicle(g, k, 0xffffff, s.boat ? -300 : 0, s.boat ? 230 : 0, 0); let top = 0; for (let i = 0; i < 1800; i++) { v.x = s.boat ? -300 : 0; v.z = s.boat ? 230 : 0; v.drive(open, 1, 0, 1 / 60); top = Math.max(top, v.v); } assert.ok(top > s.max * .9 && top <= s.max + .01, `${k}: ${top}`); }
  assert.ok(L.VEHICLES.jet.max * 4.5 < 100);
});
test('Wasser ist tief, Brücken und Rampen sind durchgehend befahrbar', () => {
  for (const c of CHESTS) { assert.ok(!L.isLand(c[0], c[1]), String(c)); assert.equal(L.terrain(c[0], c[1]), L.FLOOR); } assert.ok(L.FLOOR < L.SEA - 4);
  for (const b of L.BRIDGES) { let y = 0; for (let u = b.a; u <= b.b; u++) { const h = L.terrain(...(b.ax === 'x' ? [u, b.c] : [b.c, u])); assert.ok(Math.abs(h - y) < .6, `${b.c} ${u}: ${y} ${h}`); y = h; } }
  for (const [x, z, d, , l, y0, h] of L.SLOPES) for (const [t, y] of [[-1, y0], [1, y0 + h]]) { const s = (l / 2 + 1) * t * (d < 2 ? 1 : -1); assert.ok(Math.abs(L.terrain(x + (d % 2 ? s : 0), z + (d % 2 ? 0 : s)) - y) < .5, `Rampe ${x},${z}: ${y}`); }
});
test('Teamrunden und Markierungen aus dem Netz werden geprüft', () => {
  const r = L.cleanRound({ m: 'boss', ph: 'run', left: 9, js: ['a'], sc: {}, at: [0, 15], st: 2, ob: [[5, 1, 0, 2, 40, 50, 0], ['x'], [99, 0, 0, 0, 1, 1]], v: [1, 'x', 2] }); assert.ok(r === null || r.ob.every(o => o.every(Number.isFinite) && o[0] <= 11) && r.v.every(Number.isFinite));
  assert.ok(L.cleanRound({ m: 'boss', ph: 'run', left: 9, js: ['a'], sc: {}, at: [0, 15], st: 2, ob: [[5, 1, 0, 2, 40, 50, 0]], v: [1, 2, 0] }).ob.length === 1);
  assert.equal(L.cleanEvent({ k: 'work', i: 99, n: 5 }), null); assert.equal(L.cleanEvent({ k: 'work', i: 0, n: 1e9 }), null); assert.ok(L.cleanEvent({ k: 'work', i: 0, n: 50 })); assert.equal(L.cleanEvent({ k: 'ping', x: 'a', y: 0, z: 0 }), null);
});
test('Umlackieren behält die Karosserie, und alle Mitspieler sehen dasselbe Auto', () => {
  const neu = respray(0xff5c7d, 0x37c8ff); assert.equal(neu & 7, 0xff5c7d & 7); assert.ok(sameColor(neu, 0x37c8ff));
  const s = { x: 1, y: 0, z: 2, h: 0, v: 'city', vc: neu, c: 0xff5c7a, k: 'none', g: 'bat', w: 0, e: 0, hp: 100 }, back = decode(encode(1, [[1, s]]));
  assert.equal(back.list[0][1].vc, neu);
});
test('Welt ist auf Handy und PC gleich zerlegbar', () => {
  Geo.lod = .65; const klein = new World(new THREE.Scene()); Geo.lod = 1; const gross = new World(new THREE.Scene());
  assert.equal(klein.things.size, gross.things.size);
  for (const [id, S] of gross.things) { const T = klein.things.get(id); assert.equal(T.kind, S.kind); assert.equal(T.parts.length, S.parts.length, `${S.kind} ${S.x},${S.z}`); }
});
