import { tr } from './i18n.js';
import * as THREE from 'three';
import { COLS, ROWS, P, ROAD, BLOCK, blockX, blockZ, roadX, roadZ, rng, PIECES, housePrice, baseHeight, isLand } from './logic.js';
import { buildCoast } from './coast.js';
import { buildRegions } from './regions.js';
import { makeThing, mend, kill } from './break.js';
import { Colliders } from './physics.js';
import { furnish } from './interiors.js';
import { Geo, group, palmInto, dispose, treeInto, makeLoot, makePiece, pieceBoxes, rotXZ, staticFigure, label, neonSign, PX, NX, PZ, NZ } from './models.js';

// Boden und Teppich je Laden
const FLOOR = { bank: [0xe9dcc3, 0x8c2f4a], workshop: [0x9aa3bd, 0x7c86a5], courier: [0xe3c9a4, 0xd0ac7c], style: [0xf6d3e4, 0xff8fc4], arcade: [0x4a3d8f, 0x7a3dc0], police: [0xc3d0ee, 0x5f82d8], market: [0xe6f2dc, 0xbfe3b0], pets: [0xf3dfba, 0x9ed8f0], clinic: [0xd8f3ec, 0xa5e6d2], guns: [0x8b90ab, 0xc0553c], dealer: [0xd5daf0, 0xff9ccf], pawn: [0xd9c4f2, 0x8a5bd0], club: [0x2b2360, 0], burger: [0xffe3b8, 0xff9d5c] };
export const SHOPS = {
  '4,0': ['police', tr('POLIZEI'), 0x2a6bff, '👮'], '3,1': ['workshop', tr('WERKSTATT'), 0xff8a1f, '🔧'], '5,1': ['dealer', tr('AUTOHAUS'), 0xff3da5, '🚗'],
  '4,1': ['market', tr('NOVA MARKT'), 0x12c98a, '🛒'], '3,2': ['courier', tr('JOB-ZENTRALE'), 0xffc400, '📦'], '5,2': ['pawn', tr('ANKAUF'), 0x9b5cff, '💎'],
  '3,0': ['bank', 'NOVA BANK', 0xffc400, '🏦'], '5,0': ['guns', 'BLASTER & CO', 0xff5c3a, '🔫'], '5,3': ['club', 'CLUB VEX', 0xff3df2, '🎧'], '3,4': ['arcade', tr('SPIELHALLE'), 0x19c8ff, '🕹️'], '4,4': ['clinic', tr('KLINIK'), 0x37e09a, '🏥'], '5,4': ['burger', 'HYPERBURGER', 0xffa21f, '🍔'],
  '4,3': ['pets', tr('TIERHEIM'), 0x37c8ff, '🐶'], '3,3': ['style', tr('STYLE-SHOP'), 0xff5c7a, '👕'],
};
const PASTEL = [0xd9c6b0, 0xcdbfae, 0xc4c9c0, 0xd8bfae, 0xc9c3cf], BRIGHT = [0xffb35c, 0x6fe3c1, 0xff8fb1, 0x8fb8ff, 0xffe066, 0xb79bff];
const TOWER = [0xeaf2ff, 0xffe3f1, 0xdff9f4, 0xfff1d6, 0xe9e2ff], NEON = [0x19f0ff, 0xff3df2, 0x37ff9f, 0xffd84d, 0x9b5cff];
const T = .3, DOOR = 2.6;

