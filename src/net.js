// Mehrspieler: Ein Spieler ist Gastgeber, bis zu vier verbinden sich direkt per WebRTC.
import { cleanEvent, cleanState, cleanWorld, cleanBroken, cleanName, MAX_PLAYERS } from './logic.js';
const PREFIX = 'neoncity4000-v2-', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const okId = v => typeof v === 'string' && /^[\w-]{1,24}$/.test(v);

export class Net {
  constructor(game) { this.g = game; this.role = null; this.players = new Map(); this.conns = new Map(); this.t = 0; }
  get on() { return !!this.role; }
  async open(id) {
    const { Peer } = await import('peerjs');
    return new Promise((res, rej) => {
      const p = id ? new Peer(id) : new Peer(), to = setTimeout(() => { p.destroy(); rej(new Error('Der Vermittlungsserver antwortet nicht.')); }, 15000);
      p.on('open', () => { clearTimeout(to); res(p); });
      p.on('error', e => { clearTimeout(to); rej(e); });
      p.on('disconnected', () => { if (!p.destroyed && this.peer === p) setTimeout(() => { if (this.peer === p && !p.destroyed) p.reconnect(); }, 2000); });
    });
  }
  async host() {
    this.leave(); const code = Array.from(crypto.getRandomValues(new Uint8Array(5)), n => ABC[n % ABC.length]).join('');
    this.peer = await this.open(PREFIX + code); this.role = 'host'; this.code = code;
    this.peer.on('connection', c => this.accept(c)); this.beat(); return code;
  }
  accept(c) {
    const info = { pid: null, seen: Date.now(), n: 0, w: 0 };
    c.on('data', m => {
      const now = Date.now(); info.seen = now; if (now - info.w > 1000) { info.w = now; info.n = 0; } if (++info.n > 60 || !m || typeof m !== 'object') return;
      if (m.t === 'hello' && !info.pid) {
        if (this.conns.size >= MAX_PLAYERS - 1) { c.send({ t: 'full' }); setTimeout(() => c.close(), 500); return; }
        if (!okId(m.pid)) return;
        let pid = m.pid, k = 2; while (pid === this.g.pid || this.players.has(pid)) pid = `${m.pid.slice(0, 20)}-${k++}`;
        info.pid = pid; info.name = cleanName(m.name); this.conns.set(c, info); this.add(pid, info.name);
        c.send({ t: 'welcome', you: pid, world: this.g.world.state(), taken: [...this.g.world.taken.keys()], broken: this.g.wreck.state(), players: this.roster() });
        this.cast({ t: 'join', pid, name: info.name }, c);
      } else if (!info.pid) return;
      else if (m.t === 's') { const s = cleanState(m.s), p = this.players.get(info.pid); if (s && p) p.next = s; }
      else if (m.t === 'e') {
        const e = cleanEvent(m.e); if (!e) return;
        if ('name' in e) e.name = info.name; if (e.k === 'build') e.p.o = info.pid;
        const no = this.g.reject(e, info.pid); if (no) { if (no !== true) c.send({ t: 'e', e: no }); return; }
        this.g.applyEvent(e, info.pid); this.cast({ t: 'e', e, from: info.pid }, c);
      }
    });
    const bye = () => { if (this.conns.delete(c)) { this.drop(info.pid); this.cast({ t: 'left', pid: info.pid }); } };
    c.on('close', bye); c.on('error', bye); info.bye = bye;
  }
  async join(code) {
    this.leave(); const peer = await this.open(); this.peer = peer;
    try {
      await new Promise((res, rej) => {
        const to = setTimeout(() => rej(new Error('Raum nicht erreichbar.')), 15000), c = peer.connect(PREFIX + code, { reliable: true });
        this.hostConn = c; peer.on('error', e => { clearTimeout(to); rej(new Error(e.type === 'peer-unavailable' ? 'Diesen Raum gibt es nicht.' : 'Verbindung fehlgeschlagen.')); });
        c.on('open', () => c.send({ t: 'hello', pid: this.g.me.pid, name: this.g.me.name }));
        c.on('data', m => {
          if (!m || typeof m !== 'object') return;
          if (m.t === 'full') { clearTimeout(to); rej(new Error('Der Raum ist voll (5 Spieler).')); }
          else if (m.t === 'welcome' && okId(m.you)) {
            clearTimeout(to); this.role = 'client'; this.code = code; this.seen = Date.now(); this.g.enterWorld(m.you, cleanWorld(m.world), Array.isArray(m.taken) ? m.taken : [], cleanBroken(m.broken));
            for (const [pid, n] of Object.entries(m.players || {})) if (okId(pid) && pid !== m.you) this.add(pid, cleanName(n)); this.beat(); res();
          } else if (this.role === 'client') this.fromHost(m);
        });
        c.on('close', () => { clearTimeout(to); rej(new Error('Verbindung getrennt.')); if (this.role === 'client' && this.hostConn === c) this.lost(); });
      });
    } catch (e) { this.leave(); throw e; }
  }
  fromHost(m) {
    this.seen = Date.now();
    if (m.t === 's') for (const [pid, s] of Object.entries(m.p || {})) { const p = this.players.get(pid), q = cleanState(s); if (p && q) p.next = q; }
    if (m.t === 'join' && okId(m.pid)) this.add(m.pid, cleanName(m.name));
    if (m.t === 'left') this.drop(m.pid);
    if (m.t === 'e') { const e = cleanEvent(m.e); if (e) this.g.applyEvent(e, m.from); }
  }
  lost() { this.leave(); this.g.ui.toast('Gastgeber ist weg. Du spielst allein weiter.', 'bad'); }
  roster() { const o = { [this.g.pid]: this.g.me.name }; for (const [pid, p] of this.players) o[pid] = p.name; return o; }
  add(pid, name) { if (!this.players.has(pid) && this.players.size < MAX_PLAYERS - 1) { this.players.set(pid, { pid, name, next: null }); this.g.ui.toast(`${name} ist da`, 'good'); } }
  drop(pid) { const p = this.players.get(pid); if (!p) return; this.g.removeRemote(p); this.players.delete(pid); this.g.ui.toast(`${p.name} hat den Raum verlassen`); }
  cast(m, except) { for (const c of this.conns.keys()) if (c !== except && c.open) c.send(m); }
  event(e) { if (this.role === 'host') this.cast({ t: 'e', e, from: this.g.pid }); else if (this.role === 'client' && this.hostConn.open) this.hostConn.send({ t: 'e', e }); }
  // Zeitgeber statt Bildschleife: läuft weiter, wenn der Tab im Hintergrund ist.
  beat() {
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      if (this.role === 'host') {
        const p = { [this.g.pid]: this.g.netState() }; for (const [id, q] of this.players) if (q.next) p[id] = q.next; this.cast({ t: 's', p });
        for (const [c, i] of this.conns) if (Date.now() - i.seen > 30000) { c.close(); i.bye(); }
      } else if (this.role === 'client') { if (this.hostConn.open) this.hostConn.send({ t: 's', s: this.g.netState() }); if (Date.now() - this.seen > 30000) this.lost(); }
    }, 80);
  }
  leave() {
    const was = this.role; this.role = null; this.code = null; clearInterval(this.timer);
    for (const p of this.players.values()) this.g.removeRemote(p); this.players.clear(); this.conns.clear();
    const peer = this.peer; this.peer = this.hostConn = null; peer?.destroy(); if (was === 'client') this.g.exitWorld();
  }
}
