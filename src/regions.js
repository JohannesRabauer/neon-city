// Die neuen Gebiete: Kristallberge, Nova Airport, Smaragddschungel und Vulkaninsel, dazu Hochbrücken und der Meeresgrund.
import { tr } from './i18n.js';
import * as THREE from 'three';
import { Colliders } from './physics.js';
import { Geo, group, palmInto, neonSign } from './models.js';
import { planeInto, tankInto, mushroom, pineInto, jungleInto, lodgeDetail, snowman, crateInto, flowers } from './detail.js';
import { JUMPS, PLACES } from './data.js';
import { BRIDGES, BW, TERRACES, SLOPES, LAVA, ICE, FLOOR, SEA, rng, isLand, terrain, bridgeAt } from './logic.js';

const NEON = [0xff3df2, 0x19f0ff, 0xffd84d, 0x37ff9f, 0xff5c3a, 0x9b5cff], STONE = 0xb7a98a, MOSS = 0x7fae62;
const step = (d, u, v) => [[v, u], [u, v], [v, -u], [-u, v]][d]; // u = in Fahrtrichtung, v = quer

// Schiefe Ebene mit Brüstung. Die Brüstung besteht aus Stufen, damit die einfache Kollision genügt.
function slope(w, g, e, [x, z, d, W, l, y0, h], top, side, neon) {
  w.col.add(Colliders.ramp(x, z, d, W, l, h, y0)); const yaw = d * Math.PI / 2, a = Math.atan2(h, l), L = Math.hypot(h, l); g.tilt(x, y0 + h / 2 - .15, z, W, .3, L, top, yaw, -a);
  const n = Math.max(2, Math.round(l / 5)); for (let i = 0; i < n; i++) { const u = (i + .5) / n * l - l / 2, H = h * (i + 1) / n; for (const s of [-1, 1]) { const [a, b] = step(d, u, s * (W / 2 + .3)); g.box(x + a, y0, z + b, d % 2 ? l / n : .7, H + .6, d % 2 ? .7 : l / n, side); w.solid(x + a, y0, z + b, d % 2 ? l / n : .7, H + .6, d % 2 ? .7 : l / n); } }
  for (const s of [-1, 1]) { const [a, b] = step(d, 0, s * (W / 2 - .4)); e.tilt(x + a, y0 + h / 2 + .03, z + b, .22, .08, L, neon, yaw, -Math.atan2(h, l)); }
}
function terraces(w, g, from, to, cols, cap) { for (const [x0, x1, z0, z1, y] of TERRACES.slice(from, to)) { const W = x1 - x0, D = z1 - z0, X = (x0 + x1) / 2, Z = (z0 + z1) / 2, c = cols[from++ % cols.length]; g.box(X, -.4, Z, W, y + .4, D, c); if (cap) g.box(X, y - .5, Z, W + .7, .52, D + .7, cap); w.solid(X, -1, Z, W, y + 1, D); } }
// Felsbrocken an den Kanten, damit die Stufen nicht wie Kisten aussehen
function crags(g, r, from, to, cols, snow) {
  for (const [x0, x1, z0, z1, y] of TERRACES.slice(from, to)) { const y0 = Math.max(0, y - 9), run = (n, f) => { for (let i = 0; i < n; i++) { const [x, z] = f((i + r()) / n); if (SLOPES.some(s => Math.hypot(s[0] - x, s[1] - z) < s[3] / 2 + s[4] / 2 + 3)) continue; const h = (y - y0) * (.5 + r() * .55), q = 2.6 + r() * 3.4; g.tilt(x, y0 + h / 2 - .3, z, q, h, q, cols[Math.floor(r() * cols.length)], r() * 3, (r() - .5) * .25, (r() - .5) * .25); if (snow && r() < .6) g.tilt(x, y0 + h - .1, z, q * .9, .5, q * .9, snow, r() * 3, (r() - .5) * .2); } }; const nx = Math.ceil((x1 - x0) / 6), nz = Math.ceil((z1 - z0) / 6); run(nx, t => [x0 + t * (x1 - x0), z0]); run(nx, t => [x0 + t * (x1 - x0), z1]); run(nz, t => [x0, z0 + t * (z1 - z0)]); run(nz, t => [x1, z0 + t * (z1 - z0)]); }
}
function pine(w, g, x, y, z, s, snow = true) { w.obj('tree', x, z, .6, .6, 5 * s); pineInto(g, x, y, z, s, snow); w.solid(x, y, z, .7 * s, 3.4 * s, .7 * s); w.obj(); }
function jungleTree(w, g, x, z, s, c) { w.obj('tree', x, z, 1, 1, 9 * s); jungleInto(g, x, z, s, c); w.solid(x, 0, z, 1.2 * s, 6 * s, 1.2 * s); w.obj(); }
function lodge(w, g, e, n, x, z, W, D, h, wall, roof, i) {
  w.obj('lodge', x, z, W, D, h + 3, { ys: [h] }); g.box(x, 0, z, W, h, D, wall).gable(x, h, z, W + 1.4, 3, D + 1.6, roof); lodgeDetail(g, e, x, z, W, D, h, wall, roof === 0xdde6f6);
  for (const s of [-1, 1]) { g.box(x + s * W / 2, 1.1, z, .5, 1.5, 2.2, 0x9be8ff); n.box(x + s * W * .28, 1.15, z + D / 2 + .25, 1.8, 1.4, .02, 0xffb45c, 16); } g.as('rock').box(x - W * .3, h + .4, z - D * .2, 1.1, 3.2, 1.1, 0x9a94a0).as('fine').cyl(x - W * .3, h + 3.6, z - D * .2, .28, .34, .5, 0xb8745c, 8).as(); e.box(x, h - .1, z + D / 2 + .75, W + 1.4, .12, .12, NEON[i % 6]); n.pool(x, .13, z + D / 2 + 2, 6, 3.4, 0xffb45c, .7); w.solid(x, 0, z, W, h + 1.2, D); w.obj();
}
function sign(w, text, c, s, x, y, z, yaw = 0) { const m = neonSign(text, c, s); m.position.set(x, y, z); m.rotation.y = yaw; w.scene.add(m); return m; }
function part(w, far, f) { const g = new Geo(), e = new Geo(), n = new Geo(); f(g, e, n); const o = group(g, e, true, n); w.scene.add(o); w.far.push({ o, ...far }); return o; }

