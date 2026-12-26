// Zusammen Chaos machen: Team-Chaos im freien Spiel, Abriss-Party und Abrissliste als Team, dazu Runden gegeneinander. Der Gastgeber zählt, alle zeigen denselben Stand.
// Der komplette Stand geht regelmäßig an alle, deshalb kann nach einem Umzug jeder die Runde fortführen.
import { tr } from './i18n.js';
import * as THREE from 'three';
import * as D from './data.js';
import { MODES, dist, isLand, onRoad, smashGoal, chaosGoal, clamp, terrain, dry } from './logic.js';
import { addHat } from './models.js';
import { FLAG } from './wire.js';
import { COOP, Stage, point, unit } from './coop.js';
import { sfx } from './audio.js';
import { usd } from './ui.js';

const DONE = 5e6, SPOTS = ['plaza', 'rostpark', 'goldpark', 'beach', 'arena', 'court'], $ = id => document.getElementById(id);
export const EMOTES = ['', '👋', '🕺', '🙌', '🧘'];

export class Party {
  constructor(g) { this.g = g; this.r = null; this.stage = new Stage(this); this.was = ''; this.team = { l: 1, s: 0, by: {} }; this.pvp = false; this.shield = 0; this.sendT = 0; this.gone = new Map(); this.crown = new THREE.Group(); addHat(this.crown, 'crown'); this.crown.children.forEach(c => { c.position.y = -2.2; }); this.crown.scale.setScalar(2); this.crown.visible = false; g.scene.add(this.crown); }
  get in() { return !!this.r?.js.includes(this.g.pid); }
  get live() { return this.in && this.r.ph === 'run'; }
  is(m) { return this.live && this.r.m === m; }
  get coop() { return this.live && !!MODES[this.r.m].co; }
  name(pid) { return pid === this.g.pid ? tr('Du') : this.g.net.players.get(pid)?.name || '…'; }
  // Darf ich diese Person treffen? Im Duell alle Teilnehmer, sonst nur wenn beide Kämpfe erlauben.
  foe(p) { if (!p?.next || p.next.hp <= 0) return false; if (this.is('duel') && this.r.js.includes(p.pid)) return true; return this.pvp && !!(p.next.f & FLAG.pvp) && !this.live; }

