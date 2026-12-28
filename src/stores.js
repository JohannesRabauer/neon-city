// Eigene Läden in der Stadt: Bauplätze, Baustelle, Gebäude, Ware und Kunden. Die Regeln stehen in lots.js.
import * as THREE from 'three';
import { Geo, group, dispose, makeVehicle, makeLoot, makeFigure, addHat, neonSign, label } from './models.js';
import { Vehicle } from './actors.js';
import { VEHICLES, LOOT, MAX_CARS, bagSize, dist, clamp } from './logic.js';
import { LOTS, LOT, BUILDER, STORES, MAX_STORE, newLot, advance, payFor, room, filled, storeCost, buildTime, packLots } from './lots.js';
import { tr, usd } from './i18n.js';
import { sfx } from './audio.js';

const V = { price: t => VEHICLES[t].price, loot: i => LOOT[i].value }, COLS = [2, 4, 6, 6, 6], STEP = 3.3, FH = 4.2, FRONT = LOT.z - LOT.d / 2, rand = (a, b) => a + Math.random() * (b - a);
const wide = l => COLS[Math.max(1, l) - 1] * STEP + 1, high = l => (l > 3 ? FH * 2 : FH), sale = c => ({ type: c.type, color: c.color, turbo: !!c.turbo, ram: c.ram || 0, hp: clamp(Math.round(c.hp), 0, 100) });
const signs = new Map(), sign = t => { let s = signs.get(t); if (!s) signs.set(t, s = neonSign(STORES[t].name.toUpperCase(), STORES[t].color, 1.5)); return s.geometry ? new THREE.Mesh(s.geometry, s.material) : new THREE.Object3D(); };
const LINES = [tr('Fahr ein Auto auf den Hof und stell es hinein.'), tr('Zerlege Dinge für Schrott und lagere ihn hier ein.'), tr('Lagere Wertsachen aus deiner Tasche ein.')];

export class Stores {
  constructor(g) {
    this.g = g; this.views = new Map(); this.T = 0; this.sendT = 0; this.dirty = false; this.peers = 0; const s = g.scene;
    this.sites = LOTS.map((x, k) => {
      const q = new Geo(), e = new Geo(), z0 = LOT.front, z1 = LOT.back, zc = (z0 + z1) / 2; Geo.tag = null; // leerer Platz: Schotter, Pflöcke mit Absperrband und Schild
      q.box(x, 0, zc, LOT.w, .05, z1 - z0, 0xcdb48a, 4); for (const [a, b] of [[-1, z0], [1, z0], [-1, z1], [1, z1], [-1, zc], [1, zc]]) q.box(x + a * (LOT.w / 2 - .2), 0, b, .16, .9, .16, 0xff7a1f); for (const a of [-1, 1]) q.box(x + a * (LOT.w / 2 - .2), .68, zc, .05, .12, z1 - z0, 0xfff1c9); q.box(x, .68, z1, LOT.w, .12, .05, 0xfff1c9);
      q.box(x - 3, 0, z1 - 4, .18, 2.6, .18, 0x7a5a3c).box(x + 3, 0, z1 - 4, .18, 2.6, .18, 0x7a5a3c).box(x, 1.5, z1 - 4.12, 7, 2, .12, 0xffd84d).box(x, 1.62, z1 - 4.2, 6.7, 1.76, .06, 0x1d2550); q.box(x + 6, .05, z1 - 3, 2.4, .5, 1.4, 0xb5713f).box(x + 6.2, .55, z1 - 3, 1.8, .45, 1.2, 0xc98550).box(x - 6.5, .05, z1 - 3, 1.2, .3, 3, 0xa97445).box(x - 6.4, .35, z1 - 3, .9, .25, 3, 0xc08a55);
      const empty = group(q, e), t = neonSign(tr('BAUPLATZ'), 0xffd84d, 1.25); t.position.set(x, 2.5, z1 - 4.32); empty.add(t); s.add(empty); return { k, x, empty, key: '', stock: '', S: null, grp: null, wares: null, scaf: null, cols: [], cars: [] };
    });
    const f = this.npc = makeFigure(0xff8a1f, 0x33405f, 7); addHat(f, 'hard'); f.position.set(BUILDER[0], .06, BUILDER[1]); f.rotation.y = Math.PI * .85; const n = label('👷 ' + tr('Baumeister Bernd'), '#fff', 'rgba(20,8,60,.8)'); n.position.y = 2.75; f.add(n); s.add(f);
    this.hand = makeFigure(0xffd84d, 0x33405f, 3); addHat(this.hand, 'hard'); this.hand.visible = false; s.add(this.hand);
    this.guest = makeFigure(0x37c8ff, 0x27304f, 5); this.guest.visible = false; s.add(this.guest); this.draw();
  }
  get mine() { return this.g.me.lots; }
  // Was auf einem Platz steht: der eigene Laden, sonst der eines Mitspielers
  at(k) { const q = this.mine[k]; if (q) return { v: packLots({ [k]: q })[0], pid: this.g.pid, own: q }; for (const [pid, l] of this.views) { const v = l.find(a => a[0] === k); if (v) return { v, pid }; } return null; }
  broken(k) { return this.sites[k].S?.lost > .4; }

