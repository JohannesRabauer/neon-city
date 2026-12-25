import * as THREE from 'three';
import { PIECES } from './logic.js';

const col = new THREE.Color();
export const PX = 1, NX = 2, PY = 4, NY = 8, PZ = 16, NZ = 32;
const FACES = [
  [1, 0, 0, [[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]]], [-1, 0, 0, [[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]]],
  [0, 1, 0, [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]], [0, -1, 0, [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]]],
  [0, 0, 1, [[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]]], [0, 0, -1, [[1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1]]],
];
export const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
export const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });

// Sammelt viele Quader in einer einzigen Geometrie (= ein Zeichenaufruf).
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  quad(pts, n, color) {
    const s = this.p.length / 3; col.set(color);
    for (const q of pts) { this.p.push(...q); this.n.push(...n); this.c.push(col.r, col.g, col.b); }
    this.i.push(s, s + 1, s + 2); if (pts.length > 3) this.i.push(s, s + 2, s + 3);
  }
  box(x, y, z, w, h, d, color, mask = 63) {
    FACES.forEach(([nx, ny, nz, v], k) => {
      if (mask & (1 << k)) this.quad(v.map(q => [x + q[0] * w / 2, y + q[1] * h, z + q[2] * d / 2]), [nx, ny, nz], color);
    });
    return this;
  }
  gable(x, y, z, w, h, d, color) {
    const a = w / 2, b = d / 2, l = Math.hypot(h, b);
    this.quad([[x - a, y, z + b], [x + a, y, z + b], [x + a, y + h, z], [x - a, y + h, z]], [0, b / l, h / l], color);
    this.quad([[x + a, y, z - b], [x - a, y, z - b], [x - a, y + h, z], [x + a, y + h, z]], [0, b / l, -h / l], color);
    this.quad([[x + a, y, z + b], [x + a, y, z - b], [x + a, y + h, z]], [1, 0, 0], color);
    this.quad([[x - a, y, z - b], [x - a, y, z + b], [x - a, y + h, z]], [-1, 0, 0], color);
    this.quad([[x - a, y, z - b], [x + a, y, z - b], [x + a, y, z + b], [x - a, y, z + b]], [0, -1, 0], color);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
  mesh(mat = MAT, shadow = true) {
    const m = new THREE.Mesh(this.build(), mat);
    m.castShadow = m.receiveShadow = shadow && mat === MAT;
    return m;
  }
}
export function group(lit, glow, shadow = true) {
  const g = new THREE.Group();
  if (lit.p.length) g.add(lit.mesh(MAT, shadow));
  if (glow?.p.length) g.add(glow.mesh(GLOW));
  return g;
}
export function dispose(o) { o.removeFromParent(); o.traverse(m => m.geometry?.dispose()); }

const cache = new Map();
const cached = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const lit = g => { const m = new THREE.Mesh(g, MAT); m.castShadow = true; return m; };