  // --- Gastgeber ---
  host(e, from) {
    const r = this.r;
    if (e.k === 'party' && e.a === 'start' && !r) { if (MODES[e.m].co) { this.startCoop(e.m, from); return; } const near = this.at(from), o = [...SPOTS].sort((a, b) => dist(...D.PLACES[a], near.x, near.z) - dist(...D.PLACES[b], near.x, near.z)), k = e.m === 'duel' ? o.filter(q => q !== 'court')[0] : o[0]; this.r = { m: e.m, o: e.o || null, by: from, ph: 'wait', left: 20, js: [from], sc: {}, hold: null, prot: 0, at: [...D.PLACES[k]] }; this.push(); }
    else if (e.k === 'hav') { const q = this.team; q.s += e.n; q.by[from] = (q.by[from] || 0) + e.n; const goal = chaosGoal(q.l, this.g.net.count); if (q.s >= goal) { this.g.net.cast({ t: 'm', m: { ...q, s: goal } }); this.setTeam({ ...q, s: goal }); const m = { l: q.l + 1, s: 0, by: {} }; this.g.net.cast({ t: 'm', m }); this.setTeam(m); } else if (!(performance.now() - this.mt < 900)) { this.mt = performance.now(); this.g.net.cast({ t: 'm', m: q }); this.setTeam(q); } else this.team = q; }
    else if (!r) return;
    else if (e.k === 'party' && e.a === 'join' && r.ph !== 'end' && !r.js.includes(from) && !(r.ph === 'run' && r.m === 'race')) { r.js.push(from); this.push(); }
    else if (e.k === 'party' && e.a === 'leave') this.out(from);
    else if (r.ph !== 'run' || !r.js.includes(from)) return;
    else if (e.k === 'work') { const C = COOP[r.m], o = r.ob[e.i]; if (!C?.work) return; const n = C.work(this, e.i, e.n, from); if (n && o && o[4] > 0) { r.sc[from] = Math.min(9e7, (r.sc[from] || 0) + Math.min(n, o[4])); o[4] = Math.max(0, o[4] - n); if (!o[4]) this.push(); } }
    else if (e.k === 'pts' && (MODES[r.m].co || r.m === 'race')) { r.sc[from] = Math.max(r.sc[from] || 0, e.n); if (r.m === 'race' && e.n > DONE) { if (r.js.every(p => r.sc[p] > DONE)) r.left = 0; else r.left = Math.min(r.left, 45); } }
    else if (e.k === 'ko' && r.m === 'duel' && r.js.includes(e.by) && e.by !== from) { r.sc[e.by] = (r.sc[e.by] || 0) + 1; this.push(); }
    else if (e.k === 'grab' && r.m === 'crown' && r.hold !== from && r.prot <= 0) { const a = this.at(from), b = r.hold ? this.at(r.hold) : { x: r.at[0], z: r.at[1] }; if (dist(a.x, a.z, b.x, b.z) < 14) { r.hold = from; r.prot = 2; this.push(); } }
  }
  win() { this.r.win = true; this.r.left = 0; }
  startCoop(m, from) {
    if (MODES[m].nu) { const a = this.at(from); this.trail = null; this.r = { m, o: null, by: from, ph: 'wait', left: this.g.net.players.size ? 12 : 3, js: [from], sc: {}, hold: null, prot: 0, at: [Math.round(a.x), Math.round(a.z)], st: 1, ids: [], ob: [], v: [], win: false }; this.push(); return; }
    const a = this.at(from), w = this.g.world, n = this.g.net.count; let ids = [];
    if (m === 'list') { const all = [...w.things.values()].filter(S => S.grid && !S.razed && ['tower', 'deco', 'shop', 'villa', 'house'].includes(S.kind) && S.h > 4).map(S => ({ S, d: dist(S.x, S.z, a.x, a.z) })).sort((p, q) => p.d - q.d), want = clamp(2 + Math.ceil(n * .6), 3, 10); for (const { S } of all) if (ids.length < want && ids.every(i => { const q = w.things.get(i); return dist(q.x, q.z, S.x, S.z) > 14; }) && ids.filter(i => w.things.get(i).kind === S.kind).length < Math.ceil(want / 2)) ids.push(S.id); }
    this.r = { m, o: null, by: from, ph: 'wait', left: 12, js: [from], sc: {}, hold: null, prot: 0, at: [clamp(Math.round(a.x), -900, 900), clamp(Math.round(a.z), -900, 900)], st: 1, ids }; this.push();
  }
  down(i) { const S = this.g.world.things.get(i); return !S || S.razed || S.lost > .85; }
  sum() { return Object.values(this.r.sc).reduce((a, b) => a + b, 0); }
  at(pid) { return pid === this.g.pid ? this.g.pl : this.g.net.players.get(pid)?.next || { x: 1e4, y: 0, z: 1e4 }; } // gerade nicht verbunden: weit weg
  out(pid) { const r = this.r; if (!r?.js.includes(pid)) return; if (r.hold === pid) { const a = this.at(pid), on = isLand(a.x, a.z); r.at = on ? [Math.round(a.x), Math.round(a.z)] : [...D.PLACES.plaza]; r.hold = null; } r.js = r.js.filter(p => p !== pid); this.push(); }
  hostTick(dt) {
    const r = this.r, net = this.g.net; if (!r) return; r.left -= dt; r.prot = Math.max(0, r.prot - dt);
    for (const p of [...r.js]) if (p !== this.g.pid && !net.players.has(p)) { const t = (this.gone.get(p) || 0) + dt; this.gone.set(p, t); if (t > 15) { this.gone.delete(p); this.out(p); } } else this.gone.delete(p);
    if (r.ph === 'wait') { if (r.js.length > net.players.size) r.left = Math.min(r.left, 3); if (r.left <= 0) { if (r.js.length < (MODES[r.m].co ? 1 : 2)) { net.cast({ t: 'e', e: { k: 'chat', name: 'NEON CITY', text: tr('Die Runde fällt aus: Es braucht mindestens zwei Spieler.') } }); this.g.ui.toast(tr('Die Runde fällt aus: Es braucht mindestens zwei Spieler.'), 'bad'); this.r = null; } else { r.ph = 'run'; r.left = COOP[r.m]?.dur ?? MODES[r.m].dur; r.sc = {}; if (COOP[r.m]) { const a = this.at(r.by); COOP[r.m].init(this, a.x < 9999 ? a : this.at(r.js[0])); } } this.push(); return; } }
    else if (r.ph === 'run') { if (COOP[r.m]) COOP[r.m].tick(this, dt); if (r.m === 'crown' && r.hold) { const s = this.at(r.hold); if (!(s === this.g.pl ? this.g.car?.spec.fly : s.v === 'flyer')) r.sc[r.hold] = (r.sc[r.hold] || 0) + dt; } if (r.m === 'smash' && this.sum() >= this.goals(r.st)) { r.st++; r.left = Math.min(150, r.left + 40); this.push(); } if (r.m === 'list' && r.ids.every(i => this.down(i))) { r.st = 2; r.left = 0; } if (r.left <= 0 || r.js.length < (MODES[r.m].co ? 1 : 2)) { r.ph = 'end'; r.left = 12; this.push(); return; } }
    else if (r.left <= 0) { this.r = null; this.push(); return; }
    if ((this.castT = (this.castT || 0) - dt) <= 0) this.push();
  }
  push() { const r = this.r; this.castT = COOP[r?.m] && r.ph === 'run' ? COOP[r.m].fast ? .1 : .25 : .5; this.g.net.cast({ t: 'r', r: r && { ...r, ob: r.ob?.map(o => o.map((v, i) => (i > 3 && i < 6 && o[5] <= 50 ? Math.round(v * 100) : Math.round(v * 10)) / (i > 3 && i < 6 && o[5] <= 50 ? 100 : 10))), left: Math.round(r.left * 10) / 10, sc: Object.fromEntries(Object.entries(r.sc).map(([k, v]) => [k, Math.floor(v)])) } }); this.changed(); }

