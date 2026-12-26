// Zerstörung im Spiel: Rammen, Trümmer, Einstürze, Autowracks, Schadenssumme und Wiederaufbau.
import * as THREE from 'three';
import { Geo, makeVehicle, dispose } from './models.js';
import { open, kill, support, redraw, mend, mesh, copyParts, cellPos, rest } from './break.js';
import { WANTED, INSURE } from './data.js';
import { dist, clamp, baseHeight, isLand, WORLD } from './logic.js';
import { sfx } from './audio.js';
import { usd } from './ui.js';

const rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const GREY = [0xc9b8a8, 0x9a8f99, 0xe6dccf];

export class Wreck {
  constructor(g, small) {
    this.g = g; this.live = new Set(); this.flying = []; this.fallers = []; this.heat = 0; this.bill = 0; this.coll = 0; this.chain = { n: 0, sum: 0, t: 0 }; this.slow = 0; this.tick = 0; this.lost = []; g.world.wheelS.biz = 'wheel'; for (const S of g.world.things.values()) if (S.kind === 'synd') S.biz = 'tower'; this.biz = {}; for (const S of g.world.things.values()) if (S.biz) this.biz[S.biz] = S;
    this.N = small ? 260 : 620; this.D = small ? 40 : 90; this.P = 60; this.o = new THREE.Object3D(); this.col = new THREE.Color();
    const inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; for (let i = 0; i < n; i++) { m.setMatrixAt(i, HIDE); m.setColorAt(i, this.col.set(0xffffff)); } g.scene.add(m); return m; };
    this.bits = Array.from({ length: this.N }, () => ({ t: 0 })); this.bm = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), this.N); this.bm.castShadow = !small; this.bi = 0;
    this.puffs = Array.from({ length: this.D }, () => ({ t: 0 })); this.dm = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ transparent: true, opacity: .5, depthWrite: false }), this.D); this.di = 0;
    this.scrap = Array.from({ length: this.P }, () => ({ t: 0 })); this.sm = inst(new THREE.OctahedronGeometry(.34), new THREE.MeshBasicMaterial(), this.P); this.si = 0;
  }
  // --- Kleinteile ---
  bit(x, y, z, s, color, vx, vy, vz, flat = false) { const i = this.bi = (this.bi + 1) % this.N, b = this.bits[i]; Object.assign(b, { x, y, z, w: s * rand(.6, 1.5), h: s * (flat ? .25 : rand(.4, 1)), d: s * rand(.6, 1.4), vx, vy, vz, a: rand(0, 6), b: rand(0, 6), wa: rand(-9, 9), wb: rand(-9, 9), t: rand(14, 24), rest: false }); this.bm.setColorAt(i, this.col.set(color)); this.bm.instanceColor.needsUpdate = true; }
  puff(x, y, z, s, color = 0xe8d6cf) { const i = this.di = (this.di + 1) % this.D; Object.assign(this.puffs[i], { x, y, z, s, t: 1, vx: rand(-2, 2), vy: rand(.6, 2.6), vz: rand(-2, 2), a: rand(0, 6), k: rand(.5, .9) }); this.dm.setColorAt(i, this.col.set(color)); this.dm.instanceColor.needsUpdate = true; }
  drop(x, y, z, v) { const i = this.si = (this.si + 1) % this.P, s = this.scrap[i]; if (s.t > 0) this.g.me.scrap += s.v; Object.assign(s, { x, y, z, vx: rand(-4, 4), vy: rand(4, 8), vz: rand(-4, 4), v, t: 45, age: 0 }); this.sm.setColorAt(i, this.col.set(v > 60 ? 0xffd84d : 0x19f0ff).multiplyScalar(1.6)); this.sm.instanceColor.needsUpdate = true; }
  burst(x, y, z, n, colors, sp, dx = 0, dz = 0, s = .55) { for (let i = 0; i < n; i++) { const a = rand(0, 6.28), q = rand(.2, 1) * sp * .5; this.bit(x + rand(-.8, .8), Math.max(.2, y + rand(-1, 1)), z + rand(-.8, .8), rand(.5, 1.3) * s, pick(colors), dx * rand(.3, 1) + Math.sin(a) * q, rand(1, 4) + sp * .3, dz * rand(.3, 1) + Math.cos(a) * q, Math.random() < .4); } }
  palette(S, cell) {
    if (!S.pal) { if (S.grid && !S.pieces) return GREY; S.pal = new Map(); if (S.grid) for (const p of S.pieces) { const c = p.c ?? p.gable?.[6]; if (c === undefined || p.cell < 0) continue; const a = S.pal.get(p.cell); a ? a.push(c) : S.pal.set(p.cell, [c]); } else { const a = S.parts.filter(p => p.b).map(p => p.b[6]); S.pal.set(0, a.length ? a : S.cols || GREY); } }
    return S.pal.get(cell) || GREY;
  }
  fly(o, x, y, z, vx, vy, vz, r = .6, t = 9) { while (this.flying.length > 26) this.unfly(this.flying[0]); o.position.set(x, y, z); this.g.scene.add(o); this.flying.push({ o, vx, vy, vz, wx: vz * .28 + rand(-1, 1), wz: -vx * .28 + rand(-1, 1), wy: rand(-2, 2), r, t }); }
  unfly(f) { this.flying.splice(this.flying.indexOf(f), 1); f.keep ? f.o.removeFromParent() : dispose(f.o); }

  // --- Schaden an Dingen ---
  legal(S) { const g = this.g, s = g.q.a?.s; return !!(S?.k.evil || s?.rush || s?.demo?.includes(S?.id) || (S?.b && g.world.owners[S.b.id]?.pid === g.pid) || (S?.biz && g.me.biz[S.biz]) || S?.p?.o === g.pid); }
  locked(S) { return S.k.lock && (this.g.me.miss[S.k.lock] || 0) < 4; }
  power(v) { return Math.sqrt(v.spec.mass || 1) * (1 + (v.ram || 0) * .22); }
  // Vor der normalen Kollision: bricht durch, was der Wucht nicht standhält.
  ram(v, p, r, speed = v.v, mx = Math.sin(v.mh), mz = Math.cos(v.mh)) {
    let sp = Math.abs(speed); if (sp < 2.5) return speed; const g = this.g, col = g.world.col, s = Math.sign(speed), dx = mx * s, dz = mz * s, P = this.power(v), y0 = v.y + .6, y1 = v.y + 1.5, done = new Set();
    const touch = c => { if (c.y1 <= y0 || c.y0 >= y1) return false; const nx = clamp(p.x, c.x0, c.x1) - p.x, nz = clamp(p.z, c.z0, c.z1) - p.z, d = Math.hypot(nx, nz); return d < r + .05 && (d < 1e-6 || nx * dx + nz * dz > d * .3); };
    for (const c of col.query(p.x - r, p.z - r, p.x + r, p.z + r)) {
      const S = c.S; if (!S || done.has(S) || !touch(c)) continue; done.add(S); if (sp * P < S.k.str || this.locked(S)) continue;
      let cells = [0]; if (S.grid) { open(S, col); cells = [...new Set(S.bits.filter(touch).map(b => b.cell))]; if (!cells.length) continue; }
      const mine = v === g.car || v.by; if (!this.smash(S, cells, { dx: dx * sp, dz: dz * sp, sp, mine })) continue;
      const w = clamp(S.k.str / (sp * P), .1, 1), heavy = S.k.str > 7; sp *= 1 - w * (heavy ? .3 : .1); if (v === g.car) { if (!(v.hitT > g.time)) { v.hitT = g.time + (heavy ? .22 : .1); g.hurtCar(S.k.str * (heavy ? .75 : .22) / P); } g.fx.shake = Math.max(g.fx.shake, heavy ? .45 : .15); }
    }
    return sp * s;
  }
  // Kernfunktion. o: dx,dz,sp = Richtung und Wucht, mine = Spieler zahlt, remote = kam übers Netz
  smash(S, cells, o = {}) {
    const g = this.g, col = g.world.col; if (S.razed || this.locked(S) && !o.remote) return 0; const before = S.lost, out = kill(S, cells, col); if (!out.length) return 0; S.t = g.time; this.live.add(S); S.mine = !!o.mine; S.legal = this.legal(S); const sp = Math.min(30, o.sp || 9), near = dist(S.x, S.z, g.pl.x, g.pl.z) < 190;
    if (near) {
      if (!S.grid) { const m = S.mesh ? S.mesh.clone() : copyParts(S, S.h / 2), l = Math.hypot(o.dx || 0, o.dz || 0) || 1, k = clamp(sp * .55, 3, 13); if (S.mesh) { const a = S.mesh.position; this.fly(m, a.x, a.y, a.z, (o.dx || rand(-3, 3)) / l * k, 4 + sp * .22, (o.dz || rand(-3, 3)) / l * k, .4); this.flying.at(-1).keep = true; } else this.fly(m, S.x, S.h / 2, S.z, (o.dx || rand(-3, 3)) / l * k, 3.5 + sp * .25, (o.dz || rand(-3, 3)) / l * k, S.h > 3 ? .7 : .4); if (S.kind === 'wheel') this.rollWheel(o.dx); this.burst(S.x, Math.min(1.5, S.h / 2), S.z, 5, this.palette(S, 0), sp, o.dx, o.dz, .3); if (S.kind === 'lamp') g.fx.spark(S.x, 1.5, S.z, 26, 0x19f0ff, 9, .6); }
      else { const n = Math.max(2, Math.min(9, Math.floor(60 / out.length))); for (const c of out.slice(0, 40)) { const [x, y, z] = cellPos(S, c); this.burst(x, y, z, n, this.palette(S, c), sp, (o.dx || 0) * .6, (o.dz || 0) * .6, S.k.str > 7 ? .62 : .4); this.puff(x, y, z, rand(1.6, 3)); } g.fx.spark((cellPos(S, out[0]))[0], 1.4, cellPos(S, out[0])[2], 14, 0xffe2a0, 8, .5); }
      this.noise(S.k.str > 7 ? 1 : .5);
    }
    if (S.grid) S.chk = Math.min(S.chk > 0 ? S.chk : 9, .16);
    if (!o.remote) { g.net.event({ k: 'smash', s: S.id, c: out }); this.account(S, (S.lost - before) * S.v, out[0]); if (S.razed) this.razed(S); } return out.length;
  }
  noise(v) { const t = this.g.time; if (t - (this.nt || -9) < .07) return; this.nt = t; sfx.smash(v); }
  razed(S) { if (S.told) return; S.told = true; const g = this.g; if (!S.mine) return; if (S.grid && S.h > 3) { g.stat('razed', 1); if (g.q.a?.s?.demo) return; } if (S.kind === 'house' && !S.legal) { g.rep(-8); g.ui.toast('Hier hat jemand gewohnt. Dein Ruf im Viertel leidet.', 'bad'); } if (S.kind === 'synd') { g.addXp(1500); g.ui.banner('DER TURM FÄLLT', 'KRONOS ist Geschichte', 'good'); } }
  // Geld, Fahndung, Schrott, Kette
  account(S, v, cell = 0, at) {
    const g = this.g; if (!S.mine || !(v > 0)) return; const me = g.me, C = this.chain, s = g.q.a?.s; g.stat('smash', 1); g.stat('dmg', Math.round(v)); C.n++; C.sum += v; C.t = 3.2; if (me.stats.smash === 1) g.ui.toast('Alles hier geht kaputt! Schrott bringt Geld im ANKAUF, aber Schaden lockt die Polizei an.');
    const k = s?.rush ? .008 : S.v > 40000 ? .02 : .04, [x, y, z] = at || (S.grid ? cellPos(S, cell) : [S.x, 1, S.z]); this.owe = (this.owe || 0) + v * k; if (this.owe > 6) { const n = clamp(Math.round(this.owe / 40), 1, 5), q = Math.round(this.owe / n); for (let i = 0; i < n; i++) this.drop(x, Math.min(y, 8), z, q); this.owe = 0; }
    if (s?.rush) { g.q.a.score = (g.q.a.score || 0) + v; return; } if (S.legal || g.party.is('smash')) return; if (s?.demo) { this.coll += v; return; }
    this.heat += v; if (S.kind === 'house') g.rep(-1); const q = WANTED.filter(w => this.heat >= w).length; if (q > g.actors.stars) g.crime(q - g.actors.stars, `Sachbeschädigung! ${usd(Math.round(this.heat))} Schaden`); else if (g.actors.stars) g.actors.lost = 0;
  }
  cover(n) { const l = this.g.me.ins; return Math.round(n * (1 - (l ? INSURE[l - 1][1] / 100 : 0))); }
  // Rechnung bei Verhaftung: 30 % des Schadens, minus Versicherung, höchstens die Hälfte des Geldes
  settle() { const n = Math.min(Math.round(this.g.me.money * .5), this.cover(this.heat * .3)); this.heat = 0; return n; }
  // --- Einsturz ---
  part(S, cells) { // Teilnetz als fallendes Stück
    const inv = new Uint8Array(S.n).fill(1); for (const c of cells) inv[c] = 0; const o = new THREE.Group(), y0 = Math.min(...cells.map(c => cellPos(S, c)[1])) - 2; let cx = 0, cz = 0; for (const c of cells) { const p = cellPos(S, c); cx += p[0] / cells.length; cz += p[2] / cells.length; }
    for (const [ref, G] of mesh({ ...S, dead: inv, razed: true })) if (ref.mesh.material.blending !== THREE.AdditiveBlending) { const m = G.mesh(ref.mesh.material); m.castShadow = ref.mesh.castShadow; m.position.set(-cx, -y0, -cz); o.add(m); } o.position.set(cx, y0, cz); return { o, y0, x: cx, z: cz };
  }
  fall(S, cells, dx = 0, dz = 0, big = false) {
    const g = this.g, before = S.lost, p = this.part(S, cells); for (const h of S.hang) if (cells.includes(h.cell)) h.m.visible = false;
    kill(S, cells, g.world.col); S.t = g.time; if (dist(S.x, S.z, g.pl.x, g.pl.z) < 260) { g.scene.add(p.o); this.fallers.push({ ...p, S, v: 0, y: 0, top: S.h + 3 - p.y0, dx, dz, big, a: 0, e: 0, w: big ? 1 : .4, r: big ? S.w / 2 : 2 }); } else dispose(p.o);
    this.account(S, (S.lost - before) * S.v, cells[0], [p.x, 2, p.z]);
  }
  collapse(S, c) {
    const g = this.g, A = S.grid.nx * S.grid.nz, all = rest(S), up = all.filter(i => i >= (c.l + 1) * A), low = all.filter(i => i < (c.l + 1) * A && (!c.l || i >= c.l * A)); if (S.k.str > 7) { sfx.rumble(); g.fx.shake = Math.max(g.fx.shake, clamp(1.1 - dist(S.x, S.z, g.pl.x, g.pl.z) / 90, 0, .9)); }
    const l = Math.hypot(c.dx, c.dz) || 1; if (up.length) this.fall(S, up, c.dx / l, c.dz / l, true); if (low.length) { const before = S.lost; kill(S, low, g.world.col); for (const i of low) { const [x, y, z] = cellPos(S, i); this.burst(x, y, z, 3, this.palette(S, i), 6, 0, 0, .7); this.puff(x, y, z, 3.4); } this.account(S, (S.lost - before) * S.v, low[0]); }
    if (S.razed) { this.rubble(S); this.razed(S); if (S.mine && S.v > 800) { const own = this.legal(S); g.addXp(20 + Math.sqrt(S.v) * .9, true); g.ui.combo(`${S.k.name.toUpperCase()} ABGERISSEN${own ? '' : ` · ${usd(S.v)}`}`); } } const pl = g.pl; if (Math.abs(pl.x - S.x) < S.w / 2 + .5 && Math.abs(pl.z - S.z) < S.d / 2 + .5 && pl.y < 6) g.car ? g.hurtCar(12) : g.hurt(28);
  }
  rubble(S) {
    if (S.rub || S.h < 3) return; const G = new Geo(), c = [...new Set([...this.palette(S, [...S.pal?.keys() || [0]][0]), ...GREY])], n = clamp(Math.round(S.w * S.d / 7), 6, 34); for (let i = 0; i < n; i++) { const s = rand(.7, 2.2); G.tilt(S.x + rand(-.46, .46) * S.w, rand(0, .3), S.z + rand(-.46, .46) * S.d, s * rand(.8, 1.7), rand(.25, .9), s, pick(c), rand(0, 6), rand(-.4, .4), rand(-.3, .3)); }
    const o = new THREE.Group(); o.add(G.mesh([...S.parts].find(p => p.ref.mesh)?.ref.mesh.material.isMeshLambertMaterial ? S.parts.find(p => p.ref.mesh).ref.mesh.material : new THREE.MeshLambertMaterial({ vertexColors: true }), true)); this.g.scene.add(o); S.rub = o;
  }
  rollWheel(dx) { const q = this.g.world.wheel; q.roll = Math.sign(dx || -1) * 7; q.vy = 0; if (this.g.ride) this.g.act('use'); }
  // --- Explosion ---
  blast(x, y, z, r, mine, depth = 0) {
    const g = this.g, col = g.world.col, hit = new Set(), inR = b => Math.hypot(clamp(x, b.x0, b.x1) - x, clamp(y, b.y0, b.y1) - y, clamp(z, b.z0, b.z1) - z) < r; for (const c of col.query(x - r, z - r, x + r, z + r)) if (c.S && !hit.has(c.S) && inR(c)) hit.add(c.S);
    for (const S of hit) { if (this.locked(S)) continue; let cells = [0]; if (S.grid) { open(S, col); cells = [...new Set(S.bits.filter(inR).map(b => b.cell))]; } if (cells.length) { S.depth = depth; this.smash(S, cells, { dx: (S.x - x) * .8, dz: (S.z - z) * .8, sp: 14, mine }); } }
    for (const v of [...g.actors.cars]) { const d = Math.hypot(v.x - x, v.y - y, v.z - z); if (d < r + 2 && v !== g.q.prey) { if (v === g.car) { g.hurtCar(26 * (1 - d / (r + 3))); } else this.hitCar(v, 85 * (1 - d / (r + 3.5)), mine, (v.x - x) / (d || 1) * 12, (v.z - z) / (d || 1) * 12, 5); } }
    for (const b of this.bits) if (b.t > 0) { const d = Math.hypot(b.x - x, b.z - z); if (d < r + 2) { b.rest = false; b.vx += (b.x - x) / (d || 1) * 9; b.vz += (b.z - z) / (d || 1) * 9; b.vy = rand(5, 11); } }
  }
  // --- Fahrzeuge ---
  hitCar(v, n, mine, kx = 0, kz = 0, up = 0) {
    if (v.fuse) return; const g = this.g; v.hp -= n * (v.spec.tough || 1); if (mine) v.by = true; g.syncCar(v); const k = 1 / (v.spec.mass || 1); v.kx = (v.kx || 0) + kx * k; v.kz = (v.kz || 0) + kz * k; v.ks = rand(-1, 1) * Math.hypot(kx, kz) * .3; if (up) v.ky = up * k; if (n > 6) { this.burst(v.x, v.y + .9, v.z, Math.min(8, 2 + n / 7 | 0), [v.color, v.color, 0x9be8ff, 0x222a44], 7, kx * .4, kz * .4, .32); this.noise(.6); } if (v.hp <= 0) this.ignite(v);
  }
  ignite(v) { const g = this.g; if (v.fuse || g.q.race && v === g.car) return; v.hp = 0; v.fuse = v === g.car ? 3.6 : rand(.7, 2.2); if (v.ai?.mode === 'traffic') v.was = v.type; if (v !== g.q.prey) v.ai = null; const a = g.actors, i = a.units.indexOf(v); if (i >= 0) { if (v.cop) a.removeCop(v.cop); a.units.splice(i, 1); } if (v === g.car) { g.ui.banner('RAUS HIER!', 'Dein Fahrzeug explodiert gleich', 'bad'); sfx.alarm(); } }
  boom(v) {
    const g = this.g, a = g.actors, me = v === g.car; v.fuse = 0; g.syncCar(v); if (me) { g.leave(true); g.hurt(40); } else if (v.by && !g.car && dist(v.x, v.z, g.pl.x, g.pl.z) < 5) g.hurt(24); a.drop(v); const x = v.x, y = v.y, z = v.z, m = makeVehicle(v.type, 0x2b2a33); m.remove(m.children[2]); m.rotation.y = v.h; this.fly(m, x, y + .6, z, (v.kx || 0) * .4 + rand(-3, 3), rand(9, 13), (v.kz || 0) * .4 + rand(-3, 3), .5, 12); this.flying.at(-1).keep = true;
    this.burst(x, y + 1, z, 12, [v.color, 0x222a44, v.color, 0x9be8ff], 13, 0, 0, .5); for (let i = 0; i < 4; i++) this.puff(x + rand(-1, 1), y + 1.5, z + rand(-1, 1), 2.6, 0x4a4456); g.fight.explode(x, y + 1, z, 4.6, 40, !!v.by || me);
    const val = Math.max(400, (v.spec.price || 3000) * .2); if (!v.own && v.by) this.account({ kind: 'car', k: { name: v.spec.name }, v: val, x, z, mine: true, legal: false }, val, 0, [x, 1, z]); if (v.own) g.ui.toast(`${v.spec.name} ist Schrott. Am Handy unter Autos kannst du die Bergung bezahlen.`, 'bad');
    if (v.was) { for (let i = 0; i < 6; i++) { const n = a.addTraffic(v.was); if (dist(n.x, n.z, g.pl.x, g.pl.z) > 70) break; if (i < 5) a.drop(n); } } else if (v.home) this.lost.push({ p: v.home, t: g.time + 90 });
  }
  // --- Wiederaufbau ---
  cost(S) { return Math.max(10, this.cover(Math.round(S.lost * S.v * .35))); }
  mend(S, quiet) {
    if (S.gone) { this.live.delete(S); return; } if (!S.open) return; mend(S, this.g.world.col); if (S.rub) { dispose(S.rub); S.rub = null; } if (S.kind === 'wheel') { const q = this.g.world.wheel; q.roll = undefined; q.m.position.set(62, 18.4, 262); q.m.visible = true; } if (S.b?.resident) S.b.resident.visible = !this.g.world.owners[S.b.id]; S.told = false; S.pal = null; S.depth = 0; this.live.delete(S);
    if (!quiet) { const n = Math.min(26, 6 + S.w * 1.2); for (let i = 0; i < n; i++) this.g.fx.spark(S.x + rand(-.5, .5) * S.w, rand(0, Math.min(S.h, 20)), S.z + rand(-.5, .5) * S.d, 3, 0x37ff9f, 3, 1, -2); }
  }
  repair(S) { const g = this.g, own = this.legal(S), c = this.cost(S); if (!g.pay(c)) return; this.mend(S); g.net.event({ k: 'mend', s: S.id }); sfx.build(); if (!own) g.rep(2); g.ui.toast(own ? 'Alles steht wieder.' : 'Wieder aufgebaut. Die Nachbarn danken dir. Ruf +2', 'good'); g.save(); }
  broken(b) { return b?.S?.lost > .4; }
  reset() { for (const S of [...this.live]) this.mend(S, true); for (const f of this.fallers) dispose(f.o); this.fallers = []; for (const f of [...this.flying]) this.unfly(f); }
  state() { const o = {}; for (const S of this.live) if (S.open) o[S.id] = [...S.dead.keys()].filter(c => S.dead[c]); return o; }
  load(o) { for (const [id, c] of Object.entries(o)) { const S = this.thing(id); if (S) { kill(S, c, this.g.world.col); S.t = this.g.time; this.live.add(S); if (S.razed) { this.palette(S, 0); this.rubble(S); } } } }
  thing(id) { const t = this.g.world.things; return t.get(id) || t.get(Number(id)); }
  // Schlag mit dem Schläger
  bat(x, z) { const g = this.g; for (const c of g.world.col.query(x - 1.1, z - 1.1, x + 1.1, z + 1.1)) if (c.S && c.S.k.str < 8 && c.y0 < g.pl.y + 2 && c.y1 > g.pl.y) { const S = c.S; let cells = [0]; if (S.grid) { open(S, g.world.col); cells = [...new Set(S.bits.filter(b => b.x1 > x - 1.1 && b.x0 < x + 1.1 && b.z1 > z - 1.1 && b.z0 < z + 1.1).map(b => b.cell))].slice(0, 2); } if (this.smash(S, cells, { dx: (x - g.pl.x) * 4, dz: (z - g.pl.z) * 4, sp: 8, mine: true })) return true; } for (const v of g.actors.cars) if (dist(v.x, v.z, x, z) < 1.4 + v.spec.len && Math.abs(v.y - g.pl.y) < 2) { this.hitCar(v, 14, true); return true; } return false; }

  // --- Bildschleife ---
  update(dt) {
    const g = this.g, { pl, car } = g, C = this.chain; let work = 0;
    for (const S of this.live) {
      if (S.chk > 0 && (S.chk -= dt) <= 0) { S.chk = 0; const r = support(S); if (r.crash) this.collapse(S, r.crash); else if (r.fall.length) { this.fall(S, r.fall); if (S.razed) { this.rubble(S); this.razed(S); } else S.chk = .3; } }
      if (S.dirty && !(S.rt > g.time) && work < 2) { work++; S.rt = g.time + (S.n > 120 ? .09 : 0); redraw(S); }
    }
    for (const v of [...g.actors.cars]) {
      if (v.fuse) { v.fuse -= dt; if (Math.random() < dt * 26) { g.fx.spark(v.x, v.y + 1.3, v.z, 2, pick([0xff5c1a, 0xffb02a]), 3, .7, -4); if (Math.random() < .3) this.puff(v.x, v.y + 1.8, v.z, .9, 0x3a3644); } if (v.fuse <= 0) this.boom(v); }
      else if (v.hp < 35 && Math.random() < dt * 5 && v.mesh.visible) this.puff(v.x - Math.sin(v.h) * -1, v.y + 1.4, v.z, .6, 0x8b8494);
      if (v.kx || v.kz || v.ky) this.shove(v, dt);
    }
    // Einstürzende Teile sinken durch den Boden, während unten Trümmer herausfliegen
    for (const f of [...this.fallers]) {
      f.v += 13 * dt; f.y -= f.v * dt; f.a = Math.min(.42, f.a + dt * (.05 + f.a * 1.1) * (f.dx || f.dz ? 1 : 0)); const drift = f.a * f.a * 26; f.o.position.set(f.x + f.dx * drift, f.y0 + f.y, f.z + f.dz * drift); f.o.rotation.set(f.dz * f.a, 0, -f.dx * f.a); const low = f.y0 + f.y < 1.5;
      if (low && (f.e -= dt) < 0) { f.e = f.big ? .05 : .12; const x = f.o.position.x, z = f.o.position.z, a = rand(0, 6.28), R = f.r + 1; this.burst(x + Math.sin(a) * R, 1, z + Math.cos(a) * R, f.big ? 5 : 2, this.palette(f.S, [...f.S.pal?.keys() || [0]][Math.floor(Math.random() * (f.S.pal?.size || 1))]), 9, Math.sin(a) * 7, Math.cos(a) * 7, f.big ? .9 : .5); if (f.big) for (let i = 0; i < 2; i++) { const b = rand(0, 6.28); this.puff(x + Math.sin(b) * R * 1.2, rand(.5, 3), z + Math.cos(b) * R * 1.2, rand(3, 6)); } if (!f.in) { f.in = true; if (f.S.k.str > 7) sfx.boom(); } if (f.big) g.fx.shake = Math.max(g.fx.shake, clamp(.7 - dist(x, z, pl.x, pl.z) / 90, 0, .6)); }
      if (f.y0 + f.y + f.top < 0) { dispose(f.o); this.fallers.splice(this.fallers.indexOf(f), 1); if (f.big && f.top > 14 && f.S.mine && (f.dx || f.dz) && !(f.S.depth > 1)) this.blast(f.x + f.dx * (f.r + 5), 5, f.z + f.dz * (f.r + 5), 4.5, true, (f.S.depth || 0) + 1); }
    }
    for (const f of [...this.flying]) {
      const p = f.o.position; f.t -= dt; f.vy -= 20 * dt; p.x += f.vx * dt; p.y += f.vy * dt; p.z += f.vz * dt; const gr = baseHeight(p.x, p.z) + f.r; if (p.y < gr) { p.y = gr; if (f.vy < -4) { this.puff(p.x, .3, p.z, 1); f.vy *= -.35; } else f.vy = 0; const k = Math.max(0, 1 - 5 * dt); f.vx *= k; f.vz *= k; f.wx *= k; f.wz *= k; f.wy *= k; }
      if (car && Math.abs(car.v) > 5 && p.y < car.y + 2.5 && dist(p.x, p.z, car.x, car.z) < 2.6) { f.vx = Math.sin(car.h) * car.v * .9; f.vz = Math.cos(car.h) * car.v * .9; f.vy = 5; f.wx = rand(-4, 4); f.wz = rand(-4, 4); }
      f.o.rotation.x += f.wx * dt; f.o.rotation.z += f.wz * dt; f.o.rotation.y += f.wy * dt; if (f.t < 1) f.o.scale.setScalar(Math.max(.01, f.t)); if (f.t <= 0) this.unfly(f);
    }
    const W = g.world.wheel; if (W.roll !== undefined && W.m.visible) { const m = W.m.position; m.x += W.roll * dt; W.a -= W.roll * dt / 17; W.roll *= 1 + dt * .06; if (m.y > 16.6) m.y -= 2 * dt; if (Math.abs(m.x - 62) > 95) { m.y -= 5 * dt; if (Math.random() < .3) g.fx.spark(m.x + rand(-6, 6), 0, m.z, 6, 0x9be8ff, 9, .7); } if (m.y < -18) W.m.visible = false; }
    // Was direkt vor der Kamera schwebt, wird ausgeblendet
    const cam = g.camera.position; for (const f of this.fallers) f.o.visible = !(Math.abs(cam.x - f.o.position.x) < f.S.w / 2 + 1.5 && Math.abs(cam.z - f.o.position.z) < f.S.d / 2 + 1.5 && cam.y < f.y0 + f.y + f.top + 1); for (const f of this.flying) f.o.visible = f.o.position.distanceTo(cam) > 4.5;
    this.draw(dt);
    // Kette beenden: Neon TV zahlt für spektakuläre Bilder
    if (C.n && (C.t -= dt) <= 0) { if (C.sum > 600 && !g.q.a?.s?.rush) { const m = Math.round(Math.min(2500, C.sum * .015 * (1 + Math.min(1, C.n * .02)))); g.me.money += m; g.stat('earned', m); g.addXp(Math.sqrt(C.sum) * .5, true); g.ui.combo(`NEON TV zahlt ${usd(m)} für ${usd(Math.round(C.sum))} Chaos`); } C.n = 0; C.sum = 0; } else if (C.n > 1 && (C.say = (C.say || 0) - dt) < 0) { C.say = .35; if (C.last !== C.n) { C.last = C.n; g.ui.combo(`CHAOS ×${C.n} · ${usd(Math.round(C.sum))}`); } }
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
    if (v.ky) { v.y += v.ky * dt; v.ky -= 20 * dt; const gr = Math.max(0, col.ground(v.x, v.z, .5, v.y + .75)); if (v.y <= gr) { v.y = gr; v.ky = 0; } } v.kx *= k; v.kz *= k; v.ks = (v.ks || 0) * k; if (sp < .6 && !v.ky) v.kx = v.kz = v.ks = 0; if (!isLand(v.x, v.z) && !v.spec.boat && !v.spec.fly && v !== g.car && !v.fuse) { v.fuse = .4; v.ai?.mode === 'traffic' && (v.was = v.type); v.ai = null; }
  }
  draw(dt) {
    const { o } = this, { pl, car, me } = this.g, cam = this.g.camera.position, cs = car ? Math.abs(car.v) : 0; let up = false;
    for (let i = 0; i < this.N; i++) {
      const b = this.bits[i]; if (b.t <= 0) continue; b.t -= dt; if (b.t <= 0) { this.bm.setMatrixAt(i, HIDE); up = true; continue; } if (car && cs > 3 && b.y < car.y + 1.6 && Math.abs(b.x - car.x) < 2.2 && Math.abs(b.z - car.z) < 2.2) { b.rest = false; b.vx = Math.sin(car.h) * car.v * .8 + rand(-3, 3); b.vz = Math.cos(car.h) * car.v * .8 + rand(-3, 3); b.vy = rand(2, 6); b.wa = rand(-9, 9); } if (b.rest && b.t > 1) continue;
      if (!b.rest) { b.vy -= 22 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.a += b.wa * dt; b.b += b.wb * dt; const g = baseHeight(b.x, b.z) + b.h * .5 + .03; if (b.y < g && b.vy < 0) { b.y = g; if (b.vy < -5) { b.vy *= -.32; b.vx *= .6; b.vz *= .6; b.wa *= .5; b.wb *= .5; } else { b.rest = true; b.a = 0; b.vy = 0; } } }
      const s = Math.min(1, b.t); o.position.set(b.x, b.y, b.z); o.rotation.set(b.a, b.b, 0); o.scale.set(b.w * s, b.h * s, b.d * s); o.updateMatrix(); this.bm.setMatrixAt(i, o.matrix); up = true;
    } if (up) this.bm.instanceMatrix.needsUpdate = true; up = false;
    for (let i = 0; i < this.D; i++) { const p = this.puffs[i]; if (p.t <= 0) continue; p.t -= dt * p.k; up = true; if (p.t <= 0) { this.dm.setMatrixAt(i, HIDE); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const s = p.s * Math.sin(Math.min(1, (1 - p.t) * 4 + .3) * 1.57) * Math.min(1, p.t * 1.6) * clamp((Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) - 3 - p.s * .5) / 4, 0, 1); o.position.set(p.x, p.y, p.z); o.rotation.set(p.a, p.a + p.t, 0); o.scale.setScalar(s); o.updateMatrix(); this.dm.setMatrixAt(i, o.matrix); } if (up) this.dm.instanceMatrix.needsUpdate = true; up = false;
    for (let i = 0; i < this.P; i++) { const s = this.scrap[i]; if (s.t <= 0) continue; s.t -= dt; s.age += dt; up = true; const dx = pl.x - s.x, dy = pl.y + 1 - s.y, dz = pl.z - s.z, d = Math.hypot(dx, dy, dz), R = car ? 11 : 6; if (s.age > .5 && d < R) { const v = (car ? cs + 16 : 14) * dt / (d || 1); s.x += dx * v; s.y += dy * v; s.z += dz * v; if (d < (car ? 2.6 : 1.3)) { s.t = 0; me.scrap = Math.min(1e6, me.scrap + s.v); sfx.scrap(); } } else { s.vy -= 20 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; const g = Math.max(-.6, baseHeight(s.x, s.z)) + .6; if (s.y < g) { s.y = g; s.vy = 0; s.vx *= .8; s.vz *= .8; } } if (s.t <= 0) { this.sm.setMatrixAt(i, HIDE); continue; } o.position.set(s.x, s.y, s.z); o.rotation.set(0, s.t * 3, 0); o.scale.setScalar(s.v > 60 ? 1.4 : 1); o.updateMatrix(); this.sm.setMatrixAt(i, o.matrix); } if (up) this.sm.instanceMatrix.needsUpdate = true;
  }
}
