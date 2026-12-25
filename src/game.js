import * as THREE from 'three';
import * as L from './logic.js';
import { World, canBuildAt } from './world.js';
import { Actors, Vehicle } from './actors.js';
import { makeFigure, makeVehicle, makePiece, dispose, label } from './models.js';
import { Input } from './input.js';
import { Net } from './net.js';
import { UI, PAINT, usd } from './ui.js';
import { sfx, unlock, hum } from './audio.js';

const { clamp, dist, wrapAngle } = L, $ = id => document.getElementById(id), pick = a => a[Math.floor(Math.random() * a.length)];
const SAVE = 'neon-city-save-v1', SMALL = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
const TALK = {
  poor: ['Danke! Damit kaufe ich neue Energiezellen.', 'Du hast ein gutes Herz!', 'Das vergisst dir das Viertel nie.'],
  mid: ['Der Skyglider im Autohaus ist der Wahnsinn!', 'In der Job-Zentrale zahlen sie heute gut.', 'Früher hatten Autos Räder. Verrückt, oder?', 'Schickes Oberteil!'],
  rich: ['Meine Villa hat drei Pools. Ja, drei.', 'Haben Sie einen Termin?', 'Mein Holo-Gemälde kostet mehr als Ihr Auto.', 'Ich hoffe, die Alarmanlage ist an.'],
};

