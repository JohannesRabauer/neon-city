import * as THREE from 'three';
import { PIECES } from './logic.js';
import * as K from './looks.js';
import { surface, kindsFor, code } from './surface.js';

const col = new THREE.Color(), TAU = Math.PI * 2;
// Fester Zufall aus dem Ort: gleiche Stelle, gleiches Aussehen - bei allen Mitspielern
export const hash = (x, z = 0, k = 0) => { let h = Math.imul(Math.round(x * 16) + 7919, 374761393) ^ Math.imul(Math.round(z * 16) + 104729, 668265263) ^ Math.imul(k + 1, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const choose = (a, x, z = 0, k = 0) => a[Math.floor(hash(x, z, k) * a.length)];
// Farbe leicht verändern: f < 0 dunkler, > 0 heller, w: wärmer/kühler
const tc = new THREE.Color(); export const shade = (c, f, w = 0) => { tc.set(c); const s = 1 + f; tc.r = Math.min(1, tc.r * s * (1 + w)); tc.g = Math.min(1, tc.g * s); tc.b = Math.min(1, tc.b * s * (1 - w)); return tc.getHex(); };
export const PX = 1, NX = 2, PY = 4, NY = 8, PZ = 16, NZ = 32;
const FACES = [
  [1, 0, 0, [[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]]], [-1, 0, 0, [[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]]],
  [0, 1, 0, [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]], [0, -1, 0, [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]]],
  [0, 0, 1, [[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]]], [0, 0, -1, [[1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1]]],
];
export const MAT = surface(new THREE.MeshLambertMaterial({ vertexColors: true }));
export const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
// Nur nachts sichtbar: erleuchtete Fenster und Lichtkegel (additiv).
export const NIGHT = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

// Sammelt viele Quader in einer einzigen Geometrie (= ein Zeichenaufruf).
export class Geo {
  constructor(base = '') { this.base = base; this.mk = ''; this.k = []; this.p = []; this.n = []; this.c = []; this.i = []; this.ref = { mesh: null }; }
  // Merkt sich, welche Ecken zu welchem zerstörbaren Ding gehören.
  note(type, b, s, i, mid) { const t = Geo.tag; if (t) t.parts.push({ type, b, s, n: this.p.length / 3 - s, i, m: this.i.length - i, mk: this.mk, ref: this.ref, mid, skin: Geo.skin }); }
  // Material für alles Folgende, unabhängig von der Farbe ('' = wieder nach Farbe)
  as(kind = '') { this.mk = kind; return this; }
  quad(pts, n, color, axis = 0) { // n: eine Normale oder je Ecke eine (weiche Rundung)
    const s = this.p.length / 3; col.set(color);
    const m = code(this.mk, axis), each = Array.isArray(n[0]); pts.forEach((q, i) => { this.p.push(q[0], q[1], q[2]); const o = each ? n[i] : n; this.n.push(o[0], o[1], o[2]); this.c.push(col.r, col.g, col.b); this.k.push(m); });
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
    this.quad([[x - a, y, z - b], [x + a, y, z - b], [x + a, y, z + b], [x - a, y, z + b]], [0, -1, 0], color); this.note('gable', [x, y, z, w, h, d, color], S, I); return this;
  }
  // Gedrehter Quader: yaw um y, dann Neigung um die eigene x-Achse.
  tilt(x, y, z, w, h, d, color, yaw, pitch = 0, roll = 0) {
    const S = this.p.length / 3, I = this.i.length, m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')), v = new THREE.Vector3();
    for (const [nx, ny, nz, f] of FACES) { v.set(nx, ny, nz).applyMatrix4(m); const n = v.toArray(); this.quad(f.map(q => { v.set(q[0] * w / 2, (q[1] - .5) * h, q[2] * d / 2).applyMatrix4(m); return [v.x + x, v.y + y, v.z + z]; }), n, color); }
    this.note('raw', null, S, I, [x, y, z]); return this;
  }
  // Lichtfleck am Boden: innen farbig, außen schwarz (additiv = weicher Schein).
  pool(x, y, z, rx, rz, color, k = 1) {
    const s = this.p.length / 3, I = this.i.length; col.set(color); this.p.push(x, y, z); this.n.push(0, 1, 0); this.c.push(col.r * k, col.g * k, col.b * k); this.k.push(0);
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; this.p.push(x + Math.cos(a) * rx, y, z + Math.sin(a) * rz); this.n.push(0, 1, 0); this.c.push(0, 0, 0); this.k.push(0); this.i.push(s, s + 1 + (i + 1) % 14, s + 1 + i); }
    this.note('pool', null, s, I, [x, y, z]); return this;
  }
  // --- Runde Formen. Farbe: eine oder mehrere im Wechsel je Segment ---
  // Zylinder oder Kegel. dir 'y': steht auf y; 'x'/'z': liegt, Mitte bei (x,y,z), h = Länge
  cyl(x, y, z, r0, r1, h, color, n = 10, dir = 'y', caps = 3) {
    n = seg(n, Math.min(n, 5), color);
    const S = this.p.length / 3, I = this.i.length, cs = Array.isArray(color) ? color : [color], k = (r0 - r1) / h, q = 1 / Math.hypot(1, k);
    const at = (a, r, t) => { const u = Math.cos(a) * r, v = Math.sin(a) * r; return dir === 'y' ? [x + u, y + t * h, z - v] : dir === 'x' ? [x + (t - .5) * h, y + u, z + v] : [x - v, y + u, z + (t - .5) * h]; };
    const no = a => { const u = Math.cos(a) * q, v = Math.sin(a) * q, w = k * q; return dir === 'y' ? [u, w, -v] : dir === 'x' ? [w, u, v] : [-v, u, w]; }, axis = (a, b) => { const m = no((a + b) / 2); return dir === 'y' ? (Math.abs(m[0]) > Math.abs(m[2]) ? 1 : 3) : Math.abs(m[1]) > .7 ? 2 : dir === 'x' ? 3 : 1; };
    for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, c = cs[i % cs.length]; if (r1 > 0) this.quad([at(a, r0, 0), at(b, r0, 0), at(b, r1, 1), at(a, r1, 1)], [no(a), no(b), no(b), no(a)], c, axis(a, b)); else this.quad([at(a, r0, 0), at(b, r0, 0), at(a, 0, 1)], [no(a), no(b), no((a + b) / 2)], c, axis(a, b)); }
    for (const [bit, r, t] of [[1, r0, 0], [2, r1, 1]]) if (caps & bit && r > 0) { const ax = dir === 'y' ? [0, t * 2 - 1, 0] : dir === 'x' ? [t * 2 - 1, 0, 0] : [0, 0, t * 2 - 1]; for (let i = 0; i < n; i += 2) { const a = i / n * TAU, b = (i + 1) / n * TAU, d = Math.min(i + 2, n) / n * TAU, c = cs[i % cs.length], o = at(0, 0, t), P = t ? [o, at(a, r, t), at(b, r, t), at(d, r, t)] : [o, at(d, r, t), at(b, r, t), at(a, r, t)]; this.quad(P, ax, c); } }
    this.note('raw', null, S, I, dir === 'y' ? [x, y + h / 2, z] : [x, y, z]); return this;
  }
  // Kugel oder Ellipsoid um (x,y,z). bump > 0: knubbelig wie Laub oder Fels, half: nur obere Hälfte
  ball(x, y, z, rx, ry, rz, color, n = 8, m = 5, bump = 0, half = false) {
    n = seg(n, Math.min(n, 5), color); m = seg(m, 3);
    const S = this.p.length / 3, I = this.i.length, V = [], cs = Array.isArray(color) ? color : [color];
    for (let j = 0; j <= m; j++) { const t = j / m * (half ? .5 : 1) * Math.PI, row = []; for (let i = 0; i <= n; i++) { const a = (i % n) / n * TAU, s = Math.sin(t), d = [Math.cos(a) * s, Math.cos(t), Math.sin(a) * s], f = bump && j && j < m ? 1 + (hash(x + i % n, z + j, 3) - .5) * bump : 1, l = Math.hypot(d[0] / rx, d[1] / ry, d[2] / rz) || 1; row.push([[x + d[0] * rx * f, y + d[1] * ry * f, z + d[2] * rz * f], [d[0] / rx / l, d[1] / ry / l, d[2] / rz / l]]); } V.push(row); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = V[j][i], b = V[j][i + 1], c = V[j + 1][i + 1], d = V[j + 1][i], N = a[1].map((v, k) => Math.abs(v + b[1][k] + c[1][k] + d[1][k])), ax = N[1] > N[0] && N[1] > N[2] ? 2 : N[0] > N[2] ? 1 : 3, k = cs[i % cs.length]; if (!j) this.quad([a[0], c[0], d[0]], [a[1], c[1], d[1]], k, ax); else if (j === m - 1 && !half) this.quad([a[0], b[0], c[0]], [a[1], b[1], c[1]], k, ax); else this.quad([a[0], b[0], c[0], d[0]], [a[1], b[1], c[1], d[1]], k, ax); }
    this.note('raw', null, S, I, [x, y, z]); return this;
  }
  // Quader mit gerundeten Kanten (b = Radius), Mitte unten wie box()
  rbox(x, y, z, w, h, d, color, b = .08) {
    const S = this.p.length / 3, I = this.i.length, H = [w / 2, h / 2, d / 2], C0 = [x, y + h / 2, z]; b = Math.min(b, H[0] * .95, H[1] * .95, H[2] * .95);
    const P = (s, f) => C0.map((c, k) => c + s[k] * (H[k] - (k === f ? 0 : b))), nf = (k, s) => { const n = [0, 0, 0]; n[k] = s; return n; }, face = (pts, ns, ax) => { const [a, c, e] = pts, u = c.map((v, k) => v - a[k]), v = e.map((q, k) => q - a[k]), m = ns.reduce((o, n) => o.map((q, k) => q + n[k]), [0, 0, 0]), f = (u[1] * v[2] - u[2] * v[1]) * m[0] + (u[2] * v[0] - u[0] * v[2]) * m[1] + (u[0] * v[1] - u[1] * v[0]) * m[2]; f < 0 ? this.quad([...pts].reverse(), [...ns].reverse(), color, ax) : this.quad(pts, ns, color, ax); }, AX = [1, 2, 3];
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { const i = (k + 1) % 3, j = (k + 2) % 3, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => { const o = [0, 0, 0]; o[k] = s; o[i] = p; o[j] = q; return P(o, k); }); face(c, c.map(() => nf(k, s)), AX[k]); }
    for (let k = 0; k < 3; k++) { const i = (k + 1) % 3, j = (k + 2) % 3; for (const p of [-1, 1]) for (const q of [-1, 1]) { const o = t => { const v = [0, 0, 0]; v[k] = t; v[i] = p; v[j] = q; return v; }; face([P(o(-1), i), P(o(1), i), P(o(1), j), P(o(-1), j)], [nf(i, p), nf(i, p), nf(j, q), nf(j, q)], AX[i]); } }
    for (const a of [-1, 1]) for (const c of [-1, 1]) for (const e of [-1, 1]) { const o = [a, c, e]; face([P(o, 0), P(o, 1), P(o, 2)], [nf(0, a), nf(1, c), nf(2, e)], 2); }
    this.note('raw', null, S, I, [x, y + h / 2, z]); return this;
  }
  // Karosserie: Seitenprofil [z, y, halbe Breite] im Kreis um die x-Achse, weich verlaufend
  hull(x, pts, color) {
    const S = this.p.length / 3, I = this.i.length, n = pts.length; let A = 0, cy = 0, cz = 0; pts.forEach(([z, y], i) => { const [q, w] = pts[(i + 1) % n]; A += z * w - q * y; cy += y / n; cz += z / n; }); if (A < 0) pts = [...pts].reverse();
    const N = pts.map(([z, y], i) => { const [q, w] = pts[(i + 1) % n], l = Math.hypot(q - z, w - y) || 1; return [0, -(q - z) / l, (w - y) / l]; }), mix = (a, b) => { if (a[1] * b[1] + a[2] * b[2] < .5) return null; const v = [0, a[1] + b[1], a[2] + b[2]], l = Math.hypot(v[1], v[2]); return v.map(q => q / l); };
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], m = N[i], p = mix(N[(i + n - 1) % n], m) || m, q = mix(m, N[(i + 1) % n]) || m; this.quad([[x + a[2], a[1], a[0]], [x - a[2], a[1], a[0]], [x - b[2], b[1], b[0]], [x + b[2], b[1], b[0]]].reverse(), [q, q, p, p], color, Math.abs(m[1]) > .7 ? 2 : 3); }
    for (const s of [-1, 1]) { const w = pts.reduce((o, p) => o + p[2] / n, 0); for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], P = [[x + s * w, cy, cz], [x + s * a[2], a[1], a[0]], [x + s * b[2], b[1], b[0]]]; const u = P[1].map((v, k) => v - P[0][k]), v = P[2].map((q, k) => q - P[0][k]), c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...c) || 1, f = c[0] * s < 0 ? -1 : 1, o = c.map(q => q * f / l); this.quad(f < 0 ? [P[0], P[2], P[1]] : P, o, color, 1); } }
    this.note('raw', null, S, I, [x, cy, cz]); return this;
  }
  // Alles seit Ecke S um (x,y,z) neigen oder zur Seite ziehen (dx je Höhe h über y)
  turn(S, x, y, z, pitch, yaw = 0) { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')), v = new THREE.Vector3(); for (let i = S * 3; i < this.p.length; i += 3) { v.set(this.p[i] - x, this.p[i + 1] - y, this.p[i + 2] - z).applyMatrix4(m); this.p[i] = v.x + x; this.p[i + 1] = v.y + y; this.p[i + 2] = v.z + z; v.set(this.n[i], this.n[i + 1], this.n[i + 2]).applyMatrix4(m); this.n[i] = v.x; this.n[i + 1] = v.y; this.n[i + 2] = v.z; } return this; }
  shear(S, y, h, dx) { for (let i = S * 3; i < this.p.length; i += 3) this.p[i] += (this.p[i + 1] - y) / h * dx; return this; }
  // Hohler Turmring aus n Blöcken: bricht Stück für Stück
  ring(x, y, z, r, t, h, color, n = 14) { for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU; this.tilt(x + Math.sin(a) * (r - t / 2), y + h / 2, z + Math.cos(a) * (r - t / 2), 2 * r * Math.tan(Math.PI / n) + .01, h, t, Array.isArray(color) ? color[i % color.length] : color, a); } return this; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('kind', new THREE.BufferAttribute(kindsFor(this.c, this.base, this.k), 1));
    g.setIndex(this.i);
    return g;
  }
  mesh(mat = MAT, shadow = true) {
    const m = new THREE.Mesh(this.build(), mat);
    m.castShadow = m.receiveShadow = shadow && mat === MAT; this.ref.mesh = m; if (this.i.length > 24000) this.split(m);
    return m;
  }
  // Große Netze in Kacheln zeichnen: gleiche Ecken, eigene Dreieckslisten. So entfällt alles außerhalb von Bild und Schattenfeld.
  split(m) {
    const by = new Map(), p = this.p, I = this.i; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, k = Math.floor((p[a] + p[b] + p[c]) / 270) * 4096 + Math.floor((p[a + 2] + p[b + 2] + p[c + 2]) / 270); let l = by.get(k); if (!l) by.set(k, l = []); l.push(I[i], I[i + 1], I[i + 2]); }
    for (const l of by.values()) {
      const g = new THREE.BufferGeometry(), b = new THREE.Box3(), v = new THREE.Vector3(); Object.assign(g.attributes, m.geometry.attributes); g.setIndex(l); for (const i of l) b.expandByPoint(v.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2])); g.boundingSphere = b.getBoundingSphere(new THREE.Sphere());
      const o = new THREE.Mesh(g, m.material); o.castShadow = m.castShadow; o.receiveShadow = m.receiveShadow; if (m.material === NIGHT) o.renderOrder = 2; m.add(o);
    }
    m.layers.disableAll(); // das Original bleibt nur als Verzeichnis für die Zerstörung
  }
}
Geo.tag = null; Geo.skin = false; Geo.lod = 1; // lod < 1: Rundungen mit weniger Ecken (Handys)
const seg = (n, min, c) => { n = Math.max(min, Math.round(n * Geo.lod)); const l = Array.isArray(c) ? c.length : 1; return Math.ceil(n / l) * l; };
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
const HAIR = [0x3b2417, 0x111122, 0xff4fa3, 0x7c4dff, 0xf2c14e], HAIR2 = [0x8a4b20, 0xd9d2c8, 0x37c8ff, 0x5a2a1a, 0xe8733a];
function face(g, skin, hair, mouth = .16) {
  const eye = 0x15152a; g.as('none').cyl(0, 1.44, 0, .13, .13, .14, skin, 7, 'y', 0).rbox(0, 1.52, 0, .5, .5, .48, skin, .13);
  g.box(-.12, 1.75, .235, .09, .11, .02, 0xffffff).box(.12, 1.75, .235, .09, .11, .02, 0xffffff).box(-.115, 1.755, .243, .05, .09, .02, eye).box(.115, 1.755, .243, .05, .09, .02, eye).box(0, 1.615, .235, mouth, .035, .02, 0x9b3b3b).rbox(0, 1.67, .25, .07, .08, .07, shade(skin, -.08), .03);
  for (const q of [-1, 1]) g.box(q * .12, 1.865, .24, .12, .025, .02, shade(hair, -.2)).ball(q * .26, 1.75, 0, .04, .07, .06, skin, 5, 3); g.as();
}
// Frisuren in der Reihenfolge von HAIRS. low: flach, damit der Hut passt
function hairInto(g, st, hair, low = false) {
  const H = g.as('cloth'); if (low && (st === 3 || st === 4)) st = 0;
  if (st === 0) H.rbox(0, 1.94, -.02, .55, .16, .53, hair, .07).rbox(0, 1.68, -.21, .54, .36, .14, hair, .06); // kurz
  if (st === 1) { H.rbox(0, 1.93, -.03, .56, .18, .54, hair, .08).rbox(0, 1.28, -.24, .58, .72, .16, hair, .07); for (const q of [-1, 1]) H.rbox(q * .27, 1.42, -.08, .09, .56, .3, hair, .04); } // lang
  if (st === 2) low ? H.ball(0, 1.88, -.1, .37, .2, .35, hair, 9, 5, .25) : H.ball(0, 1.95, -.05, .37, .3, .36, hair, 9, 5, .25); // Locken
  if (st === 3) H.rbox(0, 1.95, -.02, .54, .13, .52, hair, .06).ball(0, 2.13, -.16, .14, .14, .14, hair, 7, 4); // Dutt
  if (st === 4) { H.rbox(0, 1.94, .02, .55, .14, .5, hair, .06).tilt(.1, 2.07, .12, .34, .12, .3, hair, .2, -.2); H.rbox(0, 1.72, -.22, .52, .26, .1, hair, .04); } // Tolle
  if (st === 5) H.rbox(0, 1.94, -.02, .55, .14, .53, hair, .07).rbox(0, 1.76, -.21, .52, .26, .12, hair, .05).ball(0, 1.92, -.34, .1, .1, .1, hair, 7, 4).as('none').ball(0, 1.9, -.29, .075, .075, .05, 0xff3da5, 7, 4).as('cloth').ball(0, 1.62, -.41, .1, .32, .09, hair, 7, 5); // Pferdeschwanz
  if (st === 6) { H.rbox(0, 1.93, -.03, .56, .16, .53, hair, .07).rbox(0, 1.72, -.22, .52, .28, .1, hair, .04); for (const q of [-1, 1]) { for (let i = 0; i < 4; i++) H.ball(q * (.3 + i * .012), 1.68 - i * .13, .02, .085 - i * .008, .085, .085 - i * .008, hair, 7, 4); g.as('none').ball(q * .345, 1.2, .02, .06, .045, .06, 0x19f0ff, 6, 3).as('cloth'); } } // Zöpfe
  if (st === 7) low ? H.ball(0, 1.82, -.24, .46, .25, .32, hair, 10, 6, .1).rbox(0, 1.9, -.02, .54, .14, .53, hair, .06) : H.ball(0, 2.09, -.12, .47, .4, .4, hair, 11, 7, .1).ball(0, 1.8, -.2, .42, .27, .27, hair, 9, 5, .1); // Afro
  if (st === 8) H.rbox(0, 1.86, -.02, .515, .18, .5, hair, .09).rbox(0, 1.7, -.13, .515, .24, .25, hair, .05); // Stoppeln
  g.as();
}
function beardInto(g, be, hair) {
  g.as('cloth'); if (be === 1) { g.rbox(0, 1.5, .17, .42, .1, .17, hair, .05).box(0, 1.65, .25, .24, .035, .025, hair); for (const q of [-1, 1]) g.rbox(q * .2, 1.52, .16, .1, .2, .16, hair, .04); }
  if (be === 2) for (const q of [-1, 1]) g.tilt(q * .075, 1.648, .256, .14, .045, .03, hair, 0, 0, q * -.22); g.as();
}
// look (0..39) bestimmt Haut, Frisur und Kleidung - gleiche Zahl, gleicher Mensch
function headTorso(g, shirt, skin, hat, look = 0) {
  const hair = hat === 'police' ? 0x2a1a14 : look % 3 ? hat : HAIR2[look % 5], st = hat === 'police' ? 0 : (look * 7 + 1) % 6, top = (look * 5) % 7, dark = shade(shirt, -.35);
  g.rbox(0, .72, 0, .8, .8, .44, shirt, .13); face(g, skin, hair, look % 4 ? .16 : .22);
  if (hat === 'police') g.cyl(0, 1.98, 0, .29, .34, .13, 0x1a3fd0, 10).cyl(0, 1.95, .02, .3, .3, .05, 0x10246e, 10).box(0, 1.95, .3, .42, .04, .18, 0x10246e).as('none').ball(0, 2.05, .3, .06, .07, .03, 0xffd84d, 6, 3).as().box(-.2, 1.2, .225, .14, .14, .03, 0xffd84d).box(0, .74, 0, .83, .1, .47, 0x15152a);
  else {
    if (st === 5) { hairInto(g, 0, hair); beardInto(g, 1, hair); } else hairInto(g, st, hair);
    if (top === 1) g.rbox(0, 1.02, 0, .82, .1, .46, 0xffffff, .13).rbox(0, 1.2, 0, .82, .06, .46, 0xffffff, .13); // Streifen
    if (top === 2) { for (const q of [-1, 1]) g.box(q * .27, .74, .215, .24, .76, .03, dark); g.box(0, .76, .222, .3, .72, .01, 0xf4f7ff); } // offene Jacke
    if (top === 3) { g.rbox(0, .84, -.31, .52, .56, .22, dark, .08); for (const q of [-1, 1]) g.box(q * .25, .95, .215, .08, .52, .03, dark); } // Rucksack
    if (top === 4) g.box(.12, 1.2, .222, .16, .16, .01, 0xffffff).cyl(0, 1.42, .02, .2, .17, .07, dark, 8, 'y', 0); // Emblem und Kragen
    if (top === 5) g.rbox(0, .78, 0, .83, .13, .47, 0x5b3f30, .06).box(0, .74, .235, .12, .1, .02, 0xffd84d); // Gürtel
    if (top === 6) g.box(0, .95, .222, .34, .34, .01, dark).box(0, .98, .228, .22, .05, .01, 0xffffff);
    if (look % 5 === 3) { for (const q of [-1, 1]) g.box(q * .12, 1.735, .255, .17, .13, .02, look % 2 ? 0x15152a : 0x9be8ff); g.box(0, 1.79, .255, .4, .025, .025, 0x15152a); } // Brille
  }
}
const SHOE = [0xf4f6ff, 0x3a2a20, 0xff5c7a, 0x15152a, 0x37c8ff, 0xffd84d];
// Bewegliche Figur mit Armen und Beinen.
const HATGEO = {
  hard: g => { g.as('none').ball(0, 1.96, -.03, .44, .3, .46, 0xffd21f, 12, 7, 0, true).cyl(0, 1.95, .05, .5, .5, .05, 0xffd21f, 14).box(0, 2.22, -.03, .1, .06, .5, 0xffffff).as(); },
  cap: (g, e) => g.box(0, 2.02, 0, .58, .2, .56, 0xff2f8f).box(0, 2.02, .4, .5, .06, .34, 0xff2f8f), shades: (g, e) => { g.box(0, 1.74, .27, .56, .16, .06, 0x15152a); e.box(0, 1.76, .31, .5, .07, .02, 0x19f0ff); },
  mohawk: (g, e) => { for (let i = 0; i < 5; i++) e.box(0, 2.05, -.26 + i * .13, .1, .3 + (i % 2) * .1, .11, 0xff3df2); }, helmet: (g, e) => { g.box(0, 1.98, -.03, .66, .26, .66, 0xffffff).box(0, 1.5, -.3, .66, .5, .12, 0xffffff); e.box(0, 1.68, .3, .56, .24, .04, 0xffc45c); },
  horns: (g, e) => { for (const s of [-1, 1]) e.box(s * .24, 2.1, 0, .12, .2, .12, 0xff2050).box(s * .3, 2.28, 0, .08, .2, .08, 0xff2050); }, halo: (g, e) => e.box(0, 2.42, .28, .6, .06, .08, 0xffe98a).box(0, 2.42, -.28, .6, .06, .08, 0xffe98a).box(.28, 2.42, 0, .08, .06, .6, 0xffe98a).box(-.28, 2.42, 0, .08, .06, .6, 0xffe98a),
  cowboy: (g, e) => { g.as('cloth').cyl(0, 2, 0, .56, .58, .05, 0x8a5a34, 16).cyl(0, 2.03, 0, .32, .27, .3, 0x9a673d, 12).cyl(0, 2.05, 0, .325, .32, .07, 0x3a2a20, 12).as('none').ball(0, 2.09, .32, .06, .06, .03, 0xffd84d, 5, 3); },
  tophat: (g, e) => { g.as('cloth').cyl(0, 2, 0, .46, .46, .05, 0x1a1a2c, 18).cyl(0, 2.03, 0, .3, .34, .5, 0x1a1a2c, 16).cyl(0, 2.06, 0, .312, .316, .1, 0xe02a3c, 16); },
  phones: (g, e) => { for (let i = 0; i < 7; i++) { const a = (i - 3) * .42; g.as('none').tilt(Math.sin(a) * .34, 1.8 + Math.cos(a) * .36, 0, .17, .06, .1, 0x2b2f4a, 0, 0, -a); } for (const q of [-1, 1]) { g.cyl(q * .33, 1.74, 0, .16, .16, .12, 0x2b2f4a, 12, 'x'); e.cyl(q * .4, 1.74, 0, .1, .1, .02, 0x19f0ff, 12, 'x'); } },
  ears: (g, e) => { g.as('none'); for (const q of [-1, 1]) { g.tilt(q * .19, 2.16, 0, .22, .16, .1, 0x2b2f4a, 0, 0, q * -.2).tilt(q * .215, 2.27, 0, .12, .14, .09, 0x2b2f4a, 0, 0, q * -.2); e.tilt(q * .19, 2.17, .055, .12, .12, .02, 0xff4fa3, 0, 0, q * -.2); } g.box(0, 2.08, 0, .56, .04, .08, 0x2b2f4a); },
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
  g.add(lit(cached(`b${shirt}|${skin}|${hair}|${look % 210}`, () => { const q = new Geo('cloth'); headTorso(q, shirt, skin, hair, look); return q.build(); })));
  const limb = (x, y, c, c2, w) => {
    const arm = w < .3, short = arm && look % 3 === 1, m = lit(cached(`l${c}|${c2}|${w}|${short}`, () => { const q = new Geo('cloth'), r = w / 2; if (short) q.cyl(0, -.26, 0, r + .01, r + .025, .28, c, 8).as('none').cyl(0, -.62, 0, r * .8, r * .85, .38, c2, 7); else q.cyl(0, -.57, 0, r * (arm ? .95 : .88), r + .02, .59, c, 8); if (arm) q.as('none').ball(0, -.66, .01, r * .95, .11, r, c2, 7, 4); else q.rbox(0, -.75, .05, w * .92, .2, w + .14, c2, .06).box(0, -.75, .05, w * .94, .05, w + .16, 0xffffff); return q.build(); }));
    m.position.set(x, y, 0); g.add(m); return m;
  };
  const la = limb(-.53, 1.48, shirt, skin, .24), ra = limb(.53, 1.48, shirt, skin, .24);
  const ll = limb(-.2, .75, pants, SHOE[look % 6], .34), rl = limb(.2, .75, pants, SHOE[look % 6], .34);
  return rig(g, la, ra, ll, rl);
}
// Bewegungen. back(Schritt, Schwung) bewegt Umhang oder Flügel mit
function rig(g, la, ra, ll, rl, back) {
  g.userData.arm = ra; g.userData.aim = () => { ra.rotation.x = -1.5; la.rotation.x = -1.2; };
  g.userData.pose = (phase, amp) => {
    const s = Math.sin(phase) * amp; ll.rotation.x = s; rl.rotation.x = -s; la.rotation.x = -s; ra.rotation.x = s; back?.(phase, amp);
  };
  g.userData.air = () => { la.rotation.x = ra.rotation.x = -2.6; ll.rotation.x = .4; rl.rotation.x = -.4; back?.(performance.now() / 90, 1.2); };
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
// --- Spielfigur: frei gestaltet (looks.js) und mit Kleidung aus dem STYLE-SHOP ---
const LOWHAT = new Set(['cap', 'mohawk', 'helmet', 'crown', 'cowboy', 'tophat', 'phones']), INK = 0x15152a;
// Outfits in der Reihenfolge von OUTFITS: Farben für Körper, Hose, Schuhe, Handschuhe, dazu Einzelheiten
const OUTFIT = [null,
  { c: 0xff6b6b, p: 0xf0dcb8, s: 0x8a5a34, short: 1, f: g => { const F = [0xffd84d, 0xffffff, 0x37e09a, 0xff9ad0]; g.as('cloth'); for (let i = 0; i < 14; i++) { const x = ((i * 37) % 62 - 31) / 100, y = .82 + (i * 53 % 58) / 100, z = i % 2 ? .224 : -.224; g.ball(x, y, z, .07, .07, .012, F[i % 4], 6, 3).ball(x, y, z * 1.02, .025, .025, .012, F[(i + 1) % 4], 5, 3); } g.box(0, 1.28, .222, .14, .24, .01, 0xffe0c2); for (const q of [-1, 1]) g.tilt(q * .1, 1.42, .2, .16, .12, .06, 0xffffff, 0, -.2, q * .5); } },
  { c: 0x241a52, p: 0x15152a, s: 0xffffff, f: (g, e) => { g.as('cloth').rbox(0, 1.36, -.18, .56, .24, .24, 0x2e2268, .09).rbox(0, .84, .2, .5, .22, .07, 0x1a1240, .03); e.box(0, 1.16, .222, .8, .05, .02, 0x19f0ff).box(0, 1.07, .222, .8, .03, .02, 0xff3df2).box(0, 1.16, -.222, .8, .05, .02, 0x19f0ff).box(0, 1.07, -.222, .8, .03, .02, 0xff3df2); for (const q of [-1, 1]) e.box(q * .1, 1.2, .23, .025, .22, .02, 0xffffff); }, a: (g, e) => e.cyl(0, -.42, 0, .145, .145, .05, 0x19f0ff, 9).cyl(0, -.5, 0, .143, .143, .025, 0xff3df2, 9) },
  { c: 0xe02a3c, p: 0xe02a3c, s: 0xffffff, f: g => { g.as('cloth').box(0, .76, .222, .03, .72, .012, 0xffffff).cyl(0, 1.42, 0, .2, .17, .1, 0xffffff, 9, 'y', 0).box(.2, 1.24, .222, .14, .05, .012, 0xffffff); }, a: (g, e, q) => { for (const z of [-.05, .05]) g.box(q * .13, -.55, z, .012, .55, .03, 0xffffff); }, l: (g, e, q) => { for (const z of [-.05, .05]) g.box(q * .172, -.54, z, .012, .54, .03, 0xffffff); } },
  { c: 0x3a2a2c, p: 0x2f4666, s: 0x2a2024, f: g => { g.box(0, .76, .222, .26, .7, .012, 0xf4f7ff); for (const q of [-1, 1]) g.as('cloth').tilt(q * .21, 1.32, .225, .15, .3, .03, 0x4d393b, 0, 0, q * .32).as('none').box(q * .145, .78, .23, .022, .52, .015, 0xc9d2ea).box(q * .28, .9, .225, .12, .02, .012, 0xc9d2ea); g.box(0, .73, 0, .82, .09, .46, 0x15152a).box(0, .73, .235, .13, .09, .02, 0xc9d2ea); } },
  { c: 0x232a4d, p: 0x232a4d, s: 0x15152a, f: g => { g.box(0, 1.02, .222, .24, .48, .012, 0xffffff).box(0, 1.06, .232, .07, .4, .012, 0xe02a3c).box(0, 1.42, .225, .1, .08, .03, 0xb01c2e); for (const q of [-1, 1]) g.as('cloth').tilt(q * .15, 1.2, .23, .1, .54, .02, 0x343d6b, 0, 0, q * -.2).tilt(q * .08, 1.46, .2, .13, .07, .05, 0xffffff, 0, 0, q * .5); g.as('none').ball(0, .94, .235, .022, .022, .012, 0xffd84d, 5, 3).ball(0, .84, .235, .022, .022, .012, 0xffd84d, 5, 3).box(-.27, 1.22, .225, .11, .05, .012, 0xe02a3c); }, a: g => g.cyl(0, -.59, 0, .132, .132, .05, 0xffffff, 8) },
  { c: 0x1c1c30, p: 0x1c1c30, s: 0x15152a, h: 0x15152a, mask: 1, f: (g, e) => { g.as('cloth').rbox(0, 1.52, .005, .52, .19, .5, 0x1c1c30, .1).rbox(0, .76, 0, .83, .14, .47, 0xc21f3a, .05).tilt(.3, .6, .22, .1, .36, .03, 0xc21f3a, 0, 0, .1); g.rbox(0, 1.9, 0, .56, .09, .53, 0xc21f3a, .04).tilt(-.08, 1.76, -.31, .09, .36, .03, 0xc21f3a, 0, .35, .1).tilt(.06, 1.78, -.3, .09, .3, .03, 0xc21f3a, 0, .3, -.15); for (const q of [-1, 1]) g.tilt(0, 1.1, q * .226, .07, .84, .012, 0x3a3a5c, 0, 0, q * .7); }, a: g => { for (let i = 0; i < 3; i++) g.cyl(0, -.54 + i * .08, 0, .137, .137, .03, 0x4a4a6c, 8); } },
  { c: 0xf4f6ff, p: 0xf4f6ff, s: 0x8a93b0, h: 0xff7a1f, f: (g, e) => { g.as('paint').cyl(0, 1.4, 0, .27, .24, .13, 0x8a93b0, 12, 'y', 0).rbox(0, .94, .2, .46, .3, .09, 0x8a93b0, .04).rbox(0, .73, 0, .84, .1, .47, 0xff7a1f, .04); e.box(-.13, 1.1, .248, .08, .06, .01, 0xff3d5c).box(0, 1.1, .248, .08, .06, .01, 0xffd84d).box(.13, 1.1, .248, .08, .06, .01, 0x37ff9f).box(0, .98, .248, .34, .06, .01, 0x19f0ff); }, a: g => g.cyl(0, -.3, 0, .15, .15, .07, 0xff7a1f, 9).cyl(0, -.56, 0, .15, .15, .05, 0x8a93b0, 9), l: g => g.cyl(0, -.32, 0, .185, .185, .07, 0xff7a1f, 9) },
  { c: 0x2a5bff, p: 0x2a5bff, s: 0xe02a3c, h: 0xe02a3c, eyes: 0xe02a3c, f: (g, e) => { g.as('cloth').rbox(0, .7, 0, .82, .16, .46, 0xe02a3c, .06).as('none').box(0, .84, 0, .82, .07, .46, 0xffc93a).box(0, .83, .235, .14, .1, .02, 0xfff1a0); e.tilt(.05, 1.26, .23, .1, .26, .015, 0xffe14d, 0, 0, -.45).tilt(-.05, 1.12, .23, .1, .26, .015, 0xffe14d, 0, 0, -.45).box(0, 1.17, .23, .2, .05, .015, 0xffe14d); }, l: g => g.cyl(0, -.6, 0, .175, .195, .26, 0xe02a3c, 9) },
  { c: 0xffc22e, p: 0xffc22e, s: 0xfff1a0, f: (g, e) => { g.box(0, 1.02, .222, .24, .48, .012, 0xffffff); for (const q of [-1, 1]) g.as('none').tilt(q * .15, 1.2, .23, .1, .54, .02, 0xffe07a, 0, 0, q * -.2).tilt(q * .07, 1.44, .245, .12, .09, .04, 0x15152a, 0, 0, q * .35); e.ball(-.27, 1.22, .23, .045, .045, .02, 0xffffff, 6, 3).box(0, .94, .234, .04, .04, .012, 0xffffff).box(0, .84, .234, .04, .04, .012, 0xffffff); }, a: (g, e) => e.cyl(0, -.58, 0, .135, .135, .04, 0xfff1a0, 9), l: (g, e, q) => e.box(q * .172, -.52, 0, .012, .5, .04, 0xfff1a0) },
];
const both = (k, f) => { const p = cached(k, () => { const g = new Geo('cloth'), e = new Geo(); f(g, e); return [g.build(), e.build()]; }), n = q => q.attributes.position.count, m = n(p[0]) ? lit(p[0]) : new THREE.Group(); if (n(p[1])) m.add(new THREE.Mesh(p[1], GLOW)); return m; };
function shoeInto(g, e, ki, c, w) { // Sohle bei -.75
  if (ki === 1) { g.as('none').rbox(0, -.71, .05, w * .92, .2, w + .14, 0xf4f6ff, .06).box(0, -.6, .05, w * .94, .05, w * .5, 0xff3da5); e.box(0, -.75, .05, w * .96, .055, w + .17, 0x19f0ff); }
  else if (ki === 2) g.as('cloth').cyl(0, -.62, 0, w * .46, w * .54, .34, 0x9a5b2c, 9).rbox(0, -.71, .06, w * .84, .16, w + .16, 0x8a4f26, .07).box(0, -.75, -.1, w * .6, .1, .1, 0x3a2418).box(0, -.75, .1, w * .8, .045, w * .8, 0x3a2418).cyl(0, -.33, 0, w * .56, w * .56, .04, 0xffd84d, 9);
  else if (ki === 3) { g.as('none').rbox(0, -.65, .04, w * .92, .24, w + .1, 0xffffff, .06).cyl(0, -.5, 0, w * .5, w * .52, .16, 0xffffff, 9).box(0, -.53, .1, w * .5, .05, w * .7, 0xff3da5).box(0, -.67, .05, w * .8, .03, w + .1, 0x8a93b0); for (const x of [-1, 1]) for (const z of [-.1, .2]) e.cyl(x * w * .32, -.695, z, .055, .055, .07, 0xff3df2, 9, 'x'); }
  else if (ki === 4) { g.as('none').rbox(0, -.75, .05, w * .94, .23, w + .15, 0xffc22e, .07); e.box(0, -.75, .05, w * .97, .035, w + .17, 0xfff1a0); for (const x of [-1, 1]) e.tilt(x * w * .5, -.5, -.08, .02, .1, .2, 0xffffff, 0, .5).tilt(x * w * .5, -.57, -.07, .02, .07, .15, 0xffffff, 0, .5); }
  else g.as().rbox(0, -.75, .05, w * .92, .2, w + .14, c, .06).box(0, -.75, .05, w * .94, .05, w + .16, 0xffffff);
}
// Was man auf dem Rücken trägt. Rückgabe: Bewegung beim Laufen
function backInto(fig, ba) {
  if (ba === 1) fig.add(both('ba1', g => { g.rbox(0, .82, -.33, .56, .6, .26, 0xff7a1f, .09).rbox(0, .86, -.47, .4, .26, .08, 0xd95f10, .04).rbox(0, 1.4, -.31, .5, .1, .24, 0x2b3358, .05); for (const q of [-1, 1]) g.box(q * .25, .84, .215, .08, .62, .035, 0x2b3358); }));
  if (ba === 2) fig.add(both('ba2', (g, e) => { const c = 0xe02a3c, S = g.p.length / 3; g.as('paint').ball(-.02, .78, -.33, .27, .23, .07, c, 12, 5).ball(0, 1.06, -.33, .21, .19, .07, c, 12, 5).as('wood').box(0, 1.1, -.34, .09, .82, .06, 0x8a5a34).rbox(0, 1.9, -.34, .16, .24, .06, 0x3a2418, .03).as('none').box(0, .84, -.41, .16, .05, .02, 0xffffff).box(0, 1, -.41, .16, .04, .02, 0x15152a); const T = e.p.length / 3; for (let i = -1; i < 2; i++) e.box(i * .022, .84, -.415, .008, 1.1, .008, 0xffe98a); for (const q of [g, e]) { const m = q === g ? S : T, C = Math.cos(.62), Z = Math.sin(.62); for (let i = m * 3; i < q.p.length; i += 3) { const x = q.p[i], y = q.p[i + 1] - 1.05, a = q.n[i], b = q.n[i + 1]; q.p[i] = x * C + y * Z; q.p[i + 1] = 1.05 - x * Z + y * C; q.n[i] = a * C + b * Z; q.n[i + 1] = -a * Z + b * C; } } g.as('cloth').tilt(0, 1.1, .228, .07, .92, .02, 0x15152a, 0, 0, -.72); }));
  if (ba === 3) { const m = both('ba3', g => { const c = 0xc21f3a, P = [[.4, 0, 0], [.46, -.35, -.05], [.55, -.75, -.09], [.62, -1.16, -.1]]; g.as('cloth'); for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) { const pt = (r, j) => { const u = j / 3 - 1, [w, y, z] = P[r]; return [u * w, y, z + (j % 2 ? -.045 * r : 0)]; }, a = pt(i, k), b = pt(i, k + 1), d = pt(i + 1, k + 1), h = pt(i + 1, k), t = k % 2 ? .35 : -.35; g.quad([b, a, h, d], [t, 0, -.93], 0x7a1230, 3); g.quad([a, b, d, h], [-t, 0, .93], c, 3); } }); m.position.set(0, 1.45, -.24); fig.add(m, both('ba3k', g => { g.as('cloth').rbox(0, 1.4, -.02, .74, .1, .5, 0xc21f3a, .05).as('none'); for (const q of [-1, 1]) g.ball(q * .26, 1.42, .235, .06, .06, .03, 0xffd84d, 7, 3); })); m.rotation.x = .1; return (p, a) => { m.rotation.x = .08 + a * .75 + Math.sin(p * 1.7) * (.03 + a * .1); }; }
  if (ba === 4) fig.add(both('ba4', (g, e) => { g.as('paint'); for (const q of [-1, 1]) { g.cyl(q * .19, .82, -.38, .15, .15, .54, 0xf4f6ff, 12).cyl(q * .19, 1.36, -.38, .15, .02, .2, 0xe02a3c, 12).cyl(q * .19, .7, -.38, .13, .09, .13, 0x44507a, 10).box(q * .36, .8, -.38, .1, .22, .04, 0xe02a3c); e.cyl(q * .19, .46, -.38, .01, .09, .24, 0xffa02e, 8).cyl(q * .19, .56, -.38, .01, .055, .15, 0xfff1a0, 8).cyl(q * .19, 1, -.38, .154, .154, .05, 0x19f0ff, 12); g.box(q * .27, .86, .215, .07, .58, .03, 0x33405f); } g.box(0, .95, -.3, .3, .3, .14, 0x33405f); }));
  if (ba === 5) { const W = [-1, 1].map(q => { const m = both('ba5' + q, (g, e) => { [[.2, .3, .95, 0x19f0ff], [.34, .1, .9, 0x6fd0ff], [.4, -.12, .74, 0xb48cff], [.36, -.32, .55, 0xff3df2]].forEach(([x, y, l, c], i) => e.tilt(q * (.1 + l * .42), y, -.03 - i * .012, l, .13, .025, c, 0, 0, q * (.75 - i * .42))); g.as('paint').box(q * .04, -.3, 0, .06, .6, .07, 0x33405f); }); m.position.set(q * .1, 1.2, -.27); fig.add(m); return m; }); return (p, a) => W.forEach((m, i) => { m.rotation.y = (i ? 1 : -1) * (.3 + Math.sin(p * 1.2) * (.12 + a * .3)); }); }
  return null;
}
export function makePlayer(shirt, look, hat = 'none') {
  const l = K.cleanLook(look) || K.START_LOOK, o = OUTFIT[l.ou], fig = new THREE.Group(), skin = K.SKINS[l.sk], hair = K.HAIRC[l.hc], c = o ? o.c : shirt, p = o ? o.p : K.PANTS[l.pa], short = o ? !!o.short : !!l.sl, sc = o ? o.s : K.SHOES[l.sh], hand = o?.h ?? skin, low = LOWHAT.has(hat), bare = hat === 'shades' || hat === 'helmet' || o?.mask;
  fig.add(both(`p${c}|${l.ou}|${l.sk}|${l.hs}|${l.hc}|${l.be}|${bare ? 0 : l.gl}|${o ? 0 : l.tp}|${low}|${hat === 'helmet' || hat === 'mohawk'}`, (g, e) => {
    const dark = shade(c, -.35); g.rbox(0, .72, 0, .8, .8, .44, c, .13); face(g, skin, hair); hairInto(g, hat === 'helmet' && l.hs !== 1 ? 9 : hat === 'mohawk' && l.hs !== 1 ? (l.hs === 9 ? 9 : 8) : l.hs, hair, low); if (!o?.mask) beardInto(g, l.be, hair);
    if (o) { o.f(g, e); g.as(); if (o.eyes && !bare && !l.gl) { for (const q of [-1, 1]) g.as('none').box(q * .12, 1.81, .25, .2, .035, .02, o.eyes).box(q * .12, 1.7, .25, .2, .035, .02, o.eyes).box(q * .2, 1.7, .25, .05, .145, .02, o.eyes); g.box(0, 1.7, .25, .07, .145, .02, o.eyes).as(); } }
    else if (l.tp === 1) for (const [y, h] of [[1.02, .1], [1.2, .06]]) for (const q of [-1, 1]) g.box(0, y, q * .216, .7, h, .014, 0xffffff).box(q * .396, y, 0, .014, h, .34, 0xffffff);
    else if (l.tp === 2) { for (const q of [-1, 1]) g.box(q * .27, .74, .215, .24, .76, .03, dark); g.box(0, .76, .222, .3, .72, .01, 0xf4f7ff); }
    else if (l.tp === 3) g.box(.17, 1.17, .222, .16, .16, .01, 0xffffff).cyl(0, 1.42, .02, .2, .17, .07, dark, 8, 'y', 0);
    else if (l.tp === 4) g.box(0, .95, .222, .34, .34, .01, dark).box(0, .98, .228, .22, .05, .01, 0xffffff).box(0, 1.1, .228, .12, .12, .01, 0xffd84d);
    if (l.gl && !bare) { g.as('none'); for (const q of [-1, 1]) { if (l.gl === 2) g.box(q * .12, 1.735, .255, .19, .13, .02, INK); else g.box(q * .12, 1.81, .255, .19, .025, .02, INK).box(q * .12, 1.695, .255, .19, .025, .02, INK).box(q * .205, 1.695, .255, .025, .14, .02, INK).box(q * .035, 1.695, .255, .025, .14, .02, INK); g.box(q * .262, 1.8, .13, .02, .03, .26, INK); } g.box(0, 1.79, .258, .4, .025, .025, INK).as(); }
  }));
  const arm = q => both(`pa${c}|${hand}|${short}|${l.ou}|${q}`, (g, e) => { const r = .12; if (short) g.cyl(0, -.26, 0, r + .01, r + .025, .28, c, 8).as('none').cyl(0, -.62, 0, r * .8, r * .85, .38, skin, 7).as(); else g.cyl(0, -.57, 0, r * .95, r + .02, .59, c, 8); g.as('none').ball(0, -.66, .01, r * .95, .11, r, hand, 7, 4).as(); o?.a?.(g, e, q); });
  const leg = q => both(`pl${p}|${sc}|${l.ou}|${l.ki}|${q}`, (g, e) => { g.cyl(0, -.57, 0, .15, .19, .59, p, 8); if (!l.ki || l.ki !== 2) o?.l?.(g, e, q); shoeInto(g, e, l.ki, sc, .34); });
  const [la, ra, ll, rl] = [[arm(-1), -.53, 1.48], [arm(1), .53, 1.48], [leg(-1), -.2, .75], [leg(1), .2, .75]].map(([m, x, y]) => { m.position.set(x, y, 0); fig.add(m); return m; });
  addHat(fig, hat); return rig(fig, la, ra, ll, rl, backInto(fig, l.ba));
}
// Sitzhöhe und Versatz nach vorn auf offenen Fahrzeugen
export const SEAT = { bike: [.38, -.2], jet: [.14, -.35], buggy: [-.32, -.2], boat: [.14, -.5] };
export function addRider(mesh, type, shirt, look = 0) { const q = SEAT[type]; if (!q) return null; const f = makeFigure(shirt, 0x27304f, look); f.position.set(0, q[0], q[1]); f.userData.sit(); mesh.add(f); return f; }
export function staticFigure(shirt, look) {
  return lit(cached(`s${shirt}|${look}`, () => {
    const g = new Geo('cloth'); headTorso(g, shirt, SKIN[look % 5], HAIR[(look >> 1) % 5], look);
    for (const s of [-1, 1]) g.cyl(s * .53, .92, 0, .11, .14, .56, shirt, 8).cyl(s * .2, .18, 0, .15, .18, .6, 0x33405f, 8).rbox(s * .2, 0, .05, .31, .2, .46, SHOE[look % 6], .06).as('none').ball(s * .53, .84, 0, .11, .11, .12, SKIN[look % 5], 7, 4).as();
    return g.build();
  }));
}