  // --- Zeichnen: Gebäude nur bei neuer Stufe, Ware nur bei neuer Ware ---
  draw() {
    for (const s of this.sites) {
      const a = this.at(s.k), v = a?.v, key = v ? `${v[1]}|${v[2]}|${v[3]}|${a.pid}` : ''; if (key !== s.key) { s.key = key; this.clear(s); s.empty.visible = !v; if (v) this.raise(s, v, a.pid); s.stock = ''; }
      const hide = !v || !v[2] || s.S?.lost > .4, st = hide ? '' : JSON.stringify(v[4]) + s.key; if (st !== s.stock) { s.stock = st; this.strip(s); if (!hide) this.fill(s, v); }
    }
  }
  strip(s) { s.wares?.removeFromParent(); s.wares = null; for (const c of s.cars) this.g.world.col.remove(c); s.cars = []; }
  clear(s) {
    const w = this.g.world; this.strip(s); if (s.S) { this.g.wreck.mend(s.S, true); s.S.gone = true; this.g.wreck.live.delete(s.S); w.things.delete(s.S.id); s.S = null; }
    for (const c of s.cols) w.col.remove(c); s.cols = []; for (const o of [s.grp, s.scaf]) if (o) { o.sign?.removeFromParent(); dispose(o); } s.grp = s.scaf = null;
  }
  raise(s, [, t, l, b], pid) {
    const w = this.g.world, sc = this.g.scene, x = s.x, L = Math.max(1, l), W = wide(L), H = high(L), C = STORES[t].color, z = LOT.z, D = LOT.d, g = new Geo(), e = new Geo(), n = new Geo(), pal = { cars: 0xf4f7ff, garage: 0xe9dcc6, art: 0xefe6ff }[t];
    Geo.tag = null; g.box(x, 0, 144, W + .8, .06, 6.6, 0x565f86, 4); for (let i = 0; i <= COLS[L - 1]; i++) e.box(x + (i - COLS[L - 1] / 2) * STEP, .05, 145.4, .1, .02, 3, 0xffffff, 4); // Hof
    if (l) { s.S = w.obj('lot', x, z, W, D, H + .8, { id: `pL${s.k}${l}-${pid.slice(-14)}`, ys: l > 3 ? [FH] : [], lot: pid, v: 4000 + l * 4000 }); const solid = (...a) => w.solid(...a, s.cols); solid(x, 0, 153.65, W, H, .3); for (const a of [-1, 1]) solid(x + a * (W / 2 - .15), 0, z, .3, H, D); for (let y = FH; y <= H; y += FH) solid(x, y - .1, z, W + .4, .4, D + .4); }
    g.box(x, 0, z, W, .1, D, t === 'garage' ? 0x8a93b0 : 0xffffff).as('').box(x, 0, 153.65, W, H, .3, pal); for (const a of [-1, 1]) { g.box(x + a * (W / 2 - .15), 0, z, .3, H, D, pal); g.box(x + a * (W / 2 - .2), 0, FRONT + .1, .5, H, .5, C); e.box(x + a * (W / 2 + .03), H - .9, z, .06, .16, D - .6, C); }
    for (let y = FH; y <= H; y += FH) { g.box(x, y - .1, z, W + .5, .4, D + .5, 0xffffff); e.box(x, y + .02, FRONT - .28, W + .5, .14, .08, C); for (let i = 0; i < COLS[L - 1]; i += 2) e.box(x + (i + 1 - COLS[L - 1] / 2) * STEP, y - .16, z, 2.4, .06, .3, 0xfff6d8); }
    if (l > 3) { g.box(x, FH + 1.05, FRONT + .1, W - .8, .08, .08, C); for (let i = 0; i <= COLS[L - 1]; i++) g.box(x + (i - COLS[L - 1] / 2) * STEP, FH + .3, FRONT + .1, .08, .8, .08, C); }
    g.box(x, H + .3, FRONT + .4, W * .8, .5, .3, C); if (L > 1) for (const a of [-1, 1]) g.box(x + a * W * .3, H + .3, z + 1.4, 1.6, .5, 1.6, 0xb9c4e6);
    if (t === 'garage') for (let i = 0; i < COLS[L - 1]; i += 2) { // Hebebühne, Werkzeugwand, Reifen
      const a = x + (i + 1 - COLS[L - 1] / 2) * STEP; for (const q of [-1, 1]) g.box(a + q * 1.5, .1, z, .25, 2.6, .35, 0xffc400).box(a + q * .9, 1.5, z, 1.1, .12, 2.6, 0x33405f); g.box(a, 1.2, 153.4, 3.6, 1.6, .1, 0x33405f); for (let j = 0; j < 6; j++) g.box(a - 1.4 + j * .56, 1.5 + (j % 2) * .4, 153.3, .2, .7, .06, [0xff5c5c, 0x37c8ff, 0xffd84d][j % 3]); for (let j = 0; j < 2 + (L > 2); j++) g.cyl(a + 2.6 - STEP, .1 + j * .3, z + 2.2, .5, .5, .3, 0x20222e, 12);
      if (l > 3) g.box(a, FH + .3, z + 1.8, 2.6, .9, 1, 0xa97445).box(a, FH + 1.2, z + 1.8, .8, .5, .5, 0xff8a1f); }
    if (t === 'cars') for (const a of [-1, 1]) { g.cyl(x + a * (W / 2 + .1), 0, 141.4, .07, .07, 4.6, 0xffffff, 6); } if (t === 'cars') g.box(x, 4.4, 141.4, W, .04, .04, 0xffffff); if (t === 'cars') for (let i = 0; i < 9; i++) g.box(x - W / 2 + (i + .5) * W / 9, 4.0, 141.4, .5, .42, .03, [0xff3da5, 0x19f0ff, 0xffd84d][i % 3]);
    Geo.tag = null; n.pool(x, .1, FRONT - 1.5, W * .55, 4, C, .7); const o = s.grp = group(g, e, true, n), m = o.sign = sign(t); if (l) { m.position.set(x, H + 1.35, FRONT + .1); if (m.isMesh) { const q = m.geometry.attributes.position, mw = Math.abs(q.getX(0)) * 2; m.scale.setScalar(Math.min(1.3, (W + 1) / mw)); } o.add(m); if (s.S) { Geo.tag = s.S; w.hang(m); Geo.tag = null; } } sc.add(o);
    if (b) { // Gerüst um das künftige Gebäude
      const N = l ? Math.min(MAX_STORE, l + 1) : 1, w2 = wide(N) / 2 + .7, h2 = high(N) + 1, q = new Geo(), z1 = LOT.back + .3, z0 = FRONT - .8; for (const a of [-1, 1]) for (const c of [z0, z1]) q.box(x + a * w2, 0, c, .14, h2, .14, 0xffc400); for (let y = 2; y < h2; y += 2) { for (const c of [z0, z1]) q.box(x, y, c, w2 * 2, .1, .1, 0xc9d2ea).box(x, y - .1, c - Math.sign(c - z) * .4, w2 * 2, .08, .7, 0xb98d62); for (const a of [-1, 1]) q.box(x + a * w2, y, z, .1, .1, z1 - z0, 0xc9d2ea); }
      q.box(x + w2 + 1.2, 0, 151, .5, h2 + 4, .5, 0xff7a1f).box(x + w2 - 2, h2 + 3.6, 151, 9, .4, .4, 0xff7a1f).box(x + w2 - 5, h2 + 1.2, 151, .05, 2.4, .05, 0x222a44).box(x + w2 - 5, h2 + .4, 151, 1.6, .8, 1, 0xb5713f); q.box(x - w2 + 1.5, 0, 142.6, 2, .6, 1.2, 0xb5713f).box(x - w2 + 4, 0, 142.4, 2.6, .35, 1, 0xc08a55); s.scaf = group(q, new Geo()); sc.add(s.scaf);
    }
  }
  spot(t, l, i) { if (t === 'art' && l > 3) return [(i >> 1) + .5 - 3, i % 2 ? FH + .3 : .1, .5]; const c = COLS[l - 1], n = t === 'cars' ? c : c * 2, up = i >= n && l > 3, j = i % n, r = t === 'cars' ? 0 : j % 2; return [(t === 'cars' ? j : Math.floor(j / 2)) + .5 - c / 2, up ? FH + .3 : .1, r]; }
  fill(s, [, t, l, , list]) {
    const o = s.wares = new THREE.Group();
    if (t === 'cars') list.forEach(([type, color], i) => { const [a, y] = this.spot(t, l, i), m = makeVehicle(type, color), p = VEHICLES[type]; m.remove(m.children[2]); m.scale.setScalar(Math.min(1, 5.6 / (2 * (p.len + p.r)))); m.position.set(s.x + a * STEP, y + .02, LOT.z); m.rotation.y = Math.PI; o.add(m); if (y < 1) s.cars.push(this.g.world.solid(m.position.x, .1, LOT.z, 1.9, 1.3, 4, null)); });
    else if (t === 'art') list.forEach((i, j) => { const [a, y, r] = this.spot(t, l, j), m = makeLoot(i); m.scale.setScalar(.72); m.position.set(s.x + a * STEP, y, LOT.z - 1.6 + r * 3.2); m.rotation.y = Math.PI; o.add(m); });
    else { const g = new Geo(), n = (list[0] || 0) * 7; for (let i = 0; i < n; i++) { const a = Math.sin(i * 12.9) * .5, b = Math.sin(i * 7.7) * .5; g.tilt(s.x - wide(l) / 2 + 1.4 + a * 1.6, .3 + (i / 7 | 0) * .28, LOT.z - 1.8 + b * 1.6, .7, .3, .5, [0x8a93b0, 0xb5713f, 0x56607a, 0xc9d2ea][i % 4], i * 1.3, a * .5); } if (n) o.add(group(g, new Geo())); }
    this.g.scene.add(o);
  }

