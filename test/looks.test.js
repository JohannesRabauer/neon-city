import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../src/looks.js';
import * as L from '../src/logic.js';
import { HATS } from '../src/data.js';
import { encode, decode } from '../src/wire.js';
import { makePlayer } from '../src/models.js';

test('Aussehen: ungültige Werte werden ersetzt, Kurzform und Langform passen zusammen', () => {
  assert.equal(K.cleanLook(null), null); assert.equal(K.cleanLook('x'), null); assert.deepEqual(K.cleanLook({ sk: 99, hs: -1, hc: 'x', be: 1.5, ou: null }), K.START_LOOK);
  const l = { ...K.START_LOOK, sk: 7, hs: 9, ou: 9, ba: 5, ki: 4 }; assert.deepEqual(K.cleanLook(K.packLook(l)), l); assert.deepEqual(K.cleanLook([1e9, {}, [], NaN]), K.START_LOOK);
  for (let i = 0; i < 200; i++) { const r = K.randomLook(l); assert.deepEqual(K.cleanLook(r), r); assert.equal(r.ou, 9); }
});
test('Spielstand: Besonderes trägt nur, wer es gekauft hat', () => {
  assert.equal(L.cleanPlayer({}).look, null); const look = { ...K.START_LOOK, hs: 3, ou: 2, ba: 5, ki: 1 }, p = L.cleanPlayer({ look, wear: ['ou2', 'ou2', 'ki1', 'ba9', 'ou0', 'x', 5], hat: 'tophat', hats: ['cap'] });
  assert.deepEqual(p.wear, ['ou2', 'ki1']); assert.deepEqual(p.look, { ...look, ba: 0 }); assert.equal(p.hat, 'none'); assert.equal(L.cleanPlayer({ hat: 'cap', hats: ['cap'] }).hat, 'cap'); assert.deepEqual(L.cleanPlayer(JSON.parse(JSON.stringify(p))), p);
});
test('Aussehen kommt geprüft bei Mitspielern an, alle Hüte passen ins Netzpaket', () => {
  assert.deepEqual(L.cleanEvent({ k: 'look', l: [3, 4] }).l, K.packLook({ ...K.START_LOOK, sk: 3, hs: 4 })); assert.equal(L.cleanEvent({ k: 'look', l: 7 }), null); assert.ok(Object.keys(HATS).length <= 16);
  for (const k of Object.keys(HATS)) assert.equal(decode(encode(1, [[0, { x: 0, y: 0, z: 0, h: 0, k, g: 'bat' }]])).list[0][1].k, k);
});
test('Jede Frisur, jedes Kleidungsstück und jeder Hut ergibt eine heile Figur', () => {
  const check = (l, hat) => { const f = makePlayer(0x00b8d9, l, hat); let n = 0; f.userData.pose(1, 1); f.userData.air(); f.userData.sit(); f.traverse(m => { if (!m.isMesh) return; const a = m.geometry.attributes, c = a.position.count; n += c; assert.ok(a.position.array.every(Number.isFinite) && a.normal.array.every(Number.isFinite)); }); assert.ok(n > 500 && n < 12000, `${n} Ecken`); };
  for (const [k, list] of Object.entries({ hs: K.HAIRS, be: K.BEARDS, gl: K.GLASSES, tp: K.TOPS, sl: K.SLEEVES, ...K.WEAR })) list.forEach((_, i) => check({ ...K.START_LOOK, [k]: i }, 'none'));
  for (const h of Object.keys(HATS)) for (const hs of [1, 2, 7]) check({ ...K.START_LOOK, hs }, h);
});
