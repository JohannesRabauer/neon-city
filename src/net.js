// Mehrspieler ohne eigenen Server: Ein Spieler ist Gastgeber, alle anderen verbinden sich direkt per WebRTC.
// Bewegungen laufen als kleine Pakete über einen schnellen Kanal ohne Wiederholung, Ereignisse über einen sicheren.
// Geht der Gastgeber, übernimmt der nächste Spieler unter demselben Code. Die Kennung beim Vermittler dient dabei als Sperre.
import { tr, incoming } from './i18n.js';
import { cleanEvent, cleanWorld, cleanBroken, cleanName, cleanRound, cleanTeam, NONAME, MAX_PLAYERS } from './logic.js';
import { TAB, rnd, readRoom, writeRoom, onRoom, ack } from './room.js';
import { encode, decode, newer } from './wire.js';
import { cleanLook, packLook, START_LOOK } from './looks.js';

const PREFIX = 'neoncity4000-v7-', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', TICK = 66, LOST = 10000, GONE = 20000, FAR = 160;
const okId = v => typeof v === 'string' && /^[\w-]{1,24}$/.test(v), sleep = ms => new Promise(r => setTimeout(r, ms));
const HOSTONLY = new Set(['party', 'pts', 'grab', 'hav', 'work']), DIRECT = new Set(['hit', 'deal', 'free']);
export const cleanCode = v => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), n => ABC[n % ABC.length]).join('');

// Zeitgeber im Worker: läuft auch dann im vollen Takt, wenn der Tab im Hintergrund ist.
function ticker(fn, ms) {
  try {
    const url = URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' })), w = new Worker(url);
    let alt = null; w.onmessage = fn; w.onerror = () => { alt ??= setInterval(fn, ms); }; return () => { w.terminate(); clearInterval(alt); URL.revokeObjectURL(url); };
  } catch { const t = setInterval(fn, ms); return () => clearInterval(t); }
}

export class Net {
  constructor(game) {
    this.g = game; this.role = null; this.guest = false; this.players = new Map(); this.conns = new Map(); this.slots = new Map(); this.slot = 0; this.seq = 0; this.token = 0; this.queue = []; this.banned = new Set();
    this.key = rnd(); this.tok = rnd(); onRoom(r => { if (r.code === this.code && this.on) this.other(r); }); this.stat = { out: 0, in: 0 };
  }
  get on() { return !!this.role; }
  get count() { return this.players.size + 1; }
  async open(id) {
    const { Peer } = await import('peerjs');
    return new Promise((res, rej) => {
      const p = id ? new Peer(id, { token: this.tok }) : new Peer(), to = setTimeout(() => { p.destroy(); rej(new Error(tr('Der Vermittlungsserver antwortet nicht.'))); }, 15000); let ready = false;
      p.on('open', () => { ready = true; clearTimeout(to); res(p); });
      p.on('error', e => {
        if (!ready) { clearTimeout(to); p.destroy(); const x = new Error(e.type === 'unavailable-id' ? tr('Der Code ist belegt.') : tr('Keine Verbindung zum Vermittlungsserver.')); x.type = e.type; rej(x); return; } if (e.type === 'unavailable-id' && !this.mine()) { this.other(readRoom()); return; }
        // Der alte Gastgeber kommt zurück, aber jemand hat den Raum übernommen: als Mitspieler wieder einsteigen.
        if (e.type === 'unavailable-id' && this.peer === p && this.role === 'host') this.move(tr('Dein Raum läuft bei einem Mitspieler weiter.'));
      });
      p.on('disconnected', () => { if (!p.destroyed && this.peer === p) setTimeout(() => { if (this.peer === p && !p.destroyed && p.disconnected && this.mine()) p.reconnect(); }, 2000); });
    });
  }

