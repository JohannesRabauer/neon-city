import test from 'node:test'; import assert from 'node:assert/strict'; import { Pace, STEPS } from '../src/pace.js';
import { cleanEvent } from '../src/logic.js';
const run = (p, secs, ms, gap, busy) => { for (let t = 0; t < secs * 1000; t += gap) p.tick(ms, gap, busy); return p.level; };
test('Physik bleibt an, solange sie ins Budget passt', () => { assert.equal(run(new Pace(true), 30, 2, 17, true), 0); });
test('Zu teure Physik schaltet stufenweise herunter, ein einzelner Ausreißer nicht', () => { const p = new Pace(true); run(p, 3, 1, 17, true); p.tick(40, 50, true); assert.equal(p.level, 0); run(p, .8, 25, 40, true); assert.equal(p.level, 1); run(p, 6, 25, 40, true); assert.equal(p.level, 3); });
test('Ein ohnehin langsames Gerät gibt der Physik nicht die Schuld', () => { const p = new Pace(true); run(p, 5, 0, 45, false); assert.equal(run(p, 10, 1, 46, true), 0); });
test('Nach ruhiger Zeit geht es wieder hoch, der Hintergrund zählt nicht', () => { const p = new Pace(true); run(p, 6, 25, 40, true); assert.equal(p.tick(1, 5000, false), false); assert.equal(p.level, 3); assert.equal(run(p, 45, 0, 17, false), 2); });
test('Jede Stufe ist sparsamer als die vorige', () => { for (let i = 1; i < STEPS.length; i++) for (const k of ['max', 'life', 'fire']) assert.ok(STEPS[i][k] < STEPS[i - 1][k]); });
test('Brand-Kennzeichen übersteht die Prüfung der Netzwerkdaten, Unsinn nicht', () => { const e = { k: 'smash', s: 65, c: [0, 3] }; assert.equal(cleanEvent({ ...e, f: 1 }).f, 1); assert.equal('f' in cleanEvent(e), false); assert.equal('f' in cleanEvent({ ...e, f: 'x' }), false); });