  // --- Ablauf ---
  update(dt) {
    const g = this.g, pl = g.pl, T = g.time; this.T += dt; const near = Math.min(g.world.near ?? 330, 330);
    if (this.T > .4) {
      for (const [k, q] of Object.entries(this.mine)) { if (!(q.b > 0) && this.broken(k)) continue; const r = advance(q, this.T, V); if (r.done) this.done(+k, q); if (r.sales.length) this.sold(+k, q, r.sales); } this.T = 0; this.draw();
      for (const s of this.sites) { const d = dist(s.x, 147, pl.x, pl.z); s.empty.visible = !s.key && d < near + 12; if (s.grp) s.grp.visible = d < near + 60; if (s.scaf) s.scaf.visible = d < near; if (s.wares) s.wares.visible = d < Math.min(near, 170); } this.npc.visible = dist(...BUILDER, pl.x, pl.z) < 120;
    }
    if (g.net.on) { const n = g.net.players.size; if (n > this.peers) this.dirty = true; this.peers = n; if (this.dirty && (this.sendT -= dt) <= 0) { this.sendT = 2; this.dirty = false; g.net.event({ k: 'lots', l: packLots(this.mine) }); } } else this.peers = 0;
    // Baustelle wächst, Arbeiter hämmert, der nächste Kunde kommt zu Fuß
    let site = null, shop = null; for (const s of this.sites) { const q = this.mine[s.k]; if (s.scaf && !(q ? q.l : this.at(s.k)?.v[2])) s.grp.scale.y = q ? clamp(1 - q.b / buildTime(0), .04, 1) : .5; const d = dist(s.x, 145, pl.x, pl.z); if (s.scaf && d < 90 && (!site || d < site.d)) site = { s, d }; if (q && !(q.b > 0) && q.w > 0 && filled(q) && q.w < 7 && d < 90 && !this.broken(s.k) && (!shop || d < shop.d)) shop = { s, d, q }; }
    const h = this.hand; h.visible = !!site; if (site) { const a = Math.sin(T * 9); h.position.set(site.s.x + Math.sin(T * .25) * 3, .06, 145.6); h.rotation.y = 0; h.userData.pose(0, 0); h.userData.arm.rotation.x = -1.5 + a * .7; if (a > .9 && !(this.hitT > T)) { this.hitT = T + .4; g.fx.spark(h.position.x + .3, 1.4, 146.3, 5, 0xffc45c, 4, .3); if (site.d < 40) sfx.build(); } }
    const c = this.guest; if (shop) this.go = { x: shop.s.x, p: clamp(1 - shop.q.w / 7, 0, 1), side: shop.s.k % 2 ? 1 : -1 }; else if (this.go) { this.go.p -= dt / 6; if (this.go.p <= 0) this.go = null; } c.visible = !!this.go; if (this.go) { const q = this.go; c.position.set(q.x + q.side * 13 * (1 - q.p), .06, 138.5 + 7.6 * q.p); c.rotation.y = Math.atan2(-q.side * 13, 7.6) + (shop ? 0 : Math.PI); c.userData.pose(T * 9, .6); }
  }
  done(k, q) { const g = this.g, st = STORES[q.t]; this.changed(); g.fx.firework(LOTS[k], 146, 16); if (q.l === 1) g.show.moment({ kind: 'win', icon: st.icon, title: tr('DEIN LADEN IST FERTIG!'), sub: st.name, lines: [[tr('Platz'), String(room(q))], [LINES[Object.keys(STORES).indexOf(q.t)], '']] }); else { sfx.win(); g.ui.toast(tr`${st.name} ist jetzt Stufe ${q.l}. Platz: ${room(q)}`, 'good'); } g.addXp(60 * q.l, true); }
  sold(k, q, sales) {
    const g = this.g, near = dist(LOTS[k], 147, g.pl.x, g.pl.z) < 60; let sum = 0; for (const [item, pay] of sales) { sum += pay; if (q.t === 'cars') g.ui.toast(tr`${VEHICLES[item.type].name} verkauft: +${usd(pay)}`, 'good'); }
    g.earn(sum, true); g.addXp(4 + Math.sqrt(sum) / 4, true); if (near || q.t === 'cars') sfx.cash(); if (near) { g.fx.spark(LOTS[k], 2, FRONT - .5, 24, 0xffd84d, 5, .7); if (q.t !== 'cars') g.ui.toast(tr`${STORES[q.t].name}: +${usd(sum)}`, 'good'); }
    if (!filled(q)) g.ui.toast(tr`${STORES[q.t].name} ist leer. Bring neue Ware!`, 'bad'); this.changed();
  }
  // Während man weg war: langsamer, aber es geht weiter
  away(min) { let sum = 0; for (const q of Object.values(this.mine)) { const r = advance(q, min * 18, V); for (const s of r.sales) sum += s[1]; } if (sum) { this.g.earn(sum, true); this.g.ui.toast(tr`Deine Läden haben inzwischen ${usd(sum)} eingenommen`, 'good'); } this.draw(); }
  changed() { this.dirty = true; this.draw(); }
  view(pid, l) { if (pid === this.g.pid) return; if (l.length) this.views.set(pid, l); else this.views.delete(pid); this.draw(); }
  gone(pid) { if (this.views.delete(pid)) this.draw(); }

