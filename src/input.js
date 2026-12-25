// Tastatur, Maus und Touch liefern denselben Zustand.
const KEYS = { KeyE: 'use', KeyF: 'car', KeyB: 'build', KeyR: 'rotate', KeyC: 'color', KeyX: 'remove', KeyP: 'phone', Tab: 'phone', KeyM: 'map', KeyQ: 'emp', KeyH: 'horn', Escape: 'close', Enter: 'chat' };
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
      } else if (!isTouch) { if (e.button === 0 && document.pointerLockElement === view) act('click'); else try { view.requestPointerLock()?.catch?.(() => {}); } catch { /* Ziehen geht auch */ } }
    });
    view.addEventListener('pointermove', e => {
      if (!this.enabled) return;
      if (document.pointerLockElement === view) { this.lx += e.movementX; this.ly += e.movementY; return; }
      const p = this.pointers.get(e.pointerId); if (!p) return;
      if (p.left) this.move(p, e, knob); else { this.lx += (e.clientX - p.x) * 1.8; this.ly += (e.clientY - p.y) * 1.8; p.x = e.clientX; p.y = e.clientY; }
    });
    const up = e => { const p = this.pointers.get(e.pointerId); if (p?.left) { this.sx = this.sy = 0; knob.style.transform = ''; } this.pointers.delete(e.pointerId); };
    view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
    view.addEventListener('contextmenu', e => e.preventDefault());
    document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => { act(b.dataset.act); b.blur(); }));
    document.querySelectorAll('[data-hold]').forEach(b => {
      b.addEventListener('pointerdown', e => { e.preventDefault(); this.hold[b.dataset.hold] = true; });
      for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => { this.hold[b.dataset.hold] = false; });
      b.addEventListener('contextmenu', e => e.preventDefault());
    });
  }
  move(p, e, knob) {
    let x = (e.clientX - p.ox) / 50, y = (e.clientY - p.oy) / 50; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    this.sx = Math.abs(x) < .12 ? 0 : x; this.sy = Math.abs(y) < .12 ? 0 : -y; knob.style.transform = `translate(${x * 40}px,${y * 40}px)`;
  }
  clear() { this.keys.clear(); this.hold = {}; this.sx = this.sy = 0; this.pointers.clear(); document.querySelector('#stick i').style.transform = ''; }
  setEnabled(on) { this.enabled = on; this.clear(); if (!on && document.pointerLockElement) document.exitPointerLock(); }
  read() {
    const k = (...a) => a.some(c => this.keys.has(c)) ? 1 : 0;
    const r = {
      x: this.sx || k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), y: this.sy || k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'),
      run: !!k('ShiftLeft', 'ShiftRight') || Math.hypot(this.sx, this.sy) > .92, jump: !!k('Space') || !!this.hold.jump,
      down: !!k('ShiftLeft', 'ShiftRight', 'ControlLeft') || !!this.hold.down, lx: this.lx, ly: this.ly,
    };
    this.lx = this.ly = 0; return r;
  }
}
