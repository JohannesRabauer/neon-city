// Hält die Einsturz-Physik im Zeitbudget: misst Rechenzeit und Bildabstand und schaltet stufenweise herunter.
// Stufe 0 alles, 1 weniger Brocken, 2 deutlich weniger, 3 keine neuen Physik-Einstürze (die einfache Fassung springt ein).
export const STEPS = [{ max: 1, size: 0, life: 1, fire: 1, steps: 3 }, { max: .6, size: 1, life: .5, fire: .6, steps: 2 }, { max: .35, size: 3, life: .3, fire: .35, steps: 1 }, { max: .2, size: 3, life: .1, fire: 0, steps: 1 }];
export class Pace {
  constructor(small) { this.budget = small ? 6 : 7; this.level = 0; this.ms = 0; this.gap = 0; this.calm = 0; this.hold = 0; this.good = 0; this.wait = 20; }
  get now() { return STEPS[this.level]; }
  // ms: Rechenzeit der Physik in diesem Bild, gap: Abstand zum letzten Bild, busy: bewegen sich Brocken?
  tick(ms, gap, busy) {
    if (gap > 400) return false; // Tab war im Hintergrund
    const s = gap / 1000, k = Math.min(1, s * 2.5); this.ms += (ms - this.ms) * k; this.gap += (gap - this.gap) * (this.gap ? k : 1); this.hold -= s;
    if (!busy) { this.calm += (gap - this.calm) * (this.calm ? Math.min(1, s * .5) : 1); this.good += s; if (this.level && this.good > this.wait && this.gap < 28) { this.level--; this.good = 0; return true; } return false; }
    this.good = 0; if (this.hold > 0 || this.level >= 3) return false;
    // Nur eingreifen, wenn die Physik selbst schuld ist: über dem Budget, oder das Bild stockt und sie trägt spürbar dazu bei
    if (this.ms > this.budget || (this.gap > Math.max(30, this.calm * 1.35) && this.ms > this.budget * .35)) { this.level++; this.hold = 1.2; if (this.level === 3) this.wait = Math.min(120, this.wait * 2); return true; }
    return false;
  }
}