export function buildRegions(w) {
  w.far = []; const r = rng(4242);
  bridges(w); peaks(w, r); airport(w, r); jungle(w, r); volcano(w, r); seabed(w, r);
  // Schanzen in den neuen Gebieten
  part(w, { x: 0, z: 0, R: 1e9 }, (g, e) => { for (const [x, z, d, W, l, h, y0] of JUMPS) { slope(w, g, e, [x, z, d, W, l, y0, h], 0xff5ca8, 0x4a3a80, 0x19f0ff); const [a, b] = step(d, l / 2 - .2, 0); g.box(x + a, y0, z + b, d % 2 ? .3 : W, h - .3, d % 2 ? W : .3, 0x4a3a80); w.solid(x + a, y0, z + b, d % 2 ? .3 : W, h - 1.3, d % 2 ? W : .3); } });
  w.obj();
}
function bridges(w) {
  for (const b of BRIDGES) part(w, { x: b.ax === 'x' ? (b.a + b.b) / 2 : b.c, z: b.ax === 'x' ? b.c : (b.a + b.b) / 2, R: 620 }, (g, e, n) => {
    const X = b.ax === 'x', L = b.b - b.a, deck = L - 2 * b.r, mid = (b.a + b.b) / 2, at = u => (X ? [u, b.c] : [b.c, u]), box = (G, u, y, l, wd, h, c, v = 0) => { const [x, z] = at(u); G.box(x + (X ? 0 : v), y, z + (X ? v : 0), X ? l : wd, h, X ? wd : l, c); };
    slope(w, g, e, [...at(b.a + b.r / 2), X ? 1 : 0, BW, b.r, 0, b.h], 0x565f86, 0xdfe4ff, 0x19f0ff); slope(w, g, e, [...at(b.b - b.r / 2), X ? 3 : 2, BW, b.r, 0, b.h], 0x565f86, 0xdfe4ff, 0xff3df2);
    box(g, mid, b.h - .8, deck, BW, .8, 0x565f86); { const [x, z] = at(mid); w.solid(x, b.h - .8, z, X ? deck : BW, .8, X ? BW : deck); }
    for (const s of [-1, 1]) { const v = s * (BW / 2 + .1); box(g, mid, b.h, deck, .4, .9, 0xffffff, v); box(e, mid, b.h + .92, deck, .44, .12, s > 0 ? 0xff3df2 : 0x19f0ff, v); const [x, z] = at(mid); w.solid(x + (X ? 0 : v), b.h, z + (X ? v : 0), X ? deck : .5, 1.2, X ? .5 : deck); }
    for (let u = b.a + 6; u < b.b - 4; u += 8) { const y = bridgeAt(...at(u)); if (u > b.a + b.r && u < b.b - b.r) box(e, u, y + .01, 3, .22, .04, 0xffffff); }
    for (let u = b.a + b.r; u <= b.b - b.r + 1; u += Math.max(12, deck / 2)) for (const s of [-1, 1]) { const v = s * (BW / 2 + 1); box(g, u, FLOOR, 1.6, 1.4, b.h - FLOOR + 14, 0xffffff, v); box(e, u, 1, .3, .2, b.h + 12, 0xff3df2, v + s * .75); const [x, z] = at(u); n.pool(x, b.h + .06, z, 9, 9, s > 0 ? 0xff3df2 : 0x19f0ff, .5); }
  });
}
// --- Kristallberge ---
function peaks(w, r) {
  part(w, { x: 0, z: -375, R: 640 }, (g, e, n) => {
    g.box(0, FLOOR - 1, -377.5, 400, 8 - .01, 305, 0xd9e6f7).box(0, -.02, -377.5, 396, .05, 301, 0xdde6f6, 4); terraces(w, g, 0, 4, [0x8d8bb8, 0x7f82b4, 0x9290c4, 0x8386bd], 0xdde6f6); terraces(w, g, 15, 18, [0x8d8bb8, 0x7f82b4, 0x9290c4], 0xdde6f6); crags(g, r, 0, 4, [0x8d8bb8, 0x7a7cad, 0xa3a1cf, 0x6f74a8], 0xffffff);
    for (const s of SLOPES.slice(0, 4)) slope(w, g, e, s, 0x68709c, 0xe6ecff, 0x19f0ff);
    // Straße: Brückenkopf, Dorfplatz, Auffahrt
    g.box(-25, .02, -240, 12, .05, 30, 0x565f86, 4).box(-42, .025, -250, 46, .05, 11, 0x565f86, 4).box(40, .03, -252, 118, .05, 10, 0x565f86, 4); g.box(20, 8.01, -307, 160, .05, 12, 0x68709c, 4).box(35, 16.01, -342, 118, .05, 10, 0x68709c, 4).box(5, 24.01, -377, 64, .05, 10, 0x68709c, 4);
    // Zugefrorener See: rutschig
    const [a, b, c, d] = ICE; g.box((a + b) / 2, .02, (c + d) / 2, b - a, .06, d - c, 0xa9e6ff, 4); e.box((a + b) / 2, .02, c, b - a, .1, .2, 0x19f0ff).box((a + b) / 2, .02, d, b - a, .1, .2, 0x19f0ff).box(a, .02, (c + d) / 2, .2, .1, d - c, 0x19f0ff).box(b, .02, (c + d) / 2, .2, .1, d - c, 0x19f0ff); for (let i = 0; i < 16; i++) g.tilt(a + 8 + r() * (b - a - 16), .06, c + 5 + r() * (d - c - 10), 5 + r() * 9, .06, .12, 0xffffff, r() * 3);
    // Skidorf
    [[-160, -262, 13, 10], [-138, -240, 11, 9], [-112, -262, 14, 10], [-86, -238, 11, 9], [-178, -236, 11, 9]].forEach(([x, z, W, D], i) => lodge(w, g, e, n, x, z, W, D, 4.2, [0xb98a5a, 0xc99b68, 0xa67a4c][i % 3], 0xdde6f6, i));
    // Bäume, Kristalle, Schneemänner
    const road = (x, z) => (Math.abs(z + 251) < 13 && x > -72 && x < 104) || (Math.abs(x + 25) < 12 && z > -260), busy = [...Object.values(PLACES), [60, -432]];
    for (let i = 0, k = 0; i < 900 && k < 125; i++) { const x = -192 + r() * 384, z = -524 + r() * 292, y = terrain(x, z), q = 2; if (road(x, z) || (x > a - 5 && x < b + 5 && z > c - 5 && z < d + 5) || [[q, 0], [-q, 0], [0, q], [0, -q]].some(o => Math.abs(terrain(x + o[0], z + o[1]) - y) > .1) || busy.some(p => Math.hypot(p[0] - x, p[1] - z) < 9) || SLOPES.some(s => Math.hypot(s[0] - x, s[1] - z) < 26) || JUMPS.some(s => Math.hypot(s[0] - x, s[1] - z) < 24) || (y > 1 && [307, 342, 377].some(v => Math.abs(z + v) < 8)) || w.col.query(x - 2, z - 2, x + 2, z + 2).some(o => o.y1 > y + .4 && o.y0 < y + 4)) continue; k++; busy.push([x, z]);
      if (k % 5) pine(w, g, x, y, z, .8 + r() * .8); else { const h = 2.4 + r() * 4, C = [0x19f0ff, 0xb48cff, 0x8ff0ff][k % 3]; w.obj('crystal', x, z, 1.4, 1.4, h); e.tilt(x, y + h / 2, z, .9, h, .9, C, r() * 3, .15, .1).tilt(x + .8, y + h * .3, z + .4, .55, h * .6, .55, C, r() * 3, -.25, -.35).tilt(x - .7, y + h * .26, z - .3, .5, h * .5, .5, C, r() * 3, .3, .3); w.solid(x, y, z, 1.6, h, 1.6); n.pool(x, y + .1, z, 6, 6, C, .8); w.obj(); } }
    for (const [x, z] of [[-124, -249.5], [-74, -262], [-150, -273], [30, -262], [-12, -262], [66, -243]]) { w.obj('junk', x, z, 1.4, 1.4, 2.7); snowman(g, x, z); w.solid(x, 0, z, 1.1, 2.4, 1.1); w.obj(); }
    // Gipfel: Sternwarte und Fahne
    g.as('slab').cyl(24, 32, -446, 8.4, 8.2, 3.4, 0xe6ecff, 26).as('fine').cyl(24, 35.4, -446, 6.8, 6.8, .8, 0xffffff, 26).ball(24, 36.2, -446, 6.4, 5.2, 6.4, 0xf4f7ff, 24, 10, 0, true); { const S = g.p.length / 3; g.as('none').box(24, 36.4, -440.4, 2.3, 4.6, .5, 0x2b3358).as('fine').cyl(24, 38.6, -438.4, .95, .95, 4.6, 0xffffff, 16, 'z').cyl(24, 38.6, -436.6, 1.1, 1.1, .5, 0x44507a, 16, 'z').cyl(24, 38.6, -439.4, 1.05, 1.05, .4, 0xff5c9a, 16, 'z').turn(S, 24, 36.2, -446, -.45); } for (let k = 0; k < 9; k++) g.as('glass').cyl(24 + Math.sin((k - 4) * .5) * 8.32, 33.8, -446 + Math.cos((k - 4) * .5) * 8.32, .5, .5, .25, 0x86d9f7, 12, 'z'); g.as(); e.cyl(24, 35.1, -446, 8.45, 8.45, .25, 0x19f0ff, 26, 'y', 0); w.solid(24, 32, -446, 16, 9, 16); n.pool(24, 32.1, -432, 14, 9, 0x19f0ff, .8);
    for (let i = 0; i < 8; i++) { const x = -40 + i * 12; e.box(x, 24.02, -361, .5, .8, .5, NEON[i % 6]); }
    sign(w, tr('KRISTALLBERGE'), 0x19f0ff, 5, -25, 9.6, -231).position.y = 11; for (const s of [-1, 1]) { g.box(-25 + s * 11, 0, -231, .8, 9.4, .8, 0xffffff); w.solid(-25 + s * 11, 0, -231, .8, 9, .8); }
    sign(w, tr('GIPFEL 32 M'), 0xff3df2, 2.6, 30, 35.2, -394.5);
  });
  w.parked.push({ type: 'buggy', color: 0x19f0ff, x: -50, z: -238, h: Math.PI, free: true }, { type: 'bike', color: 0xff3df2, x: -6, z: -238, h: Math.PI, free: true }, { type: 'flyer', color: 0x19c8ff, x: 0, z: -430, h: 0, y: 32 });
}
// --- Nova Airport ---
function airport(w, r) {
  part(w, { x: 486, z: 0, R: 640 }, (g, e, n) => {
    g.box(486, FLOOR - 1, 0, 308, 8 - .02, 340, 0x8fd08a).box(420, 0, 0, 150, .05, 320, 0x646e98, 4); // Vorfeld
    g.box(560, .01, 0, 46, .06, 326, 0x3f4870, 4); for (let z = -150; z <= 150; z += 12) g.box(560, .05, z, 1, .05, 6.5, 0xffffff, 4); for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) g.box(560 + s * (4 + i * 3.4), .05, s * 156, 1.6, .05, 9, 0xffffff, 4); for (let z = -160; z <= 160; z += 10) e.box(560 + s * 22.4, .05, z, .5, .35, .5, z % 20 ? 0x19f0ff : 0xffffff); g.box(516, .02, s * 118, 44, .05, 18, 0x4b5482, 4); for (let x = 498; x < 538; x += 7) e.box(x, .06, s * 118, 3, .04, .3, 0xffd84d, 4); }
    // Bodenlinien und Parkbuchten
    for (let i = 0; i < 4; i++) { const z = -96 + i * 40; e.box(470, .06, z, 40, .03, .3, 0xffd84d, 4).box(452, .06, z, .3, .03, 24, 0xffd84d, 4); }
    // Terminal
    w.obj('terminal', 366, 86, 30, 96, 11, { ys: [5.5] }); g.box(366, 0, 86, 30, 10, 96, 0xf4f7ff).box(366, 10, 86, 34, 1, 100, 0x5a6ae0).box(366, 1, 86, 30.3, 3.4, 92, 0x86d9f7, 51).box(366, 6, 86, 30.3, 3, 92, 0x86d9f7, 51); for (let z = 42; z <= 130; z += 8) g.box(366, 0, z, 31, 10, .7, 0xffffff, 51); e.box(366, 10.5, 86, 34.3, .3, 100.3, 0x19f0ff).box(366, 5, 86, 30.5, .22, 96.4, 0xff3df2); for (let z = 46; z < 130; z += 8) for (const s of [-1, 1]) n.box(366 + s * 15.25, 1.4, z, .02, 2.8, 6, z % 16 ? 0xffc98a : 0x6fe8ff, s > 0 ? 1 : 2); n.pool(387, .12, 86, 12, 48, 0x19f0ff, .6).pool(345, .12, 86, 10, 48, 0xff3df2, .5); w.solid(366, 0, 86, 30, 11, 96); for (const z of [56, 86, 116]) { g.as('screen').ball(366, 11, z, 9, 4.5, 11, 0x86d9f7, 18, 7, 0, true).as(); e.cyl(366, 11, z, 9.6, 9.6, .2, 0xff3df2, 20, 'y', 0); } for (let z = 46; z <= 126; z += 16) for (const s of [-1, 1]) { g.as('slab').cyl(366 + s * 17.4, 0, z + 4, .9, 1.1, .6, 0xdfe4ee, 12); flowers(g, 366 + s * 17.4, .6, z + 4, 1.8, 1.8, 8); } { const s = sign(w, 'NOVA AIRPORT', 0x19f0ff, 7, 348.6, 15, 86, -Math.PI / 2); w.hang(s); const q = sign(w, 'NOVA AIRPORT', 0xff3df2, 7, 383.4, 15, 86, Math.PI / 2); w.hang(q); } w.obj();
    // Tower
    w.obj('ctower', 372, -28, 9, 9, 34, { ys: Array.from({ length: 7 }, (_, i) => 4 + i * 4) }); g.as('slab'); for (let k = 0; k < 6; k++) g.ring(372, k * 4, -28, 3.6 - k * .12, .7, k === 5 ? 5 : 4, k % 2 ? 0xff7a5c : 0xffffff, 14); g.as('fine').cyl(372, 25, -28, 3.4, 5.6, 1, 0x5a6ae0, 18).as('glass').cyl(372, 26, -28, 4.6, 5.5, 4, 0x9be8ff, 18).as('fine').cyl(372, 30, -28, 6, 5.4, .9, 0xffffff, 18).ball(372, 30.9, -28, 2, 1.6, 2, 0xffffff, 14, 6, 0, true).cyl(372, 32, -28, .08, .16, 5.6, 0x44507a, 6); for (let k = 0; k < 9; k++) { const a = k * .698; g.tilt(372 + Math.sin(a) * 5.1, 28, -28 + Math.cos(a) * 5.1, .16, 4.1, .16, 0xffffff, a, .22); } g.as().box(372, 0, -24.5, 1.6, 2.5, .4, 0x2b3358); for (let y = 4; y < 25; y += 4) e.cyl(372, y, -28, 3.72 - y * .03, 3.72 - y * .03, .2, y % 8 ? 0x19f0ff : 0xff3df2, 18, 'y', 0); e.ball(372, 37.8, -28, .5, .5, .5, 0xff2050, 9, 6).cyl(372, 25.8, -28, 5.64, 5.64, .25, 0xffd84d, 18, 'y', 0); w.solid(372, 0, -28, 7, 25, 7); w.solid(372, 25, -28, 11, 6, 11); w.obj();
    // Hangars: vorne offen, man kann hineinfahren
    [-140, -104, -68].forEach((z, i) => { const x = 372, W = 34, D = 26, H = 10, c = [0xffb35c, 0x6fe3c1, 0xb79bff][i]; w.obj('hangar', x, z, W, D, H + 4, { ys: [5] }); for (const s of [-1, 1]) { g.box(x, 0, z + s * D / 2, W, H, .5, c); w.solid(x, 0, z + s * D / 2, W, H, .5); } g.box(x - W / 2, 0, z, .5, H, D, c).gable(x, H, z, W + 1, 2.3, D + 1.4, 0xf4f7ff); w.solid(x - W / 2, 0, z, .5, H, D); w.solid(x, H, z, W, .6, D); g.box(x, .04, z, W, .05, D, 0x8a93b0, 4); e.box(x + W / 2, H - .5, z, .3, .4, D, NEON[i]).box(x, H - .4, z, .3, .2, D - 2, 0xffffff); n.pool(x + W / 2 + 6, .13, z, 9, 11, NEON[i], .7); const s = sign(w, `HANGAR ${i + 1}`, NEON[i], 3, x + W / 2 + .9, H + 1.2, z, Math.PI / 2); w.hang(s); w.obj(); });
    // Flugzeuge
    [[474, -96, 0xff5ca8], [474, -56, 0x37c8ff], [474, -16, 0xffd84d], [474, 24, 0x37e09a]].forEach(([x, z, c], i) => { w.obj('plane', x, z, 32, 30, 10, { ys: [] }); planeInto(g, e, x, z, c, i); w.solid(x, .4, z, 27, 4.8, 3.6); w.solid(x + 1, 2.2, z, 5, .6, 29); w.solid(x - 12, 4.8, z, 3.4, 5, .6); n.pool(x, .13, z, 14, 9, c, .5); w.obj(); });
    // Tanklager: geht hoch
    for (let i = 0; i < 6; i++) { const x = 606 + (i % 2) * 14, z = -120 + (i >> 1) * 16; w.obj('tank', x, z, 7, 7, 6); tankInto(g, e, x, z, 3, 5.6, i); w.solid(x, 0, z, 6, 5.8, 6); w.obj(); }
    for (let i = 0; i < 9; i++) { const x = 600 + (i % 3) * 9, z = 60 + (i / 3 | 0) * 9; w.obj('crate', x, z, 6, 6, 3, { ys: [] }); crateInto(g, x, 0, z, 5.6, 2.8, 5.6, [0xd9708f, 0x5a90b8, 0xe0b04a, 0x4fa89a, 0xd9805a][i % 5], i); w.solid(x, 0, z, 5.6, 2.8, 5.6); w.obj(); }
    for (let z = -150; z <= 150; z += 25) for (const x of [398, 536]) { if (x === 398 && Math.abs(z - 25) < 12) continue; w.obj('lamp', x, z, .5, .5, 7); g.as('fine').cyl(x, 0, z, .24, .1, 7, 0x4a567c, 8).cyl(x, 7.2, z, .95, .3, .3, 0x4a567c, 12).as(); e.cyl(x, 7.02, z, .8, .8, .18, 0xffffff, 12); w.solid(x, 0, z, .3, 7, .3); n.pool(x, .11, z, 9, 9, 0xbfe6ff, .6); w.obj(); }
    for (let i = 0; i < 22; i++) { const x = i < 11 ? 340 : 632, z = -160 + (i % 11) * 32; if (x === 340 && Math.abs(z - 25) < 14) continue; w.obj('palm', x, z, .6, .6, 7); palmInto(g, x, z, 1, i % 2 ? 1 : -1, e); w.solid(x, 0, z, .6, 5, .6); w.obj(); }
  });
  w.parked.push({ type: 'flyer', color: 0xff3df2, x: 372, z: -140, h: Math.PI / 2, free: true }, { type: 'flyer', color: 0x37ff9f, x: 372, z: -104, h: Math.PI / 2 }, { type: 'truck', color: 0xffd84d, x: 372, z: -68, h: Math.PI / 2 }, { type: 'hyper', color: 0x19f0ff, x: 552, z: 152, h: Math.PI, free: true }, { type: 'sport', color: 0xff5c3a, x: 568, z: 152, h: Math.PI, free: true }, { type: 'jet', color: 0xffd84d, x: 323, z: 90, h: 0, free: true });
}
// --- Smaragddschungel ---
function jungle(w, r) {
  part(w, { x: -487, z: 20, R: 640 }, (g, e, n) => {
    for (const [a, b, c, d] of [[-640, -334, -150, 60], [-640, -560, 60, 190], [-480, -334, 60, 190]]) { g.box((a + b) / 2, FLOOR - 1, (c + d) / 2, b - a, 8 - .03, d - c, 0xe7d3a0).box((a + b) / 2, -.03, (c + d) / 2, b - a - 7, .06, d - c - 7, 0x57b868, 4); }
    g.box(-505, -.02, 50, 160, .06, 26, 0x57b868, 4);
    // Wege aus alten Steinplatten
    for (let x = -338; x > -500; x -= 4.6) g.tilt(x, .06, -25 + Math.sin(x * .05) * 3, 4, .08, 9, x % 3 ? STONE : 0xa3957a, .04); for (let z = -18; z < 130; z += 4.6) g.tilt(-420, .06, z, 7, .08, 4, z % 3 ? STONE : 0xa3957a, .05); for (let x = -424; x > -500; x -= 4.6) g.tilt(x, .07, 44, 4, .08, 7, STONE, -.05);
    // Stufentempel
    terraces(w, g, 4, 9, [STONE, 0xa99b7d, 0xc4b594, 0x9d8f72]); for (const s of SLOPES.slice(4, 9)) slope(w, g, e, s, 0xd8caa6, 0x9d8f72, 0x37ff9f); for (const [x0, x1, z0, z1, y] of TERRACES.slice(4, 8)) { g.box((x0 + x1) / 2, y - .7, (z0 + z1) / 2, x1 - x0 + .6, .7, z1 - z0 + .6, MOSS, 51); for (const a of [x0 + 1.4, x1 - 1.4]) for (const b of [z0 + 1.4, z1 - 1.4]) { g.as('rock').cyl(a, y, b, .75, .5, 1.1, 0x9d8f72, 9).cyl(a, y + 1.1, b, .5, .95, .5, 0xb7a98a, 11).as(); e.cyl(a, y + 1.55, b, .7, .1, .95, 0xff9a3c, 7); n.pool(a, y + .08, b, 5, 5, 0xff9a3c, .7); } } for (let i = 0; i < 26; i++) { const t = TERRACES[4 + i % 4], a = r(); g.box(t[0] + a * (t[1] - t[0]), Math.max(.1, t[4] - 3.6), i % 2 ? t[2] - .1 : t[3] + .1, .6 + r(), 3 + r(), .2, MOSS); }
    // Tempelhalle auf der Spitze: Säulen und schwebender Kristall
    for (const a of [-1, 1]) for (const b of [-1, 1]) { g.as('rock').cyl(-500 + a * 9, 16.5, -10 + b * 10, .95, .8, 6, 0xd8caa6, 12).cyl(-500 + a * 9, 16, -10 + b * 10, 1.3, 1.1, .5, STONE, 12).cyl(-500 + a * 9, 22.5, -10 + b * 10, .9, 1.35, .5, STONE, 12).as(); w.solid(-500 + a * 9, 16, -10 + b * 10, 2, 7, 2); } g.box(-500, 23, -10, 22, 1.4, 24, STONE).box(-500, 24.4, -10, 14, 1.4, 16, 0xd8caa6); w.solid(-500, 23, -10, 22, 2.8, 24); g.box(-500, 16, -10, 3, 1.4, 3, 0x9d8f72); w.solid(-500, 16, -10, 3, 1.4, 3); n.pool(-500, 16.1, -10, 10, 10, 0x37ff9f, 1);
    // Wasserfall in die Lagune
    { const t = TERRACES[8], X = (t[0] + t[1]) / 2; e.box(X, SEA, t[3] + .3, 11, t[4] - SEA, .4, 0x2aa8e0); g.box(X, t[4] - .02, 49, 11, .1, 21, 0x55c8f0, 4); crags(g, r, 8, 9, [0x8f8a78, 0x7c7867, 0xa09a86]); w.falls = { x: X, z: t[3] + .8, y: t[4] }; n.pool(X, t[4] + .06, 50, 10, 9, 0x19f0ff, .8); }
    // Dorf auf Stelzen
    [[-392, 96], [-370, 120], [-448, 104], [-450, 140], [-396, 150], [-360, 160]].forEach(([x, z], i) => lodge(w, g, e, n, x, z, 9, 8, 3.4, [0xc99b68, 0xb98a5a][i % 2], 0xd9b85a, i));
    // Totems
    [[-410, -34], [-410, -16], [-444, -34], [-444, -16], [-488, 50], [-512, 28]].forEach(([x, z], i) => { if (terrain(x, z)) return; w.obj('post', x, z, 1.8, 1.8, 7); for (let k = 0; k < 3; k++) { const tc = [0xff8a5c, 0x37c8ff, 0xffd84d, 0x6fe3c1, 0xb79bff][(i + k * 2) % 5], tr0 = 1 - k * .1, Y = k * 2.1; g.as('wood').cyl(x, Y, z, tr0, tr0 * .94, 2, tc, 12).cyl(x, Y + 1.95, z, tr0 * 1.05, tr0 * 1.05, .18, 0x7b5636, 12).ball(x, Y + .95, z + tr0, .2, .26, .24, 0x9d6a43, 8, 5).rbox(x, Y + .35, z + tr0 * .95, .95, .26, .2, 0x5b3f30, .08).as('none'); for (const s of [-1, 1]) { g.cyl(x + s * .42, Y + 1.35, z + tr0 * .9, .27, .27, .12, 0xffffff, 10, 'z'); e.ball(x + s * .42, Y + 1.35, z + tr0 * .98, .13, .13, .08, NEON[(i + k) % 6], 8, 5); if ((i + k) % 3 === 1) g.as('wood').tilt(x + s * 1.35, Y + 1.2, z, 1, .8, .16, tc, 0, 0, s * .45).as('none'); } g.as(); } g.box(x, 6.2, z, 3.4, .4, .8, 0x9d8f72); w.solid(x, 0, z, 1.9, 6.5, 1.9); n.pool(x, .13, z, 5, 5, NEON[i % 6], .7); w.obj(); });
    const busy = [...Object.values(PLACES), ...w.parked.map(p => [p.x, p.z])]; for (let i = 0, k = 0; i < 1600 && k < 190; i++) { const x = -634 + r() * 294, z = -144 + r() * 328; if (!isLand(x, z) || [[4, 0], [-4, 0], [0, 4], [0, -4]].some(o => !isLand(x + o[0], z + o[1]) || terrain(x + o[0], z + o[1])) || (Math.abs(z + 25) < 11 && x > -508) || (Math.abs(x + 420) < 9 && z > -20 && z < 140) || (Math.abs(z - 44) < 8 && x > -508 && x < -415) || JUMPS.some(s => Math.hypot(s[0] - x, s[1] - z) < 24) || busy.some(p => Math.hypot(p[0] - x, p[1] - z) < 7) || w.col.query(x - 3, z - 3, x + 3, z + 3).length) continue; k++; busy.push([x, z]);
      if (k % 4 === 0) { palm(w, g, x, z, 1 + r() * .4, k); } else if (k % 7 === 0) { const h = 1.4 + r() * 2, C = NEON[k % 6]; w.obj('crystal', x, z, 2, 2, h + 1); mushroom(g, e, x, z, h, C); w.solid(x, 0, z, .7, h, .7); n.pool(x, .13, z, 5, 5, C, .9); w.obj(); } else jungleTree(w, g, x, z, .8 + r() * .7, [0x35b86b, 0x2fa67a, 0x45c25e][k % 3]); }
    for (let i = 0; i < 240; i++) { const x = -634 + r() * 294, z = -144 + r() * 328; if (!isLand(x, z) || terrain(x, z)) continue; const s = .5 + r() * .8; g.tilt(x, .3 * s, z, 1.6 * s, .7 * s, .25, i % 2 ? 0x3aa35c : 0x7fe08a, r() * 3, .3).tilt(x, .3 * s, z, .25, .7 * s, 1.6 * s, 0x2f9c60, r() * 3, .2); }
    for (const s of [-1, 1]) { g.box(-338, 0, -25 + s * 12, 2.6, 8, 2.6, STONE); w.solid(-338, 0, -25 + s * 12, 2.6, 8, 2.6); } g.box(-338, 8, -25, 3, 2, 30, 0xa99b7d); w.solid(-338, 8, -25, 3, 2, 30); sign(w, tr('SMARAGDDSCHUNGEL'), 0x37ff9f, 3.6, -336.3, 9, -25, Math.PI / 2);
  });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(1.7), new THREE.MeshBasicMaterial({ color: 0x37ff9f })); gem.position.set(-500, 20, -10); w.scene.add(gem); w.gem = gem;
  w.parked.push({ type: 'buggy', color: 0x37ff9f, x: -350, z: -44, h: -Math.PI / 2, free: true }, { type: 'bike', color: 0xffd84d, x: -430, z: 60, h: Math.PI, free: true }, { type: 'jet', color: 0x19c8ff, x: -520, z: 80, h: 0, free: true }, { type: 'boat', color: 0xff3df2, x: -520, z: 150, h: 0 });
}
function palm(w, g, x, z, s, k) { w.obj('palm', x, z, .6, .6, 7 * s); palmInto(g, x, z, s, k % 8 ? 1 : -1); w.solid(x, 0, z, .6, 5, .6); w.obj(); }
// --- Vulkaninsel Ignis ---
function volcano(w, r) {
  part(w, { x: 400, z: 520, R: 680 }, (g, e, n) => {
    g.box(396, FLOOR - 1, 520, 288, 8 - .02, 280, 0x57404f).box(396, -.02, 520, 280, .05, 272, 0x6b5162, 4); terraces(w, g, 9, 15, [0x5c4454, 0x4e3a4a, 0x43313f]); crags(g, r, 9, 13, [0x5c4454, 0x4a3646, 0x6d5263, 0x3a2a36]);
    for (const s of SLOPES.slice(9)) slope(w, g, e, s, 0x7d6473, 0x3a2a36, 0xff7a1f);
    const L = LAVA[0], X = (L[0] + L[1]) / 2, Z = (L[2] + L[3]) / 2; e.box(X, 18, Z, 40, L[4] - 18, 36, 0xff5a14).box(X - 8, L[4], Z + 5, 12, .05, 9, 0xffc23c).box(X + 9, L[4], Z - 8, 9, .05, 7, 0xffc23c); g.box(X, 18, Z, 4.4, 8, 4.4, 0x3a2a36); w.solid(X, 18, Z, 4.4, 8, 4.4); n.pool(X, 27.2, Z, 44, 42, 0xff5a14, .8);
    // Lavastrom die Ostflanke hinab bis in den See am Fuß
    for (const [x0, x1, y0, y1] of [[448.4, 456, 27, 18], [455.4, 490.6, 18.1, 18.1], [490.3, 503, 9, 0]]) if (y0 !== y1) e.tilt((x0 + x1) / 2, (y0 + y1) / 2 + .2, 556, Math.hypot(x1 - x0, y0 - y1), .5, 8, 0xff5a14, 0, 0, -Math.atan2(y0 - y1, x1 - x0)); e.box(472, 9.02, 556, 36, .16, 7, 0xff5a14).box(451.6, 18.02, 556, 7, .16, 8, 0xff5a14).tilt(456.4, 13.6, 556, .6, 9.4, 7, 0xff5a14, 0);
    const P = LAVA[1], px = (P[0] + P[1]) / 2, pz = (P[2] + P[3]) / 2; e.box(px, .02, pz, 26, .3, 45, 0xff5a14).box(px + 3, .3, pz + 8, 9, .06, 11, 0xffc23c).box(px - 5, .3, pz - 11, 7, .06, 8, 0xffc23c); n.pool(px, .4, pz, 24, 34, 0xff5a14, 1); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; g.tilt(px + Math.cos(a) * 14.6, .5, pz + Math.sin(a) * 24, 2 + r() * 2, 1.2 + r() * 1.4, 2 + r() * 2, 0x3a2a36, r() * 3, .2); }
    // Risse, schwarze Felsen, verkohlte Bäume
    for (let i = 0; i < 46; i++) { const x = 258 + r() * 276, z = 386 + r() * 268; if (terrain(x, z)) continue; e.tilt(x, .04, z, .35, .06, 5 + r() * 9, i % 3 ? 0xff5a14 : 0xffa53c, r() * 3); }
    const busy = [...Object.values(PLACES), ...w.parked.map(p => [p.x, p.z])]; for (let i = 0, k = 0; i < 700 && k < 78; i++) { const x = 258 + r() * 276, z = 386 + r() * 268; if (terrain(x, z) || SLOPES.some(s => Math.hypot(s[0] - x, s[1] - z) < 26) || (x > 495 && x < 535 && z > 528 && z < 587) || (z < 402 && x < 440) || Math.abs(x - 430) < 10 && z < 420 || JUMPS.some(s => Math.hypot(s[0] - x, s[1] - z) < 24) || busy.some(p => Math.hypot(p[0] - x, p[1] - z) < 8) || w.col.query(x - 3, z - 3, x + 3, z + 3).length) continue; k++; busy.push([x, z]);
      if (k % 3 === 0) { const h = 4 + r() * 5; g.tilt(x, h / 2 - .3, z, 3 + r() * 2, h, 3 + r() * 2, 0x3a2a36, r() * 3, .1, .12); w.solid(x, 0, z, 3, h - 1, 3); } else if (k % 3 === 1) { w.obj('tree', x, z, .6, .6, 5); { const q = .8 + (Math.abs(x * 7 + z * 3) % 1) * .5; g.as('wood').cyl(x, 0, z, .36, .1, 5 * q, 0x2a2028, 7).tilt(x + .8, 3.4 * q, z, 2, .18, .18, 0x2a2028, 0, 0, .5).tilt(x - .7, 4 * q, z, 1.7, .15, .15, 0x2a2028, 0, 0, -.6).tilt(x, 2.8 * q, z + .7, .15, .15, 1.7, 0x2a2028, 0, -.6).tilt(x + 1.5, 4.2 * q, z, .1, 1, .1, 0x2a2028, 0, 0, -.2).as(); } w.solid(x, 0, z, .5, 4, .5); w.obj(); } else { const h = 1.6 + r() * 2.6; w.obj('crystal', x, z, 1.3, 1.3, h); e.tilt(x, h / 2, z, .7, h, .7, 0xff7a1f, r() * 3, .15, .1).tilt(x + .6, h * .3, z, .4, h * .6, .4, 0xffd84d, r() * 3, -.3, -.3); w.solid(x, 0, z, 1.2, h, 1.2); n.pool(x, .12, z, 5, 5, 0xff7a1f, .9); w.obj(); } }
    // Forschungsstation
    [[286, 440, 14, 10], [286, 462, 11, 9], [300, 630, 14, 10]].forEach(([x, z, W, D], i) => { w.obj('lab', x, z, W, D, 5.6, { ys: [4] }); g.box(x, 0, z, W, 4, D, 0xffffff).as('screen').ball(x, 4, z, W * .36, 2.2, D * .38, 0x86d9f7, 16, 7, 0, true).as('fine').cyl(x + W * .42, 4, z - D * .3, .06, .06, 2.4, 0x8a93b0, 5).rbox(x - W * .4, 4, z - D * .3, 1.4, .8, 1.2, 0xc4cbdc, .1).as().box(x, 1.2, z, W + .1, 1.4, D * .8, 0x86d9f7, 3); e.box(x, 3.8, z, W + .2, .2, D + .2, 0xff7a1f); g.box(x, 0, z + D / 2, 2, 2.6, .2, 0x2b3358); w.solid(x, 0, z, W, 5, D); n.pool(x, .12, z + D / 2 + 2, 6, 4, 0xff7a1f, .7); w.obj(); });
    for (let i = 0; i < 4; i++) { const x = 268, z = 600 + i * 11; w.obj('tank', x, z, 6, 6, 5); tankInto(g, e, x, z, 2.5, 4.6, i); w.solid(x, 0, z, 5, 4.8, 5); w.obj(); }
    sign(w, tr('VULKANINSEL IGNIS'), 0xff7a1f, 4, 254.4, 10, 392, -Math.PI / 2); for (const s of [-1, 1]) { g.box(254, 0, 392 + s * 11, .9, 9, .9, 0xffffff); w.solid(254, 0, 392 + s * 11, .9, 9, .9); }
  });
  w.crater = { x: 405, y: 21, z: 545 }; w.parked.push({ type: 'buggy', color: 0xff7a1f, x: 274, z: 410, h: 0, free: true }, { type: 'dozer', color: 0xffd84d, x: 300, z: 612, h: Math.PI / 2, free: true }, { type: 'jet', color: 0xff5c3a, x: 244, z: 430, h: 0, free: true });
}
// --- Meeresgrund: Korallen, Wrack und Truhen ---
export const CHESTS = [[-109, 226], [130, 214], [-62, 262], [175, 300], [-160, 262], [-520, 110], [-505, 172], [-290, -60], [290, 70], [160, 330], [300, 240], [-75, -186], [-240, 380], [360, 300], [226, 560], [-300, 120]];
function seabed(w, r) {
  w.reef = new THREE.Group(); w.scene.add(w.reef); const g = new Geo(), e = new Geo(), y = FLOOR; const deep = (x, z, m) => !isLand(x - m, z) && !isLand(x + m, z) && !isLand(x, z - m) && !isLand(x, z + m);
  for (const [cx, cz] of CHESTS) for (let i = 0; i < 13; i++) { const x = cx + (r() - .5) * 26, z = cz + (r() - .5) * 26; if (!deep(x, z, 1.5) || Math.hypot(x - cx, z - cz) < 2.4) continue; const c = [0xff5ca8, 0xff8a5c, 0x9b5cff, 0x37e0c0, 0xffd84d][i % 5], h = .8 + r() * 2.2; if (i % 3) { g.tilt(x, y + h / 2, z, .4, h, .4, c, 0, .15).tilt(x + .4, y + h * .5, z, .3, h * .7, .3, c, 0, 0, -.6).tilt(x - .4, y + h * .45, z, .3, h * .6, .3, c, 0, 0, .6); e.box(x, y + h, z, .24, .24, .24, c); } else g.tilt(x, y + .4, z, 1.6 + r() * 2, 1.3, 1.5 + r() * 2, 0x8f8aa8, r() * 3, .2); }
  // Gesunkenes Frachtschiff zwischen Pier und Flughafen
  g.tilt(175, y + 1.4, 306, 7, 4, 24, 0x7a5a6a, .5, 0, .28).tilt(172, y + 3.8, 301, 4.4, 2.6, 5, 0x9a7a86, .5, 0, .28).tilt(178, y + 3.4, 313, .4, 5, .4, 0x5a4452, .5, .3, .4); e.tilt(172, y + 4, 298.4, 3, .5, .1, 0x19f0ff, .5, 0, .28);
  w.reef.add(group(g, e, false)); const bed = new THREE.Mesh(new THREE.PlaneGeometry(420, 420).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xd8c79a })); bed.position.y = FLOOR; w.bed = bed; w.reef.add(bed); w.reef.visible = false;
  w.chests = CHESTS.map(([x, z], i) => { const a = new Geo(), b = new Geo(); a.as('wood').box(0, 0, 0, 1.6, .8, 1, 0x9a6a43).cyl(0, .8, 0, .52, .52, 1.64, 0xb98a5a, 14, 'x').as('fine').cyl(-.55, .8, 0, .54, .54, .14, 0xffd84d, 14, 'x').cyl(.55, .8, 0, .54, .54, .14, 0xffd84d, 14, 'x').as().box(0, .3, .5, .3, .5, .1, 0xffd84d); b.box(0, .74, 0, 1.7, .1, 1.1, 0xffd84d); const m = group(a, b, false); m.position.set(x, FLOOR, z); m.rotation.y = i; m.visible = false; w.scene.add(m); return { x, z, m, t: 0 }; });
}
export function animateRegions(w, g, dt) {
  const { pl } = g, t = g.time; for (const f of w.far) f.o.visible = Math.hypot(f.x - pl.x, f.z - pl.z) < f.R + 200; w.gem.rotation.y = t; w.gem.position.y = 20 + Math.sin(t * 1.4) * .4;
  if (Math.hypot(w.falls.x - pl.x, w.falls.z - pl.z) < 130) for (let i = 0; i < 2; i++) g.fx.spark(w.falls.x + (Math.random() - .5) * 11, Math.random() < .5 ? .1 : w.falls.y - Math.random() * 3, w.falls.z + Math.random(), 1, 0xbfeaff, 3, .8, 9);
  // Lava glüht, spritzt und bricht alle vier Minuten für alle gleichzeitig aus
  const c = w.crater, d = Math.hypot(c.x - pl.x, c.z - pl.z), phase = (Date.now() / 1000) % 240, hot = phase < 16; if (d < 420 && Math.random() < dt * (hot ? 60 : 7)) g.fx.spark(c.x + (Math.random() - .5) * 26, c.y, c.z + (Math.random() - .5) * 24, hot ? 16 : 5, Math.random() < .5 ? 0xff5a14 : 0xffc23c, hot ? 26 : 9, hot ? 2.6 : 1.2, 12);
  if (hot && d < 260 && !w.hot && g.playing) { g.ui.banner(tr('DER VULKAN BRICHT AUS'), tr('Achtung, es regnet Lavabrocken'), 'bad slam'); g.fx.shake = .9; g.boomT = 1; } w.hot = hot;
  if (hot && d < 150 && (g.boomT = (g.boomT || 0) - dt) < 0) { g.boomT = .7 + Math.random(); const a = Math.random() * 6.283, R = 4 + Math.random() * 22, x = pl.x + Math.sin(a) * R, z = pl.z + Math.cos(a) * R; g.show.ring(x, terrain(x, z), z, 0xff5a14, 5, 1.1); g.fight.shoot(x + 14, pl.y + 60, z - 10, x, terrain(x, z), z, 42, 16, 0xff5a14, { boom: 4, life: 2.4 }); }
}
