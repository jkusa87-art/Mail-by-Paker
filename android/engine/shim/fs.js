'use strict';
/* Pliki: /dane to prywatny folder programu, /wybrane – kopie wskazanych załączników, /pobrane – folder zapisu użytkownika. */
const N = globalThis.PakerNative, none = (p) => Object.assign(new Error('ENOENT ' + p), { code: 'ENOENT' });
const stat = (p) => { const s = N.stat(p); if (!s) throw none(p); const [size, t] = s.split(' ').map(Number); return { size, mtimeMs: t, isDirectory: () => false, isFile: () => true }; };
module.exports = {
  readFileSync(p, enc) { if (/^\/dane\//.test(p)) { const s = N.read(p); if (s === null || s === undefined) throw none(p); return enc ? s : Buffer.from(s); } const b = N.readBytes(p); if (!b && !N.stat(p)) throw none(p); const d = Buffer.from(b || '', 'base64'); return enc ? d.toString('utf8') : d; },
  writeFileSync(p, d) { if (/^\/pobrane\//.test(p)) { if (!N.save(p.slice(9), Buffer.from(d).toString('base64'))) throw new Error('zapis'); } else if (!N.write2(p, String(d))) throw new Error('zapis'); },
  unlinkSync(p) { if (!N.remove(p)) throw none(p); }, renameSync(a, b) { if (!N.rename(a, b)) throw none(a); }, statSync: stat, existsSync: (p) => { try { return !!stat(p); } catch { return false; } }, mkdirSync() {}, createReadStream() { throw new Error('nie'); }, constants: {}, promises: {},
};
