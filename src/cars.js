// Räder, die sich wirklich drehen, und Karosserien, die sich Schritt für Schritt verformen.
import * as THREE from 'three';
import { Geo, MAT, GLOW, LIVE, carParts, group } from './models.js';
import { VEHICLES, clamp, wrapAngle } from './logic.js';

// --- Räder: alle Räder der Stadt teilen sich zwei Zeichenaufrufe ---
const MAX = 420, T = new THREE.Matrix4(), W = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), BOX = new THREE.Vector3();
function wheelGeo() { // Einheitsrad: Radius 1, Breite 1, außen ist +x
  const g = new Geo('paint'), e = new Geo(); g.as('cloth').cyl(0, 0, 0, 1, 1, 1, 0x20222e, 16, 'x'); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.tilt(0, Math.cos(a) * .985, Math.sin(a) * .985, .84, .07, .2, 0x4a4e60, 0, a); }
  g.as('fine').cyl(.05, 0, 0, .62, .62, 1, 0xffffff, 14, 'x').cyl(.12, 0, 0, .2, .2, 1, 0x33405f, 6, 'x'); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; g.tilt(.545, Math.cos(a) * .4, Math.sin(a) * .4, .08, .74, .2, 0x33405f, 0, a); }
  e.cyl(.025, 0, 0, .74, .74, 1, 0xffffff, 16, 'x'); return [g, e];
}
export class Wheels {
  constructor(scene) {
    this.scene = scene; const [g, e] = wheelGeo(), mk = (q, m) => { const o = new THREE.InstancedMesh(q.build(), m, MAX); o.setColorAt(0, C.set(0xffffff)); o.count = 0; o.frustumCulled = false; scene.add(o); return o; };
    this.a = mk(g, MAT); this.b = mk(e, GLOW); this.a.castShadow = this.a.receiveShadow = true;
  }
  // Direkt vor dem Zeichnen: sammelt die Räder aller sichtbaren Fahrzeuge
  update(cam, far = 170) {
    let n = 0, k = 0; const { a, b } = this;
    for (const o of LIVE) {
      const u = o.userData; if (!u.rims.length) { LIVE.delete(o); continue; } let q = o, on = true; for (; q.parent; q = q.parent) if (!q.visible) { on = false; break; } if (on && !q.visible) on = false;
      if (on && q !== this.scene) { if (++u.lost > 3000) LIVE.delete(o); continue; } if (!on || n + 10 > MAX) continue; u.lost = 0; o.updateWorldMatrix(true, false); if (BOX.setFromMatrixPosition(o.matrixWorld).distanceTo(cam) > far) continue;
      T.copy(o.matrixWorld); if (o.rotation.z) T.multiply(W.makeRotationZ(-o.rotation.z)); // die Karosserie neigt sich, die Räder bleiben am Boden
      u.rims.forEach((r, i) => {
        const out = r.x < 0 ? -1 : 1, bad = u.lv > 2 && i === u.weak, roll = u.roll / r.r; E.set(roll * out, (out < 0 ? Math.PI : 0) + (r.z > 0 && !r.fix ? u.steer : 0), 0); Q.setFromEuler(E); if (bad) Q.premultiply(BENT.setFromAxisAngle(AXZ, out * (u.lv > 3 ? .42 : .2) + Math.sin(roll) * .06));
        W.compose(P.set(r.x * (bad ? 1.04 : 1), (r.y ?? r.r) - (u.bob || 0) - (bad ? .03 : 0), r.z), Q, S.set(r.w, r.r, r.r)).premultiply(T); a.setMatrixAt(n, W); a.setColorAt(n++, C.set(u.lv > 3 ? 0x6b5f58 : r.rim)); if (!bad && u.lv < 4) { b.setMatrixAt(k, W); b.setColorAt(k++, C.set(r.glow)); }
      });
    }
    a.count = n; b.count = k; for (const m of [a, b]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
  }
}
const BENT = new THREE.Quaternion(), AXZ = new THREE.Vector3(0, 0, 1);

// Aus der Bewegung ergibt sich alles: wie weit die Räder rollen und wie stark sie einschlagen. So stimmt es auch bei Mitspielern und Verkehr.
export function roll(o, x, z, h, dt = .016) {
  const u = o.userData; if (u.ox === undefined) { u.ox = x; u.oz = z; u.oh = h; return; } const dx = x - u.ox, dz = z - u.oz, d = dx * Math.sin(h) + dz * Math.cos(h), t = wrapAngle(h - u.oh); u.ox = x; u.oz = z; u.oh = h; if (Math.hypot(dx, dz) > 6) return;
  u.roll += clamp(d, -.24, .24); // schneller gedreht sähe es im Bild rückwärts aus
  const want = Math.abs(d) > .004 ? clamp(Math.atan(t / d * 2.7), -.55, .55) : u.steer * .97; u.steer += (want - u.steer) * Math.min(1, dt * 9);
}

// --- Schweben ---
export const lift = (type, t, x = 0) => (VEHICLES[type]?.hover ? .46 + Math.sin(t * 2.2 + x * .05) * .07 : 0);
const V3 = new THREE.Vector3();
// Lage der Karosserie. Der Lichtfleck darunter bleibt am Boden.
export function pose(o, type, x, y, z, h, t, { tilt = 0, lean = 0, dt = .016 } = {}) {
  const u = o.userData, hov = VEHICLES[type]?.hover; roll(o, x, z, h, dt); u.bob = hov ? 0 : u.rims.length ? Math.sin(t * 9 + x) * .008 : Math.sin(t * 3 + x) * .04;
  if (hov) { const l = lift(type, t, x); lean = clamp(-u.steer * .95, -.5, .5); o.position.set(x, y + l, z); o.rotation.set(tilt + Math.sin(t * 1.7) * .02, h, lean); const n = o.children[2]; n.position.y = .03 - l; n.rotation.set(-o.rotation.x, 0, -lean, 'ZXY'); return; }
  o.position.set(x, y + .05 + u.bob, z); o.rotation.set(tilt, h, lean);
}
// Fahrer sitzt fest auf dem Fahrzeug, auch wenn es sich in die Kurve legt
export function seat(fig, o, s) { fig.position.copy(V3.set(0, s[0], s[1]).applyEuler(o.rotation).add(o.position)); fig.rotation.set(o.rotation.x, o.rotation.y, o.rotation.z); }

// --- Schaden ---
// Vier Zonen (vorn, hinten, links, rechts) mit je 0..3 und eine Gesamtstufe 0..4
export const level = hp => (hp > 88 ? 0 : hp > 68 ? 1 : hp > 45 ? 2 : hp > 20 ? 3 : 4);
export const sideOf = (dx, dz, h) => { const f = dx * Math.sin(h) + dz * Math.cos(h), r = dx * Math.cos(h) - dz * Math.sin(h); return Math.abs(f) > Math.abs(r) * .9 ? (f > 0 ? 0 : 1) : r > 0 ? 3 : 2; };
export const packZones = z => z[0] | z[1] << 2 | z[2] << 4 | z[3] << 6, openZones = b => [b & 3, b >> 2 & 3, b >> 4 & 3, b >> 6 & 3];
// s: gesammelter Schaden je Zone. Ergebnis passt immer zum Zustand: 100 % heißt makellos.
export function zones(s, hp) { const l = level(hp); return s.map(v => (l ? Math.max(l - 2, v >= 46 ? 3 : v >= 24 ? 2 : v >= 9 ? 1 : 0) : 0)); }
export function wear(s, was, now, side) {
  const lost = was - now; if (lost > 0) { s[side] += lost; return s; } const left = 100 - now, sum = s.reduce((a, b) => a + b, 0); return s.map(v => (sum ? v / sum * left : 0));
}
// Autos aus dem Spielstand kennen nur ihren Zustand: Die Beulen ergeben sich aus der Farbnummer, also immer dieselben
export const oldWear = (color, hp) => { const a = [3 + (color >> 3 & 3), 1 + (color >> 6 & 1), 1 + (color >> 9 & 3), 1 + (color >> 12 & 3)], n = a.reduce((p, q) => p + q, 0); return a.map(v => v / n * (100 - hp)); };

const rgb = h => { C.set(h); return [C.r, C.g, C.b]; }, near = (c, i, k) => Math.abs(c[i] - k[0]) + Math.abs(c[i + 1] - k[1]) + Math.abs(c[i + 2] - k[2]) < .03;
const GLASS = rgb(0x9be8ff), DARK = rgb(0x222a44), HOLE = rgb(0x0c0e16), BARE = rgb(0x8d8f98), RUST = rgb(0x6a4636), SOOT = rgb(0x17161a), FROST = rgb(0xe9f6ff);
const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)), hash = (a, b, c, s) => { const q = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719 + s * 4.137) * 43758.5453; return q - Math.floor(q); };
const HOOD = new Set(['city', 'limo', 'police']);

