'use strict';
/* Ustawienia serwerów poczty: znane skrzynki, potem baza Mozilli (autoconfig.thunderbird.net), potem typowe nazwy. */
const dns = require('dns').promises;
const S = (imap, smtp, port = 465, note = '') => ({ imap: { host: imap, port: 993, secure: true }, smtp: { host: smtp, port, secure: port === 465 }, note });
const GMAIL = S('imap.gmail.com', 'smtp.gmail.com', 465, 'gmail'), MS = { note: 'microsoft' };
const KNOWN = {}, put = (names, v) => names.split(' ').forEach((n) => { KNOWN[n] = v; });
put('gmail.com googlemail.com', GMAIL); put('wp.pl', S('imap.wp.pl', 'smtp.wp.pl', 465, 'imap')); put('o2.pl tlen.pl go2.pl', S('poczta.o2.pl', 'poczta.o2.pl', 465, 'imap'));
put('onet.pl onet.eu op.pl vp.pl poczta.onet.pl poczta.onet.eu autograf.pl buziaczek.pl amorki.pl', S('imap.poczta.onet.pl', 'smtp.poczta.onet.pl', 465, 'imap')); put('interia.pl interia.eu interia.com poczta.fm intmail.pl', S('poczta.interia.pl', 'poczta.interia.pl', 465, 'interia'));
put('icloud.com me.com mac.com', S('imap.mail.me.com', 'smtp.mail.me.com', 587, 'app')); put('yahoo.com yahoo.pl ymail.com', S('imap.mail.yahoo.com', 'smtp.mail.yahoo.com', 465, 'app')); put('outlook.com outlook.pl hotmail.com live.com msn.com hotmail.pl', MS);
const HOST = /^(?=.{3,253}$)([a-z0-9-]+\.)+[a-z]{2,}$/i;
function fromXml(xml, email) {
  const one = (type) => { for (const m of xml.matchAll(new RegExp(`<(incoming|outgoing)Server type="${type}">([\\s\\S]*?)</\\1Server>`, 'g'))) { const g = (t) => (new RegExp(`<${t}>\\s*([^<]+?)\\s*</${t}>`).exec(m[2]) || [])[1] || '', type2 = g('socketType'); if (!/^(SSL|STARTTLS)$/.test(type2) || !HOST.test(g('hostname'))) continue; const u = g('username'); return { host: g('hostname'), port: +g('port'), secure: type2 === 'SSL', user: u === '%EMAILLOCALPART%' ? email.split('@')[0] : email }; } return null; }; // nigdy bez szyfrowania
  const imap = one('imap'), smtp = one('smtp'); return imap && smtp ? { imap, smtp, note: '' } : null;
}
async function find(email, fetchText, mx = (d) => dns.resolveMx(d)) {
  const d = String(email).split('@')[1].toLowerCase(); if (KNOWN[d]) return KNOWN[d]; if (!HOST.test(d)) return null;
  try { const h = (await mx(d)).map((x) => x.exchange.toLowerCase()).join(' '); if (/google(mail)?\.com/.test(h)) return GMAIL; if (/outlook\.com|office365/.test(h)) return MS; } catch { /* bez MX */ }
  try { const r = fromXml(await fetchText('https://autoconfig.thunderbird.net/v1.1/' + d), email); if (r) return r; } catch { /* nieznana */ }
  return { ...S('imap.' + d, 'smtp.' + d), guess: true };
}
module.exports = { find, fromXml, KNOWN };
