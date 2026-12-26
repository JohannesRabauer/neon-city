// Schenken und Tauschen zwischen Mitspielern. Jede Übergabe läuft in zwei Schritten: Der Absender legt die Ware beiseite,
// der Empfänger bestätigt. Bleibt die Bestätigung aus (Verbindung weg, Raum verlassen, Seite neu geladen), kommt alles zurück.
import { tr, usd } from './i18n.js';
import { VEHICLES, LOOT, ITEMS, bagSize, sellPrice, MAX_CARS } from './logic.js';
import { sfx } from './audio.js';

const RETRY = 4000, GONE = 25000, WAIT = 30000, HOT = 1500, newId = () => Math.random().toString(36).slice(2, 12).padEnd(8, '0');
export const NOTHING = () => ({ m: 0, s: 0, e: 0, b: [], c: [] });
export const empty = o => !o.m && !o.s && !o.e && !o.b.length && !o.c.length;
export const worth = o => o.m + o.s + o.e * ITEMS.emp.price + o.b.reduce((s, i) => s + LOOT[i].value, 0) + o.c.reduce((s, c) => s + sellPrice(VEHICLES[c.type].price), 0);
export const carName = c => VEHICLES[c.type].name + (c.turbo ? ' (Turbo)' : '');
// Beschreibung in Zeilen [Text, Farbe], für Handelsfenster und Meldungen
export function list(o) {
  const n = {}; for (const i of o.b) n[i] = (n[i] || 0) + 1;
  return [o.m && [`💵 ${usd(o.m)}`], ...o.c.map(c => [`${carName(c)} · ${Math.round(c.hp)} %${c.ram ? tr` · Rammbock ${c.ram}` : ''}`, c.color]), ...Object.entries(n).map(([i, k]) => [`💎 ${LOOT[i].name}${k > 1 ? ` ×${k}` : ''}`]), o.e && [`⚡ ${ITEMS.emp.name} ×${o.e}`], o.s && [tr`🔩 Schrott ${o.s} kg`]].filter(Boolean);
}

export class Trade {
  constructor(g) { this.g = g; this.asks = new Map(); this.out = null; this.cur = null; this.back(); }
  name(pid) { return this.g.net.players.get(pid)?.name || '?'; }
  send(to, id, a, x) { this.g.net.event({ k: 'deal', to, id, a, ...x }); }

  // --- Besitz ---
  vehicle(c) { return this.g.actors?.cars.find(v => v.own === c); }
  locked(c) { const v = this.vehicle(c); return !!v && (!!v.fuse || v === this.g.car && !!this.g.q.race); }
  // Aus der Auswahl wird die Ware, begrenzt auf das, was gerade wirklich da ist
  pack(sel) {
    const me = this.g.me, left = [...me.bag], b = []; for (const i of sel.b) { const k = left.indexOf(i); if (k >= 0) { left.splice(k, 1); b.push(i); } }
    return { m: Math.min(sel.m, Math.floor(me.money), 1e9), s: Math.min(sel.s, me.scrap), e: Math.min(sel.e, me.items.emp || 0), b, c: sel.c.filter(c => me.cars.includes(c) && !this.locked(c)).map(c => ({ type: c.type, color: c.color, turbo: !!c.turbo, ram: c.ram || 0, hp: Math.max(0, Math.round(c.hp)) })) };
  }
  take(sel) {
    const g = this.g, me = g.me, o = this.pack(sel), cars = sel.c.filter(c => me.cars.includes(c) && !this.locked(c)); me.money -= o.m; me.scrap -= o.s; if (o.e && !(me.items.emp -= o.e)) delete me.items.emp;
    for (const i of o.b) me.bag.splice(me.bag.indexOf(i), 1); for (const c of cars) { const v = this.vehicle(c); if (v) { if (g.car === v) g.leave(true); g.actors.drop(v); } me.cars.splice(me.cars.indexOf(c), 1); } return o;
  }
  // Was nicht mehr hineinpasst, wird zu Geld. So geht nie etwas verloren.
  put(o) {
    const me = this.g.me; me.money += o.m; me.scrap += o.s; if (o.e) me.items.emp = Math.min(99, (me.items.emp || 0) + o.e);
    for (const i of o.b) if (me.bag.length < bagSize(me)) me.bag.push(i); else me.money += LOOT[i].value; for (const c of o.c) if (me.cars.length < MAX_CARS) me.cars.push({ ...c }); else me.money += sellPrice(VEHICLES[c.type].price);
  }
  fits(get, give) { const me = this.g.me; return me.cars.length - give.c.length + get.c.length <= MAX_CARS && (!get.b.length || me.bag.length - give.b.length + get.b.length <= bagSize(me)) && (me.items.emp || 0) - give.e + get.e <= 99; }
  esc(id, pid) { return this.g.me.esc.find(x => x.id === id && x.to === pid); }
  hold(id, to, give, get) { this.g.me.esc.push({ id, to, give, get, sent: Date.now() }); this.g.save(); }
  free(x) { const l = this.g.me.esc; l.splice(l.indexOf(x), 1); }
  refund(x) { this.free(x); this.put(x.give); }
  back() { for (const x of [...this.g.me.esc]) this.refund(x); }
  seen(id) { const d = this.g.me.done; d.push(id); if (d.length > 40) d.shift(); }

