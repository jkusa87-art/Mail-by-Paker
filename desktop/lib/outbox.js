'use strict';
/* Skrzynka nadawcza: wiadomości do cofnięcia (kilka sekund) i zaplanowane. Treść i załączniki leżą na dysku tylko zaszyfrowane; w spisie jest wyłącznie numer pliku i znak, że wysyłanie się zaczęło. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
module.exports = function ({ dir, store, seal, open, canKeep, deliver, onChange, onFail, early }) {
  const index = store.get('outbox', []), items = new Map(); let timer = 0, closed = false; const jobs = new Set(); const file = (id) => path.join(dir, id + '.bin');
  const wipe = (id) => { try { fs.unlinkSync(file(id)); } catch { /* nie było pliku */ } };
  const pack = (o) => JSON.stringify({ ...o, busy: undefined, editing: undefined, disk: undefined, files: o.files.map((f) => ({ filename: f.filename, content: f.content.toString('base64') })) });
  const mark = () => { store.save('outbox'); store.flushAll(); };
  function write(o) { if (!canKeep()) return false; try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file(o.id) + '.tmp', seal(pack(o)), { mode: 0o600 }); fs.renameSync(file(o.id) + '.tmp', file(o.id)); o.disk = true; if (!index.some((x) => x.id === o.id)) index.push({ id: o.id }); mark(); return true; } catch (e) { console.warn('Zaplanowane', e.message); return false; } }
  function drop(id) { items.delete(id); const i = index.findIndex((x) => x.id === id); if (i >= 0) { index.splice(i, 1); mark(); } wipe(id); arm(); onChange(); }
  function load() {
    for (const x of [...index]) { try { const o = JSON.parse(open(fs.readFileSync(file(x.id), 'utf8'))); o.files = o.files.map((f) => ({ filename: f.filename, content: Buffer.from(f.content, 'base64') })); o.disk = true; if (x.go) { delete x.go; Object.assign(o, { kind: 'later', at: 0, error: 'unknown' }); write(o); } items.set(o.id, o); } catch (e) { console.warn('Zaplanowane', e.message); /* plik zostaje: klucz systemu może wrócić */ } }
    arm(); onChange();
  }
  const waiting = (o) => !o.busy && !o.editing && o.at > 0;
  function arm() { clearTimeout(timer); if (closed) return; const l = [...items.values()].filter(waiting); if (l.length) timer = setTimeout(due, Math.max(0, Math.min(30000, Math.min(...l.map((o) => o.at)) - Date.now()))); }
  /* najpierw znak „zaczęte”, potem wysyłanie: po nagłym zamknięciu nic nie wyjdzie drugi raz */
  function push(o) { if (closed) return Promise.resolve(false); const p = go(o); jobs.add(p); p.finally(() => jobs.delete(p)); return p; }
  async function go(o) {
    if (o.busy || !items.has(o.id)) return false; o.busy = true; o.error = ''; const x = index.find((i) => i.id === o.id); if (x) { x.go = 1; mark(); } onChange();
    try { await deliver(o); drop(o.id); return true; } catch (e) {
      o.busy = false; if (x) delete x.go; const wait = o.kind === 'later' && early(e) && items.has(o.id); o.error = e.why || e.message || 'net'; if (wait) { o.at = Date.now() + 60000; if (x) mark(); } else { o.kind = 'later'; o.at = 0; if (!write(o) && x) mark(); }
      arm(); onChange(); if (!wait) onFail(o, e); return false;
    }
  }
  async function due() { const l = [...items.values()].filter((o) => waiting(o) && o.at <= Date.now()); l.forEach(push); await Promise.all([...jobs]); arm(); }
  return {
    /* przed aktualizacją: nic się nie wysyła, a wszystko, co czeka, leży na dysku */
    safe: () => ![...items.values()].some((o) => o.busy || !o.disk),
    load, due, drop, get: (id) => items.get(id), list: () => [...items.values()].sort((a, b) => (a.at || 0) - (b.at || 0)),
    add(o) { o = { id: crypto.randomBytes(9).toString('hex'), error: '', ...o }; const kept = write(o); if (!kept && o.kind === 'later') return null; items.set(o.id, o); arm(); onChange(); return o; },
    /* cofnięcie: wiadomość czeka i sama już nie wyjdzie */
    hold(id) { const o = items.get(id); if (!o || o.busy) return null; o.kind = 'later'; o.at = 0; write(o); arm(); onChange(); return o; },
    edit(id) { const o = items.get(id); if (!o || o.busy) return null; o.editing = true; arm(); onChange(); return o; },
    /* koniec poprawiania bez zapisu: wraca do kolejki, chyba że pora już minęła; zwraca true, gdy pora minęła */
    release(id) { const o = items.get(id); if (!o || !o.editing) return false; o.editing = false; const late = o.at > 0 && o.at <= Date.now(); if (late) { o.at = 0; write(o); } arm(); onChange(); return late; },
    now(id) { const o = items.get(id); return o && !o.editing ? push(o) : Promise.resolve(false); },
    /* przed zamknięciem programu: to, co czeka tylko na cofnięcie, wychodzi od razu */
    async flush() { [...items.values()].filter((o) => o.kind === 'undo' && !o.busy && !o.editing).forEach(push); await Promise.all([...jobs]); }, close() { closed = true; clearTimeout(timer); },
  };
};
