// Tastatur, Maus und Touch liefern denselben Zustand.
const KEYS = { KeyE: 'use', KeyF: 'car', KeyB: 'build', KeyR: 'rotate', KeyC: 'color', KeyX: 'remove', KeyP: 'phone', Tab: 'phone', KeyM: 'map', KeyQ: 'emp', KeyH: 'horn', KeyV: 'weapon', KeyN: 'radio', KeyJ: 'menu', Digit1: 'w1', Digit2: 'w2', Digit3: 'w3', Digit4: 'w4', Digit5: 'w5', Digit6: 'w6', Digit7: 'e1', Digit8: 'e2', Digit9: 'e3', Digit0: 'e4', KeyT: 'joinparty', KeyK: 'ping', KeyL: 'seek', KeyU: 'hop', Escape: 'close', Enter: 'chat' };
export class Input {
  constructor(view, act) {
    this.keys = new Set(); this.hold = {}; this.lx = 0; this.ly = 0; this.sx = 0; this.sy = 0; this.enabled = false; this.pointers = new Map(); this.act = act;
    const typing = e => /INPUT|TEXTAREA/.test(e.target.tagName);
    addEventListener('keydown', e => {
      if (typing(e)) { if (e.code === 'Escape') act('close'); return; }
      if (KEYS[e.code] && !e.ctrlKey && !e.metaKey) { if (e.code === 'Enter' && e.target.tagName === 'BUTTON') return; if (this.enabled || e.code === 'Escape') e.preventDefault(); if (!e.repeat) act(KEYS[e.code]); }
      if (e.code === 'Space' && this.enabled) e.preventDefault();
      if (this.enabled) this.keys.add(e.code);
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.clear());
    const touch = () => document.body.classList.add('touch');
    if (matchMedia('(pointer:coarse)').matches) touch();
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') touch(); }, true);
    const stick = document.getElementById('stick'), knob = stick.firstElementChild;
    view.addEventListener('pointerdown', e => {
      if (!this.enabled) return;
      document.activeElement?.blur();
      const isTouch = e.pointerType === 'touch', left = isTouch && e.clientX < innerWidth * .42 && ![...this.pointers.values()].some(p => p.left);
      try { view.setPointerCapture(e.pointerId); } catch { /* egal */ }
      this.pointers.set(e.pointerId, { left, x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY });
      if (left) { // Knüppel dort, wo der Daumen aufsetzt - aber nie weit weg vom Kreis
        const b = stick.getBoundingClientRect(), p = this.pointers.get(e.pointerId), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
        if (Math.hypot(e.clientX - cx, e.clientY - cy) < b.width) { p.ox = cx; p.oy = cy; this.move(p, e, knob); }
      } else if (!isTouch) { if (document.pointerLockElement === view) { if (e.button === 0) { this.mfire = true; act('click'); } } else try { view.requestPointerLock()?.catch?.(() => {}); } catch { /* Ziehen geht auch */ } }
    });
    view.addEventListener('pointermove', e => {
      if (!this.enabled) return;
      if (document.pointerLockElement === view) { this.lx += e.movementX; this.ly += e.movementY; return; }
      const p = this.pointers.get(e.pointerId); if (!p) return;
      if (p.left) this.move(p, e, knob); else { this.lx += (e.clientX - p.x) * 1.8; this.ly += (e.clientY - p.y) * 1.8; p.x = e.clientX; p.y = e.clientY; }
    });
    const up = e => { this.mfire = false; const p = this.pointers.get(e.pointerId); if (p?.left) { this.sx = this.sy = 0; knob.style.transform = ''; } this.pointers.delete(e.pointerId); };
    view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
    view.addEventListener('contextmenu', e => e.preventDefault());
    document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => { act(b.dataset.act); b.blur(); }));
    // Handy: Seltenes steckt hinter ☰, die Rundentafel klappt auf Antippen auf
    const more = document.getElementById('morebtn'), tray = on => { document.body.classList.toggle('more', on); more.setAttribute('aria-expanded', String(on)); };
    more.addEventListener('click', () => { tray(!document.body.classList.contains('more')); more.blur(); });
    addEventListener('pointerdown', e => { if (!e.target.closest?.('#topbtns')) tray(false); if (!e.target.closest?.('#party')) document.getElementById('party').classList.remove('open'); }, true); document.getElementById('tray').addEventListener('click', () => tray(false));
    const goal = document.getElementById('goal'); let gt = 0; for (const e of [goal, document.getElementById('arrow')]) e.addEventListener('click', e => { if (e.target.id === 'goalx') return; goal.classList.add('open'); goal.classList.remove('quiet'); clearTimeout(gt); gt = setTimeout(() => goal.classList.remove('open'), 6000); });
    document.getElementById('party').addEventListener('click', e => { if (e.target.tagName !== 'BUTTON') e.currentTarget.classList.toggle('open'); });
    // Gehaltene Knöpfe bleiben gedrückt, auch wenn der Daumen etwas verrutscht
    document.querySelectorAll('[data-hold]').forEach(b => {
      const set = on => { this.hold[b.dataset.hold] = on; b.classList.toggle('held', on); };
      b.addEventListener('pointerdown', e => { e.preventDefault(); set(true); try { b.setPointerCapture(e.pointerId); } catch { /* egal */ } });
      for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => set(false));
      if (b.dataset.hold === 'fire') { let q = null; b.addEventListener('pointerdown', e => { q = [e.clientX, e.clientY]; }); b.addEventListener('pointermove', e => { if (q && this.hold.fire) { this.lx += (e.clientX - q[0]) * 1.6; this.ly += (e.clientY - q[1]) * 1.6; q = [e.clientX, e.clientY]; } }); }
      b.addEventListener('contextmenu', e => e.preventDefault());
    });
  }
  move(p, e, knob) {
    let x = (e.clientX - p.ox) / 50, y = (e.clientY - p.oy) / 50; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    this.sx = Math.abs(x) < .12 ? 0 : x; this.sy = Math.abs(y) < .12 ? 0 : -y; knob.style.transform = `translate(${x * 40}px,${y * 40}px)`;
  }
  size(n) { document.documentElement.style.setProperty('--k', [.85, 1, 1.15][n] ?? 1); }
  clear() { this.mfire = false; document.querySelectorAll('.held').forEach(b => b.classList.remove('held')); this.keys.clear(); this.hold = {}; this.sx = this.sy = 0; this.pointers.clear(); document.querySelector('#stick i').style.transform = ''; }
  setEnabled(on) { this.enabled = on; this.clear(); if (!on && document.pointerLockElement) document.exitPointerLock(); }
  read() {
    const k = (...a) => a.some(c => this.keys.has(c)) ? 1 : 0;
    const r = {
      x: this.sx || k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), y: this.sy || k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'),
      run: !!k('ShiftLeft', 'ShiftRight') || Math.hypot(this.sx, this.sy) > .92, jump: !!k('Space') || !!this.hold.jump,
      down: !!k('KeyC') || !!this.hold.down, nitro: !!k('ShiftLeft', 'ShiftRight') || !!this.hold.nitro, fire: !!this.mfire || !!k('KeyG') || !!this.hold.fire, lx: this.lx, ly: this.ly,
    };
    this.lx = this.ly = 0; return r;
  }
}
