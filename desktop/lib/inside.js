'use strict';
/* „Co wysyłam?”: czego nie widać w załączniku na pierwszy rzut oka. Miejsce zapisane w zdjęciu lub filmie, ukryte arkusze, slajdy, wiersze i kolumny,
   komentarze, śledzone zmiany i notatki prelegenta. Wszystko na urządzeniu użytkownika, bez bibliotek, żeby na Androidzie działało tak samo.
   look(dane) → [[rodzaj, szczegół]], clean(dane) → kopia bez miejsca (ta sama długość i ten sam obraz) albo null, gdy się nie udało. */
const MAX = 30e6, PART = 24e6, TOTAL = 60e6;

/* ───── rozpakowanie (deflate, RFC 1951) ───── */
const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
function table(lens) { // indeks: kolejne bity ze strumienia, wartość: symbol * 16 + długość kodu
  const bits = Math.max(1, ...lens), t = new Uint16Array(1 << bits), count = new Array(17).fill(0), code = new Array(17).fill(0); for (const l of lens) if (l) count[l]++; for (let i = 1, c = 0; i <= 15; i++) { code[i] = c; c = (c + count[i]) << 1; }
  lens.forEach((l, s) => { if (!l) return; let c = code[l]++, r = 0; if (c >> l) throw new Error('kod'); for (let i = 0; i < l; i++) { r = (r << 1) | (c & 1); c >>= 1; } for (let i = r; i < t.length; i += 1 << l) t[i] = s * 16 + l; }); return { t, bits };
}
let fixed = null;
function inflate(src, max) {
  let out = new Uint8Array(Math.min(max, Math.max(1024, src.length * 4))), n = 0, p = 0, hold = 0, have = 0, last = 0;
  const need = (k) => { while (have < k) { if (p >= src.length + 4) throw new Error('koniec'); hold |= (src[p++] || 0) << have; have += 8; } }, get = (k) => { if (!k) return 0; need(k); const v = hold & ((1 << k) - 1); hold >>>= k; have -= k; return v; };
  const sym = (h) => { need(h.bits); const e = h.t[hold & (h.t.length - 1)], l = e & 15; if (!l) throw new Error('kod'); hold >>>= l; have -= l; return e >> 4; };
  const room = (k) => { if (n + k > max) throw new Error('za duże'); if (n + k > out.length) { const b = new Uint8Array(Math.min(max, Math.max(n + k, out.length * 2))); b.set(out.subarray(0, n)); out = b; } };
  while (!last) {
    last = get(1); const kind = get(2); if (kind === 3) throw new Error('blok');
    if (kind === 0) { p -= have >> 3; hold = 0; have = 0; const len = src[p] | (src[p + 1] << 8); if ((len ^ 0xffff) !== (src[p + 2] | (src[p + 3] << 8)) || p + 4 + len > src.length) throw new Error('blok'); p += 4; room(len); out.set(src.subarray(p, p + len), n); n += len; p += len; continue; }
    let L, D; if (kind === 1) { fixed = fixed || [table(Array.from({ length: 288 }, (x, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))), table(new Array(30).fill(5))]; [L, D] = fixed; } else {
      const nl = get(5) + 257, nd = get(5) + 1, nc = get(4) + 4, cl = new Array(19).fill(0); for (let i = 0; i < nc; i++) cl[ORDER[i]] = get(3); const C = table(cl), all = [];
      while (all.length < nl + nd) { const s = sym(C); if (s < 16) all.push(s); else { const v = s === 16 ? all[all.length - 1] : 0; if (v === undefined) throw new Error('kod'); for (let k = s === 16 ? 3 + get(2) : s === 17 ? 3 + get(3) : 11 + get(7); k--;) all.push(v); } } L = table(all.slice(0, nl)); D = table(all.slice(nl, nl + nd));
    }
    for (;;) { const s = sym(L); if (s < 256) { if (n === out.length) room(1); out[n++] = s; continue; } if (s === 256) break; if (s > 285) throw new Error('kod'); const len = LB[s - 257] + get(LX[s - 257]), d = sym(D); if (d > 29) throw new Error('kod'); const back = DB[d] + get(d < 4 ? 0 : (d >> 1) - 1); if (back > n) throw new Error('kod'); room(len); for (let i = 0; i < len; i++, n++) out[n] = out[n - back]; }
  }
  return Buffer.from(out.buffer, 0, n);
}