  // --- Schenken ---
  gift(to, sel) {
    if (!this.g.net.players.has(to) || this.cur) return false; const o = this.pack(sel); if (empty(o)) return false;
    this.take(sel); const id = newId(); this.hold(id, to, o, null); this.send(to, id, 'gift', { g: o }); return true;
  }

  // --- Tauschen ---
  ask(pid) { if (this.cur || !this.g.net.players.has(pid)) return; if (this.asks.has(pid)) { this.accept(pid); return; } if (this.out) this.unask(); this.out = { id: newId(), to: pid, t: Date.now() }; this.send(pid, this.out.id, 'ask'); }
  unask() { const o = this.out; if (o) { this.out = null; this.send(o.to, o.id, 'no', { w: 'end' }); } }
  accept(pid) { const a = this.asks.get(pid); if (!a || this.cur || !this.ready()) return; this.asks.delete(pid); if (this.out) this.unask(); this.send(pid, a.id, 'yes'); this.begin(a.id, pid, false); }
  decline(pid) { const a = this.asks.get(pid); if (a) { this.asks.delete(pid); this.send(pid, a.id, 'no', { w: 'no' }); } }
  ready() { return this.g.playing && !this.g.ui.mg && !this.g.show.down; }
  begin(id, pid, lead) { this.cur = { id, pid, lead, sel: NOTHING(), mine: NOTHING(), n: 0, theirs: NOTHING(), tn: 0, ok: false, tok: false, lock: false, hot: 0, gone: 0 }; sfx.team(); this.g.ui.trade(); }
  // Jede Änderung bekommt eine neue Nummer und hebt beide Zusagen auf. Eine Zusage gilt nur für genau die gesehenen Angebote.
  sync() { const c = this.cur, o = this.pack(c.sel); if (c.lock || JSON.stringify(o) === JSON.stringify(c.mine)) return false; c.mine = o; c.n++; c.ok = c.tok = false; this.send(c.pid, c.id, 'offer', { n: c.n, g: o }); return true; }
  change(fn) { const c = this.cur; if (!c || c.lock) return; fn(c.sel); this.sync(); }
  // Warum „Zustimmen“ gerade nicht geht, sonst leer
  why() { const c = this.cur; return empty(c.mine) && empty(c.theirs) ? tr('Legt zuerst etwas hin.') : !this.fits(c.theirs, c.mine) ? tr('Dafür hast du keinen Platz in Garage oder Rucksack.') : ''; }
  agree(on) { const c = this.cur; if (!c || c.lock || on && (this.sync() || this.why() || c.hot > Date.now())) return; c.ok = on; this.send(c.pid, c.id, 'ok', { n: c.n, m: c.tn, on }); this.commit(); }
  commit() {
    const c = this.cur; if (!c.lead || !c.ok || !c.tok || c.lock || this.sync() || this.why()) return;
    c.lock = true; this.take(c.sel); this.hold(c.id, c.pid, c.mine, c.theirs); this.send(c.pid, c.id, 'go', { n: c.n, m: c.tn });
  }
  cancel() { const c = this.cur; if (!c || c.lock) return; this.send(c.pid, c.id, 'no', { w: 'end' }); this.stop(); }
  stop(text) { const c = this.cur; this.cur = null; if (this.g.ui.open?.deal === c?.id) this.g.ui.close(); if (text) this.g.ui.toast(text, 'bad'); }
  finish(pid, got, gave) { this.stop(); this.g.save(); const row = (o, k) => list(o).map(q => [q[0], '', k]); this.g.show.moment({ kind: 'win', icon: '🤝', title: tr('HANDEL PERFEKT!'), sub: tr`Mit ${this.name(pid)}`, lines: [...row(got, 'new'), ...row(gave, 'minus')].slice(0, 8).map(([t, , k]) => [k === 'new' ? tr('Bekommen') : tr('Gegeben'), t, k]) }); }