  // --- alle Spieler ---
  set(r) { this.r = r; this.changed(); }
  send(e) { if (this.g.net.on) this.g.net.event(e); else this.host(e, this.g.pid); }
  start(m, o) { if (this.r) { this.g.ui.toast(tr('Es läuft schon eine Runde.'), 'bad'); return; } if (this.busy()) return; this.send({ k: 'party', a: 'start', m, o }); }
  busy() { if (this.g.q.a) { this.g.ui.toast(tr('Beende zuerst deinen Auftrag (✕ oben).'), 'bad'); return true; } return false; }
  toggle() { if (!this.r) return; if (this.in) this.send({ k: 'party', a: 'leave' }); else if (!this.busy()) this.send({ k: 'party', a: 'join' }); }
  // Summe aller Stufenziele bis einschließlich st
  goals(st) { let s = 0; for (let i = 1; i <= st; i++) s += smashGoal(i, this.r.js.length); return s; }
  // Übergänge erkennen: angekündigt, gestartet, beendet
  changed() {
    const C = this.live && COOP[this.r.m]; if (C) { if (this.r.st > (this.lastSt || 1)) { const s = C.stage?.(this.r.st); if (C.quiet) { this.g.ui.combo(tr`RUNDE ${this.r.st}!`); sfx.level(); } else this.g.show.moment({ kind: 'team', icon: MODES[this.r.m].icon, title: s?.[0] || tr`STUFE ${this.r.st}`, sub: s?.[1] || tr('Mehr Zeit, weiter so!'), lines: [], dur: 1.8 }); this.g.nitro = 1; } this.lastSt = this.r.st; }
    if (this.r?.m === 'smash' && this.live) { if (this.r.st > (this.lastSt || 1)) { this.g.show.moment({ kind: 'team', icon: '🔥', title: tr`STUFE ${this.r.st}`, sub: tr('Mehr Zeit, mehr Chaos!'), lines: [[tr('Zeitbonus'), '+40 s']], dur: 2 }); this.g.nitro = 1; } this.lastSt = this.r.st; }
    const r = this.r, g = this.g, now = r ? `${r.m}${r.by}|${r.ph}|${this.in}` : '', old = this.was; if (now === old) return; this.was = now; const wasRun = old.includes('|run|true'), M = r && MODES[r.m];
    if (wasRun && !this.live) this.stop(); if (!r) return;
    if (r.ph === 'wait' && !old.startsWith(`${r.m}${r.by}|wait`)) { g.ui.banner(M.name.toUpperCase(), r.by === g.pid ? tr('Deine Einladung geht an alle') : tr`${this.name(r.by)} lädt dich ein`); sfx.go(); }
    if (this.live && !wasRun) this.begin(); if (r.ph === 'end' && wasRun) this.finish();
  }
  begin() {
    const g = this.g, r = this.r, i = r.js.indexOf(g.pid); g.ui.close(); if (g.q.a) g.q.fail(''); if (g.building) g.toggleBuild(); g.ride = g.pass = null; g.actors.clear(); this.base = g.me.stats.dmg || 0; this.best = 0; this.lastSt = r.st;
    if (COOP[r.m]) { // Fahrzeug und Waffe passend zur Aufgabe, wer weit weg ist, wird hingebracht
      const C = COOP[r.m]; this.old = g.me.weapon; if (C.gun === 'boom' || C.gun && g.me.weapon === 'bat') g.setWeapon(C.gun); g.hp = g.maxHp(); g.nitro = 1; if (r.m !== 'hunt' && dist(g.pl.x, g.pl.z, ...r.at) > (r.m === 'rings' ? 260 : 90)) this.spawn(i, r.js.length); if (C.veh && g.car && r.m !== 'boss' && g.car.type !== C.veh && (C.veh === 'flyer' || g.car.spec.boat)) g.leave(true); if (C.veh && !g.car && !g.swim) this.loan = g.q.lend(C.veh); if (!C.veh && g.car && r.m === 'dance') g.leave(true);
      g.ui.banner(MODES[r.m].name.toUpperCase(), C.how, 'good slam'); sfx.team(); return;
    }
    if (MODES[r.m].co) { // Alle bekommen schweres Gerät: Fahrzeug, falls sie zu Fuß sind, und den Raketenwerfer
      this.old = g.me.weapon; g.setWeapon('boom'); g.hp = g.maxHp(); g.nitro = 1; const far = dist(g.pl.x, g.pl.z, ...r.at) > 170; if (far && isLand(...r.at)) this.spawn(i, r.js.length); if (!g.car && isLand(g.pl.x, g.pl.z)) this.loan = g.q.lend(i % 3 === 1 ? 'dozer' : 'truck');
      g.ui.banner(MODES[r.m].name.toUpperCase(), MODES[r.m].how, 'good slam'); sfx.team(); return;
    }
    if (r.m === 'race') { g.q.run({ kind: 'party', title: tr('WETTRENNEN'), sub: D.RACES[r.o]?.name || '', steps: [{ race: D.RACES[r.o] ? r.o : 'sprint', c: 2, mp: i, t: tr('Wettrennen') }], onFail: () => { if (this.is('race')) this.send({ k: 'party', a: 'leave' }); } }); return; }
    if ((r.m === 'duel' || dist(g.pl.x, g.pl.z, ...r.at) > 90)) this.spawn(i, r.js.length); if (r.m === 'duel') { this.old = g.me.weapon; g.setWeapon('smg'); this.shield = 3; g.hp = g.maxHp(); }
    g.ui.banner(MODES[r.m].name.toUpperCase(), MODES[r.m].how, 'good'); sfx.go();
  }
  spawn(i, n) {
    const g = this.g, [X, Z] = this.r.at, R = this.r.m === 'duel' ? 15 : 24; if (g.car) g.leave(true); let p = null;
    for (let k = 0; k < 40 && !p; k++) { const a = i / n * 6.283 + k * .7, q = { x: X + Math.sin(a) * (R - k * .3), z: Z + Math.cos(a) * (R - k * .3) }; if (isLand(q.x, q.z) && !g.world.col.push({ ...q }, .5, .5, 1.9)) p = q; }
    p ??= { x: X, z: Z }; Object.assign(g.pl, { ...p, y: Math.max(0, terrain(p.x, p.z)), sy: Math.max(0, terrain(p.x, p.z)), vy: 0, h: Math.atan2(X - p.x, Z - p.z) }); g.yaw = g.pl.h; g.fx.spark(p.x, 1, p.z, 50, 0x19f0ff, 7, .7);
  }
  stop() { const g = this.g; this.crown.visible = false; this.stage.clear(); if (g.q.race?.mp) { g.q.a = null; g.q.cleanStep(); } if (this.loan) { const v = this.loan; this.loan = null; if (g.actors.cars.includes(v)) { if (g.car === v) g.leave(true); g.actors.drop(v); } } if (this.old) { g.me.weapon = g.me.weapons[this.old] ? this.old : 'bat'; this.old = null; g.setFigure(); } }
  ranks() { const r = this.r; return r.js.map(p => ({ p, n: Math.floor(r.sc[p] || 0) })).sort((a, b) => b.n - a.n || (a.p < b.p ? -1 : 1)); }
  finishNew() {
    const g = this.g, r = this.r, C = COOP[r.m], M = MODES[r.m], l = this.ranks(), n = l.length, q = clamp(C.prog(r), 0, 2.5), good = C.endless ? r.st > 3 : r.win, f = 1 + g.level.l * .05 + (n - 1) * .06, pay = Math.round((120 + 1500 * q + (good ? 700 : 0)) * f / 10) * 10, xp = Math.round((30 + 210 * q + (good ? 120 : 0)) * f), old = g.me.best['co_' + r.m] || 0;
    if (q > .15) g.stat('team', 1); g.earn(pay, true); g.addXp(xp, true); g.show.moment({ kind: 'team', icon: M.icon, title: C.endless ? tr`STUFE ${r.st} ERREICHT` : r.win ? C.won : C.lost, sub: n === 1 ? M.name : tr`${M.name} · ${n} zusammen`, lines: [...l.slice(0, 3).filter(p => p.n).map((p, i) => [`${['🥇', '🥈', '🥉'][i]} ${this.name(p.p)}`, unit(C, p.n)]), C.endless ? null : [tr('Geschafft'), `${Math.floor(Math.min(1, q) * 100)} %`], [tr('Lohn für jeden'), pay], [tr('Erfahrung'), xp, 'xp']].filter(Boolean), dur: 4.5 });
    if (good) for (let i = 0; i < 6; i++) setTimeout(() => g.fx.firework(g.pl.x + (Math.random() - .5) * 40, g.pl.z + (Math.random() - .5) * 40, g.pl.y + 20), i * 380); g.save();
  }
  finishCoop() {
    const g = this.g, r = this.r, l = this.ranks(), n = l.length, list = r.m === 'list', done = list ? r.ids.filter(i => this.down(i)).length : r.st - 1, all = list && done === r.ids.length, f = 1 + g.level.l * .05, pay = Math.round((list ? done * 260 + (all ? 900 : 0) : 200 + done * 480) * f / 10) * 10, xp = Math.round((list ? done * 45 + (all ? 160 : 0) : 40 + done * 80) * f), best = l[0];
    g.earn(pay, true); g.addXp(xp, true); g.show.moment({ kind: 'team', icon: MODES[r.m].icon, title: list ? (all ? tr('ALLES PLATT!') : tr('ZEIT ABGELAUFEN')) : tr`STUFE ${r.st} ERREICHT`, sub: tr`${n === 1 ? tr('Allein') : tr`${n} Abrissprofis`} · ${usd(this.sum())} Schaden`, lines: [list ? [tr('Gebäude eingerissen'), `${done}/${r.ids.length}`] : null, ...l.slice(0, 3).map((q, i) => [`${['🥇', '🥈', '🥉'][i]} ${this.name(q.p)}`, usd(q.n)]), [tr('Lohn für jeden'), pay], [tr('Erfahrung'), xp, 'xp']].filter(Boolean), dur: 4.5 }); g.save(); this.wasBest = best;
  }
  finish() {
    const r = this.r; if (COOP[r.m]) { this.finishNew(); return; } if (MODES[r.m].co) { this.finishCoop(); return; }
    const g = this.g, l = this.ranks(), i = l.findIndex(q => q.p === g.pid), n = l.length, k = l[i]?.n ? [1, .65, .45][i] ?? .3 : .1, pay = Math.round((350 + n * 90) * k * (1 + g.level.l * .05) / 10) * 10, xp = Math.round((60 + n * 12) * k * (1 + g.level.l * .05));
    g.earn(pay, true); g.addXp(xp, true); g.show.moment({ kind: 'win', icon: ['🥇', '🥈', '🥉'][i] || MODES[r.m].icon, title: i ? tr`PLATZ ${i + 1} VON ${n}` : tr('SIEG!'), sub: i ? tr`${this.name(l[0].p)} gewinnt` : MODES[r.m].name, lines: [[tr('Preisgeld'), pay], [tr('Erfahrung'), xp, 'xp']] }); if (!i) g.fx.firework(g.pl.x, g.pl.z, 14); g.save();
  }
  text(n) { const m = this.r.m; if (COOP[m]) return unit(COOP[m], n); return m === 'crown' ? `${n} s` : MODES[m].co ? usd(n) : m === 'duel' ? String(n) : n > DONE ? `${((1e7 - n) / 100).toFixed(1)} s` : `${Math.floor(n / 1000)} ⚑`; }
  target() { const h = this.call(); if (h) return h.next; if (!this.live) return null; const r = this.r; if (COOP[r.m]) return r.ob.length ? point(COOP[r.m].target(this, r)) : null; if (r.m === 'list') { let b = null, bd = 1e9; for (const i of r.ids) if (!this.down(i)) { const S = this.g.world.things.get(i), d = dist(S.x, S.z, this.g.pl.x, this.g.pl.z); if (d < bd) { bd = d; b = { x: S.x, z: S.z }; } } return b; } if (r.m === 'crown') { if (r.hold && r.hold !== this.g.pid) { const a = this.at(r.hold); return a.x < 9999 ? a : null; } return r.hold ? null : { x: r.at[0], z: r.at[1] }; } if (r.m === 'duel') { let b = null, bd = 1e9; for (const p of this.g.net.players.values()) if (this.foe(p)) { const d = dist(p.next.x, p.next.z, this.g.pl.x, this.g.pl.z); if (d < bd) { bd = d; b = p.next; } } return b; } return null; }
  raceDone(t) { this.best = 1e7 - Math.round(t * 100); this.send({ k: 'pts', n: this.best }); this.g.ui.banner(tr('IM ZIEL!'), `${t.toFixed(1)} s`, 'good'); }
  // Teambonus: Mitspieler in der Nähe verdienen bei Jobs und Missionen mit
  share(amt, xp) { if (this.g.net.players.size) this.send({ k: 'team', amt: Math.min(5000, Math.round(amt)), xp: Math.min(5000, Math.round(xp || 0)) }); }
  shared(e, from) { const g = this.g, p = g.net.players.get(from); if (!p?.next || dist(p.next.x, p.next.z, g.pl.x, g.pl.z) > 70) return; const m = Math.round(e.amt * .4), x = Math.round(e.xp * .4); if (m) g.earn(m, true); if (x) g.addXp(x, true); g.ui.toast(tr`Teambonus mit ${p.name}: +${usd(m)} · +${x} XP`, 'good'); }

