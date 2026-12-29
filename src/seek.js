// Freunde finden: Wegsuche über Straßen und Brücken, Leuchtspur am Boden und ein Schild, das sagt, wohin.
import * as THREE from 'three';
import { tr } from './i18n.js';
import { WORLD, SEA, onRoad, isLand, bridgeAt, terrain, clamp, dist, wrapAngle, districtName } from './logic.js';
import { GATE } from './under.js';
import { sfx } from './audio.js';

const C = 12.5, X0 = Math.ceil(WORLD.x0 / C), Z0 = Math.ceil(WORLD.z0 / C), NX = Math.floor(WORLD.x1 / C) - X0 + 1, NZ = Math.floor(WORLD.z1 / C) - Z0 + 1, DIR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
const city = (x, z) => Math.abs(x) < 232 && Math.abs(z) < 132, rank = (x, z) => (bridgeAt(x, z) !== null || onRoad(x, z) ? 2 : isLand(x, z) ? 1 : 0), COST = [9, 2.2, 1], N = NX * NZ;
// Grobes Netz über die ganze Welt. Jede Zelle merkt sich ihren besten Punkt: Straße vor Land vor Wasser.
export class Ways {
  constructor(blocked = () => false) {
    this.blocked = blocked; this.px = new Float32Array(N); this.pz = new Float32Array(N); this.k = new Uint8Array(N); this.edge = new Float32Array(N * 8).fill(-1); this.cost = new Float32Array(N); this.from = new Int32Array(N); this.run = new Uint32Array(N); this.done = new Uint32Array(N); this.r = 0;
    for (let i = 0; i < N; i++) { const cx = (i % NX + X0) * C, cz = (Math.floor(i / NX) + Z0) * C; let b = -1, n = 0, sx = 0, sz = 0; for (let u = -1.5; u < 2; u++) for (let v = -1.5; v < 2; v++) { const x = cx + u * C / 4, z = cz + v * C / 4, k = rank(x, z); if (k > b) { b = k; n = sx = sz = 0; } if (k === b) { n++; sx += x; sz += z; } } this.px[i] = sx / n; this.pz[i] = sz / n; this.k[i] = b; }
  }
  cell(x, z) { return clamp(Math.round(x / C) - X0, 0, NX - 1) + clamp(Math.round(z / C) - Z0, 0, NZ - 1) * NX; }
  // Preis von Zelle zu Zelle: Häuser, Wasser und Felskanten sind teuer, aber nie unmöglich
  price(i, d, j) {
    const e = i * 8 + d; if (this.edge[e] >= 0) return this.edge[e]; const ax = this.px[i], az = this.pz[i], bx = this.px[j], bz = this.pz[j], l = dist(ax, az, bx, bz); let m = 0, up = 0, h = terrain(ax, az);
    for (let k = 1; k <= 6; k++) { const x = ax + (bx - ax) * k / 6, z = az + (bz - az) * k / 6, r = rank(x, z), y = terrain(x, z); m += r === 1 && city(x, z) ? 5 : COST[r]; if (Math.abs(y - h) > 2.4) up += r ? 160 : 40; h = y; } if (this.k[j] === 1 && this.blocked(bx, bz)) up += 60;
    return this.edge[e] = l * m / 6 + up;
  }
  // A*: liefert Punkte [x, z] vom Start zum Ziel
  route(ax, az, bx, bz) {
    const s = this.cell(ax, az), t = this.cell(bx, bz), r = ++this.r, { cost, from, run, done } = this, H = [], F = [], h = i => dist(this.px[i], this.pz[i], bx, bz);
    const push = (i, f) => { let k = H.length; H.push(i); F.push(f); while (k) { const p = (k - 1) >> 1; if (F[p] <= f) break; H[k] = H[p]; F[k] = F[p]; k = p; } H[k] = i; F[k] = f; };
    const pop = () => { const o = H[0], i = H.pop(), f = F.pop(), n = H.length; if (n) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= n) break; if (c + 1 < n && F[c + 1] < F[c]) c++; if (F[c] >= f) break; H[k] = H[c]; F[k] = F[c]; k = c; } H[k] = i; F[k] = f; } return o; };
    cost[s] = 0; run[s] = r; from[s] = -1; push(s, h(s));
    while (H.length) { const i = pop(); if (i === t) break; if (done[i] === r) continue; done[i] = r; const x = i % NX, z = (i - x) / NX; for (let d = 0; d < 8; d++) { const u = x + DIR[d][0], v = z + DIR[d][1]; if (u < 0 || v < 0 || u >= NX || v >= NZ) continue; const j = u + v * NX, c = cost[i] + this.price(i, d, j); if (run[j] === r && cost[j] <= c) continue; run[j] = r; cost[j] = c; from[j] = i; push(j, c + h(j)); } }
    const o = []; for (let i = t; i >= 0; i = from[i]) o.push([this.px[i], this.pz[i]]); o.reverse(); // An beiden Enden nicht erst zurücklaufen
    const trim = (q, x, z) => { while (q.length > 1 && dist(x, z, ...q[1]) < dist(...q[0], ...q[1]) + 2) q.shift(); return q; }; trim(o, ax, az); trim(o.reverse(), bx, bz); o.reverse(); return dist(ax, az, bx, bz) < C * 1.5 ? [[ax, az], [bx, bz]] : [[ax, az], ...o, [bx, bz]];
  }
}
// Drehung zum Ziel: über 0 heißt links, unter 0 rechts
export const turn = (x, z, yaw, tx, tz) => wrapAngle(Math.atan2(tx - x, tz - z) - yaw);
export function where(a, dy) { const s = Math.abs(a) < .35 ? tr('geradeaus') : Math.abs(a) > 2.5 ? tr('hinter dir') : a > 0 ? tr('links von dir') : tr('rechts von dir'); return dy > 6 ? `${s}, ${tr('weiter oben')}` : dy < -6 ? `${s}, ${tr('weiter unten')}` : s; }

