# Prywatność – Bezpieczna Poczta by Paker

PakerSoft nie ma dostępu do Twojej poczty i nie prowadzi serwera, przez który by przechodziła. Program łączy się bezpośrednio z serwerami Twoich skrzynek.

- **Hasła** są zaszyfrowane mechanizmem systemu (Windows DPAPI, na Linuksie portfel kluczy). Gdy system go nie ma, hasło nie jest zapisywane i podajesz je po każdym uruchomieniu.
- **Wiadomości** są tylko w pamięci programu i znikają po jego zamknięciu; zostają na serwerze poczty. Zapisane załączniki trafiają na Pulpit do folderu Paker.
- **Wysyłanie:** wiadomość, którą można jeszcze cofnąć, i wiadomości zaplanowane leżą na dysku zaszyfrowane tym samym mechanizmem co hasła i znikają po wysłaniu. Gdy system go nie ma, planowanie jest niedostępne.
- **„Co wysyłam?”:** załączniki sprawdza sam program na Twoim urządzeniu. Lokalizację usuwa z kopii, którą wysyła; plik na dysku się nie zmienia.
- **„Wypisz się”** dopiero po Twojej zgodzie łączy się z adresem podanym przez nadawcę, wysyła do niego wiadomość albo otwiera jego stronę.
- **Ocena oszustw i spamu** odbywa się tylko na Twoim urządzeniu. Na dysku zostają: ustawienia, lista kont, adresy, na które piszesz (żeby nie ostrzegać przed znajomymi), dane wiadomości oznaczonych jako bezpieczne (adres, temat, data) i skróty słów wyuczonych przez filtr spamu. Te pliki nie są szyfrowane.
- **Na Androidzie** te same dane leżą w prywatnym folderze programu, a hasła szyfruje klucz z magazynu kluczy telefonu (Android Keystore). Program sprawdza pocztę w tle mniej więcej co 15 minut i zapisuje numer ostatniej znanej wiadomości, żeby nie powiadamiać dwa razy.
- **Inne połączenia:** listy ostrzeżeń CERT Polska i HaGeZi (GitLab, zapasowo jsDelivr i GitHub), sprawdzenie nowej wersji (GitHub), dolny pasek (pakersoft.com). Przy dodawaniu nieznanej skrzynki program pyta DNS i bazę ustawień Mozilli (autoconfig.thunderbird.net) o samą domenę, bez Twojego adresu.
- Obrazki z internetu w wiadomościach są domyślnie zablokowane.

Odinstalowanie programu nie usuwa jego ustawień. Konto możesz usunąć w jego ustawieniach w programie.

---

# Privacy – Safe Mail by Paker

PakerSoft has no access to your mail and runs no server for it. The program connects directly to your mail servers. Passwords are encrypted by the system (or not saved if the system cannot do it). Messages are kept only in memory, except scheduled messages and those you can still undo: they are stored encrypted until sent. Attachments are checked for hidden content only on your device, and a location is removed only from the copy being sent. “Unsubscribe” contacts the address given by the sender only after you agree. Scam and spam checks run only on your computer; settings, account list, addresses you write to, sender, subject and date of messages marked safe, and hashed words learned by the spam filter are stored unencrypted on your disk. Other connections: CERT Polska and HaGeZi lists (GitLab, or jsDelivr and GitHub as a fallback), update check (GitHub), the bottom bar (pakersoft.com), and, when adding an unknown mailbox, DNS and Mozilla autoconfig, with the domain only. Internet images are blocked by default.

Kontakt / contact: pakersoft@gmail.com On Android the same data stays in the app’s private folder, passwords are encrypted with a key from the Android Keystore, and mail is checked in the background roughly every 15 minutes.