  // --- Gastgeber ---
  async host() { this.leave(); const code = newCode(), t = this.token, p = await this.open(PREFIX + code); if (t !== this.token) { p.destroy(); return; } this.beHost(p, code); return code; }
  beHost(peer, code) {
    this.peer?.destroy(); this.peer = peer; this.hostConn = null; this.role = 'host'; this.code = code; this.clearPlayers(); this.conns.clear(); this.queue = [];
    this.hostPid = this.g.pid; this.slot = 0; this.slots = new Map([[0, this.g.pid]]); peer.on('connection', c => this.accept(c)); this.note(); this.beat();
  }
  nameOf(pid) { return pid === this.g.pid ? this.g.me.name : this.players.get(pid)?.name || '?'; }
  freeSlot() { let s = 1; while (this.slots.has(s)) s++; return s; }
  accept(c) {
    const info = { pid: null, seen: Date.now(), n: 0, w: 0, last: null, sent: new Map() };
    c.on('open', () => this.fast(c, b => this.fromClient(c, info, b)));
    c.on('data', m => {
      if (this.role !== 'host') return; const now = Date.now(); info.seen = now; if (now - info.w > 1000) { info.w = now; info.n = 0; } if (++info.n > 90 || !m || typeof m !== 'object') return;
      if (m.t === 'hello' && !info.pid) this.hello(c, info, m);
      else if (!info.pid) return;
      else if (m.t === 'b') this.fromClient(c, info, m.b);
      else if (m.t === 'e') { const e = cleanEvent(m.e); if (!e) return; if ('name' in e) e.name = e.k === 'own' && e.pid && e.pid !== info.pid ? this.nameOf(e.pid) : info.name; if (e.k === 'build') e.p.o = info.pid; const no = this.g.reject(e, info.pid); if (no) { if (no !== true) c.send({ t: 'e', e: no }); return; } this.route(e, info.pid, c); }
      else if (m.t === 'bye') info.bye();
    });
    const bye = () => { if (this.conns.delete(c) && this.role === 'host') { this.slots.delete(info.slot); this.drop(info.pid); this.cast({ t: 'left', pid: info.pid }); } c.close(); };
    c.on('close', bye); c.on('error', bye); info.bye = bye;
  }
  hello(c, info, m) {
    const no = why => { c.send({ t: 'no', why }); setTimeout(() => c.close(), 600); }; if (!okId(m.pid)) return c.close(); if (this.banned.has(m.key)) return no('Der Gastgeber hat dich entfernt.');
    const key = okId(m.key) ? m.key : null; let pid = m.pid, k = 2;
    for (const [c2, i2] of this.conns) if (i2.pid === pid && key && i2.key === key) { this.conns.delete(c2); this.slots.delete(i2.slot); info.slot = i2.slot; info.again = true; c2.close(); } // Wiederkehrer ersetzt seine alte Verbindung
    if (this.conns.size >= MAX_PLAYERS - 1) return no(`Der Raum ist voll (${MAX_PLAYERS} Spieler).`);
    while (pid === this.g.pid || [...this.conns.values()].some(i => i.pid === pid)) pid = `${m.pid.slice(0, 20)}-${k++}`;
    info.pid = pid; info.key = key; info.name = cleanName(m.name); info.slot ??= this.freeSlot(); if (NONAME.includes(info.name)) info.name += ` ${info.slot + 1}`; this.slots.set(info.slot, pid); this.conns.set(c, info); this.add(pid, info.name, info.slot, false, m.l);
    c.send({ t: 'welcome', you: pid, host: this.g.pid, world: this.g.world.state(), taken: [...this.g.world.taken.keys()], broken: this.g.wreck.state(), players: this.roster(), r: this.g.party.r, m: this.g.party.team, ...this.clock() });
    this.cast({ t: 'join', pid, name: info.name, slot: info.slot, l: this.players.get(pid)?.look }, c);
  }
  fromClient(c, info, b) { const q = info.pid && this.conns.has(c) && decode(b); if (!q || q.list.length !== 1 || !newer(q.seq, info.last)) return; info.last = q.seq; info.seen = Date.now(); this.stat.in += b.byteLength || 0; this.push(this.players.get(info.pid), q.list[0][1]); }
  // Verteilt ein Ereignis: an den Gastgeber selbst, an eine Person oder an alle anderen.
  route(e, from, except) {
    if (HOSTONLY.has(e.k)) { this.g.party.host(e, from); return; }
    if (DIRECT.has(e.k)) { if (e.to === this.g.pid) this.g.applyEvent(e, from); else for (const [c, i] of this.conns) if (i.pid === e.to && c.open) c.send({ t: 'e', e, from }); return; }
    if (from !== this.g.pid) this.g.applyEvent(e, from); if (e.k === 'ko') this.g.party.host(e, from); this.cast({ t: 'e', e, from }, except);
  }
  kick(pid) { for (const [c, i] of this.conns) if (i.pid === pid) { if (i.key) this.banned.add(i.key); c.send({ t: 'no', why: 'Der Gastgeber hat dich entfernt.' }); setTimeout(i.bye, 400); } }
  clock() { return { tod: this.g.me.tod, rain: !!this.g.fx.rainOn }; }

