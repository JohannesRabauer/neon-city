import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseAst } from 'rolldown/parseAst';
import { EN } from '../src/en.js';
import { tr } from '../src/i18n.js';

const ph = s => [...new Set(s.match(/\{\d\}/g) || [])].sort().join();
test('Platzhalter stimmen in beiden Sprachen überein', () => { for (const [k, v] of Object.entries(EN)) { assert.equal(ph(v), ph(k), k); assert.ok(v.trim(), k); } });
test('tr setzt Werte ein', () => { assert.equal(tr`Stufe ${3}`, 'Stufe 3'); assert.equal(tr('Haus'), 'Haus'); });
test('jeder übersetzte Text hat eine englische Fassung, kein deutscher Satz bleibt unübersetzt', () => {
  const miss = [], raw = [];
  for (const f of fs.readdirSync('src').filter(f => f.endsWith('.js') && f !== 'en.js' && f !== 'i18n.js')) {
    const key = n => (n.type === 'Literal' ? n.value : n.quasis.map((q, i) => q.value.cooked + (i < n.expressions.length ? `{${i}}` : '')).join(''));
    const walk = (n, done) => {
      if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach(q => walk(q)); return; } if (!n.type || n.source) return;
      const call = n.type === 'CallExpression' && n.callee.name === 'tr' && n.arguments[0].type === 'Literal' ? n.arguments[0] : n.type === 'TaggedTemplateExpression' && n.tag.name === 'tr' ? n.quasi : null;
      if (call) { if (!EN[key(call)]) miss.push(`${f}: ${key(call)}`); if (call.expressions) walk(call.expressions); return; }
      if (n.type === 'Literal' && typeof n.value === 'string' || n.type === 'TemplateLiteral') { const k = key(n); if (EN[k] && k.length > 3 || /[äöüßÄÖÜ]|\b(der|die|das|und|ist|nicht|für|mit|von|dein|du|ein|eine|im|zum)\b/i.test(k)) raw.push(`${f}: ${k}`); }
      for (const q in n) if (q !== 'type') walk(n[q]);
    }; walk(parseAst(fs.readFileSync('src/' + f, 'utf8')).body);
  }
  assert.deepEqual(miss, []); assert.deepEqual(raw.filter(r => !/^(net\.js: Der (Gastgeber|Raum ist voll)|logic\.js: Spieler)/.test(r)), []);
});
