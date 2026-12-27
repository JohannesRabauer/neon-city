import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cleanPlayer } from '../src/logic.js';
// Nur die reine Rechnung prüfen, ohne Grafik
const src = fs.readFileSync(new URL('../src/quality.js', import.meta.url), 'utf8'), body = src.slice(src.indexOf('export function tune'), src.indexOf('const N = 72')).replace('export ', '');
const tune = new Function(`${body}; return tune;`)(), run = (s, f, n) => { for (let i = 0; i < n; i++) tune(s, typeof f === 'function' ? f(s.i) : f); return s.i; };

test('langsames Gerät: Automatik geht Schritt für Schritt herunter, bis es flüssig läuft', () => { const s = { i: 3, max: 4 }; assert.equal(run(s, i => [60, 58, 46, 38, 25][i], 20), 1); });
test('sehr langsam: zwei Schritte auf einmal, nie unter null', () => { const s = { i: 3, max: 4 }; tune(s, 12); assert.equal(s.i, 1); assert.equal(run(s, 10, 9), 0); });
test('schnelles Gerät: steigt langsam und höchstens bis zur Grenze', () => { const s = { i: 3, max: 4 }; assert.equal(run(s, 60, 7), 3); assert.equal(run(s, 60, 40), 4); });
test('pendelt nicht: eine zu schwere Stufe wird nicht noch einmal versucht', () => { const s = { i: 3, max: 4 }, seen = []; for (let k = 0; k < 200; k++) { tune(s, s.i > 3 ? 40 : 60); seen.push(s.i); } assert.equal(s.i, 3); assert.equal(seen.filter((v, k) => v !== seen[k - 1]).length, 3); });
test('Stromsparmodus mit festen 30 Bildern: Grafik bleibt schön', () => { const s = { i: 3, max: 4 }; assert.equal(run(s, 30, 30), 3); assert.ok(s.stop); });
test('ein einzelner Aussetzer ändert nichts', () => { const s = { i: 3, max: 4 }; tune(s, 40); tune(s, 60); tune(s, 40); assert.equal(s.i, 3); });
test('neue Einstellungen werden gespeichert und geprüft', () => { const p = cleanPlayer({ perf: 2, res: 1, auto: 4, full: 1 }); assert.deepEqual([p.perf, p.res, p.auto, p.full], [2, 1, 4, 1]); const q = cleanPlayer({ perf: 9, res: -1, auto: 'x', full: 5 }); assert.deepEqual([q.perf, q.res, q.auto, q.full], [0, 0, null, 0]); });
