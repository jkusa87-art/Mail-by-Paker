'use strict';
const wait = new Map(); let next = 1; globalThis.PakerMx = (id, r) => { const f = wait.get(id); if (f) { wait.delete(id); f(r); } };
const resolveMx = (d) => new Promise((ok, no) => { const id = next++; wait.set(id, (r) => (r ? ok(r.split(' ').map((exchange) => ({ exchange, priority: 10 }))) : no(new Error('ENOTFOUND')))); globalThis.PakerNative.mx(id, d); });
module.exports = { promises: { resolveMx }, resolveMx: (d, cb) => resolveMx(d).then((r) => cb(null, r), cb), lookup: (h, o, cb) => { cb = cb || o; setTimeout(cb, 0, null, h, 4); }, resolve4: (h, cb) => setTimeout(cb, 0, null, [h]), resolve6: (h, cb) => setTimeout(cb, 0, null, []) };
