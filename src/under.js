// Die Unterwelt: ein geheimes Tunnelnetz unter der Stadt. Zehn Fahrer stehen zwischen dir und Platz 1.
import * as THREE from 'three';
import { tr, usd } from './i18n.js';
import { Geo, GLOW, NIGHT, group, dispose, label, neonSign, staticFigure, makeFigure, addHat } from './models.js';
import { Colliders } from './physics.js';
import { VEHICLES, MAX_CARS, roadX, roadZ, dist, baseHeight } from './logic.js';
import * as D from './data.js';
import { sfx } from './audio.js';

export const DEEP = -40, GATE = { x: -238, z: 100 };
const HW = 8, H = 7.6, NEON = [0x19f0ff, 0xff3df2, 0x9b5cff, 0x37ff9f, 0xffd84d, 0xff5c3a], WALL = 0x3a3f58, FLOOR = 0x2a2d3d;
// Alle Gänge, die irgendeine Strecke benutzt: "i,j,i2,j2"
export function network() {
  const E = new Map(), V = new Map(); for (const t of D.TUNNELS) for (let k = 1; k < t.pts.length; k++) { let [i, j] = t.pts[k - 1]; const [a, b] = t.pts[k], di = Math.sign(a - i), dj = Math.sign(b - j); while (i !== a || j !== b) { const x = i + di, y = j + dj, f = x < i || y < j, e = f ? [x, y, i, j] : [i, j, x, y]; E.set(e.join(), e); for (const n of [[i, j], [x, y]]) V.set(n.join(), n); i = x; j = y; } }
  return { edges: [...E.values()], nodes: [...V.values()] };
}
// Was in einem Gang steht. Rund um den Start bleibt alles frei.
export const prop = ([i, j, a, b]) => (i >= 3 && i <= 4 && j === 2 && b === 2 ? null : ['hump', 'boost', null, 'pillar', 'boost', 'hump', null][(i * 5 + j * 3 + a * 2 + b) % 7]);
export const course = (n, heat = 0) => { const q = D.DUELS[n], t = D.TUNNELS[q.t], pts = t.pts.map(([i, j]) => [roadX(i), roadZ(j)]); return { ...q, name: t.name, kind: 'car', deep: true, lvl: 0, laps: q.laps, pts: q.rev ? pts.reverse() : pts, v: 18 + n * 2.8 + heat * 1.1, rad: 9 }; };
export const stake = n => (n ? Math.round(prize(n) * .2 / 50) * 50 : 0), prize = n => 400 + n * 250 + n * n * 130;

export class Under {
  constructor(g) { this.g = g; this.t = 0; this.boosts = []; this.hid = []; this.gate(); }
  get me() { return this.g.me.ug; }

