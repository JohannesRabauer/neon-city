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
// Nur nachts sichtbar: erleuchtete Fenster und Lichtkegel (additiv).
export const NIGHT = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

// Sammelt viele Quader in einer einzigen Geometrie (= ein Zeichenaufruf).
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.ref = { mesh: null }; }
  // Merkt sich, welche Ecken zu welchem zerstörbaren Ding gehören.
  note(type, b, s, i, mid) { const t = Geo.tag; if (t) t.parts.push({ type, b, s, n: this.p.length / 3 - s, i, m: this.i.length - i, ref: this.ref, mid, skin: Geo.skin }); }
  quad(pts, n, color) {
    const s = this.p.length / 3; col.set(color);
    for (const q of pts) { this.p.push(...q); this.n.push(...n); this.c.push(col.r, col.g, col.b); }
    this.i.push(s, s + 1, s + 2); if (pts.length > 3) this.i.push(s, s + 2, s + 3);
  }
  box(x, y, z, w, h, d, color, mask = 63) {
    const S = this.p.length / 3, I = this.i.length;
    FACES.forEach(([nx, ny, nz, v], k) => {
      if (mask & (1 << k)) this.quad(v.map(q => [x + q[0] * w / 2, y + q[1] * h, z + q[2] * d / 2]), [nx, ny, nz], color);
    });
    this.note('box', [x, y, z, w, h, d, color, mask], S, I); return this;
  }
  gable(x, y, z, w, h, d, color) {
    const S = this.p.length / 3, I = this.i.length;
    const a = w / 2, b = d / 2, l = Math.hypot(h, b);
    this.quad([[x - a, y, z + b], [x + a, y, z + b], [x + a, y + h, z], [x - a, y + h, z]], [0, b / l, h / l], color);
    this.quad([[x + a, y, z - b], [x - a, y, z - b], [x - a, y + h, z], [x + a, y + h, z]], [0, b / l, -h / l], color);
    this.quad([[x + a, y, z + b], [x + a, y, z - b], [x + a, y + h, z]], [1, 0, 0], color);
    this.quad([[x - a, y, z - b], [x - a, y, z + b], [x - a, y + h, z]], [-1, 0, 0], color);
    this.quad([[x - a, y, z - b], [x + a, y, z - b], [x + a, y, z + b], [x - a, y, z + b]], [0, -1, 0], color); this.note('gable', [x, y, z, w, h, d, color], S, I);
  }
  // Gedrehter Quader: yaw um y, dann Neigung um die eigene x-Achse.
  tilt(x, y, z, w, h, d, color, yaw, pitch = 0, roll = 0) {
    const S = this.p.length / 3, I = this.i.length, m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')), v = new THREE.Vector3();
    for (const [nx, ny, nz, f] of FACES) { v.set(nx, ny, nz).applyMatrix4(m); const n = v.toArray(); this.quad(f.map(q => { v.set(q[0] * w / 2, (q[1] - .5) * h, q[2] * d / 2).applyMatrix4(m); return [v.x + x, v.y + y, v.z + z]; }), n, color); }
    this.note('raw', null, S, I, [x, y, z]); return this;
  }
  // Lichtfleck am Boden: innen farbig, außen schwarz (additiv = weicher Schein).
  pool(x, y, z, rx, rz, color, k = 1) {
    const s = this.p.length / 3, I = this.i.length; col.set(color); this.p.push(x, y, z); this.n.push(0, 1, 0); this.c.push(col.r * k, col.g * k, col.b * k);
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; this.p.push(x + Math.cos(a) * rx, y, z + Math.sin(a) * rz); this.n.push(0, 1, 0); this.c.push(0, 0, 0); this.i.push(s, s + 1 + (i + 1) % 14, s + 1 + i); }
    this.note('pool', null, s, I, [x, y, z]); return this;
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
    m.castShadow = m.receiveShadow = shadow && mat === MAT; this.ref.mesh = m;
    return m;
  }
}
Geo.tag = null; Geo.skin = false;
export function group(lit, glow, shadow = true, night = null) {
  const g = new THREE.Group();
  if (lit.p.length) g.add(lit.mesh(MAT, shadow));
  if (glow?.p.length) g.add(glow.mesh(GLOW));
  if (night?.p.length) { const m = night.mesh(NIGHT); m.renderOrder = 2; g.add(m); }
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
const HATGEO = {
  cap: (g, e) => g.box(0, 2.02, 0, .58, .2, .56, 0xff2f8f).box(0, 2.02, .4, .5, .06, .34, 0xff2f8f), shades: (g, e) => { g.box(0, 1.74, .27, .56, .16, .06, 0x15152a); e.box(0, 1.76, .31, .5, .07, .02, 0x19f0ff); },
  mohawk: (g, e) => { for (let i = 0; i < 5; i++) e.box(0, 2.05, -.26 + i * .13, .1, .3 + (i % 2) * .1, .11, 0xff3df2); }, helmet: (g, e) => { g.box(0, 1.98, -.03, .66, .26, .66, 0xffffff).box(0, 1.5, -.3, .66, .5, .12, 0xffffff); e.box(0, 1.68, .3, .56, .24, .04, 0xffc45c); },
  horns: (g, e) => { for (const s of [-1, 1]) e.box(s * .24, 2.1, 0, .12, .2, .12, 0xff2050).box(s * .3, 2.28, 0, .08, .2, .08, 0xff2050); }, halo: (g, e) => e.box(0, 2.42, .28, .6, .06, .08, 0xffe98a).box(0, 2.42, -.28, .6, .06, .08, 0xffe98a).box(.28, 2.42, 0, .08, .06, .6, 0xffe98a).box(-.28, 2.42, 0, .08, .06, .6, 0xffe98a),
  crown: (g, e) => { g.box(0, 2.1, 0, .6, .16, .58, 0xffc400); for (const [a, b] of [[-.25, .24], [0, .24], [.25, .24], [-.25, -.24], [0, -.24], [.25, -.24]]) g.box(a, 2.26, b, .12, .18, .1, 0xffc400); e.box(0, 2.13, .3, .12, .12, .03, 0xff3df2); },
};
export function addHat(fig, hat) { const f = HATGEO[hat]; if (!f) return; const p = cached(`hat${hat}`, () => { const g = new Geo(), e = new Geo(); f(g, e); return [g.build(), e.build()]; }); if (p[0].attributes.position.count) fig.add(lit(p[0])); if (p[1].attributes.position.count) fig.add(new THREE.Mesh(p[1], GLOW)); }
export function makeGun(k) {
  const c = { bat: 0xff3df2, blaster: 0x19f0ff, smg: 0xff3df2, shot: 0xffd84d, laser: 0x37ff9f, boom: 0xff7a1f }[k];
  const p = cached(`gun${k}`, () => { const g = new Geo(), e = new Geo(); if (k === 'bat') { g.box(0, -.75, .1, .1, .14, .3, 0x27304f); e.box(0, -.76, .75, .14, .14, 1.1, c); } else { const l = { blaster: .5, smg: .7, shot: .85, laser: 1.1, boom: 1 }[k], w = k === 'boom' ? .26 : .15; g.box(0, -.78, l / 2, w, w + .04, l, 0x33405f).box(0, -.92, .05, .1, .2, .14, 0x27304f); e.box(0, -.76, l + .02, w * .7, w * .7, .06, c).box(0, -.6, l * .45, .05, .05, l * .6, c); } return [g.build(), e.build()]; });
  const o = new THREE.Group(); o.add(lit(p[0]), new THREE.Mesh(p[1], GLOW)); return o;
}
export function makeDrone(c) {
  const p = cached(`drone${c}`, () => { const g = new Geo(), e = new Geo(); g.box(0, 0, 0, .9, .4, .9, 0x2b3358).box(0, .1, 0, 2.1, .1, .16, 0x44507a).box(0, .1, 0, .16, .1, 2.1, 0x44507a); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) e.box(a, .18, b, .55, .06, .55, c); e.box(0, .1, .46, .5, .16, .04, 0xff2050); return [g.build(), e.build()]; });
  const o = new THREE.Group(); o.add(lit(p[0]), new THREE.Mesh(p[1], GLOW)); return o;
}
export function makeFigure(shirt, pants = 0x27304f, look = 0, police = false) {
  const g = new THREE.Group(), skin = SKIN[look % 5], hair = police ? 'police' : HAIR[(look >> 1) % 5];
  g.add(lit(cached(`b${shirt}|${skin}|${hair}`, () => { const q = new Geo(); headTorso(q, shirt, skin, hair); return q.build(); })));
  const limb = (x, y, c, c2, w) => {
    const m = lit(cached(`l${c}|${c2}|${w}`, () => new Geo().box(0, -.55, 0, w, .55, w + .04, c).box(0, -.75, 0, w, .2, w + .06, c2).build()));
    m.position.set(x, y, 0); g.add(m); return m;
  };
  const la = limb(-.53, 1.48, shirt, skin, .24), ra = limb(.53, 1.48, shirt, skin, .24);
  const ll = limb(-.2, .75, pants, 0xf4f6ff, .34), rl = limb(.2, .75, pants, 0xf4f6ff, .34);
  g.userData.arm = ra; g.userData.aim = () => { ra.rotation.x = -1.5; la.rotation.x = -1.2; };
  g.userData.pose = (phase, amp) => {
    const s = Math.sin(phase) * amp; ll.rotation.x = s; rl.rotation.x = -s; la.rotation.x = -s; ra.rotation.x = s;
  };
  g.userData.air = () => { la.rotation.x = ra.rotation.x = -2.6; ll.rotation.x = .4; rl.rotation.x = -.4; };
  // 1 winken, 2 tanzen, 3 jubeln, 4 hinsetzen. Rückgabe: Höhenversatz
  g.userData.emote = (k, t) => {
    if (k === 1) { ra.rotation.x = -2.7 + Math.sin(t * 9) * .4; la.rotation.x = ll.rotation.x = rl.rotation.x = 0; return 0; }
    if (k === 2) { const s = Math.sin(t * 8); la.rotation.x = -1.5 + s; ra.rotation.x = -1.5 - s; ll.rotation.x = Math.max(0, s) * -.7; rl.rotation.x = Math.max(0, -s) * -.7; return Math.abs(s) * .16; }
    if (k === 3) { la.rotation.x = ra.rotation.x = -2.8 + Math.sin(t * 14) * .2; ll.rotation.x = rl.rotation.x = 0; return Math.abs(Math.sin(t * 7)) * .45; }
    if (k === 5) { la.rotation.x = ra.rotation.x = -2.9; ll.rotation.x = rl.rotation.x = 0; return Math.sin(t * 20) * .008; }
    if (k === 6) { la.rotation.x = ra.rotation.x = -.3; ll.rotation.x = -1.7; rl.rotation.x = -1.2; return -.72; }
    la.rotation.x = ra.rotation.x = -.6; ll.rotation.x = rl.rotation.x = -1.5; return -.58;
  };
  // Schwimmen: prone 0 = auf der Stelle treten, 1 = Kraulen. Arme kreisen, Beine schlagen.
  g.userData.swim = (phase, prone) => {
    if (prone > .4) { la.rotation.x = -(phase % 6.283); ra.rotation.x = -((phase + 3.14) % 6.283); ll.rotation.x = Math.sin(phase * 3) * .45; rl.rotation.x = -ll.rotation.x; }
    else { la.rotation.x = -1.25 + Math.sin(phase) * .45; ra.rotation.x = -1.25 - Math.sin(phase) * .45; ll.rotation.x = Math.sin(phase * 1.3) * .55; rl.rotation.x = -ll.rotation.x; }
  };
  g.rotation.order = 'YXZ';
  g.userData.sit = () => { la.rotation.x = ra.rotation.x = -1.1; ll.rotation.x = rl.rotation.x = -1.45; };
  return g;
}
// Sitzhöhe und Versatz nach vorn auf offenen Fahrzeugen
export const SEAT = { bike: [.38, -.2], jet: [.14, -.35], buggy: [-.32, -.2], boat: [.14, -.5] };
export function addRider(mesh, type, shirt, look = 0) { const q = SEAT[type]; if (!q) return null; const f = makeFigure(shirt, 0x27304f, look); f.position.set(0, q[0], q[1]); f.userData.sit(); mesh.add(f); return f; }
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
    } else if (type === 'dozer') {
      g.box(0, .75, -.3, 2.3, .9, 3.4, color).box(0, 1.65, -.9, 1.9, 1.25, 1.6, glass).box(0, 2.9, -.9, 2.1, .16, 1.8, color).box(0, .2, 2.25, 3.4, 1.5, .3, 0xffffff).box(0, .15, 2.45, 3.4, .3, .25, 0x8a93b0).box(-1, .7, 1.7, .25, .3, 1, dark).box(1, .7, 1.7, .25, .3, 1, dark).box(.7, 1.65, .7, .22, 1.1, .22, dark);
      for (const a of [-1.25, 1.25]) { g.box(a, .12, -.2, .7, .85, 4, dark); e.box(a, .5, -.2, .74, .12, 3.6, 0xff7a1f); } e.box(0, 1.72, 2.25, 3.4, .1, .32, 0xffd84d).box(0, 3.06, -.9, .5, .25, .5, 0xff7a1f); lights(.8, 1.42, 1.3);
    } else if (type === 'van') {
      g.box(0, .45, 0, 2.3, .6, 5, color).box(0, 1.05, -.7, 2.3, 1.5, 3.5, 0xf6f8ff).box(0, 1.05, 1.6, 2.2, 1, 1.2, glass).box(0, 2.05, 1.5, 2.2, .15, 1.3, color).box(0, 1.6, -.7, 2.34, .3, 3.52, color);
      for (const s of [-1, 1]) g.box(s * 1.12, 1.1, 1.05, .06, 1, .12, color).box(s * 1.2, 1.35, 2, .2, .3, .1, dark).box(s * 1.16, 1.12, .3, .02, 1.4, .05, 0xaab4d0); g.box(0, 1.1, -2.46, .05, 1.4, .02, 0xaab4d0).box(0, .5, 2.52, 2.1, .16, .1, dark);
      pads(1, 1.6); lights(.8, 2.52);
    } else if (type === 'flyer') {
      g.box(0, .5, 0, 1.7, .55, 4, color).box(0, 1.05, .2, 1.4, .6, 1.8, glass).box(0, 1.65, .1, 1.2, .1, 1.4, color).box(0, .7, -.6, 4.6, .16, 1.3, color).box(0, .95, -1.75, 1.6, .7, .2, color);
      for (const s of [-2.2, 2.2]) { g.box(s, .5, -.6, .7, .5, 1.6, dark); e.box(s, .4, -.6, .6, .1, 1.4, 0xff3df2).box(s, .6, -1.42, .5, .3, .05, cyan); }
      lights(.55, 2.02);
    } else if (type === 'jet') {
      g.box(0, .1, 0, .9, .5, 2.4, color).box(0, .6, -.4, .5, .25, 1, dark).box(0, .6, .6, .5, .5, .3, color).box(0, 1.08, .55, 1, .1, .1, dark); e.box(0, .2, -1.25, .5, .2, .06, cyan).box(0, .42, 0, .94, .08, 2.42, 0xff3df2);
    } else if (type === 'boat') {
      g.box(0, 0, -.4, 2.3, .8, 4.6, 0xffffff).box(0, .1, 2.3, 1.5, .7, 1.2, 0xffffff).box(0, .75, 1.3, 2, .5, .2, glass).box(0, .5, -.6, 1.6, .5, 1.2, color).box(0, .3, 0, 2.36, .2, 4, color); e.box(0, .15, -.4, 2.36, .1, 4.62, 0xff3df2).box(0, .2, -2.75, 1.4, .3, .06, cyan);
    } else if (type === 'buggy') {
      g.box(0, .5, 0, 1.7, .4, 3.2, color).box(0, .9, -.2, 1.3, .3, 1.2, dark); for (const a of [-.75, .75]) g.box(a, .9, .5, .1, .9, .1, 0xffffff).box(a, .9, -.9, .1, .9, .1, 0xffffff); g.box(0, 1.75, -.2, 1.65, .1, 1.6, 0xffffff); pads(1, 1.1, 0xffd84d); lights(.5, 1.62);
    } else if (type === 'truck') {
      g.box(0, .8, 0, 2.6, .9, 5, color).box(0, 1.7, .6, 2.2, .9, 1.8, glass).box(0, 2.6, .6, 2.2, .12, 1.8, color).box(0, 1.7, -1.6, 2.5, .3, 1.7, dark).box(0, .7, 2.6, 2.7, .7, .3, 0xffffff); pads(1.25, 1.6, 0xff7a1f); e.box(0, 2.75, 1.2, 1.8, .16, .16, 0xffffdd); lights(.9, 2.78, 1.2);
    } else if (type === 'hyper') {
      g.box(0, .35, 0, 2.1, .4, 4.7, color).box(0, .75, -.3, 1.5, .45, 2.1, 0x15152a).box(0, .75, -2.1, 2.2, .1, .5, color).box(0, .62, 1.6, 1.6, .15, 1.2, color); e.box(0, .52, 0, 2.14, .06, 4.72, 0xff3df2).box(0, 1.2, -.3, .1, .05, 2.1, cyan); pads(.98, 1.6, 0xff3df2); lights(.7, 2.37, .55);
    } else {
      const long = type === 'limo' ? 5.8 : 4.3, low = type === 'sport' ? .1 : 0;
      g.box(0, .42, 0, 2.05, .55 - low, long, color).box(0, .95 - low, -.25, 1.75, .6, long * .5, glass).box(0, 1.52 - low, -.3, 1.6, .1, long * .44, color);
      g.box(0, .34, 0, 2.1, .14, long * .94, dark).box(0, .46, long / 2 + .02, 1.95, .16, .12, dark).box(0, .46, -long / 2 - .02, 1.95, .16, .12, dark); // Schweller und Stoßfänger
      for (const s of [-1, 1]) { const hc = long * .25, y = .95 - low; for (const q of [-hc + .06, 0, hc - .06]) g.box(s * .86, y, -.25 + q, .07, .6, .1, color); for (const q of [-hc, 0, hc]) g.box(s * 1.02, .5, -.25 + q, .03, .42 - low, .04, dark); g.box(s * 1.08, y + .05, -.25 + hc - .1, .24, .14, .1, color).box(s * 1.03, .78 - low, -.55, .03, .05, .26, 0xe6ecff); }
      pads(.95, long * .33, type === 'sport' ? 0xff3df2 : type === 'limo' ? 0xffd84d : cyan); lights(.7, long / 2 + .02, .65);
      if (type === 'sport') g.box(0, 1.15, -1.95, 2, .1, .45, dark).box(-.8, .85, -1.95, .1, .35, .3, dark).box(.8, .85, -1.95, .1, .35, .3, dark);
      if (type === 'limo') g.box(0, .97, long / 2 - .9, .2, .12, 1.3, 0xffd84d);
      if (type === 'police') { g.box(0, .5, 0, 2.08, .3, 1.9, 0x1a3fd0); e.box(-.4, 1.62, -.3, .6, .2, .3, 0xff2244).box(.4, 1.62, -.3, .6, .2, .3, 0x2a6bff); }
    }
    const n = new Geo(), under = { sport: 0xff3df2, hyper: 0xff3df2, limo: 0xffd84d, bike: 0xff3df2, police: 0x2a6bff, truck: 0xff7a1f, dozer: 0xffd84d }[type] || cyan;
    n.pool(0, .04, 0, 2.5, 3.6, under, .75); if (type !== 'jet' && type !== 'boat') n.pool(0, .05, 7, 2.8, 5.2, 0xfff2c4, .5);
    return [g.build(), e.build(), n.build()];
  });
  const o = new THREE.Group(), n = new THREE.Mesh(parts[2], NIGHT); n.renderOrder = 2; o.add(lit(parts[0]), new THREE.Mesh(parts[1], GLOW), n); o.rotation.order = 'YXZ'; return o;
}
// Rammbock vor der Motorhaube, wird pro Stufe größer
export function makeRam(r, len, l) {
  const w = r * 1.7 + l * .1, z = len + r * .85, [a, b] = cached(`ram${w}|${z}|${l}`, () => { const g = new Geo(), e = new Geo(); g.box(0, .35, z, w, .28 + l * .12, .28, 0x8a93b0); for (const s of [-1, 1]) g.box(s * w * .3, .3, z - .3, .16, .3, .6, 0x222a44); if (l > 1) for (let i = -1; i < 2; i++) g.box(i * w * .32, .42, z + .25, .2, .2, .34, 0xffffff); e.box(0, .42 + l * .12 + .2, z, w, .07, .3, [0x19f0ff, 0xff3df2, 0xffd84d][l - 1]); return [g.build(), e.build()]; });
  const o = new THREE.Group(); o.add(lit(a), new THREE.Mesh(b, GLOW)); return o;
}
export function palmInto(g, x, z, s = 1, lean = 0, e = null) {
  let px = x; const cols = [0xb98a5a, 0xa67a4c];
  for (let i = 0; i < 6; i++) { px += lean * i * .09; g.box(px, i * 1.15 * s, z, (.5 - i * .035) * s, 1.18 * s, (.5 - i * .035) * s, cols[i % 2]); }
  const y = 6.95 * s; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + x, c = i % 2 ? 0x2fc98a : 0x25b07c, S = Math.sin(a), C = Math.cos(a); g.tilt(px + S * .95 * s, y + .12, z + C * .95 * s, .6 * s, .12, 1.9 * s, c, a, .1).tilt(px + S * 2.5 * s, y - .42 * s, z + C * 2.5 * s, .5 * s, .1, 1.7 * s, c, a, .62); }
  g.box(px, y - .4 * s, z, .7 * s, .5 * s, .7 * s, 0x8a5a3c); if (e) e.box(x, .5, z, .62 * s, .12, .62 * s, 0xff3df2).box(x + lean * .09, 1.4, z, .6 * s, .12, .6 * s, 0x19f0ff);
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
// Leuchtschild als Fläche (nicht als Sprite), z. B. für Fassaden.
export function neonSign(text, color, h, vertical = false) {
  if (typeof document === 'undefined') return new THREE.Object3D();
  const c = document.createElement('canvas'), x = c.getContext('2d'), F = '900 84px "Trebuchet MS",system-ui,sans-serif', ch = [...text]; x.font = F;
  if (vertical) { c.width = 128; c.height = ch.length * 92 + 30; } else { c.width = Math.ceil(x.measureText(text).width) + 60; c.height = 128; }
  x.font = F; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; const css = '#' + new THREE.Color(color).getHexString();
  for (const [w, s, b] of [[10, css, 26], [3, '#fff', 0]]) { x.lineWidth = w; x.strokeStyle = s; x.shadowColor = css; x.shadowBlur = b; if (vertical) ch.forEach((q, i) => x.strokeText(q, 64, 62 + i * 92)); else x.strokeText(text, c.width / 2, 68); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const W = c.width / c.height * h / 2, q = new THREE.BufferGeometry(); // Vorder- und Rückseite, damit die Schrift nie spiegelverkehrt ist
  q.setAttribute('position', new THREE.Float32BufferAttribute([-W, -h / 2, 0, W, -h / 2, 0, W, h / 2, 0, -W, h / 2, 0, W, -h / 2, 0, -W, -h / 2, 0, -W, h / 2, 0, W, h / 2, 0], 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2)); q.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  const m = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.userData.sign = true; SIGNS.push(m.material); return m;
}
export const SIGNS = [];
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
