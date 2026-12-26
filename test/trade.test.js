import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/logic.js';
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { Trade, NOTHING, empty } = await import('../src/trade.js');

// Zwei Spieler mit einer Leitung, die man anhalten oder kappen kann. Alles läuft durch dieselbe Prüfung wie im Spiel.
function pair() {
  const wire = [], mk = (pid, other) => {
    const me = { ...L.newPlayer(), pid, name: pid, money: 1000 }, g = { me, pid, playing: true, car: null, q: {}, log: [], saves: 0, show: { moment: o => g.log.push(o.title) }, actors: { cars: [], drop(v) { this.cars.splice(this.cars.indexOf(v), 1); } }, leave() { g.car = null; }, save() { g.saves++; },
      net: { players: new Map([[other, { pid: other, name: other }]]), event: e => wire.push([e.to, pid, structuredClone(e)]) }, ui: { open: null, toast: t => g.log.push(t), close() { this.open = null; }, trade() { this.open = { deal: g.trade.cur.id }; }, fresh() {} } };
    g.trade = new Trade(g); return g;
  };
  const a = mk('anna', 'ben'), b = mk('ben', 'anna'), flow = (n = 99) => { while (wire.length && n--) { const [to, from, e] = wire.shift(), c = L.cleanEvent(e); assert.ok(c, JSON.stringify(e)); (to === 'anna' ? a : b).trade.on(c, from); } };
  const open = () => { a.trade.ask('ben'); flow(); b.trade.accept('anna'); flow(); assert.ok(a.trade.cur && b.trade.cur); };
  return { a, b, wire, flow, open, sum: () => a.me.money + b.me.money };
}
const car = (type = 'city', o) => ({ type, color: 0xff3da5, turbo: false, ram: 0, hp: 100, ...o }), now = () => Date.now();

