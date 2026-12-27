// Umkleide: Figur gestalten, Besonderes anprobieren und im STYLE-SHOP kaufen. Eigene kleine Bühne mit eigener Kamera.
import * as THREE from 'three';
import { tr } from './i18n.js';
import { Geo, MAT, GLOW, makePlayer } from './models.js';
import * as K from './looks.js';
import { HATS } from './data.js';
import { SHOPS } from './world.js';
import { blockX, blockZ } from './logic.js';
import { el, hex, usd } from './ui.js';
import { sfx } from './audio.js';

const TAN = Math.tan(15 * Math.PI / 180), wearHat = (me, k) => !HATS[k][1] || me.hats.includes(k);
export class Dress {
  constructor(g) {
    this.g = g; this.on = false; const s = this.scene = new THREE.Scene(), c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'), q = x.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#2a1068'); q.addColorStop(.55, '#b02a8f'); q.addColorStop(1, '#ff8a5c'); x.fillStyle = q; x.fillRect(0, 0, 4, 256);
    s.background = new THREE.CanvasTexture(c); s.background.colorSpace = THREE.SRGBColorSpace; s.fog = new THREE.Fog(0x2a1068, 200, 400); s.add(new THREE.HemisphereLight(0xffffff, 0xc4a0d6, 2.1)); const sun = new THREE.DirectionalLight(0xfff3dc, 1.7); sun.position.set(2, 4, 5); s.add(sun);
    const a = new Geo(), e = new Geo(); a.cyl(0, -.16, 0, 1.12, 1.05, .16, 0x2b2360, 32); e.cyl(0, -.1, 0, 1.14, 1.14, .05, 0x19f0ff, 32); s.add(a.mesh(MAT, false), e.mesh(GLOW, false)); this.camera = new THREE.PerspectiveCamera(30, 1, .1, 50); this.turn = .35; this.spin = 1;
    const n = this.node = el('div', { id: 'dress', hidden: true }); this.stage = el('div', { className: 'stage' }); this.head = el('header', {}); this.nav = el('nav', {}); this.opts = el('div', { className: 'opts' }); this.deal = el('div', { className: 'offer' }); this.foot = el('footer', {});
    this.box = el('div', { className: 'side' }, this.head, this.nav, this.opts, this.deal, this.foot); this.box.setAttribute('role', 'dialog'); n.append(this.stage, this.box); document.body.append(n);
    let p = null; this.stage.onpointerdown = e => { p = e.clientX; this.spin = 0; this.stage.setPointerCapture(e.pointerId); }; this.stage.onpointermove = e => { if (p !== null) { this.turn += (e.clientX - p) * .012; p = e.clientX; } }; this.stage.onpointerup = this.stage.onpointercancel = () => { p = null; };
  }
  // mode: 'first' beim ersten Start, 'edit' frei ändern, 'shop' im Laden kaufen
  open(mode, cb = null) {
    const g = this.g, me = g.me; if (this.on) return; if (g.playing) g.ui.close(); this.on = true; this.mode = mode; this.cb = cb; this.look = { ...(me.look || K.START_LOOK) }; this.shirt = me.shirt; this.hat = me.hat; this.trial = null; this.tab = mode === 'shop' ? 'extra' : 'head'; this.turn = .35; this.spin = 1; this.joy = 0; this.zoom = null;
    if (g.playing) { g.ui.open = { name: 'dress', rows: () => [] }; g.input.setEnabled(false); } document.body.classList.add('dressing'); this.node.hidden = false; this.render(); this.figure();
  }
  // Übernimmt alles Gewählte. Anprobiertes, das nicht gekauft wurde, bleibt im Laden.
  done() {
    if (!this.on) return; const g = this.g, me = g.me; this.on = false; me.look = K.dressed({ ...this.look }, me); me.shirt = this.shirt; me.hat = wearHat(me, this.hat) ? this.hat : 'none'; this.node.hidden = true; document.body.classList.remove('dressing'); this.fig?.removeFromParent(); this.fig = null;
    g.setFigure(); g.save(); g.net.event({ k: 'look', l: K.packLook(me.look) }); if (g.playing) { g.ui.open = null; g.input.setEnabled(true); } const cb = this.cb; this.cb = null; cb?.();
  }
  figure() { const t = this.trial, l = { ...this.look }; let hat = this.hat; if (t) { if (t.k === 'hat') hat = t.i; else l[t.k] = t.i; } this.fig?.removeFromParent(); this.fig = makePlayer(this.shirt, l, hat); this.fig.traverse(m => { m.castShadow = false; }); this.scene.add(this.fig); }
  set(k, v) { sfx.click(); if (k === 'shirt') this.shirt = v; else if (k === 'hat') this.hat = v; else this.look[k] = v; if (k === 'hat' || K.WEAR[k]) this.trial = null; if (['shirt', 'tp', 'sl', 'pa'].includes(k) && this.look.ou) this.look.ou = 0; if (k === 'sh') this.look.ki = 0; this.render(); this.figure(); }
  try(k, i, name, price) { sfx.click(); this.trial = this.trial?.k === k && this.trial.i === i ? null : { k, i, name, price }; this.render(); this.figure(); }
  buy() {
    const g = this.g, me = g.me, t = this.trial; if (!t || this.mode !== 'shop' || !g.pay(t.price)) return; sfx.cash(); this.trial = null; if (t.k === 'hat') { me.hats.push(t.i); this.hat = t.i; } else { me.wear.push(t.k + t.i); this.look[t.k] = t.i; me.look = K.dressed({ ...this.look }, me); } this.joy = 1.6; g.save(); this.render(); this.figure();
  }
  render() {
    const g = this.g, me = g.me, l = this.look, shop = this.mode === 'shop', top = this.opts.scrollTop, same = this.drawn === this.tab;
    const group = (t, ...kids) => el('section', {}, el('h3', { textContent: t }), el('div', { className: 'grid' }, ...kids));
    const press = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); return b; };
    const colors = (k, list, now, name) => list.map((c, i) => { const v = k === 'shirt' ? c : i, b = el('button', { className: 'sw2', style: `background:${hex(c)}`, onclick: () => this.set(k, v) }); b.setAttribute('aria-label', `${name} ${i + 1}`); return press(b, now === v); });
    const words = (k, list) => list.map((n, i) => press(el('button', { textContent: n, onclick: () => this.set(k, i) }), l[k] === i));
    const goods = (k, list) => list.map(([i, name, icon, price, own]) => { const t = this.trial?.k === k && this.trial.i === i, now = !this.trial || this.trial.k !== k ? (k === 'hat' ? this.hat : l[k]) === i : t; return press(el('button', { className: `good${own ? '' : ' lock'}`, onclick: () => (own ? this.set(k, i) : this.try(k, i, name, price)) }, el('b', { textContent: icon }), el('span', { textContent: name }), el('small', { textContent: own ? (i && i !== 'none' ? tr('Gehört dir') : '') : usd(price) })), now); });
    const wear = k => goods(k, K.WEAR[k].map(([n, icon, p], i) => [i, n, icon, p, K.owns(me, k, i)])), HI = { none: '🚫', cap: '🧢', shades: '🕶️', mohawk: '🤘', helmet: '👨‍🚀', horns: '😈', halo: '😇', crown: '👑', cowboy: '🤠', tophat: '🎩', phones: '🎧', ears: '🐱' };
    const tabs = [['head', tr('Kopf')], ['wear', tr('Kleidung')], ['extra', tr('Besonderes')]], views = {
      head: () => [group(tr('Hautfarbe'), ...colors('sk', K.SKINS, l.sk, tr('Hautfarbe'))), group(tr('Frisur'), ...words('hs', K.HAIRS)), group(tr('Haarfarbe'), ...colors('hc', K.HAIRC, l.hc, tr('Haarfarbe'))), group(tr('Bart'), ...words('be', K.BEARDS)), group(tr('Brille'), ...words('gl', K.GLASSES))],
      wear: () => [group(tr('Oberteil'), ...colors('shirt', K.SHIRTS, this.shirt, tr('Oberteil'))), group(tr('Muster'), ...words('tp', K.TOPS), ...words('sl', K.SLEEVES)), group(tr('Hose'), ...colors('pa', K.PANTS, l.pa, tr('Hose'))), group(tr('Schuhe'), ...colors('sh', K.SHOES, l.ki ? -1 : l.sh, tr('Schuhe')))],
      extra: () => [group('Outfits', ...wear('ou')), group(tr('Hüte'), ...goods('hat', Object.entries(HATS).filter(([k, h]) => h[1] >= 0 || me.hats.includes(k)).map(([k, h]) => [k, h[0], HI[k], h[1], wearHat(me, k)]))), group(tr('Auf dem Rücken'), ...wear('ba')), group(tr('Schuhe'), ...wear('ki'))],
    };
    this.head.replaceChildren(el('h2', { textContent: shop ? tr('STYLE-SHOP') : this.mode === 'first' ? tr('Wer bist du?') : tr('Dein Aussehen') }), ...(g.playing ? [el('b', { textContent: usd(me.money) })] : []));
    this.nav.replaceChildren(...tabs.map(([k, n]) => press(el('button', { textContent: n, onclick: () => { sfx.click(); this.tab = k; this.render(); } }), this.tab === k))); this.opts.replaceChildren(...views[this.tab]()); this.opts.scrollTop = same ? top : 0; this.drawn = this.tab;
    const t = this.trial; this.deal.hidden = !t && !(this.tab === 'extra' && !shop); this.deal.replaceChildren(...(t && shop ? [el('span', { textContent: me.money < t.price ? tr`${t.name}: Dir fehlen noch ${usd(t.price - me.money)}` : tr`${t.name} anprobiert` }), el('button', { textContent: tr`Kaufen ${usd(t.price)}`, disabled: me.money < t.price, onclick: () => this.buy() })]
      : [el('span', { textContent: t ? tr`${t.name} gibt es für ${usd(t.price)} im STYLE-SHOP 👕 in der Stadt.` : tr('Tippe etwas an, um es anzuprobieren. Kaufen kannst du es im STYLE-SHOP 👕 in der Stadt.') }), ...(g.playing && t ? [el('button', { textContent: 'Route', onclick: () => { const [c, r] = Object.keys(SHOPS).find(k => SHOPS[k][0] === 'style').split(',').map(Number); g.setWay(blockX(c), blockZ(r) + 12); this.done(); } })] : [])]));
    this.foot.replaceChildren(el('button', { textContent: tr('🎲 Zufall'), onclick: () => { this.look = K.randomLook(this.look); this.look.ou = this.look.ki = 0; this.shirt = K.SHIRTS[Math.floor(Math.random() * K.SHIRTS.length)]; this.trial = null; this.joy = .8; sfx.click(); this.render(); this.figure(); } }), el('button', { className: 'main', textContent: this.mode === 'first' ? tr('Fertig, los!') : tr('Fertig'), onclick: () => { sfx.click(); this.done(); } }));
  }
  draw(dt) {
    const W = innerWidth, H = innerHeight, b = this.box.getBoundingClientRect(), side = b.width < W * .9, fw = side ? b.left : W, fh = side ? H : b.top, head = this.tab === 'head', c = this.camera, f = this.fig; this.turn += dt * .5 * this.spin;
    const want = Math.max((head ? 1.6 : 2.95) / (fh / H), (head ? 1 : 1.9) / (fw / H)) / 2 / TAN, z = this.zoom ??= { d: want, y: head ? 1.78 : 1.12 }, k = Math.min(1, dt * 7); z.d += (want - z.d) * k; z.y += ((head ? 1.78 : 1.12) - z.y) * k;
    c.aspect = W / H; c.setViewOffset(W, H, W / 2 - fw / 2, H / 2 - fh / 2, W, H); c.position.set(0, z.y + z.d * .06, z.d); c.lookAt(0, z.y, 0); c.updateProjectionMatrix(); this.t = (this.t || 0) + dt; this.joy = Math.max(0, this.joy - dt); f.rotation.y = this.turn; f.position.y = 0; if (this.joy) f.position.y = f.userData.emote(3, this.t); else f.userData.pose(this.t * 1.6, .06); this.g.renderer.render(this.scene, c);
  }
}