  // --- Nachrichten der anderen ---
  on(e, from) {
    const g = this.g, p = g.net.players.get(from), c = this.cur?.id === e.id && this.cur.pid === from ? this.cur : null, x = this.esc(e.id, from), say = (a, y) => this.send(from, e.id, a, y); if (!p) return;
    switch (e.a) {
      case 'gift': if (g.me.done.includes(e.id)) { say('got'); return; } if (!this.fits(e.g, NOTHING())) { say('no', { w: 'full' }); g.ui.toast(tr`${p.name} wollte dir etwas schenken, aber du hast keinen Platz.`, 'bad'); return; }
        this.put(e.g); this.seen(e.id); g.save(); say('got'); sfx.cash(); if (e.g.c.length) g.show.moment({ kind: 'win', icon: '🎁', title: tr('EIN GESCHENK!'), sub: tr`Von ${p.name}`, lines: [...list(e.g).slice(0, 6).map(q => [tr('Bekommen'), q[0], 'new']), [tr('Steht in deiner Garage'), tr('Handy, Autos')]] }); else g.ui.toast(tr`🎁 ${p.name} schenkt dir: ${list(e.g).map(q => q[0]).join(', ')}`, 'good'); break;
      case 'got': if (x) { this.free(x); g.save(); sfx.cash(); g.ui.toast(tr`${p.name} hat dein Geschenk bekommen`, 'good'); } break;
      case 'ask': if (this.cur || g.ui.mg) { say('no', { w: 'busy' }); return; } if (this.out?.to === from) { if (this.out.id < e.id) return; this.out = null; this.asks.set(from, { id: e.id, t: Date.now() }); this.accept(from); return; }
        this.asks.set(from, { id: e.id, t: Date.now() }); sfx.team(); g.ui.toast(tr`🤝 ${p.name} möchte mit dir handeln`, 'good'); break;
      case 'yes': if (this.out?.id !== e.id || this.out.to !== from) { say('no', { w: 'end' }); return; } this.out = null; if (this.cur || !this.ready()) { say('no', { w: 'busy' }); return; } this.begin(e.id, from, true); break;
      case 'offer': if (c && e.n > c.tn) { if (c.ok || c.tn) c.hot = Date.now() + HOT; c.theirs = e.g; c.tn = e.n; c.ok = c.tok = false; sfx.click(); } break;
      case 'ok': if (c) { c.tok = e.on && e.n === c.tn && e.m === c.n; if (!c.lock) this.commit(); } break;
      case 'go': if (g.me.done.includes(e.id)) { say('done'); return; } if (!c) { say('no', { w: 'end' }); return; }
        if (!c.ok || e.n !== c.tn || e.m !== c.n || this.sync() || this.why()) { c.ok = c.tok = false; say('back'); break; }
        this.take(c.sel); this.put(c.theirs); this.seen(e.id); say('done'); this.finish(from, c.theirs, c.mine); return;
      case 'back': if (x) { this.refund(x); g.save(); if (c) { c.sel.c = x.give.c.length ? g.me.cars.slice(-x.give.c.length) : []; c.lock = c.ok = c.tok = false; this.sync(); } } break;
      case 'done': if (x) { this.free(x); this.put(x.get); if (c) this.finish(from, x.get, x.give); else g.save(); } return;
      case 'no': {
        const text = { busy: tr`${p.name} ist gerade beschäftigt.`, no: tr`${p.name} möchte gerade nicht handeln.`, full: tr`${p.name} hat keinen Platz dafür. Du hast es zurück.`, end: tr`${p.name} hat den Handel beendet.` }[e.w];
        if (this.asks.get(from)?.id === e.id) this.asks.delete(from); else if (this.out?.id === e.id && this.out.to === from) { this.out = null; g.ui.toast(text, 'bad'); }
        if (x) { this.refund(x); g.save(); if (!c) g.ui.toast(text, 'bad'); } if (c) { this.stop(text); return; }
      }
    }
    g.ui.fresh();
  }
  // Läuft im Takt des Netzes, also auch im Hintergrund, aber nicht während eines Gastgeberwechsels.
  tick(now = Date.now()) {
    if (now - (this.last || 0) < 250) return; this.last = now; const g = this.g, here = p => g.net.players.has(p); let up = false;
    for (const x of [...g.me.esc]) {
      if (here(x.to)) { x.gone = 0; if (now - x.sent > RETRY) { x.sent = now; const c = this.cur; if (!x.get) this.send(x.to, x.id, 'gift', { g: x.give }); else if (c?.id === x.id) this.send(x.to, x.id, 'go', { n: c.n, m: c.tn }); } }
      else if (now - (x.gone ||= now) > GONE) { this.refund(x); g.save(); if (this.cur?.id === x.id) this.stop(); g.ui.toast(tr('Übergabe hat nicht geklappt. Du hast alles zurück.'), 'bad'); up = true; }
    }
    if (this.out && (now - this.out.t > WAIT || !here(this.out.to))) { this.out = null; g.ui.toast(tr('Keine Antwort auf deine Handelsanfrage.'), 'bad'); up = true; }
    for (const [p, a] of this.asks) if (now - a.t > WAIT || !here(p)) { this.asks.delete(p); up = true; }
    const c = this.cur; if (c && !c.lock) { if (g.ui.open?.deal !== c.id) this.cancel(); else if (here(c.pid)) { c.gone = 0; if (this.sync()) up = true; } else if (now - (c.gone ||= now) > 8000) this.stop(tr('Dein Handelspartner ist weg. Nichts wurde getauscht.')); if (c.hot && c.hot < now) { c.hot = 0; up = true; } }
    if (up) g.ui.fresh();
  }
  leave() { const n = this.g.me.esc.length; this.back(); if (n) { this.g.save(); this.g.ui.toast(tr('Übergabe hat nicht geklappt. Du hast alles zurück.'), 'bad'); } this.asks.clear(); this.out = null; if (this.cur) this.stop(); }
}