  // --- An der Oberfläche: versteckte Einfahrt und lila Augen, die nur nachts leuchten ---
  gate() {
    const g = new Geo(), e = new Geo(), n = new Geo(), { x, z } = GATE, col = this.g.world.col, sc = this.g.scene;
    for (const s of [-1, 1]) g.box(x - 3, 0, z + s * 4.1, 7, 5, .9, 0x56607a).tilt(x + 1.6, 1.2, z + s * 4.1, 2.8, 2.4, .8, 0x4a5268, 0, 0, -.7); g.box(x - 3, 4.9, z, 7.2, .9, 9.1, 0x56607a).box(x - 6.4, 0, z, .3, 5, 7.6, 0x07080e).box(x - 3, .02, z, 7, .04, 7.4, 0x10121c); for (let i = 0; i < 5; i++) g.box(x - .4 - i * 1.2, .05, z, .5, .03, 7, i % 2 ? 0x1a1d2b : 0x0c0d15);
    for (const s of [-1, 1]) col.add(Colliders.box(x - 3, 0, z + s * 4.1, 7, 5.8, 1)); col.add(Colliders.box(x - 5.6, 0, z, 1.6, 5.8, 8)); e.box(x - 5.9, 1, z, .1, .12, 6.4, 0x9b5cff).box(x - 5.9, 3.4, z, .1, .12, 6.4, 0x9b5cff);
    g.cyl(x + 3.4, 0, z - 6.4, .5, .5, 1.1, 0x6a4636, 12).box(x + 1, 0, z - 6.8, 1.3, 1, 1.1, 0x8a5a3c).box(x + .9, 1, z - 6.7, .9, .7, .8, 0x9c6b45).box(x + 1.4, 0, z + 7.6, 2.6, 1.1, 1.2, 0x33405f); this.fire = [x + 3.4, 1.3, z - 6.4];
    this.eye(n, x + .62, 5.35, z, 1.5, true); n.pool(x + 4, .05, z, 5, 5, 0x9b5cff, .8);
    const W = -Math.PI / 2; for (const [i, j, h] of [[7, 3, W], [6, 5, W], [4, 5, W], [4, 3, W], [2, 5, W], [2, 3, W], [0, 5, Math.PI], [0, 3, 0]]) { const X = roadX(i) + (h === W ? -13 : 0), Z = roadZ(j) + (h === W ? 0 : h ? -9 : 13); this.eye(n, X, .07, Z, 1.6); this.arrow(n, X, .07, Z, h); }
    sc.add(group(g, e, true, n)); const f = this.rat = makeFigure(0x4a3a6a, 0x15152a, 7); addHat(f, 'shades'); f.position.set(x + 3.6, .06, z + 5.6); const t = this.tag = label(tr('🐀 Ratte'), '#fff', 'rgba(60,20,110,.85)'); t.position.set(x + 3.6, 2.75, z + 5.6); sc.add(f, t);
  }
  eye(n, x, y, z, r, up = false) { const N = 14, put = (a, b, w, d, yaw) => (up ? n.tilt(x, y + b, z + a, .04, d, w, 0xb06cff, 0, yaw) : n.tilt(x + a, y, z + b, w, .02, d, 0xb06cff, yaw)); for (let i = 0; i < N; i++) { const a = (i + .5) / N * Math.PI * 2, q = Math.abs(Math.cos(a)); put(Math.cos(a) * r, Math.sin(a) * r * .55 * (1.15 - q * .35), r * .42, r * .13, up ? Math.atan2(-Math.cos(a) * .55, -Math.sin(a)) : Math.atan2(-Math.cos(a) * .55, -Math.sin(a))); } if (up) n.tilt(x, y, z, .04, r * .62, r * .62, 0xe0b8ff, 0, Math.PI / 4); else n.tilt(x, y, z, r * .55, .02, r * .55, 0xe0b8ff, Math.PI / 4); }
  arrow(n, x, y, z, h) { const s = Math.sin(h), c = Math.cos(h); for (let k = 0; k < 3; k++) { const d = 3 + k * 1.3; for (const q of [-1, 1]) n.tilt(x + s * d + c * q * .55, y, z + c * d - s * q * .55, .3, .02, 1.5, 0xb06cff, h - q * .8); } }
  // Knopf an der Einfahrt
  offer() { const { pl, q, actors } = this.g; if (q.a || dist(pl.x, pl.z, GATE.x + 3, GATE.z + 1) > 8 || Math.abs(pl.y) > 3) return null; if (actors.stars) return { text: tr('Ratte: „Nicht mit der Polizei im Schlepptau!“'), fn: () => sfx.bad() }; return { text: tr('Mit Ratte sprechen'), fn: () => this.g.ui.den() }; }
  find() {
    const g = this.g, u = this.me; u.f = 1; g.addXp(150, true); g.me.money += 500; g.show.moment({ kind: 'gold', icon: '🐀', title: tr('DIE UNTERWELT'), sub: tr('Du hast den geheimen Eingang gefunden'), lines: [[tr('Finderlohn'), 500], [tr('Erfahrung'), 150, 'xp']], dur: 3.2 });
    g.ui.say(tr('🐀 Ratte'), tr('Sieh an, jemand hat die Augen gefunden. Unter der Stadt fahren wir um Geld und Respekt. Zehn stehen zwischen dir und Platz 1.')); g.save();
  }