export const SKIN = [0xffd1a4, 0xe0a070, 0xa86b42, 0x7a4a2c, 0xf5c08a];
const HAIR = [0x3b2417, 0x111122, 0xff4fa3, 0x7c4dff, 0xf2c14e];
function headTorso(g, shirt, skin, hat) {
  g.box(0, .75, 0, .8, .75, .42, shirt);
  g.box(0, 1.52, 0, .5, .5, .48, skin);
  g.box(-.12, 1.76, .245, .08, .1, .02, 0x15152a).box(.12, 1.76, .245, .08, .1, .02, 0x15152a).box(0, 1.62, .245, .22, .04, .02, 0x9b3b3b);
  if (hat === 'police') g.box(0, 2, 0, .56, .16, .54, 0x1a3fd0).box(0, 2, .32, .5, .05, .2, 0x10246e).box(-.2, 1.2, .22, .14, .14, .03, 0xffd84d);
  else g.box(0, 1.98, -.02, .54, .14, .52, hat).box(0, 1.7, -.23, .54, .3, .1, hat);
}
// Bewegliche Figur mit Armen und Beinen.
export function makeFigure(shirt, pants = 0x27304f, look = 0, police = false) {
  const g = new THREE.Group(), skin = SKIN[look % 5], hair = police ? 'police' : HAIR[(look >> 1) % 5];
  g.add(lit(cached(`b${shirt}|${skin}|${hair}`, () => { const q = new Geo(); headTorso(q, shirt, skin, hair); return q.build(); })));
  const limb = (x, y, c, c2, w) => {
    const m = lit(cached(`l${c}|${c2}|${w}`, () => new Geo().box(0, -.55, 0, w, .55, w + .04, c).box(0, -.75, 0, w, .2, w + .06, c2).build()));
    m.position.set(x, y, 0); g.add(m); return m;
  };
  const la = limb(-.53, 1.48, shirt, skin, .24), ra = limb(.53, 1.48, shirt, skin, .24);
  const ll = limb(-.2, .75, pants, 0xf4f6ff, .34), rl = limb(.2, .75, pants, 0xf4f6ff, .34);
  g.userData.pose = (phase, amp) => {
    const s = Math.sin(phase) * amp; ll.rotation.x = s; rl.rotation.x = -s; la.rotation.x = -s; ra.rotation.x = s;
  };
  g.userData.air = () => { la.rotation.x = ra.rotation.x = -2.6; ll.rotation.x = .4; rl.rotation.x = -.4; };
  g.userData.sit = () => { la.rotation.x = ra.rotation.x = -1.1; ll.rotation.x = rl.rotation.x = -1.45; };
  return g;
}
export function staticFigure(shirt, look) {
  return lit(cached(`s${shirt}|${look}`, () => {
    const g = new Geo(); headTorso(g, shirt, SKIN[look % 5], HAIR[(look >> 1) % 5]);
    for (const s of [-1, 1]) g.box(s * .53, .73, 0, .24, .75, .28, shirt).box(s * .2, 0, 0, .34, .75, .36, 0x33405f);
    return g.build();
  }));
}

