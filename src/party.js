// Gemeinsame Runden: Kronenjagd, Neon-Duell, Abriss-Party, Wettrennen. Der Gastgeber zählt, alle zeigen denselben Stand.
// Der komplette Stand geht regelmäßig an alle, deshalb kann nach einem Umzug jeder die Runde fortführen.
import * as THREE from 'three';
import * as D from './data.js';
import { MODES, dist, isLand, onRoad } from './logic.js';
import { addHat } from './models.js';
import { FLAG } from './wire.js';
import { sfx } from './audio.js';
import { usd } from './ui.js';

const DONE = 5e6, SPOTS = ['plaza', 'rostpark', 'goldpark', 'beach', 'arena', 'court'], $ = id => document.getElementById(id);
export const EMOTES = ['', '👋', '🕺', '🙌', '🧘'];

export class Party {
  constructor(g) { this.g = g; this.r = null; this.was = ''; this.pvp = false; this.shield = 0; this.sendT = 0; this.gone = new Map(); this.crown = new THREE.Group(); addHat(this.crown, 'crown'); this.crown.children.forEach(c => { c.position.y = -2.2; }); this.crown.scale.setScalar(2); this.crown.visible = false; g.scene.add(this.crown); }
  get in() { return !!this.r?.js.includes(this.g.pid); }
  get live() { return this.in && this.r.ph === 'run'; }
  is(m) { return this.live && this.r.m === m; }
  name(pid) { return pid === this.g.pid ? 'Du' : this.g.net.players.get(pid)?.name || '…'; }
  // Darf ich diese Person treffen? Im Duell alle Teilnehmer, sonst nur wenn beide Kämpfe erlauben.
  foe(p) { if (!p?.next || p.next.hp <= 0) return false; if (this.is('duel') && this.r.js.includes(p.pid)) return true; return this.pvp && !!(p.next.f & FLAG.pvp) && !this.live; }

  // --- Gastgeber ---
  host(e, from) {
    const r = this.r;
    if (e.k === 'party' && e.a === 'start' && !r) { const near = this.at(from), o = [...SPOTS].sort((a, b) => dist(...D.PLACES[a], near.x, near.z) - dist(...D.PLACES[b], near.x, near.z)), k = e.m === 'duel' ? o.filter(q => q !== 'court')[0] : o[0]; this.r = { m: e.m, o: e.o || null, by: from, ph: 'wait', left: 20, js: [from], sc: {}, hold: null, prot: 0, at: [...D.PLACES[k]] }; this.push(); }
    else if (!r) return;
    else if (e.k === 'party' && e.a === 'join' && r.ph !== 'end' && !r.js.includes(from) && !(r.ph === 'run' && r.m === 'race')) { r.js.push(from); this.push(); }
    else if (e.k === 'party' && e.a === 'leave') this.out(from);
    else if (r.ph !== 'run' || !r.js.includes(from)) return;
    else if (e.k === 'pts' && (r.m === 'smash' || r.m === 'race')) { r.sc[from] = Math.max(r.sc[from] || 0, e.n); if (r.m === 'race' && e.n > DONE) { if (r.js.every(p => r.sc[p] > DONE)) r.left = 0; else r.left = Math.min(r.left, 45); } }
    else if (e.k === 'ko' && r.m === 'duel' && r.js.includes(e.by) && e.by !== from) { r.sc[e.by] = (r.sc[e.by] || 0) + 1; this.push(); }
    else if (e.k === 'grab' && r.m === 'crown' && r.hold !== from && r.prot <= 0) { const a = this.at(from), b = r.hold ? this.at(r.hold) : { x: r.at[0], z: r.at[1] }; if (dist(a.x, a.z, b.x, b.z) < 14) { r.hold = from; r.prot = 2; this.push(); } }
  }
  at(pid) { return pid === this.g.pid ? this.g.pl : this.g.net.players.get(pid)?.next || { x: 1e4, y: 0, z: 1e4 }; } // gerade nicht verbunden: weit weg
  out(pid) { const r = this.r; if (!r?.js.includes(pid)) return; if (r.hold === pid) { const a = this.at(pid), on = isLand(a.x, a.z); r.at = on ? [Math.round(a.x), Math.round(a.z)] : [...D.PLACES.plaza]; r.hold = null; } r.js = r.js.filter(p => p !== pid); this.push(); }
  hostTick(dt) {
    const r = this.r, net = this.g.net; if (!r) return; r.left -= dt; r.prot = Math.max(0, r.prot - dt);
    for (const p of [...r.js]) if (p !== this.g.pid && !net.players.has(p)) { const t = (this.gone.get(p) || 0) + dt; this.gone.set(p, t); if (t > 15) { this.gone.delete(p); this.out(p); } } else this.gone.delete(p);
    if (r.ph === 'wait') { if (r.js.length > net.players.size) r.left = Math.min(r.left, 3); if (r.left <= 0) { if (r.js.length < 2) { net.cast({ t: 'e', e: { k: 'chat', name: 'NEON CITY', text: 'Die Runde fällt aus: Es braucht mindestens zwei Spieler.' } }); this.g.ui.toast('Die Runde fällt aus: Es braucht mindestens zwei Spieler.', 'bad'); this.r = null; } else { r.ph = 'run'; r.left = MODES[r.m].dur; r.sc = {}; } this.push(); return; } }
    else if (r.ph === 'run') { if (r.m === 'crown' && r.hold) { const s = this.at(r.hold); if (!(s === this.g.pl ? this.g.car?.spec.fly : s.v === 'flyer')) r.sc[r.hold] = (r.sc[r.hold] || 0) + dt; } if (r.left <= 0 || r.js.length < 2) { r.ph = 'end'; r.left = 12; this.push(); return; } }
    else if (r.left <= 0) { this.r = null; this.push(); return; }
    if ((this.castT = (this.castT || 0) - dt) <= 0) this.push();
  }
  push() { this.castT = .5; const r = this.r; this.g.net.cast({ t: 'r', r: r && { ...r, left: Math.round(r.left * 10) / 10, sc: Object.fromEntries(Object.entries(r.sc).map(([k, v]) => [k, Math.floor(v)])) } }); this.changed(); }