export class World {
  constructor(scene) {
    this.scene = scene; this.col = new Colliders();
    this.buildings = []; this.byId = {}; this.boards = []; this.parked = []; this.poor = {}; this.shops = {};
    this.builds = new Map(); this.taken = new Map(); this.levels = {}; this.owners = {}; this.parks = [];
    this.r = rng(4000); this.col.base = baseHeight; this.solids = []; this.hn = 0; this.rides = []; this.things = new Map(); this.tn = 0;
    this.ground();
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
      const x = blockX(c), z = blockZ(r), key = `${c},${r}`;
      if (key === '1,2' || key === '7,2') this.park(x, z);
      else if (c < 3) this.poorBlock(key, x, z);
      else if (c > 5) this.villa(x, z);
      else if (SHOPS[key]) this.shop(key, x, z);
      else if (key === '4,2') this.plaza(x, z);
      else this.towers(x, z);
    }
    this.lamps(); buildCoast(this); buildRegions(this); this.obj();
  }
  // Beginnt ein zerstörbares Ding: alles, was danach gebaut wird, gehört dazu. Ohne Angaben endet es.
  obj(kind, x, z, w, d, h, o) { if (!kind) return (Geo.tag = null); const S = makeThing(o?.id ?? this.tn++, kind, { x, z, w, d, h, ...o }); this.things.set(S.id, S); return (Geo.tag = S); }
  hang(m, x = m.position.x, y = m.position.y, z = m.position.z) { Geo.tag?.hang.push({ m, x, y, z }); return m; }
  solid(x, y, z, w, h, d, list) { const c = this.col.add(Colliders.box(x, y, z, w, h, d)); list?.push(c); if (Geo.tag) { c.S = Geo.tag; Geo.tag.solids.push(c); } return c; }
  ground() {
    const g = new Geo(), e = new Geo(), W = COLS * P + ROAD, D = ROWS * P + ROAD;
    g.box(0, -8, 19, 496, 7.92, 334, 0xffdfae); g.box(-25, -.06, -140, 14, .07, 18, 0x565f86, 4).box(240, -.06, 25, 18, .07, 14, 0x565f86, 4).box(-240, -.06, -25, 18, .07, 14, 0x565f86, 4); // Zufahrten zu den Hochbrücken
    g.box(0, -.5, 0, W, .5, D, 0x565f86);
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
      const x = blockX(c), z = blockZ(r);
      g.box(x, 0, z, BLOCK, .05, BLOCK, c < 3 ? 0xd8d3c8 : c < 6 ? 0xe9edf7 : 0xf4f1ff, 4);
      if (c < 3 || c > 5) g.box(x, .02, z, 33, .06, 33, c < 3 ? 0xc3cf8f : 0x7fe08a, 4);
    }
    // Leuchtende Bordsteine: Pink im Zentrum, Türkis auf dem Goldhügel, Orange im Rostviertel
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) { const x = blockX(c), z = blockZ(r), k = c < 3 ? 0xff8a3a : c < 6 ? 0xff2f9a : 0x19d8ff; for (const s of [-1, 1]) e.box(x, 0, z + s * 19, 38.2, .1, .16, k).box(x + s * 19, 0, z, .16, .1, 38.2, k); }
    const dash = (x, z, w, d) => e.box(x, 0, z, w, .03, d, 0xb4b9dc, 4);
    for (let j = 0; j <= ROWS; j++) for (let c = 0; c < COLS; c++) for (let k = -2; k <= 2; k++) dash(blockX(c) + k * 7, roadZ(j), 3, .22);
    for (let i = 0; i <= COLS; i++) for (let r = 0; r < ROWS; r++) for (let k = -2; k <= 2; k++) dash(roadX(i), blockZ(r) + k * 7, .22, 3);
    for (let k = 0; k < 60; k++) { // Skyline am Horizont (Norden, Osten, Westen)
      const a = Math.PI + this.r() * Math.PI + (k % 4 ? 0 : (this.r() - .5) * .5), R = 800 + this.r() * 240, h = 60 + this.r() * 200, w = 30 + this.r() * 24, x = Math.cos(a) * R, z = Math.sin(a) * R;
      g.box(x, -2, z, w, h, w, [0x3a3570, 0x4a3a80, 0x33407a][k % 3], 59); e.box(x, h - 2, z, w, 1, w, NEON[k % 5]); for (let q = 0; q < 5; q++) e.box(x, 6 + this.r() * (h - 12), z, w + .4, 1.1, w * (.2 + this.r() * .6), [0xffc46b, 0x19f0ff, 0xff5ca8][q % 3], 51);
    }
    const o = group(g, e, false); o.children[0].receiveShadow = true; this.scene.add(o);
  }
  lamps() {
    const g = new Geo(), e = new Geo(), n = new Geo();
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) for (const s of [-1, 1]) {
      const x = blockX(c) + s * 18.4, z = blockZ(r) + s * 8; this.obj('lamp', x, z, .5, .5, 5); n.pool(x + s * 2.6, .07, z, 6, 7.5, NEON[(c + r) % 5], .5).pool(x - s * 2, .13, z, 3.4, 4.5, NEON[(c + r) % 5], .3);
      g.box(x, 0, z, .22, 5, .22, 0x4a567c).box(x + s * .7, 4.9, z, 1.7, .14, .3, 0x4a567c);
      e.box(x + s * 1.2, 4.76, z, .8, .14, .34, NEON[(c + r) % 5]); this.solid(x, 0, z, .22, 5, .22); this.obj();
    }
    this.scene.add(group(g, e, true, n));
  }
  // Betretbarer Raum: Außenhülle wird ausgeblendet, sobald man drin ist.
  room(b, g, inn, wall, inside, list) {
    const { x, z, w, d, h, f } = b, seg = (w - DOOR) / 2;
    const put = (px, py, pz, sw, sh, sd, face) => { g.box(px, py, pz, sw, sh, sd, wall); inn.box(px, py, pz, sw, sh, sd, inside, face); this.solid(px, py, pz, sw, sh, sd, list); };
    put(x, 0, z - f * d / 2, w, h, T, f > 0 ? PZ : NZ);
    put(x - w / 2, 0, z, T, h, d, PX); put(x + w / 2, 0, z, T, h, d, NX);
    for (const s of [-1, 1]) put(x + s * (DOOR / 2 + seg / 2), 0, z + f * d / 2, seg, h, T, f > 0 ? NZ : PZ);
    put(x, 2.7, z + f * d / 2, DOOR, h - 2.7, T, f > 0 ? NZ : PZ);
    this.solid(x, h, z, w + .6, .3, d + .6, list);
    b.door = { x, z: z + f * (d / 2 + 1.1) };
  }
  register(b) {
    b.n = b.kind === 'shop' ? 100 + this.buildings.length : b.kind === 'villa' ? 64 + (this.vn = (this.vn ?? -1) + 1) : this.hn++; b.id = 'h' + b.n; b.price = b.kind === 'shop' ? 0 : housePrice(b);
    this.buildings.push(b); this.byId[b.id] = b; return b;
  }
  poorBlock(key, x, z) {
    const block = { key, x, z, houses: [], decor: null, extra: [] };
    for (const sx of [-1, 1]) for (const f of [-1, 1]) {
      const b = this.register({ kind: 'house', x: x + sx * 9.5, z: z + f * 9.5, w: 9, d: 8, h: 3.4, f, block: key }); b.S = this.obj('house', b.x, b.z, 9, 8, 5.3, { ys: [3.4], b });
      const inn = new Geo(), Z = v => b.z + f * v;
      inn.box(b.x, .03, b.z, b.w, .07, b.d, 0xb98d62, 4);
      this.room(b, new Geo(), inn, 0, 0xf3e4cf);
      const bed = [b.x - 3, Z(-2.4)], tab = [b.x + 2.8, Z(-1.8)];
      inn.box(bed[0], 0, bed[1], 2, .5, 2.8, 0x8a5a3c).box(bed[0], .5, bed[1], 1.9, .2, 2.7, 0x7fb5ff).box(bed[0], .7, Z(-3.3), 1.4, .2, .6, 0xffffff);
      inn.box(tab[0], .8, tab[1], 1.8, .12, 1.4, 0xa97445).box(tab[0], 0, tab[1], .3, .8, .3, 0xa97445).box(tab[0], .92, tab[1], .4, .3, .4, 0xff6b6b);
      inn.box(b.x + 3.9, 0, Z(1.6), .7, 1.8, 1.8, 0x9a6a43).box(b.x + 3.52, 1, Z(1.6), .05, .6, 1.4, 0x6fe3c1);
      this.solid(bed[0], 0, bed[1], 2, .7, 2.8); this.solid(tab[0], 0, tab[1], 1.8, .92, 1.4); this.solid(b.x + 3.9, 0, Z(1.6), .7, 1.8, 1.8);
      b.bed = { x: b.x - 1.5, z: Z(-1.8) }; b.inner = group(inn, null, false);
      b.resident = staticFigure([0xff8a5c, 0x5cb8ff, 0x7ad67a, 0xd98cff][b.n % 4], b.n); b.resident.position.set(b.x + .5, .07, Z(-2.6)); b.resident.rotation.y = f > 0 ? 0 : Math.PI;
      b.help = { x: b.x + .5, z: Z(-1.4) }; b.inner.add(b.resident); this.hang(b.resident); this.scene.add(b.inner); block.houses.push(b); this.obj();
    }
    this.boards.push({ x, z, key }); this.poor[key] = block; block.i = Object.keys(this.poor).length;
    this.drawPoor(block, 0);
  }
  drawPoor(block, level) {
    const { x, z } = block; block.extra.forEach(c => this.col.remove(c)); block.extra = []; const first = 5000 + block.i * 30, mark = {}; for (let i = 0; i < 30; i++) { const S = this.things.get(first + i); if (S) { S.over?.forEach(a => a.forEach(m => m.removeFromParent())); this.things.delete(S.id); } } let nid = first; const deco = (k, a, b, w, d, h) => this.obj(k, a, b, w, d, h, { id: nid++ });
    for (const b of block.houses) { const S = b.S; if (S.open) { mark[S.id] = [...S.dead.keys()].filter(i => S.dead[i]); mend(S, this.col); } S.parts = S.parts.filter(p => !p.skin); }
    if (block.decor) dispose(block.decor);
    block.houses.forEach(b => {
      if (b.shell) dispose(b.shell);
      const g = new Geo(), e = new Geo(), f = b.f, front = b.z + f * b.d / 2;
      const wall = level ? BRIGHT[b.n % 6] : PASTEL[b.n % 5]; Geo.tag = b.S; Geo.skin = true; this.roomLook(b, g, wall);
      g.gable(b.x, b.h, b.z, b.w + 1, 1.9, b.d + 1, level ? 0xff6b5c : 0x9c7f70);
      for (const s of [-1, 1]) g.box(b.x + s * 3, 1, front, 1.4, 1.2, .4, 0x9be8ff).box(b.x + s * 3, .85, front, 1.7, .15, .6, 0xffffff);
      const back = b.z - f * b.d / 2; for (const s of [-1, 1]) { g.box(b.x + s * 2.6, 1.1, back, 1.5, 1.1, .4, 0x9be8ff).box(b.x + s * 2.6, .95, back, 1.8, .15, .55, 0xffffff).box(b.x + s * b.w / 2, 1.1, b.z + f * 1.6, .4, 1.1, 1.5, 0x9be8ff).box(b.x + s * b.w / 2, .95, b.z + f * 1.6, .55, .15, 1.8, 0xffffff); }
      g.box(b.x - 2.7, 4, b.z - f * 1.8, .8, 1.8, .8, level ? 0xffffff : 0x8a6f63).box(b.x - 2.7, 5.8, b.z - f * 1.8, 1, .18, 1, 0x56607a).box(b.x - 1.42, 0, front, .16, 2.75, .44, level ? 0xffd84d : 0x7d6656).box(b.x + 1.42, 0, front, .16, 2.75, .44, level ? 0xffd84d : 0x7d6656);
      if (!level) g.box(b.x + 3, 1.4, front, 1.8, .2, .5, 0x8a6a50).box(b.x - 2.2, 3, front, 1.6, .4, .36, 0x9c8878).box(b.x + b.w / 2, .6, b.z, .4, 1, 2, 0x9c8878);
      else g.box(b.x - 1.6, 0, front, .25, 2.7, .42, 0xffffff).box(b.x + 1.6, 0, front, .25, 2.7, .42, 0xffffff);
      if (level > 2) { e.box(b.x, 2.95, front + f * .2, b.w, .14, .1, NEON[b.n % 5]); g.box(b.x, 5.2, b.z, 5, .12, 3.4, 0x2456c8).box(b.x, 4.6, b.z, .3, .7, .3, 0xffffff); }
      const nt = new Geo(); for (const s of [-1, 1]) if (level || (b.n + s) % 3) nt.box(b.x + s * 3, 1.05, front + f * .22, 1.3, 1.1, .02, 0xffb45c, f > 0 ? 16 : 32).box(b.x + s * 2.6, 1.15, back - f * .22, 1.4, 1, .02, 0xffb45c, f > 0 ? 32 : 16); nt.pool(b.x, .12, front + f * 2, 4.5, 2.6, level > 2 ? NEON[b.n % 5] : 0xffa04a, level ? .55 : .25);
      b.shell = group(g, e, true, nt); this.scene.add(b.shell); Geo.tag = null; Geo.skin = false; if (mark[b.S.id]) { const lost = kill(b.S, mark[b.S.id], this.col); if (lost.length) b.S.dirty = true; }
    });
    const g = new Geo(), e = new Geo(); deco('board', x, z, 2.6, .5, 2.4); this.solid(x, 0, z, 2.6, 2.2, .3, block.extra);
    g.box(x - 1.1, 0, z, .18, 2.2, .18, 0x4a567c).box(x + 1.1, 0, z, .18, 2.2, .18, 0x4a567c).box(x, 1.1, z, 2.6, 1.2, .2, 0xffffff);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) (i < level ? e : g).box(x - .75 + i * .75, 1.4, z + s * .12, .55, .6, .06, i < level ? 0x37ff9f : 0xb9c0d6);
    if (!level) for (const [a, b, s] of [[-4, 3, 1], [3.4, -3.8, 1.3], [-3.5, -5, .8]]) { deco('junk', x + a, z + b, s, s, s * .7); g.box(x + a, 0, z + b, s, s * .7, s, 0x8c7f77).box(x + a + .8, 0, z + b + .3, .6, .5, .6, 0x6f7a92); this.solid(x + a, 0, z + b, s, s * .7, s, block.extra); }
    if (level > 1) for (const [a, b] of [[-3, 12], [3, -12], [-13, 0], [13, 0]]) {
      deco('tree', x + a, z + b, .6, .6, 4); treeInto(g, x + a, z + b); this.solid(x + a, 0, z + b, .5, 3, .5, block.extra);
      g.box(x + a * .55, .4, z + b * .55, 1.8, .15, .7, 0xffb35c).box(x + a * .55, 0, z + b * .55, 1.4, .4, .4, 0x4a567c);
      for (let k = 0; k < 4; k++) g.box(x + a * .8 + k * .5 - .7, 0, z + b * .8 + 1, .25, .4, .25, [0xff5c9a, 0xffe066, 0x9b5cff, 0xffffff][k]);
    }
    if (level > 2) {
      deco('play', x - 5, z, 1, 3.4, 2.7); this.solid(x - 5, 0, z + 1.5, .3, 2.6, .3, block.extra); this.solid(x - 5, 0, z - 1.5, .3, 2.6, .3, block.extra); g.box(x - 5, 0, z + 1.5, .3, 2.6, .3, 0xff3da5).box(x - 5, 0, z - 1.5, .3, 2.6, .3, 0xff3da5).box(x - 5, 2.5, z, .3, .25, 3.4, 0xffd84d).box(x - 5, .7, z, .8, .1, 1.2, 0x2a6bff);
      deco('play', x + 5, z, 1.4, 3, 1.8); g.box(x + 5, 0, z, 1.4, 1.8, 1.4, 0x37c8ff).box(x + 5, .9, z + 1.4, 1, .2, 1.6, 0xffd84d); this.solid(x + 5, 0, z, 1.4, 1.8, 1.4, block.extra);
      this.obj(); e.box(x, 2.4, z, 3, .15, .3, 0x19f0ff);
    }
    this.obj(); block.decor = group(g, e); this.scene.add(block.decor);
  }
  roomLook(b, g, wall) { // nur Optik, die Kollision bleibt bestehen
    const { x, z, w, d, h, f } = b, seg = (w - DOOR) / 2;
    g.box(x, 0, z - f * d / 2, w, h, T, wall).box(x - w / 2, 0, z, T, h, d, wall).box(x + w / 2, 0, z, T, h, d, wall).box(x, 2.7, z + f * d / 2, DOOR, h - 2.7, T, wall);
    for (const s of [-1, 1]) g.box(x + s * (DOOR / 2 + seg / 2), 0, z + f * d / 2, seg, h, T, wall);
  }
  villa(x, z) {
    const b = this.register({ kind: 'villa', x, z: z - 6, w: 22, d: 14, h: 4.6, f: 1 }), g = new Geo(), e = new Geo(), inn = new Geo(), ie = new Geo();
    b.S = this.obj('villa', x, b.z, 22, 14, 9.2, { ys: [4.6], b }); const acc = NEON[b.n % 5], wall = [0xffffff, 0xfff4e2, 0xeaf4ff, 0xffeef6][b.n % 4], cz = b.z, front = cz + 7;
    this.room(b, g, inn, wall, 0xfdf6ff);
    g.box(x, 4.6, cz, 23.4, .4, 15.4, 0x44507a).box(x - 3, 5, cz - 1, 14, 3.8, 10, wall).box(x - 3, 8.8, cz - 1, 15, .4, 11, 0x44507a);
    this.solid(x - 3, 5, cz - 1, 14, 4.2, 10);
    g.box(x - 3, 5.6, cz + 4, 11, 2.2, .3, 0x9be8ff);
    for (const s of [-1, 1]) { g.box(x + s * 6.4, .8, front, 6, 2.8, .4, 0x9be8ff).box(x + s * 2.2, 0, front + 1.6, .5, 4.6, .5, 0xffffff); this.solid(x + s * 2.2, 0, front + 1.6, .5, 4.6, .5); }
    for (const s of [-1, 1]) for (const q of [-3.4, 2.6]) g.box(x + s * 11, .9, cz + q, .4, 2.4, 3.6, 0x9be8ff); for (const q of [-7.4, 0, 7.4]) g.box(x + q, 1.2, cz - 7, 4.6, 2, .4, 0x9be8ff); for (const s of [-1, 1]) g.box(x - 3 + s * 7, 5.8, cz - 1, .3, 1.9, 6, 0x9be8ff); g.box(x - 3, 5.8, cz - 6, 10, 1.9, .3, 0x9be8ff).box(x + 7.4, 5, cz + 2, 5, .9, .14, 0xffffff).box(x + 7.6, 5, cz - 2.4, 1.6, .5, 1.6, 0x37e0c0).box(x + 7.6, 5, cz - 4.6, 3, .3, 1, 0xffffff);
    g.box(x, 4.4, front + 1, 6, .3, 2.6, 0xffffff); e.box(x, 4.45, front + 2.32, 6, .2, .06, acc).box(x, 4.7, front + .72, 23.4, .16, .06, acc).box(x - 3, 8.9, cz + 4.52, 15, .16, .06, acc);
    this.obj();
    // Garten
    g.box(x - 11, 0, z + 10, 9, .25, 8, 0xffffff); e.box(x - 11, .2, z + 10, 8, .09, 7, 0x37d5ff);
    g.box(x, 0, z + 10.5, 3, .07, 15, 0xfff4e2).box(x + 11, 0, z + 10.5, 5, .07, 16, 0xd6dcf0);
    for (const [px, pz, w, d] of [[x, z - 16.4, 33, .8], [x - 16.4, z, .8, 33], [x + 16.4, z, .8, 33], [x - 9.7, z + 16.4, 13, .8], [x + 5.2, z + 16.4, 5, .8], [x + 15.2, z + 16.4, 2, .8]]) { this.obj('hedge', px, pz, w, d, 1.3); g.box(px, 0, pz, w, 1.3, d, 0x35b86b); this.solid(px, 0, pz, w, 1.3, d); }
    for (const [a, c] of [[5, 4], [-14, 3.5], [5, 13]]) { this.obj('palm', x + a, z + c, .6, .6, 6); palmInto(g, x + a, z + c, .8, a > 0 ? 1 : -1); this.solid(x + a, 0, z + c, .5, 3, .5); } Geo.tag = b.S;
    // Einrichtung
    inn.box(x, .03, cz, 22, .07, 14, 0xe9dcff, 4).box(x, .06, cz + 1, 6, .07, 7, acc, 4);
    inn.box(x - 7, 0, cz + 2, 1.4, .5, 4, 0xffffff).box(x - 7.6, .5, cz + 2, .4, .6, 4, 0xffffff).box(x - 4.6, .3, cz + 2, 1.2, .15, 2, 0x44507a);
    this.solid(x - 7, 0, cz + 2, 1.4, .6, 4); this.solid(x - 4.6, 0, cz + 2, 1.2, .45, 2);
    inn.box(x + 8.6, 0, cz + 2.5, 2.6, .5, 3.4, 0x44507a).box(x + 8.6, .5, cz + 2.5, 2.4, .25, 3.2, 0xffa8d8); this.solid(x + 8.6, 0, cz + 2.5, 2.6, .75, 3.4);
    ie.box(x, 4.1, cz - 6.8, 16, .16, .1, acc);
    b.bed = { x: x + 6.6, z: cz + 2.5 };
    b.loot = [[0, -6.75], [5, -5.6], [-5, -5.6], [-9.6, -4, 1], [9.6, -5.6]].map(([a, c, turn], i) => {
      const m = makeLoot(i); m.position.set(x + a, .07, cz + c); if (turn) m.rotation.y = Math.PI / 2; b.lootRoot ??= new THREE.Group(); b.lootRoot.add(m);
      if (i) this.solid(x + a, 0, cz + c, turn ? .7 : 1.2, 1.4, turn ? 1.8 : 1);
      return { m, x: x + a + (turn ? 1.2 : 0), z: cz + c + (turn ? 0 : 1.4) };
    });
    const nt = new Geo(); for (const s of [-1, 1]) nt.box(x + s * 6.4, .9, front + .22, 5.8, 2.6, .02, 0xffb45c, 16); for (const q of [-7.4, 7.4]) nt.box(x + q, 1.3, cz - 7.22, 4.4, 1.8, .02, 0xffb45c, 32); nt.box(x - 3, 5.9, cz - 6.17, 9.8, 1.7, .02, 0xff9fd0, 32); nt.box(x - 3, 5.7, cz + 4.17, 10.8, 2, .02, 0xff9fd0, 16).pool(x, .12, front + 4, 13, 5, acc, .5).pool(x - 11, .32, z + 10, 6.5, 6, 0x19d8ff, .6);
    b.shell = group(g, e, true, nt); b.inner = group(inn, ie, false); b.inner.add(b.lootRoot); this.hang(b.lootRoot, x, 1, cz); this.scene.add(b.shell, b.inner); this.obj();
    if (b.n % 3 !== 1) this.parked.push({ type: b.n % 2 ? 'sport' : 'limo', color: [0xff2f6d, 0xffd84d, 0x7c4dff, 0xffffff, 0x19c8ff][b.n % 5], x: x + 11, z: z + 9, h: 0 });
  }
  // Einzelne Fenster, die nachts angehen
  panes(n, x, z, w, h, i) {
    const C = [0xffb45c, 0xff9fd0, 0x6fe8ff, 0xffe2a0, 0xc79bff], q = w / 5;
    for (let y = 3.25; y < h - 2; y += 4) for (let s = 0; s < 4; s++) for (let k = -2; k <= 2; k++) { if (this.r() < .42) continue; const c = C[Math.floor(this.r() * 5)], o = w / 2 + .14; if (s < 2) n.box(x + k * q, y, z + (s ? o : -o), q * .72, 1.2, .02, c, s ? 16 : 32); else n.box(x + (s > 2 ? o : -o), y, z + k * q, .02, 1.2, q * .72, c, s > 2 ? 1 : 2); }
  }
  tower(g, e, x, z, w, h, i, nt) {
    const S = this.obj('tower', x, z, w, w, h, { v: Math.round(h * 320), ys: Array.from({ length: Math.floor(h / 4) - 1 }, (_, k) => (k + 1) * 4) });
    if (nt) { this.panes(nt, x, z, w, h, i); nt.pool(x, .12, z, w * .95, w * .95, NEON[i % 5], .55); }
    g.box(x, 0, z, w, h, w, TOWER[i % 5]).box(x, h, z, w * .6, 3, w * .6, 0xffffff); this.solid(x, 0, z, w, h, w); this.solid(x, h, z, w * .6, 3, w * .6);
    for (let y = 3; y < h - 2; y += 4) g.box(x, y, z, w + .16, 1.7, w + .16, 0x86d9f7, 51);
    for (const s of [-1, 1]) { for (const k of [-1.5, -.5, .5, 1.5]) g.box(x + k * w / 5, 3, z + s * (w / 2 + .06), .34, h - 5, .14, TOWER[i % 5], 51).box(x + s * (w / 2 + .06), 3, z + k * w / 5, .14, h - 5, .34, TOWER[i % 5], 51); g.box(x, 0, z + s * w / 2, 3, 2.5, .3, 0x2b3358).box(x, .1, z + s * w / 2, 2.6, 2.3, .36, 0x5fb4d8).box(x, .1, z + s * w / 2, .1, 2.3, .42, 0x2b3358).box(x, 2.5, z + s * (w / 2 + .5), 3.8, .16, 1.3, 0xffffff); e.box(x, 2.52, z + s * (w / 2 + 1.16), 3.8, .12, .05, NEON[i % 5]); }
    if (i % 3 === 0) { g.box(x + 2, h + 3, z, .18, 6, .18, 0x56607a); e.box(x + 2, h + 9, z, .4, .4, .4, 0xff2050); } else if (i % 3 === 1) g.box(x - 2, h + 3, z + 1, 2.4, 1.4, 2.4, 0x8a93b0).box(x - 2, h + 4.4, z + 1, 1.6, .2, 1.6, 0x33405f); else g.box(x + 1, h + 3, z - 1, 2.6, 2.2, 2.6, 0xb98a68).box(x + 1, h + 5.2, z - 1, 3, .4, 3, 0x7d5b45);
    const n = NEON[i % 5]; e.box(x, h - .5, z, w + .3, .4, w + .3, n); for (const s of [-1, 1]) e.box(x + s * w / 2, 0, z + s * w / 2, .3, h, .3, n);
    this.obj(); return S;
  }
  towers(x, z) {
    const g = new Geo(), e = new Geo();
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const i = Math.floor(this.r() * 50); this.tower(g, e, x + a * 8.6, z + b * 8.6, 12 + (i % 3), 18 + this.r() * 38, i); }
    this.scene.add(group(g, e));
  }
  shop(key, x, z) {
    const [type, name, color] = SHOPS[key], b = this.register({ kind: 'shop', type, name, x, z: z + 8, w: 20, d: 12, h: 4.4, f: 1 }); b.S = this.obj('shop', x, b.z, 20, 12, 5.2, { ys: [4.4], b });
    const g = new Geo(), e = new Geo(), inn = new Geo(), ie = new Geo(), front = b.z + 6;
    this.room(b, g, inn, 0xffffff, 0xf0f6ff);
    g.box(x, 4.4, b.z, 21, .5, 13, color).box(x, 0, front + .05, 20.2, .5, .4, color);
    for (const s of [-1, 1]) g.box(x + s * 5.6, .8, front, 7, 2.3, .4, 0x9be8ff);
    e.box(x, 4.6, front + .55, 21, .18, .08, 0x19f0ff);
    const [fl, rug] = FLOOR[type] || [0xdfe6f7, 0xc3cdea]; inn.box(x, .03, b.z, 20, .07, 12, fl, 4); if (rug) inn.box(x, .06, b.z + 2, 6, .06, 7, rug, 4); inn.box(x, 0, b.z - 2.4, 7, 1.1, 1, color).box(x, 1.1, b.z - 2.4, 7.3, .12, 1.3, 0xffffff);
    ie.box(x, 3.6, b.z - 5.8, 12, .3, .1, color);
    const props = []; furnish(this, b, inn, ie, color, m => { m.traverse(q => { q.castShadow = false; }); props.push(m); this.hang(m); });
    this.solid(x, 0, b.z - 2.4, 7.3, 1.22, 1.3);
    const clerk = staticFigure(color, b.n); clerk.position.set(x, .07, b.z - 4); b.desk = { x, z: b.z - .8 };
    b.shell = group(g, e); b.inner = group(inn, ie, false); b.inner.add(clerk, ...props); this.hang(clerk); this.scene.add(b.shell, b.inner); this.shops[type] = b; const tw = [];
    const tg = new Geo(), te = new Geo(), tn = new Geo(); for (const s of [-1, 1]) tw.push(this.tower(tg, te, x + s * 9, z - 9.5, 13, 24 + this.r() * 44, b.n + s + 1, tn));
    tn.pool(x, .13, front + 3, 12, 5, color, .7); this.scene.add(group(tg, te, true, tn)); const L = [neonSign(name, color, 3.2), neonSign(['HOTEL', 'PIXEL', 'NEON', '4000', 'VOLT', 'AZUR', 'SUNSET'][b.n % 7], NEON[b.n % 5], 13, true), neonSign([tr('TRÄUM GROSS'), 'PIXEL COLA', tr('FLIEG HEUTE'), 'NEON TV', tr('BESSER ALS 3999')][b.n % 5], NEON[(b.n + 2) % 5], 3.4)];
    L[0].position.set(x, 7.3, front + .5); L[1].position.set(x + 9 + (b.n % 2 ? 7.2 : -7.2) - 0, 13, z - 2.7); L[2].position.set(x - 9, 15, z - 2.7); this.scene.add(...L); b.sign = L[0]; [b.S, tw[1], tw[0]].forEach((S, i) => { Geo.tag = S; this.hang(L[i]); }); this.obj();
    if (type === 'police') this.parked.push({ type: 'police', color: 0xffffff, x: x + 14, z: z + 8, h: 0 });
    if (type === 'dealer') { this.parked.push({ type: 'city', color: 0x37c8ff, x: x - 14, z: z + 8, h: 0 }); }
    if (type === 'workshop') this.parked.push({ type: 'van', color: 0xff8a1f, x: x + 14, z: z + 8, h: 0 });
  }
  plaza(x, z) {
    const g = new Geo(), e = new Geo();
    this.obj('fountain', x, z, 9, 9, 7); g.box(x, 0, z, 9, .7, 9, 0xffffff).box(x, .7, z, 1.6, 4, 1.6, 0xffffff); e.box(x, .66, z, 8, .1, 8, 0x0c6f96).box(x, 4.7, z, 2.4, 2.4, 2.4, 0x0fa0c0).box(x, 3.4, z, 2.4, .3, 2.4, 0xff3df2);
    this.solid(x, 0, z, 9, .7, 9); this.solid(x, 0, z, 1.6, 7, 1.6);
    for (const a of [-1, 1]) for (const b of [-1, 1]) { this.obj('palm', x + a * 13, z + b * 13, .6, .6, 7); palmInto(g, x + a * 13, z + b * 13, 1, a, e); this.solid(x + a * 13, 0, z + b * 13, .6, 3, .6); this.obj('bench', x + a * 8, z + b * 13, 3, .9, .6); g.box(x + a * 8, .4, z + b * 13, 3, .2, .9, 0xffb35c).box(x + a * 8, 0, z + b * 13, 2.4, .4, .5, 0x4a567c); this.solid(x + a * 8, 0, z + b * 13, 3, .6, .9); }
    this.obj();
    this.scene.add(group(g, e)); this.parked.push({ type: 'bike', color: 0xffc400, x: x + 16, z: z + 4, h: 0, free: true }, { type: 'city', color: 0x37ff9f, x: x - 16, z: z + 4, h: 0, free: true });
  }
  park(x, z) {
    const g = new Geo(), e = new Geo();
    g.box(x, .03, z, 34, .07, 34, 0x6fdc7f, 4).box(x + 5, .05, z - 4, 12, .08, 9, 0xfff0c9, 4); e.box(x + 5, .06, z - 4, 10.5, .1, 7.5, 0x37d5ff, 4);
    for (const [a, b] of [[-12, -12], [-13, 2], [-10, 12], [0, 13], [12, 12], [14, 4], [-3, -13], [-5, -3]]) { this.obj('tree', x + a, z + b, .6, .6, 4.3); treeInto(g, x + a, z + b, 1 + ((a + 20) % 3) * .15, a % 2 ? 0x4cd97b : 0xff9ad5); this.solid(x + a, 0, z + b, .6, 3, .6); }
    this.obj(); this.scene.add(group(g, e)); this.parks.push({ x, z });
  }

  // --- veränderliche Welt ---
  setLevel(key, level) { const b = this.poor[key]; if (!b || (this.levels[key] || 0) === level) return; if (level) this.levels[key] = level; else delete this.levels[key]; this.drawPoor(b, level); }
  setOwner(h, o) { const b = this.byId[h]; if (!b || b.kind === 'shop') return; if (o) this.owners[h] = o; else delete this.owners[h]; if (b.resident) b.resident.visible = !o; }
  pieceColliders(p) {
    const out = [];
    for (const [x, y, z, w, h, d, , solid] of pieceBoxes(p.t, p.c)) if (solid) { const [a, b] = rotXZ(x, z, p.r); out.push(Colliders.box(p.x + a, p.y + y, p.z + b, p.r % 2 ? d : w, h, p.r % 2 ? w : d)); }
    return out;
  }
  addPiece(p) {
    if (this.builds.has(p.id)) return;
    const m = makePiece(p.t, p.c), cs = this.pieceColliders(p); m.position.set(p.x, p.y, p.z); m.rotation.y = p.r * Math.PI / 2;
    const q = PIECES[p.t], S = makeThing('p' + p.id, 'piece', { x: p.x, z: p.z, w: q.w, d: q.d, h: p.y + q.h, v: q.cost, p, mesh: m, solids: cs, cols: [p.c, 0xf4f7ff] });
    cs.forEach(c => { c.piece = p.id; c.S = S; this.col.add(c); }); this.scene.add(m); this.builds.set(p.id, { p, m, cs, S }); this.things.set(S.id, S);
  }
  removePiece(id) { const b = this.builds.get(id); if (!b) return null; b.cs.forEach(c => this.col.remove(c)); dispose(b.m); b.S.gone = true; this.things.delete(b.S.id); this.builds.delete(id); return b.p; }
  takeLoot(h, i, now) { const l = this.byId[h]?.loot?.[i]; if (!l || !l.m.visible) return false; l.m.visible = false; this.taken.set(`${h}:${i}`, now + 240); return true; }
  update(px, py, pz, now) {
    const inside = this.inside(px, py, pz);
    for (const b of this.buildings) { b.inner.visible = Math.abs(b.x - px) + Math.abs(b.z - pz) < 60; b.shell.visible = b !== inside; if (b.sign) b.sign.material.opacity = b === inside ? 0 : 1; }
    for (const [k, t] of this.taken) if (now > t) { const [h, i] = k.split(':'); this.byId[h].loot[i].m.visible = true; this.taken.delete(k); }
    return inside;
  }
  inside(x, y, z) { if (y < 3.3) for (const b of this.buildings) if (!b.S.razed && Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2) return b; return null; }
  apply(state) {
    [...this.builds.keys()].forEach(id => this.removePiece(id)); state.builds.forEach(p => this.addPiece(p));
    for (const b of this.buildings) if (b.kind !== 'shop') this.setOwner(b.id, state.owners[b.id] || null);
    for (const k of Object.keys(this.poor)) this.setLevel(k, state.levels[k] || 0);
  }
  state() { return { builds: [...this.builds.values()].map(b => b.p), owners: { ...this.owners }, levels: { ...this.levels } }; }
}
export const canBuildAt = (t, x, z, r) => {
  const p = PIECES[t], w = (r % 2 ? p.d : p.w) / 2, d = (r % 2 ? p.w : p.d) / 2;
  for (let i = 0; i <= COLS; i++) if (Math.abs(x - roadX(i)) < ROAD / 2 + w && Math.abs(z) < 131 + d) return false;
  for (let j = 0; j <= ROWS; j++) if (Math.abs(z - roadZ(j)) < ROAD / 2 + d && Math.abs(x) < 231 + w) return false;
  const inn = (a, b) => isLand(a, b) && (z < 186 || z > 286); if (z > 128 && z < 152) return false; return inn(x - w, z - d) && inn(x + w, z + d) && inn(x - w, z + d) && inn(x + w, z - d) && Math.hypot(x - 40, z - 340) > 24 && Math.hypot(x + 25, z - 380) > 24;
};
