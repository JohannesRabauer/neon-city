// Gegner, Geschosse, Waffen. Alles nicht tödlich gemeint: Besiegte lösen sich in Funken auf.
import { tr } from './i18n.js';
import * as THREE from 'three';
import { WEAPONS, ENEMIES, enemyScale } from './data.js';
import { dist, clamp, wrapAngle, isLand, baseHeight, terrain } from './logic.js';
import { makeFigure, makeDrone, addHat } from './models.js';
import { sfx } from './audio.js';

const N = 220, rand = (a, b) => a + Math.random() * (b - a), HIDE = new THREE.Matrix4().makeTranslation(0, -999, 0);
const BAR = new THREE.SpriteMaterial({ color: 0xff2050, depthTest: false }), BAR2 = new THREE.SpriteMaterial({ color: 0x19f0ff, depthTest: false });

export class Combat {
  constructor(g) {
    this.g = g; this.list = []; this.shots = []; this.cool = 0; this.swing = 0;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(.14, .14, 1.3), new THREE.MeshBasicMaterial(), N); this.mesh.frustumCulled = false; for (let i = 0; i < N; i++) { this.mesh.setMatrixAt(i, HIDE); this.mesh.setColorAt(i, new THREE.Color(1, 1, 1)); } g.scene.add(this.mesh); this.o = new THREE.Object3D(); this.c = new THREE.Color();
  }
  spawn(k, x, z, tier = 1, o = {}) {
    const d = ENEMIES[k], s = enemyScale(tier), p = { x, z }; for (let i = 0; i < 12; i++) { this.g.world.col.push(p, .7, .5, 2); if (isLand(p.x, p.z) && !this.g.world.inside(p.x, 0, p.z)) break; p.x = x + rand(-9, 9); p.z = z + rand(-9, 9); }
    const e = { k, d, tier, x: p.x, z: p.z, y: Math.max(0, terrain(p.x, p.z)) + (d.fly ? rand(3, 6) : 0), h: 0, ph: rand(0, 6), hp: d.hp * s.hp, max: d.hp * s.hp, dmg: d.dmg * s.dmg, cool: rand(.6, 1.6), stun: 0, side: 0, turn: Math.random() < .5 ? 1 : -1, orbit: rand(0, 6), size: d.size || 1, pat: 0, pt: 3, ...o };
    e.fig = d.fly ? makeDrone(o.cop ? 0x2a6bff : 0xff3df2) : makeFigure(d.shirt, 0x15152a, Math.floor(rand(0, 40))); if (!d.fly) { addHat(e.fig, d.boss ? 'horns' : k === 'heavy' ? 'helmet' : k === 'ninja' ? 'shades' : k === 'gunner' ? 'cap' : 'mohawk'); e.fig.scale.setScalar(e.size); }
    e.bar = new THREE.Sprite(o.cop ? BAR2 : BAR); e.bar.renderOrder = 5; this.g.scene.add(e.fig, e.bar); this.list.push(e); this.g.fx.spark(e.x, e.y + 1, e.z, 14, 0xff3df2, 5, .5, 0); return e;
  }
  remove(e) { const i = this.list.indexOf(e); if (i < 0) return; this.list.splice(i, 1); e.dead = true; e.fig.removeFromParent(); e.bar.removeFromParent(); }
  clear(own) { for (const e of [...this.list]) if (!own || e.own === own) this.remove(e); }
  shoot(x, y, z, tx, ty, tz, v, dmg, color, o = {}) { if (this.shots.length >= N) this.shots.shift(); const dx = tx - x, dy = ty - y, dz = tz - z, l = Math.hypot(dx, dy, dz) || 1; this.shots.push({ x, y, z, dx: dx / l, dy: dy / l, dz: dz / l, v, dmg, color, life: o.range ? o.range / v : 1.6, ...o }); }
  // Zielhilfe: bestes Ziel im Blickkegel
  target(range) {
    const g = this.g, { pl, yaw } = g, touch = document.body.classList.contains('touch'), cone = touch ? 1.1 : .55; let best = null, bs = 1e9; const y0 = pl.y + 1.4;
    const test = (o, y, pri) => { const d = dist(o.x, o.z, pl.x, pl.z); if (d > range) return; const a = Math.abs(wrapAngle(Math.atan2(o.x - pl.x, o.z - pl.z) - yaw)); if (a > cone && d > 4) return; const s = d * (1 + a * 3) + pri; if (s < bs && g.world.col.ray(pl.x, y0, pl.z, o.x, y, o.z) > .97) { bs = s; best = { o, x: o.x, y, z: o.z }; } };
    for (const e of this.list) test(e, e.y + (e.d.fly ? 0 : 1.15 * e.size), 0); for (const p of g.net.players.values()) if (g.party.foe(p)) test(p, p.y + 1.1, 0); if (g.q.prey) test(g.q.prey, g.q.prey.y + .8, 5); for (const a of g.party.stage.aims()) { const d = dist(a.x, a.z, pl.x, pl.z), o = d > a.wide ? { x: a.x - (a.x - pl.x) / d * a.wide * .7, z: a.z - (a.z - pl.z) / d * a.wide * .7 } : a; test(o, a.y, 8); } if (g.actors.stars) { for (const c of g.actors.cops) if (c.stun <= 0) test(c, c.y + 1.1, 18); for (const u of g.actors.units) if (u.stun <= 0) test(u, 1, 24); } return best;
  }
  fire() {
    const g = this.g, { me, pl } = g; if (this.cool > 0 || g.ui.open || g.lock || g.hp <= 0) return; const w = WEAPONS[me.weapon], lv = me.weapons[me.weapon] || 1, dmg = w.dmg * (1 + (lv - 1) * .25) * (1 + (me.skills.power || 0) * .12) * (g.buff.power > 0 ? 1.5 : 1); this.cool = 1 / w.rate; this.swing = .22;
    if (me.weapon === 'bat') { if (g.car) return; sfx.swing(); let hit = g.party.stage.struck(pl.x + Math.sin(pl.h) * 1.6, pl.y + 1.2, pl.z + Math.cos(pl.h) * 1.6, dmg, .8) ? 1 : 0; const t = this.target(4.2); if (t && !g.moving) pl.h = Math.atan2(t.x - pl.x, t.z - pl.z); const f = t ? Math.atan2(t.x - pl.x, t.z - pl.z) : pl.h; for (const e of [...this.list]) if (dist(e.x, e.z, pl.x, pl.z) < 2.6 + e.size * .6 && Math.abs(e.y - pl.y) < 4 && Math.abs(wrapAngle(Math.atan2(e.x - pl.x, e.z - pl.z) - f)) < 1.15) { this.hit(e, dmg); e.x += Math.sin(f) * .7; e.z += Math.cos(f) * .7; hit++; } for (const p of g.net.players.values()) if (dist(p.x, p.z, pl.x, pl.z) < 3.2 && Math.abs(p.y - pl.y) < 3 && Math.abs(wrapAngle(Math.atan2(p.x - pl.x, p.z - pl.z) - f)) < 1.15 && g.party.hit(p, w.dmg)) hit++; for (const c of g.actors.cops) if (dist(c.x, c.z, pl.x, pl.z) < 2.8 && c.stun <= 0) { c.stun = 4; hit++; this.attackedCop(); } for (const p of g.actors.peds) if (!p.down && dist(p.x, p.z, pl.x, pl.z) < 2 && Math.abs(wrapAngle(Math.atan2(p.x - pl.x, p.z - pl.z) - pl.h)) < .8) { p.down = 3; g.hitPed(); } if (!hit && !g.building && g.wreck.bat(pl.x + Math.sin(pl.h) * 1.5, pl.z + Math.cos(pl.h) * 1.5)) hit++; if (hit) sfx.hit(); return; }
    const t = this.target(w.range), sx = pl.x + Math.sin(g.yaw) * (g.car ? 2.2 : .7) - Math.cos(g.yaw) * .4, sz = pl.z + Math.cos(g.yaw) * (g.car ? 2.2 : .7) + Math.sin(g.yaw) * .4, sy = pl.y + (g.car ? 1.7 : 1.35), k = Math.cos(g.pitch - .12); let tx, ty, tz;
    if (t) { const lead = dist(t.x, t.z, pl.x, pl.z) / w.speed; tx = t.x + (t.o.vx || 0) * lead; ty = t.y; tz = t.z + (t.o.vz || 0) * lead; if (!g.car) pl.h = Math.atan2(tx - pl.x, tz - pl.z); } else { tx = sx + Math.sin(g.yaw) * k * 40; ty = sy - Math.sin(g.pitch - .3) * 40; tz = sz + Math.cos(g.yaw) * k * 40; if (!g.car) pl.h = g.yaw; }
    for (let i = 0; i < (w.n || 1); i++) { const sp = w.spread || 0, L = dist(sx, sz, tx, tz); this.shoot(sx, sy, sz, tx + rand(-sp, sp) * L, ty + rand(-sp, sp) * L * .5, tz + rand(-sp, sp) * L, w.speed, dmg, w.color, { mine: true, pv: w.dmg, range: w.range, boom: w.boom, pierce: w.pierce }); } sfx.shoot(me.weapon);
  }
  attackedCop() { const g = this.g; if (g.time - (this.copT || -9) > 5) { this.copT = g.time; g.crime(1, tr('Polizei angegriffen!')); } }
  hit(e, dmg) {
    e.hp -= dmg; e.flash = .12; const g = this.g; g.fx.spark(e.x, e.y + (e.d.fly ? 0 : 1.2 * e.size), e.z, 5, 0xffffff, 5, .3); if (e.hp > 0) return; this.remove(e); g.fx.spark(e.x, e.y + 1, e.z, e.d.boss ? 160 : 34, e.d.boss ? 0xffd84d : 0xff3df2, e.d.boss ? 15 : 8, e.d.boss ? 1.5 : .8); sfx.ko(); if (e.d.boss) { g.fx.shake = 1; sfx.boom(); }
    const s = enemyScale(e.tier); if (e.cop) return; if (e.own === 'p') g.party.stage.kill(); g.stat('ko', 1); if (e.d.boss) g.stat('boss', 1); g.addXp(e.d.xp * s.pay * .6, true); g.me.money += Math.round(e.d.cash * s.pay * .6); if (Math.random() < .22) g.q.heart(e.x, e.z);
  }
  explode(x, y, z, r, dmg, mine, pv = 0) { const g = this.g; if (mine && pv) for (const p of g.net.players.values()) if (Math.hypot(p.x - x, p.y + 1 - y, p.z - z) < r) g.party.hit(p, pv * .8); if (r > 1) g.wreck.blast(x, y, z, r * .8, mine); if (mine) g.party.stage.struck(x, y, z, dmg, r * .55); g.fx.spark(x, y, z, 70, 0xff8a1f, 12, .9); g.fx.spark(x, y, z, 30, 0xffe98a, 7, .6); sfx.boom(); g.fx.shake = Math.max(g.fx.shake, clamp(1 - dist(x, z, g.pl.x, g.pl.z) / 40, 0, .8)); if (!mine) { if (dist(x, z, g.pl.x, g.pl.z) < r) g.hurt(dmg); return; } for (const e of [...this.list]) { const d = Math.hypot(e.x - x, e.y + 1 - y, e.z - z); if (d < r + e.size) this.hit(e, dmg * (1 - d / (r + 2) * .6)); } if (g.q.prey && dist(g.q.prey.x, g.q.prey.z, x, z) < r) g.q.hitPrey(dmg); if (g.actors.stars) for (const u of [...g.actors.units, ...g.actors.cops]) if (dist(u.x, u.z, x, z) < r) { u.stun = 7; this.attackedCop(); } }
  update(dt, fire) {
    const g = this.g, { pl, car } = g, col = g.world.col; this.cool -= dt; this.swing = Math.max(0, this.swing - dt); if (fire) this.fire();
    for (const e of [...this.list]) {
      const d = dist(e.x, e.z, pl.x, pl.z), D = e.d; if (d > 130 && !e.own) { this.remove(e); continue; } e.flash = Math.max(0, (e.flash || 0) - dt); e.cool -= dt; const ox = e.x, oz = e.z;
      if (car && Math.abs(car.v) > 7 && d < 1.9 + e.size * .4 && Math.abs(e.y - car.y) < 2.4) { if (!(e.ram > g.time)) { e.ram = g.time + .6; const f = Math.abs(car.v); e.x += Math.sin(car.h) * 2.5; e.z += Math.cos(car.h) * 2.5; car.v *= D.boss ? .3 : .85; g.damage(D.boss ? 16 : 7); this.hit(e, f * 4.5); if (e.dead) continue; } }
      if (e.stun > 0) { e.stun -= dt; continue; }
      const a = Math.atan2(pl.x - e.x, pl.z - e.z), see = d < D.range + 6 && col.ray(e.x, e.y + 1.4, e.z, pl.x, pl.y + 1.3, pl.z) > .96; let mv = 0;
      if (D.fly) { e.orbit += dt * .5 * e.turn; const R = D.range * .55, tx = pl.x + Math.sin(e.orbit) * R, tz = pl.z + Math.cos(e.orbit) * R, l = dist(e.x, e.z, tx, tz), s = Math.min(l, (e.cop ? 13 + g.actors.stars * 2.4 : D.sp + (car ? 9 : 0)) * dt); e.x += (tx - e.x) / (l || 1) * s; e.z += (tz - e.z) / (l || 1) * s; const top = pl.y + 4 + Math.sin(e.orbit * 3), under = col.ground(e.x, e.z, .8, 200); e.y += (Math.max(top, under + 1.2) - e.y) * Math.min(1, 2.2 * dt); e.h = a; }
      else {
        const keep = D.shoot ? D.range * .6 : D.range * .7; e.side = Math.max(0, e.side - dt); let h = a; if (D.shoot && see && d < keep + 2) h = a + (d < keep - 3 ? Math.PI : 1.5 * e.turn); else if (e.side) h = a + e.turn * 1.4;
        if (d > keep || D.shoot) { const s = D.sp * (D.shoot && see && d < keep + 2 ? .5 : 1) * dt; e.x += Math.sin(h) * s; e.z += Math.cos(h) * s; col.push(e, .45 * e.size, e.y + .5, e.y + 1.8); if (!isLand(e.x, e.z)) { e.x = ox; e.z = oz; } mv = dist(ox, oz, e.x, e.z) / dt; if (mv < D.sp * .3 && !e.side) { e.turn = -e.turn; e.side = rand(.5, 1.6); } }
        for (const o of this.list) if (o !== e && !o.d.fly) { const q = dist(e.x, e.z, o.x, o.z), m = .55 * (e.size + o.size); if (q < m && q > .01) { e.x += (e.x - o.x) / q * (m - q) * .5; e.z += (e.z - o.z) / q * (m - q) * .5; } }
        const gr = Math.max(0, col.ground(e.x, e.z, .3, e.y + .6)); e.y += (gr - e.y) * Math.min(1, 10 * dt); e.h += wrapAngle((see || !mv ? a : h) - e.h) * Math.min(1, 9 * dt); e.ph += mv * dt * 2.4 / e.size;
      }
      if (e.cool <= 0 && g.hp > 0) {
        if (D.shoot && see && d < D.range) { e.cool = (1 / D.rate) * rand(.8, 1.4); const c = e.cop ? 0x2a6bff : 0xff2050, lead = d / D.shoot * .55, vx = car ? Math.sin(car.mh) * car.v : 0, vz = car ? Math.cos(car.mh) * car.v : 0, y = e.y + (D.fly ? 0 : 1.3 * e.size); this.shoot(e.x, y, e.z, pl.x + vx * lead + rand(-.7, .7), pl.y + 1.1, pl.z + vz * lead + rand(-.7, .7), D.shoot, e.dmg, c); sfx.zap(d); }
        else if (!D.shoot && d < D.range + .5 && Math.abs(pl.y - e.y) < 1.9) { e.cool = 1 / D.rate; e.punch = .3; if (car) g.damage(8); else g.hurt(e.dmg); }
      }
      if (D.boss && (e.pt -= dt) < 0 && d < 45) { // Sonderangriffe
        e.pat++; e.pt = Math.max(2.2, 4.6 - e.tier * .08); const k = e.pat % 3; if (k === 0) { const n = 14 + Math.min(14, e.tier); for (let i = 0; i < n; i++) { const b = i / n * Math.PI * 2 + e.pat; this.shoot(e.x, e.y + 1.3, e.z, e.x + Math.sin(b) * 20, e.y + 1.1, e.z + Math.cos(b) * 20, 13, e.dmg, 0xffd84d, { life: 2.6 }); } sfx.zap(0); } else if (k === 1) { e.x += Math.sin(a) * Math.min(8, Math.max(0, d - 4)); e.z += Math.cos(a) * Math.min(8, Math.max(0, d - 4)); col.push(e, .9, .5, 2); g.fx.spark(e.x, .5, e.z, 40, 0xff3df2, 10, .7); g.fx.shake = .5; sfx.boom(); if (dist(e.x, e.z, pl.x, pl.z) < 5 && pl.y - e.y < 1) g.hurt(e.dmg * 1.2); } else for (let i = -3; i <= 3; i++) this.shoot(e.x, e.y + 2, e.z, e.x + Math.sin(a + i * .16) * 20, pl.y + 1, e.z + Math.cos(a + i * .16) * 20, 20, e.dmg, 0xff3df2, { life: 2 });
      }
      e.vx = (e.x - ox) / (dt || 1); e.vz = (e.z - oz) / (dt || 1); e.punch = Math.max(0, (e.punch || 0) - dt); const far = d > 120; e.fig.visible = !far; e.fig.position.set(e.x, e.y + .05, e.z); e.fig.rotation.y = e.h; e.fig.scale.setScalar(e.size * (e.flash ? 1.12 : 1));
      if (!D.fly) { const u = e.fig.userData; u.pose(e.ph, mv > .4 ? .85 : .05); if (D.shoot && see) u.aim(); else if (e.punch) u.arm.rotation.x = -2.2 + e.punch * 3; } else e.fig.rotation.z = Math.sin(g.time * 4 + e.orbit) * .12;
      e.bar.visible = !far && e.hp < e.max; e.bar.position.set(e.x, e.y + (D.fly ? .9 : 2.45 * e.size), e.z); e.bar.scale.set(1.3 * e.size * Math.max(.02, e.hp / e.max), .13, 1);
    }
    this.move(dt);
  }
  move(dt) {
    const g = this.g, { pl, car } = g, col = g.world.col, keep = [];
    for (const s of this.shots) {
      const l = s.v * dt, nx = s.x + s.dx * l, ny = s.y + s.dy * l, nz = s.z + s.dz * l; s.life -= dt; let dead = s.life <= 0 || ny < baseHeight(nx, nz) + .05; const f = col.ray(s.x, s.y, s.z, nx, ny, nz); if (f < 1) dead = true;
      const n = Math.max(1, Math.ceil(l / .9)); for (let i = 1; i <= n && !(dead && f >= 1 && i > 1); i++) {
        const q = i / n; if (q > f + .01) break; const x = s.x + (nx - s.x) * q, y = s.y + (ny - s.y) * q, z = s.z + (nz - s.z) * q;
        if (s.show) continue; // nur Anzeige: Schüsse anderer Spieler
        if (s.mine) {
          if (g.party.stage.at(x, y, z) >= 0) { if (!s.boom) g.party.stage.struck(x, y, z, s.dmg); dead = true; break; }
          for (const p of g.net.players.values()) if (dist(p.x, p.z, x, z) < (p.next?.v ? 1.7 : .65) && Math.abs(p.y + 1.1 - y) < 1.4 && g.party.foe(p) && !s.seen?.includes(p)) { if (!s.boom) g.party.hit(p, s.pv); if (s.pierce) (s.seen ??= []).push(p); else { dead = true; break; } } if (dead && f >= 1) break;
          for (const e of [...this.list]) { if (s.seen?.includes(e)) continue; const r = e.d.fly ? 1.1 : .65 * e.size, cy = e.y + (e.d.fly ? 0 : 1.1 * e.size); if (Math.hypot(e.x - x, e.z - z) < r && Math.abs(cy - y) < (e.d.fly ? 1 : 1.25 * e.size)) { if (!s.boom) this.hit(e, s.dmg); if (s.pierce) (s.seen ??= []).push(e); else { dead = true; break; } } } if (dead && f >= 1) break;
          const p = g.q.prey; if (p && dist(p.x, p.z, x, z) < 2 && Math.abs(p.y + .8 - y) < 1.6) { g.q.hitPrey(s.dmg); dead = true; break; }
          for (const c of g.actors.cops) if (dist(c.x, c.z, x, z) < .7 && Math.abs(c.y + 1.1 - y) < 1.2 && c.stun <= 0) { c.stun = 5; dead = true; this.attackedCop(); } for (const u of g.actors.cars) if (u !== car && u !== p && u.type === 'police' && dist(u.x, u.z, x, z) < 1.9 && y < 2) { u.stun = Math.max(u.stun, 3); dead = true; g.wreck.hitCar(u, s.dmg * .3, true); this.attackedCop(); } else if (u !== car && u !== p && u.type !== 'police' && !dead && dist(u.x, u.z, x, z) < 1.7 && Math.abs(u.y + .9 - y) < 1.2) { dead = true; g.wreck.hitCar(u, s.dmg * .45, true, s.dx * 3, s.dz * 3); } for (const p2 of g.actors.peds) if (!p2.down && dist(p2.x, p2.z, x, z) < .6 && y < 2.2) { p2.down = 3; dead = true; g.hitPed(); }
        } else if (dist(pl.x, pl.z, x, z) < (car ? 1.7 : .55) && y > pl.y - .1 && y < pl.y + 2.1) { dead = true; if (car && !['bike', 'jet'].includes(car.type)) { g.damage(9 + s.dmg * .35); g.hurt(s.dmg * .25); } else g.hurt(s.dmg); break; }
      }
      s.x += (nx - s.x) * f; s.y += (ny - s.y) * f; s.z += (nz - s.z) * f; if (dead) { if (s.boom) this.explode(s.x, s.y, s.z, s.boom, s.dmg, s.mine, s.pv); else { g.fx.spark(s.x, s.y, s.z, 4, s.color, 4, .3); if (s.mine && f < 1) g.wreck.chip(s.x, s.y, s.z, s.dmg, s.dx, s.dz); } } else keep.push(s);
    }
    this.shots = keep; const o = this.o; for (let i = 0; i < N; i++) { const s = keep[i]; if (!s) { if (i < (this.last || 0)) this.mesh.setMatrixAt(i, HIDE); continue; } o.position.set(s.x, s.y, s.z); o.lookAt(s.x + s.dx, s.y + s.dy, s.z + s.dz); o.scale.setScalar(s.boom ? 2.4 : 1); o.updateMatrix(); this.mesh.setMatrixAt(i, o.matrix); this.mesh.setColorAt(i, this.c.set(s.color).multiplyScalar(2)); } this.last = keep.length; this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true;
  }
}
