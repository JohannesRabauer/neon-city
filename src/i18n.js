// Sprache: Deutsch oder Englisch. Die deutschen Texte stehen im Quelltext, tr`…` und tr('…') suchen die englische Fassung in en.js.
import { EN } from './en.js';

const dom = typeof document !== 'undefined', saved = dom ? localStorage.getItem('neon-lang') : null;
// Ohne eigene Wahl entscheidet der Browser: Englisch, wenn er Englisch bevorzugt, sonst Deutsch.
export const lang = saved === 'de' || saved === 'en' ? saved : dom && /^en\b/i.test(navigator.language || '') ? 'en' : 'de';
export function setLang(l) { localStorage.setItem('neon-lang', l); location.reload(); }

const fill = (s, v) => s.replace(/\{(\d)\}/g, (_, i) => v[i]);
export function tr(s, ...v) {
  if (typeof s === 'string') return lang === 'en' ? EN[s] ?? s : s;
  let k = s[0]; for (let i = 1; i < s.length; i++) k += `{${i - 1}}` + s[i];
  return fill(lang === 'en' ? EN[k] ?? k : k, v);
}
// Texte, die ein Mitspieler verschickt hat, kommen auf Deutsch an und werden erst hier übersetzt.
export function incoming(s) {
  if (lang !== 'en') return s; if (EN[s]) return EN[s];
  const m = /^Der Raum ist voll \((\d+) Spieler\)\.$/.exec(s); return m ? fill(EN['Der Raum ist voll ({0} Spieler).'], [m[1]]) : s;
}
export const num = n => n.toLocaleString(lang === 'en' ? 'en-US' : 'de-DE');
export const usd = n => (lang === 'en' ? `${n < 0 ? '-' : ''}$${num(Math.abs(n))}` : `${num(n)} $`);

if (dom) {
  document.documentElement.lang = lang;
  if (lang === 'en') {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const n = w.currentNode, t = n.data.trim(); if (EN[t]) n.data = n.data.replace(t, EN[t]); }
    for (const e of document.querySelectorAll('[title],[aria-label],[placeholder]')) for (const a of ['title', 'aria-label', 'placeholder']) if (EN[e.getAttribute(a)]) e.setAttribute(a, EN[e.getAttribute(a)]);
  }
}