test('Geld und Autos verschenken kommt genau einmal an', () => {
  const { a, b, wire, flow } = pair(), c = car('sport', { turbo: true, ram: 2, hp: 70 }), v = { own: c }; a.me.cars.push(c); a.actors.cars.push(v); a.car = v;
  assert.ok(a.trade.gift('ben', { ...NOTHING(), m: 300, c: [c] })); assert.equal(a.me.money, 700); assert.equal(a.me.cars.length, 0); assert.equal(a.actors.cars.length, 0); assert.equal(a.car, null);
  wire.push(structuredClone(wire[0])); flow(); assert.equal(b.me.money, 1300); assert.deepEqual(b.me.cars, [c]); assert.equal(a.me.esc.length, 0);
});
test('Geschenk ohne Platz oder ohne Verbindung kommt zurück', () => {
  const { a, b, wire, flow } = pair(), c = car(); a.me.cars.push(c); b.me.cars = Array.from({ length: L.MAX_CARS }, () => car());
  a.trade.gift('ben', { ...NOTHING(), c: [c] }); flow(); assert.equal(a.me.cars.length, 1); assert.equal(b.me.cars.length, L.MAX_CARS);
  a.trade.gift('ben', { ...NOTHING(), m: 400 }); wire.length = 0; a.net.players.clear(); const t = now(); a.trade.tick(t + 1000); assert.equal(a.me.money, 600); a.trade.tick(t + 27000); assert.equal(a.me.money, 1000); assert.equal(a.me.esc.length, 0);
});
test('Verlorene Bestätigung: erneut senden verdoppelt nichts', () => {
  const { a, b, wire, flow } = pair(); a.trade.gift('ben', { ...NOTHING(), m: 100 }); flow(1); wire.length = 0; assert.equal(b.me.money, 1100); a.trade.tick(now() + 5000); assert.equal(wire.length, 1); flow(); assert.equal(b.me.money, 1100); assert.equal(a.me.money, 900); assert.equal(a.me.esc.length, 0);
});
test('Neu laden mitten in der Übergabe gibt alles zurück', () => {
  const { a } = pair(); a.me.cars.push(car('hyper')); a.trade.gift('ben', { ...NOTHING(), m: 250, c: [a.me.cars[0]] }); const me = L.cleanPlayer(JSON.parse(JSON.stringify(a.me))); assert.equal(me.money, 750); new Trade({ me }); assert.equal(me.money, 1000); assert.equal(me.cars[0].type, 'hyper'); assert.equal(me.esc.length, 0);
});
test('Tausch: Auto gegen Geld und Beute', () => {
  const { a, b, flow, open } = pair(); a.me.cars.push(car('bike')); b.me.bag = [1, 1, 3]; open(); a.trade.change(s => { s.c = [a.me.cars[0]]; }); b.trade.change(s => { s.m = 600; s.b = [1, 1]; }); flow(); a.trade.cur.hot = b.trade.cur.hot = 0;
  b.trade.agree(true); flow(); assert.equal(b.me.money, 1000); a.trade.agree(true); flow(); assert.equal(a.me.money, 1600); assert.deepEqual(a.me.bag, [1, 1]); assert.deepEqual(b.me.bag, [3]); assert.equal(b.me.cars[0].type, 'bike'); assert.equal(a.me.cars.length, 0); assert.equal(a.trade.cur, null); assert.equal(b.trade.cur, null); assert.equal(a.me.esc.length, 0);
});
test('Wer sein Angebot ändert, hebt beide Zusagen auf', () => {
  const { a, b, flow, open } = pair(); open(); a.trade.change(s => { s.m = 500; }); flow(); b.trade.agree(true); flow(); assert.ok(a.trade.cur.tok);
  a.trade.change(s => { s.m = 1; }); flow(); assert.equal(b.trade.cur.ok, false); assert.equal(a.trade.cur.tok, false); assert.ok(b.trade.cur.hot > now()); b.trade.agree(true); assert.equal(b.trade.cur.ok, false); a.trade.agree(true); flow(); assert.equal(a.me.money, 1000);
});
test('Änderung in letzter Sekunde kreuzt die Übergabe: niemand verliert etwas', () => {
  const { a, b, flow, open, sum } = pair(); open(); a.trade.change(s => { s.m = 500; }); b.trade.change(s => { s.m = 200; }); flow(); a.trade.cur.hot = b.trade.cur.hot = 0; b.trade.agree(true); flow();
  a.trade.agree(true); assert.ok(a.trade.cur.lock); assert.equal(a.me.money, 500); b.trade.change(s => { s.m = 10; }); flow(); assert.equal(sum(), 2000); assert.equal(a.me.money, 1000); assert.equal(a.trade.cur.lock, false); assert.equal(a.trade.cur.ok, false); assert.equal(a.trade.cur.theirs.m, 10);
  a.trade.cur.hot = b.trade.cur.hot = 0; a.trade.agree(true); b.trade.agree(true); flow(); assert.equal(a.me.money, 510); assert.equal(b.me.money, 1490);
});
test('Abbrechen und Verschwinden im Tausch', () => {
  const { a, b, wire, flow, open, sum } = pair(); open(); a.trade.change(s => { s.m = 500; }); flow(); b.trade.agree(true); flow(); a.trade.agree(true); b.trade.cancel(); flow(); assert.equal(sum(), 2000); assert.equal(a.trade.cur, null); assert.equal(a.me.esc.length, 0);
  open(); a.trade.change(s => { s.m = 500; }); flow(); b.trade.cur.hot = 0; b.trade.agree(true); flow(); a.trade.agree(true); wire.length = 0; a.trade.leave(); assert.equal(a.me.money, 1000); assert.equal(a.trade.cur, null);
});
test('Geld inzwischen ausgegeben: Angebot schrumpft, Zusagen fallen', () => {
  const { a, b, flow, open } = pair(); open(); a.trade.change(s => { s.m = 900; }); flow(); b.trade.agree(true); flow(); a.me.money = 100; a.trade.agree(true); flow(); assert.equal(a.me.money, 100); assert.equal(b.me.money, 1000); assert.equal(b.trade.cur.theirs.m, 100);
});
test('Beide fragen gleichzeitig: es entsteht genau ein Handel', () => { const { a, b, flow } = pair(); a.trade.ask('ben'); b.trade.ask('anna'); flow(); assert.equal(a.trade.cur.id, b.trade.cur.id); assert.notEqual(a.trade.cur.lead, b.trade.cur.lead); });
test('Manipulierte Ware wird verworfen, Fremde können nichts auslösen', () => {
  const ev = g => L.cleanEvent({ k: 'deal', to: 'b', id: 'x', a: 'gift', g }), ok = NOTHING(); assert.ok(ev(ok)); assert.ok(empty(ok));
  for (const bad of [{ m: -1 }, { m: 1.5 }, { m: Infinity }, { s: -9 }, { e: 1e3 }, { b: [9] }, { b: ['1'] }, { c: [{ type: 'police', color: 1 }] }, { c: [{ type: '__proto__', color: 1 }] }, { c: null }]) assert.equal(ev({ ...ok, ...bad }), null, JSON.stringify(bad));
  const { a, b, flow, open } = pair(); open(); a.trade.change(s => { s.m = 5; }); flow(); b.trade.on({ k: 'deal', to: 'ben', id: b.trade.cur.id, a: 'go', n: 0, m: 1 }, 'eve'); b.trade.on({ k: 'deal', to: 'ben', id: b.trade.cur.id, a: 'done' }, 'anna'); assert.equal(b.me.money, 1000);
});
