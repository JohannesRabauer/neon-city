// Einfache Kollision: achsenparallele Boxen in einem Raster, Figuren sind Kreise.
const CELL = 6;
export class Colliders {
  constructor() { this.cells = new Map(); this.stamp = 0; this.base = () => 0; this.slope = false; }
  // Schräge: Höhe steigt in Richtung dir (0:+z 1:+x 2:-z 3:-x) von y0 auf y0 + h.
  static ramp(x, z, dir, w, l, h, y0 = 0) { return { ...Colliders.box(x, y0, z, dir % 2 ? l : w, h, dir % 2 ? w : l), ramp: dir }; }
  static box(x, y, z, w, h, d) {
    return { x0: x - w / 2, x1: x + w / 2, y0: y, y1: y + h, z0: z - d / 2, z1: z + d / 2, s: 0 };
  }
  each(c, fn) {
    for (let i = Math.floor(c.x0 / CELL); i <= Math.floor(c.x1 / CELL); i++)
      for (let j = Math.floor(c.z0 / CELL); j <= Math.floor(c.z1 / CELL); j++) fn(i * 4096 + j);
  }
  add(c) { this.each(c, k => { const a = this.cells.get(k); if (a) a.push(c); else this.cells.set(k, [c]); }); return c; }
  remove(c) { this.each(c, k => { const a = this.cells.get(k), n = a ? a.indexOf(c) : -1; if (n >= 0) a.splice(n, 1); }); }
  query(x0, z0, x1, z1) {
    const out = [], s = ++this.stamp;
    this.each({ x0, x1, z0, z1 }, k => {
      for (const c of this.cells.get(k) || []) if (c.s !== s && c.x1 > x0 && c.x0 < x1 && c.z1 > z0 && c.z0 < z1) { c.s = s; out.push(c); }
    });
    return out;
  }
  // Schiebt einen Kreis aus allen Boxen, die sich mit der Höhe y0..y1 überschneiden.
  push(p, r, y0, y1) {
    let hit = false;
    for (let pass = 0; pass < 2; pass++) for (const c of this.query(p.x - r, p.z - r, p.x + r, p.z + r)) {
      if (c.y1 <= y0 || c.y0 >= y1 || c.ramp !== undefined) continue;
      const nx = Math.max(c.x0, Math.min(c.x1, p.x)), nz = Math.max(c.z0, Math.min(c.z1, p.z));
      const dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      hit = true;
      if (d > 1e-6) { p.x = nx + dx / d * r; p.z = nz + dz / d * r; continue; }
      const l = p.x - c.x0, R = c.x1 - p.x, b = p.z - c.z0, f = c.z1 - p.z, m = Math.min(l, R, b, f);
      if (m === l) p.x = c.x0 - r; else if (m === R) p.x = c.x1 + r; else if (m === b) p.z = c.z0 - r; else p.z = c.z1 + r;
    }
    return hit;
  }
  ground(x, z, r, maxY) {
    let g = this.base(x, z); this.slope = false;
    for (const c of this.query(x - r, z - r, x + r, z + r)) {
      let t = c.y1;
      if (c.ramp !== undefined) { const f = c.ramp === 0 ? (z - c.z0) / (c.z1 - c.z0) : c.ramp === 2 ? (c.z1 - z) / (c.z1 - c.z0) : c.ramp === 1 ? (x - c.x0) / (c.x1 - c.x0) : (c.x1 - x) / (c.x1 - c.x0); if (f < 0 || f > 1) continue; t = c.y0 + (c.y1 - c.y0) * f; }
      if (t <= maxY && t > g) { g = t; this.slope = c.ramp !== undefined; }
    }
    return g;
  }
  ceiling(x, z, r, y) {
    let g = Infinity;
    for (const c of this.query(x - r, z - r, x + r, z + r)) if (c.ramp === undefined && c.y0 >= y && c.y0 < g) g = c.y0;
    return g;
  }
  // Anteil (0..1) der Strecke bis zum ersten Treffer.
  ray(ax, ay, az, bx, by, bz) {
    let best = 1;
    const o = [ax, ay, az], d = [bx - ax, by - ay, bz - az];
    for (const c of this.query(Math.min(ax, bx) - .01, Math.min(az, bz) - .01, Math.max(ax, bx) + .01, Math.max(az, bz) + .01)) {
      if (c.ramp !== undefined) continue;
      const lo = [c.x0, c.y0, c.z0], hi = [c.x1, c.y1, c.z1];
      let t0 = 0, t1 = best, ok = true;
      for (let a = 0; a < 3 && ok; a++) {
        if (Math.abs(d[a]) < 1e-9) { ok = o[a] > lo[a] && o[a] < hi[a]; continue; }
        let u = (lo[a] - o[a]) / d[a], v = (hi[a] - o[a]) / d[a];
        if (u > v) [u, v] = [v, u];
        t0 = Math.max(t0, u); t1 = Math.min(t1, v); ok = t0 <= t1;
      }
      if (ok) best = Math.min(best, t0);
    }
    return best;
  }
}
