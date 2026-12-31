import { tr } from './i18n.js';
import * as THREE from 'three';
import * as L from './logic.js';
import { World, canBuildAt } from './world.js';
import { Actors, Vehicle } from './actors.js';
import * as D from './data.js';
import { Atmos } from './atmos.js';
import { Combat } from './combat.js';
import { Quests } from './quests.js';
import { animateCoast } from './coast.js';
import { animateRegions } from './regions.js';
import { setStation, STATIONS } from './music.js';
import { Dress } from './dress.js';
import { START_LOOK } from './looks.js';
import { Wheels, dress, pose, seat, zones, packZones, openZones, level, fine } from './cars.js';
import { Under, GATE } from './under.js';
import { Seek } from './seek.js';
import { Geo, makePlayer, makeVehicle, makePiece, dispose, makeGun, SEAT } from './models.js';
import { Quality } from './quality.js';
import { Input } from './input.js';
import { Trade } from './trade.js';
import { Net, cleanCode } from './net.js';
import { Party, nearFree } from './party.js';
import { FLAG } from './wire.js';
import { Wreck } from './wreck.js';
import { Show } from './show.js';
import { Stores } from './stores.js';
import { loadSurfaces } from './surface.js';
import { UI, PAINT, usd } from './ui.js';
import { ac, sfx, unlock, hum } from './audio.js';

const { clamp, dist, wrapAngle } = L, $ = id => document.getElementById(id), pick = a => a[Math.floor(Math.random() * a.length)];
const SAVE = 'neon-city-save-v1', TOUCH = matchMedia('(pointer:coarse)').matches, SMALL = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
const LINE = new THREE.CylinderGeometry(.35, .35, 160, 6, 1, true).translate(0, 82, 0);
const FOE = new THREE.SpriteMaterial({ color: 0xff2050, depthTest: false });
const TALK = {
  poor: [tr('Danke! Damit kaufe ich neue Energiezellen.'), tr('Du hast ein gutes Herz!'), tr('Das vergisst dir das Viertel nie.')],
  mid: [tr('Der Skyglider im Autohaus ist der Wahnsinn!'), tr('In der Job-Zentrale zahlen sie heute gut.'), tr('Früher hatten Autos Räder. Verrückt, oder?'), tr('Schickes Oberteil!')],
  rich: [tr('Meine Villa hat drei Pools. Ja, drei.'), tr('Haben Sie einen Termin?'), tr('Mein Holo-Gemälde kostet mehr als Ihr Auto.'), tr('Ich hoffe, die Alarmanlage ist an.')],
};

