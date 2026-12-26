// Zerstörung: teilt Bauwerke in Zellen, prüft die Statik und baut die Reste neu auf. Ohne Effekte, damit testbar.
import * as THREE from 'three';
import { Geo, MAT, GLOW } from './models.js';
import { Colliders } from './physics.js';
import { MATTER } from './data.js';

const big = 3.5, pop = m => { let n = 0; for (; m; m &= m - 1) n++; return n; };
const NB = [[0, 1, 0, 0], [1, -1, 0, 0], [2, 0, 1, 0], [3, 0, -1, 0], [4, 0, 0, 1], [5, 0, 0, -1]]; // Seite, dx, dy, dz

export function makeThing(id, kind, o) { // o: x,z,w,d,h und bei Bauten ys (Stockwerksgrenzen)
  const k = MATTER[kind], S = { id, kind, k, parts: [], solids: [], hang: [], dead: null, open: false, razed: false, lost: 0, t: 0, w: 1, d: 1, h: 2, ...o }; S.v = o.v ?? k.v;
  if (k.cs) {
    const cut = (c, w, n) => Array.from({ length: n - 1 }, (_, i) => c - w / 2 + (i + 1) * w / n), nx = Math.max(1, Math.round(S.w / k.cs)), nz = Math.max(1, Math.round(S.d / k.cs));
    const ys = S.ys || Array.from({ length: Math.max(0, Math.ceil(S.h / k.fh - .3) - 1) }, (_, i) => (i + 1) * k.fh); S.grid = { xs: cut(S.x, S.w, nx), ys, zs: cut(S.z, S.d, nz), nx, ny: ys.length + 1, nz }; S.n = nx * nz * (ys.length + 1);
  } else S.n = 1;
  return S;
}
const at = (e, v) => { let i = 0; while (i < e.length && v > e[i]) i++; return i; };
export const cellId = (S, x, y, z) => { if (!S.grid) return 0; const g = S.grid; return at(g.xs, x) + g.nx * (at(g.zs, z) + g.nz * at(g.ys, y)); };
export const cellPos = (S, c) => {
  const g = S.grid; if (!g) return [S.x, S.h / 2, S.z]; const i = c % g.nx, j = Math.floor(c / g.nx) % g.nz, l = Math.floor(c / g.nx / g.nz), y0 = l ? g.ys[l - 1] : 0, y1 = l < g.ny - 1 ? g.ys[l] : Math.max(y0 + 1, S.h);
  return [S.x - S.w / 2 + (i + .5) * S.w / g.nx, (y0 + y1) / 2, S.z - S.d / 2 + (j + .5) * S.d / g.nz];
};
// Volle Klötze werden innen hohl: Wände, Decken und ein paar Möbel. [x,y,z,w,h,d,Farbe,Maske]
function hollow(b, S, solid, glow) {
  const [x, y, z, w, h, d, c, m = 63] = b, thin = (a, t) => [[1, 0, 1 | 2 | 4 | 8 | 16 | 32], [-1, 0, 63], [0, 1, 63], [0, -1, 63]].map(([i, j]) => [x + i * (w - t) / 2, y, z + j * (d - t) / 2, i ? t : w - t * 2, h, i ? d : t, c, a]);
  if (!solid && (m & 63) === 48 && d > 1) return [[x, y, z + d / 2 - .06, w, h, .12, c, 63], [x, y, z - d / 2 + .06, w, h, .12, c, 63]];
  if (w <= big || d <= big) return [b]; if (!solid && (glow || pop(m) === 4)) return thin(63, .22); if (h <= 2.5) return [b];
  const out = thin(63, .5), fh = S.k.fh || 4, W = [0xf3e4cf, 0xe6ecff, 0xffe6f2][S.id % 3 | 0] || 0xf3e4cf;
  for (let q = y + fh, i = 0; q <= y + h + .1; q += fh, i++) { out.push([x, Math.min(q, y + h) - .3, z, w - 1, .3, d - 1, W, 63]); if (!solid && w > 7 && d > 7) for (let k = 0; k < 3; k++) { const s = Math.sin((i * 7 + k * 3 + x) * 12.9), t = Math.sin((i * 5 + k * 11 + z) * 7.7); out.push([x + s * (w / 2 - 1.8), q - fh + .02, z + t * (d / 2 - 1.8), 1.3, .6 + (k % 2) * .9, 1.1, [0xff5ca8, 0x37c8ff, 0xffd84d, 0x9a6a43][(i + k) % 4], 63]); } }
  if (h % fh > .4) out.push([x, y + h - .3, z, w - 1, .3, d - 1, W, 63]); return out;
}
function clip(S, b, fn) { // zerlegt einen Quader in Zellen; Bit in cut = Schnittfläche
  const g = S.grid, [x, y, z, w, h, d] = b, I = -1e9, J = 1e9, x0 = x - w / 2, x1 = x + w / 2, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2;
  for (let l = at(g.ys, y + .001); l < g.ny; l++) { const a = Math.max(y, l ? g.ys[l - 1] : I), e = Math.min(y1, l < g.ny - 1 ? g.ys[l] : J); if (e - a < .002) { if (a >= y1 - .002) break; continue; }
    for (let j = at(g.zs, z0 + .001); j < g.nz; j++) { const p = Math.max(z0, j ? g.zs[j - 1] : I), q = Math.min(z1, j < g.nz - 1 ? g.zs[j] : J); if (q - p < .002) break;
      for (let i = at(g.xs, x0 + .001); i < g.nx; i++) { const r = Math.max(x0, i ? g.xs[i - 1] : I), s = Math.min(x1, i < g.nx - 1 ? g.xs[i] : J); if (s - r < .002) break;
        fn(i + g.nx * (j + g.nz * l), [(r + s) / 2, a, (p + q) / 2, s - r, e - a, q - p], (s < x1 ? 1 : 0) | (r > x0 ? 2 : 0) | (e < y1 ? 4 : 0) | (a > y ? 8 : 0) | (q < z1 ? 16 : 0) | (p > z0 ? 32 : 0)); } } }
}
const live = p => p.ref.mesh;
export function hideParts(S) {
  for (const p of S.parts) { if (!live(p) || p.save) continue; const a = p.ref.mesh.geometry.attributes.position; p.save = a.array.slice(p.s * 3, (p.s + p.n) * 3); a.array.fill(-60, p.s * 3, (p.s + p.n) * 3); a.addUpdateRange(p.s * 3, p.n * 3); a.needsUpdate = true; }
}
export function showParts(S) { for (const p of S.parts) { if (!p.save || !live(p)) continue; const a = p.ref.mesh.geometry.attributes.position; a.array.set(p.save, p.s * 3); p.save = null; a.addUpdateRange(p.s * 3, p.n * 3); a.needsUpdate = true; } }
// Kopie der Originalteile als freies Objekt (für umgefahrene Laternen, Palmen ...)
export function copyParts(S, cy) {
  const o = new THREE.Group(), by = new Map(); for (const p of S.parts) if (live(p) && p.type !== 'pool') { const m = p.ref.mesh.material; if (m === MAT || m === GLOW) by.has(m) ? by.get(m).push(p) : by.set(m, [p]); }
  for (const [mat, ps] of by) { const P = [], N = [], C = [], I = []; for (const p of ps) { const A = p.ref.mesh.geometry.attributes, off = P.length / 3; for (let i = p.s; i < p.s + p.n; i++) { P.push((p.save ? p.save[(i - p.s) * 3] : A.position.getX(i)) - S.x, (p.save ? p.save[(i - p.s) * 3 + 1] : A.position.getY(i)) - cy, (p.save ? p.save[(i - p.s) * 3 + 2] : A.position.getZ(i)) - S.z); N.push(A.normal.getX(i), A.normal.getY(i), A.normal.getZ(i)); C.push(A.color.getX(i), A.color.getY(i), A.color.getZ(i)); } const X = p.ref.mesh.geometry.index; for (let i = p.i; i < p.i + p.m; i++) I.push(X.getX(i) - p.s + off); }
    const g = new Geo(); g.p = P; g.n = N; g.c = C; g.i = I; o.add(g.mesh(mat)); }
  return o;
}
export function open(S, col) {
  if (S.open) return; S.open = true; S.dead = new Uint8Array(S.n); if (!S.grid) return;
  const P = S.pieces = [], cells = new Set(), wall = S.wall = new Set(), g = S.grid;
  for (const p of S.parts) {
    if (!live(p)) continue; const glow = p.ref.mesh.material !== MAT;
    if (p.type === 'box') { const [,,,,,, c, m] = p.b, vol = pop(m) > 3 || (m & 63) === 48; for (const b of p.ref.mesh.material.blending === THREE.AdditiveBlending ? [p.b] : hollow(p.b, S, false, glow)) { const M = b[7] ?? 63; clip(S, b, (cell, q, cut) => { P.push({ cell, ref: p.ref, b: q, c: b[6] ?? c, m: M & ~cut, cut: vol ? cut : 0 }); if (!glow) cells.add(cell); }); } }
    else if (p.type === 'gable') { const [x, y, z, w, h, d, c] = p.b; for (let i = 0; i < g.nx; i++) { const a = i ? g.xs[i - 1] : x - w / 2, e = i < g.nx - 1 ? g.xs[i] : x + w / 2, cell = cellId(S, (a + e) / 2, y + h, z + .01); P.push({ cell, ref: p.ref, gable: [(a + e) / 2, y, z, e - a, h, d, c] }); cells.add(cell); } }
    else P.push({ cell: p.type === 'pool' ? -1 : cellId(S, ...p.mid), ref: p.ref, raw: p });
  }
  for (const c of S.solids) col.remove(c); S.bits = [];
  for (const c of S.solids) for (const b of hollow([(c.x0 + c.x1) / 2, c.y0, (c.z0 + c.z1) / 2, c.x1 - c.x0, c.y1 - c.y0, c.z1 - c.z0, 0], S, true)) clip(S, b, (cell, q) => {
    const n = Colliders.box(...q.slice(0, 6)), l = Math.floor(cell / g.nx / g.nz), lo = l ? g.ys[l - 1] : 0, hi = l < g.ny - 1 ? g.ys[l] : Math.max(lo + 1, S.h); n.S = S; n.cell = cell; col.add(n); S.bits.push(n); cells.add(cell); if (q[4] > (hi - lo) * .55) wall.add(cell);
  });
  S.cells = cells; S.hang.forEach(q => { q.cell = cellId(S, q.x, q.y, q.z); }); hideParts(S);
}
export function mesh(S, all = false) { // Gruppe je Ursprungsnetz
  const by = new Map(), g = S.grid, dead = S.dead; if (!g) return by;
  for (const p of S.pieces) {
    if (p.cell < 0 ? S.razed || all : dead[p.cell]) continue; let G = by.get(p.ref); if (!G) by.set(p.ref, G = new Geo());
    if (p.gable) G.gable(...p.gable); else if (p.raw) { const r = p.raw, A = r.ref.mesh.geometry, off = G.p.length / 3; for (const v of r.save) G.p.push(v); for (let i = r.s * 3; i < (r.s + r.n) * 3; i++) { G.n.push(A.attributes.normal.array[i]); G.c.push(A.attributes.color.array[i]); } for (let i = r.i; i < r.i + r.m; i++) G.i.push(A.index.getX(i) - r.s + off); }
    else { let m = p.m; if (p.cut) { const i = p.cell % g.nx, j = Math.floor(p.cell / g.nx) % g.nz, l = Math.floor(p.cell / g.nx / g.nz); for (const [k, a, b, c] of NB) if (p.cut & (1 << k)) { const u = i + a, v = l + b, w = j + c; if (u < 0 || v < 0 || w < 0 || u >= g.nx || v >= g.ny || w >= g.nz || dead[u + g.nx * (w + g.nz * v)]) m |= 1 << k; } } if (m) G.box(...p.b, p.c, m); }
  }
  return by;
}
export function redraw(S) {
  if (!S.grid) return; S.over?.forEach(m => { m.removeFromParent(); m.geometry.dispose(); }); S.over = []; S.dirty = false;
  for (const [ref, G] of mesh(S)) { const src = ref.mesh, m = G.mesh(src.material); m.castShadow = src.castShadow; m.receiveShadow = src.receiveShadow; m.renderOrder = src.renderOrder; src.parent?.add(m); S.over.push(m); }
}
export function kill(S, list, col) { // liefert wirklich zerstörte Zellen
  open(S, col); const out = []; if (!S.grid) { if (S.dead[0]) return out; S.dead[0] = 1; S.razed = true; S.lost = 1; hideParts(S); if (S.mesh) S.mesh.visible = false; S.solids.forEach(c => col.remove(c)); S.hang.forEach(q => { q.m.visible = false; }); return [0]; }
  for (const c of list) if (S.cells.has(c) && !S.dead[c]) { S.dead[c] = 1; out.push(c); } if (!out.length) return out; S.dirty = true; S.nd = (S.nd || 0) + out.length; S.lost = S.nd / S.cells.size; if (S.nd >= S.cells.size) S.razed = true;
  S.bits = S.bits.filter(b => { if (!S.dead[b.cell]) return true; col.remove(b); return false; }); S.hang.forEach(q => { if (S.dead[q.cell]) q.m.visible = false; }); return out;
}
// Statik: lose Zellen fallen, zu schwache Stockwerke bringen alles zum Einsturz.
export function support(S) {
  const g = S.grid; if (!g || !S.open || S.razed) return { fall: [], crash: null }; const A = g.nx * g.nz, on = new Int8Array(S.n).fill(-1), alive = c => S.cells.has(c) && !S.dead[c];
  for (let l = 0; l < g.ny; l++) { const q = []; for (let c = l * A; c < (l + 1) * A; c++) if (alive(c) && (!l || on[c - A] >= 0 && (S.wall.has(c - A) || l > 1 && on[c - A] < 2))) { on[c] = 0; q.push(c); }
    for (let h = 0; h < q.length; h++) { const c = q[h], i = c % g.nx, j = Math.floor(c / g.nx) % g.nz; if (on[c] > 2) continue; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, n = u + g.nx * (v + g.nz * l); if (u >= 0 && v >= 0 && u < g.nx && v < g.nz && alive(n) && on[n] < 0) { on[n] = on[c] + 1; q.push(n); } } } }
  const fall = []; for (const c of S.cells) if (!S.dead[c] && on[c] < 0) fall.push(c);
  for (let l = 0; l < g.ny - 1; l++) { // Schwerpunkt der tragenden Wände
    let n = 0, N = 0, sx = 0, sz = 0, above = false; for (let c = (l + 1) * A; c < (l + 2) * A; c++) if (alive(c)) { above = true; break; } if (!above) break;
    for (let c = l * A; c < (l + 1) * A; c++) if (S.wall.has(c)) { N++; if (!S.dead[c]) { n++; const i = c % g.nx, j = Math.floor(c / g.nx) % g.nz; sx += (i + .5) / g.nx - .5; sz += (j + .5) / g.nz - .5; } } if (!N) continue; sx /= n || 1; sz /= n || 1;
    if (n / N < .5 || Math.abs(sx) > .17 || Math.abs(sz) > .17) return { fall, crash: { l, dx: n ? -sx : 0, dz: n ? -sz : 0 } };
  }
  return { fall, crash: null };
}
export const rest = S => (S.grid ? [...S.cells].filter(c => !S.dead[c]) : S.dead?.[0] ? [] : [0]);
export function mend(S, col) {
  if (!S.open) return; S.over?.forEach(m => { m.removeFromParent(); m.geometry.dispose(); }); S.over = null; S.bits?.forEach(b => col.remove(b)); S.bits = null; showParts(S); if (S.grid || S.dead[0]) S.solids.forEach(c => col.add(c)); S.hang.forEach(q => { q.m.visible = true; });
  S.open = false; S.dead = null; S.pieces = null; S.razed = false; S.lost = 0; S.nd = 0; S.dirty = false; if (S.mesh) S.mesh.visible = true;
}
