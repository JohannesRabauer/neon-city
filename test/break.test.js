import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import * as L from '../src/logic.js';
import * as D from '../src/data.js';
import { World } from '../src/world.js';
import { open, kill, support, redraw, mend, rest } from '../src/break.js';

const w = new World(new THREE.Scene()), all = [...w.things.values()], first = k => all.find(s => s.kind === k);
const solids = () => { const s = new Set(); for (const a of w.col.cells.values()) for (const c of a) s.add(c); return s; };

test('alle Dinge haben Werte, Kollision und eindeutige Kennungen', () => {
  assert.ok(all.length > 500); for (const k in D.MATTER) if (k !== 'piece' && !['tree', 'play'].includes(k)) assert.ok(first(k), k);
  for (const S of all) { assert.ok(S.v > 0 && S.k.str > 0, S.kind); assert.ok(S.solids.length, `${S.kind} ohne Kollision`); assert.ok(S.parts.length, `${S.kind} ohne Modell`); }
});
test('Aufbrechen erhält Kollision, Wiederaufbau stellt alles her', () => {
  const before = solids(), ray = S => w.col.ray(S.x + .37, 1.2, S.z + S.d / 2 + 5, S.x + .37, 1.2, S.z - S.d / 2 - 5);
  for (const k of ['house', 'villa', 'shop', 'tower', 'deco', 'lab', 'light', 'synd', 'crate', 'fountain']) {
    const S = first(k), a = ray(S); open(S, w.col); assert.ok(Math.abs(ray(S) - a) < 1e-6, k); redraw(S); assert.ok(S.over.size, k);
    const c = S.bits[0].cell; assert.deepEqual(kill(S, [c, c, 99999], w.col), [c]); assert.ok(!S.bits.some(b => b.cell === c)); redraw(S); mend(S, w.col); assert.equal(ray(S), a, k); assert.equal(S.lost, 0);
  }
  const after = solids(); assert.equal(after.size, before.size); for (const c of before) assert.ok(after.has(c)); assert.ok(!all.some(s => s.parts.some(p => p.save)));
});
test('unbeschädigte Bauwerke stehen, ohne Erdgeschoss stürzen sie ein', () => {
  for (const S of all) if (S.grid && S.grid.ny > 1) {
    open(S, w.col); const r = support(S); assert.equal(r.crash, null, `${S.kind} ${S.id}`); assert.equal(r.fall.length, 0, `${S.kind} ${S.id}`);
    const A = S.grid.nx * S.grid.nz; kill(S, [...S.cells].filter(c => c < A), w.col); const q = support(S); assert.ok(q.crash || q.fall.length, S.kind); kill(S, rest(S), w.col); assert.ok(S.razed); mend(S, w.col); assert.ok(!S.razed);
  }
});
test('Viertel-Ausbau behält Schäden', () => {
  const b = w.buildings.find(q => q.kind === 'house'), S = b.S; open(S, w.col); const c = [...S.cells][0]; kill(S, [c], w.col); w.setLevel(b.block, 2); assert.equal(S.dead[c], 1); mend(S, w.col); w.setLevel(b.block, 0); assert.equal(S.lost, 0);
});
test('Schadensmeldungen aus dem Netz werden geprüft', () => {
  assert.deepEqual(L.cleanEvent({ k: 'smash', s: 5, c: [1, -1, 'x', 2] }), { k: 'smash', s: 5, c: [1, 2] }); assert.equal(L.cleanEvent({ k: 'smash', s: 5, c: [] }), null); assert.equal(L.cleanEvent({ k: 'smash', s: '__proto__', c: [1] }), null);
  assert.equal(L.cleanEvent({ k: 'mend', s: 'pabc' }).s, 'pabc'); assert.equal(L.cleanEvent({ k: 'mend', s: {} }), null); assert.deepEqual(L.cleanBroken({ 3: [4, 2], x: [1, 1], 4: 'a', 9: [-1] }), { 3: [4, 5], 9: 'all' });
  const p = L.cleanPlayer({ scrap: 12.7, ins: 9, cars: [{ type: 'dozer', color: 1, ram: 7 }] }); assert.equal(p.scrap, 12); assert.equal(p.ins, 0); assert.equal(p.cars[0].ram, 0);
});
