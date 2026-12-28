'use strict';
/* To, czego main.js (wersja na komputer) używa z Electrona, przełożone na Androida. Dzięki temu poczta i ochrona przed oszustwami to dokładnie ten sam kod. */
const N = globalThis.PakerNative, EventEmitter = require('events'), PAGE = 'https://wiadomosc.paker.invalid';
const outUrl = (s) => s.split('wiadomosc://w').join(PAGE + '/w'), handlers = new Map(), schemes = new Map(), notes = new Map(); let note = 1, win = null, httpId = 1; const http = new Map();
const app = Object.assign(new EventEmitter(), { commandLine: { hasSwitch: () => false, appendSwitch() {} }, setPath() {}, getPath: (n) => (n === 'userData' ? '/dane' : '/pobrane'), getVersion: () => N.version(), getLocale: () => N.locale(), requestSingleInstanceLock: () => true, whenReady: () => Promise.resolve(), quit() {}, exit() {} });
class BrowserWindow extends EventEmitter {
  constructor() { super(); win = this; const w = (this.webContents = Object.assign(new EventEmitter(), { send: (ch, name, d) => N.ui(name, outUrl(JSON.stringify(d === undefined ? null : d))), setWindowOpenHandler() {}, replaceMisspelling() {} })); w.mainFrame = { url: '' }; w.mainFrame.mainFrame = w.mainFrame; }
  setTitle() {} loadURL(u) { this.webContents.mainFrame.url = u; } isDestroyed() { return false; } isFocused() { return N.focused(); } isVisible() { return N.focused(); } hide() {} isMinimized() { return false; } show() {} focus() {} restore() {}
}
class Notification extends EventEmitter { constructor(o) { super(); this.o = o; } static isSupported() { return true; } show() { const id = note++; notes.set(id, this); N.notify(id, this.o.title || '', this.o.body || '', globalThis.PakerNoteKey || ''); } }
globalThis.PakerNote = (id) => { const n = notes.get(id); if (n) n.emit('click'); return !!n; };
globalThis.PakerHttp = (id, code, body) => { const f = http.get(id); if (f) { http.delete(id); f(code, body); } };
const net = { fetch: (u, o = {}) => new Promise((ok, no) => { const id = httpId++; http.set(id, (code, body) => (code ? ok({ ok: code >= 200 && code < 300, status: code, text: async () => body }) : no(new Error(body || 'net')))); if (o.method === 'POST') N.post(id, String(u), String(o.body || '')); else N.http(id, String(u)); }) };
const picks = []; globalThis.PakerPicked = (list) => { const f = picks.shift(); if (f) f(list ? list.split('\n').filter(Boolean) : []); };
const dialog = { showOpenDialog: () => new Promise((ok) => { picks.push((l) => ok({ canceled: !l.length, filePaths: l })); N.pick(); }) };
/* każdy link idzie „w nowym oknie”: nawigację w samej ramce Android zatrzymuje, zanim program zdąży zapytać i ostrzec (onCreateWindow w MainActivity.kt) */
const links = (s) => s.replace(/<(?:a|area)\b[^>]*>/gi, (t) => t.replace(/\starget\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')).replace('<meta charset="utf-8">', '<meta charset="utf-8"><base target="_blank">');
/* treść wiadomości: strona i obrazki trafiają do pamięci programu, skąd czyta je ramka w oknie (UiView w MainActivity.kt) */
async function publish(token, count) {
  const h = schemes.get('wiadomosc'); N.clearPages(); if (!h) return; const r = await h({ url: 'wiadomosc://w/' + token }); if (r.status === 404) return;
  const csp = (r.headers.get('content-security-policy') || '').replace(/wiadomosc:/g, PAGE); N.page('/w/' + token, 'text/html', csp, Buffer.from(links(outUrl(await r.text())), 'utf8').toString('base64'));
  for (let i = 0; i < count; i++) { const f = await h({ url: `wiadomosc://w/${token}/cid/${i}` }); if (f.status !== 404) N.page(`/w/${token}/cid/${i}`, f.headers.get('content-type') || 'image/png', '', Buffer.from(await f.arrayBuffer()).toString('base64')); }
}
/* pytanie z okna programu */
globalThis.PakerCall = async (id, json) => {
  let r = null; try { const a = JSON.parse(json); r = await handlers.get('ui')({ sender: win.webContents, senderFrame: win.webContents.mainFrame }, ...a); if ((a[0] === 'open' && r && r.url) || (a[0] === 'images' && r)) { const m = require('../../../desktop/main.js').shown(); if (m) await publish(m.token, Math.min(m.body.files.length, 200)); } if (a[0] === 'closed') N.clearPages(); } catch (e) { console.error('Polecenie', e && e.stack); r = null; }
  N.reply(id, outUrl(JSON.stringify(r === undefined ? null : r)));
};
module.exports = { app, BrowserWindow, Notification, dialog, net, Menu: { setApplicationMenu() {}, buildFromTemplate: () => ({ popup() {} }) }, ipcMain: { handle: (n, f) => handlers.set(n, f) }, protocol: { registerSchemesAsPrivileged() {}, handle: (s, f) => schemes.set(s, f) }, safeStorage: { isEncryptionAvailable: () => N.canEncrypt(), getSelectedStorageBackend: () => 'keystore', encryptString: (s) => Buffer.from(N.encrypt(s), 'base64'), decryptString: (b) => { const s = N.decrypt(Buffer.from(b).toString('base64')); if (s === null || s === undefined) throw new Error('klucz'); return s; } }, session: { defaultSession: { setPermissionRequestHandler() {}, setPermissionCheckHandler() {} } }, shell: { openExternal: async (u) => N.openUrl(String(u)), showItemInFolder() {}, openPath: async () => '' } };