  // --- alle Spieler ---
  set(r) { this.r = r; this.changed(); }
  send(e) { this.g.net.event(e); }
  start(m, o) { if (this.r) { this.g.ui.toast('Es läuft schon eine Runde.', 'bad'); return; } if (this.busy()) return; this.send({ k: 'party', a: 'start', m, o }); }
  busy() { if (this.g.q.a) { this.g.ui.toast('Beende zuerst deinen Auftrag (✕ oben).', 'bad'); return true; } return false; }
  toggle() { if (!this.r) return; if (this.in) this.send({ k: 'party', a: 'leave' }); else if (!this.busy()) this.send({ k: 'party', a: 'join' }); }
  // Übergänge erkennen: angekündigt, gestartet, beendet
  changed() {
    const r = this.r, g = this.g, now = r ? `${r.m}${r.by}|${r.ph}|${this.in}` : '', old = this.was; if (now === old) return; this.was = now; const wasRun = old.includes('|run|true'), M = r && MODES[r.m];
    if (wasRun && !this.live) this.stop(); if (!r) return;
    if (r.ph === 'wait' && !old.startsWith(`${r.m}${r.by}|wait`)) { g.ui.banner(M.name.toUpperCase(), r.by === g.pid ? 'Deine Einladung geht an alle' : `${this.name(r.by)} lädt dich ein`); sfx.go(); }
    if (this.live && !wasRun) this.begin(); if (r.ph === 'end' && wasRun) this.finish();
  }
  begin() {
    const g = this.g, r = this.r, i = r.js.indexOf(g.pid); g.ui.close(); if (g.q.a) g.q.fail(''); if (g.building) g.toggleBuild(); g.ride = g.pass = null; g.actors.clear(); this.base = g.me.stats.dmg || 0; this.best = 0; this.kos = 0;
    if (r.m === 'race') { g.q.run({ kind: 'party', title: 'WETTRENNEN', sub: D.RACES[r.o]?.name || '', steps: [{ race: D.RACES[r.o] ? r.o : 'sprint', c: 2, mp: i, t: 'Wettrennen' }], onFail: () => { if (this.is('race')) this.send({ k: 'party', a: 'leave' }); } }); return; }
    if (r.m !== 'smash' && (r.m === 'duel' || dist(g.pl.x, g.pl.z, ...r.at) > 90)) this.spawn(i, r.js.length); if (r.m === 'duel') { this.old = g.me.weapon; g.setWeapon('smg'); this.shield = 3; g.hp = g.maxHp(); }
    g.ui.banner(MODES[r.m].name.toUpperCase(), MODES[r.m].how, 'good'); sfx.go();
  }
  spawn(i, n) {
    const g = this.g, [X, Z] = this.r.at, R = this.r.m === 'duel' ? 15 : 24; if (g.car) g.leave(true); let p = null;
    for (let k = 0; k < 40 && !p; k++) { const a = i / n * 6.283 + k * .7, q = { x: X + Math.sin(a) * (R - k * .3), z: Z + Math.cos(a) * (R - k * .3) }; if (isLand(q.x, q.z) && !g.world.col.push({ ...q }, .5, .5, 1.9)) p = q; }
    p ??= { x: X, z: Z }; Object.assign(g.pl, { ...p, y: 0, sy: 0, vy: 0, h: Math.atan2(X - p.x, Z - p.z) }); g.yaw = g.pl.h; g.fx.spark(p.x, 1, p.z, 50, 0x19f0ff, 7, .7);
  }
  stop() { const g = this.g; this.crown.visible = false; if (g.q.race?.mp) { g.q.a = null; g.q.cleanStep(); } if (this.old) { g.me.weapon = g.me.weapons[this.old] ? this.old : 'bat'; this.old = null; g.setFigure(); } }
  ranks() { const r = this.r; return r.js.map(p => ({ p, n: Math.floor(r.sc[p] || 0) })).sort((a, b) => b.n - a.n || (a.p < b.p ? -1 : 1)); }
  finish() {
    const g = this.g, l = this.ranks(), i = l.findIndex(q => q.p === g.pid), n = l.length, k = l[i]?.n ? [1, .65, .45][i] ?? .3 : .1, pay = Math.round((350 + n * 90) * k * (1 + g.level.l * .05) / 10) * 10, xp = Math.round((60 + n * 12) * k * (1 + g.level.l * .05));
    g.earn(pay, true); g.addXp(xp, true); sfx.level(); g.ui.banner(i ? `PLATZ ${i + 1} VON ${n}` : 'SIEG!', `${i ? `${this.name(l[0].p)} gewinnt · ` : ''}+${usd(pay)} · +${xp} XP`, 'good'); if (!i) g.fx.firework(g.pl.x, g.pl.z, 14); g.save();
  }
  text(n) { const m = this.r.m; return m === 'crown' ? `${n} s` : m === 'smash' ? usd(n) : m === 'duel' ? String(n) : n > DONE ? `${((1e7 - n) / 100).toFixed(1)} s` : `${Math.floor(n / 1000)} ⚑`; }
  target() { if (!this.live) return null; const r = this.r; if (r.m === 'crown') { if (r.hold && r.hold !== this.g.pid) { const a = this.at(r.hold); return a.x < 9999 ? a : null; } return r.hold ? null : { x: r.at[0], z: r.at[1] }; } if (r.m === 'duel') { let b = null, bd = 1e9; for (const p of this.g.net.players.values()) if (this.foe(p)) { const d = dist(p.next.x, p.next.z, this.g.pl.x, this.g.pl.z); if (d < bd) { bd = d; b = p.next; } } return b; } return null; }
  raceDone(t) { this.best = 1e7 - Math.round(t * 100); this.send({ k: 'pts', n: this.best }); this.g.ui.banner('IM ZIEL!', `${t.toFixed(1)} s`, 'good'); }
  // Teambonus: Mitspieler in der Nähe verdienen bei Jobs und Missionen mit
  share(amt, xp) { if (this.g.net.players.size) this.send({ k: 'team', amt: Math.min(5000, Math.round(amt)), xp: Math.min(5000, Math.round(xp || 0)) }); }
  shared(e, from) { const g = this.g, p = g.net.players.get(from); if (!p?.next || dist(p.next.x, p.next.z, g.pl.x, g.pl.z) > 70) return; const m = Math.round(e.amt * .4), x = Math.round(e.xp * .4); if (m) g.earn(m, true); if (x) g.addXp(x, true); g.ui.toast(`Teambonus mit ${p.name}: +${usd(m)} · +${x} XP`, 'good'); }