  // --- Ein Raum, mehrere Tabs ---
  mine() { const r = readRoom(); return !r || r.code !== this.code || r.tab === TAB; }
  note(open = true, soft = false) { const r = soft && readRoom(); if (this.code && this.mine() && !(r && r.code !== this.code && Date.now() - r.t < 10000)) writeRoom({ code: this.code, role: this.role === 'host' ? 'host' : 'client', tab: TAB, tok: this.tok, key: this.key, pid: this.g.pid, open, ready: true }); this.link(); }
  // Der Code steht auch in der Adresszeile: Neu laden führt zurück in den Raum
  link() { const q = new URLSearchParams(location.search); if ((q.get('raum') || '') === (this.code || '')) return; this.code ? q.set('raum', this.code) : q.delete('raum'); history.replaceState(null, '', location.pathname + (String(q) ? `?${q}` : '') + location.hash); }
  // Ein anderer Tab führt den Raum jetzt weiter. Erst speichern und Platz machen, trennen erst, wenn er so weit ist.
  other(r) {
    if (!r || r.tab === TAB || !this.on) return; if (!this.away) { this.away = r.tab; const late = Date.now() - r.t > 3000; if (!late) this.g.save(true); this.g.wiped = true; ack(r.tab); this.g.away(true); }
    clearTimeout(this.awayT); if (r.ready || Date.now() - r.t > 3000) { this.quit(); return; } this.awayT = setTimeout(() => { const q = readRoom(); if (!q || q.ready || !this.on) { this.quit(); return; } writeRoom({ ...q, tab: TAB, ready: true }); this.away = null; this.g.wiped = false; this.g.away(false); }, 40000); // der neue Tab kam nie an
  }
  // Nach dem Umzug in diesen Tab (oder nach dem Neuladen) unter demselben Code weitermachen
  async resume(r, say) {
    this.key = r.key; this.tok = r.tok; if (r.role === 'host') for (let i = 0; i < 2; i++) { const t = this.token; try { const p = await this.open(PREFIX + r.code); if (t !== this.token) { p.destroy(); return; } this.beHost(p, r.code); return; } catch (e) { if (e.type === 'unavailable-id') break; if (i) throw e; await sleep(1500); } }
    await this.visit(r.code, say, r.pid); // inzwischen führt ihn jemand anderes
  }
  // Über einen Link: Ist der Gastgeber gerade weg, kurz warten. Ist der Raum leer, macht der Besucher ihn unter demselben Code wieder auf.
  async visit(code, say = () => {}, pid) {
    const t0 = Date.now(); for (;;) {
      const t = this.token + 1; try { await this.join(code, pid); return; } catch (e) {
        if (t !== this.token - 1 || !['peer-unavailable', 'timeout', 'conn'].includes(e.type) || Date.now() - t0 > 80000) throw e;
        if (e.type === 'peer-unavailable') { const k = this.token; try { const p = await this.open(PREFIX + code); if (k !== this.token) { p.destroy(); return; } this.beHost(p, code); this.g.ui.toast(tr('Der Raum war leer. Du hast ihn wieder geöffnet.'), 'good'); return; } catch (x) { if (x.type !== 'unavailable-id') throw x; } }
        say(tr('Der Gastgeber ist gerade nicht da. Ich versuche es weiter …')); const k = this.token; await sleep(1500 + Math.random() * 800); if (k !== this.token) return;
      }
    }
  }

