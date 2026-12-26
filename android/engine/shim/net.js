'use strict';
/* Połączenia sieciowe: gniazdo i szyfrowanie trzyma Android (Engine.kt), tu jest tylko strumień, jakiego spodziewają się imapflow i nodemailer. Certyfikat i nazwę serwera sprawdza Android. */
const { Duplex } = require('stream'), N = globalThis.PakerNative, all = new Map(); let next = 1;
class Sock extends Duplex {
  constructor(id, host, secure) { super({ allowHalfOpen: false }); Object.assign(this, { id, peer: host, encrypted: secure, authorized: false, connecting: true, bytesRead: 0, bytesWritten: 0, remoteAddress: host, localAddress: '127.0.0.1', idle: 0, idleT: 0, wait: null }); all.set(id, this); }
  _read() {} _write(b, enc, cb) { if (this.connecting) { this.wait = () => this._write(b, enc, cb); return; } this.touch(); this.bytesWritten += b.length; N.write(this.id, Buffer.from(b, enc).toString('base64')); cb(); }
  _final(cb) { if (all.get(this.id) === this) N.end(this.id); cb(); }
  _destroy(e, cb) { clearTimeout(this.idleT); if (all.get(this.id) === this) { all.delete(this.id); N.close(this.id); } cb(e); }
  up() { this.connecting = false; if (this.encrypted) this.authorized = true; this.touch(); this.emit('connect'); if (this.encrypted) this.emit('secureConnect'); const w = this.wait; this.wait = null; if (w) w(); }
  touch() { if (!this.idle) return; clearTimeout(this.idleT); this.idleT = setTimeout(() => this.emit('timeout'), this.idle); }
  setTimeout(ms, f) { this.idle = ms || 0; clearTimeout(this.idleT); if (f) this.once('timeout', f); this.touch(); return this; }
  setKeepAlive() { return this; } setNoDelay() { return this; } ref() { return this; } unref() { return this; } address() { return { address: '127.0.0.1', port: 0, family: 'IPv4' }; }
  getCipher() { return this.encrypted ? { name: 'TLS', standardName: 'TLS', version: 'TLSv1.3' } : null; } getProtocol() { return this.encrypted ? 'TLSv1.3' : null; } getPeerCertificate() { return {}; }
}
const args = (o, a, b) => { if (typeof o !== 'object') { o = { port: o, host: typeof a === 'string' ? a : 'localhost' }; a = typeof a === 'function' ? a : b; } return [o, typeof a === 'function' ? a : typeof b === 'function' ? b : null]; };
function open(secure, o, cb) { const id = next++, host = String(o.host || 'localhost'), s = new Sock(id, host, secure); if (cb) s.once(secure ? 'secureConnect' : 'connect', cb); N.connect(id, host, +o.port, secure); return s; }
function upgrade(old, cb) { const s = new Sock(old.id, old.peer, true); if (cb) s.once('secureConnect', cb); s.once('close', () => old.destroy()); N.startTls(old.id, old.peer); return s; }
/* wywołuje Android: open, data, end, err */
globalThis.PakerSock = (id, what, d) => { const s = all.get(id); if (!s) return; if (what === 'open') s.up(); else if (what === 'data') { const b = Buffer.from(d, 'base64'); s.touch(); s.bytesRead += b.length; s.push(b); } else if (what === 'end') { s.push(null); setTimeout(() => s.destroy(), 0); } else { const [code, ...m] = d.split(' '); s.destroy(Object.assign(new Error(m.join(' ') || code), { code })); } };
exports.net = { connect: (...a) => open(false, ...args(...a)), createConnection: (...a) => open(false, ...args(...a)), Socket: Sock, isIP: () => 4, isIPv4: () => true, isIPv6: () => false }; // nazwy zamienia na adresy Android
exports.tls = { connect: (...a) => { const [o, cb] = args(...a); return o.socket ? upgrade(o.socket, cb) : open(true, o, cb); }, TLSSocket: Sock, createSecureContext: () => ({}), rootCertificates: [], DEFAULT_MIN_VERSION: 'TLSv1.2' };
