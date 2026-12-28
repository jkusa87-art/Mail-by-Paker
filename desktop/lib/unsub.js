'use strict';
/* Wypisanie z listy: nagłówki List-Unsubscribe (RFC 2369) i List-Unsubscribe-Post (RFC 8058). Zwraca { kind: 'post' | 'mail' | 'page', url, to, host } albo null. */
const LOCAL = /^\[|^[\d.]+$|(^|\.)(localhost|local|lan|home|internal|intranet|corp|arpa)$/i; // adresy w sieci domowej: nadawca nie może kazać programowi się z nimi łączyć
function read(head, post, auth, test) {
  const all = [...String(head || '').slice(0, 8000).matchAll(/<\s*([^<>]+?)\s*>/g)].map((m) => m[1].replace(/\s+/g, '')); let web = null, mail = null;
  for (const u of all) {
    let x; try { x = new URL(u); } catch { continue; }
    if (!web && (x.protocol === 'https:' || (test && x.protocol === 'http:')) && !x.username && !x.password && (test || (x.hostname.includes('.') && !LOCAL.test(x.hostname)))) web = x;
    if (!mail && x.protocol === 'mailto:') { let to = ''; try { to = decodeURIComponent(x.pathname); } catch { /* zły adres */ } if (/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(to)) mail = { kind: 'mail', to, subject: (x.searchParams.get('subject') || 'unsubscribe').replace(/[\r\n]+/g, ' ').slice(0, 300), text: (x.searchParams.get('body') || 'unsubscribe').slice(0, 2000) }; }
  }
  const dkim = !/\bdkim=(fail|none|permerror|temperror|neutral|policy)/i.test(auth || '') || /\bdkim=pass/i.test(auth || ''), one = web && /^\s*List-Unsubscribe\s*=\s*One-Click\s*$/i.test(post || '') && dkim;
  const page = web && { kind: 'page', url: web.href, host: web.hostname }; if (one) return { ...page, kind: 'post', other: mail || page }; return mail || page || null;
}
module.exports = { read };
