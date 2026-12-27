// Grafikstufen: vier feste Stufen und eine Automatik, die sich nach der gemessenen Bildrate richtet.
import * as THREE from 'three';
import { setLite } from './surface.js';
import { MAT, GLOW, NIGHT } from './models.js';
import { dist } from './logic.js';

// lite: 0 volle Oberflächen, 1 einfache Texturen, 2 nur Farben. px: höchste Pixeldichte. view: Sichtweite (0 = unbegrenzt), small: Kleinkram, sight: Figuren und Autos, q: Schatten/Leuchten
export const LEVELS = [null, { lite: 2, px: 1, view: 210, small: 60, sight: .5, q: 0 }, { lite: 1, px: 1.25, view: 340, small: 90, sight: .75, q: 0 }, { lite: 0, px: 1.5, view: 0, small: 130, sight: 1, q: 1 }, { lite: 0, px: 2, view: 0, small: 330, sight: 1, q: 2 }];
// Automatik von sparsam nach schön: [Stufe, Auflösung]
export const LADDER = [[1, .65], [1, .85], [2, .8], [2, 1], [3, 1], [4, 1]], RES = [1, .75, .55];

// Alle zwei Sekunden ein Messwert. Unter 48 Bildern geht es abwärts, nach längerer ruhiger Zeit einmal aufwärts.
export function tune(s, fps) {
  if (s.stop) return s.i;
  if (fps < 48) {
    s.good = 0; s.low = (s.low || 0) + 1; if (s.low < 2 && fps > 20) return s.i; s.low = 0;
    // Zwei Schritte ohne jeden Gewinn: Das Gerät zeigt fest etwa 30 Bilder (Stromsparmodus), also wieder schöner
    if (s.was && fps > 27 && fps < s.was * 1.08) { if (++s.flat > 1) { s.stop = true; return (s.i = s.from); } } else { s.flat = 0; s.from = s.i; }
    s.was = fps; if (s.i > 0) { s.fail = s.i; s.i = Math.max(0, s.i - (fps < 24 ? 2 : 1)); } return s.i;
  }
  s.low = 0; s.was = 0; s.flat = 0; if (fps < 57) { s.good = 0; return s.i; }
  if ((s.good = (s.good || 0) + 1) >= 8 && s.i < s.max && s.i + 1 < (s.fail ?? 99)) { s.good = 0; s.i++; } return s.i;
}