// Verschiebt einen Punkt. Hängt nur vom Ort ab, deshalb reißen keine Lücken auf.
function crush(p, B, z, lv, s) {
  const [x, y, w] = p, n1 = (Math.sin(x * 3.1 + s) + Math.sin(w * 2.7 + s * 2.3) + Math.sin(y * 4.3 + s * 1.7 + x * 2)) / 3, n2 = Math.sin(x * 6.7 + s * 3 + y * 3) * Math.sin(w * 5.9 + s + y * 2), up = smooth((y - .45) / .5);
  for (const e of [1, -1]) { const d = z[e > 0 ? 0 : 1]; if (!d) continue; const end = e > 0 ? B.max.z : -B.min.z, r = Math.min(1.35, end * .55), t = smooth((w * e - (end - r)) / r); if (!t) continue; p[2] -= e * t * d * (.17 + .1 * n1) * (.55 + .45 * up); p[1] += up * d * (t * (1 - t) * .34 - t * t * .05) + t * d * .035 * n2; p[0] += t * d * .05 * n2; }
  for (const e of [1, -1]) { const d = z[e > 0 ? 3 : 2], W = e > 0 ? B.max.x : -B.min.x; if (!d || x * e <= 0) continue; const t = smooth((x * e / W - .5) / .42), k = .35 + .65 * Math.max(0, Math.sin(w * 1.9 + s * 1.3)); p[0] -= e * t * d * (.11 * k + .035 * n2) * (y < 1.6 ? 1 : .6); }
  if (lv > 2) p[1] -= smooth((y - B.max.y * .6) / (B.max.y * .4)) * (lv - 2) * (.1 + .07 * n1); if (lv) { p[0] += lv * .009 * n2; p[1] += lv * .009 * n1 * up; p[2] += lv * .008 * n2; }
}
// Zerlegt große Flächen in kleine Dreiecke, sonst gäbe es nichts zu verbeulen. Kanten werden immer in der Mitte geteilt: Nachbarn passen zusammen.
function* pieces(g, max) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color.array, k = g.attributes.kind?.array, I = g.index.array, v = i => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2], n[i * 3], n[i * 3 + 1], n[i * 3 + 2]], L = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2, m2 = max * max;
  for (let i = 0; i < I.length; i += 3) { const st = [[v(I[i]), v(I[i + 1]), v(I[i + 2]), 0]], o = I[i] * 3, col = [(c[o] + c[I[i + 1] * 3] + c[I[i + 2] * 3]) / 3, (c[o + 1] + c[I[i + 1] * 3 + 1] + c[I[i + 2] * 3 + 1]) / 3, (c[o + 2] + c[I[i + 1] * 3 + 2] + c[I[i + 2] * 3 + 2]) / 3], kd = k ? k[I[i]] : 0;
    while (st.length) { const [a, b, d, q] = st.pop(), e = [L(a, b), L(b, d), L(d, a)], j = e[0] >= e[1] && e[0] >= e[2] ? 0 : e[1] >= e[2] ? 1 : 2; if (e[j] <= m2 || q > 9) { yield [a, b, d, col, kd]; continue; } const [A, B, D] = j === 0 ? [a, b, d] : j === 1 ? [b, d, a] : [d, a, b], M = A.map((x, h) => (x + B[h]) / 2); st.push([A, M, D, q + 1], [M, B, D, q + 1]); } }
}
export function wreckParts(type, color, lv, zn, fine = .44) {
  const [lit, glow] = carParts(type, color); if (!lv) return [lit, glow]; if (!lit.boundingBox) lit.computeBoundingBox(); const B = lit.boundingBox, s = (color * 7 + type.length * 13) % 97, paint = rgb(color), F = B.max.z, K = -B.min.z, X = B.max.x;
  const run = (g, isGlow) => {
    const pos = [], nor = [], co = [], kd = [];
    const put = (tri, col, kind, sink = 0, open = 0) => { const q = tri.map(v => { const p = [v[0], v[1] - sink, v[2]]; if (open) p[1] += Math.max(0, p[2] - (F - 1.32)) * open; const o = [...p]; crush(p, B, zn, lv, s); return [p, Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2])]; }), [a, b, c] = q.map(t => t[0]), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...f) || 1;
      tri.forEach((v, i) => { const k = open ? .6 : Math.min(1, q[i][1] * 7), m = [0, 1, 2].map(j => v[3 + j] * (1 - k) + f[j] / l * k), z = Math.hypot(...m) || 1; pos.push(...q[i][0]); nor.push(m[0] / z, m[1] / z, m[2] / z); co.push(...col); kd.push(kind); }); };
    for (const [a, b, d, col, kind] of pieces(g, isGlow ? 9 : fine)) {
      const x = (a[0] + b[0] + d[0]) / 3, y = (a[1] + b[1] + d[1]) / 3, z = (a[2] + b[2] + d[2]) / 3, fr = z > F - .42, rr = z < -(K - .42), tri = [a, b, d], r = hash(Math.round(x * 9), Math.round(y * 9), Math.round(z * 9), s);
      if (isGlow) { if (y < 1.45 && (fr && (zn[0] > 2 || zn[0] > 1 && x > 0) || rr && (zn[1] > 2 || zn[1] > 1 && x < 0)) || lv > 3 && r < .5) continue; put(tri, lv > 2 ? col.map(v => v * .7) : col, kind); continue; }
      const hit = Math.max(z > 0 ? zn[0] * smooth((z - F * .25) / (F * .6)) : zn[1] * smooth((-z - K * .25) / (K * .6)), (x > 0 ? zn[3] : zn[2]) * smooth((Math.abs(x) / X - .6) / .3)) / 3;
      if (near(col, 0, DARK) && y < .66 && (fr || rr)) { const q = zn[fr ? 0 : 1]; if (q > 2) continue; if (q > 1) { put(tri.map(v => [v[0], v[1] - (v[0] / X + 1) * .1, ...v.slice(2)]), col, kind); continue; } } // Stoßstange hängt, später fehlt sie
      if (near(col, 0, GLASS)) { const o = lv + hit * 1.6; put(tri, o < 1.9 ? col : r < (o - 2.2) * .34 ? HOLE : r > .55 ? FROST : col.map(v => v * (.55 + r * .5)), kind); continue; }
      let c = col; if (near(col, 0, paint)) { const w = hit * .8 + lv * .06, m = .5 + .32 * Math.sin(x * 4.1 + s) * Math.sin(z * 3.3 + s * 2) + .18 * Math.sin(y * 9 + z * 5 + s) + (r - .5) * .16; c = m < w * .36 ? BARE.map(v => v * (.75 + r * .3)) : m < w * .5 ? RUST : col.map(v => v * (1 - w * .3 - (m - .5) * w * .4)); // zusammenhängende Kratzer statt Konfetti
        const o = smooth((lv - 2.4 + hit * 1.3 - Math.abs(z - F * .5) * .18 + (m - .5) * .9) / 1.6); if (lv > 2) c = c.map((v, i) => v * (1 - o * .85) + SOOT[i] * o * .85); if (hit > .85 && Math.abs(x) > X * .8 && y > .5 && y < .95 && Math.abs(z) < .85) c = HOLE; }
      if (HOOD.has(type) && zn[0] > 1 && z > F - 1.32 && z < F - .1 && y > .7 && a[4] + b[4] + d[4] > 1.8) { put(tri, HOLE, kind, .05); put(tri, c, kind, 0, zn[0] > 2 ? .42 : .2); continue; } // Haube springt auf
      put(tri, c, kind);
    }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(co, 3)); if (!isGlow) o.setAttribute('kind', new THREE.Float32BufferAttribute(kd, 1)); return o;
  };
  return [run(lit), run(glow, true)];
}
// Zuletzt benutzte Wracks bleiben im Speicher, ältere werden freigegeben
const KEEP = 40, OLD = new Map(); export const fine = { n: .44 };
export function dress(o, lv, z) {
  const u = o.userData, k = lv ? `${u.type}|${u.color}|${lv}|${packZones(z)}` : ''; if (u.dent === k) return false; u.dent = k; u.lv = lv; let q = lv ? OLD.get(k) : carParts(u.type, u.color);
  if (lv) { if (q) OLD.delete(k); else q = wreckParts(u.type, u.color, lv, z, fine.n); OLD.set(k, q); if (OLD.size > KEEP) { const [a, b] = OLD.entries().next().value; OLD.delete(a); b.forEach(g => g.dispose()); } }
  o.children[0].geometry = q[0]; o.children[1].geometry = q[1]; o.children[1].visible = !!q[1].attributes.position.count; return true;
}
// Abgerissene Teile: Stoßstange, Haube oder Tür
export function scrapPart(side, color) { const g = new Geo('paint'); if (side < 2) { if (Math.random() < .5) g.rbox(0, -.1, 0, 1.7, .2, .18, 0x222a44, .06); else g.rbox(0, 0, 0, 1.5, .06, .9, color, .03); } else g.rbox(0, -.3, 0, .08, .6, 1, color, .03); return group(g, null); }
