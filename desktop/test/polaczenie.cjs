'use strict';
/* Dodawanie konta, gdy sieć blokuje jeden port: drugi port ma zadziałać, a gdy nie działa żaden, program mówi, co i gdzie. */
const assert = require('node:assert/strict'), net = require('net'), hoodiecrow = require('hoodiecrow-imap'), { SMTPServer } = require('smtp-server'), Account = require('../lib/account');
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r((s.server || s).address().port)));
(async () => {
  const imap = hoodiecrow({ plugins: ['ID'], storage: { INBOX: { messages: [] } }, users: { 'jan@firma.test': { password: 'dobre' } } }), smtp = new SMTPServer({ allowInsecureAuth: true, disabledCommands: ['STARTTLS'], onAuth: (a, s, cb) => (a.password === 'dobre' ? cb(null, { user: a.username }) : cb(new Error('nie'))) });
  const ip = await listen(imap), sp = await listen(smtp), cut = await listen(net.createServer((s) => { s.on('error', () => {}); setTimeout(() => s.destroy(), 50); })), dead = await listen(net.createServer()) && 1; // port 1: nikt nie słucha
  const go = (i, s, pass = 'dobre') => Account({ config: { id: 'x', email: 'jan@firma.test', imap: { host: '127.0.0.1', secure: false, ...i }, smtp: { host: '127.0.0.1', secure: false, ...s } }, secret: () => pass, test: true, onChange() {}, onNew() {}, onState() {} }).check();
  const alt = (port) => ({ port, secure: false }), bad = async (p) => { try { await p; } catch (e) { return e; } throw new Error('powinno się nie udać'); };
  let r = await go({ port: ip }, { port: sp }); assert.deepEqual([r.imap.port, r.smtp.port], [ip, sp]);
  r = await go({ port: cut, alt: alt(ip) }, { port: dead, alt: alt(sp) }); assert.deepEqual([r.imap.port, r.smtp.port, r.imap.alt, r.smtp.alt], [ip, sp, undefined, undefined]);
  let e = await bad(go({ port: cut, alt: alt(ip) }, { port: sp }, 'zle')); assert.equal(e.why, 'auth');
  e = await bad(go({ port: cut, alt: alt(cut) }, { port: sp })); assert.deepEqual([e.why, e.cause, e.where], ['net', 'cut', '127.0.0.1:' + cut]);
  e = await bad(go({ port: ip }, { port: dead, alt: alt(dead) })); assert.deepEqual([e.why, e.cause, e.where], ['net', 'silent', '127.0.0.1:1']);
  e = await bad(go({ port: ip, host: 'nie-ma-takiego-serwera.invalid' }, { port: sp })); assert.deepEqual([e.why, e.cause], ['net', 'dns']);
  console.log('Połączenie: OK'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
