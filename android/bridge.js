'use strict';
/* Okno programu na Androidzie: polecenia idą do silnika poczty (engine.js w osobnym, niewidocznym widoku), a menu skrzynek wysuwa się z boku. */
(function () {
  const N = window.PakerUi, wait = new Map(); let next = 1, hear = () => {};
  window.PakerReply = (id, r) => { const f = wait.get(id); if (f) { wait.delete(id); f(r); } };
  window.PakerEvent = (n, d) => hear(n, d);
  window.app = { call: (cmd, ...a) => new Promise((ok) => { const id = next++; wait.set(id, ok); N.call(id, JSON.stringify([cmd, ...a])); }), on: (f) => { hear = (n, d) => { f(n, d); if (n === 'state' && d.accounts) document.body.classList.toggle('has', d.accounts.length > 0); if (n === 'state' && d.accounts && d.accounts.length && N.askNotify) N.askNotify(); }; } };
  window.paker = { openUrl: (u) => { window.app.call('link', String(u)); } };
  const body = document.body, byId = (i) => document.getElementById(i), T = window.T;
  const b = document.createElement('button'); b.type = 'button'; b.id = 'burger'; b.className = 'ic'; b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'; document.querySelector('header').prepend(b);
  const shade = document.createElement('div'); shade.id = 'shade'; byId('main').append(shade); const menu = (on) => { body.classList.toggle('menu', on); b.setAttribute('aria-expanded', String(on)); };
  const fab = document.createElement('button'); fab.type = 'button'; fab.id = 'fab'; fab.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/></svg>'; byId('main').append(fab); fab.addEventListener('click', () => { const m = byId('side').querySelector('.btn.main'); if (m) m.click(); });
  const name = () => { b.title = T('Skrzynki'); b.setAttribute('aria-label', b.title); fab.title = T('Napisz'); fab.setAttribute('aria-label', fab.title); }; name(); byId('lang').addEventListener('change', () => setTimeout(name, 0));
  b.addEventListener('click', () => menu(!body.classList.contains('menu'))); shade.addEventListener('click', () => menu(false)); byId('side').addEventListener('click', (e) => { if (e.target.closest('button')) menu(false); });
  /* Wstecz: zamyka to, co na wierzchu; false = program może się schować */
  const back = () => {
    if (window.PakerKlawiatura && window.PakerKlawiatura.active) { window.PakerKlawiatura.close(); return true; }
    if (!byId('ask').hidden) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return true; }
    const s = byId('paker-set'); if (s && s.querySelector('.ps-x')) { s.querySelector('.ps-x').click(); return true; }
    if (body.classList.contains('menu')) { menu(false); return true; } if (window.PakerMailBack && window.PakerMailBack()) return true; return false;
  };
  window.pakerBack = back; window.PakerKlawiaturaWstecz = true; window.addEventListener('DOMContentLoaded', () => N.ready());
})();
