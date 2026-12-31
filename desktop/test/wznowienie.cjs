'use strict';
// Aktualizacja otwartego programu: prośba o zamknięcie, pisana wiadomość zaszyfrowana na dysku i powrót do niej. Uruchomienie: xvfb-run -a node test/wznowienie.cjs
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('node:assert/strict'), { spawn } = require('child_process');
if (!process.versions.electron) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'paker-wznow-')), step = (n) => new Promise((ok) => { spawn(require('electron'), ['--no-sandbox', __filename, '--lang=pl', n], { stdio: 'inherit', env: { ...process.env, PAKER_TEST_DIR: dir, PAKER_TEST_OFFLINE: '1', PAKER_WZNOWIENIE: path.join(dir, 'prosby') } }).on('exit', ok); });
  fs.writeFileSync(path.join(dir, 'zalacznik.txt'), 'treść'); const srv = { host: '127.0.0.1', port: 9, secure: false }; fs.writeFileSync(path.join(dir, 'accounts.json'), JSON.stringify([{ id: 'aa11', email: 'jan@firma.test', name: 'Jan', imap: srv, smtp: srv }]));
  (async () => { for (const n of ['odmowa', 'pisanie', 'powrot', 'plan', 'powrot-plan', 'folder', 'powrot-folder']) { assert.equal(await step(n), 0, 'krok: ' + n); if (n === 'pisanie') assert.ok(!/Tajna|ola@/.test(fs.readFileSync(path.join(dir, 'wznow.json'), 'utf8')), 'treść jawnie na dysku'); console.log('✓', n); } fs.rmSync(dir, { recursive: true, force: true }); })().catch((e) => { console.error(e.message); process.exit(1); });
} else {
  const { app, safeStorage } = require('electron'), dir = process.env.PAKER_TEST_DIR, asks = process.env.PAKER_WZNOWIENIE, step = process.argv.at(-1), kept = path.join(dir, 'wznow.json'), id = path.basename(process.execPath).replace(/\.exe$/i, ''), sleep = (n) => new Promise((r) => setTimeout(r, n));
  setTimeout(() => { console.error('za długo'); app.exit(9); }, 60000); const wait = async (f, what) => { for (let i = 0; i < 300; i++) { try { if (await f()) return; } catch { /* jeszcze nie */ } await sleep(60); } throw new Error('czas minął: ' + what); };
  app.whenReady().then(() => { if (process.platform === 'linux') safeStorage.setUsePlainTextEncryption(true); }); const M = require('../main.js');
  app.whenReady().then(async () => {
    await wait(() => M.window(), 'okno'); const js = (s) => M.window().webContents.executeJavaScript(s); await wait(() => js('S.accounts.length===1&&"notify" in S.cfg'), 'program'); await wait(() => fs.existsSync(path.join(asks, id + '.gotowy')), 'gotowy');
    const ask = () => { const f = path.join(asks, id + '-1.zamknij'); fs.writeFileSync(f, ''); return f; }, field = (i) => js(`document.querySelectorAll(".form input:not([type=datetime-local])")[${i}].value`), files = () => js('[...document.querySelectorAll(".form .at button span")].map(x=>x.textContent)'), text = () => js('document.querySelector(".form textarea").value');
    const write = async (s) => { await js(`compose({to:"ola@firma.test",text:"cytat",inReplyTo:"<1@x>"});document.querySelector(".form textarea").value=${JSON.stringify(s)};[...document.querySelectorAll(".rt .btn")].find(b=>/Załącz/.test(b.textContent)).click()`); await wait(async () => (await files()).length === 1, 'załącznik'); };
    if (step === 'odmowa') { await js('account()'); const f = ask(); await wait(() => !fs.existsSync(f), 'odmowa'); await sleep(1500); assert.ok(!fs.existsSync(kept)); app.exit(0); } // hasła do konta nie zapisujemy, więc program zostaje otwarty
    else if (step === 'pisanie') { await write('Tajna treść ąę'); ask(); }
    else if (step === 'powrot') {
      await wait(() => js('mode==="compose"'), 'wiadomość wróciła'); assert.equal(await text(), 'Tajna treść ąę'); assert.equal(await field(0), 'ola@firma.test'); assert.deepEqual(await files(), ['zalacznik.txt']); assert.equal(await js('draft.dirty()&&draft.keep().inReplyTo==="<1@x>"'), true); await wait(() => !fs.existsSync(kept), 'kopia posprzątana'); app.exit(0);
    } else if (step === 'plan') { // poprawiana zaplanowana wiadomość nie może sama wyjść w trakcie ani po aktualizacji
      await write('Plan'); await js('app.call("send",{...draft.keep(),at:Date.now()+3600e3}).then(()=>{draft=null;mode="";draw()})'); await wait(() => js('S.outbox.length===1'), 'zaplanowana'); await js('editOut(S.outbox[0].id)'); await wait(() => js('mode==="compose"&&!!draft.out'), 'edycja'); await js('document.querySelector(".form textarea").value="Plan poprawiony"'); ask();
    } else if (step === 'powrot-plan') {
      await wait(() => js('mode==="compose"&&!!draft.out'), 'edycja wróciła'); assert.equal(await text(), 'Plan poprawiony'); assert.deepEqual(await files(), ['zalacznik.txt']); const l = M.outbox.list(); assert.equal(l.length, 1); assert.equal(l[0].editing, true); assert.equal(l[0].mail.text, 'Plan'); await js('dropDraft();mode="";draw()'); assert.equal(M.outbox.list()[0].editing, false); app.exit(0);
    } else if (step === 'folder') { await js('go("sus")'); M.window().hide(); ask(); }
    else { await wait(() => js('S.current==="sus"'), 'folder wrócił'); await wait(() => !fs.existsSync(kept), 'posprzątane'); app.exit(0); }
  }).catch((e) => { console.error(e); app.exit(1); });
}
