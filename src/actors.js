// Verkehr, Passanten, Tiere und Polizei. Läuft bei jedem Spieler lokal.
import { tr } from './i18n.js';
import { VEHICLES, WORLD, COLS, ROWS, blockX, blockZ, roadX, roadZ, clamp, dist, wrapAngle, nearestNode, nextNode, isLand, onIce, terrain, SEA } from './logic.js';
import { makeFigure, makeVehicle, makeAnimal, makeRam, addRider, respray } from './models.js';
import { pose, dress, zones, wear, oldWear, level, sideOf, scrapPart } from './cars.js';

const pick = a => a[Math.floor(Math.random() * a.length)], rand = (a, b) => a + Math.random() * (b - a);
const CARC = [0xff5c7a, 0x37c8ff, 0xffd84d, 0x9b5cff, 0xffffff, 0x37e09a, 0xff8a1f];
const LACK = [...CARC, 0x2f6b58, 0x27407a, 0xf6e7c8, 0x9aa3b5, 0x7a2f3c, 0x3a3f52, 0xb8d8c0, 0xd98a6a], anyLook = c => (c & ~7) | Math.floor(Math.random() * 8);
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export class Vehicle {
  constructor(g, type, color, x, z, h, o = {}) {
    Object.assign(this, { type, color, x, y: 0, z, h, v: 0, vy: 0, hp: 100, turbo: false, own: null, ai: null, stun: 0, crash: 0, mh: h, slip: 0, air: 0, up: 0, tilt: 0 }, o);
    this.g = g; this.spec = VEHICLES[type]; this.mesh = makeVehicle(type, color); this.bumper(); g.scene.add(this.mesh); this.seen = this.hp; this.dents = oldWear(color, this.hp); this.side = 0; if (this.spec.boat) this.y = -.95; this.place(0);
  }
  paint(g, color) { this.color = color = respray(this.color, color); this.mesh.removeFromParent(); this.mesh = makeVehicle(this.type, color); this.bumper(); g.scene.add(this.mesh); this.place(0); }
  bumper() { if (this.ram) this.mesh.add(makeRam(this.spec.r, this.spec.len, this.ram)); }
  place(t, dt) {
    pose(this.mesh, this.type, this.x, this.y, this.z, this.h, t, { tilt: this.tilt, lean: clamp(wrapAngle(this.h - this.mh) * .25, -.2, .2), dt }); const hp = this.maxLife ? this.life / this.maxLife * 100 : this.hp;
    if (hp !== this.seen) { this.dents = wear(this.dents, this.seen, hp, this.side); this.seen = hp; } if ((this.mesh.userData.hp ?? 100) !== hp) this.scar(hp);
  }
  // Aussehen an den Zustand anpassen. Bei jeder neuen Stufe fliegen Teile weg.
  scar(hp) {
    const m = this.mesh, u = m.userData, was = u.lv, first = u.hp === undefined; if (!m.visible && !first) return; u.hp = hp; if (!dress(m, level(hp), zones(this.dents, hp)) || first) return;
    const f = this.g.wreck; if (!f?.burst || u.lv < was || dist(this.x, this.z, this.g.pl.x, this.g.pl.z) > 90) return; const s = this.side, a = this.h + [0, Math.PI, -Math.PI / 2, Math.PI / 2][s], r = s < 2 ? this.spec.len + .6 : this.spec.r, x = this.x + Math.sin(a) * r, z = this.z + Math.cos(a) * r;
    f.burst(x, this.y + .8, z, 3 + u.lv * 2, [this.color, 0x222a44, 0x9be8ff, 0xc9d2ea], 5, Math.sin(this.mh) * this.v * .3, Math.cos(this.mh) * this.v * .3, .16); if (u.lv > was && u.lv > 1) f.fly(scrapPart(s, this.color), x, this.y + 1, z, Math.sin(a) * 4 + rand(-2, 2), rand(4, 7), Math.cos(a) * 4 + rand(-2, 2), .3, 8);
  }
  // Von welcher Seite kommt der nächste Schaden? (dx, dz) zeigt vom Wagen zum Hindernis
  from(dx, dz) { this.side = sideOf(dx, dz, this.h); return this; }
  // Arcade-Fahrphysik. Rückgabe: Stärke eines Aufpralls.
  drive(col, gas, steer, dt, lift = 0, hand = false, nitro = false) {
    const s = this.spec, U = this.ug, max = s.max * (U ? 1 + U[0] * .03 : 1) * (this.turbo ? 1.2 : 1) * (this.hp <= 0 ? .35 : 1) * (nitro ? 1.35 : 1), px = this.x, pz = this.z; if (nitro && gas >= 0) gas = 1;
    // Gas wirkt nur bis zur Höchstgeschwindigkeit. Früher kam es auch darüber noch dazu, dadurch wurden Jetskis endlos schneller.
    if (gas) { const w = gas * s.acc * (U ? 1 + U[0] * .06 : 1) * (nitro ? 2 : 1) * (gas * this.v < 0 ? 2.4 : 1) * dt; this.v = w > 0 ? Math.max(this.v, Math.min(max, this.v + w)) : this.v + w; } else this.v -= this.v * Math.min(1, 1.1 * dt);
    if (this.v > max) this.v = Math.max(max, this.v - 14 * dt); this.v = Math.max(this.v, -max * .4); if (hand) this.v -= this.v * .55 * dt; if (!gas && Math.abs(this.v) < .3) this.v = 0;
    this.h = wrapAngle(this.h - steer * s.turn * (U ? 1 + U[2] * .04 : 1) * (hand ? 1.45 : 1) * dt * clamp(Math.abs(this.v) / 7, 0, 1) * (this.v < 0 ? -1 : 1));
    const miss = wrapAngle(this.h - this.mh); this.mh = Math.abs(this.v) < 4 ? this.h : wrapAngle(this.mh + miss * Math.min(1, (hand ? 1.5 : s.boat ? 3 : onIce(this.x, this.z, this.y) ? 1.1 : this.slip > .3 ? 3.2 : 9) * (U ? 1 + U[2] * .12 : 1) * dt)); this.slip = Math.abs(wrapAngle(this.h - this.mh)); if (this.slip > 1.2) this.v -= this.v * .8 * dt;
    const low = .6 + (this.slope ? (s.len + s.r) * .36 : 0); // auf Rampen ragt die Nase schon über die obere Kante
    const mx = Math.sin(this.mh), mz = Math.cos(this.mh); let impact = 0; const n = Math.max(1, Math.ceil(Math.abs(this.v) * dt / .6)), sx = Math.sin(this.h), cz = Math.cos(this.h);
    for (let i = 0; i < n; i++) {
      this.x += mx * this.v * dt / n; this.z += mz * this.v * dt / n;
      for (const e of [1, -1]) {
        const ox = sx * s.len * e, oz = cz * s.len * e, p = { x: this.x + ox, z: this.z + oz }, ax = p.x, az = p.z;
        this.v = this.g.wreck.ram(this, p, s.r); if (!col.push(p, s.r, this.y + low, this.y + low + .9)) continue;
        const dx = p.x - ax, dz = p.z - az, along = Math.abs(dx * mx + dz * mz) / (Math.hypot(dx, dz) || 1); this.x += dx; this.z += dz;
        if (along > .35 && Math.sign(dx * mx + dz * mz) === -Math.sign(this.v)) { this.from(-dx, -dz); impact = Math.max(impact, Math.abs(this.v) * along); this.v *= along > .7 ? -.25 : .7; } else this.v *= .985;
      }
    }
    this.x = clamp(this.x, WORLD.x0, WORLD.x1); this.z = clamp(this.z, WORLD.z0, WORLD.z1);
    if (s.boat ? isLand(this.x, this.z) : this.ai && !isLand(this.x, this.z)) { this.x = px; this.z = pz; if (Math.abs(this.v) > 9) { impact = Math.max(impact, Math.abs(this.v) * .7); this.side = this.v > 0 ? 0 : 1; } this.v *= -.35; this.mh = this.h; }
    this.settle(col, dt, lift); return impact;
  }
  settle(col, dt, lift = 0) {
    if (this.spec.boat) { this.y = -.95; this.tilt = -this.v * .004; return; }
    let gr = col.ground(this.x, this.z, .5, this.y + .75); const slope = this.slope = col.slope; if (this.spec.fly) gr = Math.max(gr, -.5);
    if (this.spec.hover && gr < 0 && gr > -9) gr = SEA; if (this.spec.hover && gr <= 0 && this.y < gr && this.y > -9) { this.y += (gr - this.y) * Math.min(1, 14 * dt); if (gr - this.y < .02) this.y = gr; this.vy = 0; this.air = 0; this.tilt -= this.tilt * Math.min(1, 8 * dt); return; } // schwebt auch übers Wasser
    if (this.spec.fly && lift !== null) { this.vy += (lift * 13 - this.vy) * Math.min(1, 5 * dt); const c = col.ceiling(this.x, this.z, 1, this.y + 1.5); if (this.vy > 0 && this.y + 2 > c) this.vy = 0; } else {
      if (this.y <= gr + .03 || (slope && this.vy <= 0 && this.y - gr < .5)) { // am Boden: Schwung der Rampe merken
        this.up = slope && gr > this.y ? Math.min(15, (gr - this.y) / (dt || 1)) : slope ? this.up * .9 : this.up * .5; this.y = Math.max(gr, slope ? gr : this.y); this.vy = 0; this.air = 0; this.tilt += ((slope ? -Math.atan2(this.up, Math.max(4, Math.abs(this.v))) : 0) - this.tilt) * Math.min(1, 10 * dt); return;
      }
      if (this.vy === 0 && this.up > 1) { this.vy = this.up; this.up = 0; } this.air += dt; this.vy = Math.max(this.spec.fly ? -5 : -32, this.vy - 22 * dt); this.tilt = clamp(-this.vy * .025, -.4, .4);
    }
    this.y = clamp(this.y + this.vy * dt, gr, 95); if (this.y === gr && this.vy < 0) this.vy = 0;
  }
  // Fährt auf einen Punkt zu (Polizei).
  seek(col, tx, tz, dt, top) {
    const a = wrapAngle(Math.atan2(tx - this.x, tz - this.z) - this.h), d = dist(this.x, this.z, tx, tz), want = Math.min(top, Math.abs(a) > .5 ? 7 : 7 + d * 1.1);
    if (Math.abs(this.v) < 7) this.h = wrapAngle(this.h + clamp(a, -3 * dt, 3 * dt));
    return this.drive(col, this.v < want ? 1 : this.v > want + 2 ? -1 : 0, clamp(-a * 3, -1, 1), dt);
  }
}

