'use strict';
/* Jedna skrzynka: połączenie IMAP (zawsze szyfrowane), lista wiadomości, treść i czynności; wysyłanie przez SMTP. */
const { ImapFlow } = require('imapflow'), nodemailer = require('nodemailer'), Composer = require('nodemailer/lib/mail-composer'), { parse } = require('./parse'), { ids } = require('./threads');
const USE = { '\\Inbox': 'inbox', '\\Sent': 'sent', '\\Drafts': 'drafts', '\\Junk': 'junk', '\\Trash': 'trash', '\\Archive': 'archive', '\\All': 'all' };
const GUESS = [['sent', /^(sent|sent (items|messages|mail)|wysłane|elementy wysłane|wyslane)$/i], ['drafts', /^(drafts?|szkice|kopie robocze|robocze)$/i], ['junk', /^(spam|junk|junk (e-?)?mail|wiadomości[- ]śmieci|niechciane)$/i], ['trash', /^(trash|kosz|deleted|deleted (items|messages)|bin)$/i], ['archive', /^(archive|archiwum)$/i]];
const NET = /ENOTFOUND|EAI_AGAIN|ECONN|ETIMEDOUT|EHOST|ENET|EPIPE|EPROTO|EACCES|ESOCKET|_TIMEOUT|NoConnection|closed|not available|timed? ?out/i;
/* Dlaczego nie ma połączenia: zły adres, brak odpowiedzi albo przerwanie w trakcie. */
const cause = (e) => { const s = (e && e.code) + ' ' + (e && e.message); return /ENOTFOUND|EAI_AGAIN/i.test(s) ? 'dns' : /ECONNRESET|EPIPE|EPROTO|NoConnection|closed|not available|disconnected/i.test(s) ? 'cut' : 'silent'; };
/* Czy na pewno nic nie wyszło: nie udało się nawet połączyć. Tylko wtedy wolno spróbować jeszcze raz samemu (inaczej odbiorca mógłby dostać wiadomość dwa razy). */
const unsent = (e) => !!e && (/^(connect|getaddrinfo|query\w*)$/.test(e.syscall || '') || [e.code, e.originalCode].some((c) => /^(ENOTFOUND|EAI_AGAIN|EDNS|ECONNREFUSED)$/.test(c || '')) || /^Connection timeout/i.test(e.message || ''));
/* Zapamiętuje tylko, na którym poleceniu skończyła się rozmowa z serwerem (nazwa polecenia, nigdy treść ani hasło). */
const watch = () => { const at = { hello: false, cmd: '', in: false }, on = (o) => { if (!o) return; if (o.src === 's') at.hello = true; else if (o.src === 'auth') at.in = true; else if (o.src === 'c') { const m = /^\S+ ([A-Z]{2,20})\b/.exec(String(o.msg)); if (m) at.cmd = m[1]; } }; return { at, logger: { trace() {}, debug: on, info: on, warn() {}, error() {}, fatal() {} } }; };
/* Prostsza rozmowa dla serwerów, które rozłączają się przy dodatkach: zwykłe LOGIN, bez ID, kompresji i rozszerzeń. */
const dial = (o, simple) => { if (!simple) return new ImapFlow(o); const c = new ImapFlow({ ...o, auth: { ...o.auth, loginMethod: 'LOGIN' }, disableCompression: true, disableAutoEnable: true }); c.requestId = async () => ({}); return c; };
/* Drugi szyfrowany port tego samego serwera. Część sieci i antywirusów blokuje tylko jeden z nich. */
const other = (s) => s.alt || { 993: { port: 143, secure: false }, 143: { port: 993, secure: true }, 465: { port: 587, secure: false }, 587: { port: 465, secure: true } }[s.port];
module.exports = function ({ config, secret, onChange, onNew, onState, test }) {
  const id = config.id, boxes = new Map(), bodies = new Map(); let client = null, folders = [], stopped = false, delay = 2000, timer = 0, state = 'connecting', error = '', starting = null;
  const set = (s, e = '') => { state = s; error = e; onState(); };
  const plainOk = test ? { tls: { rejectUnauthorized: false } } : {}; // certyfikat serwera jest zawsze sprawdzany; wyjątek tylko w testach
  const imapOpts = (srv = config.imap) => ({ host: srv.host, port: srv.port, secure: srv.secure, doSTARTTLS: srv.secure ? undefined : test ? false : true, auth: { user: config.imap.user || config.email, pass: secret() }, logger: false, clientInfo: { name: 'Mail by Paker', vendor: 'PakerSoft' }, connectionTimeout: 20000, greetingTimeout: 15000, socketTimeout: 6 * 60e3, ...plainOk });
  const smtp = (srv = config.smtp) => nodemailer.createTransport({ host: srv.host, port: srv.port, secure: srv.secure, requireTLS: !srv.secure && !test, ignoreTLS: test && !srv.secure, auth: { user: config.smtp.user || config.email, pass: secret() }, connectionTimeout: 20000, greetingTimeout: 15000, disableFileAccess: true, disableUrlAccess: true, ...plainOk });
  const nice = (e) => { const s = String((e && (e.responseText || e.message)) || e); return e && (e.authenticationFailed || e.code === 'EAUTH') ? 'auth' : NET.test((e && e.code) + s) ? 'net' : /certificate|self.signed|altnames/i.test(s) ? 'cert' : s.slice(0, 200); };
  function start() {
    if (stopped) return Promise.resolve(); if (starting) return starting; set('connecting');
    starting = (async () => {
      const c = (client = dial(imapOpts(), config.imap.simple)); c.on('error', () => {}); c.on('close', () => { if (client !== c || stopped) return; client = null; if (state !== 'auth') again(); }); c.on('exists', (d) => { if (d.count > d.prevCount) refresh(d.path).catch(() => {}); }); c.on('expunge', (d) => { const b = boxes.get(d.path); if (b && d.uid) { b.list = b.list.filter((m) => m.uid !== d.uid); onChange(); } }); c.on('flags', (d) => { const b = boxes.get(d.path), m = b && b.list.find((x) => x.uid === d.uid); if (m && d.flags) { m.seen = d.flags.has('\\Seen'); m.star = d.flags.has('\\Flagged'); onChange(); } });
      try { await c.connect(); folders = (await c.list()).filter((f) => !f.flags.has('\\Noselect') && !f.flags.has('\\NonExistent')).map((f) => ({ path: f.path, name: f.name, use: f.path.toUpperCase() === 'INBOX' ? 'inbox' : USE[f.specialUse] || (GUESS.find(([, r]) => r.test(f.name)) || [''])[0] })); await refresh('INBOX'); await c.mailboxOpen('INBOX'); delay = 2000; set('ok'); } catch (e) { const w = nice(e); client = null; c.close(); set(w === 'auth' || w === 'cert' ? w : 'offline', w); if (state === 'offline') again(); throw Object.assign(new Error(w), { why: w }); }
    })().finally(() => { starting = null; }); return starting;
  }
  function again() { clearTimeout(timer); if (stopped) return; if (state !== 'offline') set('offline', 'net'); timer = setTimeout(() => start().catch(() => {}), delay); delay = Math.min(delay * 2, 300000); }
  async function lock(path, f) { if (!client || !client.usable) { await start(); } if (!client) throw new Error('net'); const c = client, l = await c.getMailboxLock(path); try { return await f(c, c.mailbox); } finally { l.release(); if (path !== 'INBOX') idle(); } }
  let idleT = 0; const idle = () => { clearTimeout(idleT); idleT = setTimeout(() => { if (client && client.usable) client.getMailboxLock('INBOX').then((l) => l.release(), () => {}); }, 3000); }; // wracamy do Odebranych, żeby serwer dawał znać o nowych
  const addrs = (l) => (l || []).map((x) => ({ name: x.name || '', address: x.address || '' })), names = (b, out = []) => { if (!b) return out; const n = (b.dispositionParameters && b.dispositionParameters.filename) || (b.parameters && b.parameters.name); if (n && (b.disposition !== 'inline' || !/^image\//.test(b.type))) out.push(String(n)); (b.childNodes || []).forEach((x) => names(x, out)); return out; };
  const headers = (buf) => { const o = {}; for (const m of String(buf || '').replace(/\r?\n[ \t]+/g, ' ').matchAll(/^([\w-]+):[ \t]*(.*)$/gm)) { const k = m[1].toLowerCase(); if (!(k in o)) o[k] = m[2].trim(); } return o; };
  const row = (path, m) => { const e = m.envelope || {}, h = headers(m.headers); return { key: id + '|' + path + '|' + m.uid, acc: id, path, uid: m.uid, date: +new Date(m.internalDate || e.date || 0), from: addrs(e.from)[0] || { name: '', address: '' }, to: addrs(e.to), replyTo: addrs(e.replyTo)[0] || null, subject: e.subject || '', seen: m.flags.has('\\Seen'), star: m.flags.has('\\Flagged'), answered: m.flags.has('\\Answered'), files: names(m.bodyStructure), auth: h['authentication-results'] || '', bulk: !!h['list-unsubscribe'], mid: ids(e.messageId)[0] || '', refs: [...new Set([...ids(h.references), ...ids(e.inReplyTo)])], size: m.size || 0 }; };
  const Q = { uid: true, flags: true, envelope: true, internalDate: true, size: true, bodyStructure: true, headers: ['authentication-results', 'list-unsubscribe', 'references'] };
  async function refresh(path, more) {
    const fresh = await lock(path, async (c, box) => {
      const old = boxes.get(path), same = old && String(old.valid) === String(box.uidValidity), b = same ? old : { list: [], valid: box.uidValidity, want: 60 }; if (more) b.want += 60; b.total = box.exists; b.stale = false; boxes.set(path, b); const had = new Set(b.list.map((m) => m.uid)), list = [], first = !same;
      if (box.exists) for await (const m of c.fetch(`${Math.max(1, box.exists - b.want + 1)}:*`, Q)) list.push(row(path, m)); const keep = new Map(b.list.map((m) => [m.uid, m])); b.list = list.map((m) => Object.assign(keep.get(m.uid) || {}, m)).sort((x, y) => y.date - x.date || y.uid - x.uid); const top = Math.max(0, ...had); return first || more ? [] : b.list.filter((m) => m.uid > top && !m.seen);
    }); onChange(); if (fresh.length && path === 'INBOX') onNew(fresh); return boxes.get(path);
  }
  const find = (path, uid) => { const b = boxes.get(path); return b && b.list.find((m) => m.uid === uid); };
  async function body(path, uid) { const k = path + '|' + uid; if (bodies.has(k)) return bodies.get(k); const raw = await lock(path, async (c) => { const m = await c.fetchOne(String(uid), { source: { maxLength: 40e6 } }, { uid: true }); return m && m.source; }); if (!raw) throw new Error('brak'); const p = await parse(raw); bodies.set(k, p); let sum = 0; for (const [x, v] of [...bodies].reverse()) { sum += v.files.reduce((n, f) => n + f.data.length, v.html.length); if (sum > 80e6 || bodies.size > 60) bodies.delete(x); } return p; }
  /* Początek treści do oceny, bez pobierania dużych załączników. */
  const peek = (path, uid) => (bodies.has(path + '|' + uid) ? body(path, uid) : lock(path, async (c) => { const m = await c.fetchOne(String(uid), { source: { maxLength: 200000 } }, { uid: true }); return m && m.source ? parse(m.source) : null; }));
  const flag = async (path, uids, f, on) => { await lock(path, (c) => c[on ? 'messageFlagsAdd' : 'messageFlagsRemove'](uids.join(','), [f], { uid: true })); for (const u of uids) { const m = find(path, u); if (m) { if (f === '\\Seen') m.seen = on; if (f === '\\Flagged') m.star = on; if (f === '\\Answered') m.answered = on; } } onChange(); };
  const pathOf = (use) => (folders.find((f) => f.use === use) || {}).path;
  async function move(path, uids, use) { let to = pathOf(use); if (use === 'inbox') to = 'INBOX'; if (!to) { const n = { junk: 'Spam', trash: 'Trash', archive: 'Archive' }[use]; await lock(path, (c) => c.mailboxCreate(n)); folders.push({ path: n, name: n, use }); to = n; } if (to === path) { if (use !== 'trash') return; await lock(path, (c) => c.messageDelete(uids.join(','), { uid: true })); } else await lock(path, (c) => c.messageMove(uids.join(','), to, { uid: true })); const b = boxes.get(path); if (b) b.list = b.list.filter((m) => !uids.includes(m.uid)); boxes.delete(to); onChange(); }
  const rcpt = (m) => new Composer({ to: m.to, cc: m.cc || undefined, bcc: m.bcc || undefined, text: '' }).compile().getEnvelope().to.length;
  async function send(m) {
    const mail = { from: { name: config.name || '', address: config.email }, to: m.to, cc: m.cc || undefined, bcc: m.bcc || undefined, subject: m.subject, text: m.text, attachments: m.files, inReplyTo: m.inReplyTo || undefined, references: m.references || undefined, xMailer: false }, t = smtp();
    const node = new Composer(mail).compile(), raw = await node.build(), env = node.getEnvelope(); if (!env.to.length) throw new Error('adres'); try { await t.sendMail({ envelope: env, raw }); } catch (e) { throw Object.assign(new Error(nice(e)), { why: nice(e), early: unsent(e) }); } finally { t.close(); }
    const sent = pathOf('sent'); if (sent && !/gmail|outlook|office365/.test(config.smtp.host)) { node.keepBcc = true; try { await lock(sent, (c) => c.append(sent, raw, ['\\Seen'])); } catch { /* wysłane, tylko bez kopii */ } }
    const b = boxes.get(sent); if (b) b.stale = true; // przy najbliższym otwarciu pobrać od nowa
  }
  async function search(path, q) { return lock(path, async (c) => { const u = (await c.search({ or: [{ subject: q }, { from: q }, { body: q }] }, { uid: true })) || [], out = []; if (u.length) for await (const m of c.fetch(u.slice(-100).join(','), Q, { uid: true })) out.push(row(path, m)); return out.sort((a, b) => b.date - a.date); }); }
  /* Sprawdza oba serwery przed zapisaniem konta. Gdy port nie działa, próbuje drugiego (też szyfrowanego) i zwraca ustawienia, które zadziałały. */
  async function check() {
    const once = async (srv) => { const w = watch(), c = dial({ ...imapOpts(srv), connectionTimeout: 12000, logger: w.logger }, srv.simple); c.on('error', () => {}); try { await c.connect(); await c.logout().catch(() => {}); } catch (e) { e.at = w.at; throw e; } finally { c.close(); } };
    const tryImap = async (srv) => { // serwer odebrał połączenie i sam je przerwał: jeszcze raz, prościej
      try { await once(srv); } catch (e) { if (srv.simple || nice(e) !== 'net' || cause(e) !== 'cut' || !e.at.hello) throw e; await new Promise((r) => setTimeout(r, 1500)); srv.simple = true; try { await once(srv); } catch (e2) { delete srv.simple; throw nice(e2) === 'auth' ? e2 : e; } }
    };
    const trySmtp = async (srv) => { const t = smtp(srv); try { await t.verify(); } finally { t.close(); } };
    const one = async (srv, f) => {
      try { await f(srv); return srv; } catch (e) {
        const w = nice(e), alt = w === 'net' && cause(e) !== 'dns' && !(e.at && e.at.hello) && other(srv);
        if (alt) { const s2 = { ...srv, ...alt }; delete s2.alt; try { await f(s2); return s2; } catch (e2) { const w2 = nice(e2); if (w2 === 'auth') throw Object.assign(new Error(w2), { why: w2 }); } }
        throw Object.assign(new Error(w), { why: w }, w === 'net' ? { cause: e.at && e.at.hello && cause(e) === 'cut' && (e.at.in || /^(AUTHENTICATE|LOGIN)$/.test(e.at.cmd)) ? 'login' : cause(e), where: srv.host + ':' + srv.port, code: [e.code, e.at && (e.at.hello ? (e.at.in ? 'OK, ' : '') + e.at.cmd : ''), e.reason].filter(Boolean).join(', ').slice(0, 160) } : {});
      }
    };
    return { imap: await one(config.imap, tryImap), smtp: await one(config.smtp, trySmtp) };
  }
  async function stop() { stopped = true; clearTimeout(timer); clearTimeout(idleT); const c = client; client = null; if (c) await Promise.race([c.logout().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]).then(() => c.close()); }
  return { id, config, start, stop, refresh, body, peek, flag, move, send, rcpt, search, check, find, pathOf, retry: () => { clearTimeout(timer); delay = 2000; return start().catch(() => {}); }, box: (p) => boxes.get(p), info: () => ({ id, email: config.email, name: config.name || '', state, error, folders }) };
};