const N = 72, V = new THREE.Vector3(), M = new THREE.Matrix4(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
export class Quality {
  constructor(g, small) {
    this.g = g; this.small = small; this.far = []; this.t = 0; this.n = 0; const me = g.me, max = small ? 4 : 5; this.L = LEVELS[2];
    this.s = { i: Math.min(max, me.auto ?? (small ? 3 : me.gfx === null ? 5 : me.gfx + 3)), max };
    // Feste Bauten: eigene Matrizen müssen nie neu berechnet werden, Entferntes lässt sich ausblenden
    g.scene.updateMatrixWorld(true); g.scene.traverse(m => {
      if (!m.isMesh || m.isInstancedMesh || !m.layers.mask || !m.frustumCulled || ![MAT, GLOW, NIGHT].includes(m.material)) return; if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      const b = m.geometry.boundingSphere; if (b.radius > 160) return; V.copy(b.center).applyMatrix4(m.matrixWorld); if (Math.hypot(V.x, V.z) < 640) this.far.push(m);
      if (m.parent?.isGroup && !m.position.lengthSq() && !m.rotation.x && !m.rotation.y && !m.rotation.z && m.scale.x === 1) m.matrixAutoUpdate = false;
    });
    // Weiche Schattenflecke, wenn echte Schatten aus sind
    const n = 14, p = [0, 0, 0], c = [0, 0, 0, .42], I = []; for (let i = 0; i < n; i++) { const a = i / n * 6.2832; for (const [r, o] of [[.62, .36], [1, 0]]) { p.push(Math.cos(a) * r, 0, Math.sin(a) * r); c.push(0, 0, 0, o); } const q = 1 + i * 2, w = 1 + (i + 1) % n * 2; I.push(0, w, q, q, w, w + 1, q, w + 1, q + 1); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); G.setIndex(I);
    this.blob = new THREE.InstancedMesh(G, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), N); this.blob.frustumCulled = false; this.blob.renderOrder = 1; for (let i = 0; i < N; i++) this.blob.setMatrixAt(i, HIDE); g.scene.add(this.blob);
  }
  get auto() { return !this.g.me.perf; }
  get level() { return this.auto ? LADDER[this.s.i][0] : this.g.me.perf; }
  apply() {
    const g = this.g, me = g.me, L = this.L = LEVELS[this.level], k = (this.auto ? LADDER[this.s.i][1] : 1) * RES[me.res]; setLite(L.lite); g.fx.view = L.view || 720; g.world.near = L.small === 330 && this.small ? 130 : L.small; g.actors.sight = L.sight; this.blob.visible = !L.q;
    g.ratio = Math.max(.45, Math.min(devicePixelRatio, L.px) * k); g.renderer.setPixelRatio(g.ratio); g.fx.setQuality(L.q); this.cull(true); this.t = this.n = 0; this.skip = performance.now() + 1500;
  }
  // Alles einmal zeichnen, solange der Startbildschirm lädt: sonst ruckelt jedes Haus, das zum ersten Mal ins Bild kommt
  warm() {
    const { scene, camera, renderer: r } = this.g, back = [], rt = new THREE.WebGLRenderTarget(8, 8); scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh || o.isSprite || o.isGroup) { back.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; } });
    r.setRenderTarget(rt); r.render(scene, camera); r.setRenderTarget(null); rt.dispose(); for (const [o, v, f] of back) { o.visible = v; o.frustumCulled = f; }
  }
  cull(force) {
    const g = this.g, R = this.L.view; if (!R && !force) return; const { x, z } = g.playing ? g.pl : g.camera.position;
    for (const m of this.far) { let on = true; if (R) { const b = m.geometry.boundingSphere; if (!b) continue; V.copy(b.center).applyMatrix4(m.matrixWorld); on = Math.hypot(V.x - x, V.z - z) < R + b.radius; } if (on) m.layers.enable(0); else m.layers.disable(0); }
  }
  blobs() {
    const { g } = this, { pl, car, actors: a } = g; let n = 0; const put = (x, y, z, h, w, l) => { if (n >= N || dist(x, z, pl.x, pl.z) > 70) return; M.makeRotationY(h); M.scale(V.set(w, 1, l)); M.setPosition(x, y + .07, z); this.blob.setMatrixAt(n++, M); };
    if (g.playing && !g.fx.under) {
      if (!car && !g.swim && !g.pass) { if (pl.ground) this.gy = pl.y; const up = Math.max(0, pl.y - (this.gy ?? 0)), k = Math.max(.35, .8 - up * .08); if (up < 9) put(pl.x, Math.min(pl.y, this.gy ?? pl.y), pl.z, 0, k, k); }
      for (const v of a.cars) if (v.mesh.visible && !v.spec.fly && !v.spec.boat) put(v.x, v.y, v.z, v.h, 1.45, (v.spec.len || 2.2) + .7);
      for (const p of a.peds) if (p.fig.visible) put(p.x, 0, p.z, 0, .7, .7); for (const c of a.cops) put(c.x, c.y, c.z, 0, .75, .75); for (const e of g.fight.list) put(e.x, e.d.fly ? 0 : e.y, e.z, 0, .8, .8);
      for (const p of g.net.players.values()) if (p.x !== undefined && p.fig?.visible && !p.next?.v) put(p.x, p.y, p.z, 0, .8, .8);
    }
    for (let i = n; i < (this.last || 0); i++) this.blob.setMatrixAt(i, HIDE); if (n || this.last) this.blob.instanceMatrix.needsUpdate = true; this.last = n;
  }
  update() {
    const g = this.g, now = performance.now(), ms = now - (this.now || now); this.now = now; if (!this.L.q) this.blobs(); if (now > (this.ct || 0)) { this.ct = now + 300; this.cull(); }
    if (!g.playing || document.hidden || ms > 700 || now < this.skip) { this.t = this.n = 0; return; }
    this.t += ms; this.n++; if (this.t < 2000) return; const fps = this.fps = this.n / this.t * 1000; this.t = this.n = 0;
    if (this.auto) { const i = this.s.i; if (tune(this.s, fps) !== i) { g.me.auto = this.s.i; this.apply(); } }
  }
}
