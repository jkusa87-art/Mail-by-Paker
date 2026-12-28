'use strict';
/* Rozbiór wiadomości: treść, załączniki i odnośniki. HTML pokazujemy w ramce bez skryptów, tu wyciągamy z niego tylko tekst i linki. */
const PostalMime = require('postal-mime').default || require('postal-mime');
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) => s.replace(/&(#x?[0-9a-f]{1,6}|\w{2,6});/gi, (m, e) => { if (e[0] !== '#') return ENT[e.toLowerCase()] || m; const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1); try { return String.fromCodePoint(n); } catch { return m; } });
const plain = (h) => decode(h.replace(/<(style|script|title|head)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<br\b[^>]*>|<\/(p|div|tr|li|h\d)\s*>/gi, '\n').replace(/<[^>]*>/g, ' ')).replace(/[ \t\u00a0\u200b-\u200f\u034f\u00ad]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
function links(html, text) {
  const out = []; for (const m of html.matchAll(/<a\b([^>]{0,8000})>([\s\S]{0,3000}?)<\/a\s*>/gi)) { const h = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(m[1]); if (h) out.push({ href: decode(h[1] || h[2] || h[3] || '').trim(), text: plain(m[2]).slice(0, 300) }); if (out.length > 500) break; }
  for (const m of html.matchAll(/<(?:form|area)\b[^>]{0,4000}?\b(?:action|href)\s*=\s*["']?(https?:[^"'\s>]+)/gi)) out.push({ href: decode(m[1]), text: '' });
  for (const m of text.matchAll(/https?:\/\/[^\s<>"')\]]+/gi)) { if (out.length > 800) break; out.push({ href: m[0], text: '' }); } return out;
}
async function parse(raw) {
  const m = await PostalMime.parse(raw, { attachmentEncoding: 'arraybuffer', maxNestingDepth: 40 }), html = String(m.html || '').slice(0, 3e6), text = m.text && m.text.trim() ? String(m.text).slice(0, 1e6) : plain(html), head = (k) => { const x = (m.headers || []).find((h) => h.key === k); return x ? x.value : ''; };
  const files = (m.attachments || []).map((a, i) => ({ i, name: String(a.filename || 'plik-' + (i + 1)).replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').slice(-150), type: a.mimeType, cid: String(a.contentId || '').replace(/^<|>$/g, ''), inline: a.disposition === 'inline' || a.related, data: Buffer.from(a.content) }));
  return { html, text, files, links: links(html, text), auth: head('authentication-results'), bulk: !!head('list-unsubscribe'), unsub: head('list-unsubscribe'), unsubPost: head('list-unsubscribe-post'), messageId: m.messageId || '', references: m.references || '', from: m.from || {}, to: m.to || [], cc: m.cc || [], replyTo: (m.replyTo || [])[0] || null, subject: m.subject || '', date: m.date || '' };
}
module.exports = { parse, plain, links };