export class Game {
  constructor(room = null) {
    let raw = null; try { raw = JSON.parse(localStorage.getItem(SAVE)); } catch { /* neuer Spielstand */ }
    this.me = L.cleanPlayer(raw?.me); this.home0 = L.cleanWorld(raw?.world); this.pid = this.me.pid;
    this.time = 0; this.playing = false; this.job = null; this.way = null; this.car = null; this.task = null; this.building = null; this.yaw = 0; this.pitch = .32; this.idle = 9; this.tick = 0; this.rentT = 60; this.saveT = 5; this.pedT = 0;
    this.last = raw?.t || 0; this.nitro = 1; this.breath = 1; this.swim = null; this.pings = []; this.call = null; this.buff = { nitro: 0, power: 0, xp: 0 }; this.lock = false; this.ride = null; this.combo = { drift: 0, idle: 0 }; this.hurtT = 0; this.level = D.levelOf(this.me.xp); this.hp = this.maxHp();
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: !SMALL, powerPreference: 'high-performance' }); { const t = performance.now(); loadSurfaces(SMALL, r.capabilities.getMaxAnisotropy()); this.texMs = performance.now() - t; }
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    const s = this.scene = new THREE.Scene(); 
    this.camera = new THREE.PerspectiveCamera(62, 1, .3, 1500);
    const sun = this.sun = new THREE.DirectionalLight(0xfff3dc, 1.8); sun.castShadow = true; sun.shadow.mapSize.setScalar(SMALL ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 190 }); sun.shadow.normalBias = .06; sun.shadow.bias = -.0006; s.add(sun, sun.target); this.fx = new Atmos(this, SMALL);
    Geo.lod = SMALL ? .65 : 1; this.world = new World(s); this.world.apply(this.home0); this.gq = new Quality(this, SMALL);
    this.pl = { x: this.me.x, y: 0, z: this.me.z, vy: 0, h: 0, ph: 0, ground: true, sy: 0 }; this.world.col.push(this.pl, .45, .5, 1.9); if (L.onRoad(this.pl.x, this.pl.z)) Object.assign(this.pl, L.START);
    this.fight = new Combat(this); this.wreck = new Wreck(this, SMALL);
    this.wheels = new Wheels(s); fine.n = SMALL ? .7 : .44; this.actors = new Actors(this, SMALL); this.q = new Quests(this); this.setFigure(); this.setPet(); this.cells();
    this.stores = new Stores(this); this.deep = 0; this.under = new Under(this); this.seek = new Seek(this);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 60, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xff2f8f, transparent: true, opacity: .32, side: THREE.DoubleSide, depthWrite: false })); this.beam.visible = false; s.add(this.beam);
    this.ui = new UI(this); this.input = new Input($('view'), a => this.act(a)); this.show = new Show(this); this.party = new Party(this); this.net = new Net(this); this.trade = new Trade(this); this.pass = null; this.emote = null;
    this.input.size(this.me.btn);
    const fit = () => { r.setSize(innerWidth, innerHeight, false); this.camera.aspect = innerWidth / innerHeight; this.camera.fov = innerWidth < innerHeight ? 74 : 62; this.camera.updateProjectionMatrix(); this.fx.resize(); }; addEventListener('resize', fit); fit(); this.gq.apply(); this.gq.warm();
    addEventListener('pagehide', () => { this.save(); if (this.net.on) { this.gone = true; this.net.quit(); } }); addEventListener('pageshow', e => { if (e.persisted && this.gone) location.reload(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.save(); this.hid = Date.now(); } else this.net.wake(Date.now() - (this.hid || Date.now())); });
    $('name').value = L.NONAME.includes(this.me.name) ? '' : this.me.name; this.dress = new Dress(this); $('looks').onclick = () => { this.me.name = L.cleanName($('name').value); this.dress.open('edit', () => {}); }; const first = f => () => (this.me.look ? f() : this.dress.open('first', f)); $('play').onclick = first(() => this.start());
    const go = async (f, b) => { const all = [$('play'), $('hostbtn'), $('joinbtn')]; this.me.name = L.cleanName($('name').value); all.forEach(x => { x.disabled = true; }); $('msg').textContent = tr('Verbinde …'); try { await f(); $('msg').textContent = ''; if (!this.playing) { this.start(); if (!b) this.ui.phone('mp'); } if (b) this.ui.toast(b, 'good'); } catch (e) { $('msg').textContent = e.message || tr('Verbindung fehlgeschlagen.'); } all.forEach(x => { x.disabled = false; }); };
    const inv = cleanCode(new URLSearchParams(location.search).get('raum')); const say = m => { $('msg').textContent = m; if (!this.playing) $('play').disabled = false; }; if (room && this.me.look) { $('code').value = inv; for (const k of ['pointerdown', 'keydown']) addEventListener(k, unlock, { once: true }); go(() => this.net.resume(room, say), tr('Dein Raum läuft in diesem Tab weiter')); } else if (inv.length === 5) { $('code').value = inv; $('msg').textContent = tr`Einladung in Raum ${inv}. Gib deinen Namen ein und tippe auf Beitreten.`; $('joinbtn').classList.add('hot'); }
    $('hereagain').onclick = () => location.reload(); $('hostbtn').onclick = first(() => go(() => this.net.host())); $('joinbtn').onclick = () => { const c = $('code').value.trim().toUpperCase(); if (c) first(() => go(() => (c === inv ? this.net.visit(c, say) : this.net.join(c))))(); else $('msg').textContent = tr('Bitte zuerst den Code eingeben.'); };
  }
  start() {
    unlock(); this.me.name = L.cleanName($('name').value); this.playing = true; $('start').hidden = true; $('hud').hidden = false; this.input.setEnabled(true); this.save();
    setStation(this.me.station); this.ui.banner('NEON CITY', tr('Ocean Drive, Jahr 4000')); this.ui.toast(tr('Mach, was du willst. Alles ist freiwillig.'), 'good');
    const away = clamp((Date.now() - this.last) / 60000, 0, 180), inc = Math.round(this.income() * away * .3); if (this.last && inc > 20) { this.earn(inc, true); this.ui.toast(tr`Während du weg warst, haben deine Firmen ${usd(inc)} verdient`, 'good'); }
    if (this.last && away > 0) this.stores.away(away);
    const day = new Date().toISOString().slice(0, 10); if (this.me.daily !== day) { if (this.me.daily) { const n = 200 + this.level.l * 80; this.earn(n, true); this.ui.toast(tr`Tagesbonus: ${usd(n)}`, 'good'); } this.me.daily = day; }
  }
  save(last) {
    if (this.wiped || (!last && this.net?.on && !this.net.mine())) return; this.me.x = this.deep ? GATE.x + 7 : this.pl.x; this.me.z = this.deep ? GATE.z : this.pl.z; if (!this.net?.guest) this.home0 = this.world.state();
    try { localStorage.setItem(SAVE, JSON.stringify({ me: this.me, world: this.home0, t: Date.now() })); } catch { /* Speicher gesperrt oder voll */ }
  }
  reset() { this.wiped = true; localStorage.removeItem(SAVE); location.reload(); }

  // --- Geld, Ruf, Besitz ---
  pay(n) { if (this.me.money < n) { this.ui.toast(tr`Dir fehlen ${usd(n - this.me.money)}`, 'bad'); return false; } this.me.money -= n; return true; }
  earn(n, quiet) { this.me.money += n; if (n > 0) this.stat('earned', n); if (quiet) return; sfx.cash(); this.ui.toast(`+${usd(n)}`, 'good'); }
  // --- Stufe, Leben, Statistik ---
  maxHp() { return 98 + this.level.l * 2 + (this.me.skills.hp || 0) * 20; }
  heal(n) { this.hp = Math.min(this.maxHp(), this.hp + n); }
  addXp(n, quiet) {
    n = Math.round(n * (this.buff.xp > 0 ? 1.5 : 1)); const old = this.level.l; this.me.xp += n; this.level = D.levelOf(this.me.xp); if (!quiet) this.ui.xp(n); if (this.level.l <= old) return;
    const l = this.level.l; this.hp = this.maxHp(); this.me.money += 100 * l; const news = [...Object.values(L.VEHICLES).filter(v => v.lvl > old && v.lvl <= l), ...Object.values(D.WEAPONS).filter(v => v.lvl > old && v.lvl <= l), ...Object.values(D.JOBS).filter(v => v.lvl > old && v.lvl <= l), ...Object.values(D.RACES).filter(v => v.lvl > old && v.lvl <= l), ...Object.values(D.CONTACTS).filter(v => v.lvl > old && v.lvl <= l)].map(v => v.name);
    this.show.moment({ kind: 'level', from: old, icon: l, title: tr('STUFE HOCH!'), sub: tr`Du bist jetzt Stufe ${l}`, lines: [['Bonus', 100 * l], [tr('Skillpunkte frei'), String(this.points())], [tr('Leben'), String(this.maxHp())], ...news.slice(0, 4).map(n => [tr('Neu freigeschaltet'), n, 'new'])] });
  }
  points() { return this.level.l - 1 - Object.values(this.me.skills).reduce((a, b) => a + b, 0); }
  stat(k, n) { const s = this.me.stats, a = D.ACH[k]; s[k] = (s[k] || 0) + n; if (!a) return; const t = this.me.ach[k] || 0; if (t < 3 && s[k] >= a[2][t]) { this.me.ach[k] = t + 1; const [m, x] = D.ACH_REWARD[t]; this.me.money += m; this.addXp(x, true); this.show.moment({ kind: 'gold', icon: a[1], title: a[0], sub: tr`Erfolg in ${['Bronze', tr('Silber'), 'Gold'][t]}`, lines: [[tr('Belohnung'), m], [tr('Erfahrung'), x, 'xp']], dur: 2.4 }); } }
  hurt(n) { if (this.hp <= 0 || !this.playing || this.lock) return; this.hp -= n; this.hurtT = 5; this.fx.shake = Math.min(.5, this.fx.shake + n * .012); sfx.hurt(); this.ui.flash(); if (this.hp <= 0) this.ko(); }
  ko() {
    if (this.party.ko()) return; if (this.actors.stars) { this.hp = 1; this.busted(); return; } this.show.fall('ko', () => this.koDone());
  }
  koDone() {
    const f = Math.min(5000, Math.round(this.me.money * .06)), job = this.q.a?.title; this.me.money -= f; this.q.onKO(); this.fight.clear(); this.fight.shots = []; const d = this.world.shops.clinic.door; Object.assign(this.pl, { x: d.x, y: 0, z: d.z + 1.5, vy: 0, sy: 0 }); this.yaw = 0; this.hp = this.maxHp(); this.save(); return { kind: 'ko', icon: '🏥', title: tr('KLINIK'), sub: tr('Die Ärzte haben dich zusammengeflickt'), lines: [[tr('Behandlung'), f, 'minus'], job && [tr('Auftrag verloren'), job, 'minus'], [tr('Leben'), `${this.maxHp()}/${this.maxHp()}`], [tr('Kontostand'), usd(this.me.money), 'sum']].filter(Boolean) };
  }
  nearMiss() { this.stat('near', 1); this.me.money += 5; this.addXp(3, true); this.nitro = Math.min(1, this.nitro + .08); this.ui.combo(tr('HAARSCHARF! +5 $')); }
  income() { let n = this.rent(); for (const [k, l] of Object.entries(this.me.biz)) if (!(this.wreck.biz[k]?.lost > .4)) n += D.bizIncome(k, l); for (const k of Object.keys(this.me.turfs)) n += this.q.turfPay(k); return Math.round(n * (1 + (this.me.skills.biz || 0) * .1)); }
  finale() { for (let i = 0; i < 14; i++) setTimeout(() => this.fx.firework(this.pl.x + (Math.random() - .5) * 50, this.pl.z + (Math.random() - .5) * 50, 24), i * 420); this.ui.banner(tr('NEON CITY IST FREI'), tr('Danke fürs Spielen. Die Stadt gehört dir!'), 'good'); }
  rep(n) { this.me.rep += n; }
  myHouses() { return this.world.buildings.filter(b => this.world.owners[b.id]?.pid === this.pid); }
  houseRent(b) { return L.houseRent(b) * (1 + (this.world.levels[b.block] || 0)); }
  rent() { return this.myHouses().filter(b => !this.wreck.broken(b)).reduce((s, b) => s + this.houseRent(b), 0); }
  home() { const b = this.inside; return !!b && this.world.owners[b.id]?.pid === this.pid; }
  buyHouse(b) { if (this.world.owners[b.id] || !this.pay(b.price)) return; this.emit({ k: 'own', h: b.id, pid: this.pid, name: this.me.name }); this.ui.close(); this.show.moment({ kind: 'win', icon: '🔑', title: b.kind === 'villa' ? tr('DEINE VILLA!') : tr('DEIN HAUS!'), sub: L.districtName(b.x, b.z), lines: [[tr('Miete pro Minute'), this.houseRent(b)], [tr('Häuser im Besitz'), String(this.myHouses().length)]] }); this.save(); }
  sellHouse(b) { if (this.world.owners[b.id]?.pid !== this.pid) return; this.emit({ k: 'own', h: b.id, pid: null, name: '' }); this.earn(L.sellPrice(b.price)); this.save(); }
  giveHouse(b, pid) { if (this.world.owners[b.id]?.pid !== this.pid || !this.net.players.has(pid)) return; this.emit({ k: 'own', h: b.id, pid, name: this.net.nameOf(pid) }); sfx.cash(); this.ui.toast(tr`Das Haus gehört jetzt ${this.net.nameOf(pid)}`, 'good'); this.save(); }
  improve(key, i) { if ((this.world.levels[key] || 0) !== i || !this.pay(L.PROJECT[i].cost)) return; this.emit({ k: 'level', b: key, l: i + 1 }); this.rep(L.PROJECT[i].rep); this.stat('give', L.PROJECT[i].cost); this.addXp(120 * (i + 1)); sfx.cash(); this.ui.toast(tr`${L.PROJECT[i].name}: Der Block sieht gleich besser aus!`, 'good'); this.save(); }

  // --- gemeinsame Weltereignisse ---
  emit(e) { this.applyEvent(e, this.pid); this.net.event(e); }
  // Gastgeber entscheidet bei Konflikten: true = verwerfen, Ereignis = Korrektur zurücksenden.
  reject(e, pid) {
    const o = this.world.owners[e.h], b = this.world.builds.get(e.id);
    if (e.k === 'own') { if (o && o.pid !== pid) return { k: 'own', h: e.h, pid: o.pid, name: o.name }; if (e.pid && e.pid !== pid && !(o && (e.pid === this.pid || this.net.players.has(e.pid)))) return o ? { k: 'own', h: e.h, pid: o.pid, name: o.name } : true; }
    if (e.k === 'unbuild' && b && b.p.o !== pid) return { k: 'build', p: b.p };
    if (e.k === 'build' && this.world.builds.size >= L.MAX_BUILDS) return { k: 'unbuild', id: e.p.id };
    if (e.k === 'level' && e.l <= (this.world.levels[e.b] || 0)) return true;
    return false;
  }
  applyEvent(e, from) {
    const w = this.world;
    if (e.k === 'build' && w.builds.size < L.MAX_BUILDS) w.addPiece(e.p);
    if (e.k === 'unbuild') w.removePiece(e.id);
    if (e.k === 'own') { const b = w.byId[e.h]; if (!b || b.kind === 'shop') return; if (w.owners[e.h]?.pid === this.pid && e.pid && e.pid !== this.pid && from !== this.pid) { this.me.money += b.price; this.ui.toast(tr`${e.name} war schneller. Geld zurück.`, 'bad'); } if (e.pid === this.pid && from && from !== this.pid && w.owners[e.h]?.pid === from) { sfx.cash(); this.show.moment({ kind: 'win', icon: '🎁', title: b.kind === 'villa' ? tr('DEINE VILLA!') : tr('DEIN HAUS!'), sub: tr`Von ${this.net.nameOf(from)}`, lines: [[tr('Miete pro Minute'), this.houseRent(b)], [L.districtName(b.x, b.z), tr('Geschenk')]] }); } w.setOwner(e.h, e.pid ? { pid: e.pid, name: e.name } : null); }
    if (e.k === 'level') w.setLevel(e.b, e.l); if (e.k === 'lots' && from) this.stores.view(from, e.l);
    if (e.k === 'loot') w.takeLoot(e.h, e.i, this.time);
    if (e.k === 'smash') { const S = this.wreck.thing(e.s); if (S) this.wreck.smash(S, L.cleanCells(e.c), { remote: true, from, fire: e.f === 1 }); }
    if (e.k === 'sos') this.party.sos(e, from); if (e.k === 'free' && e.to === this.pid && from !== this.pid) this.show.free(e.name);
    if (e.k === 'mend') { const S = this.wreck.thing(e.s); if (S) this.wreck.mend(S); }
    if (e.k === 'look') { const p = this.net.players.get(from); if (p) p.look = e.l; }
    if (e.k === 'ping') this.pinged(e, from); if (e.k === 'chat') this.ui.chat(e.name, e.text); if (e.k === 'hit' && from !== this.pid) this.party.hurt(e.dmg, from); if (e.k === 'ko') this.party.showKo(e, from); if (e.k === 'team' && from !== this.pid) this.party.shared(e, from);
    if (e.k === 'deal' && e.to === this.pid && from !== this.pid) this.trade.on(e, from);
  }
  enterWorld(pid, world, taken, broken = {}) { this.save(); if (this.building) this.toggleBuild(); this.pid = pid; this.wreck.reset(); this.world.apply(world); this.wreck.load(broken); for (const k of taken) { const [h, i] = String(k).split(':'); this.world.takeLoot(h, +i, this.time); } }
  exitWorld() { this.pid = this.me.pid; if (this.building) this.toggleBuild(); this.wreck.reset(); this.world.apply(this.home0); }
  say(text) { text = String(text).trim().slice(0, 120); if (text && this.net.on) this.emit({ k: 'chat', name: this.me.name, text }); }
  netState() {
    const c = this.car, p = this.pl, f = (this.firing && this.hp > 0 ? FLAG.fire : 0) | (!p.ground && !c && !this.pass ? FLAG.air : 0) | (this.party.pvp ? FLAG.pvp : 0) | (this.swim ? FLAG.water : 0), d = this.pass && this.net.players.get(this.pass);
    return { x: c ? c.x : p.x, y: c ? c.y : p.y, z: c ? c.z : p.z, h: c ? c.h : p.h, w: this.actors.stars, c: this.me.shirt, k: this.me.hat, g: this.me.weapon, v: c?.type || null, vc: c?.color || 0, e: this.show.down ? (this.show.down.k === 'bust' ? 5 : 6) : this.emote?.k || 0, f, hp: Math.max(0, this.hp / this.maxHp() * 100), r: d ? d.slot + 1 : 0, d: c ? level(c.hp) : 0, q: c ? packZones(zones(c.dents, c.hp)) : 0 };
  }
  removeRemote(p) { this.stores.gone(p.pid); p.fig?.removeFromParent(); p.veh?.removeFromParent(); p.bar?.removeFromParent(); if (p.tag) { p.tag.removeFromParent(); p.tag.material.map?.dispose(); p.tag.material.dispose(); } p.fig = p.veh = p.tag = p.bar = null; if (this.pass === p.pid) this.hopOff(); }
  // Lage zum Zeitpunkt „jetzt minus Puffer“: gleitet zwischen den letzten Netzpunkten, kurze Lücken werden weitergerechnet.
  sample(p, dt) {
    const b = p.buf, want = clamp((p.gap || 80) * 1.7 + 30, 90, 460); p.lag = p.lag ? p.lag + (want - p.lag) * Math.min(1, dt * 2) : want; const t = performance.now() - p.lag; let i = b.length - 1; while (i > 0 && b[i].t > t) i--; const A = b[i], B = b[i + 1], a = A.s;
    const mix = (q, w, k) => ({ x: q.x + (w.x - q.x) * k, y: q.y + (w.y - q.y) * k, z: q.z + (w.z - q.z) * k, h: q.h + wrapAngle(w.h - q.h) * k });
    if (B && t >= A.t) return dist(a.x, a.z, B.s.x, B.s.z) > 25 ? a : mix(a, B.s, (t - A.t) / (B.t - A.t || 1));
    const P = b[i - 1]; if (!B && P && dist(P.s.x, P.s.z, a.x, a.z) < 12) return mix(P.s, a, 1 + Math.min(180, t - A.t) / Math.max(40, A.t - P.t)); return a;
  }
  remotes(dt) {
    for (const p of this.net.players.values()) {
      const s = p.next; if (!s || !p.buf.length) continue; const key = `${s.c}|${s.k}|${s.g}|${p.look}`, fresh = !p.tag;
      if (!p.fig || p.key !== key) { p.fig?.removeFromParent(); p.fig = makePlayer(s.c, p.look, s.k); p.gun = makeGun(s.g); p.fig.userData.arm.add(p.gun); p.gun.rotation.x = Math.PI / 2; p.gun.position.set(0, -.62, .72); p.key = key; this.scene.add(p.fig); }
      if (fresh) { p.tag = new THREE.Mesh(LINE, new THREE.MeshBasicMaterial({ color: new THREE.Color(this.ui.mate(p.slot)), transparent: true, opacity: .34, depthTest: false, depthWrite: false, fog: false })); p.tag.renderOrder = 4; this.scene.add(p.tag); p.ph = 0; p.et = 0; p.ft = 0; }
      const vk = s.v && s.v + s.vc; if (p.vk !== vk || (vk && !p.veh)) { p.veh?.removeFromParent(); p.veh = s.v ? makeVehicle(s.v, s.vc) : null; if (p.veh) this.scene.add(p.veh); p.vk = vk; }
      const drv = s.r && [...this.net.players.values()].find(q => q.slot === s.r - 1), q = drv?.x !== undefined ? drv : s.r && this.net.slot === s.r - 1 ? this.pl : this.sample(p, dt), ox = fresh ? q.x : p.x, oz = fresh ? q.z : p.z; p.x = q.x; p.y = q.y; p.z = q.z; p.h = q.h;
      const k = 1 / (dt || 1), sp = Math.min(60, dist(ox, oz, p.x, p.z) * k); p.vx = sp < 60 ? (p.x - ox) * k : 0; p.vz = sp < 60 ? (p.z - oz) * k : 0; const near = dist(p.x, p.z, this.pl.x, this.pl.z) < 230; p.ph += sp * dt * 2.4; const seat_ = SEAT[s.v], u = p.fig.userData, S = Math.sin(p.h), C = Math.cos(p.h);
      p.fig.visible = near && !s.r && (!s.v || !!seat_); p.fig.position.set(p.x, p.y + .05, p.z); p.fig.rotation.set(0, p.h, 0); p.gun.visible = !s.v && !s.e && !(s.f & FLAG.water);
      if (s.v) u.sit(); else if (s.f & FLAG.water) { p.fig.position.y -= .05; this.swimPose(p.fig, p, sp, dt); } else if (s.e) p.fig.position.y += u.emote(s.e, p.et += dt); else if (s.f & FLAG.air) u.air(); else u.pose(p.ph, sp < .4 ? 0 : clamp(sp / 8, .4, 1));
      if (s.f & FLAG.fire && near) { const W = D.WEAPONS[s.g]; if (s.g === 'bat') u.arm.rotation.x = -1.4 + Math.sin(this.time * 16) * 1.2; else { if (!s.v) u.aim(); if ((p.ft -= dt) <= 0) { p.ft = 1 / W.rate; const x = p.x + S * (s.v ? 2.2 : .8) - C * .4, y = p.y + 1.35, z = p.z + C * (s.v ? 2.2 : .8) + S * .4; for (let i = 0; i < Math.min(4, W.n || 1); i++) this.fight.shoot(x, y, z, x + S * 20 + (W.n ? (Math.random() - .5) * 6 : 0), y, z + C * 20 + (W.n ? (Math.random() - .5) * 6 : 0), W.speed, 0, W.color, { show: true, range: Math.min(W.range, 40) }); } } }
      if (p.veh) { p.veh.visible = near; if (near) { dress(p.veh, s.d || 0, openZones(s.q || 0)); pose(p.veh, s.v, p.x, p.y, p.z, p.h, this.time, { dt }); if (seat_) seat(p.fig, p.veh, seat_); if (s.d > 1) this.wreck.smoke(dt, p.x, p.y, p.z, p.h, L.VEHICLES[s.v].len, [0, 0, 50, 30, 10][s.d]); } } { const d = dist(p.x, p.z, this.pl.x, this.pl.z); const f = this.seek.pid === p.pid, w = (1 + d / 160) * (f ? 2.4 : 1); p.tag.visible = d > (f ? 14 : 40) && (f || !s.r) && !this.fx.under && s.y > -20; p.tag.material.opacity = f ? .5 + Math.sin(this.time * 4) * .16 : .34; p.tag.position.set(p.x, p.y, p.z); p.tag.scale.set(w, 1, w); }
      const foe = near && this.party.foe(p); if (foe && !p.bar) { p.bar = new THREE.Sprite(FOE); p.bar.renderOrder = 5; this.scene.add(p.bar); } if (p.bar) { p.bar.visible = !!foe; p.bar.position.set(p.x, p.y + 2.5, p.z); p.bar.scale.set(1.5 * Math.max(.02, s.hp / 100), .14, 1); }
    }
  }

  // --- Figur, Tier, Energiezellen ---
  setFigure() { this.fig?.removeFromParent(); this.fig = makePlayer(this.me.shirt, this.me.look || START_LOOK, this.me.hat); this.gun = makeGun(this.me.weapon); this.fig.userData.arm.add(this.gun); this.gun.rotation.x = Math.PI / 2; this.gun.position.set(0, -.62, .72); this.scene.add(this.fig); }
  setPet() { const a = this.actors; if (this.pet) { this.pet.mesh.removeFromParent(); a.animals.splice(a.animals.indexOf(this.pet), 1); this.pet = null; } if (this.me.pet) { this.pet = a.addAnimal(this.me.pet === 'robo' ? 'robo' : this.me.pet, this.pl.x, this.pl.z, 2); this.pet.follow = true; } }
  cells() {
    const r = L.rng(77), geo = new THREE.OctahedronGeometry(.42), mat = new THREE.MeshBasicMaterial({ color: 0x12e6a0 }); this.cellList = [];
    for (let i = 0; i < 45; i++) { const c = i % 9, w = i % 5, s = r() < .5 ? -17.4 : 17.4, k = r() * 30 - 15, a = r() < .5, m = new THREE.Mesh(geo, mat), q = { x: L.blockX(c) + (a ? s : k), z: L.blockZ(w) + (a ? k : s), m, t: 0 }; m.position.set(q.x, 1, q.z); this.scene.add(m); this.cellList.push(q); }
    const R = Object.values(L.REGIONS).filter(q => q.icon !== '🎡' && q.icon !== '⚡').map(q => q.r); for (let i = 0, k = 0; i < 900 && k < 44; i++) { const [a, b, c, d] = R[k % R.length], x = a + 8 + r() * (b - a - 16), z = c + 8 + r() * (d - c - 16), y = L.terrain(x, z); if (y < 0 || !L.isLand(x, z) || L.lavaAt(x, z, y) || L.LAVA[0][0] < x && x < L.LAVA[0][1] && z > L.LAVA[0][2] && z < L.LAVA[0][3] || Math.abs(L.terrain(x + 2, z) - y) > .3 || Math.abs(L.terrain(x, z + 2) - y) > .3 || this.world.col.push({ x, z }, 1, y + .5, y + 2)) continue; const m = new THREE.Mesh(geo, mat); m.position.set(x, y + 1, z); this.scene.add(m); this.cellList.push({ x, y, z, m, t: 0 }); k++; }
  }

  // --- Fahrzeuge ---
  nearCar() { const { pl } = this; let best = null, bd = 4.2; for (const v of this.actors.cars) { if (v.fuse || v === this.q.prey) continue; const d = dist(v.x, v.z, pl.x, pl.z) - v.spec.len * .5; if (d < bd && Math.abs(v.y - pl.y) < 3) { bd = d; best = v; } } return best; }
  enter(v) {
    if (this.building) this.toggleBuild(); const a = this.actors, foreign = !v.own && !v.free, was = v.ai; this.task = null; if (a.units.includes(v)) { if (v.cop) a.removeCop(v.cop); a.units.splice(a.units.indexOf(v), 1); }
    v.rider?.removeFromParent(); v.rider = null; v.ai = null; v.v = 0; v.stun = 0; v.free = true; this.car = v; this.pass = null; this.idle = 9; sfx.click();
    if (foreign) { this.rep(-2); this.crime(v.type === 'police' ? 2 : 1, was ? tr('Auto geklaut!') : tr('Alarmanlage! Auto geklaut!')); }
  }
  leave(force) {
    const c = this.car; if (!c || (this.q.race && !force)) return; const { pl, world } = this; this.syncCar(c); let ok = false;
    if (c.spec.boat) for (const R of [3, 4.5, 6, 7.5, 9]) for (let i = 0; i < 16 && !ok; i++) { const p = { x: c.x + Math.sin(c.h + i * .393) * R, z: c.z + Math.cos(c.h + i * .393) * R }; if (L.isLand(p.x, p.z) && L.isLand(p.x + .5, p.z + .5) && L.isLand(p.x - .5, p.z - .5) && L.terrain(p.x, p.z) < .1 && !world.col.push({ ...p }, .45, .5, 1.9)) { Object.assign(pl, p, { y: 0, vy: 0, sy: 0, h: c.h }); ok = true; } }
    if (ok) { this.car = null; c.v = 0; hum(null, 0, 0); return; }
    for (const [s, f] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const R = c.spec.r + .9, K = c.spec.len + c.spec.r + .8, p = { x: c.x + Math.cos(c.h) * s * R + Math.sin(c.h) * f * K, z: c.z - Math.sin(c.h) * s * R + Math.cos(c.h) * f * K }, q = { ...p }; if (!world.col.push(q, .45, c.y + .5, c.y + 1.9)) { pl.x = p.x; pl.z = p.z; ok = true; break; } }
    if (!ok) { pl.x = c.x; pl.z = c.z; world.col.push(pl, .45, c.y + .5, c.y + 1.9); } pl.y = c.y + .1; pl.vy = 0; pl.sy = pl.y; pl.h = c.h; this.car = null; c.v *= .3; hum(null, 0, 0);
  }
  damage(hit) { if (!this.car) return; if (hit > 7) sfx.crash(); this.hurtCar(Math.max(0, hit - 6) * .9); }
  // Bei 0 % brennt der Wagen und explodiert kurz danach. Im Rennen bleibt er fahrbereit.
  hurtCar(n) { const c = this.car, s = this.q.a?.s; if (!c || c.fuse) return; c.hp = Math.max(this.q.race ? 1 : 0, c.hp - n * (c.spec.tough || 1) * (s?.rush || s?.demo ? .3 : 1)); if (c.hp <= 0) this.wreck.ignite(c); this.syncCar(c); }
  syncCar(v) { if (v.own) Object.assign(v.own, { hp: v.hp, color: v.color, turbo: v.turbo, ram: v.ram || 0 }); }
  callCar(c, quiet) {
    const { pl } = this, a = this.actors; if (L.VEHICLES[c.type].boat) { const old = a.cars.find(v => v.own === c); if (old && old === this.car) return; if (old) a.drop(old); let p = null; for (let r = 4; r < 420 && !p; r += 4) for (let i = 0; i < 24 && !p; i++) { const x = pl.x + Math.cos(i / 24 * 6.283) * r, z = pl.z + Math.sin(i / 24 * 6.283) * r; if (x > L.WORLD.x0 + 8 && x < L.WORLD.x1 - 8 && z > L.WORLD.z0 + 8 && z < L.WORLD.z1 - 8 && ![[6, 0], [-6, 0], [0, 6], [0, -6], [4, 4], [-4, 4], [4, -4], [-4, -4]].some(o => L.isLand(x + o[0], z + o[1]))) p = { x, z }; } a.cars.push(new Vehicle(this, c.type, c.color, p.x, p.z, 0, { own: c, hp: c.hp, turbo: c.turbo, ram: c.ram })); if (!quiet) { this.setWay(p.x, p.z); this.ui.toast(tr`${L.VEHICLES[c.type].name} liegt am Ufer`, 'good'); } return; }
    if (this.swim && !quiet) { this.ui.toast(tr('Geh erst an Land.'), 'bad'); return; }
    if (pl.z > 141 || pl.z < -147 || Math.abs(pl.x) > 247) { const old = a.cars.find(v => v.own === c); if (old && old === this.car) return; if (old) a.drop(old); const land = (x, z) => [[2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]].every(o => L.dry(x + o[0], z + o[1]) && Math.abs(L.terrain(x + o[0], z + o[1]) - L.terrain(x, z)) < 1.4); let q = null;
      for (let r = 4; r < 80 && !q; r += 3) for (let i = 0; i < 12 && !q; i++) { const x = pl.x + Math.cos(i * .5236) * r, z = pl.z + Math.sin(i * .5236) * r, p = { x, z }; if (land(x, z) && !this.world.col.push(p, 2.2, L.terrain(x, z) + .9, L.terrain(x, z) + 2) && !a.cars.some(v => dist(v.x, v.z, x, z) < 4)) q = p; } q ??= { x: pl.x, z: pl.z }; a.cars.push(new Vehicle(this, c.type, c.color, q.x, q.z, 0, { y: Math.max(0, L.terrain(q.x, q.z)), own: c, hp: c.hp, turbo: c.turbo, ram: c.ram })); return; }
    const old = a.cars.find(v => v.own === c); if (this.car && this.car === old) return; if (old) { old.mesh.removeFromParent(); a.cars.splice(a.cars.indexOf(old), 1); }
    const n = L.nearestNode(pl.x, pl.z), X = L.roadX(n.i), Z = L.roadZ(n.j), vert = Math.abs(pl.x - X) < Math.abs(pl.z - Z); let best = null;
    for (let k = 0; k < 14; k++) { const o = (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 5, p = vert ? { x: X + (pl.x > X ? 4.6 : -4.6), z: clamp(pl.z + o, -120, 120) } : { x: clamp(pl.x + o, -220, 220), z: Z + (pl.z > Z ? 4.6 : -4.6) }; best ??= p; if (!a.cars.some(v => dist(v.x, v.z, p.x, p.z) < 5)) { best = p; break; } }
    a.cars.push(new Vehicle(this, c.type, c.color, best.x, best.z, vert ? 0 : Math.PI / 2, { own: c, hp: c.hp, turbo: c.turbo, ram: c.ram })); if (!quiet) this.ui.toast(tr`${L.VEHICLES[c.type].name} ist da`, 'good');
  }
  shopCar(b) { return this.actors.cars.filter(v => !v.ai && v.free !== undefined || v.own).filter(v => (v.own || v.free) && dist(v.x, v.z, b.x, b.z + 10) < 26).sort((p, q) => dist(p.x, p.z, this.pl.x, this.pl.z) - dist(q.x, q.z, this.pl.x, this.pl.z))[0]; }
  sellCar(v, val) { const a = this.actors, i = a.cars.indexOf(v); if (i < 0) return; a.cars.splice(i, 1); v.mesh.removeFromParent(); if (v.own) this.me.cars.splice(this.me.cars.indexOf(v.own), 1); else this.rep(-2); this.earn(val); this.save(); }

  // --- Verbrechen ---
  crime(n, text) { const was = this.actors.stars; this.crime2(n, text); const now = this.actors.stars; if (now > was) { sfx.star(now); this.ui.starUp(); if (now === 5) this.ui.banner(tr('GROSSFAHNDUNG'), tr('Die ganze Stadt sucht dich'), 'bad slam'); else if (!was) this.ui.banner(tr('GESUCHT!'), text, 'bad'); } }
  crime2(n, text) { const s = this.q?.a?.s; if (n <= 0 || s?.rush || s?.demo || this.party.live) return; this.actors.wanted(n); sfx.alarm(); this.ui.toast(text, 'bad'); }
  hitPed() { sfx.bad(); if (this.time - this.pedT > 3) { this.pedT = this.time; this.rep(-2); this.crime(1, tr('Autsch! Passant angefahren.')); } }
  busted() { this.q.fail('', true); this.show.fall('bust', () => this.bustDone()); }
  bustDone() {
    const dmg = Math.round(this.wreck.heat), loot = this.me.bag.length, scrap = this.me.scrap, n = Math.max(1, this.actors.stars), f = L.fine(n, this.me.money), m0 = this.me.money; this.me.money -= f; const bill = this.wreck.settle(); this.me.money -= bill; this.me.bag = []; this.me.scrap = 0; if (this.car) { this.car.v = 0; this.leave(); }
    this.actors.clear(); for (const c of [...this.actors.cops]) this.actors.removeCop(c); for (const u of [...this.actors.units]) this.actors.removeUnit(u); this.fight.clear(); this.fight.shots = []; this.task = null; this.stat('busted', 1); this.show.peak = 0; this.hp = this.maxHp();
    const d = this.world.shops.police.door; Object.assign(this.pl, { x: d.x, y: 0, z: d.z + 1.5, vy: 0, sy: 0 }); this.yaw = 0; this.save();
    return { kind: 'bust', icon: '🚔', title: tr('POLIZEIPROTOKOLL'), sub: tr('Nach ein paar Stunden Zelle bist du wieder draußen'), lines: [[tr('Fahndung'), '★'.repeat(n)], dmg > 50 && [tr('Angerichteter Schaden'), usd(dmg)], [tr('Strafe'), f, 'minus'], bill && [tr('Schadenersatz'), bill, 'minus'], loot && [tr('Beute beschlagnahmt'), tr`${loot} Stück`, 'minus'], scrap && [tr('Schrott beschlagnahmt'), `${scrap} kg`, 'minus'], [tr('Kontostand'), usd(m0 - f - bill), 'sum']].filter(Boolean) };
  }
  escaped() { const n = this.show.peak || 1, h = Math.round(this.wreck.heat), x = (40 + this.level.l * 4) * n; this.show.peak = 0; this.wreck.heat = 0; this.stat('escape', 1); this.addXp(x, true); this.show.moment({ kind: 'win', icon: '💨', title: tr('ENTKOMMEN!'), sub: tr('Die Polizei hat aufgegeben'), lines: [[tr('Höchste Fahndung'), '★'.repeat(n)], h > 50 && [tr('Schaden, den niemand bezahlt'), usd(h)], [tr('Erfahrung'), x, 'xp']].filter(Boolean) }); }
  steal(b, i) {
    if (this.me.bag.length >= L.bagSize(this.me)) { this.ui.toast(tr('Rucksack voll. Verkaufe die Beute im ANKAUF 💎.'), 'bad'); return; }
    const l = b.loot[i], hack = this.me.items.hacker;
    this.task = { t: 0, dur: L.LOOT[i].time * (hack ? .5 : 1) * (1 - (this.me.skills.thief || 0) * .1), x: this.pl.x, z: this.pl.z, text: `${L.LOOT[i].name} …`, done: () => { if (!l.m.visible) return; this.emit({ k: 'loot', h: b.id, i }); this.me.bag.push(i); this.rep(-3); this.stat('loot', 1); this.addXp(14 + i * 4); sfx.cash(); this.ui.toast(tr`${L.LOOT[i].name} eingesteckt (${usd(L.LOOT[i].value)})`, 'good'); if (Math.random() < (hack ? .3 : .75) - (this.me.skills.thief || 0) * .04) this.crime(1, tr('Alarm! Die Polizei kommt.')); } };
  }

  // --- Ziele und Fahrpunkte ---
  spot(min, max) { const { pl } = this, o = this.world.buildings.filter(b => { const d = dist(b.door.x, b.door.z, pl.x, pl.z); return b.kind !== 'villa' && d > min && d < max; }), b = pick(o.length ? o : this.world.buildings.filter(q => q.kind === 'shop')); return { x: b.door.x, z: b.z + b.f * 17.5 }; }
  target() { return this.party.target() || this.q.target(); }
  // Ort markieren: alle sehen die Markierung. Mit Ruf können sie direkt hinspringen.
  ping(call, at) {
    if (!this.net.on || this.pingT > this.time) return; this.pingT = this.time + 1.2; const { pl } = this; let q = at && { x: at.x, z: at.z, y: Math.max(0, L.terrain(at.x, at.z)) };
    if (call) q = { x: pl.x, y: pl.y, z: pl.z }; if (!q) { const y0 = pl.y + 1.9, dn = Math.sin(this.pitch - .24), k = Math.cos(this.pitch - .24), f = this.world.col.ray(pl.x, y0, pl.z, pl.x + Math.sin(this.yaw) * k * 140, y0 - dn * 140, pl.z + Math.cos(this.yaw) * k * 140) * 140; let d = 3; for (; d < f; d += 2) if (y0 - dn * d < Math.max(L.SEA, L.terrain(pl.x + Math.sin(this.yaw) * k * d, pl.z + Math.cos(this.yaw) * k * d))) break; d = Math.min(d, f); q = { x: pl.x + Math.sin(this.yaw) * k * d, z: pl.z + Math.cos(this.yaw) * k * d }; q.y = Math.max(L.SEA, y0 - dn * d); }
    const r = v => Math.round(v * 10) / 10; this.emit({ k: 'ping', x: r(q.x), y: r(q.y), z: r(q.z), c: !!call, name: this.me.name });
  }
  pinged(e, from) { const me = from === this.pid, p = this.net.players.get(from); this.pings = this.pings.filter(q => q.from !== from); this.pings.push({ from, x: e.x, y: e.y, z: e.z, c: e.c, name: me ? tr('Du') : e.name, slot: me ? this.net.slot : p?.slot ?? 0, t: this.time + (e.c ? 45 : 30) }); this.show.ring(e.x, e.y, e.z, 0xffd84d, 10, 1); sfx.team(); if (me) { this.ui.toast(e.c ? tr('Alle wurden zu dir gerufen') : tr('Markierung für alle gesetzt'), 'good'); return; } if (e.c) { this.call = { pid: from, t: this.time + 45 }; this.ui.banner(tr`${e.name} RUFT EUCH`, tr`Benutzen-Taste drücken und du bist bei ${e.name}`, 'good'); } else this.ui.toast(tr`${e.name} hat einen Ort markiert, ${Math.round(dist(e.x, e.z, this.pl.x, this.pl.z))} m entfernt`, 'good'); }
  offerCall() { const c = this.call, p = c && this.net.players.get(c.pid); if (!p?.next || c.t < this.time || this.actors.stars || this.q.race || dist(p.next.x, p.next.z, this.pl.x, this.pl.z) < 25) return null; return { d: 50, text: tr`Zu ${p.name} springen`, fn: () => { this.call = null; this.jumpTo(p.pid); } }; }
  setWay(x, z) { this.way = { x: clamp(x, L.WORLD.x0, L.WORLD.x1), z: clamp(z, L.WORLD.z0, L.WORLD.z1) }; this.ui.toast(tr('Route gesetzt'), 'good'); }
  marker() { if (this.way && !this.q.a && dist(this.pl.x, this.pl.z, this.way.x, this.way.z) < 7) { this.way = null; this.ui.toast(tr('Ziel erreicht'), 'good'); } const t = this.target(); this.beam.visible = !!t && !this.q.race; if (t) { this.beam.position.set(t.x, 30 + Math.max(0, L.terrain(t.x, t.z)), t.z); this.beam.material.opacity = .22 + Math.sin(this.time * 4) * .07; } }
  setWeapon(k) { this.me.weapon = k; this.setFigure(); this.ui.toast(`${D.WEAPONS[k].icon} ${D.WEAPONS[k].name}`); }
  nitroOn(c, inp, dt) { const on = !!inp.nitro && this.nitro > .02 && !this.lock && c.hp > 0; this.nitro = clamp(this.nitro + dt * (on ? -.34 / (1 + (this.me.skills.nitro || 0) * .2 + (c.ug ? c.ug[1] * .2 : 0)) / (this.buff.nitro > 0 ? 2 : 1) : .055), 0, 1); if (on) for (const s of [-.6, .6]) this.fx.spark(c.x - Math.sin(c.h) * 2.3 + Math.cos(c.h) * s, c.y + .5, c.z - Math.cos(c.h) * 2.3 - Math.sin(c.h) * s, 1, s > 0 ? 0xff3df2 : 0x19f0ff, 3, .35, 0); this.nitroing = on; return on; }
  drivePoints(c, dt) {
    const k = this.combo, v = Math.abs(c.v); this.km = (this.km || 0) + v * dt; if (this.km > 100) { this.stat('km', .1); this.km = 0; } if (!c.spec.boat && !c.spec.fly && c.slip > .22 && v > 9 && !c.air) { k.drift += c.slip * v * dt * 9; k.idle = 0; this.nitro = Math.min(1, this.nitro + dt * .1); this.ui.combo(`DRIFT ${Math.round(k.drift)}`); if (Math.random() < .5) this.fx.spark(c.x - Math.sin(c.h) * 1.6, .2, c.z - Math.cos(c.h) * 1.6, 1, 0xffc9ee, 2, .5, -1); } else if (k.drift && (k.idle += dt) > .7) { const p = Math.round(k.drift); k.drift = 0; if (p > 40) { const m = Math.round(p * .12); this.stat('drift', p); this.me.money += m; this.addXp(p * .05, true); this.ui.combo(tr`DRIFT ${p} · +${m} $`); } }
    if (c.crash > .3) k.drift = 0; if (!c.spec.boat && !c.spec.fly) { if (c.air > .35) this.airT = c.air; else if (this.airT && !c.air) { const t = this.airT; this.airT = 0; if (t > .6) { const m = Math.round(t * t * 40); this.stat('air', t); this.me.money += m; this.addXp(t * 14, true); this.nitro = Math.min(1, this.nitro + .3); this.fx.shake = .3; this.ui.combo(tr`SPRUNG ${t.toFixed(1)} s · +${m} $`); } } if (c.y < -.8 && !this.deep && !c.spec.hover) this.sink(c); if (c.spec.hover && c.y < -.4 && !this.deep && v > 3) this.fx.spark(c.x - Math.sin(c.h), -.8, c.z - Math.cos(c.h), 2, 0xbfeeff, 4, .5, 6); }
  }
  sink(c) { sfx.splash(); this.fx.spark(c.x, -.8, c.z, 80, 0x9be8ff, 10, .9); this.leave(true); if (this.q.race) this.q.fail(tr('Baden gegangen')); this.actors.drop(c); this.ui.toast(c.own ? tr('Platsch! Du kannst dein Fahrzeug am Handy neu rufen.') : tr('Platsch! Das Fahrzeug ist versunken.'), 'bad'); }
  rideStep(dt, inp) { const r = this.ride, w = this.world.wheel; r.t += dt; r.i ??= Math.round(((-Math.PI / 2 - w.a) / (Math.PI * 2) * 12 % 12 + 12)) % 12; const a = w.a + r.i / 12 * Math.PI * 2, x = 62 + Math.cos(a) * 15, y = 18.4 + Math.sin(a) * 15; Object.assign(this.pl, { x: 62, z: 262, y: 0, sy: 0, vy: 0 }); this.fig.visible = false; this.camera.position.set(x + Math.sin(this.yaw + Math.PI) * 2.6, y - .4, 262 + Math.cos(this.yaw + Math.PI) * 2.6); this.camera.lookAt(x + Math.sin(this.yaw + Math.PI) * 10, y - .4 - Math.sin(this.pitch - .24) * 10, 262 + Math.cos(this.yaw + Math.PI) * 10); if (r.t > 54) { this.act('use'); this.addXp(20); } }

  // --- Interaktion ---
  scan() {
    const { pl, world: w } = this, o = []; if (!this.playing) return null; if (this.ride || this.pass) return { text: tr('Aussteigen') }; const ask = [...this.trade.asks.keys()][0]; if (ask) return { text: tr`Handel mit ${this.trade.name(ask)} annehmen`, fn: () => this.trade.accept(ask) }; const cl = this.offerCall(); if (this.car) return this.q.a?.s?.hack ? this.q.prompt() : cl || this.under.offer() || this.stores.offer(); if (cl) o.push(cl);
    const add = (p, r, text, fn, pri = 0) => { const d = dist(p.x, p.z, pl.x, pl.z); if (d < r && Math.abs(pl.y - (p.y ?? Math.max(0, L.terrain(p.x, p.z)))) < 3.3) o.push({ d: d + pri, text, fn }); };
    for (const b of w.buildings) {
      if (Math.abs(b.x - pl.x) > 16 || Math.abs(b.z - pl.z) > 16 || b.S.razed) continue; const own = w.owners[b.id], mine = own?.pid === this.pid, isIn = this.inside === b;
      if (b.kind === 'shop') { if (isIn) add(b.desk, 3.2, tr`${b.name} öffnen`, () => this.ui.shop(b)); continue; }
      add(b.door, 2.4, mine ? tr('Dein Haus verwalten') : own ? tr`Haus von ${own.name}` : tr`${b.kind === 'villa' ? 'Villa' : tr('Haus')} kaufen · ${usd(b.price)}`, () => this.ui.house(b), .5); if (!isIn) continue;
      if (mine) add(b.bed, 2.4, tr('Ausruhen und speichern'), () => { this.save(); if (this.actors.stars) this.ui.toast(tr('So kannst du nicht schlafen. Die Polizei sucht dich!'), 'bad'); else { sfx.pet(); this.ui.toast(tr('Ausgeruht. Spielstand gesichert.'), 'good'); } });
      if (b.help && !own) add(b.help, 2.2, tr('Bewohner helfen · 50 $'), () => this.donate(50));
      if (b.loot && !mine) b.loot.forEach((l, i) => { if (l.m.visible) add(l, 2.4, tr`${L.LOOT[i].name} stehlen · ${usd(L.LOOT[i].value)}`, () => this.steal(b, i), -1); });
    }
    for (const S of this.wreck.live) if (S.grid && S.v >= 600 && S.lost > .15 && !this.q.a?.s?.demo && Math.abs(S.x - pl.x) < S.w / 2 + 4 && Math.abs(S.z - pl.z) < S.d / 2 + 4) o.push({ d: 3, text: tr`${S.k.name} wieder aufbauen · ${usd(this.wreck.cost(S))}`, fn: () => this.wreck.repair(S) });
    for (const b of w.boards) if (Math.abs(b.x - pl.x) < 5) add(b, 3.6, tr('Viertel-Projekt'), () => this.ui.board(b.key));
    for (const p of this.net.players.values()) if (p.next?.v) { if (!this.party.is('race')) add(p, 4.6, tr`Bei ${p.name} mitfahren`, () => this.rideWith(p), -1); } else if (p.next && !p.next.r && !this.party.live) add(p, 3, tr`${p.name}: handeln oder schenken`, () => this.ui.friend(p.pid));
    for (const p of this.actors.peds) if (!p.down) add(p, 2.2, p.c < 3 ? tr('Geld spenden · 50 $') : tr('Ansprechen'), () => { p.talk = 3; if (p.c < 3) this.donate(50); else { this.ui.toast(`„${pick(p.c < 6 ? TALK.mid : TALK.rich)}“`); sfx.click(); } }, .3);
    for (const a of this.actors.animals) if (a.kind !== 'bird') add(a, a.follow ? 1.3 : 1.9, tr('Streicheln'), () => { a.t = 3; a.sp = 0; sfx.pet(); if (!(a.pt > this.time)) { a.pt = this.time + 20; this.stat('pets', 1); this.addXp(4, true); } this.ui.toast({ dog: tr('Wuff! ❤️'), cat: tr('Schnurr … ❤️'), robo: tr('Biep biep! ❤️') }[a.kind]); }, a.follow ? 1.5 : .4);
    this.stores.scan(add);
    const q = this.q.prompt(); if (q) o.push({ d: 1, ...q });
    return o.sort((a, b) => a.d - b.d)[0] || null;
  }
  donate(n) { if (!this.pay(n)) return; this.rep(2); this.stat('give', n); this.addXp(10, true); sfx.cash(); this.ui.toast(tr`„${pick(TALK.poor)}“ Ruf +2`, 'good'); }
  unstuck() { if (this.actors.stars) { this.ui.toast(tr('Nicht, solange die Polizei dich sucht.'), 'bad'); return; } if (this.car) this.leave(); Object.assign(this.pl, { x: 0, y: 0, z: 14, vy: 0, sy: 0 }); }
  // --- Mitspieler ---
  rideWith(p) { let n = 0; for (const q of this.net.players.values()) if (q.next?.r === p.slot + 1) n++; if (n > 2) { this.ui.toast(tr('Hier ist kein Platz mehr frei.'), 'bad'); return; } if (this.building) this.toggleBuild(); this.pass = p.pid; this.emote = null; sfx.click(); this.ui.toast(tr`Du fährst bei ${p.name} mit. Du kannst dabei schießen.`, 'good'); }
  hopOff() { this.pass = null; const { pl } = this, q = nearFree(this, pl.x, pl.z); if (q && Math.abs(q.y - pl.y) < 6) Object.assign(pl, q); Object.assign(pl, { vy: 0, sy: pl.y }); }
  jumpTo(pid) {
    const p = this.net.players.get(pid); let s = p?.next; if (!s) return; if (s.y < -20) s = { x: GATE.x + 6, y: 0, z: GATE.z }; if (this.actors.stars) { this.ui.toast(tr('Nicht, solange die Polizei dich sucht.'), 'bad'); return; } if (this.party.live && !this.party.coop || this.q.race) { this.ui.toast(tr('Während einer Runde geht das nicht.'), 'bad'); return; }
    let seats = 0; for (const o of this.net.players.values()) if (o.next?.r === p.slot + 1) seats++; if (s.v && seats < 3) { if (this.car) this.leave(true); this.ride = this.swim = null; Object.assign(this.pl, { x: s.x, y: s.y, z: s.z, sy: s.y, vy: 0 }); this.ui.close(); this.rideWith(p); this.fx.spark(s.x, s.y + 1, s.z, 60, 0x19f0ff, 8, .8); return; }
    const q = !L.dry(s.x, s.z) && s.y < 0 ? { x: s.x + 1.6, y: -2.2, z: s.z } : nearFree(this, s.x, s.z); if (!q) { this.ui.toast(tr`${p.name} ist gerade auf dem Wasser oder in der Luft.`, 'bad'); return; } if (this.car) this.leave(true); this.pass = this.ride = null; this.swim = null; Object.assign(this.pl, { ...q, sy: q.y, vy: 0 }); this.yaw = Math.atan2(s.x - q.x, s.z - q.z); this.fx.spark(q.x, q.y + 1, q.z, 60, 0x19f0ff, 8, .8); this.ui.close(); if (this.seek.pid === pid) this.seek.set(null); this.ui.toast(p.next.y < -20 ? tr`${p.name} fährt gerade unter der Erde` : tr`Du bist jetzt bei ${p.name}`, 'good');
  }
  // Andere Fahrzeuge sind fest: Wer dagegenfährt, prallt ab. Jeder rechnet das für sich selbst.
  bumpPlayers(c) {
    const o = c || this.pl, r = c ? c.spec.r : .4; for (const p of this.net.players.values()) {
      const V = L.VEHICLES[p.next?.v]; if (!V || p.x === undefined || Math.abs(p.y - o.y) > 1.8) continue;
      for (const e of [-.7, .7]) { const x = p.x + Math.sin(p.h) * V.len * e, z = p.z + Math.cos(p.h) * V.len * e, d = dist(o.x, o.z, x, z), R = V.r + r + (c ? .35 : 0); if (d >= R || d < .001) continue; o.x += (o.x - x) / d * (R - d); o.z += (o.z - z) / d * (R - d); if (c && !(p.bumpT > this.time)) { p.bumpT = this.time + .5; const push = (p.vx || 0) * Math.sin(c.mh) + (p.vz || 0) * Math.cos(c.mh), hit = Math.abs(c.v - push); c.v += (push - c.v) * .55; if (hit > 6) { sfx.crash(); this.fx.shake = Math.max(this.fx.shake, .25); this.fx.spark((o.x + x) / 2, o.y + .9, (o.z + z) / 2, 24, 0xffe2a0, 8, .4); } } }
    }
  }
  act2(a) { const o = this.ui.open; this.ui.open = null; this.act(a); this.ui.open = o; }
  act(a) {
    if (!this.playing) return; const ui = this.ui; if (this.show.down || this.show.cur?.stay) { if (['use', 'car', 'click', 'chat'].includes(a)) a === 'chat' && this.net.on ? ui.openChat() : a !== 'click' && this.show.giveUp(); return; } if (a === 'close') { if (ui.open) ui.close(); else if (this.building) this.toggleBuild(); return; }
    if (ui.open) { if ((a === 'phone' || a === 'map') && ui.open.name === tr('Handy')) ui.close(); return; }
    if (this.building) { if (a === 'use' || a === 'place' || a === 'click') return this.place(); if (a === 'rotate') { this.building.r = (this.building.r + 1) % 4; return; } if (a === 'color') { const b = this.building; b.c = PAINT[(PAINT.indexOf(b.c) + 1) % PAINT.length]; return this.selectPiece(b.t); } if (a === 'remove') return this.removeNear(); }
    if (this.pass && (a === 'use' || a === 'car')) { this.hopOff(); return; } if (/^e\d$/.test(a)) { if (!this.car && !this.pass) this.emote = { k: +a[1], t: 0 }; return; } if (a === 'ping') { this.ping(); return; } if (a === 'seek') { this.seek.next(); return; } if (a === 'seekoff') { this.seek.set(null); return; } if (a === 'hop') { if (this.seek.pid !== null) this.jumpTo(this.seek.pid); return; } if (a === 'party' || a === 'joinparty') { if (a === 'party' || !this.party.in) this.party.toggle(); return; }
    if (this.ride && (a === 'use' || a === 'car')) { this.ride = null; Object.assign(this.pl, { x: 62, z: 252, y: 0, sy: 0 }); return; }
    if (a === 'weapon') { const w = Object.keys(D.WEAPONS).filter(k => this.me.weapons[k]); this.setWeapon(w[(w.indexOf(this.me.weapon) + 1) % w.length]); return; } if (a === 'radio') { this.me.station = (this.me.station + 1) % 4; setStation(this.me.station); this.ui.toast(`📻 ${STATIONS[this.me.station]}`); return; } if (/^w\d$/.test(a)) { const k = Object.keys(D.WEAPONS)[a[1] - 1]; if (this.me.weapons[k]) this.setWeapon(k); return; }
    if (a === 'use' && this.offer && !this.task) { this.offer.fn(); this.offer = null; } else if (a === 'car') { if (this.car) this.leave(); else { const v = this.nearCar(); if (v) this.enter(v); } }
    else if (a === 'build') this.toggleBuild(); else if (a === 'phone') ui.phone(ui.last || 'tasks'); else if (a === 'map') ui.phone('map'); else if (a === 'menu') ui.phone('tasks'); else if (a === 'horn' && this.car) { sfx.horn(); for (const p of this.actors.peds) if (dist(p.x, p.z, this.pl.x, this.pl.z) < 12) p.scare = 2; }
    else if (a === 'chat' && this.net.on) ui.openChat();
    else if (a === 'emp' && this.me.items.emp) { if (!--this.me.items.emp) delete this.me.items.emp; const n = this.actors.emp(); sfx.alarm(); ui.toast(n ? tr`EMP! ${n} Polizeieinheiten lahmgelegt` : tr('EMP verpufft. Niemand in der Nähe.'), n ? 'good' : ''); }
  }

  // --- Bauen ---
  toggleBuild() { if (this.building) { dispose(this.building.ghost); this.building = null; this.ui.build(false); return; } if (this.car) { this.ui.toast(tr('Steig zuerst aus.'), 'bad'); return; } this.building = { t: 'block', r: 0, c: PAINT[1], ghost: null }; this.selectPiece('block'); }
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
    const b = this.building; this.ghost(); if (!b.ok) { sfx.bad(); this.ui.toast(L.onRoad(b.x, b.z, 1) ? tr('Auf der Straße darfst du nicht bauen.') : tr('Hier ist kein Platz.'), 'bad'); return; } if (this.world.builds.size >= L.MAX_BUILDS) { this.ui.toast(tr`Die Stadt ist voll: höchstens ${L.MAX_BUILDS} Bauteile.`, 'bad'); return; } if (!this.pay(L.PIECES[b.t].cost)) return;
    this.emit({ k: 'build', p: { id: Math.random().toString(36).slice(2, 12), t: b.t, x: b.x, y: b.y, z: b.z, r: b.r, c: b.c, o: this.pid } }); sfx.build(); this.stat('build', 1); this.addXp(3, true); this.saveT = Math.min(this.saveT, 1);
  }
  removeNear() {
    const b = this.building; let best = null, bd = 5; for (const { p } of this.world.builds.values()) { const d = Math.hypot(p.x - b.x, p.z - b.z) + Math.abs(p.y + L.PIECES[p.t].h - b.y) * .3; if (d < bd && (p.o === this.pid || this.net.role !== 'client')) { bd = d; best = p; } }
    if (!best) { this.ui.toast(tr('Kein eigenes Bauteil in der Nähe.'), 'bad'); return; } this.emit({ k: 'unbuild', id: best.id }); if (best.o === this.pid || !this.net.on) this.me.money += L.PIECES[best.t].cost; sfx.build(); this.ui.toast(tr('Entfernt, Geld zurück'));
  }

  // --- Bildschleife ---
  step(dt, inp) {
    this.time += dt; const { pl, world, me } = this, c = this.car; let mode = 'idle';
    if (c) {
      const impact = c.drive(world.col, this.lock ? 0 : inp.y, this.lock ? 0 : inp.x, dt, this.lock ? 0 : inp.jump - (inp.down && !inp.nitro), !c.spec.fly && inp.jump, this.nitroOn(c, inp, dt)); this.drivePoints(c, dt); if (impact > 7 && !c.crash) { c.crash = .5; this.damage(impact); }
      this.bumpPlayers(c); pl.x = c.x; pl.y = c.y; pl.z = c.z; pl.sy = c.y; this.inside = null; if (this.idle > .9 && Math.abs(c.v) > 1.5 && !(this.firing && TOUCH)) this.yaw += wrapAngle(c.h - this.yaw) * Math.min(1, 3 * dt);
    } else if (this.pass) {
      const p = this.net.players.get(this.pass); if (p?.next?.y < -20) { this.pass = null; Object.assign(pl, { x: GATE.x + 7, y: 0, z: GATE.z, sy: 0, vy: 0 }); } else if (!p?.next?.v || p.x === undefined) this.hopOff(); else { Object.assign(pl, { x: p.x, y: p.y, z: p.z, sy: p.y, vy: 0 }); if (this.idle > .9) this.yaw += wrapAngle(p.h - this.yaw) * Math.min(1, 3 * dt); this.moving = false; }
    } else {
      this.bumpPlayers(null); const mv = Math.min(1, Math.hypot(inp.x, inp.y)), run = inp.run && !this.building; const ox = pl.x, oz = pl.z, swim = this.swim; let sp = (swim ? (run ? 5.8 : 3.8) : run ? 8.2 : 5) * mv * (me.items.shoes ? 1.25 : 1) * (1 + (me.skills.speed || 0) * .05); if (this.lock) sp = 0; this.moving = sp > .1; if (sp) this.runKm = (this.runKm || 0) + sp * dt; if (this.runKm > 50) { this.stat('run', .05); this.runKm = 0; }
      if (mv) { const a = Math.atan2(Math.sin(this.yaw) * inp.y - Math.cos(this.yaw) * inp.x, Math.cos(this.yaw) * inp.y + Math.sin(this.yaw) * inp.x); pl.h += wrapAngle(a - pl.h) * Math.min(1, 14 * dt); pl.x += Math.sin(a) * sp * dt; pl.z += Math.cos(a) * sp * dt; pl.ph += sp * dt * 2.4; mode = 'walk'; }
      world.col.push(pl, .45, pl.y + .56, pl.y + 1.9); if (swim) this.shore(ox, oz);
      for (const v of this.actors.cars) { if (Math.abs(v.y - pl.y) > 1.6) continue; for (const e of [-1, 0, 1]) { const x = v.x + Math.sin(v.h) * v.spec.len * e, z = v.z + Math.cos(v.h) * v.spec.len * e, d = dist(pl.x, pl.z, x, z), R = v.spec.r + .35; if (d < R && d > .001) { pl.x = x + (pl.x - x) / d * R; pl.z = z + (pl.z - z) / d * R; } } } world.col.push(pl, .45, pl.y + .56, pl.y + 1.9);
      pl.x = clamp(pl.x, L.WORLD.x0, L.WORLD.x1); pl.z = clamp(pl.z, L.WORLD.z0, L.WORLD.z1);
      if (this.swim) { mode = this.swimStep(dt, inp, sp); if (!this.swim) mode = 'air'; } else {
      if (inp.jump && pl.ground && !this.lock) { pl.vy = me.items.jump ? 13.5 : 9.2; pl.ground = false; sfx.jump(); }
      const g = world.col.ground(pl.x, pl.z, .3, pl.y + .56); pl.vy -= 25 * dt; let y = pl.y + pl.vy * dt; if (pl.vy > 0) { const ceil = world.col.ceiling(pl.x, pl.z, .3, pl.y + 1.8); if (y + 2 > ceil) { y = Math.max(g, ceil - 2); pl.vy = 0; } }
      if (g < -3 && y < -1.7 && !this.deep) this.splash(); // ins Wasser gefallen
      if (y <= g) { y = g; pl.vy = 0; pl.ground = true; } else if (pl.ground && pl.vy <= 0 && pl.y - g < .56) { y = g; pl.vy = 0; } else pl.ground = false;
      pl.y = y; pl.sy = pl.ground ? pl.sy + (y - pl.sy) * Math.min(1, 16 * dt) : y; if (!pl.ground) mode = 'air'; else if (mode === 'walk') mode = run ? 'run' : 'walk'; }
    }
    if (c || this.pass) this.swim = null; if (!this.swim) this.breath = Math.min(1, this.breath + dt * .5); else mode = 'swim';
    const sit = c && SEAT[c.type]; this.fig.visible = !c && !this.pass || !!sit; this.fig.position.set(pl.x, pl.sy + .05, pl.z); this.fig.rotation.set(0, c ? c.h : pl.h, 0);
    const u = this.fig.userData; if (sit) u.sit(); else if (mode === 'swim') this.swimPose(this.fig, this.swim, this.moving ? 4 : 0, dt); else if (mode === 'air') u.air(); else u.pose(pl.ph, mode === 'idle' ? 0 : mode === 'run' ? 1 : .65); this.gun.visible = !this.building && !c && !this.swim; const dn = this.show.down; if (dn) { this.fig.visible = true; this.fig.position.y += u.emote(dn.k === 'bust' ? 5 : 6, this.time); this.gun.visible = false; } else if (this.emote) { this.emote.t += dt; if (c || this.pass || this.moving || this.firing || mode === 'air') this.emote = null; else { this.fig.position.y += u.emote(this.emote.k, this.emote.t); this.gun.visible = false; } } if (!c && (this.firing || this.fight.swing > 0)) { if (me.weapon === 'bat') this.fig.userData.arm.rotation.x = -2.6 + (.22 - this.fight.swing) * 9; else { u.aim(); this.fig.rotation.y = pl.h; } }
    this.inside = world.update(pl.x, pl.y, pl.z, this.time); if (c || this.pass) this.inside = null; this.party.update(dt); this.actors.update(dt, this.time); if (sit && this.car === c) seat(this.fig, c.mesh, sit); this.wreck.update(dt); this.stores.update(dt); this.firing = !!inp.fire && !this.building && !dn && !this.lock && !this.ride && !this.swim; this.fight.update(dt, this.firing); this.q.update(dt); if (this.car !== c) return this.camera_(dt, inp);
    if ((this.hurtT -= dt) < 0) this.heal(7 * dt); for (const k in this.buff) this.buff[k] = Math.max(0, this.buff[k] - dt); if (!c) this.nitro = Math.min(1, this.nitro + dt * .03);
    if (this.task) { const t = this.task; t.t += dt; if (dist(t.x, t.z, pl.x, pl.z) > 1.6) { this.task = null; this.ui.toast(tr('Abgebrochen')); } else if (t.t >= t.dur) { this.task = null; t.done(); } } this.ui.bar(this.task ? this.task.t / this.task.dur : null, this.task?.text);
    for (const q of this.cellList) { if (q.t > 0) { q.t -= dt; q.m.visible = q.t <= 0; continue; } q.m.rotation.y = this.time * 2; if (dist(q.x, q.z, pl.x, pl.z) < (c ? 2.6 : 1.4) && Math.abs(pl.y - (q.y || 0)) < 3) { q.t = 70; q.m.visible = false; me.money += 20; sfx.cash(); this.stat('cells', 1); this.addXp(6, true); this.nitro = Math.min(1, this.nitro + .25); this.heal(8); this.ui.combo(tr('ENERGIEZELLE +20 $')); } }
    this.marker(); this.ghost(); this.remotes(dt); this.seek.update(dt); this.camera_(dt, inp);
    if ((this.rentT -= dt) < 0) { this.rentT = 60; const r = this.income(); if (r) { this.earn(r, true); this.ui.combo(tr`EINNAHMEN +${usd(r)}`); } } if ((this.saveT -= dt) < 0) { this.saveT = 5; this.save(); }
    if ((this.tick -= dt) < 0) { this.tick = .1; this.offer = this.building || this.task || this.lock ? null : this.scan(); if (!dn) this.ui.prompt('p-use', 'E', this.offer?.text); const v = c || this.building || this.pass ? null : this.nearCar(); this.ui.prompt('p-car', 'F', c ? (this.q.race ? '' : tr('Aussteigen')) : v ? (v.own || v.free ? tr`${v.spec.name} fahren` : tr`${v.spec.name} klauen`) : ''); if (dn) this.ui.prompt('p-car', 'F', ''); if (this.playing) this.ui.hud(); }
    if (this.actors.bust > .2 && !this.task) this.ui.bar(this.actors.bust / (c ? 3 : 1.3), tr('Festnahme! Lauf weg!'));
    animateCoast(world, this.time, dt, this.fx.night); animateRegions(world, this, dt); this.explore(dt); this.under.update(dt); this.fx.update(dt); this.under.dim();
    hum(c && this.playing ? c.v : null, this.actors.stars && this.actors.units.length ? 1 : 0, this.time);
  }
  // --- Schwimmen und Tauchen ---
  splash() { const { pl } = this; if (pl.vy < -4) { sfx.splash(); this.fx.spark(pl.x, L.SEA + .1, pl.z, 60, 0xbfeeff, 8, .8); this.show.ring?.(pl.x, L.SEA, pl.z, 0xffffff, 3.4, .7); } this.swim = { ph: 0, tilt: 0, t: 0 }; pl.ground = false; if (this.building) this.toggleBuild(); this.emote = null; if (!this.me.stats.swim && !this.told) { this.told = 1; this.ui.toast(document.body.classList.contains('touch') ? tr('Du schwimmst! ⬇ taucht, ⬆ taucht auf.') : tr('Du schwimmst! C taucht, Leertaste taucht auf.'), 'good'); } }
  // Am Ufer klettert man von selbst heraus, tief unter Wasser ist das Land eine Wand.
  shore(ox, oz) {
    const { pl } = this; if (!L.isLand(pl.x, pl.z)) return; const h = Math.atan2(pl.x - ox, pl.z - oz), q = { x: pl.x + Math.sin(h) * .5, z: pl.z + Math.cos(h) * .5 };
    if (pl.y > -3.3 && L.isLand(q.x, q.z) && L.terrain(q.x, q.z) < .6 && !this.world.col.push({ ...q }, .45, .56, 1.9)) { Object.assign(pl, q, { y: .05, vy: 3.4, ground: false }); this.swim = null; sfx.splash(); this.fx.spark(pl.x, .2, pl.z, 26, 0xbfeeff, 4, .6); } else if (L.isLand(ox, pl.z)) { pl.x = ox; if (L.isLand(ox, pl.z)) pl.z = oz; if (L.isLand(pl.x, pl.z)) { pl.x = ox; pl.z = oz; } } else pl.x = ox;
  }
  swimStep(dt, inp, sp) {
    const { pl, swim: s } = this, top = L.SEA - 1.35, deep = pl.y < top - .5, want = this.lock ? 0 : inp.down ? -3.6 : inp.jump && deep ? 3.9 : deep ? .35 : (top + Math.sin(this.time * 1.7) * .07 - pl.y) * 5; s.t += dt; pl.ground = false;
    pl.vy += (want - pl.vy) * Math.min(1, (deep ? 5 : 7) * dt); if (inp.jump && !deep && !this.lock && s.t > .5) { pl.vy = this.me.items.jump ? 11 : 9; pl.y = -1.6; this.swim = null; sfx.splash(); this.fx.spark(pl.x, L.SEA + .1, pl.z, 30, 0xbfeeff, 6, .6); return 'swim'; }
    pl.y = clamp(pl.y + pl.vy * dt, L.FLOOR + .1, 4); pl.sy = pl.y; if (sp) { this.swimKm = (this.swimKm || 0) + sp * dt; if (this.swimKm > 20) { this.stat('swim', .02); this.swimKm = 0; } }
    if (!deep && sp && Math.random() < .5) this.fx.spark(pl.x - Math.sin(pl.h) * .9, L.SEA + .06, pl.z - Math.cos(pl.h) * .9, 1, 0xe8fbff, 2.4, .5, 5);
    const under = pl.y + 1.9 < L.SEA - .1, b0 = this.breath; if (under) { if (Math.random() < dt * 5) this.fx.spark(pl.x, pl.y + 1.8, pl.z, 1, 0xd8f8ff, .7, 1.4, -2.6); this.breath = Math.max(0, b0 - dt / (this.me.items.scuba ? 75 : 25)); if (b0 >= .25 && this.breath < .25) this.ui.toast(tr('Die Luft wird knapp. Tauch auf!'), 'bad'); if (!this.breath && (s.hurt = (s.hurt || 0) - dt) < 0) { s.hurt = 1; this.hurt(11); } } else this.breath = Math.min(1, b0 + dt * .45);
    if (L.isLand(pl.x, pl.z)) this.swim = null; return 'swim';
  }
  // Körperlage: beim Schwimmen flach auf dem Wasser, sonst aufrecht. Die Drehung geschieht um die Körpermitte.
  swimPose(f, s, sp, dt) { s.ph = (s.ph || 0) + dt * (sp > .6 ? 5.4 + sp * .35 : 2.4); s.tilt = (s.tilt || 0) + ((sp > .6 ? 1.38 : 0) - (s.tilt || 0)) * Math.min(1, 6 * dt); const k = Math.sin(s.tilt), a = f.rotation.y; f.rotation.x = s.tilt; f.position.x -= Math.sin(a) * k * 1; f.position.z -= Math.cos(a) * k * 1; f.position.y += k * 1.12; f.userData.swim(s.ph, s.tilt); }
  // Neue Gebiete, Lava, Taucherkisten
  explore(dt) {
    const { pl, me, world } = this; if ((this.expT = (this.expT || 0) - dt) < 0 && this.playing && !this.pass) { this.expT = .5; for (const k in L.REGIONS) { const R = L.REGIONS[k], r = R.r; if (me.seen.includes(k) || pl.x < r[0] || pl.x > r[1] || pl.z < r[2] || pl.z > r[3] || !L.isLand(pl.x, pl.z) || this.show.cur) continue; me.seen.push(k); this.stat('seen', 1); const n = me.seen.length, m = 300 + n * 150, x = 80 + n * 30; this.me.money += m; this.addXp(x, true); this.show.moment({ kind: 'gold', icon: R.icon, title: R.name.toUpperCase(), sub: tr('Neues Gebiet entdeckt'), lines: [[tr('Entdeckt'), `${n}/${Object.keys(L.REGIONS).length}`], [tr('Finderlohn'), m], [tr('Erfahrung'), x, 'xp']], dur: 2.8 }); this.save(); break; } }
    if (this.deep) return; if (L.lavaAt(pl.x, pl.z, pl.y) && this.playing && (this.lavaT = (this.lavaT || 0) - dt) < 0) { this.lavaT = .5; this.fx.spark(pl.x, pl.y + .3, pl.z, 30, 0xff7a1f, 7, .7); if (this.car) this.hurtCar(12); else { this.hurt(16); pl.vy = 21; pl.y += .1; pl.ground = false; } }
    for (const c of world.chests) { const d = dist(c.x, c.z, pl.x, pl.z); c.t = Math.max(0, c.t - dt); c.m.visible = !c.t && world.reef.visible && d < 60; if (c.t || d > 95) continue; if (Math.random() < dt * 5) this.fx.spark(c.x + Math.random() - .5, L.SEA + .1, c.z + Math.random() - .5, 2, 0xfff0a8, 1.6, 1.1, .4); if (d < 2.6 && this.swim && pl.y < L.FLOOR + 2.4) { c.t = 300; const m = 250 + this.level.l * 45 + Math.round(Math.random() * 200); me.money += m; this.addXp(60 + this.level.l * 3, true); this.stat('dive', 1); sfx.cash(); this.breath = 1; this.fx.spark(c.x, L.FLOOR + 1.2, c.z, 60, 0xffd84d, 5, 1.2, -1); this.ui.combo(tr`SCHATZTRUHE! +${usd(m)}`); this.party.found?.(c); } }
  }
  camera_(dt, inp) {
    this.yaw -= inp.lx * .0026; this.pitch = clamp(this.pitch + inp.ly * .0024, -.25, 1.35); this.idle = inp.lx || inp.ly ? 0 : this.idle + dt; const { pl, car, world } = this, room = !!this.inside;
    // Im Auto durch ein Gebäude: Kamera duckt sich und folgt durch das Loch in der Wand
    if (car) { const p = Math.max(.2, this.pitch), k = Math.cos(p) * 9, h = pl.sy + 1.9; if (world.col.ray(pl.x, h, pl.z, pl.x - Math.sin(this.yaw) * k, h + Math.sin(p) * 9, pl.z - Math.cos(this.yaw) * k) < .8) this.duck = .45; } this.duck = Math.max(0, (this.duck || 0) - dt); const duck = !!car && this.duck > 0;
    const V = this.show.view; if (V && !this.idle && !this.show.down) this.show.view = null; if (V) { this.yaw += V.spin * dt; this.pitch += (V.pitch - this.pitch) * Math.min(1, 3 * dt); }
    const pitch = room ? Math.max(this.pitch, .85) : duck ? Math.min(this.pitch, .06) : this.pitch, want = duck ? 5.2 + car.spec.len : car ? 8.6 + Math.abs(car.v) * .07 + car.spec.len : room ? 9 : V ? V.dist : this.building ? 9 : 6.8; this.cp = this.cp === undefined ? pitch : this.cp + (pitch - this.cp) * Math.min(1, 12 * dt);
    const hy = pl.sy + (car ? 1.9 : 1.8), k = Math.cos(this.cp), X = pl.x - Math.sin(this.yaw) * k * want, Y = this.swim ? (pl.y + 1.9 < L.SEA ? clamp(hy + Math.sin(this.cp) * want, L.FLOOR + .6, L.SEA - .3) : Math.max(L.SEA + .55, hy + Math.sin(this.cp) * want)) : Math.max(this.deep ? this.deep + .5 : L.isLand(pl.x, pl.z) || L.dry(pl.x, pl.z) ? .4 : -.3, hy + Math.sin(this.cp) * want), Z = pl.z - Math.cos(this.yaw) * k * want, f = room ? 1 : Math.max(car ? .62 : .12, world.col.ray(pl.x, hy, pl.z, X, Y, Z) * .94);
    this.cf = this.cf === undefined || f < this.cf ? f : this.cf + (f - this.cf) * Math.min(1, 6 * dt); const q = this.cf; this.camera.position.set(pl.x + (X - pl.x) * q, hy + (Y - hy) * q, pl.z + (Z - pl.z) * q); this.camera.lookAt(pl.x, hy + .3, pl.z);
    // Enge Stelle: Kamera hebt sich über den Kopf, statt ihn ins Bild zu drücken
    const near = Math.hypot(this.camera.position.x - pl.x, this.camera.position.z - pl.z); if (!car && !room && near < 3) { this.camera.position.y = Math.max(this.camera.position.y, hy + (3 - near) * .75); this.camera.lookAt(pl.x + Math.sin(this.yaw) * 4, hy - .2, pl.z + Math.cos(this.yaw) * 4); if (near < .9 && this.fig) this.fig.visible = false; }
    if (!this.playing) { const a = Math.sin(this.time * .06) * .9; this.camera.position.set(Math.sin(a) * 130 + 10, 24 + Math.sin(this.time * .09) * 5, 208 - Math.abs(Math.sin(a)) * 10); this.camera.lookAt(0, 20, 20); return; }
    const sh = this.fx.shake * .5; if (sh) { this.camera.position.x += (Math.random() - .5) * sh; this.camera.position.y += (Math.random() - .5) * sh; } const fv = (innerWidth < innerHeight ? 74 : 62) + (car ? Math.min(16, Math.abs(car.v) * .3) : 0) + (this.nitroing ? 7 : 0); if (Math.abs(fv - this.camera.fov) > .1) { this.camera.fov += (fv - this.camera.fov) * Math.min(1, 5 * dt); this.camera.updateProjectionMatrix(); } if (this.ride) this.rideStep(dt, inp);
    const sx = Math.round(pl.x / 4) * 4, sz = Math.round(pl.z / 4) * 4; this.sun.target.position.set(sx, Math.max(0, pl.sy), sz); const so = this.fx.sunOff || [45, 85, 40]; this.sun.position.set(sx + so[0], so[1] + Math.max(0, pl.sy), sz + so[2]);
  }
  // Ein anderer Tab spielt weiter: Dieser hier ruht
  away(on) { this.resting = on; if (on) { this.input.setEnabled(false); hum(null, 0, 0); ac?.suspend(); document.exitPointerLock?.(); } else { this.input.setEnabled(this.playing); ac?.resume(); } $('elsewhere').hidden = !on; }
  frame(dt) {
    if (this.resting) return;
    if (this.dress.on && !this.net.on) { this.dress.draw(dt); return; }
    const inp = this.input.read(); if (!this.input.enabled) Object.assign(inp, { x: 0, y: 0, jump: false, down: false, run: false, fire: false, nitro: false, lx: 0, ly: 0 });
    if (!this.playing) { this.yaw += dt * .08; this.pitch = .5; } else if (!this.begun) { this.begun = true; this.yaw = this.pl.h = 1.35; this.pitch = .2; }
    // Allein pausiert das Spiel bei offenem Menü, im Mehrspieler läuft es weiter.
    if (this.playing && this.ui.open && !this.net.on) this.ui.hud(); else this.step(dt * this.show.pace(dt), inp); this.show.update(dt); this.ui.mates();
    // Steht das Spiel hinter einem Menü, reicht jedes vierte Bild
    if (!(this.playing && this.ui.open && !this.net.on) || !((this.idleN = (this.idleN || 0) + 1) % 4)) { if (this.dress.on) this.dress.draw(dt); else { this.wheels.update(this.camera.position, 170 * this.actors.sight); this.under.veil(); this.fx.render(); this.under.unveil(); } } this.gq.update();
  }
}