  // --- Kämpfe zwischen Spielern ---
  hit(p, dmg) { if (!this.foe(p)) return false; const g = this.g; g.fx.spark(p.x, p.y + 1.2, p.z, 6, 0xffffff, 6, .3); sfx.hit(); this.send({ k: 'hit', to: p.pid, dmg: Math.max(1, Math.min(100, Math.round(dmg))) }); return true; }
  hurt(dmg, from) { const g = this.g, p = g.net.players.get(from); if (!this.foe(p) || this.shield > 0 || g.hp <= 0) return; this.by = { pid: from, t: g.time }; if (g.car) g.damage(8); g.hurt(dmg / 100 * g.maxHp() * (g.car ? .5 : 1)); }
  // true: K. o. ist hier erledigt, keine Klinikrechnung
  ko() { const g = this.g, by = this.by && g.time - this.by.t < 8 ? this.by.pid : null; this.by = null; if (by) { this.send({ k: 'ko', by }); g.ui.chat('💥', `${this.name(by)} besiegt dich`); } if (!this.is('duel')) return false; if (g.actors.stars) g.actors.clear(); g.hp = g.maxHp(); this.shield = 3; this.spawn(Math.floor(Math.random() * 12), 12); g.ui.banner('K. O.', by ? `${this.name(by)} war schneller. Weiter geht's!` : 'Weiter geht\'s!', 'bad'); return true; }
  showKo(e, from) { this.g.ui.chat('💥', `${this.name(e.by)} besiegt ${this.name(from)}`); if (e.by === this.g.pid) { this.g.ui.combo('K. O.!'); sfx.ko(); } }