  // --- Mitspieler ---
  async join(code, pid = this.g.me.pid) {
    code = cleanCode(code); if (code.length !== 5) throw new Error(tr('Der Code hat fünf Zeichen.')); this.leave(); const t = this.token;
    try { this.peer = await this.open(); if (t !== this.token) { this.peer?.destroy(); return; } await this.connect(code, pid); } catch (e) { if (t === this.token) this.leave(); throw e; }
  }
  connect(code, pid, limit = 12000) {
    const peer = this.peer, t = this.token;
    return new Promise((res, rej) => {
      const c = peer.connect(PREFIX + code, { reliable: true }); let live = false, over = false;
      const end = (text, type) => { if (over) return; over = true; clearTimeout(to); peer.off('error', miss); c.close(); const e = new Error(text); e.type = type; rej(e); }, to = setTimeout(() => end(tr('Raum nicht erreichbar.'), 'timeout'), limit), miss = e => end(e.type === 'peer-unavailable' ? tr('Diesen Raum gibt es nicht.') : tr('Verbindung fehlgeschlagen.'), e.type);
      peer.on('error', miss); c.on('error', () => end(tr('Verbindung fehlgeschlagen.'), 'conn'));
      c.on('open', () => { this.fast(c, b => { if (live && this.hostConn === c) this.fromHostFast(b); }); c.send({ t: 'hello', pid, key: this.key, name: this.g.me.name, l: this.look() }); });
      c.on('data', m => {
        if (!m || typeof m !== 'object' || t !== this.token) return;
        if (m.t === 'no') { const why = incoming(String(m.why ?? '').slice(0, 80)); if (!live) end(why, 'no'); else if (this.hostConn === c) { this.leave(); this.g.ui.toast(why, 'bad'); } }
        else if (m.t === 'welcome' && okId(m.you) && !live && !over) { over = live = true; clearTimeout(to); peer.off('error', miss); this.welcome(c, code, m); res(); }
        else if (live && this.hostConn === c) this.fromHost(m);
      });
      c.on('close', () => { if (!live) end(tr('Verbindung getrennt.'), 'conn'); else if (this.role === 'client' && this.hostConn === c) this.move(); });
    });
  }
  welcome(c, code, m) {
    const back = this.guest || this.role === 'moving'; this.hostConn = c; this.role = 'client'; this.code = code; this.seen = Date.now(); this.last = null; this.hostPid = okId(m.host) ? m.host : null;
    this.g.enterWorld(m.you, cleanWorld(m.world), Array.isArray(m.taken) ? m.taken.slice(0, 500) : [], cleanBroken(m.broken)); this.guest = true; this.clearPlayers(); this.slots.clear();
    for (const [pid, q] of Object.entries(m.players || {}).slice(0, 64)) if (okId(pid) && q && Number.isInteger(q.s)) { if (pid === m.you) { this.slot = q.s; this.slots.set(q.s, pid); } else this.add(pid, cleanName(q.n), q.s, true, q.l); }
    this.g.party.set(cleanRound(m.r)); this.g.party.setTeam(cleanTeam(m.m), true); this.sync(m); this.note(); this.beat(); for (const e of this.queue.splice(0)) this.event(e); if (back) this.g.ui.toast(tr('Wieder verbunden'), 'good'); else if (this.hostPid) this.g.call = { pid: this.hostPid, t: this.g.time + 60 };
  }
  fromHost(m) {
    this.seen = Date.now();
    if (m.t === 'b') this.fromHostFast(m.b);
    else if (m.t === 'join' && okId(m.pid) && Number.isInteger(m.slot)) this.add(m.pid, cleanName(m.name), m.slot, false, m.l);
    else if (m.t === 'left') this.drop(m.pid);
    else if (m.t === 'e') { const e = cleanEvent(m.e); if (e) this.g.applyEvent(e, m.from); }
    else if (m.t === 'r') this.g.party.set(cleanRound(m.r)); else if (m.t === 'm') this.g.party.setTeam(cleanTeam(m.m));
    else if (m.t === 'c') this.sync(m);
  }
  fromHostFast(b) { const q = decode(b); if (!q || !newer(q.seq, this.last)) return; this.last = q.seq; this.seen = Date.now(); this.stat.in += b.byteLength || 0; for (const [slot, s] of q.list) this.push(this.players.get(this.slots.get(slot)), s); }
  sync(m) { const me = this.g.me; if (typeof m.tod === 'number' && m.tod >= 0 && m.tod < 24 && Math.abs(m.tod - me.tod) > .06) me.tod = m.tod; this.g.fx.rainOn = !!m.rain; this.g.fx.rainT = 60; }

