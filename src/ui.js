import { ITEMS, LOOT, PIECES, VEHICLES, PROJECT, COLS, ROWS, BLOCK, blockX, blockZ, bagSize, lootValue, title, sellPrice, districtName } from './logic.js';
import { SHOPS } from './world.js';
import { sfx, muted, toggleMute } from './audio.js';
const $ = id => document.getElementById(id);
export const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k !== null && k !== undefined)); return e; };
export const hex = c => '#' + c.toString(16).padStart(6, '0');
export const usd = n => n.toLocaleString('de-DE') + ' $';
export const PAINT = [0xff3da5, 0x19c8ff, 0xffd84d, 0x37e09a, 0x9b5cff, 0xff5c3a, 0xffffff, 0x2b3358];

export class UI {
  constructor(g) {
    this.g = g; this.mini = $('mini').getContext('2d'); this.open = null;
    $('close').onclick = () => this.close(); $('panel').addEventListener('pointerdown', e => { if (e.target === $('panel')) this.close(); });
    $('mini').onclick = () => g.act('map'); $('goalx').onclick = () => g.endJob(false);
  }
  toast(text, cls = '') { const t = el('div', { textContent: text, className: cls }), box = $('toasts'); box.append(t); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => t.remove(), 3600); }
  chat(name, text) { const c = $('chat'), d = el('div', { textContent: `${name}: ${text}` }); c.append(d); while (c.children.length > 5) c.firstChild.remove(); setTimeout(() => d.remove(), 14000); }
  // Zeilen: {t,d,b,fn,off,color,node}
  menu(name, rows, tabs, tab) {
    this.open = { name, rows, tabs, tab }; $('panel').hidden = false; this.g.input.setEnabled(false); this.render(); $('panel').querySelector('.box').scrollTop = 0;
  }
  render() {
    if (!this.open) return; const { name, rows, tabs, tab } = this.open, box = $('body'); $('panel').querySelector('h2').textContent = name;
    $('panel').querySelector('nav').replaceChildren(...(tabs || []).map(([k, l]) => el('button', { textContent: l, className: k === tab ? 'on' : '', onclick: () => this.phone(k) })));
    box.replaceChildren(...rows().filter(Boolean).map(r => r.node || (r.note ? el('p', { className: 'note', textContent: r.note }) : el('div', { className: 'item' }, r.color !== undefined ? el('span', { className: 'sw', style: `background:${hex(r.color)}` }) : null,
      el('div', {}, el('b', { textContent: r.t }), r.d ? el('small', { textContent: r.d }) : null), r.b ? el('button', { textContent: r.b, disabled: !!r.off, onclick: () => { sfx.click(); r.fn(); this.render(); } }) : null))));
  }
  close() { if (!this.open) return; this.open = null; $('panel').hidden = true; this.g.input.setEnabled(this.g.playing); }
  phone(tab = 'me') {
    const g = this.g, me = g.me, tabs = [['me', 'Ich'], ['jobs', 'Jobs'], ['cars', 'Autos'], ['map', 'Karte'], ['mp', 'Mitspieler'], ['help', 'Hilfe']];
    const views = {
      me: () => [{ t: `${me.name} – ${title(me.rep)}`, d: `Ruf ${me.rep} · ${usd(me.money)}` },
        { t: `Beute ${me.bag.length}/${bagSize(me)}`, d: me.bag.length ? `${me.bag.map(i => LOOT[i].name).join(', ')} · Wert ${usd(lootValue(me.bag))}. Verkaufen im ANKAUF 💎.` : 'Leer' },
        { t: 'Häuser', d: `${g.myHouses().length} im Besitz · Miete ${usd(g.rent())} pro Minute` },
        ...g.myHouses().map(b => ({ t: b.kind === 'villa' ? 'Villa' : 'Haus', d: districtName(b.x, b.z), b: 'Route', fn: () => g.setWay(b.door.x, b.door.z) })),
        { t: 'Ausrüstung', d: Object.keys(me.items).map(k => ITEMS[k].name + (ITEMS[k].stack ? ` ×${me.items[k]}` : '')).join(', ') || 'Nichts gekauft' }],
      jobs: () => [g.job ? { t: 'Laufender Auftrag', d: g.job.text, b: 'Abbrechen', fn: () => g.endJob(false) } : { note: 'Ehrliche Arbeit. In der JOB-ZENTRALE 📦 gibt es 30 % mehr.' }, ...g.jobRows(1)],
      cars: () => me.cars.length ? me.cars.map(c => ({ color: c.color, t: VEHICLES[c.type].name + (c.turbo ? ' (Turbo)' : ''), d: `Zustand ${Math.round(c.hp)} %`, b: 'Rufen', fn: () => { g.callCar(c); this.close(); } })) : [{ note: 'Du besitzt noch kein Fahrzeug. Im AUTOHAUS 🚗 gibt es welche. Autos am Straßenrand kannst du auch so nehmen, das gefällt der Polizei aber nicht. Am Brunnen stehen zwei Leihfahrzeuge.' }],
      map: () => [{ note: 'Tippe auf die Karte, um eine Route zu setzen.' }, { node: this.bigMap() }, g.way && { t: 'Route', b: 'Löschen', fn: () => { g.way = null; } }],
      mp: () => this.mpRows(),
      help: () => [{ note: 'Du entscheidest selbst: arbeiten, Häuser kaufen, bauen, Villen ausrauben, dem Rostviertel helfen oder einfach herumfahren. Es gibt keine Pflichtaufgaben.' },
        { t: 'Polizei', d: 'Sterne zeigen, wie sehr du gesucht wirst. Versteck dich außer Sicht, dann verschwinden sie. Im eigenen Haus geht es schneller. Verhaftet? Dann ist die Beute weg und du zahlst Strafe.' },
        { t: 'Rostviertel', d: 'Sprich mit Bewohnern oder spende an der Tafel in der Blockmitte. Drei Stufen verändern den Block sichtbar.' },
        { t: 'Bauen', d: 'Überall außer auf Straßen. Bauteile stapeln sich automatisch: erst Wände, dann eine Platte als Dach.' },
        { t: 'PC-Tasten', d: 'WASD/Pfeile, Shift rennen, Leertaste springen, E benutzen, F Fahrzeug, B bauen, P Handy, M Karte, Q EMP, H Hupe, Enter Chat. Skyglider: Leertaste hoch, Shift runter.' },
        { t: 'Ton', d: muted ? 'Aus' : 'An', b: muted ? 'Einschalten' : 'Ausschalten', fn: toggleMute },
        { t: 'Hängst du fest?', d: 'Zurück zum Brunnen', b: 'Zurück', fn: () => { g.unstuck(); this.close(); } },
        { t: 'Neu anfangen', d: 'Löscht deinen Spielstand auf diesem Gerät', b: this.sure ? 'Wirklich?' : 'Löschen', fn: () => { if (this.sure) g.reset(); this.sure = true; setTimeout(() => { this.sure = false; }, 4000); } }],
    };
    this.menu('Handy', views[tab], tabs, tab);
  }
  mpRows() {
    const g = this.g, n = g.net, run = async (f, ok) => { this.busy = true; this.render(); try { await f(); this.toast(ok, 'good'); } catch (e) { this.toast(e.message || 'Verbindung fehlgeschlagen.', 'bad'); } this.busy = false; this.render(); };
    if (this.busy) return [{ note: 'Verbinde …' }];
    if (!n.on) {
      const code = el('input', { maxLength: 6, placeholder: 'CODE', style: 'text-transform:uppercase;width:120px' }); code.setAttribute('aria-label', 'Raum-Code');
      return [{ note: 'Bis zu fünf Spieler in einer Stadt. Häuser, Bauten und verbesserte Viertel teilt ihr euch; Geld, Verkehr und Polizei hat jeder für sich.' }, { t: 'Raum eröffnen', d: 'Du bekommst einen Code für deine Freunde', b: 'Eröffnen', fn: () => run(() => n.host(), 'Raum ist offen') },
        { node: el('div', { className: 'item' }, el('div', {}, el('b', { textContent: 'Raum beitreten' }), code), el('button', { textContent: 'Beitreten', onclick: () => run(() => n.join(code.value.trim().toUpperCase()), 'Verbunden') })) }];
    }
    const chat = el('input', { maxLength: 120, placeholder: 'Nachricht …', style: 'width:100%', onkeydown: e => { if (e.key === 'Enter') send(); } }), send = () => { g.say(chat.value); chat.value = ''; };
    return [{ node: el('div', { className: 'code', textContent: n.code }) }, { t: `${n.players.size + 1} von 5 Spielern`, d: [g.me.name, ...[...n.players.values()].map(p => p.name)].join(', ') },
      { node: el('div', { className: 'item' }, el('div', {}, chat), el('button', { textContent: 'Senden', onclick: send })) }, { t: 'Raum verlassen', d: n.role === 'host' ? 'Schließt den Raum für alle' : 'Zurück in deine eigene Stadt', b: 'Verlassen', fn: () => n.leave() }];
  }
  shop(b) {
    const g = this.g, me = g.me, buy = (cost, fn) => () => { if (g.pay(cost)) { sfx.cash(); fn(); g.save(); } }, near = () => g.shopCar(b);
    const rows = {
      market: () => Object.entries(ITEMS).map(([k, i]) => ({ t: i.name + (i.stack && me.items[k] ? ` (${me.items[k]})` : ''), d: i.desc, b: me.items[k] && !i.stack ? 'Gekauft' : usd(i.price), off: (me.items[k] && !i.stack) || me.money < i.price || me.items[k] >= 99, fn: buy(i.price, () => { me.items[k] = (me.items[k] || 0) + 1; }) })),
      dealer: () => Object.entries(VEHICLES).filter(([, v]) => v.price).map(([k, v]) => ({ t: v.name, d: `Tempo ${Math.round(v.max * 4.5)} km/h`, b: usd(v.price), off: me.money < v.price || me.cars.length >= 20, fn: buy(v.price, () => { const c = { type: k, color: PAINT[Math.floor(Math.random() * 7)], turbo: false, hp: 100 }; me.cars.push(c); g.callCar(c); this.toast(`${v.name} steht draußen auf der Straße`, 'good'); }) })),
      workshop: () => { const v = near(); if (!v) return [{ note: 'Stell dein Fahrzeug vor die Werkstatt und komm wieder. Hier kannst du reparieren, tunen, lackieren und Autos verkaufen.' }];
        const fix = Math.ceil((100 - v.hp) * 3), val = v.own ? sellPrice(v.spec.price) : Math.round((v.spec.price || 2500) * .3);
        return [{ note: `Fahrzeug: ${v.spec.name}, Zustand ${Math.round(v.hp)} %` }, { t: 'Reparieren', b: fix ? usd(fix) : 'Alles gut', off: !fix || me.money < fix, fn: buy(fix, () => { v.hp = 100; g.syncCar(v); }) },
          { t: 'Turbo einbauen', d: '20 % schneller', b: v.turbo ? 'Eingebaut' : usd(1500), off: v.turbo || me.money < 1500, fn: buy(1500, () => { v.turbo = true; g.syncCar(v); }) },
          { t: v.own ? 'Verkaufen' : 'Schwarz verkaufen', d: v.own ? 'Dein Fahrzeug' : 'Niemand fragt, woher es kommt', b: '+' + usd(val), fn: () => { g.sellCar(v, val); } }, ...PAINT.map(c => ({ color: c, t: 'Lackieren', b: usd(100), off: me.money < 100 || v.color === c, fn: buy(100, () => { v.paint(g, c); g.syncCar(v); }) }))]; },
      courier: () => [{ note: 'Hier gibt es 30 % mehr Lohn als am Handy.' }, ...g.jobRows(1.3)],
      pawn: () => me.bag.length ? [{ t: 'Alles verkaufen', d: `${me.bag.length} Stücke`, b: '+' + usd(lootValue(me.bag)), fn: () => { g.earn(lootValue(me.bag)); me.bag = []; } }, ...me.bag.map((i, k) => ({ t: LOOT[i].name, b: '+' + usd(LOOT[i].value), fn: () => { g.earn(LOOT[i].value); me.bag.splice(k, 1); } }))] : [{ note: 'Wir kaufen Kunst, Schmuck und Technik. Ohne Fragen. Wertsachen findest du in den Villen auf dem Goldhügel.' }],
      police: () => [g.actors.stars ? { t: 'Strafe bezahlen', d: 'Danach bist du nicht mehr gesucht', b: usd(g.actors.stars * 150), off: me.money < g.actors.stars * 150, fn: buy(g.actors.stars * 150, () => g.actors.clear()) } : { note: 'Gegen dich liegt nichts vor.' }, me.bag.length ? { t: 'Beute zurückgeben', d: 'Verbessert deinen Ruf', b: 'Abgeben', fn: () => { g.rep(me.bag.length * 4); me.bag = []; } } : null],
      pets: () => [['dog', 'Hund', 200], ['cat', 'Katze', 200], ['robo', 'Robo-Hund', 1200]].map(([k, n, c]) => ({ t: n, d: 'Läuft dir überallhin nach', b: me.pet === k ? 'Bei dir' : usd(c), off: me.pet === k || me.money < c, fn: buy(c, () => { me.pet = k; g.setPet(); }) })),
      style: () => PAINT.map(c => ({ color: c, t: 'Neues Oberteil', b: me.shirt === c ? 'An' : usd(50), off: me.shirt === c || me.money < 50, fn: buy(50, () => { me.shirt = c; g.setFigure(); }) })),
    };
    this.menu(b.name, rows[b.type]);
  }
  house(b) {
    const g = this.g; this.menu(b.kind === 'villa' ? 'Villa' : 'Haus', () => {
      const o = g.world.owners[b.id]; if (o && o.pid === g.pid) return [{ t: 'Das gehört dir', d: `Miete ${usd(g.houseRent(b))} pro Minute. Die Polizei gibt hier schneller auf.`, b: 'Verkaufen +' + usd(sellPrice(b.price)), fn: () => g.sellHouse(b) }];
      if (o) return [{ note: `Gehört ${o.name}.` }]; return [{ t: 'Kaufen', d: `Bringt ${usd(g.houseRent(b))} Miete pro Minute`, b: usd(b.price), off: g.me.money < b.price, fn: () => g.buyHouse(b) }, { note: 'Die Tür ist offen. Du kannst auch einfach hineingehen.' }];
    });
  }
  board(key) {
    const g = this.g; this.menu('Viertel-Projekt', () => { const l = g.world.levels[key] || 0; return [{ note: 'Hier entscheidest du, ob der Block schöner wird. Das ist freiwillig.' }, ...PROJECT.map((p, i) => ({ t: p.name, d: p.desc, b: i < l ? 'Fertig' : usd(p.cost), off: i !== l || g.me.money < p.cost, fn: () => g.improve(key, i) }))]; });
  }
  bigMap() {
    const c = el('canvas', { width: 1000, height: 600, id: 'bigmap' }), s = 2.05; this.draw(c.getContext('2d'), 0, 0, s, 500, 300, true);
    c.onclick = e => { const r = c.getBoundingClientRect(); this.g.setWay(((e.clientX - r.x) / r.width * 1000 - 500) / s, ((e.clientY - r.y) / r.height * 600 - 300) / s); this.render(); }; return c;
  }
  // Norden (-z) oben, Startblickrichtung ebenfalls Norden.
  draw(x, cx, cz, s, ox, oy, big) {
    const g = this.g, X = v => ox + (v - cx) * s, Y = v => oy + (v - cz) * s, W = x.canvas.width, H = x.canvas.height;
    x.fillStyle = '#4fd0ee'; x.fillRect(0, 0, W, H); const rect = (a, b, w, d, c) => { x.fillStyle = c; x.fillRect(X(a) - w * s / 2, Y(b) - d * s / 2, w * s, d * s); };
    rect(0, 0, 496, 296, '#ffe9b8'); rect(0, 0, 462, 262, '#6d789c');
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) rect(blockX(c), blockZ(r), BLOCK, BLOCK, (c === 1 || c === 7) && r === 2 ? '#6fdc7f' : c < 3 ? ['#d9c6a4', '#f2d48a', '#a9e39b', '#7ff0c0'][g.world.levels[`${c},${r}`] || 0] : c < 6 ? '#eef2ff' : '#c9f5cd');
    for (const b of g.world.buildings) if (b.kind !== 'shop') rect(b.x, b.z, b.w, b.d, g.world.owners[b.id]?.pid === g.pid ? '#ff3da5' : g.world.owners[b.id] ? '#9b5cff' : b.kind === 'villa' ? '#ffffff' : '#b08f75');
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${big ? 34 : 20}px system-ui`; for (const k in SHOPS) { const [c, r] = k.split(',').map(Number); x.fillText(SHOPS[k][3], X(blockX(c)), Y(blockZ(r) + 4)); }
    const dot = (a, b, c, R = 5) => { x.fillStyle = c; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(X(a), Y(b), big ? R * 1.6 : R, 0, 7); x.fill(); x.stroke(); };
    if (g.actors.stars) for (const u of [...g.actors.units, ...g.actors.cops]) dot(u.x, u.z, '#1a3fd0', 4);
    for (const p of g.net.players.values()) if (p.next) dot(p.next.x, p.next.z, '#ff8a1f');
    for (const c of g.actors.cars) if (c.own) dot(c.x, c.z, '#37e09a', 4);
    const t = g.target(); if (t) { let a = X(t.x), b = Y(t.z); if (!big) { a = Math.max(10, Math.min(W - 10, a)); b = Math.max(10, Math.min(H - 10, b)); } x.fillStyle = '#ff2050'; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.moveTo(a, b - 9); x.lineTo(a + 8, b); x.lineTo(a, b + 9); x.lineTo(a - 8, b); x.closePath(); x.fill(); x.stroke(); }
    x.save(); x.translate(X(g.pl.x), Y(g.pl.z)); x.rotate(Math.PI - (g.car ? g.car.h : g.pl.h)); const k = big ? 1.7 : 1; x.scale(k, k); x.fillStyle = '#ff3da5'; x.strokeStyle = '#141b45'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -10); x.lineTo(7, 8); x.lineTo(0, 4); x.lineTo(-7, 8); x.closePath(); x.fill(); x.stroke(); x.restore();
  }
  hud() {
    const g = this.g, a = g.actors, set = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
    set('money', usd(g.me.money)); set('stars', a.stars ? '★'.repeat(a.stars) + '☆'.repeat(5 - a.stars) : ''); $('stars').classList.toggle('lost', !a.seen);
    set('info', `${title(g.me.rep)} · 🎒 ${g.me.bag.length}/${bagSize(g.me)}`); set('place', districtName(g.pl.x, g.pl.z));
    $('goal').hidden = !g.job; if (g.job) $('goal').firstElementChild.textContent = g.job.text + (g.job.left ? ` · ${Math.ceil(g.job.left)} s` : '');
    $('speed').hidden = !g.car; if (g.car) set('speed', `${Math.round(Math.abs(g.car.v) * 4.5)} km/h`);
    $('empbtn').hidden = !g.me.items.emp; $('t-down').hidden = !g.car?.spec.fly; $('t-jump').hidden = !!g.car && !g.car.spec.fly;
    this.draw(this.mini, g.pl.x, g.pl.z, 1.15, 85, 85, false);
  }
  prompt(id, key, text) { const b = $(id); b.hidden = !text; if (text && b.dataset.t !== text) { b.dataset.t = text; b.replaceChildren(el('kbd', { textContent: key }), text); } }
  bar(v, text) { $('bar').hidden = v === null; if (v !== null) { $('bar').firstElementChild.style.width = v * 100 + '%'; $('bar').lastElementChild.textContent = text; } }
  build(on, sel) {
    document.body.classList.toggle('building', on); $('buildbar').hidden = !on; if (!on) return;
    $('pieces').replaceChildren(...Object.entries(PIECES).map(([k, p]) => el('button', { className: k === sel ? 'on' : '', onclick: e => { this.g.selectPiece(k); e.currentTarget?.blur(); } }, el('b', { textContent: p.icon }), p.name, el('br'), usd(p.cost))));
    $('pieces').querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}
