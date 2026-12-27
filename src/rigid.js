// Echte Starrkörper für Einstürze (?physics zeigt die Messwerte an). Ein Gebäude kippt als Ganzes über seine
// verbliebenen Wände, bricht beim Aufprall in Brocken, reißt Nachbarn mit und kann brennen. Rechenkern: Rapier (WASM).
import * as THREE from 'three';
import { Colliders } from './physics.js';
import { open, near, clumps, cellPos } from './break.js';
import { shade } from './models.js';
import { clamp, dist, isLand, FLOOR, WORLD } from './logic.js';
import { Pace } from './pace.js';

const rand = (a, b) => a + Math.random() * (b - a), V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), GRAV = 12;
let R = null;

export class Rigid {
  constructor(wreck, small) {
    this.show = /[?&]physics/.test(location.search); this.w = wreck; this.g = wreck.g; this.small = small; this.H = small ? 1 / 30 : 1 / 60; this.max = small ? 48 : 150; this.size = small ? 7 : 5; this.bodies = []; this.byCol = new Map(); this.fixed = new Map(); this.tips = []; this.jobs = []; this.acc = 0; this.ready = false; this.ms = 0; this.pace = new Pace(small); this.top = this.max; this.big = this.size; this.stat = { step: [], sync: [], make: [] };
    this.fire = new Fire(this, small); this.load();
  }
  get on() { return this.ready && this.pace.level < 3; } // sonst übernimmt der einfache Einsturz
  async load() {
    try {
      R = (await import('@dimforge/rapier3d-simd-compat')).default; await R.init(); const w = this.world = new R.World({ x: 0, y: -GRAV, z: 0 }); w.timestep = this.H; w.numSolverIterations = this.small ? 3 : 4; this.q = new R.EventQueue(true);
      // Boden: Land als Streifen, darunter der Meeresgrund
      const N = 6, put = (x0, x1, z0, z1, y) => w.createCollider(R.ColliderDesc.cuboid((x1 - x0) / 2, 2, (z1 - z0) / 2).setTranslation((x0 + x1) / 2, y - 2, (z0 + z1) / 2).setFriction(.9)); put(-900, 900, -900, 900, FLOOR); let open = [];
      for (let z = WORLD.z0; z <= WORLD.z1; z += N) { const row = []; let s = null; for (let x = WORLD.x0; x <= WORLD.x1 + N; x += N) { const on = x <= WORLD.x1 && isLand(x + N / 2, z + N / 2); if (on && s === null) s = x; if (!on && s !== null) { row.push([s, x]); s = null; } } const next = []; for (const [a, b] of row) { const o = open.find(q => q[0] === a && q[1] === b); if (o) { o[3] = z + N; next.push(o); } else next.push([a, b, z, z + N]); } for (const o of open) if (!next.includes(o)) put(...o, 0); open = next; } for (const o of open) put(...o, 0);
      // Einmal durchrechnen, damit der erste echte Einsturz nicht auf das Übersetzen des Rechenkerns wartet
      const warm = Array.from({ length: 24 }, (_, i) => { const b = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(i % 4, 1 + i, 800)); w.createCollider(R.ColliderDesc.cuboid(.6, .6, .6).setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS), b); return b; }); for (let i = 0; i < 90; i++) w.step(this.q); this.q.clear(); for (const b of warm) w.removeRigidBody(b); this.ready = true;
    } catch (e) { console.warn('physics unavailable', e); }
  }
  // --- Bauen und Teilen ---
  box(S, cells) { // Hülle aus Zellen: Mitte und halbe Maße
    const g = S.grid, A = g.nx * g.nz; let i0 = 99, i1 = 0, j0 = 99, j1 = 0, l0 = 999, l1 = 0; for (const c of cells) { const i = c % g.nx, j = Math.floor(c / g.nx) % g.nz, l = Math.floor(c / A); i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); l0 = Math.min(l0, l); l1 = Math.max(l1, l); }
    const cw = S.w / g.nx, cd = S.d / g.nz, x0 = S.x - S.w / 2, z0 = S.z - S.d / 2, y0 = l0 ? g.ys[l0 - 1] : 0, y1 = l1 < g.ny - 1 ? g.ys[l1] : Math.max(y0 + 1, S.h);
    return { x: x0 + (i0 + i1 + 1) / 2 * cw, y: (y0 + y1) / 2, z: z0 + (j0 + j1 + 1) / 2 * cd, hx: (i1 - i0 + 1) * cw / 2, hy: (y1 - y0) / 2, hz: (j1 - j0 + 1) * cd / 2 };
  }
  pieces(S, cells, size) { const j = this.job(S, cells, size); while (!j.next().done); return j.out; }
  job(S, cells, size) { const out = [], j = this.make(S, cells, size, out); j.out = out; return j; }
  *make(S, cells, size, out) {
    const own = new Map(); for (const q of clumps(S, cells, size)) {
      if (q.length < 4) { for (const c of q) { const [x, y, z] = cellPos(S, c); this.w.bit(x, y, z, S.k.cs * .6, this.w.palette(S, c)[0], rand(-1, 1), rand(-1, 1), rand(-1, 1)); } continue; }
      const b = this.box(S, q), m = this.w.part(S, q), p = { S, n: q.length, b, o: m.o, home: new THREE.Vector3(b.x, b.y, b.z), rel: null, nb: new Set(), pal: this.w.palette(S, q[0]) }; p.off = m.o.position.clone().sub(p.home); for (const c of q) own.set(c, p); out.push(p); yield;
    }
    for (const [c, p] of own) for (const n of near(S, c)) { const r = own.get(n); if (r && r !== p) { p.nb.add(r); r.nb.add(p); } }
  }
  // pieces: Lage in rel (bezogen auf at/rot)
  body(ps, at, rot, vel, spin, o = {}) {
    const B = new THREE.Group(), desc = R.RigidBodyDesc.dynamic().setTranslation(at.x, at.y, at.z).setRotation(rot).setLinvel(vel.x, vel.y, vel.z).setAngvel(spin).setAngularDamping(ps.length > 1 ? .05 : .5).setLinearDamping(.02), rb = this.world.createRigidBody(desc), b = { rb, ps, B, t: 0, age: 0, keep: rand(.7, 1.3), S: ps[0].S, col: null, p0: at.clone(), q0: rot.clone(), p1: at.clone(), q1: rot.clone(), tilt: 0, ...o };
    for (const p of ps) { const h = p.b, c = this.world.createCollider(R.ColliderDesc.cuboid(h.hx * .97, h.hy * .98, h.hz * .97).setTranslation(p.rel.x, p.rel.y, p.rel.z).setDensity(.35).setFriction(.85).setRestitution(.02).setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(1), rb); p.c = c; p.body = b; this.byCol.set(c.handle, p); p.o.position.copy(p.rel).add(p.off); B.add(p.o); }
    B.position.copy(at); B.quaternion.copy(rot); this.g.scene.add(B); b.m = rb.mass(); this.bodies.push(b); return b;
  }
  fresh(ps, vel, spin, o) { const at = new THREE.Vector3(); let n = 0; for (const p of ps) { at.addScaledVector(p.home, p.n); n += p.n; } at.divideScalar(n); for (const p of ps) p.rel = p.home.clone().sub(at); return this.body(ps, at, new THREE.Quaternion(), vel, spin, o); }
  drop(b) { this.solid(b, false); this.bodies.splice(this.bodies.indexOf(b), 1); for (const p of b.ps) this.byCol.delete(p.c.handle); this.world.removeRigidBody(b.rb); b.B.removeFromParent(); b.gone = true; }
  free(p) { p.o.traverse(m => m.geometry?.dispose()); p.o.removeFromParent(); this.fire.off(p); }
  remove(b) { this.drop(b); for (const p of b.ps) this.free(p); }
  // Teilt einen Körper in Gruppen. Jede erbt die Bewegung an ihrer Stelle.
  split(b, groups, push = 0) {
    const at = new THREE.Vector3().copy(b.rb.translation()), rot = new THREE.Quaternion().copy(b.rb.rotation()), spin = b.rb.angvel(), jobs = groups.filter(q => q.length).map(ps => { const m = new THREE.Vector3(); let n = 0; for (const p of ps) { m.addScaledVector(p.rel, p.n); n += p.n; } m.divideScalar(n); const wp = m.clone().applyQuaternion(rot).add(at), v = b.rb.velocityAtPoint(wp); return { ps, m, wp, v }; }), c = b.rb.worldCom();
    this.drop(b); for (const j of jobs) { for (const p of j.ps) { p.rel.sub(j.m); p.nb = new Set([...p.nb].filter(q => j.ps.includes(q))); } const d = V.copy(j.wp).sub(c).normalize(), k = push * rand(.4, 1); this.body(j.ps, j.wp, rot.clone(), { x: j.v.x + d.x * k, y: j.v.y + Math.max(0, d.y) * k * .5, z: j.v.z + d.z * k }, { x: spin.x + rand(-1, 1) * push * .15, y: spin.y + rand(-1, 1) * push * .1, z: spin.z + rand(-1, 1) * push * .15 }, { tilt: b.tilt, bent: b.bent, big: b.big, t: j.ps.length > 1 ? b.t : 0, age: b.age }); }
  }
  parts(ps) { const left = new Set(ps), out = []; for (const p of ps) if (left.delete(p)) { const q = [p]; for (const r of q) for (const n of r.nb) if (left.delete(n)) q.push(n); out.push(q); } return out; }
  spot(p, v = new THREE.Vector3()) { const b = p.body; return v.copy(p.rel).applyQuaternion(b.q1).add(b.p1); }
  crumble(p, dv) { // Brocken zerplatzt zu Kleinteilen
    const w = this.w, q = this.spot(p, new THREE.Vector3()), v = p.body.rb.linvel(), n = clamp(Math.round(p.n * (this.small ? .1 : .3)), 3, this.small ? 7 : 20), r = Math.cbrt(p.n) * p.S.k.cs * .5; for (let i = 0; i < n; i++) { const a = rand(0, 6.28), k = rand(1, 3 + dv * .4); w.bit(q.x + rand(-r, r), Math.max(.3, q.y + rand(-r, r) * .6), q.z + rand(-r, r), p.S.k.cs * rand(.25, .55), p.pal[i % p.pal.length], Math.sin(a) * k + v.x * .4, rand(1, 4), Math.cos(a) * k + v.z * .4); } w.puff(q.x, Math.max(1, q.y), q.z, rand(2, 4));
  }
  // --- Einsturz: Der obere Teil kippt über die Wände, die noch stehen ---
  topple(S, c) {
    const w = this.w, g = this.g, G = S.grid, A = G.nx * G.nz, l = Math.hypot(c.dx, c.dz), a = rand(0, 6.283), dx = l > .02 ? c.dx / l : Math.sin(a), dz = l > .02 ? c.dz / l : Math.cos(a), live = [...S.cells].filter(i => !S.dead[i]), up = live.filter(i => i >= (c.l + 1) * A), row = live.filter(i => i >= c.l * A && i < (c.l + 1) * A), ext = (Math.abs(dx) * S.w + Math.abs(dz) * S.d) / 2;
    const near0 = row.filter(i => { const [x, , z] = cellPos(S, i); return (x - S.x) * dx + (z - S.z) * dz > -ext * .55; }), hinge = row.filter(i => !near0.includes(i)); if (!up.length) return false;
    S.tip = true; S.tl = c.l; const out = [], j = this.prep(S, up, out); j.out = out; this.jobs.push({ S, j, go: ps => this.release(S, c, up, near0, hinge, dx, dz, ps) }); return true;
  }
  release(S, c, up, near0, hinge, dx, dz, ps) {
    const w = this.w; if (!ps.length || !S.open) { S.tip = false; for (const p of ps) this.free(p); return; } this.room(Math.ceil(up.length / 45)); S.prec = c.l; w.shut(S, [...up, ...near0]); this.group(S, true);
    const b = this.fresh(ps, { x: 0, y: 0, z: 0 }, { x: dz * .02, y: 0, z: -dx * .02 }, { big: true, bent: S.h < 24 ? 1 : 0, bend: rand(.2, .5) }); S.tip = true; this.tips.push({ S, b, hinge, t: 0, l: c.l, dx, dz }); for (const i of near0) if (Math.random() < .5) { const [x, y, z] = cellPos(S, i); w.burst(x, y, z, 1, w.palette(S, i), 5, dx * 4, dz * 4, .5); }
    if (Math.random() < .5 || S.hot) for (let i = 0; i < (this.small ? 2 : 4); i++) this.fire.lit({ p: ps[Math.floor(rand(0, ps.length))] });
  }
  loose(S, cells, dx, dz) { for (const p of this.pieces(S, cells, 4)) { const o = V.copy(p.home).sub(W.set(S.x, p.home.y, S.z)).normalize(); this.fresh([p], { x: dx * .6 + o.x * .5, y: 0, z: dz * .6 + o.z * .5 }, { x: rand(-.3, .3), y: rand(-.2, .2), z: rand(-.3, .3) }, { big: false, bent: 1 }); } this.room(0); }
  room(n) { let k = this.bodies.length + n - this.max; if (k > 0) for (const b of [...this.bodies].sort((p, q) => q.t - p.t)) { if (k-- <= 0) break; if (b.t > 3 && !this.tips.some(t => t.b === b)) { for (const p of b.ps) this.crumble(p, 2); this.remove(b); } } }
  // --- Feste Umgebung ---
  group(S, precise = false) {
    const old = this.fixed.get(S); if (old) for (const c of old.cs) { this.byCol.delete(c.handle); this.world.removeCollider(c, true); } const cs = [], put = (x, y, z, hx, hy, hz) => { const c = this.world.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(.95)); cs.push(c); this.byCol.set(c.handle, { fix: S }); };
    if (S.open && S.grid) { if (!S.razed) { const A = S.grid.nx * S.grid.nz, live = [...S.cells].filter(c => !S.dead[c]); if (precise || S.prec !== undefined) for (const b of S.bits) if (b.cell >= S.prec * A) put((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2, (b.x1 - b.x0) / 2, (b.y1 - b.y0) / 2, (b.z1 - b.z0) / 2); for (const q of clumps(S, S.prec !== undefined ? live.filter(c => c < S.prec * A) : live, 5)) { const b = this.box(S, q); put(b.x, b.y, b.z, b.hx, b.hy, b.hz); } } }
    else for (const b of S.solids) if (b.ramp === undefined) put((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2, (b.x1 - b.x0) / 2, (b.y1 - b.y0) / 2, (b.z1 - b.z0) / 2);
    this.fixed.set(S, { cs, v: this.ver(S), t: this.g.time });
  }
  ver(S) { return S.open ? 1 + (S.nd || 0) : 0; }
  *around(x, z, r, not) { const seen = new Set(); for (const c of this.g.world.col.query(x - r, z - r, x + r, z + r)) if (c.S?.grid && c.S !== not) seen.add(c.S); for (const S of seen) if (!this.fixed.has(S)) { this.group(S); yield; } }
  *prep(S, cells, out) { yield* this.make(S, cells, this.size, out); yield* this.around(S.x, S.z, S.h + Math.max(S.w, S.d), S); } // verteilt sich über mehrere Bilder
  // --- Bildschleife ---
  update(dt) {
    if (!this.ready) return; const t0 = performance.now(); while (this.jobs.length && performance.now() - t0 < (this.small ? 3 : 5)) { const q = this.jobs[0]; let done; do done = q.j.next().done; while (!done && performance.now() - t0 < (this.small ? 3 : 5)); if (done) { this.jobs.shift(); const a = performance.now(); q.go(q.j.out); this.stat.make.push(performance.now() - a); } }
    if (this.bodies.length || this.tips.length) {
      for (const [S, f] of this.fixed) if (f.v !== this.ver(S) && (S.tip || this.g.time - f.t > .4)) this.group(S);
      this.acc = Math.min(this.acc + dt, this.H * (this.pace.now.steps + .99)); let n = 0; while (this.acc >= this.H) { this.acc -= this.H; n++; for (const b of this.bodies) if (!b.still) { b.p0.copy(b.p1); b.q0.copy(b.q1); } this.world.step(this.q); this.read(); this.events(); } if (n) this.stat.step.push((performance.now() - t0) / n);
      const t1 = performance.now(), k = this.acc / this.H; for (const b of this.bodies) if (!b.still) { b.B.position.lerpVectors(b.p0, b.p1, k); b.B.quaternion.slerpQuaternions(b.q0, b.q1, k); } this.life(dt); this.tipping(dt); this.stat.sync.push(performance.now() - t1);
    } else if (this.fixed.size && !this.jobs.length) { for (const f of this.fixed.values()) for (const c of f.cs) { this.byCol.delete(c.handle); this.world.removeCollider(c, false); } this.fixed.clear(); }
    this.fire.update(dt); this.ms = performance.now() - t0; this.tune(); this.meter();
  }
  tune() { // Rechenzeit im Rahmen halten, überzählige Brocken nacheinander entfernen
    const now = performance.now(), gap = now - (this.lastT ?? now); this.lastT = now; if (this.pace.tick(this.ms, gap, this.jobs.length > 0 || this.bodies.some(b => !b.still))) { const p = this.pace.now; this.max = Math.round(this.top * p.max); this.size = this.big + p.size; this.fire.cap = Math.round(this.fire.max * p.fire); }
    if (this.bodies.length > this.max && this.bodies.filter(b => !b.sink).length > this.max) { let o = null; for (const b of this.bodies) if (!b.sink && b.ps.length === 1 && b.t > 1.5 && (!o || (b.still ? 99 : 0) + b.t > (o.still ? 99 : 0) + o.t)) o = b; if (o) this.fade(o); }
  }
  // Anzeige mit ?physics: Bildrate, längstes Bild, Rechenzeit der Physik
  meter() {
    if (!this.show) return;
    const now = performance.now(), m = this.mt ??= { t: now, last: now, n: 0, max: 0, phys: 0, low: 999 }, f = now - m.last; m.last = now; if (f > 1000) { m.t = now; m.n = 0; return; } m.n++; m.max = Math.max(m.max, f); m.phys = Math.max(m.phys, this.ms); if (now - m.t < 1000) return;
    const fps = Math.round(m.n / (now - m.t) * 1000); if (this.bodies.length) m.low = Math.min(m.low, fps); if (!this.el) { this.el = document.createElement('div'); this.el.style.cssText = 'position:fixed;left:50%;bottom:2px;transform:translateX(-50%);z-index:3;font:600 12px monospace;color:#fff;background:#0009;padding:2px 8px;border-radius:6px;pointer-events:none;white-space:nowrap'; document.body.append(this.el); }
    this.el.textContent = `${fps} fps (min ${m.low === 999 ? '-' : m.low}) | max ${Math.round(m.max)} ms | phys ${m.phys.toFixed(1)} ms | ${this.bodies.length} | L${this.pace.level}`; m.t = now; m.n = 0; m.max = m.phys = 0;
  }
  read() { for (const b of this.bodies) { if (b.sink) continue; const s = b.rb.isSleeping(); if (s && b.still) continue; b.p1.copy(b.rb.translation()); b.q1.copy(b.rb.rotation()); if (!s) { const v = b.rb.linvel(), h = Math.hypot(v.x, v.z), k = h > 14 ? 14 / h : 1; if (k < 1 || v.y > 7) b.rb.setLinvel({ x: v.x * k, y: Math.min(7, v.y), z: v.z * k }, false); } // überlappende Brocken sollen sich nicht wegkatapultieren
      if (s !== !!b.still) { b.still = s; if (s) { b.p0.copy(b.p1); b.q0.copy(b.q1); b.B.position.copy(b.p1); b.B.quaternion.copy(b.q1); } this.solid(b, s); } } }
  // Liegende Brocken werden zu echten Hindernissen für Figuren und Autos
  solid(b, on) {
    const col = this.g.world.col; if (b.col) { for (const c of b.col) col.remove(c); b.col = null; } if (!on) return; b.col = [];
    for (const p of b.ps) { const q = this.spot(p, new THREE.Vector3()), m = new THREE.Matrix4().makeRotationFromQuaternion(b.q1).elements, h = p.b, ex = Math.abs(m[0]) * h.hx + Math.abs(m[4]) * h.hy + Math.abs(m[8]) * h.hz, ey = Math.abs(m[1]) * h.hx + Math.abs(m[5]) * h.hy + Math.abs(m[9]) * h.hz, ez = Math.abs(m[2]) * h.hx + Math.abs(m[6]) * h.hy + Math.abs(m[10]) * h.hz; if (ey < .3) continue; const c = Colliders.box(q.x, q.y - ey, q.z, ex * 1.6, ey * 1.85, ez * 1.6); c.rig = p; b.col.push(col.add(c)); }
  }
  events() {
    const hits = [], sum = new Map(); this.q.drainContactForceEvents(e => { const a = this.byCol.get(e.collider1()), b = this.byCol.get(e.collider2()), f = e.totalForceMagnitude(); for (const [p, o] of [[a, b], [b, a]]) if (p?.body) { const dv = f * this.H / p.body.m; sum.set(p.body, (sum.get(p.body) || 0) + dv); if (dv > .3) hits.push([dv, p, o]); } }); if (!hits.length) return; hits.sort((a, b) => b[0] - a[0]); const w = this.w, g = this.g; let work = 0; const done = new Set();
    for (const [one, p, o] of hits) {
      const b = p.body, dv = sum.get(b); if (!(dv > 1.6) || b.gone || done.has(b) || work >= (this.small ? 3 : 8)) continue; done.add(b); work++; const q = this.spot(p, new THREE.Vector3()), v = b.rb.linvel(), d = dist(q.x, q.z, g.pl.x, g.pl.z);
      if (o?.fix) this.strike(o.fix, q, v, dv, p); else if (q.y < 9 && b.t > .3) this.flatten(q, p, v);
      if (dv > 2.4) { w.puff(q.x + rand(-2, 2), Math.max(.6, q.y - p.b.hy), q.z + rand(-2, 2), clamp(dv * .5, 1.5, 5)); if (d < 170) { w.thud(clamp(b.m / 900 + .25, .3, 1) * clamp(1.2 - d / 120, 0, 1)); g.fx.shake = Math.max(g.fx.shake, clamp(b.m / 1500 * dv * .1 - d / 200, 0, .6)); } }
      if (b.ps.length > 1) { if (dv < 2.2 || b.t < .25) continue; const rad = clamp(dv * 1.6, 5, 22), hit = b.ps.filter(r => this.spot(r).distanceTo(q) < rad), left = b.ps.filter(r => !hit.includes(r)); if (one > 5 && hit.length > 2) { this.crumble(p, dv); b.ps.splice(b.ps.indexOf(p), 1); hit.splice(hit.indexOf(p), 1); p.nb.forEach(n => n.nb.delete(p)); this.byCol.delete(p.c.handle); this.free(p); } const keep = new Set(left); for (const r of left) r.nb = new Set([...r.nb].filter(n => keep.has(n))); this.split(b, [...hit.map(r => [r]), ...this.parts(left)], Math.min(3.5, dv * .35)); }
      else if (one > (this.small ? 9 : 12) && b.t > .4 && !b.tough) { if (Math.random() < .5) { b.tough = true; continue; } this.crumble(p, dv); this.remove(b); }
    }
  }
  // Brocken trifft ein Nachbargebäude: Die getroffenen Zellen brechen, der Rest folgt der Statik
  strike(S, q, v, dv, p) { const w = this.w; if (p.S.far || S.tip || w.locked(S) || dv * p.body.m < 90 * S.k.str || S.hitT > this.g.time) return; S.hitT = this.g.time + .12; open(S, this.g.world.col); q.set(clamp(q.x, S.x - S.w / 2, S.x + S.w / 2), clamp(q.y, 0, S.h), clamp(q.z, S.z - S.d / 2, S.z + S.d / 2)); const r = clamp(Math.cbrt(dv * p.body.m / S.k.str / 5), 1.6, 8), hit = new Set(); for (const b of S.bits) if (Math.hypot(clamp(q.x, b.x0, b.x1) - q.x, clamp(q.y, b.y0, b.y1) - q.y, clamp(q.z, b.z0, b.z1) - q.z) < r) hit.add(b.cell); if (hit.size) w.smash(S, [...hit], { dx: v.x, dz: v.z, sp: Math.min(16, dv * 2), mine: p.S.mine }); }
  flatten(q, p, v) { const r = Math.max(p.b.hx, p.b.hz) + .8, col = this.g.world.col; for (const c of col.query(q.x - r, q.z - r, q.x + r, q.z + r)) if (!p.S.far && c.S && !c.S.grid && !c.S.razed) this.w.smash(c.S, [0], { dx: v.x, dz: v.z, sp: 8, mine: p.S.mine }); for (const u of [...this.g.actors.cars]) if (dist(u.x, u.z, q.x, q.z) < r && u.y < 3 && !u.fuse && !(u.sq > this.g.time)) { u.sq = this.g.time + 1; if (u === this.g.car) this.g.hurtCar(18); else if (!p.S.far) this.w.hitCar(u, 60, p.S.mine, v.x, v.z, 2); } }
  tipping(dt) {
    for (const t of [...this.tips]) { t.t += dt; const b = t.b, S = t.S; const up = W.set(0, 1, 0).applyQuaternion(b.q1).y, an = Math.acos(clamp(up, -1, 1)); b.tilt = an;
      if (!t.cut && (b.gone || an > .3 || t.t > 6 || (t.t > 2.2 && an < .03))) { t.cut = true; const A = S.grid.nx * S.grid.nz, low = [...S.cells].filter(c => !S.dead[c] && (t.l < 5 || c >= t.l * A)); for (const c of low) if (Math.random() < 60 / low.length) { const [x, y, z] = cellPos(S, c); this.w.burst(x, y, z, 1, this.w.palette(S, c), 5, t.dx * 3, t.dz * 3, .5); } S.tip = false; S.prec = undefined; if (S.open) { this.w.shut(S, low); this.w.finish(S); } if (b.rb && !b.gone) b.rb.wakeUp(); }
      if (t.cut && (b.gone || t.t > 9)) this.tips.splice(this.tips.indexOf(t), 1); }
  }
  life(dt) {
    const { pl, car } = this.g, w = this.w, T = (this.small ? 9 : 15) * this.pace.now.life; for (const b of [...this.bodies]) {
      if (b.sink) { b.sink += dt; b.p1.y -= dt * b.deep / 1.8; b.B.position.copy(b.p1); if (b.sink > 1.8) this.remove(b); continue; }
      b.age += dt; b.t += b.still ? dt : dt * .5; if (b.p1.y < 1.5 && b.ps.length === 1 && !isLand(b.p1.x, b.p1.z)) { this.g.fx.spark(b.p1.x, .2, b.p1.z, 14, 0x9be8ff, 9, .8); this.remove(b); continue; }
      // Hohe Türme reißen beim Kippen in der Mitte
      if (!b.bent && b.ps.length > 5) { const an = Math.acos(clamp(W.set(0, 1, 0).applyQuaternion(b.q1).y, -1, 1)); if (an > b.bend) { let a = 1e9, e = -1e9; for (const p of b.ps) { a = Math.min(a, p.rel.y); e = Math.max(e, p.rel.y); } const cut = a + (e - a) * rand(.4, .65), up = b.ps.filter(p => p.rel.y > cut), lo = b.ps.filter(p => p.rel.y <= cut); b.bent = 1; if (up.length && lo.length) { for (const p of up.slice(0, 4)) { const q = this.spot(p, new THREE.Vector3()); w.puff(q.x, q.y, q.z, 3); w.burst(q.x, q.y, q.z, 3, p.pal, 5, 0, 0, .5); } const t = this.tips.find(t => t.b === b); this.split(b, [lo, up], .4); if (t) { t.b = this.bodies.at(-2); } continue; } } }
      if (!b.still && !(w.crushT > this.g.time) && b.rb.linvel().y < -2) for (const p of b.ps) { const q = this.spot(p); if (dist(q.x, q.z, pl.x, pl.z) < Math.max(p.b.hx, p.b.hz) + .4 && q.y - p.b.hy < pl.y + 2 && q.y > pl.y) { w.crushT = this.g.time + .8; car ? this.g.hurtCar(8) : this.g.hurt(14); break; } }
      if (b.t > T * b.keep || b.age > 12 + T * b.keep) this.fade(b); // auch wer nie ganz zur Ruhe kommt, verschwindet
    }
  }
  // Brocken löst sich in Staub auf und versinkt. Was darauf lag, rutscht nach.
  fade(b) {
    b.sink = .001; b.still = true; this.solid(b, false); b.rb.setEnabled(false); let r = 0, top = 0; for (const p of b.ps) { const q = this.spot(p, new THREE.Vector3()), e = Math.hypot(p.b.hx, p.b.hy, p.b.hz); r = Math.max(r, dist(q.x, q.z, b.p1.x, b.p1.z) + e); top = Math.max(top, q.y + e); } b.deep = top + .5;
    for (const o of this.bodies) if (o.still && !o.sink && dist(o.p1.x, o.p1.z, b.p1.x, b.p1.z) < r + 5) o.rb.wakeUp(); if (dist(b.p1.x, b.p1.z, this.g.pl.x, this.g.pl.z) < 120) for (let i = 0; i < 2; i++) this.w.puff(b.p1.x + rand(-1, 1) * r * .5, .8, b.p1.z + rand(-1, 1) * r * .5, rand(1.4, 2.6));
  }
  // Auto rammt einen liegenden Brocken: wegschieben oder zerbrechen. Rückgabe: verbleibendes Tempo
  ram(p, dx, dz, sp, P) { const b = p.body; if (!b || b.gone || b.sink) return sp; const k = P * 260 / (P * 260 + b.m); this.solid(b, false); b.still = false; b.rb.wakeUp(); if (b.ps.length === 1 && sp * P > 16 && p.n < 60) { this.crumble(p, sp * .4); this.remove(b); return sp * (.55 + k * .4); } b.rb.applyImpulse({ x: dx * sp * b.m * k, y: b.m * sp * k * .12, z: dz * sp * b.m * k }, true); return sp * k; }
  blast(x, y, z, r) { for (const b of this.bodies) { if (b.sink) continue; const d = V.copy(b.p1).sub(W.set(x, y - 1, z)), l = d.length(); if (l < r + 8) { const k = b.m * 9 * (1 - l / (r + 8)); d.normalize(); if (b.still) { b.still = false; this.solid(b, false); } b.rb.applyImpulse({ x: d.x * k, y: Math.abs(d.y) * k + k * .3, z: d.z * k }, true); } } }
  clear(S) { this.jobs = this.jobs.filter(q => { if (S && q.S !== S) return true; for (const p of q.j.out) this.free(p); return false; }); this.tips = this.tips.filter(t => (S ? t.S !== S : false)); for (const b of [...this.bodies]) if (!S || b.S === S) this.remove(b); this.fire.clear(S); if (S) { S.tip = false; S.prec = undefined; } }
}