  // --- Umzug: Der Gastgeber ist weg, oder die eigene Verbindung war kurz unterbrochen ---
  async move(text = tr('Verbindung unterbrochen. Der Raum läuft gleich weiter …')) {
    if (this.role === 'moving' || this.away) return; if (!this.mine()) { this.other(readRoom()); return; } const t = ++this.token, code = this.code, t0 = Date.now(), old = this.hostPid, line = [...this.slots].sort((a, b) => a[0] - b[0]).map(q => q[1]).filter(p => p !== old), rank = Math.max(0, line.indexOf(this.g.pid)), was = this.role;
    this.stop?.(); this.role = 'moving'; const c = this.hostConn; this.hostConn = null; c?.close(); if (was === 'host') { this.conns.clear(); this.peer?.destroy(); this.peer = null; } this.g.ui.toast(text, 'bad'); await sleep(rank ? 900 + rank * 40 : 200);
    while (Date.now() - t0 < 100000 && t === this.token) {
      try {
        if (!this.peer || this.peer.destroyed) this.peer = await this.open(); else if (this.peer.disconnected) { this.peer.reconnect(); await sleep(1500); } if (t !== this.token) return;
        await this.connect(code, this.g.pid, 4500); return;
      } catch (e) {
        if (t !== this.token) return; if (e.type === 'no') { this.leave(); this.g.ui.toast(e.message, 'bad'); return; }
        if (['peer-unavailable', 'timeout'].includes(e.type) && Date.now() - t0 >= rank * 4000) try { const p = await this.open(PREFIX + code); if (t !== this.token) { p.destroy(); return; } this.beHost(p, code); this.g.ui.toast(tr('Du bist jetzt Gastgeber. Der Raum läuft weiter.'), 'good'); return; } catch { /* jemand war schneller oder die Kennung ist noch belegt */ }
      }
      await sleep(900 + Math.random() * 500);
    }
    if (t === this.token) { this.leave(); this.g.ui.toast(tr('Der Raum ist nicht mehr erreichbar. Du spielst allein weiter.'), 'bad'); }
  }
  // Nach einer Pause (Handy gesperrt) prüft der Gastgeber, ob ihm der Raum noch gehört.
  wake(ms) { if (this.on && !this.mine()) { this.other(readRoom()); return; } if (this.role === 'host' && ms > 8000 && this.peer && !this.peer.disconnected) this.peer.disconnect(); }

