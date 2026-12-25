'use strict';
/* Filtr spamu, który uczy się tylko na wiadomościach użytkownika (naiwny Bayes). Zapisuje skróty słów, nie treść. */
const crypto = require('crypto');
module.exports = function (d) {
  for (const k of ['spam', 'ham']) if (typeof d[k] !== 'number') d[k] = 0; if (!d.w || typeof d.w !== 'object') d.w = {};
  const words = (m) => { const dom = String((m.from && m.from.address) || '').split('@')[1] || '', s = (m.subject + ' ' + String(m.text || '').slice(0, 6000)).toLowerCase().match(/[\p{L}\d]{3,24}/gu) || []; return [...new Set(['@' + dom, ...s])].slice(0, 600).map((x) => crypto.createHash('sha1').update(x).digest('base64').slice(0, 8)); };
  return {
    learn(m, spam) { d[spam ? 'spam' : 'ham']++; for (const w of words(m)) { const x = d.w[w] || (d.w[w] = [0, 0]); x[spam ? 0 : 1]++; } const k = Object.keys(d.w); if (k.length > 60000) for (const w of k) if (d.w[w][0] + d.w[w][1] < 2) delete d.w[w]; },
    score(m) { if (d.spam < 5 || d.ham < 5) return 0; const p = words(m).map((w) => d.w[w]).filter(Boolean).map(([s, h]) => { const a = s / d.spam, b = h / d.ham, n = s + h; return (0.5 + n * (a / (a + b))) / (1 + n); }).sort((a, b) => Math.abs(b - 0.5) - Math.abs(a - 0.5)).slice(0, 25); if (p.length < 5) return 0; const l = p.reduce((t, x) => t + Math.log(x) - Math.log(1 - x), 0); return 1 / (1 + Math.exp(-l)); },
  };
};