const MAX = 44, GAP = 6.5;
export class Seek {
  constructor(g) {
    this.g = g; this.pid = null; this.path = null; this.t = 0; this.tried = new Set(); const s = new THREE.Shape(); for (const [k, p] of [[0, 2.1], [1.7, -.3], [1.7, -1.9], [0, .5], [-1.7, -1.9], [-1.7, -.3]].entries()) k ? s.lineTo(...p) : s.moveTo(...p);
    this.mesh = new THREE.InstancedMesh(new THREE.ShapeGeometry(s).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: .95, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), MAX); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 3; this.mesh.setColorAt(0, new THREE.Color()); g.scene.add(this.mesh); this.o = new THREE.Object3D(); this.o.rotation.order = 'YXZ'; this.col = new THREE.Color(); this.base = new THREE.Color();
  }
  // Wo der Freund ist. Unter der Erde zählt die geheime Einfahrt.
  at(pid = this.pid) { const p = this.g.net.players.get(pid); if (!p?.next) return null; const q = p.x === undefined ? p.next : p; return p.next.y < -20 ? { p, x: GATE.x + 6, y: 0, z: GATE.z, deep: true } : { p, x: q.x, y: q.y, z: q.z }; }
  set(pid) { this.pid = pid; this.path = null; this.t = 0; if (pid === null) this.tried.clear(); }
  toggle(pid) { this.tried.clear(); this.set(this.pid === pid ? null : pid); }
  // Knopf: erst der nächste Freund, dann der übernächste, am Ende aus
  next() {
    const { pl, net, ui } = this.g, l = [...net.players.keys()].filter(k => !this.tried.has(k) && this.at(k)).map(k => { const q = this.at(k); return [dist(q.x, q.z, pl.x, pl.z), k]; }).sort((a, b) => a[0] - b[0]); if (!l.length) { const was = this.pid !== null; this.set(null); if (!was) ui.toast(tr('Noch ist niemand da. Teile den Link.')); return; }
    this.tried.add(l[0][1]); this.set(l[0][1]); sfx.click();
  }
  update(dt) {
    const g = this.g, { pl } = g, q = this.pid === null ? null : this.at(); if (this.pid !== null && !g.net.players.has(this.pid)) this.set(null); this.q = q; const d = this.d = q ? dist(q.x, q.z, pl.x, pl.z) : 0;
    if (q && d < 8 && Math.abs(q.y - pl.y) < 5) { g.ui.toast(q.deep ? tr`${q.p.name} fährt gerade unter der Erde` : tr`Du bist jetzt bei ${q.p.name}`, 'good'); this.set(null); this.q = null; this.mesh.visible = false; return; }
    this.on = !!q && !g.q.race && !g.deep; const air = pl.y - terrain(pl.x, pl.z) > 14; if (!this.on || g.fx.under || air) { this.mesh.visible = false; this.path = null; return; }
    // Neu rechnen, wenn der Freund weiterzieht oder man vom Weg abkommt
    this.ways ??= new Ways((x, z) => { const y = terrain(x, z); return g.world.col.query(x - 1.5, z - 1.5, x + 1.5, z + 1.5).some(c => c.y1 > y + 1.6 && c.y0 < y + 2); });
    if ((this.t -= dt) <= 0) { const P = this.path, off = P && this.near(pl.x, pl.z); if (!P || off > 14 || dist(P.at(-1)[0], P.at(-1)[1], q.x, q.z) > 7) { this.path = this.ways.route(pl.x, pl.z, q.x, q.z); this.t = 1; } else this.t = .25; }
    this.near(pl.x, pl.z); this.draw(q);
  }
  // Nächste Stelle auf dem Weg: alles dahinter ist erledigt
  near(x, z) { const P = this.path; let b = 1e9, bi = 0, bt = 0; for (let i = 0, s = 0; i < P.length - 1 && s < 150; i++) { const [ax, az] = P[i], ux = P[i + 1][0] - ax, uz = P[i + 1][1] - az, l = ux * ux + uz * uz, t = l ? clamp(((x - ax) * ux + (z - az) * uz) / l, 0, 1) : 0, d = dist(x, z, ax + ux * t, az + uz * t); s += Math.sqrt(l); if (d < b - .01) { b = d; bi = i; bt = t; } } const [ax, az] = P[bi], [cx, cz] = P[bi + 1]; P.splice(0, bi + 1, [ax + (cx - ax) * bt, az + (cz - az) * bt]); return b; }
  draw(q) {
    const g = this.g, { o, mesh, path: P } = this, L = P.slice(1).map((p, i) => dist(...p, ...P[i])), sum = L.reduce((a, b) => a + b, 0); this.base.set(g.ui.mate(q.p.slot)); let n = 0, i = 0, acc = 0;
    for (let s = sum % GAP; s < sum - 2 && n < MAX; s += GAP) { while (i < L.length - 1 && acc + L[i] < s) acc += L[i++]; if (s < 3) continue; const k = L[i] ? (s - acc) / L[i] : 0, [ax, az] = P[i], [bx, bz] = P[i + 1], x = ax + (bx - ax) * k, z = az + (bz - az) * k, ux = (bx - ax) / (L[i] || 1), uz = (bz - az) / (L[i] || 1), y = v => Math.max(SEA, terrain(x + ux * v, z + uz * v)), y0 = y(0), sl = clamp(y(.9) - y(-.9), -1.2, 1.2);
      o.position.set(x, y0 + .16, z); o.rotation.set(-Math.atan2(sl, 1.8), Math.atan2(ux, uz), 0); const w = Math.max(0, Math.sin(g.time * 7 - s * .32)) ** 3; o.scale.setScalar(1 + w * .22); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); mesh.setColorAt(n++, this.col.copy(this.base).multiplyScalar(1.25 + w * 1.3)); }
    mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
  }
  // Schild oben in der Mitte
  hud($) {
    const g = this.g, e = $('seek'), some = g.net.players.size > 0, on = !!(this.on && this.q); for (const k of ['seekbtn', 'seekbtn2']) { $(k).hidden = !some; $(k).classList.toggle('on', on); } if (some && !this.told && g.playing) { this.told = true; g.ui.toast(document.body.classList.contains('touch') ? tr('🧭 antippen: Leuchtspur zu deinen Freunden') : tr('🧭 Taste L: Leuchtspur zu deinen Freunden'), 'good'); }
    e.hidden = !on; document.body.classList.toggle('seeking', on); if (!on) return; const { q } = this, a = turn(g.pl.x, g.pl.z, g.yaw, q.x, q.z), set = (n, v) => { if (n.textContent !== v) n.textContent = v; }; e.style.setProperty('--c', g.ui.mate(q.p.slot)); e.querySelector('i').style.transform = `rotate(${-a}rad)`; set(e.querySelector('b'), `${q.p.name} · ${Math.round(this.d)} m`); set(e.querySelector('small'), `${where(a, q.y - g.pl.y)} · ${q.deep ? tr('Unterwelt') : districtName(q.x, q.z)}`);
  }
  // Weg auf der Karte
  map(x, X, Y, big) { const P = this.path; if (!P || !this.on || !this.q) return; const L = (c, w) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); P.forEach(([a, b], k) => (k ? x.lineTo(X(a), Y(b)) : x.moveTo(X(a), Y(b)))); x.stroke(); }; x.lineCap = x.lineJoin = 'round'; L('#0b1030', big ? 11 : 9); L(this.g.ui.mate(this.q.p.slot), big ? 6 : 5); }
}
