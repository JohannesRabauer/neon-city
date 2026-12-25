import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import * as L from '../src/logic.js';
import { Colliders } from '../src/physics.js';
import { World, canBuildAt } from '../src/world.js';

const world = new World(new THREE.Scene());
const free = (p, r = .4) => { const q = { x: p.x, z: p.z }; return !world.col.push(q, r, .5, 1.8); };

test('Stadt enthält alle Viertel und Geschäfte', () => {
  const n = k => world.buildings.filter(b => b.kind === k).length;
  assert.equal(n('house'), 56); assert.equal(n('villa'), 14); assert.equal(n('shop'), 8);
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
  assert.ok(free({ x: 0, z: 14 })); assert.ok(free(world.shops.police.door));
  for (const v of world.parked) assert.ok(free(v, L.VEHICLES[v.type].r), `${v.type} ${v.x},${v.z}`);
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
  assert.equal(L.cleanEvent({ k: 'give', to: 'abc', amt: -5 }), null); assert.equal(L.cleanEvent({ k: 'level', b: '0,0', l: 2 })?.l, 2);
  assert.equal(L.cleanState({ x: NaN, y: 0, z: 0, h: 0 }), null); assert.equal(L.cleanName('<b>Max</b>'), 'bMax/b');
  assert.deepEqual(L.cleanPlayer(L.cleanPlayer({ money: -5, bag: [9, 1] })).bag, [1]);
});
test('Weg über das Straßenraster erreicht das Ziel', () => {
  let a = { i: 0, j: 0 }; const b = { i: 9, j: 5 }; let n = 0; while ((a.i !== b.i || a.j !== b.j) && n++ < 50) a = L.nextNode(a, b); assert.equal(n, 14);
});