export class Game {
  constructor() {
    let raw = null; try { raw = JSON.parse(localStorage.getItem(SAVE)); } catch { /* neuer Spielstand */ }
    this.me = L.cleanPlayer(raw?.me); this.home0 = L.cleanWorld(raw?.world); this.pid = this.me.pid;
    this.time = 0; this.playing = false; this.job = null; this.way = null; this.car = null; this.task = null; this.building = null; this.yaw = 0; this.pitch = .32; this.idle = 9; this.tick = 0; this.rentT = 60; this.saveT = 5; this.pedT = 0;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: !SMALL, powerPreference: 'high-performance' });
    this.ratio = Math.min(devicePixelRatio, SMALL ? 1.5 : 2); r.setPixelRatio(this.ratio); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color(0xbdeeff); s.fog = new THREE.Fog(0xbdeeff, 130, 640);
    this.camera = new THREE.PerspectiveCamera(62, 1, .3, 900); s.add(new THREE.HemisphereLight(0xffffff, 0xc4c0e6, 2.1));
    const sun = this.sun = new THREE.DirectionalLight(0xfff3dc, 1.8); sun.castShadow = true; sun.shadow.mapSize.setScalar(SMALL ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 190 }); sun.shadow.normalBias = .06; sun.shadow.bias = -.0006; s.add(sun, sun.target);
    this.world = new World(s); this.world.apply(this.home0);
    this.pl = { x: this.me.x, y: 0, z: this.me.z, vy: 0, h: 0, ph: 0, ground: true, sy: 0 }; this.world.col.push(this.pl, .45, .5, 1.9); if (L.onRoad(this.pl.x, this.pl.z)) Object.assign(this.pl, { x: 0, z: 14 });
    this.actors = new Actors(this, SMALL); this.setFigure(); this.setPet(); this.cells();
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 60, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xff2f8f, transparent: true, opacity: .32, side: THREE.DoubleSide, depthWrite: false })); this.beam.visible = false; s.add(this.beam);
    this.ui = new UI(this); this.input = new Input($('view'), a => this.act(a)); this.net = new Net(this);
    const fit = () => { r.setSize(innerWidth, innerHeight, false); this.camera.aspect = innerWidth / innerHeight; this.camera.fov = innerWidth < innerHeight ? 74 : 62; this.camera.updateProjectionMatrix(); }; addEventListener('resize', fit); fit();
    addEventListener('pagehide', () => { this.save(); this.net.peer?.destroy(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
    $('name').value = this.me.name === 'Spieler' ? '' : this.me.name; $('play').onclick = () => this.start();
    const go = async (f, b) => { const all = [$('play'), $('hostbtn'), $('joinbtn')]; this.me.name = L.cleanName($('name').value); all.forEach(x => { x.disabled = true; }); $('msg').textContent = 'Verbinde …'; try { await f(); $('msg').textContent = ''; this.start(); this.ui.phone('mp'); } catch (e) { $('msg').textContent = e.message || 'Verbindung fehlgeschlagen.'; } all.forEach(x => { x.disabled = false; }); };
    $('hostbtn').onclick = () => go(() => this.net.host()); $('joinbtn').onclick = () => { const c = $('code').value.trim().toUpperCase(); if (c) go(() => this.net.join(c)); else $('msg').textContent = 'Bitte zuerst den Code eingeben.'; };
  }
  start() {
    unlock(); this.me.name = L.cleanName($('name').value); this.playing = true; $('start').hidden = true; $('hud').hidden = false; this.input.setEnabled(true); this.save();
    this.ui.toast('Willkommen in NEON CITY! Mach, was du willst.', 'good');
  }
  save() {
    if (this.wiped) return; this.me.x = this.pl.x; this.me.z = this.pl.z; if (this.net?.role !== 'client') this.home0 = this.world.state();
    try { localStorage.setItem(SAVE, JSON.stringify({ me: this.me, world: this.home0 })); } catch { /* Speicher gesperrt oder voll */ }
  }
  reset() { this.wiped = true; localStorage.removeItem(SAVE); location.reload(); }

  // --- Geld, Ruf, Besitz ---
  pay(n) { if (this.me.money < n) { this.ui.toast(`Dir fehlen ${usd(n - this.me.money)}`, 'bad'); return false; } this.me.money -= n; return true; }
  earn(n) { this.me.money += n; sfx.cash(); this.ui.toast(`+${usd(n)}`, 'good'); }
  rep(n) { this.me.rep += n; }
  myHouses() { return this.world.buildings.filter(b => this.world.owners[b.id]?.pid === this.pid); }
  houseRent(b) { return L.houseRent(b) * (1 + (this.world.levels[b.block] || 0)); }
  rent() { return this.myHouses().reduce((s, b) => s + this.houseRent(b), 0); }
  home() { const b = this.inside; return !!b && this.world.owners[b.id]?.pid === this.pid; }
  buyHouse(b) { if (this.world.owners[b.id] || !this.pay(b.price)) return; sfx.cash(); this.emit({ k: 'own', h: b.id, pid: this.pid, name: this.me.name }); this.ui.toast('Gekauft! Das Haus gehört jetzt dir.', 'good'); this.save(); }
  sellHouse(b) { if (this.world.owners[b.id]?.pid !== this.pid) return; this.emit({ k: 'own', h: b.id, pid: null, name: '' }); this.earn(L.sellPrice(b.price)); this.save(); }
  improve(key, i) { if ((this.world.levels[key] || 0) !== i || !this.pay(L.PROJECT[i].cost)) return; this.emit({ k: 'level', b: key, l: i + 1 }); this.rep(L.PROJECT[i].rep); sfx.cash(); this.ui.toast(`${L.PROJECT[i].name}: Der Block sieht gleich besser aus!`, 'good'); this.save(); }

  // --- gemeinsame Weltereignisse ---
  emit(e) { this.applyEvent(e, this.pid); this.net.event(e); }
  // Gastgeber entscheidet bei Konflikten: true = verwerfen, Ereignis = Korrektur zurücksenden.
  reject(e, pid) {
    const o = this.world.owners[e.h], b = this.world.builds.get(e.id);
    if (e.k === 'own') { if (o && o.pid !== pid) return { k: 'own', h: e.h, pid: o.pid, name: o.name }; if (e.pid && e.pid !== pid) return true; }
    if (e.k === 'unbuild' && b && b.p.o !== pid) return { k: 'build', p: b.p };
    if (e.k === 'build' && this.world.builds.size >= L.MAX_BUILDS) return { k: 'unbuild', id: e.p.id };
    if (e.k === 'level' && e.l <= (this.world.levels[e.b] || 0)) return true;
    return false;
  }
  applyEvent(e, from) {
    const w = this.world;
    if (e.k === 'build' && w.builds.size < L.MAX_BUILDS) w.addPiece(e.p);
    if (e.k === 'unbuild') w.removePiece(e.id);
    if (e.k === 'own') { const b = w.byId[e.h]; if (!b || b.kind === 'shop') return; if (w.owners[e.h]?.pid === this.pid && e.pid && e.pid !== this.pid) { this.me.money += b.price; this.ui.toast(`${e.name} war schneller. Geld zurück.`, 'bad'); } w.setOwner(e.h, e.pid ? { pid: e.pid, name: e.name } : null); }
    if (e.k === 'level') w.setLevel(e.b, e.l);
    if (e.k === 'loot') w.takeLoot(e.h, e.i, this.time);
    if (e.k === 'chat') this.ui.chat(e.name, e.text);
    if (e.k === 'give' && e.to === this.pid && from !== this.pid) { this.me.money += e.amt; sfx.cash(); this.ui.toast(`${e.name} schenkt dir ${usd(e.amt)}`, 'good'); }
  }
  enterWorld(pid, world, taken) { this.save(); if (this.building) this.toggleBuild(); this.pid = pid; this.world.apply(world); for (const k of taken) { const [h, i] = String(k).split(':'); this.world.takeLoot(h, +i, this.time); } }
  exitWorld() { this.pid = this.me.pid; if (this.building) this.toggleBuild(); this.world.apply(this.home0); }
  say(text) { text = String(text).trim().slice(0, 120); if (text && this.net.on) this.emit({ k: 'chat', name: this.me.name, text }); }
  netState() { const c = this.car, p = this.pl, f = n => Math.round(n * 100) / 100; return { x: f(c ? c.x : p.x), y: f(c ? c.y : p.y), z: f(c ? c.z : p.z), h: f(c ? c.h : p.h), w: this.actors.stars, c: this.me.shirt, v: c?.type || null, vc: c?.color || 0 }; }
  removeRemote(p) { p.fig?.removeFromParent(); p.veh?.removeFromParent(); if (p.tag) { p.tag.removeFromParent(); p.tag.material.map?.dispose(); p.tag.material.dispose(); } }
  remotes(dt) {
    for (const p of this.net.players.values()) {
      const s = p.next; if (!s) continue;
      if (!p.fig || p.c !== s.c) { p.fig?.removeFromParent(); p.fig = makeFigure(s.c, 0x27304f, p.name.length); p.c = s.c; this.scene.add(p.fig); }
      if (!p.tag) { p.tag = label(p.name); this.scene.add(p.tag); p.x = s.x; p.y = s.y; p.z = s.z; p.h = s.h; p.ph = 0; }
      const vk = s.v && s.v + s.vc; if (p.vk !== vk) { p.veh?.removeFromParent(); p.veh = s.v ? makeVehicle(s.v, s.vc) : null; if (p.veh) this.scene.add(p.veh); p.vk = vk; }
      const k = dist(p.x, p.z, s.x, s.z) > 25 ? 1 : Math.min(1, 10 * dt), ox = p.x, oz = p.z; p.x += (s.x - p.x) * k; p.y += (s.y - p.y) * k; p.z += (s.z - p.z) * k; p.h += wrapAngle(s.h - p.h) * k;
      const sp = dist(ox, oz, p.x, p.z) / (dt || 1); p.ph += sp * dt * 2.6; p.fig.visible = !s.v || s.v === 'bike'; p.fig.position.set(p.x, p.y + (s.v ? .35 : .05), p.z); p.fig.rotation.y = p.h; s.v ? p.fig.userData.sit() : p.fig.userData.pose(p.ph, clamp(sp / 5, 0, .9));
      p.veh?.position.set(p.x, p.y + .05, p.z); if (p.veh) p.veh.rotation.y = p.h; p.tag.position.set(p.x, p.y + 3, p.z);
    }
  }

  // --- Figur, Tier, Energiezellen ---
  setFigure() { this.fig?.removeFromParent(); this.fig = makeFigure(this.me.shirt, 0x27304f, 4); this.scene.add(this.fig); }
  setPet() { const a = this.actors; if (this.pet) { this.pet.mesh.removeFromParent(); a.animals.splice(a.animals.indexOf(this.pet), 1); this.pet = null; } if (this.me.pet) { this.pet = a.addAnimal(this.me.pet === 'robo' ? 'robo' : this.me.pet, this.pl.x, this.pl.z, 2); this.pet.follow = true; } }
  cells() {
    const r = L.rng(77), geo = new THREE.OctahedronGeometry(.42), mat = new THREE.MeshBasicMaterial({ color: 0x12e6a0 }); this.cellList = [];
    for (let i = 0; i < 45; i++) { const c = i % 9, w = i % 5, s = r() < .5 ? -17.4 : 17.4, k = r() * 30 - 15, a = r() < .5, m = new THREE.Mesh(geo, mat), q = { x: L.blockX(c) + (a ? s : k), z: L.blockZ(w) + (a ? k : s), m, t: 0 }; m.position.set(q.x, 1, q.z); this.scene.add(m); this.cellList.push(q); }
  }

  // --- Fahrzeuge ---
  nearCar() { const { pl } = this; let best = null, bd = 4.2; for (const v of this.actors.cars) { const d = dist(v.x, v.z, pl.x, pl.z) - v.spec.len * .5; if (d < bd && Math.abs(v.y - pl.y) < 3) { bd = d; best = v; } } return best; }
  enter(v) {
    if (this.building) this.toggleBuild(); const a = this.actors, foreign = !v.own && !v.free, was = v.ai; this.task = null; if (a.units.includes(v)) { if (v.cop) a.removeCop(v.cop); a.units.splice(a.units.indexOf(v), 1); }
    v.ai = null; v.v = 0; v.stun = 0; v.free = true; this.car = v; this.idle = 9; sfx.click();
    if (foreign) { this.rep(-2); this.crime(v.type === 'police' ? 2 : 1, was ? 'Auto geklaut!' : 'Alarmanlage! Auto geklaut!'); }
  }
  leave() {
    const c = this.car; if (!c) return; const { pl, world } = this; this.syncCar(c); let ok = false;
    for (const [s, f] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const R = c.spec.r + .9, K = c.spec.len + c.spec.r + .8, p = { x: c.x + Math.cos(c.h) * s * R + Math.sin(c.h) * f * K, z: c.z - Math.sin(c.h) * s * R + Math.cos(c.h) * f * K }, q = { ...p }; if (!world.col.push(q, .45, c.y + .5, c.y + 1.9)) { pl.x = p.x; pl.z = p.z; ok = true; break; } }
    if (!ok) { pl.x = c.x; pl.z = c.z; world.col.push(pl, .45, c.y + .5, c.y + 1.9); } pl.y = c.y + .1; pl.vy = 0; pl.sy = pl.y; pl.h = c.h; this.car = null; c.v *= .3; hum(null, 0, 0);
  }
  damage(hit) { const c = this.car; if (!c) return; const was = c.hp; c.hp = Math.max(0, c.hp - Math.max(0, hit - 6) * .9); if (hit > 7) sfx.crash(); if (was > 0 && c.hp <= 0) this.ui.toast('Motor kaputt! Ab in die WERKSTATT 🔧', 'bad'); this.syncCar(c); }
  syncCar(v) { if (v.own) Object.assign(v.own, { hp: v.hp, color: v.color, turbo: v.turbo }); }
  callCar(c) {
    const { pl } = this, a = this.actors, old = a.cars.find(v => v.own === c); if (this.car && this.car === old) return; if (old) { old.mesh.removeFromParent(); a.cars.splice(a.cars.indexOf(old), 1); }
    const n = L.nearestNode(pl.x, pl.z), X = L.roadX(n.i), Z = L.roadZ(n.j), vert = Math.abs(pl.x - X) < Math.abs(pl.z - Z); let best = null;
    for (let k = 0; k < 14; k++) { const o = (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 5, p = vert ? { x: X + (pl.x > X ? 4.6 : -4.6), z: clamp(pl.z + o, -120, 120) } : { x: clamp(pl.x + o, -220, 220), z: Z + (pl.z > Z ? 4.6 : -4.6) }; best ??= p; if (!a.cars.some(v => dist(v.x, v.z, p.x, p.z) < 5)) { best = p; break; } }
    a.cars.push(new Vehicle(this, c.type, c.color, best.x, best.z, vert ? 0 : Math.PI / 2, { own: c, hp: c.hp, turbo: c.turbo })); this.ui.toast(`${L.VEHICLES[c.type].name} ist da`, 'good');
  }
  shopCar(b) { return this.actors.cars.filter(v => !v.ai && v.free !== undefined || v.own).filter(v => (v.own || v.free) && dist(v.x, v.z, b.x, b.z + 10) < 26).sort((p, q) => dist(p.x, p.z, this.pl.x, this.pl.z) - dist(q.x, q.z, this.pl.x, this.pl.z))[0]; }
  sellCar(v, val) { const a = this.actors, i = a.cars.indexOf(v); if (i < 0) return; a.cars.splice(i, 1); v.mesh.removeFromParent(); if (v.own) this.me.cars.splice(this.me.cars.indexOf(v.own), 1); else this.rep(-2); this.earn(val); this.save(); }

  // --- Verbrechen ---
  crime(n, text) { this.actors.wanted(n); sfx.alarm(); this.ui.toast(text, 'bad'); }
  hitPed() { sfx.bad(); if (this.time - this.pedT > 3) { this.pedT = this.time; this.rep(-2); this.crime(1, 'Autsch! Passant angefahren.'); } }
  busted() {
    const n = this.actors.stars, f = L.fine(n, this.me.money), had = this.me.bag.length; this.me.money -= f; this.me.bag = []; if (this.car) { this.car.v = 0; this.leave(); }
    this.actors.clear(); for (const c of [...this.actors.cops]) this.actors.removeCop(c); for (const u of [...this.actors.units]) this.actors.removeUnit(u); this.endJob(false, true); this.task = null;
    const d = this.world.shops.police.door; Object.assign(this.pl, { x: d.x, y: 0, z: d.z + 1.5, vy: 0, sy: 0 }); this.yaw = 0; sfx.bad(); this.ui.toast(`Verhaftet! ${usd(f)} Strafe${had ? ' und die Beute ist weg' : ''}.`, 'bad'); this.save();
  }
  escaped() { this.ui.toast('Entkommen! Die Polizei hat aufgegeben.', 'good'); }
  steal(b, i) {
    if (this.me.bag.length >= L.bagSize(this.me)) { this.ui.toast('Rucksack voll. Verkaufe die Beute im ANKAUF 💎.', 'bad'); return; }
    const l = b.loot[i], hack = this.me.items.hacker;
    this.task = { t: 0, dur: L.LOOT[i].time * (hack ? .5 : 1), x: this.pl.x, z: this.pl.z, text: `${L.LOOT[i].name} …`, done: () => { if (!l.m.visible) return; this.emit({ k: 'loot', h: b.id, i }); this.me.bag.push(i); this.rep(-3); sfx.cash(); this.ui.toast(`${L.LOOT[i].name} eingesteckt (${usd(L.LOOT[i].value)})`, 'good'); if (Math.random() < (hack ? .3 : .75)) this.crime(1, 'Alarm! Die Polizei kommt.'); } };
  }

  // --- Jobs ---
  jobRows(k) {
    const mk = (t, d, type) => ({ t, d, b: 'Starten', off: !!this.job, fn: () => { this.startJob(type, k); this.ui.close(); } });
    return [mk('Paket liefern', 'Zu Fuß oder mit Fahrzeug, ohne Zeitdruck', 'parcel'), mk('Eilkurier', 'Doppelter Lohn, aber die Uhr läuft', 'express'), mk('Taxi', 'Fahrgast abholen und ans Ziel bringen. Du brauchst ein Fahrzeug.', 'taxi')];
  }
  spot(min, max) { const { pl } = this, o = this.world.buildings.filter(b => { const d = dist(b.door.x, b.door.z, pl.x, pl.z); return b.kind !== 'villa' && d > min && d < max; }), b = pick(o.length ? o : this.world.buildings.filter(q => q.kind === 'shop')); return { x: b.door.x, z: b.z + b.f * 17.5 }; }
  startJob(type, k) {
    const p = this.spot(type === 'taxi' ? 25 : 60, type === 'taxi' ? 110 : 230), d = dist(p.x, p.z, this.pl.x, this.pl.z);
    this.job = type === 'taxi' ? { type, stage: 0, k, ...p, text: 'Taxi: Hol den Fahrgast ab' } : { type, ...p, pay: Math.round(L.jobPay(d) * k * (type === 'express' ? 2 : 1)), left: type === 'express' ? Math.round(18 + d / 6) : 0, text: type === 'express' ? 'Eilpaket zum Ziel bringen' : 'Bring das Paket zum Ziel' };
    this.ui.toast('Folge der roten Markierung', 'good');
  }
  target() { return this.job || this.way; }
  setWay(x, z) { this.way = { x: clamp(x, -230, 230), z: clamp(z, -130, 130) }; this.ui.toast('Route gesetzt', 'good'); }
  endJob(ok, quiet) { if (!this.job) return; const j = this.job; this.job = null; if (ok) { this.earn(j.pay); this.rep(1); this.ui.toast('Auftrag erledigt. Der nächste wartet im Handy.'); } else if (!quiet) this.ui.toast('Auftrag beendet'); }
  jobs(dt) {
    const j = this.job; if (j) {
      if (j.left) { j.left -= dt; if (j.left <= 0) { this.ui.toast('Zu spät!', 'bad'); this.endJob(false, true); } }
      if (this.job && dist(this.pl.x, this.pl.z, j.x, j.z) < 6.5 && this.pl.y < 4 && (!this.car || Math.abs(this.car.v) < 9)) {
        if (j.type !== 'taxi') this.endJob(true); else if (!this.car) { if (!j.hint) { j.hint = 1; this.ui.toast('Der Fahrgast will gefahren werden. Komm mit einem Fahrzeug.', 'bad'); } } else if (j.stage) this.endJob(true);
        else { const p = this.spot(70, 260); Object.assign(j, p, { stage: 1, pay: Math.round(L.jobPay(dist(p.x, p.z, this.pl.x, this.pl.z)) * 1.4 * j.k), text: 'Taxi: Bring den Fahrgast ans Ziel' }); sfx.pet(); this.ui.toast('Fahrgast eingestiegen', 'good'); }
      }
    }
    if (this.way && !this.job && dist(this.pl.x, this.pl.z, this.way.x, this.way.z) < 7) { this.way = null; this.ui.toast('Ziel erreicht', 'good'); }
    const t = this.target(); this.beam.visible = !!t; if (t) this.beam.position.set(t.x, 30, t.z);
  }

  // --- Interaktion ---
  scan() {
    const { pl, world: w } = this, o = []; if (this.car || !this.playing) return null;
    const add = (p, r, text, fn, pri = 0) => { const d = dist(p.x, p.z, pl.x, pl.z); if (d < r && pl.y < 3.3) o.push({ d: d + pri, text, fn }); };
    for (const b of w.buildings) {
      if (Math.abs(b.x - pl.x) > 16 || Math.abs(b.z - pl.z) > 16) continue; const own = w.owners[b.id], mine = own?.pid === this.pid, isIn = this.inside === b;
      if (b.kind === 'shop') { if (isIn) add(b.desk, 3.2, `${b.name} öffnen`, () => this.ui.shop(b)); continue; }
      add(b.door, 2.4, mine ? 'Dein Haus verwalten' : own ? `Haus von ${own.name}` : `${b.kind === 'villa' ? 'Villa' : 'Haus'} kaufen · ${usd(b.price)}`, () => this.ui.house(b), .5); if (!isIn) continue;
      if (mine) add(b.bed, 2.4, 'Ausruhen und speichern', () => { this.save(); if (this.actors.stars) this.ui.toast('So kannst du nicht schlafen. Die Polizei sucht dich!', 'bad'); else { sfx.pet(); this.ui.toast('Ausgeruht. Spielstand gesichert.', 'good'); } });
      if (b.help && !own) add(b.help, 2.2, 'Bewohner helfen · 50 $', () => this.donate(50));
      if (b.loot && !mine) b.loot.forEach((l, i) => { if (l.m.visible) add(l, 2.4, `${L.LOOT[i].name} stehlen · ${usd(L.LOOT[i].value)}`, () => this.steal(b, i), -1); });
    }
    for (const b of w.boards) if (Math.abs(b.x - pl.x) < 5) add(b, 3.6, 'Viertel-Projekt', () => this.ui.board(b.key));
    for (const p of this.net.players.values()) if (p.next && !p.next.v) add(p, 3, `${p.name} 100 $ geben`, () => { if (this.pay(100)) { this.emit({ k: 'give', to: p.pid, amt: 100, name: this.me.name }); this.rep(1); this.ui.toast('Verschenkt', 'good'); } });
    for (const p of this.actors.peds) if (!p.down) add(p, 2.2, p.c < 3 ? 'Geld spenden · 50 $' : 'Ansprechen', () => { p.talk = 3; if (p.c < 3) this.donate(50); else { this.ui.toast(`„${pick(p.c < 6 ? TALK.mid : TALK.rich)}“`); sfx.click(); } }, .3);
    for (const a of this.actors.animals) if (a.kind !== 'bird') add(a, a.follow ? 1.3 : 1.9, 'Streicheln', () => { a.t = 3; a.sp = 0; sfx.pet(); this.ui.toast({ dog: 'Wuff! ❤️', cat: 'Schnurr … ❤️', robo: 'Biep biep! ❤️' }[a.kind]); }, a.follow ? 1.5 : .4);
    return o.sort((a, b) => a.d - b.d)[0] || null;
  }
  donate(n) { if (!this.pay(n)) return; this.rep(2); sfx.cash(); this.ui.toast(`„${pick(TALK.poor)}“ Ruf +2`, 'good'); }
  unstuck() { if (this.actors.stars) { this.ui.toast('Nicht, solange die Polizei dich sucht.', 'bad'); return; } if (this.car) this.leave(); Object.assign(this.pl, { x: 0, y: 0, z: 14, vy: 0, sy: 0 }); }
  act(a) {
    if (!this.playing) return; const ui = this.ui; if (a === 'close') { if (ui.open) ui.close(); else if (this.building) this.toggleBuild(); return; }
    if (ui.open) { if ((a === 'phone' || a === 'map') && ui.open.name === 'Handy') ui.close(); return; }
    if (this.building) { if (a === 'use' || a === 'place' || a === 'click') return this.place(); if (a === 'rotate') { this.building.r = (this.building.r + 1) % 4; return; } if (a === 'color') { const b = this.building; b.c = PAINT[(PAINT.indexOf(b.c) + 1) % PAINT.length]; return this.selectPiece(b.t); } if (a === 'remove') return this.removeNear(); }
    if (a === 'use' && this.offer && !this.task) { this.offer.fn(); this.offer = null; } else if (a === 'car') { if (this.car) this.leave(); else { const v = this.nearCar(); if (v) this.enter(v); } }
    else if (a === 'build') this.toggleBuild(); else if (a === 'phone') ui.phone(this.lastTab || 'me'); else if (a === 'map') ui.phone('map'); else if (a === 'horn' && this.car) { sfx.horn(); for (const p of this.actors.peds) if (dist(p.x, p.z, this.pl.x, this.pl.z) < 12) p.scare = 2; }
    else if (a === 'chat' && this.net.on) { ui.phone('mp'); $('body').querySelector('input')?.focus(); }
    else if (a === 'emp' && this.me.items.emp) { if (!--this.me.items.emp) delete this.me.items.emp; const n = this.actors.emp(); sfx.alarm(); ui.toast(n ? `EMP! ${n} Polizeieinheiten lahmgelegt` : 'EMP verpufft. Niemand in der Nähe.', n ? 'good' : ''); }
  }

  // --- Bauen ---
  toggleBuild() { if (this.building) { dispose(this.building.ghost); this.building = null; this.ui.build(false); return; } if (this.car) { this.ui.toast('Steig zuerst aus.', 'bad'); return; } this.building = { t: 'block', r: 0, c: PAINT[1], ghost: null }; this.selectPiece('block'); }
  selectPiece(t) {
    const b = this.building; if (!b) return; if (b.ghost) dispose(b.ghost); b.t = t; b.ghost = makePiece(t, b.c); b.mat ??= new THREE.MeshBasicMaterial({ transparent: true, opacity: .55, depthWrite: false }); b.ghost.traverse(m => { if (m.isMesh) { m.material = b.mat; m.castShadow = false; } }); this.scene.add(b.ghost); this.ui.build(true, t);
  }
  ghost() {
    const b = this.building; if (!b) return; const p = L.PIECES[b.t], { pl, world } = this, far = 2 + Math.max(p.w, p.d) / 2, x = Math.round(pl.x + Math.sin(this.yaw) * far), z = Math.round(pl.z + Math.cos(this.yaw) * far);
    const hw = Math.max(.1, (b.r % 2 ? p.d : p.w) / 2 - .5), hd = Math.max(.1, (b.r % 2 ? p.w : p.d) / 2 - .5), under = world.col.query(x - hw, z - hd, x + hw, z + hd); let y = 0; for (const c of under) if (c.y1 <= pl.y + 4.2) y = Math.max(y, c.y1); y = Math.round(y * 100) / 100;
    const me = world.pieceColliders({ t: b.t, c: 0, x, y, z, r: b.r }).some(c => pl.x + .4 > c.x0 && pl.x - .4 < c.x1 && pl.z + .4 > c.z0 && pl.z - .4 < c.z1 && pl.y + 1.9 > c.y0 && pl.y + .4 < c.y1);
    b.ok = canBuildAt(b.t, x, z, b.r) && !me && y < 55 && !under.some(c => c.y1 > y + .05 && c.y0 < y + p.h - .05); Object.assign(b, { x, y, z }); b.ghost.position.set(x, y + .02, z); b.ghost.rotation.y = b.r * Math.PI / 2; b.mat.color.set(b.ok ? 0x37ff9f : 0xff2050);
  }
  place() {
    const b = this.building; this.ghost(); if (!b.ok) { sfx.bad(); this.ui.toast(L.onRoad(b.x, b.z, 1) ? 'Auf der Straße darfst du nicht bauen.' : 'Hier ist kein Platz.', 'bad'); return; } if (this.world.builds.size >= L.MAX_BUILDS) { this.ui.toast('Die Stadt ist voll: höchstens 300 Bauteile.', 'bad'); return; } if (!this.pay(L.PIECES[b.t].cost)) return;
    this.emit({ k: 'build', p: { id: Math.random().toString(36).slice(2, 12), t: b.t, x: b.x, y: b.y, z: b.z, r: b.r, c: b.c, o: this.pid } }); sfx.build(); this.saveT = Math.min(this.saveT, 1);
  }
  removeNear() {
    const b = this.building; let best = null, bd = 5; for (const { p } of this.world.builds.values()) { const d = Math.hypot(p.x - b.x, p.z - b.z) + Math.abs(p.y + L.PIECES[p.t].h - b.y) * .3; if (d < bd && (p.o === this.pid || this.net.role !== 'client')) { bd = d; best = p; } }
    if (!best) { this.ui.toast('Kein eigenes Bauteil in der Nähe.', 'bad'); return; } this.emit({ k: 'unbuild', id: best.id }); if (best.o === this.pid || !this.net.on) this.me.money += L.PIECES[best.t].cost; sfx.build(); this.ui.toast('Entfernt, Geld zurück');
  }

  // --- Bildschleife ---
  step(dt, inp) {
    this.time += dt; const { pl, world, me } = this, c = this.car; let mode = 'idle';
    if (c) {
      const impact = c.drive(world.col, inp.y, inp.x, dt, inp.jump - inp.down); if (impact > 7 && !c.crash) { c.crash = .5; this.damage(impact); }
      pl.x = c.x; pl.y = c.y; pl.z = c.z; pl.sy = c.y; this.inside = null; if (this.idle > .9 && Math.abs(c.v) > 1.5) this.yaw += wrapAngle(c.h - this.yaw) * Math.min(1, 3 * dt);
    } else {
      const mv = Math.min(1, Math.hypot(inp.x, inp.y)), run = inp.run && !this.building; let sp = (run ? 8.2 : 5) * mv * (me.items.shoes ? 1.25 : 1);
      if (mv) { const a = Math.atan2(Math.sin(this.yaw) * inp.y - Math.cos(this.yaw) * inp.x, Math.cos(this.yaw) * inp.y + Math.sin(this.yaw) * inp.x); pl.h += wrapAngle(a - pl.h) * Math.min(1, 14 * dt); pl.x += Math.sin(a) * sp * dt; pl.z += Math.cos(a) * sp * dt; pl.ph += sp * dt * 2.4; mode = 'walk'; }
      world.col.push(pl, .45, pl.y + .56, pl.y + 1.9);
      for (const v of this.actors.cars) { if (Math.abs(v.y - pl.y) > 1.6) continue; for (const e of [-1, 0, 1]) { const x = v.x + Math.sin(v.h) * v.spec.len * e, z = v.z + Math.cos(v.h) * v.spec.len * e, d = dist(pl.x, pl.z, x, z), R = v.spec.r + .35; if (d < R && d > .001) { pl.x = x + (pl.x - x) / d * R; pl.z = z + (pl.z - z) / d * R; } } } world.col.push(pl, .45, pl.y + .56, pl.y + 1.9);
      pl.x = clamp(pl.x, -L.LIMIT_X, L.LIMIT_X); pl.z = clamp(pl.z, -L.LIMIT_Z, L.LIMIT_Z);
      if (inp.jump && pl.ground) { pl.vy = me.items.jump ? 13.5 : 9.2; pl.ground = false; sfx.jump(); }
      const g = world.col.ground(pl.x, pl.z, .3, pl.y + .56); pl.vy -= 25 * dt; let y = pl.y + pl.vy * dt; if (pl.vy > 0) { const ceil = world.col.ceiling(pl.x, pl.z, .3, pl.y + 1.8); if (y + 2 > ceil) { y = Math.max(g, ceil - 2); pl.vy = 0; } }
      if (y <= g) { y = g; pl.vy = 0; pl.ground = true; } else if (pl.ground && pl.vy <= 0 && pl.y - g < .56) { y = g; pl.vy = 0; } else pl.ground = false;
      pl.y = y; pl.sy = pl.ground ? pl.sy + (y - pl.sy) * Math.min(1, 16 * dt) : y; if (!pl.ground) mode = 'air'; else if (mode === 'walk') mode = run ? 'run' : 'walk';
    }
    const sit = c?.type === 'bike'; this.fig.visible = !c || sit; this.fig.position.set(pl.x, pl.sy + (sit ? .38 : .05), pl.z); this.fig.rotation.y = c ? c.h : pl.h;
    const u = this.fig.userData; if (sit) u.sit(); else if (mode === 'air') u.air(); else u.pose(pl.ph, mode === 'idle' ? 0 : mode === 'run' ? 1 : .65);
    this.inside = world.update(pl.x, pl.y, pl.z, this.time); if (c) this.inside = null; this.actors.update(dt, this.time); if (this.car !== c) return this.camera_(dt, inp);
    if (this.task) { const t = this.task; t.t += dt; if (dist(t.x, t.z, pl.x, pl.z) > 1.6) { this.task = null; this.ui.toast('Abgebrochen'); } else if (t.t >= t.dur) { this.task = null; t.done(); } } this.ui.bar(this.task ? this.task.t / this.task.dur : null, this.task?.text);
    for (const q of this.cellList) { if (q.t > 0) { q.t -= dt; q.m.visible = q.t <= 0; continue; } q.m.rotation.y = this.time * 2; if (dist(q.x, q.z, pl.x, pl.z) < (c ? 2.6 : 1.4) && pl.y < 3) { q.t = 70; q.m.visible = false; me.money += 20; sfx.cash(); this.ui.toast('Energiezelle +20 $', 'good'); } }
    this.jobs(dt); this.ghost(); this.remotes(dt); this.camera_(dt, inp);
    if ((this.rentT -= dt) < 0) { this.rentT = 60; const r = this.rent(); if (r) this.earn(r); } if ((this.saveT -= dt) < 0) { this.saveT = 5; this.save(); }
    if ((this.tick -= dt) < 0) { this.tick = .1; this.offer = this.building || this.task ? null : this.scan(); this.ui.prompt('p-use', 'E', this.offer?.text); const v = c || this.building ? null : this.nearCar(); this.ui.prompt('p-car', 'F', c ? 'Aussteigen' : v ? `${v.spec.name} ${v.own || v.free ? 'fahren' : 'klauen'}` : ''); if (this.playing) this.ui.hud(); }
    if (this.actors.bust > .2 && !this.task) this.ui.bar(this.actors.bust / (c ? 3 : 1.3), 'Festnahme! Lauf weg!');
    hum(c && this.playing ? c.v : null, this.actors.stars && this.actors.units.length ? 1 : 0, this.time);
  }
  camera_(dt, inp) {
    this.yaw -= inp.lx * .0026; this.pitch = clamp(this.pitch + inp.ly * .0024, -.25, 1.35); this.idle = inp.lx || inp.ly ? 0 : this.idle + dt; const { pl, car, world } = this, room = !!this.inside;
    const pitch = room ? Math.max(this.pitch, .85) : this.pitch, want = car ? 9.5 + Math.abs(car.v) * .09 : room ? 9 : this.building ? 9 : 6.8; this.cp = this.cp === undefined ? pitch : this.cp + (pitch - this.cp) * Math.min(1, 12 * dt);
    const hy = pl.sy + (car ? 1.9 : 1.8), k = Math.cos(this.cp), X = pl.x - Math.sin(this.yaw) * k * want, Y = Math.max(.4, hy + Math.sin(this.cp) * want), Z = pl.z - Math.cos(this.yaw) * k * want, f = room ? 1 : Math.max(.12, world.col.ray(pl.x, hy, pl.z, X, Y, Z) * .94);
    this.cf = this.cf === undefined || f < this.cf ? f : this.cf + (f - this.cf) * Math.min(1, 6 * dt); const q = this.cf; this.camera.position.set(pl.x + (X - pl.x) * q, hy + (Y - hy) * q, pl.z + (Z - pl.z) * q); this.camera.lookAt(pl.x, hy + .3, pl.z);
    const sx = Math.round(pl.x / 4) * 4, sz = Math.round(pl.z / 4) * 4; this.sun.target.position.set(sx, 0, sz); this.sun.position.set(sx + 45, 85, sz + 40);
  }
  frame(dt) {
    const inp = this.input.read(); if (!this.input.enabled) Object.assign(inp, { x: 0, y: 0, jump: false, down: false, run: false, lx: 0, ly: 0 });
    if (!this.playing) { this.yaw += dt * .08; this.pitch = .5; } else if (!this.begun) { this.begun = true; this.yaw = this.pl.h = Math.PI; this.pitch = .3; }
    // Allein pausiert das Spiel bei offenem Menü, im Mehrspieler läuft es weiter.
    if (this.playing && this.ui.open && !this.net.on) this.ui.hud(); else this.step(dt, inp); this.renderer.render(this.scene, this.camera); this.quality(dt);
  }
  quality(dt) { // Auflösung und Schatten bei schwachen Geräten senken
    if (!this.playing || !document.hasFocus()) return; this.qt = (this.qt || 0) + dt; this.qn = (this.qn || 0) + 1; if (this.qt < 4) return; const fps = this.qn / this.qt; this.fps = fps; this.qt = this.qn = 0; if (fps > 32 || this.low >= 3) return; this.low = (this.low || 0) + 1;
    if (this.low === 2) { this.sun.castShadow = false; } else { this.ratio = Math.max(.75, this.ratio * .75); this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(innerWidth, innerHeight, false); }
  }
}
