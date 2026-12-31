// Ein Raum gehört dem Browser, nicht dem Tab: Öffnet man den eigenen Link, zieht das laufende Spiel in den neuen Tab um.
// Der Zettel im Speicher sagt, welcher Tab den Raum gerade führt. `tok` weist ihn beim Vermittler als rechtmäßigen Besitzer der Kennung aus.
const ROOM = 'neon-room', ACK = 'neon-room-ack', FRESH = 2 * 36e5;
export const rnd = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), n => n.toString(36)).join('').slice(0, 16);
export const TAB = rnd();
const word = v => typeof v === 'string' && /^[\w-]{1,24}$/.test(v);
export const cleanRoom = r => (r && /^[A-Z0-9]{5}$/.test(r.code) && ['host', 'client'].includes(r.role) && word(r.tab) && word(r.tok) && word(r.key) && word(r.pid) && Number.isFinite(r.t) ? { code: r.code, role: r.role, tab: r.tab, tok: r.tok, key: r.key, pid: r.pid, t: r.t, open: !!r.open, ready: !!r.ready } : null);
export const readRoom = () => { try { return cleanRoom(JSON.parse(localStorage.getItem(ROOM))); } catch { return null; } };
export const writeRoom = r => { try { r ? localStorage.setItem(ROOM, JSON.stringify({ ...r, t: Date.now() })) : localStorage.removeItem(ROOM); } catch { /* Speicher gesperrt */ } };
export const ownRoom = (r, code, now = Date.now()) => !!r && r.code === code && Math.abs(now - r.t) < FRESH;
export const ack = tab => { try { localStorage.setItem(ACK, `${tab}|${Date.now()}`); } catch { /* egal */ } };
// Meldet, wenn ein anderer Tab den Zettel ändert
export const onRoom = fn => addEventListener('storage', e => { if (e.key === ROOM) { const r = readRoom(); if (r) fn(r); } });
// Vor dem Laden des Spiels: Führt ein anderer Tab diesen Raum, übernimmt dieser hier. Der alte speichert noch schnell.
export async function claimRoom(code) {
  const r = readRoom(); if (!ownRoom(r, code)) return null; const next = { ...r, tab: TAB, ready: false };
  const wait = r.open ? new Promise(res => { const on = e => { if (e.key === ACK && e.newValue?.startsWith(TAB)) done(); }, done = () => { removeEventListener('storage', on); clearTimeout(to); res(); }, to = setTimeout(done, 900); addEventListener('storage', on); }) : null;
  writeRoom(next); await wait; return next;
}
