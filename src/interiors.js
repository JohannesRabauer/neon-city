// Einrichtung der Läden: jeder Typ bekommt eigene Möbel. Die Mitte bleibt frei für den Weg zur Theke.
import * as THREE from 'three';
import { makeVehicle, makeAnimal, makeLoot, makeGun, staticFigure } from './models.js';

const NEON = [0x19f0ff, 0xff3df2, 0x37ff9f, 0xffd84d, 0x9b5cff], DARK = 0x33405f, WOOD = 0xa97445;

// b: Gebäude, L/G: matte und leuchtende Geometrie, w: Welt, add: fertiges Modell hineinstellen
export function furnish(w, b, L, G, color, add) {
  const X = b.x, Z = b.z, both = f => { f(-1); f(1); };
  const box = (x, y, z, a, h, d, c) => L.box(X + x, y, Z + z, a, h, d, c), glow = (x, y, z, a, h, d, c) => G.box(X + x, y, Z + z, a, h, d, c), wall = (x, z, a, h, d) => w.solid(X + x, 0, Z + z, a, h, d);
  const put = (m, x, y, z, h = 0, s = 1) => { m.position.set(X + x, y, Z + z); m.rotation.y = h; m.scale.setScalar(s); add(m); };
  const shelf = (s, items) => { box(s * 9.3, 0, 0, 1, 2.6, 8, 0xffffff); for (const y of [.7, 1.4, 2.1]) box(s * 8.75, y, 0, .3, .08, 8, 0xc9d2ea); for (let k = 0; k < 10; k++) for (let r = 0; r < 3; r++) if ((k * 3 + r * 5) % 7) box(s * 8.72, .08 + r * .7, -3.6 + k * .8, .34, .42, .5, items[(k + r * 2) % items.length]); wall(s * 9.2, 0, 1.4, 2.6, 8); };
  const table = (x, z, c) => { box(x, .8, z, 1.7, .12, 1.7, c); box(x, 0, z, .25, .8, .25, DARK); wall(x, z, 1.5, .92, 1.5); both(s => { box(x + s * 1.35, .45, z, .7, .12, .7, 0xff5c7a); box(x + s * 1.35, 0, z, .15, .45, .15, DARK); }); };
  switch (b.type) {
    case 'police':
      box(-7.4, 0, -4.2, 4.6, .12, 3.2, 0x8a93b0); for (let i = 0; i < 9; i++) box(-9.4 + i * .5, 0, -2.6, .09, 3, .09, 0x56607a); box(-7.4, 3, -2.6, 4.6, .16, .16, 0x56607a); box(-8.6, .4, -5, 1.8, .16, .8, 0x2456c8); wall(-7.4, -2.6, 4.6, 3, .2);
      for (let i = 0; i < 4; i++) { box(5.6 + i * 1.05, 0, -5.4, .95, 2.4, .8, 0x2a4fc0); glow(5.9 + i * 1.05, 1.5, -4.98, .12, .12, .02, 0x19f0ff); } wall(7.2, -5.4, 4.3, 2.4, .9);
      both(s => { box(s * 7, .45, 3.4, 3.6, .16, .8, 0x2a6bff); box(s * 7, 0, 3.4, 3, .45, .5, DARK); wall(s * 7, 3.4, 3.6, .6, .8); }); glow(-1.5, 2.6, -5.8, 1.2, .5, .08, 0xff2050); glow(1.5, 2.6, -5.8, 1.2, .5, .08, 0x2a6bff); break;
    case 'workshop':
      put(makeVehicle('sport', 0x19c8ff), -6.8, .9, .6, 0); both(s => box(-6.8 + s * 1.25, 0, .6, .22, 2.4, .5, 0xffc400)); box(-6.8, .72, .6, 2.6, .16, 4, 0x8a93b0); wall(-6.8, .6, 2.8, 2.4, 4.6);
      for (const [x, z, n] of [[8.6, -4.6, 4], [7.2, -4.9, 3], [8.7, -3.1, 2]]) { for (let i = 0; i < n; i++) box(x, i * .42, z, 1.15 - (i % 2) * .08, .38, 1.15 - (i % 2) * .08, i % 2 ? 0x222a44 : 0x2f3857); wall(x, z, 1.1, n * .42, 1.1); }
      box(8.8, 0, 2, 1.2, 1, 3.4, 0xff5c3a); box(8.8, 1, 2, 1.3, .1, 3.5, 0x8a93b0); wall(8.8, 2, 1.2, 1.1, 3.4); for (let i = 0; i < 6; i++) box(9.78, 1.7 + (i % 2) * .5, .6 + i * .55, .06, .5, .14, [0xffd84d, 0x19c8ff, 0xff5c7a][i % 3]); box(9.8, 1.5, 2, .06, 1.6, 3.8, 0x56607a); break;
    case 'dealer':
      [[-6.7, 'hyper', 0xff3da5, .5], [6.7, 'limo', 0xffffff, -.5]].forEach(([x, t, c, h]) => { box(x, 0, .8, 4.6, .3, 6, 0xffffff); glow(x, .3, .8, 4.3, .03, 5.7, 0xff3df2); box(x, .32, .8, 4.1, .03, 5.5, 0x2b3358); put(makeVehicle(t, c), x, .36, .8, h * .5); wall(x, .8, 4.2, 1.6, 5.2); }); break;
    case 'market':
      both(s => shelf(s, [0xff5c7a, 0xffd84d, 0x37e09a, 0x19c8ff, 0xff8a1f, 0xffffff])); both(s => { box(s * 5.4, 0, 2.4, 2, .7, 1.4, WOOD); for (let i = 0; i < 6; i++) box(s * 5.4 - .7 + (i % 3) * .7, .7, 2.1 + (i >> 1) * .28, .4, .32, .4, [[0xff4d4d, 0xffa21f], [0x37c86b, 0xffd84d]][s > 0 ? 1 : 0][i % 2]); wall(s * 5.4, 2.4, 2, 1, 1.4); }); both(s => { box(s * 5.6, 0, -5.4, 2.4, 2.6, .9, 0xe6ecff); glow(s * 5.6, .4, -4.93, 2, 1.9, .03, 0x9be8ff); wall(s * 5.6, -5.4, 2.4, 2.6, .9); }); break;
    case 'courier':
      for (const [x, z, a, h] of [[-8.4, -4.6, 1.8, 1.4], [-8.5, -4.6, 1.2, 2.3], [-6.4, -4.8, 1.4, 1], [8.3, -4.6, 1.7, 1.2], [6.5, -4.8, 1.2, 1.5], [8.4, 3.6, 1.5, 1.1]]) { box(x, 0, z, a, h, a, h > 2 ? 0xd9a066 : 0xc98d5a); box(x, h, z, a * .2, .02, a, 0xfff0c9); wall(x, z, a, h, a); }
      box(-8, 0, 1, 2, .8, 5.6, DARK); box(-8, .8, 1, 1.7, .06, 5.6, 0x222a44); glow(-8, .72, 3.82, 2, .08, .04, 0xffc400); for (let i = 0; i < 3; i++) box(-8, .86, -1 + i * 2, .9, .7, .9, 0xd9a066); wall(-8, 1, 2, 1.5, 5.6); box(9.8, 1.2, 0, .08, 2, 4, 0xfff4e2); for (let i = 0; i < 6; i++) glow(9.74, 1.5 + (i % 2) * .8, -1.4 + (i >> 1) * 1.3, .03, .4, .7, NEON[i % 5]); break;
    case 'pawn':
      both(s => { for (let i = 0; i < 2; i++) { const z = -3.6 + i * 3.6; box(s * 7.6, 0, z, 2, .9, 1.7, 0x5b3fa8); glow(s * 7.6, .9, z, 2, .05, 1.7, 0xc79bff); put(makeLoot(s < 0 ? i + 1 : 4 - i), s * 7.6, .95, z, -s * Math.PI / 2, .62); wall(s * 7.6, z, 2, 1.9, 1.7); } }); box(-5.2, 1.4, -5.8, 2, 1.4, .1, 0xffd84d); glow(-5.2, 1.5, -5.74, 1.7, 1.2, .04, 0xff3df2); box(5.2, 1.4, -5.8, 2, 1.4, .1, 0xffd84d); glow(5.2, 1.5, -5.74, 1.7, 1.2, .04, 0x19f0ff); break;
    case 'bank':
      box(-7, 0, -5.5, 4, 3.4, .8, 0x8a93b0); box(-7, .5, -5.05, 2.5, 2.5, .3, 0x56607a); box(-7, 1.6, -4.85, 1.5, .22, .16, 0xffc400); box(-7, .96, -4.85, .22, 1.5, .16, 0xffc400); wall(-7, -5.4, 4, 3.4, 1); for (let i = 0; i < 9; i++) box(5.6 + (i % 3) * .95, Math.floor(i / 3) * .3, -5, .85, .28, .5, 0xffc400); wall(6.6, -5, 3, 1, .8);
      both(s => { box(s * 6, 0, 2.6, .8, 4.2, .8, 0xffffff); box(s * 6, 0, 2.6, 1.2, .3, 1.2, 0xffc400); box(s * 6, 3.9, 2.6, 1.2, .3, 1.2, 0xffc400); wall(s * 6, 2.6, .9, 4.2, .9); box(s * 8.8, .45, -.4, 1.2, .3, 3, 0x2f7a5c); wall(s * 8.8, -.4, 1.2, .8, 3); }); break;
    case 'guns':
      both(s => { box(s * 9.75, .8, -1, .12, 2.8, 7, 0x44507a); ['blaster', 'smg', 'shot', 'laser', 'boom'].forEach((k, i) => { const m = makeGun(k); m.scale.setScalar(1.7); m.position.set(X + s * 9.5, 3.1 + (i % 2 ? .6 : -.3), Z - 4.1 + i * 1.35); add(m); }); box(s * 8.7, 0, -1, 1, .9, 7, DARK); glow(s * 8.7, .9, -1, 1, .04, 7, 0xff5c3a); wall(s * 8.9, -1, 1.4, 1, 7); box(s * 6, 1.2, -5.75, 1.7, 1.7, .1, 0xffffff); glow(s * 6, 1.45, -5.69, 1.2, 1.2, .03, 0xff2050); box(s * 6, 1.75, -5.66, .6, .6, .03, 0xffffff); }); break;
    case 'club':
      for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) glow(-5 + i * 2, .11, .2 + k * 1.4, 1.85, .03, 1.28, NEON[(i * 2 + k * 3) % 5]); both(s => { for (const z of [-4.8, 4.6]) { box(s * 8.8, 0, z, 1.5, 3, 1.4, 0x15152a); box(s * 8.8 - s * .77, .4, z, .05, 1, 1, 0x56607a); box(s * 8.8 - s * .77, 1.7, z, .05, .8, .8, 0x56607a); glow(s * 8.8 - s * .79, 2.65, z, .04, .1, 1.2, 0xff3df2); wall(s * 8.8, z, 1.5, 3, 1.4); } box(s * 8.7, .4, 0, 1.1, .3, 4, 0xff3da5); box(s * 9.3, .4, 0, .3, 1.1, 4, 0xff3da5); box(s * 8.7, 0, 0, 1, .4, 3.8, 0x15152a); wall(s * 8.8, 0, 1.4, 1, 4); });
      both(s => { box(s * 1.2, 1.22, -2.4, 1.1, .1, .9, 0x15152a); glow(s * 1.2, 1.32, -2.4, .7, .03, .7, s > 0 ? 0x19f0ff : 0x37ff9f); }); break;
    case 'arcade':
      both(s => { for (let i = 0; i < 4; i++) { const z = -4.6 + i * 2.2, c = NEON[(i + (s > 0 ? 2 : 0)) % 5]; box(s * 8.9, 0, z, 1.5, 2.6, 1.3, 0x2b2360); box(s * 7.95, 1, z, .6, .14, 1.2, 0x15152a); glow(s * 8.12, 1.35, z, .05, .8, 1, c); glow(s * 8.12, 2.3, z, .06, .25, 1.2, 0xff3df2); glow(s * 7.85, 1.15, z + .25, .1, .06, .1, 0xff2050); wall(s * 8.7, z, 1.9, 2.6, 1.3); } }); box(5.4, 0, -5.2, 2, 2.8, 1.2, 0xff5ca8); glow(5.4, 1.1, -4.58, 1.6, 1.4, .04, 0x9be8ff); wall(5.4, -5.2, 2, 2.8, 1.2); break;
    case 'clinic':
      both(s => { for (const z of [-3.8, 1]) { box(s * 7.8, .5, z, 3.2, .35, 1.5, 0xffffff); box(s * 8.9, .85, z, .8, .15, 1.2, 0x9be8ff); box(s * 7.3, .85, z, 2, .06, 1.52, 0x8fe8c8); both(q => box(s * 7.8 + q * 1.3, 0, z, .15, .5, 1.2, 0x8a93b0)); box(s * 9.4, 0, z + 1.3, .12, 2, .12, 0x8a93b0); glow(s * 9.4, 1.8, z + 1.3, .3, .4, .2, 0x37ff9f); wall(s * 7.8, z, 3.2, 1, 1.5); } }); glow(-5.4, 2, -5.8, 1.5, .45, .06, 0xff2050); glow(-5.4, 1.48, -5.8, .45, 1.5, .06, 0xff2050); glow(5.4, 2, -5.8, 2.6, .06, .06, 0x37ff9f); glow(5.2, 1.7, -5.8, .1, .9, .06, 0x37ff9f); break;
    case 'burger':
      table(-7.4, -2.6, 0xffffff); table(-7.4, 2, 0xffffff); table(7.4, -2.6, 0xffffff); table(7.4, 2, 0xffffff); for (const [i, c] of [[-1, 0xff5c3a], [0, 0xffd84d], [1, 0x37ff9f]]) { box(i * 2.6, 2.1, -5.8, 2.3, 1.2, .1, 0x15152a); glow(i * 2.6 - .5, 2.4, -5.73, .7, .5, .03, c); glow(i * 2.6 + .5, 2.75, -5.73, .8, .1, .03, 0xffffff); glow(i * 2.6 + .5, 2.45, -5.73, .8, .1, .03, 0xffffff); }
      box(2.6, 1.22, -2.4, .7, .15, .7, 0xe0a050); box(2.6, 1.37, -2.4, .76, .1, .76, 0x37c86b); box(2.6, 1.47, -2.4, .7, .14, .7, 0x7a4a2c); box(2.6, 1.61, -2.4, .7, .24, .7, 0xe0a050); break;
    case 'pets':
      both(s => { for (const z of [-3.6, 1.4]) { box(s * 7.6, 0, z, 4, .1, 3.4, s > 0 ? 0x8fe39a : 0xffe0a8); for (const [a, c, q, d] of [[0, 1.7, 4, .1], [0, -1.7, 4, .1], [-s * 2, 0, .1, 3.4]]) box(s * 7.6 + a, .1, z + c, q, .7, d, 0xffffff); put(makeAnimal(z < 0 ? 'dog' : 'cat', s > 0 ? 0xc98d5a : 0xffffff), s * 7.4, .1, z, -s * 1.3); put(makeAnimal(z < 0 ? 'cat' : 'dog', s > 0 ? 0x55506b : 0xf2b35c), s * 8.6, .1, z + .6, -s * 2.2); box(s * 9.2, .1, z - 1, .8, .25, .8, 0x19c8ff); wall(s * 7.6, z, 4, 1, 3.4); } }); break;
    case 'style':
      both(s => { box(s * 7.8, 1.9, -.4, .1, .1, 4.6, 0x8a93b0); for (const z of [-2.6, 1.8]) box(s * 7.8, 0, z, .12, 1.95, .6, 0x8a93b0); for (let i = 0; i < 7; i++) box(s * 7.8, .95, -2.2 + i * .6, .8, .9, .22, [0xff3da5, 0x19c8ff, 0xffd84d, 0x37e09a, 0x9b5cff][i % 5]); wall(s * 7.8, -.4, .9, 1.9, 4.6); box(s * 5.6, 0, 3.6, 1.4, .4, 1.4, 0xffffff); put(staticFigure(s > 0 ? 0x9b5cff : 0xffd84d, s > 0 ? 6 : 9), s * 5.6, .4, 3.6, 0); wall(s * 5.6, 3.6, 1.4, 2.4, 1.4); box(s * 5.6, .4, -5.8, 1.6, 2.7, .1, 0xffc400); glow(s * 5.6, .5, -5.73, 1.4, 2.5, .03, 0xa8d8f0); }); break;
    default: both(s => shelf(s, NEON));
  }
}