  update(dt) {
    const g = this.g, r = this.r, { pl } = g; this.shield = Math.max(0, this.shield - dt); this.hud(); const show = r?.m === 'crown' && r.ph === 'run'; this.crown.visible = show;
    if (r && g.net.role !== 'host') { r.left = Math.max(0, r.left - dt); r.prot = Math.max(0, r.prot - dt); }
    if (show) { const p = r.hold && g.net.players.get(r.hold), q = r.hold === g.pid ? { x: pl.x, y: pl.y, z: pl.z } : p?.fig ? p : { x: r.at[0], y: -1.6, z: r.at[1] }; this.crown.position.set(q.x, q.y + 3.5 + Math.sin(g.time * 3) * .15, q.z); this.crown.rotation.y = g.time * 1.6; if (Math.random() < .4) g.fx.spark(q.x, q.y + 3.4, q.z, 1, 0xffd84d, 2, .6); }
    if (!this.live || (this.sendT -= dt) > 0) return; this.sendT = .25;
    if (r.m === 'crown' && r.hold !== g.pid && r.prot <= 0) { const t = this.target(), y = r.hold ? t?.y : 0; if (t && dist(t.x, t.z, pl.x, pl.z) < (g.car || t.v ? 5.2 : 2.8) && Math.abs(pl.y - y) < 4) this.send({ k: 'grab' }); }
    if (r.m === 'crown' && r.hold === g.pid && g.car?.spec.fly) g.ui.combo('In der Luft zählt die Krone nicht!');
    if (r.m === 'smash') { const n = Math.min(9e7, Math.round((g.me.stats.dmg || 0) - this.base)); if (n > this.best) { this.best = n; this.send({ k: 'pts', n }); } }
    if (r.m === 'race' && g.q.race && this.best < DONE) { const q = g.q.race, c = g.q.cp(); if (c && q.t > 0) { const n = Math.max(0, Math.round((q.i - 1) * 1000 + 999 - Math.min(999, dist(c[0], c[1], pl.x, pl.z)))); if (n > this.best) { this.best = n; this.send({ k: 'pts', n }); } } }
  }
  hud() {
    const r = this.r, e = $('party'); e.hidden = !r; if (!r) { this.htm = ''; return; } const s = Math.max(0, Math.ceil(r.left)), M = MODES[r.m], l = this.ranks(), mine = l.findIndex(q => q.p === this.g.pid), top = l.slice(0, 5); if (mine > 4) top[4] = l[mine];
    const rows = r.ph === 'wait' ? [`${r.js.length} dabei`, M.how] : top.map(q => `${l.indexOf(q) + 1}. ${r.hold === q.p ? '👑 ' : ''}${this.name(q.p)}|${this.text(q.n)}`), btn = r.ph === 'end' || r.ph === 'run' && r.m === 'race' && !this.in ? '' : this.in ? 'Aussteigen' : 'Mitmachen', sig = [M.name, s, btn, mine, ...rows].join('~'); if (sig === this.htm) return; this.htm = sig;
    const [h, body, b] = e.children; h.textContent = `${M.icon} ${M.name} · ${r.ph === 'end' ? 'Ende' : r.ph === 'wait' ? `Start in ${s}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`}`; body.replaceChildren(...rows.map((t, i) => { const d = document.createElement('div'), [a, c] = t.split('|'); d.append(a); if (c) { const q = document.createElement('i'); q.textContent = c; d.append(q); if (top[i].p === this.g.pid) d.className = 'me'; } return d; })); b.hidden = !btn; b.textContent = btn; b.className = this.in ? 'out' : '';
  }
}
export const nearFree = (g, x, z) => { for (let R = 3; R < 26; R += 1.5) for (let i = 0; i < 12; i++) { const q = { x: x + Math.cos(i * .5236) * R, z: z + Math.sin(i * .5236) * R }; if (isLand(q.x, q.z) && !onRoad(q.x, q.z, -1) && !g.world.col.push({ ...q }, .6, .5, 1.9)) return q; } return null; };