  // --- Hilferuf: Verhaftete und besiegte Freunde rausholen ---
  call() { let b = null, bd = 260; if (this.g.show.down) return null; for (const p of this.g.net.players.values()) if (p.sos && p.next) { const d = dist(p.next.x, p.next.z, this.g.pl.x, this.g.pl.z); if (d < bd) { bd = d; b = p; } } return b; }
  sos(e, from) { const p = this.g.net.players.get(from); if (!p) return; if (e.w === 'ok') { p.sos = null; return; } p.sos = e.w; p.sosT = 14; this.near = 0; const d = p.next ? dist(p.next.x, p.next.z, this.g.pl.x, this.g.pl.z) : 999; if (d < 260) { this.g.ui.banner(e.w === 'bust' ? tr`${p.name} WIRD VERHAFTET` : tr`${p.name} IST K. O.`, tr`Nur ${Math.round(d)} m entfernt. Hol deinen Freund raus!`, 'bad'); sfx.alarm(); } else this.g.ui.toast(tr`${p.name} braucht Hilfe, ist aber weit weg`, 'bad'); }
  rescue(dt) {
    const g = this.g; for (const p of g.net.players.values()) if (p.sos && (p.sosT -= dt) <= 0) p.sos = null; const p = this.call(), q = p?.next; if (!p || dist(q.x, q.z, g.pl.x, g.pl.z) > (g.car ? 7 : 4.5) || Math.abs(q.y - g.pl.y) > 4) { this.near = 0; return; }
    this.near = (this.near || 0) + dt; g.ui.combo(tr`${p.name} befreien … ${Math.min(99, Math.round(this.near / 1.2 * 100))} %`); if (this.near < 1.2) return; this.near = 0; p.sos = null; this.send({ k: 'free', to: p.pid, name: g.me.name }); g.addXp(60, true); g.stat('mates', 1); g.show.moment({ kind: 'team', icon: '🤝', title: tr('RAUSGEHOLT!'), sub: tr`${p.name} ist wieder frei`, lines: [[tr('Erfahrung'), 60, 'xp']], dur: 2.4 });
  }
  // --- Team-Chaos: Aller Schaden im Raum füllt einen gemeinsamen Balken ---
  setTeam(q, quiet) {
    const g = this.g, old = this.team; this.team = q; if (quiet || q.l <= old.l || !g.net.on) return; const l = Object.entries(old.by).sort((a, b) => b[1] - a[1]), f = 1 + g.level.l * .05, pay = Math.round((250 + old.l * 90) * f / 10) * 10, xp = Math.round((50 + old.l * 12) * f), k = ['nitro', 'power', 'xp'][old.l % 3]; g.earn(pay, true); g.addXp(xp, true); g.buff[k] = { nitro: 60, power: 90, xp: 180 }[k]; g.nitro = 1;
    g.show.moment({ kind: 'team', from: old.l, title: tr('TEAM-CHAOS!'), sub: tr('Das habt ihr zusammen geschafft'), lines: [...l.slice(0, 3).map(([p, n], i) => [`${['🥇', '🥈', '🥉'][i]} ${this.name(p)}`, usd(Math.round(n))]), [tr('Bonus für alle'), pay], [tr('Erfahrung'), xp, 'xp'], [tr('Verstärkung'), { nitro: tr('🔥 Doppeltes Nitro'), power: tr('💪 Mehr Schaden'), xp: tr('⭐ Mehr XP') }[k]]], icon: q.l });
  }