  // --- Was der Spieler tut ---
  build(k, t) { const g = this.g; if (this.at(k)?.own || !g.pay(storeCost(t, 0))) return; this.mine[k] = newLot(t); sfx.cash(); this.changed(); if (dist(LOTS[k], 146, g.pl.x, g.pl.z) > 25) g.setWay(LOTS[k], 143); g.ui.close(); g.ui.toast(tr`Der Bau beginnt! In ${buildTime(0)} Sekunden ist dein Laden fertig.`, 'good'); g.save(); }
  upgrade(k) { const g = this.g, q = this.mine[k]; if (!q || q.b > 0 || !q.l || q.l >= MAX_STORE || !g.pay(storeCost(q.t, q.l))) return; q.b = buildTime(q.l); sfx.cash(); this.changed(); g.save(); }
  tier(k) { const q = this.mine[k]; q.p = (q.p + 1) % 3; q.w = 0; this.g.save(); }
  worth(q, c) { return payFor(q, c, V); }
  // Auto auf dem Hof: hineinstellen oder reparieren
  offer() {
    const g = this.g, c = g.car; if (!c || Math.abs(c.v) > 6 || c.y > 2 || c.z < LOT.front - .5 || c.z > LOT.back + 1) return null; const k = LOTS.findIndex(x => Math.abs(x - c.x) < LOT.w / 2), q = this.mine[k]; if (!q || !q.l) return null;
    if (q.t === 'garage' && c.hp < 99 && !c.fuse) { const n = Math.ceil((100 - c.hp) / 4); return q.s >= n ? { text: tr`Reparieren · ${n} kg Schrott aus dem Lager`, fn: () => { q.s -= n; q.w = 0; c.hp = 100; g.syncCar(c); sfx.build(); g.fx.spark(c.x, 1.5, c.z, 40, 0x37ff9f, 5, .8); this.changed(); g.save(); } } : { text: tr`Zum Reparieren fehlen ${n - q.s} kg Schrott im Lager`, fn: () => sfx.bad() }; }
    if (q.t !== 'cars') return null; const no = this.no(c, q); if (no) return { text: no, fn: () => sfx.bad() }; const it = { ...sale(c), ...(!c.own && { hot: true }) }; return { text: tr`In den Laden stellen · bringt ${usd(this.worth(q, it))}`, fn: () => this.park(k, c, it) };
  }
  quest(c) { const Q = this.g.q; return !!Q.race || c === Q.loan || c === Q.prey || c === Q.a?.loan || c === Q.a?.st?.v; }
  no(c, q) { const g = this.g; if (q.b > 0) return tr('Hier wird noch gebaut'); if (!VEHICLES[c.type].price || VEHICLES[c.type].boat) return tr('Das kauft dir hier niemand ab'); if (this.quest(c)) return tr('Dieses Auto brauchst du gerade für deinen Auftrag'); if (c.fuse || !(c.hp > 0)) return tr('Das Auto ist Schrott'); if (!c.own && g.actors.stars) return tr('Häng erst die Polizei ab!'); if (q.s.length >= room(q)) return tr`Alles voll: ${room(q)} von ${room(q)} Plätzen. Bau den Laden aus!`; return null; }
  park(k, c, it) {
    const g = this.g, a = g.actors, q = this.mine[k]; if (this.no(c, q)) return; g.leave(true); a.drop(c); if (c.own) g.me.cars.splice(g.me.cars.indexOf(c.own), 1); else if (c.home) g.wreck.lost.push({ p: c.home, t: g.time + 90 }); else if (['city', 'van', 'sport', 'bike', 'limo'].includes(c.type)) for (let i = 0; i < 6; i++) { const n = a.addTraffic(c.type); if (dist(n.x, n.z, g.pl.x, g.pl.z) > 70) break; if (i < 5) a.drop(n); } // Nachschub im Verkehr
    q.s.push(it); sfx.cash(); g.fx.spark(LOTS[k], 1.5, FRONT, 40, 0xff3da5, 6, .8); g.ui.toast(tr`${VEHICLES[it.type].name} steht im Laden. ${q.s.length} von ${room(q)} Plätzen belegt.`, 'good'); this.changed(); Object.assign(g.pl, { x: LOTS[k], z: 142, y: 0, sy: 0, vy: 0, h: 0 }); g.yaw = 0; g.save();
  }
  // Auto aus der eigenen Garage einstellen
  bring(k, c) { const g = this.g, q = this.mine[k], v = g.actors.cars.find(a => a.own === c); if (v) g.syncCar(v); const no = this.no({ type: c.type, hp: c.hp, own: c, fuse: v?.fuse }, q) || v && this.quest(v) && tr('Dieses Auto brauchst du gerade für deinen Auftrag'); if (no) { g.ui.toast(no, 'bad'); return; } if (v) { if (g.car === v) g.leave(true); g.actors.drop(v); } g.me.cars.splice(g.me.cars.indexOf(c), 1); q.s.push(sale(c)); sfx.cash(); this.changed(); g.save(); }
  take(k, i) {
    const g = this.g, q = this.mine[k], it = q.s[i]; if (it === undefined) return; if (q.t === 'art') { if (g.me.bag.length >= bagSize(g.me)) { g.ui.toast(tr('Deine Tasche ist voll.'), 'bad'); return; } g.me.bag.push(it); }
    else { if (!it.hot && g.me.cars.length >= MAX_CARS) { g.ui.toast(tr('Deine Garage ist voll.'), 'bad'); return; } const c = sale(it); if (!it.hot) g.me.cars.push(c); const p = { x: LOTS[k], z: 143.4 }; g.world.col.push(p, 2, .5, 1.8); g.actors.cars.push(new Vehicle(g, c.type, c.color, p.x, p.z, Math.PI, { hp: c.hp, turbo: c.turbo, ram: c.ram, ...(it.hot ? { free: true } : { own: c }) })); g.ui.toast(tr`${VEHICLES[c.type].name} steht auf dem Hof`, 'good'); }
    q.s.splice(i, 1); if (!i) q.w = 0; sfx.click(); this.changed(); g.save();
  }
  store(k, i) { const q = this.mine[k], me = this.g.me; if (q.t === 'garage') { const n = Math.min(me.scrap, room(q) - q.s); if (n <= 0) return; me.scrap -= n; q.s += n; } else if (i === undefined) { const n = Math.max(0, room(q) - q.s.length); q.s.push(...me.bag.splice(0, n)); } else if (q.s.length < room(q)) q.s.push(...me.bag.splice(i, 1)); sfx.build(); this.changed(); this.g.save(); }
  scan(add) {
    const g = this.g; add({ x: BUILDER[0], z: BUILDER[1] }, 3.2, tr('Baumeister Bernd: Laden bauen lassen'), () => g.ui.builder(), -1);
    for (const s of this.sites) { if (Math.abs(s.x - g.pl.x) > 14) continue; const a = this.at(s.k); if (a && !a.own || s.S?.lost > .15) continue; add({ x: clamp(g.pl.x, s.x - 8, s.x + 8), z: clamp(g.pl.z, 142, 147.5) }, 2.4, a ? tr`${STORES[a.own.t].name} verwalten` : tr('Hier einen Laden bauen lassen'), () => g.ui.lot(s.k), 1); }
  }
}