export function makeVehicle(type, color) {
  const parts = cached(`v${type}|${color}`, () => {
    const g = new Geo(), e = new Geo(), dark = 0x222a44, glass = 0x9be8ff, cyan = 0x19f0ff;
    const lights = (w, z, y = .75) => { e.box(-w, y, z, .4, .16, .06, 0xffffdd).box(w, y, z, .4, .16, .06, 0xffffdd).box(-w, y, -z, .4, .16, .06, 0xff2255).box(w, y, -z, .4, .16, .06, 0xff2255); };
    const pads = (w, z, c = cyan) => { for (const a of [-w, w]) for (const b of [-z, z]) { g.box(a, .22, b, .5, .35, .95, dark); e.box(a, .12, b, .42, .1, .85, c); } };
    if (type === 'bike') {
      g.box(0, .5, 0, .5, .4, 2.2, color).box(0, .9, -.3, .45, .18, .9, dark).box(0, .8, .75, .4, .5, .3, color).box(0, 1.25, .65, 1.1, .1, .1, dark);
      e.box(0, .3, .8, .5, .15, .6, 0xff3df2).box(0, .3, -.8, .5, .15, .6, 0xff3df2).box(0, .95, .92, .3, .16, .05, 0xffffdd);
    } else if (type === 'van') {
      g.box(0, .45, 0, 2.3, .6, 5, color).box(0, 1.05, -.7, 2.3, 1.5, 3.5, 0xf6f8ff).box(0, 1.05, 1.6, 2.2, 1, 1.2, glass).box(0, 2.05, 1.5, 2.2, .15, 1.3, color).box(0, 1.6, -.7, 2.34, .3, 3.52, color);
      pads(1, 1.6); lights(.8, 2.52);
    } else if (type === 'flyer') {
      g.box(0, .5, 0, 1.7, .55, 4, color).box(0, 1.05, .2, 1.4, .6, 1.8, glass).box(0, 1.65, .1, 1.2, .1, 1.4, color).box(0, .7, -.6, 4.6, .16, 1.3, color).box(0, .95, -1.75, 1.6, .7, .2, color);
      for (const s of [-2.2, 2.2]) { g.box(s, .5, -.6, .7, .5, 1.6, dark); e.box(s, .4, -.6, .6, .1, 1.4, 0xff3df2).box(s, .6, -1.42, .5, .3, .05, cyan); }
      lights(.55, 2.02);
    } else {
      const long = type === 'limo' ? 5.8 : 4.3, low = type === 'sport' ? .1 : 0;
      g.box(0, .42, 0, 2.05, .55 - low, long, color).box(0, .95 - low, -.25, 1.75, .6, long * .5, glass).box(0, 1.52 - low, -.3, 1.6, .1, long * .44, color);
      pads(.95, long * .33, type === 'sport' ? 0xff3df2 : type === 'limo' ? 0xffd84d : cyan); lights(.7, long / 2 + .02, .65);
      if (type === 'sport') g.box(0, 1.15, -1.95, 2, .1, .45, dark).box(-.8, .85, -1.95, .1, .35, .3, dark).box(.8, .85, -1.95, .1, .35, .3, dark);
      if (type === 'limo') g.box(0, .97, long / 2 - .9, .2, .12, 1.3, 0xffd84d);
      if (type === 'police') { g.box(0, .5, 0, 2.08, .3, 1.9, 0x1a3fd0); e.box(-.4, 1.62, -.3, .6, .2, .3, 0xff2244).box(.4, 1.62, -.3, .6, .2, .3, 0x2a6bff); }
    }
    return [g.build(), e.build()];
  });
  const o = new THREE.Group(); o.add(lit(parts[0]), new THREE.Mesh(parts[1], GLOW)); return o;
}
export function makeAnimal(kind, c) {
  return lit(cached(`a${kind}|${c}`, () => {
    const g = new Geo();
    if (kind === 'bird') g.box(0, .15, 0, .22, .22, .4, c).box(0, .32, .22, .18, .18, .18, c).box(0, .38, .35, .08, .06, .12, 0xffa726).box(0, 0, 0, .1, .15, .05, 0xffa726);
    else {
      const s = kind === 'cat' ? .7 : 1, eye = kind === 'robo' ? 0x19f0ff : 0x111111;
      g.box(0, .35 * s, 0, .42 * s, .4 * s, .95 * s, c).box(0, .65 * s, .55 * s, .42 * s, .4 * s, .4 * s, c).box(0, .68 * s, .8 * s, .2 * s, .16 * s, .16 * s, kind === 'robo' ? 0x445 : 0xf5e6d3);
      for (const a of [-1, 1]) {
        g.box(a * .14 * s, 1.03 * s, .5 * s, .12 * s, .18 * s, .08 * s, c).box(a * .11 * s, .88 * s, .755 * s, .07 * s, .07 * s, .02, eye);
        for (const b of [-1, 1]) g.box(a * .14 * s, 0, b * .35 * s, .13 * s, .37 * s, .13 * s, c);
      }
      g.box(0, .65 * s, -.55 * s, .1 * s, .4 * s, .1 * s, c);
    }
    return g.build();
  }));
}
export function makeLoot(i) {
  const parts = cached(`loot${i}`, () => {
    const g = new Geo(), e = new Geo();
    if (i === 0) { g.box(0, 1.2, 0, 2.2, 1.5, .1, 0xffd84d); e.box(0, 1.3, .06, 2, 1.3, .04, 0xff3df2).box(-.4, 1.6, .09, .6, .6, .02, 0x19f0ff); }
    if (i === 1) g.box(0, 0, 0, .9, .8, .9, 0xffffff).box(0, .8, 0, .3, .8, .3, 0xffc400).box(0, 1.3, 0, .9, .2, .2, 0xffc400).box(0, 1.65, 0, .32, .32, .32, 0xffc400);
    if (i === 2) { g.box(0, 0, 0, .9, .9, .9, 0x5b3fa8); e.box(0, 1, 0, .4, .4, .4, 0x8ffcff).box(0, .92, 0, .7, .06, .7, 0xffffff); }
    if (i === 3) { g.box(0, 0, 0, 1.8, .6, .6, 0x33405f); e.box(0, .75, 0, 1.6, .9, .08, 0x37ff9f); }
    if (i === 4) { g.box(0, 0, 0, 1.3, 1.4, 1, 0x56607a).box(0, .15, .5, 1.1, 1.1, .08, 0x78849f).box(.25, .6, .58, .3, .3, .1, 0xffc400); e.box(-.3, .95, .56, .25, .1, .03, 0xff2255); }
    return [g.build(), e.build()];
  });
  const o = new THREE.Group(); o.add(lit(parts[0])); if (parts[1].attributes.position.count) o.add(new THREE.Mesh(parts[1], GLOW)); return o;
}
export function treeInto(g, x, z, s = 1, c = 0x4cd97b) {
  g.box(x, 0, z, .5 * s, 1.8 * s, .5 * s, 0x9a6a43).box(x, 1.7 * s, z, 2.6 * s, 1.5 * s, 2.6 * s, c).box(x, 3.2 * s, z, 1.6 * s, 1.1 * s, 1.6 * s, c);
}