  // --- Unter der Erde ---
  build() {
    const g = this.g, L = new Geo(), G = new Geo(), A = new Geo(), col = g.world.col, { edges, nodes } = network(), has = new Set(edges.map(String)), top = DEEP + H, o = this.root = new THREE.Group();
    const wall = (x, z, w, d) => col.add(Colliders.box(x, DEEP - 1, z, w, H + 4, d)), roof = (x, z, w, d) => { L.box(x, top, z, w, .4, d, 0x23263a); col.add(Colliders.box(x, top, z, w, 3, d)); };
    for (const [i, j] of nodes) {
      const x = roadX(i), z = roadZ(j), c = NEON[(i * 2 + j) % 6]; L.box(x, DEEP - .4, z, 16.6, .4, 16.6, FLOOR); roof(x, z, 17, 17); G.box(x, top - .16, z, 2.6, .1, 2.6, 0xc9bfa8); A.pool(x, DEEP + .05, z, 8, 8, c, .5);
      for (const [dx, dz, k] of [[1, 0, [i, j, i + 1, j]], [-1, 0, [i - 1, j, i, j]], [0, 1, [i, j, i, j + 1]], [0, -1, [i, j - 1, i, j]]]) if (!has.has(String(k))) { const X = x + dx * (HW + .5), Z = z + dz * (HW + .5); L.box(X, DEEP, Z, dx ? 1 : 18, H, dx ? 18 : 1, WALL).box(X - dx * .56, DEEP, Z - dz * .56, dx ? .2 : 16, .9, dx ? 16 : .2, 0xffc23c); G.box(X - dx * .56, DEEP + 2.4, Z - dz * .56, dx ? .1 : 15, .12, dx ? 15 : .1, c); wall(X, Z, dx ? 1 : 18, dx ? 18 : 1); }
      for (const a of [-1, 1]) for (const b of [-1, 1]) L.box(x + a * 8.5, DEEP, z + b * 8.5, 1.6, H, 1.6, 0x2b3050);
    }
    edges.forEach((e, n) => {
      const [i, j, a] = e, ax = a !== i, x = (roadX(i) + roadX(a)) / 2, z = (roadZ(j) + roadZ(e[3])) / 2, c = NEON[(i + j * 3 + (ax ? 0 : 2)) % 6], B = (u, y, v, w, h, d, k, q = L) => (ax ? q.box(x + u, DEEP + y, z + v, w, h, d, k) : q.box(x + v, DEEP + y, z + u, d, h, w, k)), kind = prop(e);
      B(0, -.4, 0, 33.6, .4, 16.4, FLOOR); roof(x, z, ax ? 33.6 : 17, ax ? 17 : 33.6); for (let k = -2; k < 3; k++) B(k * 6.6, .01, 0, 2.4, .02, .25, 0x8a93b0);
      for (const s of [-1, 1]) { B(0, 0, s * 8.5, 33, H, 1, WALL); B(0, 0, s * 7.9, 33, .7, .3, 0x4a5068); B(0, 2.3, s * 7.96, 32, .14, .1, c, G); B(0, H - .5, s * 7.7, 33, .12, .12, c, G); if (ax) { wall(x, z + s * 8.5, 33.4, 1); L.as('fine').cyl(x, top - 1.3, z + s * 7.6, .22, .22, 33, n % 2 ? 0x8a5a3c : 0x5a6a80, 8, 'x').as(); } else { wall(x + s * 8.5, z, 1, 33.4); L.as('fine').cyl(x + s * 7.6, top - 1.3, z, .22, .22, 33, n % 2 ? 0x8a5a3c : 0x5a6a80, 8, 'z').as(); } }
      for (const u of [-11, 0, 11]) { for (const s of [-1, 1]) B(u, 0, s * 7.75, .8, H, .6, 0x2b3050); B(u, H - .6, 0, .8, .6, 16, 0x2b3050); if (u) { B(u, H - .7, 0, .3, .1, 3.4, 0xfff2d8, G); A.pool(ax ? x + u : x, DEEP + .05, ax ? z : z + u, 6.5, 6.5, c, .42); } }
      const F = (u, v) => (ax ? [x + u, z + v] : [x + v, z + u]), ry = ax ? Math.PI / 2 : 0;
      if (kind === 'hump') { const T = Math.atan2(1.5, 8), l = Math.hypot(8, 1.5); for (const s of [-1, 1]) { const [X, Z] = F(s * 5.5, 0), y = DEEP + .75 - .08; L.tilt(X, y, Z, 15.4, .16, l, 0x50587a, ry, s * T); for (const w of [-1, 1]) { const [P, Q] = F(s * 5.5, w * 7.4); G.tilt(P, y + .1, Q, .12, .06, l, 0xffd84d, ry, s * T); } col.add(Colliders.ramp(X, Z, ax ? (s > 0 ? 3 : 1) : s > 0 ? 2 : 0, 15.4, 8, 1.5, DEEP)); } B(0, 0, 0, 3, 1.5, 15.4, 0x50587a); const [X, Z] = F(0, 0); col.add(Colliders.box(X, DEEP, Z, ax ? 3 : 15.4, 1.5, ax ? 15.4 : 3)); }
      if (kind === 'pillar') for (const u of [-9, 9]) { const [X, Z] = F(u, 0); L.box(X, DEEP, Z, 1.3, H, 1.3, 0x4a5068).box(X, DEEP + .9, Z, 1.36, .5, 1.36, 0xffc23c); G.box(X, DEEP + 1.7, Z, 1.4, .16, 1.4, 0xff5c3a); col.add(Colliders.box(X, DEEP, Z, 1.3, H, 1.3)); }
      if (kind === 'boost') for (const u of [-8, 8]) { const v = u > 0 ? 3.6 : -3.6, [X, Z] = F(u, v); this.boosts.push([X, Z]); B(u, .02, v, 4.4, .03, 3, 0x0f3a34); for (let k = -1; k < 2; k++) B(u + k * 1.4, .06, v, .5, .03, 2.6, 0x37ff9f, G); }
    });
    o.add(group(L, G)); const m = A.mesh(this.light = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .5, fog: false, blending: THREE.AdditiveBlending, depthWrite: false })); m.renderOrder = 2; o.add(m);
    // Start: Publikum hinter der Bande und ein großes Schild
    const S = new Geo(), x0 = roadX(3) + 25, z0 = roadZ(2); for (const s of [-1, 1]) S.box(x0, DEEP, z0 + s * 6.2, 30, .9, .25, s > 0 ? 0xff5c3a : 0xffffff); o.add(group(S, null));
    for (const s of [-1, 1]) col.add(Colliders.box(x0, DEEP, z0 + s * 6.3, 30, 1.2, .4)); this.fans = []; for (let k = 0; k < 14; k++) { const f = staticFigure(NEON[k % 6], k * 3 + 1), s = k % 2 ? 1 : -1; f.position.set(x0 - 13 + k * 2, DEEP, z0 + s * 7); f.rotation.y = s > 0 ? Math.PI : 0; o.add(f); this.fans.push(f); }
    const N = neonSign(tr('UNTERWELT'), '#c08cff', 1.7); N.position.set(x0 - 14, DEEP + 5.6, z0); N.rotation.y = -Math.PI / 2; o.add(N); g.scene.add(o); o.traverse(q => { q.updateMatrix(); }); o.visible = false;
  }
  // Pfeile an jeder Abzweigung der gewählten Strecke
  signs(P) {
    const e = new Geo(); for (let k = 1; k < P.length - 1; k++) { const [x, z] = P[k], a = [Math.sign(x - P[k - 1][0]), Math.sign(z - P[k - 1][1])], b = [Math.sign(P[k + 1][0] - x), Math.sign(P[k + 1][1] - z)]; if (a[0] === b[0] && a[1] === b[1]) continue; const X = x + a[0] * 6.8, Z = z + a[1] * 6.8, w = Math.atan2(-b[1], b[0]); for (let i = -1; i < 2; i++) for (const s of [-1, 1]) e.tilt(X + b[0] * (i * 1.9 - .35), DEEP + 4.4 + s * .5, Z + b[1] * (i * 1.9 - .35), 1.6, .42, .16, 0xb98a1e, w, 0, -s * .78); }
    this.sign = e.mesh(GLOW); this.root.add(this.sign);
  }
  dive(P) {
    const g = this.g; if (!this.root) this.build(); this.signs(P); this.root.visible = true; g.deep = DEEP; g.world.col.base = () => DEEP; this.bt = 0; this.fade(); const t = this.me.t, c = g.car; c.ug = t; return DEEP;
  }
  // Zurück ans Tageslicht, direkt vor die Einfahrt
  surface() {
    const g = this.g; if (!g.deep) return; g.deep = 0; g.world.col.base = baseHeight; this.root.visible = false; if (this.sign) { dispose(this.sign); this.sign = null; } this.fade(); const x = GATE.x + 7, z = GATE.z, h = Math.PI / 2; for (const v of g.actors.cars) v.ug = null;
    if (g.car) Object.assign(g.car, { x, z, y: 0, h, mh: h, v: 0, vy: 0, tilt: 0 }); Object.assign(g.pl, { x: x + (g.car ? 0 : 1), z, y: 0, sy: 0, vy: 0, h }); g.yaw = h; for (const v of g.actors.cars) if (v !== g.car && v.ai?.mode === 'traffic' && dist(v.x, v.z, x, z) < 30) g.actors.relocate(v);
  }
  fade() { if (typeof document === 'undefined') return; let e = this.el; if (!e) { e = this.el = document.createElement('div'); e.id = 'dive'; document.body.append(e); } e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }

  // --- Rennen ---
  start(n, heat = 0) {
    const g = this.g, u = this.me, R = course(n, heat), first = n === u.r, end = heat > 0, cost = first || end ? stake(n) : 0, win = end ? Math.round(prize(n) * (.6 + heat * .1)) : first ? prize(n) : Math.round(prize(n) * .35); if (g.q.a || g.actors.stars) return false; if (g.me.money < cost) { sfx.bad(); return false; }
    const ok = g.q.run({ kind: 'under', icon: '🐀', title: end ? tr`TIEFE ${heat}` : tr`GEGEN ${D.DUELS[n].who.toUpperCase()}`, sub: R.name, steps: [{ race: 'under', c: n < 2 ? 1 : n < 6 ? 2 : 3, R, t: R.name }], pay: win, xp: 80 + n * 60 + heat * 20, winText: first ? tr`RANG ${10 - n}` : tr('SIEG!'), n, heat, first }); if (ok && cost) { g.me.money -= cost; g.ui.toast(tr`Einsatz ${usd(cost)} liegt im Topf`); } return ok;
  }
  // Ergebnis: Respekt gibt es auch für Platz 2 und für neue Bestzeiten
  result(pos, t) {
    const g = this.g, u = this.me, a = g.q.a, old = u.b[a.n], best = !a.heat && (!old || t < old); if (best) u.b[a.n] = Math.round(t * 10) / 10; let p = pos === 1 ? (a.first ? 3 + (a.n >> 1) : a.heat ? 2 : 1) : pos === 2 ? 1 : 0; if (best && old) p++; u.p = Math.min(999, u.p + p); if (p) setTimeout(() => g.ui.toast(tr`+${p} Respekt${best && old ? tr(' · neue Bestzeit') : ''}`, 'good'), 900);
    if (pos > 1) return; g.stat('wins', 1); if (a.heat) u.h = Math.max(u.h, a.heat); if (!a.first) return; u.r = a.n + 1; if (a.n === 9) a.onWin = () => this.crown();
  }
  crown() {
    const g = this.g, c = { type: 'phantom', color: 0x2a1a50, turbo: false, hp: 100, ram: 0 }, room = g.me.cars.length < MAX_CARS; if (room) { g.me.cars.push(c); g.callCar(c, true); } else g.me.money += 45000;
    setTimeout(() => g.show.moment({ kind: 'gold', icon: '👑', title: tr('HERRSCHER DER UNTERWELT'), sub: room ? tr('Der Phantom gehört dir und steht draußen') : tr('Deine Garage ist voll, Ratte zahlt dich aus'), lines: [[tr('Rang'), '1'], room ? [tr('Tempo'), `${Math.round(VEHICLES.phantom.max * 4.5)} km/h`] : [tr('Bargeld'), 45000]], dur: 4 }), 3600); g.save();
  }
  tune(i) { const u = this.me, l = u.t[i], c = l + 1; if (l > 4 || u.p < c) return; u.p -= c; u.t[i]++; sfx.build(); this.g.save(); }

  // --- Bildschleife ---
  update(dt) {
    const g = this.g, { pl, car } = g, d = dist(pl.x, pl.z, GATE.x, GATE.z), u = this.me; this.t += dt; const f = this.rat; f.visible = !g.deep && d < 110; this.tag.visible = !g.deep && d < 40;
    if (f.visible) { if (d < 14) f.rotation.y = Math.atan2(pl.x - f.position.x, pl.z - f.position.z); f.userData.pose(this.t * 2, .05); if (Math.random() < dt * 14) g.fx.spark(this.fire[0], this.fire[1], this.fire[2], 1, Math.random() < .5 ? 0xff7a1f : 0xffc23c, 1.6, .7, -4); }
    if (g.playing && !g.deep && !u.f && d < 15 && !g.show.cur) this.find();
    if (!u.f && !u.s && g.playing && !g.q.a && g.fx.night > .6 && ((g.me.stats.wins || 0) > 0 || g.level.l > 3)) { u.s = 1; g.ui.say('vex', tr('Psst. Nachts leuchten lila Augen auf dem Asphalt. Folg ihnen, wenn du wirklich schnell bist. Von mir hast du das nicht.')); }
    if (!g.deep) return; this.fans.forEach((m, k) => { m.position.y = DEEP + Math.abs(Math.sin(this.t * 6 + k * 1.7)) * .28; });
    if (car && (this.bt -= dt) <= 0) for (const [x, z] of this.boosts) if (Math.abs(car.x - x) < 2.4 && Math.abs(car.z - z) < 2.4 && car.y < DEEP + 1) { this.bt = .6; car.v = Math.sign(car.v || 1) * Math.min(Math.abs(car.v) + 9, car.spec.max * 1.4); g.nitro = Math.min(1, g.nitro + .2); sfx.go(); g.fx.spark(x, DEEP + .5, z, 30, 0x37ff9f, 8, .6); break; }
  }
  // Nach der Himmelsberechnung: dunkler Tunnel statt Tag und Nacht
  dim() { const g = this.g, X = g.fx, F = g.scene.fog; if (!g.deep) return; X.hemi.color.setHex(0xa99cff); X.hemi.groundColor.setHex(0x4a3a7a); X.hemi.intensity = 1.5; g.sun.intensity = 0; F.near = 26; F.far = 150; F.color.setHex(0x0c0820); g.scene.background = F.color; X.sky.visible = false; X.rainMesh.visible = false; NIGHT.opacity = .8; NIGHT.visible = true; if (X.bloom) X.bloom.strength = .32; }
  // Oben Liegendes wird unter Tage gar nicht erst gezeichnet
  veil() { const g = this.g; if (!g.deep) return; const w = g.wreck, keep = new Set([this.root, g.wheels.a, g.wheels.b, w.bm, w.dm, g.fx.pts]); for (const o of g.scene.children) if (o.visible && !o.isLight && !keep.has(o) && o.position.y > -20) { o.visible = false; this.hid.push(o); } }
  unveil() { for (const o of this.hid) o.visible = true; this.hid.length = 0; }
  // Karte: nur das Tunnelnetz und die Strecke
  map(x, X, Y, s, W, H) { x.fillStyle = '#120c2a'; x.fillRect(0, 0, W, H); this.net ??= network(); x.lineCap = 'round'; const L = (l, c, w) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); l.forEach(([a, b], k) => (k ? x.lineTo(X(a), Y(b)) : x.moveTo(X(a), Y(b)))); x.stroke(); }; for (const [i, j, a, b] of this.net.edges) L([[roadX(i), roadZ(j)], [roadX(a), roadZ(b)]], '#3a3160', 14 * s); const r = this.g.q.race; if (r) L(r.R.pts, '#9b5cff', Math.max(3, 4 * s)); }
}
