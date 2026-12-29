import test from 'node:test'; import assert from 'node:assert/strict';
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { wear, zones, level, sideOf, oldWear, packZones, openZones, wreckParts, dress } = await import('../src/cars.js'), { makeVehicle, carParts } = await import('../src/models.js'), { cleanPlayer, VEHICLES, roadX, roadZ, LAND } = await import('../src/logic.js'), D = await import('../src/data.js'), { network, course, prop, stake, prize } = await import('../src/under.js');
test('Schaden wächst mit jedem Treffer, dort wo es kracht, und verschwindet bei der Reparatur', () => {
  let s = [0, 0, 0, 0], hp = 100, sum = 0; for (let i = 0; i < 9; i++) { s = wear(s, hp, hp - 10, 0); hp -= 10; const z = zones(s, hp), n = level(hp) * 4 + z.reduce((a, b) => a + b, 0); assert.ok(n >= sum); sum = n; assert.ok(z[0] >= z[1]); } assert.equal(level(hp), 4);
  assert.deepEqual(zones(wear(s, hp, 100, 0), 100), [0, 0, 0, 0]); assert.equal(Math.round(oldWear(0xff5c7a, 40).reduce((a, b) => a + b, 0)), 60);
  assert.equal(sideOf(0, 1, 0), 0); assert.equal(sideOf(0, -1, 0), 1); assert.equal(sideOf(1, 0, 0), 3); assert.equal(sideOf(-1, 0, 0), 2); for (let b = 0; b < 256; b++) assert.equal(packZones(openZones(b)), b);
});
test('Jedes Fahrzeug hat in jeder Stufe eine gültige, sichtbar andere Karosserie', () => {
  for (const k of Object.keys(VEHICLES)) { const base = carParts(k, 0xff5c78)[0]; for (const [lv, z] of [[1, [1, 0, 0, 0]], [4, [3, 3, 3, 3]]]) { const [a, b] = wreckParts(k, 0xff5c78, lv, z); for (const g of [a, b]) for (const v of g.attributes.position.array) assert.ok(Number.isFinite(v) && Math.abs(v) < 8, k); assert.equal(a.attributes.kind.count, a.attributes.position.count); assert.ok(a.attributes.position.count / 3 < 16000, `${k} ${a.attributes.position.count / 3}`); } const m = makeVehicle(k, 0xff5c78); assert.ok(dress(m, 3, [2, 1, 0, 0])); assert.ok(!dress(m, 3, [2, 1, 0, 0])); assert.ok(dress(m, 0, [0, 0, 0, 0])); assert.equal(m.children[0].geometry, base); }
});
test('Räder: Autos haben vier, das Hoverbike keine', () => { for (const k of ['city', 'van', 'limo', 'sport', 'truck', 'hyper', 'buggy', 'police', 'phantom']) assert.equal(carParts(k, 0xffffff)[3].length, 4, k); for (const k of ['bike', 'jet', 'boat', 'flyer']) assert.equal(carParts(k, 0xffffff)[3].length, 0, k); });
test('Tunnel: jede Strecke ist eine Runde auf dem Raster unter der Stadt', () => {
  const { edges, nodes } = network(); assert.ok(edges.length > 20 && nodes.length > 15); for (const [i, j] of nodes) assert.ok(roadX(i) >= LAND[0][0] && roadX(i) <= LAND[0][1] && roadZ(j) >= LAND[0][2] && roadZ(j) <= LAND[0][3]);
  for (const t of D.TUNNELS) { assert.deepEqual(t.pts[0], t.pts.at(-1)); for (let k = 1; k < t.pts.length; k++) assert.ok((t.pts[k][0] === t.pts[k - 1][0]) !== (t.pts[k][1] === t.pts[k - 1][1])); }
  assert.equal(new Set(edges.map(String)).size, edges.length); assert.ok(['hump', 'boost', 'pillar'].every(k => edges.some(e => prop(e) === k)));
  for (let n = 0; n < D.DUELS.length; n++) { const c = course(n); assert.deepEqual(c.pts[0], c.pts.at(-1)); assert.ok(VEHICLES[c.car]); if (n) { assert.ok(c.v > course(n - 1).v); assert.ok(prize(n) > prize(n - 1) && stake(n) < prize(n)); } }
});
test('Unterwelt im Spielstand: Gültiges bleibt, Unsinn fliegt raus', () => {
  const ug = { f: 1, s: 1, r: 4, p: 12, h: 0, t: [2, 0, 5], b: { 0: 41.3, 3: 60 } }; assert.deepEqual(cleanPlayer({ ug }).ug, ug); assert.deepEqual(cleanPlayer({}).ug, { f: 0, s: 0, r: 0, p: 0, h: 0, t: [0, 0, 0], b: {} });
  assert.deepEqual(cleanPlayer({ ug: { f: 7, r: 99, p: -1, h: 5, t: [9, 'x', 1], b: { 44: 3, 1: 'a' } } }).ug, { f: 0, s: 0, r: 0, p: 0, h: 0, t: [0, 0, 1], b: {} });
});