/* ───── archiwum ZIP: dokumenty Worda, Excela, PowerPointa i LibreOffice ───── */
function zip(b) {
  let e = b.length - 22; for (const end = Math.max(0, e - 65535); e >= end && b.readUInt32LE(e) !== 0x06054b50;) e--; if (e < 0 || b.readUInt32LE(e) !== 0x06054b50) return null;
  const list = new Map(); let p = b.readUInt32LE(e + 16), used = 0; for (let i = b.readUInt16LE(e + 10); i > 0 && p + 46 <= b.length && b.readUInt32LE(p) === 0x02014b50; i--) { const nl = b.readUInt16LE(p + 28), name = b.toString('utf8', p + 46, p + 46 + nl); list.set(name, { flags: b.readUInt16LE(p + 8), how: b.readUInt16LE(p + 10), size: b.readUInt32LE(p + 20), at: b.readUInt32LE(p + 42) }); p += 46 + nl + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32); }
  const read = (n) => { const f = list.get(n); if (!f || f.flags & 1 || f.at + 30 > b.length) return ''; const s = f.at + 30 + b.readUInt16LE(f.at + 26) + b.readUInt16LE(f.at + 28), d = b.subarray(s, s + f.size); try { const r = f.how === 0 ? d : f.how === 8 ? inflate(d, Math.min(PART, TOTAL - used)) : null; if (!r) return ''; used += r.length; return r.toString('utf8'); } catch { return ''; } };
  return { names: [...list.keys()], read };
}
const count = (s, re) => (s.match(re) || []).length, attr = (s, n) => { const m = new RegExp('(?:^|[\\s:])' + n + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')').exec(s); return m ? m[1] !== undefined ? m[1] : m[2] : ''; };
const point = (n, base) => { const c = parseInt(n, base); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ''; }, plain = (s) => s.replace(/&#x([0-9a-f]+);/gi, (m, h) => point(h, 16)).replace(/&#(\d+);/g, (m, d) => point(d, 10)).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const names = (l) => l.slice(0, 5).map((x) => plain(x).slice(0, 40)).join(', ') + (l.length > 5 ? '…' : ''), column = (r) => { let n = 0; for (const c of r) { if (c < 'A' || c > 'Z') break; n = n * 26 + c.charCodeAt(0) - 64; } return n; };
/* ukryte wiersze i kolumny liczą się tylko wtedy, gdy coś w nich jest */
function covered(x) {
  const cols = [...x.matchAll(/<(?:\w+:)?col\s([^>]*)>/g)].map((m) => m[1]).filter((a) => /^(1|true)$/.test(attr(a, 'hidden'))).map((a) => [+attr(a, 'min'), +attr(a, 'max')]); if (!cols.length && !/<(?:\w+:)?row\s[^>]*\shidden=/.test(x)) return false;
  let row = false; for (const m of x.matchAll(/<(?:\w+:)?(row|c)\s([^>]*)>/g)) { if (m[1] === 'row') { row = /^(1|true)$/.test(attr(m[2], 'hidden')); continue; } if (m[2].endsWith('/')) continue; if (row) return true; const n = column(attr(m[2], 'r')); if (n && cols.some(([a, z]) => n >= a && n <= z)) return true; } return false;
}
function office(b) {
  const z = zip(b), out = [], add = (k, n = '') => out.push([k, n]); if (!z) return out; const all = (re) => z.names.filter((n) => re.test(n)), sum = (re, tag) => all(re).reduce((n, f) => n + count(z.read(f), tag), 0);
  if (all(/^xl\/workbook\.xml$/).length) {
    const hid = [...z.read('xl/workbook.xml').matchAll(/<(?:\w+:)?sheet\s([^>]*)>/g)].map((m) => m[1]).filter((a) => /^(very)?hidden$/i.test(attr(a, 'state'))).map((a) => attr(a, 'name')); if (hid.length) add('sheets', names(hid));
    if (all(/^xl\/worksheets\/[^/]+\.xml$/).slice(0, 60).some((f) => covered(z.read(f)))) add('cells'); const c = Math.max(sum(/^xl\/(comments[^/]*|comments\/[^/]+)\.xml$/, /<(?:\w+:)?comment\s/g), sum(/^xl\/threadedComments\/[^/]+\.xml$/, /<(?:\w+:)?threadedComment\s/g)); if (c) add('notes', c);
  } else if (all(/^word\/document\.xml$/).length) {
    const c = sum(/^word\/comments\.xml$/, /<w:comment\s/g); if (c) add('notes', c); if (all(/^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/).some((f) => /<w:(ins|del|moveFrom|moveTo)\s/.test(z.read(f)))) add('changes');
  } else if (all(/^ppt\/presentation\.xml$/).length) {
    const h = all(/^ppt\/slides\/[^/]+\.xml$/).filter((f) => { const m = /<p:sld\s([^>]*)>/.exec(z.read(f)); return !!m && /^(0|false)$/.test(attr(m[1], 'show')); }).length; if (h) add('slides', h); const c = sum(/^ppt\/comments\/[^/]+\.xml$/, /<\w+:cm\s/g); if (c) add('notes', c);
    if (all(/^ppt\/notesSlides\/[^/]+\.xml$/).some((f) => z.read(f).split(/<p:sp>/).some((s) => /<p:ph\s[^>]*type="body"/.test(s) && [...s.matchAll(/<a:t>([^<]*)</g)].some((m) => m[1].trim())))) add('speech');
  } else if (z.names.includes('content.xml')) {
    const x = z.read('content.xml'), off = new Set([...x.matchAll(/<style:style\s([^>]*)>([\s\S]*?)<\/style:style>/g)].filter((m) => /table:display="false"/.test(m[2])).map((m) => attr(m[1], 'name'))), hid = [...x.matchAll(/<table:table\s([^>]*)>/g)].map((m) => m[1]).filter((a) => off.has(attr(a, 'style-name'))).map((a) => attr(a, 'table:name') || attr(a, 'name'));
    if (hid.length) add('sheets', names(hid)); const c = count(x, /<office:annotation[\s>]/g); if (c) add('notes', c); if (/<text:changed-region[\s>]/.test(x)) add('changes');
  }
  return out;
}

/* ───── miejsce w zdjęciach i filmach ───── */
const SIZE = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8], every = (b, s, f) => { const n = Buffer.from(s, 'latin1'); for (let i = b.indexOf(n); i >= 0; i = b.indexOf(n, i + 1)) f(i); }, blank = (b, from, to) => b.fill(32, from, to), show = (a, o) => a.toFixed(3) + ', ' + o.toFixed(3);
/* Blok EXIF ma budowę pliku TIFF. Miejsce to osobna tabela, do której prowadzi wpis 0x8825. */
function exif(b, o, wipe) {
  if (o + 8 > b.length) return ''; const le = b[o] === 0x49; if (!(le ? b[o + 1] === 0x49 && b[o + 2] === 42 && !b[o + 3] : b[o] === 0x4d && b[o + 1] === 0x4d && !b[o + 2] && b[o + 3] === 42)) return ''; const u2 = (p) => (p + 2 > b.length ? 0 : le ? b.readUInt16LE(p) : b.readUInt16BE(p)), u4 = (p) => (p + 4 > b.length ? 0 : le ? b.readUInt32LE(p) : b.readUInt32BE(p));
  const dir = o + u4(o + 4), n = u2(dir); if (dir < o + 8 || n > 1000 || dir + 2 + n * 12 > b.length) return ''; let e = 0; for (let i = 0; i < n; i++) if (u2(dir + 2 + i * 12) === 0x8825) e = dir + 2 + i * 12; if (!e) return ''; const g = o + u4(e + 8), m = u2(g); if (g < o + 8 || m > 100 || g + 2 + m * 12 > b.length) return '';
  const f = new Map(); for (let i = 0; i < m; i++) { const p = g + 2 + i * 12, len = (SIZE[u2(p + 2)] || 0) * u4(p + 4); f.set(u2(p), { at: len > 4 ? o + u4(p + 8) : p + 8, len }); }
  const deg = (t, r) => { const x = f.get(t), s = f.get(r); if (!x || x.len < 24 || x.at + 24 > b.length) return null; let v = 0; for (let i = 0; i < 3; i++) { const d = u4(x.at + i * 8 + 4), a = u4(x.at + i * 8); if (!d) { if (!i || a) return null; continue; } v += a / d / 60 ** i; } return s && /[SW]/.test(String.fromCharCode(b[s.at])) ? -v : v; }, la = deg(2, 1), lo = deg(4, 3); if (la === null || lo === null || (!la && !lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) return '';
  if (wipe) { const end = dir + 2 + n * 12 + 4; for (const x of f.values()) if (x.len > 4 && x.len < 4096 && x.at >= o + 8 && x.at + x.len <= b.length && (x.at >= end || x.at + x.len <= dir)) b.fill(0, x.at, x.at + x.len); if (g >= end || g + 2 + m * 12 <= dir) b.fill(0, g, g + 2 + m * 12); b.copy(b, e, e + 12, Math.min(end, b.length)); if (end <= b.length) b.fill(0, end - 12, end); if (le) b.writeUInt16LE(n - 1, dir); else b.writeUInt16BE(n - 1, dir); }
  return show(la, lo);
}
const CRC = Array.from({ length: 256 }, (x, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = (b, from, to) => { let c = 0xffffffff; for (let i = from; i < to; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const pngParts = (b, f) => { for (let p = 8; p + 12 <= b.length;) { const len = b.readUInt32BE(p), end = p + 8 + len; if (end + 4 > b.length) break; f(b.toString('latin1', p + 4, p + 8), p + 8, end); p = end + 4; } };
function place(b, wipe) {
  const sig = b.toString('latin1', 0, 12), jpg = b[0] === 0xff && b[1] === 0xd8, png = sig.startsWith('\x89PNG'), webp = sig.startsWith('RIFF') && sig.endsWith('WEBP'), box = sig.slice(4, 8) === 'ftyp', raw = /^(II\*\0|MM\0\*)/.test(sig); if (!jpg && !png && !webp && !box && !raw) return '';
  let found = ''; const hit = (s) => { found = found || s; }, tiff = (o) => hit(exif(b, o, wipe)); if (raw) tiff(0); every(b, 'Exif\0\0', (i) => tiff(i + 6));
  if (box) { every(b, 'II*\0\x08\0\0\0', tiff); every(b, 'MM\0*\0\0\0\x08', tiff); } if (webp) for (let p = 12; p + 8 <= b.length; p += 8 + b.readUInt32LE(p + 4) + (b.readUInt32LE(p + 4) & 1)) if (b.toString('latin1', p, p + 4) === 'EXIF') tiff(p + 8);
  if (png) pngParts(b, (t, from) => { if (t === 'eXIf') tiff(from); });
  /* opis XMP: exif:GPSLatitude="52,13.78N" albo ten sam zapis jako element */
  const xmp = {}; for (const k of ['GPSLatitude', 'GPSLongitude']) every(b, k, (i) => { const s = b.toString('latin1', i + k.length, i + k.length + 60), m = /^(\s*=\s*["']|>)([^"'<]*\d[^"'<]*)["'<]/.exec(s); if (!m) return; const v = /^\s*(\d+)[,.](\d+(?:\.\d+)?)(?:,(\d+(?:\.\d+)?))?\s*([NSEW])/.exec(m[2]); if (!(k in xmp)) xmp[k] = v ? (+v[1] + +v[2] / 60 + (+v[3] || 0) / 3600) * (/[SW]/.test(v[4]) ? -1 : 1) : NaN; if (wipe) blank(b, i + k.length + m[1].length, i + k.length + m[1].length + m[2].length); });
  if ('GPSLatitude' in xmp && 'GPSLongitude' in xmp) hit(isNaN(xmp.GPSLatitude + xmp.GPSLongitude) ? 'GPS' : show(xmp.GPSLatitude, xmp.GPSLongitude));
  if (box) { /* filmy: +52.2297+021.0122/ */
    const film = (i, span) => { const m = /([+-]\d{2}(?:\.\d+)?)([+-]\d{3}(?:\.\d+)?)(?:[+-]\d+(?:\.\d+)?)?\/?/.exec(b.toString('latin1', i, i + span)); if (!m) return false; hit(show(+m[1], +m[2])); if (wipe) blank(b, i + m.index, i + m.index + m[0].length); return true; };
    every(b, 'loci', (i) => { const end = Math.min(b.length, i - 4 + (i > 3 ? b.readUInt32BE(i - 4) : 0)); let p = i + 10; if (end - i > 600 || i + 8 > b.length || b.readUInt32BE(i + 4)) return; const wide = b[p] === 0xfe && b[p + 1] === 0xff; while (p < end && (b[p] || (wide && b[p + 1]))) p += wide ? 2 : 1; p += wide ? 3 : 2; if (p + 12 > end) return; const lo = b.readInt32BE(p) / 65536, la = b.readInt32BE(p + 4) / 65536; if ((!la && !lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) return; hit(show(la, lo)); if (wipe) { b.fill(0, i + 4, end); b.write('free', i, 'latin1'); } });
    every(b, '\xa9xyz', (i) => { if (film(i + 4, 60) && wipe) b.write('free', i, 'latin1'); }); every(b, 'com.apple.quicktime.location.ISO6709', (i) => { film(i + 36, 8192); });
  }
  if (png && wipe) pngParts(b, (t, from, end) => { if (/^(eXIf|iTXt|tEXt)$/.test(t)) b.writeUInt32BE(crc(b, from - 4, end), end); }); return found;
}

function look(data) {
  const b = Buffer.from(data.buffer || data, data.byteOffset || 0, data.byteLength); if (b.length < 30 || b.length > MAX) return [];
  try { if (b.readUInt32LE(0) === 0x04034b50) return office(b); const p = place(b, false); return p ? [['gps', p]] : []; } catch { return []; }
}
function clean(data) { const b = Buffer.from(data); try { place(b, true); return place(b, false) ? null : b; } catch { return null; } }
module.exports = { look, clean, inflate, zip, MAX };
