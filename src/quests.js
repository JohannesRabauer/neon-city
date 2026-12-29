// Missionen, Jobs, Rennen, Reviere, Arena, Ereignisse, Ziele. Immer höchstens eine Aktivität gleichzeitig.
import { tr } from './i18n.js';
import * as THREE from 'three';
import * as D from './data.js';
import { dist, clamp, wrapAngle, rng, isLand, onRoad, nearestNode, roadX, roadZ, blockX, blockZ, COLS, ROWS, VEHICLES, terrain, FLOOR } from './logic.js';
import { Vehicle } from './actors.js';
import { pose } from './cars.js';
import { makeFigure, makeVehicle, addRider, addHat, label, Geo, group } from './models.js';
import { sfx } from './audio.js';
import { usd } from './ui.js';

const rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const RIVAL = { car: [0, 18, 28, 37], boat: [0, 16, 20, 23], fly: [0, 21, 27, 31], foot: [0, 6.4, 7.6, 9] };

export class Quests {
  constructor(g) {
    this.g = g; this.a = null; this.prey = null; this.items = []; this.hearts = []; this.ev = null; this.evT = 55; this.combo = null; const s = g.scene, w = g.world;
    this.people = Object.entries(D.CONTACTS).map(([id, c]) => { const f = makeFigure(c.shirt, 0x27304f, id.length * 3), t = label(`${c.icon} ${c.name}`, '#fff', 'rgba(20,8,60,.8)'), m = new THREE.Mesh(new THREE.OctahedronGeometry(.32), new THREE.MeshBasicMaterial({ color: 0xffd84d })); if (id === 'katze') addHat(f, 'shades'); if (id === 'vex') addHat(f, 'mohawk'); f.position.set(c.at[0], .06, c.at[1]); t.position.set(c.at[0], 2.75, c.at[1]); m.position.set(c.at[0], 3.6, c.at[1]); s.add(f, t, m); return { id, c, f, m, t }; });
    this.gem = new THREE.OctahedronGeometry(.42); this.gemM = { item: new THREE.MeshBasicMaterial({ color: 0xffd84d }), chip: new THREE.MeshBasicMaterial({ color: 0xff3df2 }), heart: new THREE.MeshBasicMaterial({ color: 0xff3050 }) };
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1, .06, 6, 28), new THREE.MeshBasicMaterial({ color: 0x19f0ff })); this.ring2 = new THREE.Mesh(this.ring.geometry, new THREE.MeshBasicMaterial({ color: 0xff3df2, transparent: true, opacity: .45 })); this.ring.visible = this.ring2.visible = false; s.add(this.ring, this.ring2);
    this.flags = Object.entries(D.TURFS).map(([id, t]) => { const [x, z] = D.PLACES[t.at], q = new Geo(), e = new Geo(), e2 = new Geo(); q.box(0, 0, 0, .2, 6, .2, 0xffffff); e.box(0, 4.4, .9, .12, 1.4, 1.8, 0xff2050); e2.box(0, 4.4, .9, .12, 1.4, 1.8, 0x37ff9f); const m = group(q, null), red = group(new Geo(), e), green = group(new Geo(), e2); m.add(red, green); m.position.set(x, 0, z); s.add(m); return { id, t, x, z, red, green }; });
    this.makeChips(w);
  }
  makeChips(w) {
    const r = rng(1984), P = [], put = (x, y, z) => P.push([Math.round(x * 10) / 10, y, Math.round(z * 10) / 10]);
    const hs = w.buildings.filter(b => b.kind !== 'shop'); for (let i = 0; i < 14; i++) { const b = hs[(i * 5 + 2) % hs.length]; put(b.kind === 'villa' ? b.x + 8.8 : b.x, b.kind === 'villa' ? 5.6 : 6, b.z); }
    w.buildings.filter(b => b.kind === 'shop').slice(0, 10).forEach((b, i) => put(b.x + (i % 2 ? 7 : -7), 5.7, b.z + 2)); for (const k of ['isle1', 'isle2', 'isle3', 'isle4', 'nw', 'ne', 'west', 'east', 'light', 'pier']) put(D.PLACES[k][0] + 1.5, 1, D.PLACES[k][1] - 3);
    for (const [x, z] of [[-62, 208], [160, 235], [-160, 250], [118, 300], [-150, 420], [100, 440]]) put(x, -.2, z); while (P.length < 60) { const k = P.length % 3, x = k ? rand2(r, -235, 235) : rand2(r, -120, 70), z = k === 1 ? rand2(r, 156, 182) : k ? rand2(r, -145, -134) : rand2(r, 292, 412), q = { x, z }; if (isLand(x, z) && !w.col.push(q, 1, .5, 2)) put(x, 1, z); }
    for (const p of P) for (const c of w.col.query(p[0] - .5, p[2] - .5, p[0] + .5, p[2] + .5)) if (c.ramp !== undefined) p[1] = Math.max(p[1], w.col.ground(p[0], p[2], .1, 20) + 1); // nicht in Rampen verstecken
    for (const [x, z] of [[60, -432], [100, -400], [-100, -440], [-160, -500], [180, -500], [150, -262], [620, 150], [620, -150], [372, -104], [345, 120], [-500, -10], [-530, 48], [-620, -130], [-620, 170], [-350, 175], [405, 545], [480, 470], [270, 645], [525, 645]]) put(x, terrain(x, z) + 1, z); put(-520, FLOOR + 1.4, 140); P[70][1] = 19; P[75][1] = 27; // 20 weitere in den neuen Gebieten
    this.chips = P.map(([x, y, z], i) => { const m = new THREE.Mesh(this.gem, this.gemM.chip); m.position.set(x, y, z); m.visible = false; this.g.scene.add(m); return { i, x, y, z, m, S: y > 3 && Math.abs(x) < 240 && z > -150 ? w.buildings.find(b => Math.abs(b.x - x) < 14 && Math.abs(b.z - z) < 12)?.S : null }; });
  }
  place(p) { const { world, pl } = this.g; if (Array.isArray(p)) return { x: p[0], z: p[1] }; if (p.startsWith('shop:')) { const b = world.shops[p.slice(5)]; return { x: b.door.x, z: b.door.z + 1 }; } if (p.startsWith('rand')) { const [, a, b] = p.split(':').map(Number); return this.g.spot(a, b); } const q = D.PLACES[p]; return { x: q[0], z: q[1] }; }

  // --- Ablauf einer Aktivität ---
  run(a) {
    if (this.g.party.live && a.kind !== 'party') { this.g.ui.toast(tr('Erst nach der Runde.'), 'bad'); return false; }
    if (this.a) { this.g.ui.toast(tr('Beende zuerst deine laufende Aktivität (✕ oben).'), 'bad'); return false; }
    this.a = { i: -1, tier: 1, xp: 0, pay: 0, left: 0, ...a }; this.g.ui.banner(a.title, a.sub || ''); sfx.go(); this.next(); return true;
  }
  next() {
    const a = this.a; if (!a) return; this.cleanStep(); a.i++; const s = a.steps[a.i]; if (!s) { this.win(); return; } a.s = s; a.st = {}; if (s.time) a.left = s.time; else if (!a.clock) a.left = 0;
    const g = this.g; if (s.say) { g.ui.say(a.who || 'mira', s.say); this.next(); return; } if (s.go || s.at || s.kill) a.st.p = this.place(s.go || s.at || s.kill); if (s.npc) this.addNpc(s.npc, a.st.p);
    if (s.get) { for (let i = 0; i < s.get; i++) this.addItem(a.st.p, s.r || 14, i, s.get); } if (s.stars) g.crime(Math.max(0, s.stars - g.actors.stars), tr('Sie haben dich gesehen!'));
    if (s.steal) { const q = { ...a.st.p }; g.world.col.push(q, 2.4, .5, 1.6); const v = new Vehicle(g, s.steal, 0xff3df2, q.x, q.z, 0, { free: true }); g.actors.cars.push(v); a.st.v = v; a.st.p = v; }
    if (s.lose !== undefined && s.lose > g.actors.stars) g.crime(s.lose - g.actors.stars, 'Alarm!');
    if (s.chase) { const o = []; for (let i = 0; i <= COLS; i++) for (let j = 0; j <= ROWS; j++) { const d = dist(roadX(i), roadZ(j), g.pl.x, g.pl.z); if (d > 45 && d < 140) o.push([i, j, d]); } o.sort((x, y) => x[2] - y[2]); const [i, j] = o.length ? o[Math.min(o.length - 1, 2)] : [4, 5], v = new Vehicle(g, s.chase, 0x15152a, roadX(i), roadZ(j), 0); v.ai = { mode: 'flee', i, j, dx: 1, dz: 0, top: Math.min(30, 15 + a.tier * .75) }; g.actors.cars.push(v); this.prey = v; v.life = v.maxLife = s.hp; a.st.p = v; a.st.far = 0; g.ui.toast(tr('Ramme oder beschieße das Fahrzeug!'), 'bad'); }
    if (s.demo) { a.st.p = g.world.things.get(s.demo[0]); g.wreck.coll = 0; }
    if (s.rush) { a.score = 0; if (!g.car) a.loan = this.lend(s.rush); }
    if (s.race) this.beginRace(s.race, s.c, ok => (ok ? this.next() : this.fail(tr('Rennen verloren. Versuch es noch einmal!'))), s.mp, s.R);
    if (s.arena) { a.st.p = { x: 40, z: 340 }; a.wave = 0; a.earned = 0; } if (s.fires) a.st.list = Array.from({ length: s.fires }, () => { const p = g.spot(20, 170); return { ...p, hp: 1 }; });
  }
  lend(type) { const g = this.g, c = { type, color: 0xffd84d, hp: 100 }; g.callCar(c, true); const v = g.actors.cars.find(q => q.own === c); if (v) { v.own = null; v.free = true; g.car = v; g.yaw = v.h; } return v; }
  // Leihfahrzeug geht nach dem Auftrag zurück
  giveBack(a) { const g = this.g, v = a.loan; if (!v || !g.actors.cars.includes(v)) return; if (g.car === v) g.leave(true); g.actors.drop(v); }
  // Sichtbare Person am Ziel: Fahrgast, Patient oder VIP
  addNpc(k, p) { const g = this.g; let q = { x: p.x, z: p.z }; for (let R = 0; R < 14; R++) { const c = Array.from({ length: 12 }, (_, i) => ({ x: p.x + Math.cos(i * .5236) * R, z: p.z + Math.sin(i * .5236) * R })).find(c => isLand(c.x, c.z) && !onRoad(c.x, c.z, .8) && !g.world.col.push({ ...c }, .6, .5, 1.9)); if (c) { q = c; break; } } /* am Gehweg, nicht auf der Fahrbahn */ const o = new THREE.Group(), f = makeFigure({ taxi: 0x37c8ff, medic: 0xffffff, vip: 0x9b5cff }[k], 0x27304f, Math.floor(rand(0, 40))), t = label({ taxi: tr('🙋 Fahrgast'), medic: '🤕 Patient', vip: '⭐ VIP' }[k], '#fff', 'rgba(20,8,60,.8)'); if (k === 'medic') { f.userData.sit(); f.position.y = -.6; } if (k === 'vip') addHat(f, 'shades'); t.position.y = k === 'medic' ? 2.2 : 2.8; o.add(f, t); o.position.set(q.x, .06, q.z); g.scene.add(o); this.npc = { k, o, f }; }
  cleanStep() { const g = this.g; if (this.npc) { this.npc.o.removeFromParent(); this.npc = null; } for (const i of this.items) i.m.removeFromParent(); this.items = []; g.fight.clear('q'); if (this.prey) { const c = this.prey; this.prey = null; const k = g.actors.cars.indexOf(c); if (k >= 0 && c !== g.car) { g.actors.cars.splice(k, 1); c.mesh.removeFromParent(); } } this.endRace(); }
  addItem(p, r, i, n) { const g = this.g, a = i / n * 6.28 + rand(0, .6), q = { x: p.x + Math.cos(a) * r * rand(.35, 1), z: p.z + Math.sin(a) * r * rand(.35, 1) }; g.world.col.push(q, .9, .5, 2); if (!isLand(q.x, q.z)) { q.x = p.x + rand(-3, 3); q.z = p.z + rand(-3, 3); } const m = new THREE.Mesh(this.gem, this.gemM.item); m.position.set(q.x, 1, q.z); g.scene.add(m); this.items.push({ ...q, m }); }
  win() {
    const a = this.a, g = this.g; this.a = null; this.cleanStep(); this.giveBack(a); const pay = Math.round(a.pay * (1 + (g.me.skills.pay || 0) * .08)); g.show.moment({ kind: 'win', icon: a.icon || '🏆', title: a.winText || tr('GESCHAFFT!'), sub: a.title, lines: [pay && [tr('Lohn'), pay], a.xp && [tr('Erfahrung'), Math.round(a.xp), 'xp']].filter(Boolean) }); if (pay) g.earn(pay, true); if (a.xp) g.addXp(a.xp, true); a.onWin?.(); g.party.share(pay, a.xp); g.save();
  }
  fail(text, quiet) { const a = this.a; if (!a) return; this.a = null; this.cleanStep(); this.giveBack(a); if (!quiet) sfx.bad(); if (!quiet) this.g.ui.banner(text ? tr('GESCHEITERT') : tr('ABGEBROCHEN'), text || '', 'bad'); a.onFail?.(); this.evT = Math.max(this.evT, 25); }
  abort() { if (this.g.show.down) return; if (this.a) { if (this.a.s?.arena && this.a.earned) { this.arenaEnd(); return; } this.fail(''); } else if (this.g.way) this.g.way = null; else if (this.g.me.tut < D.TUTORIAL.length) { this.g.me.tut = 99; this.g.ui.toast(tr('Einführung beendet. Viel Spaß!')); } }
  onKO() { if (this.race?.mp) return; if (this.a?.s?.arena) this.arenaEnd(); else this.fail('', true); }
  hitPrey(n) { const v = this.prey; if (!v || v.life <= 0) return; v.life -= n; this.g.fx.spark(v.x, v.y + 1, v.z, 6, 0xffb45c, 6, .4); sfx.hit(); if (v.life <= 0) { this.g.fight.explode(v.x, 1, v.z, .1, 0, true); this.next(); } }

  // --- Ziel und Text für Anzeige ---
  target() {
    const a = this.a, g = this.g; if (a) { if (this.race) { const p = this.cp(); return p && { x: p[0], z: p[1], y: p[2] }; } if (this.items.length && dist(a.st.p.x, a.st.p.z, g.pl.x, g.pl.z) < 40) return this.items.reduce((b, i) => (dist(i.x, i.z, g.pl.x, g.pl.z) < dist(b.x, b.z, g.pl.x, g.pl.z) ? i : b)); if (a.st?.list) return a.st.list.filter(f => f.hp > 0).sort((p, q) => dist(p.x, p.z, g.pl.x, g.pl.z) - dist(q.x, q.z, g.pl.x, g.pl.z))[0]; return a.st?.p || null; }
    if (g.way) return g.way; const t = D.TUTORIAL[g.me.tut]; return t?.at ? this.place(t.at) : null;
  }
  text() {
    const a = this.a, g = this.g; if (!a) { const t = D.TUTORIAL[g.me.tut]; return g.way ? tr('Zur Markierung') : t ? `${g.me.tut + 1}/${D.TUTORIAL.length} ${t.t}` : ''; } const s = a.s, n = g.fight.list.filter(e => e.own === 'q').length; let t = s.t || a.title;
    if (this.race) { const r = this.race; t = `${r.mp ? '🏁' : tr`Platz ${this.rank()}/${r.rivals.length + 1}`} · ${Math.min(r.n, r.i)}/${r.n} · ${Math.max(0, r.t).toFixed(1)} s`; } else if (s.rush) t = tr`Schaden ${usd(Math.round(a.score || 0))} · ${D.LEAGUE[Math.min(3, 1 + a.goals.filter(q => a.score >= q).length)]} ab ${usd(a.goals[Math.min(2, a.goals.filter(q => a.score >= q).length)])}`; else if (s.demo) t += tr` · ${Math.min(100, Math.round(g.world.things.get(s.demo[0]).lost * 100))} von ${s.pct} %`; else if (s.arena) t = a.wave ? tr`Welle ${a.wave} · noch ${n}` : tr('Geh in die Volt-Arena'); else if (a.st.hold !== undefined) t += ` · ${Math.ceil(a.st.hold)} s`; else if (s.kill && a.st.w) t += tr` · Welle ${a.st.w}/${s.w.length} · noch ${n}`; else if (s.get) t += tr` · noch ${this.items.length}`; else if (s.fires) t += tr` · noch ${a.st.list.filter(f => f.hp > 0).length}`; else if (this.prey) t += ` · ${Math.max(0, Math.round(this.prey.life / this.prey.maxLife * 100))} %`; else if (s.lose !== undefined) t += tr(' · bleib außer Sicht');
    return t + (a.left > 0 ? ` · ⏱ ${Math.ceil(a.left)} s` : '');
  }
  prompt() {
    const g = this.g, { pl, me } = g, a = this.a, near = (x, z, r) => dist(x, z, pl.x, pl.z) < r && Math.abs(pl.y) < 4; if (a?.s?.hack && !this.hacking) return { text: tr`Hacken (${a.s.hack} Zeichen)`, fn: () => { this.hacking = true; g.ui.game('hack', { len: a.s.hack }, r => { this.hacking = false; if (this.a !== a) return; if (r.win) this.next(); else g.ui.toast(tr('Fehlgeschlagen. Versuch es noch einmal.'), 'bad'); }); } };
    const ug = g.under.offer(); if (ug) return ug; if (g.car) return null; for (const p of this.people) if (near(...p.c.at, 2.9)) return { text: tr`Mit ${p.c.name} sprechen`, fn: () => g.ui.contact(p.id) };
    if (a) return null; for (const f of this.flags) if (near(f.x, f.z, 4) && !me.turfs[f.id]) return { text: tr`Revier befreien (Stufe ${f.t.tier})`, fn: () => this.turf(f.id) };
    if (near(40, 340, 9)) return { text: tr('Arena-Kampf starten'), fn: () => this.arena() }; for (const [k, b] of Object.entries(D.BIZ)) if (near(...b.at, 3)) return { text: me.biz[k] ? tr`${b.name} verwalten` : tr`${b.name} kaufen`, fn: () => g.ui.biz(k) };
    if (near(94, 270, 3.4) || near(-109, 204.5, 3) || near(-25, 197, 0)) return { text: tr('Angeln'), fn: () => g.ui.fish() }; if (near(62, 254, 4) && !g.world.wheelS.razed) return { text: tr('Riesenrad fahren'), fn: () => { g.ride = { t: 0, i: null }; } }; if (near(84, 246, 3)) return { text: tr('STERNENFÄNGER spielen · 10 $'), fn: () => g.ui.play('stars') }; return null;
  }

  // --- Bildschleife ---
  update(dt) {
    const g = this.g, { pl, car, me } = g, a = this.a; for (const p of this.people) { const d = dist(p.c.at[0], p.c.at[1], pl.x, pl.z), n = me.miss[p.id] || 0, open = n < D.MISSIONS[p.id].length && this.level() >= p.c.lvl; p.f.visible = d < 110; p.t.visible = d < 45; p.m.visible = open && d < 160; p.m.rotation.y = g.time * 2; p.m.position.y = 3.6 + Math.sin(g.time * 3) * .15; if (d < 12) { p.f.rotation.y = Math.atan2(pl.x - p.c.at[0], pl.z - p.c.at[1]); } p.f.userData.pose(g.time * 2, .05); }
    for (const f of this.flags) { const own = !!me.turfs[f.id]; f.red.visible = !own; f.green.visible = own; f.red.rotation.y = f.green.rotation.y = Math.sin(g.time + f.x) * .4; }
    for (const c of this.chips) { const has = me.chips.includes(c.i); c.m.visible = !has && dist(c.x, c.z, pl.x, pl.z) < 90; if (c.m.visible) { const y = c.m.position.y = c.S?.razed ? 1.6 : c.y; c.m.rotation.y = g.time * 2.4; if (dist(c.x, c.z, pl.x, pl.z) < (car ? 2.8 : 1.6) && Math.abs(y - pl.y - 1) < 2.6) this.chip(c); } }
    for (const h of [...this.hearts]) { h.t -= dt; h.m.rotation.y = g.time * 3; if (dist(h.x, h.z, pl.x, pl.z) < 1.9 || h.t < 0) { if (h.t >= 0) { g.heal(22); sfx.pet(); } h.m.removeFromParent(); this.hearts.splice(this.hearts.indexOf(h), 1); } }
    for (const i of [...this.items]) { i.m.rotation.y = g.time * 2.5; if (dist(i.x, i.z, pl.x, pl.z) < (car ? 3 : 1.7) && Math.abs(pl.y - Math.max(0, terrain(i.x, i.z))) < 3) { i.m.removeFromParent(); this.items.splice(this.items.indexOf(i), 1); sfx.cash(); g.fx.spark(i.x, 1, i.z, 14, 0xffd84d, 5, .5); } }
    if (this.npc) { const { o, f, k } = this.npc; o.rotation.y = Math.atan2(pl.x - o.position.x, pl.z - o.position.z); if (k === 'taxi') f.userData.arm.rotation.x = -2.7 + Math.sin(g.time * 7) * .35; }
    if (this.race) this.raceStep(dt); if (a) this.step(dt, a); else { this.events(dt); this.tutorial(); } this.goals();
  }
  step(dt, a) {
    const g = this.g, { pl, car } = g, s = a.s, st = a.st; if (!s || this.a !== a) return; if (s.rush && a.left <= dt) { this.rushEnd(a); return; } if (a.left > 0 && (a.left -= dt) <= 0) { this.fail(tr('Die Zeit ist abgelaufen.')); return; } const at = (r, y = 5) => dist(st.p.x, st.p.z, pl.x, pl.z) < r && Math.abs(pl.y - Math.max(0, terrain(st.p.x, st.p.z))) < y;
    if (s.demo) { const S = g.world.things.get(s.demo[0]); if (S.lost * 100 >= s.pct) { const cut = Math.min(a.pay * .6, g.wreck.coll * .04); if (cut > 5) { a.pay -= cut; g.ui.toast(tr`Schaden an Nachbarn: ${usd(Math.round(cut))} weniger Lohn`, 'bad'); } g.fx.firework(S.x, S.z, 12); this.next(); } }
    else if (s.go) { if (at(7.5) && (!car || Math.abs(car.v) < 12)) { if (s.veh && !car) { if (!st.hint) { st.hint = 1; g.ui.toast(tr('Du brauchst dafür ein Fahrzeug.'), 'bad'); } } else { sfx.pet(); g.fx.spark(st.p.x, 1, st.p.z, 30, 0x37ff9f, 7, .7); this.next(); } } }
    else if (s.get) { if (!this.items.length) this.next(); } else if (s.steal) { if (car === st.v) { if (s.loan) a.loan = car; this.next(); } else if (!g.actors.cars.includes(st.v)) this.fail(tr('Das Fahrzeug ist weg.')); }
    else if (s.lose !== undefined) { if (!g.actors.stars) this.next(); } else if (s.chase) { const d = dist(this.prey.x, this.prey.z, pl.x, pl.z); st.far = d > 170 ? st.far + dt : 0; if (st.far > 18) this.fail(tr('Das Ziel ist entkommen.')); }
    else if (s.kill) { const n = g.fight.list.some(e => e.own === 'q'); if (!st.w) { if (at(24, 30)) this.wave(a, st.w = 1); } else if (!n) { if (st.w >= s.w.length) this.next(); else { st.gap = (st.gap || 0) + dt; if (st.gap > 1.8) { st.gap = 0; this.wave(a, ++st.w); } } } else if (!at(95, 200)) { g.fight.clear('q'); st.w--; g.ui.toast(tr('Zu weit weg. Komm zurück!'), 'bad'); if (st.w < 0) st.w = 0; } }
    else if (s.hold) { if (st.hold === undefined) { if (at(20)) { st.hold = s.hold; st.next = 0; g.ui.toast(tr('Halte die Stellung!'), 'bad'); } } else if (at(45, 40)) { st.hold -= dt; if ((st.next -= dt) < 0 && g.fight.list.length < 3 + Math.min(6, a.tier / 2)) { st.next = Math.max(2, 6 - a.tier * .25); this.enemy(pick(s.w), st.p, a.tier); } if (st.hold <= 0) this.next(); } else { st.out = (st.out || 0) + dt; if (st.out > 10) this.fail(tr('Du hast den Ort verlassen.')); } }
    else if (s.arena) { if (!a.wave) { if (at(13)) { a.wave = 1; this.arenaSpawn(a); } } else if (!at(27, 30)) { this.arenaEnd(); } else if (!g.fight.list.some(e => e.own === 'q')) { st.gap = (st.gap || 0) + dt; if (st.gap > 2.6) { st.gap = 0; const p = 60 + a.wave * 45; a.earned += p; g.me.money += p; g.addXp(25 + a.wave * 14, true); g.heal(30); g.me.arena = Math.max(g.me.arena, a.wave); a.wave++; this.arenaSpawn(a); } } }
    else if (s.fires) { for (const f of st.list) { if (f.hp <= 0) continue; if (dist(f.x, f.z, pl.x, pl.z) < 90) { g.fx.spark(f.x + rand(-1.4, 1.4), rand(.2, 1.6), f.z + rand(-1.4, 1.4), 2, pick([0xff5c1a, 0xffb02a]), 4, .8, -3); } if (dist(f.x, f.z, pl.x, pl.z) < 6 && !car) { f.hp -= dt / 2.4; g.fx.spark(pl.x, pl.y + 1.3, pl.z, 1, 0x7fd8ff, 5, .5); if (f.hp <= 0) { sfx.splash(); g.fx.spark(f.x, 1, f.z, 40, 0x9be8ff, 7, .8); a.left += 9; } } } if (st.list.every(f => f.hp <= 0)) this.next(); }
  }
  rushEnd(a) { const g = this.g, s = a.score, m = a.goals.filter(q => s >= q).length; g.me.hi.rush = Math.max(g.me.hi.rush || 0, Math.round(s)); if (!m) { this.fail(tr`${usd(Math.round(s))} Schaden. Für Bronze brauchst du ${usd(a.goals[0])}.`); return; } a.pay *= [0, 1, 1.8, 3][m]; a.xp *= [0, 1, 1.4, 2][m]; a.winText = tr`${D.LEAGUE[m].toUpperCase()}: ${usd(Math.round(s))} SCHADEN`; this.next(); }
  enemy(k, p, tier) { const a = rand(0, 6.28), r = rand(9, 15), e = this.g.fight.spawn(k, p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, tier, { own: 'q' }); return e; }
  wave(a, n) { const w = a.s.w[n - 1]; for (let i = 0; i < w.length; i += 2) for (let k = 0; k < w[i + 1]; k++) this.enemy(w[i], a.st.p, a.tier); sfx.alarm(); if (n > 1) this.g.ui.toast(w.includes('boss') ? tr('Der Boss kommt!') : tr`Welle ${n}`, 'bad'); }

  // --- Missionen ---
  level() { return this.g.level.l; }
  mission(id) { const g = this.g, n = g.me.miss[id] || 0, m = D.MISSIONS[id][n]; if (!m) return; return this.run({ kind: 'mission', who: id, title: m.t, sub: D.CONTACTS[id].name, steps: m.s, tier: m.tier, pay: m.pay, xp: m.xp, winText: tr('MISSION GESCHAFFT'), onWin: () => { g.me.miss[id] = n + 1; if (m.gift && !g.me.hats.includes(m.gift)) { g.me.hats.push(m.gift); g.ui.toast(tr`Neu im STYLE-SHOP: ${D.HATS[m.gift][0]}`, 'good'); } if (m.finale) g.finale(); } }); }
  // --- Jobs ---
  job(k, mul = 1) {
    const g = this.g, n = g.me.stats['job_' + k] || 0, r = D.jobRank(n), J = D.JOBS[k], base = (70 + r * 34) * mul, far = 90 + r * 14; let steps, goals, time = 0, f = 1; const v = p => ({ x: p.x, z: p.z }), at = p => [p.x, p.z];
    if (k === 'parcel') { steps = Array.from({ length: 1 + (r > 3) + (r > 7) }, (_, i) => ({ go: `rand:55:${far + 40}`, t: tr`Paket ${i + 1} zustellen` })); f = steps.length * 1.1; }
    if (k === 'taxi') { steps = [{ go: 'rand:25:110', veh: 1, npc: 'taxi', t: tr('Hol den Fahrgast ab') }, { go: `rand:80:${far + 90}`, veh: 1, t: tr('Bring den Fahrgast ans Ziel'), time: r > 3 ? 75 - r * 2 : 0 }]; f = 1.7; }
    if (k === 'express') { steps = [{ go: `rand:90:${far + 60}`, t: tr('Eilpaket zustellen'), time: Math.round(56 - r * 2) }]; if (r > 4) steps.push({ go: `rand:90:${far + 60}`, t: tr('Zweites Eilpaket'), time: Math.round(56 - r * 2) }); f = 1.7 * steps.length; }
    if (k === 'medic') { steps = Array.from({ length: Math.min(5, 1 + Math.ceil(r / 2)) }, (_, i) => ({ go: 'rand:25:120', veh: 1, npc: 'medic', t: tr`Patient ${i + 1} einsammeln` })); steps.push({ go: 'shop:clinic', veh: 1, t: tr('Ab in die KLINIK!') }); time = 75 + steps.length * 32 - r * 7; f = steps.length * 1.05; }
    if (k === 'fire') { steps = [{ fires: 2 + Math.ceil(r / 2), t: tr('Brände löschen (danebenstellen)') }]; time = 100 + r * 9; f = 1.6 + r * .42; }
    if (k === 'bounty') { steps = [{ chase: r > 6 ? 'sport' : r > 3 ? 'limo' : 'city', hp: 90 + r * 60, t: tr('Stoppe den Flüchtigen') }]; if (r > 4) steps.push({ kill: 'rand:30:110', w: [['grunt', 2, 'gunner', r >> 1]], t: tr('Nimm die Komplizen fest') }); f = 2.4; }
    if (k === 'guard') { steps = [{ hold: 40 + r * 5, npc: 'vip', at: 'rand:20:90', w: ['grunt', 'gunner', ...(r > 4 ? ['ninja'] : []), ...(r > 7 ? ['heavy'] : [])], t: tr('Beschütze den VIP') }]; f = 2.7; }
    if (k === 'demo') {
      const all = [...g.world.things.values()].filter(S => S.kind === 'tower' && S.lost < .05).map(S => ({ S, d: dist(S.x, S.z, g.pl.x, g.pl.z) })).filter(q => q.d > 45).sort((p, q) => p.d - q.d), fit = all.filter(q => q.S.h < 32 + r * 6); steps = [];
      for (const { S } of (fit.length > 2 ? fit : all).sort((p, q) => p.d - q.d + rand(-60, 60)).slice(0, r > 5 ? 2 : 1)) { if (!steps.length) { const n = nearestNode(S.x, S.z); steps.push({ steal: 'dozer', loan: 1, at: [roadX(n.i) + 3, roadZ(n.j) + 9 * (n.j > 2 ? -1 : 1)], t: tr('Steig in den Bulldozer') }); } steps.push({ demo: [S.id], pct: 100, time: Math.round(170 - r * 8), t: tr('Reiß das markierte Hochhaus ein') }); }
      f = 3 * (steps.length - 1);
    }
    if (k === 'rush') { const q = Math.round(6000 * 1.22 ** (r - 1) / 100) * 100; goals = [q, q * 2.5, q * 6]; steps = [{ rush: r > 3 ? 'truck' : 'van', time: 60, t: tr('Mach alles kaputt!') }]; f = 1.3; }
    // Der VIP und Zufallsorte bleiben je Schritt fest, weil place() nur einmal aufgerufen wird.
    return this.run({ kind: 'job', title: J.name, sub: tr`Rang ${r}`, steps, goals, tier: r + 1, clock: !!time, left: time, pay: Math.round(base * f / 5) * 5, xp: 28 + r * 22 * f * .6, winText: tr('JOB ERLEDIGT'), onWin: () => { g.stat('job_' + k, 1); g.stat('jobs', 1); g.me.rep++; const q = D.jobRank(n + 1); if (q > r) g.ui.toast(tr`${J.name}: Rang ${q}! Mehr Lohn, mehr Herausforderung.`, 'good'); } });
  }
  turf(id) { const g = this.g, t = D.TURFS[id]; return this.run({ kind: 'turf', title: t.name, sub: tr('Befreie das Revier'), tier: t.tier, steps: [{ kill: t.at, w: D.turfWaves(t.tier), t: tr('Besiege die Bande') }], pay: 250 + t.tier * 260, xp: 150 + t.tier * 110, winText: tr('REVIER BEFREIT'), onWin: () => { g.me.turfs[id] = 1; g.me.rep += 5; g.ui.toast(tr`${t.name} zahlt dir jetzt ${usd(this.turfPay(id))} pro Minute`, 'good'); } }); }
  turfPay(id) { return 20 + D.TURFS[id].tier * 28; }
  arena() { return this.run({ kind: 'arena', title: tr('VOLT-ARENA'), sub: tr`Rekord: Welle ${this.g.me.arena}`, steps: [{ arena: 1, t: 'Arena' }] }); }
  arenaSpawn(a) { const w = D.arenaWave(a.wave), t = 1 + a.wave * .55; for (let i = 0; i < w.length; i += 2) for (let k = 0; k < w[i + 1]; k++) { const e = this.enemy(w[i], { x: 40, z: 340 }, t), d = dist(e.x, e.z, 40, 340); if (d > 16) { e.x = 40 + (e.x - 40) / d * 15; e.z = 340 + (e.z - 340) / d * 15; } } this.g.ui.banner(tr`WELLE ${a.wave}`, w.includes('boss') ? 'Boss!' : ''); sfx.alarm(); }
  arenaEnd() { const a = this.a, g = this.g; this.a = null; this.cleanStep(); const w = Math.max(0, a.wave - 1); g.ui.banner(tr('ARENA BEENDET'), tr`${w} Wellen geschafft · ${usd(a.earned)} verdient · Rekord ${g.me.arena}`, w ? 'good' : 'bad'); }

  // --- Bankcoup ---
  heist() { const g = this.g, n = g.me.stats.heist || 0, l = Math.min(10, 4 + n); return this.run({ kind: 'heist', title: tr('BANKCOUP'), sub: tr`Schwierigkeit ${n + 1}`, who: 'katze', tier: 5 + n * 2, steps: [{ hack: l, t: tr('Knacke den Tresor') }, { get: 4 + Math.min(6, n), at: [-50, -90], r: 4, t: tr('Pack das Geld ein') }, { lose: Math.min(5, 3 + (n >> 1)), t: tr('Häng die Polizei ab') }, { go: pick(['harbor', 'light', 'west', 'nw']), t: tr('Bring die Beute ins Versteck') }], pay: 3500 + n * 1500, xp: 500 + n * 160, winText: tr('COUP GELUNGEN'), onWin: () => { g.stat('heist', 1); g.me.rep -= 8; g.heistT = g.time + 420; }, onFail: () => { g.heistT = g.time + 120; } }); }

  // --- Rennen ---
  startRace(id, c) { const r = D.RACES[id]; return this.run({ kind: 'race', title: r.name.toUpperCase(), sub: tr`${D.LEAGUE[c]}-Liga`, steps: [{ race: id, c, t: r.name }], tier: 1, pay: D.racePrize(r, c), xp: 60 + r.lvl * 16 * c, winText: tr('SIEG!'), onWin: () => { const g = this.g; g.fx.firework(g.pl.x, g.pl.z, 14); } }); }
  beginRace(id, c, cb, mp, own_) {
    const g = this.g, R = own_ || D.RACES[id], deep = !!R.deep, P = []; for (let l = 0; l < R.laps; l++) P.push(...R.pts.slice(l ? 1 : 0)); if (g.building) g.toggleBuild(); const [x, z, y = 0] = P[0], h = Math.atan2(P[1][0] - x, P[1][1] - z); g.actors.clear(); if (g.car && (mp !== undefined || R.kind === 'foot' || !this.fits(g.car, R.kind))) g.leave(true);
    if (R.kind !== 'foot' && !g.car) { const t = { car: ['', 'city', 'sport', 'sport'][c], boat: c > 1 ? 'boat' : 'jet', fly: 'flyer' }[R.kind], own = g.me.cars.filter(q => q.hp > 0 && this.fits({ spec: VEHICLES[q.type], type: q.type }, R.kind)).sort((p, q) => VEHICLES[q.type].max - VEHICLES[p.type].max)[0]; if (this.loan && this.loan !== g.car) g.actors.drop(this.loan); if (own && mp === undefined && VEHICLES[own.type].max >= VEHICLES[t].max) { g.callCar(own, true); g.car = g.actors.cars.find(v => v.own === own); } else { const v = new Vehicle(g, t, 0xff3df2, x, z, h, { free: true, turbo: c > 2 }); g.actors.cars.push(v); this.loan = v; g.car = v; } g.car.ai = null; }
    const low = deep ? g.under.dive(P) : 0;
    if (g.car) Object.assign(g.car, { x, z, y: R.kind === 'fly' ? y : R.kind === 'boat' ? -.95 : deep ? low : terrain(x, z), h, mh: h, v: 0, vy: 0, hp: Math.max(60, g.car.hp), stun: 0 }); else Object.assign(g.pl, { x, z, y: 0, sy: 0, vy: 0, h }); g.yaw = h; g.pitch = .26; g.nitro = 1; g.lock = true;
    for (const v of [...g.actors.cars]) if (v !== g.car && v.ai?.mode === 'traffic' && dist(v.x, v.z, x, z) < 45) g.actors.relocate(v);
    if (mp !== undefined) { const s = (mp % 3 - 1) * 3.4, b = Math.floor(mp / 3) * 6; g.car.x += Math.cos(h) * s - Math.sin(h) * b; g.car.z += -Math.sin(h) * s - Math.cos(h) * b; }
    const rivals = Array.from({ length: mp !== undefined ? 0 : deep ? 3 : 4 }, (_, i) => { const side = (i % 2 ? 1 : -1) * (R.kind === 'boat' ? 6 : 3.4), back = 6 + (i >> 1) * 7, col = [0x19f0ff, 0xffd84d, 0x37ff9f, 0xff5c3a][i], type = R.kind === 'foot' ? null : deep ? [R.car, 'city', 'sport'][i ? c > 1 ? 2 : 1 : 0] : { car: ['', 'city', 'sport', 'hyper'][c], boat: c > 1 ? 'boat' : 'jet', fly: 'flyer' }[R.kind], m = type ? makeVehicle(type, deep && !i ? R.color : col) : makeFigure(col, 0x15152a, i * 3); if (R.kind === 'boat') addRider(m, c > 1 ? 'boat' : 'jet', col, i * 3); if (type === 'bike') addRider(m, type, col, i * 3); if (deep && !i) { const t = label(`👑 ${R.who}`, '#fff', 'rgba(60,20,110,.85)', .8); t.position.y = 3.3; m.add(t); } g.scene.add(m); return { m, type, x: x - Math.sin(h) * back + Math.cos(h) * side, z: z - Math.cos(h) * back - Math.sin(h) * side, y: R.kind === 'fly' ? y : R.kind === 'boat' ? -.95 : low, h, v: 0, i: 1, off: side * .55, skill: 1 - i * (deep ? .06 : .035), ph: 0, done: 0 }; });
    this.race = { mp: mp !== undefined, id, c, R, P, n: P.length - 1, i: 1, t: -3.4, rivals, cb, rad: R.rad || { car: 10, boat: 15, fly: 14, foot: 5 }[R.kind], tick: 4 };
  }
  fits(v, k) { return k === 'car' ? !v.spec.boat && !v.spec.fly : k === 'boat' ? !!v.spec.boat : !!v.spec.fly; }
  cp(o = 0) { const r = this.race; return r?.P[r.i + o]; }
  rank() { const r = this.race, { pl } = this.g, my = r.i * 1e4 - dist(pl.x, pl.z, ...(r.P[r.i] || r.P[r.n]).slice(0, 2)); return 1 + r.rivals.filter(q => q.done || q.i * 1e4 - dist(q.x, q.z, ...(r.P[q.i] || r.P[r.n]).slice(0, 2)) > my).length; }
  raceStep(dt) {
    const r = this.race, g = this.g, { pl } = g; r.t += dt; const k = Math.ceil(-r.t); if (r.t < 0) { if (k < r.tick && k <= 3) { r.tick = k; g.ui.banner(String(k), '', 'count'); sfx.tick(); } } else if (g.lock) { g.lock = false; g.ui.banner(tr('LOS!'), '', 'count'); sfx.go(); }
    const show = (m, p) => { m.visible = !!p; if (!p) return; const s = r.rad * .8; m.position.set(p[0], r.R.kind === 'fly' ? p[2] : (r.R.kind === 'foot' ? 1.4 : 3) + (g.deep || Math.max(0, terrain(p[0], p[1]))), p[1]); m.scale.setScalar(s); const q = r.P[Math.max(0, r.P.indexOf(p) - 1)]; m.rotation.y = Math.atan2(p[0] - q[0], p[1] - q[1]); }; show(this.ring, this.cp()); show(this.ring2, this.cp(1));
    if (r.t > 0) for (const q of r.rivals) {
      const p = r.P[q.i]; if (!p) { q.v *= 1 - dt; continue; } const nx = r.P[Math.min(r.n, q.i + 1)], d = dist(q.x, q.z, p[0], p[1]), a = Math.atan2(p[0] - q.x, p[1] - q.z), turn = Math.abs(wrapAngle(Math.atan2(nx[0] - p[0], nx[1] - p[1]) - a)), gap = (r.i - q.i) * 60, base = (r.R.v || RIVAL[r.R.kind][r.c]) * (r.R.k || 1) * (r.R.kind === 'foot' ? 1 : 1 + Math.min(.35, dist(...r.P[q.i - 1].slice(0, 2), p[0], p[1]) / 1200)) * q.skill * (1 + r.R.lvl * .004) * clamp(1 + gap * .0016, .86, 1.12), slow = r.R.kind === 'foot' ? 1 : clamp(1 - turn * .42, .42, 1), top = d < base * 1.1 ? base * (slow + (1 - slow) * d / (base * 1.1)) : base;
      q.v += clamp(top - q.v, -30 * dt, (r.R.kind === 'foot' ? 14 : 9 + r.c * 2) * dt); q.h += wrapAngle(a - q.h) * Math.min(1, 5 * dt); q.x += Math.sin(a) * q.v * dt; q.z += Math.cos(a) * q.v * dt; if (r.R.kind === 'fly') q.y += (p[2] - q.y) * Math.min(1, dt * .9); else if (r.R.kind === 'car') q.y += ((g.deep ? g.world.col.ground(q.x, q.z, .3, q.y + 1.2) : Math.max(0, terrain(q.x, q.z))) - q.y) * Math.min(1, dt * 12); if (d < 4) { q.i++; if (q.i > r.n) { q.done = r.t; } } q.ph += q.v * dt * 2.4;
    }
    for (const q of r.rivals) { const s = r.R.kind === 'foot' ? q.off * .4 : q.off, X = q.x + Math.cos(q.h) * s, Z = q.z - Math.sin(q.h) * s; if (q.type) pose(q.m, q.type, X, q.y, Z, q.h, g.time + q.off, { dt }); else { q.m.position.set(X, q.y + .06, Z); q.m.rotation.y = q.h; } if (r.R.kind === 'foot') q.m.userData.pose(q.ph, r.t > 0 && !q.done ? 1 : 0); q.m.visible = !(q.done && r.t - q.done > 4); if (g.car && r.t > 0 && Math.abs(g.car.y - q.y) < 2 && dist(X, Z, g.car.x, g.car.z) < 2.6) { const b = Math.atan2(g.car.x - X, g.car.z - Z); g.car.x += Math.sin(b) * 3 * dt; g.car.z += Math.cos(b) * 3 * dt; if (g.deep && !g.car.crash) { const f = Math.abs(g.car.v - q.v); g.car.crash = .7; g.car.from(X - g.car.x, Z - g.car.z); sfx.crash(); g.hurtCar(1.5 + f * .3); q.v *= .86; g.fx.spark((X + g.car.x) / 2, q.y + .8, (Z + g.car.z) / 2, 20, 0xffd08a, 7, .5); } } }
    const p = this.cp(); if (r.t > 0 && p && dist(p[0], p[1], pl.x, pl.z) < r.rad && (r.R.kind !== 'fly' || Math.abs(pl.y - p[2]) < 9)) { r.i++; sfx.tick(); g.fx.spark(p[0], pl.y + 2, p[1], 26, 0x19f0ff, 9, .6); g.nitro = Math.min(1, g.nitro + .22); if (r.i > r.n) this.finish(); }
    if (r === this.race && r.R.kind !== 'foot' && !g.car && r.t > 0) { r.out = (r.out || 0) + dt; if (r.out > 12) this.fail(tr('Fahrzeug verlassen')); } else r.out = 0;
  }
  finish() {
    if (this.race.R.deep) { const r = this.race, pos = 1 + r.rivals.filter(q => q.done).length; this.g.under.result(pos, r.t); this.endRace(); if (pos === 1) r.cb(true); else this.fail(tr`Platz ${pos}. Der Einsatz ist weg.`); return; }
    if (this.race.mp) { const t = this.race.t; this.endRace(); this.a = null; this.g.party.raceDone(t); return; } const r = this.race, g = this.g, pos = 1 + r.rivals.filter(q => q.done).length, best = g.me.best[r.id]; if (!best || r.t < best) g.me.best[r.id] = Math.round(r.t * 10) / 10; const cb = r.cb, a = this.a; this.endRace(); if (pos === 1) { g.stat('wins', 1); g.me.races[r.id] = Math.max(g.me.races[r.id] || 0, r.c); cb(true); } else if (a.kind === 'race') { const pay = Math.round(D.racePrize(r.R, r.c) * [0, 0, .35, .2, .1, .05][pos]); g.earn(pay, true); g.addXp(30 + r.R.lvl * 4); this.fail(tr`Platz ${pos}. Trostpreis ${usd(pay)}`); } else cb(false); }
  endRace() { const r = this.race; this.g.lock = false; if (!r) return; r.rivals.forEach(q => q.m.removeFromParent()); this.race = null; this.ring.visible = this.ring2.visible = false; if (r.R.deep) this.g.under.surface(); }

  // --- Stadtereignisse ---
  events(dt) {
    const g = this.g, { pl, me } = g; if (this.ev) { const e = this.ev; e.ttl -= dt; if (g.time % .5 < dt) g.fx.spark(e.x, rand(1, 9), e.z, 6, 0xffd84d, 3, 1, -2); if (e.ttl < 0) { this.ev = null; this.evT = rand(50, 90); } else if (dist(e.x, e.z, pl.x, pl.z) < 20 && pl.y < 8) { this.ev = null; this.evT = rand(70, 120); this.run(e.run); } return; }
    if (g.actors.stars || me.tut < 4 || !g.actors.onGrid() || (this.evT -= dt) > 0) return; const l = this.level(), o = []; for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) for (const s of [-1, 1]) { const x = blockX(c) + 17.6 * s, z = blockZ(r) + 17.6, d = dist(x, z, pl.x, pl.z); if (d > 50 && d < 130) o.push([x, z]); } if (!o.length) return; const at = pick(o), t = Math.max(1, Math.min(20, Math.round(l * .55))), pay = 160 + l * 60, xp = 60 + l * 16;
    const list = [[tr('Überfall!'), tr('Räuber bedrohen Passanten'), [{ kill: at, w: [['grunt', 2 + (l >> 3), ...(l > 5 ? ['gunner', 1 + (l >> 4)] : [])]], t: tr('Vertreibe die Räuber') }]], [tr('Geldregen'), tr('Ein Transporter hat seine Ladung verloren'), [{ get: 14, at, r: 11, time: 26, t: tr('Schnapp dir das Geld') }]], [tr('Versorgungskiste'), tr('Alle wollen sie haben'), [{ kill: at, w: [['grunt', 2], ['grunt', 1, 'drone', 1 + (l >> 3)]], t: tr('Sichere die Kiste') }, { get: 3, at, r: 3, t: tr('Plündere die Kiste') }]], [tr('Verletzter Passant'), tr('Jemand braucht Hilfe'), [{ go: at, t: tr('Hilf dem Passanten') }, { go: 'shop:clinic', t: tr('Bring ihn in die KLINIK'), time: 100 }]], [tr('Meteoritensplitter'), tr('Prof. Quark zahlt gut dafür'), [{ get: 7, at, r: 12, t: tr('Sammle die Splitter') }]], [tr('Fluchtfahrzeug'), tr('Die Polizei bittet um Hilfe'), [{ go: at, t: tr('Nimm die Spur auf') }, { chase: 'sport', hp: 80 + l * 18, t: tr('Stoppe den Flüchtigen') }]]];
    if (l > 8) list.push([tr('Bandenboss gesichtet'), tr('Ein großer Fisch'), [{ kill: at, w: [['boss', 1, 'grunt', 2 + (l >> 3)]], t: tr('Besiege den Boss') }]]); const owned = Object.keys(me.turfs); if (owned.length && Math.random() < .3) { const id = pick(owned), T = D.TURFS[id], p = D.PLACES[T.at]; list.length = 0; list.push([tr`${T.name} wird angegriffen!`, tr('Verteidige dein Revier'), [{ kill: p, w: D.turfWaves(Math.max(2, Math.min(20, l * .6))).slice(0, 3), t: tr('Verteidige dein Revier') }]]); at[0] = p[0]; at[1] = p[1]; }
    const [title, sub, steps] = pick(list); this.ev = { x: at[0], z: at[1], ttl: 100, title, run: { kind: 'event', title, sub, steps, tier: t, pay, xp, onWin: () => { g.stat('event', 1); me.rep += 2; } } }; sfx.alarm(); g.ui.toast(tr`⚡ ${title} ${sub}. Siehe Karte!`, 'good');
  }
  heart(x, z) { const m = new THREE.Mesh(this.gem, this.gemM.heart); m.position.set(x, .9, z); this.g.scene.add(m); this.hearts.push({ x, z, m, t: 25 }); }
  chip(c) { const g = this.g; g.me.chips.push(c.i); c.m.visible = false; const n = g.me.chips.length; g.fx.spark(c.x, c.y, c.z, 50, 0xff3df2, 9, .9); sfx.level(); g.addXp(60 + n * 6); g.earn(100 + n * 20, true); g.ui.toast(tr`Neon-Chip ${n}/80`, 'good'); if (n % 10 === 0) { g.earn(n * 250); g.ui.banner(`${n} CHIPS`, 'Bonus!', 'good'); } }
  // --- laufende Ziele ---
  goals() {
    const g = this.g, me = g.me, l = this.level(); while (me.goals.length < 3) { const o = D.GOALS.filter(q => !me.goals.some(x => x.k === q[0]) && (q[0] !== 'ko' || l > 1) && (q[0] !== 'loot' || l > 2) && (q[0] !== 'razed' || l > 5)); const [k, , n, inc] = pick(o); me.goals.push({ k, n: Math.max(1, Math.round(n * (1 + inc * (l - 1) / Math.max(1, n < 10 ? 1 : n / 10)))), b: me.stats[k] || 0 }); }
    me.goals.forEach((q, i) => { if ((me.stats[q.k] || 0) - q.b >= q.n) { const r = D.goalReward(l); me.goals.splice(i, 1); g.earn(r.money, true); g.addXp(r.xp); g.ui.toast(tr`🎯 Ziel erreicht: +${usd(r.money)}`, 'good'); } });
  }
  tutorial() {
    const g = this.g, me = g.me, t = D.TUTORIAL[me.tut]; if (!t) return; const p = t.at && this.place(t.at), ok = t.test === 'car' ? !!g.car : t.test === 'mission' ? (me.miss.mira || 0) > 0 : t.test === 'weapon' ? Object.keys(me.weapons).length > 1 : t.test === 'level' ? this.level() >= 3 : t.test === 'skill' ? Object.keys(me.skills).length > 0 : dist(p.x, p.z, g.pl.x, g.pl.z) < t.r; if (!ok) return;
    me.tut++; g.earn(t.pay); g.addXp(35); if (me.tut === D.TUTORIAL.length) { me.tut = 99; g.ui.banner(tr('DIE STADT GEHÖRT DIR'), tr('Missionen, Rennen, Reviere, Firmen: du entscheidest'), 'good'); }
  }
  // Gesamtfortschritt in Prozent
  progress() {
    const me = this.g.me, s = o => Object.values(o).reduce((a, b) => a + b, 0), f = [[s(me.miss), D.MISSION_COUNT], [s(me.races), Object.keys(D.RACES).length * 3], [Object.keys(me.turfs).length, Object.keys(D.TURFS).length], [s(me.biz), 100], [me.chips.length, 80], [s(me.ach), Object.keys(D.ACH).length * 3], [this.level() - 1, 49], [s(this.g.world.levels), 42], [Object.keys(me.fish).length, D.FISH.length], [Math.min(30, me.arena), 30], [s(me.weapons) - 1, 29]];
    return { list: f, pct: f.reduce((a, [x, y]) => a + Math.min(1, x / y), 0) / f.length * 100 };
  }
}
const rand2 = (r, a, b) => a + r() * (b - a);
