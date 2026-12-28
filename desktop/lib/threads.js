'use strict';
/* Rozmowy: łączy wiadomości tylko po identyfikatorach (Message-ID, In-Reply-To, References), nigdy po samym temacie. */
const ids = (s) => (String(s || '').slice(0, 20000).match(/<[^<>\s]{1,500}>/g) || []).slice(-60);
/* lista wiadomości jednego konta → Map(klucz wiadomości → lista całej rozmowy, od najnowszej); kopie tej samej wiadomości w różnych folderach liczą się raz (zostaje pierwsza na liście) */
function threads(list) {
  const up = new Map(), root = (x) => { let r = x; while (up.get(r) !== r) r = up.get(r); while (up.get(x) !== r) { const n = up.get(x); up.set(x, r); x = n; } return r; }, add = (x) => { if (!up.has(x)) up.set(x, x); return x; }, join = (a, b) => { a = root(add(a)); b = root(add(b)); if (a !== b) up.set(a, b); };
  const first = new Map(), twin = new Set(); for (const m of list) { const me = m.mid || 'k:' + m.key; add(me); if (!first.has(me)) first.set(me, m.path); else if (first.get(me) !== m.path) twin.add(m.key); for (const r of m.refs || []) if (r !== me) join(me, r); }
  const by = new Map(), out = new Map(); for (const m of list) { const r = root(m.mid || 'k:' + m.key); if (!by.has(r)) by.set(r, []); if (!twin.has(m.key)) by.get(r).push(m); out.set(m.key, by.get(r)); }
  for (const l of by.values()) l.sort((a, b) => b.date - a.date || b.uid - a.uid); return out;
}
module.exports = { ids, threads };