export class Actors {
  constructor(g, mobile) {
    this.g = g; this.sight = 1; this.nearT = new Map(); this.cars = []; this.peds = []; this.animals = []; this.cops = []; this.units = []; this.spawnT = 0; this.stars = 0; this.lost = 0; this.known = null; this.bust = 0; this.seen = false;
    for (const p of g.world.parked) this.park(p);
    for (let i = 0; i < (mobile ? 13 : 20); i++) this.addTraffic(i % 9 === 4 ? 'police' : pick(['city', 'city', 'van', 'sport', 'bike', 'limo']));
    for (let i = 0; i < (mobile ? 24 : 42); i++) this.addPed();
    for (const p of g.world.parks) for (let i = 0; i < 5; i++) this.addAnimal(i % 2 ? 'cat' : 'dog', p.x, p.z, 13);
    for (let i = 0; i < 7; i++) this.addAnimal('bird', 0, 0, 11);
    for (let i = 0; i < 6; i++) this.addAnimal(i % 2 ? 'cat' : 'dog', blockX(i % 3), blockZ(i < 3 ? 1 : 3), 4);
  }
  park(p) { this.cars.push(new Vehicle(this.g, p.type, p.color, p.x, p.z, p.h, { free: p.free, home: p, y: p.y || 0 })); }
  addTraffic(type) {
    const i = Math.floor(rand(0, COLS)), j = Math.floor(rand(0, ROWS + 1)), v = new Vehicle(this.g, type, type === 'police' ? 0xffffff : anyLook(pick(LACK)), 0, 0, Math.PI / 2);
    v.ai = { mode: 'traffic', i: i + 1, j, dx: 1, dz: 0, wait: 0, leg: 1 }; const w = this.lane(v.ai); v.x = w.x - rand(4, 36); v.z = w.z; v.rider = addRider(v.mesh, type, pick(CARC), Math.floor(rand(0, 40))); this.cars.push(v); return v;
  }
  lane(a) { const s = a.leg ? -7 : 7; return { x: roadX(a.i) - a.dz * 3 + a.dx * s, z: roadZ(a.j) + a.dx * 3 + a.dz * s }; }
  addPed() {
    const p = { c: Math.floor(rand(0, COLS)), r: Math.floor(rand(0, ROWS)), side: Math.floor(rand(0, 4)), dir: pick([1, -1]), sp: rand(1.4, 2.4), ph: rand(0, 6), look: Math.floor(rand(0, 210)), down: 0, y: 0, h: 0 };
    p.fig = makeFigure(p.c < 3 ? pick([0xd9a066, 0x8fb58f, 0x7d9cc9]) : p.c < 6 ? pick([...CARC, 0x3a3f52, 0xf6e7c8, 0x7fae8a]) : pick([0xffffff, 0xffd84d, 0xb79bff, 0xf2c9d8, 0x9fc4e8]), pick([0x27304f, 0x5b3fa8, 0x3a6b8c, 0x7a6a55, 0x2f2f38, 0x8a4a4a, 0xc9b48a]), p.look);
    const t = this.corner(p, p.side), u = this.corner(p, p.side + 1), k = Math.random(); p.x = t.x + (u.x - t.x) * k; p.z = t.z + (u.z - t.z) * k; this.g.scene.add(p.fig); this.peds.push(p);
  }
  corner(p, s) { const k = ((s % 4) + 4) % 4; return { x: blockX(p.c) + (k === 0 || k === 3 ? -17.6 : 17.6), z: blockZ(p.r) + (k < 2 ? -17.6 : 17.6) }; }
  addAnimal(kind, x, z, R) {
    const a = { kind, hx: x, hz: z, R, x: x + rand(-R, R), z: z + rand(-R, R), y: 0, h: 0, t: 0, tx: x, tz: z, sp: 0, mesh: makeAnimal(kind, kind === 'bird' ? pick([0xffffff, 0x8fd3ff, 0xff9ad5]) : pick([0xc98d5a, 0xffffff, 0x55506b, 0xf2b35c])) };
    this.g.scene.add(a.mesh); this.animals.push(a); return a;
  }
  update(dt, t) {
    const { pl, car, world } = this.g, px = pl.x, pz = pl.z;
    if (this.g.deep) { for (const v of this.cars) if (v !== car) v.mesh.visible = false; if (car) { car.crash = Math.max(0, car.crash - dt); car.mesh.visible = true; car.place(t, dt); } return; } // unter Tage ruht die Stadt
    for (const v of this.cars) {
      if (v !== car && !v.kx && !v.kz && !v.fuse) { if (v.ai?.mode === 'traffic') this.traffic(v, dt); else if (v.ai?.mode === 'flee') this.flee(v, dt); else if (!v.ai) { v.v ? v.drive(world.col, 0, 0, dt, null) : v.y > 0 && v.settle(world.col, dt, null); } }
      v.crash = Math.max(0, v.crash - dt); v.mesh.visible = v === car || dist(v.x, v.z, px, pz) < 170 * this.sight; v.place(t, dt);
    }
    this.collide(); this.near(); this.people(dt); this.beasts(dt, t); this.police(dt);
  }
  // Knappes Vorbeifahren gibt Punkte
  near() { const { car } = this.g; if (!car || Math.abs(car.v) < 15 || car.y > 1) return; for (const v of this.cars) if (v !== car && v.ai && Math.abs(v.v) > 2) { const d = dist(v.x, v.z, car.x, car.z), t = this.nearT.get(v) || 0; if (d < 4.1 && this.g.time - t > 4) { this.nearT.set(v, this.g.time); if (!car.crash) this.g.nearMiss(); } } }
  // Flüchtendes Fahrzeug: folgt den Straßen, aber schnell
  flee(v, dt) {
    const a = v.ai, w = { x: roadX(a.i), z: roadZ(a.j) }, d = dist(v.x, v.z, w.x, w.z), { pl } = this.g; if (v.stun > 0) { v.stun -= dt; v.v *= .95; }
    if (d < 5) { const o = DIRS.filter(([x, z]) => !(x === -a.dx && z === -a.dz) && a.i + x >= 0 && a.i + x <= COLS && a.j + z >= 0 && a.j + z <= ROWS).sort((p, q) => dist(roadX(a.i + q[0]), roadZ(a.j + q[1]), pl.x, pl.z) - dist(roadX(a.i + p[0]), roadZ(a.j + p[1]), pl.x, pl.z)); [a.dx, a.dz] = Math.random() < .7 ? o[0] : pick(o); a.i += a.dx; a.j += a.dz; return; }
    const ox = v.x, oz = v.z; if (v.stun <= 0) v.seek(this.g.world.col, w.x, w.z, dt, a.top * (dist(v.x, v.z, pl.x, pl.z) > 70 ? .72 : 1)); v.vx = (v.x - ox) / (dt || 1); v.vz = (v.z - oz) / (dt || 1);
  }
  traffic(v, dt) {
    const a = v.ai, w = this.lane(a), d = dist(v.x, v.z, w.x, w.z), { pl, car } = this.g;
    if (v.stun > 0) { v.stun -= dt; v.v = 0; return; }
    if (d < 1.2) {
      if (a.leg) { // an der Kreuzung neue Richtung wählen
        const o = DIRS.filter(([x, z]) => !(x === -a.dx && z === -a.dz) && a.i + x >= 0 && a.i + x <= COLS && a.j + z >= 0 && a.j + z <= ROWS);
        [a.dx, a.dz] = pick(o); a.leg = 0;
      } else { a.i += a.dx; a.j += a.dz; a.leg = 1; }
      return;
    }
    const nx = (w.x - v.x) / d, nz = (w.z - v.z) / d; let top = a.leg ? Math.min(13, 6 + d * .5) : 6;
    if (a.wait < 5) {
      const ahead = (x, z, r) => { const ex = x - v.x, ez = z - v.z, f = ex * nx + ez * nz; return f > 0 && f < r + v.v * .5 && Math.abs(ex * nz - ez * nx) < 1.9; };
      if ((!car && pl.y < 2 && ahead(pl.x, pl.z, 4.5)) || this.peds.some(p => !p.down && ahead(p.x, p.z, 4)) || this.cars.some(c => c !== v && c.y < 2 && ahead(c.x, c.z, 6.5))) top = 0;
    }
    a.wait = top ? Math.max(0, a.wait - dt * (a.wait >= 5 ? 1.7 : 5)) : a.wait + dt; if (a.wait >= 5 && a.wait < 5.1 && top) a.wait = 0;
    if (!top && a.wait >= 5) a.wait = 9;
    v.v += clamp(top - v.v, -26 * dt, 9 * dt); const s = Math.min(d, v.v * dt); v.x += nx * s; v.z += nz * s;
    v.h = wrapAngle(v.h + wrapAngle(Math.atan2(nx, nz) - v.h) * Math.min(1, 7 * dt)); v.y = 0;
  }
  collide() {
    const g = this.g, { car } = g, list = car ? [car, ...this.units] : this.units;
    for (const a of list) for (const b of this.cars) {
      if (a === b || Math.abs(a.y - b.y) > 1.8 || (list.includes(b) && this.units.includes(a) && b === car)) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01, min = 1.5 + (a.spec.len + b.spec.len) * .45; if (d >= min) continue;
      const nx = dx / d, nz = dz / d, o = min - d, ai = !a.ai, hit = (a.v * Math.sin(a.h) - b.v * Math.sin(b.h)) * nx + (a.v * Math.cos(a.h) - b.v * Math.cos(b.h)) * nz;
      b.x += nx * o * (ai ? .6 : 1); b.z += nz * o * (ai ? .6 : 1); if (ai) { a.x -= nx * o * .4; a.z -= nz * o * .4; }
      if (!b.ai) { const p = { x: b.x, z: b.z }; g.world.col.push(p, b.spec.r, b.y + .6, b.y + 1.5); b.x = p.x; b.z = p.z; }
      if (b === g.q.prey && a === car && hit > 3 && !b.crash) { b.crash = .5; g.q.hitPrey(hit * 7); }
      if (hit > 5) { const ma = a.spec.mass || 1, mb = b.spec.mass || 1, me = a === car, P = g.wreck.power(a); if (ai) a.v *= .95 - .5 * mb / (ma + mb); if (b.ai) b.stun = 1.6; if (b !== car && b !== g.q.prey && !(b.bump > g.time)) { b.bump = g.time + .25; b.from(-nx, -nz); g.wreck.hitCar(b, Math.max(0, hit - 5) * 2.4 * P, me, nx * hit * Math.min(2.2, ma), nz * hit * Math.min(2.2, ma), hit > 16 ? hit * .22 : 0); } if (car && (a === car || b === car) && !car.crash) { car.crash = .8; if (a === car) car.from(nx, nz); else car.from(-nx, -nz); g.damage(hit); if (a === car && b.type === 'police') g.crime(1, tr('Polizeiauto gerammt!')); } }
    }
  }
  people(dt) {
    const { car, pl } = this.g;
    for (const p of this.peds) {
      const near = dist(p.x, p.z, pl.x, pl.z) < 95 * this.sight; p.fig.visible = near;
      if (p.down > 0) { p.down -= dt; p.fig.rotation.x = p.down > .5 ? -1.5 : -3 * p.down; p.fig.position.set(p.x, .25, p.z); continue; }
      const stop = p.talk > 0; if (stop) { p.talk -= dt; p.h = Math.atan2(pl.x - p.x, pl.z - p.z); }
      const t = this.corner(p, p.side + (p.dir > 0 ? 1 : 0)), d = dist(p.x, p.z, t.x, t.z), sp = p.scare > 0 ? 5 : p.sp; p.scare = Math.max(0, (p.scare || 0) - dt);
      if (d < .3) {
        p.side += p.dir;
        if (Math.random() < .25) { // Straße überqueren
          const k = ((p.side + (p.dir > 0 ? 0 : 1)) % 4 + 4) % 4, right = k === 1 || k === 2, down = k > 1;
          if (Math.random() < .5) { const c = p.c + (right ? 1 : -1); if (c >= 0 && c < COLS && (c > 2) === (p.c > 2) && (c > 5) === (p.c > 5)) { p.c = c; p.side = [1, 0, 3, 2][k] - (p.dir > 0 ? 1 : 0); } }
          else { const r = p.r + (down ? 1 : -1); if (r >= 0 && r < ROWS) { p.r = r; p.side = [3, 2, 1, 0][k] - (p.dir > 0 ? 1 : 0); } }
        }
      } else if (!stop) { p.h = Math.atan2(t.x - p.x, t.z - p.z); p.x += Math.sin(p.h) * sp * dt; p.z += Math.cos(p.h) * sp * dt; p.ph += sp * dt * 3.4; }
      if (car && car.y < 1.5 && Math.abs(car.v) > 6 && dist(p.x, p.z, car.x, car.z) < 1.9) { p.down = 3; const s = Math.sign(car.v); p.x += Math.sin(car.h) * 2 * s; p.z += Math.cos(car.h) * 2 * s; this.g.hitPed(p); }
      if (near) { p.fig.position.set(p.x, .05, p.z); p.fig.rotation.set(0, p.h, 0); p.fig.userData.pose(p.ph, stop || d < .3 ? 0 : .6); }
    }
  }
  beasts(dt, t) {
    const { pl } = this.g;
    for (const a of this.animals) {
      const d = dist(a.x, a.z, pl.x, pl.z); a.mesh.visible = d < 80 * this.sight; a.t -= dt;
      if (a.follow) { a.sp = d > 40 ? (a.x = pl.x - 1, a.z = pl.z, 0) : d > 2.6 ? Math.min(11, 3 + d) : 0; a.tx = pl.x; a.tz = pl.z; }
      else if (a.kind === 'bird' && d < 4 && pl.y < 3) { a.tx = a.x + (a.x - pl.x) * 3; a.tz = a.z + (a.z - pl.z) * 3; a.sp = 7; a.t = 1.6; a.up = 2; }
      else if (a.t < 0) { a.t = rand(1.5, 5); a.sp = Math.random() < .6 ? rand(1, 2.6) : 0; a.tx = a.hx + rand(-a.R, a.R); a.tz = a.hz + rand(-a.R, a.R); }
      if (a.sp && dist(a.x, a.z, a.tx, a.tz) > .4) { a.h = Math.atan2(a.tx - a.x, a.tz - a.z); a.x += Math.sin(a.h) * a.sp * dt; a.z += Math.cos(a.h) * a.sp * dt; if (d < 80) this.g.world.col.push(a, .3, a.y + .1, a.y + .8); }
      a.up = Math.max(0, (a.up || 0) - dt); a.y += ((a.follow ? pl.y : a.up ? 3 : 0) - a.y) * Math.min(1, 4 * dt);
      a.mesh.position.set(a.x, a.y + .05 + (a.sp ? Math.abs(Math.sin(t * 10)) * .1 : 0), a.z); a.mesh.rotation.y = a.h;
    }
  }