  // --- Kämpfe zwischen Spielern ---
  hit(p, dmg) { if (!this.foe(p)) return false; const g = this.g; g.fx.spark(p.x, p.y + 1.2, p.z, 6, 0xffffff, 6, .3); sfx.hit(); this.send({ k: 'hit', to: p.pid, dmg: Math.max(1, Math.min(100, Math.round(dmg))) }); return true; }
  hurt(dmg, from) { const g = this.g, p = g.net.players.get(from); if (!this.foe(p) || this.shield > 0 || g.hp <= 0) return; this.by = { pid: from, t: g.time }; if (g.car) g.damage(8); g.hurt(dmg / 100 * g.maxHp() * (g.car ? .5 : 1)); }
  // true: K. o. ist hier erledigt, keine Klinikrechnung
  ko() { const g = this.g, by = this.by && g.time - this.by.t < 8 ? this.by.pid : null; this.by = null; if (by) { this.send({ k: 'ko', by }); g.ui.chat('💥', tr`${this.name(by)} besiegt dich`); } if (this.live && COOP[this.r.m] && !g.actors.stars) { g.hp = g.maxHp(); g.fight.clear('p'); g.hurtT = 0; if (this.r.m === 'hunt' || this.r.m === 'rings') { const q = nearFree(g, g.pl.x, g.pl.z); if (q) Object.assign(g.pl, q, { sy: q.y, vy: 0 }); } else { this.spawn(Math.floor(Math.random() * 12), 12); } g.swim = null; g.breath = 1; g.ui.banner(tr('K. O.'), tr('Dein Team braucht dich. Weiter geht\'s!'), 'bad'); return true; } if (!this.is('duel')) return false; if (g.actors.stars) g.actors.clear(); g.hp = g.maxHp(); this.shield = 3; this.spawn(Math.floor(Math.random() * 12), 12); g.ui.banner(tr('K. O.'), by ? tr`${this.name(by)} war schneller. Weiter geht's!` : tr('Weiter geht\'s!'), 'bad'); return true; }
  showKo(e, from) { this.g.ui.chat('💥', tr`${this.name(e.by)} besiegt ${this.name(from)}`); if (e.by === this.g.pid) { this.g.ui.combo(tr('K. O.!')); sfx.ko(); } }

