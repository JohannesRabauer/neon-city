// Zerstörung im Spiel: Rammen, Trümmer, Einstürze, Autowracks, Schadenssumme und Wiederaufbau.
import { tr } from './i18n.js';
import * as THREE from 'three';
import { surface, KINDS } from './surface.js';
import { Geo, group, makeVehicle, dispose } from './models.js';
import { dress } from './cars.js';
import { open, kill, support, redraw, mend, mesh, copyParts, cellPos, rest, near, clumps, pack } from './break.js';
import { WANTED, INSURE } from './data.js';
import { dist, clamp, baseHeight, isLand, WORLD } from './logic.js';
import { sfx } from './audio.js';
import { usd } from './ui.js';
import { Rigid } from './rigid.js';

const rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const GREY = [0xc9b8a8, 0x9a8f99, 0xe6dccf];

export class Wreck {
  constructor(g, small) {
    this.g = g; this.live = new Set(); this.flying = []; this.fallers = []; this.heat = 0; this.bill = 0; this.coll = 0; this.chain = { n: 0, sum: 0, t: 0 }; this.slow = 0; this.tick = 0; this.lost = []; this.fuel = []; g.world.wheelS.biz = 'wheel'; for (const S of g.world.things.values()) if (S.kind === 'synd') S.biz = 'tower'; this.biz = {}; for (const S of g.world.things.values()) if (S.biz) this.biz[S.biz] = S;
    this.N = small ? 520 : 1700; this.D = small ? 60 : 150; this.small = small; this.P = 60; this.o = new THREE.Object3D(); this.col = new THREE.Color();
    const inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; for (let i = 0; i < n; i++) { m.setMatrixAt(i, HIDE); m.setColorAt(i, this.col.set(0xffffff)); } g.scene.add(m); return m; };
    this.bits = Array.from({ length: this.N }, () => ({ t: 0 })); this.bm = inst(new THREE.BoxGeometry(1, 1, 1).setAttribute('kind', new THREE.BufferAttribute(new Float32Array(24).fill(Object.keys(KINDS).indexOf('rock')), 1)), surface(new THREE.MeshLambertMaterial()), this.N); this.bm.castShadow = !small; this.bi = 0;
    this.puffs = Array.from({ length: this.D }, () => ({ t: 0 })); this.dm = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ transparent: true, opacity: .5, depthWrite: false }), this.D); this.di = 0;
    this.scrap = Array.from({ length: this.P }, () => ({ t: 0 })); this.sm = inst(new THREE.OctahedronGeometry(.34), new THREE.MeshBasicMaterial(), this.P); this.si = 0;
    this.rig = new Rigid(this, small);
  }
  // --- Kleinteile ---
  bit(x, y, z, s, color, vx, vy, vz, flat = false) { const i = this.bi = (this.bi + 1) % this.N, b = this.bits[i]; Object.assign(b, { x, y, z, w: s * rand(.6, 1.5), h: s * (flat ? .25 : rand(.4, 1)), d: s * rand(.6, 1.4), vx, vy, vz, a: rand(0, 6), b: rand(0, 6), wa: rand(-9, 9), wb: rand(-9, 9), t: rand(14, 24), rest: false }); this.bm.setColorAt(i, this.col.set(color)); this.bm.instanceColor.needsUpdate = true; }
  puff(x, y, z, s, color = 0xe8d6cf) { const i = this.di = (this.di + 1) % this.D; Object.assign(this.puffs[i], { x, y, z, s, t: 1, vx: rand(-2, 2), vy: rand(.6, 2.6), vz: rand(-2, 2), a: rand(0, 6), k: rand(.5, .9) }); this.dm.setColorAt(i, this.col.set(color)); this.dm.instanceColor.needsUpdate = true; }
  drop(x, y, z, v) { const i = this.si = (this.si + 1) % this.P, s = this.scrap[i]; if (s.t > 0) this.g.me.scrap += s.v; Object.assign(s, { x, y, z, vx: rand(-4, 4), vy: rand(4, 8), vz: rand(-4, 4), v, t: 45, age: 0 }); this.sm.setColorAt(i, this.col.set(v > 60 ? 0xffd84d : 0x19f0ff).multiplyScalar(1.6)); this.sm.instanceColor.needsUpdate = true; }
  burst(x, y, z, n, colors, sp, dx = 0, dz = 0, s = .55) { for (let i = 0; i < n; i++) { const a = rand(0, 6.28), q = rand(.2, 1) * sp * .5; this.bit(x + rand(-.8, .8), Math.max(y < -20 ? -39.8 : .2, y + rand(-1, 1)), z + rand(-.8, .8), rand(.5, 1.3) * s, pick(colors), dx * rand(.3, 1) + Math.sin(a) * q, rand(1, 4) + sp * .3, dz * rand(.3, 1) + Math.cos(a) * q, Math.random() < .4); } }
  palette(S, cell) {
    if (!S.pal) { if (S.grid && !S.pieces) return GREY; S.pal = new Map(); if (S.grid) for (const p of S.pieces) { const c = p.c ?? p.gable?.[6]; if (c === undefined || p.cell < 0) continue; const a = S.pal.get(p.cell); a ? a.push(c) : S.pal.set(p.cell, [c]); } else { const a = S.parts.filter(p => p.b).map(p => p.b[6]); S.pal.set(0, a.length ? a : S.cols || GREY); } }
    return S.pal.get(cell) || GREY;
  }
  fly(o, x, y, z, vx, vy, vz, r = .6, t = 9) { while (this.flying.length > 26) this.unfly(this.flying[0]); o.position.set(x, y, z); this.g.scene.add(o); this.flying.push({ o, vx, vy, vz, wx: vz * .28 + rand(-1, 1), wz: -vx * .28 + rand(-1, 1), wy: rand(-2, 2), r, t }); }
  unfly(f) { this.flying.splice(this.flying.indexOf(f), 1); f.keep ? f.o.removeFromParent() : dispose(f.o); }

  // --- Schaden an Dingen ---
  legal(S) { const g = this.g, s = g.q.a?.s; return !!(S?.k.evil || s?.rush || s?.demo?.includes(S?.id) || (S?.b && g.world.owners[S.b.id]?.pid === g.pid) || (S?.biz && g.me.biz[S.biz]) || S?.p?.o === g.pid || S?.lot === g.pid); }
  locked(S) { return S.k.lock && (this.g.me.miss[S.k.lock] || 0) < 4; }
  power(v) { return Math.sqrt(v.spec.mass || 1) * (1 + (v.ram || 0) * .22); }
  // Vor der normalen Kollision: bricht durch, was der Wucht nicht standhält.
  ram(v, p, r, speed = v.v, mx = Math.sin(v.mh), mz = Math.cos(v.mh)) {
    let sp = Math.abs(speed); if (sp < 2.5) return speed; const g = this.g, col = g.world.col, s = Math.sign(speed), dx = mx * s, dz = mz * s, P = this.power(v), y0 = v.y + .6, y1 = v.y + 1.5, done = new Set(), mine = v === g.car || v.by; let broke = 0, heavy = false;
    const touch = c => { if (c.y1 <= y0 || c.y0 >= y1) return false; const nx = clamp(p.x, c.x0, c.x1) - p.x, nz = clamp(p.z, c.z0, c.z1) - p.z, d = Math.hypot(nx, nz); return d < r + .05 && (d < 1e-6 || nx * dx + nz * dz > d * .3); };
    for (const c of col.query(p.x - r, p.z - r, p.x + r, p.z + r)) {
      if (c.rig && touch(c)) { sp = this.rig.ram(c.rig, dx, dz, sp, P); continue; } const S = c.S; if (!S || done.has(S) || !touch(c)) continue; done.add(S); if (sp * P < S.k.str * (S.grid ? .5 : 1) || this.locked(S)) continue;
      // Jede Zelle kostet Schwung. Reicht er nicht für alle, brechen nur die nächsten: Der Wagen frisst sich hinein, statt abzuprallen.
      let cells = [0]; const e = S.k.str * (S.grid ? 1.5 : 2.6) / P / P; if (S.grid) { open(S, col); const D = new Map(); for (const b of col.query(p.x - r - .4, p.z - r - .4, p.x + r + .4, p.z + r + .4)) { if (b.S !== S || b.y1 <= v.y + .1 || b.y0 >= v.y + 2.1) continue; const nx = clamp(p.x, b.x0, b.x1) - p.x, nz = clamp(p.z, b.z0, b.z1) - p.z, d = Math.hypot(nx, nz); if (d < r + .35 && nx * dx + nz * dz > -.5) D.set(b.cell, Math.min(d, D.get(b.cell) ?? 9)); } cells = [...D].sort((a, b) => a[1] - b[1]).map(q => q[0]).slice(0, Math.max(1, Math.floor(sp * sp / e))); if (!cells.length) continue; }
      const n = cells.length, left = sp * sp - n * e; if (S.grid) cells = this.ragged(S, cells, clamp(left / 900, 0, .4)); if (!this.smash(S, cells, { dx: dx * sp, dz: dz * sp, sp, mine })) continue;
      sp = Math.max(sp * .45, Math.sqrt(Math.max(0, left))); broke += n * S.k.str; heavy ||= S.k.str > 7;
    }
    if (broke && v === g.car) { v.from(dx, dz); g.hurtCar(broke * (heavy ? .1 : .06) / P); g.fx.shake = Math.max(g.fx.shake, clamp(broke / 130, .12, heavy ? .6 : .2)); }
    return sp * s;
  }
  // Ausgefranster Rand: Nachbarzellen brechen zufällig mit, nach oben etwas häufiger.
  ragged(S, cells, k) { if (k <= 0) return cells; const out = new Set(cells); for (const c of cells) for (const n of near(S, c)) if (!out.has(n) && Math.random() < k * (n > c ? 1 : .6)) out.add(n); return [...out]; }
  // Kernfunktion. o: dx,dz,sp = Richtung und Wucht, mine = Spieler zahlt, remote = kam übers Netz
  smash(S, cells, o = {}) {
    const g = this.g, col = g.world.col; if (S.razed || this.locked(S) && !o.remote) return 0; const before = S.lost, out = kill(S, cells, col); if (!out.length) return 0; S.t = g.time; this.live.add(S); S.far = !!o.remote; if (o.remote) { S.mate = o.from; S.mateT = g.time; if (!(g.time - S.mineT < 25)) S.mine = false; } else { S.mine = !!o.mine; if (S.mine) S.mineT = g.time; } S.legal = this.legal(S); if (S.k.boom) this.fuel.push({ x: S.x, z: S.z, t: rand(.12, .4), mine: !!o.mine, far: !!o.remote }); const sp = Math.min(30, o.sp || 9), near = dist(S.x, S.z, g.pl.x, g.pl.z) < 190;
    if (near) {
      if (!S.grid) { const m = S.mesh ? S.mesh.clone() : copyParts(S, S.h / 2), l = Math.hypot(o.dx || 0, o.dz || 0) || 1, k = clamp(sp * .55, 3, 13); if (S.mesh) { const a = S.mesh.position; this.fly(m, a.x, a.y, a.z, (o.dx || rand(-3, 3)) / l * k, 4 + sp * .22, (o.dz || rand(-3, 3)) / l * k, .4); this.flying.at(-1).keep = true; } else this.fly(m, S.x, S.h / 2, S.z, (o.dx || rand(-3, 3)) / l * k, 3.5 + sp * .25, (o.dz || rand(-3, 3)) / l * k, S.h > 3 ? .7 : .4); if (S.kind !== 'wheel') this.flying.at(-1).frag = this.palette(S, 0); else this.rollWheel(o.dx); this.burst(S.x, Math.min(1.5, S.h / 2), S.z, 5, this.palette(S, 0), sp, o.dx, o.dz, .3); if (S.kind === 'lamp') g.fx.spark(S.x, 1.5, S.z, 26, 0x19f0ff, 9, .6); }
      else { const n = clamp(Math.round((this.small ? 40 : 130) / out.length), 1, this.small ? 4 : 7), cs = S.k.cs, k = Math.max(1, Math.floor(out.length / 90)); for (let i = 0; i < out.length; i += k) { const c = out[i], [x, y, z] = cellPos(S, c); this.burst(x, y, z, n, this.palette(S, c), sp, (o.dx || 0) * .55, (o.dz || 0) * .55, cs * (n > 3 ? .34 : .46)); if (i % 3 < k) this.puff(x, y, z, rand(1, 1.6 + cs)); } g.fx.spark((cellPos(S, out[0]))[0], 1.4, cellPos(S, out[0])[2], 14, 0xffe2a0, 8, .5); }
      this.noise(S.k.str > 7 ? 1 : .5);
    }
    if (o.remote && o.fire && near) this.rig.fire.view(S, out);
    if (S.grid) S.chk = Math.min(S.chk > 0 ? S.chk : 9, .22);
    if (!o.remote) { g.net.event({ k: 'smash', s: S.id, c: pack(out), ...(o.fire && { f: 1 }) }); this.account(S, (S.lost - before) * S.v, out[0]); if (S.razed) this.razed(S); } return out.length;
  }
  thud(v) { const t = this.g.time; if (v < .05 || t - (this.tt || -9) < .09) return; this.tt = t; sfx.thud(v); }
  noise(v) { const t = this.g.time; if (t - (this.nt || -9) < .07) return; this.nt = t; sfx.smash(v); }
  razed(S) { if (S.told) return; S.told = true; const g = this.g; if (!S.mine) return; if (S.grid && S.h > 3) { g.stat('razed', 1); if (g.q.a?.s?.demo) return; } if (S.kind === 'house' && !S.legal) { g.rep(-8); g.ui.toast(tr('Hier hat jemand gewohnt. Dein Ruf im Viertel leidet.'), 'bad'); } if (S.kind === 'synd') { g.addXp(1500, true); g.show.moment({ kind: 'win', icon: '👑', title: tr('DER TURM FÄLLT'), sub: tr('KRONOS ist Geschichte'), lines: [[tr('Erfahrung'), 1500, 'xp']] }); } }
  // Geld, Fahndung, Schrott, Kette
  account(S, v, cell = 0, at) {
    const g = this.g; if (!S.mine || !(v > 0)) return; const me = g.me, C = this.chain, s = g.q.a?.s; g.stat('smash', 1); g.stat('dmg', Math.round(v)); C.n++; C.sum += v; C.t = 3.2; if (me.stats.smash === 1) g.ui.toast(tr('Alles hier geht kaputt! Schrott bringt Geld im ANKAUF, aber Schaden lockt die Polizei an.'));
    const k = s?.rush ? .008 : S.v > 40000 ? .02 : .04, [x, y, z] = at || (S.grid ? cellPos(S, cell) : [S.x, 1, S.z]); this.owe = (this.owe || 0) + v * k; if (this.owe > 6) { const n = clamp(Math.round(this.owe / 40), 1, 5), q = Math.round(this.owe / n); for (let i = 0; i < n; i++) this.drop(x, Math.min(y, 8), z, q); this.owe = 0; }
    if (s?.rush) { g.q.a.score = (g.q.a.score || 0) + v; return; } if (S.legal || g.party.coop) return; if (s?.demo) { this.coll += v; return; }
    this.heat += v; if (S.kind === 'house') g.rep(-1); const q = WANTED.filter(w => this.heat >= w).length; if (q > g.actors.stars) g.crime(q - g.actors.stars, tr`Sachbeschädigung! ${usd(Math.round(this.heat))} Schaden`); else if (g.actors.stars) g.actors.lost = 0;
  }
  cover(n) { const l = this.g.me.ins; return Math.round(n * (1 - (l ? INSURE[l - 1][1] / 100 : 0))); }
  // Rechnung bei Verhaftung: 30 % des Schadens, minus Versicherung, höchstens die Hälfte des Geldes
  settle() { const n = Math.min(Math.round(this.g.me.money * .5), this.cover(this.heat * .3)); this.heat = 0; return n; }
  // Treibstofftanks fliegen kurz nach dem Treffer in die Luft und reißen Nachbarn mit
  tanks(dt) { for (const q of [...this.fuel]) if ((q.t -= dt) <= 0) { this.fuel.splice(this.fuel.indexOf(q), 1); for (let i = 0; i < 5; i++) this.puff(q.x + rand(-2, 2), 2 + i, q.z + rand(-2, 2), 3.4, 0x4a4456); this.mute = q.far; this.g.fight.explode(q.x, 1.6, q.z, 8, 70, q.mine); this.mute = false; this.g.show.ring(q.x, 0, q.z, 0xff7a1f, 14, .8); } }
  // --- Einsturz ---
  part(S, cells) { // Teilnetz als fallendes Stück
    const inv = new Uint8Array(S.n).fill(1); for (const c of cells) inv[c] = 0; const o = new THREE.Group(), y0 = Math.min(...cells.map(c => cellPos(S, c)[1])) - 2; let cx = 0, cz = 0; for (const c of cells) { const p = cellPos(S, c); cx += p[0] / cells.length; cz += p[2] / cells.length; }
    for (const [ref, G] of mesh({ ...S, dead: inv, razed: true }, true, cells.flatMap(c => S.by.get(c) || []))) if (ref.mesh.material.blending !== THREE.AdditiveBlending) { const m = G.mesh(ref.mesh.material); m.castShadow = ref.mesh.castShadow; m.position.set(-cx, -y0, -cz); o.add(m); } o.position.set(cx, y0, cz); return { o, y0, x: cx, z: cz };
  }
  // Große Einstürze zerfallen in Brocken: Sie kippen einzeln, reißen auseinander und zerplatzen am Boden.
  fall(S, cells, dx = 0, dz = 0, big = false) {
    if (this.rig?.on && !big && dist(S.x, S.z, this.g.pl.x, this.g.pl.z) < 200) { this.rig.loose(S, cells, dx, dz); this.shut(S, cells); return; }
    const g = this.g, before = S.lost, show = dist(S.x, S.z, g.pl.x, g.pl.z) < 260, A = S.grid.nx * S.grid.nz, low = Math.floor(Math.min(...cells) / A), size = big ? clamp(Math.ceil(Math.cbrt(cells.length / (this.small ? 8 : 20)) * 1.5), 4, 9) : 4;
    for (const h of S.hang) if (cells.includes(h.cell)) h.m.visible = false; const parts = [];
    if (show) for (const q of clumps(S, cells, size)) { if (q.length < 3 || parts.length > (this.small ? 16 : 44)) { for (const c of q.slice(0, 6)) { const [x, y, z] = cellPos(S, c); this.bit(x, y, z, S.k.cs * .6, pick(this.palette(S, c)), dx * 3 + rand(-1, 1), rand(-1, 1), dz * 3 + rand(-1, 1)); } continue; } parts.push([q, this.part(S, q)]); }
    kill(S, cells, g.world.col); S.t = g.time; if (big) this.parting(S, cells.length);
    for (const [q, p] of parts) { const l = Math.floor(q[0] / A) - low, ox = p.x - S.x, oz = p.z - S.z, R = Math.hypot(ox, oz) || 1, up = Math.max(...q.map(c => cellPos(S, c)[1])) - p.y0; g.scene.add(p.o); this.fallers.push({ ...p, S, pal: this.palette(S, q[0]), n: q.length, v: 0, y: 0, top: up, big, wait: big ? l * .012 + rand(0, .12) : 0, vx: dx * (big ? 1.2 + l * .16 : .6) + ox / R * rand(0, big ? 1.6 : .5), vz: dz * (big ? 1.2 + l * .16 : .6) + oz / R * rand(0, big ? 1.6 : .5), wx: (dz || rand(-.4, .4)) * rand(.1, big ? .5 : 1.2), wz: -(dx || rand(-.4, .4)) * rand(.1, big ? .5 : 1.2), r: Math.cbrt(q.length) * S.k.cs * .6 }); }
    if (big && S.h > 14 && (dx || dz) && !S.far && !(S.depth > 1)) this.domino = { S, t: 1.1 + Math.sqrt(S.h) * .12, x: S.x + dx * (S.w / 2 + 5), z: S.z + dz * (S.d / 2 + 5), mine: S.mine };
    this.account(S, (S.lost - before) * S.v, cells[0], [S.x, 2, S.z]);
  }
  // Zellen verschwinden (sie leben als Körper weiter), Schaden wird gezählt
  shut(S, cells) { if (!cells.length) return; const before = S.lost; for (const h of S.hang) if (cells.includes(h.cell)) h.m.visible = false; kill(S, cells, this.g.world.col); S.t = this.g.time; this.account(S, (S.lost - before) * S.v, cells[0], [S.x, 2, S.z]); }
  collapse(S, c) {
    if (this.rig?.on && dist(S.x, S.z, this.g.pl.x, this.g.pl.z) < 200) { if (S.k.str > 7) sfx.rumble(); this.parting(S, 1); if (this.rig.topple(S, c)) return; }
    const g = this.g, A = S.grid.nx * S.grid.nz, all = rest(S), up = all.filter(i => i >= (c.l + 1) * A); let low = all.filter(i => i < (c.l + 1) * A && (!c.l || i >= c.l * A)); if (S.k.str > 7) { sfx.rumble(); g.fx.shake = Math.max(g.fx.shake, clamp(1.1 - dist(S.x, S.z, g.pl.x, g.pl.z) / 90, 0, .9)); }
    if (c.l < 5 || up.length > all.length * .35) low = all.filter(i => i < (c.l + 1) * A); const l = Math.hypot(c.dx, c.dz) || 1; if (up.length) this.fall(S, up, c.dx / l, c.dz / l, true); if (low.length) { const before = S.lost; kill(S, low, g.world.col); const k = Math.max(1, Math.floor(low.length / 50)); for (let j = 0; j < low.length; j += k) { const i = low[j], [x, y, z] = cellPos(S, i); this.burst(x, y, z, 2, this.palette(S, i), 6, 0, 0, .55); if (j % 2 < k) this.puff(x, y, z, 3); } this.account(S, (S.lost - before) * S.v, low[0]); }
    this.finish(S);
  }
  finish(S) {
    const g = this.g; if (S.razed) { this.rubble(S); this.razed(S); if (S.mine && S.v > 800) { const p = S.mate && g.time - S.mateT < 25 && g.net.players.get(S.mate), x = Math.round((20 + Math.sqrt(S.v) * .9) * (p ? 2 : 1)), t = p ? tr`Team-Abriss mit ${p.name} · doppelte XP: +${x}` : tr`${usd(S.v)} Schaden · +${x} XP`; g.addXp(x, true); if (p) g.stat('mates', 1); if (S.h > 8) { g.ui.banner(tr`${S.k.name.toUpperCase()} ABGERISSEN`, t, p ? 'good slam' : 'slam'); sfx.stamp(); g.show.ring(S.x, 0, S.z, p ? 0xff3df2 : 0xffd84d, S.w * 1.8, 1.1); } else g.ui.combo(tr`${S.k.name.toUpperCase()} ABGERISSEN · +${x} XP`); } } const pl = g.pl; if (Math.abs(pl.x - S.x) < S.w / 2 + .5 && Math.abs(pl.z - S.z) < S.d / 2 + .5 && pl.y < 6) g.car ? g.hurtCar(12) : g.hurt(28);
  }
  // Moment des Nachgebens: Staubring und kurzes Innehalten bei großen Gebäuden.
  parting(S, n) { const g = this.g, d = dist(S.x, S.z, g.pl.x, g.pl.z); if (S.h < 9 || d > 140) return; for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; this.puff(S.x + Math.sin(a) * S.w * .6, rand(.5, 4), S.z + Math.cos(a) * S.d * .6, rand(3, 5.5)); } if (S.mine && S.h > 14 && d < 90) g.show?.slow(.55, .35); }
  rubble(S) {
    if (S.rub || S.h < 3) return; const G = new Geo(), c = [...new Set([...this.palette(S, [...S.pal?.keys() || [0]][0]), ...GREY])], n = clamp(Math.round(S.w * S.d / 3), 10, 90); for (let i = 0; i < n; i++) { const s = rand(.35, i % 6 ? 1.1 : 2.2); G.tilt(S.x + rand(-.46, .46) * S.w, rand(0, .3), S.z + rand(-.46, .46) * S.d, s * rand(.8, 1.7), rand(.25, .9), s, pick(c), rand(0, 6), rand(-.4, .4), rand(-.3, .3)); }
    const o = new THREE.Group(); o.add(G.mesh([...S.parts].find(p => p.ref.mesh)?.ref.mesh.material.isMeshLambertMaterial ? S.parts.find(p => p.ref.mesh).ref.mesh.material : new THREE.MeshLambertMaterial({ vertexColors: true }), true)); this.g.scene.add(o); S.rub = o;
  }
  rollWheel(dx) { const q = this.g.world.wheel; q.roll = Math.sign(dx || -1) * 7; q.vy = 0; if (this.g.ride) this.g.act('use'); }
  // --- Explosion ---
  blast(x, y, z, r, mine, depth = 0) {
    const g = this.g, col = g.world.col, hit = new Set(), inR = b => Math.hypot(clamp(x, b.x0, b.x1) - x, clamp(y, b.y0, b.y1) - y, clamp(z, b.z0, b.z1) - z) < r; for (const c of col.query(x - r, z - r, x + r, z + r)) if (c.S && !hit.has(c.S) && inR(c)) hit.add(c.S);
    if (!this.mute) for (const S of hit) { if (this.locked(S)) continue; /* Fernes meldet der Verursacher selbst */ let cells = [0]; if (S.grid) { open(S, col); cells = [...new Set(S.bits.filter(b => Math.hypot(clamp(x, b.x0, b.x1) - x, clamp(y, b.y0, b.y1) - y, clamp(z, b.z0, b.z1) - z) < r * rand(.72, 1.08)).map(b => b.cell))]; } if (cells.length) { S.depth = depth; this.smash(S, cells, { dx: (S.x - x) * .8, dz: (S.z - z) * .8, sp: 14, mine }); if (this.rig && r > 2 && Math.random() < .7) this.rig.fire.start(S, x, y, z, this.small ? 2 : 4); } }
    if (this.rig?.ready) this.rig.blast(x, y, z, r);
    for (const v of [...g.actors.cars]) { const d = Math.hypot(v.x - x, v.y - y, v.z - z); if (d < r + 2 && v !== g.q.prey) { if (v === g.car) { g.hurtCar(26 * (1 - d / (r + 3))); } else this.hitCar(v, 85 * (1 - d / (r + 3.5)), mine, (v.x - x) / (d || 1) * 12, (v.z - z) / (d || 1) * 12, 5); } }
    for (const b of this.bits) if (b.t > 0) { const d = Math.hypot(b.x - x, b.z - z); if (d < r + 2) { b.rest = false; b.vx += (b.x - x) / (d || 1) * 9; b.vz += (b.z - z) / (d || 1) * 9; b.vy = rand(5, 11); } }
  }
  // --- Fahrzeuge ---
  // Erst weißer Dampf, dann grauer Rauch, zuletzt schwarzer Qualm mit Funken und Flammen aus der Haube
  smoke(dt, x, y, z, h, len, hp) {
    const s = hp < 20 ? 2 : hp < 45 ? 1 : 0; if (Math.random() > dt * [2.2, 5, 9][s]) return; const X = x + Math.sin(h) * len, Z = z + Math.cos(h) * len; this.puff(X, y + 1.1, Z, [.35, .55, .8][s], [0xe8e6ee, 0x8b8494, 0x35323c][s]); if (s > 1) this.g.fx.spark(X, y + 1, Z, 2, pick([0xff7a1f, 0xffb02a, 0xffe08a]), 2.4, .5, -3);
  }
  hitCar(v, n, mine, kx = 0, kz = 0, up = 0) {
    if (v.fuse) return; const g = this.g; if (kx || kz) v.from(-kx, -kz); v.hp -= n * (v.spec.tough || 1); if (mine) v.by = true; g.syncCar(v); const k = 1 / (v.spec.mass || 1); v.kx = (v.kx || 0) + kx * k; v.kz = (v.kz || 0) + kz * k; v.ks = rand(-1, 1) * Math.hypot(kx, kz) * .3; if (up) v.ky = up * k; if (n > 6) { this.burst(v.x, v.y + .9, v.z, Math.min(8, 2 + n / 7 | 0), [v.color, v.color, 0x9be8ff, 0x222a44], 7, kx * .4, kz * .4, .32); this.noise(.6); } if (v.hp <= 0) this.ignite(v);
  }
  ignite(v) { const g = this.g; if (v.fuse || g.q.race && v === g.car) return; v.hp = 0; v.fuse = v === g.car ? 3.6 : rand(.7, 2.2); if (v.ai?.mode === 'traffic') v.was = v.type; if (v !== g.q.prey) v.ai = null; const a = g.actors, i = a.units.indexOf(v); if (i >= 0) { if (v.cop) a.removeCop(v.cop); a.units.splice(i, 1); } if (v === g.car) { g.ui.banner(tr('RAUS HIER!'), tr('Dein Fahrzeug explodiert gleich'), 'bad'); sfx.alarm(); } }
  boom(v) {
    const g = this.g, a = g.actors, me = v === g.car; v.fuse = 0; g.syncCar(v); if (me) { g.leave(true); g.hurt(40); } else if (v.by && !g.car && dist(v.x, v.z, g.pl.x, g.pl.z) < 5) g.hurt(24); a.drop(v); const x = v.x, y = v.y, z = v.z, m = makeVehicle(v.type, 0x2b2a33 & ~7 | v.color & 7); dress(m, 4, [3, 3, 3, 3]); m.remove(m.children[2]); if (m.userData.rims.length) { m.userData.rims = m.userData.rims.slice(0, 2); for (let i = 0; i < 2; i++) { const q = new Geo('cloth'); q.cyl(0, 0, 0, .42, .42, .26, 0x20222e, 14, 'x').as('fine').cyl(.02, 0, 0, .26, .26, .26, 0x8a93b0, 10, 'x'); this.fly(group(q, null), x, y + .8, z, rand(-9, 9), rand(8, 14), rand(-9, 9), .42, 9); } } m.rotation.y = v.h; this.fly(m, x, y + .6, z, (v.kx || 0) * .4 + rand(-3, 3), rand(9, 13), (v.kz || 0) * .4 + rand(-3, 3), .5, 12); this.flying.at(-1).keep = true;
    this.burst(x, y + 1, z, 12, [v.color, 0x222a44, v.color, 0x9be8ff], 13, 0, 0, .5); for (let i = 0; i < 4; i++) this.puff(x + rand(-1, 1), y + 1.5, z + rand(-1, 1), 2.6, 0x4a4456); g.fight.explode(x, y + 1, z, 4.6, 40, !!v.by || me);
    const val = Math.max(400, (v.spec.price || 3000) * .2); if (!v.own && v.by) this.account({ kind: 'car', k: { name: v.spec.name }, v: val, x, z, mine: true, legal: false }, val, 0, [x, 1, z]); if (v.own) g.ui.toast(tr`${v.spec.name} ist Schrott. Am Handy unter Autos kannst du die Bergung bezahlen.`, 'bad');
    if (v.was) { for (let i = 0; i < 6; i++) { const n = a.addTraffic(v.was); if (dist(n.x, n.z, g.pl.x, g.pl.z) > 70) break; if (i < 5) a.drop(n); } } else if (v.home) this.lost.push({ p: v.home, t: g.time + 90 });
  }
  // --- Wiederaufbau ---
  cost(S) { return Math.max(10, this.cover(Math.round(S.lost * S.v * .35))); }
  mend(S, quiet) {
    if (S.gone) { this.live.delete(S); return; } if (!S.open) return; this.rig?.ready && this.rig.clear(S); mend(S, this.g.world.col); if (S.rub) { dispose(S.rub); S.rub = null; } if (S.kind === 'wheel') { const q = this.g.world.wheel; q.roll = undefined; q.m.position.set(62, 18.4, 262); q.m.visible = true; } if (S.b?.resident) S.b.resident.visible = !this.g.world.owners[S.b.id]; S.told = false; S.pal = null; S.depth = 0; this.live.delete(S);
    if (!quiet) { const n = Math.min(26, 6 + S.w * 1.2); for (let i = 0; i < n; i++) this.g.fx.spark(S.x + rand(-.5, .5) * S.w, rand(0, Math.min(S.h, 20)), S.z + rand(-.5, .5) * S.d, 3, 0x37ff9f, 3, 1, -2); }
  }
  repair(S) { const g = this.g, own = this.legal(S), c = this.cost(S); if (!g.pay(c)) return; this.mend(S); g.net.event({ k: 'mend', s: S.id }); sfx.build(); if (!own) g.rep(2); g.ui.toast(own ? tr('Alles steht wieder.') : tr('Wieder aufgebaut. Die Nachbarn danken dir. Ruf +2'), 'good'); g.save(); }
  broken(b) { return b?.S?.lost > .4; }
  reset() { if (this.rig?.ready) this.rig.clear(); for (const S of [...this.live]) this.mend(S, true); for (const f of this.fallers) dispose(f.o); this.fallers = []; for (const f of [...this.flying]) this.unfly(f); }
  state() { const o = {}; for (const S of this.live) if (S.open) o[S.id] = S.razed ? [-1] : pack([...S.dead.keys()].filter(c => S.dead[c] || S.tip && S.cells.has(c) && c >= (S.tl < 5 ? 0 : S.tl) * S.grid.nx * S.grid.nz)); return o; }
  load(o) { for (const [id, c] of Object.entries(o)) { const S = this.thing(id); if (S) { open(S, this.g.world.col); kill(S, c === 'all' ? rest(S) : c, this.g.world.col); S.t = this.g.time; this.live.add(S); if (S.razed) { this.palette(S, 0); this.rubble(S); } } } }
  thing(id) { const t = this.g.world.things; return t.get(id) || t.get(Number(id)); }
  // Schüsse schlagen kleine Stücke heraus. Starke Waffen brechen fast immer etwas ab.
  chip(x, y, z, dmg, dx, dz) {
    for (const c of this.g.world.col.query(x - .15, z - .15, x + .15, z + .15)) { const S = c.S; if (!S || c.y0 > y + .15 || c.y1 < y - .15 || this.locked(S)) continue; if (Math.random() > dmg / (S.k.str * (S.grid ? 2.2 : 5))) return; let cells = [0];
      if (S.grid) { open(S, this.g.world.col); const b = S.bits.map(q => [Math.hypot(clamp(x, q.x0, q.x1) - x, clamp(y, q.y0, q.y1) - y, clamp(z, q.z0, q.z1) - z), q.cell]).sort((p, q) => p[0] - q[0])[0]; if (!b || b[0] > .5) return; cells = [b[1]]; } this.smash(S, cells, { dx: dx * 7, dz: dz * 7, sp: 6, mine: true }); return; }
  }
  // Schlag mit dem Schläger
  bat(x, z) { const g = this.g; for (const c of g.world.col.query(x - 1.1, z - 1.1, x + 1.1, z + 1.1)) if (c.S && c.S.k.str < 8 && c.y0 < g.pl.y + 2 && c.y1 > g.pl.y) { const S = c.S; let cells = [0]; if (S.grid) { open(S, g.world.col); const y = g.pl.y + 1.2; cells = [...new Set(S.bits.map(b => [Math.hypot(clamp(x, b.x0, b.x1) - x, clamp(y, b.y0, b.y1) - y, clamp(z, b.z0, b.z1) - z), b.cell]).filter(q => q[0] < 1.3).sort((p, q) => p[0] - q[0]).map(q => q[1]))].slice(0, 4); } if (this.smash(S, cells, { dx: (x - g.pl.x) * 4, dz: (z - g.pl.z) * 4, sp: 8, mine: true })) return true; } for (const v of g.actors.cars) if (dist(v.x, v.z, x, z) < 1.4 + v.spec.len && Math.abs(v.y - g.pl.y) < 2) { this.hitCar(v, 14, true); return true; } return false; }

  // --- Bildschleife ---
  update(dt) {
    const g = this.g, { pl, car } = g, C = this.chain; let work = 0; this.tanks(dt); this.rig?.update(dt);
    for (const S of this.live) {
      if (S.chk > 0 && (S.chk -= dt) <= 0) { S.chk = 0; if (S.tip) { S.chk = .3; continue; } const r = support(S); if (r.crash) this.collapse(S, r.crash); else if (r.fall.length || S.lost > .88 && S.n > 40) { this.fall(S, S.lost > .88 ? rest(S) : r.fall); if (S.razed) { this.rubble(S); this.razed(S); } else S.chk = .3; } }
      if (S.dirty && !(S.rt > g.time) && work < 3) { work++; S.rt = g.time + (S.n > 300 ? .05 : 0); redraw(S, S.veil ? 8 : 5); if (S.dirty) S.rt = 0; }
    }
    for (const v of [...g.actors.cars]) {
      if (v.fuse) { v.fuse -= dt; if (Math.random() < dt * 26) { g.fx.spark(v.x, v.y + 1.3, v.z, 2, pick([0xff5c1a, 0xffb02a]), 3, .7, -4); if (Math.random() < .3) this.puff(v.x, v.y + 1.8, v.z, .9, 0x3a3644); } if (v.fuse <= 0) this.boom(v); }
      else if (v.mesh.visible && v.hp < 60) this.smoke(dt, v.x, v.y, v.z, v.h, v.spec.len, v.hp);
      if (v.kx || v.kz || v.ky) this.shove(v, dt);
    }
    // Brocken fallen, drehen sich und zerplatzen beim Aufschlag in Kleinteile
    if (this.domino && (this.domino.t -= dt) <= 0) { const q = this.domino; this.domino = null; this.blast(q.x, 5, q.z, 4.5, q.mine, (q.S.depth || 0) + 1); }
    for (const f of [...this.fallers]) {
      if (f.wait > 0) { f.wait -= dt; continue; } f.v += 17 * dt; f.y -= f.v * dt; f.x += f.vx * dt; f.z += f.vz * dt; f.o.position.set(f.x, f.y0 + f.y, f.z); f.o.rotation.x += f.wx * dt; f.o.rotation.z += f.wz * dt;
      if (f.y0 + f.y + 2 > (f.in ? -f.top * .55 : .4)) continue; const near = dist(f.x, f.z, pl.x, pl.z);
      if (!f.in) { // Aufschlag
        f.in = true; if (near < 170) { const n = clamp(Math.round(f.n * (this.small ? .12 : .4)), 3, this.small ? 8 : 26), R = f.r + .6; for (let i = 0; i < n; i++) { const a = rand(0, 6.28), q = rand(2, 5 + f.v * .3); this.bit(f.x + Math.sin(a) * R * rand(.2, 1), rand(.3, 1.6), f.z + Math.cos(a) * R * rand(.2, 1), f.S.k.cs * rand(.22, .55), pick(f.pal), Math.sin(a) * q + f.vx, rand(2, 5) + f.v * .15, Math.cos(a) * q + f.vz); } for (let i = 0; i < (f.big ? 3 : 1); i++) this.puff(f.x + rand(-R, R), rand(.5, 2.5), f.z + rand(-R, R), f.big ? rand(2.5, 5) : 1.6); }
        if (f.S.k.str > 7) this.thud(clamp(f.n / 40, .3, 1) * clamp(1.2 - near / 120, 0, 1)); g.fx.shake = Math.max(g.fx.shake, clamp((f.big ? .6 : .2) - near / 110, 0, .6)); f.v *= .5; f.vx *= .3; f.vz *= .3; if (near < f.r + 1 && pl.y < 4 && !(this.crushT > g.time)) { this.crushT = g.time + .8; car ? g.hurtCar(6) : g.hurt(9); }
      } else { dispose(f.o); this.fallers.splice(this.fallers.indexOf(f), 1); }
    }
    for (const f of [...this.flying]) {
      const p = f.o.position; f.t -= dt; f.vy -= 20 * dt; p.x += f.vx * dt; p.y += f.vy * dt; p.z += f.vz * dt; const gr = baseHeight(p.x, p.z) + f.r; if (p.y < gr) { p.y = gr; if (f.vy < -4) { this.puff(p.x, .3, p.z, 1); if (f.frag) { this.burst(p.x, .5, p.z, this.small ? 4 : 9, f.frag, 6, f.vx * .5, f.vz * .5, .3); f.t = Math.min(f.t, 1.6); f.frag = null; } f.vy *= -.35; } else f.vy = 0; const k = Math.max(0, 1 - 5 * dt); f.vx *= k; f.vz *= k; f.wx *= k; f.wz *= k; f.wy *= k; }
      if (car && Math.abs(car.v) > 5 && p.y < car.y + 2.5 && dist(p.x, p.z, car.x, car.z) < 2.6) { f.vx = Math.sin(car.h) * car.v * .9; f.vz = Math.cos(car.h) * car.v * .9; f.vy = 5; f.wx = rand(-4, 4); f.wz = rand(-4, 4); }
      f.o.rotation.x += f.wx * dt; f.o.rotation.z += f.wz * dt; f.o.rotation.y += f.wy * dt; if (f.t < 1) f.o.scale.setScalar(Math.max(.01, f.t)); if (f.t <= 0) this.unfly(f);
    }
    const W = g.world.wheel; if (W.roll !== undefined && W.m.visible) { const m = W.m.position; m.x += W.roll * dt; W.a -= W.roll * dt / 17; W.roll *= 1 + dt * .06; if (m.y > 16.6) m.y -= 2 * dt; if (Math.abs(m.x - 62) > 95) { m.y -= 5 * dt; if (Math.random() < .3) g.fx.spark(m.x + rand(-6, 6), 0, m.z, 6, 0x9be8ff, 9, .7); } if (m.y < -18) W.m.visible = false; }
    // Was direkt vor der Kamera schwebt, wird ausgeblendet
    const cam = g.camera.position; for (const f of this.fallers) f.o.visible = !(Math.hypot(cam.x - f.x, cam.z - f.z) < f.r + 1.8 && cam.y < f.y0 + f.y + f.top + 1); for (const f of this.flying) f.o.visible = f.o.position.distanceTo(cam) > 4.5;
    this.draw(dt);
    // Kette beenden: Neon TV zahlt für spektakuläre Bilder
    if (C.n && (C.t -= dt) <= 0) { if (C.sum > 600 && !g.q.a?.s?.rush) { const m = Math.round(Math.min(2500, C.sum * .015 * (1 + Math.min(1, C.n * .02)))); g.me.money += m; g.stat('earned', m); const x = Math.round(Math.sqrt(C.sum) * .5); g.addXp(x, true); if (C.sum > 9000) g.show.moment({ kind: 'gold', icon: '📺', title: tr('LIVE AUF NEON TV'), sub: tr('Die Zuschauer drehen durch'), lines: [[tr('Schaden in einer Kette'), usd(Math.round(C.sum))], [tr('Treffer'), String(C.n)], [tr('Gage'), m], [tr('Erfahrung'), x, 'xp']] }); else g.ui.combo(tr`NEON TV zahlt ${usd(m)} für ${usd(Math.round(C.sum))} Chaos`); } C.n = 0; C.sum = 0; } else if (C.n > 1 && (C.say = (C.say || 0) - dt) < 0) { C.say = .35; if (C.last !== C.n) { C.last = C.n; g.ui.combo(`CHAOS ×${C.n} · ${usd(Math.round(C.sum))}`); } }
    if (!g.actors.stars) this.heat = Math.max(0, this.heat - 12 * dt);
    if ((this.tick -= dt) < 0) this.slowTick();
  }
  slowTick() {
    for (const S of [...this.live]) if (S.gone) this.live.delete(S);
    this.tick = 1; const g = this.g, { pl } = g, far = (x, z, r) => dist(x, z, pl.x, pl.z) > r && [...g.net.players.values()].every(p => !p.next || dist(x, z, p.next.x, p.next.z) > r), job = g.q.a?.s?.demo;
    if (g.net.role !== 'client') for (const S of [...this.live]) if (g.time - S.t > (S.grid && S.h > 3 ? 240 : 150) && !job?.includes(S.id) && far(S.x, S.z, 60)) { this.mend(S); g.net.event({ k: 'mend', s: S.id }); break; }
    for (const q of [...this.lost]) if (g.time > q.t && far(q.p.x, q.p.z, 40)) { this.lost.splice(this.lost.indexOf(q), 1); g.actors.park(q.p); }
  }
  shove(v, dt) { // weggeschleudertes Fahrzeug
    const g = this.g, col = g.world.col, k = Math.max(0, 1 - 2.4 * dt), sp = Math.hypot(v.kx || 0, v.kz || 0); v.x = clamp(v.x + (v.kx || 0) * dt, WORLD.x0, WORLD.x1); v.z = clamp(v.z + (v.kz || 0) * dt, WORLD.z0, WORLD.z1); v.h += (v.ks || 0) * dt; const p = { x: v.x, z: v.z }; if (sp > 5) { const s = this.ram(v, p, v.spec.r, sp, v.kx / sp, v.kz / sp) / sp; v.kx *= s; v.kz *= s; } if (col.push(p, v.spec.r, v.y + .6, v.y + 1.5)) { v.x = p.x; v.z = p.z; v.kx *= .5; v.kz *= .5; }
    if (v.ky) { v.y += v.ky * dt; v.ky -= 20 * dt; const gr = Math.max(g.deep || 0, col.ground(v.x, v.z, .5, v.y + .75)); if (v.y <= gr) { v.y = gr; v.ky = 0; } } v.kx *= k; v.kz *= k; v.ks = (v.ks || 0) * k; if (sp < .6 && !v.ky) v.kx = v.kz = v.ks = 0; if (!isLand(v.x, v.z) && !v.spec.boat && !v.spec.fly && !v.spec.hover && v !== g.car && !v.fuse) { v.fuse = .4; v.ai?.mode === 'traffic' && (v.was = v.type); v.ai = null; }
  }
  draw(dt) {
    const { o } = this, { pl, car, me } = this.g, cam = this.g.camera.position, cs = car ? Math.abs(car.v) : 0; let up = false;
    for (let i = 0; i < this.N; i++) {
      const b = this.bits[i]; if (b.t <= 0) continue; b.t -= dt; if (b.t <= 0) { this.bm.setMatrixAt(i, HIDE); up = true; continue; } if (car && cs > 3 && b.y < car.y + 1.6 && Math.abs(b.x - car.x) < 2.2 && Math.abs(b.z - car.z) < 2.2) { b.rest = false; b.vx = Math.sin(car.h) * car.v * .8 + rand(-3, 3); b.vz = Math.cos(car.h) * car.v * .8 + rand(-3, 3); b.vy = rand(2, 6); b.wa = rand(-9, 9); } if (b.rest && b.t > 1) continue;
      if (!b.rest) { b.vy -= 22 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.a += b.wa * dt; b.b += b.wb * dt; const g = (b.y < -20 ? -40 : baseHeight(b.x, b.z)) + b.h * .5 + .03; if (b.y < g && b.vy < 0) { b.y = g; if (b.vy < -5) { b.vy *= -.32; b.vx *= .6; b.vz *= .6; b.wa *= .5; b.wb *= .5; } else { b.rest = true; b.a = 0; b.vy = 0; } } }
      const s = Math.min(1, b.t); o.position.set(b.x, b.y, b.z); o.rotation.set(b.a, b.b, 0); o.scale.set(b.w * s, b.h * s, b.d * s); o.updateMatrix(); this.bm.setMatrixAt(i, o.matrix); up = true;
    } if (up) this.bm.instanceMatrix.needsUpdate = true; up = false;
    for (let i = 0; i < this.D; i++) { const p = this.puffs[i]; if (p.t <= 0) continue; p.t -= dt * p.k; up = true; if (p.t <= 0) { this.dm.setMatrixAt(i, HIDE); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const s = p.s * Math.sin(Math.min(1, (1 - p.t) * 4 + .3) * 1.57) * Math.min(1, p.t * 1.6) * clamp((Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) - 3 - p.s * .5) / 4, 0, 1); o.position.set(p.x, p.y, p.z); o.rotation.set(p.a, p.a + p.t, 0); o.scale.setScalar(s); o.updateMatrix(); this.dm.setMatrixAt(i, o.matrix); } if (up) this.dm.instanceMatrix.needsUpdate = true; up = false;
    for (let i = 0; i < this.P; i++) { const s = this.scrap[i]; if (s.t <= 0) continue; s.t -= dt; s.age += dt; up = true; const dx = pl.x - s.x, dy = pl.y + 1 - s.y, dz = pl.z - s.z, d = Math.hypot(dx, dy, dz), R = car ? 11 : 6; if (s.age > .5 && d < R) { const v = (car ? cs + 16 : 14) * dt / (d || 1); s.x += dx * v; s.y += dy * v; s.z += dz * v; if (d < (car ? 2.6 : 1.3)) { s.t = 0; me.scrap = Math.min(1e6, me.scrap + s.v); sfx.scrap(); } } else { s.vy -= 20 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; const g = Math.max(-.6, baseHeight(s.x, s.z)) + .6; if (s.y < g) { s.y = g; s.vy = 0; s.vx *= .8; s.vz *= .8; } } if (s.t <= 0) { this.sm.setMatrixAt(i, HIDE); continue; } o.position.set(s.x, s.y, s.z); o.rotation.set(0, s.t * 3, 0); o.scale.setScalar(s.v > 60 ? 1.4 : 1); o.updateMatrix(); this.sm.setMatrixAt(i, o.matrix); } if (up) this.sm.instanceMatrix.needsUpdate = true;
  }
}
