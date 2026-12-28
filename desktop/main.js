'use strict';
// Bezpieczna Poczta by Paker – program na Windows i Linuksa (Electron). Łączy się tylko z serwerami poczty użytkownika; wiadomości ocenia na komputerze.
const { app, BrowserWindow, Menu, Notification, dialog, ipcMain, net, protocol, safeStorage, session, shell } = require('electron');
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { pathToFileURL } = require('url');
const I18N = require('./ui/i18n'), G = require('./lib/guard'), { scan, RISKY } = require('./lib/scan'), Providers = require('./lib/providers'), Account = require('./lib/account');
if (['remote-debugging-port', 'remote-debugging-pipe', 'remote-debugging-address', 'remote-allow-origins', 'inspect', 'inspect-brk', 'load-extension', 'disable-web-security'].some((x) => app.commandLine.hasSwitch(x))) { console.error('Niedozwolony przełącznik'); process.exit(3); } // nikt nie odczyta poczty przez port debugowania
const TEST = process.env.PAKER_TEST_DIR; if (TEST) { app.setPath('userData', TEST); app.setPath('desktop', TEST); }
app.commandLine.appendSwitch('dns-prefetch-disable');
protocol.registerSchemesAsPrivileged([{ scheme: 'wiadomosc', privileges: { standard: true, secure: true } }]);
const UI = pathToFileURL(path.join(__dirname, 'ui', 'index.html')).href, REPO = 'jkusa87-art/Mail-by-Paker';
const store = require('./lib/store')(app.getPath('userData')), saveDir = require('./lib/paker-folder')('Poczta', 'Mail');
const cfg = store.get('settings', {}), saved = store.get('accounts', []), learned = store.get('spam', {}), last = store.get('last', {});
for (const [k, v] of Object.entries({ images: false, notify: true, spam: true, safe: [], known: [] })) if (typeof cfg[k] !== typeof v) cfg[k] = v;
const spam = require('./lib/spam')(learned), accounts = new Map(), verdicts = new Map(), deep = new Set(), files = new Map(), asks = new Map(), secrets = new Map();
let win = null, lang = 'en', shown = null, nextAsk = 1, updateTo = '', quitting = false, lastSearch = [];
const T = (k, v) => I18N.t(lang, k, v), send = (n, d) => { if (win && !win.isDestroyed()) win.webContents.send('ui', n, d); }, say = (t) => send('toast', t);
const ask = (o) => new Promise((done) => { const id = nextAsk++; asks.set(id, done); send('ask', { id, ...o }); });

