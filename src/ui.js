import { ITEMS, LOOT, PIECES, VEHICLES, PROJECT, LAND, COLS, ROWS, BLOCK, blockX, blockZ, bagSize, lootValue, title, sellPrice, districtName, dist } from './logic.js';
import * as D from './data.js';
import { STATIONS } from './music.js';
import { playGame } from './minigames.js';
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
    $('mini').onclick = () => g.act('map'); $('goalx').onclick = () => g.q.abort();
  }
  toast(text, cls = '') { const t = el('div', { textContent: text, className: cls }), box = $('toasts'); box.append(t); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => t.remove(), 3600); }
  chat(name, text) { const c = $('chat'), d = el('div', { textContent: `${name}: ${text}` }); c.append(d); while (c.children.length > 5) c.firstChild.remove(); setTimeout(() => d.remove(), 14000); }
  banner(a, b, cls = '') { const e = $('banner'); e.className = ''; void e.offsetWidth; e.firstElementChild.textContent = a; e.lastElementChild.textContent = b; e.className = 'on ' + cls; }
  say(who, text) { const c = D.CONTACTS[who], e = $('say'); e.hidden = false; e.firstElementChild.textContent = c ? `${c.icon} ${c.name}` : who; e.lastElementChild.textContent = text; this.sayT = Math.max(4, text.length * .07); }
  combo(text) { const e = $('combo'); e.textContent = text; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  flash() { const e = $('flash'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  xp(n) { this.combo(`+${n} XP`); }
  // Minispiel öffnen: Spiel pausiert solange (allein)
  game(name, opt, cb) { this.close(); this.open = { name: 'mg', rows: () => [] }; this.g.input.setEnabled(false); this.mg = playGame(name, opt, r => { this.mg = null; this.open = null; this.g.input.setEnabled(this.g.playing); cb(r); }); }
  play(k) {
    const g = this.g, me = g.me; if (!g.pay(10)) return; this.game(k, {}, r => { g.stat('arcade', 1); const best = me.hi[k] || 0, m = Math.round(r.score * ({ snake: 1.6, brick: 1.4, stars: 1.7 }[k])), rec = r.score > best; if (rec) me.hi[k] = r.score; if (m) g.earn(m, true); g.addXp(10 + r.score * .6); this.banner(rec ? 'NEUER REKORD!' : `${r.score} PUNKTE`, `+${usd(m)} · Rekord ${me.hi[k] || 0}`, rec ? 'good' : ''); });
  }
  dance() { const g = this.g, n = g.me.stats.dance || 0; this.game('dance', { lvl: 1 + n }, r => { if (r.quit) return; if (r.score > (g.me.hi.dance || 0)) g.me.hi.dance = r.score; if (!r.win) { this.banner('AUS DEM TAKT', `${Math.round(r.pct * 100)} % getroffen, du brauchst 55 %`, 'bad'); return; } g.stat('dance', 1); const m = 80 + n * 25 + Math.round(r.score / 40); g.earn(m, true); g.addXp(50 + n * 8); this.banner('KÖNIG DER TANZFLÄCHE', `${r.score} Punkte · +${usd(m)}`, 'good'); }); }
  fish() { const g = this.g; let t = D.FISH.reduce((s, f) => s + f[2], 0) * Math.random(); const f = D.FISH.find(q => (t -= q[2]) < 0) || D.FISH[0]; this.game('fish', { diff: Math.min(.95, .15 + 4 / (f[2] + 4)) }, r => { if (!r.win) { if (!r.quit) this.toast('Entwischt!', 'bad'); return; } const neu = !g.me.fish[f[0]]; g.me.fish[f[0]] = (g.me.fish[f[0]] || 0) + 1; g.stat('fish', 1); g.earn(f[1], true); g.addXp(12 + f[1] * .3 + (neu ? 60 : 0)); this.banner(f[0].toUpperCase(), `${neu ? 'Neu in deiner Sammlung! ' : ''}+${usd(f[1])}`, 'good'); }); }
  contact(id) {
    const g = this.g, c = D.CONTACTS[id], L = D.MISSIONS[id]; this.menu(`${c.icon} ${c.name}`, () => { const n = g.me.miss[id] || 0, m = L[n]; return [{ note: `${c.about}. ${n} von ${L.length} Missionen geschafft.` }, g.level.l < c.lvl ? { note: `Komm wieder, wenn du Stufe ${c.lvl} erreicht hast.` } : m ? { t: m.t, d: `Empfohlen ab Stufe ${Math.max(c.lvl, Math.round(m.tier * 1.3))} · Lohn ${usd(m.pay)} · ${m.xp} XP`, b: 'Los!', off: !!g.q.a, fn: () => { this.close(); g.q.mission(id); } } : { note: 'Alle Missionen geschafft. Danke für alles!' }, id === 'katze' && n >= 3 ? { t: 'Bankcoup', d: 'Beliebig oft, wird jedes Mal schwerer. Starte ihn am Schalter der NOVA BANK.' } : null, ...L.slice(0, n).map(q => ({ t: `✓ ${q.t}` }))]; });
  }
  biz(k) { const g = this.g, b = D.BIZ[k]; this.menu(`${b.icon} ${b.name}`, () => { const l = g.me.biz[k] || 0, c = D.bizCost(k, l), lock = b.need && (g.me.miss[b.need] || 0) < 4; return [{ note: l ? `Stufe ${l} von 10 · bringt ${usd(D.bizIncome(k, l))} pro Minute` : 'Kauf den Laden und kassiere jede Minute.' }, lock ? { note: 'Erst musst du mit Kommissarin Nova den Turm stürmen.' } : l < 10 ? { t: l ? `Ausbau auf Stufe ${l + 1}` : 'Kaufen', d: `Dann ${usd(D.bizIncome(k, l + 1))} pro Minute`, b: usd(c), off: g.me.money < c, fn: () => { if (!g.pay(c)) return; g.me.biz[k] = l + 1; g.addXp(40 + Math.sqrt(c) * 1.5); sfx.cash(); g.save(); } } : { note: 'Voll ausgebaut!' }]; }); }
  // Zeilen: {t,d,b,fn,off,color,node}
  menu(name, rows, tabs, tab) {
    this.open = { name, rows, tabs, tab }; $('panel').hidden = false; document.body.classList.add('menu'); this.g.input.setEnabled(false); this.render(); $('body').scrollTop = 0; $('panel').querySelector('nav .on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  render() {
    if (!this.open) return; const { name, rows, tabs, tab } = this.open, box = $('body'); $('panel').querySelector('h2').textContent = name;
    $('panel').querySelector('nav').replaceChildren(...(tabs || []).map(([k, l]) => el('button', { textContent: l, className: k === tab ? 'on' : '', onclick: () => this.phone(k) })));
    box.replaceChildren(...rows().filter(Boolean).map(r => r.node || (r.note ? el('p', { className: 'note', textContent: r.note }) : el('div', { className: 'item' }, r.color !== undefined ? el('span', { className: 'sw', style: `background:${hex(r.color)}` }) : null,
      el('div', {}, el('b', { textContent: r.t }), r.d ? el('small', { textContent: r.d }) : null), r.b ? el('button', { textContent: r.b, disabled: !!r.off, onclick: () => { sfx.click(); r.fn(); this.render(); } }) : null))));
  }
  close() { if (!this.open || this.mg) return; this.open = null; $('panel').hidden = true; document.body.classList.remove('menu'); this.g.input.setEnabled(this.g.playing); }
  phone(tab = 'me') {
    const g = this.g, me = g.me, tabs = [['tasks', 'Aufgaben'], ['me', 'Ich'], ['skills', `Skills${g.points() ? ` (${g.points()})` : ''}`], ['jobs', 'Jobs'], ['races', 'Rennen'], ['biz', 'Imperium'], ['cars', 'Autos'], ['map', 'Karte'], ['ach', 'Erfolge'], ['mp', 'Mitspieler'], ['help', 'Hilfe']], fixc = c => Math.max(60, g.wreck.cover(Math.round(VEHICLES[c.type].price * .12))); this.last = tab;
    const views = {
      tasks: () => { const pr = g.q.progress(); return [{ t: `Stadt-Fortschritt ${pr.pct.toFixed(1)} %`, d: `Missionen ${pr.list[0].join('/')} · Rennligen ${pr.list[1].join('/')} · Reviere ${pr.list[2].join('/')} · Neon-Chips ${pr.list[4].join('/')} · Erfolge ${pr.list[5].join('/')}` },
        { note: 'Deine drei laufenden Ziele. Für jedes erreichte kommt ein neues.' }, ...me.goals.map(q => { const G = D.GOALS.find(x => x[0] === q.k), v = Math.min(q.n, Math.floor((me.stats[q.k] || 0) - q.b)); return { t: `🎯 ${D.goalText(G, q.n)}`, d: `${v} von ${q.n}` }; }), { note: 'Missionen' }, ...Object.entries(D.CONTACTS).map(([id, c]) => { const n = me.miss[id] || 0, m = D.MISSIONS[id][n], ok = g.level.l >= c.lvl; return { t: `${c.icon} ${c.name} ${n}/${D.MISSIONS[id].length}`, d: !ok ? `Ab Stufe ${c.lvl}` : m ? `Nächste: ${m.t} · ${usd(m.pay)}` : 'Alles geschafft', b: m && ok ? 'Route' : null, fn: () => { g.setWay(...c.at); this.close(); } }; }),
        { note: 'Reviere befreien' }, ...Object.entries(D.TURFS).map(([id, t]) => ({ t: `🚩 ${t.name}`, d: me.turfs[id] ? `Befreit · ${usd(g.q.turfPay(id))} pro Minute` : `Bandenstärke ${t.tier}`, b: 'Route', fn: () => { g.setWay(...D.PLACES[t.at]); this.close(); } })), { t: '🏟️ Volt-Arena', d: `Endlose Wellen · Rekord ${me.arena}`, b: 'Route', fn: () => { g.setWay(40, 334); this.close(); } }]; },
      skills: () => [{ note: `${g.points()} Skillpunkte frei. Jede Stufe bringt einen.` }, ...Object.entries(D.SKILLS).map(([k, q]) => { const l = me.skills[k] || 0; return { t: `${q.icon} ${q.name} ${'●'.repeat(l)}${'○'.repeat(5 - l)}`, d: q.desc, b: l > 4 ? 'Voll' : '+1', off: l > 4 || g.points() < 1, fn: () => { me.skills[k] = l + 1; g.hp = Math.min(g.maxHp(), g.hp + 20); this.phone('skills'); } }; })],
      races: () => [{ note: 'Drei Ligen pro Strecke, jede schneller. Gewinne eine Liga, um die nächste zu öffnen. Dein bestes passendes Fahrzeug fährt mit, sonst gibt es ein Leihfahrzeug.' }, ...Object.entries(D.RACES).map(([id, r]) => { const w = me.races[id] || 0, c = Math.min(3, w + 1), ok = g.level.l >= r.lvl; return { t: `${{ car: '🏁', boat: '🚤', fly: '🛩️', foot: '👟' }[r.kind]} ${r.name} ${'🏆'.repeat(w)}`, d: ok ? `${D.LEAGUE[c]} · Sieg ${usd(D.racePrize(r, c))}${me.best[id] ? ` · Bestzeit ${me.best[id].toFixed(1)} s` : ''}` : `Ab Stufe ${r.lvl}`, b: 'Start', off: !ok || !!g.q.a || g.actors.stars > 0, fn: () => { this.close(); g.q.startRace(id, c); } }; })],
      biz: () => [{ t: `Einnahmen ${usd(g.income())} pro Minute`, d: 'Miete, Firmen und Reviere. Auch wenn du weg bist, kommt etwas dazu.' }, ...Object.entries(D.BIZ).map(([k, b]) => { const l = me.biz[k] || 0; return { t: `${b.icon} ${b.name}${l ? ` · Stufe ${l}` : ''}`, d: l ? `${usd(D.bizIncome(k, l))} pro Minute` : `Preis ${usd(b.price)}`, b: l ? 'Verwalten' : 'Route', fn: () => { if (l) this.biz(k); else { g.setWay(...b.at); this.close(); } } }; })],
      ach: () => [{ note: `${Object.values(me.ach).reduce((a, b) => a + b, 0)} von ${Object.keys(D.ACH).length * 3} Erfolgen` }, ...Object.entries(D.ACH).map(([k, a]) => { const t = me.ach[k] || 0, v = me.stats[k] || 0; return { t: `${a[1]} ${a[0]} ${['', '🥉', '🥈', '🥇'][t]}`, d: `${(Math.floor(v * 10) / 10).toLocaleString('de-DE')} ${a[3]}${t < 3 ? ` · nächstes Ziel ${a[2][t].toLocaleString('de-DE')}` : ' · alles erreicht'}` }; }), { note: `Fischsammlung ${Object.keys(me.fish).length}/${D.FISH.length}` }, ...D.FISH.map(f => ({ t: me.fish[f[0]] ? `🐟 ${f[0]}` : '❔ Unbekannter Fisch', d: me.fish[f[0]] ? `${me.fish[f[0]]} gefangen` : 'Noch nicht gefangen' }))],
      me: () => [{ t: `Stufe ${g.level.l}`, d: `${g.level.xp} von ${g.level.need} XP · Leben ${Math.round(g.hp)}/${g.maxHp()}` }, { t: `${me.name} – ${title(me.rep)}`, d: `Ruf ${me.rep} · ${usd(me.money)}` },
        { t: `Beute ${me.bag.length}/${bagSize(me)}`, d: me.bag.length ? `${me.bag.map(i => LOOT[i].name).join(', ')} · Wert ${usd(lootValue(me.bag))}. Verkaufen im ANKAUF 💎.` : 'Leer' },
        { t: `Schrott ${me.scrap} kg`, d: `Verkaufen im ANKAUF 💎. Versicherung: ${me.ins ? D.INSURE[me.ins - 1][1] + ' %' : 'keine, gibt es in der NOVA BANK'}` },
        { t: 'Häuser', d: `${g.myHouses().length} im Besitz · Miete ${usd(g.rent())} pro Minute` },
        ...g.myHouses().map(b => ({ t: b.kind === 'villa' ? 'Villa' : 'Haus', d: districtName(b.x, b.z), b: 'Route', fn: () => g.setWay(b.door.x, b.door.z) })),
        { t: 'Ausrüstung', d: Object.keys(me.items).map(k => ITEMS[k].name + (ITEMS[k].stack ? ` ×${me.items[k]}` : '')).join(', ') || 'Nichts gekauft' }],
      jobs: () => [g.q.a ? { t: 'Läuft gerade', d: g.q.text(), b: 'Abbrechen', fn: () => g.q.abort() } : { note: 'Jeder Job hat zehn Ränge: mehr Lohn, aber auch schwerer. In der JOB-ZENTRALE 📦 gibt es 30 % mehr.' }, ...this.jobRows(1)],
      cars: () => me.cars.length ? me.cars.map(c => ({ color: c.color, t: VEHICLES[c.type].name + (c.turbo ? ' (Turbo)' : ''), d: c.hp > 0 ? `Zustand ${Math.round(c.hp)} %${c.ram ? ` · Rammbock ${c.ram}` : ''}` : 'Totalschaden. Bergung und Reparatur bezahlen', b: c.hp > 0 ? 'Rufen' : usd(fixc(c)), off: !(c.hp > 0) && me.money < fixc(c), fn: () => { if (!(c.hp > 0)) { if (!g.pay(fixc(c))) return; c.hp = 100; } g.callCar(c); this.close(); } })) : [{ note: 'Du besitzt noch kein Fahrzeug. Im AUTOHAUS 🚗 gibt es welche. Autos am Straßenrand kannst du auch so nehmen, das gefällt der Polizei aber nicht. Am Brunnen stehen zwei Leihfahrzeuge.' }],
      map: () => [{ note: 'Tippe auf die Karte, um eine Route zu setzen.' }, { node: this.bigMap() }, g.way && { t: 'Route', b: 'Löschen', fn: () => { g.way = null; } }, { note: 'Hyperbahn: in Sekunden durch die Stadt' }, ...D.STATIONS.map(([n, x, z]) => ({ t: `🚄 ${n}`, b: usd(20), off: me.money < 20 || !!g.q.a || g.actors.stars > 0, fn: () => { if (!g.pay(20)) return; if (g.car) g.leave(true); Object.assign(g.pl, { x, z, y: 0, sy: 0, vy: 0 }); g.fx.spark(x, 1, z, 60, 0x19f0ff, 9, .8); this.close(); } }))],
      mp: () => this.mpRows(),
      help: () => [{ note: 'Du entscheidest selbst: Missionen, Rennen, Jobs, Reviere, Arena, Angeln, Tanzen, Bauen, Rauben oder Helfen. Nichts ist Pflicht. Neues schaltest du über Stufen frei.' },
        { t: 'Grafik', d: ['Schnell: ohne Schatten und Leuchten', 'Mittel: mit Schatten', 'Hoch: mit Neon-Leuchten'][me.gfx], b: 'Ändern', fn: () => { me.gfx = (me.gfx + 1) % 3; g.fx.setQuality(me.gfx); } }, { t: 'Radio', d: STATIONS[me.station], b: 'Sender', fn: () => g.act2('radio') },
        { t: 'Kampf', d: 'Schau grob in Richtung der Gegner, die Zielhilfe übernimmt den Rest. Herzen und Burger heilen. Mit V oder dem Waffenknopf wechselst du die Waffe.' }, { t: 'Fahren', d: 'Shift oder 🔥 zündet Nitro. Leertaste oder ⬆ ist die Handbremse zum Driften. Driften, Sprünge und knappes Überholen laden Nitro auf.' },
        { t: 'Polizei', d: 'Sterne zeigen, wie sehr du gesucht wirst. Versteck dich außer Sicht, dann verschwinden sie. Im eigenen Haus geht es schneller. Verhaftet? Dann sind Beute und Schrott weg und du zahlst Strafe.' },
        { t: 'Zerstörung', d: 'Fast alles geht kaputt, wenn du schnell genug hineinfährst. Schwere Fahrzeuge und Rammböcke schaffen mehr. Schrott bringt Geld, NEON TV zahlt für lange Ketten. Fremder Schaden macht die Polizei wütend: Verhaftet zahlst du 30 % davon, entkommst du, nichts. Zerstörte eigene Häuser und Firmen bringen kein Geld, bis sie wieder stehen. Nach ein paar Minuten bauen Nanobots alles auf, sobald niemand in der Nähe ist.' },
        { t: 'Rostviertel', d: 'Sprich mit Bewohnern oder spende an der Tafel in der Blockmitte. Drei Stufen verändern den Block sichtbar.' },
        { t: 'Bauen', d: 'Überall außer auf Straßen. Bauteile stapeln sich automatisch: erst Wände, dann eine Platte als Dach.' },
        { t: 'PC-Tasten', d: 'WASD/Pfeile, Shift rennen, Leertaste springen, E benutzen, F Fahrzeug, B bauen, P Handy, M Karte, Q EMP, H Hupe, N Radio, V oder 1–6 Waffe, G oder Maus schießen, Enter Chat. Skyglider: Leertaste hoch, C runter.' },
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
  jobRows(k) { const g = this.g; return Object.entries(D.JOBS).map(([id, j]) => { const n = g.me.stats['job_' + id] || 0, r = D.jobRank(n), ok = g.level.l >= j.lvl; return { t: `${j.icon} ${j.name} · Rang ${r}`, d: ok ? `${j.desc}${r < 10 ? ` · noch ${4 - n % 4} bis Rang ${r + 1}` : ''}` : `Ab Stufe ${j.lvl}`, b: 'Starten', off: !ok || !!g.q.a, fn: () => { this.close(); g.q.job(id, k); } }; }); }
  shop(b) {
    const g = this.g, me = g.me, buy = (cost, fn) => () => { if (g.pay(cost)) { sfx.cash(); fn(); g.save(); } }, near = () => g.shopCar(b), fee = () => g.actors.stars * 150 + g.wreck.cover(Math.round(g.wreck.heat * .3)); if (b.S.lost > .5) { this.toast('Der Laden ist zu kaputt. Bau ihn von außen wieder auf.', 'bad'); return; }
    const rows = {
      market: () => Object.entries(ITEMS).map(([k, i]) => ({ t: i.name + (i.stack && me.items[k] ? ` (${me.items[k]})` : ''), d: i.desc, b: me.items[k] && !i.stack ? 'Gekauft' : usd(i.price), off: (me.items[k] && !i.stack) || me.money < i.price || me.items[k] >= 99, fn: buy(i.price, () => { me.items[k] = (me.items[k] || 0) + 1; }) })),
      dealer: () => Object.entries(VEHICLES).filter(([, v]) => v.price).map(([k, v]) => ({ t: v.name, d: `Tempo ${Math.round(v.max * 4.5)} km/h${v.boat ? ' · fährt auf dem Wasser' : ''}${k === 'dozer' ? ' · reißt Hochhäuser ein' : v.tough ? ' · fast unzerstörbar' : ''}`, b: v.lvl > g.level.l ? `Stufe ${v.lvl}` : usd(v.price), off: v.lvl > g.level.l || me.money < v.price || me.cars.length >= 20, fn: buy(v.price, () => { const c = { type: k, color: PAINT[Math.floor(Math.random() * 7)], turbo: false, hp: 100 }; me.cars.push(c); g.callCar(c); this.toast(`${v.name} gehört dir${v.boat ? ' und liegt am Ufer' : ' und steht draußen'}`, 'good'); }) })),
      workshop: () => { const v = near(); if (!v) return [{ note: 'Stell dein Fahrzeug vor die Werkstatt und komm wieder. Hier kannst du reparieren, tunen, lackieren und Autos verkaufen.' }];
        const fix = Math.ceil((100 - v.hp) * Math.max(3, (v.spec.price || 0) * .0008)), lr = v.ram || 0, rc = D.RAM_COST[lr], val = v.own ? sellPrice(v.spec.price) : Math.round((v.spec.price || 2500) * .3);
        return [{ note: `Fahrzeug: ${v.spec.name}, Zustand ${Math.round(v.hp)} %` }, { t: 'Reparieren', b: fix ? usd(fix) : 'Alles gut', off: !fix || me.money < fix, fn: buy(fix, () => { v.hp = 100; g.syncCar(v); }) },
          v.spec.boat || v.type === 'bike' || v.type === 'dozer' ? null : { t: `Rammbock${lr ? ` Stufe ${lr}` : ''}`, d: lr > 2 ? 'Voll ausgebaut' : 'Durchbricht mehr und schont dein Fahrzeug', b: lr > 2 ? 'Maximal' : usd(rc), off: lr > 2 || me.money < rc, fn: buy(rc, () => { v.ram = lr + 1; v.paint(g, v.color); g.syncCar(v); }) },
          { t: 'Turbo einbauen', d: '20 % schneller', b: v.turbo ? 'Eingebaut' : usd(1500), off: v.turbo || me.money < 1500, fn: buy(1500, () => { v.turbo = true; g.syncCar(v); }) },
          { t: v.own ? 'Verkaufen' : 'Schwarz verkaufen', d: v.own ? 'Dein Fahrzeug' : 'Niemand fragt, woher es kommt', b: '+' + usd(val), fn: () => { g.sellCar(v, val); } }, ...PAINT.map(c => ({ color: c, t: 'Lackieren', b: usd(100), off: me.money < 100 || v.color === c, fn: buy(100, () => { v.paint(g, c); g.syncCar(v); }) }))]; },
      courier: () => [{ note: 'Hier gibt es 30 % mehr Lohn als am Handy.' }, ...this.jobRows(1.3)],
      bank: () => [{ t: 'Konto', d: `${usd(me.money)} · Einnahmen ${usd(g.income())} pro Minute` }, ...D.INSURE.map(([c, p], i) => ({ t: `🛡️ Versicherung ${['Basis', 'Komfort', 'Rundum'][i]}`, d: `Übernimmt für immer ${p} % von Schadenersatz, Bergung und Wiederaufbau`, b: me.ins > i ? 'Aktiv' : usd(c), off: me.ins > i || me.money < c, fn: buy(c, () => { me.ins = i + 1; }) })), (me.miss.katze || 0) >= 3 || (me.stats.heist || 0) ? { t: 'Bankcoup starten', d: g.heistT > g.time ? `Zu heiß. Warte noch ${Math.ceil((g.heistT - g.time) / 60)} min` : `Beute ${usd(3500 + (me.stats.heist || 0) * 1500)} · sehr gefährlich`, b: 'Los!', off: !!g.q.a || g.heistT > g.time, fn: () => { this.close(); g.q.heist(); } } : { note: 'Man munkelt, „Die Katze“ im Goldpark plane etwas mit dieser Bank …' }],
      guns: () => Object.entries(D.WEAPONS).map(([k, w]) => { const l = me.weapons[k] || 0, c = l ? D.upgradeCost(k, l) : w.price; return { t: `${w.icon} ${w.name}${l ? ` · Stufe ${l}` : ''}`, d: `Schaden ${Math.round(w.dmg * (1 + Math.max(0, l - 1) * .25))}${w.n ? ` × ${w.n}` : ''} · ${w.rate}/s${w.boom ? ' · Explosion' : ''}${w.pierce ? ' · durchschlägt' : ''}`, b: l > 4 ? 'Maximal' : !l && w.lvl > g.level.l ? `Stufe ${w.lvl}` : `${l ? 'Upgrade ' : ''}${usd(c)}`, off: l > 4 || me.money < c || (!l && w.lvl > g.level.l), fn: buy(c, () => { me.weapons[k] = l + 1; if (!l) g.setWeapon(k); }) }; }),
      club: () => [{ t: 'Tanzfläche', d: `Triff die Pfeile im Takt · Rekord ${me.hi.dance || 0}`, b: 'Tanzen', fn: () => setTimeout(() => this.dance()) }, { note: `Es läuft: ${STATIONS[me.station]}` }, { t: 'Musikwunsch', d: 'Nächster Sender', b: 'Wechseln', fn: () => g.act2('radio') }],
      arcade: () => [['snake', 'Neon Snake'], ['brick', 'Blockbrecher'], ['stars', 'Sternenfänger']].map(([k, n]) => ({ t: `🕹️ ${n}`, d: `Rekord ${me.hi[k] || 0} · Punkte werden zu Geld`, b: usd(10), off: me.money < 10, fn: () => setTimeout(() => this.play(k)) })),
      clinic: () => [{ t: 'Behandlung', d: `Leben ${Math.round(g.hp)}/${g.maxHp()}`, b: g.hp >= g.maxHp() ? 'Gesund' : usd(40), off: g.hp >= g.maxHp() || me.money < 40, fn: buy(40, () => { g.hp = g.maxHp(); }) }, { t: 'Skills neu verteilen', d: 'Alle Punkte zurück', b: usd(1000), off: me.money < 1000 || !Object.keys(me.skills).length, fn: buy(1000, () => { me.skills = {}; g.hp = Math.min(g.hp, g.maxHp()); }) }],
      burger: () => D.SHOPS_BUFF.map(([n, d, c, k]) => ({ t: n, d, b: usd(c), off: me.money < c, fn: buy(c, () => { if (k === 'hp') g.hp = g.maxHp(); else { g.hp = g.maxHp(); g.buff[k] = { nitro: 60, power: 90, xp: 180 }[k]; } }) })),
      pawn: () => [{ t: `Schrott: ${me.scrap} kg`, d: 'Fällt aus allem, was du zerlegst. 1 $ pro kg', b: '+' + usd(me.scrap), off: !me.scrap, fn: () => { const n = me.scrap; me.scrap = 0; g.earn(n); } }, ...(me.bag.length ? [{ t: 'Alles verkaufen', d: `${me.bag.length} Stücke`, b: '+' + usd(lootValue(me.bag)), fn: () => { g.earn(lootValue(me.bag)); me.bag = []; } }, ...me.bag.map((i, k) => ({ t: LOOT[i].name, b: '+' + usd(LOOT[i].value), fn: () => { g.earn(LOOT[i].value); me.bag.splice(k, 1); } }))] : [{ note: 'Wir kaufen Kunst, Schmuck und Technik. Ohne Fragen. Wertsachen findest du in den Villen auf dem Goldhügel.' }])],
      police: () => [g.actors.stars ? { t: 'Strafe bezahlen', d: `Danach bist du nicht mehr gesucht${g.wreck.heat > 1 ? '. Schadenersatz inklusive' : ''}`, b: usd(fee()), off: me.money < fee(), fn: () => buy(fee(), () => g.actors.clear())() } : { note: 'Gegen dich liegt nichts vor.' }, me.bag.length ? { t: 'Beute zurückgeben', d: 'Verbessert deinen Ruf', b: 'Abgeben', fn: () => { g.rep(me.bag.length * 4); me.bag = []; } } : null],
      pets: () => [['dog', 'Hund', 200], ['cat', 'Katze', 200], ['robo', 'Robo-Hund', 1200]].map(([k, n, c]) => ({ t: n, d: 'Läuft dir überallhin nach', b: me.pet === k ? 'Bei dir' : usd(c), off: me.pet === k || me.money < c, fn: buy(c, () => { me.pet = k; g.setPet(); }) })),
      style: () => [...Object.entries(D.HATS).filter(([k, h]) => h[1] >= 0 || me.hats.includes(k)).map(([k, h]) => { const own = !h[1] || h[1] < 0 || me.hats.includes(k); return { t: h[0], b: me.hat === k ? 'An' : own ? 'Aufsetzen' : usd(h[1]), off: me.hat === k || (!own && me.money < h[1]), fn: () => { if (!own) { if (!g.pay(h[1])) return; me.hats.push(k); } me.hat = k; g.setFigure(); } }; }), ...PAINT.map(c => ({ color: c, t: 'Neues Oberteil', b: me.shirt === c ? 'An' : usd(50), off: me.shirt === c || me.money < 50, fn: buy(50, () => { me.shirt = c; g.setFigure(); }) }))],
    };
    this.menu(b.name, rows[b.type]);
  }
  house(b) {
    const g = this.g; this.menu(b.kind === 'villa' ? 'Villa' : 'Haus', () => {
      const o = g.world.owners[b.id]; if (o && o.pid === g.pid) return [{ t: 'Das gehört dir', d: `Miete ${usd(g.houseRent(b))} pro Minute${g.wreck.broken(b) ? ' (fällt aus, bis es repariert ist)' : ''}. Die Polizei gibt hier schneller auf.`, b: 'Verkaufen +' + usd(sellPrice(b.price)), fn: () => g.sellHouse(b) }];
      if (o) return [{ note: `Gehört ${o.name}.` }]; return [{ t: 'Kaufen', d: `Bringt ${usd(g.houseRent(b))} Miete pro Minute`, b: usd(b.price), off: g.me.money < b.price, fn: () => g.buyHouse(b) }, { note: 'Die Tür ist offen. Du kannst auch einfach hineingehen.' }];
    });
  }
  board(key) {
    const g = this.g; this.menu('Viertel-Projekt', () => { const l = g.world.levels[key] || 0; return [{ note: 'Hier entscheidest du, ob der Block schöner wird. Das ist freiwillig.' }, ...PROJECT.map((p, i) => ({ t: p.name, d: p.desc, b: i < l ? 'Fertig' : usd(p.cost), off: i !== l || g.me.money < p.cost, fn: () => g.improve(key, i) }))]; });
  }
  bigMap() {
    const c = el('canvas', { width: 1000, height: 1060, id: 'bigmap' }), s = 1.62; this.draw(c.getContext('2d'), 0, 122, s, 500, 530, true);
    c.onclick = e => { const r = c.getBoundingClientRect(); this.g.setWay(((e.clientX - r.x) / r.width * 1000 - 500) / s, ((e.clientY - r.y) / r.height * 1060 - 530) / s + 122); this.render(); }; return c;
  }
  // Norden (-z) oben, Startblickrichtung ebenfalls Norden.
  draw(x, cx, cz, s, ox, oy, big) {
    const g = this.g, X = v => ox + (v - cx) * s, Y = v => oy + (v - cz) * s, W = x.canvas.width, H = x.canvas.height;
    x.fillStyle = '#1d2f86'; x.fillRect(0, 0, W, H); const rect = (a, b, w, d, c) => { x.fillStyle = c; x.fillRect(X(a) - w * s / 2, Y(b) - d * s / 2, w * s, d * s); };
    for (const [a, b, q, r] of LAND) rect((a + b) / 2, (q + r) / 2, b - a, r - q, a === -130 ? '#6a76b8' : a === -32 ? '#8f98c8' : a > 50 && a < 70 ? '#c99a74' : '#ffdca6'); rect(0, 0, 462, 262, '#4a5380'); rect(0, 135.4, 462, 8, '#f3b8da');
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) rect(blockX(c), blockZ(r), BLOCK, BLOCK, (c === 1 || c === 7) && r === 2 ? '#6fdc7f' : c < 3 ? ['#d9c6a4', '#f2d48a', '#a9e39b', '#7ff0c0'][g.world.levels[`${c},${r}`] || 0] : c < 6 ? '#eef2ff' : '#c9f5cd');
    for (const b of g.world.buildings) if (b.kind !== 'shop') rect(b.x, b.z, b.w, b.d, g.world.owners[b.id]?.pid === g.pid ? '#ff3da5' : g.world.owners[b.id] ? '#9b5cff' : b.kind === 'villa' ? '#ffffff' : '#b08f75');
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${big ? 34 : 20}px system-ui`; for (const k in SHOPS) { const [c, r] = k.split(',').map(Number); x.fillText(SHOPS[k][3], X(blockX(c)), Y(blockZ(r) + 4)); }
    const ic = (t, a, b) => { const X0 = X(a), Y0 = Y(b); if (X0 > -12 && X0 < W + 12 && Y0 > -12 && Y0 < H + 12) x.fillText(t, X0, Y0); }; x.font = `${big ? 27 : 17}px system-ui`;
    for (const [id, c] of Object.entries(D.CONTACTS)) if ((g.me.miss[id] || 0) < D.MISSIONS[id].length && g.level.l >= c.lvl) ic('❗', ...c.at); for (const [id, t] of Object.entries(D.TURFS)) ic(g.me.turfs[id] ? '✅' : '🚩', ...D.PLACES[t.at]); for (const b of Object.values(D.BIZ)) ic(b.icon, b.at[0], b.at[1] + 4); ic('🎣', 94, 268); ic('🎣', -109, 203); if (g.q.ev) ic('⚡', g.q.ev.x, g.q.ev.z);
    const dot = (a, b, c, R = 5) => { x.fillStyle = c; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(X(a), Y(b), big ? R * 1.6 : R, 0, 7); x.fill(); x.stroke(); };
    if (g.actors.stars) for (const u of [...g.actors.units, ...g.actors.cops]) dot(u.x, u.z, '#1a3fd0', 4);
    for (const p of g.net.players.values()) if (p.next) dot(p.next.x, p.next.z, '#ff8a1f');
    for (const e of g.fight.list) dot(e.x, e.z, e.cop ? '#2a6bff' : '#ff2050', e.d.boss ? 6 : 3); if (g.q.race) for (const r of g.q.race.rivals) dot(r.x, r.z, '#ffd84d', 4);
    for (const c of g.actors.cars) if (c.own) dot(c.x, c.z, '#37e09a', 4);
    const t = g.target(); if (t) { let a = X(t.x), b = Y(t.z); if (!big) { a = Math.max(10, Math.min(W - 10, a)); b = Math.max(10, Math.min(H - 10, b)); } x.fillStyle = '#ff2050'; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.moveTo(a, b - 9); x.lineTo(a + 8, b); x.lineTo(a, b + 9); x.lineTo(a - 8, b); x.closePath(); x.fill(); x.stroke(); }
    x.save(); x.translate(X(g.pl.x), Y(g.pl.z)); x.rotate(Math.PI - (g.car ? g.car.h : g.pl.h)); const k = big ? 1.7 : 1; x.scale(k, k); x.fillStyle = '#ff3da5'; x.strokeStyle = '#141b45'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -10); x.lineTo(7, 8); x.lineTo(0, 4); x.lineTo(-7, 8); x.closePath(); x.fill(); x.stroke(); x.restore();
  }
  hud() {
    const g = this.g, a = g.actors, set = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
    set('money', usd(g.me.money)); set('stars', a.stars ? '★'.repeat(a.stars) + '☆'.repeat(5 - a.stars) : ''); $('stars').classList.toggle('lost', !a.seen);
    set('info', `${innerWidth > 620 ? title(g.me.rep) + ' · ' : ''}🎒 ${g.me.bag.length}/${bagSize(g.me)}${g.me.scrap ? ` · 🔩 ${g.me.scrap}` : ''}${g.wreck.heat > 50 ? ` · 💥 ${usd(Math.round(g.wreck.heat))}` : ''}${[['nitro', '🔥'], ['power', '💪'], ['xp', '⭐']].map(([k, i]) => (g.buff[k] > 0 ? ` · ${i} ${Math.ceil(g.buff[k])} s` : '')).join('')}`); set('place', districtName(g.pl.x, g.pl.z));
    const txt = g.q.text(); $('goal').hidden = !txt; $('goal').firstElementChild.textContent = txt; const w = (id, v) => { $(id).querySelector('i').style.width = Math.max(0, Math.min(1, v)) * 100 + '%'; };
    set('lvl', String(g.level.l)); w('xp', g.level.xp / g.level.need); w('hp', g.hp / g.maxHp()); w('nitro', g.nitro); const W = D.WEAPONS[g.me.weapon]; set('weapon', `${W.icon} ${W.name}`); if (this.sayT > 0 && (this.sayT -= .1) <= 0) $('say').hidden = true;
    const boss = g.fight.list.find(e => e.d.boss); $('boss').hidden = !boss && !g.q.prey; if (boss) { $('boss').firstElementChild.textContent = 'BOSS'; w('boss', boss.hp / boss.max); } else if (g.q.prey) { $('boss').firstElementChild.textContent = 'FLÜCHTIGER'; w('boss', g.q.prey.life / g.q.prey.maxLife); }
    $('cross').hidden = !!g.car || g.me.weapon === 'bat' || !!g.building || !document.pointerLockElement; const T = g.target(); $('arrow').hidden = !T; if (T) { const a = Math.atan2(T.x - g.pl.x, T.z - g.pl.z) - g.yaw; $('arrow').firstElementChild.style.transform = `rotate(${-a}rad)`; $('arrow').lastElementChild.textContent = `${Math.round(dist(T.x, T.z, g.pl.x, g.pl.z))} m`; }
    $('speed').hidden = !g.car; if (g.car) $('speed').firstElementChild.textContent = `${Math.round(Math.abs(g.car.v) * 4.5)} km/h · ${Math.ceil(g.car.hp)} %`; $('t-nitro').hidden = !g.car; $('weapon').hidden = !!g.building;
    $('empbtn').hidden = !g.me.items.emp; $('t-down').hidden = !g.car?.spec.fly; $('t-jump').hidden = !!g.car?.spec.boat; $('t-fire').hidden = !!g.building;
    if ((this.mt = (this.mt || 0) + 1) % 2) this.draw(this.mini, g.pl.x, g.pl.z, 1.05, 85, 85, false);
  }
  prompt(id, key, text) { const b = $(id); b.hidden = !text; if (text && b.dataset.t !== text) { b.dataset.t = text; b.replaceChildren(el('kbd', { textContent: key }), text); } }
  bar(v, text) { $('bar').hidden = v === null; if (v !== null) { $('bar').firstElementChild.style.width = v * 100 + '%'; $('bar').lastElementChild.textContent = text; } }
  build(on, sel) {
    document.body.classList.toggle('building', on); $('buildbar').hidden = !on; if (!on) return;
    $('pieces').replaceChildren(...Object.entries(PIECES).map(([k, p]) => el('button', { className: k === sel ? 'on' : '', onclick: e => { this.g.selectPiece(k); e.currentTarget?.blur(); } }, el('b', { textContent: p.icon }), p.name, el('br'), usd(p.cost))));
    $('pieces').querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}