  update(dt) {
    const g = this.g, r = this.r, { pl } = g; if (g.net.on) { this.rescue(dt); const d = g.me.stats.dmg || 0; this.dm ??= d; if ((this.hv = (this.hv || 0) - dt) <= 0) { this.hv = .7; if (d > this.dm) this.send({ k: 'hav', n: Math.min(1e7, Math.max(1, Math.round(d - this.dm))) }); this.dm = d; } } else this.dm = undefined; this.shield = Math.max(0, this.shield - dt); this.hud(); const show = r?.m === 'crown' && r.ph === 'run'; this.crown.visible = show;
    this.stage.update(dt); if (!g.net.on && r) this.hostTick(dt); if (r && g.net.on && g.net.role !== 'host') { r.left = Math.max(0, r.left - dt); r.prot = Math.max(0, r.prot - dt); }
    if (show) { const p = r.hold && g.net.players.get(r.hold), q = r.hold === g.pid ? { x: pl.x, y: pl.y, z: pl.z } : p?.fig ? p : { x: r.at[0], y: -1.6, z: r.at[1] }; this.crown.position.set(q.x, q.y + 3.5 + Math.sin(g.time * 3) * .15, q.z); this.crown.rotation.y = g.time * 1.6; if (Math.random() < .4) g.fx.spark(q.x, q.y + 3.4, q.z, 1, 0xffd84d, 2, .6); }
    if (!this.live || (this.sendT -= dt) > 0) return; this.sendT = .25;
    if (r.m === 'crown' && r.hold !== g.pid && r.prot <= 0) { const t = this.target(), y = r.hold ? t?.y : 0; if (t && dist(t.x, t.z, pl.x, pl.z) < (g.car || t.v ? 5.2 : 2.8) && Math.abs(pl.y - y) < 4) this.send({ k: 'grab' }); }
    if (r.m === 'crown' && r.hold === g.pid && g.car?.spec.fly) g.ui.combo(tr('In der Luft zählt die Krone nicht!'));
    if (MODES[r.m].co && !COOP[r.m]) { const n = Math.min(9e7, Math.round((g.me.stats.dmg || 0) - this.base)); if (n > this.best) { this.best = n; this.send({ k: 'pts', n }); } }
    if (r.m === 'race' && g.q.race && this.best < DONE) { const q = g.q.race, c = g.q.cp(); if (c && q.t > 0) { const n = Math.max(0, Math.round((q.i - 1) * 1000 + 999 - Math.min(999, dist(c[0], c[1], pl.x, pl.z)))); if (n > this.best) { this.best = n; this.send({ k: 'pts', n }); } } }
  }
  hud() {
    const r = this.r, e = $('party'), on = this.g.net.on; e.hidden = !r && !on; if (e.hidden) { this.htm = ''; return; } let head, rows, btn = '', bar = null, who = [];
    if (!r) { const q = this.team, goal = chaosGoal(q.l, this.g.net.count); head = tr`🔥 Team-Chaos ${q.l}`; bar = q.s / goal; rows = [`${usd(Math.round(q.s))}|${Math.floor(Math.min(1, bar) * 100)} %`]; }
    else {
      const s = Math.max(0, Math.ceil(r.left)), M = MODES[r.m], l = this.ranks(), mine = l.findIndex(q => q.p === this.g.pid), max = M.co ? 3 : 5, top = l.slice(0, max); if (mine >= max) top[max - 1] = l[mine]; who = top.map(q => q.p === this.g.pid);
      rows = r.ph === 'wait' ? [tr`${r.js.length} dabei`, COOP[r.m]?.how || M.how] : top.map(q => `${l.indexOf(q) + 1}. ${r.hold === q.p ? '👑 ' : ''}${this.name(q.p)}|${this.text(q.n)}`); if (r.ph === 'wait') who = []; btn = r.ph === 'end' || r.ph === 'run' && r.m === 'race' && !this.in ? '' : this.in ? tr('Runde verlassen') : tr('Mitmachen');
      head = `${M.icon} ${M.name} · ${r.ph === 'end' ? tr('Ende') : r.ph === 'wait' ? tr`Start in ${s}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`}`;
      if (r.ph !== 'wait' && COOP[r.m] && r.ob.length) { const [a, b, c] = COOP[r.m].row(this, r); bar = c === null ? null : clamp(c, 0, 1); rows.unshift(`${a}|${b}`); who.unshift(false); }
      if (r.ph !== 'wait' && r.m === 'smash') { const a = this.goals(r.st - 1), b = this.goals(r.st); bar = (this.sum() - a) / (b - a); rows.unshift(tr`Stufe ${r.st}|${Math.floor(clamp(bar, 0, 1) * 100)} %`); who.unshift(false); } if (r.ph !== 'wait' && r.m === 'list') { const n = r.ids.filter(i => this.down(i)).length; bar = n / r.ids.length; rows.unshift(tr`Gebäude|${n}/${r.ids.length}`); who.unshift(false); }
    }
    const sig = [head, btn, bar?.toFixed(2), ...rows, ...who].join('~'); if (sig === this.htm) return; this.htm = sig; const [h, body, b] = e.children; h.textContent = head;
    const div = rows.map((t, i) => { const d = document.createElement('div'), [a, c] = t.split('|'); d.append(a); if (c) { const q = document.createElement('i'); q.textContent = c; d.append(q); } if (who[i]) d.className = 'me'; return d; }); if (bar !== null) { const p = document.createElement('span'), q = document.createElement('i'); p.className = 'pb'; q.style.width = `${clamp(bar, 0, 1) * 100}%`; p.append(q); div.splice(1, 0, p); } body.replaceChildren(...div); b.hidden = !btn; b.textContent = btn; b.className = this.in ? 'out' : '';
  }
}
export const nearFree = (g, x, z) => { for (let R = 3; R < 26; R += 1.5) for (let i = 0; i < 12; i++) { const q = { x: x + Math.cos(i * .5236) * R, z: z + Math.sin(i * .5236) * R }; const y = Math.max(0, terrain(q.x, q.z)); if (dry(q.x, q.z) && !onRoad(q.x, q.z, -1) && Math.abs(terrain(q.x + .8, q.z) - y) < .6 && Math.abs(terrain(q.x, q.z + .8) - y) < .6 && !g.world.col.push({ ...q }, .6, y + .5, y + 1.9)) return { ...q, y }; } return null; };