/* ───── listy ostrzeżeń: CERT Polska i HaGeZi ───── */
const LISTS = [['cert', 'https://hole.cert.pl/domains/v2/domains.txt', 100, 1], ['t0', 'https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/tif.mini-onlydomains.txt', 1000, 12], ['t1', 'https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/fake-onlydomains.txt', 1000, 12]], lists = { cert: new Set(), threats: new Set() };
const gfile = (n) => path.join(app.getPath('userData'), 'guard', n + '.txt'), readSet = (n) => { try { return fs.readFileSync(gfile(n), 'utf8').split(/\r?\n/).map((x) => x.trim().toLowerCase()).filter((x) => x && x[0] !== '#' && /^[a-z0-9.-]+$/.test(x)); } catch { return []; } };
const loadLists = () => { lists.cert = new Set(readSet('cert')); lists.threats = new Set([...readSet('t0'), ...readSet('t1')]); };
async function fetchText(u) { const r = await net.fetch(u, { signal: AbortSignal.timeout(60000), credentials: 'omit', cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }
async function refreshLists() { fs.mkdirSync(path.dirname(gfile('x')), { recursive: true }); let got = 0; for (const [n, u, min, hours] of LISTS) { try { if (Date.now() - fs.statSync(gfile(n)).mtimeMs < hours * 3600e3) continue; } catch { /* brak */ } try { const s = await fetchText(u); if (s.split('\n').length < min) throw new Error('za krótka'); fs.writeFileSync(gfile(n), s); got++; } catch (e) { console.warn('Lista', n, e.message); } } if (got) { loadLists(); deep.clear(); judgeSoon(); } }

/* ───── konta ───── */
const canKeep = () => !!TEST || (safeStorage.isEncryptionAvailable() && (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text'));
const secretOf = (c) => { if (secrets.has(c.id)) return secrets.get(c.id); try { return c.secret ? safeStorage.decryptString(Buffer.from(c.secret, 'base64')) : ''; } catch { return ''; } };
const keep = (c, pass) => { secrets.set(c.id, pass); if (canKeep() && safeStorage.isEncryptionAvailable()) c.secret = safeStorage.encryptString(pass).toString('base64'); else delete c.secret; };
function launch(c) {
  const a = Account({ config: c, secret: () => secretOf(c), test: !!TEST, onChange: () => { judgeSoon(); push(); }, onState: () => push(), onNew: (l) => arrived(a, l) }); accounts.set(c.id, a); if (secretOf(c)) a.start().catch(() => {}); else a.missing = true; return a;
}
/* najnowsza znana wiadomość: po starcie w tle wiadomo, które są nowe */
function noteTop(a) { const b = a.box('INBOX'); if (!b || !b.list.length) return; const uid = Math.max(...b.list.map((m) => m.uid)), was = last[a.id]; if (!was || was.uid !== uid || was.valid !== String(b.valid)) { last[a.id] = { uid, valid: String(b.valid) }; store.save('last'); } }
async function arrived(a, l) { noteTop(a); for (const m of l.slice(0, 5)) await judge(m).catch(() => {}); push(); const ok = l.filter((m) => !hidden(m)); if (!ok.length || !cfg.notify || (win && win.isFocused()) || !Notification.isSupported()) return; const m = ok[0], n = new Notification({ title: ok.length > 1 ? T('Nowe wiadomości: {n}', { n: ok.length }) : m.from.name || m.from.address, body: ok.length > 1 ? a.config.email : m.subject }); globalThis.PakerNoteKey = m.key; n.on('click', () => { win.show(); win.focus(); send('open', m.key); }); n.show(); }

/* ───── ocena ───── */
const KEYSAFE = (m) => m.acc + '|' + (m.from.address || '') + '|' + m.subject + '|' + m.date;
const verdict = (m) => (cfg.safe.includes(KEYSAFE(m)) ? { level: 0, why: [] } : verdicts.get(m.key) || { level: 0, why: [] }), hidden = (m) => { const v = verdict(m); return v.level === 2 || !!v.spam; };
function rate(m, b) { const known = cfg.known.includes(String(m.from.address).toLowerCase()), v = scan(b ? { ...m, text: b.text, links: b.links, files: b.files.length ? [...new Set([...m.files, ...b.files.filter((f) => !f.inline || !/^image\//.test(f.type)).map((f) => f.name)])] : m.files, auth: m.auth || b.auth } : m, lists); if (known && v.level === 1 && !v.why.some(([k, n]) => k === 'scam' && /^(blik|code|money|family)$/.test(n))) v.level = 0; if (cfg.spam && b && !known && !v.level && spam.score({ ...m, text: b.text }) > 0.97) { v.spam = true; v.why = [['spam', '']]; } verdicts.set(m.key, v); return v; }
async function judge(m) { if (deep.has(m.key)) return; deep.add(m.key); const a = accounts.get(m.acc); try { const b = a && (await a.peek(m.path, m.uid)); rate(m, b); } catch { deep.delete(m.key); } }
let judging = false, judgeT = 0; const judgeSoon = () => { clearTimeout(judgeT); judgeT = setTimeout(judgeAll, 300); };
async function judgeAll() { if (judging) return; judging = true; try { for (const a of accounts.values()) { const b = a.box('INBOX'); if (!b) continue; for (const m of b.list) if (!verdicts.has(m.key)) rate(m); push(); let n = 0; for (const m of b.list.slice(0, 60)) if (!deep.has(m.key)) { await judge(m); if (!deep.has(m.key)) break; if (++n % 8 === 0) push(); } if (n) push(); } } finally { judging = false; } }

/* ───── widok ───── */
const row = (m) => { const v = verdict(m); return { key: m.key, acc: m.acc, path: m.path, uid: m.uid, date: m.date, from: m.from, to: m.to, subject: m.subject, seen: m.seen, star: m.star, answered: m.answered, clip: m.files.length > 0, level: v.level, spam: !!v.spam }; };
const inbox = () => [...accounts.values()].flatMap((a) => (a.box('INBOX') || { list: [] }).list);
function view(v) { if (v === 'search') return { list: lastSearch.map(row) }; if (v === 'all' || v === 'sus') return { list: inbox().filter((m) => hidden(m) === (v === 'sus')).sort((x, y) => y.date - x.date).map(row), more: v === 'all' && [...accounts.values()].some((a) => { const b = a.box('INBOX'); return b && b.list.length < b.total; }) }; const [id, ...p] = v.split('|'), a = accounts.get(id), b = a && a.box(p.join('|')); return b ? { list: b.list.filter((m) => p.join('|') !== 'INBOX' || !hidden(m)).map(row), more: b.list.length < b.total } : { list: null }; }
let current = 'all', pushT = 0; const push = () => { if (!pushT) pushT = setTimeout(() => { pushT = 0; send('state', state()); }, 60); };
function state() { const all = inbox(), un = (l) => l.filter((m) => !m.seen).length; return { accounts: [...accounts.values()].map((a) => ({ ...a.info(), ...(a.missing ? { state: 'auth', error: 'auth' } : {}), unread: un(all.filter((m) => m.acc === a.id && !hidden(m))) })), unread: un(all.filter((m) => !hidden(m))), sus: all.filter(hidden).length, current, view: view(current) }; }
const byKey = (k) => { const [id, ...r] = String(k).split('|'), uid = +r.pop(), a = accounts.get(id), m = a && (a.find(r.join('|'), uid) || lastSearch.find((x) => x.key === k)); return m ? { a, m } : null; };
const group = (keys) => { const g = new Map(); for (const k of keys.slice(0, 500)) { const x = byKey(k); if (x) { const id = x.a.id + '|' + x.m.path; if (!g.has(id)) g.set(id, { a: x.a, path: x.m.path, list: [] }); g.get(id).list.push(x.m); } } return [...g.values()]; };
const FRAME = '<style>html{background:#fff;color:#18233a;font:15px/1.5 "Segoe UI",system-ui,sans-serif;overflow-wrap:anywhere}body{margin:0;padding:14px 16px}img{max-width:100%;height:auto}pre{white-space:pre-wrap;font:inherit;margin:0}</style>', html = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const linkify = (s) => s.split(/(https?:\/\/[^\s<>"]+)/).map((x, i) => (i % 2 ? `<a href="${html(x)}">${html(x)}</a>` : html(x))).join('');
function serve(req) { // treść wiadomości: bez skryptów, formularzy i obrazków z internetu (chyba że użytkownik pozwoli)
  const u = new URL(req.url.replace(/^wiadomosc:/, 'https:')), [, token, kind, n] = u.pathname.split('/'); if (!shown || token !== shown.token) return new Response('', { status: 404 });
  if (kind === 'cid') { const f = shown.body.files[+n]; return f && /^image\/(png|jpe?g|gif|webp|bmp)$/i.test(f.type) ? new Response(f.data, { headers: { 'content-type': f.type, 'x-content-type-options': 'nosniff' } }) : new Response('', { status: 404 }); }
  const b = shown.body, page = b.html ? b.html.replace(/<(link|base|meta)\b[^>]*>/gi, '').replace(/(["'(\s=])cid:([^"')\s>]+)/gi, (m, q, c) => { let id = c; try { id = decodeURIComponent(c); } catch { /* bez zmian */ } const f = b.files.find((x) => x.cid === id); return f ? `${q}wiadomosc://w/${token}/cid/${f.i}` : m; }) : '<pre>' + linkify(b.text) + '</pre>';
  return new Response('<!doctype html><meta charset="utf-8">' + FRAME + page, { headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': `sandbox allow-popups; default-src 'none'; img-src data: wiadomosc: ${shown.images ? 'https: http:' : ''}; style-src 'unsafe-inline'; font-src data:; form-action 'none'; base-uri 'none'`, 'referrer-policy': 'no-referrer' } });
}
const cut = (h) => (h.length > 60 ? '…' + h.slice(-60) : h);
async function openLink(u) {
  if (/^mailto:/i.test(u)) { try { const x = new URL(u); send('compose', { to: decodeURIComponent(x.pathname), subject: x.searchParams.get('subject') || '', text: x.searchParams.get('body') || '' }); } catch { /* zły adres */ } return; }
  let h; try { const x = new URL(u); if (!/^https?:$/.test(x.protocol)) return; h = x.hostname; } catch { return; } if (h === 'pakersoft.com' || u.startsWith('https://github.com/jkusa87-art/')) return void shell.openExternal(u);
  const v = shown ? verdict(shown.m) : { level: 0, why: [] }, bad = scan({ from: {}, links: [{ href: u, text: '' }] }, lists).level === 2 || v.level === 2;
  if ((bad || v.level) && !(await ask({ text: T(bad ? 'Ten link może prowadzić do oszustów. Nie podawaj tam haseł, kodów BLIK ani danych karty.' : 'Sprawdź adres, zanim otworzysz ten link.') + '\n\n' + cut(h), yes: T(bad ? 'Otwórz mimo to' : 'Otwórz'), no: T('Anuluj') }))) return; shell.openExternal(u).catch(() => {});
}
function freeName(dir, name) { const p = path.parse(name.replace(/^\.+/, '_')); let f = path.join(dir, p.base), n = 2; while (fs.existsSync(f)) f = path.join(dir, `${p.name} (${n++})${p.ext}`); return f; }
/* Brak połączenia opisujemy dokładnie: który serwer, na którym porcie i co zwykle jest przyczyną. */
const WHY = { login: 'Serwer odpowiada, ale rozłącza się przy logowaniu. Zwykle oznacza to, że na stronie skrzynki wyłączony jest dostęp dla programów pocztowych albo serwer na chwilę zablokował logowanie po kilku próbach. Włącz dostęp i spróbuj ponownie za kilkanaście minut.', dns: 'Nie znaleziono tego serwera. Sprawdź internet i nazwę serwera.', silent: 'Serwer nie odpowiada. Połączenie może blokować antywirus, zapora, VPN albo router.', cut: 'Połączenie zostało nagle przerwane. Zwykle robi to antywirus, zapora albo VPN. Jeśli to nie to, sprawdź, czy w ustawieniach skrzynki na stronie jest włączony dostęp przez IMAP.' };
const human = (e) => (e.why === 'net' && WHY[e.cause] ? T('Brak połączenia z serwerem poczty.') + ' ' + T(WHY[e.cause]) + ` (${e.where}${e.code ? ', ' + e.code : ''})` : plain(e));
const plain = (e) => ({ auth: T('Serwer odrzucił hasło. Sprawdź je i ustawienia skrzynki.'), net: T('Brak połączenia z serwerem poczty.'), cert: T('Certyfikat serwera jest nieprawidłowy. Nie wysłaliśmy hasła.') })[e.why || e.message] || String(e.message || e).slice(0, 200);
const num = (x, d) => (Number.isInteger(+x) && +x > 0 && +x < 65536 ? +x : d), hostOk = (h) => (/^[a-z0-9.-]{1,253}$/i.test(h || '') ? h.toLowerCase() : '');

const COMMANDS = {
  hello: (l) => { COMMANDS.lang(l); send('state', state()); return { cfg: pub(), update: updateTo, version: app.getVersion(), keep: canKeep() }; }, lang: (l) => { if (I18N.CODES.includes(l)) lang = l; if (win) win.setTitle(I18N.APP[lang]); }, state: () => state(),
  view: (v) => { current = String(v); if (current.includes('|')) { const [id, ...p] = current.split('|'), a = accounts.get(id); if (a && !a.box(p.join('|'))) a.refresh(p.join('|')).then(push, (e) => { say(human(e)); push(); }); } push(); },
  refresh: async () => { const l = current.includes('|') ? [accounts.get(current.split('|')[0])] : [...accounts.values()]; await Promise.all(l.filter(Boolean).map((a) => (a.info().state === 'ok' ? a.refresh(current.includes('|') ? current.split('|').slice(1).join('|') : 'INBOX') : a.retry()).catch((e) => say(human(e))))); push(); },
  more: async () => { const v = current, l = v === 'all' ? [...accounts.values()].map((a) => [a, 'INBOX']) : [[accounts.get(v.split('|')[0]), v.split('|').slice(1).join('|')]]; await Promise.all(l.filter(([a]) => a).map(([a, p]) => a.refresh(p, true).catch((e) => say(human(e))))); push(); },
  find: async (q) => { q = String(q || '').trim().slice(0, 200); if (!q) { current = 'all'; return push(); } const r = await Promise.all([...accounts.values()].map((a) => a.search('INBOX', q).catch(() => []))); lastSearch = r.flat().sort((a, b) => b.date - a.date); for (const m of lastSearch) if (!verdicts.has(m.key)) rate(m); current = 'search'; push(); },
  lookup: async (email) => { if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) return null; const r = await Providers.find(email.trim(), fetchText); return r; },
  add: async (o) => {
    const email = String(o.email || '').trim(), pass = String(o.pass || ''), imap = { host: hostOk(o.imap && o.imap.host), port: num(o.imap && o.imap.port, 993), user: String((o.imap && o.imap.user) || '') }, smtp = { host: hostOk(o.smtp && o.smtp.host), port: num(o.smtp && o.smtp.port, 465), user: String((o.smtp && o.smtp.user) || '') }; if (!pass || !imap.host || !smtp.host) return { error: T('Uzupełnij wszystkie pola.') };
    imap.secure = imap.port !== 143; smtp.secure = smtp.port === 465; if (TEST) { imap.secure = false; smtp.secure = false; } const old = saved.find((x) => x.email.toLowerCase() === email.toLowerCase()), c = { id: old ? old.id : crypto.randomBytes(6).toString('hex'), email, name: String(o.name || '').slice(0, 100), imap, smtp };
    try { await Account({ config: c, secret: () => pass, test: !!TEST, onChange() {}, onNew() {}, onState() {} }).check().then((r) => Object.assign(c, r)); } catch (e) { return { error: human(e), why: e.why }; }
    if (old) { const a = accounts.get(old.id); if (a) await a.stop(); saved.splice(saved.indexOf(old), 1, c); } else saved.push(c); keep(c, pass); store.save('accounts'); store.flushAll(); launch(c); push(); return { ok: true };
  },
  remove: async (id) => { const c = saved.find((x) => x.id === id); if (!c || !(await ask({ text: T('Usunąć konto {n} z programu? Wiadomości na serwerze zostaną.', { n: c.email }), yes: T('Usuń'), no: T('Anuluj') }))) return; const a = accounts.get(id); if (a) await a.stop(); accounts.delete(id); secrets.delete(id); saved.splice(saved.indexOf(c), 1); store.save('accounts'); current = 'all'; push(); },
  open: async (k) => {
    const x = byKey(k); if (!x) return null; let b; try { b = await x.a.body(x.m.path, x.m.uid); } catch (e) { return { error: human(e) }; } const v = x.m.path === 'INBOX' || !/^(sent|drafts)$/.test((x.a.info().folders.find((f) => f.path === x.m.path) || {}).use) ? (rate(x.m, b), deep.add(x.m.key), verdict(x.m)) : { level: 0, why: [] };
    shown = { token: crypto.randomBytes(12).toString('hex'), m: x.m, body: b, images: cfg.images && !v.level && !v.spam }; if (!x.m.seen) x.a.flag(x.m.path, [x.m.uid], '\\Seen', true).catch(() => {}); push();
    return { key: k, url: 'wiadomosc://w/' + shown.token, from: x.m.from, to: b.to, cc: b.cc, replyTo: b.replyTo, subject: x.m.subject, date: x.m.date, text: b.text.slice(0, 60000), messageId: b.messageId, references: b.references, level: v.level, spam: !!v.spam, why: v.why, star: x.m.star, me: x.a.config.email, remote: /(src|background)\s*=\s*["']?\s*https?:|url\(\s*["']?https?:/i.test(b.html), images: shown.images, use: (x.a.info().folders.find((f) => f.path === x.m.path) || {}).use || '', files: b.files.filter((f) => !(f.inline && f.cid && b.html.includes(f.cid))).map((f) => ({ i: f.i, name: f.name, size: f.data.length, risky: RISKY.test(f.name) || G.disguised(f.name) })) };
  },
  images: () => { if (!shown) return ''; shown.images = true; shown.token = crypto.randomBytes(12).toString('hex'); return 'wiadomosc://w/' + shown.token; }, closed: () => { shown = null; },
  flag: async (keys, f, on) => { const F = { seen: '\\Seen', star: '\\Flagged' }[f]; if (F) for (const g of group(keys)) await g.a.flag(g.path, g.list.map((m) => m.uid), F, !!on).catch((e) => say(human(e))); },
  move: async (keys, use) => { if (!['trash', 'junk', 'archive', 'inbox'].includes(use)) return; for (const g of group(keys)) { if (use === 'trash' && g.path === g.a.pathOf('trash') && !(await ask({ text: T('Usunąć na zawsze? Tego nie można cofnąć.'), yes: T('Usuń'), no: T('Anuluj') }))) continue; if (use === 'junk' || (use === 'inbox' && g.path === g.a.pathOf('junk'))) for (const m of g.list) { const b = await g.a.peek(g.path, m.uid).catch(() => null); spam.learn({ ...m, text: b ? b.text : '' }, use === 'junk'); store.save('spam'); } await g.a.move(g.path, g.list.map((m) => m.uid), use).then(() => say(T('Gotowe')), (e) => say(human(e))); } if (current === 'search') lastSearch = lastSearch.filter((m) => !keys.includes(m.key)); push(); },
  safe: async (keys) => { for (const g of group(keys)) for (const m of g.list) { cfg.safe.push(KEYSAFE(m)); const b = await g.a.peek(g.path, m.uid).catch(() => null); spam.learn({ ...m, text: b ? b.text : '' }, false); } cfg.safe = [...new Set(cfg.safe)].slice(-3000); store.save('settings'); store.save('spam'); push(); },
  pick: async () => { const r = TEST ? { filePaths: [path.join(TEST, 'zalacznik.txt')] } : await dialog.showOpenDialog(win, { properties: ['openFile', 'multiSelections'] }); return r.filePaths.map((f) => { const id = crypto.randomUUID(), size = fs.statSync(f).size; files.set(id, { filename: path.basename(f), path: f }); return { id, name: path.basename(f), size }; }); },
  forward: () => (shown ? shown.body.files.filter((f) => !f.inline).map((f) => { const id = crypto.randomUUID(); files.set(id, { filename: f.name, content: f.data }); return { id, name: f.name, size: f.data.length }; }) : []),
  send: async (o) => {
    const a = accounts.get(o.acc); if (!a) return { error: T('Najpierw dodaj konto.') }; const s = (x) => String(x || '').replace(/[\r\n]+/g, ' ').slice(0, 20000), all = [o.to, o.cc, o.bcc].map(s).join(','); if (!/[^\s@,;<]+@[^\s@,;>]+\.[^\s@,;>]+/.test(all)) return { error: T('Wpisz adres odbiorcy.') };
    const list = (o.files || []).map((id) => files.get(id)).filter(Boolean).map((f) => (f.path ? { filename: f.filename, content: fs.readFileSync(f.path) } : f)), fix = (x) => s(x).replace(/;/g, ','); if (list.reduce((n, f) => n + f.content.length, 0) > 25e6) return { error: T('Załączniki są za duże. Większość skrzynek przyjmuje do 25 MB.') };
    try { await a.send({ to: fix(o.to), cc: fix(o.cc), bcc: fix(o.bcc), subject: s(o.subject), text: String(o.text || ''), files: list, inReplyTo: s(o.inReplyTo), references: s(o.references) }); } catch (e) { return { error: e.message === 'adres' ? T('Wpisz adres odbiorcy.') : human(e) }; }
    (o.files || []).forEach((id) => files.delete(id)); for (const x of all.toLowerCase().match(/[^\s@,;<>"]+@[^\s@,;<>"]+/g) || []) if (!cfg.known.includes(x)) cfg.known.push(x); cfg.known = cfg.known.slice(-3000); store.save('settings'); if (o.reply) { const x = byKey(o.reply); if (x) x.a.flag(x.m.path, [x.m.uid], '\\Answered', true).catch(() => {}); } say(T('Wysłano')); push(); return { ok: true };
  },
  save: async (i) => { const f = shown && shown.body.files[i]; if (!f) return; const bad = RISKY.test(f.name) || G.disguised(f.name), v = verdict(shown.m); if ((bad || v.level === 2) && !(await ask({ text: f.name + '\n\n' + T('Ten plik może uruchomić program i ukraść hasła. Zapisz go tylko, jeśli ufasz nadawcy i spodziewałeś się tego pliku.'), yes: T('Zapisz mimo to'), no: T('Anuluj') }))) return; const p = freeName(saveDir(), f.name); fs.writeFileSync(p, f.data); if (process.platform === 'win32') try { fs.writeFileSync(p + ':Zone.Identifier', '[ZoneTransfer]\r\nZoneId=3\r\n'); } catch { /* dysk bez NTFS */ } say(T('Zapisano: {n}', { n: path.basename(p) })); if (!TEST) shell.showItemInFolder(p); },
  answer: (id, v) => { const f = asks.get(id); if (f) { asks.delete(id); f(v === true); } }, link: (u) => openLink(String(u)), cfg: (k, v) => { if (['images', 'notify', 'spam'].includes(k) && typeof v === 'boolean') { cfg[k] = v; store.save('settings'); if (k === 'spam') { verdicts.clear(); deep.clear(); judgeSoon(); } } return pub(); },
};
const pub = () => ({ images: cfg.images, notify: cfg.notify, spam: cfg.spam });
ipcMain.handle('ui', (e, cmd, ...a) => (win && e.sender === win.webContents && e.senderFrame === e.sender.mainFrame && e.senderFrame.url.split(/[?#]/)[0] === UI && Object.hasOwn(COMMANDS, cmd) ? COMMANDS[cmd](...a) : null));
function createWindow() {
  win = new BrowserWindow({ width: 1240, height: 800, minWidth: 420, minHeight: 420, title: I18N.APP[lang], icon: path.join(__dirname, 'build', 'icon.png'), autoHideMenuBar: true, backgroundColor: '#eef1f6', webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true } });
  const c = win.webContents; win.on('page-title-updated', (e) => e.preventDefault());
  c.setWindowOpenHandler(({ url }) => { openLink(url); return { action: 'deny' }; }); c.on('will-navigate', (e) => { if (e.url.split(/[?#]/)[0] !== UI) e.preventDefault(); });
  c.on('will-frame-navigate', (e) => { if (e.isMainFrame || /^(wiadomosc:|https:\/\/pakersoft\.com\/pomoc\/)/.test(e.url)) return; // treść wiadomości i instrukcja „Jak to działa”
    e.preventDefault(); openLink(e.url); }); c.on('update-target-url', (e, u) => send('hover', /^(https?|mailto):/i.test(u) ? u.slice(0, 300) : ''));
  c.on('context-menu', (e, p) => { const m = []; for (const s of p.dictionarySuggestions || []) m.push({ label: s, click: () => c.replaceMisspelling(s) }); if (p.isEditable) m.push({ label: T('Wytnij'), role: 'cut', enabled: p.editFlags.canCut }); if (p.isEditable || p.selectionText) m.push({ label: T('Kopiuj'), role: 'copy', enabled: p.editFlags.canCopy }); if (p.isEditable) m.push({ label: T('Wklej'), role: 'paste' }); if (m.length) Menu.buildFromTemplate(m).popup({ window: win }); });
  win.on('closed', () => { win = null; }); win.loadURL(UI);
}
const mailto = (argv) => { const u = argv.slice(1).find((x) => /^mailto:/i.test(x)); if (u) setTimeout(() => openLink(u), 800); };
async function checkUpdate() { try { const v = JSON.parse(await fetchText(`https://api.github.com/repos/${REPO}/releases/latest`)).tag_name.replace(/^v/, ''), n = (s) => s.split('.').reduce((a, x) => a * 1000 + (+x || 0), 0); if (/^\d+\.\d+\.\d+$/.test(v) && n(v) > n(app.getVersion())) { updateTo = v; send('update', v); } } catch { /* bez sieci */ } }
if (!app.requestSingleInstanceLock()) app.quit();
else {
  Menu.setApplicationMenu(null); app.on('second-instance', (e, argv) => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } mailto(argv); }); app.on('window-all-closed', () => app.quit());
  app.on('before-quit', (e) => { store.flushAll(); if (quitting) return; quitting = true; e.preventDefault(); Promise.all([...accounts.values()].map((a) => a.stop())).finally(() => app.quit()); });
  app.whenReady().then(() => {
    lang = I18N.code(app.getLocale()); protocol.handle('wiadomosc', serve); session.defaultSession.setPermissionRequestHandler((wc, p, cb) => cb(false)); session.defaultSession.setPermissionCheckHandler(() => false);
    loadLists(); createWindow(); for (const c of saved) launch(c); mailto(process.argv);
    if (!process.env.PAKER_TEST_OFFLINE) { setTimeout(refreshLists, 1500); setInterval(refreshLists, 3600e3); setTimeout(checkUpdate, 8000); setInterval(checkUpdate, 12 * 3600e3); } setInterval(() => { for (const a of accounts.values()) if (a.info().state === 'ok') a.refresh('INBOX').catch(() => {}); }, 3 * 60e3);
  });
}
module.exports = { last, arrived, noteTop, flush: () => store.flushAll(), accounts, lists, cfg, state, window: () => win, shown: () => shown, openLink };