  drop(v) { const i = this.cars.indexOf(v); if (i >= 0) this.cars.splice(i, 1); v.mesh.removeFromParent(); }
  relocate(v) { const a = v.ai; a.i = 1 + Math.floor(rand(0, COLS)); a.j = Math.floor(rand(0, ROWS + 1)); a.dx = 1; a.dz = 0; a.leg = 1; const w = this.lane(a); v.x = w.x - rand(4, 36); v.z = w.z; v.h = Math.PI / 2; }

  // --- Polizei ---
  wanted(n) { if (!this.stars) this.spawnT = 4.5; this.stars = clamp(this.stars + n, 0, 5); this.lost = 0; this.known = { x: this.g.pl.x, z: this.g.pl.z }; }
  clear() { this.g.wreck.heat = 0; this.stars = 0; this.lost = 0; this.bust = 0; }
  removeUnit(v) { v.mesh.removeFromParent(); this.cars.splice(this.cars.indexOf(v), 1); this.units.splice(this.units.indexOf(v), 1); }
  removeCop(c) { c.fig.removeFromParent(); this.cops.splice(this.cops.indexOf(c), 1); if (c.car) c.car.cop = null; }
  emp() { let n = 0; const { pl } = this.g; for (const u of [...this.units, ...this.cops]) if (dist(u.x, u.z, pl.x, pl.z) < 28) { u.stun = 8; u.v = 0; n++; } return n; }
  sees(u, r) { const { pl, world } = this.g; return u.stun <= 0 && dist(u.x, u.z, pl.x, pl.z) < r && world.col.ray(u.x, 1.6, u.z, pl.x, pl.y + 1.4, pl.z) === 1; }
  spawnUnit() {
    const { pl } = this.g, o = [];
    for (let i = 0; i <= COLS; i++) for (let j = 0; j <= ROWS; j++) { const d = dist(roadX(i), roadZ(j), pl.x, pl.z); if (d > 65 && d < 130) o.push([i, j]); }
    if (!o.length) return; const [i, j] = pick(o), v = new Vehicle(this.g, 'police', 0xffffff, roadX(i), roadZ(j), 0); v.ai = { mode: 'chase', stuck: 0, age: 0 }; v.h = Math.atan2(pl.x - v.x, pl.z - v.z); this.cars.push(v); this.units.push(v);
  }
  police(dt) {
    const g = this.g, { pl, car, world } = g, T = this.known || pl; this.spawnT -= dt;
    if (this.stars && this.spawnT < 0 && this.units.length < this.stars && this.onGrid()) { this.spawnT = 5; this.spawnUnit(); }
    // Ab drei Sternen oder abseits der Straßen kommen Polizeidrohnen
    const dr = g.fight.list.filter(e => e.cop), want = this.stars ? Math.max(0, this.stars - 2) + (this.onGrid() && pl.y < 7 ? 0 : 1 + (this.stars >> 1)) : 0; if (!this.stars) dr.forEach(e => g.fight.remove(e)); else if (dr.length < want && (this.droneT = (this.droneT ?? 3) - dt) < 0) { this.droneT = 5; const a = rand(0, 6.28), e = g.fight.spawn('drone', pl.x, pl.z, 1 + this.stars * 1.4, { cop: true }); e.x = pl.x + Math.sin(a) * 50; e.z = pl.z + Math.cos(a) * 50; e.y = pl.y + 14; }
    let seen = dr.some(e => dist(e.x, e.z, pl.x, pl.z) < 40 && !g.inside), grab = false;
    for (const u of [...this.units, ...this.cops]) if (this.stars && this.sees(u, u.fig ? 26 : 38)) seen = true;
    this.seen = seen; if (seen) this.known = { x: pl.x, z: pl.z };
    for (const v of [...this.units]) {
      const a = v.ai, d = dist(v.x, v.z, pl.x, pl.z); a.age += dt;
      if (v.stun > 0) { v.stun -= dt; v.v *= .9; continue; }
      if (!this.stars) { if (v.cop) continue; if (!a.home) { a.home = { x: roadX(Math.floor(rand(0, COLS + 1))), z: roadZ(Math.floor(rand(0, ROWS + 1))) }; a.age = 0; } if (d > 90 || a.age > 25) { this.removeUnit(v); continue; } this.nav(v, a.home, dt, 14); continue; }
      a.home = null; const dT = dist(v.x, v.z, T.x, T.z), foot = !car && dT < 26;
      if (v.cop) { v.drive(world.col, 0, 0, dt); v.v *= .9; if (dist(v.cop.x, v.cop.z, v.x, v.z) > 60 || (car && d > 22)) this.removeCop(v.cop); continue; }
      if (foot && Math.abs(v.v) < 9) { v.v *= .9; if (Math.abs(v.v) < 2) this.dismount(v); continue; }
      if (foot) { v.drive(world.col, -1, 0, dt); continue; }
      const x = v.x, z = v.z;
      if (car && d < 34 && isLand(pl.x, pl.z) && this.sees(v, 34)) v.seek(world.col, pl.x, pl.z, dt, d < 10 ? Math.abs(car.v) + 1.5 : 20 + this.stars * 2.2); else this.nav(v, T, dt, 20 + this.stars * 2.2);
      a.stuck = dist(x, z, v.x, v.z) < 1.2 * dt && d > 9 ? a.stuck + dt : 0; if (a.stuck > 4 || a.age > 240) { if (d > 30) this.removeUnit(v); else if (!car || d < 26) this.dismount(v); else a.stuck = 0; }
      if (car && car.y < 2 && Math.abs(car.v) < 2.5 && d < 6.5) grab = true;
    }
    for (const c of [...this.cops]) {
      if (c.stun > 0) { c.stun -= dt; c.fig.userData.pose(0, 0); c.fig.rotation.z = Math.sin(c.stun * 30) * .06; continue; } c.fig.rotation.z = 0;
      if (!this.stars) { c.gone = (c.gone || 0) + dt; if (c.gone > 5) { this.removeCop(c); continue; } } else c.gone = 0;
      const to = this.stars ? this.route(c, T) : c.car || c, d = dist(c.x, c.z, to.x, to.z), pd = dist(c.x, c.z, pl.x, pl.z), ox = c.x, oz = c.z;
      if (d > .5) {
        c.side = Math.max(0, (c.side || 0) - dt); c.h = Math.atan2(to.x - c.x, to.z - c.z) + (c.side ? c.turn * 1.35 : 0); const s = Math.min(d, 6.4 * dt); c.x += Math.sin(c.h) * s; c.z += Math.cos(c.h) * s; world.col.push(c, .4, c.y + .5, c.y + 1.8); if (!isLand(c.x, c.z)) { c.x = ox; c.z = oz; }
        if (dist(ox, oz, c.x, c.z) < s * .35) { c.st = (c.st || 0) + dt; if (c.st > .25) { c.turn = c.side ? -c.turn : (c.turn || pick([-1, 1])); c.side = rand(.8, 1.9); c.st = 0; } } else c.st = 0; c.ph += dt * 12;
      }
      const gr = world.col.ground(c.x, c.z, .3, c.y + .6); c.y += (gr - c.y) * Math.min(1, 10 * dt);
      c.fig.position.set(c.x, c.y + .05, c.z); c.fig.rotation.y = c.h; c.fig.userData.pose(c.ph, d > .5 ? .8 : 0);
      if (this.stars > 3 && pd < 18 && pd > 4 && (c.shot = (c.shot || rand(0, 2)) - dt) < 0 && this.sees(c, 18)) { c.shot = rand(1.6, 2.6); g.fight.shoot(c.x, c.y + 1.3, c.z, pl.x, pl.y + 1.1, pl.z, 24, 5 + this.stars, 0x2a6bff); }
      if (this.stars && pd < 1.9 && Math.abs(pl.y - c.y) < 1.6 && (!car || Math.abs(car.v) < 3)) grab = true;
    }
    if (g.show.down) { this.bust = 0; this.lost = 0; return; } this.bust = grab && this.stars ? this.bust + dt : Math.max(0, this.bust - dt * 2);
    if (this.bust > (car ? 3 : 1.3)) { this.bust = 0; g.busted(); return; }
    if (this.stars) { this.lost = seen ? 0 : this.lost + dt * (g.home() ? 2.5 : 1) * (1 + (g.me.skills.calm || 0) * .15); if (this.lost > 9) { this.lost = 0; this.stars--; if (!this.stars) g.escaped(); } }
  }
  onGrid() { const { pl } = this.g; return Math.abs(pl.x) < 248 && pl.z > -148 && pl.z < 158; }
  dismount(v) { const s = Math.cos(v.h) * 1.9, q = { x: v.x + s, z: v.z - Math.sin(v.h) * 1.9 }; this.g.world.col.push(q, .45, .5, 1.8); const c = { x: q.x, z: q.z, y: 0, h: v.h, ph: 0, stun: 0, car: v, fig: makeFigure(0x2a55e0, 0x10246e, Math.floor(rand(0, 9)), true) }; v.cop = c; v.v = 0; v.ai.stuck = 0; this.cops.push(c); this.g.scene.add(c.fig); }
  route(c, T) { // durch Türen statt durch Wände
    const w = this.g.world, a = w.inside(c.x, c.y, c.z), b = w.inside(T.x, 0, T.z); if (a === b) return T; const h = a || b, out = { x: h.door.x, z: h.door.z + h.f * .4 }, inn = { x: h.door.x, z: h.door.z - h.f * 2.6 };
    const aligned = Math.abs(c.x - h.door.x) < .7; if (a) return aligned && Math.abs(c.z - h.door.z) < 4 ? out : inn; return aligned && Math.abs(c.z - h.door.z) < 2.4 ? inn : out;
  }
  nav(v, T, dt, top) { // zustandslos über das Straßenraster
    const n0 = { i: clamp(Math.round(T.x / 50 + 4.5), 0, COLS), j: clamp(Math.round(T.z / 50 + 2.5), 0, ROWS) }, X = roadX(n0.i), Z = roadZ(n0.j);
    const Q = Math.abs(T.x - X) < Math.abs(T.z - Z) ? { x: X, z: clamp(T.z, -125, 125) } : { x: clamp(T.x, -225, 225), z: Z }, at = nearestNode(v.x, v.z), goal = nearestNode(Q.x, Q.z), A = { x: roadX(at.i), z: roadZ(at.j) };
    let D; if (at.i === goal.i && at.j === goal.j) D = Q; else { const n = nextNode(at, goal); D = { x: roadX(n.i), z: roadZ(n.j) }; }
    if (Math.abs(v.x - D.x) > 3.5 && Math.abs(v.z - D.z) > 3.5) D = A; v.seek(this.g.world.col, D.x, D.z, dt, top);
  }
}
