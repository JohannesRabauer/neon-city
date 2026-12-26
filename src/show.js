// Große Momente: Stufenaufstieg, Festnahme, K. o., Siege. Sie nehmen sich Zeit, zeigen, was passiert ist, und warten, bis es ruhig ist.
import { tr } from './i18n.js';
import * as THREE from 'three';
import { clamp, dist } from './logic.js';
import { sfx } from './audio.js';
import { usd } from './ui.js';

const $ = id => document.getElementById(id), rand = (a, b) => a + Math.random() * (b - a), CONF = [0xff3df2, 0x19f0ff, 0xffd84d, 0x37ff9f, 0xff5c3a];
const node = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };

export class Show {
  constructor(g) {
    this.g = g; this.q = []; this.cur = null; this.slowT = 0; this.slowR = 1; this.down = null; this.view = null; this.peak = 0;
    const mat = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    this.rings = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 48), mat(0x19f0ff)); m.rotation.x = -Math.PI / 2; m.visible = false; g.scene.add(m); return { m, t: 0 }; });
    this.pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 40, 20, 1, true), mat(0x19f0ff)); this.pillar.visible = false; g.scene.add(this.pillar); this.pt = 0;
    $('moment').querySelector('button').onclick = () => this.next();
  }
  get alone() { return !this.g.net?.players.size; }
  // Zeitlupe nur allein: Im Mehrspieler läuft die Zeit für alle gleich.
  slow(t, r = .3) { if (!this.alone) return; this.slowT = Math.max(this.slowT, t); this.slowR = r; }
  pace(dt) { if (this.slowT <= 0) return 1; this.slowT -= dt; return this.slowT < .25 ? this.slowR + (1 - this.slowR) * (1 - this.slowT / .25) : this.slowR; }
  ring(x, y, z, color, R = 12, t = .9, wait = 0) { const r = this.rings.find(q => q.t <= 0) || this.rings[0]; Object.assign(r, { t, d: t, R, wait }); r.m.material.color.set(color); r.m.position.set(x, y + .15, z); r.m.visible = false; }
  beam(color) { const { pl } = this.g; this.pt = 1; this.pillar.material.color.set(color); this.pillar.position.set(pl.x, pl.y + 20, pl.z); }
  confetti(n = 60) { const { pl, wreck } = this.g; for (let i = 0; i < n; i++) { const a = rand(0, 6.283), q = rand(1, 6); wreck.bit(pl.x + Math.sin(a) * .6, pl.y + 1.6, pl.z + Math.cos(a) * .6, rand(.14, .26), CONF[i % 5], Math.sin(a) * q, rand(9, 16), Math.cos(a) * q, true); } }
  // Ruhig heißt: keine Verfolgung, kein Rennen, kein Kampf. Sonst erscheint der Moment klein am Rand.
  calm() { const g = this.g; return !this.down && !g.actors.stars && !g.q.race && !g.party.live && !(g.car && Math.abs(g.car.v) > 12) && !g.fight.list.some(e => dist(e.x, e.z, g.pl.x, g.pl.z) < 40); }

  // o: kind (level|win|team|gold|bust|ko), icon, from, title, sub, lines [[Text, Wert, Art]], dur, stay, fn
  moment(o) { const l = this.q.find(q => q.kind === 'level' && o.kind === 'level' && q !== this.cur); if (l) { l.icon = o.icon; l.title = o.title; l.lines = [...l.lines.filter(a => a[2] === 'new'), ...o.lines]; return; } if (this.q.length > 5) this.q.splice(1, 1); this.q.push(o); }
  begin(o) {
    const g = this.g, { pl } = g, e = $('moment'), big = !!o.stay || this.calm(); this.cur = o; o.t = 0; o.big = big; o.dur = (o.dur || 3.6) + (o.lines?.length || 0) * .28; if (!big) o.dur = Math.min(o.dur, 4.2);
    e.hidden = false; e.className = ''; void e.offsetWidth; e.className = `on ${o.kind} ${big ? 'large' : 'mini'}`; e.querySelector('.badge').replaceChildren(node('b', String(o.from ?? o.icon ?? ''))); e.querySelector('h2').textContent = o.title; e.querySelector('p').textContent = o.sub || '';
    const ul = e.querySelector('ul'); ul.replaceChildren(); o.rows = (o.lines || []).slice(0, 7).map(([a, v, art]) => { const li = node('li', undefined, art || ''), b = node('b', typeof v === 'number' ? '' : v); li.append(node('span', a), b); ul.append(li); return { li, b, v: typeof v === 'number' ? v : null, art, t: 0 }; });
    e.querySelector('button').hidden = !o.stay; o.shown = 0;
    if (o.kind === 'bust' || o.kind === 'ko') return; // Ton und Bild kamen schon in der Szene davor
    const c = { level: 0x19f0ff, win: 0xffd84d, gold: 0xffd84d, team: 0xff3df2 }[o.kind] || 0x19f0ff; (sfx[o.sound || o.kind] || sfx.win)(); g.fx.spark(pl.x, pl.y + 1, pl.z, big ? 160 : 60, c, 11, 1.4);
    for (let i = 0; i < (big ? 3 : 1); i++) this.ring(pl.x, pl.y, pl.z, c, 9 + i * 5, 1, i * .16); if (!big) return; this.beam(c); this.confetti(o.kind === 'level' ? 50 : 80); g.fx.shake = Math.max(g.fx.shake, .35); this.slow(1.1, .3); if (!g.car) this.view = { t: o.dur * .8, spin: .8, dist: 5.4, pitch: .16 };
    if (o.kind === 'team') for (let i = 0; i < 5; i++) setTimeout(() => g.fx.firework(pl.x + rand(-25, 25), pl.z + rand(-25, 25), 20), 300 + i * 380);
  }
  next() { const o = this.cur; if (!o) return; this.cur = null; this.q.shift(); this.view = null; const e = $('moment'); e.classList.add('off'); setTimeout(() => { if (!this.cur) e.hidden = true; }, 350); o.fn?.(); }

  // --- Festnahme und K. o. als Szene. Mitspieler können dich befreien, solange sie läuft. ---
  fall(k, done) {
    const g = this.g; if (this.down) return; const help = !this.alone, max = help ? 14 : k === 'bust' ? 3.6 : 3; if (g.car) g.leave(true); g.pass = g.ride = g.emote = null; g.task = null; if (g.building) g.toggleBuild(); g.ui.close();
    this.down = { k, t: 0, max, help, done, step: 0 }; g.lock = true; if (help) g.net.event({ k: 'sos', w: k }); this.slow(1.5, .25); this.view = { t: 99, spin: .35, dist: 6.2, pitch: .2 }; document.body.classList.add(k === 'bust' ? 'busted' : 'knocked'); sfx[k === 'bust' ? 'cuffs' : 'fade'](); if (this.cur) this.next(); g.fx.shake = .6; g.ui.bar(null);
  }
  free(name) { const d = this.down, g = this.g; if (!d || d.step > 1) return; this.up(); g.hp = Math.max(g.hp, g.maxHp() * .6); if (d.k === 'bust') { g.actors.stars = Math.max(1, g.actors.stars - 1); for (const c of g.actors.cops) c.stun = 7; for (const u of g.actors.units) u.stun = 5; } g.party.shield = 3; g.addXp(40, true); this.moment({ kind: 'team', icon: '🤝', title: tr('BEFREIT!'), sub: tr`${name} hat dich rausgeholt`, dur: 2.6 }); }
  up() { const g = this.g; if (this.down?.help) g.net.event({ k: 'sos', w: 'ok' }); this.down = null; g.lock = false; this.view = null; document.body.classList.remove('busted', 'knocked'); $('stamp').hidden = true; }
  scene(dt) {
    const d = this.down, g = this.g, s = $('stamp'); d.t += dt; g.lock = true; g.actors.bust = 0;
    if (!d.step && d.t > .55) { d.step = 1; s.hidden = false; s.className = d.k; s.firstElementChild.textContent = d.k === 'bust' ? tr('VERHAFTET') : tr('K. O.'); sfx.stamp(); g.fx.shake = .9; }
    if (d.step === 1) { const n = Math.ceil(d.max - d.t); s.lastElementChild.textContent = d.help ? tr`Halte durch! Ein Freund kann dich in ${Math.max(0, n)} s rausholen` : d.k === 'bust' ? tr('Hände hoch! Keine Bewegung!') : tr('Alles wird dunkel …'); g.ui.prompt('p-use', 'E', d.help && d.t > 2 ? tr('Aufgeben') : ''); if (d.t >= d.max) { d.step = 2; d.t = 0; $('fade').classList.add('on'); g.ui.prompt('p-use', 'E', ''); } }
    else if (d.step === 2 && d.t > .7) { d.step = 3; const rep = d.done(); this.up(); g.lock = true; this.hold = true; this.q.unshift({ stay: true, dur: 14, ...rep, fn: () => { this.hold = false; g.lock = false; $('fade').classList.remove('on'); this.view = g.car ? null : { t: 1.6, spin: .5, dist: 6, pitch: .3 }; sfx.door(); } }); if (this.cur) { this.cur = null; } }
  }
  giveUp() { if (this.down?.step === 1 && this.down.t > 1) this.down.t = this.down.max; else if (this.cur?.stay && this.cur.t > 1) this.next(); }

  update(dt) {
    const g = this.g; if (!g.playing) return; this.peak = g.actors.stars ? Math.max(this.peak, g.actors.stars) : this.peak;
    document.body.classList.toggle('staged', !!this.down || !!this.hold || !!this.cur?.big); if (this.down) this.scene(dt); if (this.hold) g.lock = true;
    if (!this.cur && this.q.length && !g.ui.open && (!this.down)) this.begin(this.q[0]);
    const o = this.cur; if (o) {
      o.t += dt; const e = $('moment'); if (o.from !== undefined && !o.flip && o.t > .75) { o.flip = true; const b = e.querySelector('.badge'); b.replaceChildren(node('b', String(o.icon))); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); sfx.stamp(); }
      o.rows.forEach((r, i) => { if (o.t < .8 + i * .28) return; if (!r.t) { r.li.classList.add('in'); sfx.tick(); } r.t += dt; if (r.v !== null) { const v = Math.round(r.v * clamp(r.t / .7, 0, 1)); r.b.textContent = r.art === 'xp' ? `+${v} XP` : r.art === 'minus' ? `−${usd(v)}` : r.art === 'num' ? String(v) : `+${usd(v)}`; } });
      if (o.t > o.dur) this.next();
    }
    if (this.view && (this.view.t -= dt) <= 0) this.view = null;
    for (const r of this.rings) { if (r.t <= 0) continue; if (r.wait > 0) { r.wait -= dt; continue; } r.t -= dt; const k = 1 - Math.max(0, r.t) / r.d; r.m.visible = r.t > 0; r.m.scale.setScalar(.4 + r.R * (1 - (1 - k) ** 2)); r.m.material.opacity = (1 - k) * .9; }
    if (this.pt > 0) { this.pt = Math.max(0, this.pt - dt * .5); this.pillar.visible = this.pt > 0; this.pillar.material.opacity = Math.min(1, this.pt * 2) * .32; const w = .6 + (1 - this.pt) * .7; this.pillar.scale.set(w, 1, w); }
  }
}