// Fahrzeuge. Die unteren drei Farbbits (unsichtbar) bestimmen Aufbau und Extras: so sieht jeder Mitspieler dasselbe Auto.
const DARK = 0x222a44, TYRE = 0x20222e, CYAN = 0x19f0ff;
export const respray = (old, c) => (c & ~7) | (old & 7), sameColor = (a, b) => (a >> 3) === (b >> 3);
// Räder werden getrennt gezeichnet (cars.js), damit sie sich drehen können
function wheels(g, e, x, zs, r, w, glow, rim = 0xc9d2ea, fix = false) { for (const z of zs) for (const s of [-1, 1]) (g.rims ??= []).push({ x: s * x, z, r, w, glow, rim, fix }); }
export const LIVE = new Set(); // Fahrzeuge, die gerade in einer Szene hängen
function carInto(g, e, type, color, l) {
  const sport = type === 'sport', limo = type === 'limo', police = type === 'police', L = limo ? 2.9 : 2.15, low = sport ? .1 : 0, st = limo || sport || police ? -1 : l, glass = 0x9be8ff, trim = 0xdfe4ff;
  const hatch = st === 1, wagon = st === 2, open = st === 3, pick = st === 6, bug = st === 7, top = 1.55 - low, k0 = limo ? 1.5 : sport ? .75 : .95, k1 = limo ? -2 : hatch || wagon ? -1.95 : pick ? -.55 : bug ? -1.6 : -1.65;
  g.hull(0, [[L - .12, .3, .92], [L, .5, .86], [L - .05, .7 - low, .86], [L - .4, .84 - low * 1.6, .93], [k0, .97 - low, 1], [-1.2, 1 - low, 1.01], [-L + .15, (sport ? 1.02 : .95) - low, .95], [-L, .66, .88], [-L + .1, .32, .92]], color);
  g.as('fine').rbox(0, .26, 0, 1.96, .16, L * 1.72, DARK, .05).rbox(0, .36, L - .02, 1.78, .2, .16, DARK, .06).rbox(0, .36, -L + .02, 1.78, .2, .16, DARK, .06).as();
  if (open) { g.hull(0, [[k0, .95, .84], [k0 - .42, 1.42, .74], [k0 - .5, 1.42, .74], [k0 - .1, .95, .84]], glass).as('cloth').box(0, .99, -.35, 1.5, .03, 1.7, 0x5b3f30); for (const s of [-1, 1]) g.rbox(s * .4, .98, -.15, .55, .16, .5, 0xf6efe0, .06).rbox(s * .4, 1, -.45, .55, .55, .16, 0xf6efe0, .07); g.rbox(0, .98, -1.35, 1.6, .18, .4, 0x7a4a3c, .08).as(); }
  else {
    g.hull(0, [[k0, .94 - low, .87], [k0 - (hatch ? .5 : .68), top - .05, .7], [k1 + (hatch || wagon ? .22 : pick ? .08 : bug ? .75 : .55), top - .05, .7], [k1, .95 - low, .86]], glass);
    const r0 = k0 - (hatch ? .46 : .63), r1 = k1 + (hatch || wagon ? .18 : pick ? .05 : bug ? .72 : .5); g.hull(0, [[r0, top - .07, .73], [r0 - .1, top + .03, .67], [(r0 + r1) / 2, top + (bug ? .2 : .07), .66], [r1 + .1, top + .03, .67], [r1, top - .07, .73]], color);
    for (const s of [-1, 1]) { const T = (z0, y0, z1, y1, w) => { const h = Math.hypot(z1 - z0, y1 - y0); g.tilt(s * .79, (y0 + y1) / 2, (z0 + z1) / 2, .07, h, w, color, 0, Math.atan2(z1 - z0, y1 - y0), s * .26 * .8); }; T(k0 - .03, .95 - low, r0, top - .05, .09); T(k1 + .04, .95 - low, r1, top - .05, .12); if (!pick) T(-.3, .95 - low, -.3, top - .05, .1); if (limo) { T(.55, .95, .55, top - .05, .08); T(-1.15, .95, -1.15, top - .05, .08); } }
  }
  for (const s of [-1, 1]) { // Türen, Griffe, Spiegel, Radläufe
    for (const z of limo ? [1.3, .5, -.35, -1.2] : [k0 - .25, -.3, ...(pick || sport ? [] : [-1.1])]) g.as('none').box(s * .995, .48, z, .03, .42 - low, .02, shade(color, -.45)); g.as('fine').rbox(s * 1.02, .82 - low, -.16, .04, .05, .2, trim, .015).as('paint').rbox(s * 1.05, .98 - low, k0 - .28, .2, .15, .13, color, .05).as();
    for (const z of [-1, 1]) g.as('none').cyl(s * .985, .4, z * L * .62, .48, .48, .05, 0x15182a, 12, 'x').as();
  }
  if (pick) { g.as('cloth').box(0, .995, -1.4, 1.6, .02, 1.2, 0x33405f).as('paint'); for (const s of [-1, 1]) g.rbox(s * .92, .95, -1.4, .14, .22, 1.35, color, .05); g.rbox(0, .95, -L + .1, 1.9, .22, .12, color, .05).as('wood').rbox(-.3, 1, -1.3, .7, .5, .7, 0xb98a5a, .03).as(); }
  if (wagon) { for (const s of [-1, 1]) g.as('fine').box(s * .55, top + .07, -.6, .05, .08, 1.9, DARK); g.as('paint').hull(.2, [[1, top + .2, .1], [.3, top + .15, .28], [-1.2, top + .15, .28], [-2.1, top + .24, .12], [-1.2, top + .26, .26], [.3, top + .26, .26]], color === 0xffffff ? 0xff5ca8 : 0xfff4e2).as('paint').box(.2, top + .265, -.5, .08, .01, 1.8, 0xff5ca8).as(); }
  if (st === 4) { for (const s of [-1, 1]) for (let i = 0; i < 9; i++) g.as('paint').box(s * 1.006, .8 + (i % 2) * .06, -1.05 + i * .2, .02, .06, .2, 0x15152a); g.as().rbox(0, top + .05, -.35, .8, .1, .3, DARK, .03); e.rbox(0, top + .13, -.35, .7, .2, .22, 0xffd84d, .05); }
  if (st === 5 || sport && l % 2) for (const s of [-.2, .2]) g.as('paint').tilt(s, .93 - low * 1.3, (k0 + L - .4) / 2, .2, .02, L - .4 - k0, l % 4 > 1 ? 0xffffff : 0x15152a, 0, Math.atan2(.13 + low * .6, L - .4 - k0)).box(s, top + .075, (k1 + k0) / 2, .2, .02, .7, l % 4 > 1 ? 0xffffff : 0x15152a).as();
  if (sport) { if (l % 3 !== 2) g.as('paint').rbox(0, 1.22, -1.95, 1.9, .07, .4, l & 1 ? DARK : color, .03).box(-.7, .92, -1.95, .07, .32, .2, DARK).box(.7, .92, -1.95, .07, .32, .2, DARK).as(); g.as('fine').rbox(0, .78, 1.35, .7, .08, .4, DARK, .04).as(); for (const s of [-.45, .45]) g.as('fine').cyl(s, .4, -L - .04, .08, .08, .14, trim, 8, 'z').as(); }
  if (limo) { g.as('fine').ball(0, 1, L - .55, .05, .1, .16, 0xffd84d, 6, 4).as('paint').rbox(0, top + .05, -.4, .7, .05, .9, 0x15152a, .02).as(); for (const s of [-1, 1]) g.as('fine').box(s * 1.012, .62, 0, .02, .05, L * 1.7, 0xffd84d).as(); }
  if (police) { g.as('paint').box(0, .5, -.2, 2.03, .32, 1.7, 0x1a3fd0).as('fine').box(0, .4, L + .1, 1.1, .4, .06, DARK).as().rbox(0, top + .04, -.3, 1.3, .07, .34, DARK, .03); e.rbox(-.36, top + .1, -.3, .55, .17, .26, 0xff2244, .06).rbox(.36, top + .1, -.3, .55, .17, .26, 0x2a6bff, .06); }
  if (!open && !pick && l === 0 && st === 0) g.as('fine').cyl(-.75, 1.4, -1.2, .012, .012, .8, DARK, 4).as();
  const round = bug || st === 0 || st === 4 || open; for (const s of [-1, 1]) { if (round) e.cyl(s * .66, .66 - low, L - .02, .13, .13, .06, 0xffffdd, 10, 'z').cyl(s * .7, .72, -L + .02, .1, .1, .06, 0xff2255, 8, 'z'); else e.rbox(s * .66, .6 - low, L - .02, .42, .12, .08, 0xffffdd, .04).rbox(s * .68, .7 - low * .5, -L + .03, .4, .1, .08, 0xff2255, .04); }
  g.as('fine').box(0, .56 - low, L - .02, .7, .12, .06, DARK).as('none').box(0, .46, -L - .04, .5, .14, .02, 0xffffff).box(0, .44, L + .06, .5, .12, .02, 0xffffff).as();
  wheels(g, e, .93, [L * .62, -L * .62], .4, .26, sport ? 0xff3df2 : limo ? 0xffd84d : police ? 0x2a6bff : [CYAN, 0xff3df2, 0x37ff9f, 0xffd84d][l & 3], limo ? 0xffd84d : 0xc9d2ea);
}
export function carParts(type, color) {
  return cached(`v${type}|${color}`, () => {
    const g = new Geo('paint'), e = new Geo(), dark = DARK, glass = 0x9be8ff, cyan = CYAN, l = color & 7, lamp = (w, z, y, r = .13) => { for (const s of [-1, 1]) e.cyl(s * w, y, z, r, r, .07, 0xffffdd, 10, 'z').cyl(s * w, y, -z, r * .8, r * .8, .07, 0xff2255, 8, 'z'); };
    if (type === 'bike') {
      // Zwei Schwebedüsen statt Räder: Gehäuse, Leuchtring unten, Leitflächen
      const jet = [0xff3df2, cyan, 0x37ff9f, 0xffd84d][l & 3]; for (const z of [-.88, .95]) { g.as('paint').cyl(0, .16, z, .4, .46, .2, color, 16).as('fine').cyl(0, .36, z, .3, .22, .07, 0xc9d2ea, 14).cyl(0, .06, z, .3, .36, .1, dark, 14).as(); e.cyl(0, .13, z, .475, .475, .05, jet, 16).cyl(0, .035, z, .27, .27, .03, 0xffffff, 14); for (const s of [-1, 1]) g.as('paint').tilt(s * .52, .24, z, .26, .05, .34, color, 0, 0, s * .3).as(); }
      for (const s of [-1, 1]) { g.as('fine').rbox(s * .17, .3, .05, .09, .1, 1.5, dark, .03).as(); e.rbox(s * .22, .33, .05, .03, .04, 1.3, jet, .01); }
      g.hull(0, [[.75, .6, .14], [.6, .95, .2], [.15, 1.02, .24], [-.2, .85, .2], [-.95, .95, .16], [-1.1, .8, .1], [-.4, .45, .2], [.3, .42, .2]], color).as('cloth').hull(0, [[-.05, .92, .2], [-.2, 1.02, .22], [-.8, 1.04, .18], [-.9, .92, .14]], dark).as('fine').tilt(.1, .84, .8, .06, .8, .06, 0xc9d2ea, 0, -.3).tilt(-.1, .84, .8, .06, .8, .06, 0xc9d2ea, 0, -.3).cyl(0, 1.2, .6, .035, .035, .95, dark, 6, 'x').cyl(-.2, .42, -.6, .07, .09, .9, 0xc9d2ea, 8, 'z').as('cloth').cyl(-.42, 1.2, .6, .055, .055, .2, TYRE, 6, 'x').cyl(.42, 1.2, .6, .055, .055, .2, TYRE, 6, 'x').as();
      if (l & 1) g.hull(0, [[.78, 1, .16], [.55, 1.45, .12], [.5, 1.42, .12], [.62, 1, .18]], glass); if (l & 2) for (const s of [-1, 1]) g.as('cloth').rbox(s * .26, .55, -.75, .2, .36, .5, 0x7a4a3c, .06).as(); e.cyl(0, .98, .84, .13, .13, .08, 0xffffdd, 10, 'z').rbox(0, .84, -1.1, .2, .08, .06, 0xff2255, .02);
    } else if (type === 'dozer') {
      g.hull(0, [[1.35, .7, 1.05], [1.4, 1.35, .95], [1.1, 1.6, .9], [-1.9, 1.65, 1.1], [-2, .7, 1.12]], color).rbox(0, 1.6, -.9, 1.9, 1.3, 1.6, glass, .1).rbox(0, 2.86, -.9, 2.15, .2, 1.9, color, .08).as('fine'); for (const s of [-1, 1]) for (const z of [-1.62, -.18]) g.rbox(s * .92, 1.6, z, .12, 1.3, .12, color, .04);
      g.tilt(0, 1, 2.3, 3.4, 1.5, .18, 0xffffff, 0, -.12).tilt(0, 1.7, 2.32, 3.4, .22, .4, 0xffffff, 0, -.5).tilt(0, .32, 2.42, 3.4, .3, .4, 0x8a93b0, 0, .4).rbox(-1, .7, 1.6, .25, .3, 1.3, dark, .06).rbox(1, .7, 1.6, .25, .3, 1.3, dark, .06).cyl(.7, 1.6, .7, .11, .13, 1.1, dark, 8).as();
      for (const a of [-1.25, 1.25]) { g.as('cloth').hull(a, [[1.5, .1, .35], [1.85, .5, .35], [1.5, .92, .35], [-1.9, .92, .35], [-2.25, .5, .35], [-1.9, .1, .35]], TYRE).as('fine'); g.as(); for (let i = 0; i < 5; i++) (g.rims ??= []).push({ x: a, y: .5, z: -1.7 + i * .75, r: .36, w: .76, glow: 0xff7a1f, rim: 0xc9d2ea, fix: true }); } e.box(0, 1.8, 2.42, 3.4, .1, .32, 0xffd84d).ball(0, 3.12, -.9, .22, .2, .22, 0xff7a1f, 8, 4); for (const s of [-1, 1]) e.cyl(s * .7, 1.35, 1.42, .14, .14, .08, 0xffffdd, 10, 'z');
    } else if (type === 'van') {
      const two = [0xf6f8ff, 0xfff4e2, 0xffe3f1, 0xe6f2dc][l & 3]; g.hull(0, [[2.35, .4, 1.05], [2.5, .7, 1], [2.45, 1.05, 1], [2.1, 1.25, 1.08], [-2.45, 1.25, 1.12], [-2.5, .45, 1.1]], color).hull(0, [[2.1, 1.22, 1.06], [1.45, 2.15, .98], [1.1, 2.3, .95], [-2.3, 2.34, 1], [-2.47, 2.1, 1.06], [-2.45, 1.22, 1.11]], two).hull(0, [[2.12, 1.3, .92], [1.5, 2.12, .85], [1.44, 2.1, .85], [2, 1.3, .92]], glass);
      for (const s of [-1, 1]) { g.rbox(s * 1.03, 1.4, 1.15, .06, .6, .75, glass, .03).as('none').box(s * 1.11, .55, .55, .02, 1.5, .03, shade(color, -.4)).as('fine').rbox(s * 1.2, 1.4, 1.75, .18, .3, .12, dark, .05).rbox(s * 1.1, 1.15, .3, .05, .06, .24, dark, .02).as(); if (l % 4 === 1) g.cyl(s * 1.045, 1.75, -1, .32, .32, .06, glass, 12, 'x').cyl(s * 1.045, 1.75, -1.9, .22, .22, .06, glass, 10, 'x'); else if (l % 4 === 2) g.rbox(s * 1.03, 1.45, -1.1, .06, .55, 1.9, glass, .03); else g.as('paint').box(s * 1.08, 1.5, -1.05, .02, .3, 2.2, color).as('none').ball(s * 1.08, 1.65, -1.05, .03, .34, .34, 0xffd84d, 10, 6).as(); }
      if (l % 4 === 1) { g.as('fine').cyl(-.3, 2.34, -.6, .18, .5, .9, 0xe0a86a, 10).as('none').ball(-.3, 3.3, -.6, .5, .42, .5, [0xff9ad5, 0xfff4e2], 10, 6).ball(-.3, 3.72, -.6, .13, .13, .13, 0xff2050, 7, 4).as(); } else if (l % 4 === 2) { for (const s of [-1, 1]) g.as('fine').box(s * .8, 2.36, -.6, .06, .12, 3, dark); g.as('cloth').rbox(-.2, 2.42, -1.3, 1.1, .35, .9, 0x8a5a3c, .06).cyl(.1, 2.6, .1, .18, .18, 1.2, 0x5fb4d8, 8, 'x').as(); } else if (l % 4 === 3) g.as('fine').cyl(0, 2.34, -.9, .35, .3, .16, dark, 10).as();
      g.as('fine').rbox(0, .36, 2.5, 2, .22, .16, dark, .06).rbox(0, .36, -2.5, 2, .22, .16, dark, .06).as('none').box(0, 1.3, -2.485, .03, .95, .02, dark).box(0, .5, -2.58, .5, .14, .02, 0xffffff).as(); wheels(g, e, 1, [1.55, -1.55], .42, .26, [cyan, 0xff8a1f, 0x37ff9f, 0xff3df2][l & 3], 0xc9d2ea); lamp(.78, 2.49, .82, .15);
    } else if (type === 'flyer') {
      g.hull(0, [[2.05, .7, .4], [1.5, .98, .7], [-1.6, 1.12, .85], [-2.05, .9, .6], [-1.6, .52, .8], [1.4, .48, .7]], color).hull(0, [[1.3, .95, .55], [.55, 1.55, .5], [-.4, 1.62, .5], [-1.1, 1.08, .6]], glass).hull(0, [[-1.2, 1.05, .8], [-1.75, 1.7, .75], [-2.05, 1.7, .75], [-1.9, 1, .8]], color);
      for (const s of [-1, 1]) { g.tilt(s * 1.4, .8, -.6, 1.7, .14, 1.2, color, 0, 0, s * .06).as('fine').cyl(s * 2.3, .55, -.6, .55, .62, .42, dark, 14).cyl(s * 2.3, .5, -.6, .66, .66, .14, color, 14).as(); e.cyl(s * 2.3, .46, -.6, .5, .5, .08, 0xff3df2, 14).cyl(s * 2.3, .96, -.6, .46, .46, .03, cyan, 14).rbox(s * 2.3, .7, .02, .3, .08, .06, cyan, .02); } lamp(.42, 1.86, .74, .1);
    } else if (type === 'jet') {
      g.hull(0, [[1.35, .55, .12], [.9, .68, .36], [-1.1, .6, .46], [-1.25, .35, .44], [-1.1, .08, .36], [.8, .05, .3]], color).hull(0, [[.95, .62, .3], [.6, 1.08, .2], [.35, 1.08, .2], [.15, .62, .3]], color).as('cloth').hull(0, [[.1, .6, .22], [-.05, .84, .24], [-.9, .84, .22], [-1.05, .58, .24]], dark).as('fine').cyl(0, 1.12, .5, .035, .035, .9, dark, 6, 'x').as('cloth').cyl(-.4, 1.12, .5, .055, .055, .2, TYRE, 6, 'x').cyl(.4, 1.12, .5, .055, .055, .2, TYRE, 6, 'x').as(); e.cyl(0, .3, -1.26, .14, .14, .08, cyan, 10, 'z').hull(0, [[1.2, .42, .3], [1.18, .47, .3], [-1.2, .47, .475], [-1.2, .42, .475]], 0xff3df2);
    } else if (type === 'boat') {
      g.hull(0, [[2.95, .82, .1], [2.2, .85, .7], [.5, .82, 1.12], [-2.65, .82, 1.1], [-2.7, .1, .9], [.8, -.1, .8], [2.2, .25, .35]], 0xffffff).as('wood').box(0, .83, -.7, 1.7, .03, 3.4, 0xb98a5a).as().hull(0, [[1.5, .84, .85], [.9, 1.35, .75], [.8, 1.33, .75], [1.2, .84, .9]], glass).hull(0, [[1.9, .84, .5], [1.3, 1, .75], [.4, .95, .95], [.4, .84, .95]], color); for (const s of [-1, 1]) g.as('cloth').rbox(s * .45, .85, -.4, .6, .2, .6, color, .06).rbox(s * .45, .95, -.72, .6, .5, .16, color, .06).as(); g.as('cloth').rbox(0, .85, -1.95, 1.8, .3, .6, color, .08).as('fine').rbox(0, .5, -2.85, .5, .8, .4, dark, .1).cyl(-.45, 1.2, .55, .17, .17, .05, dark, 10, 'z').as(); e.hull(0, [[2.3, .56, .56], [2.3, .64, .6], [-2.68, .64, 1.08], [-2.68, .56, 1.07]], 0xff3df2).rbox(0, .15, -2.9, .9, .2, .06, cyan, .04);
    } else if (type === 'buggy') {
      g.hull(0, [[1.65, .55, .5], [1.4, .8, .6], [.4, .92, .75], [-1.4, .95, .75], [-1.6, .6, .7], [-1.2, .42, .7], [1.2, .42, .6]], color).as('cloth').rbox(-.36, .9, -.35, .5, .16, .5, dark, .05).rbox(.36, .9, -.35, .5, .16, .5, dark, .05).rbox(-.36, .95, -.65, .5, .55, .14, dark, .05).rbox(.36, .95, -.65, .5, .55, .14, dark, .05).as('fine'); for (const a of [-.72, .72]) g.tilt(a, 1.36, .42, .07, 1, .07, 0xffffff, 0, -.35).tilt(a, 1.36, -1.05, .07, 1, .07, 0xffffff, 0, .25).cyl(a, 1.83, -.32, .04, .04, 1.3, 0xffffff, 6, 'z'); g.cyl(0, 1.83, .25, .04, .04, 1.45, 0xffffff, 6, 'x').cyl(0, 1.83, -.92, .04, .04, 1.45, 0xffffff, 6, 'x').as(l & 1 ? 'cloth' : 'paint').rbox(0, 1.84, -.35, 1.4, .06, 1.1, l & 1 ? 0xfff4e2 : color, .03).as(); wheels(g, e, .98, [1.12, -1.12], .46, .34, 0xffd84d, 0xffffff); for (const s of [-1, 1]) e.cyl(s * .4, .82, 1.5, .12, .12, .08, 0xffffdd, 10, 'z').cyl(s * .45, 1.94, .28, .09, .09, .07, 0xffffdd, 8, 'z').rbox(s * .5, .75, -1.6, .2, .1, .06, 0xff2255, .03);
    } else if (type === 'truck') {
      g.hull(0, [[2.6, .8, 1.1], [2.65, 1.3, 1.1], [2.4, 1.75, 1.15], [1.6, 1.85, 1.28], [-2.5, 1.75, 1.3], [-2.55, .8, 1.3]], color).hull(0, [[1.6, 1.8, 1.05], [1, 2.6, .95], [-.2, 2.65, .95], [-.35, 1.8, 1.08]], glass).hull(0, [[1.05, 2.56, .98], [.9, 2.7, .92], [-.15, 2.74, .92], [-.3, 2.56, .98]], color).as('cloth').box(0, 1.76, -1.45, 2.2, .04, 1.8, dark).as(); for (const s of [-1, 1]) g.rbox(s * 1.2, 1.7, -1.45, .16, .32, 2, color, .05).as('fine').cyl(s * 1.12, 1.6, -.45, .08, .08, 1.7, 0xc9d2ea, 8).as(); g.rbox(0, 1.7, -2.45, 2.4, .32, .16, color, .05).as('cloth').cyl(0, 2.2, -1.9, .5, .5, .3, TYRE, 14, 'x').as('fine').rbox(0, .7, 2.7, 2.6, .5, .22, 0xffffff, .1).as(); wheels(g, e, 1.2, [1.6, -1.6], .62, .42, 0xff7a1f, 0xffffff); lamp(.85, 2.64, 1.35, .17); for (const s of [-1.5, -.5, .5, 1.5]) e.cyl(s * .5, 2.86, .75, .1, .1, .1, 0xffffdd, 8, 'z');
    } else if (type === 'hyper') {
      g.hull(0, [[2.35, .32, .9], [2.4, .42, .82], [1.4, .72, .98], [-1.6, .9, 1.04], [-2.35, .85, .98], [-2.3, .34, .98]], color).hull(0, [[1.25, .7, .78], [.3, 1.16, .55], [-.5, 1.18, .55], [-1.9, .86, .7]], 0x15152a).as('fine').rbox(0, 1.12, -2.05, 2.05, .06, .42, DARK, .02).box(-.7, .85, -2.05, .06, .3, .2, DARK).box(.7, .85, -2.05, .06, .3, .2, DARK).as(); for (const s of [-1, 1]) g.as('none').tilt(s * 1.0, .62, -.55, .05, .22, .8, 0x15182a, 0, .2).as(); e.box(0, .3, 0, 1.9, .05, 4.4, 0xff3df2).tilt(0, 1.19, -.1, .08, .03, .9, cyan, 0).rbox(0, .72, -2.34, 1.7, .06, .06, 0xff2255, .02); for (const s of [-1, 1]) e.tilt(s * .72, .5, 2.2, .4, .05, .08, 0xffffdd, s * .4); wheels(g, e, .95, [1.5, -1.5], .4, .3, 0xff3df2, 0x7a86a8);
    } else if (type === 'phantom') {
      // Flacher Keil mit Heckflosse und violetten Adern
      g.hull(0, [[2.45, .28, .72], [2.5, .36, .6], [1.1, .66, .96], [-1.2, .92, 1.06], [-2.4, .8, .92], [-2.3, .32, 1]], color).hull(0, [[1.35, .62, .62], [.35, 1.06, .5], [-.7, 1.1, .5], [-2.1, .82, .5]], 0x0c0e16).hull(0, [[-.7, 1.02, .05], [-1.9, 1.62, .03], [-2.35, 1.6, .03], [-2.3, .78, .05]], color).as('fine').rbox(0, .24, 0, 1.94, .14, 3.9, dark, .05);
      for (const s of [-1, 1]) { g.hull(s * .93, [[.6, .3, .16], [.3, .72, .2], [-1.1, .86, .2], [-1.3, .32, .16]], color).tilt(s * .7, 1.24, -2.1, .6, .06, .5, dark, 0, 0, s * .25); e.tilt(s * .52, .5, 2.02, .75, .05, .09, 0xe0b8ff, s * .5).tilt(s * .4, .79, .72, .05, .03, 1.5, 0x9b5cff, s * .12, -.19 * 0).box(s * 1.13, .5, -.35, .03, .05, 1.5, 0x9b5cff).rbox(s * .55, .66, -2.38, .7, .07, .06, 0xff2255, .02).box(s * .42, 1.6, -2.1, .02, .04, .2, 0x9b5cff); g.as('none').cyl(s * .5, .4, -2.36, .13, .13, .1, 0xc9d2ea, 10, 'z').as(); }
      e.box(0, .24, 0, 1.96, .04, 3.6, 0x9b5cff).box(0, 1.6, -2.15, .1, .05, .4, 0xe0b8ff); wheels(g, e, .96, [1.5, -1.5], .42, .32, 0x9b5cff, 0x2b2f4a);
    } else carInto(g, e, type, color, l);
    const n = new Geo(), under = { sport: 0xff3df2, hyper: 0xff3df2, phantom: 0x9b5cff, limo: 0xffd84d, bike: 0xff3df2, police: 0x2a6bff, truck: 0xff7a1f, dozer: 0xffd84d }[type] || cyan;
    n.pool(0, .04, 0, 2.5, 3.6, under, .75); if (type !== 'jet' && type !== 'boat') n.pool(0, .05, 7, 2.8, 5.2, 0xfff2c4, .5);
    return [g.build(), e.build(), n.build(), g.rims || []];
  });
}
export function makeVehicle(type, color) {
  const parts = carParts(type, color), o = new THREE.Group(), n = new THREE.Mesh(parts[2], NIGHT); n.renderOrder = 2; o.add(lit(parts[0]), new THREE.Mesh(parts[1], GLOW), n); o.rotation.order = 'YXZ';
  Object.assign(o.userData, { type, color, rims: parts[3], roll: (color & 63) / 9, steer: 0, lv: 0, dent: '', weak: color >> 3 & 3, lost: 0 }); o.addEventListener('added', () => LIVE.add(o)); o.addEventListener('removed', () => LIVE.delete(o)); return o;
}
// Rammbock vor der Motorhaube, wird pro Stufe größer
export function makeRam(r, len, l) {
  const w = r * 1.7 + l * .1, z = len + r * .85, [a, b] = cached(`ram${w}|${z}|${l}`, () => { const g = new Geo(), e = new Geo(); g.box(0, .35, z, w, .28 + l * .12, .28, 0x8a93b0); for (const s of [-1, 1]) g.box(s * w * .3, .3, z - .3, .16, .3, .6, 0x222a44); if (l > 1) for (let i = -1; i < 2; i++) g.box(i * w * .32, .42, z + .25, .2, .2, .34, 0xffffff); e.box(0, .42 + l * .12 + .2, z, w, .07, .3, [0x19f0ff, 0xff3df2, 0xffd84d][l - 1]); return [g.build(), e.build()]; });
  const o = new THREE.Group(); o.add(lit(a), new THREE.Mesh(b, GLOW)); return o;
}
export function palmInto(g, x, z, s = 1, lean = 0, e = null) {
  const H = k => hash(x, z, k), mk = g.mk, bend = lean * (.5 + H(1) * .9), tall = .85 + H(2) * .35, n = 8 + Math.floor(H(3) * 3), bark = choose([0xb98a5a, 0xa67a4c, 0x9c8468, 0xb59a78], x, z, 4), leaf = choose([0x2fc98a, 0x25b07c, 0x3fbf6a, 0x57b85a, 0x1fa07c], x, z, 5);
  let px = x; const h = 1.15 * s * tall; g.as('wood'); for (let i = 0; i < 6; i++) { const r = (.27 - i * .02) * s; const S = g.p.length / 3, dx = bend * (i + 1) * .075; g.cyl(px, i * h, z, r * .86, r * 1.12, h * 1.03, i % 2 ? bark : shade(bark, -.12), 7, 'y', i === 5 ? 2 : 0).shear(S, i * h, h, dx); px += dx; }
  const y = 6 * h; g.as('leaf').ball(px, y, z, .36 * s, .34 * s, .36 * s, shade(leaf, -.25), 7, 4);
  for (let i = 0; i < n; i++) { const a = i / n * TAU + H(6) * 6, c = shade(leaf, (H(10 + i) - .5) * .3), S = Math.sin(a), C = Math.cos(a), d = .1 + H(30 + i) * .25, w = .62 * s; g.tilt(px + S * .85 * s, y + (.3 - d * .3) * s, z + C * .85 * s, w, .07, 1.75 * s, c, a, -.12 + d).tilt(px + S * 2.25 * s, y - (.12 + d * .9) * s, z + C * 2.25 * s, w * .85, .06, 1.35 * s, c, a, .42 + d).tilt(px + S * 3.1 * s, y - (.85 + d * 1.5) * s, z + C * 3.1 * s, w * .5, .05, 1 * s, shade(c, .12), a, .95 + d); }
  if (H(7) < .55) for (let i = 0; i < 3; i++) g.as('fine').ball(px + Math.sin(i * 2.1) * .32 * s, y - .3 * s, z + Math.cos(i * 2.1) * .32 * s, .17 * s, .2 * s, .17 * s, H(8) < .5 ? 0x7a5030 : 0x9cc04a, 6, 4);
  if (H(9) < .6) g.as('leaf').ball(x + .4 * s, .1, z + .2, .34, .3, .34, 0x5fbf5a, 6, 3, .6).ball(x - .35 * s, .08, z - .3, .28, .24, .28, 0x3aa35c, 6, 3, .6); g.as(mk);
  if (e) e.cyl(x, .5, z, .34 * s, .34 * s, .1, H(11) < .5 ? 0xff3df2 : 0xffd84d, 9).cyl(x + bend * .06, 1.4, z, .32 * s, .32 * s, .1, 0x19f0ff, 9);
}
export function makeAnimal(kind, c) {
  return lit(cached(`a${kind}|${c}`, () => {
    const g = new Geo('cloth');
    if (kind === 'bird') g.ball(0, .26, 0, .13, .13, .24, c, 8, 5).ball(0, .41, .22, .1, .1, .1, c, 7, 4).cyl(0, .4, .36, .04, 0, .12, 0xffa726, 5, 'z').box(0, 0, 0, .1, .15, .05, 0xffa726).tilt(-.13, .3, -.04, .04, .16, .34, shade(c, -.2), 0, .2, .3).tilt(.13, .3, -.04, .04, .16, .34, shade(c, -.2), 0, .2, -.3);
    else {
      const cat = kind === 'cat', robo = kind === 'robo', s = cat ? .7 : 1, eye = robo ? 0x19f0ff : 0x111111, d = shade(c, -.25);
      g.ball(0, .55 * s, 0, .22 * s, .2 * s, .5 * s, c, 8, 6).ball(0, .85 * s, .52 * s, .21 * s, .2 * s, .21 * s, c, 8, 6).ball(0, .78 * s, .72 * s, .1 * s, .08 * s, .13 * s, robo ? 0x445 : 0xf5e6d3, 7, 4).ball(0, .83 * s, .84 * s, .035 * s, .03 * s, .03 * s, 0x111111, 5, 3).cyl(0, .66 * s, .4 * s, .15 * s, .15 * s, .1 * s, cat ? 0xff3da5 : 0x2a6bff, 8, 'z');
      for (const a of [-1, 1]) {
        if (cat) g.cyl(a * .12 * s, .98 * s, .5 * s, .07 * s, 0, .18 * s, d, 5); else g.tilt(a * .2 * s, .86 * s, .48 * s, .05 * s, .26 * s, .14 * s, d, 0, 0, a * .25);
        g.ball(a * .09 * s, .9 * s, .7 * s, .035 * s, .04 * s, .03 * s, eye, 5, 3); for (const b of [-1, 1]) g.cyl(a * .13 * s, 0, b * .32 * s, .055 * s, .075 * s, .45 * s, c, 6);
      }
      g.tilt(0, .78 * s, -.55 * s, .08 * s, .42 * s, .08 * s, d, 0, -.5); if (!robo && c !== 0xffffff) g.ball(.12 * s, .62 * s, -.05, .13 * s, .13 * s, .2 * s, 0xf6efe0, 6, 4);
    }
    return g.build();
  }));
}
export function makeLoot(i) {
  const parts = cached(`loot${i}`, () => {
    const g = new Geo(), e = new Geo();
    if (i === 0) { g.box(0, 1.2, 0, 2.2, 1.5, .1, 0xffd84d); e.box(0, 1.3, .06, 2, 1.3, .04, 0xff3df2).box(-.4, 1.6, .09, .6, .6, .02, 0x19f0ff); }
    if (i === 1) g.box(0, 0, 0, .9, .8, .9, 0xffffff).cyl(0, .8, 0, .28, .08, .3, 0xffc400, 10).cyl(0, 1.05, 0, .06, .36, .6, 0xffc400, 12).ball(0, 1.75, 0, .2, .2, .2, 0xffc400, 8, 5);
    if (i === 2) { g.box(0, 0, 0, .9, .9, .9, 0x5b3fa8); e.ball(0, 1.2, 0, .26, .26, .26, 0x8ffcff, 10, 6).box(0, .92, 0, .7, .06, .7, 0xffffff); }
    if (i === 3) { g.box(0, 0, 0, 1.8, .6, .6, 0x33405f); e.box(0, .75, 0, 1.6, .9, .08, 0x37ff9f); }
    if (i === 4) { g.box(0, 0, 0, 1.3, 1.4, 1, 0x56607a).box(0, .15, .5, 1.1, 1.1, .08, 0x78849f).box(.25, .6, .58, .3, .3, .1, 0xffc400); e.box(-.3, .95, .56, .25, .1, .03, 0xff2255); }
    return [g.build(), e.build()];
  });
  const o = new THREE.Group(); o.add(lit(parts[0])); if (parts[1].attributes.position.count) o.add(new THREE.Mesh(parts[1], GLOW)); return o;
}
// Baum mit eigenem Wuchs: rund, hoch, kegelförmig, mehrstämmig oder Schirm
export function treeInto(g, x, z, s = 1, c = 0x4cd97b, y = 0) {
  const H = k => hash(x, z, k), mk = g.mk, st = Math.floor(H(1) * 5), q = s * (.85 + H(2) * .35), bark = choose([0x9a6a43, 0x7d5b45, 0x8a7560, 0x6b4a2e], x, z, 3), L = k => shade(c, (H(10 + k) - .5) * .34, (H(20 + k) - .5) * .16), B = (a, b, d, r, ry = r) => g.as('leaf').ball(x + a * q, y + b * q, z + d * q, r * q, ry * q, r * q, L(Math.round(a * 10 + b * 3 + d * 7) & 7), 8, 5, .34);
  g.as('wood').cyl(x, y, z, .3 * q, .19 * q, (st === 1 ? 2.6 : 2) * q, bark, 7, 'y', 0);
  if (st === 0) { B(0, 3, 0, 1.35, 1.2); B(.8, 2.5, .3, .85); B(-.75, 2.6, -.35, .9); B(.1, 2.4, -.85, .75); }
  if (st === 1) { B(0, 2.9, 0, 1.0, .9); B(.15, 3.9, .1, .85, .85); B(-.1, 4.7, 0, .55, .65); }
  if (st === 2) for (let i = 0; i < 3; i++) g.as('leaf').cyl(x, y + (1.2 + i * 1.05) * q, z, (1.35 - i * .36) * q, i === 2 ? 0 : (.55 - i * .14) * q, 1.5 * q, [L(i), L(i + 3)], 9);
  if (st === 3) { g.as('wood').tilt(x + .4 * q, y + 1.9 * q, z, .18 * q, 1.6 * q, .18 * q, bark, 0, 0, -.6).tilt(x - .4 * q, y + 1.8 * q, z + .1, .16 * q, 1.5 * q, .16 * q, bark, 0, 0, .65); B(1.05, 2.9, 0, .95, .8); B(-1, 2.8, .2, 1, .85); B(0, 3.5, -.2, .95, .8); }
  if (st === 4) { B(0, 2.9, 0, 1.65, .65); B(.4, 3.4, .2, 1.1, .5); }
  if (H(5) < .3) for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 1.1 + H(40 + i) * .25; g.as('none').ball(x + Math.sin(a) * r * q, y + (2.5 + H(50 + i) * .9) * q, z + Math.cos(a) * r * q, .11, .11, .11, choose([0xff5c5c, 0xffd84d, 0xffffff], x, z, 6), 5, 3); } // Früchte oder Blüten
  if (H(7) < .5) g.as('leaf').ball(x + .5, y + .08, z + .3, .32, .22, .32, L(5), 6, 3, .5).as('none').ball(x - .4, y + .1, z + .35, .1, .1, .1, choose([0xff5ca8, 0xffe066, 0xffffff], x, z, 8), 5, 3); g.as(mk);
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
  const g = new Geo(), e = new Geo(); if (t === 'tree') treeInto(g, 0, 0, .95); else if (t === 'lamp') { g.cyl(0, 0, 0, .16, .16, .2, 0x33405f, 9).cyl(0, 0, 0, .07, .07, 3, 0x33405f, 8); e.ball(0, 3.25, 0, .36, .36, .36, c, 10, 7); }
  else for (const [x, y, z, w, h, d, k, , glow] of pieceBoxes(t, c)) glow ? e.box(x, y, z, w, h, d, k) : t === 'sofa' || t === 'bench' || t === 'statue' ? g.as(t === 'sofa' ? 'cloth' : '').rbox(x, y, z, w, h, d, k, .09) : g.box(x, y, z, w, h, d, k);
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
