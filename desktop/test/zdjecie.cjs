'use strict';
/* Małe zdjęcie JPEG z obrotem i zapisanym miejscem (52.230, -21.012), składane w teście: photo(true) – kolejność bajtów Intel, photo(false) – Motorola. */
module.exports = (le) => {
  const t = Buffer.alloc(172), w2 = (p, v) => (le ? t.writeUInt16LE(v, p) : t.writeUInt16BE(v, p)), w4 = (p, v) => (le ? t.writeUInt32LE(v, p) : t.writeUInt32BE(v, p)), entry = (p, tag, type, n, v) => { w2(p, tag); w2(p + 2, type); w4(p + 4, n); if (typeof v === 'string') t.write(v, p + 8, 'latin1'); else if (type === 3) w2(p + 8, v); else w4(p + 8, v); };
  t.write(le ? 'II' : 'MM', 0, 'latin1'); w2(2, 42); w4(4, 8); w2(8, 3); entry(10, 0x112, 3, 1, 6); entry(22, 0x8825, 4, 1, 50); entry(34, 0x9999, 3, 1, 7);
  w2(50, 4); entry(52, 1, 2, 2, 'N'); entry(64, 2, 5, 3, 104); entry(76, 3, 2, 2, 'W'); entry(88, 4, 5, 3, 128); [52, 1, 13, 1, 469, 10, 21, 1, 0, 1, 439, 10].forEach((v, i) => w4(104 + i * 4, v));
  const app = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), t]), head = Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0, 0]); head.writeUInt16BE(app.length + 2, 4); return Buffer.concat([head, app, Buffer.from([0xff, 0xda, 1, 2, 0xff, 0xd9])]);
};
