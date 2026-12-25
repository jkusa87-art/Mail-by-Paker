/* Tłumaczenia Poczty by Paker. Kluczem jest tekst polski; kolejność: en|de|fr|es|it|pt|nl|cs|sk|uk|ru|tr|zh.
   Język: wybrany ręcznie, inaczej systemowy, a gdy go nie ma na liście – angielski. Ten sam plik czyta okno i proces główny. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.PakerI18n = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const CODES = ['en', 'de', 'fr', 'es', 'it', 'pt', 'nl', 'cs', 'sk', 'uk', 'ru', 'tr', 'zh'];
  const APP = {"pl": "Poczta by Paker", "en": "Mail by Paker", "de": "E-Mail by Paker", "fr": "E-mail by Paker", "es": "Correo by Paker", "it": "Posta by Paker", "pt": "Correio by Paker", "nl": "E-mail by Paker", "cs": "Pošta by Paker", "sk": "Pošta by Paker", "uk": "Пошта by Paker", "ru": "Почта by Paker", "tr": "Posta by Paker", "zh": "邮件 by Paker"};
  const RAW = `
Anuluj|Cancel|Abbrechen|Annuler|Cancelar|Annulla|Cancelar|Annuleren|Zrušit|Zrušiť|Скасувати|Отмена|İptal|取消
Gotowe|Done|Fertig|Terminé|Listo|Fatto|Concluído|Klaar|Hotovo|Hotovo|Готово|Готово|Bitti|完成
Hasło|Password|Passwort|Mot de passe|Contraseña|Password|Palavra-passe|Wachtwoord|Heslo|Heslo|Пароль|Пароль|Parola|密码
Jest nowa wersja: {n}|New version available: {n}|Neue Version verfügbar: {n}|Nouvelle version disponible : {n}|Nueva versión disponible: {n}|Nuova versione disponibile: {n}|Nova versão disponível: {n}|Nieuwe versie beschikbaar: {n}|Je dostupná nová verze: {n}|Je dostupná nová verzia: {n}|Доступна нова версія: {n}|Доступна новая версия: {n}|Yeni sürüm var: {n}|有新版本：{n}
Kopiuj|Copy|Kopieren|Copier|Copiar|Copia|Copiar|Kopiëren|Kopírovat|Kopírovať|Копіювати|Копировать|Kopyala|复制
Odśwież|Reload|Neu laden|Actualiser|Recargar|Ricarica|Recarregar|Vernieuwen|Obnovit|Obnoviť|Оновити|Обновить|Yenile|刷新
Otwórz|Open|Öffnen|Ouvrir|Abrir|Apri|Abrir|Openen|Otevřít|Otvoriť|Відкрити|Открыть|Aç|打开
Otwórz mimo to|Open anyway|Trotzdem öffnen|Ouvrir quand même|Abrir de todos modos|Apri comunque|Abrir mesmo assim|Toch openen|Přesto otevřít|Napriek tomu otvoriť|Усе одно відкрити|Всё равно открыть|Yine de aç|仍要打开
Szukaj|Search|Suchen|Rechercher|Buscar|Cerca|Pesquisar|Zoeken|Hledat|Hľadať|Пошук|Поиск|Ara|搜索
Usuń|Delete|Löschen|Supprimer|Eliminar|Elimina|Eliminar|Verwijderen|Smazat|Odstrániť|Видалити|Удалить|Sil|删除
Wklej|Paste|Einfügen|Coller|Pegar|Incolla|Colar|Plakken|Vložit|Prilepiť|Вставити|Вставить|Yapıştır|粘贴
Wstecz|Back|Zurück|Retour|Atrás|Indietro|Recuar|Terug|Zpět|Späť|Назад|Назад|Geri|后退
Wytnij|Cut|Ausschneiden|Couper|Cortar|Taglia|Cortar|Knippen|Vyjmout|Vystrihnúť|Вирізати|Вырезать|Kes|剪切
Zamknij|Close|Schließen|Fermer|Cerrar|Chiudi|Fechar|Sluiten|Zavřít|Zavrieť|Закрити|Закрыть|Kapat|关闭
Zapisano: {n}|Saved: {n}|Gespeichert: {n}|Enregistré : {n}|Guardado: {n}|Salvato: {n}|Guardado: {n}|Opgeslagen: {n}|Uloženo: {n}|Uložené: {n}|Збережено: {n}|Сохранено: {n}|Kaydedildi: {n}|已保存：{n}
Zapisz|Save|Speichern|Enregistrer|Guardar|Salva|Guardar|Opslaan|Uložit|Uložiť|Зберегти|Сохранить|Kaydet|保存
wszystkie skrzynki, mniej oszustw|all mailboxes, fewer scams
(bez tematu)|(no subject)
Adres e-mail|Email address
Brak połączenia z serwerem poczty.|No connection to the mail server.
Brak połączenia|No connection
Łączenie…|Connecting…
Podaj hasło jeszcze raz|Enter the password again
Nieprawidłowy certyfikat|Invalid certificate
Brak wiadomości|No messages
Certyfikat serwera jest nieprawidłowy. Nie wysłaliśmy hasła.|The server certificate is invalid. Your password was not sent.
Do|To
Od|From
Dodaj konto|Add account
Imię i nazwisko (widoczne dla odbiorców)|Your name (visible to recipients)
Kopia|Cc
Ukryta kopia|Bcc
Temat|Subject
Najpierw dodaj konto.|Add an account first.
Napisz|Compose
Nic podejrzanego|Nothing suspicious
Nowe wiadomości: {n}|New messages: {n}
Obrazki z internetu są zablokowane, żeby nadawca nie wiedział, że czytasz.|Internet images are blocked so the sender can’t tell you are reading.
Odpowiedz|Reply
Odpowiedz wszystkim|Reply to all
Przekaż dalej|Forward
Ostrożnie|Careful
Oszustwo?|Scam?
Oznacz gwiazdką|Star
Oznacz jako nieprzeczytaną|Mark as unread
Podejrzane|Suspicious
Pokaż obrazki|Show images
Pokaż starsze|Show older
Porzucić tę wiadomość?|Discard this message?
Porzuć|Discard
Powiadomienia o nowych wiadomościach|New message notifications
Przenieś do archiwum|Archive
Przenieś do spamu|Move to spam
Serwer IMAP|IMAP server
Serwer SMTP|SMTP server
Serwer odrzucił hasło. Sprawdź je i ustawienia skrzynki.|The server rejected the password. Check it and the mailbox settings.
Sprawdzanie…|Checking…
Sprawdź adres, zanim otworzysz ten link.|Check the address before you open this link.
Ta wiadomość wygląda na oszustwo. Na pewno chcesz odpowiedzieć?|This message looks like a scam. Reply anyway?
Ten link może prowadzić do oszustów. Nie podawaj tam haseł, kodów BLIK ani danych karty.|This link may lead to scammers. Don’t enter passwords, payment codes or card details there.
Ten plik może uruchomić program i ukraść hasła. Zapisz go tylko, jeśli ufasz nadawcy i spodziewałeś się tego pliku.|This file can run a program and steal passwords. Save it only if you trust the sender and expected it.
Ten system nie ma bezpiecznego schowka na hasła, więc hasło trzeba będzie podać po każdym uruchomieniu.|This system has no secure password storage, so you will enter the password at every start.
To bezpieczne|It’s safe
To nie spam|Not spam
Treść wiadomości|Message content
Ucz się rozpoznawać spam|Learn to recognise spam
Ustawienia konta|Account settings
Usunąć konto {n} z programu? Wiadomości na serwerze zostaną.|Remove account {n} from the program? Messages stay on the server.
Usunąć na zawsze? Tego nie można cofnąć.|Delete forever? This can’t be undone.
Usuń konto|Remove account
Uwaga: to wygląda na oszustwo|Warning: this looks like a scam
To może być spam|This may be spam
Zachowaj ostrożność|Be careful
Uzupełnij wszystkie pola.|Fill in all fields.
Wczytywanie…|Loading…
Wpisz adres odbiorcy.|Enter a recipient address.
Wszystkie skrzynki|All inboxes
Wszystkie skrzynki w jednym miejscu. Program ostrzega przed oszustwami i ocenia wiadomości tylko na tym komputerze.|All mailboxes in one place. The program warns about scams and checks messages only on this computer.
Wybierz wiadomość|Select a message
Wysłano|Sent
Wyślij|Send
Własne ustawienia serwera|Custom server settings
Zapisz mimo to|Save anyway
Zawsze pokazuj obrazki z internetu|Always show internet images
Załącz plik|Attach file
Załączniki są za duże. Większość skrzynek przyjmuje do 25 MB.|Attachments are too large. Most mailboxes accept up to 25 MB.
Odebrane|Inbox
Wysłane|Sent mail
Szkice|Drafts
Spam|Spam
Kosz|Trash
Archiwum|Archive folder
Wszystkie wiadomości|All mail
Serwer nie potwierdził, że wiadomość naprawdę wysłano z {n}.|The server did not confirm this was really sent from {n}.
Adres {n} jest na liście oszustów.|{n} is on a list of scam addresses.
Nadawca podaje się za {n}, ale to nie jest adres tej firmy.|The sender claims to be {n}, but this is not that company’s address.
W nazwie nadawcy jest adres {n}, ale wysłano ją z innego.|The sender name shows {n}, but it was sent from another address.
Odpowiedź trafiłaby na inny adres: {n}.|A reply would go to a different address: {n}.
Link prowadzi gdzie indziej, niż sugeruje: {n}.|A link leads somewhere other than it suggests: {n}.
Załącznik {n} może uruchomić program.|Attachment {n} can run a program.
Obietnica szybkiego zysku to typowe oszustwo.|A promise of quick profit is a typical scam.
Wiadomość każe uruchomić polecenie na komputerze.|The message tells you to run a command on your computer.
Szantaż rzekomym nagraniem to masowe oszustwo. Nie płać.|Blackmail with an alleged recording is a mass scam. Don’t pay.
Straszy blokadą lub dopłatą i każe kliknąć link.|It threatens a block or extra fee and tells you to click a link.
Prosi o pieniądze, BLIK albo podaje nowy numer konta. Zadzwoń i upewnij się.|It asks for money or gives a new account number. Call and make sure.
Jest podobna do wiadomości, które oznaczasz jako spam.|It resembles messages you mark as spam.
Gmail wymaga hasła do aplikacji: włącz weryfikację dwuetapową na koncie Google, a potem utwórz hasło na myaccount.google.com/apppasswords i wklej je tutaj.|Gmail needs an app password: turn on 2-Step Verification in your Google account, then create a password at myaccount.google.com/apppasswords and paste it here.
W ustawieniach tej skrzynki na stronie włącz najpierw dostęp przez programy pocztowe (IMAP). Czasem trzeba tam utworzyć osobne hasło.|First turn on access for mail programs (IMAP) in this mailbox’s web settings. Sometimes you must create a separate password there.
Ta skrzynka wymaga hasła do aplikacji. Utworzysz je na stronie konta, w ustawieniach bezpieczeństwa.|This mailbox needs an app password. Create it on your account page, in the security settings.
Skrzynek Outlook i Hotmail jeszcze nie obsługujemy. Microsoft wymaga osobnego zgłoszenia programu.|Outlook and Hotmail mailboxes are not supported yet. Microsoft requires the program to be registered.`;
  const D = Object.create(null), broken = [];
  for (const line of RAW.trim().split('\n')) { const p = line.split('|'); if (p.length !== 14) broken.push(p[0]); D[p[0]] = p.slice(1); }
  const code = (l) => { const c = String(l || 'en').slice(0, 2).toLowerCase(); return c === 'pl' || CODES.includes(c) ? c : 'en'; };
  function t(lang, key, vars) {
    const c = code(lang); let s = c === 'pl' ? key : (D[key] && (D[key][CODES.indexOf(c)] || D[key][0])) || key;
    if (vars) s = s.replace(/\{(\w)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
    return s;
  }
  return { CODES: ['pl'].concat(CODES), APP, D, broken, code, t };
});