// Bauteile: Quaderliste [x,y,z,w,h,d,Farbe,fest?,leuchtet?] - dient als Modell und als Kollision.
export function pieceBoxes(t, c) {
  const p = PIECES[t], W = 0xf4f7ff;
  switch (t) {
    case 'door': return [[-1.4, 0, 0, 1.2, 3, .4, c, 1], [1.4, 0, 0, 1.2, 3, .4, c, 1], [0, 2.5, 0, 1.6, .5, .4, c, 1]];
    case 'stairs': return Array.from({ length: 6 }, (_, i) => [0, 0, -1.67 + i * .667, 2, .5 * (i + 1), .667, c, 1]);
    case 'hut': return [[0, 0, -2.8, 6, 3, .4, c, 1], [-2.8, 0, 0, .4, 3, 5.2, c, 1], [2.8, 0, 0, .4, 3, 5.2, c, 1], [-1.9, 0, 2.8, 2.2, 3, .4, c, 1], [1.9, 0, 2.8, 2.2, 3, .4, c, 1], [0, 2.5, 2.8, 1.6, .5, .4, c, 1], [0, 3, 0, 6.4, .3, 6.4, W, 1], [-1.9, 1.1, 3.02, 1, 1, .06, 0x9be8ff, 0, 1], [1.9, 1.1, 3.02, 1, 1, .06, 0x9be8ff, 0, 1]];
    case 'tree': return [[0, 0, 0, .5, 1.8, .5, 0x9a6a43, 1], [0, 1.7, 0, 2.6, 1.5, 2.6, 0x4cd97b], [0, 3.2, 0, 1.6, 1.1, 1.6, 0x4cd97b]];
    case 'lamp': return [[0, 0, 0, .2, 3, .2, 0x33405f, 1], [0, 3, 0, .7, .4, .7, c, 0, 1]];
    case 'bench': return [[0, .4, 0, 2, .2, .8, c, 1], [-.8, 0, 0, .2, .4, .7, 0x33405f], [.8, 0, 0, .2, .4, .7, 0x33405f]];
    case 'sofa': return [[0, 0, 0, 2.4, .5, 1, c, 1], [0, .5, -.4, 2.4, .6, .25, c], [-1.1, .5, 0, .25, .3, 1, c], [1.1, .5, 0, .25, .3, 1, c]];
    case 'fence': return [[0, .3, 0, 4, .15, .12, c, 1], [0, .8, 0, 4, .15, .12, c, 1], ...[-1.9, 0, 1.9].map(x => [x, 0, 0, .2, 1.1, .2, W, 1])];
    case 'statue': return [[0, 0, 0, 1.4, .8, 1.4, W, 1], [0, .8, 0, .7, 1.4, .5, c, 1], [0, 2.2, 0, .6, .6, .6, c, 1], [0, 2.9, 0, .8, .15, .8, 0xffd84d, 0, 1]];
    default: return [[0, 0, 0, p.w, p.h, p.d, c, 1]];
  }
}
export const rotXZ = (x, z, r) => [[x, z], [z, -x], [-x, -z], [-z, x]][r];
export function makePiece(t, c) {
  const g = new Geo(), e = new Geo();
  for (const [x, y, z, w, h, d, k, , glow] of pieceBoxes(t, c)) (glow ? e : g).box(x, y, z, w, h, d, k);
  return group(g, e);
}
export function label(text, color = '#fff', bg = 'rgba(12,18,50,.75)', scale = 1) {
  if (typeof document === 'undefined') return new THREE.Object3D();
  const c = document.createElement('canvas'), x = c.getContext('2d'), f = 'bold 44px system-ui,sans-serif';
  x.font = f; c.width = Math.ceil(x.measureText(text).width) + 40; c.height = 64;
  x.font = f; x.fillStyle = bg; x.beginPath(); x.roundRect(0, 0, c.width, 64, 16); x.fill();
  x.fillStyle = color; x.textBaseline = 'middle'; x.fillText(text, 20, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(c.width / 64 * .6 * scale, .6 * scale, 1); return s;
}