  // --- gemeinsam ---
  fast(c, on) { try { const d = c.peerConnection.createDataChannel('s', { negotiated: true, id: 200, ordered: false, maxRetransmits: 0 }); d.binaryType = 'arraybuffer'; d.onmessage = e => on(e.data); c.quick = d; } catch { c.quick = null; } }
  blit(c, b) { const d = c.quick; this.stat.out += b.byteLength; if (d?.readyState === 'open') { if (d.bufferedAmount < 24000) d.send(b); } else if (c.open) c.send({ t: 'b', b }); }
  // Neuer Zustand mit Ankunftszeit. remotes() spielt die Punkte leicht verzögert und dadurch ruckelfrei ab.
  push(p, s) { if (!p) return; const t = performance.now(), b = p.buf, l = b.at(-1); if (l && t - l.t > 400) b.push({ ...l, t: t - 90 }); else if (l) p.gap = (p.gap || 80) * .9 + (t - l.t) * .1; b.push({ t, s }); if (b.length > 12) b.splice(0, b.length - 12); p.next = s; }
  roster() { const o = { [this.g.pid]: { n: this.g.me.name, s: 0, l: this.look() } }; for (const [pid, p] of this.players) o[pid] = { n: p.name, s: p.slot, l: p.look }; return o; }
  look() { return packLook(this.g.me.look || START_LOOK); }
  add(pid, name, slot, quiet, l) {
    const look = packLook(cleanLook(l) || { ...START_LOOK, sk: slot % 8, hs: slot * 3 % 8, hc: slot * 5 % 12 }); this.slots.set(slot, pid); const p = this.players.get(pid); if (p) { p.slot = slot; p.buf = []; p.look = look; return; } if (this.players.size >= MAX_PLAYERS - 1) return; this.players.set(pid, { pid, name, slot, look, next: null, buf: [] }); if (!quiet) this.g.ui.toast(tr`${name} ist da`, 'good'); }
  drop(pid) { const p = this.players.get(pid); if (!p) return; this.g.removeRemote(p); this.players.delete(pid); if (this.slots.get(p.slot) === pid) this.slots.delete(p.slot); this.g.ui.toast(tr`${p.name} hat den Raum verlassen`); }
  clearPlayers() { for (const p of this.players.values()) this.g.removeRemote(p); this.players.clear(); }
  cast(m, except) { for (const c of this.conns.keys()) if (c !== except && c.open) c.send(m); }
  event(e) { if (this.role === 'host') this.route(e, this.g.pid); else if (this.role === 'client' && this.hostConn?.open) this.hostConn.send({ t: 'e', e }); else if (this.role === 'moving' && this.queue.length < 60 && !HOSTONLY.has(e.k) && e.k !== 'hit') this.queue.push(e); }
  beat() {
    this.stop?.(); let n = 0, last = performance.now(); const same = (a, b) => a && a.byteLength === b.byteLength && new Uint8Array(a).every((v, i) => i < 2 || v === new Uint8Array(b)[i]); let mine = null;
    const off = ticker(() => {
      n++; if (!(n % 45) && !this.away) { if (this.mine()) this.note(true, true); else { this.other(readRoom()); return; } } if (this.role !== 'moving') this.g.trade.tick(); const now = performance.now(), dt = Math.min(1, (now - last) / 1000); last = now;
      if (this.role === 'host') {
        this.g.party.hostTick(dt); this.seq++; const all = [[0, this.g.netState(), this.g.pid]]; for (const [pid, q] of this.players) if (q.next) all.push([q.slot, q.next, pid]);
        for (const [c, i] of this.conns) {
          if (Date.now() - i.seen > GONE) { i.bye(); continue; } const me = this.players.get(i.pid)?.next, list = [];
          for (const [slot, s, pid] of all) { if (pid === i.pid) continue; const far = me && Math.hypot(me.x - s.x, me.z - s.z) > FAR; if (far ? (n + slot) % 4 : i.sent.get(slot) === s && (n + slot) % 8) continue; i.sent.set(slot, s); list.push([slot, s]); }
          if (list.length || !(n % 8)) this.blit(c, encode(this.seq, list));
        }
        if (!(n % 45)) this.cast({ t: 'c', ...this.clock() });
      } else if (this.role === 'client') {
        if (Date.now() - this.seen > LOST) { this.move(); return; } const b = encode(++this.seq, [[this.slot, this.g.netState()]]); if (this.hostConn?.open && (!same(mine, b) || !(n % 8))) { mine = b; this.blit(this.hostConn, b); }
      }
    }, TICK); this.stop = () => { off(); this.stop = null; };
  }
  // Seite wird geschlossen: sofort trennen, ohne die anderen einzeln abzumelden. So kann der Nächste gleich übernehmen.
  quit() { this.token++; if (!this.away) this.note(false); clearTimeout(this.awayT); this.role = null; this.stop?.(); this.peer?.destroy(); }
  leave() {
    this.g.trade.leave(); this.token++; const was = this.guest, peer = this.peer; const had = this.code, note = readRoom(); if (had && note?.code === had && note.tab === TAB) writeRoom(null); if (this.role === 'client' && this.hostConn?.open) this.hostConn.send({ t: 'bye' }); this.role = null; this.code = null; if (had) this.link(); this.guest = false; this.queue = []; this.stop?.(); this.clearPlayers(); this.conns.clear(); this.slots.clear(); this.banned.clear();
    this.peer = this.hostConn = null; if (peer) setTimeout(() => peer.destroy(), 150); this.g.party.set(null); this.g.party.setTeam({ l: 1, s: 0, by: {} }, true); if (was) this.g.exitWorld();
  }
}
