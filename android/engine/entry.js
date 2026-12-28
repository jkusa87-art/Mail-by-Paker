'use strict';
/* Silnik poczty na Androidzie: ładuje main.js z wersji na komputer i dokłada to, czego potrzebuje telefon – sprawdzanie w tle i powrót po uśpieniu. */
const M = require('../../desktop/main.js'), N = globalThis.PakerNative, sleep = (n) => new Promise((r) => setTimeout(r, n));
globalThis.PakerMail = M;
const box = (a) => a.box('INBOX');
/* co ok. 15 minut (JobService): połącz się, porównaj z ostatnio widzianą wiadomością i powiadom o nowych */
globalThis.PakerCheck = async (id) => {
  try {
    await sleep(300); await Promise.race([sleep(45000), Promise.all([...M.accounts.values()].map(async (a) => {
      const st = a.info().state; try { if (st === 'ok') await a.refresh('INBOX'); else if (st !== 'auth' && st !== 'cert' && !a.missing) await a.retry(); } catch { /* bez sieci */ } const b = box(a); if (!b) return;
      const was = M.last[a.id], top = Math.max(0, ...b.list.map((m) => m.uid)); if (was && was.valid === String(b.valid)) { const l = b.list.filter((m) => m.uid > was.uid && !m.seen); if (l.length) await M.arrived(a, l); } M.noteTop(a);
    })).then(() => M.outbox.due())]); await sleep(300); M.flush();
  } catch (e) { console.error('Sprawdzanie', e && e.message); } N.done(id);
};
globalThis.PakerResume = () => { for (const a of M.accounts.values()) { if (a.missing) continue; (a.info().state === 'ok' ? a.refresh('INBOX').then(() => M.pullSent(a)) : a.retry()).catch(() => {}); } M.outbox.due().catch(() => {}); };
globalThis.PakerPause = () => { for (const a of M.accounts.values()) M.noteTop(a); M.flush(); M.outbox.flush().catch(() => {}); }; // po wyjściu z programu nie ma już jak cofnąć: wiadomość wychodzi od razu
/* kliknięte powiadomienie, także gdy program dopiero wystartował */
globalThis.PakerOpen = async (key) => { if (key === 'out') { N.ui('go', '"out"'); return; } const [id, ...r] = String(key).split('|'), uid = +r.pop(); for (let i = 0; i < 60; i++) { const a = M.accounts.get(id); if (a && a.find(r.join('|'), uid)) { N.ui('open', JSON.stringify(key)); return; } await sleep(500); } };
globalThis.PakerMailto = (u) => { if (/^mailto:/i.test(u)) M.openLink(u); };
N.ready();
