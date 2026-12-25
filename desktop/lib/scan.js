'use strict';
/* Ocena wiadomości na komputerze użytkownika: nadawca, linki, załączniki i treść. Nic nie jest nigdzie wysyłane.
   Wynik: { level: 0 zwykła | 1 ostrożnie | 2 podejrzana, why: [[powód, nazwa]] } */
const G = require('./guard'), S = require('./oszustwa');
const FREE = /^(gmail\.com|googlemail\.com|outlook\.(com|pl)|hotmail\.com|live\.com|yahoo\.\w+|wp\.pl|o2\.pl|tlen\.pl|onet\.(pl|eu)|op\.pl|vp\.pl|interia\.(pl|eu)|gazeta\.pl|icloud\.com|proton(mail)?\.\w+|gmx\.\w+|mail\.ru|yandex\.\w+|aol\.com)$/;
const host = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.hostname.toLowerCase().replace(/^www\./, '') : ''; } catch { return ''; } };
const has = (set, h) => { if (!set) return false; for (let x = h; x.includes('.'); x = x.slice(x.indexOf('.') + 1)) if (set.has(x)) return true; return false; };
/* Liczy się tylko pierwszy (najwyższy) nagłówek: dopisał go nasz serwer; niższe mógł podrobić nadawca. */
function auth(line) { const s = String(line || '').toLowerCase(), g = (k) => (new RegExp('\\b' + k + '=(\\w+)').exec(s) || [])[1] || ''; return { spf: g('spf'), dkim: g('dkim'), dmarc: g('dmarc') }; }
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function brandIn(text, whole) { return G.BRANDS.find((b) => (b.common || whole ? new RegExp('^\\W*' + esc(b.name) + '(?![\\p{L}])', 'iu') : new RegExp('(?<![\\p{L}])' + esc(b.name) + '(?![\\p{L}])', b.name.length < 4 ? 'u' : 'iu')).test(text)); }
const RISKY = /\.(exe|msi|msix|appx|bat|cmd|com|scr|pif|ps1|vbs|vbe|js|jse|wsf|hta|lnk|reg|jar|apk|iso|img|vhdx?|dll|cpl|one|xll|docm|xlsm|pptm)$/i;
function scan(m, lists = {}) {
  const why = new Map(), add = (lvl, k, n = '') => { const o = why.get(k); if (!o || o[0] < lvl) why.set(k, [lvl, n]); };
  const addr = String((m.from && m.from.address) || '').toLowerCase(), dom = addr.split('@')[1] || '', name = String((m.from && m.from.name) || ''), subject = String(m.subject || ''), text = String(m.text || '').slice(0, 20000), a = auth(m.auth), at = dom ? G.address('https://' + dom) : null;
  const passed = a.dmarc === 'pass' || (!a.dmarc && a.dkim === 'pass'), official = !!(at && at.official) && (passed || !m.auth);
  if (a.dmarc === 'fail') add(at && at.official ? 2 : 1, 'auth', dom); else if (a.spf === 'fail' && a.dkim !== 'pass') add(1, 'auth', dom);
  if (has(lists.cert, dom) || has(lists.threats, dom)) add(2, 'list', dom);
  if (at && at.kind === 'fake') add(2, 'brand', at.name);
  const inName = name.match(/[\w.+-]+@([\w-]+\.)+\w+/); if (inName && inName[0].toLowerCase() !== addr) add(2, 'name', inName[0]); // „pomoc@bank.pl” <ktos@inny.adres>
  const b = !official && brandIn(name); if (b && !b.ok.some((d) => dom === d || dom.endsWith('.' + d))) add(FREE.test(dom) || !passed || (at && at.kind === 'like') ? 2 : 1, 'brand', b.name);
  const rt = String((m.replyTo && m.replyTo.address) || '').toLowerCase().split('@')[1] || ''; if (rt && !m.bulk && G.base(rt) !== G.base(dom) && FREE.test(rt) && !FREE.test(dom)) add(1, 'reply', m.replyTo.address);
  for (const l of (m.links || []).slice(0, 400)) {
    const h = host(l.href); if (!h) continue; if (has(lists.cert, h) || has(lists.threats, h)) { add(2, 'list', h); continue; } const x = G.address(l.href); if (x && x.kind === 'fake') { add(2, 'link', h); continue; }
    if (official) continue; const shown = /^\s*(https?:\/\/)?((?:[\w-]+\.)+[a-z]{2,})(?:[/?#]\S*)?\s*$/i.exec(l.text || ''); if (shown && G.base(shown[2].toLowerCase().replace(/^www\./, '')) !== G.base(h)) { const real = G.address('https://' + shown[2]); if (real && real.official) add(2, 'link', h); else if (!m.bulk) add(1, 'link', h); }
    if (/^\d+\.\d+\.\d+\.\d+$/.test(h) || /(^|\.)xn--/.test(h)) add(1, 'link', h);
  }
  for (const f of m.files || []) { if (RISKY.test(f) || G.disguised(f)) add(2, 'file', f); else if (/\.(html?|shtml|svg)$/i.test(f)) add(1, 'file', f); else if (/\.(zip|rar|7z|ace|gz)$/i.test(f) && /(hasł|password|passwort|kod)\w*[^\n]{0,30}(archiw|plik|zip|rar|:)/i.test(text)) add(2, 'file', f); }
  const all = subject + '\n' + text;
  if (G.invest(all) >= 3 && !official) add(2, 'invest'); if (G.command(text)) add(2, 'command');
  if (/\b(bc1[a-z0-9]{20,}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})\b/.test(text) && /(nagra|kamer|webcam|record|video|wideo|masturb|kontakt)/i.test(text)) add(2, 'extort');
  /* wspólny filtr oszustw Paker: dopłaty do paczek, BLIK i kody, „nowy numer”, wygrane, praca za polubienia i inne */
  const good = (h) => { const x = G.address('https://' + h); return !!(x && x.official); }, hs = (m.links || []).map((l) => host(l.href)).filter(Boolean), away = hs.some((h) => !good(h) && (!passed || FREE.test(dom) || G.base(h) !== G.base(dom))), sc = !official && S.check(all, { trusted: good, link: away });
  if (sc && !why.has(sc.kind)) add(/^(extort|seed|safe|remote)$/.test(sc.kind) || (/^(parcel|job)$/.test(sc.kind) && (!passed || FREE.test(dom))) ? 2 : 1, 'scam', sc.kind);
  if (!sc && !official && away && /(dopłać|dopłat\w+|niedopłat|zaległ\w+ (płatno|należno)|(konto|kont[ao]|dostęp|paczk\w+|przesyłk\w+)[^.\n]{0,60}(zablokowan|zawieszon|wstrzyman|ograniczon|wygaśnie|wygasa)|(zweryfikuj|potwierdź|zaktualizuj)[^.\n]{0,40}(dane|tożsamoś|konto|płatnoś)|verify your (account|identity)|account (has been |is )?(suspended|locked|limited))/i.test(all)) add(1, 'urgent');
  if (!sc && !official && /(podaj|wyślij|prześlij|potrzebuj\w+)[^.\n]{0,40}(kod\w* )?blik|kod blik|pożycz\w*[^.\n]{0,40}(zł|pln|blik)|(nowy|zmian\w+|zmienił\w*)[^.\n]{0,30}(numer\w* (konta|rachunk)|rachun\w+ bankow)/i.test(all)) add(1, 'money');
  const v = [...why.values()].map((x) => x[0]), soft = v.filter((x) => x === 1).length; return { level: v.includes(2) || soft >= 3 ? 2 : soft ? 1 : 0, why: [...why].sort((x, y) => y[1][0] - x[1][0]).map(([k, [, n]]) => [k, n]) };
}
module.exports = { scan, auth, RISKY, FREE };