// Feuer: springt auf Nachbarzellen über, verkohlt sie und lässt sie schließlich brechen. Brennende Brocken nehmen es mit.
const HOT = [0xff4a08, 0xff7a10, 0xffb52a, 0xe02c04, 0xff9018];
class Fire {
  constructor(r, small) {
    this.r = r; this.g = r.g; this.w = r.w; this.max = this.cap = small ? 16 : 44; this.list = []; this.t = 0; this.per = small ? 2 : 3; this.N = this.max * this.per; const geo = new THREE.ConeGeometry(.5, 1, 5, 1, true).translate(0, .5, 0);
    this.m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ transparent: true, opacity: .72, depthWrite: false, side: THREE.DoubleSide }), this.N); this.m.frustumCulled = false; this.m.count = 0; for (let i = 0; i < this.N; i++) this.m.setColorAt(i, new THREE.Color(HOT[i % 5])); this.g.scene.add(this.m); this.o = new THREE.Object3D();
  }
  lit(f) { if (this.list.length >= this.cap) return; if (f.p ? this.list.some(q => q.p === f.p) : this.list.some(q => q.S === f.S && q.c === f.c)) return; f.t = 0; f.end = f.p ? rand(10, 26) : rand(7, 14); f.s = rand(.8, 1.5); f.k = rand(0, 9); this.list.push(f); if (f.S) { f.S.burn = (f.S.burn || 0) + 1; this.char(f.S, f.c); } }
  // Zellen am Rand einer Explosion fangen Feuer
  start(S, x, y, z, n) { if (!S.grid || !S.open || S.razed) return; S.hot = true; const a = [...S.cells].filter(c => !S.dead[c]).map(c => { const p = cellPos(S, c); return [Math.hypot(p[0] - x, p[1] - y, p[2] - z), c]; }).sort((p, q) => p[0] - q[0]).slice(0, n * 3); for (let i = 0; i < n && a.length; i++) this.lit({ S, c: a.splice(Math.floor(rand(0, a.length)), 1)[0][1], mine: S.mine }); }
  // Feuer eines Mitspielers: nur Anblick, den Schaden meldet er selbst
  view(S, cells) { if (!S.open || S.razed) return; let n = 3; for (const c of cells) for (const q of near(S, c)) if (n > 0 && !S.dead[q]) { n--; this.lit({ S, c: q, view: true }); } }
  char(S, c) { for (const p of S.by?.get(c) || []) if (p.c !== undefined && !p.burnt) { p.burnt = true; p.c = shade(p.c, -.72); } if (S.chunks) for (const [ch, ps] of S.chunks) if (ps.some(p => p.cell === c)) { S.fresh.add(ch); S.dirty = true; break; } }
  off(p) { this.list = this.list.filter(f => f.p !== p); }
  clear(S) { this.list = S ? this.list.filter(f => f.S !== S) : []; if (S) { S.burn = 0; S.hot = false; } }
  update(dt) {
    if (!this.list.length) { this.m.count = 0; return; } const { g, w, o } = this, wet = g.fx.rainOn, P = new THREE.Vector3(); let n = 0; this.list = this.list.filter(f => (f.p ? f.p.body && !f.p.body.gone : f.S.open && !f.S.dead[f.c]) && (f.t += dt * (wet ? 2 : 1)) < f.end + 3);
    for (const f of this.list) {
      if (f.p) this.r.spot(f.p, P); else { const [x, y, z] = cellPos(f.S, f.c); P.set(x + Math.sign(x - f.S.x) * .4, y - .4, z + Math.sign(z - f.S.z) * .4); } const R = f.p ? Math.min(2, f.p.b.hx) : .7, k = Math.min(1, f.t * 1.5, (f.end + 3 - f.t) / 3) * f.s * (f.p ? 1.7 : 1.25);
      for (let i = 0; i < this.per && n < this.N; i++) { const s = Math.sin(f.k + i * 2.4 + g.time * (7 + i)) * .5 + .5; o.position.set(P.x + Math.sin(f.k * 7 + i * 2.1) * R, P.y, P.z + Math.cos(f.k * 5 + i * 1.9) * R); o.rotation.set((s - .5) * .3, i, (s - .5) * .4); o.scale.set(k * (.8 + s * .4), k * (1.3 + s * 1.3), k * (.8 + s * .4)); o.updateMatrix(); this.m.setMatrixAt(n++, o.matrix); }
      if (Math.random() < dt * (this.r.small ? .8 : 2)) w.puff(P.x, P.y + 2.5 * k, P.z, rand(1.4, 2.8), 0x2c2830);
    }
    this.m.count = n; this.m.instanceMatrix.needsUpdate = true; if ((this.t -= dt) > 0) return; this.t = .4;
    const dead = new Map(); for (const f of [...this.list]) if (f.S && !f.view) { if (f.t > f.end) { const a = dead.get(f.S); a ? a.push(f.c) : dead.set(f.S, [f.c]); } else if (!wet && f.t > 1.6 && Math.random() < .3 && f.S.burn < Math.min(110, f.S.cells.size * .3)) { const q = near(f.S, f.c), A = f.S.grid.nx * f.S.grid.nz, u = q.find(c => c === f.c + A); this.lit({ S: f.S, c: u !== undefined && Math.random() < .45 ? u : q[Math.floor(rand(0, q.length))], mine: f.mine }); } }
    for (const [S, c] of dead) w.smash(S, c.filter(i => i !== undefined), { dx: 0, dz: 0, sp: 3, mine: !!S.mine, fire: true });
  }
}
